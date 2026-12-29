import {
  PlatformProtocolError,
  platformJson,
  protocolRecord,
  requirePlatformStatus,
  samePlatformContext,
  withinPlatformSignal,
  type PlatformContext,
  type PlatformTransport,
} from "./transport.js";

const operation = "commercial.roster";
const uuid = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const scopeId = new RegExp(`^${uuid}$`, "i");
const subjectId = new RegExp(`^usr_${uuid}$`);
const cursorFormat = /^[A-Za-z0-9_-]{1,1024}$/;

interface RosterScope {
  readonly orgId: string;
  readonly workspaceId: string;
  readonly productCode: string;
}

export interface ProductRosterBinding {
  /** Check the host's roster permission before making the request. */
  canRead(context: PlatformContext): Promise<boolean>;
  /** Recheck live permission and compare the response scope against the host's registration. */
  matchesAuthorizedScope(context: PlatformContext, scope: RosterScope): Promise<boolean>;
}

function parsePage(value: unknown, limit: number) {
  const page = protocolRecord(value);
  const { org_id: orgId, workspace_id: workspaceId, product: productCode } = page;
  if (
    typeof orgId !== "string" || !scopeId.test(orgId) ||
    typeof workspaceId !== "string" || !scopeId.test(workspaceId) ||
    typeof productCode !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(productCode) ||
    page.authorization_mode !== "assigned_seats" ||
    typeof page.version !== "string" ||
    !/^[0-9a-f]{32}$/.test(page.version) ||
    !Array.isArray(page.items) ||
    page.items.length > limit ||
    (page.nextCursor !== null &&
      (typeof page.nextCursor !== "string" ||
        !cursorFormat.test(page.nextCursor) ||
        page.items.length !== limit))
  ) {
    throw new PlatformProtocolError("invalid_response", operation);
  }

  const seen = new Set<string>();
  const items = page.items.map((raw: unknown) => {
    const item = protocolRecord(raw);
    if (
      typeof item.subject !== "string" ||
      !subjectId.test(item.subject) ||
      seen.has(item.subject) ||
      !(item.display_name === null || typeof item.display_name === "string") ||
      item.eligible !== true
    ) {
      throw new PlatformProtocolError("invalid_response", operation);
    }
    seen.add(item.subject);
    return Object.freeze({ subject: item.subject, displayName: item.display_name });
  });
  return {
    scope: Object.freeze({ orgId, workspaceId, productCode }),
    page: Object.freeze({
      version: page.version,
      items: Object.freeze(items),
      nextCursor: page.nextCursor,
    }),
  };
}

/** Read one fresh page. A conflict leaves restarting pagination to the product. */
export function createProductRosterClient(
  transport: PlatformTransport,
  binding: ProductRosterBinding,
) {
  return Object.freeze({
    async read(options: { readonly limit?: number; readonly cursor?: string; readonly signal?: AbortSignal } = {}) {
      const { limit = 100, cursor, signal } = options;
      if (
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 200 ||
        (cursor !== undefined && (typeof cursor !== "string" || !cursorFormat.test(cursor)))
      ) {
        throw new PlatformProtocolError("invalid_input", operation);
      }
      const deadline = AbortSignal.timeout(15000);
      const active = signal ? AbortSignal.any([signal, deadline]) : deadline;
      const before = await withinPlatformSignal(() => transport.current(), active);
      if (
        before.plane !== "customer" ||
        await withinPlatformSignal(() => binding.canRead(before), active) !== true
      ) {
        throw new PlatformProtocolError("denied", operation);
      }
      const query = { limit: String(limit), ...(cursor === undefined ? {} : { cursor }) };
      const lease = await transport.request(operation, { expectedContext: before, query, signal: active });
      requirePlatformStatus(lease, operation);

      let result: ReturnType<typeof parsePage>;
      try {
        result = parsePage(await platformJson(lease, operation), limit);
      } catch (error) {
        if (error instanceof PlatformProtocolError) throw error;
        throw new PlatformProtocolError("invalid_response", operation);
      }
      if (
        await withinPlatformSignal(() => binding.matchesAuthorizedScope(before, result.scope), active) !== true ||
        !samePlatformContext(before, await withinPlatformSignal(() => transport.current(), active))
      ) {
        throw new PlatformProtocolError("context_changed", operation);
      }
      active.throwIfAborted();
      return result.page;
    },
  });
}

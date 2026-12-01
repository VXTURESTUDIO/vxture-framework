import { createHmac, randomBytes, randomUUID } from "node:crypto";
import type { DeploymentChannel, Plane } from "@vxturestudio/product-framework/contracts";

export interface RuntimeIdentity {
  readonly productCode: string;
  readonly issuer: string;
  readonly clientId: string;
  readonly plane: Plane;
  readonly environment: DeploymentChannel;
  readonly configGeneration: number;
}
export type DisplayScopeInput =
  | { readonly plane: "customer"; readonly subject: string; readonly organizationId: string; readonly workspaceId: string }
  | { readonly plane: "workforce"; readonly subject: string };

function validText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 256 && !/[\u0000-\u001f]/.test(value);
}
/** Creates an isolated display-scope namespace. It does not authenticate callers. */
export function createFrameworkRuntime(input: RuntimeIdentity) {
  const keys = ["productCode", "issuer", "clientId", "plane", "environment", "configGeneration"];
  if (!input || Object.keys(input).length !== keys.length || keys.some(key => !Object.hasOwn(input, key)) ||
      !validText(input.productCode) || !/^[a-z][a-z0-9_-]{0,31}$/.test(input.productCode) || !validText(input.clientId) ||
      !["customer", "workforce"].includes(input.plane) || !["stable", "beta"].includes(input.environment) ||
      !Number.isSafeInteger(input.configGeneration) || input.configGeneration < 1) throw new Error("Invalid runtime identity");
  let issuer: URL;
  try { issuer = new URL(input.issuer); } catch { throw new Error("Invalid runtime issuer"); }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(issuer.hostname);
  if ((issuer.protocol !== "https:" && !(issuer.protocol === "http:" && loopback)) ||
      issuer.username || issuer.password || issuer.search || issuer.hash || issuer.pathname !== "/") throw new Error("Invalid runtime issuer");
  const identity: RuntimeIdentity = Object.freeze({ ...input, issuer: issuer.origin });
  const namespace = JSON.stringify(keys.map(key => identity[key as keyof RuntimeIdentity]));
  const key = randomBytes(32);
  let disposed = false;
  return Object.freeze({
    instanceId: randomUUID(),
    identity,
    displayScope(scope: DisplayScopeInput): string {
      if (disposed) throw new Error("Framework runtime is disposed");
      if (!scope || scope.plane !== identity.plane || !validText(scope.subject)) throw new Error("Invalid display scope");
      const expected = scope.plane === "customer" ? ["plane", "subject", "organizationId", "workspaceId"] : ["plane", "subject"];
      if (Object.keys(scope).length !== expected.length || expected.some(field => !Object.hasOwn(scope, field))) throw new Error("Invalid display scope");
      if (scope.plane === "customer" && (!validText(scope.organizationId) || !validText(scope.workspaceId))) throw new Error("Customer display scope requires organization and workspace");
      const values = scope.plane === "customer" ? [scope.plane, scope.subject, scope.organizationId, scope.workspaceId] : [scope.plane, scope.subject];
      return createHmac("sha256", key).update(JSON.stringify([namespace, values])).digest("hex");
    },
    dispose(): void { key.fill(0); disposed = true; },
  });
}

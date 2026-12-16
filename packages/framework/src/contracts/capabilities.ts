/** Product-owned business capabilities. Platform adapters and verification checks are not capabilities. */
import type {
  ConfigurationRegistry,
  ConfigurationValues,
} from "./configuration.js";
export interface ProductCapabilityDefinition {
  readonly id: string;
  readonly label: string;
  readonly category: string;
  readonly description: string;
  readonly version: string;
  readonly state: "draft" | "enabled" | "disabled";
  readonly entryPoints: readonly string[];
  readonly permissionActions: readonly string[];
  readonly dependencies: readonly string[];
  readonly configurationKeys?: readonly string[];
  /** A boolean business setting; never a platform entitlement or an authorization grant. */
  readonly enabledBy?: string;
}
export interface ProductCapabilityView {
  readonly definition: ProductCapabilityDefinition;
  readonly state: ProductCapabilityDefinition["state"] | "unavailable";
  readonly configuration: ConfigurationValues;
}
export function defineProductCapabilities(
  input: readonly ProductCapabilityDefinition[],
  registry: ConfigurationRegistry,
  actions: readonly string[],
): readonly ProductCapabilityDefinition[] {
  const text = (v: unknown): v is string =>
    typeof v === "string" &&
    v.length > 0 &&
    v.length <= 512 &&
    !/[\u0000-\u001f\u007f]/.test(v);
  const strings = (v: unknown): v is readonly string[] =>
    Array.isArray(v) &&
    v.length <= 50 &&
    v.every(text) &&
    new Set(v).size === v.length;
  if (
    !Array.isArray(input) ||
    input.length > 100 ||
    new Set(input.map((d) => d?.id)).size !== input.length
  )
    throw Error("Invalid capability catalog");
  return Object.freeze(
    input.map((d) => {
      if (
        !d ||
        !text(d.id) ||
        !/^[a-z][a-z0-9-]{0,63}$/.test(d.id) ||
        !text(d.label) ||
        !text(d.description) ||
        !text(d.category) ||
        !text(d.version) ||
        !["draft", "enabled", "disabled"].includes(d.state) ||
        !strings(d.entryPoints) ||
        d.entryPoints.some(
          (h: string) => !/^\/(?!\/)/.test(h) || /[\\#]/.test(h),
        ) ||
        !strings(d.permissionActions) ||
        d.permissionActions.some((a: string) => !actions.includes(a)) ||
        !strings(d.dependencies)
      )
        throw Error("Invalid capability declaration");
      const configurationKeys = d.configurationKeys ?? [];
      if (
        !strings(configurationKeys) ||
        configurationKeys.some(
          (k) => !Object.hasOwn(registry.definitions, k),
        ) ||
        (d.enabledBy !== undefined &&
          (!configurationKeys.includes(d.enabledBy) ||
            registry.definitions[d.enabledBy]?.type !== "boolean"))
      )
        throw Error("Invalid capability configuration binding");
      return Object.freeze({
        id: d.id,
        label: d.label,
        description: d.description,
        category: d.category,
        version: d.version,
        state: d.state,
        entryPoints: Object.freeze([...d.entryPoints]),
        permissionActions: Object.freeze([...d.permissionActions]),
        dependencies: Object.freeze([...d.dependencies]),
        configurationKeys: Object.freeze([...configurationKeys]),
        ...(d.enabledBy ? { enabledBy: d.enabledBy } : {}),
      });
    }),
  );
}
/** Display projection only. Every execution endpoint must still enforce configuration and permissions. */
export function resolveProductCapabilities(
  definitions: readonly ProductCapabilityDefinition[],
  effective: ConfigurationValues,
): readonly ProductCapabilityView[] {
  return Object.freeze(
    definitions.map((definition) => {
      const configuration = Object.fromEntries(
        (definition.configurationKeys ?? [])
          .filter((k) => Object.hasOwn(effective, k))
          .map((k) => [k, effective[k]!]),
      );
      const state =
        definition.state !== "enabled"
          ? definition.state
          : !definition.enabledBy
            ? "enabled"
            : typeof effective[definition.enabledBy] !== "boolean"
              ? "unavailable"
              : effective[definition.enabledBy]
                ? "enabled"
                : "disabled";
      return Object.freeze({
        definition,
        state,
        configuration: Object.freeze(configuration),
      });
    }),
  );
}

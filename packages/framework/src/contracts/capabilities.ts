/** Product-owned business capabilities. Platform adapters and verification checks are not capabilities. */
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
}

type ResourceQuota = { readonly limit: number; readonly remaining: number };
type WorkspaceResourceQuotas = {
  readonly aiCredits: ResourceQuota | null;
  readonly storageBytes: ResourceQuota | null;
};

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function readQuota(value: unknown, expectedUnit: string, expectedMeasurement: string): ResourceQuota | null {
  const { configured, unlimited, unit, measurement, limit, used, remaining } = object(value);
  if (configured !== true || unlimited !== false || unit !== expectedUnit || measurement !== expectedMeasurement ||
      typeof limit !== "number" || !Number.isSafeInteger(limit) || limit < 0 ||
      typeof used !== "number" || !Number.isSafeInteger(used) || used < 0 ||
      remaining !== limit - used) return null;
  return { limit, remaining };
}

/** Project the platform workspace resource snapshot after a user-bound read. */
export function parseWorkspaceResourceQuotas(value: unknown, workspaceId: string): WorkspaceResourceQuotas {
  const snapshot = object(value);
  if (!workspaceId || snapshot.workspace_id !== workspaceId) {
    throw new Error("Platform workspace resources returned an unexpected scope");
  }
  return {
    aiCredits: readQuota(snapshot.aiCredit, "credits", "counter"),
    storageBytes: readQuota(snapshot.storage, "bytes", "gauge"),
  };
}

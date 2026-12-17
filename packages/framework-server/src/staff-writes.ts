export interface WorkforceWriteAudit {
    readonly productId: string;
    readonly subject: string;
    readonly action: string;
    readonly target: string;
    readonly operationId: string;
    readonly revision: string;
    readonly result: "attempt" | "committed" | "denied" | "unknown";
}
export interface WorkforceWritePorts {
    /** Product verifies recent authentication/MFA evidence server-side. Browser flags are never proof. */
    readonly verifyStepUp: (input: {
        readonly subject: string;
        readonly sessionId: string;
        readonly action: string;
        readonly target: string;
        readonly revision: string;
    }) => Promise<boolean>;
    /** Product owns a durable audit sink. Attempt must persist before any upstream dispatch. */
    readonly audit: (event: WorkforceWriteAudit) => Promise<void>;
}

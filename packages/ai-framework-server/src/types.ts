import type {AiScope,AiEvent,RunSnapshot,SubmitCommand,CancelCommand,ConfirmationCommand} from '@vxturestudio/ai-framework/contracts';
/** Context must come from the product's verified session, never a request DTO. */
export interface AiActor {readonly principal:string;readonly scope:AiScope}
export type Operation='submit'|'read'|'confirm'|'cancel'|'execute'|'reconcile';
export interface AuditEntry {readonly id:string;readonly at:number;readonly operation:Operation;readonly runId:string|null}
export interface CasValue {readonly version:number;readonly value:string}
/** Atomic CAS must be durable before resolving true; never delete intent tombstones during their replay horizon. */
export interface AiStore {load(key:string):Promise<CasValue|null>;compareExchange(key:string,expected:number,value:string):Promise<boolean>}
export type Command=SubmitCommand|CancelCommand|ConfirmationCommand;
export type CommandKind='submit'|'confirm'|'cancel';
export interface StoredAction {id:string;kind:CommandKind;digest:string;command:Command;runId:string;state:'queued'|'claimed'|'done'|'unknown';token:string|null;claimedAt:number|null}
export interface StoredRun {snapshot:RunSnapshot;events:AiEvent[];submitIntent:string}
export interface ScopeDocument {schemaVersion:1;scope:AiScope;runs:StoredRun[];actions:StoredAction[];rejected:Pick<StoredAction,'kind'|'digest'|'command'>[];audit:AuditEntry[]}
export interface Execution {
 readonly actor:AiActor;readonly run:RunSnapshot;readonly kind:CommandKind;readonly command:Command;
 /** Immutable original request, including policy/skills, also available during confirmation. */
 readonly submission:SubmitCommand;
 /** Exact-once dispatch is not exact-once external effect. Product must use this stable key. */
 readonly idempotencyKey:string;
 readonly signal:AbortSignal;
 emit(event:EventInput):Promise<RunSnapshot>;
}
export type EventInput=AiEvent extends infer E?E extends AiEvent?Pick<E,'type'|'payload'>:never:never;
export interface AiRuntimePorts {
 readonly store:AiStore;
 authorize(actor:AiActor,operation:Operation,run:RunSnapshot|null):Promise<boolean>;
 /** Required when a request includes options. Resolve actual mode permission and skill availability. */
 authorizeOptions?(actor:AiActor,command:SubmitCommand):Promise<boolean>;
 /** Required for nonempty attachment references. Verify current ownership, exact metadata and availability. */
 authorizeAttachments?(actor:AiActor,command:SubmitCommand):Promise<boolean>;
 /** Must fail closed; receives no prompt, credentials or exception text. */
 audit(actor:AiActor,entry:AuditEntry):Promise<void>;
 execute(context:Execution):Promise<void>;
 readonly clock?:()=>number;
}
export interface AiRuntimeConfig {readonly productId:string;readonly deploymentId:string;readonly namespace:string}
export class AiServerError extends Error {
 constructor(readonly code:'invalid'|'denied'|'conflict'|'not-found'|'capacity'|'unavailable'|'recovery-required'){super('AI request '+code);this.name='AiServerError';}
}

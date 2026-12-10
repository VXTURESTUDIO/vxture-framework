import type { createCommercialClient } from "./commercial.js";
import { PlatformProtocolError, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformTransport } from "./transport.js";
import { createBoundProvisioningReceiver, type BoundProvisioningPorts, type createProvisioningReceiver } from "../provisioning.js";

export interface ProvisioningTransportHost {
  /** Dedicated registered provisioning-read transport, not a browser workspace selector. */
  reader():Promise<ReturnType<typeof createCommercialClient>>;
  /** Trusted service binding for this inbox event workspace; validate it against local inbox
   * tenant anchor before constructing the scope. No service fallback to another product.
   */
  workspace(workspaceId:string):Promise<{readonly transport:PlatformTransport;readonly client:ReturnType<typeof createCommercialClient>;matches():Promise<boolean>}>;
}
/** Wire the durable existing receiver to registered HTTP clients without duplicating protocol.
 * Retains its idempotent inbox/effects/seq fence and ACK-after-effect ordering.
 * Legacy receiver still holds product config and signed webhook secrets: this compatibility
 * adapter does NOT claim that old receiver's identity/secret boundary has been migrated.
 */
export function createRegisteredProvisioningAdapter(host:ProvisioningTransportHost){
  return Object.freeze({
    async acknowledge(input:{readonly workspaceId:string;readonly seq:number;readonly deliveryId?:string}):Promise<void>{
      let event:typeof input;try{event=snapshotProtocolJson(input,4096) as typeof input;if(!event)throw Error();}catch{throw new PlatformProtocolError("invalid_input","commercial.ack");}
      if(! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(event.workspaceId)||!Number.isSafeInteger(event.seq)||event.seq<1)throw new PlatformProtocolError("invalid_input","commercial.ack");
      const signal=AbortSignal.timeout(15000),wait=<T>(work:()=>Promise<T>)=>withinPlatformSignal(work,signal);
      let dispatched=false;
      try{
        const bound=await wait(()=>host.workspace(event.workspaceId)),before=await wait(()=>bound.transport.current());
        if(before.plane!=="customer"||await wait(()=>bound.matches())!==true)throw new PlatformProtocolError("denied","commercial.ack");
        dispatched=true;
        await wait(()=>bound.client.acknowledge({seq:event.seq,status:"ready",...(event.deliveryId===undefined?{}:{deliveryId:event.deliveryId})},{signal,expectedContext:before,expectedWorkspaceId:event.workspaceId}));
        if(await wait(()=>bound.matches())!==true||!samePlatformContext(before,await wait(()=>bound.transport.current())))throw new PlatformProtocolError("unknown_outcome","commercial.ack");
      }catch(error){if(error instanceof PlatformProtocolError){if(dispatched&&["disposed","unavailable","context_changed","cancelled"].includes(error.code))throw new PlatformProtocolError("unknown_outcome","commercial.ack");throw error;}throw new PlatformProtocolError(dispatched?"unknown_outcome":"unavailable","commercial.ack");}
    },
    async list(cursor:string|null){
      const signal=AbortSignal.timeout(15000);
      const client=await withinPlatformSignal(()=>host.reader(),signal),page=await withinPlatformSignal(()=>client.provisioningPage(cursor,{signal}),signal);
      return Object.freeze({release_channel:page.channel,applicable:page.applicable,items:Object.freeze(page.items.map(f=>Object.freeze({workspace_id:f.workspaceId,tenant_id:f.tenantId,state:f.state,seq:f.seq,updated_at:f.updatedAt}))),nextCursor:page.nextCursor});
    },
  });
}
/** Explicit worker composition; no polling, platform call or mutation during construction. */
export function createProvisioningMaintenance(receiver:ReturnType<typeof createProvisioningReceiver>,adapter:ReturnType<typeof createRegisteredProvisioningAdapter>){
  return Object.freeze({
    drain:(limit=50)=>receiver.drain(limit),
    reconcile:(maximumPages=100)=>receiver.reconcile(adapter,maximumPages),
  });
}

/** Preferred product composition. No product code, signing secret or OIDC configuration is retained. */
export function createRegisteredProvisioningRuntime(config:{readonly namespace:string;readonly environment:"stable"|"beta"},ports:{
 readonly transport:ProvisioningTransportHost;
 readonly inbox:BoundProvisioningPorts["inbox"];readonly effects:BoundProvisioningPorts["effects"];
 readonly webhook:Pick<BoundProvisioningPorts,"verify"|"event"|"reconciliationEvent">;
}){
 const adapter=createRegisteredProvisioningAdapter(ports.transport);
 const receiver=createBoundProvisioningReceiver(config,{inbox:ports.inbox,effects:ports.effects,client:adapter,
  verify:(raw,header)=>ports.webhook.verify(raw,header),event:raw=>ports.webhook.event(raw),reconciliationEvent:fact=>ports.webhook.reconciliationEvent(fact),
 });
 return Object.freeze({handle:receiver.handle,drain:receiver.drain,reconcile:(maximumPages=100)=>receiver.reconcile(adapter,maximumPages),dispose:receiver.dispose});
}

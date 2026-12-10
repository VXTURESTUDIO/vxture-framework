import { parseUsageFact, type UsageFact, type UsageReceipt } from "../customer-delivery.js";
import { createRegisteredProvisioningAdapter, type ProvisioningTransportHost } from "./provisioning-adapter.js";
import type { createCommercialClient } from "./commercial.js";
import { PlatformProtocolError, samePlatformContext, withinPlatformSignal, type PlatformTransport } from "./transport.js";
export interface RegisteredUsageDeliveryHost extends ProvisioningTransportHost {
 /** Resolve recorded workspace/end-user attribution through the host vault. Never browser overrides. */
 usage(fact:UsageFact):Promise<{readonly channel:"stable"|"beta"|"canary";readonly transport:PlatformTransport;readonly client:ReturnType<typeof createCommercialClient>;matches():Promise<boolean>}>;
}
/** Migration target for existing durable UsageOutbox. Only opaque namespace is retained.
 * Report is at-least-once with the ORIGINAL fact key; no reserve, gauge or business task replay.
 */
export function createRegisteredCustomerDelivery(namespace:string,host:RegisteredUsageDeliveryHost){
 if(!/^[a-f0-9]{64}$/.test(namespace))throw new PlatformProtocolError("invalid_input","commercial.consume");
 const provisioning=createRegisteredProvisioningAdapter(host);let disposed=false;
 const guard=()=>{if(disposed)throw new PlatformProtocolError("disposed","commercial.consume");};
 return Object.freeze({namespace,
  async report(raw:UsageFact):Promise<UsageReceipt>{
   guard();const fact=parseUsageFact(raw),signal=AbortSignal.timeout(15000),wait=<T>(work:()=>Promise<T>)=>withinPlatformSignal(work,signal);
   let sent=false;
   try{
    const bound=await wait(()=>host.usage(fact)),before=await wait(()=>bound.transport.current());
    if(before.plane!=="customer"||bound.channel!=="stable"||await wait(()=>bound.matches())!==true)throw new PlatformProtocolError("denied","commercial.consume");guard();
    sent=true;const receipt=await wait(()=>bound.client.report({metric:fact.metric,amount:fact.amount,idempotencyKey:fact.idempotencyKey},{signal,expectedContext:before}));
    if(!receipt.accepted||await wait(()=>bound.matches())!==true||!samePlatformContext(before,await wait(()=>bound.transport.current())))throw new PlatformProtocolError("unknown_outcome","commercial.consume");
    guard();return Object.freeze({eventId:receipt.eventId,gated:receipt.gated,replayed:receipt.replayed});
   }catch(error){if(error instanceof PlatformProtocolError){if(sent&&["disposed","unavailable","context_changed","cancelled"].includes(error.code))throw new PlatformProtocolError("unknown_outcome","commercial.consume");throw error;}throw new PlatformProtocolError(sent?"unknown_outcome":"unavailable","commercial.consume");}
  },
  async list(cursor:string|null){guard();const page=await provisioning.list(cursor);guard();return page;},
  async acknowledge(event:Parameters<typeof provisioning.acknowledge>[0]){guard();await provisioning.acknowledge(event);guard();},
  dispose(){disposed=true;},
 });
}

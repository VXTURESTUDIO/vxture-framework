import { ConfigurationError } from "@vxturestudio/app-framework/contracts";
import { parsePlatformContext, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformContext } from "../platform/transport.js";
export interface OperationsHttpHost {
  /** Session verification includes current workforce realm/product eligibility. No browser identity. */
  session(request:Request):Promise<{readonly context:PlatformContext;readonly authenticated:boolean;readonly sessionRevision?:string}>;
  /** Resolve from trusted deployment registry, not Host/X-Forwarded-* request headers. */
  appOrigin(context:PlatformContext):Promise<string>;
  /** Host checks the session-bound CSRF value; request body is not consumed here. */
  csrf(request:Request,context:PlatformContext):Promise<boolean>;
}
function origin(raw:string):string{const url=new URL(raw);if(url.username||url.password||url.search||url.hash||url.pathname!=="/"||url.protocol!=="https:"&&!(url.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(url.hostname)))throw Error();return url.origin;}
/** Shared concrete request guard for configuration, audit and integration routes. */
function createPlaneHttpSecurity(host:OperationsHttpHost,plane:"customer"|"workforce"){
  return Object.freeze({async authorize(request:Request,write:boolean):Promise<void>{
    try{
      const signal=AbortSignal.any([request.signal,AbortSignal.timeout(15000)]);
      const wait=<T>(work:()=>Promise<T>)=>withinPlatformSignal(work,signal);
      if(request.method!==(write?"POST":"GET"))throw Error();
      const session=async()=>{const value=snapshotProtocolJson(await wait(()=>host.session(request)),8192) as Awaited<ReturnType<OperationsHttpHost["session"]>>;
        if(value.authenticated!==true||value.sessionRevision!==undefined&&(typeof value.sessionRevision!=="string"||!value.sessionRevision.length||value.sessionRevision.length>512))throw Error();
        return {...value,context:parsePlatformContext(value.context)};
      };
      const verified=await session(),context=verified.context;
      if(context.plane!==plane)throw Error();
      const expected=origin(await wait(()=>host.appOrigin(context))),url=new URL(request.url);
      if(url.origin!==expected||url.username||url.password||url.hash)throw Error();
      const site=request.headers.get("sec-fetch-site");if(site!==null&&!["same-origin","none"].includes(site))throw Error();
      const supplied=request.headers.get("origin");
      if(write){if(supplied!==expected||request.headers.get("content-type")?.split(";")[0]?.trim()!=="application/json"||await wait(()=>host.csrf(request,context))!==true)throw Error();}
      else if(supplied!==null&&supplied!==expected)throw Error();
      const after=await session();
      if(!samePlatformContext(context,after.context)||verified.sessionRevision!==after.sessionRevision)throw Error();
      signal.throwIfAborted();
    }catch{throw new ConfigurationError("denied");}
  }});
}

export function createOperationsHttpSecurity(host:OperationsHttpHost){return createPlaneHttpSecurity(host,"workforce");}
/** Host session verifies customer admission and exact workspace membership. */
export function createWorkspaceHttpSecurity(host:OperationsHttpHost){return createPlaneHttpSecurity(host,"customer");}

import { createRemoteJWKSet, type JWTVerifyGetKey } from "jose";
import { CustomerProtocolError } from "./customer.js";
export interface OidcNetworkBinding {
  request(publicUrl:string,init:RequestInit):Promise<Response>;
  keys(publicJwksUrl:string):JWTVerifyGetKey;
}
function endpoint(raw:string):string{
  let url:URL;try{url=new URL(raw);}catch{throw new CustomerProtocolError("invalid_input");}
  if(url.username||url.password||url.hash||url.search||url.protocol!=="https:"&&!(url.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(url.hostname)))throw new CustomerProtocolError("invalid_input");
  return url.href;
}
/** Exact trusted endpoint mappings; the JWT issuer is NEVER rewritten to a network origin.
 * Mapping entries contain endpoint URLs only, no client or product identities or secrets.
 * Omitted entries are refused, not sent to an unreviewed metadata destination.
 */
export function createPinnedOidcNetwork(entries:readonly {readonly publicUrl:string;readonly networkUrl:string}[]):OidcNetworkBinding{
  const directory=new Map<string,string>(),resolvers=new Map<string,JWTVerifyGetKey>();
  if(!entries.length||entries.length>32)throw new CustomerProtocolError("invalid_input");
  for(const entry of entries){const publicUrl=endpoint(entry.publicUrl),networkUrl=endpoint(entry.networkUrl);if(directory.has(publicUrl))throw new CustomerProtocolError("invalid_input");directory.set(publicUrl,networkUrl);}
  const target=(raw:string)=>{const url=directory.get(endpoint(raw));if(!url)throw new CustomerProtocolError("invalid_response");return url;};
  return Object.freeze<OidcNetworkBinding>({
    async request(publicUrl,init){
      const networkUrl=target(publicUrl),headers=new Headers(init.headers);
      if(headers.has("cookie")||headers.has("proxy-authorization")||headers.has("host"))throw new CustomerProtocolError("invalid_input");
      return fetch(networkUrl,{...init,headers,credentials:"omit",...{cache:"no-store" as const},redirect:"error",referrerPolicy:"no-referrer"});
    },
    keys(publicJwksUrl){const networkUrl=target(publicJwksUrl);let resolver=resolvers.get(networkUrl);if(!resolver){resolver=createRemoteJWKSet(new URL(networkUrl),{timeoutDuration:5000,cooldownDuration:1000,cacheMaxAge:600000});resolvers.set(networkUrl,resolver);}return resolver;},
  });
}

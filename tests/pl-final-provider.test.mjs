import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createProviderResourceReader,createProviderVisibility,createPlatformTransport,providerScopeIncludes} from '../packages/framework-server/dist/platform/index.js';
const require=createRequire(new URL('../packages/framework-server/package.json',import.meta.url));
const {generateKeyPair,SignJWT}=await import(pathToFileURL(require.resolve('jose')));
test('provider reauth discards whole retrieval after revocation and never reads unauthorized content',async()=>{
 const keys=await generateKeyPair('RS256'),workspace=randomUUID(),organization=randomUUID();let revoked=false,reads=0,visible=true;
 const token=await new SignJWT({act:{sub:'consumer'},mode:'obo',scope:'tool:provider',workspace_id:workspace,org_id:organization,jti:randomUUID()}).setSubject('user').setProtectedHeader({alg:'RS256'}).setIssuer('https://issuer.example').setAudience('provider').setIssuedAt().setExpirationTime('5m').sign(keys.privateKey);
 const auth={verification:async()=>({issuer:'https://issuer.example',audience:'provider',requiredScope:'tool:provider',keys:async()=>keys.publicKey,operationsEnabled:false,revision:'1'}),current:async()=>!revoked};
 const context={plane:'customer',partition:'partition',scopeKey:'scope',generation:1,bindingRevision:'1'};
 const transport=createPlatformTransport({current:async()=>context,dispatch:async()=>Response.json({product:'provider',workspace_id:workspace,refreshed_at:new Date().toISOString(),resources:visible?[{resource_type:'knowledge_base',resource_product:'provider',resource_workspace_id:workspace,resource_ref:'kb1',scope:'apply',expires_at:null}]:[]})},['provider.visible-set']);
 const visibility=createProviderVisibility(transport,{matches:async(w,p)=>w===workspace&&p==='provider',intrinsic:async()=>[]});
 const reader=createProviderResourceReader(auth,visibility,{matches:async(caller)=>caller.workspaceId===workspace});
 const request=()=>new Request('https://provider.example/query',{headers:{authorization:'Bearer '+token}}),selection=[{type:'knowledge_base',product:'provider',workspaceId:workspace,ref:'kb1',scope:'retrieve'}];
 try{
  assert.equal(providerScopeIncludes('knowledge_base','apply','retrieve'),true);
  assert.deepEqual(await reader.read(request(),selection,async()=>{reads++;return ['allowed'];}),['allowed']);
  await assert.rejects(reader.read(request(),selection,async()=>{reads++;revoked=true;return ['must-discard'];}));assert.equal(reads,2);
  revoked=false;visible=false;await assert.rejects(reader.read(request(),selection,async()=>{reads++;return ['forbidden'];}));assert.equal(reads,2);
 }finally{transport.dispose();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,SignJWT} from 'jose';
import {createBoundOidcClient} from '../packages/framework-server/dist/index.js';
test('registered service exchange binds each supported resource audience and provisioning remains a separate product-wide grant',async()=>{
 const {privateKey,publicKey}=await generateKeyPair('RS256');
 const namespace='a'.repeat(64),issuer='https://accounts.example',workspace='00000000-0000-4000-8000-000000000001';
 let patch={},calls=0,current=true;
 const network={keys:()=>async()=>publicKey,request:async(url,init)=>{
  if(url.endsWith('/.well-known/openid-configuration'))return Response.json({issuer,id_token_signing_alg_values_supported:['RS256'],authorization_endpoint:issuer+'/oidc/authorize',token_endpoint:issuer+'/oidc/token',jwks_uri:issuer+'/oidc/jwks',userinfo_endpoint:issuer+'/oidc/userinfo',end_session_endpoint:issuer+'/oidc/logout'});
  assert.equal(url,issuer+'/oidc/token');calls++;
  const body=new URLSearchParams(init.body),audience=body.get('audience');
  assert.equal(body.get('grant_type'),'urn:ietf:params:oauth:grant-type:token-exchange');
  const token=await new SignJWT({act:{sub:'fixture'},mode:'service',scope:body.get('scope'),...(body.has('workspace_id')?{workspace_id:body.get('workspace_id')}:{}) ,...patch}).setProtectedHeader({alg:'RS256'}).setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime('5m').sign(privateKey);
  return Response.json({access_token:token,token_type:'Bearer'});
 }};
 const client=createBoundOidcClient(namespace,'customer',{current:async()=>current,binding:async()=>({namespace,registration:{issuer,clientId:'fixture-client',productCode:'fixture',redirectUri:'https://product.example/auth/callback',plane:'customer'},postLogoutRedirectUri:'https://product.example/',authorization:async()=> 'Basic Zml4dHVyZTpzZWNyZXQ=',network})});
 for(const audience of ['vxture','atlas','runos'])assert.ok((await client.exchangeService(workspace,'workspace',audience)).token);
 assert.ok((await client.exchangeService(null,'provisioning-read')).token);
 const before=calls;await assert.rejects(client.exchangeService(workspace,'provisioning-read','atlas'));await assert.rejects(client.exchangeService(workspace,'workspace','foreign'));assert.equal(calls,before);
 patch={workspace_id:'00000000-0000-4000-8000-000000000002'};await assert.rejects(client.exchangeService(workspace,'workspace','atlas'));
 patch={delegated:true};await assert.rejects(client.exchangeService(workspace,'workspace','atlas'));
 current=false;const revoked=calls;await assert.rejects(client.exchangeService(workspace,'workspace','atlas'));assert.equal(calls,revoked);client.dispose();
});

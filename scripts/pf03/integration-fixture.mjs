import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { waitForRedis } from './wait-for-redis.mjs';
const requireServer = createRequire(new URL('../../packages/framework-server/package.json', import.meta.url));
const { generateKeyPair, exportJWK, SignJWT, jwtVerify, createLocalJWKSet } = await import(pathToFileURL(requireServer.resolve('jose')).href);
const execute = promisify(execFile);
export const redisImage = 'redis@sha256:858f009f9709ce576febc734aa78b8f6d624b82571f9ddb6bda4377c833b3499';
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
const stopServer = server => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); });
export async function createIntegrationFixture(library, options = {}) {
  const container = 'pf03-rp-' + randomUUID();
  async function docker(...args) { return (await execute('docker', args, { encoding: 'utf8', windowsHide: true, timeout: 60000, maxBuffer: 1024 * 1024 })).stdout.trim(); }
  const command = async (...args) => JSON.parse(await docker('exec', container, 'redis-cli', '--json', ...args));
  const redis = { eval: (script, keys, args) => command('EVAL', script, String(keys.length), ...keys, ...args) };
  const counters = { exchanges: 0, refreshes: 0, seats: 0, commercial: 0, jwks: 0 };
  const state = { key: 0, hideKeys: false, allowed: true, tier: 'pro', bundled: false, tokenFault: '', profileWrong: false, outage: false, refreshWait: null,
    staffAuthorized: true, staffRole: 'owner', staffRevision: '1', centralValid: true, workforceCentralValid: true, staffFault: '', policyAllowed: true, policyChangesRevision: false, policyEffect: null, auditFault: false, directoryFault: '' };
  const audit = [], writeAudit=[];
  const mutationReceipts=new Map(), usageReceipts=new Map(), ackReceipts=new Map(), staffEvents=[];
  state.stepUp=true;state.writeFault='';state.writeAuditFault=false;state.serviceFault='';state.usageFault='';state.ackFault='';state.provisioningItems=[];state.provisioningCursor=null;
  state.resourceQuotas=[]; state.customerLimits={}; state.customerPools=[]; state.resourceFault=''; state.historyItems=[];
  const clients = new Map(), codes = new Map(), refreshes = new Map(), access = new Map(), apps = [];
  const keys = await Promise.all([generateKeyPair('RS256'), generateKeyPair('RS256')]);
  const jwks = await Promise.all(keys.map(async (pair, i) => ({ ...await exportJWK(pair.publicKey), kid: 'fixture-key-' + i, alg: 'RS256', use: 'sig' })));
  let issuer, platformOrigin;
  async function sign(claims, audience, changes = {}) {
    const now = Math.floor(Date.now() / 1000);
    const payload = { ...claims, iss: issuer, aud: audience, iat: now, exp: now + 300, ...changes };
    return new SignJWT(payload).setProtectedHeader({ alg: 'RS256', kid: 'fixture-key-' + state.key }).sign(keys[state.key].privateKey);
  }
  async function bundle(clientId, sid, nonce, fault = state.tokenFault) {
    const workforce = clients.get(clientId)?.plane === 'workforce';
    const claims = workforce ? { sub: 'opr_00000000-0000-0000-0000-000000000001', sid, userType: 'operator', realm: 'workforce', scope: 'openid profile', roles: [], jti: randomUUID() }
      : { sub: 'usr_00000000-0000-0000-0000-000000000001', sid, active_org: 'fixture-org', active_workspace: 'fixture-workspace', realm: fault === 'realm' ? 'workforce' : 'tenant' };
    if (workforce && fault === 'customer') Object.assign(claims, { sub: 'usr_00000000-0000-0000-0000-000000000001', realm: 'tenant', userType: 'tenant_user' });
    if (!workforce && fault === 'operator') Object.assign(claims, { sub: 'opr_00000000-0000-0000-0000-000000000001' });
    if (!workforce && fault === 'user-type') claims.userType = 'operator';
    if (!workforce && fault === 'delegated') Object.assign(claims, { mode: 'obo', act: { sub: 'sample-product' } });
    if (workforce && fault === 'mixed') claims.active_org = null;
    if (workforce && fault === 'management') claims.mode = 'obo';
    if (workforce && fault === 'scope') claims.scope = 'profile';
    if (workforce && fault === 'roles') delete claims.roles;
    if (workforce && fault === 'jti') delete claims.jti;
    const changes = fault === 'issuer' ? { iss: 'https://wrong.example' } : fault === 'audience' ? { aud: 'wrong-client' } : fault === 'expired' ? { exp: Math.floor(Date.now() / 1000) - 120 } : fault === 'missing-exp' ? { exp: undefined } : {};
    let accessToken = await sign(claims, clientId, changes);
    if (fault === 'unsigned') accessToken = Buffer.from('{"alg":"none"}').toString('base64url') + '.' + Buffer.from(JSON.stringify({ ...claims, exp: 9999999999 })).toString('base64url') + '.';
    const idToken = await sign({ sub: fault === 'subject' ? 'wrong-person' : claims.sub, sid: fault === 'sid' ? undefined : sid, nonce: fault === 'nonce' ? 'wrong-nonce' : nonce }, clientId, changes);
    const refresh = randomUUID(); refreshes.set(refresh, { clientId, sid, nonce }); access.set(accessToken, claims);
    return { token_type: 'Bearer', access_token: accessToken, id_token: idToken, refresh_token: refresh, expires_in: 300 };
  }
  const idp = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, issuer), send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
      if (url.pathname === '/.well-known/openid-configuration') return send(200, { issuer, authorization_endpoint: issuer + '/oidc/authorize', token_endpoint: issuer + '/oidc/token', jwks_uri: issuer + '/oidc/jwks', userinfo_endpoint: issuer + '/oidc/userinfo', end_session_endpoint: issuer + '/oidc/end_session', id_token_signing_alg_values_supported: ['RS256'] });
      if (url.pathname === '/oidc/jwks') { counters.jwks++; return send(200, { keys: state.hideKeys ? [] : [jwks[state.key]] }); }
      if (url.pathname === '/oidc/authorize') {
        const q = url.searchParams, client = clients.get(q.get('client_id'));
        if (!client || q.get('redirect_uri') !== client.redirect || q.get('code_challenge_method') !== 'S256') return send(400, {});
        const code = randomUUID(); codes.set(code, { clientId: q.get('client_id'), challenge: q.get('code_challenge'), nonce: q.get('nonce'), sid: 'sid-' + randomUUID() });
        const target = new URL(client.redirect); target.search = new URLSearchParams({ code, state: q.get('state') }).toString();
        res.writeHead(303, { location: target.href }); return res.end();
      }
      if (url.pathname === '/oidc/userinfo') {
        const claims = access.get(req.headers.authorization?.replace('Bearer ', ''));
        return send(claims ? 200 : 401, { sub: state.profileWrong ? 'wrong-subject' : claims?.sub, name: 'Fixture Member' });
      }
      if (url.pathname === '/oidc/session/status' || url.pathname.startsWith('/oidc/operations/')) {
        const raw = Buffer.from((req.headers.authorization ?? '').slice(6), 'base64').toString('utf8');
        const split = raw.indexOf(':'), clientId = decodeURIComponent(raw.slice(0, split)), credential = decodeURIComponent(raw.slice(split + 1));
        const client = clients.get(clientId);
        if (!client || url.pathname !== '/oidc/session/status' && client.plane !== 'workforce' || client.credential !== credential) return send(401, { error: 'INVALID_CLIENT' });
        let body = ''; for await (const chunk of req) body += chunk;
        const q = JSON.parse(body);
        if (state.staffFault === 'outage') return send(503, { detail: 'PRIVATE_CANARY' });
        if (url.pathname === '/oidc/session/status') {
          assert.deepEqual(Object.keys(q).sort(), ['active', 'sid']); assert.equal(q.active, false);
          const valid = state.centralValid && (client.plane !== 'workforce' || state.workforceCentralValid);
          return send(200, valid ? { valid: true, next_check_at: Math.floor(Date.now() / 1000) + 30 } : { valid: false });
        }
        const claims = access.get(q.subject_token);
        if (!claims || claims.userType !== 'operator') return send(401, {});
        if(options.resources && ['/oidc/operations/context','/oidc/operations/usage/query','/oidc/operations/costs/query'].includes(url.pathname)) {
          counters.resourceReads=(counters.resourceReads??0)+1;
          if(state.resourceFault==='outage')return send(503,{secret:'PRIVATE_CANARY'});
          if(state.resourceEffect)await state.resourceEffect();
          if(url.pathname.endsWith('/context'))return send(200,{product_id:state.resourceFault==='product'?'wrong':client.productId,environment:state.resourceFault==='environment'?'beta':'stable',enabled:false,ready:false,execution_available:false,quotas:{items:state.resourceQuotas,nextCursor:state.resourceFault==='partial'?'page-2':null},resource_availability:[]});
          assert.ok(Object.keys(q).every(k=>['subject_token','from','to','limit','cursor','task_id','provider','metric','group_by'].includes(k)));
          return send(200,{items:state.historyItems.map(i=>({...i,product_id:state.resourceFault==='product'?'wrong':client.productId,environment:state.resourceFault==='environment'?'beta':'stable'})),nextCursor:state.resourceFault==='loop'?q.cursor??'page-2':state.resourceFault==='page'?'page-2':null});
        }
        if(options.writes&&url.pathname==='/oidc/operations/events'){
          assert.ok(Object.keys(q).every(k=>['subject_token','after','limit'].includes(k)));
          if(!state.staffAuthorized||state.staffRole!=='owner')return send(403,{});
          const rows=staffEvents.filter(e=>e.product_id===client.productId&&BigInt(e.revision)>BigInt(q.after));const items=rows.slice(0,q.limit??100);
          return send(200,{items:items.map(({product_id,...e})=>e),nextCursor:rows.length>items.length?items.at(-1).revision:null});
        }
        if(options.writes&&url.pathname==='/oidc/operations/mutate'){
          counters.mutations=(counters.mutations??0)+1;
          assert.deepEqual(Object.keys(q).sort(),['action','command','subject_token']);
          const revision=req.headers['if-match'],key=req.headers['idempotency-key'];assert.match(revision,/^"[0-9]+"$/);assert.ok(key);
          if(state.writeFault==='denied')return send(403,{secret:'PRIVATE_CANARY'});
          if(state.writeFault==='precondition')return send(428,{});if(state.writeFault==='revision')return send(412,{});
          const fingerprint=JSON.stringify([q.action,q.command,revision]),identity=JSON.stringify([client.productId,claims.sub,key]);
          const old=mutationReceipts.get(identity);if(old){if(old.fingerprint!==fingerprint)return send(409,{});return send(200,old.body);}
          if(!state.staffAuthorized||state.staffRole!=='owner')return send(403,{});
          if(revision!=='"'+state.staffRevision+'"')return send(412,{});
          if(!['grant','revoke','transfer'].includes(q.action)||q.command.subject==='opr_00000000-0000-0000-0000-000000000099')return send(409,{});
          state.staffRevision=String(BigInt(state.staffRevision)+1n);
          const owner={subject:claims.sub,display_name:'Owner',role:'owner',effective:true};
          const target={subject:q.command.subject,display_name:'Target',role:q.action==='grant'?q.command.role:'owner',effective:true};
          if(q.action==='transfer'){state.staffRole=q.command.previous_owner_role==='member'?'member':null;state.staffAuthorized=state.staffRole!==null;owner.role='member';}
          const items=q.action==='revoke'?[owner]:q.action==='transfer'&&q.command.previous_owner_role==='revoked'?[target]:[owner,target];
          const body={product_id:client.productId,enabled:true,revision:state.staffRevision,owner_count:items.filter(m=>m.role==='owner').length,owner_missing:false,recommended_owner_count:2,items};
          mutationReceipts.set(identity,{fingerprint,body});staffEvents.push({product_id:client.productId,event_id:randomUUID(),revision:state.staffRevision,action:'operations.'+q.action,occurred_at:new Date().toISOString(),subject:q.command.subject});
          if(state.writeFault==='drop'){res.destroy();return;}if(state.writeFault==='malformed-json'){res.writeHead(200,{'content-type':'application/json'});return res.end('{broken');}
          if(state.writeFault==='product')body.product_id='wrong';
          return send(200,body);
        }
        assert.ok(Object.keys(q).every(key => ['subject_token', 'limit', 'cursor'].includes(key)));
        if (url.pathname === '/oidc/operations/access') {
          counters.staffAccess = (counters.staffAccess ?? 0) + 1;
          return send(200, { product_id: state.staffFault === 'product' ? 'wrong' : client.productId, subject: state.staffFault === 'subject' ? 'wrong' : claims.sub,
            authorized: state.staffAuthorized, role: state.staffAuthorized ? state.staffRole : null,
            revision: state.staffFault === 'revision' ? '1.5' : state.staffRevision, owner_missing: false });
        }
        if (url.pathname === '/oidc/operations/members') {
          if (!state.staffAuthorized || state.staffRole !== 'owner') return send(403, {});
          if (state.directoryFault === 'http-conflict') return send(409, {});
          const owner = { subject: claims.sub, display_name: 'Fixture Operator', role: 'owner', effective: true };
          const member = { subject: 'opr_00000000-0000-0000-0000-000000000002', display_name: 'Fixture Staff', role: 'member', effective: true };
          return send(200, { product_id: client.productId, revision: state.directoryFault === 'revision' ? '2' : state.staffRevision, enabled: true, owner_missing: false,
            owner_count: 1, recommended_owner_count: 2, items: q.cursor ? [state.directoryFault === 'duplicate' ? owner : member] : [owner],
            nextCursor: state.directoryFault === 'loop' ? 'page-2' : q.cursor ? null : 'page-2' });
        }
        return send(404, {});
      }
      if (url.pathname === '/oidc/token') {
        const raw = Buffer.from((req.headers.authorization ?? '').slice(6), 'base64').toString('utf8');
        const split = raw.indexOf(':'), clientId = decodeURIComponent(raw.slice(0, split)), credential = decodeURIComponent(raw.slice(split + 1));
        if (clients.get(clientId)?.credential !== credential) return send(401, { error: 'invalid_client', detail: 'PRIVATE_CANARY' });
        let body = ''; for await (const chunk of req) body += chunk;
        const q = new URLSearchParams(body);
        if (state.outage) return send(503, { error: 'PRIVATE_CANARY' });
        if (q.get('grant_type') === 'authorization_code') {
          const code = codes.get(q.get('code')); codes.delete(q.get('code'));
          if (!code || code.clientId !== clientId || q.get('redirect_uri') !== clients.get(clientId).redirect || createHash('sha256').update(q.get('code_verifier') ?? '').digest('base64url') !== code.challenge) return send(400, { error: 'invalid_grant' });
          return send(200, await bundle(clientId, code.sid, code.nonce));
        }
        if (q.get('grant_type') === 'refresh_token') {
          counters.refreshes++;
          const previous = refreshes.get(q.get('refresh_token')); refreshes.delete(q.get('refresh_token'));
          if (!previous || previous.clientId !== clientId) return send(400, { error: 'invalid_grant' });
          if (state.refreshWait) await state.refreshWait;
          return send(200, await bundle(clientId, previous.sid, previous.nonce));
        }
        if (q.get('grant_type') === 'urn:ietf:params:oauth:grant-type:token-exchange') {
          counters.exchanges++;
          if(options.writes&&!q.has('subject_token')){
            counters.services=(counters.services??0)+1;
            if(clients.get(clientId).plane!=='customer')return send(403,{});
            const product=clients.get(clientId).product,scope=q.get('scope'),workspace=q.get('workspace_id');
            assert.equal(q.get('audience'),'vxture');assert.ok(scope==='provisioning:read'||scope==='tool:vxture');assert.equal(scope==='provisioning:read',workspace===null);
            const fields={act:{sub:state.serviceFault==='product'?'wrong':product},mode:state.serviceFault==='mode'?'obo':'service',scope:state.serviceFault==='scope'?'wrong':scope,...(workspace?{workspace_id:state.serviceFault==='workspace'?'wrong':workspace,org_id:'fixture-org',tenant_id:'00000000-0000-0000-0000-000000000088'}:{})};
            if(state.serviceFault==='subject')fields.sub='usr_foreign';
            if(state.serviceFault==='read-workspace')fields.workspace_id='foreign';
            return send(200,{token_type:'Bearer',access_token:await sign(fields,'vxture',state.serviceFault==='expired'?{exp:1}:{}),expires_in:300});
          }
          const claims = access.get(q.get('subject_token'));
          if (!claims || q.get('audience') !== 'vxture' || q.get('scope') !== 'tool:vxture') return send(400, { error: 'invalid_grant' });
          return send(200, { token_type: 'Bearer', access_token: await sign({ sub: claims.sub, org_id: claims.active_org, workspace_id: claims.active_workspace, act: { sub: clients.get(clientId).product }, mode: 'obo', scope: 'tool:vxture' }, 'vxture') });
        }
        return send(400, { error: 'unsupported_grant_type' });
      }
      if (url.pathname === '/oidc/end_session') { res.writeHead(303, { location: url.searchParams.get('post_logout_redirect_uri') }); return res.end(); }
      send(404, {});
    } catch { res.writeHead(500); res.end(); }
  });
  const platform = createServer(async (req, res) => {
    try {
      const token = (req.headers.authorization ?? '').replace('Bearer ', '');
      const { payload } = await jwtVerify(token, createLocalJWKSet({ keys: jwks }), { issuer, audience: 'vxture', algorithms: ['RS256'] });
      const url = new URL(req.url, platformOrigin), product = payload.act.sub;
      if(options.writes&&['/usage/consume','/provisioning/ack','/platform/provisioning'].includes(url.pathname)){
        const send=(status,body)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(body));};
        assert.equal(payload.mode,'service');assert.equal(payload.sub,undefined);
        if(url.pathname==='/platform/provisioning'){
          assert.equal(payload.scope,'provisioning:read');
          assert.equal(payload.workspace_id,undefined);
          return send(200,{release_channel:'stable',applicable:true,items:state.provisioningItems,nextCursor:state.provisioningCursor});
        }
        assert.equal(payload.scope,'tool:vxture');let text='';for await(const chunk of req)text+=chunk;const body=JSON.parse(text);assert.equal(body.product,product);assert.equal(body.workspace_id,payload.workspace_id);
        if(url.pathname==='/usage/consume'){
          counters.consumes=(counters.consumes??0)+1;assert.equal(body.intent,'report');assert.equal(typeof body.amount,'string');const key=JSON.stringify([product,body.workspace_id,body.idempotency_key]);const fingerprint=JSON.stringify(body);let receipt=usageReceipts.get(key);if(receipt&&receipt.fingerprint!==fingerprint)return send(409,{});const replayed=Boolean(receipt);
          if(!receipt){receipt={fingerprint,body:{event_id:randomUUID(),gated:state.usageFault==='gated',consumed:Number(body.amount),remaining_total:1,per_pool_breakdown:[]}};usageReceipts.set(key,receipt);counters.usageFacts=(counters.usageFacts??0)+1;}
          if(state.usageFault==='drop'){res.destroy();return;}if(state.usageFault==='malformed')return send(200,{secret:'PRIVATE_CANARY'});return send(200,{...receipt.body,replayed});
        }
        counters.acks=(counters.acks??0)+1;
        assert.equal(body.status,'ready');
        assert.ok(Number.isSafeInteger(body.seq)&&body.seq>=1);
        assert.equal(body.release_channel,'stable');
        const key=JSON.stringify([product,body.workspace_id,body.seq,body.delivery_id]);
        const replayed=ackReceipts.has(key);
        const ack=ackReceipts.get(key)??{workspace_id:body.workspace_id,product,acked_at:new Date().toISOString(),binding:'bound',seq:body.seq,current_seq:body.seq,release_channel:'stable'};
        ackReceipts.set(key,ack);
        if(state.ackFault==='drop'){res.destroy();return;}if(state.ackFault==='product')return send(200,{...ack,product:'wrong',replayed});return send(200,{...ack,replayed});
      }
      if (payload.mode !== 'obo'  || !payload.sub || !payload.org_id || !payload.workspace_id || payload.scope !== 'tool:vxture') throw Error();
      const base = { product, workspace_id: payload.workspace_id, org_id: payload.org_id };
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      if (url.pathname === '/platform/entitlements') { counters.commercial++; assert.equal(url.searchParams.get('workspace_id'), payload.workspace_id); assert.equal(url.searchParams.get('product'), product);
        return res.end(JSON.stringify({ ...base, status: null, tier: state.tier, bundled: state.bundled, trial_ends_at: null, current_period_end: null, cancel_at_period_end: false, data_retention_until: null, limits: state.customerLimits, quota_pools: state.customerPools })); }
      if (url.pathname === '/platform/product-access') { counters.seats++; assert.equal(url.search, ''); return res.end(JSON.stringify({ ...base, subject: payload.sub, allowed: state.allowed })); }
      res.end('{}');
    } catch { if (!res.headersSent) res.writeHead(403); res.end(); }
  });
  const hosts = [];
  async function host(product, clientId, credential, plane = 'customer', productId = undefined) {
    let app;
    const server = createServer(async (req, res) => {
      try {
        const controller = new AbortController(); res.on('close', () => controller.abort());
        let bytes = ''; for await (const chunk of req) { bytes += chunk; if (bytes.length > 20000) { res.writeHead(413); return res.end(); } }
        const request = new Request(base + req.url, { method: req.method, headers: req.headers, ...(bytes ? { body: bytes } : {}), signal: controller.signal });
        if (options.page && (req.url === '/' || req.url === '/operations')) { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(options.page); }
        if (options.browserCode && req.url === '/client.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(options.browserCode); }
        const response = await app.handle(request);
        for (const value of response.headers.getSetCookie()) res.appendHeader('set-cookie', value);
        res.writeHead(response.status, Object.fromEntries([...response.headers].filter(([key]) => key !== 'set-cookie')));
        if (!response.body) return res.end();
        const reader = response.body.getReader();
        try { while (!res.destroyed) { const result = await reader.read(); if (result.done) break; res.write(result.value); } }
        finally { await reader.cancel().catch(() => {}); }
        res.end();
      } catch { if (!res.headersSent) res.writeHead(503); res.end(); }
    });
    const base = await listen(server); hosts.push(server);
    const authPrefix = plane === 'workforce' ? '/operations/auth' : '/auth';
    clients.set(clientId, { credential, redirect: base + authPrefix + '/callback', product, plane, productId });
    const config = { ...(options.resources?{resourceMetrics:options.resources}:{}), productCode: product, issuer, clientId, plane, environment: 'stable', configGeneration: 1,
      deploymentId: 'fixture-deployment', appOrigin: base, redirectUri: base + authPrefix + '/callback', postLogoutRedirectUri: base + (plane === 'workforce' ? '/operations' : '/'),
      ...(plane === 'workforce' ? { productId } : { platformBaseUrl: platformOrigin }), sessionTtlSeconds: 3600 };
    const ports = { redis, authorization: async () => library.basicClientAuthorization(clientId, credential), ...(plane === 'workforce' ? { ...(options.writes?{writes:{verifyStepUp:async()=>{if(state.stepUpEffect)await state.stepUpEffect();return state.stepUp;},audit:async event=>{if(state.writeAuditFault||state.writeAuditAfter&&event.result==='committed')throw Error('PRIVATE_CANARY');writeAudit.push(event);}}}:{}), policy: {
      permits: async (_association, action, resource) => { if (state.policyChangesRevision) state.staffRevision = '2'; if (state.policyEffect) await state.policyEffect(); return state.policyAllowed && (action === 'members.read' && resource === null || action === 'content.read' && resource === 'fixture-resource' || Boolean(options.resources) && ['resources.read','usage.read','costs.read'].includes(action) && resource===null || Boolean(options.writes)&&(['members.grant','members.revoke','members.transfer'].includes(action)&&resource==='opr_00000000-0000-0000-0000-000000000002'||action==='members.events'&&resource===null)); },
      audit: async event => { if (state.auditFault) throw Error('PRIVATE_CANARY'); audit.push(event); },
    } } : {}) };
    const factory = plane === 'workforce' ? library.createWorkforceApp : library.createCustomerApp;
    app = factory(config, ports); apps.push(app);
    return { app, config, base, authPrefix, cookieName: app.cookieName, createWorker() { const worker = factory(config, ports); apps.push(worker); return worker; } };
  }
  try {
    await docker('run', '--detach', '--name', container, '--network', 'none', '--read-only', '--cap-drop', 'ALL', '--user', '999:999', '--entrypoint', 'redis-server', redisImage, '--save', '', '--appendonly', 'no');
    await waitForRedis(command);
    issuer = await listen(idp); platformOrigin = await listen(platform);
    const first = await host('fixturea', 'fixture:a', 'fixture:credential:a'), second = await host('fixtureb', 'fixture:b', 'fixture:credential:b');
    const staff = options.workforce ? await host('fixturea', 'fixture:a-ops', 'fixture:credential:a-ops', 'workforce', '00000000-0000-0000-0000-00000000000a') : null;
    const otherStaff = options.workforce ? await host('fixtureb', 'fixture:b-ops', 'fixture:credential:b-ops', 'workforce', '00000000-0000-0000-0000-00000000000b') : null;
    return { first, second, staff, otherStaff, state, counters, audit, writeAudit, redis, command, sign, issuer, keys, jwks, container,
      version: async () => (await docker('exec', container, 'redis-server', '--version')).match(/v=([^ ]+)/)?.[1],
      async close() { for (const app of apps) app.dispose(); await Promise.all([...hosts, idp, platform].map(stopServer)); await docker('rm', '--force', container); },
    };
  } catch (error) { for (const app of apps) app.dispose(); await Promise.all([...hosts, idp, platform].filter(s => s.listening).map(stopServer)); await docker('rm', '--force', container).catch(() => {}); throw error; }
}
export async function beginLogin(host) {
  const start = await host.app.handle(new Request(host.base + (host.authPrefix ?? '/auth') + '/login?returnTo=' + (host.config.plane === 'workforce' ? '/operations' : '/')));
  assert.equal(start.status, 303);
  const binding = start.headers.getSetCookie()[0].split(';')[0];
  const authorized = await fetch(start.headers.get('location'), { redirect: 'manual' });
  assert.equal(authorized.status, 303);
  const callbackUrl = authorized.headers.get('location');
  return { start, binding, callbackUrl };
}
export async function loginRoundTrip(host) {
  const { start, binding, callbackUrl } = await beginLogin(host);
  const finish = await host.app.handle(new Request(callbackUrl, { headers: { cookie: binding } }));
  const cookie = finish.headers.getSetCookie().find(v => v.startsWith(host.cookieName + '=') && !v.includes('Max-Age=0'))?.split(';')[0];
  return { start, binding, callbackUrl, finish, cookie };
}

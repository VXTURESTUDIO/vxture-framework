import { randomUUID } from "node:crypto";
import type { ConfigurationRegistry } from "@vxturestudio/app-framework/contracts";
import { createConfigurationService, type ConfigurationTarget } from "./configuration.js";
import { createPostgresConfigurationStore, configurationSchemaSql, type ConfigurationPgPool } from "./configuration-postgres.js";
import { createPostgresProductRoleStore, productRoleSchemaSql } from "./roles-postgres.js";
import { createProductRoleService } from "./roles.js";
import { createProductRolePermissionPort, createProductRoleAdministrationAccess, type ProductRolePermissionHost } from "./role-permissions.js";
import { createProductPermissionResolver, type ProductActionDefinition } from "./permissions.js";
import { createAuditService } from "./audit.js";
import { createPostgresAuditStore, auditSchemaSql, createConfigurationAuditDrain } from "./audit-postgres.js";
import { createOperationsHttpSecurity, type OperationsHttpHost } from "./http-security.js";
import { createConfigurationHttpHandler } from "./http.js";
import { createProductRoleHttpHandler } from "./roles-http.js";
import { createAuditHttpHandler } from "./audit-http.js";

export interface ProductGovernanceOptions {
 readonly pool:ConfigurationPgPool;readonly schema:string;readonly registry:ConfigurationRegistry;
 readonly actions:readonly ProductActionDefinition[];
 readonly qualification:Omit<ProductRolePermissionHost,"audit">;
 readonly http:OperationsHttpHost;
 precedence(target:ConfigurationTarget):Promise<readonly ConfigurationTarget[]>;
}
/** Request-scoped product governance. One live qualification + persisted local role authority for
 * configuration, permissions, audit and integration dependency checks. No first-owner bootstrap.
 */
export function createPostgresProductGovernance(options:ProductGovernanceOptions){
 const rolesStore=createPostgresProductRoleStore(options.pool,options.schema),auditStore=createPostgresAuditStore(options.pool,options.schema);
 const host:ProductRolePermissionHost={current:()=>options.qualification.current(),resourceAllowed:(fact,resource)=>options.qualification.resourceAllowed(fact,resource),
  audit:event=>auditStore.append(event.context,{id:randomUUID(),occurredAt:new Date().toISOString(),subject:event.subject,action:event.action,
   resourceType:event.resource?.type??null,resourceKey:event.resource?.key??null,result:event.result==="unavailable"?"unknown":event.result,correlationId:randomUUID(),revision:event.stamp}),
 };
 const port=createProductRolePermissionPort(rolesStore,host),permissions=createProductPermissionResolver(options.actions,port);
 const configuration=createConfigurationService(options.registry,createPostgresConfigurationStore(options.pool,options.schema,target=>options.precedence(target)),{
  async resolve(target,write){const grant=await permissions.resolve(write?"configuration.manage":"configuration.read",{type:"configuration",key:target.level+":"+target.scope});return {context:grant.context,subject:grant.subject,stamp:grant.stamp,permitted:true};},
 });
 const roles=createProductRoleService(options.actions.map(action=>action.id),rolesStore,createProductRoleAdministrationAccess(rolesStore,host,{read:"roles.read",manage:"roles.manage"}));
 const audit=createAuditService(auditStore,{
  async resolve(exporting){
   const grant=await permissions.resolve(exporting?"audit.export":"audit.read",null),fact=await port.current();
   // Explicit global audit scope is distinct from having an action grant.
   const scopes=fact.scopes.audit??[];
   const after=await permissions.resolve(exporting?"audit.export":"audit.read",null);
   if(grant.stamp!==after.stamp||grant.subject!==after.subject)throw Error("Audit authority changed");
   return {context:grant.context,subject:grant.subject,stamp:grant.stamp,allowed:true,resourceKeys:scopes.includes("*")?null:scopes};
  },
 });
 const security=createOperationsHttpSecurity(options.http);
 return Object.freeze({permissions,configuration,roles,audit,
  configurationHttp:createConfigurationHttpHandler(configuration,security),rolesHttp:createProductRoleHttpHandler(roles,security),auditHttp:createAuditHttpHandler(audit,security),
  auditDrain:createConfigurationAuditDrain(options.pool,options.schema),
  migrationSql:configurationSchemaSql(options.schema)+"\n"+productRoleSchemaSql(options.schema)+"\n"+auditSchemaSql(options.schema),
 });
}

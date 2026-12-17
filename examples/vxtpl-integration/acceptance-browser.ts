import { createAcceptanceBrowserRuntime, type AcceptanceBrowserRuntimeOptions } from "@vxturestudio/app-framework/client";
/** Product browser root supplies a verified opaque session partition and existing CSRF getter.
 * Use runtime.adapter AFTER enter; replace the rendered adapter whenever enter changes the scope.
 * No product registration or platform credential is accepted here.
 */
export function bindAcceptanceBrowser(options:AcceptanceBrowserRuntimeOptions){
 const runtime=createAcceptanceBrowserRuntime(options);
 return {
  session(partition:string,scope?:{scopeKey:string;generation:number}){
   runtime.enter(partition,scope);return runtime.adapter;
  },
  logout(){runtime.clear(true);},
  dispose(){runtime.dispose();},
 };
}

/** Browser root uses the same fixed same-origin routes as acceptance-server.ts.
 * Keep the server module out of the browser graph; repeat only these public route strings.
 */
export function createProductAcceptanceBrowser(options:Omit<AcceptanceBrowserRuntimeOptions,"reportPath"|"verificationPath">){
 return bindAcceptanceBrowser({...options,reportPath:"/api/operations/integration/report",verificationPath:"/api/operations/integration/verification"});
}

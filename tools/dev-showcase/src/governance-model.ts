import { defineConfigurationRegistry, defineProductCapabilities, type ConfigurationValues } from "@vxturestudio/app-framework/contracts";
import type { ConfigurationPresentation } from "@vxturestudio/app-framework/pages";
/** Product-owned business schema for the private development sample only. */
export const governanceRegistry = defineConfigurationRegistry({ revision: "sample-schema-2", definitions: {
        "work.executionEnabled": { type: "boolean", default: true, merge: "and", layers: ["product"], consumer: "work-runner", timing: "current_fence" },
        "work.reviewRequired": { type: "boolean", default: false, merge: "or", layers: ["product", "workspace"], consumer: "work-review", timing: "next_execution" },
        "work.parallelLimit": { type: "number", default: 8, merge: "min", min: 1, max: 8, layers: ["product", "workspace"], consumer: "work-runner", timing: "next_execution" },
        "work.mode": { type: "enum", default: "guided", options: ["guided", "focused"], merge: "replace", layers: ["product", "workspace"], consumer: "work-editor", timing: "display" },
        "product.welcomeMessage": { type: "string", default: "Ready for your next task", min: 1, max: 160, merge: "replace", layers: ["product"], consumer: "workspace-home", timing: "display" },
        "work.exportEnabled": { type: "boolean", default: true, merge: "and", layers: ["product", "workspace"], consumer: "work-export", timing: "current_fence" },
        "runtime.timeoutSeconds": { type: "number", default: 120, min: 10, max: 120, merge: "min", layers: ["product"], consumer: "work-runner", timing: "next_execution" },
    } });
export const configurationPresentation: Readonly<Record<string, ConfigurationPresentation>> = {
    "work.executionEnabled": { label: "\u542f\u7528\u5de5\u4f5c\u6267\u884c", description: "\u505c\u7528\u540e\u62d2\u7edd\u65b0\u6267\u884c\uff0c\u5df2\u6709\u8bf7\u6c42\u4ecd\u53ef\u67e5\u8be2\u56de\u6267\u3002", group: "capabilities" },
    "work.reviewRequired": { label: "\u7ed3\u679c\u9700\u8981\u590d\u6838", description: "\u4ea7\u54c1\u8981\u6c42\u590d\u6838\u65f6\uff0c\u7a7a\u95f4\u4e0d\u80fd\u5173\u95ed\u3002", group: "general" },
    "work.parallelLimit": { label: "\u5e76\u884c\u5de5\u4f5c\u4e0a\u9650", description: "\u7a7a\u95f4\u53ef\u8fdb\u4e00\u6b65\u964d\u4f4e\u4ea7\u54c1\u4e1a\u52a1\u4e0a\u9650\uff0c\u4e0d\u4ee3\u8868\u5e73\u53f0\u989d\u5ea6\u3002", group: "capabilities" },
    "work.mode": { label: "\u9ed8\u8ba4\u5de5\u4f5c\u6a21\u5f0f", description: "\u65b0\u5de5\u4f5c\u7684\u4e1a\u52a1\u6d41\u7a0b\u6a21\u5f0f\uff0c\u4e0d\u662f\u5b57\u53f7\u6216\u9875\u9762\u5bbd\u5ea6\u504f\u597d\u3002", group: "general" },
    "product.welcomeMessage": { label: "\u5de5\u4f5c\u5f15\u5bfc\u8bf4\u660e", description: "\u672c\u4ea7\u54c1\u7684\u4e1a\u52a1\u5f15\u5bfc\u6587\u6848\uff0c\u53ea\u5728\u4ea7\u54c1\u5c42\u8bbe\u7f6e\u3002", group: "general" },
    "work.exportEnabled": { label: "\u5141\u8bb8\u4e1a\u52a1\u5bfc\u51fa", description: "\u5141\u8bb8\u5bfc\u51fa\u4e0d\u4ee3\u8868\u6388\u6743\uff0c\u4ecd\u9700\u5f53\u524d\u7528\u6237\u7684\u5bf9\u8c61\u64cd\u4f5c\u6743\u9650\u3002", group: "capabilities" },
    "runtime.timeoutSeconds": { label: "\u6267\u884c\u65f6\u9650\uff08\u79d2\uff09", description: "\u53ea\u5f71\u54cd\u4e0b\u6b21\u6267\u884c\uff0c\u4e0d\u91cd\u542f\u5df2\u6709\u4efb\u52a1\u3002", group: "runtime" },
};
export const initialProductValues: ConfigurationValues = { "work.parallelLimit": 4, "work.reviewRequired": true };
export const sampleOperationsActor = "opr_11111111-1111-4111-8111-111111111111", sampleOperationsMember = "opr_22222222-2222-4222-8222-222222222222";
export const sampleWorkspaceActor = "member_sample_admin", sampleWorkspaceMember = "member_sample_collaborator";
export const operationsActions = ["configuration.read", "configuration.manage", "roles.read", "roles.manage", "audit.read", "audit.export", "content.read", "content.manage"];
export const workspaceActions = ["workspace.settings.read", "workspace.settings.manage", "workspace.roles.read", "workspace.roles.manage", "work.read", "work.execute"];
export const productCapabilities = defineProductCapabilities([
    { id:"work-management",label:"\u5de5\u4f5c\u7ba1\u7406",description:"\u7ba1\u7406\u5de5\u4f5c\u5217\u8868\u3001\u76ee\u6807\u4e0e\u8349\u7a3f\u3002",category:"\u5de5\u4f5c\u534f\u4f5c",version:"1.0.0",state:"enabled",entryPoints:["/frame/work"],permissionActions:["work.read"],dependencies:[],configurationKeys:["work.mode"] },
    { id:"work-execution",label:"\u5de5\u4f5c\u6267\u884c",description:"\u6267\u884c\u5de5\u4f5c\u5e76\u8ffd\u8e2a\u8fdb\u5c55\u548c\u7ed3\u679c\u3002",category:"\u5de5\u4f5c\u534f\u4f5c",version:"1.0.0",state:"enabled",entryPoints:["/frame/work"],permissionActions:["work.execute"],dependencies:[],configurationKeys:["work.executionEnabled","work.parallelLimit","work.reviewRequired","runtime.timeoutSeconds"],enabledBy:"work.executionEnabled" },
],governanceRegistry,[...operationsActions,...workspaceActions]);
export const actionLabels: Readonly<Record<string, string>> = { "configuration.read": "\u8bfb\u53d6\u4ea7\u54c1\u914d\u7f6e", "configuration.manage": "\u53d1\u5e03\u4ea7\u54c1\u914d\u7f6e", "roles.read": "\u8bfb\u53d6\u8fd0\u8425\u89d2\u8272", "roles.manage": "\u7ba1\u7406\u8fd0\u8425\u89d2\u8272", "audit.read": "\u8bfb\u53d6\u4ea7\u54c1\u5ba1\u8ba1", "content.read": "\u8bfb\u53d6\u4ea7\u54c1\u5185\u5bb9", "workspace.settings.read": "\u8bfb\u53d6\u7a7a\u95f4\u914d\u7f6e", "workspace.settings.manage": "\u53d1\u5e03\u7a7a\u95f4\u914d\u7f6e", "workspace.roles.read": "\u8bfb\u53d6\u7a7a\u95f4\u89d2\u8272", "workspace.roles.manage": "\u7ba1\u7406\u7a7a\u95f4\u89d2\u8272", "work.read": "\u8bfb\u53d6\u5de5\u4f5c", "work.execute": "\u6267\u884c\u5de5\u4f5c" };

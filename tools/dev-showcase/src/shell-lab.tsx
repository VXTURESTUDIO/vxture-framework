"use client";
import { useCallback, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Field, FieldGroup, FieldLabel, Input, NativeSelect, SectionHeader, StatusBadge, ViewHeader, WorkbenchLayout } from "@vxture/design-system";
import { GateSessionBoundary } from "@vxturestudio/app-framework/gates/react";
import { AuxiliaryHost, type AuxiliaryPresentation } from "@vxturestudio/app-framework/auxiliary/react";
import { type AccessDecision, type Plane } from "@vxturestudio/app-framework/contracts";
import { useShellInspectorTarget, type ProductShellPageProps } from "@vxturestudio/app-framework/shell/react";
import { ShowcaseProductShell } from "./product-shell";

function Draft({ auxiliary = false }: { auxiliary?: boolean }) {
  const [value, setValue] = useState("");
  return <FieldGroup><Field><FieldLabel htmlFor={auxiliary ? "auxiliary-draft" : "shell-draft"}>{auxiliary ? "\u8f85\u52a9\u8349\u7a3f" : "\u9875\u9762\u8349\u7a3f"}</FieldLabel><Input id={auxiliary ? "auxiliary-draft" : "shell-draft"} value={value} onChange={event => setValue(event.target.value)} /><p className="text-body-small text-muted-foreground">{auxiliary ? "\u5207\u6362\u5bb9\u5668\u4fdd\u7559\u540c\u4e00\u8349\u7a3f\uff1b\u5173\u95ed\u8f85\u52a9\u533a\u4e0d\u4ee3\u8868\u53d6\u6d88\u4efb\u52a1\u3002" : "\u540c\u8303\u56f4\u6062\u590d\u4fdd\u7559\u8349\u7a3f\uff1b\u8303\u56f4\u53d8\u66f4\u65f6\u6e05\u9664\u65e7\u5b9e\u4f8b\u3002"}</p></Field></FieldGroup>;
}
function TaskInspector({ children }: { children: React.ReactNode }) {
  const target = useShellInspectorTarget();
  return <WorkbenchLayout inspectorTarget={target} mainLabel={"\u4e3b\u4efb\u52a1"} inspectorLabel={"\u4efb\u52a1\u8fdb\u5c55"} main={children} inspector={<div className="flex flex-col gap-lg"><SectionHeader title={"\u6267\u884c\u7ed3\u8bba"} family="title" size="sm" icon="shield-check" /><StatusBadge tone="info">{"\u7b49\u5f85\u6267\u884c"}</StatusBadge><p className="text-body-small text-muted-foreground">{"\u5e38\u9a7b\u9762\u677f\u4fdd\u7559\u6b64\u4f4d\u7f6e\uff0c\u8f85\u52a9\u5185\u5bb9\u4e0d\u80fd\u66ff\u6362\u5b83\u3002"}</p></div>} />;
}
function LabContent({ plane, focused, inspector, onPause, onChangeScope }: { plane: Plane; focused: boolean; inspector: boolean; onPause: () => void; onChangeScope: () => void }) {
  const [open, setOpen] = useState(false), [presentation, setPresentation] = useState<AuxiliaryPresentation>("dock");
  const prefix = plane === "workforce" ? "/operations/frame" : "/frame";
  const main = <div className="flex min-h-0 flex-col gap-lg"><SectionHeader title={"\u5f53\u524d\u4e3b\u4efb\u52a1"} family="title" size="default" icon="workspace" /><Draft /><div className="flex flex-wrap gap-sm"><Button variant="outline" onClick={onPause}>{"\u6a21\u62df\u4f1a\u8bdd\u6062\u590d"}</Button><Button variant="outline" onClick={onChangeScope}>{"\u5207\u6362\u6837\u672c\u8303\u56f4"}</Button></div></div>;
  return <div className="flex h-full min-h-0 flex-col gap-lg"><ViewHeader title={"\u5916\u58f3\u4e0e\u9762\u677f"} description={"\u5f00\u53d1\u4ea4\u4e92\u6837\u672c\uff1a\u4e0d\u521b\u5efa\u5e73\u53f0\u4f1a\u8bdd\uff0c\u4e0d\u6267\u884c\u4e1a\u52a1\u5199\u5165\u3002"} secondary={<Badge>{"\u672c\u5730\u6837\u672c"}</Badge>} action={<><Button variant="outline" nativeButton={false} render={<a href={prefix + (focused ? "/shell-lab" : "/focus")} />}>{focused ? "\u5de5\u4f5c\u5916\u58f3" : "\u4e13\u6ce8\u5916\u58f3"}</Button><Button variant="outline" nativeButton={false} render={<a href={prefix + "/shell-lab" + (inspector ? "" : "?inspector=1")} />}>{inspector ? "\u65e0\u68c0\u67e5\u5668" : "\u5e38\u9a7b\u68c0\u67e5\u5668"}</Button></>} />
    <div className="flex flex-wrap items-center gap-md"><Field><FieldLabel htmlFor="auxiliary-mode">{"\u8f85\u52a9\u5bb9\u5668"}</FieldLabel><NativeSelect id="auxiliary-mode" value={presentation} onChange={event => setPresentation(event.target.value as AuxiliaryPresentation)}><option value="dock">{"\u505c\u9760"}</option><option value="drawer">{"\u53f3\u4fa7\u62bd\u5c49"}</option><option value="page">{"\u4e3b\u533a\u72ec\u7acb"}</option></NativeSelect></Field><Button onClick={() => setOpen(true)}>{"\u6253\u5f00\u8f85\u52a9\u533a"}</Button></div>
    <AuxiliaryHost open={open} presentation={presentation} title={"\u9875\u9762\u8f85\u52a9"} description={"\u8f85\u52a9\u5185\u5bb9\u4e0e\u4e3b\u4efb\u52a1\u5206\u5f00\uff0c\u5e38\u9a7b\u8fdb\u5c55\u4f18\u5148\u3002"} closeLabel={"\u5173\u95ed\u8f85\u52a9\u533a"} onOpenChange={setOpen} content={<Card><CardHeader><CardTitle>{"\u8f85\u52a9\u5185\u5bb9"}</CardTitle></CardHeader><CardContent><Draft auxiliary /></CardContent></Card>}>
      {inspector ? <TaskInspector>{main}</TaskInspector> : main}
    </AuxiliaryHost>
  </div>;
}
export function ShellLabPage({ plane, inspector, ...page }: ProductShellPageProps & { plane: Plane; inspector: boolean }) {
  const [generation, setGeneration] = useState(1), [paused, setPaused] = useState(false), [available, setAvailable] = useState(true);
  const scopeKey = "shell_lab_" + plane;
  const decision: AccessDecision = paused ? { state: "reauthentication-required", plane, reason: "reauthentication-required" } : { state: "allowed", plane, scopeKey, generation, authorityRevision: plane === "workforce" ? "1" : null };
  const availability = useCallback((value: boolean) => setAvailable(value), []);
  return <GateSessionBoundary plane={plane} context={{ scopeKey, generation }} decision={decision} productName="RUYIN WORK" welcomeName={plane === "workforce" ? "RUYIN WORK ADMIN" : "RUYIN WORK"} locale="zh-CN" onRecheck={() => setPaused(false)} onAvailabilityChange={availability} routes={{ signin: plane === "customer" ? "/frame/gate?state=signin" : "/operations/frame/gate?state=signin" }}>
    <ShowcaseProductShell {...page} plane={plane}><LabContent plane={plane} focused={page.page?.shell === "focus"} inspector={inspector} onPause={() => setPaused(true)} onChangeScope={() => setGeneration(value => value + 1)} /><span className="sr-only" role="status">{available ? "\u8bf7\u6c42\u53ef\u7528" : "\u8bf7\u6c42\u5df2\u6682\u505c"}</span></ShowcaseProductShell>
  </GateSessionBoundary>;
}

"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Card, CardContent, SectionHeader, StatusBadge } from "@vxture/design-system";
import { OPERATIONS_DIAGNOSTIC_CHECKS, type DiagnosticObservation } from "../contracts/diagnostics.js";
import type { OperationsDiagnosticsAdapter } from "./OperationsDiagnosticsPage.js";
/** Product-local checks are composed by their owning management page, never platform acceptance. */
export function InternalGovernanceCheck({id,adapter}:{id:"configuration.read"|"permissions.read"|"audit.read";adapter?:OperationsDiagnosticsAdapter|undefined}){
 const check=OPERATIONS_DIAGNOSTIC_CHECKS.find(c=>c.id===id)!;
 const [result,setResult]=useState<DiagnosticObservation|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>{setResult(null);setMessage("");return()=>pending.current?.abort();},[id,adapter]);
 async function read(){if(!adapter||busy)return;const controller=new AbortController();pending.current=controller;setBusy(true);setMessage("");
  try{const snapshot=await adapter.read(AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]));if(controller.signal.aborted)return;
   if(snapshot.schemaVersion!==1||!snapshot.scopeKey||!Number.isSafeInteger(snapshot.generation)||!Array.isArray(snapshot.observations))throw Error();
   const observation=snapshot.observations.find(o=>o.id===id);if(!observation)throw Error();setResult(observation);
  }catch{if(!controller.signal.aborted)setMessage("\u68c0\u67e5\u72b6\u6001\u6682\u4e0d\u53ef\u8bfb\uff0c\u8bf7\u7a0d\u540e\u5237\u65b0\u3002");}finally{if(!controller.signal.aborted)setBusy(false);}
 }
 const labels={not_configured:"\u672a\u63a5\u5165",not_checked:"\u672a\u68c0\u67e5",running:"\u68c0\u67e5\u4e2d",passed:"\u5df2\u6838\u9a8c",failed:"\u672a\u901a\u8fc7",unknown:"\u7ed3\u679c\u672a\u77e5"};
 return <Card appearance="brand"><CardContent className="flex flex-col gap-md"><SectionHeader title={check.label} description={check.purpose} level={2} divider={false} action={<div className="flex items-center gap-md"><StatusBadge tone={result?.state==="passed"?"success":result?.state==="failed"?"danger":result?.state==="unknown"?"warning":"neutral"}>{result?labels[result.state]:"\u5c1a\u672a\u8bfb\u53d6"}</StatusBadge><Button variant="outline" disabled={!adapter||busy} onClick={read}>{busy?"\u8bfb\u53d6\u4e2d\u2026":"\u5237\u65b0\u68c0\u67e5"}</Button></div>} /><p className="text-body-small text-muted-foreground">{check.expected}</p>{result&&<p className="text-body-small">{result.detail}</p>}{result?.receiptId&&<p className="break-words font-mono text-body-small">{result.receiptId}</p>}{message&&<p role="status" className="text-body-small text-warning-text">{message}</p>}</CardContent></Card>;
}

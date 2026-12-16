"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GateEntryBoundary, GatePage, PublicEntryPage } from "@vxturestudio/app-framework/gates/react";
import type { PublicEntryShellProps } from "@vxturestudio/app-framework/gates/react";
import { CUSTOMER_GATE_STATES, WORKFORCE_GATE_STATES, type GateSelection } from "@vxturestudio/app-framework/gates";
import { safePlaneReturnTo, type AccessDecision, type Plane } from "@vxturestudio/app-framework/contracts";
import { createEntryAccessClient } from "@vxturestudio/app-framework/client";
import { framePrefix } from "./frame-registry";

type Chrome = Omit<PublicEntryShellProps, "children">;
const entryEndpoint = (plane: Plane) => plane === "workforce" ? "/api/operations/dev/entry" : "/api/dev/entry";

/** Development fixture only: no token, employee identity or platform session. */
export async function clearFrameEntry(plane: Plane) {
  const response = await fetch(entryEndpoint(plane), { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "sign-out" }), signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Sample sign-out unavailable");
}

/** Redirect is kept in the local host; the reusable gate does not own routing. */
function EnterShell({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(href); }, [href, router]);
  return null;
}

export function FrameEntryFlow({ plane, view, state, chrome, returnTo }: {
  plane: Plane; view: "landing" | "gate" | "access" | "callback"; state: string | null; chrome: Chrome; returnTo?: string | null;
}) {
  const router = useRouter();
  const prefix = framePrefix(plane);
  const zh = chrome.locale === "zh-CN";
  const [decision, setDecision] = useState<AccessDecision | null>(null);
  const [checkRevision, setCheckRevision] = useState(0);
  const safeTarget = safePlaneReturnTo(plane, returnTo ?? prefix + "/overview");
  const target = safeTarget === "/" || safeTarget === "/operations" ? prefix + "/overview" : safeTarget;
  const accessHref = prefix + "/access?returnTo=" + encodeURIComponent(target);
  useEffect(() => {
    if (view !== "access" && view !== "callback") return;
    const controller = new AbortController(), client = createEntryAccessClient(plane, { endpoint: entryEndpoint(plane) });
    setDecision(null);
    void (async () => {
      try {
        if (view === "callback") {
          // Local sample only. Production hosts use the independent registered OIDC RP.
          const response = await fetch(entryEndpoint(plane), { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "sign-in" }), signal: controller.signal });
          if (!response.ok) throw Error();
          if (!controller.signal.aborted) router.replace(accessHref);
        } else {
          const result = await client.read(controller.signal);
          if (!controller.signal.aborted) setDecision(result);
        }
      } catch { if (!controller.signal.aborted) setDecision({ state: "unavailable", plane, reason: "identity-unavailable" }); }
    })();
    return () => { controller.abort(); client.dispose(); };
  }, [accessHref, checkRevision, plane, router, view]);

  const shared = {
    ...chrome,
    welcomeName: plane === "workforce" ? "RUYIN WORK ADMIN" : "RUYIN WORK",
    ...(plane === "customer" ? { accountCenter: { label: zh ? "\u8d26\u53f7\u4e2d\u5fc3" : "Account center", href: "https://accounts.vxture.com" } } : {}),
    positioning: plane === "customer" ? "YOUR WORK, CONNECTED" : "PRODUCT OPERATIONS",
    description: zh ? (plane === "customer" ? "\u8fde\u63a5\u4e1a\u52a1\u3001\u534f\u4f5c\u4e0e\u667a\u80fd\u80fd\u529b" : "\u7ba1\u7406\u4ea7\u54c1\u80fd\u529b\u3001\u5185\u5bb9\u4e0e\u914d\u7f6e") : (plane === "customer" ? "Work, collaboration and intelligence, connected" : "Product capabilities, content and configuration"),
    descriptionSecondary: zh ? "\u7edf\u4e00\u5165\u53e3\uff0c\u8fde\u63a5\u6bcf\u4e00\u9879\u5de5\u4f5c" : "ONE FRAMEWORK. CONNECTED EXPERIENCES.",
    accountSummary: {
      title: zh ? (plane === "customer" ? "\u5168\u5c40\u7edf\u4e00\u8d26\u53f7" : "\u5185\u90e8\u5458\u5de5\u8d26\u53f7") : (plane === "customer" ? "One connected account" : "Employee account"),
      description: zh ? (plane === "customer" ? "\u8d26\u53f7\u3001\u5355\u4f4d\u4e0e\u5de5\u4f5c\u7a7a\u95f4\uff0c\u4e00\u5904\u8fde\u63a5" : "\u4f7f\u7528\u5df2\u83b7\u6388\u6743\u7684\u5458\u5de5\u8d26\u53f7\u8fdb\u5165\u4ea7\u54c1\u8fd0\u8425\u7aef") : (plane === "customer" ? "Your account, organization and workspace, connected" : "Use your authorized employee account"),
    },
  };
  if (view === "landing") return <PublicEntryPage {...shared} plane={plane}
    title={zh ? (plane === "customer" ? "\u5982\u5f71 \xb7 \u6a21\u677f\u667a\u80fd\u4f53" : "\u5982\u5f71 \xb7 \u4ea7\u54c1\u8fd0\u8425") : (plane === "customer" ? "Ruyin workspace" : "Ruyin product operations")}
    hint={zh ? (plane === "customer" ? "\u767b\u5f55\u540e\u7ee7\u7eed\u60a8\u7684\u5de5\u4f5c" : "\u767b\u5f55\u540e\u8fdb\u5165\u4ea7\u54c1\u8fd0\u8425\u7a7a\u95f4") : "Sign in to continue"}
    enterHref={accessHref} enterLabel={zh ? (plane === "customer" ? "\u8fdb\u5165\u5de5\u4f5c\u7a7a\u95f4" : "\u8fdb\u5165\u8fd0\u8425\u7a7a\u95f4") : (plane === "workforce" ? "Enter product operations" : "Enter workspace")} />;

  const props = { ...shared,
    routes: { signin: prefix + "/callback?returnTo=" + encodeURIComponent(target), restart: prefix + "/landing", ...(plane === "customer" ? { workspace: prefix + "/gate?state=workspace", activate: prefix + "/gate?state=subscription", subscription: prefix + "/gate?state=renew" } : {}) },
    onRecheck: () => { setDecision(null); setCheckRevision(value => value + 1); router.replace(accessHref); },
  };
  if (view === "gate") {
    const states: readonly string[] = plane === "customer" ? CUSTOMER_GATE_STATES : WORKFORCE_GATE_STATES;
    const selected = state && states.includes(state) ? state : "signin";
    return <GatePage {...props} selection={{ plane, state: selected } as GateSelection} />;
  }
  return <GateEntryBoundary {...props} plane={plane} decision={decision}><EnterShell href={target} /></GateEntryBoundary>;
}

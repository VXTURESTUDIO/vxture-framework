"use client";

import { Banner } from "@vxture/design-system";
import { useRef, useState } from "react";
import { navigateProductSession } from "../client/session-navigation.js";
import type { ProductPlane } from "../contracts/index.js";
import type { GateLocale } from "../gates/index.js";

export function useProductLogout(plane: ProductPlane) {
  const pending = useRef(false);
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");

  function signOut() {
    if (pending.current) return;
    pending.current = true;
    setStatus("pending");
    void navigateProductSession(plane, "logout").catch(() => {
      pending.current = false;
      setStatus("error");
    });
  }

  return { status, signOut };
}

/** Shared feedback for the standard header and custom product surfaces. */
export function ProductSessionActionFeedback({ action, locale, pending }: {
  readonly action: "logout" | "switch-tenant";
  readonly locale: GateLocale;
  readonly pending?: boolean;
}) {
  const label = locale === "zh-CN"
    ? (action === "logout" ? "\u9000\u51fa\u767b\u5f55" : "\u5207\u6362\u5de5\u4f5c\u7a7a\u95f4")
    : (action === "logout" ? "sign out" : "switch workspaces");
  return <Banner tone={pending ? "neutral" : "warning"} title={locale === "zh-CN"
    ? (pending ? `\u6b63\u5728${label}\u2026` : `\u65e0\u6cd5${label}\uff0c\u8bf7\u91cd\u8bd5\u3002`)
    : (pending ? `Requesting to ${label}\u2026` : `Could not ${label}. Please try again.`)} />;
}

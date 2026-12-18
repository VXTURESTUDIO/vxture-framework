"use client";
import { useMemo } from "react";
import {
  ProductAuditWorkspace,
  ProductRuntimePage,
  type ProductAuditAdapter,
  type ProductRuntimeAdapter,
} from "@vxturestudio/app-framework/pages/react";
import { governanceClient, SampleTools } from "./governance-pages";
export function FrameOperationsMonitoring({
  view,
  scenario = "normal",
  navigate,
}: {
  view: "runtime" | "audit";
  scenario?: string;
  navigate: (href: string) => void;
}) {
  const adapters = useMemo(() => {
    const client = governanceClient(
      "workforce",
      "organization-default",
      scenario,
    );
    const call = async (op: string, signal: AbortSignal, body?: unknown) => {
      const bootstrap = await client.bootstrap(signal);
      const value = await client.call(op, signal, body);
      if (
        op === "runtime" &&
        (value.scopeKey !== bootstrap.context.scopeKey ||
          value.generation !== bootstrap.context.generation)
      )
        throw Error("Runtime scope changed");
      return value;
    };
    return {
      audit: {
        query: (filter, signal) => call("audit-query", signal, { filter }),
        export: (filter, signal) => call("audit-export", signal, { filter }),
      } satisfies ProductAuditAdapter,
      runtime: {
        read: (signal) => call("runtime", signal),
      } satisfies ProductRuntimeAdapter,
    };
  }, [scenario]);
  const tools = (
    <SampleTools
      scenario={scenario}
      path={"/operations/frame/" + view}
      navigate={navigate}
    />
  );
  return view === "runtime" ? (
    <ProductRuntimePage adapter={adapters.runtime} tools={tools} />
  ) : (
    <ProductAuditWorkspace adapter={adapters.audit} tools={tools} />
  );
}

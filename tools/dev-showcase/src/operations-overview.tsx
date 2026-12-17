"use client";
import { useMemo } from "react";
import { OperationsOverviewPage } from "@vxturestudio/app-framework/pages/react";
import {
  parseOperationsOverview,
  type OperationsOverviewAdapter,
} from "@vxturestudio/app-framework/contracts";
import { governanceClient, SampleTools } from "./governance-pages";
/** Product-host example. Reads the same local governance services as the configuration pages. */
export function FrameOperationsOverview({
  scenario = "normal",
  navigate,
}: {
  scenario?: string;
  navigate: (href: string) => void;
}) {
  const adapter = useMemo<OperationsOverviewAdapter>(() => {
    const client = governanceClient(
      "workforce",
      "organization-default",
      scenario,
    );
    return {
      async read(signal) {
        const bootstrap = await client.bootstrap(signal);
        if (!bootstrap.sample || bootstrap.context.plane !== "workforce")
          throw Error("Invalid sample scope");
        const value = parseOperationsOverview(
          await client.call("overview", signal),
        );
        if (
          value.scopeKey !== bootstrap.context.scopeKey ||
          value.generation !== bootstrap.context.generation
        )
          throw Error("Overview scope changed");
        return value;
      },
    };
  }, [scenario]);
  return (
    <OperationsOverviewPage
      adapter={adapter}
      navigate={(destination) => navigate("/operations/frame/" + destination)}
      tools={
        <SampleTools
          scenario={scenario}
          path="/operations/frame/overview"
          navigate={navigate}
        />
      }
    />
  );
}

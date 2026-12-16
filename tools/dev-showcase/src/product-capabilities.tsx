"use client";
import { useMemo } from "react";
import {
  ProductCapabilitiesPage,
  type ProductCapabilitiesAdapter,
} from "@vxturestudio/app-framework/pages/react";
import { governanceClient, SampleTools } from "./governance-pages";
export function FrameProductCapabilities({
  scenario = "normal",
  navigate,
}: {
  scenario?: string;
  navigate: (href: string) => void;
}) {
  const adapter = useMemo<ProductCapabilitiesAdapter>(() => {
    const client = governanceClient(
      "workforce",
      "organization-default",
      scenario,
    );
    return {
      async read(signal) {
        const bootstrap = await client.bootstrap(signal);
        const value = await client.call("capabilities", signal);
        if (
          value.scopeKey !== bootstrap.context.scopeKey ||
          value.generation !== bootstrap.context.generation
        )
          throw Error("Capability scope changed");
        return value;
      },
    };
  }, [scenario]);
  return (
    <ProductCapabilitiesPage
      adapter={adapter}
      onConfigure={(definition) =>
        navigate(
          "/operations/frame/config-capabilities?capability=" +
            encodeURIComponent(definition.id),
        )
      }
      onEntry={navigate}
      tools={
        <SampleTools
          scenario={scenario}
          path="/operations/frame/capabilities"
          navigate={navigate}
        />
      }
    />
  );
}

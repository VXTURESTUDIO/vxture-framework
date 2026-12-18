"use client";
import { useMemo } from "react";
import { ProductContentWorkspace } from "@vxturestudio/app-framework/pages/react";
import {
  ProductContentError,
  type ProductContentAdapter,
  type ProductContentJournal,
  type ProductContentCommand,
  type ProductContentVersion,
} from "@vxturestudio/app-framework/contracts";
import {
  Field,
  FieldLabel,
  Textarea,
  DetailList,
  DetailRow,
} from "@vxture/design-system";
import { governanceClient, SampleTools } from "./governance-pages";
type Body = { body: string };
const empty = () => ({ body: "" });
export function FrameProductContent({
  scenario = "normal",
  navigate,
}: {
  scenario?: string;
  navigate: (href: string) => void;
}) {
  const { adapter, journal } = useMemo(() => {
    const client = governanceClient(
      "workforce",
      "organization-default",
      scenario,
    );
    let scope = "";
    const journal: ProductContentJournal<Body> = {
      read() {
        const raw = sessionStorage.getItem("vxf:content:pending:" + scope);
        if (raw && raw.length > 131072) throw Error();
        return raw ? JSON.parse(raw) : null;
      },
      write(command) {
        const key = "vxf:content:pending:" + scope;
        if (command) sessionStorage.setItem(key, JSON.stringify(command));
        else sessionStorage.removeItem(key);
      },
    };
    const call = async (
      operation: string,
      signal: AbortSignal,
      body?: unknown,
    ) => {
      try {
        return await client.call(operation, signal, body);
      } catch (e) {
        const code = (e as { code?: string }).code;
        throw new ProductContentError(
          code === "denied" ||
            code === "conflict" ||
            code === "not_found" ||
            code === "unknown_outcome"
            ? code
            : "unavailable",
        );
      }
    };
    const adapter: ProductContentAdapter<Body> = {
      async list(signal) {
        const boot = await client.bootstrap(signal);
        scope = boot.context.scopeKey;
        return call("content", signal);
      },
      history: (id, signal) => call("content-history", signal, { id }),
      apply: (command, signal) => call("content-apply", signal, { command }),
      reconcile: (command, signal) =>
        call("content-reconcile", signal, { command }),
    };
    return { adapter, journal };
  }, [scenario]);
  return (
    <ProductContentWorkspace
      adapter={adapter}
      journal={journal}
      empty={empty}
      tools={
        <SampleTools
          scenario={scenario}
          path="/operations/frame/content"
          navigate={navigate}
        />
      }
      editor={(value, onChange, disabled) => (
        <Field>
          <FieldLabel>{"\u6b63\u6587\u5185\u5bb9"}</FieldLabel>
          <Textarea
            aria-label={"\u6b63\u6587\u5185\u5bb9"}
            value={value.body}
            maxLength={20000}
            disabled={disabled}
            onChange={(e) => onChange({ body: e.target.value })}
          />
        </Field>
      )}
      preview={(draft) => (
        <DetailList>
          <DetailRow label={"\u6807\u9898"}>{draft.title}</DetailRow>
          <DetailRow label={"\u8bf4\u660e"}>{draft.summary}</DetailRow>
          <DetailRow label={"\u6b63\u6587"}>{draft.data.body}</DetailRow>
        </DetailList>
      )}
    />
  );
}

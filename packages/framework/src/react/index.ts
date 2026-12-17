"use client";

import { createContext, createElement, useContext } from "react";
import type { ReactNode } from "react";
import { parseSessionSnapshot } from "../contracts/index.js";
import type { SessionSnapshot } from "../contracts/index.js";

const SnapshotContext = createContext<SessionSnapshot | null>(null);
export interface FrameworkProviderProps {
  readonly snapshot: SessionSnapshot;
  readonly children?: ReactNode;
}
/** Controlled presentation state. The host owns loading, fetching and authorization. */
export function FrameworkProvider({ snapshot, children }: FrameworkProviderProps) {
  return createElement(SnapshotContext.Provider, { value: parseSessionSnapshot(snapshot) }, children);
}
export function useFrameworkSnapshot(): SessionSnapshot {
  const snapshot = useContext(SnapshotContext);
  if (!snapshot) throw new Error("FrameworkProvider is required");
  return snapshot;
}

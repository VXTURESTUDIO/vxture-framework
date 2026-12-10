"use client";
import { createContext } from "react";
/** Undefined means standalone; null means the shell dock is mounting. */
export const ShellInspectorContext = createContext<HTMLElement | null | undefined>(undefined);

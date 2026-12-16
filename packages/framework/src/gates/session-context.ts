"use client";
import { createContext } from "react";
/** UI interaction lock only. The host remains responsible for request cancellation and API guards. */
export const ProtectedInteractionContext = createContext(false);

"use client";
export { FrameworkFrame } from "./frame";
import { useEffect } from "react";

/** Isolated, local-only overlay shared with standalone architecture HTML. */
export function DevShowcase() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return;
    if (document.getElementById("vxf-dev-navigator-script")) return;
    const script = document.createElement("script");
    script.id = "vxf-dev-navigator-script";
    script.src = "/__dev/navigator.js";
    script.async = true;
    document.body.appendChild(script);
  }, []);
  return null;
}

import { productLocalPath, productPlane, SESSION_NAVIGATION_MEDIA, type ProductPlane } from "../contracts/index.js";

function navigationLocation(value: unknown): string {
  if (typeof value !== "string" || value.length > 8192) throw new Error("Invalid session destination");
  if (value.startsWith("/")) return productLocalPath(value).href;
  const url = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "[::1]"];
  if (url.username || url.password || (url.protocol !== "https:" &&
    !(url.protocol === "http:" && loopback.includes(window.location.hostname) && loopback.includes(url.hostname)))) {
    throw new Error("Invalid session destination");
  }
  return url.href;
}

/** Send the browser's same-origin proof and navigate only after server acknowledgement. */
export async function navigateProductSession(plane: ProductPlane, action: "logout" | "switch-tenant", body?: URLSearchParams) {
  if (action === "switch-tenant" && plane !== "customer") throw new Error("Invalid session action");
  const path = action === "logout" ? `${productPlane(plane).authPrefix}/logout` : "/auth/switch-tenant";
  const response = await fetch(path, {
    method: "POST", credentials: "same-origin", mode: "same-origin", redirect: "error",
    cache: "no-store", referrerPolicy: "same-origin", signal: AbortSignal.timeout(15000),
    headers: { accept: SESSION_NAVIGATION_MEDIA }, body: body ?? null,
  });
  if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== SESSION_NAVIGATION_MEDIA) {
    throw new Error("Session action unavailable");
  }
  const { location } = await response.json() as { location?: unknown };
  window.location.replace(navigationLocation(location));
}

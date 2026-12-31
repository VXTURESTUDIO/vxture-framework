import { productLocalPath, parseProductRoutePolicy, productPlane, safePlaneReturnTo, type ProductPlane, type ProductRoutePolicy } from "./planes.js";

export const SESSION_NAVIGATION_MEDIA = "application/vnd.vxture.session-navigation+json";
export type SignInFailure = "cancelled" | "callback" | "unavailable";

export function signInFailure(value: unknown): SignInFailure | undefined {
  return value === "cancelled" || value === "callback" || value === "unavailable" ? value : undefined;
}

function customerDestination(raw: string | null | undefined, fallback: string, routePolicy: ProductRoutePolicy): string {
  const safe = safePlaneReturnTo("customer", raw, routePolicy);
  const path = productLocalPath(safe).pathname;
  return path === "/" || /^\/(?:auth|api|gate|operations|_next)(?:\/|$)/i.test(path) ? fallback : safe;
}

/** The host supplies its business destination. The framework owns the navigation handshake. */
export function createProductAccessNavigation(plane: ProductPlane, defaultDestination?: string, routePolicy: ProductRoutePolicy = []) {
  routePolicy = parseProductRoutePolicy(routePolicy);
  const config = productPlane(plane);
  const fallback = config.operations ? config.home : customerDestination(defaultDestination, "/home", routePolicy);
  const destination = (raw?: string | null) => config.operations
    ? safePlaneReturnTo(plane, raw, routePolicy)
    : customerDestination(raw, fallback, routePolicy);

  function gateHref(raw?: string | null) {
    const target = destination(raw);
    return config.operations ? target : `/gate?from=${encodeURIComponent(target)}`;
  }

  return Object.freeze({
    destination,
    gateHref,
    signInHref(raw?: string | null, switchUser = false) {
      return `${config.authPrefix}/login?returnTo=${encodeURIComponent(gateHref(raw))}${switchUser ? "&switch=1" : ""}`;
    },
    failureHref(raw: string | null | undefined, failure: SignInFailure) {
      const target = new URL(safePlaneReturnTo(plane, raw, routePolicy), "https://product.invalid");
      if (config.operations) {
        target.searchParams.set("result", failure);
        return target.pathname + target.search + target.hash;
      }
      const intended = target.pathname === "/gate" ? target.searchParams.get("from") : raw;
      return `${gateHref(intended)}&result=${failure}`;
    },
  });
}

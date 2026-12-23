import type { SignInFailure } from "@vxturestudio/app-framework/contracts";

/** Finish a browser callback using only the destination recovered from its verified handshake. */
export async function productBrowserCallback(
  response: Response,
  navigation: { failureHref(returnTo: string | undefined, failure: SignInFailure): string },
): Promise<Response> {
  if (![400, 409, 503].includes(response.status)) return response;
  const problem = await response.clone().json().catch(() => null) as { error?: unknown; returnTo?: unknown } | null;
  const error = problem?.error;
  let failure: SignInFailure;
  if (response.status === 503 && (error === "authentication_failed" || error === "unavailable") ||
    response.status === 409 && error === "scope_switch_unavailable") {
    failure = "unavailable";
  } else if (response.status === 400 &&
    (error === "cancelled" || error === "invalid_callback" || error === "authentication_failed" || error === "session_revoked")) {
    failure = error === "cancelled" ? "cancelled" : "callback";
  } else {
    return response;
  }

  const destination = typeof problem?.returnTo === "string" ? problem.returnTo : undefined;
  const headers = new Headers({ location: navigation.failureHref(destination, failure), "cache-control": "no-store", "referrer-policy": "no-referrer" });
  for (const cookie of response.headers.getSetCookie()) headers.append("set-cookie", cookie);
  return new Response(null, { status: 303, headers });
}

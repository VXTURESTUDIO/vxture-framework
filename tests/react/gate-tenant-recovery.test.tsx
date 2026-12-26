import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ThemeProvider } from "@vxture/design-system";
import { createProductAccessNavigation } from "../../packages/framework/src/contracts/index.js";
import { CustomerGatePage, GatePage, PublicEntryPage } from "../../packages/framework/src/gates/react.js";

const personal = { organizationId: "10000000-0000-4000-a000-000000000100", workspaceId: "10000000-0000-4000-a000-000000000110" };
const organization = { organizationId: "10000000-0000-4000-a000-000000000200", workspaceId: "10000000-0000-4000-a000-000000000210" };
const destination = "/home/work?page=3#work";
const navigation = createProductAccessNavigation("customer", "/home");

afterEach(() => vi.unstubAllGlobals());

function openGate(state: "subscription" | "subscription-member" | "renew" | "renew-member" | "seat-required" | "signin" | "unavailable") {
  render(<ThemeProvider>
    <CustomerGatePage check={async () => ({ state })} navigation={navigation} destination={destination}
      productName="Example" positioning="EXAMPLE PRODUCT" description="连接业务与协作" descriptionSecondary="Connect work and collaboration" locale="en-US" brandHref="/" copyright="Example" legalLinks={[]} />
  </ThemeProvider>);
}

it("uses the shared member selector to switch from an unlicensed workspace and keeps the intended destination", async () => {
  const browser = userEvent.setup();
  const network = vi.fn(async (path: string, _init?: RequestInit) => {
    if (path === "/api/tenant-context/options") return Response.json({
      active: personal,
      choices: [
        { ...personal, organizationName: "Personal tenant", workspaceName: "Personal workspace", kind: "personal" },
        { ...organization, organizationName: "Example organization", workspaceName: "Organization workspace", kind: "organization", isDefault: true },
      ],
    });
    return new Response(null, { status: 503 });
  });
  vi.stubGlobal("fetch", network);
  openGate("subscription");
  expect(await screen.findByRole("link", { name: "Activate product" })).toBeVisible();
  await browser.click(await screen.findByRole("button", { name: "Switch tenant" }));
  const picker = within(await screen.findByRole("dialog", { name: "Switch tenant" }));
  expect(picker.getByRole("radio", { name: "Personal workspace" })).toBeChecked();
  expect(picker.getByText("Default after sign-in")).toBeVisible();
  await browser.click(picker.getByRole("radio", { name: /^Organization workspace/ }));
  expect(await screen.findByText("Could not switch workspaces. Please try again.")).toBeVisible();
  const request = network.mock.calls.find(([path]) => path === "/auth/switch-tenant");
  expect(request?.[1]?.method).toBe("POST");
  expect(Object.fromEntries(request?.[1]?.body as URLSearchParams)).toEqual({ ...organization, returnTo: destination });
});

it.each(["signin", "unavailable"] as const)("does not expose tenant options when the gate is %s", async state => {
  const network = vi.fn();
  vi.stubGlobal("fetch", network);
  openGate(state);
  await screen.findByRole(state === "signin" ? "link" : "button", { name: state === "signin" ? "Continue sign in" : "Check again" });
  expect(screen.queryByRole("button", { name: "Switch tenant" })).not.toBeInTheDocument();
  expect(network).not.toHaveBeenCalled();
});

it("displays product copy above and below the card and rejects incomplete full-page copy", () => {
  const props = {
    plane: "customer" as const, locale: "en-US" as const, productName: "Example", brandHref: "/",
    title: "Get started", hint: "Continue to the workspace", enterHref: "/gate", enterLabel: "Open workspace",
    positioning: "EXAMPLE PRODUCT", description: "连接业务与协作",
    descriptionSecondary: "Connect work and collaboration", copyright: "Example", legalLinks: [],
  };
  const view = render(<ThemeProvider><PublicEntryPage {...props} /></ThemeProvider>);
  const slogan = screen.getByText(props.positioning);
  const heading = screen.getByRole("heading", { name: props.title });
  const zh = screen.getByText(props.description);
  const en = screen.getByText(props.descriptionSecondary);
  expect(slogan.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(heading.compareDocumentPosition(zh) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(zh).toHaveAttribute("lang", "zh-CN");
  expect(en).toHaveAttribute("lang", "en-US");
  expect(zh.compareDocumentPosition(en) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  view.unmount();
  expect(() => GatePage({ ...props, description: "", selection: { plane: "customer", state: "signin" }, onRecheck() {} }))
    .toThrow("A product slogan and both value proposition translations are required");
});

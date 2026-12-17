import { ShowcaseShellStateProvider } from "../../../tools/dev-showcase/src/product-shell";
import { DevShowcase } from "@vxture-internal/dev-showcase";
import { Suspense, type ReactNode } from "react";
import { createPreferenceBootstrap } from "@vxturestudio/app-framework/shell/preferences/bootstrap";
import { DISPLAY_DEFAULTS, DISPLAY_LOCALES, DISPLAY_PREFERENCE_NAMESPACE } from "../../../tools/dev-showcase/src/display-preferences";
import './globals.css';
export const metadata={title:'Vxture Framework | Developer showcase',description:'Interactive framework examples using shared DS components. Local samples, no live platform writes.'};
// Bound the root client module itself: its loading can suspend before its children render.
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="zh-CN" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{__html:createPreferenceBootstrap({namespace:DISPLAY_PREFERENCE_NAMESPACE,initial:DISPLAY_DEFAULTS,locales:DISPLAY_LOCALES})}} /></head>
    <body>
      <Suspense fallback={null}>
        <ShowcaseShellStateProvider>{children}</ShowcaseShellStateProvider>
      </Suspense>
      <DevShowcase />
    </body>
  </html>;
}

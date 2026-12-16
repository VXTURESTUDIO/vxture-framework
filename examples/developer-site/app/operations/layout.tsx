import type { ReactNode } from "react";
import { showcaseDocument } from "../../../../tools/dev-showcase/src/document-identity";
export const metadata = showcaseDocument("workforce");
export default function Layout({ children }: { children: ReactNode }) { return children; }

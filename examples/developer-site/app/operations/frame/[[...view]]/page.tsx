import { FrameworkFrame } from "@vxture-internal/dev-showcase";
import { showcaseDocument } from "../../../../../../tools/dev-showcase/src/document-identity";
export async function generateMetadata({ params, searchParams }: { params: Promise<{ view?: string[] }>; searchParams: Promise<{ state?: string }> }) {
  return showcaseDocument("workforce", (await params).view, (await searchParams).state);
}
export default function Page() { return <FrameworkFrame plane="workforce" />; }

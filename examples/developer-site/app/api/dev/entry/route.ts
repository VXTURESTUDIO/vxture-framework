import { showcaseEntry } from "../../../../../../tools/dev-showcase/src/entry-server";
export const dynamic = "force-dynamic";
export const GET = (request: Request) => showcaseEntry(request, "customer");
export const POST = GET;

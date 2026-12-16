import { showcaseEntry } from "../../../../../../../tools/dev-showcase/src/entry-server";
export const dynamic = "force-dynamic";
export const GET = (request: Request) => showcaseEntry(request, "workforce");
export const POST = GET;

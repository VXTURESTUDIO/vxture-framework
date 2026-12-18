import { showcaseGovernance } from "../../../../../../tools/dev-showcase/src/governance-server";
export const dynamic="force-dynamic";
export const GET=(request:Request)=>showcaseGovernance(request,"customer");
export const POST=GET;

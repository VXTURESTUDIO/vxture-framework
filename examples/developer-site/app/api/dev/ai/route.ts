import {showcaseAi} from '../../../../../../tools/dev-showcase/src/ai-server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>showcaseAi(request,'customer');
export const POST=GET;

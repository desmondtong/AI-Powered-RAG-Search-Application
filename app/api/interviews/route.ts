import { interviewRoutes } from "../../lib/gapInterview/http";

const routes = interviewRoutes();
export const GET = routes.list;
export const POST = routes.start;

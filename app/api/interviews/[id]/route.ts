import { interviewRoutes } from "../../../lib/gapInterview/http";

const routes = interviewRoutes();
export const GET = routes.read;
export const DELETE = routes.remove;

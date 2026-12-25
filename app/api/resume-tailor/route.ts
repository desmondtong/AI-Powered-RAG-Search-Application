import { connection } from "next/server";
import { resumeTailorRoutes } from "../../lib/resumeTailor/http";

const routes = resumeTailorRoutes();

/** Whether tailoring is offered. Read per request, so a changed setting counts without a new build. */
export async function GET(req: Request) {
  await connection();
  return routes.status(req);
}
export const POST = routes.tailor;

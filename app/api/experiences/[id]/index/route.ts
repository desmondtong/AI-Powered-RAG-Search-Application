import {
  assertSameOriginMutation,
  experienceJson,
  getRouteSourceId,
  safeErrorResponse,
} from "../../../../lib/experience/apiRoutes";
import { indexExperienceRevision } from "../../../../lib/experience/apiService";
import { demoQuotaGuard, resolveWorkspaceContext } from "../../../../lib/workspace";

export async function POST(req: Request, context: { params: Promise<{ id?: string }> }) {
  try {
    assertSameOriginMutation(req);
    const sourceId = await getRouteSourceId(context);
    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const workspace = resolveWorkspaceContext(req);
    return experienceJson(await indexExperienceRevision(sourceId, body, workspace, { beforeIndexRun: demoQuotaGuard(workspace, "index") }));
  } catch (error) {
    return safeErrorResponse(error);
  }
}

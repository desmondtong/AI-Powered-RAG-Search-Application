import {
  assertSameOriginMutation,
  experienceJson,
  getRouteSourceId,
  safeErrorResponse,
} from "../../../../lib/experience/apiRoutes";
import { parseExperienceSource } from "../../../../lib/experience/apiService";
import { demoQuotaGuard, resolveWorkspaceContext } from "../../../../lib/workspace";

export async function POST(req: Request, context: { params: Promise<{ id?: string }> }) {
  try {
    assertSameOriginMutation(req);
    const sourceId = await getRouteSourceId(context);
    const workspace = resolveWorkspaceContext(req);
    return experienceJson(await parseExperienceSource(sourceId, workspace, { beforeModelCall: demoQuotaGuard(workspace, "parse") }));
  } catch (error) {
    return safeErrorResponse(error);
  }
}

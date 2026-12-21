import {
  assertSameOriginMutation,
  experienceJson,
  getRouteSourceId,
  safeErrorResponse,
} from "../../../../lib/experience/apiRoutes";
import { indexExperienceRevision } from "../../../../lib/experience/apiService";
import { demoQuotaGuard, resolveWorkspaceContext, withDemoErrorRecording } from "../../../../lib/workspace";

export const POST = withDemoErrorRecording("index", async (req: Request, context: { params: Promise<{ id?: string }> }) => {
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
});

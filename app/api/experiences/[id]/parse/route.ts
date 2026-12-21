import {
  assertSameOriginMutation,
  experienceJson,
  getRouteSourceId,
  safeErrorResponse,
} from "../../../../lib/experience/apiRoutes";
import { parseExperienceSource } from "../../../../lib/experience/apiService";
import { demoQuotaGuard, resolveWorkspaceContext, withDemoErrorRecording } from "../../../../lib/workspace";

export const POST = withDemoErrorRecording("parse", async (req: Request, context: { params: Promise<{ id?: string }> }) => {
  try {
    assertSameOriginMutation(req);
    const sourceId = await getRouteSourceId(context);
    const workspace = resolveWorkspaceContext(req);
    return experienceJson(await parseExperienceSource(sourceId, workspace, { beforeModelCall: demoQuotaGuard(workspace, "parse") }));
  } catch (error) {
    return safeErrorResponse(error);
  }
});

import {
  assertSameOriginMutation,
  experienceJson,
  getRouteSourceId,
  safeErrorResponse,
} from "../../../../lib/experience/apiRoutes";
import { extractExperienceSource } from "../../../../lib/experience/apiService";
import { resolveWorkspaceContext, withDemoErrorRecording } from "../../../../lib/workspace";

export const POST = withDemoErrorRecording("extract", async (req: Request, context: { params: Promise<{ id?: string }> }) => {
  try {
    assertSameOriginMutation(req);
    const sourceId = await getRouteSourceId(context);
    return experienceJson(await extractExperienceSource(sourceId, resolveWorkspaceContext(req)));
  } catch (error) {
    return safeErrorResponse(error);
  }
});

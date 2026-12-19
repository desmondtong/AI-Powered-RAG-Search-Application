import {
  assertSameOriginMutation,
  experienceJson,
  getRouteSourceId,
  safeErrorResponse,
} from "../../../../lib/experience/apiRoutes";
import { approveExperienceRevision } from "../../../../lib/experience/apiService";
import { resolveWorkspaceContext } from "../../../../lib/workspace";

export async function POST(req: Request, context: { params: Promise<{ id?: string }> }) {
  try {
    assertSameOriginMutation(req);
    const sourceId = await getRouteSourceId(context);
    return experienceJson(await approveExperienceRevision(sourceId, await req.json(), resolveWorkspaceContext(req)));
  } catch (error) {
    return safeErrorResponse(error);
  }
}

import {
  assertSameOriginMutation,
  experienceJson,
  getRouteSourceId,
  safeErrorResponse,
} from "../../../lib/experience/apiRoutes";
import { deleteExperienceSource, getExperienceSourceDetail } from "../../../lib/experience/apiService";
import { resolveWorkspaceContext } from "../../../lib/workspace";

export async function GET(req: Request, context: { params: Promise<{ id?: string }> }) {
  try {
    const sourceId = await getRouteSourceId(context);
    return experienceJson(await getExperienceSourceDetail(sourceId, resolveWorkspaceContext(req)));
  } catch (error) {
    return safeErrorResponse(error);
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ id?: string }> }) {
  try {
    assertSameOriginMutation(req);
    const sourceId = await getRouteSourceId(context);
    return experienceJson(await deleteExperienceSource(sourceId, resolveWorkspaceContext(req)));
  } catch (error) {
    return safeErrorResponse(error);
  }
}

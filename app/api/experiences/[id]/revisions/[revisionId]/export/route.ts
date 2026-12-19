import {
  experienceJson,
  getRouteSourceAndRevisionIds,
  safeErrorResponse,
} from "../../../../../../lib/experience/apiRoutes";
import { getExperienceRevisionExport } from "../../../../../../lib/experience/apiService";
import { resolveWorkspaceContext } from "../../../../../../lib/workspace";

export async function GET(
  req: Request,
  context: { params: Promise<{ id?: string; revisionId?: string }> },
) {
  try {
    const { sourceId, revisionId } = await getRouteSourceAndRevisionIds(context);
    return experienceJson(await getExperienceRevisionExport(sourceId, revisionId, resolveWorkspaceContext(req)));
  } catch (error) {
    return safeErrorResponse(error);
  }
}

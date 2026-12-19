import {
  assertSameOriginMutation,
  experienceJson,
  getRouteSourceId,
  safeErrorResponse,
} from "../../../../lib/experience/apiRoutes";
import { saveExperienceDraft } from "../../../../lib/experience/apiService";
import { resolveWorkspaceContext } from "../../../../lib/workspace";

export async function PATCH(req: Request, context: { params: Promise<{ id?: string }> }) {
  try {
    assertSameOriginMutation(req);
    const sourceId = await getRouteSourceId(context);
    return experienceJson(await saveExperienceDraft(sourceId, await req.json(), resolveWorkspaceContext(req)));
  } catch (error) {
    return safeErrorResponse(error);
  }
}

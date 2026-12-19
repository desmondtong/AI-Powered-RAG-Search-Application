import {
  assertSameOriginMutation,
  experienceJson,
  getRouteSourceId,
  safeErrorResponse,
} from "../../../../lib/experience/apiRoutes";
import { uploadExperienceSourceVersion } from "../../../../lib/experience/apiService";
import { assertDemoFileSize, assertDemoUploadLength, resolveWorkspaceContext } from "../../../../lib/workspace";

/** "Upload new version": a new file for an existing source, which keeps its ID and searchable version (design D2). */
export async function POST(req: Request, context: { params: Promise<{ id?: string }> }) {
  try {
    assertSameOriginMutation(req);
    const sourceId = await getRouteSourceId(context);
    const workspace = resolveWorkspaceContext(req);
    assertDemoUploadLength(req, workspace);
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return experienceJson({ error: { code: "file-required", message: "Experience source file is required." } }, { status: 400 });
    }
    assertDemoFileSize(file, workspace);
    return experienceJson(await uploadExperienceSourceVersion(sourceId, file, workspace));
  } catch (error) {
    return safeErrorResponse(error);
  }
}

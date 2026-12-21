import {
  assertSameOriginMutation,
  experienceJson,
  safeErrorResponse,
} from "../../lib/experience/apiRoutes";
import { listExperienceSources, uploadExperienceSourceFromFile } from "../../lib/experience/apiService";
import { assertDemoFileSize, assertDemoUploadLength, resolveWorkspaceContext, withDemoErrorRecording } from "../../lib/workspace";

export async function GET(req: Request) {
  try {
    return experienceJson(await listExperienceSources(resolveWorkspaceContext(req)));
  } catch (error) {
    return safeErrorResponse(error);
  }
}

export const POST = withDemoErrorRecording("upload", async (req: Request) => {
  try {
    assertSameOriginMutation(req);
    const workspace = resolveWorkspaceContext(req);
    assertDemoUploadLength(req, workspace);
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return experienceJson(
        {
          error: {
            code: "file-required",
            message: "Experience source file is required.",
          },
        },
        { status: 400 },
      );
    }

    assertDemoFileSize(file, workspace);
    return experienceJson(await uploadExperienceSourceFromFile(file, workspace), { status: 201 });
  } catch (error) {
    return safeErrorResponse(error);
  }
});

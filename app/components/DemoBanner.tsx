import { cookies, headers } from "next/headers";
import { DEMO_RENEWED_COOKIE, WORKSPACE_EXPIRES_AT_HEADER, WORKSPACE_ID_HEADER, isPublicDemo } from "@/app/lib/workspace/constants";
import DemoBannerView from "./DemoBannerView";

/**
 * The demo notice under the top bar (design D9). A request-time read of the proxy's headers, so the root layout renders
 * it inside `<Suspense>`; on the owner service it renders nothing.
 */
export default async function DemoBanner() {
  const requestHeaders = await headers();
  if (!isPublicDemo()) return null;
  const renewed = (await cookies()).get(DEMO_RENEWED_COOKIE)?.value === "1";
  return (
    <DemoBannerView
      hasWorkspace={Boolean(requestHeaders.get(WORKSPACE_ID_HEADER))}
      expiresAt={requestHeaders.get(WORKSPACE_EXPIRES_AT_HEADER)}
      renewed={renewed}
    />
  );
}

import { headers } from "next/headers";
import { IAP_EMAIL_HEADER, parseIapIdentity } from "@/app/lib/experience/workspace/account";
import { isPublicDemo } from "@/app/lib/workspace/constants";
import AccountMenu from "./AccountMenu";

/**
 * Reads the IAP identity for the account menu. It is the only request-time read in the shell, so the root layout
 * renders it inside `<Suspense>` and every route keeps a static shell (`cacheComponents`).
 */
export default async function AccountSlot() {
  const requestHeaders = await headers();
  // The demo service has no IAP in front of it, so an identity header there could only be forged: never read it.
  if (isPublicDemo()) return <AccountMenu identity={null} demo />;
  const identity = parseIapIdentity(requestHeaders.get(IAP_EMAIL_HEADER));
  return <AccountMenu identity={identity} />;
}

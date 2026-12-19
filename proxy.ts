import { NextResponse, type NextRequest } from "next/server";
import { handleDemoProxy } from "./app/lib/workspace/demoProxy";
import { isPublicDemo } from "./app/lib/workspace/constants";

/**
 * On the public demo service (`PUBLIC_DEMO=true`) every page and API request is tied to the visitor's anonymous session
 * and workspace (app/lib/workspace/demoProxy.ts); only a person opening a page can start one. On the owner service this
 * does nothing: IAP guards it and every request acts in the owner workspace.
 */
export async function proxy(request: NextRequest) {
  if (!isPublicDemo()) return NextResponse.next();
  return handleDemoProxy(request);
}

export const config = {
  // Pages and API routes; never build output, images or files in public/ (anything with an extension).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.[A-Za-z0-9]+$).*)"],
};

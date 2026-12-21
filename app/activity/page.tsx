import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PAGE_COLUMN, PageShell } from "@/app/components/PageShell";
import { ACTIVITY_PAGE } from "@/app/lib/experience/workspace/copy";
import { getSupabaseAdminClient } from "@/app/lib/supabaseServer";
import { isPublicDemo } from "@/app/lib/workspace/constants";
import { parseActivityRange, readDemoActivity, type DemoActivity } from "@/app/lib/workspace/demoActivity";
import ActivityView from "./ActivityView";

// Read per request (design D9): reload to refresh.
export const instant = false;

export const metadata: Metadata = { title: ACTIVITY_PAGE.title, robots: { index: false, follow: false } };

/**
 * The owner's Demo activity page (add-demo-analytics). Owner service only: on the demo service the proxy answers
 * /activity with 404 before it reaches here, and this check is the second lock. The data comes from one owner-only RPC
 * read with the service role, which the demo service does not hold.
 */
export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  // Request time only: never read during a prerender, and PUBLIC_DEMO is a runtime setting.
  await connection();
  if (isPublicDemo()) notFound();
  const days = parseActivityRange(query.days);

  let activity: DemoActivity | null = null;
  try {
    activity = await readDemoActivity(getSupabaseAdminClient(), days);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Failed to read demo activity");
  }

  return (
    <PageShell title={ACTIVITY_PAGE.title}>
      <div className={PAGE_COLUMN}>
        {activity ? (
          <ActivityView activity={activity} />
        ) : (
          <p role="alert" className="rounded-panel border border-hairline bg-raised p-5 text-body-md text-ink-secondary">
            {ACTIVITY_PAGE.loadFailed}
          </p>
        )}
      </div>
    </PageShell>
  );
}

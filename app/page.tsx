import type { Metadata } from "next";
import JdFitPanel from "./components/JdFitPanel";
import { PAGE_COLUMN, PageShell } from "./components/PageShell";
import { FIT_CHECK } from "./lib/experience/workspace/copy";

// The root layout's title template does not apply to a page in the same segment, so the full title is given here.
export const metadata: Metadata = { title: { absolute: "Fit Check · JD Fit Check" } };

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { check } = await searchParams;
  return (
    <PageShell title={FIT_CHECK.title}>
      <div className={PAGE_COLUMN}>
        <JdFitPanel initialCheckId={typeof check === "string" ? check : null} />
      </div>
    </PageShell>
  );
}

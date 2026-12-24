import type { Metadata } from "next";
import Link from "next/link";
import JdFitPanel from "./components/JdFitPanel";
import { PAGE_COLUMN, PageShell } from "./components/PageShell";
import { FIT_CHECK } from "./lib/experience/workspace/copy";
import { interviewOffer } from "./lib/gapInterview/offer";

// The root layout's title template does not apply to a page in the same segment, so the full title is given here.
export const metadata: Metadata = { title: { absolute: "Fit Check · JD Fit Check" } };

export default function Home() {
  return (
    <PageShell
      title={FIT_CHECK.title}
      aside={
        // How Fit Check works lives on Help, linked beside the heading as on the Experience page (F27).
        <Link href="/help#fit-check" className="text-body-md font-semibold text-cobalt hover:text-cobalt-hover hover:underline">
          {FIT_CHECK.howItWorks}
        </Link>
      }
    >
      <div className={PAGE_COLUMN}>
        {/* Not awaited, so the page stays prerendered; only the interview parts wait for the setting. */}
        <JdFitPanel offer={interviewOffer()} />
      </div>
    </PageShell>
  );
}

import type { Metadata } from "next";
import { PAGE_COLUMN, PageShell } from "@/app/components/PageShell";
import { INTERVIEW } from "@/app/lib/experience/workspace/copy";
import InterviewClient from "./InterviewClient";

export const instant = false;

export const metadata: Metadata = { title: INTERVIEW.title };

export default async function InterviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageShell title={INTERVIEW.title}>
      <div className={PAGE_COLUMN}>
        <InterviewClient key={id} interviewId={id} />
      </div>
    </PageShell>
  );
}

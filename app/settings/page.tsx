import type { Metadata } from "next";
import { SETTINGS_PAGE } from "@/app/lib/experience/workspace/copy";
import { PAGE_COLUMN, PageShell } from "@/app/components/PageShell";
import AppearanceSetting from "./AppearanceSetting";
import ReportDetailsSetting from "./ReportDetailsSetting";

export const metadata: Metadata = { title: SETTINGS_PAGE.title };

export default function SettingsPage() {
  return (
    <PageShell title={SETTINGS_PAGE.title}>
      <div className={PAGE_COLUMN}>
        <AppearanceSetting />
        <ReportDetailsSetting />
      </div>
    </PageShell>
  );
}

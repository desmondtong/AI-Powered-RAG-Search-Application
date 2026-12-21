// Relative imports only: the experience test build renders this component with Node, without the `@/` alias.
import { ACTIVITY_PAGE } from "../lib/experience/workspace/copy";
import {
  ACTIVITY_RANGES,
  formatBytes,
  formatVisitTime,
  percentOf,
  type ActivityFunnel,
  type DemoActivity,
} from "../lib/workspace/demoActivity";

const PANEL = "rounded-panel border border-hairline bg-raised p-5";
const SECTION_TITLE = "font-heading text-headline-md text-ink";
const TABLE = "w-full min-w-[36rem] border-collapse text-left text-body-sm";
const TH = "border-b border-hairline px-3 py-2 text-label-md font-semibold text-ink-secondary";
const TD = "border-b border-hairline px-3 py-2 text-ink";
const NUMBER = "tabular-nums text-right";

function Figure({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-body-sm text-ink-secondary">{label}</dt>
      <dd className="font-heading text-headline-lg tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function RangePicker({ days }: { days: number }) {
  return (
    <nav aria-label={ACTIVITY_PAGE.rangeLabel} className="flex gap-1 rounded-control border border-hairline bg-subtle p-1">
      {ACTIVITY_RANGES.map((range) => (
        <a
          key={range}
          href={`/activity?days=${range}`}
          aria-current={range === days ? "page" : undefined}
          className={`rounded-control px-3 py-1 text-label-md font-semibold ${
            range === days ? "bg-raised text-ink shadow-raised" : "text-ink-secondary hover:text-ink"
          }`}
        >
          {ACTIVITY_PAGE.range(range)}
        </a>
      ))}
    </nav>
  );
}

const FUNNEL_STEPS: Array<keyof ActivityFunnel> = ["opened", "fit_check", "uploaded", "indexed", "fit_check_after_index"];

function Funnel({ funnel }: { funnel: ActivityFunnel }) {
  return (
    <ol className="space-y-3">
      {FUNNEL_STEPS.map((step) => {
        const share = percentOf(funnel[step], funnel.opened);
        return (
          <li key={step} className="grid grid-cols-[minmax(9rem,14rem)_1fr_auto] items-center gap-3 text-body-sm">
            <span className="text-ink">{ACTIVITY_PAGE.funnel[step]}</span>
            <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-subtle">
              <span className="block h-full rounded-full bg-cobalt" style={{ width: `${share}%` }} />
            </span>
            <span className="tabular-nums text-ink-secondary">
              {funnel[step]} <span className="text-ink-muted">({share}%)</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function ActivityView({ activity }: { activity: DemoActivity }) {
  const { days, totals, sources, funnel, health, latest } = activity;
  const copy = ACTIVITY_PAGE;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-ink-secondary">{copy.rangeCaption(days)}</p>
        <RangePicker days={days} />
      </div>

      {totals.visitors === 0 && (
        <p role="status" className={`${PANEL} text-body-md text-ink-secondary`}>
          {copy.empty(days)}
        </p>
      )}

      <section aria-labelledby="activity-totals" className={PANEL}>
        <h2 id="activity-totals" className={`${SECTION_TITLE} mb-4`}>
          {copy.totalsTitle}
        </h2>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Figure label={copy.totals.visitors} value={totals.visitors} />
          <Figure label={copy.totals.fitCheckVisitors} value={totals.fit_check_visitors} />
          <Figure label={copy.totals.ownFileVisitors} value={totals.own_file_visitors} />
          <Figure label={copy.totals.signinRefusals} value={totals.signin_refusals} />
        </dl>
      </section>

      {sources.length > 0 && (
        <section aria-labelledby="activity-sources" className={PANEL}>
          <h2 id="activity-sources" className={`${SECTION_TITLE} mb-3`}>
            {copy.sourcesTitle}
          </h2>
          <div className="overflow-x-auto">
            <table className={TABLE}>
              <thead>
                <tr>
                  <th className={TH}>{copy.sourceColumns.source}</th>
                  <th className={`${TH} ${NUMBER}`}>{copy.sourceColumns.visitors}</th>
                  <th className={`${TH} ${NUMBER}`}>{copy.sourceColumns.fitCheck}</th>
                  <th className={`${TH} ${NUMBER}`}>{copy.sourceColumns.ownFile}</th>
                  <th className={TH}>{copy.sourceColumns.latest}</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((source) => (
                  <tr key={source.source}>
                    <td className={`${TD} font-semibold`}>{source.source}</td>
                    <td className={`${TD} ${NUMBER}`}>{source.visitors}</td>
                    <td className={`${TD} ${NUMBER}`}>{source.fit_check_visitors}</td>
                    <td className={`${TD} ${NUMBER}`}>{source.own_file_visitors}</td>
                    <td className={`${TD} text-ink-secondary`}>{formatVisitTime(source.latest_visit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {totals.visitors > 0 && (
        <section aria-labelledby="activity-funnel" className={PANEL}>
          <h2 id="activity-funnel" className={`${SECTION_TITLE} mb-4`}>
            {copy.funnelTitle}
          </h2>
          <Funnel funnel={funnel} />
        </section>
      )}

      <section aria-labelledby="activity-health" className={PANEL}>
        <h2 id="activity-health" className={`${SECTION_TITLE} mb-4`}>
          {copy.healthTitle}
        </h2>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Figure label={copy.health.signinRefusals} value={health.signin_refusals} />
          <Figure label={copy.health.quotaRefusals} value={health.quota_refusals} />
          <Figure label={copy.health.capRefusals} value={health.cap_refusals} />
          <Figure label={copy.health.errors} value={health.errors} />
          <Figure label={copy.health.modelCalls} value={copy.ofLimit(String(health.model_calls_today), String(health.daily_cap))} />
          <Figure
            label={copy.health.storage}
            value={copy.ofLimit(formatBytes(health.storage_used_bytes), formatBytes(health.storage_limit_bytes))}
          />
        </dl>
      </section>

      {latest.length > 0 && (
        <section aria-labelledby="activity-latest" className={PANEL}>
          <h2 id="activity-latest" className={`${SECTION_TITLE} mb-3`}>
            {copy.latestTitle}
          </h2>
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[56rem]`}>
              <thead>
                <tr>
                  {Object.values(copy.latestColumns).map((column) => (
                    <th key={column} className={TH}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {latest.map((visit, index) => (
                  <tr key={`${visit.created_at}-${index}`} data-test-visit={visit.is_test ? "true" : undefined}>
                    <td className={`${TD} whitespace-nowrap text-ink-secondary`}>{formatVisitTime(visit.created_at)}</td>
                    <td className={TD}>
                      <span className="font-semibold">{visit.source}</span>
                      {visit.is_test && (
                        <span className="ml-2 rounded-full border border-hairline bg-subtle px-2 py-0.5 text-label-md text-ink-secondary">
                          {copy.testBadge}
                        </span>
                      )}
                    </td>
                    <td className={TD}>{visit.device}</td>
                    <td className={TD}>{visit.os}</td>
                    <td className={TD}>{visit.browser}</td>
                    <td className={TD}>{visit.country}</td>
                    <td className={`${TD} max-w-56 truncate`} title={visit.network}>
                      {visit.network}
                    </td>
                    <td className={TD}>{copy.steps[visit.furthest_step] ?? visit.furthest_step}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <footer className="space-y-1 text-body-sm text-ink-secondary">
        <p>{copy.testReminder}</p>
        <p>
          {copy.attributionPrefix}
          <a href={copy.attributionHref} className="text-cobalt hover:text-cobalt-hover hover:underline" rel="noreferrer">
            {copy.attributionName}
          </a>
          {copy.attributionSuffix}
        </p>
      </footer>
    </div>
  );
}

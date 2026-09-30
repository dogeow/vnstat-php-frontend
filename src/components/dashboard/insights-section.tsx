import { ArrowDownLeft, ArrowUpRight, TrendingUp } from "lucide-react";
import { dashboardCopy } from "../../lib/dashboard-copy";
import { formatKbytes } from "../../lib/format";
import { summarizeTraffic } from "../../lib/traffic-insights";
import type { AppPayload, Bootstrap } from "../../types";

export function InsightsSection({ payload, bootstrap }: { payload: AppPayload; bootstrap: Bootstrap }) {
  const insight = summarizeTraffic(payload.chart.points);
  const copy = dashboardCopy(bootstrap.language);
  if (!insight) return null;
  const format = (value: number) => formatKbytes(value, bootstrap.language, bootstrap.byteNotation);

  return (
    <aside className="insights-card" aria-labelledby="insights-title">
      <div className="insights-heading">
        <h2 id="insights-title">{copy.chartOverview}</h2>
        <span>{insight.count} {copy.count}</span>
      </div>
      <p className="metric-label">{copy.shownTotal}</p>
      <p className="insights-total">{format(insight.total)}</p>
      <dl className="direction-breakdown">
        <div><dt><ArrowDownLeft aria-hidden="true" />{bootstrap.labels.in}</dt><dd>{format(insight.rx)}</dd></div>
        <div><dt><ArrowUpRight aria-hidden="true" />{bootstrap.labels.out}</dt><dd>{format(insight.tx)}</dd></div>
      </dl>
      <div className="insights-share">
        <div><span>{copy.receivedShare}</span><strong>{insight.rxShare === null ? "—" : `${insight.rxShare.toFixed(1)}%`}</strong></div>
        <div className="direction-track" aria-hidden="true">
          {insight.rxShare !== null ? <><span style={{ width: `${insight.rxShare}%` }} /><span style={{ width: `${100 - insight.rxShare}%` }} /></> : null}
        </div>
      </div>
      <div className="peak-record">
        <TrendingUp aria-hidden="true" />
        <div><span>{copy.shownPeak}</span><strong>{format(insight.peak.total)}</strong><small>{insight.peak.label}</small></div>
      </div>
      <p className="insights-note">{copy.chartScope}</p>
    </aside>
  );
}

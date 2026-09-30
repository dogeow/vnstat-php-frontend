import type { DetailRow } from "../types";

/** Summarize only the visible chart's observations; never extrapolate missing periods. */
export function summarizeTraffic(points: DetailRow[]) {
  if (!points.length || points.some((point) =>
    ![point.rx, point.tx, point.total].every((value) => Number.isFinite(value) && value >= 0)
  )) return null;

  const rx = points.reduce((total, point) => total + point.rx, 0);
  const tx = points.reduce((total, point) => total + point.tx, 0);
  const total = rx + tx;
  if (!Number.isFinite(total)) return null;
  const peak = points.reduce((highest, point) => point.total > highest.total ? point : highest);

  return { rx, tx, total, count: points.length, peak, rxShare: total > 0 ? rx / total * 100 : null };
}

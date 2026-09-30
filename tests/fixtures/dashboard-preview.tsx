import React from "react";
import { createRoot } from "react-dom/client";
import App from "../../src/App";
import { formatKbytes } from "../../src/lib/format";
import type { AppPayload, Bootstrap, DetailRow } from "../../src/types";

// Explicit offline test fixture. Never imported by the production entry or PHP API.
const bootstrap: Bootstrap = {
  request: { iface: "demo0", page: "d", style: "light" },
  language: "cn", byteNotation: null, documentTitle: "vnStat · 离线界面样例",
  options: {
    ifaces: [{ id: "demo0", label: "演示网络接口" }, { id: "demo1", label: "备用演示接口" }],
    pages: [{ id: "s", label: "汇总" }, { id: "h", label: "每小时" }, { id: "d", label: "每天" }, { id: "m", label: "每月" }],
    styles: [{ id: "light", label: "浅色" }, { id: "dark", label: "深色" }]
  },
  endpoints: { data: "api/traffic.php" },
  labels: {
    loading: "正在加载流量数据…", loadingMessage: "正在获取所选接口的数据", retry: "重试", requestFailed: "无法加载流量数据",
    footer: "离线界面样例 · 数据为固定测试样例，与生产流量无关", period: "时间", themeWord: "主题", chartHidden: "图表已隐藏",
    noTrafficDataTitle: "暂无流量数据", noTrafficDataMessage: "当前接口还没有返回流量计数", noChartDataTitle: "暂无图表数据", noChartDataMessage: "没有可绘制的观测记录",
    summaryTitle: "流量汇总", in: "流入", out: "流出", total: "总流量", dashboard: "流量概览", dashboardDescription: "按小时、天和月查看网络用量与流量分布。",
    interfaces: "网络接口", views: "时间视图", refresh: "刷新", refreshing: "正在刷新…", lastFetched: "上次获取", requestTimeout: "请求超时", retainedData: "显示上次成功获取的数据",
    sortBy: "排序", newestFirst: "最新记录优先", oldestFirst: "最早记录优先", largestFirst: "流量最高优先", exportCsv: "导出 CSV", records: "条记录", chartHint: "切换流入与流出，至少保留一个系列"
  }
};
const formatted = (rx: number, tx: number) => ({ rx: formatKbytes(rx, "cn", null), tx: formatKbytes(tx, "cn", null), total: formatKbytes(rx + tx, "cn", null) });
function sampleRows(page: string, iface: string): DetailRow[] {
  return Array.from({ length: page === "h" ? 24 : page === "m" ? 12 : 20 }, (_, index) => {
    const factor = iface === "demo1" ? 0.4 : 1;
    const rx = (700000 + ((index * 177731) % 1800000)) * factor;
    const tx = (100000 + ((index * 55113) % 500000)) * factor;
    const label = page === "h" ? `${String(index).padStart(2, "0")}:00` : page === "m" ? `${index + 1}月` : `09月${String(index + 1).padStart(2, "0")}日`;
    return { id: `demo-${page}-${index}`, label, shortLabel: label, time: index, rx, tx, total: rx + tx, formatted: formatted(rx, tx) };
  });
}
window.fetch = async (input) => {
  const params = new URL(String(input), "https://preview.invalid/").searchParams;
  const page = (params.get("page") || "d") as AppPayload["meta"]["page"];
  const iface = params.get("if") || "demo0";
  const points = sampleRows(page, iface);
  const payload: AppPayload = {
    meta: { iface, ifaceTitle: "演示网络接口", page, pageTitle: "演示流量", style: params.get("style") || "light", documentTitle: "vnStat · 离线界面样例", language: "cn" },
    summaryCards: [["hour", "示例小时", 424288, 242440], ["day", "示例日期", 5524288, 1242440], ["month", "示例月份", 85332888, 24322320], ["total", "示例累计", 543833280, 172422840]].map(([id, label, rx, tx]) => ({ id: String(id), label: String(label), rx: Number(rx), tx: Number(tx), total: Number(rx) + Number(tx), formatted: formatted(Number(rx), Number(tx)) })),
    chart: { title: page === "h" ? "小时流量趋势" : page === "m" ? "月度流量趋势" : "每日流量趋势", description: "固定测试记录 · 流入与流出", points },
    detail: { kind: page === "s" ? "top" : page, title: "流量明细", emptyTitle: "暂无记录", emptyMessage: "此视图没有记录", rows: points }
  };
  return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
};

createRoot(document.getElementById("app-root")!).render(<React.StrictMode><App bootstrap={bootstrap} /></React.StrictMode>);

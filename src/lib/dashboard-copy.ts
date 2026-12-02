export function dashboardCopy(language: string) {
  const chinese = language === "cn" || language.toLowerCase().startsWith("zh");
  return chinese ? {
    skip: "跳至主要内容",
    analytics: "网络流量分析",
    interface: "当前网络接口",
    chartOverview: "图表概览",
    shownTotal: "图中记录合计",
    shownPeak: "图中最高流量",
    receivedShare: "流入占比",
    chartScope: "仅汇总当前图表记录，不代表全部历史流量。",
    count: "条记录",
    tableHint: "原始计数 · 支持排序与 CSV 导出",
    dataSource: "数据来源：vnStat",
    dataUnit: "流量单位按 1024 换算",
    chartUnavailable: "暂时无法显示图表",
    reloadPage: "重新加载页面",
    refreshingNote: "正在获取最新数据，当前数值为上次成功获取的结果。"
  } : {
    skip: "Skip to main content",
    analytics: "NETWORK ANALYTICS",
    interface: "Selected interface",
    chartOverview: "Chart overview",
    shownTotal: "Total shown",
    shownPeak: "Highest shown",
    receivedShare: "Incoming share",
    chartScope: "Summarizes only the records in this chart, not all historical traffic.",
    count: "records",
    tableHint: "Raw counters · Sort or export to CSV",
    dataSource: "Data source: vnStat",
    dataUnit: "Units use powers of 1024",
    chartUnavailable: "The chart is unavailable",
    reloadPage: "Reload page",
    refreshingNote: "Fetching new data. Current values are from the last successful request."
  };
}

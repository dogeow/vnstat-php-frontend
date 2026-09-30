import { build } from "esbuild";
import { readFile, writeFile, mkdir, cp } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.resolve(process.argv[2] || path.join(root, "output/ui-preview"));
await mkdir(output, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(root, "dist/manifest.json"), "utf8"));
const css = await readFile(path.join(root, "dist", manifest["src/main.tsx"].css[0]), "utf8");
const result = await build({
  absWorkingDir: root,
  entryPoints: ["tests/fixtures/dashboard-preview.tsx"], bundle: true, write: false,
  platform: "browser", format: "iife", minify: true, jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' }
});
const js = result.outputFiles[0].text;
await cp(path.join(root, "themes"), path.join(output, "themes"), { recursive: true });
await writeFile(path.join(output, "dashboard.html"), `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>vnStat 离线界面样例</title><link id="theme-stylesheet" rel="stylesheet" href="themes/light/style.css"><style>${css}</style></head><body><div style="padding:9px 14px;text-align:center;background:#243557;color:#edf1fa;font:12px system-ui">离线界面样例 · 模拟流量数据 · 不连接生产 API</div><div id="app-root"></div><script>${js}</script></body></html>`);
for (const [width, theme] of [[1440, "light"], [390, "light"], [390, "dark"]]) {
  await writeFile(path.join(output, `preview-${width}-${theme}.html`), `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${width}px ${theme} · vnStat 测试界面</title><style>body{margin:0;background:#f5f6fa}iframe{display:block;border:0;width:${width}px;height:${width < 640 ? 2700 : 1700}px}</style></head><body><iframe title="离线界面样例" src="dashboard.html?if=demo0&page=d&style=${theme}"></iframe></body></html>`);
}
console.log(`Offline fixture written to ${output}`);

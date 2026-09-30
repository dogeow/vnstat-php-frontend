# 界面预览与截图

## 离线预览

使用生产页面的 React 组件生成可直接打开的离线样例，无需 PHP、vnStat 或真实服务器数据：

```bash
npm ci
npm run build
node tools/build-ui-preview.mjs
```

打开 `output/ui-preview/dashboard.html`。还提供固定内容宽度的检查页：

- `preview-1440-light.html`：桌面浅色
- `preview-390-light.html`：手机浅色
- `preview-390-dark.html`：手机深色

样例包含固定测试流量，并在页面顶部和底部明确标注。可以切换接口、时间视图、主题、图例和排序，也可以导出样例 CSV。数据只存在于 `tests/fixtures/dashboard-preview.tsx`，生产入口不会导入它；没有调用真实 API 或外部模型服务。

## 拍摄真实界面截图

1. 在可运行的浏览器中打开离线检查页，等待图表布局完成。
2. 检查桌面与手机宽度，分别展开图表提示、切换主题，确认页面没有整体横向溢出。
3. 保留“离线界面样例 / 模拟流量数据”的标注；这些图片应注明“真实组件的离线演示”，不能称为生产监控截图。
4. 若拍摄真实部署，先确认服务器标识、网络接口标题和流量数据可以公开；隐藏账号、内网地址和其他私密信息。
5. 将实际生成的图片保存为 `docs/screenshots/desktop-light.png`、`mobile-light.png`、`mobile-dark.png`，检查图片后再添加 README 引用。

当前不提供未拍摄的占位截图，也不链接不存在的图片。离线预览文件与浏览器视觉验收是两回事；自动化逻辑测试通过并不表示已完成截图验收。

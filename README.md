# 公开市场研究

[正式站点](https://pub.byliyz.com/) · [中国宏观](https://pub.byliyz.com/cc/zh/index.html) · [中日宏观比较](https://pub.byliyz.com/cc/zh/japanification.html)

现阶段以中文发布中国名义增长与中日低增长比较。公司和行业栏目等待原创研究材料。投资逻辑模块提供记录、检验和修订观点的工作流，英伟达内容用作工作流示例。

## 来源与更新

| 环节 | 维护位置 |
| --- | --- |
| 宏观数据、官方发布日历、中日对照图表、研究输入 | [CC Macro](https://github.com/tasconyeric-slack/CC-Macro-Analysis-OS-public) |
| 研究精选、中文导航、今日速览和站点呈现 | 本仓库的 `app/` 和 `build.py` |
| 投资逻辑工作区、示例和证据流程 | 本仓库的 `hosted/`、`backend/` 和 `api/`，沿用 [Living Thesis](https://github.com/tasconyeric-slack/LivingThesis_Public) |

宏观研究和数据统一在 CC Macro 维护。公开市场站与未来的私募市场站各自按版本读取同一份公开产物，并保留各自的导航、内容选编、发布节奏和回退机制。私募研究保留在私募市场环境。

本仓库按 `upstream.json` 锁定 CC Macro 提交。同步任务跟踪上游主分支及北京时间日期，构建只读取允许的公开数据、新闻、宏观研究输入和中日图表产物，由本地模板生成页面。按上游 `research/editions.yaml` 与当期数据生成完整月报，按月合并 `research/monthly/` 中已有的专题分析。宏观长文和模板更新仍需审阅后合入，后续可由 CC Macro 输出经过审阅的公开正文产物供两站消费。宏观要闻支持读取 CC Macro 的较新头条。站点版本与构建数据可从 `/refresh.json` 查询。

经济日历采用 CC Macro 的月历组件。国内数据使用 CC Macro 核验的发布安排。美国和日本的精选排期暂由 `macro/data/dictionary/international_calendar.yaml` 维护，逐项指向官方日程。CC Macro 发布同名文件后，本仓库直接采用该份排期。新闻不进入月历。重大政策事项按有明确日期的官方出处人工选录。

## 本地运行

使用 Node 22+、Python 3.14 和 Bash。Python 版本与 CC Macro 渲染器一致，由 `.python-version` 声明。

1. 运行 `npm ci` 和 `npm run build`。
2. 用 `python3 -m http.server 8080 --directory dist --bind 127.0.0.1` 查看静态站点。API 可通过 Vercel 开发模式运行，或在独立 Python 环境安装 `requirements.txt` 后运行 `python -m uvicorn api.index:app`。
3. 运行 `npm test` 测试投资逻辑模块。运行 `node scripts/check-reader.mjs dist` 检查中文站各页及交互。已安装 Edge 时可将环境变量 `BROWSER_CHANNEL` 设为 `msedge`。

投资逻辑默认使用标签页会话。站点在账号服务可用时显示登录和账号工作区操作。

## 权利与第三方资料

仓库尚未设定统一的开源许可。第三方组件分别见 `macro/NOTICE` 与 `hosted/public/assets/fonts/` 下的许可说明。研究引用的第三方资料遵循原发布方的使用条款。

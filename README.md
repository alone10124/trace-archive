# Trace · 涉华争议档案

在浏览器中检索有出处的公开事件、商业合作和新闻线索。打开 dist/index.html 即可使用。无需付费 API 或本地模型。只有主动点击查询新闻或来源链接时，离线版才会联系外部服务。

## 数据范围与解释

初始版本包含 42 个有档案的主体、28 起事件、17 条直接关系、37 个出处和 45 组未核实的新闻标题。自动化只更新候选标题。13,527 条公司及证券索引中包含跨市场重复项、基金、历史名称和退市记录，不能视作独立企业数或争议数。

- dist/archive.js 存放历史摘要与逐条来源。日期为报道或声明日期，只能确定月份时保留月份。每条事件记录按日期、类别、主体 ID、标题、摘要、状态、来源 ID、可选示例分排列。
- dist/listings.js 是 2026-12-29 的不完整静态样本。美国部分按 [SEC 公开目录](https://www.sec.gov/files/company_tickers.json) 的 CIK 归并证券代码。中文名称及代码取自中文维基百科贡献者整理的[深圳主板](https://zh.wikipedia.org/wiki/深圳证券交易所主板上市公司列表)、[深圳创业板](https://zh.wikipedia.org/wiki/深圳证券交易所创业板上市公司列表)、[上海主板](https://zh.wikipedia.org/wiki/上海证券交易所主板上市公司列表)和[香港交易所](https://zh.wikipedia.org/wiki/香港交易所上市公司列表)列表。中文部分已清理脚注和格式、补充简体字，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 分享。贡献者与历史版本可从各条目查看。
- dist/inbox.js 记录关键词筛选的标题、公开 URL、来源日期或采集日期及匹配标签。分组依据链接和标题相似度，不能据此统计独立事件。初始数据来自公开新闻检索，日期可能取自 URL，标题可能过时、有误或存在同名问题。链接指向原发布者。
- 报道覆盖按档案中去重后的发布者数 n 计算为 n/(n+1)。严重度目前仅为部分有公开致歉记录的标注事件显示 0.25 的演示分。缺失值保持空白。关系、关键词和搜索热度不自动改变直接事件或评分。分类是话题索引，不能据此推断立场、动机或责任。
- 发现误归因，请在仓库 Issues 中附条目名称、原文链接和更正理由。请勿提交私人信息。更正 dist/archive.js 后重新执行测试并提交。仅更新自动线索时，先在 collect.py 增加对应排除规则，避免再收录有问题的链接。

## 本地使用和测试

使用 Python 3.10+ 和 Node.js 20+，无第三方依赖。在解压后的项目根目录执行。

```sh
python -m unittest -v
node tests.cjs
python bundle.py
node tests.cjs Trace-Offline.html
```

运行 python collect.py --backfill 会请求最近 90 天的 GDELT 报道和 BBC、卫报当前 RSS。常规模式 python collect.py 使用最近三天的重叠窗口，初次更新会自动回填。每条 GDELT 查询最多取 250 篇，不保证完整覆盖。遇到全部源失败时保留旧版本并报告错误。单个来源失败时继续，并在新闻线索页标注不可用的来源。历史分组最多保存 5,000 组，每组最多 10 个链接。已下载的单文件不会自行更新，刷新数据后用 python bundle.py 再生成。

也可用 python collect.py --import-json 文件名.json 导入含 articles 数组的本地 GDELT 格式数据，每项包含 title、url 和 seendate。导入后不会创建已核实事件。

## 部署

若已有线上仓库，请使用该仓库的 Actions 页面运行 Trace。设置 Pages 来源为 GitHub Actions。推送 main 将部署当前快照，手动触发可选择回填。定时任务在 UTC 00:23、06:23、12:23、18:23 更新新闻，并在测试通过后提交快照、重新部署。仓库需允许 Actions 写入 main 和部署 Pages。运行时间取决于 GitHub 调度。长期不活跃的公开仓库可能需要在 Actions 页面重新启用定时任务。

只在需要新建公开仓库时使用以下命令。需要安装 Git 与 [GitHub CLI](https://cli.github.com/)，使用可创建仓库和上传 workflow 的账号。脚本不覆盖现有仓库。若同名仓库已创建，请检查其 Actions 或 Pages 设置，避免重复创建。

```sh
gh auth login
python publish.py --public --name trace-archive
```

核对 GitHub Actions 中最后一次部署的结果和 Pages 网址。免费公共数据服务可能限流。网站不依赖常驻服务器，不保证零延迟获得新报道。

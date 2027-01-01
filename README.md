# SoutuBot 以图搜本（DeepSeek Harness 插件 · @local/dsh-jm-image-search）

基于 **SoutuBot** 的「以图搜本」DeepSeek Harness 插件：左侧边栏多一个「以图搜本」入口，中间是搜图页面，同时给助手两个工具。**搜图反查的主体是第三方服务 SoutuBot**（[soutubot.moe](https://soutubot.moe)），它负责多源以图反查（结果可能来自 NHentai、E-Hentai、Panda、18Comic(JM) 以及 Gelbooru、Danbooru 等站点）；本插件负责把 SoutuBot 返回的候选标题拿到 JMComic 做匹配，**仅 JM 匹配结果支持生成 PDF**，并提供历史记录、封面缓存、本地 PDF 列表与 JM 服务器状态检测。

图像反查（SoutuBot）与标题匹配（JMComic）来自对 [`maibot_jm_plugin`](https://github.com/hydrogen-francium/maibot_jm_plugin) 的改写脚本，本仓库把它们打包成插件并复用。详见文末「许可与致谢」。

## 搜图来源与能力边界

- **搜图候选（主体：SoutuBot）**：来自 SoutuBot 的多源以图反查，可能包括 NHentai、E-Hentai/EX、Panda、18Comic(JM)，以及 Gelbooru、Danbooru、yande.re、Konachan、Anime-Pictures、Zerochan、Pixiv、Manhuacat 等。每条候选会显示来源标签和「查看来源」外链。
- **JM 匹配**：把排名靠前的候选标题拿到 JMComic 按标题检索并计算相似度；匹配到 JM 编号后可以点「生成 PDF」。
- **能力边界**：非 JM 来源的候选只用于展示和跳转原站，本插件**不会下载**它们；只有 JM 匹配结果能生成 PDF。

## 关于 SoutuBot

- **SoutuBot**（[soutubot.moe](https://soutubot.moe)）是第三方的 ACG 向以图搜图服务，也是本插件搜图能力的主体：截图会发送给它做多源以图反查，候选的标题、相似度、来源站点与外链都来自它的返回结果。
- 本插件**不是 SoutuBot 官方出品**，也不拥有或运营 SoutuBot；SoutuBot 的可用性、索引范围、返回结果与接口协议都由第三方决定，可能随时变化或中断（超时、限流、人机验证等，遇到时请稍后重试）。
- 本插件对 SoutuBot 的调用方式参考了上游 `maibot_jm_plugin` 的改写脚本，详见文末「许可与致谢」。

## 怎么用

1. 左侧边栏点击 **以图搜本**。页面最上面是 **JM 服务器状态** 面板：实时显示 JM API 域名与图片 CDN 域名的连通性、延迟、可用数量；可点 **重新检测**，也会每 90 秒自动刷新。
2. 把漫画截图拖进面板，或点击选择文件，或直接 Ctrl+V 粘贴。
3. 点 **开始搜索** → 由 **SoutuBot** 进行多源以图反查，页面上方列出搜图候选（可能来自多个站点，带来源标签和「查看来源」外链），下方列出按标题匹配到的 JM 编号、标题、作者、匹配度以及本地封面缩略图。
4. 在匹配结果上点 **生成 PDF**；完成后页面会显示 PDF 已保存的路径，可一键复制（下载与合并都在宿主上完成，PDF 落在配置的下载目录里）。
5. 每次搜索都会自动写入底部的 **查询记录**（时间、文件名、关键词、最佳匹配、候选），最佳匹配的封面会保存到本地 `data/covers/JM<编号>.jpg`；记录里可点 **查看结果** 重新展开那次结果、点 **删除**，或 **清空记录**（需二次确认）。封面缺失时（历史条目或匹配列表）会自动从图片 CDN 下载并缓存到本地。**双击封面缩略图**（或键盘聚焦后按 Enter/空格）可打开放大预览，按 Esc、点遮罩或点关闭按钮收起。

6. 页面底部还有 **本地 PDF** 卡片：扫描配置的下载目录，列出已经下载的 `*.pdf`（按修改时间最新在前；`JM<编号>.pdf` 会显示编号 + 历史里的标题 + 封面缩略图，封面同样可双击放大）。每个条目的操作：
   - **打开 PDF**：用系统默认 PDF 查看器打开（不离开 DSH 页面）；
   - **所在文件夹**：在系统文件管理器中选中该文件；
   - **复制路径**：复制绝对路径。
   生成新 PDF 后列表自动刷新，也可以点 **刷新** 手动重新扫描；PDF 列表只读（本插件不会删除或改动这些文件）。

助手侧工具：

- `jm_image_search`：参数 `image`（图片绝对路径）、可选 `top`（1-20）、`minSimilarity`（0-100）。同样会记入查询记录并保存封面。
- `jm_download_pdf`：参数 `albumId`（1-9 位数字，可带 `JM` 前缀），保存后返回 PDF 路径。

## 目录结构

- `index.js` — Host 半：注册两个工具，和 `/jm-image-search/api/{status,jm-status,search,download,history,history/delete,history/clear,cover}` 路由（同一套操作）。
- `client.js` — Client 半：左侧边栏入口（`sidebar.panellist`）、主面板页面（`main`）、JM 服务器状态卡、查询记录卡。
- `scripts/jm_img_search.py` — SoutuBot 反查 + JMComic 标题匹配（`--json` 模式输出纯 JSON）。
- `scripts/jm_download_pdf.py` — 按 JM 编号下载整本并合并 PDF（`--json`）。
- `scripts/jm_status.py` — 并发探测 JM API（`/setting`）与图片 CDN 的连通性/延迟。
- `scripts/jm_cover.py` — 按编号从图片 CDN 下载封面到本地（校验图片魔数、原子写入）。
- `pylibs/` — 随包依赖：jmcomic、Pillow、numpy、curl_cffi 等（Python 3.12 原生扩展，Windows x64）。
- `data/` — 运行时生成：`history.json`（查询记录，最新在前，上限 `historyLimit` 条）与 `covers/JM<编号>.jpg`（封面本地缓存）。
- `cordis.patch.yml` — 插件行与默认配置（下载目录、工作目录）。

## 配置

所有字段都有默认值，可以不改；在 `cordis.patch.yml` 的 `config` 里覆盖：

| 字段 | 默认值 | 说明 |
|---|---|---|
| `pythonPath` | 自动探测（`DSH_JM_PYTHON` → DSH 自带运行时 Python → `python`） | 运行脚本的 Python 3.12 解释器 |
| `pylibsDir` | 插件内 `pylibs/` | 依赖库目录 |
| `downloadDir` | 插件内 `downloads/`（当前补丁设为工作区 `downloads/`） | PDF 保存目录 |
| `workspaceDir` | 宿主当前工作目录 | 工具传相对路径时的解析基准 |
| `dataDir` | 插件内 `data/` | 查询记录与本地封面目录 |
| `top` | `10` | 向 SoutuBot 请求的候选数（1-20） |
| `minSimilarity` | `40` | 候选最低相似度（0-100） |
| `timeoutSec` | `60` | 单次搜图请求超时（5-180 秒） |
| `searchTimeoutMs` | 自动（`(timeoutSec + 60) * 1000`） | 整个搜图子进程超时 |
| `downloadTimeoutMs` | `900000` | 整个下载子进程超时（毫秒） |
| `statusTimeoutMs` | `60000` | JM 服务器状态探测超时（毫秒） |
| `coverTimeoutMs` | `45000` | 单个封面下载超时（毫秒） |
| `historyLimit` | `50` | 查询记录最多保留条数（1-500） |
| `maxUploadBytes` | `26214400` | 面板上传图片大小上限（字节） |

## 接口（Host，仅 owner 可访问）

| 方法 路径 | 说明 |
|---|---|
| `GET /jm-image-search/api/status` | 运行环境（Python/依赖/脚本）与目录信息 |
| `GET /jm-image-search/api/jm-status` | JM 服务器连通性：`online`、`imageOnline`、`apiDomains[]`、`imageDomains[]`（各自 `ok`/`http_status`/`latency_ms`/`error`） |
| `POST /jm-image-search/api/search` | 请求体为图片字节（`Content-Type: image/*`，可选 `X-Image-Name`）或 JSON `{imagePath,top,minSimilarity}`；返回候选+匹配+`recordId`+`cover` |
| `POST /jm-image-search/api/download` | JSON `{albumId}`，生成 PDF 并回写历史记录的 `pdf` 字段 |
| `GET /jm-image-search/api/history` | 查询记录列表（最新在前） |
| `POST /jm-image-search/api/history/delete` | JSON `{id}`，删除一条记录（封面上限缓存文件保留） |
| `POST /jm-image-search/api/history/clear` | 清空全部记录（封面缓存文件保留） |
| `GET /jm-image-search/api/cover?albumId=<数字>` | 返回本地封面（缺则先下载再返回），`image/jpeg` 等 |
| `GET /jm-image-search/api/pdfs` | 列出下载目录顶层的 `*.pdf`：`{dir, items:[{fileName,albumId,title,author,sizeBytes,modifiedAt,path}]}`，最新在前 |
| `POST /jm-image-search/api/pdf/open` | JSON `{fileName, reveal?}`：用系统默认程序打开 PDF，或 `reveal:true` 在文件管理器中选中；只接受下载目录里的 `.pdf` 文件名 |

## 限制与注意

- 截图会发送到 `soutubot.moe` 做多源以图反查；JM 匹配信息与封面从 JMComic 获取。非 JM 来源（NHentai、E-Hentai、Panda、Booru 等）仅作为搜图候选展示并可点「查看来源」跳转原站，本插件不提供下载。联网失败时页面会显示错误（SoutuBot 偶尔超时，重试即可）。
- 匹配依赖搜图返回标题与 JM 标题的文本相似度，标题差异大时会漏检或误判；请在下载前核对编号。
- 状态面板探测的是 jmcomic 内置的 API 域名与图片 CDN 域名（不是创建 jmcomic 客户端时自动更新的动态列表），只反映网络连通性，不代表搜索结果准确性。
- 宿主需要 Python 3.12（脚本依赖随包的 cp312 扩展）。面板打开时会调用 `/status` 检查环境，缺失时给出提示。
- 查询记录存本机 `data/history.json`：不保存你上传的截图原图，只保存文件名、候选、匹配结果、封面指针与 PDF 信息。
- 关闭插件会移除侧边栏入口、面板、路由与两个工具；已下载的 PDF、查询记录与封面文件保留。

## 许可与致谢

- 本仓库以 MIT License 发布，版权人为 LOBOZ，全文见 [`LICENSE`](LICENSE)。
- 图像反查（SoutuBot）与标题匹配（JMComic）逻辑改写自 [`hydrogen-francium/maibot_jm_plugin`](https://github.com/hydrogen-francium/maibot_jm_plugin) 的 `plugin.py`（MIT License，Copyright (c) 2026 hydrogen-francium），主要见于 `scripts/jm_img_search.py`，已改造为供本 DSH 插件调用的独立脚本。
- 上游项目的版权声明与完整 MIT 许可文本见 [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)。

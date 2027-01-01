window.__ModuleLoader__.load({
  id: '@local/dsh-jm-image-search',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    const NS = 'jmImageSearch'
    const PANEL_ID = 'jm-image-search'
    const API = './jm-image-search/api'
    const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

    const zh = {
      panel: '以图搜本',
      title: '以图搜本',
      subtitle: '基于 SoutuBot 的以图搜本：上传一张漫画截图，由 SoutuBot 做多源反查（NHentai、E-Hentai、Panda、18Comic 等），再到 JMComic 按标题匹配本子编号；仅 JM 匹配结果支持生成 PDF。',
      dropTitle: '把图片拖到这里，或点击选择文件',
      dropHint: '也可以直接 Ctrl+V 粘贴剪贴板里的截图',
      choose: '选择图片',
      replace: '换一张',
      search: '开始搜索',
      searching: '正在通过 SoutuBot 反查并匹配 JM 标题…',
      clear: '清空',
      candidatesTitle: '搜图候选',
      candidatesHint: '来自 SoutuBot 的多源反查；非 JM 来源仅可点「查看来源」跳转，不能生成 PDF',
      resultsTitle: 'JM 匹配结果',
      keyword: '检索词',
      matchPercent: '标题匹配',
      downloadPdf: '生成 PDF',
      downloading: '生成中…',
      downloaded: 'PDF 已保存',
      pageUnit: '页',
      copyPath: '复制路径',
      copied: '已复制',
      viewSource: '查看来源',
      noMatch: '有搜图候选，但都没能在 JMComic 匹配到足够可信的标题。非 JM 来源的结果可点「查看来源」去原站查看，也可以换一张更清晰、更完整的截图再试。',
      noImageMatch: '没有找到相似度达标的搜图结果，换一张更清晰或更完整的截图试试。',
      searchFailed: '搜索失败',
      downloadFailed: '生成 PDF 失败',
      imageTooLarge: '图片太大（上限 25 MB）',
      notImage: '请选择图片文件',
      copyFailed: '复制失败，请手动选中路径复制',
      hostStatusLoading: '检查运行环境…',
      envWarning: '运行环境检查未通过（Python、依赖库或脚本缺失），搜索可能失败。',
      hostUnreachable: '无法连接插件宿主接口（请确认 Host 已加载该插件）。',
      footerNote: '搜图候选来自 SoutuBot 多源以图反查（第三方服务；NHentai、E-Hentai、Panda、18Comic 以及 Booru 等站点）；仅 JM 匹配结果支持生成 PDF，命中率取决于截图与标题相似度。',
      noAuthor: '作者未知',
      networkTitle: 'JM 服务器状态',
      networkChecking: '检测中…',
      networkRecheck: '重新检测',
      networkOnline: '在线',
      networkDegraded: '部分可用',
      networkOffline: '离线',
      networkApi: 'API 域名',
      networkImage: '图片 CDN',
      networkCheckedAt: '检测于 ',
      networkFailed: '状态检测失败',
      networkHint: '连通性检测：JM API 的 /setting 与图片 CDN 根路径，每 90 秒自动刷新',
      historyTitle: '查询记录',
      historyCount: '共 {count} 条',
      historyEmpty: '还没有查询记录。搜一次图，结果会自动记在这里，并保存封面到本地。',
      historyLoad: '查看结果',
      historyViewing: '查看中',
      historyDelete: '删除',
      historyClear: '清空记录',
      historyClearConfirm: '确认清空',
      historyClearCancel: '取消',
      historyLoadFailed: '读取查询记录失败',
      historyActionFailed: '操作失败',
      noMatchShort: '无匹配',
      noImageMatchShort: '无搜图结果',
      pdfSavedShort: 'PDF 已保存',
      coverAlt: '封面',
      coverZoom: '双击放大预览',
      coverPreviewLabel: '封面预览',
      coverLoading: '正在加载封面…',
      coverLoadFailed: '封面加载失败',
      close: '关闭',
      pdfsTitle: '本地 PDF',
      pdfsCount: '共 {count} 个',
      pdfsEmpty: '下载目录里还没有 PDF。搜索匹配后在结果里点「生成 PDF」，生成的文件会自动列在这里。',
      pdfsDir: '目录',
      pdfRefresh: '刷新',
      pdfLoadFailed: '读取本地 PDF 失败',
      pdfOpen: '打开 PDF',
      pdfReveal: '所在文件夹',
      pdfOpenFailed: '打开失败',
    }

    const en = {
      panel: 'Image search',
      title: 'Image search',
      subtitle: 'SoutuBot-powered image search: upload a manga screenshot for the third-party SoutuBot multi-source reverse image search (NHentai, E-Hentai, Panda, 18Comic and others), then match a JMComic album by title. Only JM matches can be downloaded as PDF.',
      dropTitle: 'Drop an image here, or click to choose a file',
      dropHint: 'You can also paste a screenshot with Ctrl+V',
      choose: 'Choose image',
      replace: 'Replace',
      search: 'Search',
      searching: 'Reverse-searching via SoutuBot and matching JM titles…',
      clear: 'Clear',
      candidatesTitle: 'Image matches',
      candidatesHint: 'Multi-source results from SoutuBot; non-JM sources can only be opened via View source and cannot create PDFs',
      resultsTitle: 'JM album matches',
      keyword: 'Keyword',
      matchPercent: 'Title match',
      downloadPdf: 'Create PDF',
      downloading: 'Creating PDF…',
      downloaded: 'PDF saved',
      pageUnit: 'pages',
      copyPath: 'Copy path',
      copied: 'Copied',
      viewSource: 'View source',
      noMatch: 'There are image matches, but none matched a JMComic title confidently. Non-JM results can be opened via View source, or try a sharper or more complete screenshot.',
      noImageMatch: 'No image match met the similarity threshold. Try a sharper or more complete screenshot.',
      searchFailed: 'Search failed',
      downloadFailed: 'Could not create PDF',
      imageTooLarge: 'Image too large (25 MB limit)',
      notImage: 'Please choose an image file',
      copyFailed: 'Copy failed — select the path and copy it manually',
      hostStatusLoading: 'Checking runtime…',
      envWarning: 'Runtime check failed (Python, libraries, or scripts missing); search may fail.',
      hostUnreachable: 'Cannot reach the plugin host API (confirm the host row is loaded).',
      footerNote: 'Candidates come from the third-party SoutuBot multi-source reverse image search (NHentai, E-Hentai, Panda, 18Comic, Booru sites and more); only JM matches can be created as PDF. Accuracy depends on the screenshot and title similarity.',
      noAuthor: 'Unknown author',
      networkTitle: 'JM server status',
      networkChecking: 'Checking…',
      networkRecheck: 'Re-check',
      networkOnline: 'Online',
      networkDegraded: 'Partly available',
      networkOffline: 'Offline',
      networkApi: 'API domains',
      networkImage: 'Image CDN',
      networkCheckedAt: 'Checked ',
      networkFailed: 'Status check failed',
      networkHint: 'Connectivity: JM API /setting and image CDN root; auto-refreshes every 90 s',
      historyTitle: 'Search history',
      historyCount: '{count} records',
      historyEmpty: 'No searches yet. Every search is recorded here automatically and saves its cover locally.',
      historyLoad: 'Show result',
      historyViewing: 'Viewing',
      historyDelete: 'Delete',
      historyClear: 'Clear history',
      historyClearConfirm: 'Confirm clear',
      historyClearCancel: 'Cancel',
      historyLoadFailed: 'Could not load search history',
      historyActionFailed: 'Action failed',
      noMatchShort: 'No match',
      noImageMatchShort: 'No image match',
      pdfSavedShort: 'PDF saved',
      coverAlt: 'Cover',
      coverZoom: 'Double-click to enlarge',
      coverPreviewLabel: 'Cover preview',
      coverLoading: 'Loading cover…',
      coverLoadFailed: 'Could not load cover',
      close: 'Close',
      pdfsTitle: 'Local PDFs',
      pdfsCount: '{count} files',
      pdfsEmpty: 'No PDFs in the download folder yet. Click Create PDF on a match result and generated files will appear here automatically.',
      pdfsDir: 'Folder',
      pdfRefresh: 'Refresh',
      pdfLoadFailed: 'Could not read local PDFs',
      pdfOpen: 'Open PDF',
      pdfReveal: 'Show in folder',
      pdfOpenFailed: 'Could not open',
    }

    const css = `
.jmi-page{display:flex;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);font-size:14px;line-height:1.6}
.jmi-page *{box-sizing:border-box}
.jmi-scroll{flex:1;min-width:0;min-height:0;overflow:auto;scrollbar-gutter:stable}
.jmi-content{max-width:960px;margin:0 auto;padding:28px clamp(24px,4vw,48px) 48px}
@media (max-width:767px){.jmi-content{padding-inline:20px}}
.jmi-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:20px}
.jmi-heading h1{margin:0;font-size:20px;line-height:28px;font-weight:500;letter-spacing:0}
.jmi-subtitle{margin:4px 0 0;max-width:680px;color:var(--dsw-alias-label-secondary);font-size:13px}
.jmi-card{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);padding:20px}
.jmi-card + .jmi-card{margin-top:16px}
.jmi-drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:100%;padding:28px 20px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;text-align:center;cursor:pointer;transition:border-color .15s,background .15s}
.jmi-drop:hover,.jmi-drop.jmi-over{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-interactive-bg-hover)}
.jmi-drop:focus-visible{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-interactive-bg-hover);outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.jmi-drop-title{color:var(--dsw-alias-label-primary);font-weight:500}
.jmi-drop-hint{font-size:12px;color:var(--dsw-alias-label-tertiary)}
.jmi-preview{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}
.jmi-thumb{display:block;max-width:240px;max-height:160px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);object-fit:contain}
.jmi-file{display:flex;flex:1;min-width:0;flex-direction:column;gap:10px}
.jmi-filename{font-weight:500;overflow-wrap:anywhere}
.jmi-filesize{font-size:12px;color:var(--dsw-alias-label-tertiary)}
.jmi-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.jmi-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}
.jmi-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.jmi-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.jmi-btn:disabled{opacity:.5;cursor:default}
.jmi-btn.jmi-btn-static{cursor:default}
.jmi-btn-primary{border-color:transparent;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground,var(--dsw-alias-bg-base))}
.jmi-btn-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}
.jmi-notice{margin-top:16px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:13px}
.jmi-notice.jmi-warn{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
.jmi-notice.jmi-error{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.jmi-section-title{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;margin:0 0 12px;font-size:15px;font-weight:500}
.jmi-section-hint{font-size:12px;font-weight:400;color:var(--dsw-alias-label-tertiary)}
.jmi-section + .jmi-section{margin-top:16px}
.jmi-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}
.jmi-row{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base)}
.jmi-row-index{flex:0 0 auto;min-width:16px;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:22px}
.jmi-row-main{flex:1;min-width:0}
.jmi-row-title{overflow-wrap:anywhere}
.jmi-row-meta{display:flex;flex-wrap:wrap;gap:6px 10px;margin-top:2px;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.jmi-badge{flex:0 0 auto;display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12px;font-variant-numeric:tabular-nums}
.jmi-link{color:var(--dsw-alias-link);text-decoration:none}
.jmi-link:hover{text-decoration:underline}
.jmi-match-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px;font-size:13px;color:var(--dsw-alias-label-secondary)}
.jmi-chip{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12px}
.jmi-match-row{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap}
.jmi-match-actions{flex:0 0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;padding-top:2px;min-width:0;max-width:100%}
.jmi-done{display:flex;flex-direction:column;align-items:flex-end;gap:2px;max-width:100%}
.jmi-done-path{max-width:min(360px,100%);font-size:12px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;word-break:break-all;text-align:right}
.jmi-done-actions{display:flex;align-items:center;gap:8px}
.jmi-done-ok{color:var(--dsw-alias-state-success-primary);font-size:12px}
.jmi-done-err{max-width:360px;color:var(--dsw-alias-state-error-primary);font-size:12px;overflow-wrap:anywhere}
.jmi-footer{margin-top:20px;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.jmi-status{padding-top:8px;color:var(--dsw-alias-label-tertiary);font-size:12px}
.jmi-net-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}
.jmi-net-title-wrap{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0}
.jmi-net-title{margin:0;font-size:15px;font-weight:500}
.jmi-net-state{font-size:13px;font-weight:500}
.jmi-net-time{font-size:12px;color:var(--dsw-alias-label-tertiary)}
.jmi-net-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:0 0 auto}
.jmi-net-dot.jmi-dot-ok{background:var(--dsw-alias-state-success-primary)}
.jmi-net-dot.jmi-dot-warn{background:var(--dsw-alias-state-warn-primary)}
.jmi-net-dot.jmi-dot-bad{background:var(--dsw-alias-state-error-primary)}
.jmi-net-groups{display:flex;flex-wrap:wrap;gap:10px 24px;margin-top:12px}
.jmi-net-group{flex:1 1 300px;min-width:0}
.jmi-net-label{margin-bottom:6px;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.jmi-net-list{display:flex;flex-wrap:wrap;gap:6px}
.jmi-net-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;height:24px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-base);font-size:12px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden}
.jmi-net-chip .jmi-net-host{overflow:hidden;text-overflow:ellipsis}
.jmi-net-ms{color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.jmi-net-hint{margin-top:10px;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.jmi-net .jmi-notice{margin-top:12px}
.jmi-cover{display:block;width:48px;height:64px;object-fit:cover;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-2);flex:0 0 auto}
.jmi-cover-empty{display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary)}
.jmi-cover-fallback{width:24px;height:24px}
.jmi-cover-btn{display:block;flex:0 0 auto;margin:0;padding:0;border:0;border-radius:6px;background:none;cursor:zoom-in;line-height:0}
.jmi-cover-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.jmi-cover-btn:hover .jmi-cover{border-color:var(--dsw-alias-border-l2)}
.jmi-lightbox{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 86%,transparent);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
.jmi-lightbox-panel{display:flex;flex-direction:column;align-items:center;gap:12px;max-width:min(92vw,760px);max-height:92vh;padding:16px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 18px 48px rgba(0,0,0,.28)}
.jmi-lightbox-stage{position:relative;display:flex;align-items:center;justify-content:center;min-width:180px;min-height:160px;max-width:100%;max-height:calc(92vh - 110px)}
.jmi-lightbox-img{display:block;max-width:min(84vw,720px);max-height:calc(92vh - 132px);width:auto;height:auto;object-fit:contain;border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.jmi-lightbox-msg{display:flex;align-items:center;gap:8px;color:var(--dsw-alias-label-secondary);font-size:13px}
.jmi-lightbox-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;width:100%}
.jmi-lightbox-caption{min-width:0;font-size:12px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.jmi-history-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}
.jmi-history-head .jmi-section-title{margin:0}
.jmi-history-row{align-items:center}
.jmi-history-active{border-color:var(--dsw-alias-brand-primary)}
.jmi-history-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
.jmi-pdf-row{align-items:center}
.jmi-pdf-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
.jmi-pdf-dir{margin-bottom:4px;font-size:12px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.jmi-history-pdf{color:var(--dsw-alias-state-success-primary)}
.jmi-btn.jmi-danger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.jmi-spin{display:inline-block;width:12px;height:12px;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;animation:jmi-spin .8s linear infinite}
.jmi-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@keyframes jmi-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.jmi-spin{animation:none}}
`

    function apiUrl(path) {
      return API + path
    }

    function formatPercent(value) {
      const number = Number(value)
      return Number.isFinite(number) ? Math.round(number) + '%' : '—'
    }

    function formatBytes(bytes) {
      const number = Number(bytes) || 0
      if (number < 1024) return number + ' B'
      if (number < 1024 * 1024) return (number / 1024).toFixed(1) + ' KB'
      return (number / 1024 / 1024).toFixed(2) + ' MB'
    }

    function safeExternalUrl(value) {
      if (!value) return ''
      try {
        const url = new URL(String(value), window.location.href)
        return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
      } catch {
        return ''
      }
    }

    function errorFromResponse(response, data) {
      const message = data && typeof data.error === 'string' && data.error
        ? data.error
        : 'HTTP ' + response.status
      return new Error(message)
    }

    async function readJson(response) {
      try {
        return await response.json()
      } catch {
        return null
      }
    }

    function pad2(value) {
      return String(value).padStart(2, '0')
    }

    function formatClock(ms) {
      const date = new Date(Number(ms) || Date.now())
      return pad2(date.getHours()) + ':' + pad2(date.getMinutes()) + ':' + pad2(date.getSeconds())
    }

    function formatRecordTime(ms) {
      const date = new Date(Number(ms) || Date.now())
      const now = new Date()
      const clock = pad2(date.getHours()) + ':' + pad2(date.getMinutes())
      const sameDay = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()
      return sameDay ? clock : (date.getMonth() + 1) + '-' + date.getDate() + ' ' + clock
    }

    function coverUrlFor(albumId) {
      return apiUrl('/cover?albumId=' + encodeURIComponent(String(albumId)))
    }

    function statusSummary(data) {
      if (!data) return { tone: '', key: 'networkChecking' }
      const apiDomains = Array.isArray(data.apiDomains) ? data.apiDomains : []
      const apiOk = apiDomains.filter((item) => item.ok).length
      if (!data.online) return { tone: 'jmi-dot-bad', key: 'networkOffline' }
      if (apiOk < apiDomains.length || !data.imageOnline) return { tone: 'jmi-dot-warn', key: 'networkDegraded' }
      return { tone: 'jmi-dot-ok', key: 'networkOnline' }
    }

    function CoverGlyph() {
      return h('svg', {
        className: 'jmi-cover-fallback', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true,
      },
        h('rect', { x: 4, y: 3, width: 16, height: 18, rx: 2, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('path', { d: 'M8 3v18M11 8h6M11 12h6', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
      )
    }

    // Local cover thumbnail: the host route serves the cached file and fetches
    // it into the local cover cache on first use.
    function CoverThumb({ albumId, alt }) {
      const [failed, setFailed] = useState(false)
      useEffect(() => { setFailed(false) }, [albumId])
      if (!albumId || failed) {
        return h('div', { className: 'jmi-cover jmi-cover-empty', 'aria-hidden': true }, h(CoverGlyph))
      }
      return h('img', {
        className: 'jmi-cover',
        src: coverUrlFor(albumId),
        alt: alt || '',
        loading: 'lazy',
        onError: () => setFailed(true),
      })
    }

    // Double-click (or Enter/Space) a thumbnail to open the enlarged preview.
    function CoverTrigger({ albumId, alt, zoomLabel, onOpen }) {
      return h('button', {
        type: 'button',
        className: 'jmi-cover-btn',
        title: zoomLabel,
        'aria-label': zoomLabel + (alt ? ' — ' + alt : ''),
        'aria-haspopup': 'dialog',
        onDoubleClick: (event) => {
          event.preventDefault()
          onOpen(albumId, alt, event.currentTarget)
        },
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onOpen(albumId, alt, event.currentTarget)
          }
        },
      }, h(CoverThumb, { albumId, alt }))
    }

    // Enlarged cover preview in a document-level portal: fixed overlay with a
    // close button, Escape, and scrim click. The image is the same local cover
    // route, so opening the preview can also fill the local cover cache.
    function CoverLightbox({ albumId, alt, onClose, t }) {
      const [status, setStatus] = useState('loading')
      useEffect(() => { setStatus('loading') }, [albumId])
      useEffect(() => {
        const onKey = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onClose()
          }
        }
        document.addEventListener('keydown', onKey, true)
        return () => document.removeEventListener('keydown', onKey, true)
      }, [onClose])
      return createPortal(
        h('div', {
          className: 'jmi-lightbox',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': t('coverPreviewLabel') + (alt ? ' — ' + alt : ''),
          onMouseDown: (event) => { if (event.target === event.currentTarget) onClose() },
        },
          h('div', { className: 'jmi-lightbox-panel' },
            h('div', { className: 'jmi-lightbox-stage' },
              status === 'loading' && h('div', { className: 'jmi-lightbox-msg', role: 'status' },
                h('span', { className: 'jmi-spin', 'aria-hidden': true }), t('coverLoading')),
              status === 'failed' && h('div', { className: 'jmi-lightbox-msg', role: 'alert' }, t('coverLoadFailed')),
              status !== 'failed' && h('img', {
                className: 'jmi-lightbox-img',
                src: coverUrlFor(albumId),
                alt: alt || '',
                style: status === 'ready' ? undefined : { position: 'absolute', width: 1, height: 1, opacity: 0 },
                onLoad: () => setStatus('ready'),
                onError: () => setStatus('failed'),
              }),
            ),
            h('div', { className: 'jmi-lightbox-bar' },
              h('span', { className: 'jmi-lightbox-caption' }, alt || ''),
              h('button', {
                type: 'button', className: 'jmi-btn jmi-lightbox-close', onClick: onClose, autoFocus: true,
              }, t('close')),
            ),
          ),
        ),
        document.body,
      )
    }

    let iconMaskSequence = 0

    function SidebarIcon({ size = 16 }) {
      const edge = Math.max(12, size)
      const maskIdState = useState(() => 'jmi-sidebar-lens-' + (iconMaskSequence += 1))
      const maskId = maskIdState[0]
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 36 36', fill: 'none',
        'aria-hidden': true, style: { display: 'block' },
      },
        h('defs', null,
          h('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 36, height: 36 },
            h('rect', { x: 0, y: 0, width: 36, height: 36, fill: '#fff' }),
            h('circle', { cx: 24.2, cy: 21.2, r: 5.2, fill: '#000' }),
          ),
        ),
        h('g', { mask: 'url(#' + maskId + ')' },
          h('rect', { x: 6, y: 6.5, width: 17, height: 23, rx: 2.6, stroke: 'currentColor', strokeWidth: 2.2 }),
          h('path', { d: 'M10.8 6.5v23', stroke: 'currentColor', strokeWidth: 2 }),
          h('path', { d: 'M14.5 13h5.2M14.5 17.2h5.2', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' }),
        ),
        h('circle', { cx: 24.2, cy: 21.2, r: 5, stroke: 'currentColor', strokeWidth: 2.2 }),
        h('path', { d: 'M28 25l3.4 3.4', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round' }),
      )
    }

    function SearchPanel(props) {
      const t = props.t
      const [image, setImage] = useState(null)
      const [dragOver, setDragOver] = useState(false)
      const [busy, setBusy] = useState(null)
      const [result, setResult] = useState(null)
      const [error, setError] = useState(null)
      const [downloads, setDownloads] = useState({})
      const [copiedId, setCopiedId] = useState(null)
      const [env, setEnv] = useState({ state: 'loading' })
      const [jmStatus, setJmStatus] = useState({ state: 'loading', data: null, error: null })
      const [history, setHistory] = useState({ state: 'loading', items: [], error: null })
      const [pdfs, setPdfs] = useState({ state: 'loading', items: [], dir: '', error: null })
      const [viewingRecordId, setViewingRecordId] = useState(null)
      const [confirmClearHistory, setConfirmClearHistory] = useState(false)
      const [lightbox, setLightbox] = useState(null)
      const lightboxTriggerRef = useRef(null)
      const scrollRef = useRef(null)
      const inputRef = useRef(null)
      const previewUrlRef = useRef(null)
      const copyTimerRef = useRef(null)
      const searchButtonRef = useRef(null)
      const searchAbortRef = useRef(null)
      const downloadAbortRef = useRef({})
      const statusAbortRef = useRef(null)
      const historyAbortRef = useRef(null)
      const pdfAbortRef = useRef(null)

      const acceptFile = useCallback((file) => {
        if (!file) return
        if (file.size > MAX_UPLOAD_BYTES) {
          setError(t('imageTooLarge'))
          return
        }
        if (file.type && !file.type.startsWith('image/')) {
          setError(t('notImage'))
          return
        }
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
        const url = URL.createObjectURL(file)
        previewUrlRef.current = url
        setImage({ file, name: file.name || 'image', size: file.size, url })
        setError(null)
        setResult(null)
        setDownloads({})
        setViewingRecordId(null)
        setLightbox(null)
      }, [t])

      // Paste support: only when the panel is mounted, the clipboard has an
      // image, and focus is not inside an editable control.
      useEffect(() => {
        const onPaste = (event) => {
          const target = event.target
          if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
          const items = event.clipboardData && event.clipboardData.items
          if (!items) return
          for (const item of items) {
            if (item.kind === 'file' && item.type && item.type.startsWith('image/')) {
              const file = item.getAsFile()
              if (file) {
                event.preventDefault()
                acceptFile(file)
              }
              break
            }
          }
        }
        window.addEventListener('paste', onPaste)
        return () => window.removeEventListener('paste', onPaste)
      }, [acceptFile])

      // Drops anywhere in the panel (not only on the drop zone) accept the
      // image. Preventing the window default stops the browser from navigating
      // away to the dropped file.
      useEffect(() => {
        const isFileDrag = (event) => {
          const transfer = event.dataTransfer
          if (!transfer) return false
          const types = transfer.types ? Array.from(transfer.types) : []
          return types.includes('Files')
        }
        const onDragOver = (event) => {
          if (!isFileDrag(event)) return
          event.preventDefault()
          setDragOver(true)
        }
        const onDragLeave = (event) => {
          if (event.relatedTarget === null) setDragOver(false)
        }
        const onDrop = (event) => {
          if (!isFileDrag(event)) return
          event.preventDefault()
          setDragOver(false)
          const files = event.dataTransfer && event.dataTransfer.files
          if (files && files.length > 0) acceptFile(files[0])
        }
        window.addEventListener('dragover', onDragOver)
        window.addEventListener('dragleave', onDragLeave)
        window.addEventListener('drop', onDrop)
        return () => {
          window.removeEventListener('dragover', onDragOver)
          window.removeEventListener('dragleave', onDragLeave)
          window.removeEventListener('drop', onDrop)
        }
      }, [acceptFile])

      // Move focus to the primary action once an image is ready, so the drop
      // button's unmount cannot strand keyboard focus on the document body.
      useEffect(() => {
        if (!image) return undefined
        const frame = requestAnimationFrame(() => {
          if (searchButtonRef.current) searchButtonRef.current.focus()
        })
        return () => cancelAnimationFrame(frame)
      }, [image])

      // Revoke the preview object URL, clear the copy timer, abort in-flight
      // requests, and stop the host-side work they started on unmount.
      useEffect(() => () => {
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
        if (searchAbortRef.current) searchAbortRef.current.abort()
        for (const controller of Object.values(downloadAbortRef.current)) controller.abort()
      }, [])

      // Host runtime check (python, libraries, scripts).
      useEffect(() => {
        let cancelled = false
        fetch(apiUrl('/status'), { credentials: 'same-origin', cache: 'no-store' })
          .then(async (response) => {
            const data = await readJson(response)
            if (cancelled) return
            if (!response.ok || !data || data.ok === false) {
              setEnv({ state: 'unreachable' })
              return
            }
            const compatible = data.pythonExists !== false && data.pylibsExists !== false
              && data.searchScriptExists !== false && data.downloadScriptExists !== false
              && data.statusScriptExists !== false && data.coverScriptExists !== false
            setEnv({ state: compatible ? 'ok' : 'incomplete' })
          })
          .catch(() => { if (!cancelled) setEnv({ state: 'unreachable' }) })
        return () => { cancelled = true }
      }, [])

      // JM server connectivity: probe on mount, then refresh every 90 seconds.
      const fetchJmStatus = useCallback(async (controller) => {
        setJmStatus(prev => ({ state: prev.data ? 'refreshing' : 'loading', data: prev.data, error: null }))
        try {
          const response = await fetch(apiUrl('/jm-status'), { credentials: 'same-origin', cache: 'no-store', signal: controller.signal })
          const data = await readJson(response)
          if (!response.ok || !data || data.ok === false) throw errorFromResponse(response, data)
          if (!controller.signal.aborted) setJmStatus({ state: 'ready', data, error: null })
        } catch (err) {
          if (!controller.signal.aborted) {
            setJmStatus(prev => ({ state: 'error', data: prev.data || null, error: err && err.message ? err.message : String(err) }))
          }
        }
      }, [])

      const refreshJmStatus = useCallback(() => {
        if (statusAbortRef.current) statusAbortRef.current.abort()
        const controller = new AbortController()
        statusAbortRef.current = controller
        return fetchJmStatus(controller)
      }, [fetchJmStatus])

      useEffect(() => {
        refreshJmStatus()
        const timer = setInterval(() => { refreshJmStatus() }, 90000)
        return () => {
          clearInterval(timer)
          if (statusAbortRef.current) statusAbortRef.current.abort()
        }
      }, [refreshJmStatus])

      // Search history from the host (newest first; covers are cached locally).
      const fetchHistory = useCallback(async (controller) => {
        try {
          const response = await fetch(apiUrl('/history'), { credentials: 'same-origin', cache: 'no-store', signal: controller.signal })
          const data = await readJson(response)
          if (!response.ok || !data || data.ok === false) throw errorFromResponse(response, data)
          if (!controller.signal.aborted) {
            setHistory({ state: 'ready', items: Array.isArray(data.items) ? data.items : [], error: null })
          }
        } catch (err) {
          if (!controller.signal.aborted) {
            setHistory(prev => ({ state: 'error', items: prev.items || [], error: err && err.message ? err.message : String(err) }))
          }
        }
      }, [])

      const refreshHistory = useCallback(() => {
        if (historyAbortRef.current) historyAbortRef.current.abort()
        const controller = new AbortController()
        historyAbortRef.current = controller
        return fetchHistory(controller)
      }, [fetchHistory])

      useEffect(() => {
        refreshHistory()
        return () => { if (historyAbortRef.current) historyAbortRef.current.abort() }
      }, [refreshHistory])

      // Local PDFs already present in the download directory.
      const fetchPdfs = useCallback(async (controller) => {
        setPdfs(prev => ({ state: prev.items.length ? 'refreshing' : 'loading', items: prev.items, dir: prev.dir, error: null }))
        try {
          const response = await fetch(apiUrl('/pdfs'), { credentials: 'same-origin', cache: 'no-store', signal: controller.signal })
          const data = await readJson(response)
          if (!response.ok || !data || data.ok === false) throw errorFromResponse(response, data)
          if (!controller.signal.aborted) {
            setPdfs({ state: 'ready', items: Array.isArray(data.items) ? data.items : [], dir: String(data.dir || ''), error: null })
          }
        } catch (err) {
          if (!controller.signal.aborted) {
            setPdfs(prev => ({ state: 'error', items: prev.items || [], dir: prev.dir || '', error: err && err.message ? err.message : String(err) }))
          }
        }
      }, [])

      const refreshPdfs = useCallback(() => {
        if (pdfAbortRef.current) pdfAbortRef.current.abort()
        const controller = new AbortController()
        pdfAbortRef.current = controller
        return fetchPdfs(controller)
      }, [fetchPdfs])

      useEffect(() => {
        refreshPdfs()
        return () => { if (pdfAbortRef.current) pdfAbortRef.current.abort() }
      }, [refreshPdfs])

      const openPdfFile = useCallback(async (fileName, reveal) => {
        try {
          const response = await fetch(apiUrl('/pdf/open'), {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileName, reveal: Boolean(reveal) }),
          })
          const data = await readJson(response)
          if (!response.ok || !data || data.ok === false) throw errorFromResponse(response, data)
        } catch (err) {
          setError(t('pdfOpenFailed') + ' — ' + (err && err.message ? err.message : String(err)))
        }
      }, [t])

      const startSearch = useCallback(async () => {
        if (!image || busy === 'searching') return
        if (searchAbortRef.current) searchAbortRef.current.abort()
        const controller = new AbortController()
        searchAbortRef.current = controller
        setBusy('searching')
        setError(null)
        setResult(null)
        setDownloads({})
        setViewingRecordId(null)
        try {
          const response = await fetch(apiUrl('/search'), {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
              'Content-Type': image.file.type || 'image/png',
              'X-Image-Name': encodeURIComponent(image.name || ''),
            },
            body: image.file,
            signal: controller.signal,
          })
          const data = await readJson(response)
          if (!response.ok || !data || data.ok === false) throw errorFromResponse(response, data)
          if (!controller.signal.aborted) {
            setResult(data)
            refreshHistory()
          }
        } catch (err) {
          if (!controller.signal.aborted) {
            setError(t('searchFailed') + ' — ' + (err && err.message ? err.message : String(err)))
          }
        } finally {
          if (searchAbortRef.current === controller) searchAbortRef.current = null
          if (!controller.signal.aborted) setBusy(null)
        }
      }, [image, busy, t, refreshHistory])

      const startDownload = useCallback(async (albumId) => {
        // One generation per album: a second click while it is running is a no-op.
        if (downloadAbortRef.current[albumId]) return
        const controller = new AbortController()
        downloadAbortRef.current[albumId] = controller
        setDownloads(prev => ({ ...prev, [albumId]: { state: 'downloading' } }))
        try {
          const response = await fetch(apiUrl('/download'), {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ albumId }),
            signal: controller.signal,
          })
          const data = await readJson(response)
          if (!response.ok || !data || data.ok === false) throw errorFromResponse(response, data)
          if (!controller.signal.aborted) {
            setDownloads(prev => ({
              ...prev,
              [albumId]: { state: 'done', pdfPath: data.pdfPath, sizeBytes: data.sizeBytes, images: data.images },
            }))
            refreshHistory()
            refreshPdfs()
          }
        } catch (err) {
          if (!controller.signal.aborted) {
            setDownloads(prev => ({
              ...prev,
              [albumId]: { state: 'error', error: t('downloadFailed') + ' — ' + (err && err.message ? err.message : String(err)) },
            }))
          }
        } finally {
          if (downloadAbortRef.current[albumId] === controller) delete downloadAbortRef.current[albumId]
        }
      }, [t, refreshHistory, refreshPdfs])

      const copyPath = useCallback(async (albumId, pdfPath) => {
        try {
          await navigator.clipboard.writeText(pdfPath)
          setCopiedId(albumId)
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
          copyTimerRef.current = setTimeout(() => setCopiedId(null), 1600)
        } catch {
          setError(t('copyFailed'))
        }
      }, [t])

      const clearImage = useCallback(() => {
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
        if (searchAbortRef.current) searchAbortRef.current.abort()
        for (const controller of Object.values(downloadAbortRef.current)) controller.abort()
        downloadAbortRef.current = {}
        setImage(null)
        setResult(null)
        setError(null)
        setDownloads({})
        setBusy(null)
        setDragOver(false)
        setViewingRecordId(null)
        setLightbox(null)
        lightboxTriggerRef.current = null
        if (inputRef.current) inputRef.current.value = ''
      }, [])

      // Enlarged cover preview: opened by double-clicking (or Enter/Space on) a
      // cover thumbnail; closing returns focus to the trigger.
      const openLightbox = useCallback((albumId, alt, trigger) => {
        if (!albumId) return
        lightboxTriggerRef.current = trigger || null
        setLightbox({ albumId: String(albumId), alt: alt || '' })
      }, [])
      const closeLightbox = useCallback(() => {
        setLightbox(null)
        const trigger = lightboxTriggerRef.current
        lightboxTriggerRef.current = null
        if (trigger && trigger.isConnected) {
          try { trigger.focus() } catch { /* focus best-effort */ }
        }
      }, [])

      // Show a saved record's result again (covers + matches come from history).
      // An in-flight search is aborted so its late response cannot overwrite the
      // record being viewed; the page scrolls back up to the result area.
      const showRecord = useCallback((record) => {
        setError(null)
        if (searchAbortRef.current) {
          searchAbortRef.current.abort()
          searchAbortRef.current = null
        }
        setBusy(null)
        setViewingRecordId(record.id)
        setDownloads(record.pdf && record.pdf.albumId
          ? { [record.pdf.albumId]: { state: 'done', pdfPath: record.pdf.pdfPath || '', sizeBytes: record.pdf.sizeBytes, images: record.pdf.images } }
          : {})
        setResult({
          status: record.status,
          candidates: Array.isArray(record.candidates) ? record.candidates : [],
          match: record.match || null,
          recordId: record.id,
          cover: record.cover || null,
        })
        requestAnimationFrame(() => {
          if (scrollRef.current) scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' })
        })
      }, [])

      const deleteHistoryRecord = useCallback(async (id) => {
        // Cancel a pending history GET so an older list cannot resurrect the row.
        if (historyAbortRef.current) {
          historyAbortRef.current.abort()
          historyAbortRef.current = null
        }
        try {
          const response = await fetch(apiUrl('/history/delete'), {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
          })
          const data = await readJson(response)
          if (!response.ok || !data || data.ok === false) throw errorFromResponse(response, data)
          const items = Array.isArray(data.items) ? data.items : []
          setHistory({ state: 'ready', items, error: null })
          if (viewingRecordId === id) setViewingRecordId(null)
        } catch (err) {
          setError(t('historyActionFailed') + ' — ' + (err && err.message ? err.message : String(err)))
        }
      }, [t, viewingRecordId])

      const clearHistoryRecords = useCallback(async () => {
        setConfirmClearHistory(false)
        // Cancel a pending history GET so an older list cannot reappear.
        if (historyAbortRef.current) {
          historyAbortRef.current.abort()
          historyAbortRef.current = null
        }
        try {
          const response = await fetch(apiUrl('/history/clear'), {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
          })
          const data = await readJson(response)
          if (!response.ok || !data || data.ok === false) throw errorFromResponse(response, data)
          const items = Array.isArray(data.items) ? data.items : []
          setHistory({ state: 'ready', items, error: null })
          setViewingRecordId(null)
        } catch (err) {
          setError(t('historyActionFailed') + ' — ' + (err && err.message ? err.message : String(err)))
        }
      }, [t])

      const matches = result && result.match ? (result.match.jm_matches || []) : []
      const candidates = result && Array.isArray(result.candidates) ? result.candidates : []
      const matchImage = result && result.match ? (result.match.image || {}) : {}
      const statusData = jmStatus.data
      const statusInfo = statusSummary(statusData)
      const statusTone = statusData ? statusInfo.tone : (jmStatus.state === 'error' ? 'jmi-dot-bad' : '')
      const statusBusy = jmStatus.state === 'loading' || jmStatus.state === 'refreshing'

      return h('section', { className: 'jmi-page' },
        h('div', { className: 'jmi-scroll', ref: scrollRef },
          h('div', { className: 'jmi-content' },
            h('header', { className: 'jmi-heading' },
              h('div', null,
                h('h1', null, t('title')),
                h('p', { className: 'jmi-subtitle' }, t('subtitle')),
              ),
            ),

            h('div', { className: 'jmi-card jmi-net', 'aria-label': t('networkTitle') },
              h('div', { className: 'jmi-net-head' },
                h('div', { className: 'jmi-net-title-wrap' },
                  h('span', { className: 'jmi-net-dot ' + statusTone, 'aria-hidden': true }),
                  h('h2', { className: 'jmi-net-title' }, t('networkTitle')),
                  h('span', { className: 'jmi-net-state' }, statusData ? t(statusInfo.key) : (jmStatus.state === 'error' ? t('networkFailed') : t('networkChecking'))),
                  statusData && h('span', { className: 'jmi-net-time' }, t('networkCheckedAt') + formatClock(statusData.checkedAt)),
                ),
                h('button', {
                  type: 'button', className: 'jmi-btn', disabled: statusBusy, 'aria-busy': statusBusy,
                  onClick: refreshJmStatus,
                }, statusBusy
                  ? [h('span', { key: 's', className: 'jmi-spin', 'aria-hidden': true }), t('networkChecking')]
                  : t('networkRecheck')),
              ),
              jmStatus.state === 'error' && h('div', { className: 'jmi-notice jmi-error', role: 'alert' }, t('networkFailed') + ' — ' + jmStatus.error),
              statusData && h(React.Fragment, null,
                h('div', { className: 'jmi-net-groups' },
                  h('div', { className: 'jmi-net-group' },
                    h('div', { className: 'jmi-net-label' }, t('networkApi') + ' · ' + (statusData.apiDomains || []).filter((item) => item.ok).length + '/' + (statusData.apiDomains || []).length),
                    h('div', { className: 'jmi-net-list' },
                      (statusData.apiDomains || []).map((item) => h('span', {
                        key: item.domain, className: 'jmi-net-chip', title: item.error || item.url || item.domain,
                      },
                        h('span', { className: 'jmi-net-dot ' + (item.ok ? 'jmi-dot-ok' : 'jmi-dot-bad'), 'aria-hidden': true }),
                        h('span', { className: 'jmi-net-host' }, item.domain),
                        h('span', { className: 'jmi-net-ms' }, item.ok ? (item.latencyMs || item.latency_ms) + ' ms' : '×'),
                      )),
                    ),
                  ),
                  h('div', { className: 'jmi-net-group' },
                    h('div', { className: 'jmi-net-label' }, t('networkImage') + ' · ' + (statusData.imageDomains || []).filter((item) => item.ok).length + '/' + (statusData.imageDomains || []).length),
                    h('div', { className: 'jmi-net-list' },
                      (statusData.imageDomains || []).map((item) => h('span', {
                        key: item.domain, className: 'jmi-net-chip', title: item.error || item.url || item.domain,
                      },
                        h('span', { className: 'jmi-net-dot ' + (item.ok ? 'jmi-dot-ok' : 'jmi-dot-warn'), 'aria-hidden': true }),
                        h('span', { className: 'jmi-net-host' }, item.domain),
                        h('span', { className: 'jmi-net-ms' }, item.ok ? (item.latencyMs || item.latency_ms) + ' ms' : (item.error || '×')),
                      )),
                    ),
                  ),
                ),
                h('div', { className: 'jmi-net-hint' }, t('networkHint')),
              ),
            ),

            h('div', { className: 'jmi-card' },
              image
                ? h('div', { className: 'jmi-preview' },
                    h('img', { className: 'jmi-thumb', src: image.url, alt: image.name }),
                    h('div', { className: 'jmi-file' },
                      h('div', null,
                        h('div', { className: 'jmi-filename' }, image.name),
                        h('div', { className: 'jmi-filesize' }, formatBytes(image.size)),
                      ),
                      h('div', { className: 'jmi-actions' },
                        h('button', {
                          type: 'button', className: 'jmi-btn jmi-btn-primary',
                          ref: searchButtonRef,
                          disabled: busy === 'searching', 'aria-busy': busy === 'searching', onClick: startSearch,
                        }, busy === 'searching' ? [h('span', { key: 's', className: 'jmi-spin', 'aria-hidden': true }), t('searching')] : t('search')),
                        h('button', { type: 'button', className: 'jmi-btn', onClick: clearImage, disabled: busy === 'searching' }, t('clear')),
                        h('button', { type: 'button', className: 'jmi-btn', onClick: () => inputRef.current && inputRef.current.click(), disabled: busy === 'searching' }, t('replace')),
                      ),
                    ),
                  )
                : h('button', {
                    type: 'button', className: 'jmi-drop' + (dragOver ? ' jmi-over' : ''),
                    onClick: () => inputRef.current && inputRef.current.click(),
                  },
                    h('span', { className: 'jmi-drop-title' }, t('dropTitle')),
                    h('span', { className: 'jmi-drop-hint' }, t('dropHint')),
                  ),
              h('div', { className: 'jmi-sr', role: 'status', 'aria-live': 'polite' }, busy === 'searching' ? t('searching') : ''),
              h('input', {
                ref: inputRef, type: 'file', accept: 'image/*', style: { display: 'none' },
                onChange: (event) => acceptFile(event.target.files && event.target.files[0]),
              }),
            ),

            env.state === 'incomplete' && h('div', { className: 'jmi-notice jmi-warn' }, t('envWarning')),
            env.state === 'unreachable' && h('div', { className: 'jmi-notice jmi-warn' }, t('hostUnreachable')),
            env.state === 'loading' && h('div', { className: 'jmi-status' }, t('hostStatusLoading')),

            error && h('div', { className: 'jmi-notice jmi-error', role: 'alert' }, error),

            result && h(React.Fragment, null,
              h('div', { className: 'jmi-card' },
                h('div', { className: 'jmi-section' },
                  h('h2', { className: 'jmi-section-title' },
                    t('candidatesTitle'),
                    h('span', { className: 'jmi-section-hint' }, t('candidatesHint')),
                  ),
                  candidates.length === 0
                    ? h('div', { className: 'jmi-notice' }, t('noImageMatch'))
                    : h('ul', { className: 'jmi-list' },
                        candidates.map((item, index) => {
                          const link = safeExternalUrl(item.detail_url || item.page_url)
                          return h('li', { key: index, className: 'jmi-row' },
                            h('span', { className: 'jmi-row-index' }, String(index + 1)),
                            h('div', { className: 'jmi-row-main' },
                              h('div', { className: 'jmi-row-title' }, item.title || '—'),
                              h('div', { className: 'jmi-row-meta' },
                                item.source && h('span', null, item.source),
                                link && h('a', {
                                  className: 'jmi-link', href: link, target: '_blank', rel: 'noreferrer noopener',
                                }, t('viewSource')),
                              ),
                            ),
                            h('span', { className: 'jmi-badge' }, formatPercent(item.similarity)),
                          )
                        }),
                      ),
                ),
              ),
              (result.match || result.status === 'no_jm_match') && h('div', { className: 'jmi-card' },
                h('div', { className: 'jmi-section' },
                  h('h2', { className: 'jmi-section-title' }, t('resultsTitle')),
                  result.match && h('div', { className: 'jmi-match-head' },
                    h('span', { className: 'jmi-chip' }, t('keyword') + ': ' + (result.match.keyword || '—')),
                    matchImage.similarity !== undefined && h('span', { className: 'jmi-chip' }, formatPercent(matchImage.similarity)),
                    matchImage.title && h('span', null, matchImage.title),
                    matchImage.source && h('span', { className: 'jmi-chip' }, matchImage.source),
                  ),
                  matches.length === 0
                    ? h('div', { className: 'jmi-notice' }, t('noMatch'))
                    : h('ul', { className: 'jmi-list' },
                        matches.map((album) => {
                          const state = downloads[album.id] || { state: 'idle' }
                          return h('li', { key: album.id, className: 'jmi-row jmi-match-row' },
                            h(CoverTrigger, {
                              albumId: album.id, alt: t('coverAlt') + ' JM' + album.id, zoomLabel: t('coverZoom'), onOpen: openLightbox,
                            }),
                            h('div', { className: 'jmi-row-main' },
                              h('div', { className: 'jmi-row-title' }, 'JM' + album.id + ' · ' + (album.title || '—')),
                              h('div', { className: 'jmi-row-meta' },
                                h('span', null, (album.author || t('noAuthor'))),
                                h('span', null, t('matchPercent') + ' ' + formatPercent(Number(album.score) * 100)),
                              ),
                            ),
                            h('div', { className: 'jmi-match-actions' },
                              state.state === 'idle' && h('button', {
                                type: 'button', className: 'jmi-btn jmi-btn-primary',
                                onClick: () => startDownload(album.id),
                              }, t('downloadPdf')),
                              state.state === 'downloading' && h('span', { className: 'jmi-btn jmi-btn-static', role: 'status' },
                                h('span', { className: 'jmi-spin' }), t('downloading')),
                              state.state === 'done' && h('div', { className: 'jmi-done', role: 'status' },
                                h('span', { className: 'jmi-done-ok' },
                                  t('downloaded') + (state.images ? ' · ' + state.images + ' ' + t('pageUnit') : '') + (state.sizeBytes ? ' · ' + formatBytes(state.sizeBytes) : '')),
                                h('span', { className: 'jmi-done-path' }, state.pdfPath || ''),
                                h('div', { className: 'jmi-done-actions' },
                                  h('button', {
                                    type: 'button', className: 'jmi-btn',
                                    onClick: () => copyPath(album.id, state.pdfPath || ''),
                                  }, copiedId === album.id ? t('copied') : t('copyPath')),
                                ),
                              ),
                              state.state === 'error' && h('div', { className: 'jmi-done' },
                                h('span', { className: 'jmi-done-err' }, state.error || t('downloadFailed')),
                                h('button', {
                                  type: 'button', className: 'jmi-btn',
                                  onClick: () => startDownload(album.id),
                                }, t('downloadPdf')),
                              ),
                            ),
                          )
                        }),
                      ),
                ),
              ),
            ),

            h('div', { className: 'jmi-card' },
              h('div', { className: 'jmi-section' },
                h('div', { className: 'jmi-history-head' },
                  h('h2', { className: 'jmi-section-title' },
                    t('historyTitle'),
                    history.state === 'ready' && h('span', { className: 'jmi-section-hint' }, t('historyCount', { count: history.items.length })),
                  ),
                  history.state === 'ready' && history.items.length > 0 && (confirmClearHistory
                    ? h('div', { className: 'jmi-actions' },
                        h('button', { type: 'button', className: 'jmi-btn', onClick: () => setConfirmClearHistory(false) }, t('historyClearCancel')),
                        h('button', { type: 'button', className: 'jmi-btn jmi-danger', onClick: clearHistoryRecords }, t('historyClearConfirm')),
                      )
                    : h('button', { type: 'button', className: 'jmi-btn', onClick: () => setConfirmClearHistory(true) }, t('historyClear'))),
                ),
                history.state === 'error' && h('div', { className: 'jmi-notice jmi-error', role: 'alert' }, t('historyLoadFailed') + ' — ' + history.error),
                history.state === 'ready' && history.items.length === 0
                  ? h('div', { className: 'jmi-notice' }, t('historyEmpty'))
                  : h('ul', { className: 'jmi-list' },
                      history.items.map((record) => {
                        const top = record.match && Array.isArray(record.match.jm_matches) ? record.match.jm_matches[0] : null
                        const summary = record.status === 'ok' && top
                          ? 'JM' + top.id + ' · ' + (top.title || '—')
                          : (record.status === 'no_jm_match' ? t('noMatchShort') : t('noImageMatchShort'))
                        const coverAlbumId = (record.cover && record.cover.albumId) || (top && top.id) || ''
                        const viewing = viewingRecordId === record.id
                        return h('li', { key: record.id, className: 'jmi-row jmi-history-row' + (viewing ? ' jmi-history-active' : '') },
                          coverAlbumId
                            ? h(CoverTrigger, {
                                albumId: coverAlbumId, alt: t('coverAlt') + ' JM' + coverAlbumId, zoomLabel: t('coverZoom'), onOpen: openLightbox,
                              })
                            : h('div', { className: 'jmi-cover jmi-cover-empty', 'aria-hidden': true }, h(CoverGlyph)),
                          h('div', { className: 'jmi-row-main' },
                            h('div', { className: 'jmi-row-title' }, summary),
                            h('div', { className: 'jmi-row-meta' },
                              h('span', null, formatRecordTime(record.createdAt)),
                              record.keyword && h('span', null, t('keyword') + ': ' + record.keyword),
                              record.imageName && h('span', null, record.imageName),
                              record.pdf && h('span', { className: 'jmi-history-pdf' }, t('pdfSavedShort')),
                            ),
                          ),
                          h('div', { className: 'jmi-history-actions' },
                            h('button', {
                              type: 'button', className: 'jmi-btn', 'aria-pressed': viewing,
                              onClick: () => showRecord(record),
                            }, viewing ? t('historyViewing') : t('historyLoad')),
                            h('button', {
                              type: 'button', className: 'jmi-btn',
                              onClick: () => deleteHistoryRecord(record.id),
                            }, t('historyDelete')),
                          ),
                        )
                      }),
                    ),
              ),
            ),

            h('div', { className: 'jmi-card' },
              h('div', { className: 'jmi-section' },
                h('div', { className: 'jmi-history-head' },
                  h('h2', { className: 'jmi-section-title' },
                    t('pdfsTitle'),
                    pdfs.state === 'ready' && h('span', { className: 'jmi-section-hint' }, t('pdfsCount', { count: pdfs.items.length })),
                  ),
                  h('button', {
                    type: 'button', className: 'jmi-btn',
                    disabled: pdfs.state === 'loading' || pdfs.state === 'refreshing',
                    onClick: refreshPdfs,
                  }, pdfs.state === 'loading' || pdfs.state === 'refreshing' ? t('networkChecking') : t('pdfRefresh')),
                ),
                pdfs.dir && h('div', { className: 'jmi-pdf-dir' }, t('pdfsDir') + ': ' + pdfs.dir),
                pdfs.state === 'error' && h('div', { className: 'jmi-notice jmi-error', role: 'alert' }, t('pdfLoadFailed') + ' — ' + pdfs.error),
                pdfs.items.length === 0
                  ? (pdfs.state === 'ready' && h('div', { className: 'jmi-notice' }, t('pdfsEmpty')))
                  : h('ul', { className: 'jmi-list', style: { marginTop: '10px' } },
                      pdfs.items.map((item) => {
                        const copyId = 'pdf:' + item.fileName
                        const label = item.albumId ? 'JM' + item.albumId + (item.title ? ' · ' + item.title : '') : item.fileName
                        return h('li', { key: item.fileName, className: 'jmi-row jmi-history-row jmi-pdf-row' },
                          item.albumId
                            ? h(CoverTrigger, {
                                albumId: item.albumId, alt: t('coverAlt') + ' JM' + item.albumId, zoomLabel: t('coverZoom'), onOpen: openLightbox,
                              })
                            : h('div', { className: 'jmi-cover jmi-cover-empty', 'aria-hidden': true }, h(CoverGlyph)),
                          h('div', { className: 'jmi-row-main' },
                            h('div', { className: 'jmi-row-title' }, label),
                            h('div', { className: 'jmi-row-meta' },
                              h('span', null, item.fileName),
                              h('span', null, formatBytes(item.sizeBytes)),
                              h('span', null, formatRecordTime(item.modifiedAt)),
                            ),
                          ),
                          h('div', { className: 'jmi-pdf-actions' },
                            h('button', {
                              type: 'button', className: 'jmi-btn jmi-btn-primary',
                              onClick: () => openPdfFile(item.fileName, false),
                            }, t('pdfOpen')),
                            h('button', {
                              type: 'button', className: 'jmi-btn',
                              onClick: () => copyPath(copyId, item.path || ''),
                            }, copiedId === copyId ? t('copied') : t('copyPath')),
                            h('button', {
                              type: 'button', className: 'jmi-btn',
                              onClick: () => openPdfFile(item.fileName, true),
                            }, t('pdfReveal')),
                          ),
                        )
                      }),
                    ),
              ),
            ),

            h('div', { className: 'jmi-footer' }, t('footerNote')),
          ),
        ),
        lightbox && h(CoverLightbox, {
          albumId: lightbox.albumId, alt: lightbox.alt, onClose: closeLightbox, t,
        }),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'jm-image-search: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.plugin = '@local/dsh-jm-image-search'
          style.dataset.pluginCss = '@local/dsh-jm-image-search/client.css'
          style.textContent = css
          document.head.appendChild(style)
          return () => style.remove()
        }, 'jm-image-search: styles')

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, SearchPanel))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 30,
          locale: NS,
          label: () => t('panel'),
        }, SidebarIcon))
      },
    }
  },
})

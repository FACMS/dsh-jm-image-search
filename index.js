/**
 * Host half of the JM image search bundle.
 *
 * One operation per capability, two callers: the browser panel talks to the
 * HTTP routes under `/jm-image-search/api`, and the agent's `jm_image_search`
 * and `jm_download_pdf` tools call the same functions. The actual reverse
 * image search (SoutuBot) and JMComic title matching run in Python scripts
 * shipped in `scripts/`, using the libraries in `pylibs/`.
 */
import { spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const inject = ['tools']

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROUTE_PREFIX = '/jm-image-search/api'
const SEARCH_SCRIPT = path.join(HERE, 'scripts', 'jm_img_search.py')
const DOWNLOAD_SCRIPT = path.join(HERE, 'scripts', 'jm_download_pdf.py')
const STATUS_SCRIPT = path.join(HERE, 'scripts', 'jm_status.py')
const COVER_SCRIPT = path.join(HERE, 'scripts', 'jm_cover.py')
const MAX_STDOUT_CHARS = 2 * 1024 * 1024
const MAX_STDERR_CHARS = 16 * 1024
const MAX_DOWNLOAD_ID_LENGTH = 9

const IMAGE_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/bmp': '.bmp',
}

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function defaultPythonPath() {
  const candidates = [
    process.env.DSH_JM_PYTHON,
    process.env.DSH_PYTHON,
    path.join(
      os.homedir(),
      '.dsh',
      'dsh-runtimes',
      'dsh-primary-runtime',
      'dependencies',
      'python',
      'python.exe',
    ),
  ].filter((value) => typeof value === 'string' && value.length > 0)
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  return process.platform === 'win32' ? 'python' : 'python3'
}

function clampInt(value, fallback, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(number)))
}

function clampNumber(value, fallback, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, number))
}

function createConfig(raw = {}) {
  const top = clampInt(raw.top, 10, 1, 20)
  const timeoutSec = clampInt(raw.timeoutSec, 60, 5, 180)
  return {
    pythonPath: typeof raw.pythonPath === 'string' && raw.pythonPath.trim()
      ? raw.pythonPath
      : defaultPythonPath(),
    pylibsDir: typeof raw.pylibsDir === 'string' && raw.pylibsDir.trim()
      ? raw.pylibsDir
      : path.join(HERE, 'pylibs'),
    downloadDir: typeof raw.downloadDir === 'string' && raw.downloadDir.trim()
      ? raw.downloadDir
      : path.join(HERE, 'downloads'),
    workspaceDir: typeof raw.workspaceDir === 'string' && raw.workspaceDir.trim()
      ? raw.workspaceDir
      : process.cwd(),
    dataDir: typeof raw.dataDir === 'string' && raw.dataDir.trim()
      ? raw.dataDir
      : path.join(HERE, 'data'),
    top,
    minSimilarity: clampNumber(raw.minSimilarity, 40, 0, 100),
    timeoutSec,
    searchTimeoutMs: clampInt(raw.searchTimeoutMs, (timeoutSec + 60) * 1000, 10000, 300000),
    downloadTimeoutMs: clampInt(raw.downloadTimeoutMs, 15 * 60 * 1000, 30000, 30 * 60 * 1000),
    statusTimeoutMs: clampInt(raw.statusTimeoutMs, 60000, 5000, 120000),
    coverTimeoutMs: clampInt(raw.coverTimeoutMs, 45000, 5000, 120000),
    historyLimit: clampInt(raw.historyLimit, 50, 1, 500),
    maxUploadBytes: clampInt(raw.maxUploadBytes, 25 * 1024 * 1024, 1024 * 1024, 64 * 1024 * 1024),
  }
}

/**
 * Durable search history + local cover cache under `dataDir`.
 * history.json holds the newest-first records; covers/JM<albumId>.jpg is the
 * local cover copy shared by the result rows and the history list.
 */
function createHistoryStore(config) {
  const coversDir = path.join(config.dataDir, 'covers')
  const historyFile = path.join(config.dataDir, 'history.json')
  let cache
  let chain = Promise.resolve()

  async function readState() {
    if (cache) return cache
    try {
      const parsed = JSON.parse(await fsp.readFile(historyFile, 'utf8'))
      const items = Array.isArray(parsed?.items) ? parsed.items.filter((item) => item && typeof item.id === 'string') : []
      cache = { version: 1, items }
    } catch (error) {
      if (error?.code === 'ENOENT') {
        cache = { version: 1, items: [] }
      } else {
        // Keep the unreadable file for manual recovery instead of overwriting it.
        console.error('[dsh-jm-image-search] history read failed', error)
        const backup = `${historyFile}.corrupt-${Date.now()}.bak`
        await fsp.rename(historyFile, backup).catch(() => {})
        cache = { version: 1, items: [] }
      }
    }
    return cache
  }

  async function writeState(state) {
    await fsp.mkdir(config.dataDir, { recursive: true })
    const temp = `${historyFile}.${randomUUID()}.tmp`
    try {
      await fsp.writeFile(temp, JSON.stringify(state, null, 2), 'utf8')
      await fsp.rename(temp, historyFile)
    } catch (error) {
      await fsp.rm(temp, { force: true }).catch(() => {})
      throw error
    }
  }

  // Commit a new state: the cache only changes after the file was replaced, so
  // a failed write cannot leave memory and disk disagreeing.
  async function commit(next) {
    await writeState(next)
    cache = next
    return next
  }

  function serial(task) {
    const run = chain.then(task, task)
    chain = run.then(() => undefined, () => undefined)
    return run
  }

  async function list() {
    return serial(async () => (await readState()).items.slice())
  }

  async function add(entry) {
    return serial(async () => {
      const state = await readState()
      const items = [entry, ...state.items].slice(0, config.historyLimit)
      await commit({ version: 1, items })
      return entry
    })
  }

  async function remove(id) {
    return serial(async () => {
      const state = await readState()
      const items = state.items.filter((item) => item.id !== id)
      if (items.length !== state.items.length) await commit({ version: 1, items })
      return items.slice()
    })
  }

  async function clear() {
    return serial(async () => {
      await commit({ version: 1, items: [] })
      return []
    })
  }

  /** Attach the last generated PDF to every history record that matched this album. */
  async function recordDownload(info) {
    return serial(async () => {
      const state = await readState()
      let changed = false
      const items = state.items.map((item) => {
        const ids = Array.isArray(item?.match?.jm_matches)
          ? item.match.jm_matches.map((album) => String(album?.id ?? ''))
          : []
        if (!ids.includes(info.albumId)) return item
        const prev = item.pdf
        if (prev && prev.albumId === info.albumId && prev.pdfPath === info.pdfPath && prev.sizeBytes === info.sizeBytes) return item
        changed = true
        return {
          ...item,
          pdf: {
            albumId: info.albumId,
            pdfPath: info.pdfPath,
            sizeBytes: info.sizeBytes,
            images: info.images,
            at: Date.now(),
          },
        }
      })
      if (changed) await commit({ version: 1, items })
    })
  }

  return { coversDir, list, add, remove, clear, recordDownload }
}

function runPython(config, script, args, options = {}) {
  const { signal, timeoutMs } = options
  return new Promise((resolve, reject) => {
    let settled = false
    let stderr = ''
    let stdout = ''
    let timedOut = false

    const child = spawn(config.pythonPath, ['-X', 'utf8', script, ...args], {
      cwd: config.workspaceDir,
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        JM_PYLIBS_DIR: config.pylibsDir,
        JM_DOWNLOAD_DIR: config.downloadDir,
      },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    const cleanup = () => {
      clearTimeout(timer)
      if (signal) signal.removeEventListener('abort', onAbort)
    }
    const fail = (error) => {
      if (settled) return
      settled = true
      cleanup()
      reject(error)
    }
    const onAbort = () => {
      child.kill()
      fail(new HttpError(499, '操作已取消'))
    }

    const timer = setTimeout(() => {
      timedOut = true
      child.kill()
    }, timeoutMs)
    if (signal) {
      if (signal.aborted) onAbort()
      else signal.addEventListener('abort', onAbort, { once: true })
    }
    if (settled) return

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      if (stdout.length < MAX_STDOUT_CHARS) stdout += chunk
    })
    child.stderr.on('data', (chunk) => {
      if (stderr.length < MAX_STDERR_CHARS) stderr += chunk
    })
    child.on('error', (error) => {
      fail(new HttpError(503, `无法启动 Python（${config.pythonPath}）：${error.message}`))
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      cleanup()
      if (timedOut) {
        reject(new HttpError(504, `Python 脚本超时（${Math.round(timeoutMs / 1000)} 秒）`))
        return
      }
      if (code !== 0) {
        const detail = lastLine(stderr) || lastLine(stdout) || `退出码 ${code}`
        reject(new HttpError(502, detail))
        return
      }
      resolve({ stdout, stderr })
    })
  })
}

function lastLine(text) {
  const lines = String(text || '').trim().split(/\r?\n/).filter(Boolean)
  return lines.length ? lines[lines.length - 1].slice(0, 500) : ''
}

function parseJsonLine(stdout, script) {
  const lines = String(stdout || '').trim().split(/\r?\n/).filter(Boolean)
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    try {
      return JSON.parse(lines[index])
    } catch {
      // Not the result line; keep scanning upward.
    }
  }
  throw new HttpError(502, `${script} 没有返回可解析的 JSON 结果`)
}

function resolveImagePath(config, imagePath) {
  const raw = String(imagePath || '').trim()
  if (!raw) throw new HttpError(400, '缺少图片路径')
  let value = raw
  if (value.startsWith('file://')) {
    try {
      value = fileURLToPath(value)
    } catch {
      throw new HttpError(400, '图片路径不是合法的 file URL')
    }
  }
  const resolved = path.isAbsolute(value) ? value : path.resolve(config.workspaceDir, value)
  return resolved
}

function createOperations(config) {
  const history = createHistoryStore(config)
  const coverPending = new Map()

  function normalizeAlbumId(albumId) {
    const digits = String(albumId ?? '').trim().replace(/^JM/i, '')
    if (!/^[0-9]{1,9}$/.test(digits)) {
      throw new HttpError(400, 'JM 编号只能是 1 到 9 位数字')
    }
    return digits
  }

  function coverFile(albumId) {
    return path.join(history.coversDir, `JM${albumId}.jpg`)
  }

  /**
   * Make sure a local cover copy exists for an album (downloads on first use).
   * Concurrent requests for the same album share one Python download.
   */
  async function ensureCover(albumId, signal) {
    const digits = normalizeAlbumId(albumId)
    const file = coverFile(digits)
    try {
      const stat = await fsp.stat(file)
      if (stat.isFile() && stat.size > 64) return { albumId: digits, coverPath: file, cached: true }
    } catch {
      // no local copy yet
    }
    let pending = coverPending.get(digits)
    if (!pending) {
      pending = (async () => {
        await fsp.mkdir(history.coversDir, { recursive: true })
        // Shared by every waiter: do not bind the single download to the first
        // caller's signal, or one aborted request would fail all the others.
        const { stdout } = await runPython(config, COVER_SCRIPT, [digits, file], { timeoutMs: config.coverTimeoutMs })
        const result = parseJsonLine(stdout, 'jm_cover.py')
        if (String(result.status || '') !== 'ok') throw new HttpError(502, String(result.error || '封面下载失败'))
        return { albumId: digits, coverPath: file, cached: false }
      })()
      coverPending.set(digits, pending)
      pending.then(
        () => { if (coverPending.get(digits) === pending) coverPending.delete(digits) },
        () => { if (coverPending.get(digits) === pending) coverPending.delete(digits) },
      )
    }
    return pending
  }

  async function searchImage({ imagePath, imageBytes, mime, imageName, top, minSimilarity, signal } = {}) {
    const usedTop = clampInt(top, config.top, 1, 20)
    const usedMinSimilarity = clampNumber(minSimilarity, config.minSimilarity, 0, 100)
    let tempPath
    try {
      let targetPath
      let cleanupPath
      let displayName = typeof imageName === 'string' ? imageName.trim().slice(0, 200) : ''
      if (imageBytes !== undefined) {
        if (!imageBytes || imageBytes.length === 0) throw new HttpError(400, '图片内容为空')
        if (!displayName) displayName = '截图'
        const extension = IMAGE_EXTENSIONS[String(mime || '').toLowerCase()] || '.img'
        const tempDir = path.join(os.tmpdir(), 'dsh-jm-image-search')
        await fsp.mkdir(tempDir, { recursive: true })
        tempPath = path.join(tempDir, `${randomUUID()}${extension}`)
        await fsp.writeFile(tempPath, imageBytes)
        targetPath = tempPath
        cleanupPath = tempPath
      } else {
        targetPath = resolveImagePath(config, imagePath)
        displayName = path.basename(targetPath)
        const stat = await fsp.stat(targetPath).catch(() => undefined)
        if (!stat || !stat.isFile()) throw new HttpError(400, `找不到图片文件：${targetPath}`)
        if (stat.size === 0) throw new HttpError(400, '图片文件为空')
        if (stat.size > config.maxUploadBytes) throw new HttpError(413, '图片文件太大')
      }
      try {
        const { stdout } = await runPython(config, SEARCH_SCRIPT, [
          targetPath,
          '--json',
          '--top', String(usedTop),
          '--min-similarity', String(usedMinSimilarity),
          '--timeout', String(config.timeoutSec),
        ], { signal, timeoutMs: config.searchTimeoutMs })
        const result = parseJsonLine(stdout, 'jm_img_search.py')
        const outcome = {
          status: String(result.status || 'no_image_match'),
          candidates: Array.isArray(result.candidates) ? result.candidates : [],
          match: result.match ?? null,
        }
        // Save the cover of the best matched album locally so the history
        // record keeps its thumbnail even when the CDN is slow later.
        let cover = null
        const topAlbum = outcome.match?.jm_matches?.[0]
        const topAlbumId = topAlbum?.id ? String(topAlbum.id) : ''
        if (topAlbumId && !signal?.aborted) {
          try {
            const saved = await ensureCover(topAlbumId, signal)
            cover = { albumId: topAlbumId, saved: true, cached: Boolean(saved.cached) }
          } catch (error) {
            cover = { albumId: topAlbumId, saved: false, error: (error?.message || String(error)).slice(0, 200) }
          }
        } else if (topAlbumId) {
          cover = { albumId: topAlbumId, saved: false, error: '已取消' }
        }
        const record = {
          id: randomUUID(),
          createdAt: Date.now(),
          imageName: displayName || '截图',
          status: outcome.status,
          keyword: outcome.match?.keyword || '',
          candidates: outcome.candidates.slice(0, 3),
          match: outcome.match,
          cover,
          pdf: null,
        }
        try {
          await history.add(record)
        } catch (error) {
          console.error('[dsh-jm-image-search] history write failed', error)
        }
        return { ...outcome, recordId: record.id, cover }
      } finally {
        if (cleanupPath) await fsp.rm(cleanupPath, { force: true }).catch(() => {})
      }
    } catch (error) {
      if (error instanceof HttpError) throw error
      throw new HttpError(500, error?.message || String(error))
    }
  }

  async function downloadPdf({ albumId, signal } = {}) {
    const digits = normalizeAlbumId(albumId)
    if (digits.length > MAX_DOWNLOAD_ID_LENGTH) throw new HttpError(400, 'JM 编号过长')
    await fsp.mkdir(config.downloadDir, { recursive: true })
    try {
      const { stdout } = await runPython(config, DOWNLOAD_SCRIPT, [
        digits,
        '--json',
        '--out', config.downloadDir,
      ], { signal, timeoutMs: config.downloadTimeoutMs })
      const result = parseJsonLine(stdout, 'jm_download_pdf.py')
      const info = {
        status: String(result.status || 'ok'),
        albumId: digits,
        title: String(result.title || ''),
        pdfPath: String(result.pdf_path || ''),
        images: Number(result.images || 0),
        sizeBytes: Number(result.size_bytes || 0),
      }
      try {
        await history.recordDownload({
          albumId: digits,
          pdfPath: info.pdfPath,
          sizeBytes: info.sizeBytes,
          images: info.images,
        })
      } catch (error) {
        console.error('[dsh-jm-image-search] history download update failed', error)
      }
      return info
    } catch (error) {
      if (error instanceof HttpError) throw error
      throw new HttpError(500, error?.message || String(error))
    }
  }

  /** Probe JM API + image CDN connectivity; returns the script's structured result. */
  async function jmStatus({ signal } = {}) {
    try {
      const { stdout } = await runPython(config, STATUS_SCRIPT, ['--timeout', '5'], {
        signal,
        timeoutMs: config.statusTimeoutMs,
      })
      const result = parseJsonLine(stdout, 'jm_status.py')
      if (String(result.status || '') !== 'ok') throw new HttpError(502, 'JM 状态探测未返回结果')
      return {
        ok: true,
        status: 'ok',
        checkedAt: Number(result.checked_at) || Date.now(),
        online: Boolean(result.online),
        imageOnline: Boolean(result.image_online),
        activeDomain: String(result.active_domain || ''),
        apiDomains: Array.isArray(result.api_domains) ? result.api_domains : [],
        imageDomains: Array.isArray(result.image_domains) ? result.image_domains : [],
      }
    } catch (error) {
      if (error instanceof HttpError) throw error
      throw new HttpError(500, error?.message || String(error))
    }
  }

  async function listHistory() {
    return history.list()
  }

  async function deleteHistory(id) {
    const key = String(id ?? '')
    if (!key) throw new HttpError(400, '缺少记录 id')
    return history.remove(key)
  }

  async function clearHistory() {
    return history.clear()
  }

  /** Local PDFs already in the download directory (newest first), enriched with history titles. */
  async function listPdfs() {
    const dir = path.resolve(config.downloadDir)
    await fsp.mkdir(dir, { recursive: true }).catch(() => {})
    const entries = await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])
    const items = []
    for (const entry of entries) {
      if (!entry.isFile() || !/\.pdf$/i.test(entry.name)) continue
      const filePath = path.join(dir, entry.name)
      const stat = await fsp.stat(filePath).catch(() => undefined)
      if (!stat || !stat.isFile()) continue
      const match = /^JM([0-9]{1,9})\.pdf$/i.exec(entry.name)
      items.push({
        fileName: entry.name,
        albumId: match ? match[1] : '',
        sizeBytes: stat.size,
        modifiedAt: Math.round(stat.mtimeMs),
        path: filePath,
        title: '',
        author: '',
      })
    }
    items.sort((a, b) => b.modifiedAt - a.modifiedAt || a.fileName.localeCompare(b.fileName))
    try {
      const records = await history.list()
      for (const item of items) {
        if (!item.albumId) continue
        for (const record of records) {
          const albums = Array.isArray(record?.match?.jm_matches) ? record.match.jm_matches : []
          const hit = albums.find((album) => String(album?.id ?? '') === item.albumId)
          if (hit) {
            item.title = String(hit.title || '')
            item.author = String(hit.author || '')
            break
          }
        }
      }
    } catch (error) {
      console.error('[dsh-jm-image-search] history read for pdf list failed', error)
    }
    return { ok: true, dir, items }
  }

  /** Open a listed PDF with the OS viewer, or reveal it in the file manager. */
  async function openPdf({ fileName, reveal } = {}) {
    const name = String(fileName ?? '')
    if (!name || name !== path.basename(name) || /[\\/:*?"<>|]/.test(name) || !/\.pdf$/i.test(name)) {
      throw new HttpError(400, '不是合法的 PDF 文件名')
    }
    const dir = path.resolve(config.downloadDir)
    const filePath = path.resolve(dir, name)
    if (path.dirname(filePath) !== dir) throw new HttpError(400, '文件不在下载目录里')
    const stat = await fsp.stat(filePath).catch(() => undefined)
    if (!stat || !stat.isFile()) throw new HttpError(404, 'PDF 不存在')
    await launchOpener(filePath, Boolean(reveal))
    return { ok: true, fileName: name, reveal: Boolean(reveal) }
  }

  function pythonUsable(pythonPath) {
    if (path.isAbsolute(pythonPath)) return fs.existsSync(pythonPath)
    try {
      const probe = spawnSync(pythonPath, ['--version'], { timeout: 5000, windowsHide: true, stdio: 'ignore' })
      return probe.status === 0
    } catch {
      return false
    }
  }

  function status() {
    const pythonPath = config.pythonPath
    const pythonExists = pythonUsable(pythonPath)
    return {
      ok: true,
      pythonPath,
      pythonExists,
      searchScriptExists: fs.existsSync(SEARCH_SCRIPT),
      downloadScriptExists: fs.existsSync(DOWNLOAD_SCRIPT),
      statusScriptExists: fs.existsSync(STATUS_SCRIPT),
      coverScriptExists: fs.existsSync(COVER_SCRIPT),
      pylibsDir: config.pylibsDir,
      pylibsExists: fs.existsSync(config.pylibsDir),
      downloadDir: config.downloadDir,
      dataDir: config.dataDir,
      defaultTop: config.top,
      defaultMinSimilarity: config.minSimilarity,
      timeoutSec: config.timeoutSec,
      historyLimit: config.historyLimit,
    }
  }

  return {
    searchImage,
    downloadPdf,
    jmStatus,
    ensureCover,
    listHistory,
    deleteHistory,
    clearHistory,
    listPdfs,
    openPdf,
    status,
  }
}

function authorize(ctx, req, peer) {
  if (peer !== undefined) {
    if (peer?.principal?.kind !== 'owner') throw new HttpError(403, '仅限已认证的 owner')
    return
  }
  const connection = ctx.get('connection')
  if (!connection?.admit) throw new HttpError(503, '认证服务不可用')
  const admission = connection.admit(req)
  if (!admission || 'rejection' in admission || admission.peer?.principal?.kind !== 'owner') {
    throw new HttpError(403, '仅限已认证的 owner')
  }
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let finished = false
    const settle = (callback, value) => {
      if (finished) return
      finished = true
      callback(value)
    }
    req.on('data', (chunk) => {
      if (finished) return
      size += chunk.length
      if (size > limit) {
        // Stop buffering but leave the socket alive so the 413 response can be sent.
        settle(reject, new HttpError(413, '请求体过大'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => settle(resolve, Buffer.concat(chunks)))
    req.on('error', (error) => settle(reject, error))
    req.on('aborted', () => settle(reject, new HttpError(499, '请求已中断')))
  })
}

async function readJsonBody(req, limit = 64 * 1024) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase()
  if (!contentType.startsWith('application/json')) {
    throw new HttpError(415, '只接受 application/json')
  }
  const raw = (await readBody(req, limit)).toString('utf8')
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object')
    }
    return parsed
  } catch {
    throw new HttpError(400, 'JSON 格式错误')
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(body)
}

function imageContentType(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  if (bytes.slice(0, 4).toString('ascii') === 'RIFF' && bytes.slice(8, 12).toString('ascii') === 'WEBP') return 'image/webp'
  if (bytes.slice(0, 6).toString('ascii').startsWith('GIF8')) return 'image/gif'
  return 'application/octet-stream'
}

async function sendLocalImage(res, filePath) {
  const bytes = await fsp.readFile(filePath)
  res.writeHead(200, {
    'Content-Type': imageContentType(bytes),
    'Content-Length': bytes.length,
    'Cache-Control': 'private, max-age=600',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(bytes)
}

/**
 * Open a local PDF with the OS default viewer, or reveal it in the file
 * manager. Resolves once the opener process spawned (or failed to spawn);
 * the viewer itself is detached and owned by the desktop.
 */
function launchOpener(targetPath, reveal) {
  return new Promise((resolve, reject) => {
    let command
    let args
    if (process.platform === 'win32') {
      command = 'explorer.exe'
      args = reveal ? ['/select,', targetPath] : [targetPath]
    } else if (process.platform === 'darwin') {
      command = 'open'
      args = reveal ? ['-R', targetPath] : [targetPath]
    } else {
      command = 'xdg-open'
      args = reveal ? [path.dirname(targetPath)] : [targetPath]
    }
    let settled = false
    const child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: false })
    const finish = (callback, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      callback(value)
    }
    const timer = setTimeout(() => {
      try { child.unref() } catch { /* best effort */ }
      finish(resolve)
    }, 1500)
    child.once('error', (error) => {
      finish(reject, new HttpError(500, '无法用系统程序打开：' + (error?.message || String(error))))
    })
    child.once('spawn', () => {
      try { child.unref() } catch { /* best effort */ }
      finish(resolve)
    })
  })
}

function searchOutputSchema() {
  const string = (extra = {}) => ({ type: 'string', ...extra })
  const number = (extra = {}) => ({ type: 'number', ...extra })
  const integer = (extra = {}) => ({ type: 'integer', ...extra })
  return {
    type: 'object',
    additionalProperties: false,
    properties: {
      status: string(),
      candidates: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: true,
          properties: {
            title: string(),
            similarity: number(),
            source: string(),
            detail_url: string(),
            page_url: string(),
          },
          required: ['title', 'similarity'],
        },
      },
      match: {
        type: 'object',
        additionalProperties: true,
        properties: {
          keyword: string(),
          combined: number(),
          image: {
            type: 'object',
            additionalProperties: true,
            properties: {
              title: string(),
              similarity: number(),
              source: string(),
              detail_url: string(),
              page_url: string(),
            },
          },
          jm_matches: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: true,
              properties: {
                id: string(),
                title: string(),
                author: string(),
                score: number(),
              },
            },
          },
        },
      },
      recordId: string(),
      cover: {
        type: 'object',
        additionalProperties: true,
        properties: {
          albumId: string(),
          saved: { type: 'boolean' },
          cached: { type: 'boolean' },
          error: string(),
        },
      },
    },
    required: ['status', 'candidates'],
  }
}

function formatSearchResult(args, value) {
  const lines = []
  if (value.status === 'ok' && value.match) {
    const image = value.match.image || {}
    lines.push(`以图搜本命中：关键词「${value.match.keyword}」`)
    if (image.title) lines.push(`搜图命中标题：[${image.similarity}%] ${image.title}（${image.source || '未知来源'}）`)
    lines.push(`JM 匹配（${(value.match.jm_matches || []).length} 条）：`)
    for (const album of value.match.jm_matches || []) {
      lines.push(`- JM${album.id} | ${album.title} | ${album.author || '作者未知'} | 标题匹配 ${(album.score * 100).toFixed(1)}%`)
    }
  } else if (value.status === 'no_jm_match') {
    lines.push('搜图有候选（可能来自 NHentai、E-Hentai、Panda 等非 JM 来源），但都没能在 JMComic 里匹配到足够可信的标题；可以点「查看来源」去原站查看。')
  } else {
    lines.push('没有搜到相似度达标的结果。')
  }
  if (value.candidates && value.candidates.length) {
    lines.push('搜图候选：')
    for (const [index, item] of value.candidates.slice(0, 3).entries()) {
      lines.push(`${index + 1}. [${item.similarity}%] ${item.title} (${item.source || '未知来源'})`)
    }
  }
  if (value.recordId) {
    lines.push(value.cover?.saved ? '已记入查询记录，封面已保存到本地。' : '已记入查询记录。')
  }
  return [{ type: 'text', text: lines.join('\n') }]
}

function integerSchema(description) {
  return { type: 'integer', description }
}

export function apply(ctx, rawConfig = {}) {
  const config = createConfig(rawConfig)
  const ops = createOperations(config)

  // Agent tools: same operations as the browser panel.
  ctx.effect(() => ctx.tools.register({
    name: 'jm_image_search',
    description: [
      '基于 SoutuBot 的以图搜本：上传/指定一张漫画截图，由第三方 SoutuBot 做多源以图反查（候选可能来自 NHentai、E-Hentai、Panda、18Comic(JM)、Gelbooru、Danbooru 等站点），本插件再把 SoutuBot 返回的候选标题拿到 JMComic 里按标题匹配本子编号。',
      '返回 status（ok / no_jm_match / no_image_match）、搜图候选（含来源与原文链接；非 JM 来源只用于展示和跳转原站）和 JM 匹配列表（含 id、标题、作者、标题匹配度）。',
      '只有 JM 匹配结果能调用 jm_download_pdf 下载成 PDF；非 JM 来源（如 NHentai、E-Hentai、Booru）本插件不提供下载。',
    ].join(''),
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['image'],
      properties: {
        image: { type: 'string', description: '图片文件的绝对路径（支持 file:// URL；相对路径按插件工作目录解析）' },
        top: integerSchema('向搜图服务请求的候选数量，范围 1-20，默认 10'),
        minSimilarity: { type: 'number', description: '候选的最低相似度，范围 0-100，默认 40' },
      },
    },
    output: {
      schema: searchOutputSchema(),
      render: formatSearchResult,
    },
    async execute(args, exec) {
      return ops.searchImage({
        imagePath: args?.image,
        top: args?.top,
        minSimilarity: args?.minSimilarity,
        signal: exec?.signal,
      })
    },
  }))

  ctx.effect(() => ctx.tools.register({
    name: 'jm_download_pdf',
    description: '按 JM 编号下载整本漫画并把全部页面合并成 PDF，返回保存路径与大小。下载耗时可能较长。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['albumId'],
      properties: {
        albumId: { type: 'string', description: 'JM 编号（数字，可带 JM 前缀），例如 1449039' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          status: { type: 'string' },
          albumId: { type: 'string' },
          title: { type: 'string' },
          pdfPath: { type: 'string' },
          images: { type: 'integer' },
          sizeBytes: { type: 'integer' },
        },
        required: ['status', 'albumId', 'pdfPath'],
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.pdfPath
          ? `已下载 JM${value.albumId}：${value.images} 页，${(value.sizeBytes / (1024 * 1024)).toFixed(2)} MB\nPDF: ${value.pdfPath}`
          : `JM${value.albumId} 没有生成 PDF`,
      }],
    },
    async execute(args, exec) {
      return ops.downloadPdf({ albumId: args?.albumId, signal: exec?.signal })
    },
  }))

  // Browser routes for the left-sidebar panel.
  ctx.inject(['webServer', 'connection'], (scoped) => {
    scoped.effect(() => {
      const stop = scoped.webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        handler: async (req, res, peer) => {
          const controller = new AbortController()
          const onAborted = () => controller.abort()
          const onClose = () => { if (!res.writableEnded) controller.abort() }
          req.on('aborted', onAborted)
          if (typeof res.on === 'function') res.on('close', onClose)
          try {
            authorize(scoped, req, peer)
            const url = new URL(req.url || '/', 'http://localhost')
            const subPath = url.pathname.slice(ROUTE_PREFIX.length)

            if (req.method === 'GET' && subPath === '/status') {
              sendJson(res, 200, ops.status())
              return
            }
            if (req.method === 'GET' && subPath === '/jm-status') {
              const result = await ops.jmStatus({ signal: controller.signal })
              sendJson(res, 200, result)
              return
            }
            if (req.method === 'GET' && subPath === '/history') {
              const items = await ops.listHistory()
              sendJson(res, 200, { ok: true, items })
              return
            }
            if (req.method === 'GET' && subPath === '/cover') {
              const albumId = url.searchParams.get('albumId') || ''
              const info = await ops.ensureCover(albumId, controller.signal)
              await sendLocalImage(res, info.coverPath)
              return
            }
            if (req.method === 'GET' && subPath === '/pdfs') {
              sendJson(res, 200, await ops.listPdfs())
              return
            }
            if (req.method === 'POST' && subPath === '/pdf/open') {
              const body = await readJsonBody(req)
              const result = await ops.openPdf({ fileName: body.fileName, reveal: Boolean(body.reveal) })
              sendJson(res, 200, result)
              return
            }
            if (req.method === 'POST' && subPath === '/history/delete') {
              const body = await readJsonBody(req)
              const items = await ops.deleteHistory(body.id)
              sendJson(res, 200, { ok: true, items })
              return
            }
            if (req.method === 'POST' && subPath === '/history/clear') {
              await readJsonBody(req)
              const items = await ops.clearHistory()
              sendJson(res, 200, { ok: true, items })
              return
            }
            if (req.method === 'POST' && subPath === '/search') {
              const contentType = String(req.headers['content-type'] || '').toLowerCase()
              const rawName = req.headers['x-image-name']
              let imageName = ''
              if (typeof rawName === 'string' && rawName) {
                try { imageName = decodeURIComponent(rawName) } catch { imageName = rawName }
              }
              let payload
              if (contentType.startsWith('image/')) {
                const bytes = await readBody(req, config.maxUploadBytes)
                payload = { imageBytes: bytes, mime: contentType.split(';')[0].trim(), imageName }
              } else {
                const body = await readJsonBody(req)
                payload = {
                  imagePath: body.image ?? body.imagePath,
                  top: body.top,
                  minSimilarity: body.minSimilarity,
                  imageName: typeof body.imageName === 'string' ? body.imageName : undefined,
                }
              }
              const result = await ops.searchImage({ ...payload, signal: controller.signal })
              sendJson(res, 200, { ok: true, ...result })
              return
            }
            if (req.method === 'POST' && subPath === '/download') {
              const body = await readJsonBody(req)
              const result = await ops.downloadPdf({ albumId: body.albumId, signal: controller.signal })
              sendJson(res, 200, { ok: true, ...result })
              return
            }
            sendJson(res, 404, { ok: false, error: '未知的接口' })
          } catch (error) {
            const status = Number.isInteger(error?.status) ? error.status : 500
            if (status >= 500) console.error('[dsh-jm-image-search]', error)
            if (res.destroyed || res.writableEnded) return
            if (!res.headersSent) {
              sendJson(res, status, { ok: false, error: error?.message || String(error) })
            } else {
              res.end()
            }
          } finally {
            req.off('aborted', onAborted)
            if (typeof res.off === 'function') res.off('close', onClose)
          }
        },
      })
      return () => { stop() }
    })
  })
}

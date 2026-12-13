/**
 * dsh-model-speed — host half.
 *
 * 本机模型测速：把当前 profile 里已注册的模型按「组」组织，对单个模型或整组
 * 发一次最小流式请求，量出 TTFT（首 token 延迟）、解码速率（tok/s）与总耗时。
 *
 * 设计要点：
 *  1. 测速走 `ctx.llm.stream()` —— 复用 profile 里已经配好的 provider / 凭据 /
 *     适配器，不自己拼 baseURL 与 apiKey，因此「本机模型」就是本机真正能用的那批。
 *  2. 组与模型是纯本地状态，落在 `<dsh home>/model-speed/groups.json`，
 *     原子写（tmp + rename），坏文件不覆盖原文件。
 *  3. 「一键添加模型组」的候选来自 `ctx.llm.listProviders()` / `listModels()`，
 *     即适配器自己上报的目录；目录读取可能走网络，故带超时、并发上限与 60s 缓存，
 *     失败只记录 error，不影响其它 provider。
 *  4. 测速结果以 NDJSON 逐事件下发，前端能边跑边出数，不是全程转圈。
 */

import { homedir } from 'node:os'
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

/** Stable cordis plugin name. */
export const name = 'dsh-model-speed'

/** Services required before the routes can mount. */
export const inject = ['webServer', 'llm']

/** Route family. The client bundle mirrors these literals. */
export const ROUTES = {
  state: '/api/dsh-model-speed/state',
  providers: '/api/dsh-model-speed/providers',
  groups: '/api/dsh-model-speed/groups',
  models: '/api/dsh-model-speed/models',
  speed: '/api/dsh-model-speed/speed',
  speedGroup: '/api/dsh-model-speed/speed-group',
  exportCsv: '/api/dsh-model-speed/export.csv',
}

const DEFAULT_PROMPT = '用一句话介绍你自己。'
const DEFAULT_MAX_TOKENS = 64
const DEFAULT_TIMEOUT_MS = 60_000
const CATALOG_TTL_MS = 60_000
const CATALOG_TIMEOUT_MS = 8_000

// ---------------------------------------------------------------------------
// storage
// ---------------------------------------------------------------------------

/**
 * Resolve the DSH home directory the same way the launcher does, falling back
 * to `~/.dsh` when no override is present.
 * @returns absolute home path.
 */
function dshHome() {
  const fromEnv = process.env.DSH_HOME
  if (typeof fromEnv === 'string' && fromEnv !== '') return fromEnv
  return join(homedir(), '.dsh')
}

/**
 * Absolute path of the plugin's own state file.
 * @returns absolute file path.
 */
function storePath() {
  return join(dshHome(), 'model-speed', 'groups.json')
}

/**
 * Empty document, used on first run and whenever the stored file is unusable.
 * @returns a fresh document.
 */
function emptyDoc() {
  return {
    version: 1,
    groups: [],
    results: {},
    settings: {
      prompt: DEFAULT_PROMPT,
      maxTokens: DEFAULT_MAX_TOKENS,
      timeoutMs: DEFAULT_TIMEOUT_MS,
      auto: { enabled: false, intervalMinutes: 30, lastRunAt: 0 },
    },
  }
}

/**
 * Coerce an arbitrary parsed value into the document shape. Unknown fields are
 * dropped rather than trusted, so a hand-edited file cannot inject state the
 * panel will then render as fact.
 * @param value - parsed JSON from disk.
 * @returns normalized document plus a flag telling whether anything was lost.
 */
function normalizeDoc(value) {
  const doc = emptyDoc()
  if (value === null || typeof value !== 'object') return { doc, repaired: true }
  const rawGroups = Array.isArray(value.groups) ? value.groups : []
  const seenGroup = new Set()
  let repaired = !Array.isArray(value.groups)
  doc.groups = rawGroups.flatMap((group, index) => {
    if (group === null || typeof group !== 'object') {
      repaired = true
      return []
    }
    const id = typeof group.id === 'string' && group.id !== '' ? group.id : `g-${index + 1}`
    if (seenGroup.has(id)) {
      repaired = true
      return []
    }
    seenGroup.add(id)
    const provider = typeof group.provider === 'string' ? group.provider : ''
    const label = typeof group.name === 'string' && group.name !== '' ? group.name : provider || id
    const rawModels = Array.isArray(group.models) ? group.models : []
    const seenModel = new Set()
    const models = rawModels.flatMap((model, mIndex) => {
      if (model === null || typeof model !== 'object') {
        repaired = true
        return []
      }
      const modelId = typeof model.model === 'string' && model.model !== '' ? model.model : ''
      if (modelId === '' || seenModel.has(modelId)) {
        repaired = true
        return []
      }
      seenModel.add(modelId)
      return [{
        id: typeof model.id === 'string' && model.id !== '' ? model.id : `m-${index + 1}-${mIndex + 1}`,
        model: modelId,
        label: typeof model.label === 'string' && model.label !== '' ? model.label : modelId,
        maxTokens: Number.isInteger(model.maxTokens) && model.maxTokens > 0 ? model.maxTokens : undefined,
      }]
    })
    return [{
      id,
      name: label,
      provider,
      order: Number.isFinite(group.order) ? group.order : index,
      collapsed: group.collapsed === true,
      models,
    }]
  })
  if (value.results !== null && typeof value.results === 'object' && !Array.isArray(value.results)) {
    for (const [key, entry] of Object.entries(value.results)) {
      if (entry === null || typeof entry !== 'object') {
        repaired = true
        continue
      }
      doc.results[key] = normalizeResult(entry)
    }
  }
  if (value.settings !== null && typeof value.settings === 'object') {
    const s = value.settings
    if (typeof s.prompt === 'string' && s.prompt !== '') doc.settings.prompt = s.prompt
    if (Number.isInteger(s.maxTokens) && s.maxTokens > 0) doc.settings.maxTokens = s.maxTokens
    if (Number.isInteger(s.timeoutMs) && s.timeoutMs > 0) doc.settings.timeoutMs = s.timeoutMs
    if (s.auto !== null && typeof s.auto === 'object') {
      const auto = s.auto
      doc.settings.auto.enabled = auto.enabled === true
      if (Number.isInteger(auto.intervalMinutes) && auto.intervalMinutes > 0) {
        doc.settings.auto.intervalMinutes = Math.min(1440, Math.max(1, auto.intervalMinutes))
      }
      if (Number.isFinite(auto.lastRunAt) && auto.lastRunAt > 0) doc.settings.auto.lastRunAt = auto.lastRunAt
    }
  }
  return { doc, repaired }
}

/**
 * Normalize one measurement record so a stale or hand-written entry cannot
 * carry a wrong type into the panel.
 * @param entry - candidate record.
 * @returns normalized record.
 */
function normalizeResult(entry) {
  const num = (value) => (Number.isFinite(value) ? Number(value) : 0)
  return {
    at: num(entry.at),
    ok: entry.ok === true,
    ttftMs: num(entry.ttftMs),
    totalMs: num(entry.totalMs),
    tps: num(entry.tps),
    outputTokens: num(entry.outputTokens),
    reasoningTokens: num(entry.reasoningTokens),
    chunks: num(entry.chunks),
    error: typeof entry.error === 'string' ? entry.error : undefined,
    sample: typeof entry.sample === 'string' ? entry.sample : '',
  }
}

/**
 * Read the document, repairing an unreadable file into a fresh one without
 * destroying the original (it is kept beside it as `.corrupt-<ts>`).
 * @returns the document.
 */
function readDoc() {
  const file = storePath()
  if (!existsSync(file)) return emptyDoc()
  let raw
  try {
    raw = readFileSync(file, 'utf8')
  } catch {
    return emptyDoc()
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    try {
      renameSync(file, `${file}.corrupt-${Date.now()}`)
    } catch {
      /* keeping the bad file is worse than dropping the rename */
    }
    return emptyDoc()
  }
  return normalizeDoc(parsed).doc
}

/**
 * Atomically persist the document. A failure is reported to the caller so the
 * route can answer 500 instead of pretending the write landed.
 * @param doc - document to write.
 */
function writeDoc(doc) {
  const file = storePath()
  mkdirSync(join(dshHome(), 'model-speed'), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
  writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`, { mode: 0o600 })
  try {
    renameSync(tmp, file)
  } catch (error) {
    try {
      unlinkSync(tmp)
    } catch {
      /* the tmp file is already gone */
    }
    throw error
  }
}

// ---------------------------------------------------------------------------
// http plumbing
// ---------------------------------------------------------------------------

function writeJson(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

/**
 * Read a JSON body with a hard size ceiling; a measurement request carries
 * three short strings and nothing else.
 * @param req - incoming request.
 * @returns parsed object, or `{}` when the body is empty.
 */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 64 * 1024) {
        reject(new Error('request body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim()
      if (text === '') {
        resolve({})
        return
      }
      try {
        const value = JSON.parse(text)
        resolve(value !== null && typeof value === 'object' ? value : {})
      } catch (error) {
        reject(new Error(`invalid JSON body: ${error.message}`))
      }
    })
    req.on('error', reject)
  })
}

function isIPv4Loopback(v4) {
  const parts = v4.split('.')
  return parts.length === 4 && parts[0] === '127' && parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)
}

function isLoopbackAddress(address) {
  if (typeof address !== 'string') return false
  const value = address.toLowerCase()
  if (value === '::1') return true
  if (value.startsWith('::ffff:')) return isIPv4Loopback(value.slice(7))
  return isIPv4Loopback(value)
}

function isLoopbackHostname(hostname) {
  return hostname === 'localhost' || hostname === '[::1]' || isIPv4Loopback(hostname)
}

/**
 * Same-origin fence: this route can spend provider quota, so it must only be
 * reachable from this machine's own GUI (or a live paired device).
 * @param request - incoming request.
 * @returns whether the request may proceed.
 */
function isTrustedRequest(request) {
  const host = request.headers.host
  if (typeof host !== 'string') return false
  let hostUrl
  try {
    hostUrl = new URL(`http://${host}`)
  } catch {
    return false
  }
  if (request.headers['sec-fetch-site'] === 'cross-site') return false
  const origin = request.headers.origin
  if (origin !== undefined) {
    try {
      if (new URL(origin).host !== hostUrl.host) return false
    } catch {
      return false
    }
  }
  if (isLoopbackAddress(request.socket?.remoteAddress) && isLoopbackHostname(hostUrl.hostname)) return true
  return false
}

// ---------------------------------------------------------------------------
// catalog
// ---------------------------------------------------------------------------

/** Cache of the adapter-reported catalog, keyed by nothing (one profile). */
const catalogCache = { at: 0, value: null, inflight: null }

/**
 * One provider's models, bounded by a timeout so a dead route cannot stall the
 * whole panel.
 * @param ctx - plugin context carrying llm.
 * @param provider - provider route id.
 * @returns model list or an error string.
 */
async function listProviderModels(ctx, provider) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CATALOG_TIMEOUT_MS)
  try {
    const models = await Promise.race([
      ctx.llm.listModels(provider),
      new Promise((_resolve, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error(`catalog timeout after ${CATALOG_TIMEOUT_MS}ms`)), { once: true })
      }),
    ])
    return {
      models: (Array.isArray(models) ? models : []).map((model) => ({
        id: String(model?.id ?? ''),
        name: String(model?.name ?? model?.id ?? ''),
      })).filter((model) => model.id !== ''),
    }
  } catch (error) {
    return { models: [], error: error?.message ?? String(error) }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Describe every registered provider with its catalog. Cached for
 * {@link CATALOG_TTL_MS}; `force` bypasses the cache.
 * @param ctx - plugin context carrying llm.
 * @param force - ignore the cache.
 * @returns provider list, each with models or a per-provider error.
 */
async function describeProviders(ctx, force) {
  if (!force && catalogCache.value !== null && Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache.value
  if (catalogCache.inflight !== null) return catalogCache.inflight
  catalogCache.inflight = (async () => {
    let providers = []
    try {
      providers = ctx.llm.listProviders()
    } catch (error) {
      catalogCache.inflight = null
      throw error
    }
    const rows = await Promise.all((Array.isArray(providers) ? providers : []).map(async (provider) => {
      const id = String(provider?.id ?? '')
      if (id === '') return null
      const listed = await listProviderModels(ctx, id)
      return {
        id,
        name: String(provider?.name ?? id),
        models: listed.models,
        error: listed.error,
      }
    }))
    const value = rows.filter((row) => row !== null)
    catalogCache.value = value
    catalogCache.at = Date.now()
    catalogCache.inflight = null
    return value
  })()
  try {
    return await catalogCache.inflight
  } catch (error) {
    catalogCache.inflight = null
    throw error
  }
}

// ---------------------------------------------------------------------------
// measurement
// ---------------------------------------------------------------------------

/** Result key: one model route inside one provider. */
function resultKey(provider, model) {
  return `${provider}::${model}`
}

/**
 * Send the smallest request that can produce a verdict and time it.
 *
 * TTFT is stamped on the first non-empty text or reasoning fragment, which is
 * the moment the provider actually started serving tokens; decode rate divides
 * output tokens by the span from that fragment to the last one.
 * @param ctx - plugin context carrying llm.
 * @param job - one measurement request.
 * @returns normalized measurement record.
 */
async function measureOne(ctx, job) {
  const provider = String(job.provider ?? '')
  const model = String(job.model ?? '')
  const prompt = typeof job.prompt === 'string' && job.prompt.trim() !== '' ? job.prompt : DEFAULT_PROMPT
  const maxTokens = Number.isInteger(job.maxTokens) && job.maxTokens > 0 ? job.maxTokens : DEFAULT_MAX_TOKENS
  const timeoutMs = Number.isInteger(job.timeoutMs) && job.timeoutMs > 0 ? job.timeoutMs : DEFAULT_TIMEOUT_MS
  if (provider === '' || model === '') {
    return normalizeResult({ ok: false, error: 'provider and model are required', at: Date.now() })
  }
  const started = Date.now()
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  let firstTokenAt = 0
  let lastTokenAt = 0
  let text = ''
  let reasoning = ''
  let usage
  let chunks = 0
  let finished = false
  let finishFailure
  try {
    const stream = ctx.llm.stream({
      provider,
      model,
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
      maxTokens,
      signal: controller.signal,
    })
    for await (const chunk of stream) {
      const type = chunk?.type
      if (type === 'text-delta' || type === 'reasoning-delta') {
        const fragment = typeof chunk.text === 'string' ? chunk.text : ''
        if (fragment.length > 0) {
          chunks += 1
          const now = Date.now()
          if (firstTokenAt === 0) firstTokenAt = now
          lastTokenAt = now
          if (type === 'text-delta') text += fragment
          else reasoning += fragment
        }
      } else if (type === 'usage') {
        if (chunk.usage !== undefined) usage = chunk.usage
      } else if (type === 'finish') {
        finished = true
        if (chunk.usage !== undefined) usage = chunk.usage
        if (chunk.reason !== undefined && chunk.reason?.kind !== 'stop' && chunk.reason?.kind !== 'max-tokens') {
          finishFailure = chunk.reason?.failure?.message ?? String(chunk.reason?.kind ?? 'unexpected finish')
        }
      }
    }
  } catch (error) {
    clearTimeout(timer)
    return normalizeResult({
      ok: false,
      at: Date.now(),
      totalMs: Date.now() - started,
      ttftMs: firstTokenAt === 0 ? 0 : firstTokenAt - started,
      error: timedOut ? `TIMEOUT after ${timeoutMs}ms` : (error?.message ?? String(error)),
      sample: (text || reasoning).slice(0, 120),
    })
  }
  clearTimeout(timer)
  const ended = Date.now()
  const outputTokens = Number(usage?.outputTokens ?? 0)
  const reasoningTokens = Number(usage?.reasoningTokens ?? 0)
  const decodeMs = firstTokenAt !== 0 ? Math.max(1, ended - firstTokenAt) : 0
  const measuredTokens = outputTokens > 0 ? outputTokens : chunks
  const tps = decodeMs > 0 && measuredTokens > 0 ? Number((measuredTokens / (decodeMs / 1000)).toFixed(2)) : 0
  const produced = text.trim() !== '' || reasoning.trim() !== ''
  const failure = finishFailure ?? (timedOut ? `TIMEOUT after ${timeoutMs}ms` : undefined)
    ?? (!finished && !produced ? 'stream ended without a finish event' : undefined)
    ?? (finished && !produced ? 'model returned no content' : undefined)
  return normalizeResult({
    ok: failure === undefined,
    at: Date.now(),
    totalMs: ended - started,
    ttftMs: firstTokenAt === 0 ? 0 : firstTokenAt - started,
    tps,
    outputTokens,
    reasoningTokens,
    chunks,
    error: failure,
    sample: (text || reasoning).slice(0, 120),
  })
}

/**
 * Run measurements with bounded concurrency so a group of twenty models does
 * not open twenty sockets and get rate-limited into a fake failure.
 * @param ctx - plugin context.
 * @param jobs - measurement requests.
 * @param concurrency - parallel ceiling.
 * @param onEach - called as each measurement settles.
 */
async function measureMany(ctx, jobs, concurrency, onEach) {
  const queue = jobs.slice()
  const workers = Array.from({ length: Math.max(1, Math.min(concurrency, queue.length)) }, async () => {
    for (;;) {
      const job = queue.shift()
      if (job === undefined) return
      const result = await measureOne(ctx, job)
      onEach(job, result)
    }
  })
  await Promise.all(workers)
}

// ---------------------------------------------------------------------------
// export
// ---------------------------------------------------------------------------

/**
 * Escape one CSV field: quote when it carries a comma, quote or newline, and
 * double any inner quote (RFC 4180).
 * @param value - raw cell value.
 * @returns a cell safe to join with commas.
 */
function csvField(value) {
  const text = value === undefined || value === null ? '' : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * Flatten the roster and its measurements into one CSV table.
 *
 * Two sources feed it: models currently in a group (so untested ones still
 * appear as rows with an empty measurement), and historical results whose model
 * is no longer in any group — dropping those would silently lose data the user
 * already paid for.
 *
 * A UTF-8 BOM is prepended and rows use CRLF: without the BOM Excel on Windows
 * reads the Chinese headers as mojibake.
 * @param doc - the store document.
 * @returns CSV text.
 */
function buildCsv(doc) {
  const header = ['组', 'provider', '模型', '显示名', '状态', '首字ms', '速率tok/s', '总耗时ms', '输出token', '推理token', '测速时间', '错误', '样例']
  const lines = [header.map(csvField).join(',')]
  const seen = new Set()
  const row = (groupName, provider, model, label, record) => {
    const r = record ?? {}
    const status = r.at === undefined ? '未测' : (r.ok === true ? 'OK' : '失败')
    return [
      groupName,
      provider,
      model,
      label,
      status,
      r.at === undefined ? '' : (r.ttftMs ?? ''),
      r.at === undefined ? '' : (r.tps ?? ''),
      r.at === undefined ? '' : (r.totalMs ?? ''),
      r.at === undefined ? '' : (r.outputTokens ?? ''),
      r.at === undefined ? '' : (r.reasoningTokens ?? ''),
      r.at === undefined ? '' : new Date(r.at).toISOString(),
      r.error ?? '',
      r.sample ?? '',
    ].map(csvField).join(',')
  }
  for (const group of doc.groups) {
    for (const entry of group.models) {
      const key = resultKey(group.provider, entry.model)
      seen.add(key)
      lines.push(row(group.name, group.provider, entry.model, entry.label, doc.results[key]))
    }
  }
  for (const [key, record] of Object.entries(doc.results)) {
    if (seen.has(key)) continue
    const [provider = '', model = ''] = key.split('::')
    lines.push(row('(未分组)', provider, model, model, record))
  }
  return `\ufeff${lines.join('\r\n')}\r\n`
}

// ---------------------------------------------------------------------------
// auto schedule
// ---------------------------------------------------------------------------

/**
 * In-process state of the automatic run. Kept out of the store on purpose:
 * whether a run is in flight right now is a fact about this process, not about
 * the roster, and persisting it would leave a stale "running" flag after a crash.
 */
const autoRuntime = { running: false, lastError: '', lastResult: null }

/**
 * How often the scheduler wakes up to ask whether a run is due.
 *
 * Overridable through `DSH_MODEL_SPEED_AUTO_CHECK_MS` so the offline harness
 * can prove the timer actually fires without waiting twenty seconds; production
 * never sets it.
 */
const AUTO_CHECK_MS = Number(process.env.DSH_MODEL_SPEED_AUTO_CHECK_MS) > 0
  ? Number(process.env.DSH_MODEL_SPEED_AUTO_CHECK_MS)
  : 20_000

/**
 * Compute the next scheduled run, or 0 when automatic runs are off.
 * @param auto - the stored schedule block.
 * @returns epoch milliseconds, or 0.
 */
function nextRunAt(auto) {
  if (auto?.enabled !== true) return 0
  const intervalMs = Math.max(1, auto.intervalMinutes ?? 30) * 60_000
  if (!Number.isFinite(auto.lastRunAt) || auto.lastRunAt <= 0) return Date.now()
  return auto.lastRunAt + intervalMs
}

/**
 * Run every model in every group once, at the stored prompt and output bound,
 * then persist both the measurements and the run timestamp.
 *
 * Failure of one model never aborts the sweep: `measureOne` already converts a
 * provider error into an `ok:false` record, so a broken route just shows up as
 * a failed row.
 * @param ctx - plugin context carrying llm.
 */
async function runAutoSweep(ctx) {
  const doc = readDoc()
  const jobs = []
  for (const group of doc.groups) {
    for (const entry of group.models) {
      jobs.push({
        provider: group.provider,
        model: entry.model,
        prompt: doc.settings.prompt,
        maxTokens: Number.isInteger(entry.maxTokens) ? entry.maxTokens : doc.settings.maxTokens,
        timeoutMs: doc.settings.timeoutMs,
      })
    }
  }
  if (jobs.length === 0) {
    const latest = readDoc()
    latest.settings.auto.lastRunAt = Date.now()
    writeDoc(latest)
    return
  }
  const collected = []
  await measureMany(ctx, jobs, 2, (job, result) => {
    collected.push({ provider: job.provider, model: job.model, result })
  })
  const latest = readDoc()
  for (const item of collected) latest.results[resultKey(item.provider, item.model)] = item.result
  latest.settings.auto.lastRunAt = Date.now()
  writeDoc(latest)
  autoRuntime.lastResult = {
    at: Date.now(),
    count: collected.length,
    ok: collected.filter((item) => item.result.ok === true).length,
  }
}

// ---------------------------------------------------------------------------
// routes
// ---------------------------------------------------------------------------

/**
 * Guard a handler: trust fence, method, body parse, error mapping.
 * @param ctx - plugin context.
 * @param req - incoming request.
 * @param res - outgoing response.
 * @param method - expected method.
 * @param run - handler body receiving the parsed JSON body.
 */
async function guarded(ctx, req, res, method, run) {
  if (!isTrustedRequest(req)) {
    writeJson(res, 403, { ok: false, error: 'forbidden: same-origin only' })
    return
  }
  if (req.method !== method) {
    writeJson(res, 405, { ok: false, error: `method not allowed: ${req.method}` })
    return
  }
  let body
  try {
    body = method === 'GET' ? {} : await readJsonBody(req)
  } catch (error) {
    writeJson(res, 400, { ok: false, error: error?.message ?? String(error) })
    return
  }
  try {
    await run(body)
  } catch (error) {
    ctx.logger?.warn?.(error)
    if (!res.headersSent) writeJson(res, 500, { ok: false, error: error?.message ?? String(error) })
    else res.end()
  }
}

function handleState(ctx) {
  return async (_body, req, res) => {
    const doc = readDoc()
    const providers = await describeProviders(ctx, false)
    writeJson(res, 200, {
      ok: true,
      groups: doc.groups,
      results: doc.results,
      settings: doc.settings,
      auto: {
        enabled: doc.settings.auto.enabled === true,
        intervalMinutes: doc.settings.auto.intervalMinutes,
        lastRunAt: doc.settings.auto.lastRunAt,
        nextRunAt: nextRunAt(doc.settings.auto),
        running: autoRuntime.running,
        lastError: autoRuntime.lastError,
        lastResult: autoRuntime.lastResult,
      },
      providers,
      storePath: storePath(),
    })
  }
}

function handleProviders(ctx) {
  return async (_body, req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const providers = await describeProviders(ctx, url.searchParams.get('refresh') === '1')
    writeJson(res, 200, { ok: true, providers })
  }
}

function handleGroups(_ctx) {
  return async (body, _req, res) => {
    const action = String(body.action ?? '')
    const doc = readDoc()
    if (action === 'add') {
      const provider = String(body.provider ?? '')
      const requestedName = typeof body.name === 'string' ? body.name.trim() : ''
      if (provider === '') {
        writeJson(res, 400, { ok: false, error: 'provider is required' })
        return
      }
      const modelIds = Array.isArray(body.models) ? body.models.map((m) => String(m)).filter((m) => m !== '') : []
      const id = `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
      const group = {
        id,
        name: requestedName !== '' ? requestedName : provider,
        provider,
        order: doc.groups.length,
        collapsed: false,
        models: modelIds.map((model, index) => ({ id: `${id}-m${index + 1}`, model, label: model })),
      }
      doc.groups.push(group)
      writeDoc(doc)
      writeJson(res, 200, { ok: true, group, groups: doc.groups })
      return
    }
    if (action === 'rename') {
      const group = doc.groups.find((g) => g.id === String(body.id ?? ''))
      if (group === undefined) {
        writeJson(res, 404, { ok: false, error: 'group not found' })
        return
      }
      const name = typeof body.name === 'string' ? body.name.trim() : ''
      if (name === '') {
        writeJson(res, 400, { ok: false, error: 'name is required' })
        return
      }
      group.name = name
      writeDoc(doc)
      writeJson(res, 200, { ok: true, groups: doc.groups })
      return
    }
    if (action === 'collapse') {
      const group = doc.groups.find((g) => g.id === String(body.id ?? ''))
      if (group === undefined) {
        writeJson(res, 404, { ok: false, error: 'group not found' })
        return
      }
      group.collapsed = body.collapsed === true
      writeDoc(doc)
      writeJson(res, 200, { ok: true, groups: doc.groups })
      return
    }
    if (action === 'remove') {
      const id = String(body.id ?? '')
      const before = doc.groups.length
      doc.groups = doc.groups.filter((g) => g.id !== id)
      if (doc.groups.length === before) {
        writeJson(res, 404, { ok: false, error: 'group not found' })
        return
      }
      doc.groups.forEach((group, index) => { group.order = index })
      writeDoc(doc)
      writeJson(res, 200, { ok: true, groups: doc.groups })
      return
    }
    if (action === 'reorder') {
      const order = Array.isArray(body.order) ? body.order.map((id) => String(id)) : []
      const byId = new Map(doc.groups.map((group) => [group.id, group]))
      const next = []
      for (const id of order) {
        const group = byId.get(id)
        if (group !== undefined) {
          next.push(group)
          byId.delete(id)
        }
      }
      for (const group of byId.values()) next.push(group)
      next.forEach((group, index) => { group.order = index })
      doc.groups = next
      writeDoc(doc)
      writeJson(res, 200, { ok: true, groups: doc.groups })
      return
    }
    writeJson(res, 400, { ok: false, error: `unknown action: ${action}` })
  }
}

function handleModels(_ctx) {
  return async (body, _req, res) => {
    const action = String(body.action ?? '')
    const doc = readDoc()
    // Document-wide actions come first: they must not require a groupId, or the
    // panel's "clear results" button would 404 on an empty roster.
    if (action === 'settings') {
      if (typeof body.prompt === 'string' && body.prompt.trim() !== '') doc.settings.prompt = body.prompt
      if (Number.isInteger(body.maxTokens) && body.maxTokens > 0) doc.settings.maxTokens = body.maxTokens
      if (Number.isInteger(body.timeoutMs) && body.timeoutMs > 0) doc.settings.timeoutMs = body.timeoutMs
      if (body.auto !== null && typeof body.auto === 'object') {
        if (typeof body.auto.enabled === 'boolean') doc.settings.auto.enabled = body.auto.enabled
        if (Number.isInteger(body.auto.intervalMinutes)) {
          doc.settings.auto.intervalMinutes = Math.min(1440, Math.max(1, body.auto.intervalMinutes))
        }
        // Turning the schedule on resets the clock, so enabling never fires a
        // sweep the instant the user saves; the first run lands one interval out.
        if (body.auto.enabled === true && doc.settings.auto.lastRunAt === 0) doc.settings.auto.lastRunAt = Date.now()
      }
      writeDoc(doc)
      writeJson(res, 200, { ok: true, settings: doc.settings, auto: { ...doc.settings.auto, nextRunAt: nextRunAt(doc.settings.auto) } })
      return
    }
    if (action === 'clear-results') {
      doc.results = {}
      writeDoc(doc)
      writeJson(res, 200, { ok: true, results: doc.results })
      return
    }
    const group = doc.groups.find((g) => g.id === String(body.groupId ?? ''))
    if (group === undefined) {
      writeJson(res, 404, { ok: false, error: 'group not found' })
      return
    }
    if (action === 'add') {
      const model = String(body.model ?? '').trim()
      if (model === '') {
        writeJson(res, 400, { ok: false, error: 'model is required' })
        return
      }
      if (group.models.some((entry) => entry.model === model)) {
        writeJson(res, 409, { ok: false, error: 'model already in group' })
        return
      }
      group.models.push({
        id: `${group.id}-m${Date.now().toString(36)}`,
        model,
        label: typeof body.label === 'string' && body.label.trim() !== '' ? body.label.trim() : model,
      })
      writeDoc(doc)
      writeJson(res, 200, { ok: true, groups: doc.groups })
      return
    }
    if (action === 'remove') {
      const id = String(body.id ?? '')
      const before = group.models.length
      group.models = group.models.filter((entry) => entry.id !== id)
      if (group.models.length === before) {
        writeJson(res, 404, { ok: false, error: 'model not found' })
        return
      }
      writeDoc(doc)
      writeJson(res, 200, { ok: true, groups: doc.groups })
      return
    }
    writeJson(res, 400, { ok: false, error: `unknown action: ${action}` })
  }
}

/**
 * NDJSON measurement route: one `start` event, one `result` per model as it
 * settles, one `done` at the end. The panel renders each row as it arrives.
 * @param ctx - plugin context.
 * @param res - outgoing response.
 * @param jobs - measurement requests.
 * @param concurrency - parallel ceiling.
 */
async function streamMeasurements(ctx, res, jobs, concurrency) {
  res.writeHead(200, {
    'content-type': 'application/x-ndjson; charset=utf-8',
    'cache-control': 'no-store',
    'x-accel-buffering': 'no',
    'referrer-policy': 'no-referrer',
  })
  let closed = false
  res.on('close', () => { closed = true })
  const emit = (event) => {
    if (closed) return
    try {
      res.write(`${JSON.stringify(event)}\n`)
    } catch {
      closed = true
    }
  }
  const doc = readDoc()
  emit({ type: 'start', total: jobs.length })
  const collected = []
  await measureMany(ctx, jobs, concurrency, (job, result) => {
    collected.push({ provider: job.provider, model: job.model, result })
    emit({ type: 'result', provider: job.provider, model: job.model, result })
  })
  // Persist after the run so a mid-run crash cannot leave half a document.
  const latest = readDoc()
  for (const entry of collected) latest.results[resultKey(entry.provider, entry.model)] = entry.result
  try {
    writeDoc(latest)
  } catch (error) {
    emit({ type: 'warn', message: `结果未落盘：${error?.message ?? String(error)}` })
  }
  emit({ type: 'done', count: collected.length })
  if (!closed) res.end()
}

function handleSpeed(ctx) {
  return async (body, _req, res) => {
    const provider = String(body.provider ?? '')
    const model = String(body.model ?? '')
    if (provider === '' || model === '') {
      writeJson(res, 400, { ok: false, error: 'provider and model are required' })
      return
    }
    const doc = readDoc()
    const job = {
      provider,
      model,
      prompt: typeof body.prompt === 'string' ? body.prompt : doc.settings.prompt,
      maxTokens: Number.isInteger(body.maxTokens) ? body.maxTokens : doc.settings.maxTokens,
      timeoutMs: Number.isInteger(body.timeoutMs) ? body.timeoutMs : doc.settings.timeoutMs,
    }
    await streamMeasurements(ctx, res, [job], 1)
  }
}

function handleSpeedGroup(ctx) {
  return async (body, _req, res) => {
    const doc = readDoc()
    const group = doc.groups.find((g) => g.id === String(body.groupId ?? ''))
    if (group === undefined) {
      writeJson(res, 404, { ok: false, error: 'group not found' })
      return
    }
    const concurrency = Number.isInteger(body.concurrency) && body.concurrency > 0 ? body.concurrency : 2
    const jobs = group.models.map((entry) => ({
      provider: group.provider,
      model: entry.model,
      prompt: typeof body.prompt === 'string' ? body.prompt : doc.settings.prompt,
      maxTokens: Number.isInteger(entry.maxTokens) ? entry.maxTokens : doc.settings.maxTokens,
      timeoutMs: Number.isInteger(body.timeoutMs) ? body.timeoutMs : doc.settings.timeoutMs,
    }))
    if (jobs.length === 0) {
      writeJson(res, 400, { ok: false, error: 'group has no models' })
      return
    }
    await streamMeasurements(ctx, res, jobs, concurrency)
  }
}

/**
 * Download the whole roster and every measurement as one CSV.
 *
 * Served as an attachment rather than JSON so the browser hands it straight to
 * the download manager; the filename carries the date so repeated exports do
 * not overwrite each other on a phone.
 * @param _ctx - plugin context (unused, kept for handler symmetry).
 */
function handleExportCsv(_ctx) {
  return async (_body, _req, res) => {
    const doc = readDoc()
    const csv = buildCsv(doc)
    const stamp = new Date().toISOString().slice(0, 10)
    res.writeHead(200, {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="dsh-model-speed-${stamp}.csv"`,
      'cache-control': 'no-store',
      'content-length': Buffer.byteLength(csv),
    })
    res.end(csv)
  }
}

/**
 * Build the route table. Handlers close over `ctx`, so this must run inside
 * `apply` — a module-level table would evaluate fine and then throw on the
 * first request.
 * @param ctx - plugin context.
 * @returns route descriptors for `ctx.webServer.register`.
 */
function makeRoutes(ctx) {
  return [
    { kind: 'exact', path: ROUTES.state, handler: (req, res) => guarded(ctx, req, res, 'GET', () => handleState(ctx)({}, req, res)) },
    { kind: 'exact', path: ROUTES.providers, handler: (req, res) => guarded(ctx, req, res, 'GET', () => handleProviders(ctx)({}, req, res)) },
    { kind: 'exact', path: ROUTES.groups, handler: (req, res) => guarded(ctx, req, res, 'POST', (body) => handleGroups(ctx)(body, req, res)) },
    { kind: 'exact', path: ROUTES.models, handler: (req, res) => guarded(ctx, req, res, 'POST', (body) => handleModels(ctx)(body, req, res)) },
    { kind: 'exact', path: ROUTES.speed, handler: (req, res) => guarded(ctx, req, res, 'POST', (body) => handleSpeed(ctx)(body, req, res)) },
    { kind: 'exact', path: ROUTES.speedGroup, handler: (req, res) => guarded(ctx, req, res, 'POST', (body) => handleSpeedGroup(ctx)(body, req, res)) },
    { kind: 'exact', path: ROUTES.exportCsv, handler: (req, res) => guarded(ctx, req, res, 'GET', () => handleExportCsv(ctx)({}, req, res)) },
  ]
}

/**
 * Mount the routes for the lifetime of this plugin instance.
 * @param ctx - plugin context carrying webServer and llm.
 */
export function apply(ctx) {
  ctx.effect(() => {
    const disposers = makeRoutes(ctx).map((route) => ctx.webServer.register(route))
    return () => {
      for (const dispose of disposers) dispose()
    }
  }, 'dsh-model-speed: routes')

  // Automatic sweep scheduler.
  //
  // One coarse timer asks "is a run due?" every AUTO_CHECK_MS instead of a
  // timer pinned to the configured interval: the interval lives in the store
  // and changes at runtime, and re-arming a precise timer on every settings
  // write would leak timers on a crash mid-save. A 20 s poll costs nothing and
  // survives every edit.
  //
  // It fires once at startup so a schedule that came due while the engine was
  // down runs on the next boot rather than waiting a whole interval.
  ctx.effect(() => {
    let busy = false
    const tick = async () => {
      if (busy) return
      let doc
      try {
        doc = readDoc()
      } catch {
        return
      }
      const auto = doc.settings.auto
      if (auto.enabled !== true) return
      const due = nextRunAt(auto)
      if (due === 0 || Date.now() < due) return
      busy = true
      autoRuntime.running = true
      autoRuntime.lastError = ''
      try {
        await runAutoSweep(ctx)
      } catch (error) {
        autoRuntime.lastError = error?.message ?? String(error)
        ctx.logger?.warn?.(error)
      } finally {
        busy = false
        autoRuntime.running = false
      }
    }
    const timer = setInterval(() => { void tick() }, AUTO_CHECK_MS)
    void tick()
    return () => clearInterval(timer)
  }, 'dsh-model-speed: auto schedule')
}

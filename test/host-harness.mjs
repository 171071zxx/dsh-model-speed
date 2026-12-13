/**
 * Offline harness for the dsh-model-speed host half.
 *
 * Boots the plugin against a fake cordis context (webServer + llm), serves its
 * real routes on 127.0.0.1, and drives every route over real HTTP so handler
 * wiring, the store file and the NDJSON stream are exercised without touching
 * the live engine. `DSH_HOME` points at a temp dir, so the operator's real
 * groups.json is never read or written.
 */
import http from 'node:http'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const home = mkdtempSync(join(tmpdir(), 'dsh-model-speed-test-'))
process.env.DSH_HOME = home
// Wake the scheduler fast so step 15 can observe a real automatic run instead
// of waiting the production 20 s poll.
process.env.DSH_MODEL_SPEED_AUTO_CHECK_MS = '150'

const plugin = await import(new URL('../lib/index.js', import.meta.url).href)

const routes = []
const calls = []

const fakeLlm = {
  listProviders: () => [
    { id: 'fake-a', name: 'Fake A' },
    { id: 'fake-b', name: 'Fake B' },
  ],
  listModels: async (provider) => {
    if (provider === 'fake-a') return [{ id: 'alpha-1', name: 'Alpha 1' }, { id: 'alpha-2', name: 'Alpha 2' }]
    if (provider === 'fake-b') return [{ id: 'beta-1', name: 'Beta 1' }]
    throw new Error('unknown provider')
  },
  stream: (options) => {
    calls.push({
      provider: options.provider,
      model: options.model,
      maxTokens: options.maxTokens,
      prompt: options.messages?.[0]?.content?.[0]?.text,
    })
    if (options.model === 'broken') {
      return (async function* fail() {
        yield { type: 'text-delta', index: 0, text: 'x' }
        throw new Error('provider exploded')
      })()
    }
    return (async function* run() {
      for (let index = 0; index < 8; index += 1) {
        await new Promise((resolve) => setTimeout(resolve, 4))
        yield { type: 'text-delta', index: 0, text: `t${index} ` }
      }
      yield { type: 'usage', usage: { inputTokens: 12, outputTokens: 16, reasoningTokens: 0 } }
      yield { type: 'finish', reason: { kind: 'stop' }, usage: { inputTokens: 12, outputTokens: 16 } }
    })()
  },
}

const effects = []
const ctx = {
  logger: { warn: (...args) => console.error('[warn]', ...args) },
  effect: (fn) => {
    const dispose = fn()
    if (typeof dispose === 'function') effects.push(dispose)
    return () => {}
  },
  webServer: { register: (route) => { routes.push(route); return () => {} } },
  llm: fakeLlm,
}

plugin.apply(ctx)

const server = http.createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0]
  const route = routes.find((candidate) => candidate.kind === 'exact' && candidate.path === path)
  if (route === undefined) {
    res.writeHead(404).end('no route')
    return
  }
  void route.handler(req, res)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`

let failures = 0
function check(label, condition, detail) {
  if (condition) console.log(`  ok   ${label}`)
  else {
    failures += 1
    console.log(`  FAIL ${label}${detail === undefined ? '' : ` — ${detail}`}`)
  }
}

async function getJson(path) {
  const response = await fetch(base + path)
  return { status: response.status, body: await response.json().catch(() => null) }
}

async function postJson(path, body) {
  const response = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

async function postNdjson(path, body) {
  const response = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const text = await response.text()
  return {
    status: response.status,
    contentType: response.headers.get('content-type'),
    events: text.split('\n').filter((line) => line.trim() !== '').map((line) => JSON.parse(line)),
  }
}

console.log('routes:', routes.map((route) => route.path).join(' '))

console.log('\n[1] state on a fresh store')
{
  const { status, body } = await getJson('/api/dsh-model-speed/state')
  check('200', status === 200, status)
  check('empty roster', Array.isArray(body?.groups) && body.groups.length === 0)
  check('catalog has two providers', body?.providers?.length === 2, JSON.stringify(body?.providers))
  check('catalog models listed', body?.providers?.[0]?.models?.length === 2)
  check('default prompt', body?.settings?.prompt === '用一句话介绍你自己。')
  check('store path under DSH_HOME', String(body?.storePath).startsWith(home), body?.storePath)
}

console.log('\n[2] clear-results works with no group (the regression this harness exists for)')
{
  const { status, body } = await postJson('/api/dsh-model-speed/models', { action: 'clear-results' })
  check('200 not 404', status === 200, `${status} ${JSON.stringify(body)}`)
  check('results emptied', body?.ok === true && body?.results !== undefined)
}

console.log('\n[3] settings round-trip')
{
  const { status, body } = await postJson('/api/dsh-model-speed/models', { action: 'settings', prompt: 'hi', maxTokens: 12 })
  check('200', status === 200, status)
  check('prompt stored', body?.settings?.prompt === 'hi')
  check('maxTokens stored', body?.settings?.maxTokens === 12)
  const state = await getJson('/api/dsh-model-speed/state')
  check('state reflects settings', state.body?.settings?.prompt === 'hi')
}

console.log('\n[4] add a group from the catalog')
let groupId = null
{
  const { status, body } = await postJson('/api/dsh-model-speed/groups', {
    action: 'add', provider: 'fake-a', name: 'Fake A 组', models: ['alpha-1', 'alpha-2'],
  })
  check('200', status === 200, status)
  check('group returned', typeof body?.group?.id === 'string')
  check('models attached', body?.group?.models?.length === 2)
  groupId = body?.group?.id
}

console.log('\n[5] duplicate model is rejected')
{
  const { status, body } = await postJson('/api/dsh-model-speed/models', { action: 'add', groupId, model: 'alpha-1' })
  check('409', status === 409, status)
  check('reason', body?.error === 'model already in group')
}

console.log('\n[6] unknown group is 404, missing provider is 400')
{
  const unknownGroup = await postJson('/api/dsh-model-speed/models', { action: 'add', groupId: 'nope', model: 'x' })
  check('404 unknown group', unknownGroup.status === 404, unknownGroup.status)
  const noProvider = await postJson('/api/dsh-model-speed/groups', { action: 'add', provider: '', models: [] })
  check('400 missing provider', noProvider.status === 400, noProvider.status)
}

console.log('\n[7] single-model measurement over NDJSON')
{
  const { status, contentType, events } = await postNdjson('/api/dsh-model-speed/speed', {
    provider: 'fake-a', model: 'alpha-1', maxTokens: 16,
  })
  check('200', status === 200, status)
  check('ndjson content type', String(contentType).includes('ndjson'), contentType)
  check('start frame', events[0]?.type === 'start' && events[0]?.total === 1)
  const result = events.find((event) => event.type === 'result')
  check('result frame', result !== undefined)
  check('ok', result?.result?.ok === true, JSON.stringify(result?.result))
  check('ttft measured', result?.result?.ttftMs >= 0)
  check('tokens counted', result?.result?.outputTokens === 16, result?.result?.outputTokens)
  check('tps positive', result?.result?.tps > 0, result?.result?.tps)
  check('done frame', events.at(-1)?.type === 'done' && events.at(-1)?.count === 1)
  check('maxTokens forwarded', calls.at(-1)?.maxTokens === 16, JSON.stringify(calls.at(-1)))
  check('prompt forwarded from settings', calls.at(-1)?.prompt === 'hi', calls.at(-1)?.prompt)
}

console.log('\n[8] provider failure is reported, not thrown')
{
  const { status, events } = await postNdjson('/api/dsh-model-speed/speed', { provider: 'fake-a', model: 'broken' })
  check('200', status === 200, status)
  const result = events.find((event) => event.type === 'result')
  check('ok=false', result?.result?.ok === false, JSON.stringify(result?.result))
  check('error carried', String(result?.result?.error ?? '').includes('provider exploded'), result?.result?.error)
}

console.log('\n[9] group measurement + persistence')
{
  const { status, events } = await postNdjson('/api/dsh-model-speed/speed-group', { groupId, maxTokens: 8 })
  check('200', status === 200, status)
  check('two results', events.filter((event) => event.type === 'result').length === 2)
  const stored = JSON.parse(readFileSync(join(home, 'model-speed', 'groups.json'), 'utf8'))
  // Step 7 measured alpha-1, step 8 measured `broken`, this run adds alpha-2:
  // three distinct keys, and the repeated alpha-1 must not create a fourth.
  check('results persisted', Object.keys(stored.results).length === 3, JSON.stringify(Object.keys(stored.results)))
  check('group persisted', stored.groups.length === 1)
}

console.log('\n[10] empty group is refused; collapse / rename / remove work')
{
  const add = await postJson('/api/dsh-model-speed/groups', { action: 'add', provider: 'fake-b', name: 'B', models: [] })
  const emptyId = add.body?.group?.id
  const run = await postJson('/api/dsh-model-speed/speed-group', { groupId: emptyId })
  check('400 on empty group', run.status === 400, run.status)
  const rename = await postJson('/api/dsh-model-speed/groups', { action: 'rename', id: emptyId, name: 'B2' })
  check('renamed', rename.body?.groups?.some((group) => group.id === emptyId && group.name === 'B2'))
  const collapse = await postJson('/api/dsh-model-speed/groups', { action: 'collapse', id: emptyId, collapsed: true })
  check('collapsed', collapse.body?.groups?.some((group) => group.id === emptyId && group.collapsed === true))
  const remove = await postJson('/api/dsh-model-speed/groups', { action: 'remove', id: emptyId })
  check('removed', remove.body?.groups?.length === 1)
  const missing = await postJson('/api/dsh-model-speed/groups', { action: 'remove', id: emptyId })
  check('404 second remove', missing.status === 404, missing.status)
}

console.log('\n[11] guard rails')
{
  const wrongMethod = await fetch(base + '/api/dsh-model-speed/state', { method: 'POST', body: '{}' })
  check('405 on wrong method', wrongMethod.status === 405, wrongMethod.status)
  const badBody = await fetch(base + '/api/dsh-model-speed/groups', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops',
  })
  check('400 on bad JSON', badBody.status === 400, badBody.status)
  const crossSite = await fetch(base + '/api/dsh-model-speed/state', { headers: { 'sec-fetch-site': 'cross-site' } })
  check('403 on cross-site', crossSite.status === 403, crossSite.status)
  const unknown = await getJson('/api/dsh-model-speed/nope')
  check('404 unknown route', unknown.status === 404, unknown.status)
}

console.log('\n[12] corrupt store is quarantined, not overwritten')
{
  const file = join(home, 'model-speed', 'groups.json')
  writeFileSync(file, '{ this is not json')
  const { status, body } = await getJson('/api/dsh-model-speed/state')
  check('200 after corruption', status === 200, status)
  check('roster reset', body?.groups?.length === 0)
  const quarantined = readdirSync(join(home, 'model-speed')).filter((name) => name.includes('.corrupt-'))
  check('original kept aside', quarantined.length === 1, JSON.stringify(readdirSync(join(home, 'model-speed'))))
}

console.log('\n[13] CSV export')
{
  // Rebuild a roster and one measurement so the export has something to shape.
  const add = await postJson('/api/dsh-model-speed/groups', {
    action: 'add', provider: 'fake-a', name: '逗号,组"名', models: ['alpha-1', 'alpha-2'],
  })
  check('group added', add.status === 200, add.status)
  await postNdjson('/api/dsh-model-speed/speed', { provider: 'fake-a', model: 'alpha-1' })
  const response = await fetch(base + '/api/dsh-model-speed/export.csv')
  // Read raw bytes: `response.text()` decodes UTF-8 and strips a leading BOM,
  // so it can never prove the BOM is there. Only the bytes can.
  const raw = Buffer.from(await response.arrayBuffer())
  const text = raw.toString('utf8').replace(/^\ufeff/, '')
  check('200', response.status === 200, response.status)
  check('csv content type', String(response.headers.get('content-type')).includes('text/csv'))
  check('attachment header', String(response.headers.get('content-disposition') ?? '').includes('attachment'))
  check('utf-8 BOM', raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf, raw.subarray(0, 3).toString('hex'))
  const lines = text.replace(/^\ufeff/, '').split('\r\n').filter((line) => line !== '')
  check('header row', lines[0].startsWith('组,provider,模型'), lines[0])
  check('row per model', lines.length === 3, `${lines.length} lines`)
  check('comma+quote name escaped', lines[1].includes('"逗号,组""名"'), lines[1])
  check('measured row carries OK', lines[1].includes(',OK,') || lines[2].includes(',OK,'), lines.slice(1).join(' | '))
  check('untested row says 未测', lines.some((line) => line.includes('未测')), lines.slice(1).join(' | '))
}

console.log('\n[14] auto schedule settings round-trip')
{
  const save = await postJson('/api/dsh-model-speed/models', {
    action: 'settings', auto: { enabled: true, intervalMinutes: 15 },
  })
  check('200', save.status === 200, save.status)
  check('enabled stored', save.body?.settings?.auto?.enabled === true)
  check('interval stored', save.body?.settings?.auto?.intervalMinutes === 15, save.body?.settings?.auto?.intervalMinutes)
  check('nextRunAt computed', Number.isFinite(save.body?.auto?.nextRunAt) && save.body.auto.nextRunAt > 0)
  const state = await getJson('/api/dsh-model-speed/state')
  check('state exposes auto block', state.body?.auto?.enabled === true)
  check('state running flag false', state.body?.auto?.running === false)
  const off = await postJson('/api/dsh-model-speed/models', {
    action: 'settings', auto: { enabled: false, intervalMinutes: 15 },
  })
  check('disable works', off.body?.settings?.auto?.enabled === false)
  check('nextRunAt zero when off', off.body?.auto?.nextRunAt === 0, off.body?.auto?.nextRunAt)
  const clamp = await postJson('/api/dsh-model-speed/models', {
    action: 'settings', auto: { enabled: false, intervalMinutes: 999999 },
  })
  check('interval clamped to 1440', clamp.body?.settings?.auto?.intervalMinutes === 1440, clamp.body?.settings?.auto?.intervalMinutes)
}

console.log('\n[15] the scheduler actually fires a sweep when a run is due')
{
  const file = join(home, 'model-speed', 'groups.json')
  await postJson('/api/dsh-model-speed/models', {
    action: 'settings', auto: { enabled: true, intervalMinutes: 1 },
  })
  // Backdate lastRunAt so the next poll sees a due run. Writing the store
  // directly is the only honest way to test "it has been an interval" without
  // sleeping a real minute.
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  doc.settings.auto.lastRunAt = 0
  doc.results = {}
  writeFileSync(file, JSON.stringify(doc, null, 2))
  const callsBefore = calls.length
  await new Promise((resolve) => setTimeout(resolve, 900))
  const after = JSON.parse(readFileSync(file, 'utf8'))
  check('lastRunAt stamped', Number.isFinite(after.settings.auto.lastRunAt) && after.settings.auto.lastRunAt > 0, after.settings.auto.lastRunAt)
  check('measurements written', Object.keys(after.results).length > 0, JSON.stringify(Object.keys(after.results)))
  check('provider was actually called', calls.length > callsBefore, `${callsBefore} -> ${calls.length}`)
  const state = await getJson('/api/api-does-not-exist'.replace('/api/api-does-not-exist', '/api/dsh-model-speed/state'))
  check('state reports lastResult', state.body?.auto?.lastResult !== null && state.body?.auto?.lastResult?.count > 0, JSON.stringify(state.body?.auto?.lastResult))
  await postJson('/api/dsh-model-speed/models', {
    action: 'settings', auto: { enabled: false, intervalMinutes: 1 },
  })
}

server.close()
for (const dispose of effects) dispose()
rmSync(home, { recursive: true, force: true })
console.log(`\n${failures === 0 ? 'ALL PASS' : `${failures} FAILURE(S)`}`)
process.exit(failures === 0 ? 0 : 1)

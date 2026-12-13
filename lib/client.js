// GENERATED bundle — browser half of dsh-model-speed.
//
// Registers one settings section (`settings.section` id `model-speed`) holding
// the local model roster: groups, per-model speed tests, a group-level run, and
// a one-click "add a model group" flow fed by the host's adapter catalog.
//
// Data is read over the plugin's own same-origin `/api/dsh-model-speed/*`
// routes, because those routes are served by the same host process on every
// kernel line this plugin targets. No typed Remote binding is involved.
//
// The bundle is a plain ModuleLoader factory: no build step, no runtime
// dependency beyond the `react` the shell already provides. Every colour comes
// from theme-neutral alpha layers, so the panel survives a scheme switch.
window.__ModuleLoader__.load({
  id: 'dsh-model-speed',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useRef } = React

    const NS = 'dsh-model-speed'
    const API = '/api/dsh-model-speed'

    /* ============================== 文案 ============================== */

    const zh = {
      nav: '模型测速',
      title: '本机模型测速',
      subtitle: '按组分类本机模型，单个模型独立测速，或整组一次跑完。测速复用当前 profile 已配好的 provider 与凭据。',
      addGroup: '一键添加模型组',
      addGroupAll: '全部添加',
      addGroupHint: '从本机已注册的 provider 里选一个，把它目录中的模型整组加进来。',
      addManual: '手动添加组',
      addManualHint: '目录里没有的模型（自建路由、临时模型 id）用这里加。',
      provider: 'provider',
      groupName: '组名',
      refresh: '刷新模型目录',
      refreshShort: '刷新',
      runGroup: '整组测速',
      runAll: '全部测速',
      clearResults: '清空结果',
      speed: '测速',
      testing: '测速中…',
      rename: '重命名',
      remove: '删除',
      removeGroup: '删除组',
      addModel: '添加模型',
      addModelHint: '输入模型 id，回车加入该组。',
      modelId: '模型 id',
      save: '保存',
      cancel: '取消',
      close: '关闭',
      prompt: '测速提示词',
      maxTokens: '输出上限',
      empty: '还没有模型组',
      emptyBody: '点「一键添加模型组」，从本机 provider 里挑一个，它的全部模型会按组加进来。',
      noProviders: '本机没有已注册的 provider，先在「模型」设置里配好一个。',
      catalogError: '目录读取失败',
      models: '个模型',
      noModels: '该 provider 目录为空',
      result: '结果',
      never: '未测',
      ttft: '首字',
      tps: '速率',
      total: '总耗时',
      tokens: '输出 token',
      failed: '失败',
      settings: '测速参数',
      store: '存储位置',
      running: '正在测',
      doneCount: '已完成',
      allDone: '全部完成',
      skipped: '已存在，跳过',
      added: '已添加',
      confirmRemoveGroup: '删除这个组？组内模型不会从 provider 里删掉。',
      confirmClear: '清空所有测速结果？',
      samples: '样例输出',
      exportCsv: '导出 CSV',
      exportCsvDone: 'CSV 已下载',
      exportCsvEmpty: '还没有测速结果可导出',
      sort: '排序',
      sortDefault: '默认',
      sortTps: '按速率',
      sortTtft: '按首字',
      sortAt: '按时间',
      best: '本机最快',
      bestEmpty: '还没有可用结果，先跑一次测速',
      bestHint: '按 tok/s 从高到低，只统计成功的结果',
      auto: '定时自动测速',
      autoOn: '开启',
      autoOff: '关闭',
      autoInterval: '间隔（分钟）',
      autoLast: '上次',
      autoNext: '下次',
      autoNever: '未跑过',
      autoRunning: '正在自动测速',
      autoSaveHint: '开启后按间隔把所有组的模型跑一遍，结果自动落盘',
      autoError: '自动测速出错',
    }

    const en = {
      nav: 'Model speed',
      title: 'Local model speed',
      subtitle: 'Group local models, test one model on its own, or run a whole group. Tests reuse the providers and credentials already configured in this profile.',
      addGroup: 'Add a model group',
      addGroupAll: 'Add all',
      addGroupHint: 'Pick a registered provider and add every model in its catalog as one group.',
      addManual: 'Add group manually',
      addManualHint: 'For models the catalog does not list (custom routes, ad-hoc ids).',
      provider: 'provider',
      groupName: 'group name',
      refresh: 'Refresh catalog',
      refreshShort: 'Refresh',
      runGroup: 'Run group',
      runAll: 'Run all',
      clearResults: 'Clear results',
      speed: 'Test',
      testing: 'Testing…',
      rename: 'Rename',
      remove: 'Remove',
      removeGroup: 'Delete group',
      addModel: 'Add model',
      addModelHint: 'Type a model id and press Enter.',
      modelId: 'model id',
      save: 'Save',
      cancel: 'Cancel',
      close: 'Close',
      prompt: 'Test prompt',
      maxTokens: 'Max output',
      empty: 'No model groups yet',
      emptyBody: 'Hit "Add a model group", pick a local provider, and its whole catalog arrives as one group.',
      noProviders: 'No provider is registered. Configure one under Models settings first.',
      catalogError: 'catalog failed',
      models: 'models',
      noModels: 'this provider lists no models',
      result: 'Result',
      never: 'not tested',
      ttft: 'TTFT',
      tps: 'rate',
      total: 'total',
      tokens: 'output tokens',
      failed: 'failed',
      settings: 'Test parameters',
      store: 'Store',
      running: 'running',
      doneCount: 'done',
      allDone: 'all done',
      skipped: 'already present, skipped',
      added: 'added',
      confirmRemoveGroup: 'Delete this group? Its models stay in the provider.',
      confirmClear: 'Clear every measurement?',
      samples: 'Sample output',
      exportCsv: 'Export CSV',
      exportCsvDone: 'CSV downloaded',
      exportCsvEmpty: 'No measurements to export yet',
      sort: 'Sort',
      sortDefault: 'Default',
      sortTps: 'By rate',
      sortTtft: 'By TTFT',
      sortAt: 'By time',
      best: 'Fastest here',
      bestEmpty: 'No successful result yet — run a test first',
      bestHint: 'Ranked by tok/s, successful results only',
      auto: 'Scheduled auto test',
      autoOn: 'On',
      autoOff: 'Off',
      autoInterval: 'Every (minutes)',
      autoLast: 'Last',
      autoNext: 'Next',
      autoNever: 'never',
      autoRunning: 'auto test running',
      autoSaveHint: 'When on, every group is tested once per interval and the results are stored',
      autoError: 'auto test failed',
    }

    /* ============================== 样式 ============================== */

    const S = {
      root: { display: 'flex', flexDirection: 'column', gap: 14, padding: '4px 2px 32px', color: 'inherit', fontSize: 13, lineHeight: 1.5 },
      head: { display: 'flex', flexDirection: 'column', gap: 4 },
      title: { fontSize: 16, fontWeight: 600, margin: 0 },
      sub: { margin: 0, opacity: 0.68, fontSize: 12 },
      bar: { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
      btn: {
        appearance: 'none', border: '1px solid rgba(127,127,127,0.32)', background: 'rgba(127,127,127,0.10)',
        color: 'inherit', borderRadius: 8, padding: '6px 12px', fontSize: 12.5, cursor: 'pointer', lineHeight: 1.2,
      },
      btnPrimary: {
        appearance: 'none', border: '1px solid rgba(90,140,255,0.55)', background: 'rgba(90,140,255,0.18)',
        color: 'inherit', borderRadius: 8, padding: '6px 12px', fontSize: 12.5, cursor: 'pointer', lineHeight: 1.2, fontWeight: 600,
      },
      btnSmall: {
        appearance: 'none', border: '1px solid rgba(127,127,127,0.28)', background: 'transparent',
        color: 'inherit', borderRadius: 7, padding: '3px 9px', fontSize: 11.5, cursor: 'pointer', lineHeight: 1.3,
      },
      btnGhost: {
        appearance: 'none', border: '1px solid transparent', background: 'transparent',
        color: 'inherit', borderRadius: 7, padding: '3px 7px', fontSize: 11.5, cursor: 'pointer', opacity: 0.72, lineHeight: 1.3,
      },
      btnDisabled: { opacity: 0.45, cursor: 'default' },
      card: { border: '1px solid rgba(127,127,127,0.24)', borderRadius: 12, background: 'rgba(127,127,127,0.05)', overflow: 'hidden' },
      cardHead: { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '9px 11px', background: 'rgba(127,127,127,0.07)' },
      cardBody: { display: 'flex', flexDirection: 'column' },
      groupName: { fontWeight: 600, fontSize: 13 },
      chip: { fontSize: 11, padding: '1px 7px', borderRadius: 999, background: 'rgba(127,127,127,0.16)', opacity: 0.85, whiteSpace: 'nowrap' },
      chipOk: { fontSize: 11, padding: '1px 7px', borderRadius: 999, background: 'rgba(60,180,110,0.20)', whiteSpace: 'nowrap' },
      chipBad: { fontSize: 11, padding: '1px 7px', borderRadius: 999, background: 'rgba(220,80,80,0.20)', whiteSpace: 'nowrap' },
      chipRun: { fontSize: 11, padding: '1px 7px', borderRadius: 999, background: 'rgba(230,170,60,0.22)', whiteSpace: 'nowrap' },
      row: { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '8px 11px', borderTop: '1px solid rgba(127,127,127,0.16)' },
      rowMain: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: '1 1 160px' },
      modelLabel: { fontSize: 12.5, wordBreak: 'break-all' },
      modelId: { fontSize: 11, opacity: 0.6, wordBreak: 'break-all' },
      metrics: { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 11.5 },
      metric: { display: 'inline-flex', gap: 4, alignItems: 'baseline' },
      metricK: { opacity: 0.55, fontSize: 10.5 },
      metricV: { fontVariantNumeric: 'tabular-nums', fontWeight: 600 },
      err: { fontSize: 11, color: '#e06666', wordBreak: 'break-word', maxWidth: '100%' },
      emptyBox: { border: '1px dashed rgba(127,127,127,0.4)', borderRadius: 12, padding: '22px 16px', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', textAlign: 'center' },
      emptyTitle: { fontWeight: 600, fontSize: 13.5 },
      emptyBody: { fontSize: 12, opacity: 0.7, maxWidth: 420 },
      input: {
        appearance: 'none', border: '1px solid rgba(127,127,127,0.32)', background: 'rgba(127,127,127,0.06)',
        color: 'inherit', borderRadius: 8, padding: '5px 9px', fontSize: 12.5, minWidth: 0, flex: '1 1 140px',
      },
      inputNarrow: {
        appearance: 'none', border: '1px solid rgba(127,127,127,0.32)', background: 'rgba(127,127,127,0.06)',
        color: 'inherit', borderRadius: 8, padding: '5px 9px', fontSize: 12.5, width: 84,
      },
      field: { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 12 },
      fieldLabel: { opacity: 0.7, minWidth: 68 },
      picker: { display: 'flex', flexDirection: 'column', gap: 8, border: '1px solid rgba(127,127,127,0.28)', borderRadius: 12, padding: 11, background: 'rgba(127,127,127,0.05)' },
      pickerRow: { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: '6px 0', borderTop: '1px solid rgba(127,127,127,0.14)' },
      pickerMain: { display: 'flex', flexDirection: 'column', gap: 1, flex: '1 1 150px', minWidth: 0 },
      note: { fontSize: 11.5, opacity: 0.68 },
      banner: { fontSize: 12, padding: '7px 10px', borderRadius: 9, background: 'rgba(220,80,80,0.14)', color: '#e06666', wordBreak: 'break-word' },
      info: { fontSize: 12, padding: '7px 10px', borderRadius: 9, background: 'rgba(90,140,255,0.12)' },
      mono: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, opacity: 0.62, wordBreak: 'break-all' },
    }

    /* ============================== 数据 ============================== */

    function resultKey(provider, model) {
      return `${provider}::${model}`
    }

    async function requestJson(path, body) {
      const options = body === undefined
        ? { cache: 'no-store', credentials: 'same-origin', redirect: 'error' }
        : {
          method: 'POST',
          cache: 'no-store',
          credentials: 'same-origin',
          redirect: 'error',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }
      const response = await fetch(API + path, options)
      const value = await response.json().catch(() => null)
      if (!response.ok || value === null || value.ok === false) {
        throw new Error(value?.error ?? `HTTP ${response.status}`)
      }
      return value
    }

    /**
     * Read an NDJSON measurement stream and hand every event to `onEvent`.
     * The reader loop is written out rather than using a polyfill: the shell's
     * WebView provides `Response.body` on every Android version this ships to.
     */
    async function streamJson(path, body, onEvent, signal) {
      const response = await fetch(API + path, {
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
        redirect: 'error',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal,
      })
      if (!response.ok || response.body === null) {
        const value = await response.json().catch(() => null)
        throw new Error(value?.error ?? `HTTP ${response.status}`)
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let index = buffer.indexOf('\n')
        while (index >= 0) {
          const line = buffer.slice(0, index).trim()
          buffer = buffer.slice(index + 1)
          if (line !== '') {
            try {
              onEvent(JSON.parse(line))
            } catch {
              /* a truncated frame is dropped; the next line still parses */
            }
          }
          index = buffer.indexOf('\n')
        }
      }
      const tail = buffer.trim()
      if (tail !== '') {
        try {
          onEvent(JSON.parse(tail))
        } catch {
          /* same as above */
        }
      }
    }

    /* ============================== 小组件 ============================== */

    function fmtMs(value) {
      if (!Number.isFinite(value) || value <= 0) return '—'
      if (value < 1000) return `${Math.round(value)} ms`
      return `${(value / 1000).toFixed(2)} s`
    }

    function fmtTps(value) {
      if (!Number.isFinite(value) || value <= 0) return '—'
      return `${value.toFixed(1)} tok/s`
    }

    /**
     * Order one group's models by the chosen metric.
     *
     * Untested and failed rows sort last under every mode: a failed measurement
     * is not "fast", and a missing one is not "slow" — neither has anything to
     * rank, so both leave the sorted head alone. `ttft` is negated because
     * lower is better there while every other mode is higher-is-better.
     * @param entries - the group's model entries.
     * @param mode - 'default' | 'tps' | 'ttft' | 'at'.
     * @param provider - the group's provider route.
     * @param resultFor - resolver returning a measurement or undefined.
     * @returns a new array (the input is never mutated).
     */
    function orderEntries(entries, mode, provider, resultFor) {
      if (mode === 'default') return entries
      const score = (entry) => {
        const record = resultFor(provider, entry.model)
        if (record === undefined || record === null || record.ok !== true) return null
        if (mode === 'tps') return Number.isFinite(record.tps) && record.tps > 0 ? record.tps : null
        if (mode === 'ttft') return Number.isFinite(record.ttftMs) && record.ttftMs > 0 ? -record.ttftMs : null
        if (mode === 'at') return Number.isFinite(record.at) && record.at > 0 ? record.at : null
        return null
      }
      return [...entries].sort((a, b) => {
        const left = score(a)
        const right = score(b)
        if (left === null && right === null) return 0
        if (left === null) return 1
        if (right === null) return -1
        return right - left
      })
    }

    /** Human timestamp for the schedule line; falls back to the "never" copy. */
    function fmtTime(value, never) {
      if (!Number.isFinite(value) || value <= 0) return never
      try {
        return new Date(value).toLocaleString()
      } catch {
        return new Date(value).toISOString()
      }
    }

    function Metric(props) {
      return h('span', { style: S.metric },
        h('span', { style: S.metricK }, props.k),
        h('span', { style: S.metricV }, props.v))
    }

    function ResultLine(props) {
      const { result, running, t } = props
      if (running) return h('span', { style: S.chipRun }, t('testing'))
      if (result === undefined || result === null) return h('span', { style: S.chip }, t('never'))
      if (result.ok !== true) {
        return h('span', { style: S.metrics },
          h('span', { style: S.chipBad }, t('failed')),
          h('span', { style: S.err }, String(result.error ?? 'error')))
      }
      return h('span', { style: S.metrics },
        h('span', { style: S.chipOk }, 'OK'),
        h(Metric, { k: t('ttft'), v: fmtMs(result.ttftMs) }),
        h(Metric, { k: t('tps'), v: fmtTps(result.tps) }),
        h(Metric, { k: t('total'), v: fmtMs(result.totalMs) }),
        result.outputTokens > 0 ? h(Metric, { k: t('tokens'), v: String(result.outputTokens) }) : null)
    }

    function Button(props) {
      const { variant, small, disabled, onClick, children, title } = props
      const base = variant === 'primary' ? S.btnPrimary : small ? S.btnSmall : S.btn
      return h('button', {
        type: 'button',
        title,
        style: disabled === true ? { ...base, ...S.btnDisabled } : base,
        disabled: disabled === true,
        onClick,
      }, children)
    }

    /* ============================== 主体 ============================== */

    function Section(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => zh[key] ?? key
      const [state, setState] = useState(null)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [busy, setBusy] = useState(null)
      const [live, setLive] = useState({})
      const [picker, setPicker] = useState(false)
      const [manual, setManual] = useState(null)
      const [renaming, setRenaming] = useState(null)
      const [addingModel, setAddingModel] = useState(null)
      const [promptDraft, setPromptDraft] = useState('')
      const [maxTokensDraft, setMaxTokensDraft] = useState('64')
      const [sortMode, setSortMode] = useState('default')
      const [autoDraft, setAutoDraft] = useState({ enabled: false, intervalMinutes: 30 })
      const [exporting, setExporting] = useState(false)
      const alive = useRef(true)
      const runToken = useRef(0)

      useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])

      const applyState = useCallback((value) => {
        if (!alive.current) return
        setState(value)
        if (typeof value?.settings?.prompt === 'string') setPromptDraft(value.settings.prompt)
        if (Number.isInteger(value?.settings?.maxTokens)) setMaxTokensDraft(String(value.settings.maxTokens))
        const auto = value?.auto
        if (auto !== undefined && auto !== null) {
          setAutoDraft({
            enabled: auto.enabled === true,
            intervalMinutes: Number.isInteger(auto.intervalMinutes) ? auto.intervalMinutes : 30,
          })
        }
      }, [])

      const refresh = useCallback(async () => {
        try {
          const value = await requestJson('/state')
          applyState(value)
          setError('')
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        }
      }, [applyState])

      useEffect(() => { void refresh() }, [refresh])

      const flash = useCallback((text) => {
        setNotice(text)
        setTimeout(() => { if (alive.current) setNotice('') }, 2600)
      }, [])

      const groups = Array.isArray(state?.groups) ? state.groups : []
      const results = state?.results ?? {}
      const providers = Array.isArray(state?.providers) ? state.providers : []
      const settings = state?.settings ?? { prompt: '', maxTokens: 64 }
      const auto = state?.auto ?? { enabled: false, intervalMinutes: 30, lastRunAt: 0, nextRunAt: 0, running: false }

      const resultFor = useCallback((provider, model) => {
        const key = resultKey(provider, model)
        if (live[key] !== undefined) return live[key]
        return results[key]
      }, [live, results])

      /**
       * Top three by decode rate across every group.
       *
       * Computed on each render from the same resolver the rows use, so a
       * fresh measurement moves the ranking immediately — no second store, no
       * stale cache to invalidate. Failed and untested rows are excluded: a
       * ranking of "fastest" that includes a timeout would be a lie.
       */
      const bestModels = (() => {
        const rows = []
        for (const group of groups) {
          for (const entry of group.models) {
            const record = resultFor(group.provider, entry.model)
            if (record === undefined || record === null || record.ok !== true) continue
            if (!Number.isFinite(record.tps) || record.tps <= 0) continue
            rows.push({
              key: `${group.id}:${entry.id}`,
              group: group.name,
              provider: group.provider,
              label: entry.label,
              tps: record.tps,
              ttftMs: record.ttftMs,
              totalMs: record.totalMs,
            })
          }
        }
        return rows.sort((a, b) => b.tps - a.tps).slice(0, 3)
      })()

      const runOne = useCallback(async (provider, model) => {
        const key = resultKey(provider, model)
        const token = ++runToken.current
        setBusy(key)
        setError('')
        try {
          await streamJson('/speed', {
            provider,
            model,
            prompt: promptDraft.trim() !== '' ? promptDraft : settings.prompt,
            maxTokens: Number(maxTokensDraft) > 0 ? Number(maxTokensDraft) : settings.maxTokens,
          }, (event) => {
            if (!alive.current) return
            if (event.type === 'result') setLive((previous) => ({ ...previous, [key]: event.result }))
          })
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        } finally {
          if (alive.current && runToken.current === token) setBusy(null)
          if (alive.current) void refresh()
        }
      }, [promptDraft, maxTokensDraft, settings.prompt, settings.maxTokens, refresh])

      const runGroup = useCallback(async (group) => {
        const token = ++runToken.current
        setBusy(`group:${group.id}`)
        setError('')
        const pending = {}
        for (const entry of group.models) pending[resultKey(group.provider, entry.model)] = null
        setLive((previous) => ({ ...previous, ...pending }))
        try {
          await streamJson('/speed-group', {
            groupId: group.id,
            prompt: promptDraft.trim() !== '' ? promptDraft : settings.prompt,
            maxTokens: Number(maxTokensDraft) > 0 ? Number(maxTokensDraft) : settings.maxTokens,
          }, (event) => {
            if (!alive.current) return
            if (event.type === 'result') {
              setLive((previous) => ({ ...previous, [resultKey(event.provider, event.model)]: event.result }))
            } else if (event.type === 'warn') {
              setError(String(event.message ?? ''))
            }
          })
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        } finally {
          if (alive.current && runToken.current === token) setBusy(null)
          if (alive.current) void refresh()
        }
      }, [promptDraft, maxTokensDraft, settings.prompt, settings.maxTokens, refresh])

      const runAll = useCallback(async () => {
        for (const group of groups) {
          if (group.models.length === 0) continue
          // Sequential on purpose: one group at a time keeps provider quota
          // pressure predictable and lets the user watch each group finish.
          // eslint-disable-next-line no-await-in-loop
          await runGroup(group)
        }
      }, [groups, runGroup])

      const addGroup = useCallback(async (provider, name, models) => {
        try {
          await requestJson('/groups', { action: 'add', provider, name, models })
          await refresh()
          return true
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
          return false
        }
      }, [refresh])

      const addAllGroups = useCallback(async () => {
        const existing = new Set(groups.map((group) => group.provider))
        let added = 0
        let skipped = 0
        for (const provider of providers) {
          if (provider.models.length === 0) continue
          if (existing.has(provider.id)) {
            skipped += 1
            continue
          }
          // eslint-disable-next-line no-await-in-loop
          const ok = await addGroup(provider.id, provider.name, provider.models.map((model) => model.id))
          if (ok) added += 1
        }
        if (alive.current) {
          flash(`${t('added')} ${added}${skipped > 0 ? ` · ${t('skipped')} ${skipped}` : ''}`)
          setPicker(false)
        }
      }, [groups, providers, addGroup, flash, t])

      const removeGroup = useCallback(async (group) => {
        if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(t('confirmRemoveGroup'))) return
        try {
          await requestJson('/groups', { action: 'remove', id: group.id })
          await refresh()
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        }
      }, [refresh, t])

      const renameGroup = useCallback(async (group, name) => {
        try {
          await requestJson('/groups', { action: 'rename', id: group.id, name })
          setRenaming(null)
          await refresh()
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        }
      }, [refresh])

      const toggleCollapse = useCallback(async (group) => {
        try {
          await requestJson('/groups', { action: 'collapse', id: group.id, collapsed: group.collapsed !== true })
          await refresh()
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        }
      }, [refresh])

      const addModel = useCallback(async (group, model) => {
        try {
          await requestJson('/models', { action: 'add', groupId: group.id, model })
          setAddingModel(null)
          await refresh()
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        }
      }, [refresh])

      const removeModel = useCallback(async (group, entry) => {
        try {
          await requestJson('/models', { action: 'remove', groupId: group.id, id: entry.id })
          await refresh()
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        }
      }, [refresh])

      const saveSettings = useCallback(async () => {
        try {
          const value = await requestJson('/models', {
            action: 'settings',
            prompt: promptDraft.trim() !== '' ? promptDraft : undefined,
            maxTokens: Number(maxTokensDraft) > 0 ? Number(maxTokensDraft) : undefined,
            auto: autoDraft,
          })
          if (alive.current) {
            setState((previous) => (previous === null ? previous : { ...previous, settings: value.settings, auto: value.auto ?? previous.auto }))
            flash(t('save'))
          }
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        }
      }, [promptDraft, maxTokensDraft, autoDraft, flash, t])

      /**
       * Pull the CSV as a blob and hand it to the download manager. The route
       * answers with `content-disposition: attachment`, but going through a
       * blob keeps the filename under our control and works when the WebView
       * ignores that header.
       */
      const exportCsv = useCallback(async () => {
        setExporting(true)
        setError('')
        try {
          const response = await fetch(`${API}/export.csv`, { cache: 'no-store', credentials: 'same-origin', redirect: 'error' })
          if (!response.ok) {
            const value = await response.json().catch(() => null)
            throw new Error(value?.error ?? `HTTP ${response.status}`)
          }
          const blob = await response.blob()
          const stamp = new Date().toISOString().slice(0, 10)
          const url = URL.createObjectURL(blob)
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = `dsh-model-speed-${stamp}.csv`
          document.body.appendChild(anchor)
          anchor.click()
          anchor.remove()
          setTimeout(() => URL.revokeObjectURL(url), 4000)
          if (alive.current) flash(t('exportCsvDone'))
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        } finally {
          if (alive.current) setExporting(false)
        }
      }, [flash, t])

      const clearResults = useCallback(async () => {
        if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(t('confirmClear'))) return
        try {
          await requestJson('/models', { action: 'clear-results' })
          setLive({})
          await refresh()
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        }
      }, [refresh, t])

      const refreshCatalog = useCallback(async () => {
        try {
          const value = await requestJson('/providers?refresh=1')
          if (alive.current) setState((previous) => (previous === null ? previous : { ...previous, providers: value.providers }))
        } catch (failure) {
          if (alive.current) setError(failure?.message ?? String(failure))
        }
      }, [])

      /* ---------------------------- 渲染 ---------------------------- */

      const header = h('div', { style: S.head },
        h('h3', { style: S.title }, t('title')),
        h('p', { style: S.sub }, t('subtitle')))

      const toolbar = h('div', { style: S.bar },
        h(Button, { variant: 'primary', onClick: () => setPicker((value) => !value) }, t('addGroup')),
        h(Button, { onClick: () => void runAll(), disabled: busy !== null || groups.length === 0 }, t('runAll')),
        h(Button, { onClick: () => void refreshCatalog() }, t('refresh')),
        h(Button, {
          onClick: () => void exportCsv(),
          disabled: exporting || Object.keys(results).length === 0,
          title: Object.keys(results).length === 0 ? t('exportCsvEmpty') : undefined,
        }, exporting ? `${t('exportCsv')}…` : t('exportCsv')),
        h(Button, { onClick: () => void clearResults(), disabled: Object.keys(results).length === 0 }, t('clearResults')),
        h('span', { style: { ...S.fieldLabel, minWidth: 0 } }, t('sort')),
        h('select', {
          value: sortMode,
          onChange: (event) => setSortMode(event.target.value),
          style: { ...S.input, flex: '0 0 auto', paddingRight: 22 },
        },
        h('option', { value: 'default' }, t('sortDefault')),
        h('option', { value: 'tps' }, t('sortTps')),
        h('option', { value: 'ttft' }, t('sortTtft')),
        h('option', { value: 'at' }, t('sortAt'))))

      const bestCard = bestModels.length === 0 ? null : h('div', { style: S.card },
        h('div', { style: S.cardHead },
          h('span', { style: S.groupName }, t('best')),
          h('span', { style: S.chip }, t('bestHint'))),
        h('div', { style: S.cardBody }, bestModels.map((row, index) => h('div', { key: row.key, style: S.row },
          h('span', { style: index === 0 ? S.chipOk : S.chip }, `#${index + 1}`),
          h('div', { style: S.rowMain },
            h('span', { style: S.modelLabel }, row.label),
            h('span', { style: S.modelId }, `${row.group} · ${row.provider}`)),
          h('div', { style: { flex: '1 1 auto' } }),
          h('span', { style: S.metrics },
            h(Metric, { k: t('tps'), v: fmtTps(row.tps) }),
            h(Metric, { k: t('ttft'), v: fmtMs(row.ttftMs) }))))))

      const settingsRow = h('div', { style: S.card },
        h('div', { style: S.cardHead }, h('span', { style: S.groupName }, t('settings'))),
        h('div', { style: { ...S.cardBody, padding: 11, gap: 8 } },
          h('div', { style: S.field },
            h('span', { style: S.fieldLabel }, t('prompt')),
            h('input', {
              style: S.input,
              value: promptDraft,
              placeholder: settings.prompt,
              onChange: (event) => setPromptDraft(event.target.value),
            }),
            h('span', { style: S.fieldLabel }, t('maxTokens')),
            h('input', {
              style: S.inputNarrow,
              value: maxTokensDraft,
              inputMode: 'numeric',
              onChange: (event) => setMaxTokensDraft(event.target.value.replace(/[^0-9]/g, '')),
            })),
          h('div', { style: S.field },
            h('span', { style: S.fieldLabel }, t('auto')),
            h('label', { style: { display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer' } },
              h('input', {
                type: 'checkbox',
                checked: autoDraft.enabled === true,
                onChange: (event) => setAutoDraft({ ...autoDraft, enabled: event.target.checked }),
              }),
              h('span', null, autoDraft.enabled === true ? t('autoOn') : t('autoOff'))),
            h('span', { style: S.fieldLabel }, t('autoInterval')),
            h('input', {
              style: S.inputNarrow,
              value: String(autoDraft.intervalMinutes),
              inputMode: 'numeric',
              onChange: (event) => {
                const next = Number(event.target.value.replace(/[^0-9]/g, ''))
                setAutoDraft({ ...autoDraft, intervalMinutes: next > 0 ? next : 1 })
              },
            }),
            h(Button, { small: true, onClick: () => void saveSettings() }, t('save'))),
          h('div', { style: S.note }, t('autoSaveHint')),
          h('div', { style: S.note },
            `${t('autoLast')}: ${fmtTime(auto.lastRunAt, t('autoNever'))} · ${t('autoNext')}: ${auto.enabled === true ? fmtTime(auto.nextRunAt, '—') : '—'}${auto.running === true ? ` · ${t('autoRunning')}` : ''}`),
          auto.lastError ? h('div', { style: S.err }, `${t('autoError')}: ${auto.lastError}`) : null,
          h('div', { style: S.note }, `${t('store')}: ${state?.storePath ?? '—'}`)))

      const pickerPanel = picker === false ? null : h('div', { style: S.picker },
        h('div', { style: S.bar },
          h('span', { style: S.groupName }, t('addGroup')),
          h('div', { style: { flex: '1 1 auto' } }),
          h(Button, { small: true, onClick: () => void addAllGroups(), disabled: providers.length === 0 }, t('addGroupAll')),
          h(Button, { small: true, onClick: () => setPicker(false) }, t('cancel'))),
        h('div', { style: S.note }, t('addGroupHint')),
        providers.length === 0 ? h('div', { style: S.note }, t('noProviders')) : null,
        ...providers.map((provider) => h('div', { key: provider.id, style: S.pickerRow },
          h('div', { style: S.pickerMain },
            h('span', { style: S.groupName }, provider.name),
            h('span', { style: S.modelId }, `${provider.id} · ${provider.models.length} ${t('models')}`),
            provider.error === undefined ? null : h('span', { style: S.err }, `${t('catalogError')}: ${provider.error}`)),
          h(Button, {
            small: true,
            disabled: provider.models.length === 0,
            onClick: async () => {
              const ok = await addGroup(provider.id, provider.name, provider.models.map((model) => model.id))
              if (ok && alive.current) {
                flash(`${t('added')} ${provider.name}`)
                setPicker(false)
              }
            },
          }, provider.models.length === 0 ? t('noModels') : t('addGroup')))),
        h('div', { style: { ...S.pickerRow, borderTop: '1px solid rgba(127,127,127,0.24)' } },
          h('div', { style: S.pickerMain },
            h('span', { style: S.groupName }, t('addManual')),
            h('span', { style: S.modelId }, t('addManualHint'))),
          h(Button, {
            small: true,
            onClick: () => {
              setPicker(false)
              setManual({ provider: '', name: '' })
            },
          }, t('addManual'))))

      const manualPanel = manual === null ? null : h('div', { style: S.picker },
        h('div', { style: S.groupName }, t('addManual')),
        h('div', { style: S.field },
          h('span', { style: S.fieldLabel }, t('provider')),
          h('input', {
            style: S.input,
            value: manual.provider,
            placeholder: 'zdn / opencode-go / …',
            onChange: (event) => setManual({ ...manual, provider: event.target.value }),
          }),
          h('span', { style: S.fieldLabel }, t('groupName')),
          h('input', {
            style: S.input,
            value: manual.name,
            onChange: (event) => setManual({ ...manual, name: event.target.value }),
          })),
        h('div', { style: S.bar },
          h(Button, {
            small: true,
            disabled: manual.provider.trim() === '',
            onClick: async () => {
              const ok = await addGroup(manual.provider.trim(), manual.name.trim() !== '' ? manual.name.trim() : manual.provider.trim(), [])
              if (ok && alive.current) {
                setManual(null)
                flash(t('added'))
              }
            },
          }, t('save')),
          h(Button, { small: true, onClick: () => setManual(null) }, t('cancel'))))

      const groupCards = groups.map((group) => {
        const groupBusy = busy === `group:${group.id}`
        const okCount = group.models.filter((entry) => resultFor(group.provider, entry.model)?.ok === true).length
        const testedCount = group.models.filter((entry) => {
          const value = resultFor(group.provider, entry.model)
          return value !== undefined && value !== null
        }).length
        const head = h('div', { style: S.cardHead },
          h('button', {
            type: 'button',
            style: S.btnGhost,
            onClick: () => void toggleCollapse(group),
            title: group.collapsed === true ? 'expand' : 'collapse',
          }, group.collapsed === true ? '▸' : '▾'),
          renaming === group.id
            ? h('input', {
              style: { ...S.input, flex: '1 1 140px' },
              autoFocus: true,
              defaultValue: group.name,
              onKeyDown: (event) => {
                if (event.key === 'Enter') void renameGroup(group, event.currentTarget.value)
                if (event.key === 'Escape') setRenaming(null)
              },
            })
            : h('span', { style: S.groupName }, group.name),
          h('span', { style: S.chip }, group.provider === '' ? '—' : group.provider),
          h('span', { style: S.chip }, `${group.models.length} ${t('models')}`),
          testedCount > 0 ? h('span', { style: okCount === testedCount ? S.chipOk : S.chipBad }, `${okCount}/${testedCount}`) : null,
          groupBusy ? h('span', { style: S.chipRun }, t('running')) : null,
          h('div', { style: { flex: '1 1 auto' } }),
          h(Button, {
            small: true,
            disabled: busy !== null || group.models.length === 0,
            onClick: () => void runGroup(group),
          }, t('runGroup')),
          h(Button, { small: true, onClick: () => setRenaming(group.id) }, t('rename')),
          h(Button, {
            small: true,
            onClick: () => {
              setAddingModel(group.id)
            },
          }, t('addModel')),
          h(Button, { small: true, onClick: () => void removeGroup(group) }, t('removeGroup')))

        if (group.collapsed === true) return h('div', { key: group.id, style: S.card }, head)

        const rows = orderEntries(group.models, sortMode, group.provider, resultFor).map((entry) => {
          const key = resultKey(group.provider, entry.model)
          const running = busy === key || (groupBusy && live[key] === null)
          return h('div', { key: entry.id, style: S.row },
            h('div', { style: S.rowMain },
              h('span', { style: S.modelLabel }, entry.label),
              entry.label === entry.model ? null : h('span', { style: S.modelId }, entry.model)),
            h(ResultLine, { result: resultFor(group.provider, entry.model), running, t }),
            h('div', { style: { flex: '1 1 auto' } }),
            h(Button, {
              small: true,
              disabled: busy !== null,
              onClick: () => void runOne(group.provider, entry.model),
            }, busy === key ? t('testing') : t('speed')),
            h(Button, { small: true, onClick: () => void removeModel(group, entry) }, t('remove')))
        })

        const adder = addingModel === group.id ? h('div', { style: S.row },
          h('input', {
            style: { ...S.input, flex: '1 1 160px' },
            autoFocus: true,
            placeholder: t('modelId'),
            onKeyDown: (event) => {
              if (event.key === 'Enter') void addModel(group, event.currentTarget.value.trim())
              if (event.key === 'Escape') setAddingModel(null)
            },
          }),
          h(Button, { small: true, onClick: () => setAddingModel(null) }, t('cancel'))) : null

        return h('div', { key: group.id, style: S.card },
          head,
          h('div', { style: S.cardBody },
            rows.length === 0
              ? h('div', { ...{ style: { ...S.row, ...S.note } } }, t('noModels'))
              : rows,
            adder))
      })

      const empty = groups.length === 0
        ? h('div', { style: S.emptyBox },
          h('div', { style: S.emptyTitle }, t('empty')),
          h('div', { style: S.emptyBody }, t('emptyBody')),
          h(Button, {
            variant: 'primary',
            onClick: () => {
              setPicker(true)
              void refreshCatalog()
            },
          }, t('addGroup')))
        : null

      return h('div', { style: S.root },
        header,
        error === '' ? null : h('div', { style: S.banner }, error),
        notice === '' ? null : h('div', { style: S.info }, notice),
        toolbar,
        bestCard,
        pickerPanel,
        manualPanel,
        settingsRow,
        empty,
        ...groupCards)
    }

    /* ============================== 注册 ============================== */

    const inject = ['slots', 'locale']

    function apply(ctx) {
      ctx.effect(() => {
        try {
          return ctx.locale.register(NS, { zh, en })
        } catch {
          return () => {}
        }
      }, 'dsh-model-speed: dictionaries')

      let t
      try {
        t = ctx.locale.bind(NS)
      } catch {
        t = (key) => zh[key] ?? key
      }

      ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: 'model-speed',
        order: 60,
        label: () => t('nav'),
        inject: () => ({ t }),
      }, Section))
    }

    /* The module loader uses the factory's RETURN VALUE as the plugin module;
     * returning nothing hands the shell `undefined` and the page fails to boot
     * with no plugin-specific hint. */
    return { inject, apply }
  },
})

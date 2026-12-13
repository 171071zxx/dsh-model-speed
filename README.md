# dsh-model-speed — 本机模型测速

在 **设置 → 模型测速** 里按组管理本机模型，单个模型独立测速，或整组一次跑完；顶部「一键添加模型组」把某个 provider 的全部模型整组加进来。

```
设置 → 模型测速
├─ 一键添加模型组        从本机 provider 目录整组导入（含「全部添加」）
├─ 全部测速 / 刷新 / 导出 CSV / 清空结果 / 排序
├─ 本机最快             跨组按 tok/s 排前三（只算成功结果）
├─ 测速参数              提示词 · 输出上限 · 定时自动测速 · 存储路径
└─ 组卡片
   ├─ 组名 · provider · 模型数 · 通过数 · 折叠
   ├─ 整组测速 / 重命名 / 添加模型 / 删除组
   └─ 模型行  OK · 首字 1.47 s · 120.3 tok/s · 总 1.71 s · 29 tok   [测速] [删除]
```

零运行时依赖：host 只用 `node:` 内置模块，浏览器半侧只 `require('react')`（shell 自带），不需要构建步骤。

## 安装

DSH 的 profile 用 `github:` 依赖直接装：

```jsonc
// ~/.dsh/profiles/web/package.json
{
  "dependencies": {
    "dsh-model-speed": "github:171071zxx/dsh-model-speed"
  },
  "dsh": { "profile": { "bundles": [
    "@deepseek-ai/dsh-base",
    "@deepseek-ai/dsh-web-app",
    "dsh-model-speed"
  ] } }
}
```

```sh
cd ~/.dsh/profiles/web && pnpm install    # 或让 dsh 启动时自己装
# 然后重启 DSH
```

改 `lib/*.js` 之后必须重启：配置能热重载条目，换不掉进程里已加载的模块。

手动装（不经过包管理器）：把仓库目录放进 `~/.dsh/profiles/web/node_modules/dsh-model-speed`，再在 `bundles` 里加 `dsh-model-speed`。

## 它做什么

- **按组分类**：每组绑一个 provider（`zdn`、`keyruoapi`、`opencode-go` …），组内是模型列表。组可折叠、重命名、删除、随时补模型。
- **单个测速**：每个模型行尾一个「测速」按钮，只测这一个模型。
- **整组测速**：组头「整组测速」，并发 2 跑完整组，逐条出结果。
- **一键添加模型组**：从 `ctx.llm.listProviders()` / `listModels()` 拿到本机真实注册的 provider 与目录，点一个就整组加入；「全部添加」把所有有模型的 provider 各加一组（已存在的跳过）。
- **手动添加组**：目录里没有的模型（自建路由、临时 id）自己填 provider + 组名，再往组里加模型 id。
- **导出 CSV**：把全部组、全部模型、全部测速结果导成一张表（带 UTF-8 BOM，Excel 直接打开不乱码），含未测与已从组里删掉的历史结果。
- **定时自动测速**：设一个间隔（1–1440 分钟），到点把所有组的模型跑一遍，结果自动落盘；面板显示上次 / 下次时间与上一轮的成功数。默认关闭。
- **排序与选最优**：组内可按速率 / 首字 / 测速时间排序（失败与未测的沉底），顶部「本机最快」跨组列出 tok/s 前三。

## 测什么指标

| 指标 | 含义 | 怎么来的 |
|---|---|---|
| 首字（TTFT） | 从发出请求到第一个非空文本/推理片段 | 流式 chunk 到达时刻打点 |
| 速率（tok/s） | 解码阶段输出速率 | `outputTokens / (最后一帧 - 首帧)` |
| 总耗时 | 整个请求到 finish | 起止时刻差 |
| 输出 token | provider usage 上报的输出量 | `usage.outputTokens` |
| 样例 | 回答开头 120 字 | 用于一眼判断模型是否正常 |

测速复用当前 profile 已配好的 provider、凭据与适配器——走 `ctx.llm.stream()`，不自己拼 baseURL/apiKey，所以「本机模型」就是本机真能用的那批。

## 数据落在哪

`<DSH home>/model-speed/groups.json`（默认 `~/.dsh/model-speed/groups.json`，权限 0600）。

结构：

```json
{
  "version": 1,
  "groups": [
    { "id": "g-…", "name": "组名", "provider": "zdn", "order": 0, "collapsed": false,
      "models": [{ "id": "g-…-m1", "model": "模型 id", "label": "显示名" }] }
  ],
  "results": { "provider::model": { "at": 0, "ok": true, "ttftMs": 0, "totalMs": 0, "tps": 0, "outputTokens": 0 } },
  "settings": {
    "prompt": "用一句话介绍你自己。",
    "maxTokens": 64,
    "timeoutMs": 60000,
    "auto": { "enabled": false, "intervalMinutes": 30, "lastRunAt": 0 }
  }
}
```

`auto` 三个字段：开关、间隔（分钟，1–1440，越界会被夹回）、上次运行时间戳。定时器只认 `lastRunAt + intervalMinutes`，所以把 `lastRunAt` 改成 0 会让下一轮立刻跑（harness 就是这么测的）。

写入是 tmp + rename 原子替换；文件坏了会被改名成 `groups.json.corrupt-<ts>` 留档，然后用空文档继续，不会覆盖掉你的原件。

## HTTP 面

同源限定（回环 + Host/Origin 一致；`sec-fetch-site: cross-site` 直接 403）。

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/api/dsh-model-speed/state` | 组 + 结果 + 参数 + `auto` 运行状态 + provider 目录 |
| GET | `/api/dsh-model-speed/providers?refresh=1` | 只取目录，可绕缓存 |
| GET | `/api/dsh-model-speed/export.csv` | 导出 CSV（`text/csv` + attachment + BOM） |
| POST | `/api/dsh-model-speed/groups` | `add` / `rename` / `collapse` / `remove` / `reorder` |
| POST | `/api/dsh-model-speed/models` | `add` / `remove` / `settings`（含 `auto`）/ `clear-results` |
| POST | `/api/dsh-model-speed/speed` | 单模型测速，NDJSON 流 |
| POST | `/api/dsh-model-speed/speed-group` | 整组测速，NDJSON 流 |

NDJSON 帧：`{type:'start',total}` → `{type:'result',provider,model,result}` ×N → `{type:'done',count}`。

## 目录缓存与超时

`listModels()` 有的 provider 会走网络。因此：单个 provider 8 s 超时、整份目录 60 s 缓存、失败只记在该 provider 的 `error` 字段上，不影响其它 provider。面板「刷新」按钮带 `?refresh=1` 强制重取。

## 自测

```sh
node test/host-harness.mjs
```

离线跑（假 cordis ctx + 假 llm + 真 HTTP），覆盖 15 组：空库、`clear-results`、参数往返、加组、重复模型 409、未知组 404、单测 NDJSON、provider 抛错转 `ok:false`、整组测速与落盘、空组 400、改名/折叠/删除、方法 405、坏 JSON 400、跨站 403、坏文件隔离、CSV 形状（BOM / 表头 / 逗号引号转义 / 未测行）、`auto` 参数往返与越界夹取、**定时器真的到点触发一轮扫描**。全绿才动真机。

定时器那条测试用 `DSH_MODEL_SPEED_AUTO_CHECK_MS=150` 把 20 s 的轮询压到 150 ms，再把 `lastRunAt` 写成 0 让它立刻到期，然后等 900 ms 观察 store 是否被写入——不是靠 mock 定时器，是真跑了一次。

## 卸载

删 profile `package.json` 里 `bundles` 与 `dependencies` 那两行 → 删 `node_modules/dsh-model-speed` → 重启 DSH。

测速数据想一起清掉：`rm ~/.dsh/model-speed/groups.json`。

## 仓库结构

```
dsh-model-speed/
├─ package.json            插件清单（dsh.bundle.patch + dsh.client）
├─ cordis.patch.yml        往 profile 插一行条目
├─ icon.svg
├─ lib/
│  ├─ index.js             host 半侧：测速 / 组存储 / CSV / 定时器 / 7 条路由
│  └─ client.js            浏览器半侧：settings.section 面板（ModuleLoader bundle）
├─ test/host-harness.mjs   离线自测，15 组断言，不花 provider 额度
├─ .github/workflows/ci.yml  node 20 / 22 跑语法检查 + harness
├─ README.md
└─ 安装说明.txt            给人看的装/卸/用步骤
```

## 已知边界

- 只测**已注册到当前 profile 的 provider**。要测裸 URL + 裸 key 的端点，那是另一种工具（贴地址和 key 直接打 HTTP）的活。
- 面板的像素级观感在窄屏上取决于主题；样式全部用 `rgba(127,127,127,α)` 与 `inherit`，明暗主题都不至于不可读，但没有逐机型适配。
- `ctx.llm.stream()` 的 usage 由适配器上报；个别 provider 不回 usage 时速率退化为按 chunk 数估算，结果里 `outputTokens` 会是 0。

## License

MIT


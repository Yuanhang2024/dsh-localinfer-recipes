# LocalInfer 配方市场

[English](README.md) · [投稿指南](CONTRIBUTING.md) · [配方示例](recipes/) · [市场 v1.1.0](https://github.com/Yuanhang2024/dsh-localinfer-recipes/releases/tag/v1.1.0) · [下载 LocalInfer 插件](https://github.com/Yuanhang2024/dsh-localinfer/releases/tag/v0.9.0)

每条配方为指定格式的权重选择后端，并提供一组命名预设。本仓库**只分发 JSON 配方数据**，不分发权重、运行时、模型启动脚本或旧版双机 Mia v1 部署定义。来源名、投稿人前缀、校验通过或 CI 成功都**不代表可信代码身份、硬件兼容认证或模型实测**。

## 两份目录，两个用途

| 入口 | 内容 | 操作边界 |
|---|---|---|
| [v2 配方](index.json) | llama.cpp / GGUF、Basalt 参数和适用权重 | 预览部署，确认后新建实例 |
| [v3 上游收录](index-v3.json) | MiaAI-Lab 与 JRB AI 项目的来源、提交、许可、权重和硬件 | 离线查看，或打开已存在的匹配方案 |

**收录由 LocalInfer 整理，不是原作者投稿、推荐或本机推理实测。** [来源与第三方声明](UPSTREAM.md) · [认领、纠错、撤下](CLAIMS.md) · [检查更新](UPDATES.md)

在 **LocalInfer 0.9.0** 打开 **模型库 → 配方市场 → 上游收录**。不必添加新来源。默认离线浏览随包快照，手动检查更新时只获取本仓库的 v3 快照。不要把 v3 当作 v2 配方导入。双机 Mia DeepSeek V4.1 Flash 1214 只关联与内置模板的版本、引擎、权重和 TP2 拓扑都匹配的现有方案；其他单机项目目前不提供部署按钮。v3 只收录元数据，不接受任意构建或控制指令。

## 使用目录

在 **LocalInfer 0.9.0** 中启用主程序和「配方与市场」。打开 **模型库 → 配方市场 → 管理来源 → 添加 GitHub 来源**，粘贴下方地址，点 **添加并获取目录**。已有 v2 订阅无需更改地址。

```text
https://raw.githubusercontent.com/Yuanhang2024/dsh-localinfer-recipes/main/index.json
```

- **在线**：添加一次，后续手动点「刷新」。如需固定快照，把 `main` 换成完整提交号。不要附带凭据、查询、片段或重定向。浏览缓存不访问 GitHub，也不会上传本机清单。
- **离线**：在「离线导入」中粘贴 [v2 索引](index.json)的**完整内容**，填写来源名。只有替换同一来源时才复用该名称。不能将市场 ZIP 当成插件安装，也不能将单条投稿当作整份目录。
- **部署前**：核对来源、权重、后端、资源和参数。6 条 v2 配方中有 3 条也随插件内置，不同来源互相独立。刷新目录不会启动模型或覆盖已有实例。

### 示例数据来源

[Qwen2.5 0.5B Instruct Q4_K_M](recipes/localinfer/qwen25-05b-q4-k-m.json) 固定到 [Hugging Face 公开提交](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/9217f5db79a29953eb74d5343926648285ec7e67)。仓库、提交号、文件名、大小（491,400,032 字节）和 SHA-256 **仅核对了公开文件元数据**，不代表已下载、运行或做性能测试。使用前请核对[上游模型说明和许可](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/9217f5db79a29953eb74d5343926648285ec7e67/README.md)。本仓库不含模型文件；[本仓库许可](LICENSE)针对工具和投稿，不适用于第三方权重。

## 投稿一条配方

使用 Node.js 22 或更高版本，无需安装依赖、联网或使用 GPU。可参考[小批次示例](recipes/localinfer/gguf-compact.json)，或从审阅过的 LocalInfer 导出目录的 `recipes` 数组取出一条对象。每次只新增或修改 `recipes/<owner>/<slug>.json` 下**一个普通 UTF-8 JSON 文件**，不带 BOM，最多 16 KiB。例如 `recipes/river/chat.json`：

```json
{
  "id": "river/chat",
  "version": "1.0.0",
  "title": "简短对话",
  "backendId": "llamacpp",
  "format": "gguf",
  "presets": [
    { "id": "local", "title": "沿用本机设置", "options": {} },
    { "id": "small", "title": "4K 上下文池", "options": { "ctx-size": 4096, "parallel": 1 } }
  ]
}
```

- 配方 ID 与 `recipes/` 下去掉 `.json` 的相对路径一致。每段 1–64 字符，只用小写英文字母、数字或不连续的内部短横线；预设 ID 只用一段并保持稳定。标题用简短公开文字，以字母、汉字或数字开头，至多 100 个 UTF-16 单元，不含链接或命令。**任何内容改动**，包括改标题、调整预设顺序，都要提高 `X.Y.Z` 版本（每段 0–999999，不补前导零）。不得删除、重命名或复用已发布 ID；需要撤回时请联系维护者，移除来源不会重置旧版本记录。
- 不填 `match` 即适用于该格式的一般权重；也可指定 `repo`（Hugging Face 的 `owner/name`）、`revision`（40 位小写十六进制，必须同时有 `repo`）、`filename`（安全 ASCII 文件名，按格式以 `.gguf` 或 `.basalt` 结尾）、`sha256`（64 位小写十六进制）、`architecture`（如 `qwen2`）。所有填写的字段必须同时匹配。只有能从公开来源核对仓库、完整提交号、文件名和摘要时才提交可下载的固定权重示例，切勿猜测。
- `architecture` 仅用于 GGUF。编号分片只接受第一片的文件名，最多 1024 片，不能把单文件 `sha256` 当成整组摘要。
- 每条配方提供 1–16 个 ID 唯一的预设。不允许额外字段、字符串参数、秘密、本机标识、路径、环境变量、端点、脚本、钩子、原始命令行或重复 JSON 键名。下表均为闭区间，只有 `temp` 和 `top-p` 允许小数，具体以[校验器](lib/recipe-schema.js)为准。

| 后端 / 格式 | 可公开参数范围 |
| --- | --- |
| `llamacpp` / `gguf` | `ctx-size` 128–1048576，`parallel` 1–8，`n-gpu-layers` 0–999，`threads` 1–20，`batch-size` 128–32768，`ubatch-size` 128–16384，`n-predict` 1–1048576，`top-k` 0–65536，`temp` 0–2，`top-p` 0–1 |
| `basalt` / `basalt` | `max-context` 128–1048576，`max-running` 1–8 |

```sh
node --test test/catalog.test.mjs test/submission.test.mjs
node scripts/build.mjs
node scripts/build.mjs --check
```

发起拉取请求（PR）时**只提交自己的配方 JSON**，不要将生成的索引一并提交。说明适用场景、公开模型和许可（如涉及），区分元数据核对、预检与真实测量。不要上传凭据、私有名称、机器信息、日志或权重。普通投稿无需更改任何代码或工作流。

## 维护者

**单人维护建议**：需要时运行 `node scripts/watch-upstream.mjs` 或手动触发上游检查，优先核对许可和运行文件变化，再处理其他差异。观测报告只作为待办，不能替代原始差异和许可检查。仅在自己明确选择一个项目时可请求生成草稿 PR，不能借此合并、发布或认领。没有默认定时器，也不依赖 AI 服务。

**维护上游记录**：`indexed` 只作索引；`curated` 为维护者整理；`community` 为社区适配；`author` 须人工核实并关联本仓库的公开认领编号。L1 参数、L2 部署、L3 运行时、L4 集群表示复杂度，不是信任等级。首次收录均为 `metadata`。每个上游项目仅一个稳定 ID，身份由仓库路径和固定提交追溯。普通 PR 不能改 v3 收录、声明作者或提交生成文件。

在可信副本中逐项核实后调整 `curated/<owner>/<slug>.json` 并提高记录版本。撤下时保留同一 ID，设 `retired: true` 和 `adapter: "none"`；不能复活。先存好上次发布的 v3 索引，再运行以下命令。v3 记录及索引须由维护者一起审阅、一起提交，与下方 v2 投稿和发布流程不同。若只是更新市场而不联发插件，跳过最后一步。

```sh
node --test
node scripts/build-curated.mjs --base /path/to/previous-index-v3.json
node scripts/build-curated.mjs --check
node scripts/check-plugin.mjs /path/to/dsh-localinfer
```

### v2 投稿与发布

[Recipe directory](https://github.com/Yuanhang2024/dsh-localinfer-recipes/actions/workflows/catalog.yml) 自动检查每个投稿 PR 的文件范围、字段、版本和目录构建。**检查通过不会自动合并或发布。** 请独立审核投稿人归属、实际差异、数据授权、资源影响和上游版本。在可信检出中将上面的构建步骤换为 `node scripts/build.mjs --base /path/to/previous-index.json`，与已发布目录比较。不要运行投稿分支提供的脚本。详见[维护者清单](CONTRIBUTING.md#maintainers)。

**发布前**在合并后的分支运行[投稿校验](#投稿一条配方)，审阅并手动提交更新后的 `index.json`；在此之前，订阅者仍会读到上一次提交的目录。构建结果可复现，不接受链接文件或链接目录，限制为 1–128 条配方、索引不超过 512 KiB。与插件同步发行时运行 `node scripts/check-plugin.mjs /path/to/dsh-localinfer`，逐字节检查协议校验器，并对照内置示例。协议变动须与 LocalInfer 协调。

# 投稿一条 LocalInfer 配方 · Submit a recipe

[Fork 市场仓库](https://github.com/Yuanhang2024/dsh-localinfer-recipes/fork) · [查看示例](recipes/localinfer/) · [创建 PR](https://github.com/Yuanhang2024/dsh-localinfer-recipes/compare) · [English](#english)

**每个 PR 只提交一个配方 JSON。** 不需要安装依赖、使用 GPU 或调用大模型。投稿目标是 `Yuanhang2024/dsh-localinfer-recipes` 的 `main`，不是插件仓库。数据按照 [MIT](LICENSE) 授权，不改变上游模型许可。

## 1. 从调好的实例导出，或复制示例

- 在 LocalInfer 0.9.0-rc.2 启用「配方与市场」，打开 **模型库 → 权重管理 → 已有实例 → 导出配方**。选择已保存的参数或具名预设，点 **生成 JSON → 复制 JSON**。导出是本地草稿，不会自动投稿。
- **只取 `recipes[0]` 对象**，不要复制外层的 `formatVersion` 和 `recipes` 数组。将 `draft/…` 改成自己的公开 ID，检查标题和数值。只有公开数字参数能导出，不支持的字段请勿手工补入。
- 没有实例？可以参考 [通用 GGUF](recipes/localinfer/gguf-compact.json)、[按架构匹配](recipes/localinfer/qwen2-gguf.json)、[固定权重](recipes/localinfer/qwen25-05b-q4-k-m.json) 或 [Basalt](recipes/localinfer/basalt-single.json)。市场只接收 `llamacpp` + `gguf`、`basalt` + `basalt`，不接收构建脚本、Mia 双机控制器或其他后端启动命令。

## 2. 文件名与 ID 必须一致

Fork 后在自己的分支新增 `recipes/river/short-chat.json`。将示例中的 `river` 换成你自己的公开命名空间，路径与 `id` 要一起改。提交内容是下面这样一个对象：

```json
{
  "id": "river/short-chat",
  "version": "1.0.0",
  "title": "GGUF 短对话",
  "backendId": "llamacpp",
  "format": "gguf",
  "presets": [
    {
      "id": "single",
      "title": "单路 4K 上下文池",
      "options": { "ctx-size": 4096, "parallel": 1 }
    }
  ]
}
```

- 每段 ID 为 1–64 个小写英文字母、数字或内部短横线，不用连续短横线。不要占用 `localinfer/` 或其他投稿人的前缀。文件为普通 UTF-8 JSON，无 BOM、重复键或注释，最多 16 KiB。每条含 1–16 个预设，预设 ID 在本条内唯一。
- 省略 `match` 表示匹配这种格式，不代表兼容所有硬件。只适用于某些权重时要写明条件，如 `"match": { "architecture": "qwen2" }`，所有条件须同时满足。固定单文件示例应从公开来源核对 `repo`、40 位提交号 `revision`、`filename` 和 64 位 `sha256`。不可用第一片摘要代替整组分片。
- 参数值是 JSON 数字，不是字符串。见[字段和范围](README.zh-CN.md#投稿一条配方)。禁止路径、密钥、地址、GPU UUID、命令行、环境变量、权重、原始日志、私有模型名或额外字段。公开前也要检查 PR 描述和 Git 差异。
- 更新旧条目应保持配方和预设 ID，递增数字版本，例如 `1.0.0` → `1.0.1`。即使只改标题或预设顺序也要升版。切勿删除、改名或复用已发布 ID。

## 3. 在仓库根目录校验并提交

用 Node.js 22 或更新版本。先把 Fork 克隆到本机，创建分支并保存上面的文件，然后运行：

```sh
node --test test/catalog.test.mjs
node scripts/build.mjs
node scripts/build.mjs --check
git add -- recipes/river/short-chat.json
git diff --cached --name-only
git diff --cached
```

第一条测试验证工具本身；后两条才会检查你新增的文件和生成结果。构建会更新本地 `index.json`，这是正常现象。**暂存区只能有自己的一个配方文件，不要用 `git add .` 或 `git commit -a`。** 确认后提交、推送分支，到上方链接选择 **compare across forks**，向上游 `main` 发起 PR。

```sh
git commit -m "Add river/short-chat 1.0.0"
git push -u origin HEAD
```

按 [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 写清用途、适用硬件、公开模型与许可证（若固定权重）和验证范围。示例：**仅完成本地格式校验，未运行模型**。若给性能数据，附公开的模型修订、后端版本、硬件型号、并发和上下文等测试条件，不附机器标识或对话内容。

## 4. 合并后什么时候能看到？

PR 合并与目录上线是两步。维护者核验并提交生成的 `index.json` 后，在 **模型库 → 配方市场 → 管理来源** 刷新 `main` 来源。固定提交地址不会自动跟进。若尚未添加，使用以下地址，不要粘贴 GitHub 网页地址或单个配方链接：

```text
https://raw.githubusercontent.com/Yuanhang2024/dsh-localinfer-recipes/main/index.json
```

## English

Fork this directory and work on a branch. Submit **one** UTF-8 JSON object, no BOM, ≤16 KiB, at `recipes/<owner>/<slug>.json`. Match the ID to the path, e.g. `river/short-chat` above. From LocalInfer **Model library → Weights → Existing instances → Export recipe**, extract only `recipes[0]`, replace the draft ID, and review every value. See the [allowed options](README.md#submit-one-recipe). Preserve published IDs and increment `X.Y.Z` for every change. No paths, credentials, endpoints, logs, scripts or weights.

Run the three Node.js 22+ commands above. Stage only your JSON, not the generated index. Open a PR against `Yuanhang2024/dsh-localinfer-recipes:main`. State the use case, upstream license and what you actually verified; a schema check is not an inference test. Submissions are MIT-licensed. Once maintainers publish the index, refresh the `main` source in LocalInfer.

## Maintainers

审核目前是手动的。先确认差异只有一个普通配方文件，核对归属、数据授权、资源风险和公开权重来源。在可信检出中只引入审核过的数据，保留一份发布前的索引；不要运行 Fork 中的脚本。用 `node scripts/build.mjs --base /path/to/previous-index.json` 构建并检查禁止降级、同版本改写、删除或重命名，再运行 `node scripts/build.mjs --check`。审阅生成差异后由维护者提交索引，核对 Raw 地址。协议改动须和插件协调。

Reviews are manual. Inspect the diff, namespace, public pins and license first. Apply only reviewed data to a trusted checkout. Build against the previous published index with `--base`, then run `--check` separately. Review and publish the regenerated index and verify the Raw URL. Never run code from an untrusted fork.

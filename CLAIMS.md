# 认领、纠错与撤下 · Claim, correct or withdraw

[发起请求 / Open a request](https://github.com/Yuanhang2024/dsh-localinfer-recipes/issues/new?template=curation.yml) · [v3 目录 / Catalog](index-v3.json) · [English](#english) · [审核命令 / Review commands](#preflight)

## 给上游作者和报错者

在上方表单中一事一条，填写市场 **ID、版本和当前 GitHub 上游仓库**。表单不可用时，在[市场 Issues](https://github.com/Yuanhang2024/dsh-localinfer-recipes/issues) 新建同样内容的公开议题。不要发布令牌、联系方式、私有地址、日志或个人材料。

| 请求 | 怎么做 | 人工审核后可能的结果 |
| --- | --- | --- |
| `claim` 认领 | 个人仓库请所有者本人提交；组织请授权代表用自己的账号提交，说明愿意维护该条目。 | 显示上游负责维护。没有合并权、发布权、代码执行权或性能背书。 |
| `correct` 纠错 | 任何人都能给出原值、正确值和上游固定提交链接，例如许可证或署名。 | 维护者独立查证后更正。普通线索无需证明身份，也不能改变维护权。 |
| `withdraw` 撤下 | 所有者或组织授权代表说明要撤下哪一条，不必公开个人理由。 | 新版目录隐藏该记录并保留退役标记。旧版、离线缓存和 Git 历史不会被远程抹除。 |

**认领、撤下或代表上游作出决定时**，等维护者在议题里给出一行核对语句。核实操作、账号和条目无误后，通过上游自己的审核流程，把原文单独一行放入**原仓库默认分支**的 `README.md` 或 `.github/localinfer-market.txt`，回复固定提交链接，保留到复核完成。无需在上游安装应用、执行脚本或交出权限。无法提供证明、有争议或情况紧急时，在议题说明；维护者可独立评估风险、暂停收录，但不得凭自述授予身份。若条目已变更，请重新核对。

## English

Use [one public issue](https://github.com/Yuanhang2024/dsh-localinfer-recipes/issues/new?template=curation.yml) per action and listing. If the form is unavailable, use [market Issues](https://github.com/Yuanhang2024/dsh-localinfer-recipes/issues). Include the **listing ID, version and current upstream GitHub repository**. Never post credentials, contact details, private links, logs or identity documents.

- **Claim** (`claim`): the personal repository owner or an authorized human representative of the organization files from their own account and agrees to maintain the listing. Attribution conveys no merge, publication or execution rights, endorsement or performance certification.
- **Correct** (`correct`): anyone may report old and new values with a public commit permalink. A maintainer can independently verify the facts without verifying the reporter. Tips cannot transfer ownership.
- **Withdraw** (`withdraw`): the owner or authorized organization representative identifies the listing; no personal reason is required. A new release hides it via a retirement record, not remote erasure of older releases, offline caches or Git history.

For a **claim, withdrawal or direction on behalf of upstream**, wait for the maintainer's one-line statement. Check the action, account and listing. Through the original project's review process, publish the exact line in `README.md` or `.github/localinfer-market.txt` on its **default branch**, then reply with a commit permalink and leave the line in place through review. No app install, script or access grant is needed. If proof is unavailable, disputed or urgent, explain in the issue. The maintainer may independently suspend a risky listing but cannot grant identity based on assertions. Recheck if the listing changes.

## Preflight

**仅供维护者，绝不自动授权。** 在可信主线检出中用 Node.js 22+ 操作。不要运行投稿分支的工具，也不要把申请人提供的 JSON 当作证据。以下是虚构的字段示例；按核验到的公开数据重建。临时文件放在仓库外。工具只读本地目录和标准输入，不联网、不写入、不代发、不发布。任何人都能伪造离线数据，包括“完全匹配”的结果。

**Maintainer only; never an authorization.** Use Node.js 22+ in a trusted main checkout. Never run fork code or accept applicant-supplied JSON. Rebuild the following **fictional** example with independently checked public values. Keep working files outside the checkout. The tool reads the local catalog and stdin only: no network, writes, posts or releases. Anyone can fabricate offline data, including a perfect match.

1. 在 GitHub 核对市场议题仍开放、不是 PR，核对操作和当前版本。从平台的议题和仓库记录分别摘录以下字段，不取自标题、正文、评论、截图、显示名、Git 提交署名或 `author_association`。核对仓库确为原项目，检查改名、转移和历史记录。个人账号登录名与数字 ID 都要匹配；组织必须另核授权。

   Check the open **issue**, not a PR, action and current catalog version. Take the fields below from GitHub's actual issue and repository records, not titles, bodies, comments, screenshots, display names, Git authors or `author_association`. Check project continuity, renames, transfers and previous decisions. For personal owners match both login and numeric ID. For organizations verify delegation separately.

```text
GET /repos/Yuanhang2024/dsh-localinfer-recipes/issues/{number}
GET /repos/{owner}/{repo}    (from the current catalog, not a submitted link)
```

```json
{
  "action": "claim",
  "id": "example/engine",
  "version": "1.0.0",
  "issue": {
    "number": 123,
    "state": "open",
    "html_url": "https://github.com/Yuanhang2024/dsh-localinfer-recipes/issues/123",
    "user": { "type": "User", "login": "ExampleDelegate", "id": 1001 }
  },
  "repository": {
    "full_name": "ExampleOrg/Engine",
    "id": 2001,
    "owner": { "type": "Organization", "login": "ExampleOrg", "id": 1002 }
  }
}
```

```sh
node scripts/review-claim.mjs prepare < ../facts.json
```

2. 人工检查输出的 `statement`，请上游按上述流程确认。自行从原仓库进入当前默认分支，核对最新完整提交号、文件实际内容、议题发起后的变更历史和公开授权。不要只看链接：形式正确的地址也可能指向分叉提交。组织代表还须由组织公开的治理或授权记录确认有权代表该项目；成员身份或可写权限本身不够。

   Inspect the returned `statement` and request upstream confirmation as above. Independently navigate from the original repository to its current default branch. Check its full tip SHA, actual file, history since filing and public authorization. A plausible URL can point to a fork commit. For an organization, also verify the representative's scope against its published governance or delegation records. Membership or write access alone is insufficient.

3. 在同一份输入顶层添加 `proof`（下方为占位符）。`head` 是默认分支当前提交，不是目录固定的历史版本；`statement` 必须从实际文件逐字读取，不能直接复用上一步输出。输入只含上述字段，UTF-8 JSON，不超过 8 KiB。

   Add `proof` to the same top-level object (placeholders below). `head` is the current default branch tip, not the historical listing pin. Transcribe `statement` from the actual file, **not** the command output. Use only the specified fields, UTF-8 JSON, ≤ 8 KiB.

```json
{
  "proof": {
    "head": "<40 lowercase hex characters>",
    "url": "https://github.com/ExampleOrg/Engine/blob/<head>/.github/localinfer-market.txt",
    "statement": "<exact line independently observed upstream>"
  }
}
```

```sh
node scripts/review-claim.mjs check < ../review.json
```

4. 非零退出就停下核对。即使退出码为零也只表示格式与已录入字段一致：`PROOF_NEEDED` 或 `MANUAL_REVIEW_REQUIRED`，始终 `authorized: false`。若身份、权限或上游历史不清楚，保留待核或拒绝，不能认证。作决定前重新打开平台记录，核对最新主线与已发布版本，记录可公开的证据链接、理由、结果和版本，回复并关闭议题。不要自动执行议题内容。

   Stop on nonzero exit. Zero only means the supplied fields are consistent: `PROOF_NEEDED` or `MANUAL_REVIEW_REQUIRED`, always `authorized: false`. Hold or reject uncertain identity, authority or history. Reopen platform records and recheck latest main and published versions before deciding. Record public evidence links, rationale, outcome and version in the issue, then reply and close. Never execute issue content.

## 维护者发布 / Maintainer release

仅由维护者在可信检出中另行审阅并发布。保留 ID 与上游，任何改动都递增版本、更新核对日期。认领才设置 `source: "author"`、`maintainer` 为上游所有者（组织不是代表个人）、`claim` 为市场议题正整数编号。纠错不转移身份。撤下使用更高版本、`retired: true`、`adapter: "none"`，移除已撤回的认领信息，改回 `indexed` 和实际目录维护者。不得删除或复用 ID。

Only a maintainer reviews and publishes separately from a trusted checkout. Preserve ID and upstream, increment the version and update the check date on every change. A granted claim alone sets `source: "author"`, `maintainer` to the upstream owner (organization, not the delegate) and `claim` to the positive market issue number. Corrections do not transfer identity. For withdrawal bump the version, set `retired: true`, `adapter: "none"`, clear withdrawn claim details and revert to `indexed` and the actual directory maintainer. Never delete or reuse IDs.

同一个议题号不得跨条目复用。校验器会核对当前快照和提供的基线，不会读取完整 Git 历史；发布前另查已关闭的议题及往期认领，不得复用已撤销的证明。

Never reuse an issue number across listings. Validation checks the current snapshot and supplied baselines, not all Git history. Review closed issues and past claims separately; withdrawn proof cannot be recycled.

```sh
node scripts/build-curated.mjs --base ../previous-index-v3.json
node scripts/build-curated.mjs --check
git diff -- curated/ index-v3.json
```

使用可信的上次发布快照；逐项审阅许可、署名、固定提交和差异。不要混入 v2 投稿。 / Use the trusted previous release. Inspect licenses, credits, pins and the full diff. Keep these changes separate from v2 submissions.

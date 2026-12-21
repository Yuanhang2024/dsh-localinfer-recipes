# Check upstream changes / 上游更新检查

**手动、默认只读。** 在官方仓库的 Actions → **Inspect upstream metadata** → `main` → **Run workflow**。留空 `id` 检查所有活跃项目，或填完整 `owner/slug`。先看摘要中的比较链接、提交、许可和变更计数。没有定时任务，不自动升级、合并、发布或运行模型。

**只有需要讨论时**，再填单个 `id` 并勾选 `draft`。它只能提出 `observations/<owner>/<slug>.json`，不会改动配方、索引、作者身份或部署。🔴 许可/执行相关变更需重点复查；文档变更也不是批准。逐项核对历史、授权和实际运行条件后，另行按正常流程更新目录。不要运行上游或投稿分支的脚本，也不要给机器人个人令牌。

## Read-only check

From a **trusted, current main** checkout, Node.js 22+, no install:

```sh
node scripts/watch-upstream.mjs
node scripts/watch-upstream.mjs --id localinfer/mia-deepseek-v41-flash-1214
```

These commands make anonymous requests to `api.github.com` for public repositories already in [index-v3.json](index-v3.json). They write no catalog files. The [manual workflow](.github/workflows/upstream.yml) has the same default; it runs only on the official default `main`, not on PRs, forks or a schedule. No URLs, branches or commands can be supplied as input.

The check compares the pinned commit with the **default branch tip**, not the newest tag or release. It reads repository and commit metadata and, for a different SHA, compares recursive Git tree paths, modes and object IDs. A rename counts as removal and addition. No blob, patch, release asset or weight is fetched. Counts describe two snapshots, not their ancestry or a compatibility test.

| Priority | What to check |
| --- | --- |
| 🔴 `license` | Legal files changed, declared LICENSE/NOTICE missing, or GitHub's repository-level SPDX hint differs, is unknown or is not MIT/Apache-2.0. Inspect the actual grant, exceptions, attribution, NOTICE and any source-sharing duties at the candidate revision. |
| 🔴 `execution` | Executable bits, links, submodules or likely code, build, deployment, CI or configuration paths changed. Recheck runtime and weight pins, required hardware and the controller separately. |
| 🟠 `review` | Other files, unrecognized names or a different commit with identical content. Check for history rewrites. |
| 📄 `docs` | Only recognized plain documentation paths changed. Review for new terms or instructions anyway. |

All categories are **triage hints only**. `OTHER` groups unsupported SPDX labels; `NOASSERTION` means the check lacks adequate license evidence. Regular Git blobs count as present with or without an executable bit. A change to the content or file mode of a legal notice still triggers review; a symlink is not accepted as the notice. GitHub's hint may lag or refer to a different tip. No tag, runtime, dependency or model license is independently verified. Unchanged pins do not generate a proposal, even if their license deserves review.

Expect two requests per current project, five per changed project. Each response is limited to 2 MiB and 10 seconds; trees must be complete and at most 10,000 entries. Redirects, renamed/archived repositories, incomplete metadata and API errors fail the check rather than implying “no changes.” On throttling, retry **one** ID later, not with a personal token.

## Optional discussion draft

Only a maintainer with Actions dispatch rights can opt in: select one active ID, then enable `draft`. The repository must allow Actions to create PRs. If that is disabled, stay in read-only mode. The read job passes a short normalized record to a separate job; only that job gets `contents: write` and `pull-requests: write`. It uses the built-in token only against this directory, rechecks the base and validates the observation before creating a new branch. No PAT, merge, auto-approval or catalog update.

- One regular file, `observations/<owner>/<slug>.json`, outside both catalogs. Its fields are fixed: entry ID/version, upstream repo, old/new commits, license hint, four counts and derived risk. No upstream prose, filename, executable or local data. **Never use it to grant a badge, approve an update or deploy.**
- An open PR from `upstream/<owner>/<slug>` or an already recorded identical observation is skipped. An occupied branch is never overwritten. After closing a draft or a partial API failure, inspect the branch and any existing PR before manually cleaning it up. A stale `main` requires a fresh run.
- A PR created with `GITHUB_TOKEN` **may not trigger other workflows**. Even passing schema checks do not establish origin or truth. Review the one-file diff, repeat the check from trusted `main`, and verify upstream authorship, history and rights independently. An observation can simply be closed; no publication depends on merging it. For corrections or withdrawal, see [CLAIMS.md](CLAIMS.md).

Offline regression tests use synthetic repository metadata and simulated GitHub writes only:

```sh
node --test test/upstream-watch.test.mjs
```

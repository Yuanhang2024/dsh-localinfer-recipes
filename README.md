# LocalInfer Recipe Market

[简体中文](README.zh-CN.md) · [Submit a recipe / 投稿指南](CONTRIBUTING.md) · [Examples](recipes/) · [LocalInfer plugin](https://github.com/Yuanhang2024/dsh-localinfer/releases/tag/v0.9.0-rc.2)

A recipe pairs a weight format and backend with named tuning presets. This repository distributes **JSON data only**, not weights, runtimes, scripts for model launch, or the older two-host Mia v1 deployment definitions. A source, owner slug, valid file or passing CI check is **not** a trusted code identity, hardware certification, or evidence that a model has been run.

## Use a catalog

In **LocalInfer 0.9.0-rc.2** enable the core and Recipes. Go to **Model library → Recipe market → Manage sources** and add this public GitHub Raw URL. Stable 0.7.1 does not include Recipes.

```text
https://raw.githubusercontent.com/Yuanhang2024/dsh-localinfer-recipes/main/index.json
```

- **Online:** add the URL once and refresh manually. To pin a snapshot, replace `main` with its full commit ID. Do not include credentials, query parameters or fragments. No redirects. Browsing the cache does not contact GitHub or upload your inventory.
- **Offline:** paste the **whole** [v2 index](index.json) into the offline import box and assign a name. Reuse that name only to replace the same source. Do not install the market ZIP as a plugin. A single submission is not an index.
- **Before deploying:** check the source, weight, backend, resources and settings. Three of the six initial entries also ship with RC2; different sources remain independent. Refreshing a source never starts a model or replaces an existing instance.

### Example provenance

[Qwen2.5 0.5B Instruct Q4_K_M](recipes/localinfer/qwen25-05b-q4-k-m.json) pins a [public Hugging Face revision](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/9217f5db79a29953eb74d5343926648285ec7e67). Its repository, commit, basename, size (491,400,032 bytes) and SHA-256 are from **public file metadata**, not a local download, runtime test or benchmark. Check the [upstream model card and license](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/9217f5db79a29953eb74d5343926648285ec7e67/README.md) before use. No model files are included. The [repository license](LICENSE) covers these tools and submissions, not third-party weights.

## Submit one recipe

Use Node.js 22 or later. No install, network or GPU is needed to build. Copy e.g. [the small-batch preset set](recipes/localinfer/gguf-compact.json) or extract one object from the `recipes` array of a reviewed LocalInfer export. Create **one regular UTF-8 JSON file without BOM** at `recipes/<owner>/<slug>.json` (≤16 KiB). Example for `recipes/river/chat.json`:

```json
{
  "id": "river/chat",
  "version": "1.0.0",
  "title": "Short chats",
  "backendId": "llamacpp",
  "format": "gguf",
  "presets": [
    { "id": "local", "title": "Local settings", "options": {} },
    { "id": "small", "title": "4K pool", "options": { "ctx-size": 4096, "parallel": 1 } }
  ]
}
```

- The recipe ID must match the relative filename without `.json`. Each ID segment is 1–64 lowercase ASCII letters, digits or single internal hyphens. Use stable preset IDs (one segment). Use short public titles starting with a letter or number (up to 100 UTF-16 units). No links or commands. All changes, including renaming a preset title or reordering presets, require a higher numeric `X.Y.Z` version (each part 0–999999, no leading zeros). Do not delete, rename or reuse published IDs. Ask maintainers to handle withdrawals; removing a source does not reset its version history.
- Omit `match` for all weights of that format, or specify any of `repo` (Hugging Face `owner/name`), `revision` (40 lowercase hex, requires `repo`), `filename` (safe ASCII basename ending in `.gguf` or `.basalt` as appropriate), `sha256` (64 lowercase hex), `architecture` (e.g. `qwen2`). Every declared field must match. Only pin a downloadable weight when its repository, full commit, filename and digest can be checked against the public source. Never invent identifiers.
- `architecture` is GGUF-only. For numbered GGUF shards, specify the first filename (at most 1024 parts). A single-file `sha256` is not a valid digest of a numbered set.
- Supply 1–16 presets with unique IDs. No extra fields, strings as option values, secrets, local IDs, paths, environment variables, endpoints, scripts, hooks or raw arguments. No duplicate JSON members. `[min, max]` below are inclusive; only `temp` and `top-p` accept fractions. The [validator](lib/recipe-schema.js) is authoritative.

| Backend / format | Public option ranges |
| --- | --- |
| `llamacpp` / `gguf` | `ctx-size` 128–1048576, `parallel` 1–8, `n-gpu-layers` 0–999, `threads` 1–20, `batch-size` 128–32768, `ubatch-size` 128–16384, `n-predict` 1–1048576, `top-k` 0–65536, `temp` 0–2, `top-p` 0–1 |
| `basalt` / `basalt` | `max-context` 128–1048576, `max-running` 1–8 |

```sh
node --test test/catalog.test.mjs test/submission.test.mjs
node scripts/build.mjs
node scripts/build.mjs --check
```

Open a pull request **with only your recipe JSON**. Do not stage the generated index. Explain the intended use, the public model and license if applicable, and what you actually checked, distinguishing metadata, dry runs and measured results. Never submit credentials, private names, machine details, logs or model binaries. A normal contribution never needs code or workflow changes.

## Maintainers

[Recipe directory](https://github.com/Yuanhang2024/dsh-localinfer-recipes/actions/workflows/catalog.yml) automatically checks the PR file scope, fields, versions and candidate build. **Passing does not merge or publish.** Review namespace ownership, the diff, data rights, resource implications and upstream pins independently. In a trusted checkout use `node scripts/build.mjs --base /path/to/previous-index.json` in place of the build step to compare against the published index. Do not run scripts from a contributor's fork. See the [maintainer checklist](CONTRIBUTING.md#maintainers).

**Before release**, run the three commands above on the merged branch, review and commit the refreshed `index.json` yourself. Until then subscribers still see the preceding committed catalog. The build is deterministic, rejects links, and enforces 1–128 recipes and a 512 KiB index limit. For a joint release run `node scripts/check-plugin.mjs /path/to/dsh-localinfer` to compare the validator byte for byte and verify matching bundled examples. Keep changes to this protocol coordinated with LocalInfer.

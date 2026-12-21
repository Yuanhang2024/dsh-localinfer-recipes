# Upstream credits and evidence · 上游署名与证据

**Checked 2026-12-20 · Metadata only.** Yuanhang2024 maintains these four LocalInfer records. `upstream.author` identifies the GitHub repository owner, not the sole creator of the software or models. None of the records is claimed by an upstream author. Listing a project does not imply a partnership, approval or endorsement by either side.

**2026-12-20 核对，仅限元数据。** 这四条 LocalInfer 记录由 Yuanhang2024 维护。`upstream.author` 标明 GitHub 仓库所有者，并不代表其独立创作了软件或模型。没有条目经上游作者认领，收录不表示双方存在合作、授权背书或推荐关系。

We checked public commits, documentation, licenses, notices and model metadata. We did **not** download weights, run upstream code, test inference or reproduce benchmarks. `version` tracks the record, not a software release. L3 describes a runtime and L4 a cluster, not a quality score. The catalog cannot install or start anything.

核对范围为公开提交、文档、许可、声明及模型元数据。**未下载权重、执行上游代码、测试推理或复现跑分。** `version` 是条目版本，不是软件版本。L3 表示运行时，L4 表示集群，不是质量评级。目录本身不能安装或启动任何项目。

## Mia's AI Lab · DeepSeek V4.1 Flash 1214 · 2 × DGX Spark

[LocalInfer L4](curated/localinfer/mia-deepseek-v41-flash-1214.json) · [MiaAI-Lab / v1.5.1][tp2-tag] · [TP2][tp2] · [Apache-2.0][tp2-license] · [NOTICE][tp2-notice] · [Credits / 贡献者][tp2-credits]

This is the **only** `curated` entry with an adapter. The [EXL3 checkpoint][tp2-model] ([MIT][tp2-mit]) is Mia-AiLab's quantization of DeepSeek's model. The [upstream default][tp2-default] names the checkpoint; the exact weight revision comes from LocalInfer's built-in template. `mia-tensorfold-tp2` only identifies a candidate for an exact match to that trusted local template. No other build inherits that match.

这是**唯一**带适配标识的 `curated` 条目。Mia-AiLab 将 DeepSeek 的模型量化为 EXL3。上游列出了默认权重仓库，具体权重修订号取自 LocalInfer 内置模板。`mia-tensorfold-tp2` 仅用于与本地受信模板精确匹配，不适用于其他构建。

## JRB AI · Ripple-65B Preview · 1 × DGX Spark

[LocalInfer L3](curated/localinfer/jrb-ripple-65b-single-spark.json) · [jrb-ai / recipe & engine][jrb] · [Apache-2.0][jrb-license] · [Credits / 贡献者][jrb-credits]

**Indexed only.** JRB's `f0c3ba95e` resolves to [jrb-ai/tensorfold-ripple][jrb-engine], **not** the TensorFold base used by Mia. The [two published revisions][jrb-pins] are Ricursive AI's [NVFP4 target][ripple] ([Apache-2.0][ripple-license]) and [BF16 DFlash2 drafter][ripple-draft] ([Apache-2.0][ripple-draft-license]). The recipe has no root NOTICE at this commit. The fork has its own [license][jrb-engine-license] and [NOTICE][jrb-engine-notice].

**仅索引。** JRB 文档中的 `f0c3ba95e` 对应 jrb-ai 的 TensorFold 分支，**不是** Mia 使用的引擎基线。两份修订号均来自 JRB 的说明，分别对应 Ricursive AI 的 NVFP4 主模型及 BF16 DFlash2 草稿模型。该提交的配方根目录没有 NOTICE；引擎分支有独立许可和 NOTICE。

## Mia's AI Lab · DeepSeek V4.1 Flash 1214 · 1 × DGX Spark

[LocalInfer L3](curated/localinfer/mia-deepseek-v41-flash-1214-single-spark.json) · [MiaAI-Lab / TP1][tp1] · [Apache-2.0][tp1-license] · [NOTICE][tp1-notice] · [Credits / 贡献者][tp1-credits]

**Indexed only.** The [default][tp1-default] uses a separate Mia-AiLab [EXL3 checkpoint][tp1-model] ([MIT][tp1-mit]) and [host memory prerequisites][tp1-host]. Both DeepSeek recipes patch [Ash Hart and contributors' TensorFold][tf] ([Apache-2.0][tf-license] · [NOTICE][tf-notice]). The same base commit does not make the patch sets, weights or host configurations interchangeable.

**仅索引。** 单机使用 Mia-AiLab 另一份 EXL3 量化权重，有独立的主机内存要求。两份 DeepSeek 配方都对 Ash Hart 及贡献者开发的 TensorFold 做了修改。底层提交相同，不代表补丁、权重或主机配置可以互换。

## Mia's AI Lab · Qwen4-35B-A3B FP8 · 1 × DGX Spark

[LocalInfer L3](curated/localinfer/mia-qwen4-35b-fp8-single-spark.json) · [MiaAI-Lab / TensorFold][qwen] · [Apache-2.0][qwen-license] · [NOTICE][qwen-notice] · [Credits / 贡献者][qwen-credits]

**Indexed only.** The default pairs the Qwen team's [FP8 model][qwen-model] ([Apache-2.0][qwen-model-license]) with [RadixArk's DFlash2][qwen-pair] [BF16 drafter][qwen-draft] ([Apache-2.0][qwen-draft-license]). This project includes a modified [TensorFold tree][qwen-engine] ([license][qwen-engine-license] · [NOTICE][qwen-engine-notice]). We did not infer a separate engine commit from the recipe commit.

**仅索引。** 默认组合为 Qwen 团队的 FP8 主模型和 RadixArk 的 BF16 DFlash2 草稿模型。项目内含修改过的 TensorFold 源码，具有独立许可和 NOTICE；未把配方提交号当作独立引擎提交号。

## Scope of the links · 资料与许可范围

- For Mia's **single-host** entries, the upstream documentation names the repositories; LocalInfer records the public weight revisions checked on the date above, not revisions claimed as tested by Mia. Format labels describe a checkpoint, not every tensor. The lists are not complete dependency manifests: for example, the DeepSeek recipes also refer to separate Engram data. Check the original prerequisites and terms before use.
- Mia **单机**条目的权重仓库来自上游说明，修订号是 LocalInfer 在核对日查阅的公开快照，并非声称 Mia 测试过这些修订。格式描述的是检查点，不代表所有张量。列表并非完整依赖清单，例如 DeepSeek 配方还涉及单独的 Engram 数据。使用前请确认上游要求和各项条款。
- This repository's [MIT license](LICENSE) covers our original metadata and documentation, not any linked third-party material. No upstream scripts, patches, images or weights are included in these records. If you redistribute upstream material, follow each applicable license: keep required copyright, permission and attribution notices, include the licenses and mark changes where required. These links do not substitute for any required copy of a license or NOTICE.
- 本仓库的 [MIT 许可](LICENSE) 适用于原创元数据与文档，不覆盖链接指向的第三方材料。条目不含上游脚本、补丁、镜像或权重。如需再分发上游材料，请分别遵守适用许可，按要求保留版权、许可和署名声明，附上许可证并标明修改。此处链接不能替代须随材料分发的许可或 NOTICE 副本。

[tp2-tag]: https://api.github.com/repos/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-2x-DGX-Sparks/git/tags/1d5b91309d63c4846836d6722f5b43534a2ff531
[tp2]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-2x-DGX-Sparks/blob/0e04751f7cb69b62b1b5397820b3b281bea642be/README.md?plain=1#L14-L17
[tp2-license]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-2x-DGX-Sparks/blob/0e04751f7cb69b62b1b5397820b3b281bea642be/LICENSE
[tp2-notice]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-2x-DGX-Sparks/blob/0e04751f7cb69b62b1b5397820b3b281bea642be/NOTICE
[tp2-credits]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-2x-DGX-Sparks/blob/0e04751f7cb69b62b1b5397820b3b281bea642be/CREDITS.md
[tp2-default]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-2x-DGX-Sparks/blob/0e04751f7cb69b62b1b5397820b3b281bea642be/README.md?plain=1#L121
[tp2-model]: https://huggingface.co/Mia-AiLab/DeepSeek-V4.1-Flash-1214-EXL3-v3-2.9bpw/blob/d6b31baf100cc5952ca854a1111f7bbf0bf7545f/config.json#L13
[tp2-mit]: https://huggingface.co/Mia-AiLab/DeepSeek-V4.1-Flash-1214-EXL3-v3-2.9bpw/blob/d6b31baf100cc5952ca854a1111f7bbf0bf7545f/LICENSE
[jrb]: https://github.com/jrb-ai/ripple-65b-single-spark/blob/7629635aca725e9624f6807ee89a06724afbb8e7/README.md?plain=1#L1-L16
[jrb-license]: https://github.com/jrb-ai/ripple-65b-single-spark/blob/7629635aca725e9624f6807ee89a06724afbb8e7/LICENSE
[jrb-credits]: https://github.com/jrb-ai/ripple-65b-single-spark/blob/7629635aca725e9624f6807ee89a06724afbb8e7/README.md?plain=1#L109-L118
[jrb-engine]: https://github.com/jrb-ai/tensorfold-ripple/tree/f0c3ba95eb9a462b26733aa8269a611641672ddd
[jrb-engine-license]: https://github.com/jrb-ai/tensorfold-ripple/blob/f0c3ba95eb9a462b26733aa8269a611641672ddd/LICENSE
[jrb-engine-notice]: https://github.com/jrb-ai/tensorfold-ripple/blob/f0c3ba95eb9a462b26733aa8269a611641672ddd/NOTICE
[jrb-pins]: https://github.com/jrb-ai/ripple-65b-single-spark/blob/7629635aca725e9624f6807ee89a06724afbb8e7/README.md?plain=1#L54-L65
[ripple]: https://huggingface.co/ricursiveAI/Ripple-65B-Preview-NVFP4/blob/99eea4477a001a41b86914e41feb4b2ed86105e5/config.json#L307
[ripple-license]: https://huggingface.co/ricursiveAI/Ripple-65B-Preview-NVFP4/blob/99eea4477a001a41b86914e41feb4b2ed86105e5/LICENSE
[ripple-draft]: https://huggingface.co/ricursiveAI/Ripple-65B-Preview-DFlash2/blob/35609b3be3dd08a822b3ba1257c1ea5dd6f87632/config.json#L24
[ripple-draft-license]: https://huggingface.co/ricursiveAI/Ripple-65B-Preview-DFlash2/blob/35609b3be3dd08a822b3ba1257c1ea5dd6f87632/LICENSE
[tp1]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-One-DGX-Spark/blob/b08c3201e943558f85cfce5b90d933b53051b542/README.md?plain=1#L14
[tp1-license]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-One-DGX-Spark/blob/b08c3201e943558f85cfce5b90d933b53051b542/LICENSE
[tp1-notice]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-One-DGX-Spark/blob/b08c3201e943558f85cfce5b90d933b53051b542/NOTICE
[tp1-credits]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-One-DGX-Spark/blob/b08c3201e943558f85cfce5b90d933b53051b542/CREDITS.md
[tp1-default]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-One-DGX-Spark/blob/b08c3201e943558f85cfce5b90d933b53051b542/README.md?plain=1#L294
[tp1-host]: https://github.com/MiaAI-Lab/DeepSeek-V4.1-Flash-1214-One-DGX-Spark/blob/b08c3201e943558f85cfce5b90d933b53051b542/README.md?plain=1#L73-L82
[tp1-model]: https://huggingface.co/Mia-AiLab/DeepSeek-V4.1-Flash-1214-One-DGX-Spark/blob/79cfc0c795b7a4035e0ea4f74bc79d8fd47cb7a0/config.json#L13
[tp1-mit]: https://huggingface.co/Mia-AiLab/DeepSeek-V4.1-Flash-1214-One-DGX-Spark/blob/79cfc0c795b7a4035e0ea4f74bc79d8fd47cb7a0/LICENSE
[tf]: https://github.com/ashhart/TensorFold/tree/83b5b7f186570f74066f31454b43f499d54a8628
[tf-license]: https://github.com/ashhart/TensorFold/blob/83b5b7f186570f74066f31454b43f499d54a8628/LICENSE
[tf-notice]: https://github.com/ashhart/TensorFold/blob/83b5b7f186570f74066f31454b43f499d54a8628/NOTICE
[qwen]: https://github.com/MiaAI-Lab/Qwen4-35B-FP8-DGX-Spark/blob/9d5ad0d9143afea23876a37e557eddc2b4670fc4/README.md?plain=1#L20-L37
[qwen-license]: https://github.com/MiaAI-Lab/Qwen4-35B-FP8-DGX-Spark/blob/9d5ad0d9143afea23876a37e557eddc2b4670fc4/LICENSE
[qwen-notice]: https://github.com/MiaAI-Lab/Qwen4-35B-FP8-DGX-Spark/blob/9d5ad0d9143afea23876a37e557eddc2b4670fc4/NOTICE
[qwen-credits]: https://github.com/MiaAI-Lab/Qwen4-35B-FP8-DGX-Spark/blob/9d5ad0d9143afea23876a37e557eddc2b4670fc4/README.md?plain=1#L239-L250
[qwen-model]: https://huggingface.co/Qwen/Qwen4-35B-A3B-FP8/blob/96ea0a8503cae69ab63ba4710bce595e50d2998e/config.json#L147
[qwen-model-license]: https://huggingface.co/Qwen/Qwen4-35B-A3B-FP8/blob/96ea0a8503cae69ab63ba4710bce595e50d2998e/LICENSE
[qwen-pair]: https://github.com/MiaAI-Lab/Qwen4-35B-FP8-DGX-Spark/blob/9d5ad0d9143afea23876a37e557eddc2b4670fc4/README.md?plain=1#L185
[qwen-draft]: https://huggingface.co/RadixArk/Qwen4-35B-A3B-Dflash2/blob/162f0a55c9d0649a91eaf7d4514df15f6c5c95c8/config.json#L79
[qwen-draft-license]: https://huggingface.co/RadixArk/Qwen4-35B-A3B-Dflash2/blob/162f0a55c9d0649a91eaf7d4514df15f6c5c95c8/LICENSE
[qwen-engine]: https://github.com/MiaAI-Lab/Qwen4-35B-FP8-DGX-Spark/tree/9d5ad0d9143afea23876a37e557eddc2b4670fc4/TensorFold
[qwen-engine-license]: https://github.com/MiaAI-Lab/Qwen4-35B-FP8-DGX-Spark/blob/9d5ad0d9143afea23876a37e557eddc2b4670fc4/TensorFold/LICENSE
[qwen-engine-notice]: https://github.com/MiaAI-Lab/Qwen4-35B-FP8-DGX-Spark/blob/9d5ad0d9143afea23876a37e557eddc2b4670fc4/TensorFold/NOTICE

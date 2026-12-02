# Stray 个人网站

网站入口：[stray-flz.github.io](https://stray-flz.github.io/)。GitHub Pages 从 `main` 根目录发布。

- [`stray-articles/`](stray-articles/) 是文章站、工具页和视频服务的源码。原文章网址继续使用这个路径。
- [`stray-vocabulary-site/`](stray-vocabulary-site/) 是公开背词站的静态发布文件。背词应用的开发源码位于私有仓库 [`vocabulary`](https://github.com/STRAY-FLZ/vocabulary)；更新发布版时，只同步经构建验证的公开产物。
- [`circuit-equivalence-lab/`](circuit-equivalence-lab/) 保留旧电路实验室网址，并跳转到 [`/circuitlab/`](https://stray-flz.github.io/circuitlab/)。实验室源码和发布由独立仓库 [`circuitlab`](https://github.com/STRAY-FLZ/circuitlab) 维护。

原 `stray-articles` 与 `stray-vocabulary-site` 仓库已归档。文章站与背词站原路径由本仓库发布。视频下载工具仍使用现有 Render API。若要从整合后的仓库重新部署该服务，Render 构建源需指向本仓库，服务代码位于 `stray-articles/services/video-downloader/`。

# 把「全媒雷达」上架到插件市场

你在 DSH 侧栏看到的 **「插件市场」** 是第三方插件 `dshmarket`。它没有「上传压缩包」的后台：市场里的列表来自精选目录 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)。**上架 = 给 awesome-dsh-plugin 提一个只加一个 YAML 文件的 PR**。合并后，`awesome-dsh-plugin.com` 和 `dshmarket` 会自动收录（通常一天内）；同一份目录也是 DSH 自带 Discover 的 format 1 索引，在 Discover 添加该索引源后也能搜到。

> 官方说明：[awesome-dsh-plugin 贡献指南](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md) · [dshmarket README「提交你的插件」](https://github.com/dsh-market/dsh-market)。
> DSH 自己**没有官方插件索引**；它只展示用户添加的索引源。想用 DSH 自带 Discover，可在「插件 → 实验性 → 自定义插件索引」里启用后添加索引源。

## 本仓库的现状

- 已有 `dsh.bundle`（`cordis.patch.yml`）和 `dsh.client`，是真正可安装、已跑通的插件。
- 已有 README、`icon.png`（256×256 位图）、7 张界面截图和 `screenshots.json`。
- 已有 `license: MIT` 和 `LICENSE`。
- 已有公开 GitHub 仓库：<https://github.com/chenwei2027/dsh-gzh-radar>（2026-12-25 建立），仓库年龄在 2026-12-26 后满足收录要求。
- 2026-12-29 已向 `awesome-dsh-plugin` 提交收录 PR：[awesome-dsh-plugin#28007](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/28007)。当前等待维护者批准运行自动检查并审核；**合并后**才会出现在插件市场，届时刷新插件市场或重启 DSH 即可搜到。
- 2026-12-29 已把 7 张截图中的侧栏工作区和本地路径打码，并用无历史的新提交重传（`v0.2.0` 标签已重指向）；旧截图不再被 `main` / tag 引用。
- **还没做**：npm 发布。
- 本机未安装 git，本地目录不是 Git 仓库；日常更新可用 GitHub 网页、GitHub API，或安装 git / GitHub CLI 后推送。

## 1. 建公开 GitHub 仓库

1. 已建公开仓库 `chenwei2027/dsh-gzh-radar` 并推送本目录。
2. 已在 `package.json` 补上 `repository` / `homepage` / `bugs`：
   ```json
   "repository": { "type": "git", "url": "git+https://github.com/chenwei2027/dsh-gzh-radar.git" },
   "homepage": "https://github.com/chenwei2027/dsh-gzh-radar#readme"
   ```
3. 给仓库加 `dsh-plugin` topic（如尚未添加）。
4. 仓库创建要**满 1 天**后投稿才过自动检查；本仓库建于 2026-12-25，最早 2026-12-26 可提交。

## 2. 可选但推荐：发布 npm 包

不发布 npm 也能上架，朋友也能从 GitHub 安装；发布 npm 后安装更快、可显示下载量，市场会优先用 npm 来源。

1. 把 `package.json` 的 `"private": true` 删除（或改成 `false`）。
2. `npm login` 后执行 `npm publish --access public`。
3. 包名 `dsh-gzh-radar` 当前在 npm 未被占用（2026-12-25 查询为 404）；若发布前被占用就改一个名字并同步改 `package.json`。
4. 发布后确认 `https://registry.npmjs.org/dsh-gzh-radar` 的 `dist-tags.latest` 等于你发布的版本，且 `dist.tarball` 能下载。新包刚发时可能短暂不可安装；24 小时内装指定版本要写 `@版本号`。
5. 市场通过 `package.json` 的 `repository` 字段把 npm 包和 GitHub 仓库关联起来，不需要在 YAML 里写 npm 字段。

## 3. 提交收录 PR（已于 2026-12-29 提交）

已提交：<https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/28007>（只新增 `data/plugins/chenwei2027__dsh-gzh-radar.yml`，改动 1 个文件）。维护者批准工作流后自动检查才会运行，合并前耐心等待即可。步骤如下，供以后更新条目时参考：

1. Fork [awesome-dsh-plugin/awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)。
2. 在 `data/plugins/` 新增一个文件，文件名必须是 `chenwei2027__dsh-gzh-radar.yml`。内容直接使用 [`awesome-dsh-plugin-entry.example.yml`](awesome-dsh-plugin-entry.example.yml)。
3. **不要手工改 README**：两个 README 由脚本根据 `data/plugins/` 生成。
4. 提 PR。自动检查会核对：文件名、repo 地址、分类、英文简介、`dsh.bundle`、仓库年龄等。通过后由维护者人工阅读代码与描述，合并后即上架。
5. 描述必须准确、不夸张；不要加营销词。`category` 可选 `workflow`（内容生产工作流）或 `ui`，以维护者最终归类为准。

## 4. 朋友怎么用

上架后：在「插件市场」搜索「全媒雷达」或 `dsh-gzh-radar` 一键安装。

还没上架也可以直接装：

```sh
dsh plugin add github:chenwei2027/dsh-gzh-radar#<commit>
```

如果发了 npm：

```sh
dsh plugin add dsh-gzh-radar
```

## 5. 不想公开上架？

- 直接把 GitHub 仓库地址发给朋友，用上面的 `github:` 命令安装。
- 或者做一个自己的 format 1 索引 JSON，放到 GitHub Pages/静态主机，朋友在 DSH「插件 → 发现 → 索引源」添加（需要开启「自定义插件索引」实验功能）。这样适合固定的朋友群/团队，无需经过精选目录审核。

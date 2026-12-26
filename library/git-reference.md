---
id: git-reference
title: "Git 使用指南与大厂协作规范"
date: 2026-12-26
category: 技术
tags: [Git, AIGC, 未审查]
summary: "从修复站内搜索的一个小问题开始，练习分支、提交、评审和回滚，对照腾讯、阿里云、Google、微软与 GitHub 的公开实践。"
---

> **AIGC 提醒｜未审查**：本文由 AI 生成，未经人工审查。

假设你在做一个博客。读者在搜索框里敲了三个空格，结果页却列出了所有文章。你改了搜索逻辑，顺手又调了导航栏颜色。临近上线，同伴说：「搜索修复今天发，配色下周再看。」

两处改动在同一个文件里。怎么只提交其中一处？如果搜索修复上线后出了问题，怎么撤回它，同时保留后来合入的文章？

可以先在空目录里跟着做一遍。赶时间的话，直接查 [[#撤销与找回]]、[[#大厂公开规范怎么用]] 或 [[#可以放进仓库的协作约定]]。

## 先看改动存在哪里

Git 记录的是一系列项目快照。一次普通的 `git commit` 会把**暂存区里的版本**记为新提交。理解这一点，就能解释为什么刚改完的文件有时没进提交。

| 想知道什么 | 命令 | 比较对象 |
| --- | --- | --- |
| 我在哪个分支，哪些文件变了？ | `git status -sb` | 分支和文件状态 |
| 还有什么没暂存？ | `git diff` | 工作区与暂存区 |
| 现在提交会包含什么？ | `git diff --staged` | 暂存区与当前提交 |
| 相对上次提交一共改了什么？ | `git diff HEAD` | 工作区与当前提交 |
| 最近提交了什么？ | `git log -5 --oneline --decorate` | 当前分支可达的最近五条提交 |

这里的 `HEAD` 通常指向当前分支的最新提交。要看作者和具体改动，可以用 `git log -p -- search.js`。新建但尚未跟踪的文件会在状态中显示为 `??`，普通 [git diff](https://git-scm.com/docs/git-diff) 看不到它的内容。

试着读一下这段 [Git 短格式状态](https://git-scm.com/docs/git-status#_short_format)。

```text
## fix/42-blank-search
MM search.js
 M style.css
?? notes.txt
```

在没有冲突时，左列表示已暂存的变化，右列表示尚未暂存的变化。`MM` 说明你暂存过 `search.js`，随后又改了它。此时直接提交，Git 只会收录暂存时的版本。想把新改动一起交上去，就需要再次执行 `git add`。

## 十分钟做一次本地练习

### 建立可以重现问题的起点

下面用 Git 2.28 或更高版本和 Node.js 18 或更高版本，在一个新的练习目录里操作。不需要 GitHub 账号。命令可以在 PowerShell 或 Git Bash 里逐行执行。

```sh
git --version
node --version
mkdir git-search-lab
cd git-search-lab
git init -b main
git config user.name "Git Learner"
git config user.email "learner@example.com"
```

这两项配置只对当前仓库生效。正式项目里换成你希望公开的署名和邮箱。若要参与已有项目，通常从 `git clone 仓库地址` 开始，进入克隆出的目录后不用再运行 `git init`。

新建 `search.js`，把下面的代码存进去。这里约定，没有有效关键词时，搜索建议区应该留空。

```js
function search(titles, input) {
  const query = input.trim();
  return titles.filter(title => title.includes(query));
}

module.exports = search;
```

先保存原始版本，再开修复分支。分支是指向提交的可移动指针，在新分支提交时，原来的 `main` 仍停在起点。

```sh
git add search.js
git commit -m "feat(search): 按标题查找文章"
git switch -c fix/42-blank-search
```

### 先让测试失败

新建 `search.test.js`。第二个断言很重要，否则一个无条件返回空数组的错误实现也能通过测试。

```js
const assert = require('node:assert/strict');
const search = require('./search');
const titles = ['Git 入门', 'CSS 布局'];

assert.deepEqual(search(titles, '   '), []);
assert.deepEqual(search(titles, ' Git '), ['Git 入门']);
assert.deepEqual(search(titles, 'Rust'), []);
console.log('3 tests passed');
```

运行 `node search.test.js`。第一个断言会失败，因为三个空格经过 `trim()` 变成空字符串，而任意标题的 `includes('')` 都为真。在 `const query = input.trim();` 后补一行。

```js
if (!query) return [];
```

再运行以下命令。看到 `3 tests passed` 后检查差异，确认修复和测试都在里面。

```sh
node search.test.js
git diff -- search.js
git add search.js search.test.js
git diff --staged
git diff --staged --check
git commit -m "fix(search): 空白关键词不再返回全部文章"
git status -sb
```

`--check` 会检查引入的空白错误和冲突标记，逻辑是否正确仍要靠测试判断。提交后如果状态只剩分支名，说明工作区和暂存区都干净了。

### 一个文件里混了两件事怎么办

回到开头的情形。假设真实项目把导航配色和搜索逻辑都写在 `app.js`，还没有暂存任何一处改动。这时用 [git add 的交互模式](https://git-scm.com/docs/git-add#_interactive_mode) 逐块选择。

```sh
git add -p -- app.js
git diff --staged
git diff
```

看到搜索修复按 `y`，看到配色按 `n`。两处挤在一起时，按 `s` 尝试拆分。拆不开就按 `q` 退出，先把配色改动另存，再整理文件。选错了可以用 `git restore --staged -- app.js` 取消这个文件的暂存，工作区内容会保留。

**容易漏掉的细节**是测试运行在工作区里，可能顺带用上了没暂存的代码。只提交一部分时，可以在提交后用[独立工作树](https://git-scm.com/docs/git-worktree)复测。下面仍以包含 `search.test.js` 的练习仓库为例，目录名应当尚未使用。

```sh
git worktree add --detach ../search-check HEAD
node ../search-check/search.test.js
git worktree remove ../search-check
```

如果项目需要安装依赖，在新工作树中按项目说明操作。不要强行清理里面尚未保存的修改。

### 在本地合并并验证

练习仓库里只有你一个人，主分支也没有其他提交。可以直接让 `main` 前进到修复分支所在的位置。真实团队若要求评审，跳过这组命令，走下一节的流程。

```sh
git switch main
git merge --ff-only fix/42-blank-search
node search.test.js
git log --oneline --graph --decorate -5
git branch -d fix/42-blank-search
```

此时能看到两条提交。删除的是已经合并的分支名，修复仍在 `main` 的历史里。如果两条分支已经分叉，`--ff-only` 会拒绝合并，留给你检查原因。

## 从远端仓库到合并请求

下面切换到多人维护的项目。假设仓库已克隆，远端叫 `origin`，默认分支叫 `main`，你有推送个人分支的权限。实际操作前看一下项目的 `CONTRIBUTING.md`，有些仓库要求从 `develop` 建分支。

### 同步主分支

```sh
git status -sb
git remote -v
git switch main
git pull --ff-only origin main
git switch -c fix/42-blank-search
```

工作区有未完成的改动时先保存它们。`git fetch origin` 更新本地记录的远端分支，例如 `origin/main`，不会把它合进当前分支。[git pull](https://git-scm.com/docs/git-pull) 会先获取，再尝试整合到**当前分支**。这就是先切回 `main` 的原因。

### 推送前先读一遍自己的 PR

完成修改、测试和提交后，在修复分支上执行下面的命令。前两条检查项目最新状态和你新增的提交，第三条从共同祖先开始展示本次变更。

```sh
git fetch origin
git log --oneline origin/main..HEAD
git diff origin/main...HEAD
git push -u origin fix/42-blank-search
```

`-u` 建立跟踪关系，后续在同一分支上通常可以直接 `git push`。到托管平台发起 Pull Request（PR，合并请求），源分支选修复分支，目标分支选 `main`。GitLab 通常称它为 Merge Request（MR）。

评审者要能复现问题、验证结果，也要知道改动边界。下面是一份可复制的示例，实际提交时只填写做过的验证。

```text
标题：fix(search): 空白关键词不再返回全部文章
关联：#42
复现：搜索框输入三个空格，建议区列出所有标题。
原因：去掉首尾空格后，空字符串匹配任意标题。
改动：关键词为空时直接返回空列表，未修改导航配色。
验证：node search.test.js，修复前首例失败，修复后三例通过。
待验：手机上清空输入框，确认建议区收起且首页列表正常。
回退：撤销本次修复，重新部署并复查正常关键词搜索。
```

### 选哪一种合并方式

| 方式 | 主分支会留下什么 | 适合的情况 |
| --- | --- | --- |
| Merge commit | 分支提交和一个合并节点 | 需要保留分支结构和集成边界 |
| Squash merge | 将整组改动收成一个新提交 | 一个 PR 解决一个问题，中间有多次试改 |
| Rebase and merge | 依次重放各提交，历史呈线性 | 每个提交都能单独审阅和验证 |

合并后切回 `main` 并更新。使用 Squash 时，原分支的提交与主分支的新提交编号不同，`git branch -d` 可能拒绝删除。先核对 PR 已合并、主分支有修复、原分支没有额外工作，再决定是否清理。

## 冲突与推送被拒

假设同伴刚让搜索忽略大小写，而你修复了空白输入。双方都改了同几行。在干净的修复分支上合并最新主线，可以保留已推送的分支历史。

```sh
git fetch origin
git merge origin/main
```

如果 Git 报告冲突，先用 `git status` 找到文件。以这次 merge 为例，标记上半段来自当前分支，下半段来自合入的主线。

```text
  <<<<<<< HEAD
    const query = input.trim();
    if (!query) return [];
    return titles.filter(title => title.includes(query));
  =======
    const query = input.trim().toLowerCase();
    return titles.filter(title => title.toLowerCase().includes(query));
  >>>>>>> origin/main
```

直接选任意一边都会丢掉一个需求。把整个冲突区替换为下列代码，在测试文件里补上 `assert.deepEqual(search(titles, 'git'), ['Git 入门']);`，并相应更新测试计数。

```js
  const query = input.trim().toLowerCase();
  if (!query) return [];
  return titles.filter(title => title.toLowerCase().includes(query));
```

下面这组命令只在刚才的合并因冲突暂停时执行。检查所有冲突均已解决后再继续。

```sh
node search.test.js
git add search.js search.test.js
git diff --staged --check
git status
git merge --continue
git push
```

如果想放弃本次合并，用 [git merge --abort](https://git-scm.com/docs/git-merge)。如果正在执行的是 [git rebase](https://git-scm.com/docs/git-rebase)，解决并暂存后用 `git rebase --continue`，放弃则用 `git rebase --abort`。变基会重放提交，可能改变提交编号，优先用于只有自己使用的分支。

**推送被拒时**，先读报错。若提示 `non-fast-forward`，执行 `git fetch origin` 和 `git log --left-right --oneline HEAD...origin/fix/42-blank-search`。左侧是本地独有提交，右侧是远端独有提交。有人向同一分支推送过时，先整合对方的工作。若提示受保护分支，则按仓库要求提 PR。两种情况都不该用强推碰碰运气。

## 撤销与找回

先问两个问题：改动有没有提交？别人有没有基于它继续工作？越多人共享的历史，越适合用新提交记录撤销过程。

| 当前情况 | 操作 | 结果与风险 |
| --- | --- | --- |
| 只想取消暂存 | `git restore --staged -- search.js` | 保留工作区修改 |
| 确定不要未暂存的修改 | `git restore -- search.js` | 用暂存区版本覆盖工作区，未保存内容可能丢失 |
| 本地最后一次提交漏了文件 | 先暂存遗漏文件，再 `git commit --amend --no-edit` | 生成替代提交，编号改变 |
| 临时切换任务 | `git stash push -u -m "搜索改到一半"` | 连同未跟踪文件一起暂存到贮藏区，不含忽略文件 |
| 找回贮藏内容 | `git stash list` 后执行 `git stash apply "stash@{0}"` | 应用最新一条并保留记录，确认无误再清理 |
| 已共享的普通提交有误 | `git revert 提交编号` | 新增一条反向提交，保留原历史 |

### 已上线的修复怎么撤回

假设搜索修复通过 Squash 合入，接着又发布了两篇文章。此时 `HEAD` 指向最新文章，直接 `git revert HEAD` 会撤错。先定位**主分支上的修复提交**，再开回退分支。下面的 `abc1234` 是示例，需替换为查到的编号。

```sh
git switch main
git pull --ff-only origin main
git log --oneline -- search.js
git show abc1234
git switch -c revert/42-blank-search
git revert abc1234
git push -u origin revert/42-blank-search
```

发起回退 PR，检查后来的文章仍在、搜索行为符合回退预期。合并后核对部署记录和线上页面。**Git 撤销提交与线上版本回退是两步**，具体部署方式由项目决定。如果修复和测试一起撤掉了，旧测试文件可能也会消失，仍要在页面复测。

遇到有多个父提交的合并节点，先用 `git show --no-patch --pretty=raw 提交编号` 核对父节点。[git revert](https://git-scm.com/docs/git-revert) 的 `-m` 参数指定保留哪条主线。撤销合并还会影响以后重新合并同一分支，不能机械地套用 `-m 1`。

### 误删分支后先保留现场

用 [git reflog](https://git-scm.com/docs/git-reflog) 查看本地 HEAD 近期移动记录。找到切走前的候选提交，先看内容，再从它创建一个新分支。此处也要替换示例编号。

```sh
git reflog --date=local
git show abc1234
git branch rescue/search abc1234
```

reflog 有保留期限，只记录本地引用的变化。它无法保证找回从未提交、也没有贮藏过的文本。尤其在执行 [git restore](https://git-scm.com/docs/git-restore) 覆盖文件之前，先用 `git diff` 看清会失去什么。

## 大厂公开规范怎么用

同样是修复搜索框，为什么有的仓库要求从 `main` 开分支，有的要求从 `develop` 开始？关键在于团队把代码放在哪里集成、什么时候决定发哪些功能，以及谁负责检查变更。下面区分公司公开的工程实践、具体开源仓库的贡献规则和平台提供的工作流。它们的适用范围各不相同。

### 腾讯 TDesign：从哪里开分支

[腾讯 TDesign Vue Next 贡献指南](https://github.com/Tencent/tdesign-vue-next/blob/develop/CONTRIBUTING.md) 的「分支规范」要求新组件从 `develop` 开分支，例如 `feature/button`。如果同时在公共子仓库开发 UI，子仓库也要建立同名分支。项目还会用 `fix` 和 `feat` 类型的提交生成更新日志。

假设搜索框是多个框架共用的组件。修复涉及公共样式和 Vue 逻辑时，要先让公共仓库的变更合入，再让主仓库引用已经合入的版本。否则，评审者可能只拿到逻辑改动，复现不了你的页面效果。

### 阿里云云效：上线前能否撤下某个需求

[云效 Flow 的分支模式说明](https://help.aliyun.com/zh/yunxiao/use-cases/cloud-effect-flow-implements-branch-mode) 区分了单分支发布和多分支集成。对于集成后仍可能撤出需求的场景，可以使用动态的短期发布分支。需要持续展示最新集成状态时，也可以保留长期集成分支。

设想搜索修复和导航配色已经一起进入测试环境，发布前又决定暂缓配色。采用动态集成时，可以按本次选定的特性重新生成发布候选版本，再跑一遍测试。前提是搜索没有暗中依赖配色分支里的代码。这也是把两件事拆开的实际收益。

### Google：一次评审应该有多大

Google 的 [Small CLs](https://google.github.io/eng-practices/review/developer/small-cls.html) 把一次可独立理解的改动作为评审单位。CL 是 Change List，指送审的一组变更。新增或修改逻辑时，相关测试通常也应随变更送审。

对应到这次修复，把空白判断和回归测试放在同一个 PR，配色另开一个。判断是否拆得合适，可以问评审者能否单独验证这个 PR，以及撤销它时会不会带走另一项功能。按文件数量拆开实现和测试，反而会增加评审难度。

### 微软：主干继续开发时怎样修旧版本

[微软公开的 Release Flow](https://learn.microsoft.com/en-us/devops/develop/how-microsoft-develops-devops) 从可构建的主干创建短期主题分支，用 PR 完成检查和评审。需要发布时从主干切出发布分支。在文中描述的流程里，缺陷先在主干修复，再选择性地把修复移到需要它的发布分支。

例如 `main` 已经有新版首页，线上仍在维护 `release/1.4`。让旧版本只接收搜索修复，可以从发布分支开一个回移分支。以下假设当前工作区干净，`abc1234` 是主干上独立且不依赖新版首页的普通修复提交。

```sh
git fetch origin
git switch --no-track -c backport/42-search origin/release/1.4
git cherry-pick -x abc1234
git push -u origin backport/42-search
```

[git cherry-pick](https://git-scm.com/docs/git-cherry-pick) 把指定提交的改动应用到当前分支。这里的 `-x` 在无冲突时会把来源提交编号写入提交说明。接下来向 `release/1.4` 发 PR，并在旧版本上重新验证。主干已经通过的测试，不能替代旧版本兼容性检查。

### GitHub：小项目怎样保持流程简单

[GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow) 建议为互不相关的改动分别开分支，在分支上提交、推送，用 PR 讨论和评审，合并后清理分支。需要早些听取意见时，可以先开 Draft PR。

对只维护一套线上版本的博客，保留一个稳定的 `main` 通常就够了。想试配色就让它留在独立分支，搜索修复可以先合入。等项目真的要同时维护多个版本，再评估发布分支的维护成本。

## 可以放进仓库的协作约定

以下是一份适合多人维护、只部署一个线上版本的 Web 项目的建议稿。审批人数、分支前缀和合并方式都是团队可调整的选择。给已有项目贡献时，以目标仓库的规则为准。

### 分支与提交

1. 从最新 `main` 创建短期分支。功能用 `feat/编号-简述`，修复用 `fix/编号-简述`，文档用 `docs/简述`。没有工单时可以省略编号。
2. 一次提交表达一个可以说明理由的改动。逻辑变化附带回归测试，大范围格式化单独提交。
3. 主分支启用保护，禁止直接推送和强推。共享分支需要重写历史时先和协作者协调，日常优先追加修正提交。
4. 提交前检查暂存区。排除本地配置、密钥和临时文件。构建产物是否提交由部署方式决定，例如从仓库根目录发布静态站点时，可能需要同时提交源稿和生成的 HTML。

提交标题可采用 [Conventional Commits 1.0.0](https://www.conventionalcommits.org/zh-hans/v1.0.0/) 的格式。类型后可带括号标出影响范围，英文冒号后留一个空格。以下各行是独立的标题示例。

```text
feat(search): 支持按标签筛选文章
fix(search): 空白关键词不再返回全部文章
docs: 补充本地预览步骤
test(search): 覆盖全角空格输入
refactor(search): 提取关键词归一化函数
ci: 在合并前检查站内链接
feat(api)!: 搜索接口改为返回分页对象
```

`feat` 用于新功能，`fix` 用于缺陷修复。其他类型可以按项目需要约定。最后一行的 `!` 提醒调用方有破坏性变化。最好在正文或脚注里再写明迁移方法，例如 `BREAKING CHANGE: 原来直接遍历返回值，现在请遍历 result.items。`

### 评审、发布与回退

| 阶段 | 负责人 | 完成条件 |
| --- | --- | --- |
| 提交评审 | 作者 | 描述问题、改动边界、验证结果和回退方法。界面改动附前后截图 |
| 自动检查 | 持续集成（CI） | 构建、测试、静态检查通过。静态站点额外检查死链和搜索索引 |
| 人工评审 | 至少一名非作者 | 复核关键逻辑、边界输入和测试，阻塞意见已解决 |
| 合并 | 维护者 | 默认使用 Squash，检查最终标题和关联工单后合并 |
| 上线 | 发布人 | 记录部署的提交编号，在桌面和手机复测关键路径 |
| 发现回归 | 发布人和作者 | 确认影响，必要时先恢复已知可用版本，再提交修复或回退 PR |

### 提交前最后看什么

```sh
git status -sb
git diff
git diff --staged
git diff --staged --check
```

再看开头的例子。理想情况下，`git diff` 里只剩下推迟发布的配色，`git diff --staged` 里只有搜索修复和测试。等这两份差异都符合预期，再按下提交键。以后哪怕需要回退搜索功能，也能把配色和新文章原样留下。

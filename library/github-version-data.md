---
id: github-version-data
title: "GitHub 版本管理与数据管理：从一行改动到一份可复现的榜单"
date: 2026-12-26
category: 技术
tags: [GitHub, Git, 数据管理, AIGC, 未审查]
summary: "比赛结束后，B 队为什么多了 20 分？用一份 CSV 练习 Git 追溯、PR 协作、Actions 校验、LFS 存储、版本发布与备份恢复。"
---

> **AIGC 提醒｜未审查**：本文由 AI 生成，未经人工审查。

周五发出去的榜单上，A 队 150 分，B 队 140 分。周一打开同一个网址，B 队变成了 160 分，排到了第一。群里马上有人问，周五的奖状还算数吗？

先别覆盖周五的表格。要把这件事讲清楚，至少得找到三样东西：**当时发布的榜单、改变排名的那一行、允许改分的依据**。只找到最新的 `scores.csv`，一个问题也回答不了。

下面用两支虚构队伍、两道题做一次完整演练。可以只在本地做前半段，也可以新建一个练习仓库，把纠错、审核、自动检查和发布都走一遍。文末附有按用途查找 GitHub 功能的表格。菜单与权限会随套餐、仓库可见性和组织策略变化。

| 你现在想做什么 | 从这里开始 |
| --- | --- |
| 把第一份表存下来，推到 GitHub | [保存周五的现场](#heading-保存周五的现场) |
| 查出谁改过分数，怎样撤回 | [追查那二十分](#heading-追查那二十分) |
| 让队友看完证据再合并 | [让改分有据可查](#heading-让改分有据可查) |
| 保存大文件、原始数据和数据库 | [数据应该放在哪里](#heading-数据应该放在哪里) |
| 自动拦住重复行、缺行和越界值 | [让机器检查表格](#heading-让机器检查表格) |
| 让两版榜单都能重新算出来 | [发布两份可以复算的榜单](#heading-发布两份可以复算的榜单) |
| 更换电脑或恢复误删的仓库 | [在空目录里做恢复演练](#heading-在空目录里做恢复演练) |
| 看懂其余菜单与产品 | [按任务查找 GitHub 功能](#heading-按任务查找-github-功能) |

# 保存周五的现场

## Git 在哪一步开始工作

关闭网络，Git 仍然能记录版本、比较文件、创建分支、合并和查历史。GitHub 托管远端仓库，提供账号权限、在线评审、任务跟踪、自动化和分发。你在本地 `commit` 十次，队友要等到你 `push` 才能从远端拿到这些提交。相反，队友在网页写的评审意见，也不会跟着 `git clone` 下载到电脑上。

在 GitHub 点 **New repository**，建一个名为 `scorebook` 的空仓库。初学可以选 Private，先不自动创建 README、许可证或 .gitignore。示例使用 Git Bash，Python 3 的命令写作 `python`，有些系统需换成 `python3` 或 `py -3`。

```bash
mkdir scorebook
cd scorebook
git init -b main
git config user.name "Score Keeper"
git config user.email "keeper@example.org"
```

这两项只设置当前仓库的提交署名。请换成自己的名字及 GitHub 验证过的邮箱，或使用账号设置里提供的 noreply 地址。推送时还需要身份认证。HTTPS 可以使用 Git Credential Manager 或 `gh auth login`，SSH 则把公钥添加到 GitHub，私钥留在自己的设备上。

把下面的表头和四行记录保存为 UTF-8 编码的 `scores.csv`。每题满分 100 分，每队每题只保留一次最终得分。这里故意保留了周五那笔有争议的 60 分。

```csv
team,problem,score
A,P1,80
A,P2,70
B,P1,80
B,P2,60
```

```bash
git status --short
git add scores.csv
git diff --staged
git commit -m "保存周五公示的两队成绩"
git tag -a v1.0.0 -m "周五公示版"
```

把下一段的 `YOUR-NAME` 换成仓库所有者。若使用 SSH，把地址写成 `git@github.com:YOUR-NAME/scorebook.git`。两种地址选一种即可。

```bash
git remote add origin https://github.com/YOUR-NAME/scorebook.git
git remote -v
git push -u origin main
git push origin v1.0.0
```

`origin` 是远端的本地简称，`-u` 给当前分支设置上游。这里单独推送标签，因为推送 `main` 并不保证把标签一并送过去。**如果仓库已经有内容**，先 `git clone https://github.com/YOUR-NAME/scorebook.git`，进入该目录再加文件，跳过初始化和添加同名远端的步骤。

## 工作区、暂存区和历史到底差在哪

做个小实验。先新建分支，把 `B,P2,60` 改成 `B,P2,80` 并保存，接着暂存。然后故意在编辑器里把 80 改成 81，再保存一次。

```bash
git switch -c fix/b-p2
# 在编辑器里把 60 改成 80，保存后再运行下一行
git add scores.csv
# 再把 80 改成 81 并保存
git diff
git diff --staged
git status --short
```

此时第一个 diff 是 **80 → 81**，第二个是 **60 → 80**，状态是 `MM scores.csv`。左边的 M 表示暂存区与当前提交不同，右边的 M 表示工作区与暂存区不同。现在直接 `git commit`，进去的是 80。这个实验也解释了为什么改完文件、点了提交，却发现刚修的最后一个字没进去。

在编辑器里把 81 改回 80 并保存。确认 `git diff` 没有输出，`git diff --staged` 只改了一行。暂时不要提交，下一节要把改分依据一起带上。

| 想比较的两端 | 命令 | 实际用途 |
| --- | --- | --- |
| 暂存区和工作区 | `git diff` | 看还有什么没暂存 |
| 当前提交和暂存区 | `git diff --cached` | 看下一次普通提交会写入什么 |
| 当前提交和工作区 | `git diff HEAD` | 一次看完已跟踪文件的改动 |
| 两个版本的文件树 | `git diff v1.0.0 HEAD -- scores.csv` | 检查已经提交的分数差异 |
| 分叉点和当前分支 | `git diff origin/main...HEAD` | 预览当前分支引入的改动 |

Git 将已提交的文件内容保存为 blob，用 tree 记录目录项。commit 指向一棵树，并记录父提交、作者和说明等信息。分支名指向一个提交，通常会随着新提交前移。`HEAD` 通常指向当前分支，标签则适合留在指定的版本。相同内容可以复用对象，所以每次提交一份完整快照，并不意味着每次都要把全部文件再存一遍。

# 让改分有据可查

## Issue 记录理由，Pull Request 展示改动

在仓库 **Issues → New issue** 开一张纠错单。假设编号是 #1，正式比赛里请用实际编号。写明原版、主键、旧值、新值和判定依据。这里假设复核记录 R17 已确认漏计一个 20 分的测试点。含真实参赛者资料的证据放在受限系统，公开单据只留可公开的编号和脱敏结论。

> **标题**　B 队 P2 复核后应补计 20 分
> **复现**　在 v1.0.0 中按 (B, P2) 查询，得分为 60。
> **依据**　复核单 R17 确认漏计测试点，修正后为 80。
> **验收**　只改这一条记录，B 队总分为 160，A 队仍为 150。

```bash
git diff --staged --check
git commit -m "根据复核单 R17 将 B 队 P2 从 60 修正为 80" -m "Refs #1"
git push -u origin fix/b-p2
```

在 **Pull requests → New pull request** 选择 base 为 `main`，compare 为 `fix/b-p2`。在描述中写 `Closes #1`，让 PR 合入默认分支时自动关闭对应 Issue。尚在找证据时可以先开 Draft PR，确认材料齐全后再请求评审。

- **Conversation** 放复核结论和影响范围。最好写出排名变化，方便只关心比赛结果的人阅读。
- **Commits** 看修改过程。把数据修正与全表格式化拆开，评审者才能迅速找到关键的一行。
- **Files changed** 看最终差异。可以选中具体行提建议、发起 Review、要求修改或批准。解决一条对话和批准整个 PR 是两个独立动作。
- **Checks** 看自动任务。后面会加一个校验工作流，初次练习时这里可能是空的。

如果安装了 GitHub CLI，网页上的建单、提 PR、查看检查也可以用 `gh issue create`、`gh pr create`、`gh pr checks` 完成。已经在网页建过就不用再建一次。

## 怎么合并才方便以后查账

| 合并方式 | main 上留下什么 | 什么时候选 |
| --- | --- | --- |
| Merge commit | 分支提交和一次合并提交 | 想保留每步复核过程和分支边界 |
| Squash and merge | 将这个 PR 汇总为一个新提交 | 一个纠错单对应一次更正，便于整体撤回 |
| Rebase and merge | 将分支提交逐个重放到目标分支，提交 ID 改变 | 各步各有用途，又希望主线保持线性 |

这个例子选 **Squash and merge**，在合并说明中保留 R17 和 PR 编号。实际有审核要求的项目，应等有权限的评审者批准。合并后回到本地。

```bash
git switch main
git fetch origin
git log --oneline --left-right main...origin/main
git merge --ff-only origin/main
git diff v1.0.0 HEAD -- scores.csv
```

`fetch` 更新本地看到的远端分支，例如 `origin/main`。`merge --ff-only` 只在能直接向前移动分支时更新，否则停下来。平时可把这两步简写为 `git pull --ff-only`。如果推送被拒绝，先看左右各有几次提交，弄清远端新增的内容，再决定合并还是变基。

当两个人分别将 60 改为 75 和 80，Git 可能留下冲突标记。先用 `git status` 找冲突文件，在编辑器里对照 R17 写出最终值，删除冲突标记，重新计算总分，再 `git add scores.csv`。合并过程中用 `git merge --continue`，变基过程中用 `git rebase --continue`。准备重新来过时，分别用 `git merge --abort` 或 `git rebase --abort`。开始操作前先保存自己的未提交改动。

还有一种冲突更难发现。甲把分数单位从分改成了百分之一分，乙按旧单位增加一行。两人改在不同位置，Git 可能顺利合并，最后的数字却错了。**文本能合并，只说明行与行之间没有拦住 Git 的冲突。** 数据还得单独验收。

# 追查那二十分

## 从一行数字找到原始依据

```bash
git show v1.0.0:scores.csv
git log --oneline --graph --decorate --all
git log -p -- scores.csv
git log -S'B,P2,60' -- scores.csv
git blame -L 5,5 -- scores.csv
```

`show` 直接读取旧快照，不会改动正在编辑的文件。`log -p` 展开补丁，`-S` 查某个字符串出现次数发生变化的提交。`blame` 找到最后一次改动这一行的提交。若最后一次只调整了排序或换行符，还要沿历史继续追，直到找到复核记录。行号只在这一版文件里有意义，长期引用请写上 **版本号和主键**。

在 GitHub 的文件页也可以点 **History** 和 **Blame**。选中行号后按 `y` 将分支地址固定到具体提交，再复制链接。把这个链接贴在复核单里，即使以后 `main` 又增加了几百行，读者仍能看到当时的内容。

## 先判断改动到了哪一步，再选恢复方式

| 现场 | 做法 | 要留意的地方 |
| --- | --- | --- |
| 暂存了不想提交的文件 | `git restore --staged scores.csv` | 保留工作区的编辑 |
| 想丢掉未暂存的试验 | 先看 `git diff`，确认后 `git restore -- scores.csv` | 会用暂存区内容覆盖工作区，未保存的差异可能找不回 |
| 临时切去修另一件事 | `git stash push -u -m "半成品"`，回来后 `git stash apply` | 检查无误再清理对应 stash，忽略文件不在 `-u` 范围内 |
| 想取回旧版的一份文件 | `git restore --source=v1.0.0 -- scores.csv` | 先保存当前改动，恢复后检查差异再提交 |
| 错误已合入共享分支 | 从最新主线开修复分支，执行 `git revert 提交ID` 并提 PR | 生成反向提交，保留原始记录。撤销合并提交须先确认主父节点 |
| 本地提交因误操作找不到 | `git reflog` 找到旧 ID，再 `git branch rescue 旧ID` | reflog 是本地记录，有保留期限，尽早处理 |
| 上百次提交之间出了错 | `git bisect start`，标出已知好坏版本，逐次测试，最后 `git bisect reset` | 测试条件要稳定，例如「同一组样本算出的总分是否正确」 |

想看旧版又不想打断手头工作，可以执行 `git worktree add --detach ../scorebook-friday v1.0.0`，用另一个目录打开周五的表。`cherry-pick` 适合把指定修复移到另一条维护分支。`commit --amend`、交互式 rebase 和部分 reset 操作会改变提交或分支指向，优先留给自己尚未共享的工作。

# 数据应该放在哪里

## 先按用途分，再看文件大小

假设比赛还留下了压缩的判题日志、一段录像、一个在线报名库和一份最终 PDF。如果把它们都放进同一个目录，每次改动都一起提交，半年后新成员只想修一行文档，也要面对一路累积的历史文件。

| 内容 | 建议去处 | 仓库里留下什么 |
| --- | --- | --- |
| 脚本、规则、少量 CSV、JSON、配置 | 普通 Git | 可阅读的文本变更、测试和说明 |
| 经常需要配套检出的二进制样本、设计源文件 | Git LFS | 指针文件和 `.gitattributes` |
| 每次检查产生的临时榜单、日志与测试报告 | Actions artifacts | 生成步骤与保留策略 |
| 周五和周一各自的 PDF、结果压缩包 | GitHub Releases | 标签、发布说明、下载附件和校验值 |
| 供其他项目安装的库或运行镜像 | GitHub Packages、容器注册表 GHCR | 包版本、依赖锁文件、镜像摘要和构建脚本 |
| 大批原始录像、频繁更新的训练集 | 有版本控制的对象存储或专门的数据平台 | 快照 ID、相对位置、校验值和下载说明 |
| 持续写入的在线报名系统 | 数据库及其独立备份 | 表结构、迁移脚本、脱敏样本、恢复步骤 |
| 身份信息、访问令牌、私钥 | 经授权的受限系统或密钥管理服务 | 变量名和不含真值的配置示例 |

GitHub.com 的普通仓库通过浏览器上传时单文件上限为 25 MiB，Git 推送的文件超过 50 MiB 会被警告，超过 100 MiB 会被拦截。Release 中每个附件应小于 2 GiB。LFS 有自己的单文件限制、存储和下载流量计量，使用前查一下所在账号的方案。参见 [大文件限制](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)、[Git LFS](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-git-large-file-storage) 和 [Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)。

## 让差异只剩有意义的行

CSV 约定 UTF-8、固定列序、稳定排序和明确的空值含义。`(team, problem)` 是这份表的联合主键，文件行号随排序变化。参赛证号 `0012` 应按字符串读，缺考和零分要分开表示。时间写明时区，金额写明币种和最小单位。在数据字典中说明这些约束，给每一列写一个合法示例和一个反例。

实际项目可以把目录分成下面几层。前面的练习仍用根目录的 `scores.csv`，不用挪动。

```text
data/
  sample/           可公开的小样本
  schema/           字段定义和约束
  manifests/        输入快照清单
scripts/            导入、清洗、校验和导出
tests/              固定输入和预期输出
migrations/         数据库结构的有序变更
reports/            可重新生成的报告
```

`.gitignore` 排除本地环境和可重新生成的文件。`.gitattributes` 可以统一文本换行、指定二进制文件和 LFS 过滤规则。两者都应跟着项目走。

```gitignore
# .gitignore
.env
.env.*
!.env.example
data/raw/
reports/
__pycache__/
```

```text
# .gitattributes
*.csv text eol=lf
*.py text eol=lf
*.png binary
```

排查忽略规则用 `git check-ignore -v data/raw/export.csv`。已经被跟踪的文件仍会继续受版本控制。确认需要保留本地副本、停止后续跟踪时，可以用 `git rm --cached 文件名` 再提交。旧提交仍然保存原内容，泄露凭据的处理见后文。

## 大文件怎样跟着版本走

假设需要给每版判题程序配一份二进制基准样本，先安装 Git LFS，再在**首次添加样本之前**执行以下操作。这是独立例子，练习仓库无需准备该文件。

```bash
git lfs install
git lfs track "fixtures/*.bin"
git add .gitattributes
git add fixtures/judge.bin
git lfs ls-files
git commit -m "用 LFS 跟踪判题基准样本"
git push
```

Git 记录的小指针包含对象标识和大小，文件本体存放在 LFS 服务。新成员装好客户端后可以用 `git lfs pull` 补齐当前版本的文件。若打开样本只看到几行以 `version https://git-lfs.github.com/spec/v1` 开头的文字，手里拿到的就是指针。下载源码 ZIP 时也要确认仓库是否启用了随归档包含 LFS 对象的设置。

`git lfs track` 只建立跟踪规则。大文件若已进入旧提交，今天再删掉它也不会让旧历史变小。迁移历史会改变提交 ID，涉及标签、分支和其他人的克隆，先独立备份、安排协作窗口，再按迁移方案处理。

## 给外部数据留一张收据

每次运行保存一份清单，例如下面这张。这里的角括号是占位符，发布前由脚本填入实际值。不要把临时签名链接或访问令牌写进去。

```yaml
dataset: scorebook
schema_version: 1
source_snapshot: "review-R17"
input: scores.csv
rows: 4
sha256: "<实际输入文件的 SHA-256>"
code_commit: "<生成榜单的完整提交 ID>"
runtime: "<实际使用的 Python 版本>"
output: ranking.txt
```

生成清单时先确定代码提交，再把清单作为发布附件，避免要求同一提交在自己的内容里写出自身 ID。对外部存储还要记录对象版本和授权获取方式。只有一个不断被覆盖的 `latest.csv` 地址，即使保存了校验值，也只能发现文件变过，未必找得回原件。

管理数据库时，把建表、加列、索引变更等写成按顺序执行的迁移文件。比如要把 `score` 从整数分升级到百分之一分，可以先加 `score_centi`，回填旧值乘 100，核对行数和汇总，再切换读取端。确认所有读写端都已迁移、备份确实能恢复后，才考虑删除旧列。回退代码之前也要确认它还读得懂新表。

# 让机器检查表格

## 一份能运行的校验程序

继续前面的练习。从已经同步的 `main` 执行 `git switch -c ci/score-check`，把下面的程序保存为根目录的 `check.py`。它只依赖 Python 标准库。把参赛名单和题目列表独立写出很重要，否则整支队伍的记录被删光，程序连这支队伍曾经存在过都不知道。

```python
import csv
import sys
from itertools import product

teams = ("A", "B")
problems = ("P1", "P2")
expected = set(product(teams, problems))
seen = set()
totals = dict.fromkeys(teams, 0)
path = sys.argv[1] if len(sys.argv) > 1 else "scores.csv"

with open(path, encoding="utf-8-sig", newline="") as f:
    rows = csv.reader(f, strict=True)
    if next(rows, None) != ["team", "problem", "score"]:
        raise SystemExit("表头错误，应为 team,problem,score")
    for row in rows:
        line = rows.line_num
        if len(row) != 3:
            raise SystemExit(f"第 {line} 行列数错误")
        team, problem, raw = row
        key = (team, problem)
        if key not in expected:
            raise SystemExit(f"第 {line} 行出现未知组合 {key}")
        if key in seen:
            raise SystemExit(f"第 {line} 行重复记录 {key}")
        if not (raw.isascii() and raw.isdecimal() and len(raw) <= 3):
            raise SystemExit(f"第 {line} 行分数格式错误")
        score = int(raw)
        if score > 100:
            raise SystemExit(f"第 {line} 行超过满分")
        seen.add(key)
        totals[team] += score

missing = expected - seen
if missing:
    raise SystemExit(f"缺少记录 {sorted(missing)}")

for team in sorted(teams, key=lambda t: (-totals[t], t)):
    print(team, totals[team])
```

运行 `python check.py`，应依次得到 `B 160`、`A 150`。同分时按队名排序，只是为了让输出稳定。并列名次和破同分规则由比赛章程决定。

复制一份输入为 `trial.csv`，每次只改一处，然后运行 `python check.py trial.csv`。试验结束后不要把测试副本混入正式数据。

| 改动 | 预期反应 |
| --- | --- |
| 追加一条 `B,P2,80` | 报重复记录 |
| 删除 A 队 P1 | 报缺少记录 |
| 把 P2 写成 P3 | 报未知组合 |
| 把 80 写成 101 或 8O（字母 O） | 分别报超出满分、分数格式错误 |
| 把 80 写成 60 | 校验通过，但 B 队变回 140 分 |

最后一行才是这次事故的关键。60 和 80 都是合法分数。**校验程序能证明表格符合约定，复核单 R17 才能解释这一格为什么应该填 80。** 若想自动验证这件事，还需要一份独立可信的判题记录，逐项对账。

## Actions 在每次 PR 上复算

在同一分支创建 `.github/workflows/score.yml`。GitHub 托管的 Ubuntu 运行器已提供 Python 3，这个例子不安装额外依赖。

```yaml
name: Score check
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - name: Validate scores and print ranking
        run: python3 check.py
```

```bash
git add check.py .github/workflows/score.yml
git diff --staged
git commit -m "校验成绩表的主键、完整性和分数范围"
git push -u origin ci/score-check
```

再开一次 PR，在 **Actions** 页展开 `validate` 看输出。合并后从 `main` 的工作流页面还可以手动运行。第一次从 Fork 提交时，工作流可能需要维护者批准。

工作流由事件触发，一个 job 分配给一台 runner，job 内的 steps 按顺序执行。不同 job 需要排序时用 `needs`，要同时测试多个 Python 版本可以用 `strategy.matrix`，想避免过期的构建占用资源可以配置 `concurrency`。跨仓库复用可选 reusable workflows，同一组步骤可以封装为 composite action。

- **Cache** 帮助下一次运行复用依赖，缓存键可以包含系统和依赖锁文件的摘要。缓存随时可能失效，构建应能从空缓存开始。
- **Artifact** 保留这一次运行的产物。可先将输出写成 `ranking.txt`，再用上传制品的 Action 把它交给下一个 job 或供人下载。设置保留期，长期公开版本另做 Release。
- **Environments** 把测试和生产的变量、凭据、部署分支和审批条件分开。部署历史可以反查线上用了哪个提交。连接云服务时，支持 OIDC 的环境可以使用短期凭据。
- **安全边界** 给 `GITHUB_TOKEN` 所需的最小权限。示例为了易读使用主版本标签，重要工作流应核对来源并用完整的提交 SHA 固定 Action。不要把外部 PR 的标题直接拼进 shell，也不要用带写权限或密钥的上下文执行外部贡献者提供的代码。

进一步阅读 [Actions 安全实践](https://docs.github.com/en/actions/reference/security/secure-use)、[依赖缓存](https://docs.github.com/en/actions/concepts/workflows-and-actions/dependency-caching) 和 [工作流制品](https://docs.github.com/en/actions/concepts/workflows-and-actions/workflow-artifacts)。

# 发布两份可以复算的榜单

## 保存标签、清单和产物

第二个 PR 合并后，先确认 `main` 已同步，`git status --short` 没有输出，且 `git log -1` 显示的正是想发布的提交。以下命令在 Git Bash 中运行，把两份输出放在仓库外。

```bash
git switch main
git pull --ff-only
git status --short
git log -1 --oneline
git show v1.0.0:scores.csv > ../friday.csv
python check.py ../friday.csv > ../ranking-v1.0.0.txt
python check.py scores.csv > ../ranking-v1.0.1.txt
git rev-parse HEAD
python --version
sha256sum ../friday.csv scores.csv ../ranking-v1.0.*.txt
```

这次用同一份程序分别读取两份输入，排除了算法变化的干扰。周五的标签里还没有 `check.py`，复现说明中应写清楚程序来自周一的提交。公布校验值时指明对应的文件，换行符或编码改变也会改变摘要。Windows PowerShell 可用 `Get-FileHash -Algorithm SHA256 .\scores.csv` 检查下载文件。

确认结果后创建新标签，并推到远端。

```bash
git tag -a v1.0.1 -m "按复核单 R17 修正 B 队 P2"
git push origin v1.0.1
```

进入仓库的 **Releases → Draft a new release**，选已有标签 `v1.0.1`，附上结果和清单。也可以用 GitHub CLI 完成这一步。

```bash
gh release create v1.0.1 ../ranking-v1.0.1.txt --verify-tag \
  --title "成绩更正 v1.0.1" \
  --notes "R17：B 队 P2 从 60 调为 80，总分 140 → 160，升至第一。A 队仍为 150。"
```

给 `v1.0.0` 补一份 Release 时，注明这是依据原始输入重算的榜单，附上更正链接。若手里还有原始发布的 PDF，请将原件和重算结果分开命名。不要把新标签移到旧名字上，也不要悄悄覆盖旧附件。需要限制修改时，可以按仓库能力配置标签规则和不可变发布。

**Tag** 给提交起名字，**Release** 增加说明与附件，**Pages** 提供一个方便阅读的网站。榜单首页可以始终显示最新结果，同时保留 `/results/v1.0.0/` 和 `/results/v1.0.1/` 两个历史入口。Pages 可从指定分支目录或 Actions 发布静态文件，支持自定义域名和 HTTPS。发布前单独检查站点的访问范围，别凭代码仓库的私有状态推断网页也仅内部可见。

## 版本号应该跟着什么变化

这次约定修正单条数据递增末位，所以用了 `v1.0.1`。这是一种项目约定。若比赛每周举行，按日期和修订号区分数据可能更自然，例如 `2026-12-18-r2`。同一套代码可以处理多批数据，同一批数据也可以用不同规则重算。给报告分开写上「输入快照、字段规范、计分程序」三项，才知道两次结果能否直接比较。

# 权限、审核与敏感数据

## 把复核流程写进仓库设置

个人项目可以直接邀请协作者。组织项目更适合用 Teams 按职责授权。组织仓库常见角色有 Read、Triage、Write、Maintain、Admin，分别适用于阅读、分流工单、提交修改、维护项目和管理关键设置。比赛结束后要检查外部协作者、部署密钥、应用和自动化令牌还有没有必要保留。

在仓库的 `.github/CODEOWNERS` 中，可以指定成绩和工作流分别由谁审核。以下团队名需替换成拥有相应仓库写权限的真实团队。

```text
/scores.csv            @example/score-reviewers
/check.py              @example/judges
/.github/workflows/    @example/maintainers
/.github/CODEOWNERS    @example/maintainers
```

CODEOWNERS 可以自动请求评审。要真正拦住绕过复核的合并，还要在 **Settings → Rules → Rulesets** 或分支保护中针对 `main` 要求 PR、指定检查通过、代码所有者批准，并限制强推和删除。选择所需检查前先让工作流跑一次。单人练习时，别要求自己无法获得的第二人批准。多人高频合并还可以用 Merge queue 检查排队后的组合结果，配套 Actions 要处理 `merge_group` 事件。

## 令牌贴进公开提交后怎么办

1. 立即在签发端吊销或轮换泄露的令牌，更新依赖它的服务，检查异常访问。即使刚提交几秒，也按已经泄露处理。
2. 查清哪些提交、PR、日志、构建产物、缓存和发布附件包含该内容。若涉及个人资料，按组织的数据事件流程限制访问并通知负责人。
3. 删除当前版本中的敏感内容。确需重写历史时，先和协作者协调，照 [GitHub 的敏感数据清理指南](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository) 处理分支、标签、Fork 和已有克隆。必要时联系 GitHub 支持处理残留引用。
4. 用最小权限的新凭据恢复服务。在可用时开启 Secret scanning 和 Push protection，检查后续提交。自动扫描覆盖有限，截图、日志、Issue 和评论也要注意。

账号本身建议启用双重验证或通行密钥，妥善离线保存恢复码。个人脚本优先选仓库范围明确、权限有限、带过期时间的 fine-grained PAT。团队长期集成优先考虑 GitHub App 的安装授权。只访问单个仓库的部署任务也可评估只读 Deploy key。

**Security** 里几类警告的处置方式不同。Dependabot alerts 提醒依赖漏洞，安全更新和版本更新可以发起 PR。Dependency review 关注这一次 PR 新引入的依赖。Code scanning 可通过 CodeQL 等分析代码，Secret scanning 关注泄露的凭据。发布软件时还可以导出 SBOM 记录组件清单，用 artifact attestations 验证构建来源。来源可信和分数正确依然需要分别验证。

# 在空目录里做恢复演练

## 一次 clone 能带回什么

把正在使用的电脑换掉，重新 clone，通常能拿回已推送的 Git 历史。还有几类东西需要分别确认。

| 内容 | 恢复前应准备什么 |
| --- | --- |
| 分支、标签、提交和已跟踪文件 | 定期制作 Git 镜像并保留带日期的独立副本 |
| LFS 对象和子模块 | 单独拉全 LFS 对象，逐个备份子模块引用的仓库及所需提交 |
| Wiki、Issue、PR、评论、Discussions 和 Projects | Wiki 有独立 Git 仓库，其余按需通过 API 或适用的导出工具保存，并验证能恢复哪些字段 |
| Release 附件、包和镜像 | 单独下载或复制，保留版本对应关系和摘要 |
| 规则、成员、Webhook、环境、部署与 DNS 配置 | 保存可重建的配置清单，凭据由受控系统重新提供 |
| 工作区、未推送提交和本地 stash | 在原设备另行备份，远端仓库看不到这些内容 |

下面从新的备份目录开始。将仓库地址换为自己的，在使用 LFS 的项目中执行最后一行。镜像中没有普通工作区。

```bash
git clone --mirror https://github.com/YOUR-NAME/scorebook.git scorebook.git
git -C scorebook.git fsck --full
git -C scorebook.git show-ref --tags
git -C scorebook.git lfs fetch --all
```

再从镜像恢复到一个新目录。练习里的 CSV 和脚本都由普通 Git 跟踪，所以可以直接复算。

```bash
git clone scorebook.git restored-scorebook
cd restored-scorebook
git switch --detach v1.0.1
git show v1.0.0:scores.csv > ../restored-friday.csv
python check.py ../restored-friday.csv
python check.py scores.csv
```

验收时应当依次看到周五的 `A 150、B 140` 和周一的 `B 160、A 150`。使用 LFS 的真实项目还要在无法访问原站的环境里验证大文件能否打开。`git fsck` 检查 Git 对象的完整性，无法代替下载附件、启动数据库和复算榜单。

定期更新一份镜像时，远端误删也可能跟着同步过来。至少保留数个独立时间点，按数据敏感度加密、限制读取并设置保留期限。把「最多能丢多久的数据」和「多长时间内能恢复」写成两个目标，再用实际演练计时。可参考 [GitHub 仓库备份指南](https://docs.github.com/en/repositories/archiving-a-github-repository/backing-up-a-repository)。

# 按任务查找 GitHub 功能

## 找项目、读代码和搭环境

| 想做的事 | 功能与用法 |
| --- | --- |
| 浏览仓库 | Code 页切换分支和标签，按 `t` 找文件，Raw 看原文，History 查历史，Blame 查行，Compare 比较两个版本 |
| 定位实现 | 代码搜索可组合 `repo:OWNER/REPO path:check.py "totals"`。支持的语言还可跳转到符号定义和引用 |
| 发现并收藏项目 | Explore、Trending、Topics 和个人主页帮助发现项目，Star 和 Lists 用来收藏分类，Watch 控制通知，Follow 关注作者 |
| 试改一行 | 网页铅笔按钮编辑文件，按 `.` 打开 github.dev 多文件编辑器。需要终端、构建或调试时使用 Codespaces，环境可由 dev container 配置 |
| 换一种操作方式 | Desktop 提供图形化提交和分支比较，CLI 用 `gh` 在终端操作 GitHub，Mobile 适合处理通知、Issue 和评审 |
| 管理多个代码库 | Fork 保留与上游的协作关系。模板仓库适合从一组初始文件新开独立项目。子模块在父仓库里固定另一个仓库的提交 |
| 临时分享片段 | Gist 适合独立脚本和片段，支持版本历史。Secret gist 拿到链接即可访问，不适合放机密 |
| 辅助理解和修改 | Copilot 可补全、解释、生成测试、辅助评审或处理委派的开发任务。先检查它能访问的上下文，再用差异和测试验收 |

对外部开源项目贡献时，常见做法是先 Fork，再 clone 自己的副本。`origin` 指自己的仓库，另加 `upstream` 指原项目。同步时先 `git fetch upstream`，从 `upstream/main` 新建工作分支，推到自己的 `origin`，最后向原项目提 PR。这样即使没有原项目的写权限，也能把修复交给维护者。

## 分配工作和沉淀知识

| 场景 | 对应入口 |
| --- | --- |
| 100 人同时提交纠错 | Issue Forms 要求填写版本、主键、复现步骤，Labels 分类，Assignees 认领，Milestones 汇总某期工作，子 Issue 和依赖关系拆解阻塞项 |
| 需要一张进度表 | Projects 可以跨仓库收集 Issue、PR 和草稿，切换表格、看板与路线图，用自定义字段、迭代、自动化和图表跟踪进展 |
| 想确认还有谁在等我 | 搜索 `is:pr is:open review-requested:@me` 或 `is:issue is:open assignee:@me`，结合 Notifications 收件箱和订阅设置处理 |
| 还没决定同分规则 | Discussions 发起讨论、问答或投票，确认结论后转为可执行的 Issue。Wiki 适合维护长篇说明，必须与代码同步的规则可放入仓库的 docs 目录 |
| 接受外部贡献 | README 说明如何运行，CONTRIBUTING 解释提交流程，PR 模板列出检查项，SECURITY.md 提供私下报告安全问题的渠道，行为准则说明社区规范 |
| 了解项目状态 | Insights 查看贡献、提交、流量、分叉网络和依赖图等。Profile 展示简介、置顶仓库和贡献记录。归档仓库适合把停止维护的项目设为只读 |

README、Issue、PR 和评论都能用 GitHub Flavored Markdown 写任务清单、表格、代码块和引用。`@用户名` 用于提及，`#编号` 关联当前仓库的记录，跨仓库可写 `OWNER/REPO#编号`。写作语法也可参考本站的 [Markdown 笔记](./markdown-reference.html)。

## 集成、运维和组织管理

| 需求 | 选择 |
| --- | --- |
| 每晚拉一次未解决纠错单 | REST API 按资源请求，GraphQL 按需选择关联字段。处理分页、速率限制、失败重试和重复记录 |
| 一有变动就通知外部系统 | Webhooks 把事件发往接收端。验证签名，用投递 ID 去重，快速确认接收，再异步处理 |
| 做一个可安装的评审机器人 | GitHub Apps 按安装范围申请权限，Checks API 将结果写回提交。OAuth Apps 适用于用户授权访问。Marketplace 提供应用和 Actions |
| 管理大量仓库 | Organizations 用 Teams、基础权限、仓库角色、模板和统一规则管理。企业环境可按方案使用 SAML 单点登录、SCIM 用户同步、审计日志和策略控制 |
| 管理成本 | Billing 查看 Actions 时间、存储、Packages、LFS 和 Codespaces 用量，配置预算和提醒，定期清理已失去保留价值的临时产物 |
| 搬家、交接或停止维护 | 迁移工具和仓库转移适合更换托管位置或所有者。确认远端地址、Pages 域名、集成、包权限和自动化仍然有效 |
| 教学和社区支持 | GitHub Education 与 Classroom 可用于课堂作业，Sponsors 用于支持维护者。公开项目记得分别说明代码、数据和媒体的授权范围 |

想继续深挖，可以从 [GitHub 文档总目录](https://docs.github.com/en)、[GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow)、[合并方式](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github)、[规则集](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets) 和 [Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects) 查具体设置。

# 回到周一早上的问题

现在可以给群里一条能核对的答复了。

> 周五公示版 v1.0.0 中，B 队 P2 记为 60 分。复核单 R17 确认漏计 20 分，更正后的 v1.0.1 中，B 队总分由 140 变为 160，A 队仍为 150。两版输入和复算方法均已保留。奖状是否重发，等组委会按赛规确认。

如果只想从今天开始养成一个习惯，就在每次发布结果时留下一条能走通的路径。**从榜单找到输入和程序，从差异找到改动理由，再换一个空目录把结果算一遍。**

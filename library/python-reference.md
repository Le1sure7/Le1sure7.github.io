---
id: python-reference
title: "Python 常用语法与标准库速查"
date: 2026-12-25
category: 技术
tags: [AIGC, 未审查]
summary: "用比赛计分示例串起 Python 语法、容器和标准库。"
---

> **AIGC 提醒｜未审查**：本文由 AI 生成，未经人工审查。

把三道题的提交记录分成三行，给第一道题加一次错误提交。猜猜下面会打印什么？

```python
rows = [[]] * 3
rows[0].append("WA")
print(rows)  # [['WA'], ['WA'], ['WA']]
```

`[[]]` 里只创建了一个空列表，`* 3` 让三个位置都指向它。想给每道题各开一行，把创建列表的动作放进循环里。

```python
rows = [[] for _ in range(3)]
rows[0].append("WA")
print(rows)  # [['WA'], [], []]
```

这篇笔记用 Python 3.10 及以上版本，代码只用标准库。**前面每个 Python 代码块都可以单独运行，末尾有一份完整的比赛计分程序。** 想对照 [Rust 篇](./rust-cpp-reference.html)，可以直接拿同一份输入试一遍。

| 遇到的问题 | 跳到哪一节 |
| --- | --- |
| 输入里有连续空格，怎么拆成几列？ | [先把一行记录读进来](#先把一行记录读进来) |
| 复制后怎么还会一起变？ | [怎样复制二维列表](#怎样复制二维列表) |
| 每道题有多条记录，怎么分组？ | [用字典和集合分组计数](#用字典和集合分组计数) |
| 两个排序条件的方向相反怎么办？ | [按多个条件排序](#按多个条件排序) |
| 报错以后先查什么？ | [常见报错速查](#常见报错速查) |
| 想直接运行完整程序？ | [按提交记录计算罚时](#按提交记录计算罚时) |

## 先把一行记录读进来

把下面几行保存为 `main.py`。在文件所在目录打开终端，运行 `python main.py`。如果系统里 Python 3 的命令叫 `python3`，就用 `python3 main.py`。

```python
line = "  35   A   AC  "
minute, problem, verdict = line.split()
minute = int(minute)
print(f"第 {minute:03d} 分钟，{problem} 题的结果是 {verdict}")
# 第 035 分钟，A 题的结果是 AC
```

`split()` 会合并连续空白，去掉两端空白。换成 `split(" ")` 就会在相邻空格之间留下空字符串。左边有三个名字，右边也得恰好有三项，数量对不上会抛出 `ValueError`。

| 想做什么 | 写法 | 结果或注意点 |
| --- | --- | --- |
| 从键盘读一行 | `line = input()` | 去掉行末换行符，保留其他空白 |
| 读两个整数 | `a, b = map(int, input().split())` | 输入 `3 5` 得到整数 `3` 和 `5` |
| 读一行整数 | `nums = list(map(int, input().split()))` | 保存成列表，后面能反复遍历 |
| 检查前缀 | `"A01".startswith("A")` | `True` |
| 按指定字符切一次 | `"A:10:25".split(":", 1)` | `['A', '10:25']` |
| 拼接字符串 | `" / ".join(["WA", "AC"])` | `'WA / AC'` |
| 一行输出多个数 | `print(*[3, 5, 8], sep=", ")` | `3, 5, 8` |
| 保留两位小数 | `f"{2 / 3:.2f}"` | 字符串 `'0.67'` |

如果题目给的是 `001` 这样的编号，通常应该保留字符串。`int("001")` 和 `int("1")` 都是 `1`，转换后就分不清原来的写法了。

## 数字、比较和分支

| 表达式 | 值 | 用途 |
| --- | --- | --- |
| `7 / 3` | `2.3333333333333335` | 普通除法 |
| `7 // 3` | `2` | 向下取整 |
| `-7 // 3` | `-3` | 负数也向下取整 |
| `divmod(-7, 3)` | `(-3, 2)` | 同时得到商和余数，`-7 == -3 * 3 + 2` |
| `2 ** 5` | `32` | 乘方，`^` 是按位异或 |
| `0 <= 35 < 300` | `True` | 连写两个比较 |
| `"AC" in {"AC", "WA"}` | `True` | 测试成员关系 |
| `bool([])`、`bool("")`、`bool(0)` | 都是 `False` | 判断容器是否为空时很方便 |

第 0 分钟通过也算通过。用 `None` 专门表示还没通过，判断时就能把它和 `0` 区分开。

```python
accepted = 0
if accepted is None:
    print("未通过")
elif accepted == 0:
    print("开场就过了")
else:
    print(f"用时 {accepted} 分钟")
```

冒号后面属于同一层的语句要对齐，通常每层缩进四个空格。`==` 比较值，`is` 判断是不是同一个对象。判断 `None` 常用 `is None` 或 `is not None`。多个条件用 `and`、`or`、`not` 组合。

## 列表、元组和切片

给定 `a = [10, 25, 35, 48, 70]`，下标从 0 开始。切片 `a[起点:终点:步长]` 取到终点之前。

| 写法 | 结果 |
| --- | --- |
| `a[0]`、`a[-1]` | `10`、`70` |
| `a[1:3]` | `[25, 35]` |
| `a[:2]`、`a[3:]` | `[10, 25]`、`[48, 70]` |
| `a[::2]` | `[10, 35, 70]` |
| `a[::-1]` | `[70, 48, 35, 25, 10]` |
| `a[4:99]` | `[70]`，切片终点可以超出长度 |
| `len(a)`、`sum(a)`、`max(a)` | `5`、`188`、`70` |

字符串也能切片。`"第35分钟"[1:3]` 得到 `"35"`。单独取 `a[99]` 会报 `IndexError`。

```python
a = [10, 25]
a.append(35)         # 末尾添加一个元素
a.extend([48, 70])   # 逐个添加
last = a.pop()       # 删除并返回末尾的 70
print(last, a)       # 70 [10, 25, 35, 48]

record = (35, "A", "AC")
minute, problem, verdict = record
print(problem, minute)  # A 35
```

元组适合把一条记录的几个字段放在一起，创建后不能替换其中某个位置。单元素元组要保留逗号，写成 `(35,)`。交换变量也可以直接写 `a, b = b, a`。

### 怎样复制二维列表

```python
a = [["WA"], []]
b = a
c = a.copy()
d = [row.copy() for row in a]

a[0].append("AC")
a[1] = ["WA"]
print(b)  # [['WA', 'AC'], ['WA']]
print(c)  # [['WA', 'AC'], []]
print(d)  # [['WA'], []]
```

第一步修改内层列表，`c[0]` 也看到了变化。第二步替换外层列表里的一个位置，`c` 有自己的外层列表，所以 `c[1]` 仍然为空。对这种只有两层、元素是字符串的表格，逐行复制就够了。开头的例子也可以用 `rows[0] is rows[1]` 验证。

## 循环、推导式和生成器

```python
problems = ["A", "B", "A", "C"]
results = ["WA", "AC", "AC", "WA"]

for i, (p, result) in enumerate(zip(problems, results, strict=True), start=1):
    if result != "AC":
        continue
    print(i, p)  # 分两行输出 2 B 和 3 A

passed = {p for p, v in zip(problems, results) if v == "AC"}
print(sorted(passed))                   # ['A', 'B']
print([i * i for i in range(1, 5)])    # [1, 4, 9, 16]
print(sum(v == "AC" for v in results))  # 2
```

| 常用写法 | 什么时候用 |
| --- | --- |
| `range(n)` | 从 `0` 到 `n - 1` |
| `range(5, 0, -2)` | 倒着取 `5, 3, 1` |
| `for item in items:` | 只需要元素 |
| `enumerate(items, start=1)` | 还需要从 1 开始的行号 |
| `zip(a, b)` | 成对处理，默认跟着较短的序列结束 |
| `zip(a, b, strict=True)` | 要求等长，遍历时发现长度不同会报错 |
| `while queue:` | 队列非空就继续 |
| `continue`、`break` | 跳过本轮、退出最近一层循环 |

上面的 `sum` 对布尔值计数，`True` 贡献 1，`False` 贡献 0。只需要总数时，可以把生成器表达式直接传进去。生成器一旦耗尽，再遍历就没有元素了。

```python
times = (int(s) for s in "10 25 35".split())
print(sum(times))   # 70
print(list(times))  # []
```

## 用字典和集合分组计数

| 需求 | 选哪个 | 典型写法 |
| --- | --- | --- |
| 题号对应首次通过时间 | `dict` | `first = {"B": 25, "A": 35}` |
| 判断某题是否通过 | `set` | `solved = {"A", "B"}` |
| 统计每题提交次数 | `Counter` | `Counter(["A", "B", "A"])` |
| 按题号保存多条记录 | `defaultdict(list)` | `groups[p].append(t)` |
| 从队头取最早的记录 | `deque` | `queue.popleft()` |

空字典写 `{}`，空集合写 `set()`。对字典做 `p in first` 查的是键。`first[p]` 在缺键时抛出 `KeyError`，`first.get(p)` 默认返回 `None`。给 `get` 传默认值也不会把键写回字典。

```python
from collections import Counter, defaultdict, deque

events = [("A", 10), ("B", 25), ("A", 35)]
counts = Counter(p for p, t in events)
print(counts["A"], counts["C"])  # 2 0

groups = defaultdict(list)
for p, t in events:
    groups[p].append(t)
print(groups["A"])  # [10, 35]

todo = {"A", "B", "C"} - {"A", "B"}
print(sorted(todo))  # ['C']

queue = deque(events)
print(queue.popleft())  # ('A', 10)
```

`defaultdict(list)` 每次遇到新的键并用方括号访问时，会调用一次 `list()`。如果改成 `dict.fromkeys(["A", "B"], [])`，两道题又会共享同一个列表，和开头的问题一样。

## 按多个条件排序

一行成绩存成 `(名字, 通过数, 罚时)`。通过数多的排前面，通过数相同再按罚时从小到大排，两项都相同则保持输入顺序。

```python
scores = [("Lin", 2, 80), ("Yu", 3, 120), ("He", 2, 60), ("An", 2, 60)]
ranked = sorted(scores, key=lambda row: (-row[1], row[2]))
for name, solved, penalty in ranked:
    print(name, solved, penalty)
```

```text
Yu 3 120
He 2 60
An 2 60
Lin 2 80
```

`key` 指定每行拿什么来比较。元组从左往右比，给通过数加负号，`-3` 就会排在 `-2` 前面。若直接给整个排序加 `reverse=True`，罚时的方向也会一起反转。He 仍排在 An 前面，体现了排序的稳定性。

`sorted(scores)` 生成新列表，`scores.sort()` 直接调整原列表并返回 `None`。写成 `scores = scores.sort()`，下一行就取不到原来的列表了。

## 函数、类型标注和异常

把“一道题怎么算罚时”写成函数。参数里的 `int | None` 表示调用方可以传入整数或者 `None`。类型标注便于阅读和静态检查，运行时不会自动把 `"35"` 转成整数。

```python
def penalty(accepted: int | None, wrong: int = 0) -> int:
    if accepted is None:
        return 0
    return accepted + 20 * wrong

print(penalty(35, wrong=1))  # 55
print(penalty(25))           # 25
print(penalty(None, 3))      # 0
```

默认参数在定义函数时求值。如果需要每次调用都有一份新列表，可以这样写。

```python
def add_record(value: str, rows: list[str] | None = None) -> list[str]:
    if rows is None:
        rows = []
    rows.append(value)
    return rows

print(add_record("WA"))  # ['WA']
print(add_record("AC"))  # ['AC']
```

读取文件时，用 `with` 管理打开的文件。行号从 1 开始，哪怕中间跳过了空行，也能对上编辑器里的位置。下面用 `StringIO` 模拟一个已经打开的文本文件。

```python
from io import StringIO

with StringIO("10 A WA\n\nxx B AC\n") as f:
    for i, line in enumerate(f, 1):
        if not line.strip():
            continue
        try:
            t, p, v = line.split()
            minute = int(t)
        except ValueError:
            print(f"第 {i} 行格式有误")  # 第 3 行格式有误
            continue
        print(minute, p, v)  # 10 A WA
```

读真实文件时，把 `with` 那行换成 `with open("log.txt", encoding="utf-8") as f:`。相对路径从运行命令时的工作目录算起。想固定读取脚本旁边的文件，可以用 `from pathlib import Path` 和 `Path(__file__).with_name("log.txt")`。

## 常见报错速查

| 现象 | 先检查什么 |
| --- | --- |
| `IndentationError` | 冒号后有没有缩进，同一层是否对齐 |
| `TypeError` 提示 `str` 和 `int` | `input()` 读进来的是字符串，算术前先转换 |
| `ValueError: too many values to unpack` | 先打印 `line.split()`，数一数有几列 |
| `IndexError` | 长度为 `n` 的列表，最后一个非负下标是 `n - 1` |
| `KeyError` | 键是否存在，题号 `"1"` 和整数 `1` 是否混用了 |
| `AttributeError` 提到 `NoneType` | 上一步是否把 `append()` 或 `sort()` 的返回值赋给了变量 |
| `FileNotFoundError` | 用 `Path.cwd()` 看实际工作目录，核对文件名和扩展名 |

## 按提交记录计算罚时

给一名选手计分。输入按时间先后排列，每行依次是分钟数、题号、提交结果。分钟数取 0 到 300 的十进制整数，题号用单个大写英文字母，结果只有 `WA` 和 `AC`。空行跳过。

- 每题只记首次 `AC` 的分钟数，之前每次 `WA` 加 20 分钟。
- 首次通过后的记录忽略。一直没通过的题不计罚时。
- 按题号输出有提交的题目，最后输出通过数和总罚时。

把下面几行存成 UTF-8 编码的 `log.txt`。

```text
10 A WA
25 B AC
35 A AC
48 A WA
60 C WA
70 B AC
```

A 在 35 分钟通过，之前错过一次，计 55 分钟。B 在 25 分钟就通过了，最后一条记录不用算。C 仍未通过。手算总罚时是 `55 + 25 = 80`。

把下面的代码保存为 `score.py`，放在 `log.txt` 旁边。`@dataclass` 会根据字段生成初始化方法，`State()` 就得到一道题的初始状态。

```python
from dataclasses import dataclass
from pathlib import Path


@dataclass
class State:
    wrong: int = 0
    accepted: int | None = None


def score(text: str) -> dict[str, State]:
    states: dict[str, State] = {}
    for i, line in enumerate(text.splitlines(), 1):
        if not line.strip():
            continue
        try:
            raw, p, v = line.split()
            if not (raw.isascii() and raw.isdecimal()):
                raise ValueError
            t = int(raw)
            if t > 300 or len(p) != 1 or not ("A" <= p <= "Z"):
                raise ValueError
            if v not in {"AC", "WA"}:
                raise ValueError
        except ValueError as exc:
            raise ValueError(f"第 {i} 行格式有误：{line}") from exc

        if p not in states:
            states[p] = State()
        state = states[p]
        if state.accepted is not None:
            continue
        if v == "WA":
            state.wrong += 1
        else:
            state.accepted = t
    return states


def main() -> None:
    path = Path(__file__).with_name("log.txt")
    states = score(path.read_text(encoding="utf-8"))
    solved = total = 0
    for p, state in sorted(states.items()):
        if state.accepted is None:
            print(p, "未通过")
            continue
        cost = state.accepted + 20 * state.wrong
        print(p, cost)
        solved += 1
        total += cost
    print(f"通过 {solved} 题，罚时 {total} 分钟")


if __name__ == "__main__":
    main()
```

运行 `python score.py`，会得到下面的结果。

```text
A 55
B 25
C 未通过
通过 2 题，罚时 80 分钟
```

`state = states[p]` 和开头的 `b = a` 是同一件事。这里正好需要共享对象，修改 `state.wrong` 就能更新字典里的那道题。`if __name__ == "__main__"` 让脚本被其他文件导入时跳过读文件和打印的步骤。

### 留两个边界条件做测试

在同一目录新建 `test_score.py`，运行 `python test_score.py`。两条断言都成立时，程序会安静地结束。

```python
from score import State, score

assert score("0 A AC\n1 A WA") == {"A": State(0, 0)}
assert score("5 C WA\n6 C WA") == {"C": State(2, None)}
```

再试试把 `log.txt` 最后一行改成 `70 C AC`。C 会多出 90 分钟，新的结果应为通过 3 题、罚时 170 分钟。

## 继续查阅

- [Python 教程 · 数据结构](https://docs.python.org/zh-cn/3/tutorial/datastructures.html) 收录列表方法、推导式和字典遍历。
- [Python 编程常见问题](https://docs.python.org/zh-cn/3/faq/programming.html#how-do-i-create-a-multidimensional-list) 解释多维列表里共享引用的原因。
- [排序指南](https://docs.python.org/zh-cn/3/howto/sorting.html) 介绍多关键字排序和稳定性。

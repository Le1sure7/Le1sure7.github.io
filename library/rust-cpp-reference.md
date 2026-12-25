---
id: rust-cpp-reference
title: "Rust 常用语法与 C++ 对照速查"
date: 2026-12-25
category: 技术
tags: [AIGC, 未审查]
summary: "结合 C++ 对照学习 Rust 的所有权、借用、生命周期和常用语法。"
---

> **AIGC 提醒｜未审查**：本文由 AI 生成，未经人工审查。

把装着提交记录的动态数组赋给另一个变量，再给新数组添一个元素。原数组里还有几条记录？

```cpp
#include <iostream>
#include <vector>

int main() {
    std::vector<int> a{10, 25};
    auto b = a;
    b.push_back(35);
    std::cout << a.size() << ' ' << b.size() << '\n';  // 2 3
}
```

把这段 C++ 直译成 Rust，最后一行会在编译时出错。

```rust
fn main() {
    let a = vec![10, 25];
    let mut b = a;
    b.push(35);
    println!("{} {}", a.len(), b.len()); // E0382，a 的值已经移走
}
```

C++ 的 `auto b = a;` 在这里调用 `vector` 的拷贝构造函数。Rust 的 `let mut b = a;` 把这个 `Vec` 的所有权交给了 `b`。如果两个数组都要留着，把这一行改成 `let mut b = a.clone();`，输出就同样是 `2 3`。如果只想看一眼长度，用 `&a` 借来读就够了。

**读 Rust 函数时，先看参数拿的是值、共享引用，还是可变引用。** 这三个选择决定了函数里能做什么，也决定了调用后原变量还能怎么用。

下文用 Rust 2024 Edition 和 C++17。标了错误码的代码块特意保留编译错误，其余程序可以独立运行。最后用 Rust 读一份比赛日志，输入和 [Python 篇](./python-reference.html) 相同。

| 从 C++ 带来的问题 | 跳到哪一节 |
| --- | --- |
| 哪些赋值会复制，哪些会移动？ | [复制与移动的区别](#复制与移动的区别) |
| 参数该写成值、引用还是切片？ | [同一组数据的三种传法](#同一组数据的三种传法) |
| 范围循环会消耗容器吗？ | [循环和迭代器](#循环和迭代器) |
| 怎样返回一个指向原文的字符串视图？ | [字符串切片和生命周期](#字符串切片和生命周期) |
| 怎么写出类似 `++counts[p]` 的效果？ | [常用容器与排序](#常用容器与排序) |
| 编译器提示借用冲突怎么办？ | [编译报错速查](#编译报错速查) |
| 想直接运行完整程序？ | [按提交记录计算罚时](#按提交记录计算罚时) |

## 建项目和运行

安装好支持 2024 Edition 的 Rust 工具链后，在终端执行下面几行。`cargo new` 会创建一个带有 `src/main.rs` 的项目。

```sh
cargo new score --edition 2024
cd score
cargo run
```

把任意一段完整的 Rust 示例替换到 `src/main.rs` 中，再从含有 `Cargo.toml` 的项目根目录运行命令。

| 命令 | 用途 |
| --- | --- |
| `cargo check` | 快速检查类型和借用等编译错误 |
| `cargo run` | 构建并运行调试版本 |
| `cargo build --release` | 构建优化版本 |
| `cargo test` | 运行测试 |
| `cargo fmt` | 用 rustfmt 整理格式 |
| `cargo clippy` | 用 Clippy 检查常见问题 |
| `rustc --edition 2024 main.rs` | 单独编译一个只依赖标准库的源文件 |

`Cargo.toml` 里写包名、版本、Edition 和依赖。`use std::collections::BTreeMap;` 把标准库里的类型名引入当前作用域，后面可以直接写 `BTreeMap`。`fmt` 和 `clippy` 需要工具链中有相应组件。

## 变量、类型和表达式

```rust
fn cost(minute: u32, wrong: u32) -> u32 {
    minute + 20 * wrong
}

fn main() {
    let minute = "35";
    let minute: u32 = minute.parse().expect("分钟数应为整数");
    let mut wrong = 0;
    wrong += 1;

    let total = cost(minute, wrong);
    let status = if total <= 60 { "一小时内" } else { "超过一小时" };
    println!("{total} 分钟，{status}"); // 55 分钟，一小时内
}
```

同名的第二个 `let minute` 创建了新绑定，可以把类型从 `&str` 换成 `u32`，这叫遮蔽。`wrong += 1` 修改已有变量，因此声明时要写 `mut`。`cost` 最后一行的表达式就是返回值，末尾加上分号会丢弃这个值，函数体得到 `()`，和要求的 `u32` 对不上。

| 想表达什么 | C++ | Rust |
| --- | --- | --- |
| 推导类型，之后能改 | `auto n = 3;` | `let mut n = 3;` |
| 只读的局部整数 | `const int n = 3;` | `let n = 3;` |
| 编译期常量 | `constexpr int WA = 20;` | `const WA: i32 = 20;` |
| 有符号、无符号 32 位整数 | `std::int32_t`、`std::uint32_t` | `i32`、`u32` |
| 长度和下标 | `std::size_t` | `usize` |
| 双精度浮点数 | `double` | `f64` |
| 长度为 3 的数组 | `std::array<int, 3> a{};` | `let a = [0_i32; 3];` |
| 解构一对值 | `auto [x, y] = pair;` | `let (x, y) = pair;` |
| 按条件取值 | `ok ? 1 : 0` | `if ok { 1 } else { 0 }` |
| 提前返回 | `return 0;` | `return 0;` |

两边的整数除法都向零截断，`-7 / 3` 得到 `-2`。Rust 要求 `if` 的条件是 `bool`，常见的 `if (n)` 要改成 `if n != 0`。`println!` 是宏，`{}` 用于普通显示，`{:?}` 方便查看数组、元组等值。

## 复制与移动的区别

### 哪些值赋给别人后还能用

```rust
fn main() {
    let x = 35;
    let y = x;
    println!("{x} {y}"); // 35 35

    let a = String::from("A");
    let mut b = a.clone();
    b.push_str(" AC");
    println!("{a} / {b}"); // A / A AC
}
```

`i32` 等实现了 `Copy` 的类型按值传递时会复制，原变量仍可用。`String` 和 `Vec<T>` 没有实现 `Copy`。对它们按值赋值、传参或返回时，要留意所有权去了哪里。`clone()` 在这里复制了字符串内容，长字符串要付出相应的时间和空间。

C++ 也能移动一个容器。下面的 `std::move(a)` 把表达式转换为右值，接下来构造 `b` 时才选中了移动构造函数。

```cpp
#include <iostream>
#include <utility>
#include <vector>

int main() {
    std::vector<int> a{10, 25};
    auto b = std::move(a);
    a = {70};
    std::cout << a.front() << ' ' << b.size() << '\n';  // 70 2
}
```

移动后的 `std::vector` 仍是有效对象，不能依赖它恰好为空。上面先给 `a` 重新赋值，再访问首元素。Rust 中若原绑定可变，也能在移走后重新赋值，但重新赋值之前读取旧值就会触发开头的 E0382。两边都能在离开作用域时自动释放局部对象持有的资源。C++ 常用 RAII 描述这种管理方式，Rust 中需要自定义清理逻辑时可以实现 `Drop`。

### 同一组数据的三种传法

```rust
fn earliest(times: &[u32]) -> Option<u32> {
    times.iter().copied().min()
}

fn delay(times: &mut [u32], delta: u32) {
    for t in times {
        *t += delta;
    }
}

fn into_seconds(times: Vec<u32>) -> Vec<u32> {
    times.into_iter().map(|t| t * 60).collect()
}

fn main() {
    let mut a = vec![10, 25];
    println!("{:?}", earliest(&a)); // Some(10)
    delay(&mut a, 5);
    println!("{a:?}");              // [15, 30]
    let seconds = into_seconds(a);
    println!("{seconds:?}");        // [900, 1800]
}
```

| 函数想做什么 | C++ 常见参数 | Rust 常见参数 |
| --- | --- | --- |
| 读取一段元素 | `const std::vector<int>& a` | `a: &[i32]` |
| 修改已有元素 | `std::vector<int>& a` | `a: &mut [i32]` |
| 给容器追加元素 | `std::vector<int>& a` | `a: &mut Vec<i32>` |
| 得到自己的容器 | `std::vector<int> a` | `a: Vec<i32>` |

表格按用途对应。Rust 的切片只描述一段连续元素，数组、动态数组和它们的子区间都能借成切片。`delay(&mut a[1..], 5)` 只改第二项及之后的元素。切片没有 `push`，因为改变容器长度需要访问容器本身。C++20 的 `std::span<const int>` 和 `std::span<int>` 更接近这两种切片。

### 为什么拿着第一个元素时不能 push

```rust
fn main() {
    let mut times = vec![10, 25];
    let first = &times[0];
    times.push(35);        // E0502，这里需要可变借用
    println!("{first}");   // 共享借用在这里还要用
}
```

`push` 可能触发扩容，原来的元素地址可能失效。C++ 的 `vector::push_back` 一旦引起重新分配，之前指向元素的引用和迭代器都会失效。Rust 在编译时就检查这里的借用是否冲突，即使预留了足够容量，这段写法也过不了。

在 C++ 里，`const auto& first = times[0];` 限制的是通过 `first` 进行的修改，仍然可以通过 `times` 给容器追加元素。此时程序员要自己判断 `first` 还能不能用。

Rust 对同一块数据允许同时存在多个普通共享借用，可变借用则需要独占访问。关键在于引用还会不会被用到。把 `println!` 移到 `push` 之前，最后一次读取就提前结束了。如果确实要在追加后打印原来的分钟数，直接复制这个整数即可。

```rust
fn main() {
    let mut times = vec![10, 25];
    let first = times[0];
    times.push(35);
    println!("{first} {times:?}"); // 10 [10, 25, 35]
}
```

## 循环和迭代器

```rust
fn main() {
    let mut names = vec![String::from("A"), String::from("B")];

    for (i, name) in names.iter().enumerate() {
        println!("{} {name}", i + 1);
    }
    for name in &mut names {
        name.push('!');
    }
    for name in names {
        println!("{name}");
    }
}
```

| 对 `Vec<String>` 的操作 | 循环变量的类型 | 循环后 |
| --- | --- | --- |
| `for s in &names` 或 `names.iter()` | `&String` | 可以继续使用容器 |
| `for s in &mut names` 或 `names.iter_mut()` | `&mut String` | 容器保留修改 |
| `for s in names` 或 `names.into_iter()` | `String` | 容器已被消耗 |

C++ 的 `for (auto s : names)` 在这个例子里会逐个复制字符串，原容器还能用。Rust 的 `for s in names` 把字符串逐个移出来。要读原容器，C++ 常写 `for (const auto& s : names)`，Rust 写 `for s in &names`。

```rust
fn main() {
    let times = [10, 25, 35, 70];
    let early: Vec<_> = times.iter()
        .copied()
        .filter(|&t| t < 60)
        .map(|t| t * 60)
        .collect();
    println!("{early:?}"); // [600, 1500, 2100]

    let sum: i32 = (1..=5).sum();
    println!("{sum}"); // 15
}
```

`1..5` 不含 5，`1..=5` 包含 5。上面 `iter()` 先产生整数引用，`copied()` 把整数复制出来。`filter` 要借用元素来判断是否保留，所以闭包参数写成 `|&t|` 来解构引用。后面的 `map` 直接接收整数。`collect()` 按左边指定的类型收集结果，`Vec<_>` 让编译器推断元素类型。

## 字符串切片和生命周期

```rust
fn first_word(line: &str) -> Option<&str> {
    line.split_whitespace().next()
}

fn longer<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() >= b.len() { a } else { b }
}

fn main() {
    let line = String::from("杭州 AC");
    let city = first_word(&line).unwrap();
    println!("{} {}", city.len(), city.chars().count()); // 6 2
    println!("{:?}", city.get(..1));                     // None
    println!("{}", longer(city, "AC"));                  // 杭州
}
```

`String` 自己持有可增长的 UTF-8 文本，`&str` 借用一段有效的 UTF-8 文本。可以先类比 C++ 的 `std::string` 和 `std::string_view`，再记住两处差别。

- `std::string` 可以装任意字节。Rust 的 `str` 要求有效 UTF-8。`len()` 统计字节，`chars().count()` 统计 Unicode 标量值。遇到组合字符或 emoji 时，后者也可能和肉眼看到的字数不同。
- Rust 会检查借用是否活得足够久。`first_word` 只有一个输入引用，返回值从哪里借来的可以省略。`longer` 可能返回两个输入中的任意一个，`'a` 把输入和返回值的有效范围关联起来。它不会让任何字符串多活一会儿。

`"杭州"` 的前 1 个字节截断了“杭”，`get(..1)` 返回 `None`，直接用 `&city[..1]` 会触发 panic。要拿第一个 Unicode 标量值，可以写 `city.chars().next()`。

如果文本在函数里临时拼出来，直接返回 `String`。下面这个函数试图返回指向局部变量的引用，函数一结束字符串就被释放了。

```rust
fn label<'a>(p: &str) -> &'a str {
    let text = format!("题目 {p}");
    &text // E0515
}

fn main() {}
```

修正后可以写成 `fn label(p: &str) -> String { format!("题目 {p}") }`。调用方接手新字符串，自然就能继续使用它。

## 常用容器与排序

| 用途 | C++ | Rust |
| --- | --- | --- |
| 动态数组 | `std::vector<T>` | `Vec<T>` |
| 双端队列 | `std::deque<T>` | `VecDeque<T>` |
| 有序映射 | `std::map<K, V>` | `BTreeMap<K, V>` |
| 哈希映射 | `std::unordered_map<K, V>` | `HashMap<K, V>` |
| 去重 | `std::set<T>`、`std::unordered_set<T>` | `BTreeSet<T>`、`HashSet<T>` |
| 默认取最大值的堆 | `std::priority_queue<T>` | `BinaryHeap<T>` |
| 排序，不要求保留等值项顺序 | `std::sort(a.begin(), a.end())` | `a.sort_unstable()` |
| 稳定排序 | `std::stable_sort(a.begin(), a.end())` | `a.sort()` |

`Vec` 在预导入的类型里，表中其余 Rust 容器可以从 `std::collections` 引入。记录每道题出现的次数时，C++ 常写 `++counts[p]`。Rust 中对映射用下标读取一个不存在的键会 panic，想在缺键时插入初值可以用 `entry`。

```rust
use std::collections::BTreeMap;

fn main() {
    let mut counts = BTreeMap::new();
    for p in ["B", "A", "A"] {
        *counts.entry(p).or_insert(0) += 1;
    }
    println!("{:?}", counts.get("C")); // None
    for (p, n) in &counts {
        println!("{p} {n}"); // 先 A 2，再 B 1
    }
}
```

`or_insert(0)` 返回指向计数的可变引用，前面的 `*` 让加法作用在计数上。`get` 只查询，不会创建 C 题。想按通过数降序、罚时升序排名，可以只反转第一个排序键。

```rust
use std::cmp::Reverse;

fn main() {
    let mut scores = [("Lin", 2, 80), ("Yu", 3, 120), ("He", 2, 60)];
    scores.sort_by_key(|row| (Reverse(row.1), row.2));
    for (name, _, _) in scores {
        println!("{name}"); // Yu、He、Lin
    }
}
```

## 结构体、枚举和方法

C++ 里可以把成员函数写进 `struct`，Rust 把字段放在 `struct` 里，把方法放到 `impl` 里。`&self` 借用当前对象，`&mut self` 可以修改它，`self` 按值取得它。没有接收者的关联函数通过 `类型名::函数名` 调用。

```rust
enum Verdict {
    Wrong,
    Accepted(u32),
}

#[derive(Default)]
struct State {
    wrong: u32,
    accepted: Option<u32>,
}

impl State {
    fn submit(&mut self, verdict: Verdict) {
        if self.accepted.is_some() {
            return;
        }
        match verdict {
            Verdict::Wrong => self.wrong += 1,
            Verdict::Accepted(t) => self.accepted = Some(t),
        }
    }

    fn cost(&self) -> Option<u32> {
        self.accepted.map(|t| t + 20 * self.wrong)
    }
}

fn main() {
    let mut a = State::default();
    a.submit(Verdict::Wrong);
    a.submit(Verdict::Accepted(35));
    println!("{:?}", a.cost()); // Some(55)
}
```

`Accepted(u32)` 直接携带通过时间。C++ 的 `enum class` 只表示枚举值，想让不同分支携带不同数据，可以考虑 `std::variant`。Rust 用 `match` 解开数据，编译器会检查分支有没有遗漏。

`#[derive(Default)]` 给这个结构体生成默认值，整数从 0 开始，`Option` 从 `None` 开始。`Default` 是一个 trait，约定类型怎样提供默认值。泛型参数也可以用 trait 限定，例如 `T: Ord` 表示这里需要能做全序比较的类型。

```rust
fn best<T: Ord>(a: &[T]) -> Option<&T> {
    a.iter().min()
}

fn main() {
    println!("{:?}", best(&[35, 25, 70])); // Some(25)
    println!("{:?}", best(&["B", "A"]));   // Some("A")
}
```

这个函数和 C++ 函数模板一样，可以让不同类型共用一份实现。返回引用就不用复制元素。若传入 `f64` 会遇到约束问题，因为浮点数有 NaN，`f64` 没有实现 `Ord`。

## Option、Result 和问号

| 问题 | 类型 | 可能的值 |
| --- | --- | --- |
| 这道题通过了吗 | `Option<u32>` | `Some(0)` 表示第 0 分钟通过，`None` 表示还没过 |
| 这串文本能转成整数吗 | `Result<u32, ParseIntError>` | `Ok(35)` 或 `Err(错误信息对应的对象)` |
| 切片里有第 4 个元素吗 | `a.get(3)` 返回 `Option<&T>` | `Some(引用)` 或 `None` |

`Option<T>` 可以和 C++17 的 `std::optional<T>` 对照。`Result<T, E>` 在 C++23 里有相近的 `std::expected<T, E>`。两种 Rust 类型都可以用 `match` 分情况处理。

```rust
use std::num::ParseIntError;

fn seconds(raw: &str) -> Result<u64, ParseIntError> {
    let minute = raw.parse::<u32>()?;
    Ok(u64::from(minute) * 60)
}

fn main() {
    for raw in ["35", "xx"] {
        match seconds(raw) {
            Ok(n) => println!("{n} 秒"),
            Err(e) => println!("无法读取 {raw}，{e}"),
        }
    }
}
```

`parse::<u32>()` 指定要解析的目标类型。这里的 `?` 遇到 `Ok` 就取出整数，遇到 `Err` 就提前把错误返回给调用者。`main` 处理完这一行的错误后仍可继续循环。`unwrap()` 和 `expect("说明")` 在 `Err` 或 `None` 上会 panic，处理外部输入时最好给出出错的行号和内容。

## 编译报错速查

| 错误码 | 先看哪里 | 常见改法 |
| --- | --- | --- |
| `E0382` | 哪次赋值或传参移走了值 | 只读就传引用，确实需要独立副本再 `clone()` |
| `E0596` | 绑定或参数是否允许修改 | 需要改变量时加 `mut`，要改借来的数据时看参数是否应为 `&mut T` |
| `E0502` | 共享引用最后在哪一行使用 | 调整读写顺序，或先取出需要的值 |
| `E0515` | 返回值是否指向局部变量 | 返回拥有数据的值，或从调用者提供的数据中借用 |
| `E0308` | 报错里的 expected 和 found | 看末尾分号、整数类型，以及拿到的是 `T` 还是 `&T` |
| `E0282` | 编译器在哪一步无法推断类型 | 给变量加类型标注，或写 `collect::<Vec<_>>()` |

例如运行 `rustc --explain E0502`，可以直接查看编译器给出的解释和例子。

## 按提交记录计算罚时

在 `score` 项目根目录新建 UTF-8 编码的 `log.txt`，让它和 `Cargo.toml` 放在一起。每行按时间先后给出分钟数、题号和结果。分钟数是 0 到 300 的十进制整数，题号是单个大写英文字母，结果为 `WA` 或 `AC`。空行跳过。

```text
10 A WA
25 B AC
35 A AC
48 A WA
60 C WA
70 B AC
```

每题只算第一次 `AC` 的时间，加上此前每次 `WA` 的 20 分钟。已经通过的题跳过后续提交，始终没通过的题不计罚时。最后按题号输出。

这里用 `BTreeMap` 保存每道题的状态，遍历时题号已经排好序。题号只占一个 ASCII 字符，直接用 `char` 作键。读取每行时借用原文，解析完成后，计分表里就只剩下它自己持有的数据。

把 `src/main.rs` 的内容替换成下面的代码。

```rust
use std::collections::BTreeMap;
use std::fs;

#[derive(Default)]
struct State {
    wrong: u64,
    accepted: Option<u64>,
}

impl State {
    fn cost(&self) -> Option<u64> {
        self.accepted.map(|t| t + 20 * self.wrong)
    }
}

fn parse_line(line: &str) -> Option<(u64, char, &str)> {
    let mut fields = line.split_whitespace();
    let raw = fields.next()?;
    let problem = fields.next()?;
    let verdict = fields.next()?;
    if fields.next().is_some() || !raw.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let minute = raw.parse::<u64>().ok()?;
    let p = problem.chars().next()?;
    if minute > 300 || problem.len() != 1 || !p.is_ascii_uppercase() {
        return None;
    }
    if !matches!(verdict, "WA" | "AC") {
        return None;
    }
    Some((minute, p, verdict))
}

fn score(text: &str) -> Result<BTreeMap<char, State>, String> {
    let mut states = BTreeMap::<char, State>::new();
    for (i, line) in text.lines().enumerate() {
        if line.trim().is_empty() {
            continue;
        }
        let (t, p, v) = parse_line(line)
            .ok_or_else(|| format!("第 {} 行格式有误：{line}", i + 1))?;
        let state = states.entry(p).or_default();
        if state.accepted.is_some() {
            continue;
        }
        if v == "WA" {
            state.wrong += 1;
        } else {
            state.accepted = Some(t);
        }
    }
    Ok(states)
}

fn main() -> Result<(), String> {
    let text = fs::read_to_string("log.txt")
        .map_err(|e| format!("读取 log.txt 失败，{e}"))?;
    let states = score(&text)?;
    let mut solved = 0;
    let mut total = 0;
    for (p, state) in &states {
        match state.cost() {
            Some(cost) => {
                println!("{p} {cost}");
                solved += 1;
                total += cost;
            }
            None => println!("{p} 未通过"),
        }
    }
    println!("通过 {solved} 题，罚时 {total} 分钟");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepted_at_zero() {
        let states = score("0 A AC\n1 A WA").unwrap();
        assert_eq!(states[&'A'].cost(), Some(0));
        assert_eq!(states[&'A'].wrong, 0);
    }

    #[test]
    fn never_accepted() {
        let states = score("5 C WA\n6 C WA").unwrap();
        assert_eq!(states[&'C'].cost(), None);
        assert_eq!(states[&'C'].wrong, 2);
    }
}
```

在项目根目录运行 `cargo run`，输出如下。

```text
A 55
B 25
C 未通过
通过 2 题，罚时 80 分钟
```

顺着 A 题看一遍。第一次遇到 A，`or_default()` 插入初始状态并借出可变引用，错误数加到 1。第二次遇到 A，`accepted` 变成 `Some(35)`。第三次遇到 A，`continue` 跳过后续处理。最后 `cost()` 算出 `35 + 20 = 55`。

这里两处 `?` 的作用可以对照着看。`parse_line` 里缺一列就返回 `None`，`score` 通过 `ok_or_else` 把 `None` 转成带行号的 `Err`，再由 `?` 返回。把第二行改成 `xx B AC`，就能看到具体是哪行格式有误。

运行 `cargo test` 可以单独检查第 0 分钟通过和一直没通过这两种情况。再把原始样例最后一行换成 `70 C AC`，这时 C 的罚时为 `70 + 20 = 90`，总计通过 3 题、罚时 170 分钟。

## 继续查阅

- [The Rust Programming Language · 引用与借用](https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html) 和 [Vec 的访问与扩容](https://doc.rust-lang.org/book/ch08-01-vectors.html) 可以配合 E0502 的例子阅读。
- [Rust 标准库 · Iterator](https://doc.rust-lang.org/std/iter/trait.Iterator.html) 可以查每个适配器的参数类型和示例。
- cppreference 的 [std::move](https://en.cppreference.com/w/cpp/utility/move.html) 与 [vector::push_back](https://en.cppreference.com/w/cpp/container/vector/push_back.html) 分别说明移动后的对象状态和引用失效条件。

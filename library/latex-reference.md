---
id: latex-reference
title: "LaTeX 常用指令与排版速查"
date: 2026-12-25
category: 技术
tags: [AIGC, 未审查]
summary: "常用数学公式、矩阵、对齐和中文作业模板。"
---

> **AIGC 提醒｜未审查**：本文由 AI 生成，未经人工审查。

写 $x_{i+1}^2$ 时，最容易漏掉的是哪一对括号？把 `x_{i+1}^2` 写成 `x_i+1^2`，就会得到 $x_i+1^2$。下标只剩下 $i$，平方也跑到了 $1$ 上。

这篇笔记把常用写法和效果放在一起。**表格里的源码可以直接放进公式，带 `$$` 的代码块可以整段复制到 Obsidian。** 最后一节给出独立的 `.tex` 文件，适合排一份中文作业。

## 先选公式放在哪里

写在句子里，用一对 `$`。比如下面这句。

```markdown
当 $A\mathbf{v}=\lambda\mathbf{v}$ 且 $\mathbf{v}\ne\mathbf{0}$ 时，$\mathbf{v}$ 是 $A$ 的特征向量。
```

当 $A\mathbf{v}=\lambda\mathbf{v}$ 且 $\mathbf{v}\ne\mathbf{0}$ 时，$\mathbf{v}$ 是 $A$ 的特征向量。

公式里有分式、求和或矩阵时，可以用 `$$` 单独排一行。让两端的 `$$` 各占一行，后面再加内容也方便。

```latex
$$
\lambda=\frac{\mathbf{v}^{\mathsf T}A\mathbf{v}}
              {\mathbf{v}^{\mathsf T}\mathbf{v}}
$$
```

$$
\lambda=\frac{\mathbf{v}^{\mathsf T}A\mathbf{v}}
              {\mathbf{v}^{\mathsf T}\mathbf{v}}
$$

这里假定 $\mathbf{v}$ 是实特征向量。分子和分母在源码里分了两行，排出来仍是一个分式。要让推导真正换行，见下文的 `aligned`。

> 在 `.tex` 文档里，行内公式常写成 `\(x^2\)`，无编号的独立公式常写成 `\[x^2\]`。Markdown 里的三反引号只用来展示源码，想看到公式效果时，复制里面的内容即可。

## 上下标、分式与括号

读一条指令时，先找反斜杠后的名字，再看它需要几个参数。比如 `\frac{a}{b}` 的两组花括号分别装分子和分母。`\sqrt[3]{x}` 的方括号给出根指数，省略它就是平方根。

| 用途 | 源码 | 效果 |
| --- | --- | --- |
| 上标和下标 | `a_{ij}^{(k)}` | $a_{ij}^{(k)}$ |
| 指数里再写分式 | `e^{-\frac{x^2}{2}}` | $e^{-\frac{x^2}{2}}$ |
| 平方根、三次根 | `\sqrt{x},\ \sqrt[3]{x}` | $\sqrt{x},\ \sqrt[3]{x}$ |
| 分式 | `\frac{a+b}{c+d}` | $\frac{a+b}{c+d}$ |
| 行内用大分式 | `\dfrac{1}{2}` | $\dfrac{1}{2}$ |
| 组合数 | `\binom{n}{k}` | $\binom{n}{k}$ |
| 显示花括号 | `\{1,2,3\}` | $\{1,2,3\}$ |
| 绝对值 | `\lvert x\rvert` | $\lvert x\rvert$ |
| 范数 | `\lVert v\rVert_2` | $\lVert v\rVert_2$ |
| 内积 | `\langle u,v\rangle` | $\langle u,v\rangle$ |
| 向下、向上取整 | `\lfloor x\rfloor,\ \lceil x\rceil` | $\lfloor x\rfloor,\ \lceil x\rceil$ |

括号太矮时，用 `\left` 和 `\right` 让它们跟着内容变高。比较下面两个写法，左边用了普通括号，右边用了自动伸缩的括号。

```latex
$$
(\frac{1+x}{1-x})^2
\qquad
\left(\frac{1+x}{1-x}\right)^2
$$
```

$$
(\frac{1+x}{1-x})^2
\qquad
\left(\frac{1+x}{1-x}\right)^2
$$

只想在右边画一条求值竖线，可以用 `\left.` 占住左边的位置。这个点不会显示出来。

```latex
$$
\left.\frac{x^3}{3}\right|_0^2=\frac{8}{3}
$$
```

$$
\left.\frac{x^3}{3}\right|_0^2=\frac{8}{3}
$$

## 常用符号与希腊字母

| 用途 | 源码 | 效果 |
| --- | --- | --- |
| 正负、乘除 | `\pm \mp \times \div \cdot` | $\pm \mp \times \div \cdot$ |
| 不等与近似 | `\ne \le \ge \approx \equiv` | $\ne \le \ge \approx \equiv$ |
| 趋于、映射 | `\to \infty,\ x\mapsto x^2` | $\to \infty,\ x\mapsto x^2$ |
| 推出、等价 | `\Rightarrow \Leftrightarrow` | $\Rightarrow \Leftrightarrow$ |
| 任意、存在 | `\forall x\,\exists y` | $\forall x\,\exists y$ |
| 属于、不属于 | `\in \notin` | $\in \notin$ |
| 包含、交、并、差 | `\subseteq \cap \cup \setminus` | $\subseteq \cap \cup \setminus$ |
| 空集、实数、复数 | `\varnothing \mathbb{R} \mathbb{C}` | $\varnothing \mathbb{R} \mathbb{C}$ |
| 平行、垂直、角度 | `\parallel \perp 90^\circ` | $\parallel \perp 90^\circ$ |
| 省略号 | `\ldots \cdots \vdots \ddots` | $\ldots \cdots \vdots \ddots$ |
| 小写字母 | `\alpha \beta \gamma \delta` | $\alpha \beta \gamma \delta$ |
| 常见变体 | `\epsilon \varepsilon \phi \varphi` | $\epsilon \varepsilon \phi \varphi$ |
| 极坐标 | `\rho \theta \pi` | $\rho \theta \pi$ |
| 特征值与统计量 | `\lambda \mu \sigma \omega` | $\lambda \mu \sigma \omega$ |
| 大写字母 | `\Gamma \Delta \Sigma \Omega` | $\Gamma \Delta \Sigma \Omega$ |

`\Sigma` 是字母 $\Sigma$，`\sum` 是能挂上求和范围的运算符 $\sum_{i=1}^n$。类似地，`\Pi` 是 $\Pi$，`\prod` 是 $\prod_{i=1}^n$。

## 字体、重音与间距

| 用途 | 源码 | 效果 |
| --- | --- | --- |
| 粗体向量、带箭头的向量 | `\mathbf{v},\ \vec{v}` | $\mathbf{v},\ \vec{v}$ |
| 粗体希腊字母 | `\boldsymbol{\theta}` | $\boldsymbol{\theta}$ |
| 转置、逆矩阵 | `A^{\mathsf T},\ A^{-1}` | $A^{\mathsf T},\ A^{-1}$ |
| 花体、双线体 | `\mathcal{L},\ \mathbb{N}` | $\mathcal{L},\ \mathbb{N}$ |
| 平均值、估计值 | `\bar{x},\ \hat{\beta}` | $\bar{x},\ \hat{\beta}$ |
| 一阶、二阶时间导数 | `\dot{x},\ \ddot{x}` | $\dot{x},\ \ddot{x}$ |
| 长横线、长箭头 | `\overline{AB},\ \overrightarrow{AB}` | $\overline{AB},\ \overrightarrow{AB}$ |
| 下方加注释 | `\underbrace{a+\cdots+a}_{n}` | $\underbrace{a+\cdots+a}_{n}$ |
| 单位用正体 | `9.8\,\mathrm{m/s^2}` | $9.8\,\mathrm{m/s^2}$ |
| 公式中插入文字 | `x=0\quad\text{or}\quad x=1` | $x=0\quad\text{or}\quad x=1$ |

直接写 `sin x` 得到 $sin x$，三个字母看起来像三个变量相乘。用 `\sin x` 才能排出 $\sin x$。同理还有 `\cos`、`\ln`、`\log`、`\det` 和 `\max`。没有现成命令的函数名可以写成 `\operatorname{rank}(A)`，得到 $\operatorname{rank}(A)$。

数学模式通常忽略源码中的普通空格。想把两个量分开，可以按需要选间距。

| 间距 | 源码 | 效果 |
| --- | --- | --- |
| 缩紧 | `a\!b` | $a\!b$ |
| 默认 | `ab` | $ab$ |
| 小间距 | `a\,b` | $a\,b$ |
| 较宽 | `a\;b` | $a\;b$ |
| 1 em、2 em | `a\quad b\qquad c` | $a\quad b\qquad c$ |

## 极限、求和与积分

同一条公式放在行内和单独一行时，求和上下限的位置可能不同。行内的 `\sum_{k=1}^n k` 是 $\sum_{k=1}^n k$，单独成行时上下限会移到求和号的正上方和正下方。

```latex
$$
\sum_{k=1}^{n} k = \frac{n(n+1)}{2}
$$
```

$$
\sum_{k=1}^{n} k = \frac{n(n+1)}{2}
$$

| 用途 | 源码 | 效果 |
| --- | --- | --- |
| 极限 | `\lim_{x\to 0}\frac{\sin x}{x}` | $\lim_{x\to 0}\frac{\sin x}{x}$ |
| 右极限 | `\lim_{x\to 0^+} f(x)` | $\lim_{x\to 0^+} f(x)$ |
| 连乘 | `\prod_{k=1}^n k=n!` | $\prod_{k=1}^n k=n!$ |
| 一阶导数 | `f'(x)=\frac{\mathrm{d}y}{\mathrm{d}x}` | $f'(x)=\frac{\mathrm{d}y}{\mathrm{d}x}$ |
| 二阶偏导 | `\frac{\partial^2 f}{\partial x^2}` | $\frac{\partial^2 f}{\partial x^2}$ |
| 梯度 | `\nabla f` | $\nabla f$ |
| 定积分 | `\int_a^b f(x)\,\mathrm{d}x` | $\int_a^b f(x)\,\mathrm{d}x$ |
| 二重积分 | `\iint_D f\,\mathrm{d}A` | $\iint_D f\,\mathrm{d}A$ |

写极坐标下的面积时，先写 `\int`，用下标和上标标出角度范围，再补上被积函数和微分。比如半径为 $R$ 的圆，沿角度从 $0$ 扫到 $2\pi$。

```latex
$$
S=\frac{1}{2}\int_0^{2\pi} R^2\,\mathrm{d}\theta
 =\pi R^2
$$
```

$$
S=\frac{1}{2}\int_0^{2\pi} R^2\,\mathrm{d}\theta
 =\pi R^2
$$

这里的 `\,` 给微分前面留了一点空隙，`\mathrm{d}` 让字母 $\mathrm{d}$ 保持直立。

## 矩阵、列向量与行列式

记住两个符号就能写矩阵。`&` 切到下一列，`\\` 切到下一行。列向量每行只有一个元素，所以只用 `\\` 就够了。

```latex
$$
A=\begin{pmatrix}
  2 & 1 \\
  1 & 2
\end{pmatrix},
\quad
\mathbf{v}=\begin{pmatrix}
  1 \\
  1
\end{pmatrix}
$$
```

$$
A=\begin{pmatrix}
  2 & 1 \\
  1 & 2
\end{pmatrix},
\quad
\mathbf{v}=\begin{pmatrix}
  1 \\
  1
\end{pmatrix}
$$

替换 `\begin{...}` 和 `\end{...}` 里的名字，就能换掉矩阵两侧的括号。

| 环境名 | 外观 | 效果 |
| --- | --- | --- |
| `matrix` | 无括号 | $\begin{matrix}a&b\\c&d\end{matrix}$ |
| `pmatrix` | 圆括号 | $\begin{pmatrix}a&b\\c&d\end{pmatrix}$ |
| `bmatrix` | 方括号 | $\begin{bmatrix}a&b\\c&d\end{bmatrix}$ |
| `Bmatrix` | 花括号 | $\begin{Bmatrix}a&b\\c&d\end{Bmatrix}$ |
| `vmatrix` | 单竖线 | $\begin{vmatrix}a&b\\c&d\end{vmatrix}$ |
| `Vmatrix` | 双竖线 | $\begin{Vmatrix}a&b\\c&d\end{Vmatrix}$ |

写增广矩阵时，可以用 `array` 自己指定列格式。`{cc|c}` 表示三列都居中，第二列和第三列之间加一条竖线。换成 `l` 或 `r` 就是左对齐或右对齐。

```latex
$$
\left[
\begin{array}{cc|c}
  2 & 1 & 3 \\
  1 & 2 & 3
\end{array}
\right]
$$
```

$$
\left[
\begin{array}{cc|c}
  2 & 1 & 3 \\
  1 & 2 & 3
\end{array}
\right]
$$

## 多行推导与等号对齐

接着算上面矩阵的特征值。把每行的 `&` 都放在等号前面，`aligned` 就会把等号排成一列。行列式内部也有 `&` 和 `\\`，它们只管 `vmatrix` 里面的两行两列。

```latex
$$
\begin{aligned}
\det(A-\lambda I)
  &= \begin{vmatrix}
       2-\lambda & 1 \\
       1 & 2-\lambda
     \end{vmatrix} \\
  &= (2-\lambda)^2-1 \\
  &= (\lambda-1)(\lambda-3).
\end{aligned}
$$
```

$$
\begin{aligned}
\det(A-\lambda I)
  &= \begin{vmatrix}
       2-\lambda & 1 \\
       1 & 2-\lambda
     \end{vmatrix} \\
  &= (2-\lambda)^2-1 \\
  &= (\lambda-1)(\lambda-3).
\end{aligned}
$$

令行列式等于零，得到 $\lambda=1$ 或 $\lambda=3$。代入前面的列向量验证一下。

```latex
$$
A\mathbf{v}
=\begin{pmatrix}3\\3\end{pmatrix}
=3\mathbf{v}
$$
```

$$
A\mathbf{v}
=\begin{pmatrix}3\\3\end{pmatrix}
=3\mathbf{v}
$$

所以 $\mathbf{v}$ 对应的是特征值 $3$。如果只想让几行公式各自居中，可以改用 `gathered`，去掉对齐用的 `&`，保留换行用的 `\\`。

## 分段函数与方程组

`cases` 自带左花括号。写分段函数时，左列写函数值，右列写条件。例子里的 `[4pt]` 给第一行下面多留了 4 磅，避免分式和下一行挨得太近。

```latex
$$
f(x)=
\begin{cases}
  \dfrac{\sin x}{x}, & x\ne 0, \\[4pt]
  1,                 & x=0.
\end{cases}
$$
```

$$
f(x)=
\begin{cases}
  \dfrac{\sin x}{x}, & x\ne 0, \\[4pt]
  1,                 & x=0.
\end{cases}
$$

方程组也要左花括号，但通常希望等号对齐。这时可以把 `aligned` 放在 `\left\{` 和 `\right.` 之间。下面就是前面增广矩阵对应的方程组。

```latex
$$
\left\{
\begin{aligned}
  2x+y &= 3, \\
  x+2y &= 3.
\end{aligned}
\right.
$$
```

$$
\left\{
\begin{aligned}
  2x+y &= 3, \\
  x+2y &= 3.
\end{aligned}
\right.
$$

## 公式显示不对时怎么查

| 现象 | 先看哪里 |
| --- | --- |
| `x^12` 变成 $x^12$ | 多位指数要分组，写成 `x^{12}` 才是 $x^{12}$。 |
| `\alphax` 无法识别 | 用空格结束命令名，`\alpha x` 得到 $\alpha x$。 |
| 集合的花括号消失了 | `{...}` 用来分组，要显示括号就写 `\{...\}`。 |
| 公式在 Markdown 表格里被拆成两列 | 绝对值用 `\lvert x\rvert`，条件概率用 `P(A\mid B)`。 |
| 矩阵只排出一行 | 检查行尾是否有两根反斜杠 `\\`，再数每行的 `&`。 |
| 一长串推导全都报错 | 先只留第一行，逐行添回。检查每对 `\left` 和 `\right` 是否在同一行内闭合。 |
| 复制后只显示源码 | 检查公式外面是否还包着反引号，以及当前编辑器是否开启了数学公式渲染。 |

## 附录：用 LaTeX 排一份中文作业

前面的公式可以直接写进支持数学渲染的 Markdown 笔记。要交 PDF 时，可以把下面的内容保存成 `main.tex`，在装有 `ctex` 和 Fandol 字体的 TeX 环境里用 XeLaTeX 编译。首次编译生成编号，再编译一次就能更新引用。

```latex
\documentclass[UTF8,12pt,a4paper,fontset=fandol]{ctexart}
\usepackage{amsmath,amssymb}
\usepackage[margin=2.5cm]{geometry}

\title{线性代数作业}
\author{姓名}
\date{\today}

\begin{document}
\maketitle

\section{特征值与特征向量}
给定矩阵 \(A\) 和向量 \(\mathbf{v}\)。
\[
  A=\begin{pmatrix}2&1\\1&2\end{pmatrix},
  \qquad
  \mathbf{v}=\begin{pmatrix}1\\1\end{pmatrix}.
\]

\subsection{计算}
\begin{equation}
  \label{eq:eigen}
  \begin{aligned}
    A\mathbf{v}
      &= \begin{pmatrix}2+1\\1+2\end{pmatrix} \\
      &= 3\mathbf{v}.
  \end{aligned}
\end{equation}

由式~\eqref{eq:eigen} 可知，\(\mathbf{v}\) 是特征值 \(3\)
对应的一个特征向量。

\end{document}
```

`\begin{document}` 之前是导言区，用来选文档类型、加载宏包、设置页边距。正文从 `\begin{document}` 开始，到 `\end{document}` 结束。

| 想排出什么 | 在 `.tex` 里怎么写 |
| --- | --- |
| 一级、二级标题 | `\section{标题}`、`\subsection{小标题}` |
| 不编号的标题 | `\section*{补充说明}` |
| 粗体、强调 | `\textbf{结论}`、`\emph{关键词}` |
| 新段落 | 源码中间留一个空行。普通正文中的单个换行通常不会另起一段。 |
| 编号列表 | `\begin{enumerate}\item 第一项 \item 第二项\end{enumerate}` |
| 无序列表 | 把上面的两个 `enumerate` 都换成 `itemize`。 |
| 注释 | `%` 后面直到行尾的内容不参与排版。 |
| 正文中的特殊字符 | `\%`、`\_`、`\&`、`\#`、`\$` 分别输出相应符号。 |

模板把 `aligned` 放在 `equation` 里面，所以整段推导共用一个编号。想让每行都有自己的编号，可以直接用 `align` 替换这两层环境，在每行末尾的 `\\` 前分别写 `\label{...}`。引用时用 `\eqref{...}`，以后在前面插入新公式，重新编译就能更新编号。

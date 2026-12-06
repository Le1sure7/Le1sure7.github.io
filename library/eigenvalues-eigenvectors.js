posts.push({
  id: 'eigenvalues-eigenvectors',
  title: '从特征值和特征向量获得矩阵变化空间的性质',
  titleEn: 'Use the Eigenvalues and Eigenvectors to Learn Characters of the Transformation of a Matrix in Space',
  category: '数学',
  tags: ['线性代数', '特征值', '特征向量'],
  date: '2026-12-06',
  summary: '从实特征值的方向缩放出发，结合不变子空间理解矩阵对角化，以及共轭复特征值对应的平面旋转与缩放。',
  markdown: `
学习 *Section 5.1 - 5.3* 的时候一直在思考特征值和特征向量有什么意义，**尤其是*PCA和特征值是有联系的话，特征值在空间中到底有什么意义***。今天写作业的时候，有点顿悟了，写下这篇Blog来强化自己同时做一个记录、分享。希望对读者有所帮助吧。（\\*＾-＾\\*）

- 写的时候已经大半夜（1点）了，为了防止睡觉后遗忘，熬夜写下这篇，若有错误，请指正。同时，中文术语不是很懂，如果有术语不准确也请谅解。 (●'◡'●)

# 在实数空间中

## 单个特征向量的空间意义

在实数范围中，特征值和特征向量有如下的性质

$$
A\\mathbf v=\\lambda\\mathbf v
$$

在空间上，即为：
 **$A$ 变化对于在 $\\mathbf v$ 方向上的向量，不改变其方向，只有长度上的数乘 $\\lambda$ 变化。（其中负号可视为长度为负）**
![特征向量与一般向量变换前后的对比](<media/Linear Algebra/Nov_6/Real-Single.svg>)
- $\\mathbf u$ 一般向量，$\\mathbf v$ 特征向量

## 多个特征向量张成空间的意义

例如：

$$
A=\\begin{pmatrix}2&0\\\\0&0.5\\end{pmatrix} 
$$

它有两个线性无关的特征向量：

$$
\\mathbf v_1=\\begin{pmatrix}1\\\\0\\end{pmatrix}, \\quad \\lambda_1=2 
$$

$$
\\mathbf v_2=\\begin{pmatrix}0\\\\1\\end{pmatrix}, \\quad \\lambda_2=0.5 
$$

$\\mathbf v_1$ 和 $\\mathbf v_2$ 线性无关，构成 $A$ 的basis，故任意向量都可以分解为：

$$
\\mathbf x=a\\mathbf v_1+b\\mathbf v_2 
$$

经过线性变换：

$$
\\begin{aligned} A\\mathbf x &=aA\\mathbf v_1+bA\\mathbf v_2\\\\ &=2a\\mathbf v_1+0.5b\\mathbf v_2 \\end{aligned} 
$$

![两个实特征方向上的独立缩放](<media/Linear Algebra/Nov_6/Real-Multi.svg>)

因此，如果能够找到一组由特征向量构成的基，那么一个复杂的线性变换，就可以理解为沿各个特征方向独立进行缩放。

**这也就是矩阵对角化的几何意义：**
![换基前后矩阵变换的对角化示意图](<media/Linear Algebra/Nov_6/Diagonal.png>)
- 通过变化基坐标，实现将复杂的线性变化转化为空间中沿各个坐标轴独立进行的长度数乘（伸缩）变化。（类似高中平面几何中的旋转坐标轴）

# AIGC | Invariant Subspace（不变子空间）

- 这只是个简单的概念，但是书上有，而且强相关，故在此给出（不放前面考虑到只有概念会有点干燥、难理解，但是后面的内容相关性又很强，不得已放中间了）

设 $T:V\\to V$ 是一个线性变换，$W$ 是 $V$ 的子空间。

如果对于任意 $w\\in W$，都有

$$\\boxed{T(w)\\in W}$$

则称 $W$ 是 $T$ 的 **不变子空间（Invariant Subspace）**。

简写为：

$$\\boxed{T(W)\\subseteq W}$$

## Example

设

$$ A=\\begin{pmatrix} 2&1&0\\\\ 1&2&0\\\\ 0&0&3 \\end{pmatrix}$$

取子空间

$$ W=\\left\\{\\begin{pmatrix}x\\\\y\\\\0\\end{pmatrix}:x,y\\in\\mathbb R\\right\\} $$

对于任意 $w\\in W$：

$$
 Aw=\\begin{pmatrix} 2&1&0\\\\ 1&2&0\\\\ 0&0&3 \\end{pmatrix} \\begin{pmatrix}x\\\\y\\\\0\\end{pmatrix} =\\begin{pmatrix}2x+y\\\\x+2y\\\\0\\end{pmatrix}
$$

第三个分量始终为零，因此 **$xy$** 平面是一个不变子空间。

## 与特征向量的关系

如果 \\(v\\) 是特征向量，那么

$$
 T(v)=\\lambda v
$$

所以

$$
 W=\\operatorname{span}\\{v\\}
$$

一定是一个一维不变子空间。

**!!! Notice !!!** :
- **一维不变子空间由特征向量张成，但高维不变子空间中的非零向量不一定都是特征向量。**

另外，不变并不意味着 $T(W) = W$，只要求 $T(W)\\subseteq W$，即变换后不离开原来的子空间。

# 在复数空间中

## 单个特征向量

将特征值写成极坐标形式：

$$
\\lambda=a+bi=re^{i\\theta}
$$

其中

$$
 r=|\\lambda|=\\sqrt{a^2+b^2} 
$$
于是

$$
 A\\mathbf v=re^{i\\theta}\\mathbf v 
$$

- $r$：缩放倍数，$\\theta$：相位旋转角度。
![复特征值对应的旋转和缩放](<media/Linear Algebra/Nov_6/Complex-Single.svg>)

### AIGC | 为什么旋转后仍然是特征向量？

这是实数空间与复数空间最重要的区别之一。

在实数空间中：

$$ \\operatorname{span}_{\\mathbb R}\\{\\mathbf v\\} =\\{a\\mathbf v:a\\in\\mathbb R\\}$$

是一条实直线。

而在复数空间中：

$$ \\begin{aligned} \\operatorname{span}_{\\mathbb C}\\{\\mathbf v\\} &=\\{(a+bi)\\mathbf v:a,b\\in\\mathbb R\\}\\\\ &=\\{a\\mathbf v+b(i\\mathbf v):a,b\\in\\mathbb R\\} \\end{aligned}$$

**一维实数子空间** 对应一条实直线

**一维复数子空间** 对应一个二维实平面

所以，复数特征向量的“不变方向”，更准确地说是它张成的**一维复数子空间保持不变**。

## 共轭复数

### Theorem 9 — Complex Eigenvalues

Let $A$ be a real $2\\times 2$ matrix with a complex eigenvalue $\\lambda=a-bi$ ($b\\neq 0$) and an associated eigenvector $\\mathbf v\\in\\mathbb C^2$.

Then

$$
A=PCP^{-1}
$$

where

$$
P=\\begin{bmatrix}
\\operatorname{Re}\\mathbf v & \\operatorname{Im}\\mathbf v
\\end{bmatrix}
$$

and

$$
C=\\begin{bmatrix}
a&-b\\\\
b&a
\\end{bmatrix}
$$
- C中正负号一定要和 $\\lambda$ 符号对齐，可以通过推导 $AP = PC$ 或者用[向量外积](https://baike.baidu.com/item/%E5%90%91%E9%87%8F%E7%A7%AF/4601007)去理解， $Row1_C$ 作用的是实数部分，即 $Col1_P$ ；同样的 $Row2_C$ 作用的是虚数部分，即 $Col2_P$ 。

由于 **一对共轭复特征值对应同一个二维实数不变子空间** ，$C$ 在空间中的意义即对于在 $P$ 为 basis 的空间中旋转和伸缩。

## 多维度复数空间下

在更高维的复数空间 $\\mathbb C^n$ 中，核心思想没有变化：**每一个特征向量都确定了一个独立的复数缩放与旋转方向。**

一个复数向量

$$ \\mathbf v= \\begin{pmatrix} a_1+b_1i\\\\ a_2+b_2i\\\\ \\vdots\\\\ a_n+b_ni \\end{pmatrix}\\in\\mathbb C^n$$

实际上包含 $2n$ 个实数。

即使在三维复数空间中，我们实际上也需要六维实数空间才能完整描述其几何结构。

### 每一个特征向量确定一个二维实平面

假设

$$A\\mathbf v=(a+bi)\\mathbf v $$
那么

$$ A\\mathbf v=a\\mathbf v+b(i\\mathbf v) $$
$$A(i\\mathbf v)=-b\\mathbf v+a(i\\mathbf v) $$

因此，在由 $\\mathbf v,i\\mathbf v$ 张成的实平面中，矩阵的作用相当于

$$ \\begin{pmatrix} a&-b\\\\ b&a \\end{pmatrix} = r\\begin{pmatrix} \\cos\\theta&-\\sin\\theta\\\\ \\sin\\theta&\\cos\\theta \\end{pmatrix} $$

也就是在这个平面内部进行旋转和缩放。

### 高维空间中的多个特征方向

假设在 $\\mathbb C^3$ 中，矩阵具有一组特征基：

$$A\\mathbf v_j=\\lambda_j\\mathbf v_j,\\qquad j=1,2,3 $$

且特征值分别为

$$\\lambda_1=1.5e^{i\\pi/6},\\quad \\lambda_2=e^{i\\pi/2},\\quad \\lambda_3=0.5e^{-i\\pi/4}$$

#### 三个特征子空间的独立变换

六维实空间分解为三个二维实平面（示意图）
![第一个特征平面旋转 30° 并放大 1.5 倍](<media/Linear Algebra/Nov_6/Plane1.svg>)
- 特征平面 1 旋转 30°缩放 × 1.5
![第二个特征平面旋转 90°，长度不变](<media/Linear Algebra/Nov_6/Plane2.svg>)
- 特征平面 2 旋转 90°缩放 × 1
![第三个特征平面旋转 −45° 并缩小为一半](<media/Linear Algebra/Nov_6/Plane3.svg>)
- 特征平面 3 旋转 -45°缩放 × 0.5

任意向量可以表示为

$$
 \\mathbf x=c_1\\mathbf v_1+c_2\\mathbf v_2+c_3\\mathbf v_3
$$

经过变换后：

$$ A\\mathbf x= \\lambda_1c_1\\mathbf v_1+ \\lambda_2c_2\\mathbf v_2+ \\lambda_3c_3\\mathbf v_3 $$

由此可见，各个特征分量独立地进行缩放和相位旋转，实际上就是n个 $xy$ 平面做变换。



## 实数特征值与共轭复数特征值共存


### Example
- 引入一个课本的例子：
$$ A=\\begin{pmatrix} 0.8&-0.6&0\\\\ 0.6&0.8&0\\\\ 0&0&1.07 \\end{pmatrix} $$
![实矩阵在 xy 平面内旋转并沿 z 轴伸缩](<media/Linear Algebra/Nov_6/Mix_01.svg>)
- 蓝色平面：每次逆时针旋转约 \\(36.87^\\circ\\)，长度不变。
- 橙色轴：每次沿 \\(z\\) 轴伸长为原来的 \\(1.07\\) 倍。

### 求特征值

特征方程为
$$ \\begin{aligned} \\det(A-\\lambda I) &=(1.07-\\lambda) \\left[(0.8-\\lambda)^2+0.36\\right]\\\\ &=0 \\end{aligned} $$

得到三个特征值：
$$
 \\boxed{ \\lambda_1=0.8+0.6i,\\quad \\lambda_2=0.8-0.6i,\\quad \\lambda_3=1.07 } $$

其中复数特征值的模长为
$$ |\\lambda_1|=|\\lambda_2| =\\sqrt{0.8^2+0.6^2}=1 $$

因此仅做旋转不做伸缩。

旋转角为
$$ \\theta=\\arctan\\frac{0.6}{0.8} \\approx36.87^\\circ $$

### 对应的特征向量

$$\\mathbf v_1=\\begin{pmatrix}1\\\\-i\\\\0\\end{pmatrix}, \\quad \\mathbf v_2=\\begin{pmatrix}1\\\\i\\\\0\\end{pmatrix}, \\quad \\mathbf v_3=\\begin{pmatrix}0\\\\0\\\\1\\end{pmatrix} $$

前两个特征向量是共轭的复数向量，它们共同对应实数空间中的 $xy$ 旋转平面。

第三个特征向量是实数向量，对应 $z$ 轴。

### 与不变子空间的关系

#### 二维不变子空间
$$W_1=\\operatorname{span}_{\\mathbb R}\\{\\mathbf e_1,\\mathbf e_2\\} $$

即 $xy$ 平面。

其中的非零实向量会发生旋转，因而都不是实特征向量，但仍然留在平面内。

#### 一维不变子空间

$$ W_2=\\operatorname{span}_{\\mathbb R}\\{\\mathbf e_3\\} $$

即 $z$ 轴。

其中的所有非零向量都是特征向量。

整个实数空间可以写成直和：

$$\\mathbb R^3=W_1\\oplus W_2$$

#### 推广到更高维空间

对于具有完整复数特征基的实矩阵，可以在实数域中将其变换成由以下两种基本模块组成的分块对角矩阵：

- 实数特征值：一维缩放模块 $(\\lambda)$。

- 共轭复数特征值：二维旋转缩放模块$\\begin{pmatrix}a&-b\\\\b&a\\end{pmatrix}$

因此，**一对共轭复数特征值并不意味着原来的实数空间里出现了虚数方向，而是意味着线性变换中存在一个二维旋转缩放平面。**

# Summary

- **实数特征值 $\\lambda$** 在**对应特征向量方向上**线性变换只有长度数乘 $\\lambda$ 操作，也意味着，**线性变化无法改变该方向上向量的方向**。
- **复数特征值**在**对应共轭特征向量**的 $Re-Im$ 平面上的伸缩与旋转，同时，**该线性变化无法改变向量所处空间**。
- 一个线性变化若**存在复数特征值**，对于实数空间，我们可以视为缺失了部分**实数特征向**量。`
});

---
id: cuda-intro
title: "CUDA 入门：把一行 C++ 循环交给 1,024 个线程"
date: 2026-12-25
category: 技术
tags: [AIGC, 未审查]
summary: "从 SAXPY 入门，学习线程索引、显存管理和并行归约。"
---

> **AIGC 提醒｜未审查**：本文由 AI 生成，未经人工审查。

有两个长度为 1,003 的向量，想把 `x` 的两倍加到 `y` 上。用 C++ 写，最重要的只有一行。

```cpp
for (int i = 0; i < n; ++i) y[i] = 2.0f * x[i] + y[i];
```

先想两个问题。如果先算第 998 项，再算第 3 项，答案会变吗？如果两个线程都去算第 3 项，又会怎样？

假设 `x` 和 `y` 是两个独立数组，第一种情况没关系，每一项只读自己的输入。第二种情况就麻烦了，两个线程可能读写同一个 `y[3]`，结果不再可靠。**写第一个 CUDA 程序，先给每个输出找到唯一负责它的线程。**

这道题叫 SAXPY，S 指单精度，AXPY 指 $y \leftarrow ax+y$。读完后可以试着不看代码，解释为什么启动 1,024 个线程、哪个线程算最后一项，以及怎样确认 GPU 已经算完。查具体函数可以随时翻到 [CUDA 函数参考与实现](./cuda-reference.html)。

## 1. 从循环变量到线程编号

CPU 端的代码叫主机代码（host），GPU 端的代码叫设备代码（device）。CPU 发起一次计算，让一组 GPU 线程执行同一段函数，这个函数叫核函数（kernel）。

```cpp
__global__ void saxpy(float a, const float* x, float* y, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < n) y[i] = a * x[i] + y[i];
}
```

原来 `for` 循环给出 `i`，现在每个线程算出自己的 `i`。先只看一维的情形。

- `threadIdx.x` 是线程在当前线程块（block）里的编号，从 0 开始。
- `blockDim.x` 是一个块有多少个线程。
- `blockIdx.x` 是当前块在网格（grid）里的编号，也从 0 开始。
- `gridDim.x` 是这次启动有多少个块。

把每个块当成一排座位。每排 4 个座位，第 2 排的第 1 个座位（都从 0 数）对应 $2\times4+1=9$。如果总共只有 10 个元素，启动 3 排会怎样？

```text
threadIdx.x       0    1    2    3
blockIdx.x = 0    0    1    2    3
blockIdx.x = 1    4    5    6    7
blockIdx.x = 2    8    9    ×    ×
```

最后两个线程仍然会执行到 `if`，只是不会访问数组。换回 1,003 个元素，每块取 256 个线程，主机这样安排工作。

```cpp
constexpr int threads = 256;
const int blocks = (n + threads - 1) / threads;
saxpy<<<blocks, threads>>>(2.0f, d_x, d_y, n);
```

`<<<4, 256>>>` 表示 4 个块，每块 256 个线程。第 3 块的第 234 号线程处理 `3 * 256 + 234 = 1002`。剩下 21 个线程被边界判断挡住。这里用向上取整，如果直接写 `n / threads`，最后 235 项都没人处理。一般函数还要在 `n == 0` 时直接返回，避免启动零个块。

GPU 会把块调度到流式多处理器（SM）上。块中的线程又按每 32 个一组的 warp 执行。256 个线程对应 8 个 warp。启动 1,024 个线程并不保证它们同时运行，也不能假定第 0 块先执行。详见 [NVIDIA 编程模型](https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html)。

## 2. 在 Windows 上准备环境

如果通过 SSH 连接另一台电脑，在实际执行程序的那台电脑上检查。打开 Visual Studio 的 x64 开发者 PowerShell，运行下面三条命令。

```powershell
nvidia-smi
nvcc --version
Get-Command cl
```

| 检查项 | 能确认什么 | 找不到时检查哪里 |
| --- | --- | --- |
| `nvidia-smi` | 驱动能否识别显卡 | NVIDIA 驱动和设备状态 |
| `nvcc` | 当前终端找到的 CUDA Toolkit 编译器版本 | Toolkit 安装目录和 PATH |
| `cl` | Windows 主机 C++ 编译器是否可用 | Visual Studio 的 C++ 桌面开发组件和终端环境 |

`nvidia-smi` 顶部的 CUDA Version 表示驱动支持的 CUDA 版本上限。即使 PyTorch 可以调用 GPU，也可能还没装编译 `.cu` 文件需要的 Toolkit。不同 Toolkit 对主机编译器有要求，安装前查 [Windows 安装指南](https://docs.nvidia.com/cuda/cuda-installation-guide-microsoft-windows/index.html)。

## 3. 从分配显存到验算结果

下面是完整的 `saxpy.cu`。为了方便手算，令 `x[i] = i`，`y[i] = 1`，所以第 $i$ 项的答案应该是 $2i+1$。程序会核对每一项，尤其是最后一个不满的线程块。

```cpp
#include <cuda_runtime.h>
#include <cstdio>
#include <cstdlib>
#include <vector>

#define CUDA_CHECK(expr) do {                                        \
    cudaError_t err = (expr);                                        \
    if (err != cudaSuccess) {                                        \
        std::fprintf(stderr, "%s:%d %s: %s\n", __FILE__, __LINE__,   \
                     #expr, cudaGetErrorString(err));                \
        std::exit(EXIT_FAILURE);                                     \
    }                                                                \
} while (0)

__global__ void saxpy(float a, const float* x, float* y, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < n) y[i] = a * x[i] + y[i];
}

int main() {
    constexpr int n = 1003;
    constexpr float a = 2.0f;
    const size_t bytes = n * sizeof(float);
    std::vector<float> x(n), y(n, 1.0f);
    for (int i = 0; i < n; ++i) x[i] = static_cast<float>(i);

    float *d_x = nullptr, *d_y = nullptr;
    CUDA_CHECK(cudaMalloc(&d_x, bytes));
    CUDA_CHECK(cudaMalloc(&d_y, bytes));
    CUDA_CHECK(cudaMemcpy(d_x, x.data(), bytes, cudaMemcpyHostToDevice));
    CUDA_CHECK(cudaMemcpy(d_y, y.data(), bytes, cudaMemcpyHostToDevice));

    constexpr int threads = 256;
    const int blocks = (n + threads - 1) / threads;
    saxpy<<<blocks, threads>>>(a, d_x, d_y, n);
    CUDA_CHECK(cudaGetLastError());
    CUDA_CHECK(cudaDeviceSynchronize());

    CUDA_CHECK(cudaMemcpy(y.data(), d_y, bytes, cudaMemcpyDeviceToHost));
    CUDA_CHECK(cudaFree(d_y));
    CUDA_CHECK(cudaFree(d_x));

    for (int i = 0; i < n; ++i) {
        const float expected = a * x[i] + 1.0f;
        if (y[i] != expected) {
            std::fprintf(stderr, "i=%d got=%g expected=%g\n",
                         i, y[i], expected);
            return EXIT_FAILURE;
        }
    }
    std::printf("PASS n=%d first=%g last=%g\n", n, y.front(), y.back());
}
```

在文件所在目录编译并执行。`-arch=native` 让支持该选项的 `nvcc` 针对本机可见且受支持的 GPU 编译。如果要把程序拷到不同型号的机器上，需另选合适的目标架构，详见 [NVCC 编译选项](https://docs.nvidia.com/cuda/cuda-compiler-driver-nvcc/index.html)。

```powershell
nvcc -std=c++17 -O2 -lineinfo -arch=native saxpy.cu -o saxpy.exe
.\saxpy.exe
```

预期输出如下。

```text
PASS n=1003 first=1 last=2005
```

这里可以直接用 `!=`，因为这些小整数和运算结果都能用 `float` 精确表示。换成任意小数或并行求和时，先处理 NaN 和无穷值，再对有限数用绝对误差和相对误差联合判断，例如 $|u-v|\leq \mathrm{atol}+\mathrm{rtol}|v|$。容差取决于数据范围和算法。

## 4. 跟着第 1002 项走一遍

| 时刻 | CPU 的 `y[1002]` | GPU 的 `d_y[1002]` |
| --- | --- | --- |
| 刚分配显存 | 1 | 未初始化 |
| 输入复制完成 | 1 | 1 |
| 核函数计算完成 | 1 | 2005 |
| 结果复制回主机 | 2005 | 2005 |

这里每个数组占 `1003 * 4 = 4012` 字节。`cudaMalloc` 通过指针的地址写回设备指针，`cudaMemcpy` 按「目标、来源、字节数、方向」复制。`d_` 只是变量命名习惯，CPU 不能像读普通数组一样直接读取这里的 `d_y[1002]`。

程序里最容易被误删的是上传 `y` 那一行。看公式右边也有 $y$，旧值是输入的一部分。若改成 `y[i] = a * x[i]`，才可以省去这次上传。

还有一处看起来重复的检查。

1. `cudaGetLastError()` 用于尽早发现启动配置等错误。它也可能报告更早的异步错误。
2. 核函数启动通常会先把控制权交还给 CPU。`cudaDeviceSynchronize()` 等本设备此前的工作完成，可以在这里发现执行期间的错误。
3. 本例随后在同一默认流做同步的设备到主机复制，返回后 CPU 就可以读结果。单独加第 2 步是为了调试时容易定位问题。生产代码里频繁等待整个设备会限制并发。

可以对照 [CUDA C++ 入门](https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/intro-to-cuda-cpp.html) 和 [API 同步行为](https://docs.nvidia.com/cuda/cuda-runtime-api/api-sync-behavior.html) 复习这条执行顺序。

## 5. 从每人写一项，到所有人求一个和

现在想算出新向量的元素之和。先看一行有问题的写法，假设所有线程都拿到了同一个设备指针 `sum`。

```cpp
if (i < n) *sum += y[i];  // 有数据竞争
```

把 `+=` 拆开就能看到问题。两个线程分别要加 1 和 3，都读到旧值 0。一个写回 1，另一个写回 3。最后可能只剩 3，正确答案却是 4。

最简单的修复是把输出清零，再用 `atomicAdd(sum, y[i])`。每次加法都能生效，但所有线程都在争用同一个地址。另一个办法是先在块内两两相加，逐轮减少参与者，每块只写出一个部分和，再启动下一个核函数。这个过程叫归约（reduction）。

```text
输入       1   3   5   7   9  11  13  15
间隔 4    10  14  18  22
间隔 2    28  36
间隔 1    64
```

第一轮的 10 来自 1 和 9，下一轮的 28 来自 10 和 18。线程要读到别的线程刚写好的中间值，就需要块内共享内存和同步。最后一个块里多出的 21 个线程也要参加同步，可以让它们贡献 0。完整的 `sumBlocks` 实现在[函数参考](./cuda-reference.html)里。

验算还有个捷径。前 $n$ 个正奇数的和是 $n^2$，所以本例应该得到 $1003^2=1\,006\,009$。这个数能同时检验 SAXPY 和后面的归约。

## 6. 为什么第一次跑 GPU 可能更慢

每个元素做一次乘法和一次加法，读两个 `float`，写一个 `float`。按算法需要搬运的数据量估算，每 12 字节只做 2 次浮点运算。对于足够大的数组，值得先检查显存带宽利用率。这里只有 1,003 项，初始化、启动和主机传输的开销就可能超过计算本身。

试着分别回答两个问题。

- **数据已经在 GPU 上时，核函数有多快？** 先预热，再用同一条流上的 CUDA 事件包住多次启动，取平均值。参考第二篇的 `cudaEventElapsedTime` 示例。
- **从 CPU 手里拿到数据再交还结果，整个任务有多快？** 用 `std::chrono::steady_clock` 从上传前量到结果复制完成，记录是否包含分配和初始化。比较 CPU 时保证输入和计算次数相同。

若单次平均时间为 $t$ 毫秒，估算有效带宽为 $12n/(t\times10^6)$ GB/s。它描述算法请求的字节数，缓存和实际硬件传输量还会影响解释。测试方法可查 [CUDA 最佳实践指南](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html)。

## 7. 三个可以马上做的实验

1. 把 `n` 依次改成 `255、256、257`。先预测启动几个块，再运行。最后一项应分别为 509、511、513。把向上取整改成向下取整，观察 257 时哪一项出错。
2. 保持 `n = 1003`，把 `a` 改成 `-1.0f`。结果应从 1 递减到 −1001。再试着让每个线程处理多个元素，用第二篇的 `saxpyStride`，只启动两个块。
3. 恢复原始输入，接上第二篇的两阶段归约。先检查四个部分和，再看总和。如果前面三个都对，最后一个出错，优先检查尾块的补零和边界。

如果怀疑有越界访问，可以在已安装 Compute Sanitizer 的环境下运行下面的命令。`-lineinfo` 有助于把诊断对应回源码。内存检查不会替你发现「漏算了最后一项」这样的逻辑错误，保留 CPU 验算很有用。

```powershell
compute-sanitizer --tool memcheck .\saxpy.exe
```

后续加入共享内存时，还可以分别用 `racecheck` 排查共享内存访问冲突、用 `synccheck` 排查同步原语的误用。详见 [Compute Sanitizer 文档](https://docs.nvidia.com/compute-sanitizer/ComputeSanitizer/index.html)。

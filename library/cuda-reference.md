---
id: cuda-reference
title: "CUDA Reference：常用函数与核函数实现"
date: 2026-12-25
category: 技术
tags: [AIGC, 未审查]
summary: "按用途查阅 CUDA 函数、显存、同步与核函数示例。"
---

> **AIGC 提醒｜未审查**：本文由 AI 生成，未经人工审查。

配套教程是 [CUDA 入门](./cuda-intro.html)。这篇按用途查阅。要解决具体问题，可以在编辑器里按 `Ctrl + F` 搜索表中的函数名，或从 Obsidian 大纲跳到对应条目。

| 我想做什么 | 查找 |
| --- | --- |
| 看有几张卡、每块能开多少线程 | `cudaGetDeviceCount`、`cudaGetDeviceProperties` |
| 申请显存、初始化、释放 | `cudaMalloc`、`cudaMemset`、`cudaFree` |
| 在 CPU 和 GPU 之间传数据 | `cudaMemcpy`、`cudaMemcpyAsync` |
| 确认哪一步出错 | `cudaGetLastError`、`cudaPeekAtLastError`、`cudaGetErrorString` |
| 等待计算完成 | `cudaDeviceSynchronize`、`cudaStreamSynchronize` |
| 让主机传输与计算有机会重叠 | `cudaMallocHost`、`cudaStreamCreate` |
| 测量核函数耗时 | `cudaEventRecord`、`cudaEventElapsedTime` |
| 在不同线程之间协作 | `__syncthreads`、`atomicAdd` |
| 直接读代码 | `saxpyStride`、`transpose`、`sumAtomic`、`sumBlocks` |

## 读签名之前

以下以 CUDA C++ 的 `#include <cuda_runtime.h>` 为入口。签名为便于查阅的常用形式，省略调用约定、部分限定符和其他重载。返回 `cudaError_t` 的函数以 `cudaSuccess` 表示成功。文中的 `CUDA_CHECK` 来自入门篇，设备代码不调用这个主机宏。

- **主机端示例**沿用入门篇的 `n`、`bytes`、`x`、`y`、`d_x`、`d_y`。各条目可以独立阅读，不能把所有示例依次粘贴进同一个作用域。
- **设备端示例**给出可放在 `main` 之前的函数定义。`__global__` 函数通过 `<<<...>>>` 启动，返回类型为 `void`。`__device__` 函数由设备代码直接调用，可以返回值。
- **实现范围**包括自己能写的核函数和主机调用代码。`cudaMalloc` 等运行时接口按公开语义讲解，底层驱动如何分配内存由具体实现决定。

## 1. 设备与内存

### cudaGetDeviceCount / cudaGetDevice / cudaGetDeviceProperties

```cpp
cudaError_t cudaGetDeviceCount(int* count);
cudaError_t cudaGetDevice(int* device);
cudaError_t cudaGetDeviceProperties(cudaDeviceProp* prop, int device);
```

**参数和结果**　前两个函数通过指针分别写回可用设备数和当前设备编号。第三个把编号对应的属性写入 `*prop`。设备编号从 0 开始。查询数目失败时先检查错误码，不要继续使用未写入的值。

```cpp
int count = 0, id = 0;
cudaDeviceProp prop{};
CUDA_CHECK(cudaGetDeviceCount(&count));
if (count == 0) return EXIT_FAILURE;
CUDA_CHECK(cudaGetDevice(&id));
CUDA_CHECK(cudaGetDeviceProperties(&prop, id));
std::printf("%s, SMs=%d, warp=%d, max threads/block=%d\n",
            prop.name, prop.multiProcessorCount,
            prop.warpSize, prop.maxThreadsPerBlock);
```

`maxThreadsPerBlock` 是设备上限。具体核函数还受寄存器、共享内存及各维度上限约束。二维块 `dim3(16, 16)` 共 256 个线程。

[官方参考 · Device Management](https://docs.nvidia.com/cuda/cuda-runtime-api/group__CUDART__DEVICE.html)

### cudaMalloc / cudaFree

```cpp
cudaError_t cudaMalloc(void** devPtr, size_t size);
cudaError_t cudaFree(void* devPtr);
```

**参数和结果**　`size` 以字节计。分配成功后，函数把显存地址写入 `*devPtr`，内容尚未初始化。C++ 的类型化重载允许下例直接传 `float**`。释放时传回原始设备指针。

```cpp
float* p = nullptr;
CUDA_CHECK(cudaMalloc(&p, 256 * sizeof(float)));
// 在这里使用 p
CUDA_CHECK(cudaFree(p));
p = nullptr;
```

**为什么多一个星号？** 调用者手里有变量 `p`，函数要修改它，就要拿到 `&p`。如果已经有 `p`，只是要修改显存内容，传 `p` 即可。不要对 `p + 1` 调用 `cudaFree`，也不要混用 `delete[]`。

### cudaMemset

```cpp
cudaError_t cudaMemset(void* devPtr, int value, size_t count);
```

**效果**　把从 `devPtr` 开始的 `count` 个字节逐字节填为 `value` 的低 8 位。它适合把本例的浮点数组清零。

```cpp
CUDA_CHECK(cudaMemset(d_y, 0, n * sizeof(float)));
```

**易错点**　把 0 改为 1，每个 32 位元素会得到位模式 `0x01010101`。单精度的 `1.0f` 是 `0x3f800000`。想填一整列 1，可以上传已初始化的主机数组，或写一个逐元素赋值的核函数。

### cudaMemcpy / cudaMemcpyAsync

```cpp
cudaError_t cudaMemcpy(void* dst, const void* src, size_t count,
                       cudaMemcpyKind kind);
cudaError_t cudaMemcpyAsync(void* dst, const void* src, size_t count,
                            cudaMemcpyKind kind, cudaStream_t stream = 0);
```

**参数**　`dst` 是目标，`src` 是来源，`count` 是字节数。两段内存不能重叠。`kind` 要与指针的实际位置一致。

| 方向 | kind | 前两个实参示例 |
| --- | --- | --- |
| 主机 → 设备 | `cudaMemcpyHostToDevice` | `d_x, x.data()` |
| 设备 → 主机 | `cudaMemcpyDeviceToHost` | `y.data(), d_y` |
| 设备 → 设备 | `cudaMemcpyDeviceToDevice` | `d_y, d_x` |

```cpp
CUDA_CHECK(cudaMemcpy(d_x, x.data(), bytes, cudaMemcpyHostToDevice));
CUDA_CHECK(cudaMemcpy(d_y, d_x, bytes, cudaMemcpyDeviceToDevice));
CUDA_CHECK(cudaMemcpy(y.data(), d_y, bytes, cudaMemcpyDeviceToHost));
```

**完成条件**　这里最后一次复制返回后，CPU 可以读取 `y`。异步版本把工作提交到指定流，返回成功时复制可能仍在进行。主机缓冲区的生命周期要覆盖整个传输过程。普通可分页内存可能触发暂存或阻塞，不能仅凭函数名推断主机何时返回。

[官方参考 · Memory Management](https://docs.nvidia.com/cuda/cuda-runtime-api/group__CUDART__MEMORY.html) · [各方向的同步语义](https://docs.nvidia.com/cuda/cuda-runtime-api/api-sync-behavior.html)

## 2. 错误与执行顺序

### cudaGetLastError / cudaPeekAtLastError / cudaGetErrorString

```cpp
cudaError_t cudaGetLastError();
cudaError_t cudaPeekAtLastError();
const char* cudaGetErrorString(cudaError_t error);
```

**返回值**　前两个读取当前主机线程在相应运行时实例中的最近错误。`Get` 读取后将记录重置为 `cudaSuccess`，`Peek` 保留记录。`cudaGetErrorString` 返回描述该错误的字符串，无需手动释放。

```cpp
saxpy<<<blocks, threads>>>(a, d_x, d_y, n);
CUDA_CHECK(cudaGetLastError());
CUDA_CHECK(cudaDeviceSynchronize());
```

**诊断**　启动配置无效常能在第一处检查发现，执行时的非法地址可能到第二处才暴露。异步错误也可能在后续接口返回。逐次检查每个 API 的返回值，才能缩小排查范围。清空错误记录不会修复越界访问。

[官方参考 · Error Handling](https://docs.nvidia.com/cuda/cuda-runtime-api/group__CUDART__ERROR.html)

### cudaDeviceSynchronize / cudaStreamSynchronize

```cpp
cudaError_t cudaDeviceSynchronize();
cudaError_t cudaStreamSynchronize(cudaStream_t stream);
```

**等待范围**　前者让主机等待当前设备此前提交的工作，后者只要求指定流中此前提交的工作完成。两者都应检查返回值。

同一条流中先提交 A 再提交 B，B 可以使用 A 的计算结果。若 A 和 B 在不同的独立流里，需要显式建立依赖，例如在 A 后记录一个事件，再让 B 所在的流通过 `cudaStreamWaitEvent` 等待它。

### cudaMallocHost / cudaFreeHost / cudaStreamCreate / cudaStreamDestroy

```cpp
cudaError_t cudaMallocHost(void** ptr, size_t size);
cudaError_t cudaFreeHost(void* ptr);
cudaError_t cudaStreamCreate(cudaStream_t* stream);
cudaError_t cudaStreamDestroy(cudaStream_t stream);
```

**用途**　前两个管理页锁定主机内存，后两个管理流。页锁定内存适合反复用于异步传输，申请成本和系统资源占用都要考虑。

**示例**　用这一段替换入门篇从两次上传到结果下载的部分，保留 `d_x` 和 `d_y` 的分配与释放。`h` 由页锁定内存分配，先存输入 `y`，最后接收结果。

```cpp
cudaStream_t s;
float* h = nullptr;
CUDA_CHECK(cudaStreamCreate(&s));
CUDA_CHECK(cudaMallocHost(&h, bytes));
for (int i = 0; i < n; ++i) h[i] = y[i];
CUDA_CHECK(cudaMemcpyAsync(d_x, x.data(), bytes, cudaMemcpyHostToDevice, s));
CUDA_CHECK(cudaMemcpyAsync(d_y, h, bytes, cudaMemcpyHostToDevice, s));
saxpy<<<(n + 255) / 256, 256, 0, s>>>(a, d_x, d_y, n);
CUDA_CHECK(cudaGetLastError());
CUDA_CHECK(cudaMemcpyAsync(h, d_y, bytes, cudaMemcpyDeviceToHost, s));
// CPU 可以在这里处理与这些缓冲区无关的任务
CUDA_CHECK(cudaStreamSynchronize(s));
for (int i = 0; i < n; ++i) y[i] = h[i];
CUDA_CHECK(cudaFreeHost(h));
CUDA_CHECK(cudaStreamDestroy(s));
```

`<<<网格, 块, 动态共享内存字节数, 流>>>` 中的 0 表示不额外申请动态共享内存。这里 `x.data()` 仍来自普通 `vector`，第一次上传可能阻塞主机。单流例子演示的是顺序和生命周期。想让不同批次的传输和计算重叠，需要独立缓冲区、合适的流和支持并发的设备，再用性能工具确认。

[官方参考 · Stream Management](https://docs.nvidia.com/cuda/cuda-runtime-api/group__CUDART__STREAM.html) · [异步执行](https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/asynchronous-execution.html)

## 3. 计时

### cudaEventRecord / cudaEventElapsedTime

```cpp
cudaError_t cudaEventCreate(cudaEvent_t* event);
cudaError_t cudaEventRecord(cudaEvent_t event, cudaStream_t stream = 0);
cudaError_t cudaEventSynchronize(cudaEvent_t event);
cudaError_t cudaEventElapsedTime(float* ms, cudaEvent_t start, cudaEvent_t end);
cudaError_t cudaEventDestroy(cudaEvent_t event);
```

**参数与单位**　`cudaEventCreate` 写回事件句柄，`cudaEventRecord` 将记录事件的操作放进流，CPU 调用它的时刻与 GPU 实际记录的时刻有差别。`cudaEventSynchronize` 等待这个事件完成。用完后调用 `cudaEventDestroy` 释放资源。

`cudaEventElapsedTime` 的返回值是错误码，毫秒数写入 `*ms`。两个事件都要启用计时且已完成。

**示例**　在入门篇完成结果下载后、释放显存前插入。主机上的 `y` 保留首次计算结果。后面的重复计算会改变设备上的 `d_y`，不要再用它验证单次运算。

```cpp
constexpr int repeats = 100;
cudaEvent_t start, stop;
CUDA_CHECK(cudaEventCreate(&start));
CUDA_CHECK(cudaEventCreate(&stop));
CUDA_CHECK(cudaEventRecord(start));
for (int k = 0; k < repeats; ++k) {
    saxpy<<<blocks, threads>>>(a, d_x, d_y, n);
    CUDA_CHECK(cudaGetLastError());
}
CUDA_CHECK(cudaEventRecord(stop));
CUDA_CHECK(cudaEventSynchronize(stop));
float ms = 0;
CUDA_CHECK(cudaEventElapsedTime(&ms, start, stop));
std::printf("mean = %.6f ms\n", ms / repeats);
CUDA_CHECK(cudaEventDestroy(stop));
CUDA_CHECK(cudaEventDestroy(start));
```

这段测量覆盖两个事件之间的 GPU 时间。很短的核函数可能受到主机提交间隙或其他流的干扰。可增大数组，重复多组并记录中位数。

[官方参考 · Event Management](https://docs.nvidia.com/cuda/cuda-runtime-api/group__CUDART__EVENT.html)

## 4. 核函数实现

### saxpyStride：让一个线程处理多项

**输入输出**　`x` 和 `y` 是互不重叠的设备数组，均有 `n` 项。每个线程从自己的全局编号出发，每轮向后跳过整个网格的线程数。这里也把单个元素的运算拆成了一个 `__device__` 函数。

```cpp
__device__ float axpyValue(float a, float x, float y) {
    return a * x + y;
}

__global__ void saxpyStride(float a, const float* x, float* y, size_t n) {
    size_t first = size_t(blockIdx.x) * blockDim.x + threadIdx.x;
    size_t stride = size_t(gridDim.x) * blockDim.x;
    for (size_t i = first; i < n; i += stride) {
        y[i] = axpyValue(a, x[i], y[i]);
    }
}
```

**调用**　把入门篇的启动语句换成 `saxpyStride<<<2, 256>>>(a, d_x, d_y, n);`，保留后面的错误检查。此时步长为 512，线程 0 处理 0 和 512，线程 490 处理 490 和 1002，线程 491 只处理 491。

**为什么没有重复？** 每个下标除以 512 的余数唯一，这个余数就是负责它的线程编号。每一轮里相邻线程仍然访问相邻地址，有利于合并访存。

### transpose：二维矩阵转置

**输入输出**　输入是连续、按行存储的 `rows × cols` 矩阵。输出尺寸为 `cols × rows`，必须另分配同样大小的缓冲区。输入坐标 `(r, c)` 对应输出坐标 `(c, r)`。行跨度也从 `cols` 变成了 `rows`。

```cpp
__global__ void transpose(const float* src, float* dst, int rows, int cols) {
    int c = blockIdx.x * blockDim.x + threadIdx.x;
    int r = blockIdx.y * blockDim.y + threadIdx.y;
    if (r < rows && c < cols) {
        dst[size_t(c) * rows + r] = src[size_t(r) * cols + c];
    }
}
```

**调用**　假设 `d_src` 已上传，`d_dst` 已分配，两个维度均为正。网格的 x 维覆盖列，y 维覆盖行。

```cpp
dim3 block(16, 16);
dim3 grid((cols + 15) / 16, (rows + 15) / 16);
transpose<<<grid, block>>>(d_src, d_dst, rows, cols);
CUDA_CHECK(cudaGetLastError());
CUDA_CHECK(cudaDeviceSynchronize());
```

**验算**　用 2 行 3 列的数组，检查输出的连续存储顺序是否为 `1, 4, 2, 5, 3, 6`。只测方阵，写错行跨度也可能通过。

```text
1 2 3       1 4
4 5 6  →    2 5
            3 6
```

**代价**　每个元素读一次、写一次，额外使用一个输出矩阵。相邻线程连续读，但跨行写。优化练习可以让线程块先把一个小矩形读入共享内存，同步后换一组坐标写回。

### atomicAdd / sumAtomic：更新同一个结果

```cpp
__device__ float atomicAdd(float* address, float val);
```

**语义**　对同一个地址以原子方式完成读取、加法、写回，返回加之前的值。例如旧值为 5，加 3 后内存里是 8，函数返回 5。此处使用 `float` 重载，地址指向设备全局内存中的一个数。

```cpp
__global__ void sumAtomic(const float* x, float* total, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < n) atomicAdd(total, x[i]);
}
```

**调用**　放在入门篇的 SAXPY 完成之后、释放 `d_y` 之前。每次独立求和都要把累加器重置为 0。

```cpp
float *d_total = nullptr, total = 0.0f;
CUDA_CHECK(cudaMalloc(&d_total, sizeof(float)));
CUDA_CHECK(cudaMemset(d_total, 0, sizeof(float)));
sumAtomic<<<blocks, threads>>>(d_y, d_total, n);
CUDA_CHECK(cudaGetLastError());
CUDA_CHECK(cudaMemcpy(&total, d_total, sizeof(float), cudaMemcpyDeviceToHost));
CUDA_CHECK(cudaFree(d_total));
std::printf("sum = %.0f\n", total);
```

**限制**　多个线程对同一地址的原子加不会丢掉某一次加法，但线程的先后顺序不固定。普通浮点数据因舍入可能出现末位差异。原子加也不能替代整个块的同步。

### __syncthreads / sumBlocks：共享内存归约

```cpp
__device__ void __syncthreads();
```

**语义**　同一个线程块里的线程在这里会合。屏障前的共享内存和全局内存访问对块内其他线程可见。它不能让不同块彼此等待。最稳妥的写法是让块内所有线程沿同样的控制流到达每一次屏障。

**约定**　下例固定用一维块 `<<<..., 256>>>`。共享数组有 256 个槽位，折半算法要求线程数是 2 的幂。`partial` 至少要能存下每块一个结果，不能与输入重叠。

```cpp
__global__ void sumBlocks(const float* x, float* partial, int n) {
    __shared__ float buf[256];
    int t = threadIdx.x;
    int i = blockIdx.x * blockDim.x + t;
    buf[t] = (i < n) ? x[i] : 0.0f;
    __syncthreads();

    for (int step = 128; step > 0; step /= 2) {
        if (t < step) buf[t] += buf[t + step];
        __syncthreads();
    }
    if (t == 0) partial[blockIdx.x] = buf[0];
}
```

第一次屏障保证 `buf[128]` 已写好，线程 0 才能在第一轮读取它。第一轮之后的屏障保证线程 64 已算好 `buf[64]`，线程 0 才能在第二轮使用它。`if (t < step)` 只包住加法，屏障留在外面。

**两次启动算完整个数组**　以下代码可以直接插到入门篇第一次 `cudaDeviceSynchronize()` 之后。适用于 $1\le n\le 256^2$。超过这个范围时，第二轮的一个块读不完所有部分和，需要继续分轮并交替使用两块缓冲区。

```cpp
static_assert(n > 0 && n <= 256 * 256, "two passes only");
const int groups = (n + 255) / 256;
float *d_part = nullptr, *d_answer = nullptr;
CUDA_CHECK(cudaMalloc(&d_part, groups * sizeof(float)));
CUDA_CHECK(cudaMalloc(&d_answer, sizeof(float)));

sumBlocks<<<groups, 256>>>(d_y, d_part, n);
CUDA_CHECK(cudaGetLastError());
sumBlocks<<<1, 256>>>(d_part, d_answer, groups);
CUDA_CHECK(cudaGetLastError());

float answer = 0;
CUDA_CHECK(cudaMemcpy(&answer, d_answer, sizeof(float), cudaMemcpyDeviceToHost));
std::printf("sum = %.0f\n", answer);
CUDA_CHECK(cudaFree(d_answer));
CUDA_CHECK(cudaFree(d_part));
```

同一条流会让第二次启动在第一次完成后执行。每块只负责输出自己的一个槽位，`d_part` 和 `d_answer` 都会被直接赋值，所以这里不用 `cudaMemset`。第二次调用的长度一定是 `groups`，传回原来的 `n` 会读取越界。

**手算对照**　入门篇的输出是 `1, 3, 5, …, 2005`。下标区间 $[l,r)$ 内的和等于 $r^2-l^2$。

| 块编号 | 输入下标（含两端） | 有效项数 | 部分和 |
| --- | --- | ---: | ---: |
| 0 | 0–255 | 256 | 65,536 |
| 1 | 256–511 | 256 | 196,608 |
| 2 | 512–767 | 256 | 327,680 |
| 3 | 768–1002 | 235 | 416,185 |

第二轮的前 4 个线程读到这些数，剩下的 252 个线程写入 0，最终输出 `sum = 1006009`。可以在两次启动之间插入以下代码查看中间结果。

```cpp
std::vector<float> part(groups);
CUDA_CHECK(cudaMemcpy(part.data(), d_part, groups * sizeof(float),
                      cudaMemcpyDeviceToHost));
for (float v : part) std::printf("%.0f\n", v);
```

**如何选实现？** `sumAtomic` 只有一次启动，每个输入元素都要更新同一个地址。`sumBlocks` 多了一次启动和部分和缓冲区，块内每轮只有一半线程做加法，最后由一个线程写出结果。可以用相同的输入和计时范围比较两版，把原子版的清零与分块版的第二次启动都计入，显存分配放在计时区间外。

设备内建函数和内存模型可查 [CUDA C++ Programming Guide 的同步函数](https://docs.nvidia.com/cuda/archive/12.9.1/cuda-c-programming-guide/index.html#synchronization-functions)、[原子函数](https://docs.nvidia.com/cuda/archive/12.9.1/cuda-c-programming-guide/index.html#atomic-functions) 和 [Writing SIMT Kernels](https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/writing-cuda-kernels.html)。

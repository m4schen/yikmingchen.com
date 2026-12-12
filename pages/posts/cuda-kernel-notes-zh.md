---
title: "CUDA 基础语法与手撕算子速查"
date: 2026-12-12T00:00:00Z
tech: true
lang: zh
type: note
duration: 15min
description: "CUDA 入门与面试手撕算子速查：SIMT 线程层级、内存层级、合并访存与 Bank Conflict，以及向量加、Warp Shuffle 归约、无冲突转置、分块 GEMM、Warp Softmax 模板与官方学习路线。"
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>其他语言：</span>
  <a href="/posts/cuda-kernel-notes" font-semibold op75 hover:op100 transition>
    English
  </a>
</div>

[[toc]]

延伸阅读：CPU 侧多线程、`std::mutex` 与 Python GIL 见 [C++ 与 Python 并发编程速查](/posts/concurrency-cpp-python-notes-zh)。

## 核心心智模型：SIMT 与线程层级

不同于 CPU 并发（少量重线程 + 锁协作），GPU 采用 **SIMT（单指令多线程）**同时调度数万个轻量级线程：

```text
Grid（整次 Kernel 启动）
 └─ Block（调度在单个 SM 上；块内共享 Shared Memory，可用 __syncthreads() 同步）
     └─ Warp（硬件基本调度单位，32 个线程锁步执行同一条指令）
         └─ Thread（拥有独立寄存器与坐标编号）
```

### 基础关键字与启动语法

| 语法                                           | 含义                                                                                            |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `__global__ void k(...)`                       | GPU 执行、CPU 启动（`k<<<grid, block, smemBytes, stream>>>(...)`），返回值必须为 `void`         |
| `__device__` / `__host__`                      | 分别表示仅 GPU 可调 / 仅 CPU 可调的辅助函数（可同时标注）                                       |
| `__shared__`                                   | 片上高速共享内存，**同一个 Block 内所有线程可见**                                               |
| `__syncthreads()`                              | Block 内线程栅栏同步（**禁止放进会发生分支分化的 `if` 内**，否则死锁）                          |
| `threadIdx`、`blockIdx`、`blockDim`、`gridDim` | 三维内置坐标（`x` / `y` / `z`）；一维全局索引：`int i = blockIdx.x * blockDim.x + threadIdx.x;` |

## 内存层级与核心优化原则

| 内存层级                | 可见范围      | 近似延迟    | 核心优化要点                                                |
| ----------------------- | ------------- | ----------- | ----------------------------------------------------------- |
| **寄存器（Registers）** | 单线程私有    | ~1 周期     | 最快；单线程占用过多会降低 SM 占用率（Occupancy）           |
| **共享内存 / L1**       | 单 Block 共享 | ~20–30 周期 | 分为 **32 个 Bank（每 Bank 4 字节）**，需避免 Bank Conflict |
| **L2 缓存**             | 全卡共享      | ~200 周期   | 硬件自动管理，位于 HBM 之前                                 |
| **全局显存（HBM）**     | 全卡共享      | ~400+ 周期  | 必须保证**合并访存（Coalesced Access）**                    |

面试高频优化概念：

1. **合并访存（Coalescing）**：同一 Warp 内相邻线程（0..31）访问连续的 4 字节地址，硬件会合并为单次 128 字节事务；跨步访问会严重浪费带宽。
2. **分支分化（Warp Divergence）**：同一 Warp 内 32 个线程走了不同的 `if / else` 分支时，硬件会用掩码把两条路径串行跑一遍。
3. **Bank Conflict**：同一 Warp 内多个线程访问同一 Shared Memory Bank（`(addr / 4) % 32`）的不同地址时会串行化。32×32 矩阵转置的经典解法是把内维 padding 1 位：`tile[32][33]`。
4. **Warp Shuffle（`__shfl_down_sync`）**：Warp 内线程直接在寄存器之间交换数据，无需读写共享内存或调 `__syncthreads()`。
5. **CUDA Stream（流）**：CPU 发射 Kernel 是异步立即返回的；同一 Stream 内按序执行，不同 Stream 可并行重叠 H2D 拷贝、计算与 D2H 拷贝。

## 面试高频手撕算子模板

### 1. Vector Add（入门骨架 + Host 启动流程）

```cpp
__global__ void vecAdd(const float* a, const float* b, float* c, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n)
    c[i] = a[i] + b[i];
}

// Host 侧标准启动模板
void runVecAdd(const float* h_a, const float* h_b, float* h_c, int n) {
  size_t bytes = n * sizeof(float);
  float *d_a, *d_b, *d_c;
  cudaMalloc(&d_a, bytes);
  cudaMalloc(&d_b, bytes);
  cudaMalloc(&d_c, bytes);
  cudaMemcpy(d_a, h_a, bytes, cudaMemcpyHostToDevice);
  cudaMemcpy(d_b, h_b, bytes, cudaMemcpyHostToDevice);

  int block = 256;
  int grid = (n + block - 1) / block; // 向上取整
  vecAdd<<<grid, block>>>(d_a, d_b, d_c, n);

  cudaMemcpy(h_c, d_c, bytes, cudaMemcpyDeviceToHost);
  cudaFree(d_a); cudaFree(d_b); cudaFree(d_c);
}
```

### 2. 并行归约求和（Warp Shuffle + Block Reduce）

现代标准写法：先用 Grid-Stride Loop 累加，再用 `__shfl_down_sync` 做 Warp 内归约，最后把每个 Warp 的结果汇总到共享内存由第 0 号 Warp 完成收尾。

```cpp
__device__ __forceinline__ float warpReduceSum(float val) {
  for (int offset = 16; offset > 0; offset >>= 1)
    val += __shfl_down_sync(0xffffffff, val, offset);
  return val;
}

__global__ void blockReduceSum(const float* input, float* output, int n) {
  __shared__ float warpSums[32]; // 单 Block 最多 1024 线程 = 32 个 Warp
  int tid = threadIdx.x;
  int idx = blockIdx.x * blockDim.x + tid;

  float sum = 0.0f;
  for (int i = idx; i < n; i += blockDim.x * gridDim.x)
    sum += input[i];

  sum = warpReduceSum(sum);
  int lane = tid & 31, wid = tid >> 5;
  if (lane == 0) warpSums[wid] = sum;
  __syncthreads();

  if (wid == 0) {
    int numWarps = (blockDim.x + 31) / 32;
    sum = (lane < numWarps) ? warpSums[lane] : 0.0f;
    sum = warpReduceSum(sum);
    if (lane == 0) atomicAdd(output, sum);
  }
}
```

### 3. 无 Bank Conflict 矩阵转置（`TILE = 32`）

全局读与全局写全部合并访存；`tile[TILE][TILE + 1]` 错开列方向 Bank 编号，消除 32 路 Bank Conflict。

```cpp
constexpr int TILE = 32;

__global__ void transpose(const float* in, float* out, int rows, int cols) {
  __shared__ float tile[TILE][TILE + 1]; // +1 消除共享内存 Bank Conflict

  int x = blockIdx.x * TILE + threadIdx.x;
  int y = blockIdx.y * TILE + threadIdx.y;
  if (x < cols && y < rows)
    tile[threadIdx.y][threadIdx.x] = in[y * cols + x]; // 合并读
  __syncthreads();

  int tx = blockIdx.y * TILE + threadIdx.x;
  int ty = blockIdx.x * TILE + threadIdx.y;
  if (tx < rows && ty < cols)
    out[ty * rows + tx] = tile[threadIdx.x][threadIdx.y]; // 合并写
}
```

### 4. 分块矩阵乘法（Tiled GEMM：`C = A × B`）

每个 `BM × BM` 的 Block 把 `A` 和 `B` 的子块搬进共享内存，每个加载进来的浮点数复用 `BM` 次，将全局显存读取量压缩 `BM` 倍。

```cpp
constexpr int BM = 16;

__global__ void tiledGemm(const float* A, const float* B, float* C, int M, int N, int K) {
  __shared__ float As[BM][BM];
  __shared__ float Bs[BM][BM];

  int row = blockIdx.y * BM + threadIdx.y;
  int col = blockIdx.x * BM + threadIdx.x;
  float acc = 0.0f;

  for (int t = 0; t < (K + BM - 1) / BM; t++) {
    int aCol = t * BM + threadIdx.x;
    int bRow = t * BM + threadIdx.y;
    As[threadIdx.y][threadIdx.x] = (row < M && aCol < K) ? A[row * K + aCol] : 0.0f;
    Bs[threadIdx.y][threadIdx.x] = (bRow < K && col < N) ? B[bRow * N + col] : 0.0f;
    __syncthreads();

    for (int k = 0; k < BM; k++)
      acc += As[threadIdx.y][k] * Bs[k][threadIdx.x];
    __syncthreads(); // 等所有线程算完当前块再覆写 As / Bs
  }

  if (row < M && col < N)
    C[row * N + col] = acc;
}
```

### 5. 按行 Warp Softmax（数值稳定版）

AI Infra 面试最高频算子之一（也是 FlashAttention 的核心积木）：每个 Warp 负责一行，先归约求最大值防止 `expf` 溢出，再归约求和并归一化。

```cpp
__device__ __forceinline__ float warpReduceMax(float val) {
  for (int offset = 16; offset > 0; offset >>= 1)
    val = fmaxf(val, __shfl_down_sync(0xffffffff, val, offset));
  return val;
}

// 启动方式：每行 1 个 Warp（blockDim.x = 32，gridDim.x = rows）
__global__ void warpSoftmax(const float* x, float* y, int cols) {
  int row = blockIdx.x;
  int lane = threadIdx.x;
  const float* rowIn = x + row * cols;
  float* rowOut = y + row * cols;

  float localMax = -INFINITY;
  for (int c = lane; c < cols; c += 32)
    localMax = fmaxf(localMax, rowIn[c]);
  float rowMax = __shfl_sync(0xffffffff, warpReduceMax(localMax), 0);

  float localSum = 0.0f;
  for (int c = lane; c < cols; c += 32)
    localSum += expf(rowIn[c] - rowMax);
  float rowSum = __shfl_sync(0xffffffff, warpReduceSum(localSum), 0);

  for (int c = lane; c < cols; c += 32)
    rowOut[c] = expf(rowIn[c] - rowMax) / rowSum;
}
```

## 官方文档与系统学习路线

- **官方权威语法与规范**：[NVIDIA CUDA C++ Programming Guide](https://docs.nvidia.com/cuda/cuda-c-programming-guide/)（执行模型、内存层级、Warp 原语、Stream 的最权威手册）与 [CUDA C++ Best Practices Guide](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/)。
- **经典教材**：_Programming Massively Parallel Processors (PMPP, 4th Ed.)_（Wen-mei Hwu 等著）——系统理解 Tiling、归约、前缀和与卷积的最佳教材。
- **步进式手写优化名篇**：[How to Optimize a CUDA Matmul Kernel](https://siboehm.com/articles/22/CUDA-MMM)（Simon Boehm，从朴素 GEMM 一步步优化到逼近 cuBLAS）与 NVIDIA 官方 [Optimizing Parallel Reduction in CUDA](https://developer.download.nvidia.com/assets/cuda/files/reduction.pdf)（Mark Harris）。
- **AI Infra 实战与刷题**：[GPU MODE Lectures](https://github.com/gpu-mode/lectures)（CUDA / Triton / PyTorch 算子与 FlashAttention）、[NVIDIA CUTLASS](https://github.com/NVIDIA/cutlass)（工业级 GEMM / Attention C++ 模板库）、[LeetGPU](https://leetgpu.com/)（在线手写 CUDA 算子刷题）与 [GPU Puzzles](https://github.com/srush/GPU-Puzzles)。

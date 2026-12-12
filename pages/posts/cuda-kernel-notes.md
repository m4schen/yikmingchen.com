---
title: "CUDA Basics & Hand-Written Kernel Notes"
date: 2026-12-12T00:00:00Z
tech: true
lang: en
type: note
duration: 15min
description: "Starter reference for CUDA programming: SIMT thread hierarchy, memory hierarchy, coalescing and bank conflicts, canonical hand-written kernels (Reduce, Transpose, Tiled GEMM, Warp Softmax), and official learning resources."
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>Available in:</span>
  <a href="/posts/cuda-kernel-notes-zh" font-semibold op75 hover:op100 transition>
    中文
  </a>
</div>

[[toc]]

Related: for CPU-side threads, `std::mutex`, and the Python GIL, see [C++ & Python Concurrency Notes](/posts/concurrency-cpp-python-notes).

## Core Mental Model: SIMT & Thread Hierarchy

Unlike CPU threads (MIMD, few heavy threads coordinated with locks), a GPU runs **tens of thousands of lightweight threads in SIMT** (Single Instruction, Multiple Threads):

```text
Grid (entire kernel launch)
 └─ Block (scheduled on one SM; threads share Shared Memory & __syncthreads())
     └─ Warp (32 threads executing in lockstep on hardware)
         └─ Thread (has its own registers & local index)
```

### Qualifiers & Launch Syntax

| Syntax                                         | Meaning                                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `__global__ void k(...)`                       | Runs on GPU, called from CPU (`k<<<grid, block, smemBytes, stream>>>(...)`); must return `void`            |
| `__device__` / `__host__`                      | Helper function callable on GPU / CPU (can combine both)                                                   |
| `__shared__`                                   | On-chip fast SRAM shared across all threads in the **same block**                                          |
| `__syncthreads()`                              | Block-level barrier (all threads in a block must reach it — never put inside a divergent `if`!)            |
| `threadIdx`, `blockIdx`, `blockDim`, `gridDim` | 3D built-in coordinates (`x`, `y`, `z`); 1D global index: `int i = blockIdx.x * blockDim.x + threadIdx.x;` |

## Memory Hierarchy & Key Performance Rules

| Memory                  | Scope             | Latency (approx.) | Key Rule                                                                 |
| ----------------------- | ----------------- | ----------------- | ------------------------------------------------------------------------ |
| **Registers**           | Per thread        | ~1 cycle          | Fastest; too many registers per thread reduces occupancy                 |
| **Shared Memory / L1**  | Per block (on SM) | ~20–30 cycles     | Divided into **32 banks (4 bytes each)**; avoid bank conflicts           |
| **L2 Cache**            | Whole GPU         | ~200 cycles       | Hardware-managed cache in front of HBM                                   |
| **Global Memory (HBM)** | Whole GPU         | ~400+ cycles      | Must use **coalesced access** (adjacent threads read adjacent addresses) |

Four interview-favorite optimization concepts:

1. **Memory Coalescing:** Threads `0..31` in a warp accessing contiguous 4-byte floats merge into one 128-byte transaction; strided access wastes bandwidth.
2. **Warp Divergence:** If threads in the same 32-thread warp take different `if / else` branches, the hardware serializes both paths with masking.
3. **Shared Memory Bank Conflict:** Two threads in a warp hitting different addresses in the **same bank** (`(addr / 4) % 32`) serialize. Classic fix for 32×32 matrix transpose: pad the inner dimension to `tile[32][33]`.
4. **Warp Shuffle (`__shfl_down_sync`):** Exchange values directly between registers inside a warp without touching shared memory or calling `__syncthreads()`.
5. **CUDA Streams:** Kernel launches return immediately to the CPU (asynchronous). Operations in the same stream run in order; separate streams can overlap H2D copy, compute, and D2H copy.

## Canonical Hand-Written Kernels

### 1. Vector Add (Hello World + Host Boilerplate)

```cpp
__global__ void vecAdd(const float* a, const float* b, float* c, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n)
    c[i] = a[i] + b[i];
}

// Host launch snippet
void runVecAdd(const float* h_a, const float* h_b, float* h_c, int n) {
  size_t bytes = n * sizeof(float);
  float *d_a, *d_b, *d_c;
  cudaMalloc(&d_a, bytes);
  cudaMalloc(&d_b, bytes);
  cudaMalloc(&d_c, bytes);
  cudaMemcpy(d_a, h_a, bytes, cudaMemcpyHostToDevice);
  cudaMemcpy(d_b, h_b, bytes, cudaMemcpyHostToDevice);

  int block = 256;
  int grid = (n + block - 1) / block; // ceiling division
  vecAdd<<<grid, block>>>(d_a, d_b, d_c, n);

  cudaMemcpy(h_c, d_c, bytes, cudaMemcpyDeviceToHost);
  cudaFree(d_a); cudaFree(d_b); cudaFree(d_c);
}
```

### 2. Parallel Reduction (Warp Shuffle + Block Sum)

Modern reduction avoids slow shared-memory loops inside a warp by using `__shfl_down_sync`, then reduces the per-warp partials in shared memory.

```cpp
__device__ __forceinline__ float warpReduceSum(float val) {
  for (int offset = 16; offset > 0; offset >>= 1)
    val += __shfl_down_sync(0xffffffff, val, offset);
  return val;
}

__global__ void blockReduceSum(const float* input, float* output, int n) {
  __shared__ float warpSums[32]; // max 1024 threads / 32 = 32 warps per block
  int tid = threadIdx.x;
  int idx = blockIdx.x * blockDim.x + tid;

  // Grid-stride accumulation so arbitrary input sizes work
  float sum = 0.0f;
  for (int i = idx; i < n; i += blockDim.x * gridDim.x)
    sum += input[i];

  sum = warpReduceSum(sum);
  int lane = tid & 31, wid = tid >> 5;
  if (lane == 0) warpSums[wid] = sum;
  __syncthreads();

  // First warp reduces the warp-level partial sums
  if (wid == 0) {
    int numWarps = (blockDim.x + 31) / 32;
    sum = (lane < numWarps) ? warpSums[lane] : 0.0f;
    sum = warpReduceSum(sum);
    if (lane == 0) atomicAdd(output, sum);
  }
}
```

### 3. Bank-Conflict-Free Matrix Transpose (`TILE = 32`)

Both global loads and global stores are coalesced; padding `tile[TILE][TILE + 1]` shifts each column into a different shared-memory bank.

```cpp
constexpr int TILE = 32;

__global__ void transpose(const float* in, float* out, int rows, int cols) {
  __shared__ float tile[TILE][TILE + 1]; // +1 eliminates 32-way bank conflicts

  int x = blockIdx.x * TILE + threadIdx.x;
  int y = blockIdx.y * TILE + threadIdx.y;
  if (x < cols && y < rows)
    tile[threadIdx.y][threadIdx.x] = in[y * cols + x]; // coalesced read
  __syncthreads();

  int tx = blockIdx.y * TILE + threadIdx.x;
  int ty = blockIdx.x * TILE + threadIdx.y;
  if (tx < rows && ty < cols)
    out[ty * rows + tx] = tile[threadIdx.x][threadIdx.y]; // coalesced write
}
```

### 4. Tiled GEMM (`C = A × B` in Shared Memory)

Each `TILE × TILE` block loads tiles of `A` and `B` into shared memory once and reuses every loaded float `TILE` times, cutting global HBM reads by `TILE`×.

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
    __syncthreads(); // wait before next tile overwrites As / Bs
  }

  if (row < M && col < N)
    C[row * N + col] = acc;
}
```

### 5. Row-Wise Warp Softmax (Numerically Stable)

Each warp processes one row of length `cols`: subtract row max first to prevent `expf` overflow, then normalize by the sum.

```cpp
__device__ __forceinline__ float warpReduceMax(float val) {
  for (int offset = 16; offset > 0; offset >>= 1)
    val = fmaxf(val, __shfl_down_sync(0xffffffff, val, offset));
  return val;
}

// Launch: 1 warp (32 threads) per row, gridDim.x = rows, blockDim.x = 32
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

## Official References & Learning Path

- **Official Syntax & Spec:** [NVIDIA CUDA C++ Programming Guide](https://docs.nvidia.com/cuda/cuda-c-programming-guide/) (the canonical manual for execution model, memory, warp primitives, and streams) and [CUDA C++ Best Practices Guide](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/).
- **Textbook:** _Programming Massively Parallel Processors (PMPP, 4th Ed.)_ by Wen-mei Hwu, David Kirk, and Izzat El Hajj — best structured foundation for chapters on tiling, reduction, scan, and convolution.
- **Classic Step-by-Step Optimization Guides:** [How to Optimize a CUDA Matmul Kernel](https://siboehm.com/articles/22/CUDA-MMM) (Simon Boehm — takes GEMM from naive to ~95% of cuBLAS) and NVIDIA's [Optimizing Parallel Reduction in CUDA](https://developer.download.nvidia.com/assets/cuda/files/reduction.pdf) (Mark Harris).
- **Modern AI Infra & Practice:** [GPU MODE Lectures](https://github.com/gpu-mode/lectures) (CUDA, Triton, PyTorch kernels, FlashAttention), [NVIDIA CUTLASS](https://github.com/NVIDIA/cutlass) (production C++ template library for GEMM/Attention), [LeetGPU](https://leetgpu.com/), and [GPU Puzzles](https://github.com/srush/GPU-Puzzles).

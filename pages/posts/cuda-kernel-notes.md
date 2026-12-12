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

## SIMT & Thread Hierarchy

Unlike CPUs, which coordinate a few heavy threads with locks, a GPU runs tens of thousands of lightweight threads under **SIMT** (Single Instruction, Multiple Threads), organized into four levels:

```text
Grid (entire kernel launch)
 └─ Block (scheduled on one SM; threads share Shared Memory & __syncthreads())
     └─ Warp (32 threads executing in lockstep on hardware)
         └─ Thread (has its own registers & local index)
```

The qualifiers and built-in coordinates used in almost every kernel:

| Syntax                                         | Meaning                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `__global__ void k(...)`                       | Runs on GPU, called from CPU via `k<<<grid, block, smemBytes, stream>>>(...)`; must return `void` |
| `__device__` / `__host__`                      | Helper function callable on GPU or CPU; both qualifiers can be combined                           |
| `__shared__`                                   | Fast on-chip SRAM visible to all threads in the same block                                        |
| `__syncthreads()`                              | Block-level barrier; never place inside a divergent `if` or threads will deadlock                 |
| `threadIdx`, `blockIdx`, `blockDim`, `gridDim` | 3D built-in coordinates; the 1D global index is `int i = blockIdx.x * blockDim.x + threadIdx.x;`  |

## Memory Hierarchy & Performance Rules

| Memory              | Scope             | Latency (approx.) | Key Rule                                                   |
| ------------------- | ----------------- | ----------------- | ---------------------------------------------------------- |
| Registers           | Per thread        | ~1 cycle          | Fastest, but using too many per thread lowers SM occupancy |
| Shared Memory / L1  | Per block (on SM) | ~20–30 cycles     | Split into 32 four-byte banks; watch for bank conflicts    |
| L2 Cache            | Whole GPU         | ~200 cycles       | Hardware-managed cache sitting in front of HBM             |
| Global Memory (HBM) | Whole GPU         | ~400+ cycles      | Keep loads and stores coalesced across each warp           |

Most kernel optimization comes down to memory access, warp execution, and stream overlap. In global memory, adjacent threads `0..31` reading contiguous 4-byte floats coalesce into a single 128-byte transaction, whereas strided access wastes bandwidth. Inside shared memory, addresses map to 32 banks via `(addr / 4) % 32`; when multiple threads in a warp hit different addresses in the same bank, the **bank conflict** serializes them, which is why a 32×32 matrix transpose pads its inner dimension to `tile[32][33]`.

Because the 32 threads in a warp run in lockstep, taking different `if / else` branches causes **warp divergence** and forces hardware to serialize both paths with masking. Whenever threads in the same warp need to exchange values for a reduction, warp shuffle instructions like `__shfl_down_sync` pass data directly between registers without touching shared memory or calling `__syncthreads()`. On the host side, kernel launches return immediately to the CPU: work queued on one **CUDA stream** runs in order, while separate streams let H2D transfers, compute, and D2H transfers overlap.

## Canonical Hand-Written Kernels

### Vector Add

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

### Parallel Reduction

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

### Bank-Conflict-Free Matrix Transpose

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

### Tiled GEMM

Each `BM × BM` block loads tiles of `A` and `B` into shared memory once and reuses every loaded float `BM` times, cutting global HBM reads by `BM`×.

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

### Row-Wise Warp Softmax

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

## References

- Official syntax and spec: [NVIDIA CUDA C++ Programming Guide](https://docs.nvidia.com/cuda/cuda-c-programming-guide/) and [CUDA C++ Best Practices Guide](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/) are the canonical manuals for execution model, memory, warp primitives, and streams.
- Step-by-step optimization guides: Simon Boehm's [How to Optimize a CUDA Matmul Kernel](https://siboehm.com/articles/22/CUDA-MMM) (from naive GEMM to near-cuBLAS) and Mark Harris's [Optimizing Parallel Reduction in CUDA](https://developer.download.nvidia.com/assets/cuda/files/reduction.pdf).
- Practice and modern AI infra: [GPU MODE Lectures](https://github.com/gpu-mode/lectures), [NVIDIA CUTLASS](https://github.com/NVIDIA/cutlass), [LeetGPU](https://leetgpu.com/), and [GPU Puzzles](https://github.com/srush/GPU-Puzzles).

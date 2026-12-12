---
title: "C++ 与 Python 并发编程速查"
date: 2026-12-12T00:00:00Z
tech: true
lang: zh
type: note
duration: 12min
description: "C++ 与 Python CPU 并发编程速查：进程/线程/协程对比、Python GIL 原理与绕过方式、C++ 同步原语（mutex / condition_variable / atomic）及面试高频手撕模板。"
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>其他语言：</span>
  <a href="/posts/concurrency-cpp-python-notes" font-semibold op75 hover:op100 transition>
    English
  </a>
</div>

[[toc]]

延伸阅读：GPU 侧的 SIMT 并行、共享内存与 CUDA Stream 见 [CUDA 基础语法与手撕算子速查](/posts/cuda-kernel-notes-zh)。

## 进程 vs 线程 vs 协程

| 模型                  | 内存空间                | 调度方式           | 切换开销 | 最适用场景                            |
| --------------------- | ----------------------- | ------------------ | -------- | ------------------------------------- |
| **进程（Process）**   | 彼此隔离（需 IPC 通信） | 操作系统内核抢占   | 高       | 纯 Python CPU 密集任务、故障隔离      |
| **线程（Thread）**    | 共享堆、独立栈          | 操作系统内核抢占   | 中       | C++ CPU 密集计算、阻塞式 I/O          |
| **协程（`asyncio`）** | 单线程共享堆            | 用户态事件循环协作 | 极低     | 高并发网络 I/O（HTTP、RPC、推理网关） |

## Python 并发与 GIL

### GIL 到底是什么

在标准 CPython 中，**全局解释器锁（GIL）**是一把保护对象引用计数与解释器内部状态的互斥锁。它导致同一进程内**同一时刻最多只有一个线程在执行 Python 字节码**。

### 工程实践规则

- **I/O 密集型任务（`threading` / `asyncio`）**：依然有效，因为遇到网络 / 磁盘等阻塞系统调用时，CPython 会主动**释放 GIL**。高并发网络请求优先选 `asyncio`。
- **纯 Python CPU 密集型任务**：开多线程不仅无法利用多核，还会因 GIL 竞争变慢。应使用 `multiprocessing` / `ProcessPoolExecutor`，或把热点计算下沉到 C++ / Cython / Rust。
- **为什么 PyTorch / NumPy / vLLM 等 AI 框架依然用 Python 做外壳**：重计算都在 C++ / CUDA 扩展里执行，进入底层算子或异步发射 GPU Kernel 前会显式释放 GIL（`Py_BEGIN_ALLOW_THREADS`）。
- **无 GIL 进展（PEP 703）**：Python 3.13+ 引入实验性的 `--disable-gil`（Free-Threaded）构建，用偏置引用计数和细粒度对象锁逐步移除 GIL。

```python
import asyncio
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

# 1. 高并发异步 I/O（如并发调用 LLM / HTTP 接口）
async def fetch_all(urls: list[str]) -> list[str]:
    async def fetch_one(u: str) -> str:
        await asyncio.sleep(0.05)  # 非阻塞 I/O
        return f"ok:{u}"
    return await asyncio.gather(*(fetch_one(u) for u in urls))

# 2. 纯 Python CPU 密集计算：多进程绕开 GIL
def square(x: int) -> int:
    return x * x

with ProcessPoolExecutor() as pool:
    results = list(pool.map(square, range(1000)))

# 3. 阻塞 I/O 或会释放 GIL 的 C/C++ 扩展
with ThreadPoolExecutor(max_workers=8) as pool:
    _ = list(pool.map(lambda x: x, range(16)))
```

## C++ 同步原语速查

| 原语                         | 头文件                 | 使用场景                                                                       |
| ---------------------------- | ---------------------- | ------------------------------------------------------------------------------ |
| `std::mutex`                 | `<mutex>`              | 基础互斥锁（禁止手动 `.lock()` / `.unlock()`，务必用 RAII 封装）               |
| `std::lock_guard<mutex>`     | `<mutex>`              | 最轻量的作用域锁，不可中途提前解锁                                             |
| `std::unique_lock<mutex>`    | `<mutex>`              | 灵活锁，支持手动加解锁，配合 `condition_variable` 必用                         |
| `std::scoped_lock`（C++17）  | `<mutex>`              | **同时锁多把互斥锁**且保证不死锁                                               |
| `std::shared_mutex`（C++17） | `<shared_mutex>`       | 读写锁：多读并发（`shared_lock`）、单写独占（`unique_lock`）                   |
| `std::condition_variable`    | `<condition_variable>` | 等待条件满足再唤醒（生产者-消费者、线程池）                                    |
| `std::atomic<T>`             | `<atomic>`             | 无锁计数器、标志位（常用内存序 `relaxed` / `acquire` / `release` / `seq_cst`） |
| `std::call_once`             | `<mutex>`              | 多线程安全的一次性初始化                                                       |

### 两个经典避坑点

1. **死锁（Coffman 四条件）**：互斥、占有且等待、不可剥夺、循环等待。工程上靠**统一加锁顺序**或直接用 `std::scoped_lock lk(m1, m2);` 打破循环等待。
2. **条件变量的虚假唤醒（Spurious Wakeup）**：永远不要裸写 `cv.wait(lk)`，必须传谓词 `cv.wait(lk, [&] { return ready; });`。

## 面试高频手撕模板

### 1. 有界阻塞队列（生产者-消费者）

```cpp
#include <condition_variable>
#include <mutex>
#include <queue>

template <typename T>
class BlockingQueue {
  std::queue<T> q_;
  size_t cap_;
  std::mutex mtx_;
  std::condition_variable notFull_, notEmpty_;

public:
  explicit BlockingQueue(size_t cap) : cap_(cap) {}

  void push(T item) {
    std::unique_lock<std::mutex> lk(mtx_);
    notFull_.wait(lk, [&] { return q_.size() < cap_; });
    q_.push(std::move(item));
    lk.unlock();
    notEmpty_.notify_one();
  }

  T pop() {
    std::unique_lock<std::mutex> lk(mtx_);
    notEmpty_.wait(lk, [&] { return !q_.empty(); });
    T item = std::move(q_.front());
    q_.pop();
    lk.unlock();
    notFull_.notify_one();
    return item;
  }
};
```

```python
import threading
from collections import deque

# 生产代码直接用标准库 queue.Queue(maxsize=cap)；下面展示 Condition 手撕写法
class BlockingQueue:
    def __init__(self, cap: int):
        self.q: deque = deque()
        self.cap = cap
        self.cond = threading.Condition()

    def push(self, item) -> None:
        with self.cond:
            while len(self.q) >= self.cap:
                self.cond.wait()
            self.q.append(item)
            self.cond.notify()

    def pop(self):
        with self.cond:
            while not self.q:
                self.cond.wait()
            item = self.q.popleft()
            self.cond.notify()
            return item
```

### 2. 极简 C++ 线程池

```cpp
#include <condition_variable>
#include <functional>
#include <mutex>
#include <queue>
#include <thread>
#include <vector>

class ThreadPool {
  std::vector<std::thread> workers_;
  std::queue<std::function<void()>> tasks_;
  std::mutex mtx_;
  std::condition_variable cv_;
  bool stop_ = false;

public:
  explicit ThreadPool(size_t numThreads) {
    for (size_t i = 0; i < numThreads; i++) {
      workers_.emplace_back([this] {
        while (true) {
          std::function<void()> task;
          {
            std::unique_lock<std::mutex> lk(mtx_);
            cv_.wait(lk, [this] { return stop_ || !tasks_.empty(); });
            if (stop_ && tasks_.empty()) return;
            task = std::move(tasks_.front());
            tasks_.pop();
          }
          task();
        }
      });
    }
  }

  void submit(std::function<void()> task) {
    {
      std::lock_guard<std::mutex> lk(mtx_);
      tasks_.push(std::move(task));
    }
    cv_.notify_one();
  }

  ~ThreadPool() {
    {
      std::lock_guard<std::mutex> lk(mtx_);
      stop_ = true;
    }
    cv_.notify_all();
    for (auto& w : workers_) w.join();
  }
};
```

### 3. 线程安全单例（C++11 Magic Statics）

```cpp
class Singleton {
  Singleton() = default;
public:
  Singleton(const Singleton&) = delete;
  Singleton& operator=(const Singleton&) = delete;

  // C++11 起局部静态变量初始化由标准保证线程安全
  static Singleton& instance() {
    static Singleton inst;
    return inst;
  }
};
```

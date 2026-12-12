---
title: "C++ & Python Concurrency Notes"
date: 2026-12-12T00:00:00Z
tech: true
lang: en
type: note
duration: 12min
description: "Quick reference for CPU concurrency in C++ and Python: processes vs threads vs asyncio, the Python GIL, C++ mutex/condition_variable/atomic primitives, and interview hand-written templates."
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>Available in:</span>
  <a href="/posts/concurrency-cpp-python-notes-zh" font-semibold op75 hover:op100 transition>
    中文
  </a>
</div>

[[toc]]

Related: for GPU-side SIMT parallelism, shared memory, and CUDA streams, see [CUDA Basics & Hand-Written Kernel Notes](/posts/cuda-kernel-notes).

## Process, Thread, and Coroutine

The three CPU concurrency models trade off memory isolation against scheduling overhead:

| Model                 | Memory Space               | Scheduling                         | Switch Cost | Best Workload                                       |
| --------------------- | -------------------------- | ---------------------------------- | ----------- | --------------------------------------------------- |
| Process               | Isolated, requires IPC     | OS kernel, preemptive              | High        | Pure-Python CPU-bound work, fault isolation         |
| Thread                | Shared heap, private stack | OS kernel, preemptive              | Medium      | C++ CPU-bound compute, blocking I/O                 |
| Coroutine (`asyncio`) | Single thread, shared heap | User-space event loop, cooperative | Very low    | High-concurrency network I/O, RPC, serving gateways |

## Python Concurrency & the GIL

In standard CPython, the **Global Interpreter Lock (GIL)** is a mutex protecting object reference counts and interpreter internals, so at most one thread executes Python bytecode at a time inside a single process.

For pure-Python CPU-bound loops, multi-threading cannot use multiple cores and often runs slower because of lock contention; reach for `multiprocessing` / `ProcessPoolExecutor` or move the hot loop to C++, Cython, or Rust. I/O-bound workloads are a different story: CPython releases the GIL during blocking network and disk syscalls, so both `threading` and `asyncio` scale well, with `asyncio` preferred when juggling thousands of concurrent sockets.

That same mechanism explains why PyTorch, NumPy, and vLLM still use Python on top: heavy numeric kernels run in C++ and CUDA and explicitly release the GIL via `Py_BEGIN_ALLOW_THREADS` before executing native work or launching GPU kernels. On top of that, Python 3.13+ introduced an experimental `--disable-gil` free-threaded build (PEP 703) that uses biased reference counting and per-object locks to remove the GIL over time.

```python
import asyncio
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

# 1. High-concurrency async I/O (e.g., calling LLM / HTTP endpoints)
async def fetch_all(urls: list[str]) -> list[str]:
    async def fetch_one(u: str) -> str:
        await asyncio.sleep(0.05)  # non-blocking I/O
        return f"ok:{u}"
    return await asyncio.gather(*(fetch_one(u) for u in urls))

# 2. CPU-bound work across multiple cores (bypasses GIL)
def square(x: int) -> int:
    return x * x

with ProcessPoolExecutor() as pool:
    results = list(pool.map(square, range(1000)))

# 3. Blocking I/O or GIL-releasing C extensions
with ThreadPoolExecutor(max_workers=8) as pool:
    _ = list(pool.map(lambda x: x, range(16)))
```

## C++ Synchronization Primitives

| Primitive                 | Header                 | When to Use                                                                                       |
| ------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------- |
| `std::mutex`              | `<mutex>`              | Basic mutual exclusion; always pair with RAII instead of manual `.lock()` / `.unlock()`           |
| `std::lock_guard<mutex>`  | `<mutex>`              | Minimal scope-bound RAII lock; cannot unlock early                                                |
| `std::unique_lock<mutex>` | `<mutex>`              | Flexible RAII lock supporting manual unlock/relock; required by `std::condition_variable`         |
| `std::scoped_lock`        | `<mutex>`              | C++17 multi-mutex lock that acquires several mutexes without deadlock                             |
| `std::shared_mutex`       | `<shared_mutex>`       | C++17 read-write lock: concurrent readers with `shared_lock`, exclusive writer with `unique_lock` |
| `std::condition_variable` | `<condition_variable>` | Sleep until a predicate holds, as in producer-consumer queues and thread pools                    |
| `std::atomic<T>`          | `<atomic>`             | Lock-free counters and flags with `relaxed`, `acquire`, `release`, or `seq_cst` ordering          |
| `std::call_once`          | `<mutex>`              | Thread-safe one-time initialization                                                               |

Two classic bugs show up constantly in lock-based code. The first is **deadlock**, which happens when mutual exclusion, hold-and-wait, no preemption, and circular wait hold at once; break circular wait by enforcing a global lock order or acquiring multiple mutexes together with `std::scoped_lock lk(m1, m2);`. The second is **spurious wakeup** on `std::condition_variable`: never call bare `cv.wait(lk)` without re-checking state, and always pass a predicate like `cv.wait(lk, [&] { return ready; });`.

## Interview Hand-Written Templates

### Bounded Blocking Queue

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

# In production Python just use `queue.Queue(maxsize=cap)`; below is the manual Condition pattern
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

### Minimal C++ Thread Pool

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

### Thread-Safe Singleton

```cpp
class Singleton {
  Singleton() = default;
public:
  Singleton(const Singleton&) = delete;
  Singleton& operator=(const Singleton&) = delete;

  // Guaranteed thread-safe initialization since C++11
  static Singleton& instance() {
    static Singleton inst;
    return inst;
  }
};
```

---
title: "C++ STL 核心容器与算法（附 Python 对照）"
date: 2026-02-25T00:00:00Z
tech: true
lang: zh
type: note
duration: 25min
description: "C++ STL 常用容器底层结构、迭代器要求、复杂度与避坑清单，附 Python 标准库对照。"
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>其他语言：</span>
  <a href="/posts/cpp-stl-python-notes" font-semibold op75 hover:op100 transition>
    English
  </a>
</div>

[[toc]]

所有 C++ STL 算法均作用于左闭右开区间 **`[begin, end)`**。绝大多数算法定义在 `<algorithm>` 中，`accumulate` 与 `iota` 定义在 `<numeric>` 中。

## STL 容器与底层结构

| 容器               | 底层结构                   | 访问 / 查找复杂度             | 说明                                |
| ------------------ | -------------------------- | ----------------------------- | ----------------------------------- |
| `vector`           | 动态数组                   | $O(1)$ 随机访问               | 内存连续，缓存局部性最好            |
| `deque`            | 分段连续数组               | $O(1)$ 随机访问               | 分块不连续，首尾增删均 $O(1)$       |
| `list`             | 双向链表                   | $O(n)$ 访问                   | 不支持随机访问，持迭代器增删 $O(1)$ |
| `forward_list`     | 单向链表                   | $O(n)$ 访问                   | 内存开销最小                        |
| `stack`            | 容器适配器（默认 `deque`） | $O(1)$ 压栈 / 弹栈            | 后进先出（LIFO）                    |
| `queue`            | 容器适配器（默认 `deque`） | $O(1)$ 入队 / 出队            | 先进先出（FIFO）                    |
| `priority_queue`   | 二叉堆（默认 `vector`）    | $O(\log n)$ 增删，$O(1)$ 取顶 | 默认大顶堆                          |
| `set` / `multiset` | 红黑树（平衡 BST）         | $O(\log n)$                   | 始终有序                            |
| `map` / `multimap` | 红黑树（平衡 BST）         | $O(\log n)$                   | 按键有序                            |
| `unordered_set`    | 哈希表                     | 平均 $O(1)$，最坏 $O(n)$      | 无序                                |
| `unordered_map`    | 哈希表                     | 平均 $O(1)$，最坏 $O(n)$      | 无序                                |

### `vector`

- 内存连续、缓存局部性最佳，顺序容器默认首选；最适合做二分查找（`lower_bound` / `upper_bound`）。
- 排序去重惯用法：

```cpp
sort(v.begin(), v.end());
v.erase(unique(v.begin(), v.end()), v.end());
```

### `set` / `map`

- 底层是红黑树，元素始终有序，仅提供双向迭代器（不支持随机访问）。
- **避坑**：务必调用成员函数 `s.lower_bound(x)`（树上查找 $O(\log n)$），**不要**调用 `std::lower_bound(s.begin(), s.end(), x)`（对非随机访问迭代器会退化为 $O(n)$ 逐步前进）。

### `unordered_map` / `unordered_set`

- 底层是哈希表（桶数组 + 拉链法）：

```text
bucket array (vector)
  ↓
linked nodes (separate chaining)
```

- 平均 $O(1)$，哈希冲突严重时退化为 $O(n)$；仅支持前向迭代器，rehash 会使迭代器失效。
- 自定义键（例如 `pair<int, int>`）需要提供哈希仿函数：

```cpp
struct PairHash {
  size_t operator()(const pair<int, int>& p) const {
    return hash<long long>()(((long long)p.first << 32) ^ (unsigned int)p.second);
  }
};

unordered_map<pair<int, int>, int, PairHash> mp;
```

### `priority_queue`

- 底层默认用 `vector` 维护二叉堆（上浮 / 下沉）。
- **比较器反直觉坑**：`priority_queue` 的比较器方向与 `std::sort` **相反**——`cmp(a, b) == true` 表示 `a` 优先级更低（`b` 更靠近堆顶）。

```cpp
// 小顶堆
priority_queue<int, vector<int>, greater<int>> minHeap;

// 自定义结构体：cost 越小越靠顶
struct Node {
  int cost, id;
};
struct Cmp {
  bool operator()(const Node& a, const Node& b) const {
    return a.cost > b.cost; // cost 更大 = 优先级更低
  }
};
priority_queue<Node, vector<Node>, Cmp> pq;
```

### 迭代器类别汇总

| 容器                                             | 迭代器类型     |
| ------------------------------------------------ | -------------- |
| `vector`、`deque`、`string`、原生数组            | 随机访问迭代器 |
| `list`、`set`、`map`、`multiset`、`multimap`     | 双向迭代器     |
| `forward_list`、`unordered_set`、`unordered_map` | 前向迭代器     |

## 算法对容器的要求

| 算法                                                            | 需要随机访问？         | 适用容器                                            |
| --------------------------------------------------------------- | ---------------------- | --------------------------------------------------- |
| `sort` / `nth_element`                                          | 是                     | `vector`、`deque`、`string`、数组                   |
| `reverse` / `next_permutation`                                  | 否（需双向迭代器）     | `vector`、`deque`、`list`、`string`、数组           |
| `lower_bound` / `upper_bound` / `binary_search`                 | $O(\log n)$ 需随机访问 | `vector`、`deque`、数组（`set` / `map` 用成员函数） |
| `find` / `count` / `max_element` / `min_element` / `accumulate` | 否（输入 / 前向即可）  | 任意容器                                            |

### `sort`

```cpp
sort(v.begin(), v.end());
sort(v.begin(), v.end(), greater<int>());
```

- 底层是 **Introsort（内省排序）**：快排 + 递归深度超 $2\lfloor\log_2 n\rfloor$ 时切堆排兜底 + 小区间插排。
- **时间复杂度**：平均与**最坏**均为 $O(n \log n)$（堆排兜底避免了快排退化到 $O(n^2)$）；**空间**：$O(\log n)$。不稳定（需要稳定排序用 `stable_sort`）。

对比参考：下面是未做随机主元或堆排兜底的原始 Lomuto 快排（最坏会退化为 $O(n^2)$）：

```cpp
void quickSort(vector<int>& a, int l, int r) {
  if (l >= r)
    return;
  int pivot = a[r], i = l;
  for (int j = l; j < r; j++)
    if (a[j] < pivot) swap(a[i++], a[j]);
  swap(a[i], a[r]);
  quickSort(a, l, i - 1);
  quickSort(a, i + 1, r);
}
```

### `next_permutation`

```cpp
next_permutation(v.begin(), v.end());
```

从右找第一个升序点，与右侧大于它的最小元素交换，再反转后缀。**时间**：最坏 $O(n)$、均摊 $O(1)$；**空间**：$O(1)$。

```cpp
bool myNextPermutation(vector<int>& a) {
  int n = a.size(), i = n - 2;
  while (i >= 0 && a[i] >= a[i + 1]) i--;
  if (i < 0) {
    reverse(a.begin(), a.end());
    return false;
  }
  int j = n - 1;
  while (a[j] <= a[i]) j--;
  swap(a[i], a[j]);
  reverse(a.begin() + i + 1, a.end());
  return true;
}
```

### `lower_bound` / `upper_bound` / `binary_search`

```cpp
auto it1 = lower_bound(v.begin(), v.end(), target); // 第一个 >= target
auto it2 = upper_bound(v.begin(), v.end(), target); // 第一个 > target
bool ok = binary_search(v.begin(), v.end(), target);
```

时间 $O(\log n)$、空间 $O(1)$。左开右开 `(l, r)` 手写版：

```cpp
int myLowerBound(const vector<int>& a, int target) {
  int l = -1, r = a.size();
  while (l + 1 < r) {
    int mid = l + (r - l) / 2;
    (a[mid] >= target ? r : l) = mid;
  }
  return r;
}

bool myBinarySearch(const vector<int>& a, int target) {
  int pos = myLowerBound(a, target);
  return pos < (int)a.size() && a[pos] == target;
}
```

### `reverse` / `find` / `count` / `max_element` / `accumulate`

均为线性扫描，时间 $O(n)$、空间 $O(1)$：

```cpp
reverse(v.begin(), v.end());
auto it = find(v.begin(), v.end(), target);
int c = count(v.begin(), v.end(), target);
auto mx = max_element(v.begin(), v.end());

// 避坑：大数据求和务必传 0LL，传 0 会按 32 位 int 静默溢出
long long sum = accumulate(v.begin(), v.end(), 0LL);
```

## Python 标准库对照

### 容器映射

| C++ STL                 | Python 对应                        | 复杂度                             | 关键差异与踩坑                                                                                  |
| ----------------------- | ---------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------- |
| `vector`                | `list`                             | $O(1)$ 索引与尾部增删              | `pop(0)` / `insert(0, x)` 为 $O(n)$；切片 `a[l:r]` 会拷贝 $O(r-l)$                              |
| `deque` / `queue`       | `collections.deque`                | 两端均 $O(1)$                      | BFS 队列务必用 `append` / `popleft`；中间索引为 $O(n)$                                          |
| `stack`                 | `list`                             | 尾部 `append` / `pop` $O(1)$       | 直接用普通 `list`                                                                               |
| `priority_queue`        | `heapq`（操作 `list`）             | 增删 $O(\log n)$，`heapify` $O(n)$ | **默认小顶堆**；大顶堆存负数                                                                    |
| `unordered_map`         | `dict` / `defaultdict` / `Counter` | 平均 $O(1)$                        | Python 3.7+ 保持插入顺序                                                                        |
| `unordered_set`         | `set`                              | 平均 $O(1)$                        | 元素需可哈希（用 `tuple` 而非 `list`）                                                          |
| `map` / `set`（红黑树） | 无内置平衡树                       | —                                  | 有第三方库时用 `sortedcontainers.SortedList`（LeetCode 内置），否则用 `bisect` 或懒删除 `heapq` |

### 算法映射

| C++ STL                       | Python 对应                                | 说明                                               |
| ----------------------------- | ------------------------------------------ | -------------------------------------------------- |
| `sort`                        | `a.sort()` / `sorted(a)`                   | **Timsort**：稳定，最坏 $O(n \log n)$，空间 $O(n)$ |
| 自定义比较器                  | `key=lambda ...` 或 `functools.cmp_to_key` | 优先用 `key=`（比 `cmp_to_key` 快得多）            |
| `lower_bound` / `upper_bound` | `bisect_left(a, x)` / `bisect_right(a, x)` | 分别返回首个 `>= x` 和 `> x` 的下标                |
| `reverse`                     | `a.reverse()` / `a[::-1]`                  | `.reverse()` 原地 $O(1)$ 空间；切片会新开数组      |
| `accumulate`                  | `sum(a)` / `itertools.accumulate(a)`       | Python 整数不溢出；`accumulate` 直接生成前缀和     |
| `next_permutation`            | `itertools.permutations(a)`                | 生成全部排列元组（不对重复元素去重）               |
| `max_element` / `min_element` | `max(a, key=...)` / `min(a, key=...)`      | 直接返回值而非迭代器                               |

### Python 刷题常见坑与片段

```python
from bisect import bisect_left, bisect_right
from functools import cmp_to_key
import heapq

# 1. 大顶堆：取相反数存入
max_heap = []
heapq.heappush(max_heap, -5)
largest = -heapq.heappop(max_heap)

# 2. heapq 相等元素比较坑（如 ListNode 不可比较）：加自增序号 idx 打破平局
# 错误: heapq.heappush(pq, (node.val, node))
# 正确: heapq.heappush(pq, (node.val, idx, node))

# 3. 二维数组初始化坑：外层必须用列表推导，否则所有行指向同一份引用
grid = [[0] * cols for _ in range(rows)]

# 4. 二分查找
idx_ge = bisect_left(arr, target)   # lower_bound (>= target)
idx_gt = bisect_right(arr, target)  # upper_bound (> target)

# 5. 自定义比较器（如「最大数」）
nums_str.sort(key=cmp_to_key(lambda a, b: -1 if a + b > b + a else (1 if a + b < b + a else 0)))
```

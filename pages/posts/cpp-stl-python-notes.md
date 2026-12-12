---
title: "C++ STL Core Algorithms & Containers (with Python)"
date: 2026-02-25T00:00:00Z
tech: true
lang: en
type: note
duration: 25min
description: "Underlying data structures, iterator requirements, complexities, and pitfalls of C++ STL containers and algorithms, with Python standard library equivalents."
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>Available in:</span>
  <a href="/posts/cpp-stl-python-notes-zh" font-semibold op75 hover:op100 transition>
    中文
  </a>
</div>

[[toc]]

All C++ STL algorithms operate on half-open ranges **`[begin, end)`**.
Most live in `<algorithm>`, while `accumulate` and `iota` live in `<numeric>`.

## STL Containers & Underlying Structures

| Container          | Underlying Structure           | Time Complexity (Access / Search) | Notes                                               |
| ------------------ | ------------------------------ | --------------------------------- | --------------------------------------------------- |
| `vector`           | Dynamic array                  | $O(1)$ random access              | Contiguous memory, best cache locality              |
| `deque`            | Segmented array                | $O(1)$ random access              | Non-contiguous blocks, $O(1)$ front/back push/pop   |
| `list`             | Doubly linked list             | $O(n)$ access                     | No random access, $O(1)$ splice/erase with iterator |
| `forward_list`     | Singly linked list             | $O(n)$ access                     | Minimal memory                                      |
| `stack`            | Adapter (`deque` default)      | $O(1)$ push/pop                   | LIFO                                                |
| `queue`            | Adapter (`deque` default)      | $O(1)$ push/pop                   | FIFO                                                |
| `priority_queue`   | Binary heap (`vector` default) | $O(\log n)$ push/pop, $O(1)$ top  | Max-heap by default                                 |
| `set` / `multiset` | Red-Black Tree (BST)           | $O(\log n)$                       | Always sorted                                       |
| `map` / `multimap` | Red-Black Tree (BST)           | $O(\log n)$                       | Key-value ordered                                   |
| `unordered_set`    | Hash table                     | $O(1)$ avg, $O(n)$ worst          | Unordered                                           |
| `unordered_map`    | Hash table                     | $O(1)$ avg, $O(n)$ worst          | Unordered                                           |

### `vector`

- Contiguous memory, best cache locality, default go-to sequence container.
- Best container for binary search (`lower_bound` / `upper_bound`).
- Deduplication idiom:

```cpp
sort(v.begin(), v.end());
v.erase(unique(v.begin(), v.end()), v.end());
```

### `set` / `map`

- Implemented as a Red-Black Tree (balanced BST), always sorted.
- No random access (bidirectional iterators only).
- **Pitfall:** Always call the **member function** `s.lower_bound(x)` ($O(\log n)$ via tree traversal), **never** `std::lower_bound(s.begin(), s.end(), x)` (which degrades to $O(n)$ because `std::advance` walks a bidirectional iterator step by step).

### `unordered_map` / `unordered_set`

- Implemented as a hash table (bucket array + separate chaining):

```text
bucket array (vector)
  ↓
linked nodes (separate chaining)
```

- $O(1)$ average, $O(n)$ worst-case under hash collisions (hackable in contests without a custom hash).
- Forward iterator only (no `operator--`; rehashing invalidates iterators).
- Custom key (e.g., `pair<int, int>`) requires a hash functor:

```cpp
struct PairHash {
  size_t operator()(const pair<int, int>& p) const {
    return hash<long long>()(((long long)p.first << 32) ^ (unsigned int)p.second);
  }
};

unordered_map<pair<int, int>, int, PairHash> mp;
```

### `priority_queue`

- Implemented as a binary heap over `vector` by default (`sift up` / `sift down`).
- **Comparator gotcha:** `priority_queue`'s comparator is the **opposite** of `std::sort`. `cmp(a, b) == true` means `a` has _lower_ priority than `b` (`b` sits closer to `top()`).

```cpp
// Min-heap of ints
priority_queue<int, vector<int>, greater<int>> minHeap;

// Custom struct: smallest cost on top
struct Node {
  int cost, id;
};
struct Cmp {
  bool operator()(const Node& a, const Node& b) const {
    return a.cost > b.cost; // larger cost = lower priority
  }
};
priority_queue<Node, vector<Node>, Cmp> pq;
```

### Iterator Category Summary

| Container                                        | Iterator Type |
| ------------------------------------------------ | ------------- |
| `vector`, `deque`, `string`, raw array           | Random Access |
| `list`, `set`, `map`, `multiset`, `multimap`     | Bidirectional |
| `forward_list`, `unordered_set`, `unordered_map` | Forward       |

## Algorithm → Container Requirements

| Algorithm                                                       | Requires Random Access? | Works With                                                  |
| --------------------------------------------------------------- | ----------------------- | ----------------------------------------------------------- |
| `sort` / `nth_element`                                          | Yes                     | `vector`, `deque`, `string`, array                          |
| `reverse`                                                       | No (bidirectional)      | `vector`, `deque`, `list`, `string`, array                  |
| `next_permutation`                                              | No (bidirectional)      | `vector`, `deque`, `list`, `string`, array                  |
| `lower_bound` / `upper_bound` / `binary_search`                 | Yes for $O(\log n)$     | `vector`, `deque`, array (use member method on `set`/`map`) |
| `find` / `count` / `max_element` / `min_element` / `accumulate` | No (input/forward)      | Any container                                               |

### `sort`

```cpp
sort(v.begin(), v.end());
sort(v.begin(), v.end(), greater<int>());
```

- Implemented as **Introsort** (QuickSort + HeapSort fallback when recursion depth exceeds $2\lfloor\log_2 n\rfloor$ + InsertionSort for small partitions).
- **Time:** $O(n \log n)$ average **and worst-case** (HeapSort fallback prevents QuickSort's $O(n^2)$ worst-case).
- **Space:** $O(\log n)$ stack space. Not stable (use `stable_sort` if relative order of equal elements matters).

For reference, raw Lomuto QuickSort below is $O(n \log n)$ average, $O(n^2)$ worst-case without randomized pivot or HeapSort fallback:

```cpp
void quickSort(vector<int>& a, int l, int r) {
  if (l >= r)
    return;

  int pivot = a[r];
  int i = l;
  for (int j = l; j < r; j++) {
    if (a[j] < pivot) {
      swap(a[i], a[j]);
      i++;
    }
  }
  swap(a[i], a[r]);

  quickSort(a, l, i - 1);
  quickSort(a, i + 1, r);
}
```

### `next_permutation`

```cpp
next_permutation(v.begin(), v.end());
```

Find rightmost ascent pivot, swap with smallest element greater than pivot on its right, reverse suffix.

- **Time:** $O(n)$ worst-case, $O(1)$ amortized across all permutations
- **Space:** $O(1)$

```cpp
bool myNextPermutation(vector<int>& a) {
  int n = a.size();
  int i = n - 2;
  while (i >= 0 && a[i] >= a[i + 1])
    i--;

  if (i < 0) {
    reverse(a.begin(), a.end());
    return false;
  }

  int j = n - 1;
  while (a[j] <= a[i])
    j--;

  swap(a[i], a[j]);
  reverse(a.begin() + i + 1, a.end());
  return true;
}
```

### `lower_bound` / `upper_bound` / `binary_search`

```cpp
auto it1 = lower_bound(v.begin(), v.end(), target); // first >= target
auto it2 = upper_bound(v.begin(), v.end(), target); // first > target
bool ok = binary_search(v.begin(), v.end(), target);
```

- **Time:** $O(\log n)$ on random-access containers
- **Space:** $O(1)$

Manual open-interval `(l, r)` implementation:

```cpp
// First index i such that a[i] >= target (returns n if none)
int myLowerBound(const vector<int>& a, int target) {
  int l = -1, r = a.size();
  while (l + 1 < r) {
    int mid = l + (r - l) / 2;
    if (a[mid] >= target)
      r = mid;
    else
      l = mid;
  }
  return r;
}

bool myBinarySearch(const vector<int>& a, int target) {
  int pos = myLowerBound(a, target);
  return pos < (int)a.size() && a[pos] == target;
}
```

### `reverse`

```cpp
reverse(v.begin(), v.end());
```

- **Time:** $O(n)$, **Space:** $O(1)$

```cpp
void myReverse(vector<int>& a) {
  int l = 0, r = (int)a.size() - 1;
  while (l < r)
    swap(a[l++], a[r--]);
}
```

### `find` / `count` / `max_element` / `min_element`

All linear scans: **Time:** $O(n)$, **Space:** $O(1)$.

```cpp
auto it = find(v.begin(), v.end(), target);
int c = count(v.begin(), v.end(), target);
auto mx = max_element(v.begin(), v.end());
auto mn = min_element(v.begin(), v.end());
```

### `accumulate`

```cpp
#include <numeric>

// Pitfall: always pass 0LL for large sums; passing 0 accumulates in 32-bit int and overflows!
long long sum = accumulate(v.begin(), v.end(), 0LL);
```

- **Time:** $O(n)$, **Space:** $O(1)$

## Python Standard Library Equivalents

### Container Mapping

| C++ STL             | Python Equivalent                  | Complexity                             | Key Differences & Gotchas                                                                                 |
| ------------------- | ---------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `vector`            | `list`                             | $O(1)$ index & `append`/`pop()`        | `pop(0)` / `insert(0, x)` is $O(n)$; slicing `a[l:r]` copies in $O(r-l)$                                  |
| `deque` / `queue`   | `collections.deque`                | $O(1)$ both ends                       | Use `append`/`popleft` for BFS queues; indexing middle is $O(n)$                                          |
| `stack`             | `list`                             | $O(1)$ `append`/`pop()`                | Just use a plain `list`                                                                                   |
| `priority_queue`    | `heapq` (on `list`)                | $O(\log n)$ push/pop, $O(n)$ `heapify` | **Min-heap by default**; negate values for max-heap                                                       |
| `unordered_map`     | `dict` / `defaultdict` / `Counter` | $O(1)$ avg                             | Preserves insertion order (Python 3.7+); `defaultdict(list)` avoids key checks                            |
| `unordered_set`     | `set`                              | $O(1)$ avg                             | Elements must be hashable (use `tuple`, not `list`)                                                       |
| `map` / `set` (BST) | _No stdlib BST_                    | —                                      | Use `sortedcontainers.SortedList` if available (LeetCode has it!), else `bisect` or lazy-deletion `heapq` |

### Algorithm Mapping

| C++ STL                       | Python Equivalent                             | Notes                                                                               |
| ----------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------- |
| `sort(v.begin(), v.end())`    | `a.sort()` / `sorted(a)`                      | **Timsort**: stable, $O(n \log n)$ worst-case, $O(n)$ space                         |
| Custom comparator             | `key=lambda x: ...` or `functools.cmp_to_key` | Prefer `key=` (much faster than `cmp_to_key`)                                       |
| `lower_bound`                 | `bisect.bisect_left(a, x)`                    | Returns index of first `>= x`                                                       |
| `upper_bound`                 | `bisect.bisect_right(a, x)`                   | Returns index of first `> x`                                                        |
| `reverse`                     | `a.reverse()` / `a[::-1]`                     | `.reverse()` is in-place $O(1)$ space; `[::-1]` allocates copy                      |
| `accumulate`                  | `sum(a)` / `itertools.accumulate(a)`          | Arbitrary-precision `int` (no overflow); `itertools.accumulate` returns prefix sums |
| `next_permutation`            | `itertools.permutations(a)`                   | Yields all permutations as tuples (does not deduplicate equal elements)             |
| `max_element` / `min_element` | `max(a, key=...)` / `min(a, key=...)`         | Returns the value directly, not an iterator                                         |

### Common Python Snippets & Gotchas

```python
from bisect import bisect_left, bisect_right
from collections import Counter, defaultdict, deque
from functools import cmp_to_key
import heapq

# 1. Max-heap in Python (negate values)
max_heap = []
heapq.heappush(max_heap, -5)
largest = -heapq.heappop(max_heap)

# 2. Tie-breaker pitfall in heapq when payloads aren't comparable (e.g., ListNode)
# Bad:  heapq.heappush(pq, (node.val, node)) -> TypeError on equal vals
# Good: heapq.heappush(pq, (node.val, idx, node))

# 3. 2D grid initialization trap
# Bad:  grid = [[0] * cols] * rows        # all rows alias the same list!
# Good: grid = [[0] * cols for _ in range(rows)]

# 4. Binary search with bisect
idx_ge = bisect_left(arr, target)   # lower_bound (>= target)
idx_gt = bisect_right(arr, target)  # upper_bound (> target)

# 5. Custom sort comparator (e.g., Largest Number: "9" before "34")
nums_str.sort(key=cmp_to_key(lambda a, b: -1 if a + b > b + a else (1 if a + b < b + a else 0)))
```

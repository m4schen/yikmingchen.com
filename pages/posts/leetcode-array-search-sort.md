---
title: "Algorithm Templates I: Arrays, Binary Search, Sorting & Bitwise"
date: 2026-02-22T00:00:00Z
tech: true
lang: en
type: note
duration: 15min
description: "C++ and Python algorithm study notes: red-blue open-interval binary search, sliding window, prefix sum/diff, monotonic stack & queue, sorting, and set-theory bitwise tricks."
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>Available in:</span>
  <a href="/posts/leetcode-array-search-sort-zh" font-semibold op75 hover:op100 transition>
    中文
  </a>
</div>

[[toc]]

Series: **Part I (Arrays, Binary Search, Sorting & Bitwise)** · [Part II (Trees, Backtracking & DP)](/posts/leetcode-tree-dp) · [Part III (Strings & Graphs)](/posts/leetcode-graph-string)

## Two Pointers & Sliding Window

Two pointers come in two flavors: opposite-direction pointers move inward from both ends (sorted 2Sum/3Sum, Container With Most Water, Trapping Rain Water), while same-direction pointers form a sliding window whenever the condition is monotonic.

For a fixed-length window of size `k`, follow three steps: enter, update the answer, and leave. For a variable-length window, follow the monotonicity direction: when shorter windows are valid (finding the longest subarray), shrink `l` while invalid and update outside the loop; when longer windows are valid (finding the shortest subarray), shrink `l` while valid and update inside the loop. Queries asking for an exact count `k` usually reduce to `atLeast(k) - atLeast(k + 1)`.

```cpp
// Variable-length sliding window (shorter is valid -> longest subarray with sum <= k)
int longestSubarray(const vector<int>& nums, int k) {
  int l = 0, ans = 0;
  long long sum = 0;
  for (int r = 0; r < (int)nums.size(); r++) {
    sum += nums[r];            // 1. enter
    while (sum > k)            // 2. shrink while invalid
      sum -= nums[l++];
    ans = max(ans, r - l + 1); // 3. update answer
  }
  return ans;
}
```

```python
def longest_subarray(nums: list[int], k: int) -> int:
    l = s = ans = 0
    for r, x in enumerate(nums):
        s += x
        while s > k:
            s -= nums[l]
            l += 1
        ans = max(ans, r - l + 1)
    return ans
```

## Binary Search

Maintain an uncolored **open interval `(l, r)`** with a single invariant: every index `<= l` is red (`< target`) and every index `>= r` is blue (`>= target`). Start at `l = -1, r = n` and loop `while (l + 1 < r)` so `mid` always lies strictly inside `(l, r)` without infinite loops; when the loop ends, `r` is the first index with `nums[r] >= target`.

On integer arrays, all four boundary queries reduce to one `lowerBound(nums, x)`: first `>= x` is `lowerBound(nums, x)`, first `> x` is `lowerBound(nums, x + 1)`, last `< x` is `lowerBound(nums, x) - 1`, and last `<= x` is `lowerBound(nums, x + 1) - 1`.

Binary search on the answer follows the same invariant. To minimize a maximum (`false ... true`), set `r = mid` when `check(mid)` holds and return `r`; to maximize a minimum (`true ... false`), set `l = mid` when `check(mid)` holds and return `l`.

```cpp
// First index i where nums[i] >= target (returns n if none)
int lowerBound(const vector<int>& nums, int target) {
  int l = -1, r = nums.size();
  while (l + 1 < r) {
    int mid = l + (r - l) / 2;
    (nums[mid] >= target ? r : l) = mid;
  }
  return r;
}

// Minimize maximum: smallest x in [lo, hi] where check(x) is true
long long minFeasible(long long lo, long long hi, auto check) {
  long long l = lo - 1, r = hi + 1;
  while (l + 1 < r) {
    long long mid = l + (r - l) / 2;
    (check(mid) ? r : l) = mid;
  }
  return r;
}
```

```python
def lower_bound(nums: list[int], target: int) -> int:
    l, r = -1, len(nums)
    while l + 1 < r:
        mid = (l + r) // 2
        if nums[mid] >= target:
            r = mid  # blue
        else:
            l = mid  # red
    return r

def min_feasible(lo: int, hi: int, check) -> int:
    """Smallest x in [lo, hi] where check(x) is True."""
    l, r = lo - 1, hi + 1
    while l + 1 < r:
        mid = (l + r) // 2
        if check(mid):
            r = mid
        else:
            l = mid
    return r
```

## Prefix Sum & Difference Array

A 1D prefix sum `pre[i + 1] = pre[i] + nums[i]` answers any closed range `[l, r]` in $O(1)$ via `pre[r + 1] - pre[l]`, and the 2D version answers submatrix `[r1..r2][c1..c2]` via `s[r2 + 1][c2 + 1] - s[r1][c2 + 1] - s[r2 + 1][c1] + s[r1][c1]`. For repeated range additions `[l, r] += val`, record `diff[l] += val` and `diff[r + 1] -= val` in $O(1)$, then reconstruct with a single prefix sum pass.

```cpp
// 1D Prefix Sum
vector<long long> pre(n + 1, 0);
for (int i = 0; i < n; i++)
  pre[i + 1] = pre[i] + nums[i];

// 2D Prefix Sum (m x n)
vector<vector<int>> s(m + 1, vector<int>(n + 1, 0));
for (int i = 0; i < m; i++)
  for (int j = 0; j < n; j++)
    s[i + 1][j + 1] = s[i][j + 1] + s[i + 1][j] - s[i][j] + grid[i][j];

// 1D Difference Array: add val to [l, r]
vector<int> diff(n + 1, 0);
diff[l] += val;
diff[r + 1] -= val;
for (int i = 1; i < n; i++)
  diff[i] += diff[i - 1];
```

```python
# 1D Prefix Sum
pre = [0] * (n + 1)
for i, x in enumerate(nums):
    pre[i + 1] = pre[i] + x

# 2D Prefix Sum (m x n)
s = [[0] * (n + 1) for _ in range(m + 1)]
for i in range(m):
    for j in range(n):
        s[i + 1][j + 1] = s[i][j + 1] + s[i + 1][j] - s[i][j] + grid[i][j]

# 1D Difference Array
diff = [0] * (n + 1)
diff[l] += val
diff[r + 1] -= val
for i in range(1, n):
    diff[i] += diff[i - 1]
```

## Monotonic Stack & Monotonic Queue

Both share the same core idea: **discard useless elements promptly so the remaining elements stay monotonic**.

### Monotonic Stack

For next-greater or next-smaller queries, store indices on the stack. Scanning left to right, whenever `nums[i]` beats `nums[st.top()]`, the answer for `st.top()` is finalized and it can be popped immediately.

```cpp
vector<int> nextGreater(const vector<int>& nums) {
  int n = nums.size();
  vector<int> ans(n, -1);
  stack<int> st; // indices with decreasing values
  for (int i = 0; i < n; i++) {
    while (!st.empty() && nums[i] > nums[st.top()]) {
      ans[st.top()] = nums[i];
      st.pop();
    }
    st.push(i);
  }
  return ans;
}
```

```python
def next_greater(nums: list[int]) -> list[int]:
    ans = [-1] * len(nums)
    st: list[int] = []
    for i, x in enumerate(nums):
        while st and x > nums[st[-1]]:
            ans[st.pop()] = x
        st.append(i)
    return ans
```

### Monotonic Queue

For sliding window maximum, each index takes three steps: pop smaller indices from the back and push `i`, drop the front if it has left the window (`<= i - k`), and record `nums[dq.front()]` once `i >= k - 1`.

```cpp
vector<int> maxSlidingWindow(const vector<int>& nums, int k) {
  deque<int> dq; // indices with strictly decreasing values
  vector<int> ans;
  for (int i = 0; i < (int)nums.size(); i++) {
    while (!dq.empty() && nums[dq.back()] <= nums[i])
      dq.pop_back();              // 1. enter
    dq.push_back(i);
    if (dq.front() <= i - k)
      dq.pop_front();             // 2. leave
    if (i >= k - 1)
      ans.push_back(nums[dq.front()]); // 3. record
  }
  return ans;
}
```

```python
from collections import deque

def max_sliding_window(nums: list[int], k: int) -> list[int]:
    dq: deque[int] = deque()
    ans = []
    for i, x in enumerate(nums):
        while dq and nums[dq[-1]] <= x:
            dq.pop()              # 1. enter
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()          # 2. leave
        if i >= k - 1:
            ans.append(nums[dq[0]])  # 3. record
    return ans
```

## Sorting & Divide and Conquer

### 3-Way QuickSort & QuickSelect

A random pivot paired with 3-way Dutch National Flag partitioning avoids $O(n^2)$ degradation on sorted inputs and heavy duplicates. Recursing into only the side containing `k` gives expected $O(n)$ QuickSelect for the 0-indexed `k`-th smallest element.

```cpp
// Partition a[l..r] into < pivot, == pivot, > pivot; returns {lt, gt}
pair<int, int> partition3(vector<int>& a, int l, int r) {
  int pivot = a[l + rand() % (r - l + 1)];
  int lt = l, i = l, gt = r;
  while (i <= gt) {
    if (a[i] < pivot) swap(a[lt++], a[i++]);
    else if (a[i] > pivot) swap(a[i], a[gt--]);
    else i++;
  }
  return {lt, gt};
}

void quickSort(vector<int>& a, int l, int r) {
  if (l >= r) return;
  auto [lt, gt] = partition3(a, l, r);
  quickSort(a, l, lt - 1);
  quickSort(a, gt + 1, r);
}

int quickSelect(vector<int>& a, int l, int r, int k) {
  while (l < r) {
    auto [lt, gt] = partition3(a, l, r);
    if (k < lt) r = lt - 1;
    else if (k > gt) l = gt + 1;
    else return a[k];
  }
  return a[l];
}
```

```python
import random

def partition3(a: list[int], l: int, r: int) -> tuple[int, int]:
    pivot = a[random.randint(l, r)]
    lt, i, gt = l, l, r
    while i <= gt:
        if a[i] < pivot:
            a[lt], a[i] = a[i], a[lt]
            lt += 1
            i += 1
        elif a[i] > pivot:
            a[i], a[gt] = a[gt], a[i]
            gt -= 1
        else:
            i += 1
    return lt, gt

def quick_sort(a: list[int], l: int, r: int) -> None:
    if l >= r:
        return
    lt, gt = partition3(a, l, r)
    quick_sort(a, l, lt - 1)
    quick_sort(a, gt + 1, r)

def quick_select(a: list[int], l: int, r: int, k: int) -> int:
    while l < r:
        lt, gt = partition3(a, l, r)
        if k < lt:
            r = lt - 1
        elif k > gt:
            l = gt + 1
        else:
            return a[k]
    return a[l]
```

### MergeSort & Inversion Count

MergeSort is stable with $O(n \log n)$ worst-case time and $O(n)$ auxiliary space. During the merge, whenever `a[j] < a[i]`, every remaining element in `a[i..mid]` forms an inversion with `a[j]`, adding `mid - i + 1`.

```cpp
long long mergeSort(vector<int>& a, vector<int>& tmp, int l, int r) {
  if (l >= r) return 0;
  int mid = l + (r - l) / 2;
  long long inv = mergeSort(a, tmp, l, mid) + mergeSort(a, tmp, mid + 1, r);
  int i = l, j = mid + 1, k = l;
  while (i <= mid && j <= r) {
    if (a[i] <= a[j]) tmp[k++] = a[i++];
    else { inv += mid - i + 1; tmp[k++] = a[j++]; }
  }
  while (i <= mid) tmp[k++] = a[i++];
  while (j <= r) tmp[k++] = a[j++];
  for (int p = l; p <= r; p++) a[p] = tmp[p];
  return inv;
}
```

```python
def merge_sort(a: list[int], tmp: list[int], l: int, r: int) -> int:
    if l >= r:
        return 0
    mid = (l + r) // 2
    inv = merge_sort(a, tmp, l, mid) + merge_sort(a, tmp, mid + 1, r)
    i, j, k = l, mid + 1, l
    while i <= mid and j <= r:
        if a[i] <= a[j]:
            tmp[k] = a[i]; i += 1
        else:
            inv += mid - i + 1
            tmp[k] = a[j]; j += 1
        k += 1
    while i <= mid: tmp[k] = a[i]; i += 1; k += 1
    while j <= r: tmp[k] = a[j]; j += 1; k += 1
    a[l:r + 1] = tmp[l:r + 1]
    return inv
```

## Bit Manipulation

Viewing an integer `s` as a subset of `{0, 1, ..., n - 1}` maps most bit tricks cleanly onto set operations:

| Set Operation                   | Bitwise Formula             | Notes                                           |
| ------------------------------- | --------------------------- | ----------------------------------------------- |
| Element `i` in `s`?             | `(s >> i) & 1`              | Check k-th bit                                  |
| Add `i` to `s`                  | `s \| (1 << i)`             | Set k-th bit                                    |
| Remove `i` from `s`             | `s & ~(1 << i)`             | Clear k-th bit                                  |
| Toggle `i` in `s`               | `s ^ (1 << i)`              | Symmetric difference                            |
| Remove lowest element           | `s & (s - 1)`               | Power of 2 check: `s > 0 && (s & (s - 1)) == 0` |
| Extract lowest element (lowbit) | `s & (-s)`                  | Used in Fenwick Tree (BIT)                      |
| Set size `\|s\|`                | C++ `__builtin_popcount(s)` | Python `s.bit_count()`                          |
| Highest bit index               | C++ `31 - __builtin_clz(s)` | Python `s.bit_length() - 1`                     |

```cpp
// Enumerate all non-empty subsets of `s` (O(3^n) summed across all masks)
for (int sub = s; sub > 0; sub = (sub - 1) & s) {
  // process `sub`
}
```

```python
# Enumerate all non-empty subsets of `s`
sub = s
while sub:
    # process `sub`
    sub = (sub - 1) & s

# Python negative-int gotcha: mask with 0xFFFFFFFF for 32-bit signed bit problems
```

## References

Study notes adapted from [0x3F (EndlessCheng)'s algorithm series & problem lists](https://leetcode.cn/circle/discuss/RvFUtj/) and [codeforces-go](https://github.com/EndlessCheng/codeforces-go).

---
title: "算法模板 I：数组、二分、排序与位运算"
date: 2026-02-22T00:00:00Z
tech: true
lang: zh
type: note
duration: 15min
description: "C++ 与 Python 算法学习笔记：相向双指针与滑动窗口、红蓝染色左开右开二分、前缀和与差分、单调栈队列、三路快排与归并、集合论位运算。"
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>其他语言：</span>
  <a href="/posts/leetcode-array-search-sort" font-semibold op75 hover:op100 transition>
    English
  </a>
</div>

[[toc]]

系列目录：**篇 I（数组、二分、排序与位运算）** · [篇 II（树、回溯与背包 DP）](/posts/leetcode-tree-dp-zh) · [篇 III（字符串与图论）](/posts/leetcode-graph-string-zh)

## 双指针与滑动窗口

双指针一般分两种：相向双指针靠左右两端往中间逼近，常见于有序数组的两数或三数之和、盛水容器和接雨水；同向双指针就是滑动窗口，前提是区间满足单调性。

滑动窗口里，定长窗口记住入窗口、更新答案、出窗口三步即可。不定长窗口看单调方向：越短越合法时（求最长子数组），窗口失效就收缩左端点并在循环外更新答案；越长越合法时（求最短子数组），窗口合法就一直收缩并在循环内更新答案；如果题目问「恰好等于 `k`」，通常拆成两个「至少」相减，即 `atLeast(k) - atLeast(k + 1)`。

```cpp
// 不定长滑窗（越短越合法：求元素和 <= k 的最长子数组，非负数组）
int longestSubarray(const vector<int>& nums, int k) {
  int l = 0, ans = 0;
  long long sum = 0;
  for (int r = 0; r < (int)nums.size(); r++) {
    sum += nums[r];            // 1. 入窗口
    while (sum > k)            // 2. 不合法则收缩左端点
      sum -= nums[l++];
    ans = max(ans, r - l + 1); // 3. 更新答案
  }
  return ans;
}
```

```python
def longest_subarray(nums: list[int], k: int) -> int:
    l = s = ans = 0
    for r, x in enumerate(nums):
        s += x                    # 1. 入窗口
        while s > k:              # 2. 不合法则收缩左端点
            s -= nums[l]
            l += 1
        ans = max(ans, r - l + 1) # 3. 更新答案
    return ans
```

## 二分查找

用红蓝染色维护一个未染色的**左开右开区间 `(l, r)`**：`<= l` 恒为红色（`< target`），`>= r` 恒为蓝色（`>= target`）。初始令 `l = -1, r = n`，循环条件写成 `while (l + 1 < r)`，这样 `mid` 严格落在区间内部，永远不会死循环；结束时 `l + 1 == r`，`r` 就是第一个满足 `nums[r] >= target` 的位置。

对于整数数组，四种常见询问全部可以归一到同一个 `lowerBound(nums, x)`。 第一个 `>= x` 就是 `lowerBound(nums, x)`，第一个 `> x` 是 `lowerBound(nums, x + 1)`，最后一个 `< x` 是 `lowerBound(nums, x) - 1`，最后一个 `<= x` 是 `lowerBound(nums, x + 1) - 1`。

二分答案同样套这套不变量。最小化最大值时，`check` 呈先假后真，满足条件就收缩右边界 `r = mid`，最终返回 `r`；最大化最小值时，`check` 呈先真后假，满足条件就推进左边界 `l = mid`，最终返回 `l`。

```cpp
// 返回首个 nums[i] >= target 的下标（不存在则返回 n）
int lowerBound(const vector<int>& nums, int target) {
  int l = -1, r = nums.size();
  while (l + 1 < r) {
    int mid = l + (r - l) / 2;
    (nums[mid] >= target ? r : l) = mid; // 蓝 -> r, 红 -> l
  }
  return r;
}

// 二分答案（最小化最大值）：[lo, hi] 中满足 check(x) 的最小 x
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
            r = mid  # 蓝
        else:
            l = mid  # 红
    return r

def min_feasible(lo: int, hi: int, check) -> int:
    l, r = lo - 1, hi + 1
    while l + 1 < r:
        mid = (l + r) // 2
        if check(mid):
            r = mid
        else:
            l = mid
    return r
```

## 前缀和与差分数组

一维前缀和递推为 `pre[i + 1] = pre[i] + nums[i]`，闭区间 `[l, r]` 的和即 `pre[r + 1] - pre[l]`；二维前缀和同理，子矩阵 `[r1..r2][c1..c2]` 的和为 `s[r2 + 1][c2 + 1] - s[r1][c2 + 1] - s[r2 + 1][c1] + s[r1][c1]`。需要频繁对区间 `[l, r]` 统一加减 `val` 时，用差分数组记录 `diff[l] += val` 与 `diff[r + 1] -= val`，最后做一次前缀和还原即可。

```cpp
// 一维前缀和
vector<long long> pre(n + 1, 0);
for (int i = 0; i < n; i++) pre[i + 1] = pre[i] + nums[i];

// 二维前缀和 (m x n)
vector<vector<int>> s(m + 1, vector<int>(n + 1, 0));
for (int i = 0; i < m; i++)
  for (int j = 0; j < n; j++)
    s[i + 1][j + 1] = s[i][j + 1] + s[i + 1][j] - s[i][j] + grid[i][j];

// 一维差分
vector<int> diff(n + 1, 0);
diff[l] += val;
diff[r + 1] -= val;
for (int i = 1; i < n; i++) diff[i] += diff[i - 1];
```

```python
# 一维前缀和
pre = [0] * (n + 1)
for i, x in enumerate(nums):
    pre[i + 1] = pre[i] + x

# 二维前缀和 (m x n)
s = [[0] * (n + 1) for _ in range(m + 1)]
for i in range(m):
    for j in range(n):
        s[i + 1][j + 1] = s[i][j + 1] + s[i + 1][j] - s[i][j] + grid[i][j]

# 一维差分
diff = [0] * (n + 1)
diff[l] += val
diff[r + 1] -= val
for i in range(1, n):
    diff[i] += diff[i - 1]
```

## 单调栈与单调队列

两者的核心思路一致：**及时去掉无用数据，让栈或队列里的元素始终保持单调**。

### 单调栈

求「下一个更大或更小元素」时，栈内只存下标。从左到右扫描，一旦新元素大于栈顶对应的值，栈顶的答案就已经确定，记录后立即弹出。

```cpp
vector<int> nextGreater(const vector<int>& nums) {
  int n = nums.size();
  vector<int> ans(n, -1);
  stack<int> st; // 栈内下标对应的值单调递减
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

### 单调队列

求滑动窗口最值时，每遍历到一个下标只做三步：队尾比当前元素小的全弹出后再入队；队首滑出窗口就出队；等窗口凑满 `k` 个元素后，队首就是当前窗口的最大值。

```cpp
vector<int> maxSlidingWindow(const vector<int>& nums, int k) {
  deque<int> dq; // 下标对应的值严格递减
  vector<int> ans;
  for (int i = 0; i < (int)nums.size(); i++) {
    while (!dq.empty() && nums[dq.back()] <= nums[i]) dq.pop_back(); // 1. 入
    dq.push_back(i);
    if (dq.front() <= i - k) dq.pop_front();                         // 2. 出
    if (i >= k - 1) ans.push_back(nums[dq.front()]);                 // 3. 记录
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
            dq.pop()                 # 1. 入
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()             # 2. 出
        if i >= k - 1:
            ans.append(nums[dq[0]])  # 3. 记录
    return ans
```

## 排序与分治

### 随机三路快排与 QuickSelect

随机选主元配合三路划分，可以避免有序数组或大量重复元素让快排退化到 $O(n^2)$。在同一份划分逻辑上只递归目标所在的那一侧，就是期望 $O(n)$ 求第 `k` 小（0 下标）的 QuickSelect。

```cpp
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
            a[lt], a[i] = a[i], a[lt]; lt += 1; i += 1
        elif a[i] > pivot:
            a[i], a[gt] = a[gt], a[i]; gt -= 1
        else:
            i += 1
    return lt, gt

def quick_sort(a: list[int], l: int, r: int) -> None:
    if l >= r: return
    lt, gt = partition3(a, l, r)
    quick_sort(a, l, lt - 1)
    quick_sort(a, gt + 1, r)

def quick_select(a: list[int], l: int, r: int, k: int) -> int:
    while l < r:
        lt, gt = partition3(a, l, r)
        if k < lt: r = lt - 1
        elif k > gt: l = gt + 1
        else: return a[k]
    return a[l]
```

### 归并排序与逆序对

归并排序稳定，最坏时间 $O(n \log n)$、额外空间 $O(n)$。合并左右两半时，一旦出现 `a[j] < a[i]`，左半边剩下的 `a[i..mid]` 全部大于 `a[j]`，顺手累加 `mid - i + 1` 就能算出逆序对总数。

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
    if l >= r: return 0
    mid = (l + r) // 2
    inv = merge_sort(a, tmp, l, mid) + merge_sort(a, tmp, mid + 1, r)
    i, j, k = l, mid + 1, l
    while i <= mid and j <= r:
        if a[i] <= a[j]: tmp[k] = a[i]; i += 1
        else: inv += mid - i + 1; tmp[k] = a[j]; j += 1
        k += 1
    while i <= mid: tmp[k] = a[i]; i += 1; k += 1
    while j <= r: tmp[k] = a[j]; j += 1; k += 1
    a[l:r + 1] = tmp[l:r + 1]
    return inv
```

## 位运算

把整数 `s` 的二进制位看成集合 `{0, 1, ..., n - 1}` 的一个子集，很多位运算技巧就能直接对应到集合操作：

| 集合操作               | 位运算写法                  | 说明                                       |
| ---------------------- | --------------------------- | ------------------------------------------ |
| 元素 `i` 属于 `s`      | `(s >> i) & 1`              | 判断第 `i` 位是否为 1                      |
| 并入元素 `i`           | `s \| (1 << i)`             | 第 `i` 位置 1                              |
| 移除元素 `i`           | `s & ~(1 << i)`             | 第 `i` 位置 0                              |
| 翻转元素 `i`           | `s ^ (1 << i)`              | 对称差                                     |
| 删去最小元素           | `s & (s - 1)`               | 判断 2 的幂：`s > 0 && (s & (s - 1)) == 0` |
| 取出最小元素（lowbit） | `s & (-s)`                  | 树状数组（BIT）核心                        |
| 集合大小               | C++ `__builtin_popcount(s)` | Python `s.bit_count()`                     |
| 最大元素下标           | C++ `31 - __builtin_clz(s)` | Python `s.bit_length() - 1`                |

```cpp
// 枚举集合 s 的全部非空子集（对所有掩码求和总复杂度 O(3^n)）
for (int sub = s; sub > 0; sub = (sub - 1) & s) {
  // 处理 sub
}
```

```python
# 枚举集合 s 的全部非空子集
sub = s
while sub:
    sub = (sub - 1) & s

# Python 负数位运算坑：整数精度无限，32 位有符号位题需配合 & 0xFFFFFFFF
```

## References

本篇为学习[灵茶山艾府（0x3F）基础算法精讲与题单](https://leetcode.cn/circle/discuss/RvFUtj/)及 [codeforces-go](https://github.com/EndlessCheng/codeforces-go) 过程中的个人笔记与模板整理。

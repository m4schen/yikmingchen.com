---
title: "Algorithm Templates II: Trees, Backtracking & Knapsack DP"
date: 2026-02-23T00:00:00Z
tech: true
lang: en
type: note
duration: 15min
description: "C++ and Python templates following 0x3F's framework: tree top-down vs bottom-up recursion, Trie, pick-or-skip / enumerate-next backtracking, and 0-1 / unbounded knapsack DP."
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>Available in:</span>
  <a href="/posts/leetcode-tree-dp-zh" font-semibold op75 hover:op100 transition>
    中文
  </a>
</div>

[[toc]]

Series: [Part I (Arrays, Binary Search, Sorting & Bitwise)](/posts/leetcode-array-search-sort) · **Part II (Trees, Backtracking & DP)** · [Part III (Strings & Graphs)](/posts/leetcode-graph-string)

## Trees & Trie

### Recursion: Top-Down ("Pass Down") vs. Bottom-Up ("Return Up")

In 0x3F's tree framework, separate every DFS problem into two directions:

- **Top-down (Preorder / pass down):** carry path state (depth, path sum, `(lo, hi)` BST bounds) down via parameters; update answer at leaves.
- **Bottom-up (Postorder / return up):** treat the tree as subproblems — ask left and right children for their answers (height, size, max single-branch chain) and combine at the current node. For **diameter / max path sum**, update the global answer with `left + right` (turning at `node`), while returning `max(left, right)` (a single chain upward).
- **Inorder (BST):** yields a strictly increasing sequence (validate BST, k-th smallest, min diff).
- **Level-order (BFS):** shortest path / min depth / level-by-level processing.

```cpp
// Bottom-up pattern: tree diameter (update global with turn, return single chain)
int ans = 0;
int dfs(TreeNode* node) {
  if (!node) return -1;
  int l = dfs(node->left) + 1;
  int r = dfs(node->right) + 1;
  ans = max(ans, l + r); // path turning at `node`
  return max(l, r);      // longest chain returned to parent
}

// Level-order BFS
vector<vector<int>> levelOrder(TreeNode* root) {
  vector<vector<int>> res;
  if (!root) return res;
  queue<TreeNode*> q;
  q.push(root);
  while (!q.empty()) {
    vector<int> level;
    for (int sz = q.size(); sz > 0; sz--) {
      TreeNode* cur = q.front(); q.pop();
      level.push_back(cur->val);
      if (cur->left) q.push(cur->left);
      if (cur->right) q.push(cur->right);
    }
    res.push_back(move(level));
  }
  return res;
}
```

```python
from collections import deque

def diameter_of_binary_tree(root) -> int:
    ans = 0
    def dfs(node) -> int:
        nonlocal ans
        if not node:
            return -1
        l = dfs(node.left) + 1
        r = dfs(node.right) + 1
        ans = max(ans, l + r)
        return max(l, r)
    dfs(root)
    return ans

def level_order(root) -> list[list[int]]:
    if not root:
        return []
    res, q = [], deque([root])
    while q:
        level = []
        for _ in range(len(q)):
            node = q.popleft()
            level.append(node.val)
            if node.left: q.append(node.left)
            if node.right: q.append(node.right)
        res.append(level)
    return res
```

### Trie (Prefix Tree)

$O(L)$ per operation ($L$ = word length). Use **Hash Table** for exact match only; use **Trie** for prefix queries (`startsWith`), lexicographical order, or multi-pattern matching.

```cpp
class Trie {
  struct Node {
    Node* child[26] = {};
    bool isEnd = false;
  };
  Node* root = new Node();

  Node* findNode(const string& s) const {
    Node* cur = root;
    for (char c : s) {
      cur = cur->child[c - 'a'];
      if (!cur) return nullptr;
    }
    return cur;
  }

public:
  void insert(const string& word) {
    Node* cur = root;
    for (char c : word) {
      int idx = c - 'a';
      if (!cur->child[idx]) cur->child[idx] = new Node();
      cur = cur->child[idx];
    }
    cur->isEnd = true;
  }
  bool search(const string& word) const { auto p = findNode(word); return p && p->isEnd; }
  bool startsWith(const string& prefix) const { return findNode(prefix) != nullptr; }
};
```

```python
class Trie:
    def __init__(self):
        self.root: dict = {}

    def insert(self, word: str) -> None:
        cur = self.root
        for ch in word:
            cur = cur.setdefault(ch, {})
        cur["#"] = True

    def _find(self, s: str) -> dict | None:
        cur = self.root
        for ch in s:
            if ch not in cur:
                return None
            cur = cur[ch]
        return cur

    def search(self, word: str) -> bool:
        node = self._find(word)
        return node is not None and "#" in node

    def starts_with(self, prefix: str) -> bool:
        return self._find(prefix) is not None
```

## Backtracking (0x3F Two Perspectives)

Every subset / combination problem can be framed in two ways:

1. **Input view (Pick or Skip):** at index `i`, either skip `nums[i]` or pick `nums[i]` and recurse to `i + 1`.
2. **Answer view (Enumerate Next):** pick the next element `j` from `[i..n-1]`, recurse to `j + 1`. Easier for pruning (e.g., for combinations of size `k`, stop early if remaining elements `< k - len(path)`) and same-level deduplication (`j > i && nums[j] == nums[j - 1]`).
3. **Permutations:** pick any element not yet in `onPath`; dedup with `j > 0 && nums[j] == nums[j - 1] && !onPath[j - 1]`.

```cpp
// Answer view: subsets with duplicates (sort nums first)
void dfsSubsets(const vector<int>& nums, int i, vector<int>& path, vector<vector<int>>& res) {
  res.push_back(path);
  for (int j = i; j < (int)nums.size(); j++) {
    if (j > i && nums[j] == nums[j - 1]) continue;
    path.push_back(nums[j]);
    dfsSubsets(nums, j + 1, path, res);
    path.pop_back();
  }
}

// Permutations with `onPath`
void dfsPerm(const vector<int>& nums, vector<bool>& onPath, vector<int>& path, vector<vector<int>>& res) {
  if (path.size() == nums.size()) { res.push_back(path); return; }
  for (int j = 0; j < (int)nums.size(); j++) {
    if (onPath[j] || (j > 0 && nums[j] == nums[j - 1] && !onPath[j - 1])) continue;
    onPath[j] = true;
    path.push_back(nums[j]);
    dfsPerm(nums, onPath, path, res);
    path.pop_back();
    onPath[j] = false;
  }
}
```

```python
def subsets_with_dup(nums: list[int]) -> list[list[int]]:
    nums.sort()
    res, path = [], []
    def dfs(i: int) -> None:
        res.append(path.copy())
        for j in range(i, len(nums)):
            if j > i and nums[j] == nums[j - 1]:
                continue
            path.append(nums[j])
            dfs(j + 1)
            path.pop()
    dfs(0)
    return res

def permute_unique(nums: list[int]) -> list[list[int]]:
    nums.sort()
    res, path = [], []
    on_path = [False] * len(nums)
    def dfs() -> None:
        if len(path) == len(nums):
            res.append(path.copy())
            return
        for j in range(len(nums)):
            if on_path[j] or (j > 0 and nums[j] == nums[j - 1] and not on_path[j - 1]):
                continue
            on_path[j] = True
            path.append(nums[j])
            dfs()
            path.pop()
            on_path[j] = False
    dfs()
    return res
```

## Dynamic Programming (0x3F Three-Step Translation)

0x3F's standard derivation path for any DP problem:

1. **Backtracking (`dfs(i, ...)`):** think from the last item/index — _pick or skip_, or _enumerate the previous decision_.
2. **Memoization:** cache `dfs` states (`@cache` in Python / `memo` table in C++).
3. **1:1 Translation to Iterative DP (`f` array):** shift index by `+1` to handle `i == -1` base cases cleanly, then compress dimensions into a rolling 1D array when row `i + 1` only reads row `i`.

Common state families:

- **Linear:** `f[i] = g(f[i - 1], ...)` (Kadane: `f[i] = max(f[i - 1], 0) + nums[i]`)
- **2D Grid / Dual-Sequence (LCS, Edit Distance):** `f[i + 1][j + 1]` from `f[i][j]`, `f[i][j + 1]`, `f[i + 1][j]`
- **Interval DP:** `f[l][r] = min/max(f[l][k] + f[k + 1][r] + cost)` (iterate `l` backwards, `r` forwards)
- **State Machine (Stocks):** `f[i + 1][hold]` vs `f[i + 1][not_hold]`
- **Bitmask DP:** `f[s]` over subset `s` (see [Bit Manipulation](/posts/leetcode-array-search-sort#bit-manipulation-0x3f-set-theory-lens))

### 0-1 Knapsack vs. Unbounded Knapsack

In 0x3F's knapsack taxonomy, distinguish **item reuse** (loop direction) and **capacity constraint** (base cases):

| Variant                                                      | Outer Loop              | Inner Capacity Loop                                 | Base Cases (`f[0]` / rest)                                                              |
| ------------------------------------------------------------ | ----------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **0-1 Knapsack** (use each item $\le 1$ time)                | Items                   | **Backwards:** `cap` down to `w`                    | Max val (at most): `0` / `0`; Exact: `0` / `-INF` (or `+INF` for min); Count: `1` / `0` |
| **Unbounded Knapsack** (unlimited reuse)                     | Items                   | **Forwards:** `w` up to `cap`                       | Same as above                                                                           |
| **At-Least `cap`** (e.g., min cost for sum $\ge \text{cap}$) | Items                   | Same direction, transition reads `f[max(c - w, 0)]` | `0` / `+INF`                                                                            |
| **Unbounded Count: Combinations** (Coin Change II)           | **Items**               | **Forwards:** `w..cap`                              | `1` / `0`                                                                               |
| **Unbounded Count: Permutations** (Combination Sum IV)       | **Capacity** (`1..cap`) | **Items**                                           | `1` / `0`                                                                               |

```cpp
// 1. 0-1 Knapsack: max value with capacity <= cap (backwards inner loop)
int knapsack01(const vector<int>& w, const vector<int>& v, int cap) {
  vector<int> f(cap + 1, 0);
  for (int i = 0; i < (int)w.size(); i++)
    for (int c = cap; c >= w[i]; c--)
      f[c] = max(f[c], f[c - w[i]] + v[i]);
  return f[cap];
}

// 2. Unbounded Knapsack: min coins for EXACT amount (forwards inner loop)
int coinChangeMin(const vector<int>& coins, int amount) {
  const int INF = amount + 1;
  vector<int> f(amount + 1, INF);
  f[0] = 0;
  for (int x : coins)
    for (int c = x; c <= amount; c++)
      f[c] = min(f[c], f[c - x] + 1);
  return f[amount] == INF ? -1 : f[amount];
}

// 3. Unbounded Count: Combinations (items outer) vs. Permutations (capacity outer)
int countCombinations(const vector<int>& coins, int amount) {
  vector<int> f(amount + 1, 0);
  f[0] = 1;
  for (int x : coins)
    for (int c = x; c <= amount; c++)
      f[c] += f[c - x];
  return f[amount];
}

int countPermutations(const vector<int>& coins, int amount) {
  vector<int> f(amount + 1, 0);
  f[0] = 1;
  for (int c = 1; c <= amount; c++)
    for (int x : coins)
      if (c >= x) f[c] += f[c - x];
  return f[amount];
}
```

```python
# 1. 0-1 Knapsack (backwards inner loop)
def knapsack_01(w: list[int], v: list[int], cap: int) -> int:
    f = [0] * (cap + 1)
    for wi, vi in zip(w, v):
        for c in range(cap, wi - 1, -1):
            f[c] = max(f[c], f[c - wi] + vi)
    return f[cap]

# 2. Unbounded Knapsack: min coins for EXACT amount (forwards inner loop)
def coin_change_min(coins: list[int], amount: int) -> int:
    inf = amount + 1
    f = [inf] * (amount + 1)
    f[0] = 0
    for x in coins:
        for c in range(x, amount + 1):
            f[c] = min(f[c], f[c - x] + 1)
    return -1 if f[amount] == inf else f[amount]

# 3. Unbounded Count: Combinations vs. Permutations
def count_combinations(coins: list[int], amount: int) -> int:
    f = [0] * (amount + 1)
    f[0] = 1
    for x in coins:
        for c in range(x, amount + 1):
            f[c] += f[c - x]
    return f[amount]

def count_permutations(coins: list[int], amount: int) -> int:
    f = [0] * (amount + 1)
    f[0] = 1
    for c in range(1, amount + 1):
        for x in coins:
            if c >= x:
                f[c] += f[c - x]
    return f[amount]
```

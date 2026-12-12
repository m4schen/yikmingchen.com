---
title: "算法模板 II：树、回溯与背包 DP"
date: 2026-02-23T00:00:00Z
tech: true
lang: zh
type: note
duration: 15min
description: "C++ 与 Python 算法学习笔记：二叉树递与归、Trie、选或不选 / 枚举选哪个回溯、DP 三步翻译法与 0-1 / 完全背包。"
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>其他语言：</span>
  <a href="/posts/leetcode-tree-dp" font-semibold op75 hover:op100 transition>
    English
  </a>
</div>

[[toc]]

系列目录：[篇 I（数组、二分、排序与位运算）](/posts/leetcode-array-search-sort-zh) · **篇 II（树、回溯与背包 DP）** · [篇 III（字符串与图论）](/posts/leetcode-graph-string-zh)

## 二叉树

写二叉树递归时，先想清楚信息是自顶向下「递」，还是自底向上「归」。先序「递」适合把深度、路径和或 BST 上下界通过参数往下传，到叶子再更新答案；后序「归」把树拆成左右子问题，从返回值汇总树高、节点数或单侧最长链。做直径或最大路径和这类拐弯问题时，**用 `l + r` 更新全局答案，但向上只返回单侧链 `max(l, r)`**。

另外两类常见遍历：BST 的中序遍历天然得到严格递增序列，适合校验 BST、求第 `k` 小和最小差值；需要按层处理或找最小深度时直接上层序 BFS。

```cpp
// 「归」范式：二叉树直径（拐弯更新全局，返回单链给父节点）
int ans = 0;
int dfs(TreeNode* node) {
  if (!node) return -1;
  int l = dfs(node->left) + 1;
  int r = dfs(node->right) + 1;
  ans = max(ans, l + r); // 在 node 处拐弯
  return max(l, r);      // 返回单条最长链
}

// 层序遍历 BFS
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
        if not node: return -1
        l = dfs(node.left) + 1
        r = dfs(node.right) + 1
        ans = max(ans, l + r)
        return max(l, r)
    dfs(root)
    return ans

def level_order(root) -> list[list[int]]:
    if not root: return []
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

## Trie 前缀树

插入和查询的时间复杂度都是 $O(L)$，$L$ 为单词长度。如果只需要精确查找，直接用平均 $O(1)$ 的哈希表即可；需要前缀匹配 `startsWith`、字典序遍历或多模式匹配时再上 Trie。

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
            if ch not in cur: return None
            cur = cur[ch]
        return cur

    def search(self, word: str) -> bool:
        node = self._find(word)
        return node is not None and "#" in node

    def starts_with(self, prefix: str) -> bool:
        return self._find(prefix) is not None
```

## 回溯

子集和组合型回溯通常有两种等价视角：站在当前下标 `i` 决定「选或不选」，或者从 `[i..n - 1]` 里「枚举下一个选谁」。后者更方便做组合剪枝（剩余元素不足 `k - len(path)` 时直接返回）和同层去重（排序后跳过 `j > i && nums[j] == nums[j - 1]`）。

排列型回溯需要用 `onPath` 标记已经选过的下标；如果数组含重复元素，先排序，并在同一层跳过 `j > 0 && nums[j] == nums[j - 1] && !onPath[j - 1]`。

```cpp
// 答案视角：含重复元素的子集（先排序）
void dfsSubsets(const vector<int>& nums, int i, vector<int>& path, vector<vector<int>>& res) {
  res.push_back(path);
  for (int j = i; j < (int)nums.size(); j++) {
    if (j > i && nums[j] == nums[j - 1]) continue;
    path.push_back(nums[j]);
    dfsSubsets(nums, j + 1, path, res);
    path.pop_back();
  }
}

// 排列型回溯（带同层去重）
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
            if j > i and nums[j] == nums[j - 1]: continue
            path.append(nums[j])
            dfs(j + 1)
            path.pop()
    dfs(0)
    return res

def permute_unique(nums: list[int]) -> list[list[int]]:
    nums.sort()
    res, path, on_path = [], [], [False] * len(nums)
    def dfs() -> None:
        if len(path) == len(nums):
            res.append(path.copy()); return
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

## 动态规划

大多数 DP 都能按同一条三步路径推出来：先从最后一个元素出发写出回溯 `dfs(i, ...)`，再给状态加上记忆化缓存（Python 用 `@cache`，C++ 开 `memo` 数组），最后 1:1 翻译成递推数组 `f`——下标整体加 1 就能顺滑消化 `i == -1` 边界，若第 `i + 1` 行只依赖第 `i` 行，再压缩成一维滚动数组。

常见状态转移主要有五类：线性 DP（如最大子数组和 `f[i] = max(f[i - 1], 0) + nums[i]`）、双序列或网格 DP（LCS、编辑距离）、区间 DP（`l` 倒序、`r` 正序枚举切分点）、状态机 DP（股票买卖的持有与空仓状态），以及按子集 `s` 转移的状压 DP（常用操作见[位运算](/posts/leetcode-array-search-sort-zh#位运算)）。

### 0-1 背包与完全背包

写一维滚动数组背包时，先看物品能不能重复选以决定内层循环方向（**0-1 背包倒序，完全背包正序**），再看容量是至多、恰好还是至少以决定初始化和下标：

| 变体                                                   | 外层循环             | 内层容量循环                        | 初始化（`f[0]` / 其余）                                                                    |
| ------------------------------------------------------ | -------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ |
| **0-1 背包**（每件至多选 1 次）                        | 物品                 | **倒序**：`cap` 到 `w`              | 至多最大价值：`0` / `0`；恰好最大：`0` / `-INF`；恰好最少：`0` / `+INF`；方案数：`1` / `0` |
| **完全背包**（每件无限选）                             | 物品                 | **正序**：`w` 到 `cap`              | 同上                                                                                       |
| **至少装满 `cap`**（如和 $\ge \text{cap}$ 的最小代价） | 物品                 | 方向同上，转移读 `f[max(c - w, 0)]` | `0` / `+INF`                                                                               |
| **完全背包求组合数**（零钱兑换 II）                    | **物品**             | **正序**：`w..cap`                  | `1` / `0`                                                                                  |
| **完全背包求排列数**（组合总和 IV）                    | **容量**（`1..cap`） | **物品**                            | `1` / `0`                                                                                  |

```cpp
// 1. 0-1 背包：容量至多 cap 的最大价值（内层倒序）
int knapsack01(const vector<int>& w, const vector<int>& v, int cap) {
  vector<int> f(cap + 1, 0);
  for (int i = 0; i < (int)w.size(); i++)
    for (int c = cap; c >= w[i]; c--)
      f[c] = max(f[c], f[c - w[i]] + v[i]);
  return f[cap];
}

// 2. 完全背包：恰好凑成 amount 的最少硬币数（内层正序）
int coinChangeMin(const vector<int>& coins, int amount) {
  const int INF = amount + 1;
  vector<int> f(amount + 1, INF);
  f[0] = 0;
  for (int x : coins)
    for (int c = x; c <= amount; c++)
      f[c] = min(f[c], f[c - x] + 1);
  return f[amount] == INF ? -1 : f[amount];
}

// 3. 完全背包方案数：组合（物品在外）vs 排列（容量在外）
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
# 1. 0-1 背包（内层倒序）
def knapsack_01(w: list[int], v: list[int], cap: int) -> int:
    f = [0] * (cap + 1)
    for wi, vi in zip(w, v):
        for c in range(cap, wi - 1, -1):
            f[c] = max(f[c], f[c - wi] + vi)
    return f[cap]

# 2. 完全背包：恰好凑成 amount 的最少硬币数（内层正序）
def coin_change_min(coins: list[int], amount: int) -> int:
    inf = amount + 1
    f = [inf] * (amount + 1)
    f[0] = 0
    for x in coins:
        for c in range(x, amount + 1):
            f[c] = min(f[c], f[c - x] + 1)
    return -1 if f[amount] == inf else f[amount]

# 3. 完全背包方案数：组合 vs 排列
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
            if c >= x: f[c] += f[c - x]
    return f[amount]
```

## References

本篇为学习[灵茶山艾府（0x3F）基础算法精讲与题单](https://leetcode.cn/circle/discuss/RvFUtj/)及 [codeforces-go](https://github.com/EndlessCheng/codeforces-go) 过程中的个人笔记与模板整理。

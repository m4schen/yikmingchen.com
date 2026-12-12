---
title: "算法模板 III：字符串（KMP）与图论"
date: 2026-02-24T00:00:00Z
tech: true
lang: zh
type: note
duration: 15min
description: "C++ 与 Python 刷题模板：图论选型指南、并查集、Kruskal 最小生成树、Kahn 拓扑排序、堆优化 Dijkstra、Bellman-Ford、Floyd 与 KMP。"
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>其他语言：</span>
  <a href="/posts/leetcode-graph-string" font-semibold op75 hover:op100 transition>
    English
  </a>
</div>

[[toc]]

系列目录：[篇 I（数组、二分、排序与位运算）](/posts/leetcode-array-search-sort-zh) · [篇 II（树、回溯与背包 DP）](/posts/leetcode-tree-dp-zh) · **篇 III（字符串与图论）**

## 图论选型速查

字符串变换（如单词接龙）本质也是隐式图——状态是节点，合法转移是边。

| 问题类型                        | 推荐算法                               | 复杂度                  |
| ------------------------------- | -------------------------------------- | ----------------------- |
| 无权图 / 网格图最短路           | BFS                                    | $O(V + E)$              |
| 边权仅为 0 或 1 的最短路        | 0-1 BFS（`deque`：0 放队首，1 放队尾） | $O(V + E)$              |
| 非负权图单源最短路              | Dijkstra（小顶堆优化）                 | $O((V + E) \log V)$     |
| 含负权边 / 判负环               | Bellman-Ford                           | $O(V E)$                |
| 多源全点对最短路（$V \le 500$） | Floyd-Warshall                         | $O(V^3)$                |
| 动态连通性 / 无向图判环         | 并查集（Union-Find）                   | 单次均摊 $O(\alpha(V))$ |
| DAG 依赖排序 / 有向图判环       | 拓扑排序（Kahn BFS）                   | $O(V + E)$              |
| 最小生成树（MST）               | Kruskal                                | $O(E \log E)$           |

## 并查集（Union-Find）

路径压缩 + 按秩 / 大小合并，单次操作均摊 $O(\alpha(n)) \approx O(1)$。

```cpp
class UnionFind {
public:
  vector<int> parent, sz;
  UnionFind(int n) : parent(n), sz(n, 1) { iota(parent.begin(), parent.end(), 0); }

  int find(int x) { return parent[x] == x ? x : parent[x] = find(parent[x]); }

  bool unite(int x, int y) {
    int rx = find(x), ry = find(y);
    if (rx == ry) return false;
    if (sz[rx] < sz[ry]) swap(rx, ry);
    parent[ry] = rx;
    sz[rx] += sz[ry];
    return true;
  }
};
```

```python
class UnionFind:
    def __init__(self, n: int):
        self.parent = list(range(n))
        self.size = [1] * n

    def find(self, x: int) -> int:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def unite(self, x: int, y: int) -> bool:
        rx, ry = self.find(x), self.find(y)
        if rx == ry: return False
        if self.size[rx] < self.size[ry]: rx, ry = ry, rx
        self.parent[ry] = rx
        self.size[rx] += self.size[ry]
        return True
```

## 最小生成树：Kruskal

按边权升序排序，依次用并查集判断是否成环，不连通则加入，选满 `n - 1` 条边即停止。

```cpp
struct Edge { int u, v, w; };

int kruskal(int n, vector<Edge>& edges) {
  sort(edges.begin(), edges.end(), [](const Edge& a, const Edge& b) { return a.w < b.w; });
  UnionFind uf(n);
  int mst = 0, used = 0;
  for (const auto& e : edges) {
    if (uf.unite(e.u, e.v)) {
      mst += e.w;
      if (++used == n - 1) break;
    }
  }
  return used == n - 1 ? mst : -1;
}
```

```python
def kruskal(n: int, edges: list[tuple[int, int, int]]) -> int:
    edges.sort(key=lambda e: e[2])
    uf = UnionFind(n)
    mst = used = 0
    for u, v, w in edges:
        if uf.unite(u, v):
            mst += w
            used += 1
            if used == n - 1: break
    return mst if used == n - 1 else -1
```

## 拓扑排序（Kahn BFS）

反复弹出入度为 0 的点并把邻居入度减 1；若最终出队节点数少于 `n`，说明有向图存在环。

```cpp
vector<int> topoSort(int n, const vector<vector<int>>& graph) {
  vector<int> indeg(n, 0), order;
  queue<int> q;
  for (int u = 0; u < n; u++)
    for (int v : graph[u]) indeg[v]++;
  for (int i = 0; i < n; i++)
    if (indeg[i] == 0) q.push(i);

  while (!q.empty()) {
    int u = q.front(); q.pop();
    order.push_back(u);
    for (int v : graph[u])
      if (--indeg[v] == 0) q.push(v);
  }
  return (int)order.size() == n ? order : vector<int>{};
}
```

```python
from collections import deque

def topo_sort(n: int, graph: list[list[int]]) -> list[int]:
    indeg = [0] * n
    for u in range(n):
        for v in graph[u]: indeg[v] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in graph[u]:
            indeg[v] -= 1
            if indeg[v] == 0: q.append(v)
    return order if len(order) == n else []
```

## Dijkstra（堆优化）

仅适用于**非负权图**。弹出堆顶时务必用 `if (d > dist[u]) continue;` 跳过过期记录。

```cpp
vector<long long> dijkstra(int n, const vector<vector<pair<int, int>>>& g, int start) {
  const long long INF = LLONG_MAX / 2;
  vector<long long> dist(n, INF);
  dist[start] = 0;
  using P = pair<long long, int>;
  priority_queue<P, vector<P>, greater<P>> pq;
  pq.push({0, start});

  while (!pq.empty()) {
    auto [d, u] = pq.top(); pq.pop();
    if (d > dist[u]) continue;
    for (auto [v, w] : g[u]) {
      if (d + w < dist[v]) {
        dist[v] = d + w;
        pq.push({dist[v], v});
      }
    }
  }
  return dist;
}
```

```python
import heapq

def dijkstra(n: int, g: list[list[tuple[int, int]]], start: int) -> list[float]:
    dist = [float("inf")] * n
    dist[start] = 0
    pq = [(0, start)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]: continue
        for v, w in g[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(pq, (d + w, v))
    return dist
```

## Bellman-Ford

对全部边松弛 `V - 1` 轮。支持**负权边**；若第 `V` 轮仍能松弛，说明存在可达负环。

```cpp
bool bellmanFord(int n, const vector<Edge>& edges, int start, vector<long long>& dist) {
  const long long INF = LLONG_MAX / 2;
  dist.assign(n, INF);
  dist[start] = 0;
  for (int i = 0; i < n - 1; i++) {
    bool updated = false;
    for (const auto& e : edges) {
      if (dist[e.u] != INF && dist[e.u] + e.w < dist[e.v]) {
        dist[e.v] = dist[e.u] + e.w;
        updated = true;
      }
    }
    if (!updated) break;
  }
  for (const auto& e : edges)
    if (dist[e.u] != INF && dist[e.u] + e.w < dist[e.v]) return false;
  return true;
}
```

```python
def bellman_ford(n: int, edges: list[tuple[int, int, int]], start: int) -> list[float] | None:
    inf = float("inf")
    dist = [inf] * n
    dist[start] = 0
    for _ in range(n - 1):
        updated = False
        for u, v, w in edges:
            if dist[u] != inf and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                updated = True
        if not updated: break
    for u, v, w in edges:
        if dist[u] != inf and dist[u] + w < dist[v]: return None
    return dist
```

## Floyd-Warshall

从 DP 视角看：定义 `dfs(k, i, j)` 为只经过 `{0..k}` 中间点时 `i` 到 `j` 的最短路，1:1 翻译为二维滚动数组即可看出 **`k` 必须在最外层**：

```text
f[k + 1][i][j] = min(f[k][i][j], f[k][i][k] + f[k][k][j])
原地二维压缩:    dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])
```

```cpp
void floyd(int n, vector<vector<long long>>& dist) {
  const long long INF = LLONG_MAX / 2;
  for (int k = 0; k < n; k++)
    for (int i = 0; i < n; i++)
      if (dist[i][k] < INF)
        for (int j = 0; j < n; j++)
          if (dist[k][j] < INF)
            dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j]);
}
```

```python
def floyd(n: int, dist: list[list[float]]) -> None:
    inf = float("inf")
    for k in range(n):
        for i in range(n):
            if dist[i][k] == inf: continue
            for j in range(n):
                if dist[i][k] + dist[k][j] < dist[i][j]:
                    dist[i][j] = dist[i][k] + dist[k][j]
```

## 字符串匹配（KMP）

预处理模式串 `p` 的前缀函数 `pi`，`pi[i]` 表示 `p[0..i]` 最长真前后缀长度。失配时跳回 `j = pi[j - 1]`。**时间**：$O(n + m)$，**空间**：$O(m)$。

```cpp
vector<int> buildPi(const string& p) {
  int m = p.size();
  vector<int> pi(m, 0);
  for (int i = 1, j = 0; i < m; i++) {
    while (j > 0 && p[i] != p[j]) j = pi[j - 1];
    if (p[i] == p[j]) j++;
    pi[i] = j;
  }
  return pi;
}

int kmpSearch(const string& s, const string& p) {
  if (p.empty()) return 0;
  vector<int> pi = buildPi(p);
  for (int i = 0, j = 0; i < (int)s.size(); i++) {
    while (j > 0 && s[i] != p[j]) j = pi[j - 1];
    if (s[i] == p[j]) j++;
    if (j == (int)p.size()) return i - j + 1;
  }
  return -1;
}
```

```python
def build_pi(p: str) -> list[int]:
    pi = [0] * len(p)
    j = 0
    for i in range(1, len(p)):
        while j > 0 and p[i] != p[j]: j = pi[j - 1]
        if p[i] == p[j]: j += 1
        pi[i] = j
    return pi

def kmp_search(s: str, p: str) -> int:
    if not p: return 0
    pi = build_pi(p)
    j = 0
    for i, ch in enumerate(s):
        while j > 0 and ch != p[j]: j = pi[j - 1]
        if ch == p[j]: j += 1
        if j == len(p): return i - j + 1
    return -1
```

## References

本篇为学习[灵茶山艾府（0x3F）基础算法精讲与题单](https://leetcode.cn/circle/discuss/RvFUtj/)及 [codeforces-go](https://github.com/EndlessCheng/codeforces-go) 过程中的个人笔记与模板整理。

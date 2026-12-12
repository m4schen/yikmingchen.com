---
title: "Algorithm Templates III: Strings (KMP) & Graph Algorithms"
date: 2026-02-24T00:00:00Z
tech: true
lang: en
type: note
duration: 15min
description: "C++ and Python templates for KMP string matching, Union-Find, Kruskal MST, Kahn topological sort, Dijkstra, Bellman-Ford, and Floyd-Warshall."
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>Available in:</span>
  <a href="/posts/leetcode-graph-string-zh" font-semibold op75 hover:op100 transition>
    中文
  </a>
</div>

[[toc]]

Series: [Part I (Arrays, Binary Search, Sorting & Bitwise)](/posts/leetcode-array-search-sort) · [Part II (Trees, Backtracking & DP)](/posts/leetcode-tree-dp) · **Part III (Strings & Graphs)**

## Graph Decision Guide

Remember: state transitions (like Word Ladder string edits) are implicit graphs too — states are vertices, valid moves are edges.

| Problem                                       | Algorithm                                       | Complexity            |
| --------------------------------------------- | ----------------------------------------------- | --------------------- |
| Unweighted shortest path / grid shortest path | BFS                                             | $O(V + E)$            |
| 0/1 weighted shortest path                    | 0-1 BFS (`deque`: push front for 0, back for 1) | $O(V + E)$            |
| Non-negative weighted shortest path           | Dijkstra (min-heap)                             | $O((V + E) \log V)$   |
| Negative weights / negative cycle detection   | Bellman-Ford                                    | $O(V E)$              |
| All-pairs shortest paths ($V \le 500$)        | Floyd-Warshall                                  | $O(V^3)$              |
| Dynamic connectivity / undirected cycle       | Union-Find (DSU)                                | $O(\alpha(V))$ per op |
| DAG ordering / directed cycle                 | Topological Sort (Kahn's BFS)                   | $O(V + E)$            |
| Minimum spanning tree                         | Kruskal                                         | $O(E \log E)$         |

## Union-Find (DSU)

Path compression + union by size gives $O(\alpha(n)) \approx O(1)$ amortized per operation.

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
        if rx == ry:
            return False
        if self.size[rx] < self.size[ry]:
            rx, ry = ry, rx
        self.parent[ry] = rx
        self.size[rx] += self.size[ry]
        return True
```

## MST: Kruskal's Algorithm

Sort edges by weight ascending; greedily add an edge if its endpoints are in different components (`UnionFind`); stop at `n - 1` edges.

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
            if used == n - 1:
                break
    return mst if used == n - 1 else -1
```

## Topological Sort (Kahn's BFS)

Peel off nodes with `indegree == 0` layer by layer. If fewer than `n` nodes are visited, the directed graph contains a cycle.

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
        for v in graph[u]:
            indeg[v] += 1
    q = deque(i for i in range(n) if indeg[i] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in graph[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return order if len(order) == n else []
```

## Dijkstra (Heap-Optimized)

Non-negative edge weights only. Always skip stale heap entries via `if (d > dist[u]) continue;`.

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
        if d > dist[u]:
            continue
        for v, w in g[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(pq, (d + w, v))
    return dist
```

## Bellman-Ford

Relax all edges `V - 1` times. Handles negative weights; a relaxation on the `V`-th pass indicates a reachable negative cycle.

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
        if not updated:
            break
    for u, v, w in edges:
        if dist[u] != inf and dist[u] + w < dist[v]:
            return None
    return dist
```

## Floyd-Warshall

From a DP perspective: define `dfs(k, i, j)` as the shortest path from `i` to `j` using only intermediate nodes in `{0..k}`. Translating to 2D in-place DP explains why **`k` must be the outer loop**:

```text
f[k + 1][i][j] = min(f[k][i][j], f[k][i][k] + f[k][k][j])
In-place 2D:     dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])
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
            if dist[i][k] == inf:
                continue
            for j in range(n):
                if dist[i][k] + dist[k][j] < dist[i][j]:
                    dist[i][j] = dist[i][k] + dist[k][j]
```

## Strings & KMP

Preprocess pattern `p` into prefix function `pi`, where `pi[i]` is the length of the longest proper prefix of `p[0..i]` that equals a suffix. On mismatch, jump back via `j = pi[j - 1]`. **Time:** $O(n + m)$, **Space:** $O(m)$.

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
        while j > 0 and p[i] != p[j]:
            j = pi[j - 1]
        if p[i] == p[j]:
            j += 1
        pi[i] = j
    return pi

def kmp_search(s: str, p: str) -> int:
    if not p:
        return 0
    pi = build_pi(p)
    j = 0
    for i, ch in enumerate(s):
        while j > 0 and ch != p[j]:
            j = pi[j - 1]
        if ch == p[j]:
            j += 1
        if j == len(p):
            return i - j + 1
    return -1
```

## References

Study notes adapted from [0x3F (EndlessCheng)'s algorithm series & problem lists](https://leetcode.cn/circle/discuss/RvFUtj/) and [codeforces-go](https://github.com/EndlessCheng/codeforces-go).

---
title: "ACM 模式指南（C++ 与 Python）"
date: '2026-03-15T00:00:00Z'
tech: true
lang: zh
type: note
duration: 8min
description: "笔试 ACM 模式下的 C++ 与 Python 实用快读模板（含 Python 迭代器写法）、常见坑与黑盒自测清单。"
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>其他语言：</span>
  <a href="/posts/acm-mode-guide" font-semibold op75 hover:op100 transition>
    English
  </a>
</div>

[[toc]]

## 核心区别

- **手动处理输入输出**：与 LeetCode 写好函数签名不同，ACM 模式必须自己从标准输入读取数据并格式化输出到标准输出。
- **单次运行多组用例**：常见 `T` 组测试（`while (T--)`）或读到 EOF 为止。**每组用例之间必须重置所有全局状态**。

## C++ ACM 模板与技巧

### 快读与常用头文件

- `main()` 开头固定加上 `ios::sync_with_stdio(false); cin.tie(nullptr);`。
- 换行用 `'\n'`，不要用 `endl`（`endl` 会强制刷新缓冲区，大输出容易 TLE）。
- 优先试万能头 `<bits/stdc++.h>`，不支持时使用下面的备用头文件：

```cpp
#include <algorithm>
#include <cmath>
#include <iostream>
#include <queue>
#include <sstream>
#include <stack>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

using namespace std;

void solve() {
  int n;
  cin >> n;
  vector<long long> a(n);
  for (int i = 0; i < n; i++) cin >> a[i];
  // ...
  cout << a[0] << '\n';
}

int main() {
  ios::sync_with_stdio(false);
  cin.tie(nullptr);

  int T = 1;
  cin >> T; // 单组用例时删掉此行
  while (T--) solve();
  return 0;
}
```

### 字符串、整行与分隔符解析

```cpp
// 1. 读单个空白分隔词
string word;
cin >> word;

// 2. 读整行（含空格）
// 避坑：如果前面刚用过 cin >>，缓冲区里会残留一个 '\n'，必须先清掉！
cin.ignore(numeric_limits<streamsize>::max(), '\n');
string line;
getline(cin, line);

// 3. 解析逗号分隔整数（如 "1,2,3,4"）
string input = "1,2,3,4", token;
stringstream ss(input);
vector<int> nums;
while (getline(ss, token, ','))
  nums.push_back(stoi(token));
```

### `scanf` / `printf`（格式化小数时）

```cpp
int n;
long long bigNum;
double decimal;
char buf[105];

// 注意：开启 sync_with_stdio(false) 后不要与 scanf/printf 混用
scanf("%d %lld %lf %s", &n, &bigNum, &decimal, buf);
string s = buf;
printf("Int: %d, Long: %lld, Double: %.2f\n", n, bigNum, decimal);
// 避坑：printf 不能直接输出 std::string，必须用 .c_str()
printf("String: %s\n", s.c_str());
```

## Python ACM 模板与技巧

### 1. 迭代器按 Token 读取（默认首选）

用 `sys.stdin.read().split()` 一次性把全部输入读入内存，再套一层 `iter(...)` 并封装 `next_int` / `next_str`，手感最接近 C++ 的 `cin >> x`：

- **快**：只触发一次底层读取，远快于循环调 `input()`。
- **抗格式污染**：自动忽略多余空格、空行，以及数据被随意拆成多行的情况。

```python
import sys

# 做树 / 图 DFS 务必调高递归上限（Python 默认只有 1000）
sys.setrecursionlimit(10**6)

def main() -> None:
    data = sys.stdin.read().split()
    if not data:
        return
    it = iter(data)
    next_str = lambda: next(it)
    next_int = lambda: int(next(it))

    out: list[str] = []
    t = next_int()  # 单组用例时删掉此行
    for _ in range(t):
        n = next_int()
        arr = [next_int() for _ in range(n)]
        out.append(str(sum(arr)))

    # 攒齐答案一次写出，远快于在循环里反复 print()
    sys.stdout.write("\n".join(out) + "\n")

if __name__ == "__main__":
    main()
```

如果是**不定组数读到 EOF**：

```python
it = iter(sys.stdin.read().split())
while (tok := next(it, None)) is not None:
    n = int(tok)
    arr = [int(next(it)) for _ in range(n)]
    # 处理当前用例
```

### 2. 按行与自定义分隔符读取（`sys.stdin.readline`）

当**换行边界或行内空格有语义**（如整句字符串、逗号分隔、交互题）时，改用 `sys.stdin.readline`：

```python
import sys

input = sys.stdin.readline

# 读整行（保留行内空格，去掉末尾 '\n'）
line = input().strip()

# 逗号分隔整数："1,2,3,4"
nums = list(map(int, input().strip().split(",")))

# 逐行读到 EOF
for raw in sys.stdin:
    s = raw.strip()
    if not s:
        continue
    # 处理当前行
```

### Python 性能与细节避坑

- **递归上限**：涉及树 / 图递归必写 `sys.setrecursionlimit(10**6)`。
- **批量输出**：循环里把结果放进 `out = []`，最后一次 `sys.stdout.write("\n".join(out) + "\n")`。
- **逻辑放进 `main()` 函数**：Python 局部变量访问速度明显快于模块级全局变量。
- **保留小数**：`f"{val:.2f}"`。

## 调试与黑盒自测清单

调试日志统一打印到 `stderr`（C++ 用 `cerr`，Python 用 `file=sys.stderr`），并由开关控制，避免污染标准输出：

```cpp
#define DEBUG 0
void dbg(const string& msg, long long val) {
  if (DEBUG) cerr << "[DEBUG] " << msg << ": " << val << '\n';
}
```

```python
DEBUG = False
def dbg(*args) -> None:
    if DEBUG:
        print("[DEBUG]", *args, file=sys.stderr)
```

### 黑盒笔试「隐形杀手」检查表

1. **整数溢出（C++）**：求和、乘法以及 `accumulate(..., 0LL)` 统一用 `long long`。
2. **多组用例未清空全局状态**：每次 `solve()` 前清零全局数组 / 邻接表 / 哈希表。
3. **未初始化变量 / 数组越界**。
4. **递归栈溢出（Python）**：忘了加 `sys.setrecursionlimit(10**6)`。
5. **残留换行符（C++）**：`cin >>` 后面紧跟 `getline` 忘了 `cin.ignore`。
6. **手造极端边界**：`n = 0`、`n = 1`、全相等、全负数、已升序 / 降序、最大数据规模。
7. **对拍（时间允许时）**：随机生成小数据，把高效解法与暴力解法输出逐一比对。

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

与 LeetCode 写好函数签名不同，ACM 模式需要自己从标准输入读取数据并格式化输出，而且单次运行往往包含 `T` 组用例或一直读到 EOF——每组用例开始前必须重置所有全局状态。

## C++ ACM 模板与技巧

### 快读与常用头文件

`main()` 开头固定加上 `ios::sync_with_stdio(false); cin.tie(nullptr);`，换行一律用 `'\n'` 而不是会强制刷新缓冲区的 `endl`。编译器支持时直接用万能头 `<bits/stdc++.h>`，不支持时换回下面这套常用头文件：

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

### `scanf` 与 `printf`

需要精确控制小数位数时，`scanf` 与 `printf` 通常比 `iomanip` 更顺手，但开启 `sync_with_stdio(false)` 后不要与 `cin` / `cout` 混用：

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

### 迭代器按 Token 读取

刷题默认首选 `sys.stdin.read().split()` 一次性把全部输入读入内存，再套一层 `iter(...)` 并封装 `next_int` 与 `next_str`。这样只触发一次底层读取，远快于循环调用 `input()`，而且自动忽略多余空格、空行和随意换行，写起来最接近 C++ 的 `cin >> x`。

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

如果是**不定组数读到 EOF**，用海象运算符配合 `next(it, None)` 即可：

```python
it = iter(sys.stdin.read().split())
while (tok := next(it, None)) is not None:
    n = int(tok)
    arr = [int(next(it)) for _ in range(n)]
    # 处理当前用例
```

### 按行与分隔符读取

当换行边界或行内空格本身有语义时——比如整句字符串、逗号分隔数据或交互题——改用 `sys.stdin.readline`：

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

用 Python 写 ACM 题有几个固定习惯值得养成：涉及树或图递归时先写 `sys.setrecursionlimit(10**6)`；循环里把输出先攒进 `out = []`，最后用一次 `sys.stdout.write("\n".join(out) + "\n")` 写出；主逻辑放进 `main()` 函数，因为局部变量的访问速度明显快于模块级全局变量；保留小数直接用 `f"{val:.2f}"`。

## 调试与黑盒自测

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

黑盒评测看不到具体挂在哪一组数据时，提交前按这几项过一遍最省时间：

- C++ 里的求和、乘法以及 `accumulate(..., 0LL)` 统一用 `long long`，避免 32 位溢出。
- 多组用例下，每次 `solve()` 前清空全局数组、邻接表与哈希表，并检查变量初始化与数组越界。
- C++ 在 `cin >>` 后紧跟 `getline` 记得先 `cin.ignore`；Python 做深递归记得调高 `sys.setrecursionlimit`。
- 手造几组极端边界：`n = 0`、`n = 1`、全相等、全负数、已升序或降序，以及最大数据规模。
- 时间允许时写个随机小数据生成器，把高效解法和暴力解法的输出对拍一遍。

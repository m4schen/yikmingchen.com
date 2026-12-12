---
title: "ACM Mode Guide (C++ & Python)"
date: '2026-03-15T00:00:00Z'
tech: true
lang: en
type: note
duration: 8min
description: "Practical C++ and Python I/O templates, fast input tricks, and black-box debugging checklist for ACM-mode online assessments."
---

<div op50 text-sm mb-4 flex items-center gap-2>
  <span i-ri-translate />
  <span>Available in:</span>
  <a href="/posts/acm-mode-guide-zh" font-semibold op75 hover:op100 transition>
    中文
  </a>
</div>

[[toc]]

## The Core Difference

- **Manual I/O:** ACM mode requires reading from `stdin` and writing to `stdout`, instead of implementing a pre-defined function signature as on LeetCode.
- **Multiple test cases in one run:** Expect `T` test cases (`for (int t = 0; t < T; t++)`) or read-until-EOF loops. **Always reset global state between test cases.**

## C++ ACM Template & Tips

### Fast I/O & Headers

- Always add `ios::sync_with_stdio(false); cin.tie(nullptr);` at the top of `main()`.
- Use `'\n'` instead of `endl` (`endl` flushes the buffer every time and can cause TLE).
- Try `<bits/stdc++.h>` first; if unavailable, fall back to standard headers:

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
  cin >> T; // omit if single test case
  while (T--) solve();
  return 0;
}
```

### String, Line & Delimiter Parsing

```cpp
// 1. Single whitespace-delimited token
string word;
cin >> word;

// 2. Entire line (including spaces)
// TRAP: if you called `cin >>` right before `getline`, consume the leftover '\n' first!
cin.ignore(numeric_limits<streamsize>::max(), '\n');
string line;
getline(cin, line);

// 3. Comma-separated integers (e.g., "1,2,3,4")
string input = "1,2,3,4", token;
stringstream ss(input);
vector<int> nums;
while (getline(ss, token, ','))
  nums.push_back(stoi(token));
```

### `scanf` / `printf` (When Formatting Decimals)

```cpp
int n;
long long bigNum;
double decimal;
char buf[105];

// Do NOT mix scanf/printf with sync_with_stdio(false)
scanf("%d %lld %lf %s", &n, &bigNum, &decimal, buf);
string s = buf;
printf("Int: %d, Long: %lld, Double: %.2f\n", n, bigNum, decimal);
// TRAP: printf cannot take std::string directly; use .c_str()
printf("String: %s\n", s.c_str());
```

## Python ACM Template & Tips

### 1. Token Iterator (Recommended Default)

Reading the whole `stdin` once with `sys.stdin.read().split()` and wrapping it in an iterator is the closest equivalent to C++ `cin >> x`:

- **Fast:** one C-level read call instead of thousands of `input()` calls.
- **Format-proof:** ignores erratic blank lines, extra spaces, or numbers split across multiple lines.
- Define tiny helpers (`next_int`, `next_str`) so reading input stays clean and readable.

```python
import sys

# Essential for DFS / tree recursion (default limit is only 1000!)
sys.setrecursionlimit(10**6)

def main() -> None:
    data = sys.stdin.read().split()
    if not data:
        return
    it = iter(data)
    next_str = lambda: next(it)
    next_int = lambda: int(next(it))

    out: list[str] = []
    t = next_int()  # omit if single test case
    for _ in range(t):
        n = next_int()
        arr = [next_int() for _ in range(n)]
        out.append(str(sum(arr)))

    # Batch output in one write call (much faster than calling print() in a loop)
    sys.stdout.write("\n".join(out) + "\n")

if __name__ == "__main__":
    main()
```

For **read-until-EOF** problems (unknown number of test cases):

```python
it = iter(sys.stdin.read().split())
while (tok := next(it, None)) is not None:
    n = int(tok)
    arr = [int(next(it)) for _ in range(n)]
    # process test case
```

### 2. Line-Based & Delimiter Parsing (`sys.stdin.readline`)

Use `sys.stdin.readline` instead of `.read().split()` when **line boundaries or spaces inside a line matter** (e.g., full sentences, CSV lines, or interactive problems):

```python
import sys

input = sys.stdin.readline

# Single line with spaces preserved (strip trailing '\n')
line = input().strip()

# Comma-separated integers: "1,2,3,4"
nums = list(map(int, input().strip().split(",")))

# Unknown number of lines until EOF
for raw in sys.stdin:
    s = raw.strip()
    if not s:
        continue
    # process line
```

### Python Performance & Precision Gotchas

- **Recursion limit:** always set `sys.setrecursionlimit(10**6)` before recursive DFS on trees/graphs.
- **Avoid `print()` inside hot loops:** append strings to `out = []`, then `sys.stdout.write("\n".join(out) + "\n")`.
- **Keep code inside `main()`:** local variable lookup in Python is noticeably faster than module-level globals.
- **Formatting decimals:** `f"{val:.2f}"`.

## Debugging & Black-Box Testing Checklist

Write debug logs to `stderr` (`cerr` in C++, `file=sys.stderr` in Python) behind a `DEBUG` flag so they never contaminate `stdout`:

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

### "Hidden Killers" Checklist (When Judge Hides Test Cases)

1. **Integer overflow (C++):** switch `int` to `long long` for sums, products, and `accumulate(..., 0LL)`.
2. **Global state not reset:** clear global arrays/graphs/maps between test cases.
3. **Uninitialized variables / out-of-bounds indexing.**
4. **Recursion depth (Python):** forgot `sys.setrecursionlimit(10**6)`.
5. **Leftover newline (C++):** mixed `cin >>` and `getline` without `cin.ignore`.
6. **Edge cases to test manually:** `n = 0`, `n = 1`, all elements equal, negative numbers, already sorted / reverse sorted, maximum constraints.
7. **Stress testing (if time permits):** generate small random inputs and diff your fast solution against a brute-force solution.

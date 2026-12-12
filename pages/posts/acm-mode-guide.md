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

Unlike LeetCode's pre-defined function signatures, ACM mode expects you to read raw `stdin` and write formatted `stdout` yourself. A single run often packs `T` test cases or loops until EOF, so any global state must be reset before every case.

## C++ ACM Template & Tips

### Fast I/O & Headers

Start `main()` with `ios::sync_with_stdio(false); cin.tie(nullptr);` and print `'\n'` instead of `endl`, which flushes the buffer on every line and can trigger TLE. Try `<bits/stdc++.h>` first; if the compiler rejects it, fall back to the standard headers below:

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

### `scanf` & `printf`

For fixed decimal precision, `scanf` and `printf` are often cleaner than `<iomanip>`, though you should never mix them with `cin` / `cout` once `sync_with_stdio(false)` is enabled:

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

### Token Iterator

Reading the entire `stdin` in one call via `sys.stdin.read().split()` and wrapping it in an iterator with tiny `next_int` / `next_str` helpers is the closest match to C++ `cin >> x`. It issues a single C-level read instead of calling `input()` in a loop, and it shrugs off blank lines, extra spaces, or numbers wrapped across lines.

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

For read-until-EOF problems with an unknown number of test cases, pair `next(it, None)` with the walrus operator:

```python
it = iter(sys.stdin.read().split())
while (tok := next(it, None)) is not None:
    n = int(tok)
    arr = [int(next(it)) for _ in range(n)]
    # process test case
```

### Line-Based & Delimiter Parsing

Switch to `sys.stdin.readline` whenever line boundaries or internal spaces carry meaning, such as full sentences, CSV lines, or interactive problems:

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

A few small habits keep Python fast under tight time limits: raise `sys.setrecursionlimit(10**6)` before recursive DFS, collect output lines into `out = []` and flush once with `sys.stdout.write("\n".join(out) + "\n")`, keep hot loops inside `main()` so variable lookups stay local rather than global, and format decimals with `f"{val:.2f}"`.

## Debugging & Black-Box Testing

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

When a judge hides failing test cases, run through this quick sanity check before submitting:

- In C++, use `long long` for sums, products, and `accumulate(..., 0LL)` to prevent 32-bit overflow.
- Reset global arrays, adjacency lists, and maps before every test case, and double-check initialization and array bounds.
- After `cin >>` in C++, clear the leftover newline with `cin.ignore` before calling `getline`; in Python, make sure `sys.setrecursionlimit(10**6)` is set for deep recursion.
- Test edge cases by hand: `n = 0`, `n = 1`, all equal values, negative values, already sorted or reverse-sorted arrays, and maximum constraints.
- If time permits, stress-test against a simple brute-force solution on small random inputs.

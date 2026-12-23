# Chapter 6 · Modules, Standard Library, and Packages

As programs grow, you reuse code instead of rewriting it. Flow ships a **standard library** of seven pure-Flow packages in `stdlib/`, and a package tool, `flowpkg`, for locking and verifying dependencies.

**Runnable file for this chapter**

- [`examples/ch06_stdlib_tour.flow`](examples/ch06_stdlib_tour.flow) — calls functions from all seven standard library packages.

---

## 6.1 Modules: the designed syntax

[`docs/MODULES-PROPOSAL.md`](../MODULES-PROPOSAL.md) describes modules:

```flow
Use "math" as m
Say result of m's abs with (0 minus 5)
```

with `Export abs` inside the library to make a definition public.

> **Status in this repository:** `Use "<pkg>" as alias`, `Export`, and possessive calls (`result of m's abs with (...)`) now compile and run natively! Both `scripts/build-and-test.sh` and `docs/course/run-example.sh` automatically link `Use "<pkg>"` modules from `stdlib/` or `flow-vendor/` (see `examples/modules_demo.flow`).

The self-contained tour example below also works standalone without external module files by inlining the stdlib functions.

## 6.2 Tour of the standard library

Each package lives in `stdlib/<name>/` with a `Flow.pkg` manifest and source in `src/lib.flow`.

| Package | Functions |
|---|---|
| `math` | `abs`, `min`, `max`, `clamp`, `pow`, `gcd`, `lcm`, `even check`, `odd check`, `int div`, `int rem` |
| `strings` | `empty check`, `starts prefix code`, `dup str`, `pad left`, `join ints`, `tally code`, `ascii char`, `slice str` |
| `json` | `escape str`, `quote str`, `encode int`, `encode flag`, `encode null`, `encode array`, `encode pair`, `encode object`, `valid json` |
| `crypto` | `adler32`, `fnv1a`, `crc32`, `hex octet`, `hex u32`, `hex encode`, `const time eq` |
| `http` | `status phrase`, `format request`, `format response`, `url encode`, `url decode`, `query lookup` |
| `fs` | `path join`, `basename`, `dirname`, `extension`, `safe rel path` |
| `time` | `ms secs`, `secs hms`, `leap year`, `month days`, `format iso date` |

The `fs` package works with path **text**. It does not read or write files.

## 6.3 Reading a library function

From `stdlib/strings/src/lib.flow`:

```flow
Define join ints with xs as list of whole number and sep as text returning text
    Set total to length of xs
    If total is 0
        Return ""
    End if
    Set out to ""
    Set i to 1
    While i is at most total
        If i is greater than 1
            Set out to out followed by sep
        End if
        Set out to out followed by item i of xs
        Increase i by 1
    End while
    Return out
End definition
```

This is the same loop pattern from Chapter 5: walk the list from item 1, adding the separator between items.

## 6.4 Running the tour

```sh
sh docs/course/run-example.sh docs/course/examples/ch06_stdlib_tour.flow
```

Output:

```text
math abs(-42) = 42
math gcd(48, 18) = 6
math pow(2, 10) = 1024
math clamp(15, 0, 10) = 10
math even check(7) = false
strings dup str(ab, 3) = ababab
strings pad left(7, 3, 0) = 007
strings slice str(FlowLang, 5, 8) = Lang
strings join ints = 1-2-3
json object = {"name":"Lucas","level":42,"active":true}
json valid [1, 2] = true
json valid {bad} = false
crypto crc32(123456789) = 3421780262
crypto hex encode(Flow) = 466c6f77
http status phrase(404) = Not Found
http url encode(a b&c) = a%20b%26c
http query lookup(q) = flow lang
fs path join = docs/course/examples
fs extension = md
fs safe rel path(../secret) = false
time secs hms(3725) = 01:02:05
time leap year(2028) = true
time format iso date = 2026-12-23
```

The file is long because it contains the library source. Scroll to the bottom to see the calls, which start after the comment `# ---- math ----`.

> `format request` and `format response` in `http` insert `\r\n` line endings (which native `flowvm` now handles cleanly); the tour skips printing those two multi-line blocks to keep its summary compact.

## 6.5 Packages and `flowpkg`

A package is a folder with a `Flow.pkg` manifest and Flow source. A manifest lists dependencies, one per line:

```text
greet ^1.0.0
```

- `^1.0.0` means "1.0.0 or newer, but below 2.0.0".
- `1.0.0` means exactly that version.

The native `build/bin/flowpkg` is written in Flow and supports two commands, `lock` and `verify`. Like the other native tools, it reads a description of the project from standard input instead of scanning folders itself:

1. the command (`lock` or `verify`)
2. the root `Flow.pkg` line count, then its lines
3. for `lock`: the number of package versions in the local store, then for each one its name, version, manifest lines, and source lines

Example `lock` run for a root manifest `greet ^1.0.0` and one stored version of `greet`:

```text
FLOWPKG_LOCK_BEGIN
FlowLock 1
greet 1.0.0
13
greet ^1.0.0
0 12
Say "Hello"
FLOWPKG_LOCK_END
```

The lock pins `greet` to `1.0.0` and records the exact bytes of the manifest and source, so later changes are detected.

> **Status:** [`docs/STDLIB_AND_REGISTRY.md`](../STDLIB_AND_REGISTRY.md) also describes `flowpkg init`, `add`, `publish`, `install`, and `search`. The native `flowpkg` in this repository answers those with `FLOWPKG_ERR:Unknown command`. Use `lock` and `verify` for now.

---

## Exercises

1. Using the tour file as a base, print `lcm` of 4 and 6 with the `math` package.
2. Print `"Flow"` repeated 4 times with `dup str`.
3. Build a JSON array of the quoted strings `"red"` and `"blue"` with `quote str` and `encode array`.
4. Print whether 2027 is a leap year, and how many days February 2028 has, with the `time` package.

Solutions are in [Chapter 10](10-capstone-projects-and-solutions.md).

**Previous:** [Chapter 5](05-collections-and-custom-types.md) · **Next:** [Chapter 7 · Networking, JSON, and Concurrency](07-networking-json-and-concurrency.md)

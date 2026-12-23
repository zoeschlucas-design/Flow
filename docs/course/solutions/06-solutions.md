# Chapter 6 Solutions · Modules, Standard Library, and Packages

Exercises from [Chapter 6](../06-modules-stdlib-and-packages.md). Try each one yourself before looking!

---

## Exercise 1

> Using the tour file as a base, print `lcm` of 4 and 6 with the `math` package.

**File:** [`examples/solutions/ch06_ex1.flow`](../examples/solutions/ch06_ex1.flow)

This file includes the needed standard library source (155 lines) with `Export` lines removed. The solution code at the bottom is:

```flow
Say "lcm(4, 6) = " followed by result of lcm with (4, 6)
```

Output:

```text
lcm(4, 6) = 12
```

---

## Exercise 2

> Print `"Flow"` repeated 4 times with `dup str`.

**File:** [`examples/solutions/ch06_ex2.flow`](../examples/solutions/ch06_ex2.flow)

This file includes the needed standard library source (490 lines) with `Export` lines removed. The solution code at the bottom is:

```flow
Say result of dup str with ("Flow", 4)
```

Output:

```text
FlowFlowFlowFlow
```

---

## Exercise 3

> Build a JSON array of the quoted strings `"red"` and `"blue"` with `quote str` and `encode array`.

**File:** [`examples/solutions/ch06_ex3.flow`](../examples/solutions/ch06_ex3.flow)

This file includes the needed standard library source (755 lines) with `Export` lines removed. The solution code at the bottom is:

```flow
Set colors to list of text (result of quote str with ("red"), result of quote str with ("blue"))
Say result of encode array with (colors)
```

Output:

```text
["red","blue"]
```

---

## Exercise 4

> Print whether 2027 is a leap year, and how many days February 2028 has, with the `time` package.

**File:** [`examples/solutions/ch06_ex4.flow`](../examples/solutions/ch06_ex4.flow)

This file includes the needed standard library source (116 lines) with `Export` lines removed. The solution code at the bottom is:

```flow
Say "2027 leap: " followed by result of leap year with (2027)
Say "Feb 2028 days: " followed by result of month days with (2028, 2)
```

Output:

```text
2027 leap: false
Feb 2028 days: 29
```

---

[Back to Chapter 10](../10-capstone-projects-and-solutions.md)

# Chapter 7 Solutions · Networking, JSON, and Concurrency

Exercises from [Chapter 7](../07-networking-json-and-concurrency.md). Try each one yourself before looking!

---

## Exercise 1

> Build the JSON object `{"city":"Osawatomie","population":4300}` with the `json` package and print it.

**File:** [`examples/solutions/ch07_ex1.flow`](../examples/solutions/ch07_ex1.flow)

This file includes the needed standard library source (757 lines) with `Export` lines removed. The solution code at the bottom is:

```flow
Set fields to list of text ()
Append result of encode pair with ("city", result of quote str with ("Osawatomie")) to fields
Append result of encode pair with ("population", result of encode int with (4300)) to fields
Say result of encode object with (fields)
```

Output:

```text
{"city":"Osawatomie","population":4300}
```

---

## Exercise 2

> Build a JSON array of the numbers 1, 2, and 3. Hint: `encode int`.

**File:** [`examples/solutions/ch07_ex2.flow`](../examples/solutions/ch07_ex2.flow)

This file includes the needed standard library source (755 lines) with `Export` lines removed. The solution code at the bottom is:

```flow
Set nums to list of text (result of encode int with (1), result of encode int with (2), result of encode int with (3))
Say result of encode array with (nums)
```

Output:

```text
[1,2,3]
```

---

## Exercise 3

> Use `valid json` on `[1, 2, 3]` and on `[1, 2,`.

**File:** [`examples/solutions/ch07_ex3.flow`](../examples/solutions/ch07_ex3.flow)

This file includes the needed standard library source (755 lines) with `Export` lines removed. The solution code at the bottom is:

```flow
Say result of valid json with ("[1, 2, 3]")
Say result of valid json with ("[1, 2,")
```

Output:

```text
true
false
```

---

## Exercise 4

> Encode `"Luka Z & friends"` for a URL.

**File:** [`examples/solutions/ch07_ex4.flow`](../examples/solutions/ch07_ex4.flow)

This file includes the needed standard library source (634 lines) with `Export` lines removed. The solution code at the bottom is:

```flow
Say result of url encode with ("Luka Z & friends")
```

Output:

```text
Luka%20Z%20%26%20friends
```

---

## Exercise 5

> Look up `units` in `"units=imperial&days=3"`.

**File:** [`examples/solutions/ch07_ex5.flow`](../examples/solutions/ch07_ex5.flow)

This file includes the needed standard library source (634 lines) with `Export` lines removed. The solution code at the bottom is:

```flow
Say result of query lookup with ("units=imperial&days=3", "units")
```

Output:

```text
imperial
```

---

[Back to Chapter 10](../10-capstone-projects-and-solutions.md)

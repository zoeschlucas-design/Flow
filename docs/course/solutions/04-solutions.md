# Chapter 4 Solutions · Functions and Recursion

Exercises from [Chapter 4](../04-functions-and-recursion.md). Try each one yourself before looking!

---

## Exercise 1

> Write a procedure `cheer` with a `team` text parameter that prints `Go, <team>!`. Call it twice.

**File:** [`examples/solutions/ch04_ex1.flow`](../examples/solutions/ch04_ex1.flow)

```flow
Define cheer with team as text
    Say "Go, " followed by team followed by "!"
End definition
Run cheer with "Flow"
Run cheer with "Comets"
```

Output:

```text
Go, Flow!
Go, Comets!
```

---

## Exercise 2

> Write a function `square` that returns a whole number multiplied by itself.

**File:** [`examples/solutions/ch04_ex2.flow`](../examples/solutions/ch04_ex2.flow)

```flow
Define square with n as whole number returning whole number
    Return n multiplied by n
End definition
Say result of square with (9)
```

Output:

```text
81
```

---

## Exercise 3

> Write `parity check with n as whole number returning boolean` that returns `true` when `n` is even. Hint: keep subtracting 2 while the value is at least 2, then check whether 0 remains.

**File:** [`examples/solutions/ch04_ex3.flow`](../examples/solutions/ch04_ex3.flow)

Division gives a decimal, so `7 divided by 2` is `3.5` and multiplying back gives `7`. Subtracting 2 repeatedly avoids that trap.

```flow
Define parity check with n as whole number returning boolean
    Set rest to n
    While rest is at least 2
        Subtract 2 from rest
    End while
    While rest is at most (0 minus 2)
        Add 2 to rest
    End while
    Return rest is 0
End definition
Say result of parity check with (8)
Say result of parity check with (7)
Say result of parity check with (0 minus 3)
```

Output:

```text
true
false
false
```

---

## Exercise 4

> Write a recursive function `running sum` that returns `1 + 2 + ... + n`.

**File:** [`examples/solutions/ch04_ex4.flow`](../examples/solutions/ch04_ex4.flow)

```flow
Define running sum with n as whole number returning whole number
    If n is at most 0
        Return 0
    End if
    Return n plus result of running sum with (n minus 1)
End definition
Say result of running sum with (10)
```

Output:

```text
55
```

---

## Exercise 5

> Write a recursive function `power` with `base` and `exponent` that computes `base` raised to `exponent`.

**File:** [`examples/solutions/ch04_ex5.flow`](../examples/solutions/ch04_ex5.flow)

```flow
Define power with base as whole number and exponent as whole number returning whole number
    If exponent is 0
        Return 1
    End if
    Return base multiplied by result of power with (base, exponent minus 1)
End definition
Say result of power with (2, 10)
```

Output:

```text
1024
```

---

[Back to Chapter 10](../10-capstone-projects-and-solutions.md)

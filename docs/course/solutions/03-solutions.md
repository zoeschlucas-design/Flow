# Chapter 3 Solutions · Control Flow

Exercises from [Chapter 3](../03-control-flow.md). Try each one yourself before looking!

---

## Exercise 1

> Store a number in `n`. Print `positive`, `negative`, or `zero`.

**File:** [`examples/solutions/ch03_ex1.flow`](../examples/solutions/ch03_ex1.flow)

```flow
Set n to 0 minus 4
If n is greater than 0
    Say "positive"
Otherwise if n is below 0
    Say "negative"
Otherwise
    Say "zero"
End if
```

Output:

```text
negative
```

---

## Exercise 2

> Print the numbers 1 through 10 with a `While` loop.

**File:** [`examples/solutions/ch03_ex2.flow`](../examples/solutions/ch03_ex2.flow)

```flow
Set n to 1
While n is at most 10
    Say n
    Increase n by 1
End while
```

Output:

```text
1
2
3
4
5
6
7
8
9
10
```

---

## Exercise 3

> Print the sum of all even numbers from 2 to 20. Hint: use `Skip to next` for odd numbers, or add 2 each time.

**File:** [`examples/solutions/ch03_ex3.flow`](../examples/solutions/ch03_ex3.flow)

```flow
Set total to 0
Set n to 1
While n is at most 20
    If (n divided by 2) times 2 is not n
        Increase n by 1
        Skip to next
    End if
    Add n to total
    Increase n by 1
End while
Say "Sum of even numbers: " followed by total
```

Output:

```text
Sum of even numbers: 210
```

---

## Exercise 4

> Print a multiplication table for 7 (from `7 x 1` to `7 x 10`) using `Repeat`.

**File:** [`examples/solutions/ch03_ex4.flow`](../examples/solutions/ch03_ex4.flow)

```flow
Set multiplier to 1
Repeat 10 times
    Say "7 x " followed by multiplier followed by " = " followed by (7 times multiplier)
    Increase multiplier by 1
End repeat
```

Output:

```text
7 x 1 = 7
7 x 2 = 14
7 x 3 = 21
7 x 4 = 28
7 x 5 = 35
7 x 6 = 42
7 x 7 = 49
7 x 8 = 56
7 x 9 = 63
7 x 10 = 70
```

---

[Back to Chapter 10](../10-capstone-projects-and-solutions.md)

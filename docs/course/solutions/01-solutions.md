# Chapter 1 Solutions · Getting Started

Exercises from [Chapter 1](../01-getting-started.md). Try each one yourself before looking!

---

## Exercise 1

> Write a program that says hello to Flow and then says your name on the next line.

**File:** [`examples/solutions/ch01_ex1.flow`](../examples/solutions/ch01_ex1.flow)

```flow
Say "Hello, Flow!"
Say "Lucas"
```

Output:

```text
Hello, Flow!
Lucas
```

---

## Exercise 2

> Create a variable `steps today` starting at 1200, increase it by 800, and print `Steps: 2000`.

**File:** [`examples/solutions/ch01_ex2.flow`](../examples/solutions/ch01_ex2.flow)

```flow
Set steps today to 1200
Increase steps today by 800
Say "Steps: " followed by steps today
```

Output:

```text
Steps: 2000
```

---

## Exercise 3

> Start `coins` at 50, decrease it by 15, and print the result with a label.

**File:** [`examples/solutions/ch01_ex3.flow`](../examples/solutions/ch01_ex3.flow)

```flow
Set coins to 50
Decrease coins by 15
Say "Coins left: " followed by coins
```

Output:

```text
Coins left: 35
```

---

## Exercise 4

> Rewrite exercise 2 using `Let ... be ...` and `Add ... to ...`.

**File:** [`examples/solutions/ch01_ex4.flow`](../examples/solutions/ch01_ex4.flow)

```flow
Let steps today be 1200
Add 800 to steps today
Say "Steps: " followed by steps today
```

Output:

```text
Steps: 2000
```

---

[Back to Chapter 10](../10-capstone-projects-and-solutions.md)

# Chapter 2 Solutions · Variables, Types, and Math

Exercises from [Chapter 2](../02-variables-types-and-math.md). Try each one yourself before looking!

---

## Exercise 1

> Store `price` as `12.50` and `quantity` as `4`. Print `Total: 50`.

**File:** [`examples/solutions/ch02_ex1.flow`](../examples/solutions/ch02_ex1.flow)

```flow
Set price to 12.50
Set quantity to 4
Say "Total: " followed by (price multiplied by quantity)
```

Output:

```text
Total: 50
```

---

## Exercise 2

> Print the result of `5 plus 2 times 6` and of `(5 plus 2) times 6`.

**File:** [`examples/solutions/ch02_ex2.flow`](../examples/solutions/ch02_ex2.flow)

```flow
Say 5 plus 2 times 6
Say (5 plus 2) times 6
```

Output:

```text
17
42
```

---

## Exercise 3

> Ask for a temperature in Celsius as a decimal, then print it in Fahrenheit (`celsius times 9 divided by 5 plus 32`).

**File:** [`examples/solutions/ch02_ex3.flow`](../examples/solutions/ch02_ex3.flow)

```flow
Ask "Celsius?" and save the answer as celsius as a decimal
Say "Fahrenheit: " followed by (celsius times 9 divided by 5 plus 32)
```

Input: `20`

Output:

```text
Fahrenheit: 32
```

---

## Exercise 3

> Ask for a temperature in Celsius as a decimal, then print it in Fahrenheit (`celsius times 9 divided by 5 plus 32`).

**File:** [`examples/solutions/ch02_ex3.in`](../examples/solutions/ch02_ex3.in)

```flow
20
```

Output:

```text

```

---

## Exercise 4

> Create a text variable `city` and a boolean `sunny`. Print both on one line using `followed by`.

**File:** [`examples/solutions/ch02_ex4.flow`](../examples/solutions/ch02_ex4.flow)

```flow
Set city to "Osawatomie"
Set sunny to true
Say city followed by " sunny: " followed by sunny
```

Output:

```text
Osawatomie sunny: true
```

---

[Back to Chapter 10](../10-capstone-projects-and-solutions.md)

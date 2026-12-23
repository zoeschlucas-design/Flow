# Chapter 4 · Functions and Recursion

A function is a named set of instructions you can reuse. Functions keep programs short, readable, and easier to test. This chapter shows how to define them, pass values in, get values back, and write functions that call themselves.

**Runnable files for this chapter**

- [`examples/ch04_functions.flow`](examples/ch04_functions.flow)
- [`examples/ch04_recursion.flow`](examples/ch04_recursion.flow)

---

## 4.1 Procedures: actions that do something

```flow
Define greet with person as text
    Say "Hello, " followed by person
End definition

Run greet with "Lucas"
```

Output:

```text
Hello, Lucas
```

- `Define greet with person as text` starts the definition. `person` is a **parameter**, and `as text` gives its type.
- The body runs only when the procedure is called.
- `End definition` closes it.
- `Run greet with "Lucas"` calls it. `Execute` and `Perform` also work.

A definition with no `returning` is a **procedure**.

## 4.2 Functions: actions that give back a value

```flow
Define calculate total with price as decimal and quantity as whole number returning decimal
    Return price multiplied by quantity
End definition

Set total to result of calculate total with (19.99, 3)
Say total
```

Output:

```text
59.97
```

- `returning decimal` says the function gives back a decimal.
- `Return` sends the value back. `Give back` means the same.
- To use the result, write `result of calculate total with (19.99, 3)`. Arguments go inside parentheses, separated by commas.
- A function with `returning` can't be called with `Run`, and a procedure can't be used with `result of`.

## 4.3 Rules for functions

- Definitions go at the top level, not inside other blocks.
- You can call a function before the place where it is defined.
- Each call gets its own fresh parameters and local variables.
- A function can't read or change variables from the top level or from its caller. Pass values in as arguments and send results back with `Return`.
- Every parameter needs a type.
- Several parameters are separated by commas or by `and`.

## 4.4 A complete example

```flow
# Procedures and functions
Define greet with person as text
    Say "Hello, " followed by person
End definition

Define calculate total with price as decimal and quantity as whole number returning decimal
    Return price multiplied by quantity
End definition

Define countdown with start as whole number
    Set n to start
    While n is greater than 0
        Say n
        Decrease n by 1
    End while
    Say "Liftoff!"
End definition

Define larger with x as whole number and y as whole number returning whole number
    If x is greater than y
        Return x
    End if
    Return y
End definition

Run greet with "Lucas"
Set total to result of calculate total with (19.99, 3)
Say total
Run countdown with three
Say "Larger: " followed by result of larger with (12, 7)
```

Output:

```text
Hello, Lucas
59.97
3
2
1
Liftoff!
Larger: 12
```

`larger` shows an early `Return`: when `x` is bigger it returns right away, and otherwise the last line returns `y`.

## 4.5 Recursion

A function that calls itself is **recursive**. Every recursive function needs:

1. A **base case** that stops the recursion.
2. A **smaller step** that moves toward the base case.

```flow
# Recursion: factorial and Fibonacci
Define factorial with x as whole number returning whole number
    If x is zero
        Return 1
    End if
    Give back x times result of factorial with (x minus 1)
End definition

Define fib with n as whole number returning whole number
    If n is at most 1
        Return n
    End if
    Return (result of fib with (n minus 1)) plus (result of fib with (n minus 2))
End definition

Say "5! = " followed by result of factorial with (5)
Set k to 1
While k is at most 10
    Say "fib " followed by k followed by " = " followed by result of fib with (k)
    Increase k by 1
End while
```

Output:

```text
5! = 120
fib 1 = 1
fib 2 = 1
fib 3 = 2
fib 4 = 3
fib 5 = 5
fib 6 = 8
fib 7 = 13
fib 8 = 21
fib 9 = 34
fib 10 = 55
```

How `factorial` with 5 works: it computes `5 * factorial(4)`, which computes `4 * factorial(3)`, and so on until `factorial(0)` returns `1`. Then the results multiply back up: `1 * 1 * 2 * 3 * 4 * 5 = 120`.

Recursion has a depth limit. If a function keeps calling itself without reaching a base case, Flow stops with a resource-limit error (`F3008`).

**Try it yourself**

```sh
sh docs/course/run-example.sh docs/course/examples/ch04_functions.flow
sh docs/course/run-example.sh docs/course/examples/ch04_recursion.flow
```

---

## Exercises

1. Write a procedure `cheer` with a `team` text parameter that prints `Go, <team>!`. Call it twice.
2. Write a function `square` that returns a whole number multiplied by itself.
3. Write `parity check with n as whole number returning boolean` that returns `true` when `n` is even. Hint: keep subtracting 2 while the value is at least 2, then check whether 0 remains.
4. Write a recursive function `running sum` that returns `1 + 2 + ... + n`.
5. Write a recursive function `power` with `base` and `exponent` that computes `base` raised to `exponent`.

Solutions are in [Chapter 10](10-capstone-projects-and-solutions.md).

**Previous:** [Chapter 3](03-control-flow.md) · **Next:** [Chapter 5 · Collections and Custom Types](05-collections-and-custom-types.md)

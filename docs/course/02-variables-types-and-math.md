# Chapter 2 · Variables, Types, and Math

Programs work with values: numbers, text, and yes/no answers. In this chapter you'll learn Flow's basic types, how to do math with English words, how to join text, and how to ask the user questions.

**Runnable files for this chapter**

- [`examples/ch02_types.flow`](examples/ch02_types.flow)
- [`examples/ch02_math.flow`](examples/ch02_math.flow)
- [`examples/ch02_input.flow`](examples/ch02_input.flow) (with input in [`examples/ch02_input.in`](examples/ch02_input.in))

---

## 2.1 The basic types

| Type | Examples | Notes |
|---|---|---|
| Whole number | `42`, `-7`, `twenty five` | Signed 64-bit integers |
| Decimal | `19.99`, `2.5` | Exact base-ten values, up to six digits after the decimal point |
| Text | `"Hello"` | Double quotes; escapes `\"`, `\\`, `\n`, `\r`, `\t` |
| Boolean | `true`, `false` | Yes/no values |
| Nothing | `nothing` | A value that means "no value" |

Flow figures out a variable's type from the value you give it. You can also write the type yourself:

```flow
Set age to 28
Set account balance as a decimal to 100
```

Once a variable has a type, it keeps it. You can't later store text in a number variable.

## 2.2 A tour of the types

```flow
# Whole numbers, decimals, text, and booleans
Set age to 28
Set account balance as a decimal to 100
Increase account balance by 19.99
Set greeting to "Hello, Flow!"
Set learning to true

Say "Age: " followed by age
Say "Balance: " followed by account balance
Say greeting
Say "Learning: " followed by learning
Say "Nothing looks like: " followed by nothing
```

Output:

```text
Age: 28
Balance: 119.99
Hello, Flow!
Learning: true
Nothing looks like: nothing
```

## 2.3 Arithmetic

Flow writes math with words:

| Operation | Words | Also written |
|---|---|---|
| Add | `plus` | `added to` |
| Subtract | `minus` | — |
| Multiply | `multiplied by` | `times` |
| Divide | `divided by` | — |

```flow
# Arithmetic with words
Say 2 plus 3 multiplied by 4
Say (2 plus 3) multiplied by 4
Say 7 divided by 2
Say 10 divided by 4
Say "Total: " followed by (2 plus 3)

Set price as a decimal to 100
Divide price by 8
Say "Price after dividing by 8: " followed by price

Set boxes to 4
Multiply boxes by 3
Say "Boxes: " followed by boxes
```

Output:

```text
14
20
3.5
2.5
Total: 5
Price after dividing by 8: 12.5
Boxes: 12
```

Things to notice:

- **Multiplication happens before addition**, just like in math class. Use parentheses to change the order.
- **Division always gives a decimal**, even when both numbers are whole.
- `Divide price by 8` changes a variable in place. It needs a variable that is already a decimal. To make a new decimal, write `Set quotient to value divided by divisor`.

## 2.4 Joining text with `followed by`

```flow
Say "Total: " followed by (2 plus 3)
```

`followed by` turns each side into text and joins them. It is not addition: `"2" followed by 3` gives `23`.

## 2.5 Spelled-out numbers

Whole numbers from zero to nine hundred ninety-nine can be written in words:

```flow
Set n to one hundred twenty five
Say n
```

Output: `125`. Don't write `and` inside a number (`one hundred and five` is not accepted); use `one hundred five` or `105`.

## 2.6 Asking the user

```flow
# Reading answers from the user
Ask "What is your name?" and save the answer as name
Ask "How many hours did you work?" and save the answer as hours worked as a whole number
Say "Hello, " followed by name
Say "You earned " followed by (hours worked multiplied by 19)
```

With the input

```text
Lucas
8
```

the output is:

```text
Hello, Lucas
You earned 152
```

- `Ask` prints the question and reads one line of input.
- Without a type, the answer is text.
- Add `as a whole number`, `as a decimal`, or `as a boolean` to convert the answer.

**Try it yourself**

```sh
sh docs/course/run-example.sh docs/course/examples/ch02_input.flow docs/course/examples/ch02_input.in
```

> **Known limitation:** the language specification says invalid numeric input should stop with error `F3006`. The current native `flowvm` instead stores `0` when a whole-number question gets text like `abc`, or when input runs out. Check that answers look sensible in programs that read numbers.

## 2.7 Decimal precision

Decimals keep at most six digits after the decimal point. `1 divided by 3` prints `0.333333`. A result that would need more digits is an error (`F3004`) rather than a silent rounding.

---

## Exercises

1. Store `price` as `12.50` and `quantity` as `4`. Print `Total: 50`.
2. Print the result of `5 plus 2 times 6` and of `(5 plus 2) times 6`.
3. Ask for a temperature in Celsius as a decimal, then print it in Fahrenheit (`celsius times 9 divided by 5 plus 32`).
4. Create a text variable `city` and a boolean `sunny`. Print both on one line using `followed by`.

Solutions are in [Chapter 10](10-capstone-projects-and-solutions.md).

**Previous:** [Chapter 1](01-getting-started.md) · **Next:** [Chapter 3 · Control Flow](03-control-flow.md)

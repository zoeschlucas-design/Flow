# Chapter 3 · Control Flow

So far, programs ran straight from top to bottom. Control flow lets a program **choose** what to do and **repeat** work. This chapter covers decisions, comparisons, logic, and loops.

**Runnable files for this chapter**

- [`examples/ch03_decisions.flow`](examples/ch03_decisions.flow)
- [`examples/ch03_loops.flow`](examples/ch03_loops.flow)

---

## 3.1 Comparisons

A condition is a question with a yes/no (`boolean`) answer.

| Meaning | Preferred words | Other words |
|---|---|
| Equal | `is` | `equals`, `is equal to`, `is the same as` |
| Not equal | `is not` | `does not equal`, `is not equal to` |
| Greater | `is greater than` | `is more than`, `exceeds` |
| Less | `is less than` | `is below` |
| Greater or equal | `is at least` | `is no less than` |
| Less or equal | `is at most` | `is no more than` |

Text and booleans can be compared with `is` and `is not`. Ordering words such as `is greater than` are for numbers.

You can't chain comparisons. Write `age is at least 18 and age is at most 65`, not `18 is at most age is at most 65`.

## 3.2 Combining conditions

- `and` is true only when both sides are true.
- `or` is true when at least one side is true.
- `not` flips a boolean.

`and` and `or` stop early when the left side already decides the answer.

## 3.3 Decisions

```flow
# Decisions with If, Otherwise if, and Otherwise
Set score to 82

If score is at least 90
    Say "Grade: A"
Otherwise if score is at least 80
    Say "Grade: B"
Otherwise if score is at least 70
    Say "Grade: C"
Otherwise
    Say "Grade: keep practicing"
End if

Set age to 30
If age is at least 18 and age is at most 65
    Say "Working age"
End if

Set raining to false
If not raining or score is 100
    Say "Go outside"
End if

Set reply to "yes"
If reply is "yes"
    Say "You said yes"
End if
If reply is not "no"
    Say "You did not say no"
End if
```

Output:

```text
Grade: B
Working age
Go outside
You said yes
You did not say no
```

- Flow checks each condition in order and runs **only the first** branch that matches.
- `Otherwise` runs only when no condition matched.
- `Otherwise` and `Otherwise if` are optional.
- Every decision ends with `End if`.
- `Else` and `Else if` also work.

> `answer` is a reserved word (from `save the answer as`), so this example uses `reply` instead.

## 3.4 Repeating a fixed number of times

```flow
Repeat three times
    Say "Hello from Flow"
End repeat
```

The count must be a whole number of zero or more. Zero runs the body no times. `Loop ... times` means the same thing.

## 3.5 Repeating while something is true

```flow
Set countdown to 3
While countdown is greater than 0
    Say countdown
    Decrease countdown by 1
End while
Say "Liftoff!"
```

`While` checks its condition before every round. Make sure something inside the loop eventually makes the condition false, or the loop never ends (Flow stops it with a resource-limit error).

## 3.6 Loops in action

```flow
# Repeat, While, Stop repeating, and Skip to next
Repeat three times
    Say "Hello from Flow"
End repeat

Set countdown to 3
While countdown is greater than 0
    Say countdown
    Decrease countdown by 1
End while
Say "Liftoff!"

Set total to 0
Set i to 0
While i is below 10
    Increase i by 1
    If i is 2
        Skip to next
    End if
    If i is 5
        Stop repeating
    End if
    Add i to total
End while
Say "Total of 1, 3, and 4: " followed by total

Set row to 1
While row is at most 3
    Set line to ""
    Repeat row times
        Set line to line followed by "*"
    End repeat
    Say line
    Increase row by 1
End while
```

Output:

```text
Hello from Flow
Hello from Flow
Hello from Flow
3
2
1
Liftoff!
Total of 1, 3, and 4: 8
*
**
***
```

## 3.7 Leaving a loop early

- `Stop repeating` leaves the innermost loop right away (`Break` also works).
- `Skip to next` jumps to the next round of the innermost loop (`Continue` also works).
- Both are errors outside a loop.
- `End program` stops the whole program successfully.

In the example above, `i` goes 1, 2, 3, 4, 5. The value 2 is skipped, and the loop stops when `i` reaches 5, so the total is `1 + 3 + 4 = 8`.

## 3.8 Thinking in clean steps

1. Decide what should happen once.
2. Decide what changes each time.
3. Decide when to stop.

Loops can sit inside other loops, as the triangle of stars shows: the outer `While` picks the row, and the inner `Repeat` draws that many stars.

> **`For each` loops:** Flow also supports `For each item in items` ... `End for` natively for walking through any list without managing an index variable (see `examples/collections_maps_loops.flow`).

**Try it yourself**

```sh
sh docs/course/run-example.sh docs/course/examples/ch03_decisions.flow
sh docs/course/run-example.sh docs/course/examples/ch03_loops.flow
```

---

## Exercises

1. Store a number in `n`. Print `positive`, `negative`, or `zero`.
2. Print the numbers 1 through 10 with a `While` loop.
3. Print the sum of all even numbers from 2 to 20. Hint: use `Skip to next` for odd numbers, or add 2 each time.
4. Print a multiplication table for 7 (from `7 x 1` to `7 x 10`) using `Repeat`.

Solutions are in [Chapter 10](10-capstone-projects-and-solutions.md).

**Previous:** [Chapter 2](02-variables-types-and-math.md) · **Next:** [Chapter 4 · Functions and Recursion](04-functions-and-recursion.md)

# Chapter 1 · Getting Started

Welcome to Flow! Flow is a programming language designed to read like structured English. You don't need braces, semicolons, or a `main` function. You write one instruction per line, and Flow runs them from top to bottom.

By the end of this chapter you will have built the toolchain from source, run your first programs, and learned how Flow stores and changes values.

**Runnable files for this chapter**

- [`examples/ch01_hello.flow`](examples/ch01_hello.flow)
- [`examples/ch01_balance.flow`](examples/ch01_balance.flow)
- [`examples/ch01_synonyms.flow`](examples/ch01_synonyms.flow)

---

## 1.1 What makes Flow different

- **English-first.** `Say "Hello"` prints text. `Increase score by 5` adds five.
- **Many ways to say the same thing.** `Say`, `Print`, `Display`, and `Show` all print a value.
- **Predictable.** Flow is strongly typed and deterministic. It never guesses what you meant.
- **Independent.** This repository builds itself with zero Rust and zero Cargo.

## 1.2 Build Flow from source

You need a Linux x86-64 machine (or server), a POSIX shell, `awk`, core utilities, and a C99 compiler (`cc`). Node.js is optional.

```sh
git clone https://github.com/zoeschlucas-design/Flow.git
cd Flow
sh scripts/build-and-test.sh
```

The script rebuilds the compiler from the native seed in `bootstrap/linux-x86_64/`, checks that it reproduces itself byte for byte, and writes the tools into `build/bin/`:

| Tool | What it does |
|---|---|
| `build/bin/flowc` | Compiles Flow source into FlowB bytecode |
| `build/bin/flowvm` | Runs FlowB bytecode |
| `build/bin/flowpkg` | Resolves and verifies package lockfiles |
| `build/bin/flowsdk` | Helps build SDK packages |
| `build/bin/flowtest` | Compares expected and actual output |

When it finishes you should see:

```text
build-and-test.sh: OK: all 5 steps passed with zero Rust and zero Cargo
```

## 1.3 How to run a program

The native tools read their instructions from standard input rather than taking file names on the command line. To keep things simple, this course includes a small helper script, `docs/course/run-example.sh`, that does that setup for you:

```sh
sh docs/course/run-example.sh docs/course/examples/ch01_hello.flow
```

It compiles the file with `build/bin/flowc`, runs the result with `build/bin/flowvm`, and prints only your program's output. Every runnable example in this course was checked this way.

> **Curious how it works?** `flowc` expects: the mode (`compile`), the collections flag (`1`), the number of source lines, then the source. `flowvm` expects: `run`, the bytecode size, the bytecode as hex bytes, the number of input lines, then the input. Chapter 9 explains this in detail.

## 1.4 Your first program

```flow
# My first Flow program
Say "Welcome to Flow!"
Say "Let's learn together."
```

Output:

```text
Welcome to Flow!
Let's learn together.
```

- `Say` prints a value, followed by a new line.
- Text goes inside double quotes.
- A line that starts with `#` is a **comment**. Flow ignores it.

**Try it yourself**

```sh
sh docs/course/run-example.sh docs/course/examples/ch01_hello.flow
```

## 1.5 Variables with `Set`

A variable is a named place to keep a value.

```flow
Set account balance to 100
```

This creates a variable called `account balance` and stores `100` in it. Names can be several words long, and names are not case-sensitive: `Account Balance` and `account balance` are the same variable.

## 1.6 Changing numbers

```flow
Increase account balance by ten
Decrease account balance by 25
```

`Increase ... by ...` adds to a variable. `Decrease ... by ...` subtracts from it. Notice `ten`: Flow accepts spelled-out whole numbers from zero to nine hundred ninety-nine, so `ten` means `10`.

## 1.7 Joining text and values

```flow
Say "Your balance is " followed by account balance
```

`followed by` joins values into one piece of text. Numbers are turned into text automatically when you join them.

## 1.8 A first decision

```flow
# Variables, Increase, Decrease, and a decision
Set account balance to 100
Increase account balance by ten
Say "Your balance is " followed by account balance

Decrease account balance by 25
If account balance is at least 80
    Say "You still have at least 80."
Otherwise
    Say "Your balance is below 80."
End if
Say "Final balance: " followed by account balance
```

Output:

```text
Your balance is 110
You still have at least 80.
Final balance: 85
```

The indentation is only for people. Flow uses `End if` to know where the decision ends. Chapter 3 covers decisions in depth.

## 1.9 Other ways to write the same thing

Flow's standard vocabulary lets you choose the phrasing you like best. This program prints the same kind of result using synonyms:

```flow
# The same meaning, written with other standard phrases
Print "Synonyms demo"
Let score be twenty five
Add five to score
Subtract three from score
Display "Score: " followed by score.
Make label equal to "Level " followed by score
Show label
```

Output:

```text
Synonyms demo
Score: 27
Level 27
```

A single period at the end of a line is allowed, as in `Display "Score: " followed by score.`

## 1.10 Rules to remember

- One instruction per line.
- Keywords are not case-sensitive.
- Comments start with `#`.
- Some words are reserved (such as `is`, `to`, `and`, and number words like `five`). Don't use them inside variable names.

## 1.11 When something goes wrong

Flow stops and explains the problem. For example, if you misspell `Say` as `Sya`, you'll see a compile error with a code such as `FLOW_ERR:1002:...` and a line and column. A file with a compile error never runs, so fix the first error and try again.

---

## Exercises

1. Write a program that says hello to Flow and then says your name on the next line.
2. Create a variable `steps today` starting at 1200, increase it by 800, and print `Steps: 2000`.
3. Start `coins` at 50, decrease it by 15, and print the result with a label.
4. Rewrite exercise 2 using `Let ... be ...` and `Add ... to ...`.

Solutions are in [Chapter 10](10-capstone-projects-and-solutions.md).

**Next:** [Chapter 2 · Variables, Types, and Math](02-variables-types-and-math.md)

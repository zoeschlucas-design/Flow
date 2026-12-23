# Chapter 10 · Capstone Projects and Solutions

You made it! This chapter puts everything together in three small projects. Each one is a complete, verified program. After the projects you'll find links to the solutions for every chapter's exercises.

---

## Capstone 1 · CLI Expense Tracker

**File:** [`examples/capstone_expense_tracker.flow`](examples/capstone_expense_tracker.flow) · **Input:** [`examples/capstone_expense_tracker.in`](examples/capstone_expense_tracker.in)

**What it does**

1. Asks for a starting budget.
2. Reads expense lines like `food 23.50` until the line `done 0`.
3. Stores categories and amounts in two **parallel lists** (item `k` of each list belongs together).
4. Prints a report: each expense, the count, total spent, remaining budget, and a budget warning.

**Skills used:** `Ask`, `While`, `Skip to next`, lists, `byte N of` to find the space, and helper functions that turn text into characters and decimals.

```sh
sh docs/course/run-example.sh docs/course/examples/capstone_expense_tracker.flow docs/course/examples/capstone_expense_tracker.in
```

Input:

```text
100
food 23.50
bus 2.75
books 60
done 0
```

Output:

```text
Added food: 23.5
Added bus: 2.75
Added books: 60
--- Report ---
food = 23.5
bus = 2.75
books = 60
Expenses: 3
Total spent: 86.25
Remaining: 13.75
Careful: you used at least 80% of your budget.
```

**How it works:** each input line is text, so the program finds the space (byte 32), takes the category before it and the amount after it, and converts the amount digit by digit in `parse amount`. Typed `Ask ... as a decimal` can't be used here because the line also contains the category.

**Ideas to extend it:** print the largest expense, or group totals by category.

## Capstone 2 · Number Guessing Game

**File:** [`examples/capstone_guessing_game.flow`](examples/capstone_guessing_game.flow) · **Inputs:** [`examples/capstone_guessing_game.in`](examples/capstone_guessing_game.in), [`examples/capstone_guessing_game_quit.in`](examples/capstone_guessing_game_quit.in)

**What it does:** the secret number is 42. The player guesses, and the game answers `Too low.` or `Too high.` until the guess is right. Typing `0` quits.

**Skills used:** loops with a flag variable, `If` / `Otherwise if` / `Otherwise`, counters, and a `parse guess` function.

```sh
sh docs/course/run-example.sh docs/course/examples/capstone_guessing_game.flow docs/course/examples/capstone_guessing_game.in
```

Output for guesses `20`, `60`, `42`:

```text
I'm thinking of a number from 1 to 100.
Too low.
Too high.
Correct! You got it in 3 tries.
```

Output for guesses `50`, `0`:

```text
I'm thinking of a number from 1 to 100.
Too high.
You gave up. The number was 42.
```

**Why guesses are read as text:** the game reads each guess as text and converts it with `parse guess`, so a stray character doesn't break the game.

**Ideas to extend it:** limit the player to 7 tries, or keep score across rounds.

## Capstone 3 · Web Canvas and JSON Report

**File:** [`examples/capstone_canvas_json_report.flow`](examples/capstone_canvas_json_report.flow)

**What it does:** draws a weekly hours bar chart as canvas commands for the browser runtime, then prints a JSON summary with the total, the best day, and every day.

**Skills used:** parallel lists, loops, canvas JSON commands, and the `json` standard library.

```sh
sh docs/course/run-example.sh docs/course/examples/capstone_canvas_json_report.flow
```

Output (last lines):

```text
{"op":"canvas.rect","id":"hours","x":260,"y":80,"w":40,"h":80,"color":"#38bdf8"}
{"op":"canvas.text","id":"hours","x":270,"y":175,"text":"Fri","color":"#e2e8f0","font":"12px monospace"}
{"op":"summary","json":{"total":20,"best":"Thu","days":[{"day":"Mon","hours":2},{"day":"Tue","hours":5},{"day":"Wed","hours":3},{"day":"Thu","hours":6},{"day":"Fri","hours":4}]}}
Report valid JSON: true
```

> The WebAssembly emitter now supports `whole number` and `boolean` lists (like `ch08_canvas_bars.flow`); this capstone also uses text lists and helper functions, so it runs on FlowVM.

**Ideas to extend it:** add a target line with `canvas.line`, or color the best day's bar differently.

---

## Exercise solutions

Each solution page links to a verified `.flow` file in [`examples/solutions/`](examples/solutions/).

| Chapter | Solutions |
|---|---|
| 1 | [Getting Started solutions](solutions/01-solutions.md) |
| 2 | [Variables, Types, and Math solutions](solutions/02-solutions.md) |
| 3 | [Control Flow solutions](solutions/03-solutions.md) |
| 4 | [Functions and Recursion solutions](solutions/04-solutions.md) |
| 5 | [Collections and Custom Types solutions](solutions/05-solutions.md) |
| 6 | [Modules, Standard Library, and Packages solutions](solutions/06-solutions.md) |
| 7 | [Networking, JSON, and Concurrency solutions](solutions/07-solutions.md) |
| 8 | [Web, GUI, Games, and Mobile solutions](solutions/08-solutions.md) |
| 9 | [Native Compilation and Self-Hosting solutions](solutions/09-solutions.md) |

## Where to go next

- Read [`FLOW_SPEC.md`](../../FLOW_SPEC.md) for the full language rules.
- Read the compiler itself: `compiler/flowc.flow` is Flow source you can now understand.
- Keep the [cheat sheet](cheatsheet.md) nearby while you write your own programs.

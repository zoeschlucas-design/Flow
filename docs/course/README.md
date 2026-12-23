# Flow Textbook & Learning Course

Welcome! This course teaches the **Flow** programming language from your very first `Say` to native compilation and self-hosting. It is written in short, focused files so each page is comfortable to read on a phone.

Every runnable example lives in [`examples/`](examples/) and is checked with the native, zero-Rust toolchain (`build/bin/flowc` + `build/bin/flowvm`).

## Before you start

```sh
sh scripts/build-and-test.sh
sh docs/course/run-example.sh docs/course/examples/ch01_hello.flow
```

`run-example.sh` compiles and runs one `.flow` file for you. Add an input file as a second argument for programs that use `Ask`.

## Learning path

| # | Chapter | You'll learn |
|---|---|---|
| 1 | [Getting Started](01-getting-started.md) | Building Flow, `Say`, `Set`, `Increase`/`Decrease`, comments |
| 2 | [Variables, Types, and Math](02-variables-types-and-math.md) | Whole numbers, decimals, text, booleans, arithmetic, `Ask` |
| 3 | [Control Flow](03-control-flow.md) | `If`, `Otherwise if`, `Otherwise`, comparisons, loops |
| 4 | [Functions and Recursion](04-functions-and-recursion.md) | `Define`, parameters, `Return`, `Run`, recursion |
| 5 | [Collections and Custom Types](05-collections-and-custom-types.md) | Lists, nested lists, maps, records, choices, `Match`, and `Try`/`On error` |
| 6 | [Modules, Standard Library, and Packages](06-modules-stdlib-and-packages.md) | The 7 `stdlib/` packages and `flowpkg` |
| 7 | [Networking, JSON, and Concurrency](07-networking-json-and-concurrency.md) | Native JSON, HTTP client/server, channels & tasks, and the C99 runtime |
| 8 | [Web, GUI, Games, and Mobile](08-web-gui-games-and-mobile.md) | WebAssembly, browser runtime, desktop graphics, iOS/Android |
| 9 | [Native Compilation and Self-Hosting](09-native-compilation-and-self-hosting.md) | Linux ELF64, Windows `.exe`, FlowB, FlowVM, VS Code |
| 10 | [Capstone Projects and Solutions](10-capstone-projects-and-solutions.md) | Three mini-projects and all exercise solutions |

## Quick reference

- [Flow cheat sheet](cheatsheet.md) — syntax on one page, including what the native compiler supports today.

## Native compiler parity

The zero-Rust native compiler (`compiler/flowc.flow`) and VM (`runtime/flowvm.flow`) run the full core language natively: lists (including nested lists and function parameters/returns), `For each`, maps, `Define record`, `Define choice`/`Match`, `Try`/`On error`/`Fail`, `Use`/`Export` modules, built-in JSON (`parse json`/`format json`/`json field`), HTTP (`http get`/`http post`/local server), and channels & tasks (`new channel`/`Send`/`receive`/`spawn task`/`join task`).

A few edge features remain limited in the native toolchain and are noted honestly where they appear: `Extern`/`Call` C FFI syntax is not yet wired into `flowc`, `Say` does not print whole lists directly, the WebAssembly emitter supports `whole number`, `boolean`, `text`, lists of all three, and user-defined functions/procedures with recursion (while `decimal`, maps, records, choices, `Try`/`On error`, and JSON/HTTP/channels run on FlowVM), and `flowpkg` implements `lock` and `verify` over its stdin protocol.

# Chapter 9 · Native Compilation and Self-Hosting

Flow can turn a program into a standalone executable, and Flow's own compiler is written in Flow. This chapter explains the pieces and shows how to use them without Rust or Cargo.

---

## 9.1 The toolchain at a glance

| Piece | File | Role |
|---|---|---|
| Compiler | `compiler/flowc.flow` | Flow source → FlowB bytecode |
| Virtual machine | `runtime/flowvm.flow` | Runs FlowB bytecode |
| Linux native compiler | `compiler/flowc_native.flow` | Flow source → Linux x86-64 ELF64 executable |
| Windows native compiler | `compiler/flowc_win64.flow` | Flow source → Windows x86-64 PE32+ `.exe` |
| WebAssembly compiler | `compiler/flowc_wasm.flow` | Flow source → `.wasm` module |
| Bootstrap seed | `bootstrap/linux-x86_64/flowc_native` | Native compiler used to start the build |

## 9.2 FlowB bytecode and FlowVM

`flowc` doesn't produce machine code. It produces **FlowB**, a compact, structured bytecode. FlowVM checks the bytecode before running it, so malformed files are rejected instead of crashing.

A FlowB image starts with the ASCII letters `FLOWB`, then a format byte: format 1 for Flow 0.1 programs, format 2 when collections are used. See [`docs/FLOWB.md`](../FLOWB.md).

The course runner hides the protocols, but here is what happens underneath when you compile and run a file:

```sh
# 1. Compile: mode, collections flag, line count, source
{ printf 'compile\n1\n'; wc -l < examples/factorial.flow; cat examples/factorial.flow; } \
  | build/bin/flowc > factorial.hex

# 2. Turn the hex output into a .flowb file
build/hex2bin FLOWB_HEX_BEGIN FLOWB_HEX_END < factorial.hex > factorial.flowb
```

Then `flowvm` receives `run`, the byte count, the bytes as hex, and the program's input. `sh docs/course/run-example.sh examples/factorial.flow` does all of this and prints `120`.

## 9.3 Native Linux executables

The native compiler in `build/flowc_native_s2` (built by the build script) writes a standalone Linux executable as hex:

```sh
{ printf 'native-x64\n1\n'; wc -l < examples/factorial.flow; cat examples/factorial.flow; } \
  | build/flowc_native_s2 > factorial.elf.hex
build/hex2bin FLOW_ELF_HEX_BEGIN FLOW_ELF_HEX_END < factorial.elf.hex > factorial
chmod +x factorial
./factorial
```

Verified: `factorial` is a 2,296-byte ELF 64-bit x86-64 executable and prints `120`. It uses direct Linux system calls, with no libc, VM, or Flow installation needed to run it.

## 9.4 Native Windows executables

First build the Windows compiler with the native Linux compiler:

```sh
{ printf 'native-x64\n1\n'; wc -l < compiler/flowc_win64.flow; cat compiler/flowc_win64.flow; } \
  | build/flowc_native_s2 > flowc_win64.hex
build/hex2bin FLOW_ELF_HEX_BEGIN FLOW_ELF_HEX_END < flowc_win64.hex > flowc_win64
chmod +x flowc_win64

{ printf 'native-win64\n1\n'; wc -l < examples/factorial.flow; cat examples/factorial.flow; } \
  | ./flowc_win64 > factorial.exe.hex
build/hex2bin FLOW_PE_HEX_BEGIN FLOW_PE_HEX_END < factorial.exe.hex > factorial.exe
```

Verified: `factorial.exe` is a 1,536-byte PE32+ console executable for Windows x86-64. Copy it to Windows 10 or 11 to run it. The GitHub Actions workflow runs generated `.exe` files on Windows.

## 9.5 Self-hosting

**Self-hosting** means the compiler can compile itself.

1. The seed `bootstrap/linux-x86_64/flowc_native` compiles `compiler/flowc_native.flow`, producing stage 1.
2. Stage 1 compiles the same source again, producing stage 2.
3. The build checks that the seed, stage 1, and stage 2 are **byte-identical** (171,178 bytes).

When a compiler reproduces itself exactly, you know the toolchain no longer depends on the tool that originally built the seed. That original tool is archived in FlowDev and isn't needed here.

Stage 2 then builds `flowc`, `flowvm`, `flowpkg`, `flowsdk`, and `flowtest` as native binaries. The build also checks that `compiler/flowc.flow` compiles to a 173,729-byte `flowc.flowb` and `runtime/flowvm.flow` to a 122,031-byte `flowvm.flowb`.

## 9.6 Packaging with `flowsdk`

`tools/flowsdk.flow` (built as `build/bin/flowsdk`) provides SHA-256, CRC-32, manifest, and deterministic ZIP helpers for SDK packages. Like the other native tools, it reads commands from standard input, for example `sha256` followed by a byte count and the bytes.

SDK installation notes are in [`sdk/INSTALL.md`](../../sdk/INSTALL.md).

## 9.7 VS Code

The Flow extension lives in `editors/vscode/`. It provides syntax highlighting, snippets, formatting, and navigation for `.flow` files. See [`editors/vscode/README.md`](../../editors/vscode/README.md).

> Some extension notes mention the older `flow` command-line tool from the archived SDK. With this repository, run programs with `docs/course/run-example.sh`.

## 9.8 Try the full build

```sh
sh scripts/build-and-test.sh
```

It runs the fixed-point check, builds the native tools, runs example fixtures, tests the C99 runtime, and checks the WebAssembly emitter.

---

## Exercises

1. Compile `examples/hello.flow` to a native Linux executable and run it.
2. What does a byte-identical fixed point prove about the compiler?
3. Name the difference between FlowB and a native executable.
4. Which file emits Windows `.exe` binaries?

Solutions are in [Chapter 10](10-capstone-projects-and-solutions.md).

**Previous:** [Chapter 8](08-web-gui-games-and-mobile.md) · **Next:** [Chapter 10 · Capstone Projects and Solutions](10-capstone-projects-and-solutions.md)

# Chapter 9 Solutions · Native Compilation and Self-Hosting

Exercises from [Chapter 9](../09-native-compilation-and-self-hosting.md).

---

## Exercise 1

> Compile `examples/hello.flow` to a native Linux executable and run it.

```sh
{ printf 'native-x64\n1\n'; wc -l < examples/hello.flow; cat examples/hello.flow; } \
  | build/flowc_native_s2 > hello.elf.hex
build/hex2bin FLOW_ELF_HEX_BEGIN FLOW_ELF_HEX_END < hello.elf.hex > hello
chmod +x hello
./hello
```

Output:

```text
Hello, world!
Welcome to Flow.
```

## Exercise 2

> What does a byte-identical fixed point prove about the compiler?

When the compiler compiles its own source and the result is byte-for-byte the same as the compiler that produced it, the compiler reproduces itself exactly. That shows the toolchain is stable and no longer depends on the earlier tool that first built the seed.

## Exercise 3

> Name the difference between FlowB and a native executable.

FlowB is portable bytecode that needs FlowVM to run. A native executable contains machine code for one platform (Linux x86-64 or Windows x86-64) and runs directly on that system.

## Exercise 4

> Which file emits Windows `.exe` binaries?

`compiler/flowc_win64.flow` (built from `compiler/native_win64.flow` and the shared frontend and checker).

---

[Back to Chapter 10](../10-capstone-projects-and-solutions.md)

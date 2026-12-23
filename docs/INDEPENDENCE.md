# Flow Toolchain Independence Roadmap & Verification

Flow's objective is **complete independence from Rust, Cargo, Python, Node.js, and any other external programming language toolchain**.

Every replacement is verified through differential regression tests and byte-for-byte reproducible builds before its predecessor is retired. The original Rust 1.0.0 bootstrap compiler, runtime, and packaging scripts remain preserved for historical recovery and reproducibility.

## Preserved Rust Bootstrap Reference

The historical Rust bootstrap now lives only in the development archive [zoeschlucas-design/FlowDev](https://github.com/zoeschlucas-design/FlowDev):

- **Recovery tags:** `bootstrap-rust-v1.0.0` and `bootstrap-rust-v2.0.0` in `zoeschlucas-design/FlowDev`
- **Recovery command:** `git clone https://github.com/zoeschlucas-design/FlowDev && cd FlowDev && git checkout bootstrap-rust-v2.0.0 && cargo build --release --locked`
- This repository, [zoeschlucas-design/Flow](https://github.com/zoeschlucas-design/Flow), contains no Rust or Cargo sources. Rebuild it with `sh scripts/build-and-test.sh` from the native seed in `bootstrap/linux-x86_64/`.

## Layer-by-Layer Migration Matrix

| Layer | Component | Flow Replacement | Predecessor | Verified Status |
|---|---|---|---|---|
| **Layer 1** | Frontend, static checker & FlowB compiler | `compiler/flowc.flow` (`frontend.flow`, `checker.flow`, `compiler.flow`, `driver.flow`) | Rust `flow build` | **Verified self-hosted** — Stage 0 → 1 → 2 → 3 fixed point (`stage1 == stage2 == stage3`, byte-for-byte identical) |
| **Layer 2** | Native x86-64 code generator, ELF64 linker & Linux syscalls | `compiler/native_x64.flow` & `compiler/flowc_native.flow` | Rust `flow native linux-x64` | **Verified in Stages 1 & 2A** — emits standalone, byte-for-byte reproducible static PIE Linux x86-64 ELF64 binaries with direct Linux syscalls (`openat`, `read`, `write`, `close`, `exit`), `argc`/`argv`, `.bss`, and zero libc/Rust runtime (`tools/flow_check_native.flow` verified in empty `PATH`) |
| **Layer 3** | Package manifest & lockfile solver/verifier | `tools/flowpkg.flow` | Rust `flowpkg` | **Verified in Stage 1** — byte-for-byte `FlowLock 1` parity with Rust `flowpkg` across `=` and `^` (including zero-major rules), cycle/conflict rejection, and lockfile verification |
| **Layer 4** | Bytecode verifier & virtual machine | `runtime/flowvm.flow` | Rust `flowvm` | **Verified in Stage 2A** — pure-Flow FlowB v1/v2 decoder, structural verifier, and deterministic stack VM with byte-identical stdout vs. Rust `flowvm`; self-compiles via `compiler/flowc.flow` into a byte-identical `flowvm.flowb` |
| **Layer 5** | Reproducible SDK packaging, installation & clean-machine verification | `tools/flowsdk.flow` + `sdk/build-sdk.sh` + `sdk/clean-install-test.sh` + `sdk/install.sh` + `sdk/verify.sh` | `sdk/package.py` + `sdk/clean_install_test.py` + `sdk/verify.py` | **Verified in Stage 2B** — pure-Flow SHA-256/CRC-32, canonical `SHA256SUMS`, `SOURCE_DATE_EPOCH`-normalized PKZIP generation, reproducible SDK ZIP builds, and clean-machine install/verify/uninstall all pass in a stripped `PATH` with **zero Rust, Cargo, Python, Node.js, or `zip` CLI** |

## What Is Verified Toolchain-Free Today

With **zero Rust, Cargo, Python, Node.js, or `zip` CLI** on `PATH`:
- **Install & self-verify the distributed SDK:** `sh sdk/install.sh`, `sh sdk/verify.sh`, and `sh sdk/clean-install-test.sh`.
- **Package & verify reproducible SDK ZIP archives:** `sh sdk/build-sdk.sh --verify` (backed by `tools/flowsdk.flow`).
- **Compile, verify, and execute Flow programs:** self-hosted bytecode compilation (`compiler/flowc.flow`), pure-Flow FlowB verification & execution (`runtime/flowvm.flow`), Flow-written dependency resolution (`tools/flowpkg.flow`), and standalone syscall-capable Linux x86-64 ELF64 native binaries (`compiler/flowc_native.flow`, `tools/flow_check_native.flow`).

## Rebuilding the Toolchain From Source (zero Rust)

`bootstrap/linux-x86_64/flowc_native` is the deterministic native Linux x86-64 self-hosting fixed point of `compiler/flowc_native.flow` (171,178 bytes, checksum in `bootstrap/SHA256SUMS`). Starting from that seed, `sh scripts/build-and-test.sh` recompiles `compiler/flowc_native.flow` twice, asserts the byte-identical fixed point, builds native `flowc`, `flowvm`, `flowpkg`, `flowsdk`, and `flowtest`, runs the example fixtures, builds and tests the C99 embeddable runtime, and checks the pure-Flow WebAssembly emitter. The seed itself was originally produced once through the archived Rust bootstrap in FlowDev; nothing in this repository needs Rust or Cargo.

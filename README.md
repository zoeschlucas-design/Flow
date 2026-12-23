# Flow

**One language. Unlimited possibilities.**

Flow is an independent programming language designed to read like structured English. It is released under the MIT License, Copyright (c) 2026 Lucas John Zoesch.

```flow
Say "Welcome to Flow!"
Set account balance to 100
Increase account balance by ten
Say "Your balance is " followed by account balance
```

## Progress

**Overall progress** · 49 of 50 checkpoints · 98%

🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩⬜

| Area | Progress | Checkpoints |
|---|---|---|
| Core language and compiler | 🟩🟩🟩🟩🟩 | 5/5 |
| VS Code and developer tools | 🟩🟩🟩🟩🟩 | 5/5 |
| SDK and installers | 🟩🟩🟩🟩⬜ | 4/5 |
| Portable bytecode and FlowVM | 🟩🟩🟩🟩🟩 | 5/5 |
| Data structures and modules | 🟩🟩🟩🟩🟩 | 5/5 |
| Packages and standard libraries | 🟩🟩🟩🟩🟩 | 5/5 |
| Native machine-code compilation | 🟩🟩🟩🟩🟩 | 5/5 |
| Additional compilation targets | 🟩🟩🟩🟩🟩 | 5/5 |
| Advanced programming capabilities | 🟩🟩🟩🟩🟩 | 5/5 |
| Self-hosting | 🟩🟩🟩🟩🟩 | 5/5 |

Scores come from the [capability matrix](FLOW_CAPABILITIES.md). The one open SDK checkpoint is public OS code-signing certificates. These scores measure coverage of selected outcomes, not a release date.

## Independent: zero Rust, zero Cargo

This repository contains no Rust or Cargo sources. Everything needed to rebuild Flow from source is here:

- **Self-hosted toolchain written in Flow:** compiler (`compiler/flowc.flow`), bytecode VM (`runtime/flowvm.flow`), package manager (`tools/flowpkg.flow`), SDK builder (`tools/flowsdk.flow`), and test comparator (`tools/flowtest.flow`).
- **Native bootstrap seed:** `bootstrap/linux-x86_64/flowc_native` is the byte-identical self-hosting fixed point of the native Linux x86-64 compiler (`compiler/flowc_native.flow`, 171,178 bytes). From it, the whole toolchain rebuilds as standalone Linux x86-64 binaries with an empty `PATH`.
- **Native emitters written in Flow:** Linux x86-64 ELF64 (`compiler/native_x64.flow`), Windows x86-64 PE32+ `.exe` (`compiler/native_win64.flow`), and WebAssembly (`compiler/wasm_emitter.flow`).
- **Zero-dependency C99 embeddable runtime:** `runtime/c_embed/` with the C ABI in `include/flow_runtime.h`, used by the iOS (`mobile/ios/`), Android (`mobile/android/`), and desktop framebuffer (`bindings/desktop/`) integrations. It includes JSON, capability-gated HTTP/1.1, threads and channels, and FFI.
- **Standard library and web runtime:** `stdlib/` packages (`math`, `strings`, `json`, `crypto`, `http`, `fs`, `time`) and the browser runtime in `web/`.
- **Editor support:** the VS Code extension in `editors/vscode/`.

The original Rust bootstrap is archived for history and recovery in [zoeschlucas-design/FlowDev](https://github.com/zoeschlucas-design/FlowDev) under the tags `bootstrap-rust-v1.0.0` and `bootstrap-rust-v2.0.0`. It is not needed to build or use this repository.

## Quickstart

On Linux x86-64, with a POSIX shell, `awk`, core utilities, and a C99 compiler (`cc`). Node.js is optional and is used only for the browser-runtime check.

```sh
git clone https://github.com/zoeschlucas-design/Flow.git
cd Flow
sh scripts/build-and-test.sh
```

Or run `make`. The script:

1. Recompiles `compiler/flowc_native.flow` with the seed and again with the result, and checks that the seed, stage 1, and stage 2 are byte-identical.
2. Builds native `flowc`, `flowvm`, `flowpkg`, `flowsdk`, and `flowtest` into `build/bin/`.
3. Runs every example that has a fixture in `tests/fixtures/` and checks the output byte for byte. It also checks that `compiler/flowc.flow` compiles to a 173,729-byte `flowc.flowb` and `runtime/flowvm.flow` to a 122,031-byte `flowvm.flowb`.
4. Builds and tests the C99 embeddable runtime (`runtime/c_embed/test_c_runtime.sh`) with `rustc` and `cargo` removed from `PATH`.
5. Compiles `examples/web_counter.flow` and `examples/web_pong.flow` to WebAssembly with the pure-Flow emitter and runs them in `web/flow-web-runtime.js` when Node.js is available.

## Documentation

- **[Flow Textbook & Learning Course](docs/course/README.md)** — start here if you are new to Flow
- [Language specification](FLOW_SPEC.md) · [Vision](FLOW_VISION.md) · [Authorship](AUTHORSHIP.md)
- [Independence](docs/INDEPENDENCE.md) · [Self-hosting](docs/SELF_HOSTING.md) · [Native compilation](docs/NATIVE.md) · [FlowB bytecode](docs/FLOWB.md)
- [Packages](docs/PACKAGES.md) · [Standard library and registry](docs/STDLIB_AND_REGISTRY.md) · [Networking and concurrency](docs/NET_AND_CONCURRENCY.md)
- [WebAssembly](docs/WASM.md) · [GUI, web, and games](docs/GUI_WEB_AND_GAMES.md) · [Mobile SDK](docs/MOBILE_SDK.md)

## License

[MIT](LICENSE) · Copyright (c) 2026 Lucas John Zoesch

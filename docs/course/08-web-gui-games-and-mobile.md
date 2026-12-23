# Chapter 8 · Web, GUI, Games, and Mobile

Flow programs can describe web pages, canvas drawings, desktop graphics, and mobile screens. This chapter shows how Flow talks to each of those worlds.

**Runnable files for this chapter**

- [`examples/ch08_web_counter.flow`](examples/ch08_web_counter.flow)
- [`examples/ch08_web_pong.flow`](examples/ch08_web_pong.flow)
- [`examples/ch08_canvas_bars.flow`](examples/ch08_canvas_bars.flow)

---

## 8.1 The idea: Flow prints drawing commands

A Flow web program doesn't call browser functions directly. It **prints JSON lines**, one command per line. The browser runtime `web/flow-web-runtime.js` reads each line and performs it: create an element, draw a rectangle, change text.

Commands the runtime understands include `dom.create`, `dom.text`, `dom.attr`, `dom.on`, `canvas.clear`, `canvas.rect`, `canvas.line`, `canvas.circle`, `canvas.text`, and `loop.raf`.

## 8.2 A web counter

```flow
Say "{\"op\":\"dom.create\",\"id\":\"counter-card\",\"tag\":\"section\",\"parent\":\"app\"}"
```

Inside a Flow string, `\"` is a literal double quote, so the printed line is real JSON.

```sh
sh docs/course/run-example.sh docs/course/examples/ch08_web_counter.flow
```

Output (first lines):

```text
{"op":"dom.create","id":"counter-card","tag":"section","parent":"app"}
{"op":"dom.create","id":"counter-title","tag":"h2","parent":"counter-card","text":"Flow Web Counter"}
{"op":"dom.create","id":"counter-value","tag":"p","parent":"counter-card","text":"Count: 0"}
```

The program creates a card, a title, a value, and a button, connects the button's click to `increment`, then prints three updates: `Count: 1`, `Count: 2`, `Count: 3`.

## 8.3 A canvas bar chart

[`examples/ch08_canvas_bars.flow`](examples/ch08_canvas_bars.flow) creates a canvas, clears it, and draws one bar per item in a list:

```flow
Set values to list of whole number (3, 7, 5, 9, 6)
Set i to 1
While i is at most length of values
    Set height to item i of values multiplied by 15
    Set x to 20 plus (i minus 1) multiplied by 60
    Set y to 170 minus height
    Say "{\"op\":\"canvas.rect\",\"id\":\"chart\",\"x\":" followed by x followed by ",\"y\":" followed by y followed by ",\"w\":40,\"h\":" followed by height followed by ",\"color\":\"#38bdf8\"}"
    Increase i by 1
End while
```

Output (middle lines):

```text
{"op":"canvas.rect","id":"chart","x":20,"y":125,"w":40,"h":45,"color":"#38bdf8"}
{"op":"canvas.rect","id":"chart","x":80,"y":65,"w":40,"h":105,"color":"#38bdf8"}
```

Canvas `y` grows downward, so a taller bar starts higher: `y = 170 - height`.

## 8.4 Browser Pong

[`examples/ch08_web_pong.flow`](examples/ch08_web_pong.flow) simulates four frames of Pong. Each frame clears the canvas, draws the center line, both paddles, the ball, and a score label. It ends with a `loop.raf` command asking the browser to animate.

```sh
sh docs/course/run-example.sh docs/course/examples/ch08_web_pong.flow
```

## 8.5 Compiling to WebAssembly

WebAssembly (Wasm) is a binary format browsers run quickly. The pure-Flow emitter is `compiler/flowc_wasm.flow`. The build script compiles it to `build/flowc_wasm.flowb` and runs it on `build/bin/flowvm`.

The emitter input is the mode `wasm`, the collections flag, the source line count, and the source. Its output is hex between `WASM_HEX_BEGIN` and `WASM_HEX_END`.

Verified results:

| Program | Wasm module | Browser runtime |
|---|---|---|
| `ch08_web_counter.flow` | 2,181 bytes | ran, 8 commands |
| `ch08_web_pong.flow` | 5,161 bytes | ran, 27 commands |
| `ch08_canvas_bars.flow` | 3,102 bytes | ran, 8 commands (lists + `While` in Wasm) |
| `examples/web_functions_text_lists.flow` | 7,863 bytes | ran, text lists + `Append` + `For each` + user functions/procedures + recursion |

To see a module in a browser, open `web/index.html` and use **Load Flow .wasm**, or use the buttons for the built-in demos. Serve the folder over a local web server if your browser blocks local module scripts.

## 8.6 Desktop GUI and 2D games

`bindings/desktop/flow_gfx.h` and `flow_gfx.c` build `libflow_gfx`, a C library with a software framebuffer:

```sh
cc -shared -fPIC -O2 bindings/desktop/flow_gfx.c -o libflow_gfx.so
```

It offers `flow_gfx_create`, `flow_gfx_clear`, `flow_gfx_fill_rect`, `flow_gfx_draw_line`, `flow_gfx_fill_circle`, `flow_gfx_poll_key`, `flow_gfx_tick`, and `flow_gfx_save_ppm`, among others. Colors are packed `0xRRGGBBAA`.

> **Status:** `examples/gui_dashboard_frame.flow` and `examples/game_pong_sim.flow` use `Extern` and `Call` FFI syntax, which the native compiler does not accept (`FLOW_ERR:1001`). A C host program can call `libflow_gfx` directly; the C99 runtime test suite compiles it and draws a frame.

## 8.7 Mobile: iOS and Android

Mobile apps embed Flow through the zero-Rust C99 library `libflow` and the C ABI in `include/flow_runtime.h`:

- `flow_runtime_create` / `flow_runtime_destroy`
- `flow_runtime_eval_source` runs Flow source and captures its output
- `flow_runtime_compile_bytecode` and `flow_runtime_run_bytecode`
- `flow_runtime_last_error`

| Platform | Pieces | Build |
|---|---|---|
| iOS | SwiftPM package `mobile/ios/FlowKit` with `FlowEngine.swift` and a SwiftUI demo | `bash mobile/ios/build-xcframework.sh` on macOS with Xcode |
| Android | `mobile/android/flow-android` with `FlowEngine.kt` and JNI glue `flow_jni.c` | `bash mobile/android/build-android-libs.sh` with `ANDROID_NDK_HOME` set |

> **Limitation:** the embedded C99 source interpreter handles a smaller subset than `flowc`. In testing, it ran `examples/hello.flow` but rejected programs with `Increase`, `Repeat`, or `Define`. Run richer programs by compiling them with `flowc` first, and check behavior on the device.

---

## Exercises

1. Change the web counter so it prints `Count:` updates up to 5.
2. In the bar chart, add a sixth value and keep the bars inside the canvas.
3. Make the bar chart draw red bars (`#f43f5e`).
4. List three `flow_gfx` functions and what they draw or do.

Solutions are in [Chapter 10](10-capstone-projects-and-solutions.md).

**Previous:** [Chapter 7](07-networking-json-and-concurrency.md) · **Next:** [Chapter 9 · Native Compilation and Self-Hosting](09-native-compilation-and-self-hosting.md)

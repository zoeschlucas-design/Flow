# Chapter 7 · Networking, JSON, and Concurrency

JSON is the common language of web APIs. HTTP carries it between programs. Concurrency lets work happen at the same time. This chapter shows what you can do **in Flow source today** with the pure-Flow standard library, and where networking and threads live in this repository.

**Runnable files for this chapter**

- [`examples/ch07_json.flow`](examples/ch07_json.flow)
- [`examples/ch07_http_messages.flow`](examples/ch07_http_messages.flow)

---

## 7.1 What the docs describe, and what runs today

[`docs/NET_AND_CONCURRENCY.md`](../NET_AND_CONCURRENCY.md) describes built-in statements such as `parse json`, `format json`, `json field ... of ...`, `http get`, `http post`, `new channel`, `Send ... to channel`, `receive from channel`, `spawn task`, and `join task`, plus capability flags `--net` and `--concurrency`.

> **Status in this repository:** all of these statements—`parse json`, `format json`, `json field ... of ...`, `http get`, `http post`, `http listen`/`http respond`, `new channel`, `Send ... to channel`, `receive from channel`, `spawn task`, and `join task`—now compile and run natively in `build/bin/flowc` + `build/bin/flowvm`! Run `examples/json_demo.flow`, `examples/http_echo.flow`, and `examples/concurrency_channels.flow` with `docs/course/run-example.sh`.

You have three ways to work with JSON, HTTP, and concurrency:

| Need | Works today |
|---|---|
| Native JSON, HTTP client/server, channels & tasks | Built into `flowc` + `flowvm` (`examples/json_demo.flow`, `examples/http_echo.flow`, `examples/concurrency_channels.flow`) |
| Pure-Flow JSON building/validation & HTTP formatting | `stdlib/json` and `stdlib/http` |
| Embedded host apps (C, Swift, Kotlin) | C99 runtime `runtime/c_embed/` host API (`flow_runtime_ext.h`) |

## 7.2 JSON values

JSON has six kinds of values: objects `{"a": 1}`, arrays `[1, 2]`, strings `"hi"`, numbers `42`, booleans `true`/`false`, and `null`.

The `json` package builds them as text:

| Function | Result |
|---|---|
| `quote str with (s)` | `s` escaped and wrapped in quotes |
| `encode int with (n)` | the number as text |
| `encode flag with (b)` | `true` or `false` |
| `encode null` | `null` |
| `encode array with (items)` | `[...]` from a list of JSON values |
| `encode pair with (k, raw val)` | `"k":value` |
| `encode object with (pairs)` | `{...}` from a list of pairs |
| `valid json with (s)` | `true` if `s` is valid JSON |

## 7.3 Building and checking JSON

The example builds an object, validates it, looks up fields with a small helper written in Flow, and rejects broken JSON.

```sh
sh docs/course/run-example.sh docs/course/examples/ch07_json.flow
```

Output:

```text
Built: {"user":"Lucas","score":95,"tags":["flow","json"]}
Valid: true
user = "Lucas"
score = 95
missing = []
Broken JSON valid: false
```

The lookup helper `lookup field` searches for `"key":` and reads until the next comma or closing brace. It uses `slice str` and `ascii char` from `stdlib/strings`. (The word `text` is reserved, so the helper isn't named `json text field`.)

## 7.4 HTTP messages are text

An HTTP request starts with a line like `GET /api/status HTTP/1.1`, followed by headers such as `Host: example.com`. The `http` package helps with the pieces around it.

```sh
sh docs/course/run-example.sh docs/course/examples/ch07_http_messages.flow
```

Output:

```text
200 OK
404 Not Found
500 Internal Server Error
Request:
GET /api/status?user=Lucas HTTP/1.1
Host: example.com
Content-Length: 0
Connection: close
city = Kansas City
units = metric
Encoded search = flow%20language%20%26%20tools
```

- `status phrase` turns a status code into its standard reason phrase.
- `query lookup` reads one value from a query string and decodes `%20` to a space.
- `url encode` makes text safe to put in a URL.

> Real HTTP separates lines with carriage return + newline (`\r\n`). The current native `flowvm` prints `\r` and `\n` inside text as `?`, so this example prints each header with its own `Say`.

## 7.5 Networking and threads from the C99 runtime

The zero-Rust C99 runtime in `runtime/c_embed/` gives **host programs** (C, Swift, Kotlin) JSON, HTTP, and concurrency functions. They are declared in `runtime/c_embed/flow_runtime_ext.h`:

| Area | Functions |
|---|---|
| Capabilities | `flow_runtime_set_capability` with `FLOW_CAP_NET`, `FLOW_CAP_CONCURRENCY`, `FLOW_CAP_FFI` (all off by default) |
| JSON | `flow_json_parse`, `flow_json_stringify`, `flow_json_validate`, `flow_json_free` |
| HTTP client | `flow_http_get`, `flow_http_post` (need `FLOW_CAP_NET`) |
| HTTP server | `flow_http_server_bind`, `flow_http_server_serve_once`, `flow_http_server_close` |
| Channels | `flow_channel_create`, `flow_channel_send`, `flow_channel_recv`, `flow_channel_close` |
| Tasks | `flow_task_spawn`, `flow_task_join` (need `FLOW_CAP_CONCURRENCY`) |

**Capabilities** are a safety idea: a program can't reach the network or start threads unless the host explicitly allows it.

Check the runtime:

```sh
bash runtime/c_embed/test_c_runtime.sh
```

It builds `libflow` and runs 10 checks, including JSON validation, an HTTP server on the loopback address, and channels between threads.

---

## Exercises

1. Build the JSON object `{"city":"Osawatomie","population":4300}` with the `json` package and print it.
2. Build a JSON array of the numbers 1, 2, and 3. Hint: `encode int`.
3. Use `valid json` on `[1, 2, 3]` and on `[1, 2,`.
4. Encode `"Luka Z & friends"` for a URL.
5. Look up `units` in `"units=imperial&days=3"`.

Solutions are in [Chapter 10](10-capstone-projects-and-solutions.md).

**Previous:** [Chapter 6](06-modules-stdlib-and-packages.md) · **Next:** [Chapter 8 · Web, GUI, Games, and Mobile](08-web-gui-games-and-mobile.md)

# Chapter 8 Solutions · Web, GUI, Games, and Mobile

Exercises from [Chapter 8](../08-web-gui-games-and-mobile.md). Try each one yourself before looking!

---

## Exercise 1

> Change the web counter so it prints `Count:` updates up to 5.

**File:** [`examples/solutions/ch08_ex1.flow`](../examples/solutions/ch08_ex1.flow)

```flow
# Flow Web App Example — Interactive Counter UI
# Emits JSON-lines commands consumed by web/flow-web-runtime.js.
# Runs via: flow run examples/web_counter.flow
# Or compiles to Wasm via: flow wasm examples/web_counter.flow -o web_counter.wasm

Say "{\"op\":\"dom.create\",\"id\":\"counter-card\",\"tag\":\"section\",\"parent\":\"app\"}"
Say "{\"op\":\"dom.create\",\"id\":\"counter-title\",\"tag\":\"h2\",\"parent\":\"counter-card\",\"text\":\"Flow Web Counter\"}"
Say "{\"op\":\"dom.create\",\"id\":\"counter-value\",\"tag\":\"p\",\"parent\":\"counter-card\",\"text\":\"Count: 0\"}"
Say "{\"op\":\"dom.create\",\"id\":\"counter-inc\",\"tag\":\"button\",\"parent\":\"counter-card\",\"text\":\"Increment\"}"
Say "{\"op\":\"dom.on\",\"id\":\"counter-inc\",\"event\":\"click\",\"action\":\"increment\"}"

Set count to 0
Repeat 5 times
    Add 1 to count
    Say "{\"op\":\"dom.text\",\"id\":\"counter-value\",\"text\":\"Count: " followed by count followed by "\"}"
End repeat
```

Output:

```text
{"op":"dom.create","id":"counter-card","tag":"section","parent":"app"}
{"op":"dom.create","id":"counter-title","tag":"h2","parent":"counter-card","text":"Flow Web Counter"}
{"op":"dom.create","id":"counter-value","tag":"p","parent":"counter-card","text":"Count: 0"}
{"op":"dom.create","id":"counter-inc","tag":"button","parent":"counter-card","text":"Increment"}
{"op":"dom.on","id":"counter-inc","event":"click","action":"increment"}
{"op":"dom.text","id":"counter-value","text":"Count: 1"}
{"op":"dom.text","id":"counter-value","text":"Count: 2"}
{"op":"dom.text","id":"counter-value","text":"Count: 3"}
{"op":"dom.text","id":"counter-value","text":"Count: 4"}
{"op":"dom.text","id":"counter-value","text":"Count: 5"}
```

---

## Exercise 2

> In the bar chart, add a sixth value and keep the bars inside the canvas.

**File:** [`examples/solutions/ch08_ex2.flow`](../examples/solutions/ch08_ex2.flow)

The bars start at x = 10 and are spaced 50 apart, so the sixth bar ends at x = 300, inside the 320-wide canvas.

```flow
# Flow Web Canvas Example — a bar chart drawn with JSON-lines canvas commands
# The browser runtime web/flow-web-runtime.js turns each line into a Canvas2D drawing.

Say "{\"op\":\"dom.create\",\"id\":\"chart\",\"tag\":\"canvas\",\"parent\":\"app\",\"attrs\":{\"width\":320,\"height\":180}}"
Say "{\"op\":\"canvas.clear\",\"id\":\"chart\",\"color\":\"#090d16\"}"

Set values to list of whole number (3, 7, 5, 9, 6, 2)
Set i to 1
While i is at most length of values
    Set height to item i of values multiplied by 15
    Set x to 10 plus (i minus 1) multiplied by 50
    Set y to 170 minus height
    Say "{\"op\":\"canvas.rect\",\"id\":\"chart\",\"x\":" followed by x followed by ",\"y\":" followed by y followed by ",\"w\":40,\"h\":" followed by height followed by ",\"color\":\"#38bdf8\"}"
    Increase i by 1
End while
Say "{\"op\":\"canvas.text\",\"id\":\"chart\",\"x\":16,\"y\":22,\"text\":\"Scores\",\"color\":\"#e2e8f0\",\"font\":\"14px monospace\"}"
```

Output:

```text
{"op":"dom.create","id":"chart","tag":"canvas","parent":"app","attrs":{"width":320,"height":180}}
{"op":"canvas.clear","id":"chart","color":"#090d16"}
{"op":"canvas.rect","id":"chart","x":10,"y":125,"w":40,"h":45,"color":"#38bdf8"}
{"op":"canvas.rect","id":"chart","x":60,"y":65,"w":40,"h":105,"color":"#38bdf8"}
{"op":"canvas.rect","id":"chart","x":110,"y":95,"w":40,"h":75,"color":"#38bdf8"}
{"op":"canvas.rect","id":"chart","x":160,"y":35,"w":40,"h":135,"color":"#38bdf8"}
{"op":"canvas.rect","id":"chart","x":210,"y":80,"w":40,"h":90,"color":"#38bdf8"}
{"op":"canvas.rect","id":"chart","x":260,"y":140,"w":40,"h":30,"color":"#38bdf8"}
{"op":"canvas.text","id":"chart","x":16,"y":22,"text":"Scores","color":"#e2e8f0","font":"14px monospace"}
```

---

## Exercise 3

> Make the bar chart draw red bars (`#f43f5e`).

**File:** [`examples/solutions/ch08_ex3.flow`](../examples/solutions/ch08_ex3.flow)

```flow
# Flow Web Canvas Example — a bar chart drawn with JSON-lines canvas commands
# The browser runtime web/flow-web-runtime.js turns each line into a Canvas2D drawing.

Say "{\"op\":\"dom.create\",\"id\":\"chart\",\"tag\":\"canvas\",\"parent\":\"app\",\"attrs\":{\"width\":320,\"height\":180}}"
Say "{\"op\":\"canvas.clear\",\"id\":\"chart\",\"color\":\"#090d16\"}"

Set values to list of whole number (3, 7, 5, 9, 6)
Set i to 1
While i is at most length of values
    Set height to item i of values multiplied by 15
    Set x to 20 plus (i minus 1) multiplied by 60
    Set y to 170 minus height
    Say "{\"op\":\"canvas.rect\",\"id\":\"chart\",\"x\":" followed by x followed by ",\"y\":" followed by y followed by ",\"w\":40,\"h\":" followed by height followed by ",\"color\":\"#f43f5e\"}"
    Increase i by 1
End while
Say "{\"op\":\"canvas.text\",\"id\":\"chart\",\"x\":16,\"y\":22,\"text\":\"Scores\",\"color\":\"#e2e8f0\",\"font\":\"14px monospace\"}"
```

Output:

```text
{"op":"dom.create","id":"chart","tag":"canvas","parent":"app","attrs":{"width":320,"height":180}}
{"op":"canvas.clear","id":"chart","color":"#090d16"}
{"op":"canvas.rect","id":"chart","x":20,"y":125,"w":40,"h":45,"color":"#f43f5e"}
{"op":"canvas.rect","id":"chart","x":80,"y":65,"w":40,"h":105,"color":"#f43f5e"}
{"op":"canvas.rect","id":"chart","x":140,"y":95,"w":40,"h":75,"color":"#f43f5e"}
{"op":"canvas.rect","id":"chart","x":200,"y":35,"w":40,"h":135,"color":"#f43f5e"}
{"op":"canvas.rect","id":"chart","x":260,"y":80,"w":40,"h":90,"color":"#f43f5e"}
{"op":"canvas.text","id":"chart","x":16,"y":22,"text":"Scores","color":"#e2e8f0","font":"14px monospace"}
```

---

## Exercise 4

> List three `flow_gfx` functions and what they draw or do.

- `flow_gfx_create(width, height)` creates a drawing surface.
- `flow_gfx_fill_rect(...)` fills a rectangle with a color.
- `flow_gfx_fill_circle(...)` fills a circle with a color.

(Other good answers: `flow_gfx_clear`, `flow_gfx_draw_line`, `flow_gfx_save_ppm`.)

---

[Back to Chapter 10](../10-capstone-projects-and-solutions.md)

# Chapter 5 · Collections and Custom Types

A **collection** holds many values under one name. This chapter teaches **lists**, which the native Flow compiler supports, and shows how to inspect text byte by byte. It also explains the custom types described in the design documents and exactly where they stand today.

**Runnable files for this chapter**

- [`examples/ch05_lists.flow`](examples/ch05_lists.flow)
- [`examples/ch05_text_bytes.flow`](examples/ch05_text_bytes.flow)

---

## 5.1 Lists

A list stores values of one type, in order.

```flow
Set names to list of text ("Ada", "Jo")
Append "Lee" to names
Say length of names
Say item 3 of names
```

- `list of text (...)` creates a list. Other element types: `whole number`, `decimal`, `boolean`, `nothing`.
- `Append value to names` adds an item at the end.
- `length of names` gives the number of items.
- `item 1 of names` is the **first** item. Flow counts from 1.
- Asking for an item outside the list stops the program with a list index error.

Lists belong to the **collections profile**. The course runner turns it on by default.

## 5.2 Lists are copied, not shared

```flow
Set names to list of text ("Ada", "Jo")
Set original names to names
Append "Lee" to names
```

After this, `names` has 3 items and `original names` still has 2. Changing one list never changes the other.

## 5.3 Working with lists

```flow
# Lists: create, copy, append, index, and length
Set names to list of text ("Ada", "Jo")
Set original names to names
Append "Lee" to names
Say "Names now: " followed by length of names
Say "Original copy: " followed by length of original names
Say "Third name: " followed by item 3 of names

# Walk through a list with an index (Flow counts from 1)
Set scores to list of whole number (88, 92, 79, 95)
Set total to 0
Set best to item 1 of scores
Set i to 1
While i is at most length of scores
    Add item i of scores to total
    If item i of scores is greater than best
        Set best to item i of scores
    End if
    Increase i by 1
End while
Say "Total score: " followed by total
Say "Best score: " followed by best
Say "Average score: " followed by (total divided by length of scores)

# An empty list has a type but no items yet
Set todo to list of text ()
Say "Todo items: " followed by length of todo
Append "Write Flow code" to todo
Say "Todo items: " followed by length of todo
```

Output:

```text
Names now: 3
Original copy: 2
Third name: Lee
Total score: 354
Best score: 95
Average score: 88.5
Todo items: 0
Todo items: 1
```

The `While` loop is the standard way to visit every item: start `i` at 1 and keep going while `i is at most length of scores`.

### List limits in the native compiler today

- You can't print a whole list with `Say`. Print items or the length instead.
- Lists can't be passed to functions as parameters, and functions can't return lists. Keep list processing at the top level, or pass single items into functions.
- Nested lists (lists of lists) are rejected.

## 5.4 Inspecting text byte by byte

With the collections profile, text supports two operations:

- `length of word` — the number of UTF-8 bytes.
- `byte 1 of word` — the byte value at a 1-based position (0 to 255).

```flow
# Inspecting text with length of and byte N of
Set word to "Flow"
Say "Bytes in word: " followed by length of word
Say "First byte: " followed by byte 1 of word

# Count vowels by checking each byte
Set phrase to "Learning Flow is fun"
Set vowels to 0
Set i to 1
While i is at most length of phrase
    Set b to byte i of phrase
    If b is 97 or b is 101 or b is 105 or b is 111 or b is 117
        Increase vowels by 1
    End if
    Increase i by 1
End while
Say "Lowercase vowels: " followed by vowels

# Build reversed text byte by byte
Set reversed to ""
Set j to length of word
While j is at least 1
    Set reversed to reversed followed by result of ascii char with (byte j of word)
    Decrease j by 1
End while
Say "Reversed: " followed by reversed

Define ascii char with b as whole number returning text
    If b is 70
        Return "F"
    End if
    If b is 108
        Return "l"
    End if
    If b is 111
        Return "o"
    End if
    If b is 119
        Return "w"
    End if
    Return "?"
End definition
```

Output:

```text
Bytes in word: 4
First byte: 70
Lowercase vowels: 6
Reversed: wolF
```

Byte values follow ASCII: `F` is 70, `a` is 97, `e` is 101, and so on. The standard library's `strings` package has a full `ascii char` that handles every byte (Chapter 6).

## 5.5 Custom types: records, choices, and maps

The design documents ([`docs/TYPES_AND_ERRORS.md`](../TYPES_AND_ERRORS.md)) describe richer data types:

| Feature | Designed syntax (from the docs) |
|---|---|
| Records | `Define record Point` ... `End record`, `new Point (x is 3, y is 4)`, `field x of p` |
| Choices | `Define choice Status` ... `End choice`, `choice Status of Active` |
| Match | `Match state` / `When Active` / `Otherwise` / `End match` |
| Maps | `map of text to whole number ("Ada" to 10)`, `entry "Ada" of scores` |
| Errors | `Try` ... `On error as err` ... `End try`, `Fail with code ... and message ...` |

> **Status in this repository:** the native compiler (`compiler/flowc.flow`) and native VM (`runtime/flowvm.flow`) do **not** implement these forms. Compiling them fails, for example with `FLOW_ERR:1002`. They were part of the earlier development toolchain archived in FlowDev. This course does not present them as runnable, and none of its verified examples use them.

Until they arrive, you can model structured data with what works today:

- **A record** → one variable per field (`Set point x to 3`, `Set point y to 4`), or parallel lists where item `i` of each list belongs together.
- **A choice** → a text or whole-number variable checked with `If` / `Otherwise if`.
- **A map** → two parallel lists, one of keys and one of values, searched with a loop.
- **Errors** → functions that return a status value, checked by the caller with `If`.

The capstone expense tracker in Chapter 10 uses parallel lists this way.

**Try it yourself**

```sh
sh docs/course/run-example.sh docs/course/examples/ch05_lists.flow
sh docs/course/run-example.sh docs/course/examples/ch05_text_bytes.flow
```

---

## Exercises

1. Make a list of text with three favorite foods. Append a fourth and print the length and the fourth item.
2. Given `list of whole number (5, 3, 9, 1)`, find and print the smallest item.
3. Count how many times the letter `l` (byte 108) appears in `"hello little llama"`.
4. Build a lookup with two parallel lists: `list of text ("red", "green", "blue")` and `list of whole number (1, 2, 3)`. Print the number for `"green"`.

Solutions are in [Chapter 10](10-capstone-projects-and-solutions.md).

**Previous:** [Chapter 4](04-functions-and-recursion.md) · **Next:** [Chapter 6 · Modules, Standard Library, and Packages](06-modules-stdlib-and-packages.md)

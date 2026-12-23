# Flow Cheat Sheet

A one-page reference for the Flow syntax that the native compiler in this repository runs today. Run any file with:

```sh
sh docs/course/run-example.sh path/to/program.flow [input.txt]
```

## Output and variables

```flow
Say "Hello"                      # also Print, Display, Show
Set score to 10                  # also Let score be 10
Set price as a decimal to 2.5
Increase score by 5              # also Add 5 to score
Decrease score by 1              # also Subtract 1 from score
Multiply score by 2
# comment to end of line
```

## Types

| Type | Example |
|---|---|
| Whole number | `42`, `twenty five` |
| Decimal | `19.99` (max six decimals) |
| Text | `"hi"` |
| Boolean | `true`, `false` |
| Nothing | `nothing` |
| List | `list of text ("a", "b")` |

## Expressions

```flow
2 plus 3          7 minus 2        4 times 5        9 divided by 2
"Hi " followed by name
not ready         a and b          a or b
```

Comparisons: `is`, `is not`, `is greater than`, `is less than`, `is at least`, `is at most`.

## Decisions

```flow
If score is at least 90
    Say "A"
Otherwise if score is at least 80
    Say "B"
Otherwise
    Say "Keep going"
End if
```

## Loops

```flow
Repeat 3 times
    Say "again"
End repeat

While score is below 20
    Increase score by 1
    If score is 15
        Skip to next
    End if
    If score is 18
        Stop repeating
    End if
End while
```

## Functions

```flow
Define greet with person as text
    Say "Hello, " followed by person
End definition

Define double with n as whole number returning whole number
    Return n times 2
End definition

Run greet with "Lucas"
Say result of double with (21)
```

## Input

```flow
Ask "Name?" and save the answer as name
Ask "Age?" and save the answer as age as a whole number
```

## Lists and text bytes (collections profile)

```flow
Set xs to list of whole number (4, 8)
Append 15 to xs
Say length of xs
Say item 1 of xs
Say length of "Flow"
Say byte 1 of "Flow"
```

## Not supported by the native compiler yet

`Define record`, `Define choice`, `Match`, maps, `Try` / `On error` / `Fail`, `For each`, `Use` / `Export` / `alias's name`, `parse json` / `format json` / `json field`, `http get` / `http post`, channels and `spawn task`, `Extern` / `Call`.

Use lists, parallel lists, `If` chains, and the pure-Flow `stdlib/` packages (copied in without `Export` lines) instead.

## Watch out for reserved words in names

Words such as `text`, `whole`, `decimal`, `answer`, `at`, `to`, and number words can't be part of a variable or function name.

[Back to the course](README.md)

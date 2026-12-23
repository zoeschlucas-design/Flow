# Chapter 5 Solutions · Collections and Custom Types

Exercises from [Chapter 5](../05-collections-and-custom-types.md). Try each one yourself before looking!

---

## Exercise 1

> Make a list of text with three favorite foods. Append a fourth and print the length and the fourth item.

**File:** [`examples/solutions/ch05_ex1.flow`](../examples/solutions/ch05_ex1.flow)

```flow
Set foods to list of text ("tacos", "ramen", "pizza")
Append "pho" to foods
Say length of foods
Say item 4 of foods
```

Output:

```text
4
pho
```

---

## Exercise 2

> Given `list of whole number (5, 3, 9, 1)`, find and print the smallest item.

**File:** [`examples/solutions/ch05_ex2.flow`](../examples/solutions/ch05_ex2.flow)

```flow
Set nums to list of whole number (5, 3, 9, 1)
Set smallest to item 1 of nums
Set i to 2
While i is at most length of nums
    If item i of nums is below smallest
        Set smallest to item i of nums
    End if
    Increase i by 1
End while
Say "Smallest: " followed by smallest
```

Output:

```text
Smallest: 1
```

---

## Exercise 3

> Count how many times the letter `l` (byte 108) appears in `"hello little llama"`.

**File:** [`examples/solutions/ch05_ex3.flow`](../examples/solutions/ch05_ex3.flow)

```flow
Set phrase to "hello little llama"
Set count to 0
Set i to 1
While i is at most length of phrase
    If byte i of phrase is 108
        Increase count by 1
    End if
    Increase i by 1
End while
Say "Letter l count: " followed by count
```

Output:

```text
Letter l count: 6
```

---

## Exercise 4

> Build a lookup with two parallel lists: `list of text ("red", "green", "blue")` and `list of whole number (1, 2, 3)`. Print the number for `"green"`.

**File:** [`examples/solutions/ch05_ex4.flow`](../examples/solutions/ch05_ex4.flow)

```flow
Set keys to list of text ("red", "green", "blue")
Set values to list of whole number (1, 2, 3)
Set i to 1
While i is at most length of keys
    If item i of keys is "green"
        Say "green = " followed by item i of values
    End if
    Increase i by 1
End while
```

Output:

```text
green = 2
```

---

[Back to Chapter 10](../10-capstone-projects-and-solutions.md)

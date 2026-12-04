---
name: luccet-circuits
description: Draw circuit schematics in Luccet notes with the diagrams kit's circuit.js add-on, in ```circuit fences written in a small line-by-line language, analog (resistors, capacitors, sources, diodes, transistors, op-amps) and digital (logic gates, flip-flops, chips). Use when a Luccet note needs a schematic or a circuit diagram, when turning a netlist, a description, a CircuiTikZ drawing or a picture of a circuit into one, or when fixing circuit.error or circuit.tex diagnostics from luccet check.
license: MIT
---

# Circuits in Luccet notes

`circuit.js`, an add-on in Luccet's diagrams kit (github.com/Luccet/diagrams), draws each fence in the language `circuit` (or `schematic`) as a schematic, in SVG, by itself: no library, nothing fetched. Lines are the theme's text colour, so a schematic follows light, dark and print. The source is one part per line, drawn as a pen moves. For the rest of a note's syntax, use the `luccet-notes` skill.

## Load it

```html
<!doctype html><meta charset="utf-8"><script src="luccet.js" data-use="circuit.js"></script>
```

- A copy beside the note, `data-use="circuit.js"`, or the published one, `https://cdn.luccet.dev/diagrams/v1/circuit.js`. With other add-ons, list them all in the one `data-use`, separated by spaces.
- `luccet check` only runs a copy of your own (an add-on from a URL is not loaded under node). To have schematics checked, keep a copy of `circuit.js` beside the note while you work.
- `circuit.js?symbols=iec` draws the page's schematics in IEC symbols; US (ANSI) ones are the default.

## How a schematic is written

```circuit
In: terminal "$v_\text{in}$"
R: resistor right "$R$" "1 kΩ"
O: point
C: capacitor down "$C$" "100 nF"
ground
at O
wire right 2
terminal "$v_\text{out}$"
```

Read it as a pen: a terminal at the start; a resistor 3 units to the right, the pen now at its end; a point named `O` there; a capacitor down from it and a ground under that; back to `O`; a wire right; a terminal. The junction at `O` gets its dot by itself.

## Lines

| Line | Meaning |
|---|---|
| `resistor right` | A two-terminal part from the pen, 3 units (`right`, `left`, `up`, `down`; the pen's last direction if none). The pen moves to its end. |
| `capacitor down 2` | The same, 2 units long. |
| `wire to R1.end` | From the pen to a point. A wire off that line turns once, across first; `wire down to X` goes down first. Other parts go straight, at any angle. |
| `diode at A to B` | From A to B. |
| `resistor end at C1.start` | Puts the part's end (or `start`, `mid`) at a point and draws it the usual way from there. |
| `at R1.end` | Moves the pen, and draws nothing. |
| `R1: resistor …` | Names the part, so later lines reach its points: `R1.start`, `R1.end`, `R1.mid`. |
| `N: point` | Names where the pen is (draws nothing). `dot`, `terminal`, `ground`, `supply` and `text` take names the same way. |
| `U1: opamp in+ at R2.end` | Puts a part with more terminals by one of its points. |
| `"R1" "10 kΩ"` | Its label, then its value, under it. `$…$` is TeX. |
| `{side=left color=crimson .flip}` | Attributes and variants, in one pair of braces. |
| `symbols iec`, `scale 1.5`, `dots off` | Settings for this schematic. |
| `# …` | A comment, at the start of a line or after a space. |

**Points:** `here`, `(x, y)` (grid units, y up; the pen starts at (0, 0)), a name, `NAME.point`, and any of them with offsets: `U1.out + (1, 0)`, `B - (0, 1)`. Put a space either side of `+` and `-`.

## Parts

| Part | Points | Notes |
|---|---|---|
| `wire` | `start`, `end`, `mid` (`corner` if it turns) | |
| `resistor`, `potentiometer` | `start`, `end`, `mid`; `wiper` | `.variable` |
| `capacitor`, `inductor` | same | `.polarized` (+ at its start), `.variable`; `.core` |
| `diode`, `zener`, `schottky`, `led`, `photodiode` | same | Point to the end: current flows start → end. |
| `vsource`, `isource`, `acsource`, `battery` | same | `+` at the end. |
| `switch`, `button`, `fuse`, `lamp`, `voltmeter`, `ammeter`, `motor` | same | `.closed` for a switch |
| `ground`, `supply` | its name | `.signal`, `.chassis`; `.arrow`. Ground points down, supply up. |
| `terminal`, `dot`, `point`, `text "…"` | its name | |
| `opamp` | `in-`, `in+`, `out`; `v+`, `v-` with `.supplies` | `.flip` puts `in+` on top |
| `npn`, `pnp` | `base`, `collector`, `emitter` | `.circle` |
| `nmos`, `pmos` | `gate`, `drain`, `source` | |
| `and`, `nand`, `or`, `nor`, `xor`, `xnor` | `in1` … `inN` from the top, `out` | `{inputs=3}`: 2 to 16 |
| `not`, `buffer` | `in`, `out` | |
| `chip` | its pins | `{left="A B -" right="Y ~Q" top="VCC" bottom="GND"}`, `"74HC00"` |
| `dff` | `D`, `CLK`, `Q`, `~Q` | |

Two-terminal parts need room for their symbol: at least 1.5 units for a resistor, 1.6 for an inductor, 1 for most others. The default 3 is always enough.

## Placing parts with more terminals

A part with more terminals is put by one point at the pen, or where `at` says, facing right (`left` mirrors it, `up` and `down` turn it). Where its other points land, from the point it was put by:

| Part, put by | Its other points |
|---|---|
| `opamp`, by `in-` | `in+` (0, -1), `out` (3, -0.5); with `.flip`, `in+` (0, 1), `out` (3, 0.5) |
| `npn`, by `base` | `collector` (1.5, 1.5), `emitter` (1.5, -1.5) |
| `pnp`, by `base` | `emitter` (1.5, 1.5), `collector` (1.5, -1.5) |
| `nmos`, by `gate` | `drain` (1.5, 1.5), `source` (1.5, -1.5); `pmos`: `source` up, `drain` down |
| a gate with N inputs, by `in1` | `in2` (0, -1) … `inN` (0, -(N-1)), `out` (3, -(N-1)/2) |
| `not`, `buffer`, by `in` | `out` (3, 0) |
| `chip`, by its first left pin | Left pins 1 unit apart, downwards; use the pins' names for the rest. |

Then the pen is at an op-amp's or a gate's `out`, or a chip's first right pin, facing the part's way. After a transistor, the pen stays where the transistor was put. After `ground`, `terminal`, `dot` and the like, the pen is where they were put.

## Patterns

A divider: a `point` names the middle, `at` comes back to it.

```circuit
Vin: terminal "$V_\text{in}$"
R1: resistor down "$R_1$" "10 kΩ"
Out: point
R2: resistor down "$R_2$" "4.7 kΩ"
ground
at Out
wire right 2
terminal "$V_\text{out}$"
```

An inverting amplifier: the op-amp is put by `in-` at the end of a short wire; the feedback goes up, across, and back down to `out` with `wire to`.

```circuit
In: terminal "$v_\text{in}$"
R1: resistor right "$R_1$"
N: point
wire right 1
U1: opamp in- at here
at N
wire up 2
R2: resistor right 4 "$R_2$"
wire to U1.out
at U1.out
wire right 1
terminal "$v_\text{out}$"
at U1.in+
wire down 1
ground
```

A non-inverting amplifier: `.flip` puts `in+` on top, where the input comes in.

```circuit
In: terminal "$v_\text{in}$"
wire right 2
U1: opamp in+ at here {.flip}
at U1.out
wire right 1
O: point
terminal "$v_\text{out}$" at O + (1, 0)
wire to O
at O
R2: resistor down 3 "$R_2$"
F: point
R1: resistor down 2 "$R_1$"
ground
at F
wire to U1.in-
```

A transistor switch: `npn collector at here` puts the transistor under the LED; `ground at` and `at` go on from its other points.

```circuit
supply "$+5\,\text{V}$"
R1: resistor down "$R_1$" "330 Ω"
D1: led down "$D_1$"
Q1: npn collector at here "$Q_1$"
ground at Q1.emitter
at Q1.base
RB: resistor left "$R_B$" "10 kΩ"
terminal "in"
```

A bridge rectifier: corners as named points, diagonal diodes from point to point.

```circuit
T: point at (0, 2)
L: point at (-2, 0)
R: point at (2, 0)
B: point at (0, -2)
D1: diode at L to T
D2: diode at T to R
D3: diode at L to B
D4: diode at B to R
terminal "AC" at T + (0, 1)
wire to T
terminal "AC" at B - (0, 1)
wire to B
at R
wire right 2
RL: resistor down 3 "$R_L$"
ground
at L
wire left 1
ground
```

A half adder: gates at fixed places, inputs taken off with `at` a point on a wire and `wire down to` a gate's input (a dot appears where a wire leaves another).

```circuit
X1: xor at (4, 0)
A1: and at (4, -3)
terminal "A" at (0, 0)
wire to X1.in1
terminal "B" at (0, -1)
wire to X1.in2
at (1, 0)
wire down to A1.in1
at (2, -1)
wire down to A1.in2
at X1.out
wire right 1
terminal "S"
at A1.out
wire right 1
terminal "C"
```

An SR latch: each feedback wire takes a row and a column of its own (down 2, left 5; up 2, left 6), so the two cross without touching.

```circuit
N1: nor at (4, 0)
N2: nor at (4, -5)
terminal "S" at (0, 0)
wire to N1.in1
terminal "R" at (0, -6)
wire to N2.in2
at N1.out
wire right 1
Q: point
terminal "$Q$" at Q + (1, 0)
wire to Q
wire down 2
wire left 5
wire down to N2.in1
at N2.out
wire right 1
NQ: point
terminal "$\overline{Q}$" at NQ + (1, 0)
wire to NQ
wire up 2
wire left 6
wire up to N1.in2
```

A chip: pins named per side, reached by name; supply and ground symbols at its pins.

```circuit
U1: chip {left="DIS THR TRIG" right="OUT" top="VCC RST" bottom="GND CV"} "NE555"
at U1.DIS
wire left 2
D: point
RA: resistor up 3 "$R_A$"
supply "$V_{CC}$"
at D
RB: resistor down 3 "$R_B$"
N: point
C1: capacitor down 2 "$C$"
ground
at U1.THR
wire left 1
wire down to N
at U1.TRIG
wire left 1
supply at U1.VCC
supply at U1.RST
ground at U1.GND
at U1.OUT
wire right 1
terminal "out"
```

A clocked flip-flop, in IEC symbols:

```circuit
symbols iec
F1: dff "FF1"
terminal "D" at F1.D - (1, 0)
wire to F1.D
terminal "CLK" at F1.CLK - (1, 0)
wire to F1.CLK
at F1.Q
wire right 1
terminal "$Q$"
```

## Laying one out

1. **List the nodes** (the points where parts meet) and pick the main path: from the input or the source, left to right, top to bottom.
2. **Draw the main path** with directions; name each node you will come back to (`N: point`) and each part whose points you need (`R1:`).
3. **Branch** with `at NAME`, and **close loops** with `wire to NAME`. Use `ground` and `supply` at a node instead of a long return wire.
4. **Keep paths apart:** a wire along another wire or through a part's symbol reads as a short. Give each parallel run its own row or column, 1 unit apart at least, 2 where labels go between.
5. **Fixed places for logic:** put gates `at (x, y)`, 3 to 5 units apart, then wire their inputs with `wire to G.in1` or `wire down to G.in1`.

## Mistakes to avoid

| Mistake | Instead |
|---|---|
| `wire to R1.end+(1,0)` | `wire to R1.end + (1, 0)`: spaces around `+` and `-`. |
| A name used before its line | Name the part where it is drawn, and refer to it after. |
| `wire to here` after `terminal "Q" at Q + (1, 0)` | The terminal moved the pen: `wire to Q`. |
| Expecting the pen at a transistor's collector | It stays where the transistor was put: `at Q1.collector`. |
| `resistor right 1` | Too short for its symbol (1.5): give 2 or leave the default 3. |
| Crossing wires to connect them | Wires that cross are not joined. End one on the other (`at` a point on it, then `wire …`), or put a `dot`. |
| Two feedback wires on one row or column | They overlap and join. Use separate rows and columns. |
| `R1: resistor` twice | Each name once: `R1`, `R2`. |
| `left: point`, `at: …`, `here: …` | Names cannot be words of the language: `L`, `A`, `P1`. |
| `"R_1"` | `"$R_1$"`: subscripts are TeX. Write `Ω`, `µ` as they are, or `$\Omega$`. |
| Two parts on a line, or `;` | One part per line. |
| ```` ```circuitikz ```` or LaTeX inside the fence | The fence is `circuit` (or `schematic`), in this language. |

## Check it

1. `luccet check note.html`, with `circuit.js` copied beside the note. What stops a schematic is an error at its line, with a hint that names what was meant:

   ```text
   note.html:12:1: error circuit.error: this circuit cannot be drawn: resitor is not a part
       did you mean resistor?
   ```

   A label whose formula does not read is a warning, `circuit.tex`; the label shows its source.
2. Fix every error and warning, and check again.
3. **Look at it.** The check cannot see a layout: open the note in a browser, or take a screenshot, and look for wires through symbols, labels over wires, and dots where nothing should join. Move a part, change a length, or give a label `{side=…}`.

Without the command line, the page itself shows what stops a schematic in place of the drawing ("This circuit cannot be drawn: line 2 (…): …"), and the diagnostics panel lists it.

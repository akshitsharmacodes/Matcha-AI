# Matcha design notes

The idea is a printed resume and a highlighter. A found skill is marked in light green; a missing one has a dashed underline. Everything around that stays plain, so the marks are the first thing people see.

The values live in `src/index.css`. Change them there, not in components.

| Name | Value | Use |
|---|---|---|
| `leaf` | `#1f3d2b` | Main buttons, active links, good news |
| `matcha` | `#7fa650` | Focus ring, current page underline |
| `mark` | `#cfe88a` | Found skills and the logo, nothing else |
| `foam` | `#eef4e4` | Selected row, forms, the top of the home page |
| `ink` / `muted` | `#16211b` / `#56635b` | Text / secondary text |
| `line` | `#d8e0d0` | Dividers |
| `danger` / `amber` | `#b23a22` / `#8a5a12` | Errors and deleting / waiting |

**Type.** Archivo only. Headings are slightly wide (112%). The logo, big scores and the home page headline are widest (125%).

**Layout.** Lists are rows with dividers, not cards. Jobs and candidates show a list next to the details; on phones, one at a time. Grids start with `grid-cols-1`, or long names push the page wider than the phone.

**Buttons.** One filled button per section. `outline` is for the alternative, `quiet` for small actions, `danger` for the final delete.

**Messages.** Toasts confirm what happened. Errors appear next to what failed, with a way to try again. Ask first only when something can't be undone.

**Words.** Say what the button does ("Send application"), and use the same words in the confirmation ("Application sent"). No made-up numbers, customers or certificates.

# UI polish round: grill

Panel (PM, UI/UX, Architect) on the owner's feedback list of 2026-11-26. Decisions only. ⟲ = worth revisiting.

## Grouping

| Work item | Covers |
|---|---|
| A. App shell | 110% type, collapsible rail, theme control on phones, fewer lines |
| B. Compact Tracker | table, Log attempt button on web, reflection editor |
| C. Links from a Problem | Templates and Patterns one click from a Problem (and back) |
| D. First-run hint | no Sample Problem, empty Dashboard and Tracker, beam |

- D blocked by A (rail item) and B (button). A, B, C in parallel.
- Four deploys to Test, not nine.

## A. App shell

- **Q: 110%: bigger type or bigger everything?** **A:** Everything, as browser zoom does: the app's root font size 110%, so type, spacing and columns scale together. Landing and login unchanged (the hero is loved).
- **Q: Collapse which rail?** **A:** From `lg`: a collapse button at the rail's foot and `[` as shortcut. Collapsed is the existing icon-only rail (tooltips on items). Below `lg` it is icon-only already; phones keep the drawer.
- **Q: Where is it remembered?** **A:** A cookie, read on the server: first frame already at the right width, no flash. Per browser.
- **Q: Theme on phones?** **A:** Out of the drawer. A Theme card on Settings (Dark, Light, System; saves on change), visible at every width. The rail's toggle stays on web.
- **Q: Which lines go?** **A:** All lines inside the Page header (under the title row and under the Filter bar) and under Topic section headings. Spacing separates. Tables, sheets and cards keep theirs. ⟲

## B. Compact Tracker

- **Q: What opens details?** **A:** The name. One click, as everywhere ("a name opens the thing"). Renaming moves to the details sheet, which has the field already.
- **Q: Open on LeetCode?** **A:** Only in details: a button beside the sheet's title. Both hover icons leave the row, and their space goes to the name.
- **Q: Full name?** **A:** Tooltip with the full name, only when it is cut off.
- **Q: How compact?** **A:** Narrower columns and cell padding, short headers, the actions column only as wide as the "..." menu; "Log another attempt" lives in that menu. Done and Retry float pinned at the row's right while needed. Target: table minimum width at least 20% below today's, measured at 110%.
- **Q: Log attempt on web?** **A:** A primary "+ Log attempt" button, like "New template". It opens the existing picker in a popover under it (updated by #292: the button morphs into the field in place, results under it); `/` still opens it; picking starts the Draft attempt as today. Phones keep "Log" and the Log sheet.
- **Q: Reflection editor?** **A:** One box. No rendered preview below; the textarea grows with its text up to a max height. Markdown still renders in Problem details. ⌘↵ and Save stay.

## C. Links from a Problem

- **Q: What is hard today?** **A:** Links sit at the bottom of Problem details, behind one mixed "Add link" picker over every kind.
- **Q: Where instead?** **A:** Problem details: **Templates** and **Patterns** rows right under the fields, above Attempts. Each row: linked chips and its own "+" picker of that kind only.
- **Q: What does the picker offer before typing?** **A:** Items sharing the Problem's Topic first, then the most recently updated. Typing searches that kind only.
- **Q: The other direction?** **A:** The Template and Pattern Editors get a **Problems** row with a Problems-only picker. Other links (Topics, item to item) keep the generic "Add link".
- **Q: In the table?** **A:** No. The table stays compact; details are one click away.

## D. First-run hint

- **Q: Sample Problem?** **A:** New sign-ups get none. Existing accounts keep theirs. Default knowledge (Hash Map Template and Pattern) stays.
- **Q: What does a new user see?** **A:** The Dashboard's Welcome card and the Tracker's empty state, plus the **First-run hint**: a light beam racing twice around the next control, the Tracker item in the nav (on phones the menu button, then Tracker in the drawer), then "Log attempt" on the Tracker.
- **Q: How often?** **A:** On every visit to Dashboard or Tracker while the user has no Problem. The first saved Problem ends it for good.
- **Q: Which effect?** **A:** The landing lamp's warm heat colors as a conic gradient on the control's border, two laps, then gone. Reduced motion: a static ring, no motion.
- **Q: Demo?** **A:** Never: the Demo user has Problems, and the demo is read-only.
- **Q: The Tracker empty state's own "Log your first attempt" button?** **A:** Gone: the header button is the one control, and the hint points at it.

## Out of scope

- Keyboard tour, multi-step onboarding, "don't show again".
- A links column in the Tracker.
- Removing existing users' Sample Problems.

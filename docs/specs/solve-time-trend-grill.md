# Solve time trend: grill

Persona: a user aiming for 20 minutes on Mediums. Asked for: under Recent, instead of the raw median numbers, "a super minimal, beautiful graph with three lines (Easy/Medium/Hard) of median solve time over about the last three months, aggregated in buckets so trends are clear; 90th percentile as a lighter band around/behind the line; x axis only month, y axis median time; no other text", in the bottom third of the box. Facts looked up: the Demo log, Peter and Lulu have 1 to 11 timed Attempts per difficulty in two weeks, with empty two-week stretches.

| Question | Decision | Why |
| --- | --- | --- |
| What is a solve time? | The minutes of an Attempt, unless its outcome is No. A blank outcome counts. | Giving up after 60 minutes is not a solve in 60 minutes. The old numbers counted it. Dropping blanks would empty the chart for people who log only the time. |
| With solutions? | Counts. | Everywhere else in the app it is a solve with help; the time is still how long the Problem took. |
| 0 minutes? | Not a time. | Nobody solves in 0 minutes; it is a field left at 0. |
| How wide is a bucket? | Two weeks; seven of them, the last ending today. | One week holds one or two solves per difficulty, so the line shows noise. A month leaves three points. Ending today means the last point is never a half-filled calendar bucket. |
| Why 14 weeks and not 13? | Seven whole buckets. | "About three months"; whole buckets compare fairly. |
| What is the band? | 10th to 90th percentile of the same bucket. | "Around/behind the line": its upper edge is the 90th percentile asked for, its lower edge the mirror. One solve gives a band of no height, so nothing is claimed. |
| Empty bucket between two filled ones? | Line and band cross it thinner and fainter. | Breaking them hides the trend, drawing them in full invents data. Tried first without a band there: its cut edges drew more attention than the trend. |
| One bucket only? | Just its marker. | No trend to draw. |
| A difficulty with no solves? No difficulty on the Problem? | No line. The Attempt is left out. | Nothing to show. |
| No solve times at all in the window? | No chart; Recent has the box. | An empty frame without text explains nothing. |
| Legend? | None. The difficulty words in the Recent rows, right above, are in the same colours; hover and keyboard focus name every line. | "No other text". |
| Colour alone? Green, amber and red have the same lightness, and the validator fails them for red-green colour blindness. | Keep the difficulty tokens (asked for) and end each line in its own shape: circle, square, diamond. The shapes repeat in the hover box. | The second channel without text. The ski-run order is known to many. |
| Contrast of the lines? | Lines and markers use the difficulty hue at the `line` lightness: 0.6 on light (3.6, 3.9 and 4.1 to 1 for green, amber, red), 0.7 on dark (6.7 to 7.5). The band keeps the normal tint. The faint stretches across empty buckets stay below 3:1 on purpose: they only bridge a gap, and the solid parts and markers carry the data. | `solid` at 0.7 was 2.5 to 2.8 to 1 on the light card. |
| y axis | From 0, at most four gridlines at round minutes, the top one above the highest value it shows. | Distances stay honest and 20 minutes is easy to find. |
| One mistyped time (600 for 60)? | The axis follows the highest 90th percentile, but at most 1.5 times the highest median, kept between 30 and 180 minutes. Above it, band and line are clipped, a marker sits on the top edge, and the hover box keeps the true value. | Without it, one typo flattened every line (review of #147). |
| Target line at 20 minutes? | No. | Not asked; there is no setting for it. |
| One solve or many, on a phone? | From `xl` the box is as tall as Topics and splits 2:1. Below, the list keeps its height and the chart has a fixed least height. | A 2:1 split of one row would squash the chart or leave a hole. |
| Hover | A crosshair snaps to the bucket; the values appear above the plot, never over the lines. Empty buckets show nothing on hover. A tap elsewhere closes the values on touch. Keyboard focus shows the accent ring around the bucket. | Read the values and the shape together. |
| Curve | Monotone cubic through the points. | Smooth, and never overshoots the real values. |
| Where is it computed? | In TypeScript, over only the Attempts of the window, read page by page past PostgREST's 1000-row cap. | Before, every timed Attempt was read, and newest first the cap silently dropped the oldest. A pure function is easy to test; no migration or new SQL function to secure. |
| ADR? | None. | Easy to reverse. |

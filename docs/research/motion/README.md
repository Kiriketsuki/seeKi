# Interaction motion study

The tuned dock and linked-record drawer settle sooner. Grid selection and sorting still respond within the same captured frame as the baseline.

## Visible response in Chromium

Each cell gives the median in milliseconds, followed by the minimum and maximum across 12 trials. Baseline is 55465c2 and includes the kiconmaker icon set.

| Interaction | First change, baseline | First change, tuned | Settled, baseline | Settled, tuned |
|---|---:|---:|---:|---:|
| dock open | 46.7 (28.6 to 47.6) | 46.8 (29.6 to 58.7) | 213.4 (211.6 to 214.3) | 196.9 (196.0 to 197.5) |
| dock close | 30.8 (29.9 to 31.3) | 30.7 (29.7 to 31.6) | 130.8 (129.9 to 131.3) | 114.0 (113.0 to 115.0) |
| filter toggle | 30.7 (29.2 to 31.6) | 30.8 (30.0 to 31.3) | 47.4 (45.9 to 48.3) | 47.5 (46.6 to 47.9) |
| apply filter | 23.7 (5.2 to 27.0) | 24.5 (9.1 to 26.1) | 390.4 (375.6 to 393.6) | 391.2 (375.8 to 392.8) |
| table selection | 30.8 (30.3 to 31.3) | 31.1 (30.3 to 31.7) | 30.8 (30.3 to 31.3) | 31.1 (30.3 to 31.7) |
| cell selection | 30.9 (30.6 to 31.4) | 30.9 (30.0 to 31.3) | 30.9 (30.6 to 31.4) | 30.9 (30.0 to 31.3) |
| sort | 31.0 (30.1 to 31.6) | 30.7 (29.3 to 31.6) | 31.0 (30.1 to 31.6) | 30.7 (29.3 to 31.6) |
| linked record drawer | 31.0 (29.9 to 31.3) | 30.5 (28.7 to 31.1) | 197.6 (196.6 to 198.0) | 147.2 (145.4 to 147.8) |
| status banner | 31.0 (30.2 to 31.6) | 31.3 (30.8 to 31.5) | 97.7 (80.6 to 98.3) | 97.9 (97.5 to 98.1) |
| transient confirmation | 30.7 (28.9 to 31.5) | 30.7 (29.1 to 31.6) | 130.7 (128.9 to 131.5) | 114.1 (112.4 to 114.9) |
| keyboard focus | 15.8 (4.4 to 27.9) | 22.9 (7.4 to 26.3) | 15.8 (4.4 to 27.9) | 22.9 (7.4 to 26.3) |

The dock gained one 60 Hz frame on both entry and exit. The drawer gained three. The temporary confirmation settled one frame sooner. We kept the shorter transitions.

The grid uses cell focus and a separate sidebar table selection. Both update immediately. Sort and filter-toggle timing differed by less than one frame. We kept their direct updates.

Typing a column filter shows the input immediately. A 300 ms debounce precedes the mock query and row repaint. The filter tests include that wait.

SeeKi displays a temporary “Cleared” confirmation beside its settings action. We measured entry while the message was visible. The application dismisses it after three seconds. The status-banner trial separately measured a simulated preferences failure and its surrounding workspace.

### Capture method

One headless Chromium instance ran at 1024 × 800 on the shared Windows desktop. We alternated six-trial batches in baseline, tuned, tuned, baseline order. Focus and temporary confirmation each used a separate 12-trial block per build.

Chromium supplied lossless PNG compositor frames and timestamps. We measured from pointer down, key down or input to the first changed pixels in the interaction region. Settling starts at the first frame that matches the final screenshot through the observation window.

The comparison samples alternate pixels in both axes. Three samples must change by at least five RGB levels to count. Caret blinking was off. Recordings and frame analysis ran separately.

One tuned dock-open trial lacked a matching final screencast frame. Its first-change observation counts. The settling range uses the other eleven. Frame capture gives an upper bound on visible-change latency. It cannot establish when a physical monitor presented the pixels.

The CSV records individual trials. Its timing fields use milliseconds, and cpu gives host-wide utilization during each interaction. Blank fields indicate unavailable measurements. [Pixel samples](pixel-samples.csv)

## Focus, click and desktop load

The original three-pass sample suggested a 5 ms focus regression. Its callback waited for the next animation frame. We repeated the same focus-and-Tab sequence twelve times per build.

| Callback measurement | Baseline median (range), ms | Tuned median (range), ms |
|---|---:|---:|
| Focus callback | 11.3 (0.3 to 15.3) | 12.1 (0.2 to 16.4) |
| Wait for frame | 10.8 (0.3 to 14.7) | 11.6 (0.2 to 15.9) |

The median callback difference fell to 0.8 ms. Both builds spent a median 0.5 ms after the frame callback. Frame alignment explains the repeat difference. The first run did not record its phase timing. [Focus samples](focus-samples.csv)

In the separate arrow-key trial, unsynchronized focus appeared at 15.8 ms baseline and 22.9 ms tuned. We repeated twelve inputs per build immediately after a frame callback. The medians then reversed to 31.7 ms baseline and 30.3 ms tuned. Keyboard focus updates on the first changed frame in both builds. We kept its immediate outline.

The recording pass captured 54 qualifying baseline clicks and 53 tuned clicks. Both had a median of 24 ms and a range of 16 to 32 ms. The original 32 ms click had no target trace.

In the pixel trials, all 12 sidebar table selections took 32 ms in each build. Across the main workspace trials, queueing and handler time each stayed below 2 ms for every 32 ms click. Most of that duration elapsed after dispatch while Chromium prepared and presented the frame. Chromium reported click durations in 8 ms steps. [Event Timing specification](https://www.w3.org/TR/event-timing/)

Host utilization reached 100% in both builds. Tuned 32 ms clicks also occurred at 26% utilization. Some 24 ms clicks occurred at 100%. Load alone does not explain the result. These observational runs cannot assign a cause to the original individual click.

## Frame rate and layout shift

The corrected workspace recordings used twelve passes per build. The setup recordings used three. The original preferences stub left the grid empty. The corrected stub returns empty saved preferences and the workspace renders mock table rows.

All four recordings averaged 60 animation frames per second and zero unexpected layout shift. Input-related shifts fall outside this metric. Event Timing omits clicks below the 16 ms reporting threshold. [Interaction to Next Paint](https://web.dev/articles/inp)

| Scenario | Before | After |
|---|---|---|
| Workspace | [Baseline clip](workspace-before.webm) | [Tuned clip](workspace-after.webm) |
| Setup | [Baseline clip](setup-before.webm) | [Tuned clip](setup-after.webm) |

The recording summary includes hover, press, focus, list changes, drag, scroll, navigation and setup feedback. [Recording measurements](recording-summary.csv)

## Design decisions

Use short transitions for repeated spreadsheet controls. The feedback token is 80 ms, control changes take 110 ms, and panel changes take 160 ms. Entry uses deceleration. Focus rings, drag targets, scroll positions and status messages update immediately. These choices follow the productive motion guidance in [IBM Carbon](https://carbondesignsystem.com/elements/motion/overview/).

The icon wrapper scales from 1 to 1.06 on hover and .96 on press. A bounded Bezier easing approximates a small rebound. Using a fixed duration keeps repeated presses interruptible. Physical springs can instead be configured with mass, stiffness and damping. [Motion transition reference](https://motion.dev/docs/react-transitions)

Reduced motion removes control transitions, icon travel, recurring shimmer, spin and badge pulses. Existing text, outline, color and disabled states carry the feedback. A browser check switched the setup form with reduced motion enabled and detected zero running animations longer than 1 ms. [MDN reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)

## Reproduce

Run npm ci from frontend. For workspace trials, build with VITE_MOCK=true. Point MOTION_DIST to the desired build directory. MOTION_BROWSER optionally selects the Chromium executable. Each runner closes its browser and Vite preview.

```sh
node motion-pixels.mjs before baseline.json 12
node motion-pixels.mjs notice-before notice.json 12
node motion-pixels.mjs focus-before focus.json 12
node motion-pixels.mjs focus-phase-before focus-phase.json 12
MOTION_REPEATS=12 MOTION_RESULTS=focus-callbacks.json node motion-study.mjs workspace-before
```

Use the tuned build and after labels for the comparison. Record the wizard with VITE_MOCK=false at build time and node motion-study.mjs setup-after. Run node motion-study.mjs reduced on the same build. Recording requires FFmpeg on PATH.

## Controls outside the browser trials

| Surface | Controls without individual timing samples |
|---|---|
| Sidebar and tables | Sidebar collapse, expand and resize, panel collapse, schema prefixes, partition expansion, table rename and field reveal |
| Grid and dock | Refresh interval, refresh now, export, column visibility, show all, column resizing, pagination, retry, row cap, related rows and exact-filter chips |
| Saved views | Create, edit, copy, rename, delete, action menu, search, dirty-draft confirmation and template selection |
| View builder | Add, remove, edit and reorder columns, source and relationship pickers, aggregations, match conditions, preview, save and upgrade confirmation |
| Settings | Palette, date format, density, branding, browsing mode, page size, connection details, update checks, poll interval, prerelease switch, upload, install, rollback and restart confirmation |
| Setup | SSH authentication choice, schema and table selection, bulk selection, branding, progress dots, back, next and final save |

Component styles use shared duration variables for existing motion. Controls that previously updated immediately still respond immediately. Spinners share an 800 ms cycle. Shimmer and the update badge use separate repeating tokens. The download arrow in the update controls uses the download token on hover and keyboard focus.

An audit of authored Svelte, CSS and TypeScript found no literal transition or animation durations outside the motion theme. The refresh interval label describes a polling schedule. The timing audit excludes dependency styles inside RevoGrid.

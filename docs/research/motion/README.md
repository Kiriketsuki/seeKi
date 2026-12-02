# Interaction motion study

Comparison against 55465c2, including the generated kiconmaker assets. Three passes per interaction on a shared Windows desktop, using one headless Chromium instance at 1024 × 800. The workspace used SeeKi's mock database. The setup flow used a 250 ms simulated connection request.

## Design decisions

Use short transitions for repeated spreadsheet controls. The feedback token is 80 ms, control changes take 110 ms, and panel changes take 160 ms. Entry uses deceleration. Focus rings, drag targets, scroll positions and status messages update immediately. These choices follow the productive motion guidance in [IBM Carbon](https://carbondesignsystem.com/elements/motion/overview/).

The icon wrapper scales from 1 to 1.06 on hover and .96 on press. A bounded Bézier easing approximates a small rebound. Using a fixed duration keeps repeated presses interruptible. Physical springs can instead be configured with mass, stiffness and damping. [Motion transition reference](https://motion.dev/docs/react-transitions)

Reduced motion removes control transitions, icon travel, recurring shimmer, spin and badge pulses. Existing text, outline, color and disabled states carry the feedback. A browser check switched the setup form with reduced motion enabled and detected zero running animations longer than 1 ms. [MDN reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)

## Measurements

The last two columns measure median milliseconds from a dispatched input event to a callback queued after the next animation frame. This estimates the main thread's opportunity to present feedback. It cannot measure physical display latency. The success and error rows measure initial input feedback. Their network delay was fixed. Event Timing independently reported a median 24 ms click-to-next-paint in all four recordings. Entries below its 16 ms reporting threshold are excluded. [Interaction to Next Paint](https://web.dev/articles/inp)

| Interaction | Baseline fps | Tuned fps | Baseline feedback ms | Tuned feedback ms |
|---|---:|---:|---:|---:|
| list remove | 60 | 60 | 11 | 11 |
| data | 60 | 60 | 16 | 17 |
| icon hover | 60 | 60 | 15 | 17 |
| scroll | 60 | 60 | 32 | 32 |
| close | 60 | 60 | 15 | 15 |
| press | 60 | 60 | 15 | 16 |
| keyboard focus | 60 | 60 | 10 | 15 |
| table change | 60 | 60 | 16 | 17 |
| list insert | 60 | 60 | 7 | 9 |
| open | 60 | 60 | 14 | 13 |
| settings | 60 | 60 | 15 | 16 |
| drag | 60 | 60 | 16 | 16 |
| loading to success | 60 | 60 | 15 | 15 |
| show fields | 60 | 60 | 15 | 15 |
| show URL | 60 | 60 | 13 | 14 |
| loading to error | 60 | 60 | 15 | 15 |

Unexpected layout shift totaled 0 in all four runs. This excludes shifts shortly after deliberate input. Rounded mean frame rate was 60 fps throughout. The largest proxy increase was 5 ms for keyboard focus. One tuned workspace click took 32 ms. The samples do not identify its cause. The 32 ms scroll proxy occurred in both builds. Animation-frame alignment, recording and concurrent desktop load limit interpretation of differences below a frame. No first-feedback speedup was established.

We retained the shorter control and panel transitions because they reach their final state sooner with the same observed median click latency and mean frame rate. The dock fade fell from 160 to 110 ms and dock expansion from 180 to 160 ms. Table filtering inserts and removes rows immediately. Reordering follows the pointer and grid scrolling follows native input. The loading indicator runs until the response arrives. Success and error text appear immediately when the request resolves.

## Reproduction and scope

From frontend, run npm ci and npm run build. Run node motion-study.mjs setup-after for the wizard and node motion-study.mjs reduced for the accessibility check. Set VITE_MOCK=true before building for node motion-study.mjs workspace-after. For baseline, build revision 55465c2 into a separate directory and point MOTION_DIST there. MOTION_BROWSER can select a local Chromium executable. FFmpeg must be on PATH. The script closes its Vite preview and browser after each run.

The four WebM files here show each comparison. Input samples are aggregated by interaction category. This trial covers representative controls in both application modes. Production database performance, every individual control, assistive technology, and touch hardware remain unmeasured.

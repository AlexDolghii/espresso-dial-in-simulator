# Espresso Dial-In Simulator — Product Requirements Document

**Status:** Draft · **Date:** 2026-12-11 · **Type:** Microapp (vanilla JS single-page app, HTML5 Canvas/SVG animated UI, zero backend)

## 1. Summary

A small browser app that lets a novice home barista "pull" simulated espresso shots. The user changes a few variables (grind size, dose, yield, temperature), presses one button, watches an animated extraction, and gets plain-language feedback on how the shot would taste and what to change next. The goal is to teach dial-in intuition without wasting real coffee.

## 2. Problem

Dialing in espresso is confusing for beginners. Several variables interact, feedback is slow, and every failed attempt costs about 18 g of beans. Guides explain the theory, but new baristas lack a safe place to experiment and see cause and effect.

## 3. Target user

A home barista in their first months with an espresso machine. They know the words "grind" and "shot" but cannot yet diagnose a sour or bitter cup. They are on a laptop or phone, possibly standing next to their machine.

## 4. Goals

- A first-time user pulls a simulated shot within 10 seconds of opening the app, with no instructions.
- The user can explain after five shots that finer grind slows the shot and raises extraction.
- Every result tells the user one concrete thing to change next.
- The app loads as static files and works offline after first load.

## 5. Non-goals

- Physically accurate fluid dynamics. The model is a teaching approximation.
- Accounts, cloud sync, or any server component.
- Machine-specific profiles, pressure profiling, or milk drinks.
- Frameworks, build steps, or external runtime dependencies.

## 6. User experience

### 6.1 Single screen layout

1. **Machine view (centre):** an animated portafilter and cup drawn in SVG/Canvas.
2. **Controls (below or beside):** four sliders and one large **Pull Shot** button.
3. **Result card (after each shot):** taste verdict, key numbers, and one suggestion.
4. **Shot history (collapsible):** the last 10 shots for comparison.

### 6.2 Controls

| Control | Range | Default | Notes |
|---|---|---|---|
| Grind size | 1 (finest) – 20 (coarsest) | 10 | The primary lever; visually emphasised |
| Dose | 14 – 22 g, 0.5 g steps | 18 g | Coffee in the basket |
| Target yield | 20 – 60 g, 1 g steps | 36 g | Shows the brew ratio live (e.g. 1:2) |
| Water temperature | 88 – 96 °C | 93 °C | Under an "Advanced" toggle, hidden by default |

A **Reset to recipe** link returns all controls to the defaults.

### 6.3 Pulling a shot

- Pressing **Pull Shot** starts the animation and a running timer.
- The stream's thickness and colour reflect flow rate: thin, dark drips for a choked shot; a fast, pale gusher for an under-extracted one.
- The cup fills to the target yield, with crema that fades from dark to blonde as the shot progresses.
- The shot stops automatically at the target yield. Simulated time runs at about 3× real speed, with a "real time" option.

### 6.4 Result card

- **Verdict:** one of *Sour (under-extracted)*, *Balanced*, *Bitter (over-extracted)*, or *Choked* (shot never reached yield).
- **Numbers:** shot time, brew ratio, estimated extraction percentage.
- **A taste dial:** a simple sour-to-bitter gauge with a green "sweet spot" zone.
- **One suggestion** in plain language, such as "Shot ran fast at 17 s. Grind finer by 2 steps and try again."

## 7. Simulation model

A deterministic, simplified model. The same inputs always give the same result, plus a small optional random variance (±1 s) to mimic real life.

- **Flow resistance** rises as grind gets finer and dose gets larger.
- **Shot time** = time for the target yield to pass at the resulting flow rate, plus a fixed pre-infusion delay of about 5 s.
- **Extraction %** rises with contact time, finer grind, and higher temperature; it falls as the brew ratio shortens.
- **Verdict thresholds:** below 18 % is sour, 18–22 % is balanced, above 22 % is bitter. A shot longer than 60 s is "choked".
- **Tuning target:** the default recipe (18 g in, 36 g out, grind 10, 93 °C) yields roughly a 27 s shot at about 20 % extraction.

All constants live in one clearly named configuration object so they can be tuned without touching logic.

## 8. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| F1 | User can adjust grind, dose, and yield with sliders | Must |
| F2 | User can pull a shot and see an animated extraction with a timer | Must |
| F3 | App shows a verdict, numbers, and one suggestion after each shot | Must |
| F4 | Brew ratio updates live as dose or yield changes | Must |
| F5 | Last 10 shots are kept in history and survive a page reload (localStorage) | Should |
| F6 | Advanced toggle reveals the temperature control | Should |
| F7 | Tapping a term (e.g. "yield") shows a one-sentence definition | Should |
| F8 | "Challenge" mode: start from a bad recipe and reach a balanced shot in as few pulls as possible | Could |

## 9. Technical requirements

- Vanilla HTML, CSS, and JavaScript (ES modules). No frameworks, no bundler, no network calls.
- Deliverable is at most three files: `index.html`, `styles.css`, `app.js`. It must run by opening `index.html` directly or from any static host.
- Animation uses SVG for the machine and Canvas or SVG for the liquid, driven by `requestAnimationFrame`, targeting 60 fps on a mid-range phone.
- Simulation logic is separated from rendering so the model can be unit-tested as pure functions.
- Responsive from 360 px wide upward; all controls usable by touch.
- Accessibility: keyboard-operable sliders and button, visible focus states, WCAG AA contrast, verdicts conveyed by text and not colour alone, and reduced animation when `prefers-reduced-motion` is set.

## 10. Success metrics

Because there is no backend, these are checked in hallway testing:

- 4 of 5 novice testers pull a shot without help in under 10 seconds.
- 4 of 5 reach a "Balanced" verdict within six shots, starting from a deliberately bad recipe.
- Page weight under 200 KB and first render under 1 second on a throttled connection.

## 11. Milestones

1. **Model:** simulation functions and tuning against the default recipe.
2. **Static UI:** layout, sliders, result card, with no animation.
3. **Animation:** stream, cup fill, crema, and timer.
4. **Polish:** history, glossary tooltips, accessibility pass, mobile testing.

## 12. Open questions

- Should units be switchable to Fahrenheit and ounces for North American users?
- Is random shot-to-shot variance helpful realism or just confusing for beginners? Default it off?
- Does "Challenge" mode belong in the first release?

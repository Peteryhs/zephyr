<p align="center">
  <img src="assets/banner.jpg" alt="Zephyr: Hermes Agent under different skies and paintings" width="100%">
</p>

# 

A better UI for the Hermes Agent desktop app: better backgrounds, a live sky behind the app, and more refined UI everywhere.

<p align="center">
  <img src="assets/app-sky.png" alt="The Zephyr home screen, with the live sky behind it" width="100%">
</p>

## Background

Zephyr gives Hermes a background and then makes every surface work with it: panels take a tint from what is behind them and get denser where the light is bright, so prose keeps its contrast.

### Sky theme

A live sky over your window, from your own clock and weather.

- **Real sun.** Sunrise, sunset, twilight and night come from a city in your time zone, so evenings are late in June and early in December.
- **Live weather.** Cloud, rain and fog follow [Open-Meteo](https://open-meteo.com). No account, no key, no location prompt.
- **Nine sky types** to hold one instead: clear, fair, partly, cloudy, cirrus, overcast, rain, storm, fog. A change cross-fades over 25 seconds.
- **Blended, never stepped.** Hourly anchors are interpolated, so dusk arrives gradually instead of in jumps.
- **A real shader.** WebGL draws a soft, defocused cloud field. No WebGL, or Realistic sky off, and a painted gradient takes over.
- **Light that moves.** Panels and accent follow the sun: cool blue at noon, amber at dusk.

<p align="center">
  <img src="assets/sky-day.png" alt="Dawn, day, dusk and night" width="100%">
  <img src="assets/sky-weather.png" alt="Clear, cloudy, storm and fog" width="100%">
</p>

The status-bar picker shows your current look, such as “Sky · Live” or “Aurora”. Open it to choose a look or hold a time of day.

### Gruvbox theme

*The Backwater* (C. W. Wyllie, 1903) behind tinted glass, dressed from gruvbox's own element table: cream text, green glass, amber accent.

Settings > Zephyr > Gruvbox has one **Tint** slider: 0 keeps this painting and its original styling; higher values reveal more of the desktop through flat panels. **Choose wallpaper…** matches the colours and supplies a blurred wallpaper backdrop. Without a wallpaper or native window glass, the ground stays solid. Existing Glass settings migrate to Gruvbox with their colours and transparency preserved.

<p align="center">
  <img src="assets/app-gruvbox.jpg" alt="Zephyr Gruvbox: a painting behind glass, on the home screen" width="100%">
</p>

**Custom** is the same machinery with your own picture: `zephyr-theme.json`, created by Settings > Zephyr > Theme file, holds every colour, opacity and filter, and a save applies in two seconds.

## Interface

- **Portal & Classic support.** Designed for the redesigned Hermes Desktop **Portal** shell (Simple & Advanced) while keeping Classic adapters isolated. Native **Worked for** finished-work disclosure, tab cycling (`Ctrl+Tab` / `Ctrl+PageDown`), narrow/medium sidebar folding, Sessions/Bots navigation, native Window Glass translucency settings, and global form/overlay primitives belong to Hermes.
- **Wide floating sidebar (`>= 1024px`).** At wide window widths, the sidebar button lets you toggle between docked and hover-to-reveal floating mode without overriding `Cmd/Ctrl+S`.
- **Focus mode & narrow margins.** Hide navigation, tab strips, and status chrome into a clean reading view via `zephyr.focusMode` (defaults unassigned so `⌘.`/`Ctrl+.` stays with Command Center) with an accessible in-stage exit pill that always keeps approval cards visible. The optional **46 rem** reading column fits alongside Hermes's Comfortable / Wide / Full widths and keeps working even with Zephyr styling or theme active.
- **Scoped motion & quick picker.** Zephyr's `motion` setting controls its own gallery, drawer, shelf, floating sidebar hover, Focus mode, and ambient effects (140–280 ms opacity/transform, instant under reduced motion). `phase-chip` stays reachable in `statusBar.right` and the Simple System menu.
- **Reply legibility.** Assistant replies get a soft, unframed fill when their backdrop needs more contrast against bright skies or Custom images (4.5:1 target), while already-readable replies—including night skies and native light/dark themes—stay untouched. Code blocks and inline cards keep one readable ground inside the reply.

<p align="center">
  <img src="assets/folded.png" alt="Folded work: one line, and the same steps opened" width="100%">
</p>

## Snippets and the shelf

An agent can answer with a card instead of a paragraph. You can keep it.

```
::snippet{title="Build size" value="412 KB" note="gzip, down 9%" source="npm run size"}
```

`value` is the only required field; `title`, `note`, `source`, and `tone="accent"` are optional. Click a card to open the keyboard-accessible preview drawer, copy it, or attach it directly to the originating chat composer (`host.composer.insertText`, falling back cleanly to the clipboard) without sending. **Pin** a card to keep it in the dockable **Snippets** side pane, or arrange two ordered shelf rows (**above** and **below**, up to 4 tiles each) beside the blank draft composer via drag-and-drop, resize grips, or keyboard/touch buttons. Typed host status tiles (`gateway`, `model`, `cwd`, `tokens`) show live values and open their native actions; legacy third-party pins remain safely removable or linked to System settings.

<p align="center">
  <img src="assets/snippets.png" alt="Three snippet cards over the dusk sky" width="100%">
</p>

### Smart Snippets

Use the bookmark beside **+** to search templates and pinned text. The picker opens below the centered welcome composer and above an active conversation when space allows. The wordmark and input share a vertical center as a group. A short window or open software keyboard keeps Hermes's normal dock.

In a narrow chat, use **+ → Insert Zephyr snippet**. The one-pin shortcut still inserts a single plain snippet immediately when there are no templates. You can also search for **Fill Zephyr snippet** in the command palette.

1. Choose **New template** or open an existing snippet's preview and choose **Make template**. Your original card stays intact.
2. Select a phrase and click **Make field**, or type a prompt like `Review {{file}} for {{focus}}. Suggest one test for {{file}}.`
3. Set each field to Text, Multiline or Choice. Enter one choice per line. Required fields and defaults are optional. A repeated name asks once. Write `\{{file}}` to keep literal braces. Plain pins never interpret placeholders.
4. Fill in the form and review the preview. For a field named `project`, `folder`, `workspace` or `cwd`, an optional button inserts the current workspace folder name. **Insert into draft** appends the text without submitting it. If the original composer is unavailable, you can copy the completed text.

Choose **Open Snippets library** to edit, duplicate, delete or pin a template above or below the composer. Shelf tiles follow template edits. Select several items to combine templates and plain snippets in selection order. Matching definitions share one input. Definitions and template shelf references are saved per connection and profile. The template library saves defaults but does not remember answers entered while filling a form.

### Adaptive Atmosphere

In **Settings → Plugins → Zephyr → Chat & motion**, choose **Off**, **Subtle** (default) or **Expressive**. Enable Background and Ambient status lights. **Preview effect** shows a higher-contrast sample inside Settings. Custom pictures require a separate opt-in.

After a short delay, a detail gathers at the edge of the focused chat. When the reply starts, it drifts for up to 16 seconds and fades away. Time spent waiting for the first response doesn't shorten the drift. Sky uses paired wisps tinted by the time of day, Aurora uses a mint and violet fold, Gruvbox adds broken copper reflections near the lower margin, and tinted Gruvbox uses a brass sheen. Custom uses your accent color. An approval or clarification pauses movement and places a still glint beside the card. Reduced motion, inactive windows and storm weather suppress movement.

## New tabs that suggest

In genuinely blank new tabs or secondary drafts, a single **Pick up where you left off** row offers up to three recent sessions with open and dismiss actions, scoped strictly per `connectionId` and profile so concurrent profile switches never mix history.

It learns locally from session focuses and completed turns, keeps the visible snapshot steady while you read, excludes pinned, focused, hidden, or short quick chats (six messages or fewer, three of yours, never returned to on another day), and can be paused or forgotten per scope in **Settings > Plugins > Zephyr**.

## Install, upgrade & rollback

1. Download `plugin.js` and `assets/backwater.jpg` from this repository.
2. Put them in `<HERMES_HOME>/desktop-plugins/zephyr/` (with `backwater.jpg` at `assets/backwater.jpg`, or clone the repo directly into that folder).
3. Restart or reload Hermes. Zephyr appears under **Settings > Plugins > Zephyr** and registers one **Zephyr** theme entry (`zephyr-sky`).

- **In-place upgrade & rollback:** Replacing an earlier `plugin.js` automatically runs Schema v2 field migration while keeping legacy keys untouched on disk (`collapseWork`, `turnTimes`, `liveStarts`, `recents`, `glass`, `statusPins`, `zephyr.arc.v1`, `pins`, `shelf`), so rolling back to the previous bundle preserves saved settings and content. Delete the folder and restart to uninstall completely. See [the compatibility guide](docs/compatibility.md) for Portal/Classic feature parity and host-gap details.

## Settings

Choose **Sky**, **Aurora**, **Gruvbox**, or **Custom** in the appearance gallery under **Settings > Plugins > Zephyr**. Sky follows the sun or holds Dawn, Sunrise, Day, Sunset, or Night. Aurora holds night with clear weather initially and preserves your prior Sky phase on switch-back. Weather choices are remembered separately per look.

**Background** hides scenery while keeping the look’s colours; **Zephyr styling** toggles panels and materials independently; **Tint the accent** controls host accent handoff. Custom exposes its uploaded/URL/local picture editor and JSON round-trip. **Use Hermes appearance** restores your last valid host theme for the active profile and stops sky rendering while keeping chat preferences, Focus mode, margins, and snippets available.

**Reply legibility**, under Chat, is on by default. Turning it off removes the reply fill and all nested-surface adjustments. The contrast model and measurement limits are in [the implementation report](docs/reply-legibility.md).

### Scene schedule

In **Settings → Plugins → Zephyr → Scene schedule**, turn on **Switch scenes automatically**. The first routine follows live Sky from sunrise and switches to Aurora at sunset. Scheduling is off by default.

- Choose **Time**, **Sunrise** or **Sunset** for each change. Every Sky phase, live Sky, Aurora, Gruvbox and Custom is available. **Add change** lets you set up to 12 daily changes. **Save schedule** applies the scene due now. **Cancel** discards edits.
- Times follow the computer's local clock. On launch or wake, Zephyr goes straight to the latest applicable change, including yesterday's last change. A fixed time wins a tie with sunrise or sunset.
- Solar times use the existing local solar cache or estimates from the time zone. When neither is available, Zephyr reports a fallback of 07:00 and 19:00. The schedule needs no additional network requests.
- A manual choice in the appearance picker or settings lasts until the next change, even across a reload. Choose **Resume schedule** to return early. **Use Hermes appearance** pauses the schedule while Hermes controls the theme. Turning scheduling off preserves the current look and your saved rules.
- Scheduled changes fade the backdrop through a dark blue wash when the window is focused. Reduced motion skips the fade. Your chat and composer stay interactive.

## Performance

The sky scrolls and blends two cached cloud textures, refreshing a snapshot about every 1.6 seconds of animation. It renders at 8 fps by default and pauses animation while the window is hidden or unfocused. Low and High select 4 and 16 fps, and reduced motion caps the sky at 0.25 fps. Blur runs inside WebGL so large panels can use the same softened backdrop.

Theme refreshes replace only changed stylesheet sections. See [the rendering performance audit](docs/performance-audit.md#19-november-2026-update) for the pipelines and benchmarks.

Reply legibility samples the sky’s retained image or decoded picture pixels on material refreshes—no frame loop, token observer, or live backdrop blur. Aurora keeps crisp stars separate from curtains, updating twinkle at 4 Hz and pausing when unfocused. See [Aurora performance measurements](docs/aurora-performance.md).

## Privacy

No location prompt: Zephyr reads a nearby city from your time zone, then asks Open-Meteo for sunrise, sunset and weather. Nothing else leaves your computer, and scoped suggestions stay on disk.

## For developers

- Modular sources live under `src/` (`src/styles/`, `src/home.js`, `src/snippets.js`, `src/sky-driver.js`, etc.), with generated engines in `sky/` and `recents/engine.js`.
- Run `npm run build` to regenerate the standalone ES module `plugin.js` (whose only external imports are `@hermes/plugin-sdk`, `react`, `react/jsx-runtime`, and `react/jsx-dev-runtime`).
- Before a pull request: run `npm run build && npm run check && npm test && npm run rig` (including the Hermes `runtime-loader.ts` import preflight), then verify inside the live Hermes Electron / webapp host.

## Credits

The idea came from [hark.com](https://hark.com); Zephyr's sky is an independent build from a written description, no borrowed code. Weather from [Open-Meteo](https://open-meteo.com). *The Backwater* is by Charles William Wyllie (1859–1923), public domain, scanned full size.

MIT licensed. The Hark name belongs to its owners.

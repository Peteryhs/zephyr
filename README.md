<p align="center">
  <img src="assets/banner.jpg" alt="Zephyr: Hermes Agent under different skies and paintings" width="100%">
</p>

# Zephyr for Hermes Desktop

Zephyr brings a live sky, scheduled scenes and reusable prompt templates to Hermes Desktop. Version 1.5 supports the new **Portal** interface in Simple and Advanced modes and keeps separate styling for Classic.

[Release notes for v1.5.0](docs/releases/v1.5.0.md) · [Smart Snippets](#smart-snippets) · [Adaptive Atmosphere](#adaptive-atmosphere) · [Scene schedule](#scene-schedule)

## Install or update

1. Download **zephyr-v1.5.0.zip** from [GitHub Releases](https://github.com/Peteryhs/zephyr/releases). If you're upgrading, save a copy of the old Zephyr folder outside the plugins directory first.
2. Extract the archive's **zephyr** folder into `<HERMES_HOME>/desktop-plugins/`. Merge it with the existing folder when upgrading. Check that the files are inside a single `zephyr` folder.

   ```text
   desktop-plugins/
   └── zephyr/
       ├── plugin.js
       ├── assets/backwater.jpg
       └── LICENSE
   ```

3. Reload Hermes and open **Settings → Plugins → Zephyr**. Select **Sky**, **Aurora**, **Gruvbox** or **Custom**. Try **Scene schedule** for automatic changes or the bookmark beside **+** for Smart Snippets.

For a manual install, copy [plugin.js](plugin.js) and [assets/backwater.jpg](assets/backwater.jpg) into the same layout. If you already have the painting, replacing just `plugin.js` is enough.

Zephyr migrates saved settings, pins and shelf entries on load. To roll back, restore your previous files and reload Hermes. Older versions may not recognise new settings or templates. See [compatibility and migration](docs/compatibility.md#portal--classic-compatibility-targets).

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

Change your look or hold a time of day in **Settings → Plugins → Zephyr**. The quick picker is also available in the System menu in Portal Simple and in layouts with a status bar.

### Gruvbox theme

*The Backwater* (C. W. Wyllie, 1903) behind tinted glass, dressed from gruvbox's own element table: cream text, green glass, amber accent.

Select **Gruvbox** in Zephyr settings. Set **Gruvbox tint** to 0 for the painting or raise it to reveal more of the desktop. **Choose wallpaper…** matches the colours and supplies a blurred wallpaper backdrop. Without a wallpaper or native window glass, the ground stays solid. Existing Glass settings migrate to Gruvbox with their colours and transparency preserved.

### Aurora and Custom

**Aurora** pairs an indigo night sky with stars and moving curtains of light. Choose clear weather for the strongest effect. Returning to Sky restores your previous time of day.

**Custom** uses your own picture. Open **Picture & glass** to adjust the image, colours and opacity, or import and export the theme as JSON.

## Interface

- **Portal layout.** A solid rail frames the tinted side panels and transparent chat. The new-chat wordmark and composer sit together in the centre. Messages fade at the scroll edges, and the composer stays readable over older replies.
- **Native controls.** Hermes handles tab cycling, the **Worked for** summary, narrow sidebars and window glass. Zephyr matches the model picker, menus and tooltips to your scene.
- **Wide floating sidebar.** At widths of 1024 px and above, switch between a docked sidebar and one that opens on hover.
- **Focus mode.** Hide navigation while keeping approvals and an exit button in reach. Assign a shortcut under **Keyboard Shortcuts** or use **Chat & motion**. An optional 46 rem reading column works alongside Hermes's own width choices.
- **Reply legibility.** Zephyr adds a soft fill behind assistant replies when needed for contrast. The target is 4.5:1. See [how contrast is measured](docs/reply-legibility.md).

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

## Adaptive Atmosphere

In **Settings → Plugins → Zephyr → Chat & motion**, choose **Off**, **Subtle** (default) or **Expressive**. Enable Background, Ambient status lights and Zephyr animations. **Preview effect** runs the selected setting on your window background for eight seconds. Press it again to stop.

If the focused chat is still waiting or working after 450 ms, the shared window background responds. Motion builds while you wait, reaches full speed during the reply and eases back to normal when the turn ends.

- **Sky** speeds up the clouds, up to 3.5× on Expressive. Rain, snow and the time of day keep their normal pace.
- **Aurora** speeds up the folds and sway of the northern lights, up to 4.5× on Expressive. Stars keep twinkling at their usual pace.
- **Gruvbox** gently zooms into the painting and deepens its colours. With glass enabled, the existing tint deepens instead.
- **Custom** uses the same picture treatment if you turn on **Use atmosphere on my picture**.

Approvals, clarification requests, inactive windows and reduced motion pause the response. Storms also pause it in Sky. Without WebGL, Sky and Aurora gently shift the framing and colour of the fallback background.

## New tabs that suggest

In genuinely blank new tabs or secondary drafts, a single **Pick up where you left off** row offers up to three recent sessions with open and dismiss actions, scoped strictly per `connectionId` and profile so concurrent profile switches never mix history.

It learns locally from session focuses and completed turns, keeps the visible snapshot steady while you read, excludes pinned, focused, hidden, or short quick chats (six messages or fewer, three of yours, never returned to on another day), and can be paused or forgotten per scope in **Settings > Plugins > Zephyr**.

## Settings

Choose **Sky**, **Aurora**, **Gruvbox**, or **Custom** in the appearance gallery under **Settings > Plugins > Zephyr**. Sky follows the sun or holds Dawn, Sunrise, Day, Sunset, or Night. Aurora holds night with clear weather initially and preserves your prior Sky phase on switch-back. Weather choices are remembered separately per look.

**Background** hides scenery while keeping the look’s colours; **Zephyr styling** toggles panels and materials independently; **Tint the accent** controls host accent handoff. Custom exposes its uploaded/URL/local picture editor and JSON round-trip. **Use Hermes appearance** restores your last valid host theme for the active profile and stops sky rendering while keeping chat preferences, Focus mode, margins, and snippets available.

**Reply legibility** in the appearance controls is on by default. Turning it off removes the reply fill and all nested-surface adjustments. The contrast model and measurement limits are in [the implementation report](docs/reply-legibility.md).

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

Zephyr uses your time zone to estimate a nearby city for Open-Meteo sunrise, sunset and weather requests. It does not request precise device location. Remote wallpaper URLs contact the image host. Session suggestions stay local to the connection and profile.

## For developers

- Modular sources live under `src/` (`src/styles/`, `src/home.js`, `src/snippets.js`, `src/sky-driver.js`, etc.), with generated engines in `sky/` and `recents/engine.js`.
- Run `npm run build` to regenerate the standalone ES module `plugin.js` (whose only external imports are `@hermes/plugin-sdk`, `react`, `react/jsx-runtime`, and `react/jsx-dev-runtime`).
- Run `npm run build && npm run check && npm test && npm run rig` with Node 24. Browser tests need Playwright, Chromium and pngjs. Point `ZEPHYR_PORTAL_SOURCE` at a Hermes checkout to exercise its runtime loader and SDK. Check for skipped tests before release.
- To package a release, update the version in `package.json`, rebuild, verify and commit the release files. Run `npm run package` in a Git checkout. It checks the build and creates a versioned install ZIP and SHA-256 file in `dist/` from the current commit. Run the [desktop smoke checks](docs/compatibility.md#desktop-smoke-checks) before publishing.

## Credits

The idea came from [hark.com](https://hark.com); Zephyr's sky is an independent build from a written description, no borrowed code. Weather from [Open-Meteo](https://open-meteo.com). *The Backwater* is by Charles William Wyllie (1859–1923), public domain, scanned full size.

MIT licensed. The Hark name belongs to its owners.

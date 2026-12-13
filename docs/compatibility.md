# Compatibility ledger

Target: the formulas and ordering of Dynamic Sky rebuild specification 1.0. Independent atmospheric colors are calibrated observations, while geometry and gate outputs are compatibility checks.

## Preserved behavior

- Explicit desktop-scene application; the factory starts in Sunnyvale with the base grade.
- Noncompounding lift; partial lift resets omitted exposure/saturation/vibrance factors to one.
- Cloud floor 7%, no upper clamp in the evaluator, simulator overrides distinct from direct weather-code changes, and sunny/ordinary deck caps of 0.30/0.75.
- Separate live/manual/simulator aerosol paths, compressed display AOD, physical excess reddening, and independent humidity turbidity.
- Fractional-day solar geometry, asymmetric below-horizon projection, designed horizontal solar sweep, approximate lunar ephemeris, base-date phase/seeds, nearest ±12-hour manual moon shift, and strict −5° body handoff.
- Date-override DST inconsistency between displayed hour and simulated-date solar offset.
- JavaScript rounding, wrapping 32-bit products and Mulberry32 seeds; no seed interpolation.
- Shared palette exposure adaptation; display-encoded downstream compositing; sequential versus simultaneous palette mixes exactly where specified.
- Gray dip, rose afterglow reusing the night carrier, monthly-dust purple/fan gates, wet suppression, and force flags that retain altitude timing.
- City-light ebb jump at 23:00; weather and time influence remain partial off switches.
- Fibrous cirrus, two nested domain warps, stationary physical-pixel grain, curtains instead of particles, enlarged halo, shifted halo center, logarithmic iridescence, seam-free ray noise, and distinct distance conventions.
- All 49 base uniforms, including the two-component scene time offset. Alpha null defaults to one, alpha zero remains zero; RGB is not premultiplied.
- Final dark-blue floor remains active at dial zero, after vignette/LUT and before grain/dither.

## Independent data and integration choices

| Area | Choice and consequence |
| --- | --- |
| Atmospheric dataset | Independent spherical single scattering plus empirical multiple-scattering closure; floating-point storage, per-view spectral calibration. No exact palette/body-color parity. |
| Night bake | Empirical diffuse light fades smoothly from bake elevation −8° to zero at −12°. This is an independent asset decision, not a reference equation. |
| Optional LUT | Identity 33³ strip is bound by default; amount zero. Caller can supply the missing custom image through `setLUT`. |
| Desktop time zone | Explicit America/Toronto instead of silently selecting the host machine zone. A caller can choose any IANA zone. |
| Evaluation instant | One immutable epoch per evaluation; eliminates mixed reads at midnight/DST. The documented date-offset mismatch is otherwise preserved. |
| Offset caching | Intl formatter instances are cached; the reference's 30-second offset cache/32-key eviction is omitted. |
| Animation rate | t starts at zero and advances 0.5 units per real second, providing slow visible drift and shape evolution. Manual hour and day playback do not accelerate cloud motion. |
| CPU scheduling | One evaluation per second, and immediately after input. CPU day playback runs each frame. No gate interpolation or weather/body crossfade. |
| Suspension | Hidden-tab and context-loss time do not accumulate; deltas are bounded to 100 ms. Reduced-motion preference pauses clouds initially unless the user explicitly selects motion. Pause/resume updates the URL so refresh preserves that choice. |
| Resolution | CSS window size × device pixel ratio, capped at DPR 2. No automatic render-scale adaptation. Grain uses the resulting physical pixel dimensions. |
| Color target | WebGL normalized RGBA drawing buffer in sRGB display space; shader emits already encoded display RGB. No extra gamma encode. Blending/depth disabled; `premultipliedAlpha:false`. |
| Scene UI | Added host controls, PNG and JSON exports, fullscreen, custom places, and two-minute day playback. No automatic weather feed, saved settings, terrain, particles, stars, or invented astronomical features. |
| API shape | Clean explicit scene/environment/tuning snapshots plus adapter vocabulary. `skyState` groups these values; it is not a drop-in copy of the original flat mutable object. Base grade constants are frozen. |
| Invalid input | Evaluator rejects nonfinite epochs/coordinates/manual hours; renderer rejects nonpositive/nonfinite dimensions; UI constrains percentages, coordinates, valid dates/zones and wraps hours. Unsupported simulator cover/wind fall back to scene values instead of propagating undefined. Other low-level values retain the specification's permissive arithmetic. |

## Visual contract

- Surface: interactive simulation, canvas first.
- User job: inspect the sky across time, weather, season and place.
- Reference family: quiet creative tool; all visual interest comes from the working simulation.
- Design source: supplied sky specification, empty repository, inferred restrained canvas-tool interface.
- Density: low over the sky, compact dock and optional scrollable inspector.
- Layout: full viewport canvas; small identity/location header; time/timeline/weather dock; optional atmosphere/location/information panels. Mobile dock reflows into three rows.
- CRUD create mode: not applicable.
- Required states: live/manual time, running/paused clouds/day, selected weather, open/closed panels, invalid location input, reduced motion, graphics loss/restoration and render failure.
- Forbidden tells: marketing hero, decorative dashboard cards, fake weather readings, stars/terrain/particles outside the reference, generic sunrise gradient replacing the atmosphere.
- Tokens: ink #20303d, secondary #596874, action #315d83, panel #f9fbfc, rule rgba(40,61,78,.13); Segoe UI Variable/Segoe UI; 16 px dock/panel radius, 8 px controls; translucent controls keep contrast independent of sky brightness.
- Verification: CPU anchor tests, real GPU pixel tests, desktop/mobile screenshots, all 18 fixed scenes in three aspect ratios.

## Assistant reply ground DOM contract

The default-on **Reply legibility** setting adds an independent `zephyr-reply-ground` sheet only when the shared material solver finds a body-text contrast below 4.5:1. At zero alpha or with the setting off, that sheet is absent. Hermes appearance and light themes use native foreground/background colours; Zephyr does not assume light ink there.

- `[data-slot='aui_assistant-message-content']` owns the fill, including streaming markdown, thinking/activity, and `.zephyr-work-summary`. The shell must remain assistant-only. No width, margin, overflow or message animation is added; the wash adds `padding-block: 0.4rem` and a `0.6rem` inline-end gutter (the host's left text indent is untouched) so glyphs never meet its edge or the corner radius.
- `pre`, nested `pre code`, markdown wrappers, tables and blockquotes inside that shell lose redundant fills. Code/diff/open-tool/clarify/snippet cards and generic transcript widget cards keep their existing ground, with the extra lift removed. Tool command wells and inner code/diff widget backgrounds become transparent.
- Assistant action/feedback slots inside the shell share its ink. Direct action/feedback children of `[data-slot='aui_assistant-message-root']` receive the same fill as a separate small cluster. Other host action arrangements require validation against the live DOM.
- User-message roots, edit containers, composer, sidebar, home and transient overlays are not selected.

The host sky wrapper exposes a cadence-only `backdrop(bounds)` read of its existing retained framebuffer; engine modules, shader math, uniforms and frame scheduling are unchanged. The picture path derives samples from decoded image bytes and current skin controls. See [reply legibility](reply-legibility.md) for the sampling limits and the surface checklist.

## Portal & Classic Compatibility Targets

| Target | Revision | Scope & status |
| --- | --- | --- |
| Hermes Desktop **Portal** (Simple & Advanced) | `2e0157dd93` | Primary v1.5 target. Uses `data-shell="portal"`, the composer dock, zone panes and native plugin contributions. |
| Hermes Desktop **Classic** | `v1.0.1` (`1432f26`), `main` (`b34a0c1`) | Supported via isolated `html:not([data-shell='portal'])` backdrop/chrome adapters without interfering with Portal. |
| Gateway-served `hermes webapp` | Shared renderer | Shares DOM & plugin ESM contract; discovery/file-bridge differences and clipboard/picker fallbacks require live gateway smoke verification. |

## Feature Migration Map (Portal Revamp)

| Feature area | Fate | Details & host-gap fallback |
| --- | --- | --- |
| Sky, Aurora, Gruvbox (`backwater.jpg`), Custom picture | **Keep** | Single live sky canvas/backdrop layer per eligible window; skips transparent helper windows (`?win=overlay`, `hud`, `quick`, `wake`); renders in secondary windows (`?win=secondary`). Zero writes to `hermes.desktop.translucency.v2`. |
| Adaptive assistant reply contrast | **Keep** | Injects `zephyr-reply-ground` only when body contrast drops below 4.5:1; skips night/dark themes that already pass natively and leaves user bubbles/composer/overlays alone. |
| Appearance theme handoff | **Keep** | Registers one stable `zephyr-sky` entry in `themes`; “Use Hermes appearance” or choosing a native theme restores the last valid profile theme, clears accent overrides, and stops sky rendering while preserving snippets, pins, and legibility preferences. |
| Finished work (`Worked for`), tab cycling, narrow sidebar, native translucency, global form chrome | **Use Hermes** | Removed Zephyr’s parallel work fold/prompt-hash timer, `Ctrl/Alt+Arrow` document interceptor, duplicate 640px close timer, Sessions/Bots sliding toggle, status footer transplant, global radius scalar, focus-ring removal, and exit ghosts. |
| Focus mode & 46rem reading width | **Keep / Scoped** | `zephyr.focusMode` registers with `defaults: []` (no `⌘.`/`Ctrl+.` collision with `nav.commandCenter`), shows an accessible exit pill (`#zf-focus-pill`), and leaves approvals visible; rules live in `MOTION_CSS` so both features work even under native Hermes appearance or when styling is off. |
| Wide hover floating sidebar (`>= 1024px`) | **Split** | Engages at Portal’s wide breakpoint without hijacking `Cmd/Ctrl+S`; respects `zephyr.arc.v1` (`0` pinned); falls back to Hermes’s standard sidebar reveal if a host build omits an identifiable sidebar pane. |
| Session tabs & secondary-tab open | **Split / Host gap** | Session tab pills scope away from `[data-zone-pane='sessions']` and no longer filter out `data-slot="pane-tab"`. Sidebar row clicks delegate to `host.openSession` (replacing non-blank secondary split tabs directly requires an upstream targeted open intent). |
| Never auto-fold finished work & global motion toggle | **Partial / Split** | Legacy `collapseWork` storage value is retained for rollback without showing a misleading no-op switch; `motion` toggle is explicitly labeled and scoped to Zephyr’s gallery, drawer, shelf, focus, and ambient effects. |
| `::snippet` cards, preview drawer & two-group Shelf | **Keep / Host gap** | `::snippet` cards, dockable `panes` library (`hideOnly: true`), keyboard/Escape preview drawer, `host.composer.insertText` + clipboard fallback, `above`/`below` shelf (4 tiles each), HTML5 DnD + resize/keyboard controls work cleanly. Typed status tiles (`gateway`, `model`, `cwd`, `tokens`) remain interactive; arbitrary third-party status items show saved label/order, a **Check System status** / Settings link, and remove action. |
| Scoped “Pick up where you left off” | **Keep** | Single up-to-3 row scoped per `connectionId::profile`; discards stale async fetches across switches; promotes legacy unowned records only on unique ID match. |
| Inline HTML `::preview` shrink fix | **Keep while needed** | Narrow `MutationObserver` shim (`src/preview-shim.js`) rewrites Hermes’s exact `Math.max(d.scrollHeight, b.scrollHeight)` expression inside sandboxed `srcdoc` frames so collapsing cards shrink below the default viewport height. |
| Scene schedule | **New** | Up to 12 local changes by time, sunrise or sunset. Scheduling starts off. Manual overrides expire at the next change. |
| Adaptive Atmosphere | **New** | The focused turn drives the shared backdrop. WebGL accelerates cloud drift or aurora movement. Pictures and fallback gradients adjust framing and colour. Glass changes tint. Reduced motion disables the response. |
| Smart Snippets | **New** | Templates live under each connection and profile. Use the composer bookmark, the **+** menu or **Fill Zephyr snippet**. Insertion leaves the draft unsent. |

## Storage Schema v2 & Rollback

1. **Upgrade.** Keep the `zephyr` directory and plugin ID. On load, `migrateStorage()` converts legacy Glass opacity to Gruvbox tint, validates saved preferences, deduplicates pins and normalises shelf entries. The storage schema stays at version 2, separate from the plugin version.
2. **Rollback.** Back up the previous plugin files outside the watched directory. Restoring them and reloading Hermes reverts the code. Settings live in Hermes storage, so restoring files does not reverse normalisation or make new template features available in older versions.
3. **Teardown**: On unload, disable, or double hot-reload, Zephyr aborts in-flight fetches (`AbortController`), clears all timers, listeners, observers, WebGL/DOM backdrops, `#zephyr-motion-style`, `#zephyr-sky-style`, `#zephyr-snippet-style`, `#zephyr-home-style`, and `#zf-focus-pill`.

## Verification for v1.5.0

- `npm run check` verifies the generated module, its allowed imports and the embedded engines.
- `npm test` passed all 200 tests with browser tooling and all three Hermes source snapshots available. The real loader and SDK checks covered Portal `2e0157dd93`, Hermes v1.0.1 `1432f26` and `b34a0c1`. These check import rewriting and named SDK exports.
- Chromium fixtures covered the landing screen, composer, side panels, settings, menus, tooltips, response animation, cloud and aurora speed, painting transitions, scroll fades and sky contrast.
- `npm run rig` passed 51 checks with a mock WebGL context. It checks plugin wiring, shader setup, weather uniforms, fallback and cleanup.

### Rendering and streaming performance

The plugin keeps the same quality presets, frame cadence, star count, blur and work speeds. Aurora computes curtain noise once per row and column using a five-row float texture when WebGL supports it. This costs about 56 KiB per sky renderer and one small draw per Aurora frame. An unsupported framebuffer or shader falls back to evaluating the same equations directly. Pinned scenes reuse their atmospheric colours until the time, location, weather or settings change.

A local Chromium SwiftShader comparison used `7085229` as the baseline. Both builds ran at 1280 × 720 on Balanced with 5 px blur, partly cloudy Sky or clear Aurora, and a fixed Toronto clock. Each of three runs per build and scene had six warm-up frames followed by 48 frames spanning idle, Expressive and cooldown. Timings below are median milliseconds per frame across 18 batches of eight frames, including a pixel readback after each batch. All six sampled frames per scene matched the baseline byte for byte. These figures describe a software renderer. Hardware and desktop compositing costs vary.

| Scene | Baseline | Optimized |
| --- | ---: | ---: |
| Sky | 35.3 ms | 31.4 ms |
| Aurora | 66.0 ms | 48.6 ms |

With 500 existing message groups and 30 streamed text updates spaced 56 ms apart, sidebar geometry reads fell from 90 to zero in Sky, Aurora and Gruvbox. Calls to `document.querySelector` and `document.querySelectorAll` fell from 150–156 to zero during the same updates. Local checks still run when nodes change. The browser tests also verify that approval cards, replaced sidebars and composer lights still respond.

## Desktop smoke checks

The following need a running Hermes installation.

1. Extract the ZIP into `<HERMES_HOME>/desktop-plugins/`. Reload twice and confirm there is one Zephyr settings entry and one background. Check saved pins and the Gruvbox painting.
2. Try Simple and Advanced layouts. Open a split chat, toggle the sidebar and check the model picker, tooltips, attachments and composer at narrow widths.
3. Start a slow reply. Check the waiting animation, the transition to streaming and the approval prompt. Switch chats and check that the effect follows only the focused session.
4. Insert a template from the bookmark and verify the text stays in the intended draft. Set a scene change, temporarily override it and resume the schedule.
5. Check GPU rendering and native window glass on the target OS. Verify that disabling Zephyr restores Hermes styling and that a second window keeps its own focus state.

The gateway web app still needs separate checks for plugin discovery, clipboard fallback and local picture selection.

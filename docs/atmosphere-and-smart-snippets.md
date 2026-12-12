# Zephyr design notes for Adaptive Atmosphere and Smart Snippets

These original design notes target Hermes Desktop Portal at `2e0157dd93`. See the [current controls](../README.md#smart-snippets) for the implemented behavior. The shipped version uses CSS details in the focused chat. The Backwater reflections sit near the lower margin and do not track the painting’s crop.

## Adaptive Atmosphere

**Let the scenery respond once, then quiet down while the user reads.** The best moment for a visible effect is the pause after sending a message. The most useful cue is the instant motion comes to rest when Hermes needs a decision.

### Three directions considered

| Direction | What the user sees | Decision |
| --- | --- | --- |
| React to each token or tool | A ripple follows each update | Skip. Model speed and batches produce irregular flashes. |
| Change the whole scene | The sky darkens during work, then returns | Skip. A user who pinned noon or scheduled sunset should keep it. |
| Move a detail that belongs to each scene | One breeze, a fold in the aurora, a reflection on water | Choose this. Leave the reading column, weather, window frame and text contrast stable. |

### One turn, from send to rest

| Scene | Waiting for the first response | While busy after the first response | Approval or clarification | End of turn |
| --- | --- | --- | --- | --- |
| **Sky** | A long, low-contrast wisp gathers at the upper left, echoing the two trails around the Hermes wordmark. | The wisp drifts downwind over 14–20 seconds. Once it exits, normal cloud motion takes over. | The breeze settles. A small patch of warm light stays beside the relevant card. | The trailing edge feathers away over 1.6 seconds. Daylight stays at the same brightness. |
| **Aurora** | A single fold gathers near the outer edge of the green curtain. Stars stay steady. | A violet seam travels along the fold, then the curtain returns to its usual movement. | The seam stops. A still mint reflection marks the side nearest the question. | The fold opens once, then dissolves back into the existing curtain over two seconds. No starburst. |
| **Gruvbox · Backwater** | A fine copper reflection appears on the water. | Two short broken reflections drift apart very slowly. The painting itself remains still. | A stationary amber glint rests near the prompt. | Reflections narrow to a line and disappear like a wake settling. |
| **Gruvbox · Tint** | Warmth gathers in the outer glass edge. | A faint band of brass moves across the glass once. | A still amber rim sits beside the request. | The edge cools to the saved tint. Keep the desktop and wallpaper untouched. |
| **Custom** | Use the chosen accent in a small, diffuse reflection at the outer margin. | The reflection moves a few pixels and settles. | A single static highlight follows the card. | The reflection recedes. Never infer a horizon, face or bright spot from a user's photo. |

For the painting, align the reflection to the original artwork's crop. If the water falls outside the viewport, use the glass treatment. For Custom, make the effect opt-in with a preview. For every theme, the existing Hermes question or approval card remains the readable, actionable cue.

### Give each Sky phase its own character

| Phase | Detail |
| --- | --- |
| Dawn | Two lavender threads separate briefly in the upper haze. |
| Sunrise | A peach-colored edge catches the underside of a thin cloud. |
| Day | Cool blue translucent strands pass through open sky. Use a slightly darker strand on bright clear days. |
| Sunset | A trace of copper follows the softest cloud edge. No disc or straight horizon line. |
| Night | A slate-blue thread becomes visible between stars, then recedes. Avoid bright trails that look like notifications. |

Live Sky chooses the variant for its current phase. Cloudy or foggy skies get a small change in haze density. Rain keeps its existing speed and direction. During storms, skip additional movement. Never alter a weather setting to signal activity.

### Behavior worth prototyping

- **Fast replies.** Wait 450 ms before starting. Skip the effect for a turn that ends sooner. A long run gets one gesture, then the existing subtle activity indicator carries the rest.
- **Accurate states.** In `src/agent-light.js`, use Hermes's focused `awaitingResponse` for the initial wait and `busy` for work. Neither signal reveals internal reasoning. Give visible approval and clarification cards priority. A transition to idle indicates that work stopped. Treat a stop, failure or disconnection neutrally, without a success animation.
- **Several chats.** Only the focused pane conducts the background. Other sessions keep tab indicators through `busyBySession`. Do not play a finish effect on a focus change. Bind delayed effects to session identity and cancel them if focus moves.
- **Schedule changes mid-turn.** Let the scheduled fade finish, then reflect the current state in the new scene. Never replay the initial gesture. A manual scene choice follows the same rule.
- **Accessibility and performance.** Offer Off, Subtle and Expressive with Subtle as the first prototype. Start at 2–4% opacity at the margins. Test the brightest day, storm, light wallpaper and small panes against the reply contrast target of 4.5:1. Reduce or remove an effect that hurts contrast. Keep motion off for reduced motion, hidden or unfocused windows, and when the scenery is disabled. Reuse the existing render clock and frame cap. Avoid a second canvas. Provide a static cue when WebGL is unavailable.
- **Keep the composer clean.** Reuse the existing agent lighting setting, avoid stacking two effects, and keep all ornament away from the input's bottom edge. No colored progress bar.

**First prototype.** Try Sky and Aurora with one 12-second reply, one approval and a two-pane focus change. If the user notices a cue while waiting and can then read without watching it, extend the treatment to the other looks.

## Smart Snippets

**Turn a useful prompt into a small reusable form.** Keep the original pinned card intact. The user explicitly creates a template from it, which prevents ordinary code containing braces from suddenly behaving like a form.

### An everyday workflow

1. A developer pins a helpful review prompt from the transcript. In the existing Snippets pane they choose **Make template**, select a phrase and choose **Make field**. A preview highlights each occurrence.
2. They save **Review a change** and place it on the existing shelf. A small “2 fields” label distinguishes it from a plain snippet.
3. On a blank tab they click the tile. In an existing chat they can use **+ → Insert Zephyr snippet** or the command palette. Both open the same form.
4. They type a file path, pick **Accessibility** and see the completed prompt update below the fields. They can keep the current draft and attachments.
5. **Insert into draft** appends one editable paragraph to the originating composer. Hermes retains control of sending. If the original chat closed, offer **Copy** or **Choose another chat**.

Example saved text

> Review {{file}} for {{focus}}. Give the smallest safe change and one regression test for {{file}}.

The form asks once for **File** and once for **Focus**, even though the file appears twice. Focus offers Correctness, Accessibility or Performance. The saved default is Correctness. After filling the form, the preview reads

> Review src/settings.js for Accessibility. Give the smallest safe change and one regression test for src/settings.js.

### How it fits Hermes

| Existing surface | Proposed change |
| --- | --- |
| Transcript snippet card | Keep Pin, View and Attach. Put Make template inside the existing preview drawer, away from everyday card actions. |
| Dockable Snippets pane | Add New template and a search filter for templates. Let users edit, duplicate, preview and pin to the existing shelves. Plain pins keep their current behavior. |
| Blank-draft shelves | Reuse the existing four slots per row. Click to fill. Store a template reference so edits reach every tile. Keep the Hermes wordmark and intentional empty space. |
| Composer attachment menu | Reuse the existing Insert Zephyr snippet contribution. The one-pin shortcut still inserts a plain card immediately. A template always opens the form, even when it is the only pin. |
| Command palette | Offer Fill snippet, searchable by title. Avoid claiming a slash command, global shortcut or extra permanent toolbar button. |
| Preview drawer | On wide screens show fields alongside a live preview. On narrow screens stack them in the existing drawer with the action row reachable above the keyboard. Tab advances, Escape cancels, and focus returns to the trigger. |

### Three workflows beyond a single prompt

- **Bug triage.** Fill in expected behavior and actual behavior, then attach the screenshot through Hermes's native attachment control. The template can refer to an attached image, but should never claim it attached one.
- **Review plus house style.** Select a review template and a plain checklist in the existing multi-select pane. Show one combined preview. Ask once for each shared field with identical definitions, separate conflicting fields, and append the result as one block in the chosen order.
- **End-of-day handoff.** Pin a handoff template below the composer. Choose an audience and fill in a blocker. An optional **Use workspace folder** button shows the folder name before insertion. Keep paths, chat history, clipboard contents and previous answers out of automatic defaults.

### Boundaries for a first release

- Support short text, multiline text and choices. Store defaults and required flags as field definitions. Keep placeholders simple, allow escaped braces, substitute literal values once, and flag missing fields inline. No scripts, nested expressions or implicit file reads.
- Store template definitions separately from legacy pins. Scope them by connection and profile. Keep entered values in memory for this invocation only. Include the filled body in the draft, omitting editing labels, source metadata and field definitions.
- Capture the originating composer address, connection and profile on open. Use the existing session-bound insert callback where available or `host.composer.insertText(address, text, { mode: 'block' })`. Hermes supports stored or runtime session IDs and the fresh draft address `'new'`. Revalidate the target before inserting. Never fall back silently to whichever tile now has focus. Disable repeat clicks while waiting for acknowledgement.
- Test with two simultaneous chats, a profile switch, a closed target, an unsent draft containing attachments, duplicate fields, literal braces in code and a keyboard-only user. Keep ordinary snippets one click away.

**First release candidate.** Start with Make template, a fill form, draft preview and insertion from the existing shelf and attachment menu. Add batch forms and context buttons after single-template routing is reliable.

## Source references

The relevant Zephyr modules are `src/agent-light.js`, `src/styles/motion.js`, `src/sky-driver.js`, `src/snippets.js`, `src/home.js` and `src/schedule.js`. The Hermes integration points are in [the Portal SDK](https://github.com/NousResearch/hermes-agent/blob/2e0157dd93/apps/desktop/src/sdk/index.ts) and [composer routing](https://github.com/NousResearch/hermes-agent/blob/2e0157dd93/apps/desktop/src/sdk/composer.ts).

// Radix and the model picker's provider, sort and help layers mount separately
// under body. Give each layer the same local tokens without recoloring dialogs.
export const portalMenuCss = root => {
  const menus = `${root} :is(
    [data-slot='dropdown-menu-content'], [data-slot='dropdown-menu-sub-content'],
    [data-slot='context-menu-content'], [data-slot='context-menu-sub-content'],
    [data-slot='select-content'], [data-slot='popover-content']:not([data-variant='accent']),
    [data-slot='composer-completion-drawer'], [data-slot='model-picker-filter-menu'],
    [data-slot='model-picker-provider-menu'], [data-slot='benchmark-help-popover']
  )`
  const picker = `${root} [data-slot='dropdown-menu-content']:has([data-slot='model-picker-filter-bar'])`
  const tools = `${root} [data-portal-composer] .portal-composer-tools`
  const pill = `${tools} :is([data-testid='model-pill'], [data-testid='reasoning-pill'])`
  return `
    ${menus} {
      --popover-surface: color-mix(in srgb, var(--zf-m-solid) 95%, var(--zf-highlight));
      --portal-text-primary: var(--zf-ink-0);
      --portal-text-secondary: var(--zf-ink-1);
      --portal-text-tertiary: var(--zf-ink-2);
      --portal-stroke-hairline: var(--zf-edge);
      --portal-focus-ring-color: var(--zf-highlight);
      --portal-raw-ink-90: var(--zf-ink-1);
      --portal-raw-ink-60: var(--zf-ink-2);
      --portal-raw-ink-10: var(--zf-edge-strong);
      --mp-ink-90: var(--zf-ink-1);
      --mp-ink-4: var(--zf-hover);
      --mp-ink-10: var(--portal-surface-floating-hover);
      --mp-ink-12: color-mix(in srgb, var(--zf-highlight) 19%, transparent);
      --ui-control-active-background: var(--portal-surface-floating-hover);
      background: var(--popover-surface);
      color: var(--zf-ink-0);
      border-color: var(--zf-edge-strong);
      border-radius: .625rem;
      box-shadow: 0 12px 32px rgba(0, 0, 0, .28), 0 2px 6px rgba(0, 0, 0, .14);
      backdrop-filter: none;
    }
    ${root} :is([data-model-picker-surface='true'], .mp-menu) { --portal-radius-control: .375rem; }
    ${picker} [data-kb-active] { background-color: var(--portal-surface-floating-hover); }
    ${picker} .mp-favorite-star[data-favorite='true'] { color: var(--zf-highlight); }
    ${picker} .mp-search:focus-within { border-color: var(--zf-highlight); }
    ${root} .mp-menu .mp-option-check-icon, ${root} .mp-help-panel .mp-help-link { color: var(--zf-highlight); }
    ${pill} {
      --portal-raw-ink-90: var(--zf-ink-1);
      --portal-text-primary: var(--zf-ink-0);
      --portal-raw-ink-4: var(--zf-hover);
      --portal-raw-ink-10: var(--portal-surface-floating-hover);
    }
    ${pill}:is([aria-expanded='true'], [data-state='open']) { color: var(--zf-highlight); }

    /* A long cached price or discount can otherwise push the checkmark
       past the clip edge. Let the price wrap before the model name shrinks. */
    ${picker} [data-slot='model-price'] {
      max-width: 100%;
      flex-wrap: wrap;
      overflow-wrap: anywhere;
    }
    ${picker} [data-slot='dropdown-menu-sub-trigger'] > span:has(> [data-slot='model-price']) {
      min-width: 0;
    }
    @container model-picker (max-width: 20rem) {
      ${picker} [data-slot='dropdown-menu-sub-trigger']:has([data-slot='model-price']) { flex-wrap: wrap; }
      ${picker} [data-slot='dropdown-menu-sub-trigger'] > span:has(> [data-slot='model-price']) {
        order: 1;
        flex-basis: 100%;
      }
    }
    @container model-picker (max-width: 17rem) {
      ${picker} .mp-bar { display: grid; grid-template-columns: auto minmax(0, 1fr); }
      ${picker} .mp-search { grid-column: 1 / -1; }
      ${picker} .mp-provider-trigger { width: 100%; }
    }
    /* Keep the original touch sizing and the host's compact filter breakpoint.
       Radix still controls placement, height and the available-width ceiling. */
    @media (hover: hover) and (pointer: fine) {
      ${root} [data-model-picker-surface='true'] { --portal-type-ui-size: .8125rem; }
      ${pill} {
        font-size: .8125rem;
        padding-inline: .5rem .375rem;
        gap: .25rem;
      }
      ${picker} {
        width: min(23.5rem, calc(100vw / var(--browser-ui-scale, 1) - 2rem));
        min-width: 0;
      }
      ${picker}:has([data-slot='model-price']) {
        width: min(25rem, calc(100vw / var(--browser-ui-scale, 1) - 2rem));
      }
      ${picker} .mp-bar { gap: .375rem; padding: .375rem; }
      ${picker} :is(.mp-search, .mp-control) { height: 2.125rem; }
      ${picker} :is(.mp-search-input, .mp-control), ${root} .mp-menu .mp-option {
        font-size: .8125rem;
      }
      ${picker} .mp-filter-trigger { min-width: 0; }
      @container model-picker (max-width: 360px) {
        ${picker} .mp-filter-trigger { width: 2.125rem; }
      }
      ${picker} :is([data-slot='dropdown-menu-item'], [data-slot='dropdown-menu-sub-trigger']):not([data-model-picker-heading]) {
        min-height: calc(2rem - 2 * var(--portal-row-trim, 0px));
        gap: .4375rem;
        font-size: .8125rem;
      }
      ${root} .mp-menu .mp-option { height: 2rem; }
      ${root} .mp-menu .mp-sort-groups { gap: .75rem; }
    }
  `
}

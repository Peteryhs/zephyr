// Portal's provider buttons already bleed to the card's inline edges and pad
// their content back to the page text line. The intermediate row wrappers add
// 4px block padding on each side, leaving gaps around hover/featured bands.
// Remove those gaps only for interactive rows; keep labels and actions spaced.
export const settingsInsetsCss = () => [
  "html:root[data-shell='portal'][data-hermes-theme='zephyr-sky'][data-zf-chrome='on'] .portal-provider-list > .portal-provider-row:not(.portal-provider-row-action, .portal-provider-row-label) {",
  '  padding-block: 0;',
  '}',
  // ConnectedProviderRow has a grid with a separate trailing action group.
  // Its legacy pr-2 adds 8px beyond the card's own text inset.
  "html:root[data-shell='portal'][data-hermes-theme='zephyr-sky'][data-zf-chrome='on'] .portal-provider-list > .portal-provider-row > .portal-row-bleed-hover > .grid > .flex.pr-2 {",
  '  padding-right: 0;',
  '}'
]

const paths = {
  inspect:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6m-3-3v6',
  wave:'M2 12h5l3-8 4 16 3-8h5',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  tune:'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4h4v4H9zM14 10h4v4h-4zM6 16h4v4H6z',
  book:'M4 3h16v18H4zM8 3v18M11 8h6m-6 4h5',
  open:'M2 19V5h8l3 3h8v3M2 19l3-8h18l-3 8Z',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3h.01',
  check:'m4 12 5 5L20 6',play:'M6 4v16l14-8Z',pause:'M8 5v14m8-14v14',
  step:'M5 5v14l10-7ZM19 5v14',reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  stop:'M5 5h14v14H5Z',code:'m7 6-5 6 5 6m10-12 5 6-5 6M14 3l-4 18',
  panel:'M3 4h18v16H3ZM15 4v16',terminal:'m4 5 7 7-7 7m9-1h7',
  trash:'M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15M10 10v7m4-7v7',
  down:'m5 9 7 7 7-7',chip:'M5 5h14v14H5ZM9 9h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  bulb:'M9 17h6c0-4 4-4 4-9a7 7 0 0 0-14 0c0 5 4 5 4 9Zm0 4h6',
  gauge:'M3 18a10 10 0 1 1 18 0ZM12 14l5-6M6 11h1m5-5v1'
}
export function icon(el,key) {
  el.querySelector('svg')?.remove()
  el.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>')
  if (!el.title) el.title = el.getAttribute('aria-label') || el.textContent
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon))

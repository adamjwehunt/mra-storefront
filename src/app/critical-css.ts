// Critical masthead CSS, inlined in <head> so it applies at FIRST paint —
// before the external stylesheet finishes downloading.
//
// Why this exists: the homepage preloads the masthead banner (priority). Under
// Lighthouse throttling that tiny image is ready before the larger CSS chunk, so
// the browser paints the banner at its 840px height ATTRIBUTE inside an unstyled
// masthead, then collapses it to ~167px once the stylesheet applies — an
// 844px→290px masthead collapse. Reproduced with scripts/qa/cls-trace.mjs
// (4x CPU + Slow 4G, cold cache): the geometry timeline shows the masthead at
// 844px before styling and 290px after; this reservation removes that frame.
//
// These rules RESERVE the same geometry the external stylesheet sets, so the
// cascade is a no-op once the external CSS loads (no second shift). They are
// copied verbatim from globals.css; layout-critical-css.test.ts keeps the key
// values in sync.
//
// Scope note: this covers the MASTHEAD only. A separate, smaller residual shift
// exists — the gallery grid parses in after the header under heavy throttle,
// pushing the footer — but reserving the grid's slot heights here did NOT reduce
// the measured throttled CLS (the shift is HTML-parse timing over the throttled
// link, not CSS-application timing), so grid rules were left out to avoid a large
// drift-prone inline block for no measured benefit.
export const CRITICAL_CSS = `
*{box-sizing:border-box}
body{margin:0}
img{display:block}
:root{--viewport:min(100vw,1920px)}
.site-masthead{position:relative;display:grid;width:calc(var(--viewport) - 2.5rem);min-height:214px;place-items:center;padding:1.5rem 0;margin-inline:auto}
.wordmark--masthead{position:relative;display:block;width:min(666px,58vw);aspect-ratio:4 / 1;isolation:isolate}
.wordmark--masthead img{width:100%;height:auto}
@media (max-width:900px){.site-masthead{min-height:0;padding:1rem 0}.wordmark--masthead{width:min(666px,calc(100vw - 2.5rem))}}
@media (min-width:701px) and (max-width:900px){.wordmark--masthead{width:min(630px,calc(100vw - 2.5rem))}.site-masthead{padding-top:1rem}}
@media (max-width:700px){.site-masthead{min-height:0;padding:1rem 0 .6rem}}
`.trim();

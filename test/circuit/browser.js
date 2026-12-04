#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// circuit.js in Chromium and Firefox (test/harness.js): fences and listings
// drawn in place, with the fence kept, hidden, and its id on the drawing;
// lines in the theme's text colour and open shapes in its background, in
// light, dark and print; labels, formulas as MathML, inside the drawing's
// bounds; a schematic that does not read kept, with its error after it and
// circuit.error in the diagnostics; nothing a strict policy refuses; and
// the page's ?symbols=iec, which a schematic's own setting overrides; a
// theme's colours (Nord, a copy of Luccet/themes's) under a strict policy.
//
//   LUCCET_ROOT=…/luccet node test/circuit/browser.js [--browsers=…] [--filter=TEXT]
'use strict';

const h = require('../harness');

// In the page: a custom property resolved as rgb(), the colours a drawing's
// lines and open shapes are painted in, and its texts' boxes against its own.
const PAGE = () => {
  const rgb = (k) => {
    const s = document.createElement('span');
    s.style.color = `var(--t-${k})`;
    document.querySelector('main.luccet').append(s);
    const c = getComputedStyle(s).color;
    s.remove();
    return c;
  };
  const paint = (sel) => {
    const svg = document.querySelector(`${sel} > svg`);
    return {
      line: getComputedStyle(svg.querySelector('.t-circuit-line')).stroke,
      open: svg.querySelector('.t-circuit-open') ? getComputedStyle(svg.querySelector('.t-circuit-open')).fill : null,
    };
  };
  const outside = (sel) => {
    const svg = document.querySelector(`${sel} > svg`).getBoundingClientRect();
    return [...document.querySelectorAll(`${sel} > svg foreignObject > div > span`)]
      .map((s) => [s.textContent, s.getBoundingClientRect()])
      .filter(([, r]) => r.width === 0 || r.left < svg.left - 2 || r.right > svg.right + 2 || r.top < svg.top - 2 || r.bottom > svg.bottom + 2)
      .map(([t, r]) => `${t} at ${Math.round(r.left - svg.left)},${Math.round(r.top - svg.top)} ${Math.round(r.width)}×${Math.round(r.height)} in ${Math.round(svg.width)}×${Math.round(svg.height)}`);
  };
  window.__ci = { rgb, paint, outside };
};

const DRAWN = () => ['#div', '#lst > .t-circuit', '#chip'].every((s) => document.querySelector(`${s} > svg`));

async function smoke(page, ctx, scheme) {
  await h.expect(page, DRAWN, 'the three schematics drawn');
  const r = await page.evaluate(() => {
    const div = document.querySelector('#div');
    const pre = div.querySelector(':scope > pre');
    const bad = document.querySelector('pre#bad');
    return {
      wrapper: `${div.tagName} ${div.className} ${div.getAttribute('data-pos')}`,
      pre: `${pre.hidden} ${pre.id || 'no id'} ${pre.querySelector('code').className}`,
      listing: document.querySelector('figure#lst > .t-circuit > pre[hidden] > code.language-schematic') ? 'yes' : 'no',
      math: document.querySelectorAll('#div > svg foreignObject math').length,
      bad: bad && `${bad.hidden} ${bad.nextElementSibling.className}: ${bad.nextElementSibling.textContent}`,
      parts: [...document.querySelectorAll('#div > svg g[data-part]')].map((g) => g.getAttribute('data-part') + (g.getAttribute('data-name') ? ` ${g.getAttribute('data-name')}` : '')),
      dots: document.querySelector('#div > svg .t-circuit-dots') ? 'dot' : 'none',
      label: document.querySelector('#div > svg').getAttribute('aria-label'),
    };
  });
  if (!/^DIV t-circuit \d+:1$/.test(r.wrapper)) throw new Error(`the wrapper: ${r.wrapper}`);
  if (r.pre !== 'true no id language-circuit') throw new Error(`the fence: ${r.pre}`);
  if (r.listing !== 'yes') throw new Error('the listing is not drawn in its figure');
  if (r.math !== 4) throw new Error(`${r.math} formulas in the divider, expected 4`);
  if (r.bad !== 'false t-error t-circuit-error: This circuit cannot be drawn: line 2 (R2: resitor down): resitor is not a part; did you mean resistor?') throw new Error(`the broken fence: ${r.bad}`);
  if (JSON.stringify(r.parts) !== JSON.stringify(['resistor R1', 'resistor R2', 'ground', 'wire', 'terminal Vin', 'terminal'])) throw new Error(`the parts: ${JSON.stringify(r.parts)}`);
  if (r.dots !== 'dot' || r.label !== 'Circuit: resistor R1, resistor R2') throw new Error(`the junction's dot, the label: ${r.dots}, ${r.label}`);
  const errors = ctx.diagnostics.filter((d) => d.code === 'circuit.error');
  if (errors.length !== 1 || !/resitor is not a part/.test(errors[0].message) || errors[0].hint !== 'did you mean resistor?') throw new Error(`the diagnostics: ${JSON.stringify(ctx.diagnostics)}`);
  const out = await page.evaluate(() => [...window.__ci.outside('#div'), ...window.__ci.outside('#lst > .t-circuit'), ...window.__ci.outside('#chip')]);
  if (out.length) throw new Error(`texts outside their drawing: ${out.join('; ')}`);
  // The bounds luccet.circuit guesses, which the page grows to fit its texts,
  // are near enough for a drawing made without a page.
  const grown = await page.evaluate(() =>
    ['#div', '#lst > .t-circuit', '#chip'].map((s) => {
      const w = document.querySelector(s);
      const [x, y, width, height] = /viewBox="(-?\d+) (-?\d+) (\d+) (\d+)"/.exec(window.luccet.circuit(w.querySelector('code').textContent).svg).slice(1).map(Number);
      const vb = w.querySelector(':scope > svg').viewBox.baseVal;
      return Math.max(x - vb.x, y - vb.y, vb.x + vb.width - (x + width), vb.y + vb.height - (y + height));
    }),
  );
  if (grown.some((g) => g > 6)) throw new Error(`the guessed bounds grown by ${grown.join(', ')} px`);
  const colours = async (when) => {
    const c = await page.evaluate(() => ({ ...window.__ci.paint('#div'), fg: window.__ci.rgb('fg'), bg: window.__ci.rgb('bg') }));
    if (c.line !== c.fg || c.open !== c.bg) throw new Error(`${when}: lines ${c.line}, open shapes ${c.open}; the theme's text ${c.fg}, background ${c.bg}`);
    return c;
  };
  const screen = await colours(scheme);
  await page.emulateMedia({ media: 'print' });
  await colours(`${scheme}, in print`);
  await page.emulateMedia({ media: 'screen' });
  ctx.note(`${scheme}: lines ${screen.line}; guessed bounds grown by ${grown.join(', ')} px`);
}

const TESTS = [
  {
    name: "the smoke page: a fence, a listing and a chip drawn in place, the fence kept and hidden; lines in the theme's text colour, open shapes in its background, in print too; labels and formulas inside the drawing; the broken fence kept, its error after it and in the diagnostics",
    url: '/test/circuit/pages/addon.html',
    init: PAGE,
    context: { colorScheme: 'light' },
    check: (page, ctx) => smoke(page, ctx, 'light'),
  },
  {
    name: 'the smoke page in the dark scheme',
    url: '/test/circuit/pages/addon.html',
    init: PAGE,
    context: { colorScheme: 'dark' },
    check: (page, ctx) => smoke(page, ctx, 'dark'),
  },
  {
    name: "a theme's colours (Nord), under a strict policy: drawn, nothing refused, the lines in Nord's text colour",
    url: '/csp-nonce/test/circuit/pages/strict.html',
    init: PAGE,
    async check(page) {
      await h.expect(page, () => document.querySelector('#nord > svg'), 'the schematic drawn');
      const r = await page.evaluate(() => ({ csp: window.__csp, ...window.__ci.paint('#nord'), fg: window.__ci.rgb('fg'), bg: window.__ci.rgb('bg') }));
      if (r.csp.length) throw new Error(`policy violations: ${r.csp.join('; ')}`);
      if (r.line !== r.fg || r.open !== r.bg || r.fg !== 'rgb(216, 222, 233)') throw new Error(`lines ${r.line}, open shapes ${r.open}; Nord's text ${r.fg}, background ${r.bg}`);
    },
  },
  {
    name: "?symbols=iec: the page's schematics in IEC symbols, a resistor a box; one that says symbols us keeps its zigzag",
    url: '/test/circuit/pages/iec.html',
    async check(page) {
      await h.expect(page, () => document.querySelector('#iec > svg') && document.querySelector('#us > svg'), 'both drawn');
      const d = await page.evaluate(() => ['#iec', '#us'].map((s) => document.querySelector(`${s} > svg g[data-part=resistor] path.t-circuit-line`).getAttribute('d')));
      if (!/Z/.test(d[0]) || /Z/.test(d[1])) throw new Error(`the resistors: ${JSON.stringify(d)}`);
    },
  },
];

h.runBrowser(TESTS);

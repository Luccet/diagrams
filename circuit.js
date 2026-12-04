// SPDX-License-Identifier: MIT
// circuit.js, Luccet's circuit schematics, in the diagrams kit
// (github.com/Luccet/diagrams). It draws each ```circuit fence (```schematic
// too), titled ones (listings) as well, as a schematic of the parts it lists,
// one to a line, each drawn from where the last one ended, as a pen moves:
//
//   <script src="luccet.js" data-use="circuit.js"></script>
//
//   ```circuit
//   V1: vsource up "$V_s$"
//   R1: resistor right "$R$" "1 kΩ"
//   C1: capacitor down "$C$" "100 nF"
//   wire to V1.start
//   ground
//   ```
//
// A two-terminal part (wire, resistor, capacitor, inductor, diode, led,
// vsource, battery, switch …) goes right, left, up or down, 3 units unless a
// number says otherwise, or to a point (to V1.start); a wire to a point off
// its line turns once, after going the way it says first. A part with more
// terminals (npn, nmos, opamp, and, nor, not, dff, chip …) is put with one of
// its points where the pen is, or where at says (in+ at R2.end), and faces
// right unless it says otherwise. ground, supply, terminal, dot, point and
// text mark the pen's place. A name before a colon (R1:) names a part, and a
// later line goes to its points (R1.start, R1.end, U1.out, Q1.base, or a
// point P + (1, 0)); at P moves the pen. Text in quotes labels a part: its
// name, then its value, with $…$ as TeX. Attributes in braces give the rest
// ({side=left color=red .polarized .flip}). Settings, a line each: symbols us
// or iec, scale N, dots off. # starts a comment. README.md is the reference.
//
// The schematic is SVG, drawn here in full: no library, and nothing fetched.
// Its lines are the theme's text colour, so it follows the reader's light or
// dark preference, a theme switched in and print, without being drawn again.
// Where three or more wires meet, a dot is drawn. A schematic that does not
// read keeps its fence, with the error after it; the error is also a
// diagnostic, circuit.error, at its line, which luccet check reports where
// the add-on is a copy of your own.
//
// luccet.circuit(source, {symbols}) -> {svg, width, height}
// | {error: {message, hint, line}} draws a schematic's source as markup, for
// a page script, and under node as well.
(function () {
  'use strict';
  const T = window.luccet;
  if (!T) return;
  if (T.api !== 2) throw new Error(`needs the add-on API 2 (Luccet 2); this luccet.js has ${T.api}`);
  const OPTIONS = (T.config && T.config.use && T.config.use.circuit) || {};

  const UNIT = 28; // px in a unit of the grid, at scale 1
  const LENGTH = 3; // a two-terminal part's length, in units, unless given
  const SIZE = { label: 14, pin: 12, glyph: 15 }; // text, px
  const LIMIT = { parts: 2000, length: 1000, inputs: 16, pins: 64, px: 20000 };

  T.style(
    [
      '.luccet .t-circuit { margin-block: 0 1rem; }',
      '.t-circuit { color: var(--t-fg); }',
      '.t-circuit > svg { display: block; margin-inline: auto; max-inline-size: 100%; height: auto; overflow: visible; }',
      '.t-circuit .t-circuit-line { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }',
      '.t-circuit .t-circuit-fill { fill: currentColor; stroke: currentColor; stroke-width: 1; stroke-linejoin: round; }',
      '.t-circuit .t-circuit-open { fill: var(--t-bg); stroke: currentColor; stroke-width: 1.5; }',
      '.t-circuit .t-circuit-text { overflow: visible; }',
      `.t-circuit .t-circuit-text > div { display: flex; inline-size: 100%; block-size: 100%; font: ${SIZE.label}px/1.25 var(--t-sans, sans-serif); white-space: nowrap; }`,
      `.t-circuit .t-circuit-pin > div { font-size: ${SIZE.pin}px; }`,
      `.t-circuit .t-circuit-glyph > div { font-size: ${SIZE.glyph}px; }`,
      '.t-circuit .t-circuit-start > div { justify-content: flex-start; text-align: left; }',
      '.t-circuit .t-circuit-center > div { justify-content: center; text-align: center; }',
      '.t-circuit .t-circuit-end > div { justify-content: flex-end; text-align: right; }',
      '.t-circuit .t-circuit-top > div { align-items: flex-start; }',
      '.t-circuit .t-circuit-middle > div { align-items: center; }',
      '.t-circuit .t-circuit-bottom > div { align-items: flex-end; }',
      '.t-circuit .t-circuit-not { text-decoration: overline; }',
    ].join('\n'),
  );

  class CircuitError extends Error {
    constructor(message, hint) {
      super(message);
      this.hint = hint || null;
    }
  }
  const fail = (message, hint) => {
    throw new CircuitError(message, hint);
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fmt = (v) => {
    const r = Math.round(v * 100) / 100;
    return Object.is(r, -0) ? '0' : String(r);
  };
  const num = (v) => String(Math.round(v * 1000) / 1000);

  // The word meant, for "did you mean": the nearest within a third of its length.
  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function near(word, list) {
    let best = null;
    let bd = Infinity;
    for (const w of list) {
      const d = lev(word.toLowerCase(), w.toLowerCase());
      if (d < bd) (bd = d), (best = w);
    }
    return bd <= Math.max(1, Math.round(word.length / 3)) ? best : null;
  }
  // "a resistor", "an opamp": the article a part's name is read with.
  const article = (kind) => `${/^(?:[aeio]|u(?!s)|led$|n(?:mos|pn)$|x)/.test(kind) ? 'an' : 'a'} ${kind}`;
  const meant = (word, list) => {
    const w = near(word, list);
    return w ? `did you mean ${w}?` : null;
  };

  // ------------------------------------------------------------ geometry

  // Points are [x, y] in units of the grid, y up. A part is drawn in its own
  // coordinates, its axis along x and its left side up, and placed by a map:
  // turned to its direction, flipped across its axis (.flip), mirrored to
  // face left, and moved.
  const DIRS = { right: 0, up: 90, left: 180, down: 270 };
  const rad = (deg) => (deg * Math.PI) / 180;
  const clean = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) : v);
  const unitOf = (deg) => [clean(Math.cos(rad(deg))), clean(Math.sin(rad(deg)))];
  const add = (p, q, k = 1) => [p[0] + k * q[0], p[1] + k * q[1]];
  const same = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
  function mapOf(deg, flip, mirror, o) {
    const c = clean(Math.cos(rad(deg)));
    const s = clean(Math.sin(rad(deg)));
    let a = c;
    let cc = -s;
    let d = c;
    const b = s;
    if (flip) (cc = -cc), (d = -d);
    if (mirror) (a = -a), (cc = -cc);
    return [a, b, cc, d, o[0], o[1]];
  }
  const apply = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
  const vec = (m, v) => [m[0] * v[0] + m[2] * v[1], m[1] * v[0] + m[3] * v[1]];

  // Paths are lists of commands: ['M', x, y], ['L', x, y],
  // ['C', x1, y1, x2, y2, x, y] and ['Z']; curves are cubic, so any map keeps them.
  const poly = (pts) => pts.map((p, i) => [i ? 'L' : 'M', p[0], p[1]]);
  const rect = (x0, y0, x1, y1) => [...poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), ['Z']];
  function arc(c, rx, ry, a0, a1) {
    const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9));
    const da = (a1 - a0) / n;
    const k = (4 / 3) * Math.tan(da / 4);
    const out = [];
    for (let i = 0; i < n; i++) {
      const t0 = a0 + i * da;
      const t1 = t0 + da;
      const p0 = [c[0] + rx * Math.cos(t0), c[1] + ry * Math.sin(t0)];
      const p3 = [c[0] + rx * Math.cos(t1), c[1] + ry * Math.sin(t1)];
      out.push(['C', p0[0] - k * rx * Math.sin(t0), p0[1] + k * ry * Math.cos(t0), p3[0] + k * rx * Math.sin(t1), p3[1] - k * ry * Math.cos(t1), p3[0], p3[1]]);
    }
    return out;
  }
  const circlePath = (c, r) => [['M', c[0] + r, c[1]], ...arc(c, r, r, 0, 2 * Math.PI), ['Z']];
  const quad = (p0, q, p1) => ['C', p0[0] + (2 / 3) * (q[0] - p0[0]), p0[1] + (2 / 3) * (q[1] - p0[1]), p1[0] + (2 / 3) * (q[0] - p1[0]), p1[1] + (2 / 3) * (q[1] - p1[1]), p1[0], p1[1]];
  const points = (cmds) => {
    const out = [];
    for (const c of cmds) for (let i = 1; i + 1 < c.length; i += 2) out.push([c[i], c[i + 1]]);
    return out;
  };

  // A part's drawing, in its own coordinates. Paths are lines, fills or open
  // shapes (filled with the page, over the wires); leads are lines that are
  // not the body, which labels keep clear of. Marks (+, −, ~) and text stay
  // upright however the part is placed.
  class Shape {
    constructor() {
      this.paths = [];
      this.marks = [];
      this.texts = [];
    }
    add(cmds, how = 'line', lead = false) {
      this.paths.push({ cmds, how, lead });
      return this;
    }
    line(...pts) {
      return this.add(poly(pts));
    }
    lead(...pts) {
      return this.add(poly(pts), 'line', true);
    }
    closed(how, ...pts) {
      return this.add([...poly(pts), ['Z']], how);
    }
    circle(c, r, how = 'line') {
      return this.add(circlePath(c, r), how);
    }
    mark(at, mark) {
      this.marks.push({ at, mark });
      return this;
    }
    // at: where; align: [h, v] in the page, or out: the way the text's side
    // faces, in the part's coordinates, which sets them once it is placed.
    text(at, html, size, est, { align = null, out = null, cls = '' } = {}) {
      this.texts.push({ at, html, size, est, align, out, cls });
      return this;
    }
  }
  function head(s, tip, from, len = 0.24, half = 0.1) {
    const d = [tip[0] - from[0], tip[1] - from[1]];
    const n = Math.hypot(d[0], d[1]);
    const u = [d[0] / n, d[1] / n];
    const b = add(tip, u, -len);
    s.closed('fill', tip, [b[0] - u[1] * half, b[1] + u[0] * half], [b[0] + u[1] * half, b[1] - u[0] * half]);
  }
  function arrow(s, from, tip) {
    const d = [tip[0] - from[0], tip[1] - from[1]];
    const n = Math.hypot(d[0], d[1]);
    s.line(from, add(tip, [d[0] / n, d[1] / n], -0.15));
    head(s, tip, from);
  }

  // Text: plain, with $…$ as the engine's formulas, and its size guessed
  // for the drawing's bounds (the page lays it out).
  function textHTML(s) {
    return String(s)
      .split(/(\$[^$]+\$)/)
      .filter(Boolean)
      .map((p) => {
        const m = /^\$([^$]+)\$$/.exec(p);
        const r = m && typeof T.tex === 'function' ? T.tex(m[1]) : null;
        return r && r.mathml ? `<span class="t-math">${r.mathml}</span>` : esc(p);
      })
      .join('');
  }
  // A formula's width, roughly: letters in italic, digits and words in
  // \text upright, operators with their space, scripts at 70 %.
  function texWidth(tex, size) {
    const toks = String(tex).match(/\\[A-Za-z]+|\\.|[_^{}]|\s+|[^\\_^{}\s]/g) || [];
    const stack = [{ k: 1, up: false }];
    let pend = null; // the size and style of the next atom or group
    let w = 0;
    for (const t of toks) {
      const top = stack[stack.length - 1];
      if (/^\s+$/.test(t)) {
        if (top.up) w += 0.28 * size * top.k;
        continue;
      }
      if (t === '_' || t === '^') {
        pend = { k: (pend || top).k * 0.7, up: top.up };
        continue;
      }
      if (t === '{') {
        stack.push(pend || top);
        pend = null;
        continue;
      }
      if (t === '}') {
        if (stack.length > 1) stack.pop();
        continue;
      }
      if (/^\\(?:text|textrm|mathrm|operatorname|mathbf|mathsf|mbox)$/.test(t)) {
        pend = { k: (pend || top).k, up: true };
        continue;
      }
      if (/^\\(?:mathit|mathcal|mathbb|boldsymbol|overline|underline|bar|hat|vec|tilde|dot|left|right|displaystyle|textstyle|frac|dfrac|tfrac)$/.test(t)) continue;
      const at = pend || top;
      pend = null;
      let em;
      if (/^\\[,:;! ]$/.test(t)) em = 0.2;
      else if (t === '\\quad' || t === '\\qquad') em = t === '\\quad' ? 1 : 2;
      else if (at.up) em = /[A-Z]/.test(t) ? 0.68 : 0.56;
      else if (/^[=+<>−-]$|^\\(?:pm|mp|times|cdot|le|ge|leq|geq|ne|neq|approx|to|rightarrow|leftarrow)$/.test(t)) em = 1.1;
      else if (/^[0-9]$/.test(t)) em = 0.52;
      else if (/^[,.;:!|]$/.test(t)) em = 0.35;
      else if (/^[()[\]]$/.test(t)) em = 0.4;
      else em = 0.74;
      w += em * size * at.k;
    }
    return w;
  }
  function textWidth(s, size) {
    let w = 0;
    for (const p of String(s).split(/(\$[^$]+\$)/)) {
      if (!p) continue;
      if (/^\$[^$]+\$$/.test(p)) w += texWidth(p.slice(1, -1), size);
      else w += p.length * size * 0.6;
    }
    return w;
  }
  const block = (lines, size) => ({
    html: lines.map(textHTML).join('<br>'),
    est: [Math.max(...lines.map((l) => textWidth(l, size))), lines.length * size * 1.3],
  });

  // ------------------------------------------------------------ the parts

  const resistorBody = (s, o) => {
    if (o.iec) s.add(rect(-0.75, -0.25, 0.75, 0.25));
    else s.line([-0.75, 0], [-0.625, 0.25], [-0.375, -0.25], [-0.125, 0.25], [0.125, -0.25], [0.375, 0.25], [0.625, -0.25], [0.75, 0]);
  };
  const diodeBody = (s) => s.closed('fill', [-0.3, 0.35], [0.3, 0], [-0.3, -0.35]);
  const glyph = (s, at, text) => s.text(at, esc(text), SIZE.glyph, [textWidth(text, SIZE.glyph), SIZE.glyph * 1.3], { align: ['center', 'middle'], cls: 't-circuit-glyph' });

  // Two-terminal parts: b, the body's length, centred on the part, between
  // its leads; current flows from start to end, so a source's + is at its
  // end and a polarized capacitor's at its start.
  const TWO = {
    wire: { b: 0, draw() {} },
    resistor: {
      b: 1.5,
      variants: ['variable'],
      draw(s, o) {
        resistorBody(s, o);
        if (o.cls.has('variable')) arrow(s, [-0.6, -0.55], [0.65, 0.6]);
      },
    },
    potentiometer: {
      b: 1.5,
      anchors: { wiper: [0, -1] },
      draw(s, o) {
        resistorBody(s, o);
        arrow(s, [0, -1], [0, o.iec ? -0.25 : -0.27]);
      },
    },
    capacitor: {
      b: (o) => (o.cls.has('polarized') ? 0.36 : 0.24),
      variants: ['polarized', 'variable'],
      draw(s, o) {
        if (!o.cls.has('polarized')) {
          s.line([-0.12, -0.5], [-0.12, 0.5]);
          s.line([0.12, -0.5], [0.12, 0.5]);
        } else if (o.iec) {
          s.add(rect(-0.18, -0.5, -0.06, 0.5));
          s.add(rect(0.06, -0.5, 0.18, 0.5), 'fill');
          s.mark([-0.42, 0.42], '+');
        } else {
          s.lead([-0.18, 0], [-0.12, 0]);
          s.line([-0.12, -0.5], [-0.12, 0.5]);
          s.add([['M', 0.24, 0.5], quad([0.24, 0.5], [0.06, 0], [0.24, -0.5])]);
          s.lead([0.15, 0], [0.18, 0]);
          s.mark([-0.38, 0.42], '+');
        }
        if (o.cls.has('variable')) arrow(s, [-0.5, -0.6], [0.55, 0.65]);
      },
    },
    inductor: {
      b: 1.6,
      variants: ['core'],
      draw(s, o) {
        const cmds = [['M', -0.8, 0]];
        for (let i = 0; i < 4; i++) cmds.push(...arc([-0.6 + 0.4 * i, 0], 0.2, 0.2, Math.PI, 0));
        s.add(cmds);
        if (o.cls.has('core')) {
          s.line([-0.8, 0.4], [0.8, 0.4]);
          s.line([-0.8, 0.52], [0.8, 0.52]);
        }
      },
    },
    diode: {
      b: 0.6,
      draw(s) {
        diodeBody(s);
        s.line([0.3, 0.35], [0.3, -0.35]);
      },
    },
    zener: {
      b: 0.6,
      draw(s) {
        diodeBody(s);
        s.line([0.2, -0.45], [0.3, -0.35], [0.3, 0.35], [0.4, 0.45]);
      },
    },
    schottky: {
      b: 0.6,
      draw(s) {
        diodeBody(s);
        s.line([0.42, 0.22], [0.42, 0.35], [0.3, 0.35], [0.3, -0.35], [0.18, -0.35], [0.18, -0.22]);
      },
    },
    led: {
      b: 0.6,
      draw(s) {
        diodeBody(s);
        s.line([0.3, 0.35], [0.3, -0.35]);
        arrow(s, [-0.12, 0.5], [0.3, 0.92]);
        arrow(s, [0.2, 0.5], [0.62, 0.92]);
      },
    },
    photodiode: {
      b: 0.6,
      draw(s) {
        diodeBody(s);
        s.line([0.3, 0.35], [0.3, -0.35]);
        arrow(s, [0.3, 0.95], [-0.08, 0.52]);
        arrow(s, [0.62, 0.95], [0.24, 0.52]);
      },
    },
    vsource: {
      b: 1,
      draw(s, o) {
        s.circle([0, 0], 0.5);
        if (o.iec) {
          s.line([-0.5, 0], [0.5, 0]);
          s.mark([0.62, 0.45], '+');
        } else {
          s.mark([0.24, 0], '+');
          s.mark([-0.24, 0], '-');
        }
      },
    },
    isource: {
      b: 1,
      draw(s, o) {
        s.circle([0, 0], 0.5);
        if (o.iec) {
          s.line([0, -0.5], [0, 0.5]);
          arrow(s, [-0.35, 0.8], [0.35, 0.8]);
        } else arrow(s, [-0.3, 0], [0.32, 0]);
      },
    },
    acsource: {
      b: 1,
      draw(s) {
        s.circle([0, 0], 0.5);
        s.mark([0, 0], '~');
      },
    },
    battery: {
      b: 0.54,
      draw(s) {
        for (const [x, h] of [[-0.27, 0.2], [-0.09, 0.45], [0.09, 0.2], [0.27, 0.45]]) s.line([x, -h], [x, h]);
        s.mark([0.5, 0.62], '+');
      },
    },
    switch: {
      b: 1,
      variants: ['closed'],
      draw(s, o) {
        s.line([-0.5, 0], o.cls.has('closed') ? [0.46, 0.12] : [0.42, 0.45]);
        s.circle([-0.5, 0], 0.08, 'open');
        s.circle([0.5, 0], 0.08, 'open');
      },
    },
    button: {
      b: 1,
      draw(s) {
        s.line([-0.5, 0.3], [0.5, 0.3]);
        s.line([0, 0.3], [0, 0.6]);
        s.circle([-0.5, 0], 0.08, 'open');
        s.circle([0.5, 0], 0.08, 'open');
      },
    },
    fuse: {
      b: 1,
      draw(s) {
        s.add(rect(-0.5, -0.18, 0.5, 0.18));
        s.line([-0.5, 0], [0.5, 0]);
      },
    },
    lamp: {
      b: 0.9,
      draw(s) {
        s.circle([0, 0], 0.45);
        s.line([-0.32, -0.32], [0.32, 0.32]);
        s.line([-0.32, 0.32], [0.32, -0.32]);
      },
    },
    voltmeter: { b: 1, draw: (s) => glyph(s.circle([0, 0], 0.5), [0, 0], 'V') },
    ammeter: { b: 1, draw: (s) => glyph(s.circle([0, 0], 0.5), [0, 0], 'A') },
    motor: { b: 1, draw: (s) => glyph(s.circle([0, 0], 0.5), [0, 0], 'M') },
  };

  // One-terminal parts, at the pen, along their direction (ground down,
  // supply up, the others the pen's), with their label beyond them.
  const ONE = {
    ground: {
      dir: 'down',
      beyond: 1,
      variants: ['signal', 'chassis'],
      draw(s, o) {
        s.lead([0, 0], [0.5, 0]);
        if (o.cls.has('signal')) s.closed('line', [0.5, -0.45], [0.5, 0.45], [0.9, 0]);
        else if (o.cls.has('chassis')) {
          s.line([0.5, -0.5], [0.5, 0.5]);
          for (const y of [-0.5, 0, 0.5]) s.line([0.5, y], [0.8, y - 0.25]);
        } else {
          s.line([0.5, -0.5], [0.5, 0.5]);
          s.line([0.65, -0.32], [0.65, 0.32]);
          s.line([0.8, -0.14], [0.8, 0.14]);
        }
      },
      connects: true,
    },
    supply: {
      dir: 'up',
      beyond: 0.8,
      variants: ['arrow'],
      draw(s, o) {
        if (o.cls.has('arrow')) {
          s.lead([0, 0], [0.4, 0]);
          s.closed('fill', [0.7, 0], [0.38, 0.22], [0.38, -0.22]);
        } else {
          s.lead([0, 0], [0.6, 0]);
          s.line([0.6, -0.4], [0.6, 0.4]);
        }
      },
      connects: true,
    },
    terminal: { beyond: 0.3, draw: (s) => s.circle([0, 0], 0.1, 'open'), connects: true },
    dot: { beyond: 0.3, above: true, draw: (s) => s.circle([0, 0], 0.11, 'fill') },
    point: { beyond: 0.3, above: true, draw() {} },
    text: { beyond: 0, draw() {} },
  };

  // Parts with more terminals: their shape, their points (anchors), the one
  // put at the pen unless another is named (first), where the pen goes after
  // (end; none leaves it), the side of their label, and the points that
  // connect (pins).
  function opamp(_, o) {
    const s = new Shape();
    s.closed('line', [0.5, 1.25], [0.5, -1.25], [2.6, 0]);
    s.lead([0, 0.5], [0.5, 0.5]);
    s.lead([0, -0.5], [0.5, -0.5]);
    s.lead([2.6, 0], [3, 0]);
    s.mark([0.8, 0.5], '-');
    s.mark([0.8, -0.5], '+');
    const anchors = { 'in-': [0, 0.5], 'in+': [0, -0.5], out: [3, 0] };
    if (o.cls.has('supplies')) {
      const y = 1.25 * (1 - 1 / 2.1);
      s.lead([1.5, y], [1.5, 1.5]);
      s.lead([1.5, -y], [1.5, -1.5]);
      anchors['v+'] = [1.5, 1.5];
      anchors['v-'] = [1.5, -1.5];
    }
    return { s, anchors, first: 'in-', end: 'out', side: 'above', pins: Object.keys(anchors) };
  }

  const GATES = { and: ['and', false], nand: ['and', true], or: ['or', false], nor: ['or', true], xor: ['xor', false], xnor: ['xor', true], not: ['buffer', true], buffer: ['buffer', false] };
  const IEC_GATE = { and: '&', or: '≥1', xor: '=1', buffer: '1' };
  function gate(kind, o) {
    const [shape, negated] = GATES[kind];
    const one = shape === 'buffer';
    let n = one ? 1 : 2;
    if (o.attrs.inputs != null) {
      if (one) fail(`${article(kind)} gate has one input`, 'take inputs= away');
      n = Number(o.attrs.inputs);
      if (!Number.isInteger(n) || n < 2 || n > LIMIT.inputs) fail(`inputs=${o.attrs.inputs} is not a number of inputs`, `give 2 to ${LIMIT.inputs}, as {inputs=3}`);
    }
    const s = new Shape();
    const h = one && !o.iec ? 0.75 : Math.max(1, n / 2);
    let tip = 2.5;
    let back = () => 0.5;
    if (o.iec) {
      s.add(rect(0.5, -h, 2.5, h));
      glyph(s, [1.5, h - 0.4], IEC_GATE[shape]);
    } else if (shape === 'and') {
      s.add([['M', 0.5, h], ['L', 1.5, h], ...arc([1.5, 0], 1, h, Math.PI / 2, -Math.PI / 2), ['L', 0.5, -h], ['Z']]);
    } else if (shape === 'buffer') {
      tip = 2.2;
      s.closed('line', [0.5, h], [0.5, -h], [tip, 0]);
    } else {
      s.add([['M', 0.5, h], quad([0.5, h], [1.7, h], [2.5, 0]), quad([2.5, 0], [1.7, -h], [0.5, -h]), quad([0.5, -h], [1.1, 0], [0.5, h]), ['Z']]);
      const t = (y) => (y / h + 1) / 2;
      back = (y) => 0.5 + 1.2 * t(y) * (1 - t(y));
      if (shape === 'xor') {
        s.add([['M', 0.25, -h], quad([0.25, -h], [0.85, 0], [0.25, h])]);
        const or = back;
        back = (y) => or(y) - 0.25;
      }
    }
    if (negated) {
      s.circle([tip + 0.12, 0], 0.12, 'open');
      s.lead([tip + 0.24, 0], [3, 0]);
    } else s.lead([tip, 0], [3, 0]);
    const anchors = { out: [3, 0] };
    for (let k = 0; k < n; k++) {
      const y = (n - 1) / 2 - k;
      s.lead([0, y], [back(y), y]);
      anchors[`in${k + 1}`] = [0, y];
    }
    if (one) anchors.in = [0, 0];
    return { s, anchors, first: 'in1', end: 'out', side: 'above', pins: Object.keys(anchors).filter((a) => a !== 'in') };
  }

  function bjt(kind, o) {
    const s = new Shape();
    const pnp = kind === 'pnp';
    s.lead([0, 0], [0.9, 0]);
    s.line([0.9, 0.5], [0.9, -0.5]);
    s.line([0.9, 0.22], [1.5, 0.7]);
    s.lead([1.5, 0.7], [1.5, 1.5]);
    s.line([0.9, -0.22], [1.5, -0.7]);
    s.lead([1.5, -0.7], [1.5, -1.5]);
    // The emitter's arrow: out of an npn, into a pnp, whose emitter is up.
    if (pnp) head(s, [1.05, 0.34], [1.5, 0.7]);
    else head(s, [1.38, -0.6], [0.9, -0.22]);
    if (o.cls.has('circle')) s.circle([1.15, 0], 0.85);
    const anchors = { base: [0, 0], collector: [1.5, pnp ? -1.5 : 1.5], emitter: [1.5, pnp ? 1.5 : -1.5] };
    return { s, anchors, first: 'base', end: null, side: 'right', pins: Object.keys(anchors) };
  }

  function mos(kind) {
    const s = new Shape();
    const p = kind === 'pmos';
    s.lead([0, 0], [0.8, 0]);
    s.line([0.8, 0.55], [0.8, -0.55]);
    s.line([1.02, 0.7], [1.02, -0.7]);
    s.line([1.02, 0.5], [1.5, 0.5]);
    s.lead([1.5, 0.5], [1.5, 1.5]);
    s.line([1.02, -0.5], [1.5, -0.5]);
    s.lead([1.5, -0.5], [1.5, -1.5]);
    // The source's arrow: out of an nmos, into a pmos, whose source is up.
    if (p) head(s, [1.1, 0.5], [1.5, 0.5]);
    else head(s, [1.48, -0.5], [1.02, -0.5]);
    const anchors = { gate: [0, 0], drain: [1.5, p ? -1.5 : 1.5], source: [1.5, p ? 1.5 : -1.5] };
    return { s, anchors, first: 'gate', end: null, side: 'right', pins: Object.keys(anchors) };
  }

  // A chip: a box with pins on its sides, named in the attributes left,
  // right, top and bottom (from the top, or from the left), a name with ~
  // before it drawn with a bar over it and one with > before it a clock
  // input, and - a gap. Pins on the left and right are 1 unit apart, in the
  // same rows from the top; on the top and bottom they are 1 unit apart, or
  // more where their names need it. Every pin's end is on the grid of the
  // others, so wires between them go straight. Its points are its pins, by
  // name. dff is a chip with D and >CLK on the left and Q and ~Q on the right.
  const pinList = (v) => (v == null ? [] : String(v).split(/[\s,]+/).filter(Boolean));
  const pinHTML = (name) => (name[0] === '~' ? `<span class="t-circuit-not">${esc(name.slice(1))}</span>` : esc(name));
  function chip(kind, o) {
    const a = kind === 'dff' ? { left: 'D >CLK', right: 'Q ~Q' } : o.attrs;
    const sides = { left: pinList(a.left), right: pinList(a.right), top: pinList(a.top), bottom: pinList(a.bottom) };
    const all = [].concat(...Object.values(sides)).filter((p) => p !== '-');
    if (!all.length) fail(`${article(kind)} has no pins`, 'name them: {left="A B" right="Y"}, top and bottom too');
    for (const side of Object.keys(sides)) if (sides[side].length > LIMIT.pins) fail(`${side} has more than ${LIMIT.pins} pins`);
    const nameOf = (p) => p.replace(/^>/, '');
    const seen = new Set();
    for (const p of all) {
      const n = nameOf(p);
      if (!/^~?[A-Za-z0-9_+]+$/.test(n)) fail(`"${p}" is not a pin's name`, 'a name is letters, digits, _ and +, with ~ before it for a bar over it and > for a clock');
      if (seen.has(n)) fail(`two pins are named ${n}`);
      seen.add(n);
    }
    const nameW = (list) => Math.max(0, ...list.filter((p) => p !== '-').map((p) => textWidth(nameOf(p).replace(/^~/, ''), SIZE.pin) + (p[0] === '>' ? 9 : 0)));
    // Rows: y = 0 for the first, down from there; the box's top and bottom
    // edges 1 unit past them, or 1.5 where pins leave that edge, so that
    // their ends are on the grid too.
    const rows = Math.max(1, sides.left.length, sides.right.length);
    const top = sides.top.length ? 1.5 : 1;
    const bottom = -(rows - 1) - (sides.bottom.length ? 1.5 : 1);
    const pitch = { top: Math.max(1, Math.ceil((nameW(sides.top) + 10) / o.u)), bottom: Math.max(1, Math.ceil((nameW(sides.bottom) + 10) / o.u)) };
    const span = (side) => (sides[side].length - 1) * pitch[side];
    let W;
    if (o.attrs.width != null) {
      W = Number(o.attrs.width);
      if (!(W > 0) || W > LIMIT.length) fail(`width=${o.attrs.width} is not a width`, 'give a number of units, as {width=4}');
    } else {
      const wide = sides.top.length >= sides.bottom.length ? 'top' : 'bottom';
      const middle = o.label ? o.label.est[0] / o.u + 0.6 : 0; // the label, between the pins' names
      W = Math.max(3, Math.ceil((nameW(sides.left) + nameW(sides.right)) / o.u + Math.max(1.2, middle + 0.3)), sides.top.length ? span('top') + 2 : 0, sides.bottom.length ? span('bottom') + 2 : 0);
      // Pins centred on the top (or bottom, if it has more) at half units.
      if (sides[wide].length && (W - span(wide)) % 2 === 0) W += 1;
    }
    const s = new Shape();
    s.add(rect(0, bottom, W, top));
    const anchors = {};
    const pins = [];
    // Where a top or bottom side's first pin goes: centred, at a half unit.
    const from = (side) => Math.round(W / 2 - span(side) / 2 - 0.5) + 0.5;
    // Each side: where its pins go, and the way it faces.
    const place = {
      left: (k) => [[0, -k], [-1, 0]],
      right: (k) => [[W, -k], [1, 0]],
      top: (k) => [[from('top') + k * pitch.top, top], [0, 1]],
      bottom: (k) => [[from('bottom') + k * pitch.bottom, bottom], [0, -1]],
    };
    for (const side of Object.keys(sides)) {
      const list = sides[side];
      list.forEach((p, k) => {
        if (p === '-') return;
        const [edge, out] = place[side](k);
        const tip = add(edge, out, 0.5);
        s.lead(edge, tip);
        const name = nameOf(p);
        anchors[name] = tip;
        pins.push(name);
        let inside = 0.15;
        if (p[0] === '>') {
          const t = [-out[1], out[0]];
          s.line(add(edge, t, 0.18), add(edge, out, -0.25), add(edge, t, -0.18));
          inside = 0.35;
        }
        s.text(add(edge, out, -inside), pinHTML(name), SIZE.pin, [textWidth(name.replace(/^~/, ''), SIZE.pin), SIZE.pin * 1.3], { out, cls: 't-circuit-pin' });
      });
    }
    // Its label in the box, in the middle, unless side= puts it outside.
    if (o.label) s.text([W / 2, (top + bottom) / 2], o.label.html, SIZE.label, o.label.est, { align: ['center', 'middle'] });
    const first = pins.find((p) => sides.left.map(nameOf).includes(p)) || pins[0];
    const end = sides.right.map(nameOf).find((p) => p !== '-') || null;
    return { s, anchors, first, end, side: 'above', pins, labelled: !!o.label };
  }

  const MULTI = { opamp, npn: bjt, pnp: bjt, nmos: mos, pmos: mos, chip, dff: chip };
  for (const g of Object.keys(GATES)) MULTI[g] = gate;
  const MULTI_VARIANTS = { opamp: ['supplies'], npn: ['circle'], pnp: ['circle'] };

  const KINDS = [...Object.keys(TWO), ...Object.keys(ONE), ...Object.keys(MULTI)];
  const ALIASES = { line: 'wire', gnd: 'ground', vcc: 'supply', ac: 'acsource', pot: 'potentiometer', inverter: 'not', 'op-amp': 'opamp', ic: 'chip', flipflop: 'dff', 'flip-flop': 'dff' };
  const KIND_LIST = `two-terminal: ${Object.keys(TWO).join(', ')}; at the pen: ${Object.keys(ONE).join(', ')}; with more terminals: ${Object.keys(MULTI).join(', ')}`;
  const SIDES = ['above', 'below', 'left', 'right'];

  // ------------------------------------------------------------ reading

  // A line without its comment: # at its start or after a space, outside
  // quotes and braces.
  function uncomment(line) {
    let q = false;
    let b = 0;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '\\') i++;
        else if (c === '"') q = false;
      } else if (c === '"') q = true;
      else if (c === '{') b++;
      else if (c === '}') b = Math.max(0, b - 1);
      else if (c === '#' && !b && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i);
    }
    return line;
  }

  const TOKEN = /\s+|"((?:[^"\\]|\\.)*)"|(\{(?:[^{}"]|"(?:[^"\\]|\\.)*")*\})|([-+]?(?:\d+(?:\.\d*)?|\.\d+))(?![\w.])|(~?[A-Za-z_]\w*(?:\.[~>]?\w+)?[+-]?)(:?)|([(),+-])/y;
  function tokens(text) {
    const out = [];
    TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < text.length) {
      const at = TOKEN.lastIndex;
      const m = TOKEN.exec(text);
      if (!m) {
        const c = text[at];
        if (c === '"') fail('a quote is never closed', 'end the text with "');
        if (c === '{') fail('a { is never closed', 'end the attributes with }');
        fail(`"${c}" cannot stand here`, 'a line is a part with its direction, length, points, "text" and {attributes}');
      }
      if (m[1] !== undefined) out.push({ t: 'str', v: m[1].replace(/\\"/g, '"') });
      else if (m[2] !== undefined) out.push({ t: 'attrs', v: m[2].slice(1, -1) });
      else if (m[3] !== undefined) out.push({ t: 'num', v: Number(m[3]) });
      else if (m[4] !== undefined) out.push({ t: 'word', v: m[4], colon: m[5] === ':' });
      else if (m[6] !== undefined) out.push({ t: 'p', v: m[6] });
    }
    return out;
  }

  const ATTR = /\s*(?:\.([A-Za-z][\w-]*)|([A-Za-z][\w-]*)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^\s"{}]+)))\s*/y;
  const KEYS = {
    all: ['label', 'value', 'side', 'color'],
    gate: ['inputs'],
    chip: ['left', 'right', 'top', 'bottom', 'width'],
  };
  function attributes(raw, s) {
    ATTR.lastIndex = 0;
    while (ATTR.lastIndex < raw.length) {
      const at = ATTR.lastIndex;
      const m = ATTR.exec(raw);
      if (!m || ATTR.lastIndex === at) fail(`{${raw}} is not attributes`, 'write them as {key="value" .class}, as {side=left .flip}');
      if (m[1]) s.cls.add(m[1]);
      else s.attrs[m[2]] = m[3] !== undefined ? m[3].replace(/\\"/g, '"') : m[4];
    }
    const keys = [...KEYS.all, ...(GATES[s.kind] ? KEYS.gate : []), ...(s.kind === 'chip' ? KEYS.chip : [])];
    for (const k of Object.keys(s.attrs)) if (!keys.includes(k)) fail(`${article(s.kind)} has no attribute ${k}`, meant(k, keys) || `its attributes: ${keys.join(', ')}`);
    const variants = ['flip', ...((TWO[s.kind] || ONE[s.kind] || {}).variants || MULTI_VARIANTS[s.kind] || [])];
    for (const c of s.cls) if (!variants.includes(c)) fail(`${article(s.kind)} has no variant .${c}`, meant(c, variants) || `its variants: ${variants.map((v) => `.${v}`).join(', ')}`);
    if (s.attrs.side !== undefined && !SIDES.includes(s.attrs.side)) fail(`side=${s.attrs.side} is not a side`, `give ${SIDES.join(', ')}`);
    if (s.attrs.color !== undefined && !/^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]+|(?:rgb|hsl|oklch|oklab)a?\([\d\s.,%/-]+\))$/.test(s.attrs.color)) fail(`color=${s.attrs.color} is not a colour`, 'give a CSS colour: a name, #hex, rgb(…)');
  }

  // A point: here, (x, y), a name (a dot, a point, or a one-terminal part),
  // or a part's point (R1.end), then offsets + (dx, dy) or - (dx, dy).
  function pair(toks, i) {
    const t = (k) => toks[i + k] || {};
    if (t(0).v !== '(' || t(1).t !== 'num' || t(2).v !== ',' || t(3).t !== 'num' || t(4).v !== ')') fail('a point (x, y) is two numbers in parentheses', 'as (2, -1)');
    return [[t(1).v, t(3).v], i + 5];
  }
  function pointAt(toks, i) {
    const t = toks[i];
    if (!t) fail('a point is missing', 'name one: here, R1.end, A, (2, 0), U1.out + (1, 0)');
    let p;
    if (t.t === 'p' && t.v === '(') {
      let xy;
      [xy, i] = pair(toks, i);
      p = { xy, offs: [] };
    } else if (t.t === 'word' && !t.colon) {
      if (/[+-]$/.test(t.v) && toks[i + 1] && toks[i + 1].v === '(') fail(`write a space before and after the ${t.v.slice(-1)} of an offset`, `as ${t.v.slice(0, -1)} ${t.v.slice(-1)} (1, 0)`);
      p = t.v === 'here' ? { here: true, offs: [] } : { ref: t.v, offs: [] };
      i++;
    } else fail(`a point cannot be ${t.t === 'str' ? `"${t.v}"` : t.v}`, 'name one: here, R1.end, A, (2, 0), U1.out + (1, 0)');
    while (toks[i] && toks[i].t === 'p' && (toks[i].v === '+' || toks[i].v === '-')) {
      const sign = toks[i].v === '-' ? -1 : 1;
      let d;
      [d, i] = pair(toks, i + 1);
      p.offs.push([sign * d[0], sign * d[1]]);
    }
    return [p, i];
  }

  const SETTINGS = {
    symbols: (v) => ({ us: 'us', ansi: 'us', iec: 'iec' })[v],
    scale: (v) => (Number(v) >= 0.25 && Number(v) <= 4 ? Number(v) : undefined),
    dots: (v) => ({ auto: true, on: true, off: false })[v],
  };
  const SETTING_HINT = { symbols: 'symbols us or symbols iec', scale: 'a number from 0.25 to 4, as scale 1.5', dots: 'dots auto or dots off' };

  function statement(toks) {
    let i = 0;
    let name = null;
    if (toks[0] && toks[0].t === 'word' && toks[0].colon) {
      name = toks[0].v;
      if (name.includes('.')) fail(`${name} cannot be a name`, 'a name is letters, digits and _, as R1 or Vout');
      if (name === 'here') fail('here cannot be a name: it is where the pen is');
      if (DIRS[name.toLowerCase()] !== undefined || ['at', 'to'].includes(name.toLowerCase())) fail(`${name} cannot be a name: it is a word of the language`, 'choose another, as R1 or Vout');
      i = 1;
    }
    const verb = toks[i++];
    if (!verb || verb.t !== 'word' || verb.colon) fail(name ? `${name}: names nothing` : 'a line starts with a part, at, or a setting', `as R1: resistor right; the parts are ${KIND_LIST}`);
    const word = verb.v.toLowerCase();
    if (SETTINGS[word]) {
      if (name) fail(`a setting has no name`);
      const v = toks[i] && (toks[i].t === 'num' ? String(toks[i].v) : toks[i].t === 'word' ? toks[i].v.toLowerCase() : null);
      const val = v == null ? undefined : SETTINGS[word](v);
      if (val === undefined || toks.length !== i + 1) fail(`${word} needs ${SETTING_HINT[word]}`);
      return { setting: word, value: val };
    }
    if (word === 'at') {
      if (name) fail('at moves the pen and has no name', `put a point there to name it: ${name}: point`);
      const [p, j] = pointAt(toks, i);
      if (j < toks.length) fail(`at takes one point, not ${toks[j].t === 'str' ? `"${toks[j].v}"` : toks[j].v}`, 'at R1.end, then the part on a line of its own');
      return { cmd: 'at', at: p };
    }
    const kind = ALIASES[word] || word;
    if (!KINDS.includes(kind)) fail(`${verb.v} is not a part`, meant(word, [...KINDS, ...Object.keys(ALIASES)]) || `the parts are ${KIND_LIST}`);
    const s = { kind, name, dir: null, len: null, at: null, anchor: null, to: null, texts: [], attrs: {}, cls: new Set() };
    while (i < toks.length) {
      const t = toks[i];
      const w = t.t === 'word' ? t.v.toLowerCase() : null;
      if (w && DIRS[w] !== undefined && !t.v.includes('.')) {
        if (s.dir) fail(`two directions: ${s.dir} and ${w}`);
        s.dir = w;
        i++;
      } else if (t.t === 'num') {
        if (s.len != null) fail(`two lengths: ${num(s.len)} and ${num(t.v)}`);
        if (!(t.v > 0) || t.v > LIMIT.length) fail(`${num(t.v)} is not a length`, `give a number of units above 0, up to ${LIMIT.length}`);
        s.len = t.v;
        i++;
      } else if (w === 'at' || w === 'to') {
        if (s[w]) fail(`two ${w}s`);
        [s[w], i] = pointAt(toks, i + 1);
      } else if (t.t === 'word' && !t.colon && toks[i + 1] && toks[i + 1].t === 'word' && toks[i + 1].v === 'at') {
        if (s.at) fail('two ats');
        s.anchor = t.v;
        [s.at, i] = pointAt(toks, i + 2);
      } else if (t.t === 'str') {
        s.texts.push(t.v);
        i++;
      } else if (t.t === 'attrs') {
        if (s.attributed) fail('two pairs of braces', 'give every attribute in one: {side=left .flip}');
        s.attributed = true;
        attributes(t.v, s);
        i++;
      } else if (t.t === 'word' && t.colon) fail(`${t.v}: is a name, which goes first`, `as ${t.v}: ${verb.v} …`);
      else {
        const hint = w ? meant(w, Object.keys(DIRS)) : null;
        fail(`${t.v} is not something ${article(kind)} takes`, hint || 'a part takes a direction (right, left, up, down), a length, at P, POINT at P, to P, "label" "value" and {attributes}');
      }
    }
    if (s.texts.length > 2) fail('three texts', 'a part has a label and a value, "R1" "10 kΩ"');
    for (const [k, i2] of [['label', 0], ['value', 1]]) {
      if (s.attrs[k] !== undefined) {
        if (s.texts[i2] !== undefined) fail(`two ${k}s, in quotes and in ${k}=`);
        s.texts[i2] = s.attrs[k];
      }
    }
    if (s.texts[1] !== undefined && s.texts[0] === undefined) s.texts[0] = '';
    if (kind === 'text' && !s.texts.filter(Boolean).length) fail('text needs its words in quotes', 'as text "CLK"');
    return s;
  }

  function read(source) {
    const stmts = [];
    const settings = {};
    String(source)
      .split(/\r?\n/)
      .forEach((raw, k) => {
        const text = uncomment(raw).trim();
        if (!text) return;
        try {
          const s = statement(tokens(text));
          if (s.setting) settings[s.setting] = s.value;
          else stmts.push(Object.assign(s, { n: k + 1, text }));
        } catch (e) {
          if (e instanceof CircuitError) (e.line = k + 1), (e.text = text);
          throw e;
        }
      });
    if (stmts.length > LIMIT.parts) fail(`more than ${LIMIT.parts} lines`, 'draw it as more than one schematic');
    if (!stmts.length) fail('the circuit is empty', 'write its parts, one to a line, as resistor right');
    return { stmts, settings };
  }

  // ------------------------------------------------------------ placing

  function layout(doc, opts = {}) {
    const symbols = doc.settings.symbols || (opts.symbols === 'iec' ? 'iec' : 'us');
    const scale = doc.settings.scale || 1;
    const u = UNIT * scale;
    const st = { here: [0, 0], dir: 'right' };
    const names = new Map();
    const parts = [];
    const dots = [];
    const later = []; // two-terminal parts whose label takes the side away from their circuit's middle
    const terminals = []; // terminals whose label takes the side away from what meets them

    function point(p) {
      let q;
      if (p.here) q = st.here;
      else if (p.xy) q = p.xy;
      else {
        const k = p.ref.indexOf('.');
        const nm = k < 0 ? p.ref : p.ref.slice(0, k);
        const an = k < 0 ? null : p.ref.slice(k + 1);
        const el = names.get(nm);
        if (!el) fail(`nothing is named ${nm}`, meant(nm, [...names.keys()]) || (names.size ? `the names so far: ${[...names.keys()].join(', ')}` : 'no part has a name yet: name one as it is drawn, as R1: resistor right, and go to its points after'));
        const list = Object.keys(el.anchors);
        if (an == null) {
          if (el.point) q = el.point;
          else fail(`${nm} is ${article(el.kind)}: name one of its points`, `${list.map((a) => `${nm}.${a}`).join(', ')}`);
        } else {
          q = el.anchors[an];
          if (!q) fail(`${nm} is ${article(el.kind)}, which has no point ${an}`, meant(an, list) || (list.length ? `its points: ${list.join(', ')}` : `${nm} is a point itself`));
        }
      }
      for (const d of p.offs) q = add(q, d);
      return q;
    }

    function name(s, el) {
      if (!s.name) return;
      const prev = names.get(s.name);
      if (prev) fail(`${s.name} names the ${prev.kind} on line ${prev.line} already`, 'give each part a name of its own');
      el.line = s.n;
      names.set(s.name, el);
    }

    function label(part, s, box, side) {
      const lines = s.texts.filter((t) => t !== undefined && t !== '');
      if (!lines.length) return;
      const b = block(lines, SIZE.label);
      const g = 0.2;
      const cx = (box[0] + box[2]) / 2;
      const cy = (box[1] + box[3]) / 2;
      const at = { above: [[cx, box[3] + g], ['center', 'bottom']], below: [[cx, box[1] - g], ['center', 'top']], right: [[box[2] + g, cy], ['start', 'middle']], left: [[box[0] - g, cy], ['end', 'middle']] }[side];
      part.labels.push({ at: at[0], align: at[1], html: b.html, est: b.est, size: SIZE.label, cls: '' });
    }

    // The box of a shape's body, its leads left out unless asked for, in
    // the page's units.
    function bodyBox(shape, m, leads = false) {
      const pts = [];
      for (const p of shape.paths) if (leads || !p.lead) for (const q of points(p.cmds)) pts.push(apply(m, q));
      for (const k of shape.marks) pts.push(apply(m, k.at));
      for (const t of shape.texts) pts.push(apply(m, t.at));
      if (!pts.length) for (const p of shape.paths) for (const q of points(p.cmds)) pts.push(apply(m, q));
      if (!pts.length) pts.push(apply(m, [0, 0]));
      return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
    }

    const dirOf = (a, b) => {
      const d = [b[0] - a[0], b[1] - a[1]];
      if (Math.abs(d[1]) < 1e-9) return d[0] > 0 ? 'right' : 'left';
      if (Math.abs(d[0]) < 1e-9) return d[1] > 0 ? 'up' : 'down';
      return null;
    };

    function two(s) {
      const def = TWO[s.kind];
      const o = { iec: symbols === 'iec', cls: s.cls, attrs: s.attrs, u };
      const b = typeof def.b === 'function' ? def.b(o) : def.b;
      if (s.anchor && !['start', 'end', 'mid'].includes(s.anchor)) fail(`${article(s.kind)} is put by its start, end or mid, not ${s.anchor}`, meant(s.anchor, ['start', 'end', 'mid']));
      let path;
      if (s.to) {
        if (s.len != null) fail('a length and a point to go to: give one', `${s.kind} right 3, or ${s.kind} to R1.end`);
        if (s.anchor && s.anchor !== 'start') fail(`${article(s.kind)} that goes to a point starts at at's point`, `at R1.end, then ${s.kind} to C1.start`);
        const start = s.at ? point(s.at) : st.here;
        const end = point(s.to);
        if (same(start, end)) fail('it goes nowhere: its point is where it starts');
        if (s.kind === 'wire' && Math.abs(start[0] - end[0]) > 1e-9 && Math.abs(start[1] - end[1]) > 1e-9) {
          const upright = s.dir === 'up' || s.dir === 'down';
          path = [start, upright ? [start[0], end[1]] : [end[0], start[1]], end];
        } else path = [start, end];
      } else {
        const dir = s.dir || st.dir;
        const L = s.len != null ? s.len : LENGTH;
        const v = unitOf(DIRS[dir]);
        let start = st.here;
        if (s.at) {
          const P = point(s.at);
          start = s.anchor === 'end' ? add(P, v, -L) : s.anchor === 'mid' ? add(P, v, -L / 2) : P;
        }
        path = [start, add(start, v, L)];
      }
      const part = { kind: s.kind, name: s.name, color: s.attrs.color, shapes: [], labels: [], ends: [], wires: [] };
      const start = path[0];
      const end = path[path.length - 1];
      const anchors = { start, end };
      if (s.kind === 'wire') {
        const shape = new Shape();
        shape.add(poly(path));
        part.shapes.push({ shape, m: [1, 0, 0, 1, 0, 0] });
        for (let k = 0; k + 1 < path.length; k++) part.wires.push([path[k], path[k + 1]]);
        for (const p of path) part.ends.push(p);
        for (let k = 1; k + 1 < path.length; k++) part.ends.push(path[k]); // a corner is two ends
        if (path.length === 2) anchors.mid = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
        else anchors.corner = path[1];
      } else {
        const L = Math.hypot(end[0] - start[0], end[1] - start[1]);
        if (L < b - 1e-9) fail(`${article(s.kind)} is ${num(b)} long at least, and this one is ${num(L)}`, `make it longer: ${s.kind} ${dirOf(start, end) || 'right'} ${Math.max(1, Math.ceil(b))}`);
        const c = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
        const deg = (Math.atan2(end[1] - start[1], end[0] - start[0]) * 180) / Math.PI;
        const m = mapOf(deg, s.cls.has('flip'), false, c);
        const shape = new Shape();
        if (b < L) {
          shape.lead([-L / 2, 0], [-b / 2, 0]);
          shape.lead([b / 2, 0], [L / 2, 0]);
        }
        def.draw(shape, o);
        part.shapes.push({ shape, m });
        anchors.mid = c;
        for (const [k, p] of Object.entries(def.anchors || {})) anchors[k] = apply(m, p);
        part.ends.push(start, end, ...Object.keys(def.anchors || {}).map((k) => anchors[k]));
      }
      const el = { kind: s.kind, anchors };
      name(s, el);
      const box = part.shapes.length ? bodyBox(part.shapes[0].shape, part.shapes[0].m) : [start[0], start[1], start[0], start[1]];
      const d = dirOf(path[path.length - 2], end);
      const across = Math.abs(end[0] - start[0]) >= Math.abs(end[1] - start[1]);
      if (s.attrs.side) label(part, s, box, s.attrs.side);
      else later.push({ part, s, box, across });
      parts.push(part);
      st.here = end;
      if (d) st.dir = d;
    }

    function many(s) {
      const o = { iec: symbols === 'iec', cls: s.cls, attrs: s.attrs, u };
      const lines = s.texts.filter((t) => t !== undefined && t !== '');
      if ((s.kind === 'chip' || s.kind === 'dff') && lines.length && !s.attrs.side) o.label = block(lines, SIZE.label);
      const g = MULTI[s.kind](s.kind, o);
      if (s.len != null || s.to) fail(`${article(s.kind)} is put by one of its points, not drawn ${s.to ? 'to a point' : 'to a length'}`, `as ${g.first} at R1.end`);
      const dir = s.dir || 'right';
      const anchor = s.anchor || g.first;
      if (!g.anchors[anchor]) fail(`${article(s.kind)} has no point ${anchor}`, meant(anchor, Object.keys(g.anchors)) || `its points: ${Object.keys(g.anchors).join(', ')}`);
      const P = s.at ? point(s.at) : st.here;
      const mirror = dir === 'left';
      const deg = mirror ? 0 : DIRS[dir];
      const A = apply(mapOf(deg, s.cls.has('flip'), mirror, [0, 0]), g.anchors[anchor]);
      const m = mapOf(deg, s.cls.has('flip'), mirror, [P[0] - A[0], P[1] - A[1]]);
      const anchors = {};
      for (const [k, p] of Object.entries(g.anchors)) anchors[k] = apply(m, p);
      const part = { kind: s.kind, name: s.name, color: s.attrs.color, shapes: [{ shape: g.s, m }], labels: [], ends: g.pins.map((k) => anchors[k]), wires: [] };
      name(s, { kind: s.kind, anchors });
      const side = s.attrs.side || (g.side === 'right' && mirror ? 'left' : g.side);
      if (!g.labelled) label(part, s, bodyBox(g.s, m, true), side);
      parts.push(part);
      if (g.end) {
        st.here = anchors[g.end];
        st.dir = dir;
      } else st.here = P;
    }

    function one(s) {
      const def = ONE[s.kind];
      if (s.len != null || s.to) fail(`${article(s.kind)} is put at a point, not drawn ${s.to ? 'to one' : 'to a length'}`, `as ${s.kind} at R1.end`);
      if (s.anchor) fail(`${article(s.kind)} is put with at alone`, `as ${s.kind} at R1.end`);
      const P = s.at ? point(s.at) : st.here;
      const dir = s.dir || def.dir || st.dir;
      const m = mapOf(DIRS[dir], s.cls.has('flip'), false, P);
      const shape = new Shape();
      def.draw(shape, { iec: symbols === 'iec', cls: s.cls });
      const part = { kind: s.kind, name: s.name, color: s.attrs.color, shapes: [{ shape, m }], labels: [], ends: def.connects ? [P] : [], wires: [] };
      if (s.kind === 'dot') dots.push(P);
      name(s, { kind: s.kind, point: P, anchors: {} });
      const lines = s.texts.filter((t) => t !== undefined && t !== '');
      if (lines.length) {
        const b = block(lines, SIZE.label);
        let at;
        let align;
        if (s.attrs.side || def.above) {
          const side = s.attrs.side || 'above';
          const g = s.kind === 'text' ? 0.05 : 0.3;
          ({ at, align } = {
            above: { at: [P[0], P[1] + g], align: ['center', 'bottom'] },
            below: { at: [P[0], P[1] - g], align: ['center', 'top'] },
            right: { at: [P[0] + g, P[1]], align: ['start', 'middle'] },
            left: { at: [P[0] - g, P[1]], align: ['end', 'middle'] },
          }[side]);
        } else if (s.kind === 'text') {
          at = P;
          align = ['center', 'middle'];
        } else if (s.kind === 'terminal') {
          terminals.push({ part, s, P, m, b });
          parts.push(part);
          st.here = P;
          return;
        } else {
          const v = vec(m, [1, 0]);
          at = apply(m, [def.beyond, 0]);
          align = Math.abs(v[0]) > Math.abs(v[1]) ? (v[0] > 0 ? ['start', 'middle'] : ['end', 'middle']) : v[1] > 0 ? ['center', 'bottom'] : ['center', 'top'];
        }
        part.labels.push({ at, align, html: b.html, est: b.est, size: SIZE.label, cls: '' });
      }
      parts.push(part);
      st.here = P;
    }

    for (const s of doc.stmts) {
      try {
        if (s.cmd === 'at') st.here = point(s.at);
        else if (TWO[s.kind]) two(s);
        else if (ONE[s.kind]) one(s);
        else many(s);
      } catch (e) {
        if (e instanceof CircuitError && !e.line) (e.line = s.n), (e.text = s.text);
        throw e;
      }
    }

    // Where conductors meet: points by key, and whether a point is inside a
    // wire's segment (not at its ends).
    const key = (p) => `${Math.round(p[0] * 1e4)}/${Math.round(p[1] * 1e4)}`;
    const inside = (p, [a, b]) => {
      const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      if (Math.abs(cross) > 1e-6) return false;
      const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
      return t > 1e-6 && t < 1 - 1e-6;
    };

    // A two-terminal part's label goes on the side away from the middle of
    // its circuit (the parts joined to it), so that a loop's labels are
    // outside it: above or below a part that goes across, right or left of
    // one that goes up or down.
    if (later.length) {
      const up = parts.map((_, i) => i);
      const root = (i) => (up[i] === i ? i : (up[i] = root(up[i])));
      const join = (i, j) => (up[root(i)] = root(j));
      const owner = new Map();
      parts.forEach((part, i) =>
        part.ends.forEach((p) => {
          const k = key(p);
          if (owner.has(k)) join(i, owner.get(k));
          else owner.set(k, i);
        }),
      );
      const segs = [];
      parts.forEach((part, i) => part.wires.forEach((sg) => segs.push([sg, i])));
      parts.forEach((part, i) => part.ends.forEach((p) => segs.forEach(([sg, j]) => i !== j && inside(p, sg) && join(i, j))));
      const box = new Map();
      parts.forEach((part, i) => {
        const r = root(i);
        const b = box.get(r) || [Infinity, Infinity, -Infinity, -Infinity];
        for (const p of part.ends) (b[0] = Math.min(b[0], p[0])), (b[1] = Math.min(b[1], p[1])), (b[2] = Math.max(b[2], p[0])), (b[3] = Math.max(b[3], p[1]));
        box.set(r, b);
      });
      for (const { part, s, box: body, across } of later) {
        const b = box.get(root(parts.indexOf(part)));
        const mid = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
        const c = [(body[0] + body[2]) / 2, (body[1] + body[3]) / 2];
        label(part, s, body, across ? (c[1] < mid[1] - 1e-9 ? 'below' : 'above') : c[0] < mid[0] - 1e-9 ? 'left' : 'right');
      }
    }

    // A terminal's label goes on the side away from the conductors that
    // meet it: left of a wire that leaves it to the right.
    for (const { part, s, P, m, b } of terminals) {
      const d = [0, 0];
      for (const other of parts) {
        if (other === part) continue;
        for (const { shape, m: om } of other.shapes)
          for (const q of shape.paths) {
            if (q.how !== 'line' || (!q.lead && other.kind !== 'wire')) continue;
            const pts = points(q.cmds).map((x) => apply(om, x));
            for (const [a, n] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) {
              if (!n || !same(a, P)) continue;
              const v = [n[0] - a[0], n[1] - a[1]];
              const l = Math.hypot(v[0], v[1]) || 1;
              (d[0] += v[0] / l), (d[1] += v[1] / l);
            }
          }
      }
      let side;
      if (Math.hypot(d[0], d[1]) > 1e-9) side = Math.abs(d[0]) >= Math.abs(d[1]) ? (d[0] > 0 ? 'left' : 'right') : d[1] > 0 ? 'below' : 'above';
      else {
        const v = vec(m, [1, 0]);
        side = Math.abs(v[0]) > Math.abs(v[1]) ? (v[0] > 0 ? 'right' : 'left') : v[1] > 0 ? 'above' : 'below';
      }
      const g = ONE.terminal.beyond;
      const { at, align } = {
        above: { at: [P[0], P[1] + g], align: ['center', 'bottom'] },
        below: { at: [P[0], P[1] - g], align: ['center', 'top'] },
        right: { at: [P[0] + g, P[1]], align: ['start', 'middle'] },
        left: { at: [P[0] - g, P[1]], align: ['end', 'middle'] },
      }[side];
      part.labels.push({ at, align, html: b.html, est: b.est, size: SIZE.label, cls: '' });
    }

    // Dots where three or more conductors meet: wires' ends (a corner is
    // two), parts' terminals, and a wire passing through (two).
    if (doc.settings.dots !== false) {
      const count = new Map();
      const at = new Map();
      for (const part of parts)
        for (const p of part.ends) {
          const k = key(p);
          count.set(k, (count.get(k) || 0) + 1);
          at.set(k, p);
        }
      const segs = [].concat(...parts.map((p) => p.wires));
      const drawn = new Set(dots.map(key));
      for (const [k, n] of count) {
        const p = at.get(k);
        const total = n + 2 * segs.filter((sg) => inside(p, sg)).length;
        if (total >= 3 && !drawn.has(k)) {
          drawn.add(k);
          const shape = new Shape();
          ONE.dot.draw(shape);
          parts.push({ kind: 'dot', auto: true, shapes: [{ shape, m: [1, 0, 0, 1, p[0], p[1]] }], labels: [], ends: [], wires: [] });
        }
      }
    }
    return { parts, scale, u };
  }

  // ------------------------------------------------------------ drawing

  function draw(c) {
    const u = c.u;
    const px = (p) => [p[0] * u, -p[1] * u];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const grow = (x, y) => {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    };
    const d = (cmds, m) =>
      cmds
        .map((cmd) => {
          if (cmd[0] === 'Z') return 'Z';
          const out = [];
          for (let i = 1; i + 1 < cmd.length; i += 2) {
            const q = px(apply(m, [cmd[i], cmd[i + 1]]));
            grow(q[0], q[1]);
            out.push(`${fmt(q[0])} ${fmt(q[1])}`);
          }
          return cmd[0] + out.join(' ');
        })
        .join('');
    const mark = (k, m) => {
      const [x, y] = px(apply(m, k.at));
      const r = 0.15 * u;
      grow(x - r, y - r);
      grow(x + r, y + r);
      if (k.mark === '+') return `M${fmt(x - r)} ${fmt(y)}h${fmt(2 * r)}M${fmt(x)} ${fmt(y - r)}v${fmt(2 * r)}`;
      if (k.mark === '-') return `M${fmt(x - r)} ${fmt(y)}h${fmt(2 * r)}`;
      const w = 0.27 * u;
      const a = 0.16 * u;
      return `M${fmt(x - w)} ${fmt(y)}c${fmt(w / 3)} ${fmt(-a * 1.4)} ${fmt((2 * w) / 3)} ${fmt(-a * 1.4)} ${fmt(w)} 0s${fmt((2 * w) / 3)} ${fmt(a * 1.4)} ${fmt(w)} 0`;
    };
    // Text in a box of its own, aligned in it, so that the page lays out its
    // words and formulas; the bounds take its guessed size.
    const text = (t, P) => {
      const [x, y] = P;
      const [w, h] = t.est;
      const [ha, va] = t.align;
      const W = Math.ceil(w + 48);
      const H = Math.ceil(h + 16);
      const bx = ha === 'start' ? x : ha === 'end' ? x - W : x - W / 2;
      const by = va === 'top' ? y : va === 'bottom' ? y - H : y - H / 2;
      const tx = ha === 'start' ? x : ha === 'end' ? x - w : x - w / 2;
      const ty = va === 'top' ? y : va === 'bottom' ? y - h : y - h / 2;
      grow(tx, ty);
      grow(tx + w, ty + h);
      return `<foreignObject class="t-circuit-text t-circuit-${ha} t-circuit-${va}${t.cls ? ` ${t.cls}` : ''}" x="${fmt(bx)}" y="${fmt(by)}" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml"><span>${t.html}</span></div></foreignObject>`;
    };
    const color = (p) => (p.color ? ` color="${esc(p.color)}"` : '');
    const tag = (p) => ` data-part="${p.kind}"${p.name ? ` data-name="${esc(p.name)}"` : ''}${color(p)}`;
    const lines = [];
    const opens = [];
    const texts = [];
    const dots = [];
    for (const p of c.parts) {
      const line = [];
      const fill = [];
      const open = [];
      const words = [];
      for (const { shape, m } of p.shapes) {
        for (const q of shape.paths) (q.how === 'fill' ? fill : q.how === 'open' ? open : line).push(d(q.cmds, m));
        for (const k of shape.marks) line.push(mark(k, m));
        for (const t of shape.texts) {
          let align = t.align;
          if (!align) {
            const v = vec(m, t.out);
            align = Math.abs(v[0]) > Math.abs(v[1]) ? (v[0] < 0 ? ['start', 'middle'] : ['end', 'middle']) : v[1] > 0 ? ['center', 'top'] : ['center', 'bottom'];
          }
          words.push(text({ ...t, align }, px(apply(m, t.at))));
        }
      }
      for (const l of p.labels) words.push(text(l, px(l.at)));
      const body = (line.length ? `<path class="t-circuit-line" d="${line.join('')}"/>` : '') + (fill.length ? `<path class="t-circuit-fill" d="${fill.join('')}"/>` : '');
      // A part's group, with its kind and name, holds its lines and fills;
      // its open shapes go over every wire, in a group of their own, which
      // is the part's where it has nothing else (a terminal).
      if (p.auto) dots.push(fill.join(''));
      else if (body) lines.push(`<g class="t-circuit-part"${tag(p)}>${body}</g>`);
      if (open.length) opens.push(`<g${body || p.auto ? color(p) : ` class="t-circuit-part"${tag(p)}`}><path class="t-circuit-open" d="${open.join('')}"/></g>`);
      if (words.length) texts.push(`<g${color(p)}>${words.join('')}</g>`);
    }
    if (x0 === Infinity) (x0 = y0 = 0), (x1 = y1 = 1);
    if (x1 - x0 > LIMIT.px || y1 - y0 > LIMIT.px) fail(`the circuit is ${Math.round(x1 - x0)} by ${Math.round(y1 - y0)} px, more than ${LIMIT.px}`, 'bring its parts closer together, or draw it as more than one schematic');
    const pad = 6;
    const vb = [Math.floor(x0 - pad), Math.floor(y0 - pad), Math.ceil(x1 + pad), Math.ceil(y1 + pad)];
    const W = vb[2] - vb[0];
    const H = vb[3] - vb[1];
    const named = c.parts.filter((p) => !p.auto && !ONE[p.kind] && p.kind !== 'wire');
    const what = named.slice(0, 12).map((p) => (p.name ? `${p.kind} ${p.name}` : p.kind)).join(', ');
    const aria = `Circuit${what ? `: ${what}${named.length > 12 ? ` and ${named.length - 12} more` : ''}` : ''}`;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" class="t-circuit-svg" viewBox="${vb[0]} ${vb[1]} ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(aria)}">` +
      lines.join('') +
      opens.join('') +
      (dots.length ? `<path class="t-circuit-fill t-circuit-dots" d="${dots.join('')}"/>` : '') +
      texts.join('') +
      '</svg>';
    return { svg, width: W, height: H };
  }

  // ------------------------------------------------------------ the API

  const symbolsOf = (opts) => String((opts && opts.symbols) || OPTIONS.symbols || 'us').toLowerCase();
  function circuitOf(source, opts) {
    try {
      return draw(layout(read(source), { symbols: symbolsOf(opts) }));
    } catch (e) {
      if (!(e instanceof CircuitError)) throw e;
      return { error: { message: e.line ? `line ${e.line} (${e.text}): ${e.message}` : e.message, hint: e.hint, line: e.line || null } };
    }
  }
  T.circuit = circuitOf;

  // The fences are read with the note, so that what stops one is a
  // diagnostic at its line: in the page's panel, and in luccet check.
  const LANGS = /^(?:circuit|schematic)$/i;
  if (typeof T.transform === 'function') {
    T.transform('circuit', (ast, ctx) => {
      const walk = (n) => {
        if (n.type === 'code' && n.lang && LANGS.test(n.lang)) {
          const start = (n.position && n.position.start) || { line: 1, column: 1 };
          const lines = String(n.value || '').split(/\r?\n/);
          const at = (k) => ({ start: { line: start.line + k, column: start.column }, end: { line: start.line + k, column: start.column + (lines[k - 1] || '').length } });
          try {
            const doc = read(n.value || '');
            draw(layout(doc, { symbols: symbolsOf() }));
            // A label's formula that does not read shows as its source.
            if (typeof T.tex === 'function')
              for (const st of doc.stmts)
                for (const text of st.texts || [])
                  for (const m of String(text || '').matchAll(/\$([^$]+)\$/g)) {
                    const r = T.tex(m[1]);
                    if (r && r.error) ctx.report('circuit.tex', at(st.n), `the formula $${m[1]}$ in this circuit's label cannot be read, so it shows as written: ${r.error.message}`, r.error.hint, 'warning');
                  }
          } catch (e) {
            if (!(e instanceof CircuitError)) throw e;
            ctx.report('circuit.error', at(e.line || 1), `this circuit cannot be drawn: ${e.message}`, e.hint, 'error');
          }
        }
        if (n.children) n.children.forEach(walk);
      };
      walk(ast);
    });
  }

  const DOM = typeof document === 'object' && document !== null && document.nodeType === 9;
  if (!DOM) return;

  // A schematic that does not read: the fence back where it was, with the id
  // the wrapper had taken, and the error after it.
  function failed(wrap, error) {
    const pre = wrap.querySelector(':scope > pre');
    const err = document.createElement('div');
    err.className = 't-error t-circuit-error';
    err.textContent = `This circuit cannot be drawn: ${error.message}${error.hint ? `; ${error.hint}` : ''}`;
    if (wrap.id) pre.id = wrap.id;
    wrap.replaceWith(pre, err);
    pre.hidden = false;
    console.warn(`Luccet circuit.js: ${error.message}`);
  }

  // The drawing's bounds take its texts' sizes as guessed; once the page has
  // laid them out, in its fonts, they grow to hold what reaches past them.
  function fit(svg) {
    const box = svg.getBoundingClientRect();
    const vb = svg.viewBox && svg.viewBox.baseVal;
    if (!box.width || !vb || !vb.width) return;
    const k = vb.width / box.width;
    let [x0, y0, x1, y1] = [vb.x, vb.y, vb.x + vb.width, vb.y + vb.height];
    for (const span of svg.querySelectorAll('foreignObject > div > span')) {
      const r = span.getBoundingClientRect();
      if (!r.width) continue;
      x0 = Math.min(x0, Math.floor(vb.x + (r.left - box.left) * k - 2));
      y0 = Math.min(y0, Math.floor(vb.y + (r.top - box.top) * k - 2));
      x1 = Math.max(x1, Math.ceil(vb.x + (r.right - box.left) * k + 2));
      y1 = Math.max(y1, Math.ceil(vb.y + (r.bottom - box.top) * k + 2));
    }
    if (x0 === vb.x && y0 === vb.y && x1 === vb.x + vb.width && y1 === vb.y + vb.height) return;
    svg.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
    svg.setAttribute('width', x1 - x0);
    svg.setAttribute('height', y1 - y0);
  }

  // Fences are pre[data-t=code], listings figure[data-t=code] holding one.
  const LANGUAGE = /(?:^|\s)language-(?:circuit|schematic)(?:\s|$)/i;
  T.define('code', (el) => {
    const pre = el.matches('pre') ? el : el.querySelector(':scope > pre');
    const code = pre && pre.querySelector(':scope > code');
    if (!code || !LANGUAGE.test(code.className)) return;
    const wrap = document.createElement('div');
    wrap.className = 't-circuit';
    if (pre.id) (wrap.id = pre.id), pre.removeAttribute('id');
    if (pre.hasAttribute('data-pos')) wrap.setAttribute('data-pos', pre.getAttribute('data-pos'));
    pre.replaceWith(wrap);
    wrap.append(pre);
    let r;
    try {
      r = circuitOf(code.textContent);
    } catch (e) {
      r = { error: { message: `the schematic stopped (${(e && e.message) || e})` } };
    }
    if (r.error) return failed(wrap, r.error);
    const t = document.createElement('template');
    t.innerHTML = r.svg;
    wrap.insertBefore(t.content, pre);
    pre.hidden = true;
    const svg = wrap.querySelector(':scope > svg');
    fit(svg);
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => fit(svg));
  });
})();

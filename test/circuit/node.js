#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// circuit.js under node: under luccet check and luccet build a schematic
// that reads gives no diagnostic and stays a fence (the drawing is the
// browser's), and one that does not is circuit.error at its line, a label's
// formula that does not read circuit.tex; luccet.circuit, in a stub engine
// with the real one's TeX, draws every part in both symbol styles and every
// direction, moves the pen as the reference says, puts dots where three
// conductors meet, escapes text, keeps chips' pins on the grid, and says
// what stops a schematic, at its line, with what was meant; and the agent
// skill in skills/ is in the Agent Skills format, its schematics draw, and
// its table of points is the add-on's. The browser's part is
// test/circuit/browser.js's.
//
//   LUCCET_ROOT=…/luccet node test/circuit/node.js
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const h = require('../harness');

const SRC = fs.readFileSync(path.join(h.ROOT, 'circuit.js'), 'utf8');

// The add-on in a stub engine: what it registers, and the real engine's TeX.
function load(use = {}) {
  const T = { api: 2, style() {}, define() {}, on() {}, transform() {}, config: { use }, tex: h.luccet.tex };
  vm.runInNewContext(SRC, { window: { luccet: T }, console });
  return T;
}
const T = load();
const draw = (src, opts) => {
  const r = T.circuit(src, opts);
  if (r.error) throw new Error(`${JSON.stringify(src)}: ${r.error.message}${r.error.hint ? `; ${r.error.hint}` : ''}`);
  return r.svg;
};
const U = 28; // px in a unit, at scale 1
const paths = (svg, part) => [...svg.matchAll(new RegExp(`<g class="t-circuit-part" data-part="${part}"[^>]*><path class="t-circuit-line" d="([^"]*)"`, 'g'))].map((m) => m[1]);
const dots = (svg) => {
  const auto = /class="t-circuit-fill t-circuit-dots" d="([^"]*)"/.exec(svg);
  return (auto ? (auto[1].match(/M/g) || []).length : 0) + (svg.match(/data-part="dot"/g) || []).length;
};

const NOTE = '# Circuits\n\n```circuit\nV1: vsource up "$V_s$"\nR1: resistor right "$R$" "1 kΩ"\nC1: capacitor down\nwire to V1.start\nground\nat R1.end\nwire right 2\nterminal "$v_\\text{out}$"\n```\n\n```schematic [A listing]{#lst}\nU1: opamp\n```\n';

h.test("under luccet check and luccet build: no diagnostic, and the page keeps the fences, which the browser draws", async () => {
  const page = await h.checkAndBuild('circuit.js', NOTE);
  h.assert(/<code class="language-circuit">V1: vsource up/.test(page) && /<code class="language-schematic">U1: opamp/.test(page) && !/t-circuit|<svg/.test(page), 'the built fences are fences');
});

h.test('luccet check: circuit.error at the line and column a schematic stops, with its hint, in a list too; circuit.tex for a label whose formula does not read', () =>
  h.inTemp((dir) => {
    fs.copyFileSync(path.join(h.ROOT, 'circuit.js'), path.join(dir, 'circuit.js'));
    const note = ['<!doctype html><meta charset="utf-8"><title>T</title><script src="luccet.js" data-use="circuit.js"></script>', '', '```circuit', 'R1: resistor right', 'R2: resitor down', '```', '', '- a list', '', '  ```schematic', '  wire to R9.end', '  ```', '', '```circuit', 'R1: resistor right "$\\frac{1}$"', '```', ''];
    fs.writeFileSync(path.join(dir, 'n.html'), note.join('\n'));
    const r = h.cli(['check', 'n.html'], { cwd: dir });
    const out = r.out + r.err;
    h.assert(r.code === 1, `exit ${r.code}: ${out}`);
    h.assert(/^n\.html:5:1: error circuit\.error: this circuit cannot be drawn: resitor is not a part\n {4}did you mean resistor\?$/m.test(out), `the misspelt part: ${out}`);
    h.assert(/^n\.html:11:3: error circuit\.error: this circuit cannot be drawn: nothing is named R9\n {4}no part has a name yet/m.test(out), `the fence in the list: ${out}`);
    h.assert(/^n\.html:15:1: warning circuit\.tex: the formula \$\\frac\{1\}\$ in this circuit's label cannot be read, so it shows as written: /m.test(out), `the formula: ${out}`);
    h.assert(/2 errors, 1 warning, 0 infos/.test(out), out);
  }),
);

const TWO = ['wire', 'resistor', 'potentiometer', 'capacitor', 'inductor', 'diode', 'zener', 'schottky', 'led', 'photodiode', 'vsource', 'isource', 'acsource', 'ac', 'battery', 'switch', 'button', 'fuse', 'lamp', 'voltmeter', 'ammeter', 'motor'];
const VARIANTS = ['resistor {.variable}', 'capacitor {.polarized}', 'capacitor {.variable}', 'inductor {.core}', 'switch {.closed}', 'diode {.flip}'];
const ONE = ['ground', 'ground {.signal}', 'ground {.chassis}', 'supply', 'supply {.arrow}', 'terminal', 'dot', 'point', 'text "x"'];
const MULTI = ['opamp', 'opamp {.supplies .flip}', 'npn', 'pnp {.circle}', 'nmos', 'pmos', 'and', 'nand {inputs=3}', 'or', 'nor', 'xor {inputs=4}', 'xnor', 'not', 'buffer', 'chip {left="A >CLK -" right="Y ~Q" top="VCC" bottom="GND"}', 'dff'];

h.test('luccet.circuit: every part draws, in US and IEC symbols, in every direction, labelled', () => {
  let n = 0;
  for (const symbols of ['us', 'iec'])
    for (const dir of ['right', 'up', 'left', 'down'])
      for (const p of [...TWO, ...VARIANTS, ...ONE, ...MULTI]) {
        const [kind, ...rest] = p.split(' ');
        const svg = draw(`symbols ${symbols}\nX1: ${kind} ${dir} ${kind === 'text' ? '' : '"$X_1$" "10 k"'} ${rest.join(' ')}`);
        h.assert(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" class="t-circuit-svg" viewBox="-?\d+ -?\d+ \d+ \d+" width="\d+" height="\d+" role="img" aria-label="[^"]*">[\s\S]*<\/svg>$/.test(svg), `${p} ${dir}: ${svg.slice(0, 200)}`);
        h.assert(!/NaN|Infinity|undefined/.test(svg), `${p} ${dir} ${symbols}: ${svg}`);
        n++;
      }
  return `${n} drawings`;
});

h.test('luccet.circuit: the pen goes on from where a part ends, at moves it, to turns once, after the way it says first; points by name, with offsets', () => {
  h.assert(JSON.stringify(paths(draw('wire right 2\nwire down 1\nwire'), 'wire')) === JSON.stringify(['M0 0L56 0', 'M56 0L56 28', 'M56 28L56 112']), 'on from the last end, in its direction');
  h.assert(paths(draw('R1: resistor right\nat R1.start\nwire down 2\nwire to R1.end'), 'wire')[1] === `M0 ${2 * U}L${3 * U} ${2 * U}L${3 * U} 0`, 'across first');
  h.assert(paths(draw('R1: resistor right\nat R1.start\nwire down 2\nwire up to (3, 1)'), 'wire')[1] === `M0 ${2 * U}L0 -${U}L${3 * U} -${U}`, 'up first');
  h.assert(paths(draw('A: point at (1, 1)\nwire at A + (1, 0) - (0, 2) to A'), 'wire')[0] === `M${2 * U} ${U}L${U} ${U}L${U} -${U}`, 'offsets');
  h.assert(paths(draw('R1: resistor right 4\nwire at R1.mid down 1'), 'wire')[0] === `M${2 * U} 0L${2 * U} ${U}`, 'mid');
  h.assert(paths(draw('wire right 1\nresistor end at (6, 0)'), 'resistor')[0].startsWith(`M${3 * U} 0L`), 'POINT at P: a part put by its end');
  h.assert(paths(draw('U1: opamp\nwire right 1'), 'wire')[0] === `M${3 * U} ${U / 2}L${4 * U} ${U / 2}`, 'on from the opamp out, which its in- at the pen puts at (3, -0.5)');
  h.assert(paths(draw('Q1: npn\nwire right 1'), 'wire')[0] === `M0 0L${U} 0`, 'a transistor leaves the pen where it is');
  h.assert(paths(draw('ground at (2, 2)\nwire right 1'), 'wire')[0] === `M${2 * U} -${2 * U}L${3 * U} -${2 * U}`, 'a part put at a point leaves the pen there');
});

h.test("luccet.circuit: a dot where three or more conductors meet, a wire passing counting two, not where wires cross or turn; dots off; an explicit dot is not drawn twice", () => {
  const n = (src) => dots(draw(src));
  h.assert(n('wire right 4\nat (2, 0)\nwire down 2') === 1, 'a T');
  h.assert(n('wire right 4\nat (2, 2)\nwire down 4') === 0, 'a crossing');
  h.assert(n('wire right 2\nwire down 2') === 0 && n('wire to (2, -2)') === 0, 'a corner');
  h.assert(n('wire to (2, -2)\nat (2, 0)\nwire up 1') === 1, "a wire's corner and one more");
  h.assert(n('R1: resistor right\nC1: capacitor down\nat R1.end\nwire right 2') === 1, 'two parts and a wire');
  h.assert(n('dots off\nwire right 4\nat (2, 0)\nwire down 2') === 0, 'dots off');
  h.assert(n('wire right 4\nat (2, 0)\nwire down 2\ndot at (2, 0)') === 1, 'an explicit dot');
  h.assert(n('terminal\nwire right 2\nterminal') === 0, 'terminals');
});

h.test("luccet.circuit: text escaped, $…$ through the engine's TeX as MathML, a label above its value; color= on the part, and only a CSS colour", () => {
  const svg = draw('resistor right "<script>&" "$R_1$ = 1 kΩ" {color=red}');
  h.assert(/&lt;script&gt;&amp;<br><span class="t-math"><math[^>]*>[\s\S]*<\/math><\/span> = 1 kΩ/.test(svg), `the label: ${svg}`);
  h.assert(/<g class="t-circuit-part" data-part="resistor" color="red">/.test(svg), 'the colour');
  h.assert(!/<script/.test(svg), 'no markup from the source');
  for (const c of ['#0af', 'rgb(10, 20, 30)', 'oklch(70% 0.1 200)']) draw(`resistor {color="${c}"}`);
  const bad = T.circuit('resistor {color="red\\" onclick=\\"x"}');
  h.assert(bad.error && /is not a colour/.test(bad.error.message), JSON.stringify(bad));
  const tex = draw('resistor "$\\frac{1}$"');
  h.assert(/\$\\frac\{1\}\$/.test(tex), 'a formula that does not read shows as written');
});

h.test('luccet.circuit: US symbols by default; symbols iec, an option, or the page’s ?symbols=iec, draws a resistor as a box', () => {
  const box = (svg) => /Z$/.test(paths(svg, 'resistor')[0].split('M').filter(Boolean).pop() || '');
  h.assert(!box(draw('resistor')), 'US: a zigzag');
  h.assert(box(draw('symbols iec\nresistor')) && box(draw('resistor', { symbols: 'iec' })), 'IEC: the setting, the option');
  h.assert(box(load({ circuit: { symbols: 'IEC' } }).circuit('resistor').svg), "the page's option");
  h.assert(!box(load({ circuit: { symbols: 'iec' } }).circuit('symbols us\nresistor').svg), 'the setting over the option');
});

h.test('luccet.circuit: the svg is the size of what it draws, scale makes it larger, and its label names the parts', () => {
  const one = /width="(\d+)" height="(\d+)"/.exec(draw('wire right 10'));
  const two = /width="(\d+)" height="(\d+)"/.exec(draw('scale 2\nwire right 10'));
  h.assert(Number(one[1]) === 10 * U + 12 && Number(two[1]) === 20 * U + 12, `${one[0]}, ${two[0]}`);
  h.assert(/aria-label="Circuit: vsource V1, resistor R1, opamp U1"/.test(draw('V1: vsource up\nR1: resistor right\nwire right 1\nU1: opamp\nground at V1.start')), 'the label');
});

h.test("luccet.circuit: a chip's pins end on one grid, wherever they are, so that wires between them go straight", () => {
  for (const attrs of ['left="A B C" right="Y Z" top="VCC RST" bottom="GND"', 'left="D >CLK" right="Q ~Q"', 'left="A0 A1 A2 - ~E" right="Y0 Y1 Y2 Y3" top="VCCC" bottom="G1 G2 G3"', 'top="LONGNAME X" bottom="Q"']) {
    const names = attrs.match(/"[^"]*"/g).join(' ').replace(/"/g, ' ').split(/\s+/).filter((p) => p && p !== '-').map((p) => p.replace(/^>/, ''));
    const svg = draw([`U1: chip {${attrs}} "U1"`, ...names.map((p) => `at U1.${p}\nwire right 1`)].join('\n'));
    const ends = paths(svg, 'wire').map((d) => /^M(-?[\d.]+) (-?[\d.]+)L/.exec(d).slice(1).map(Number));
    const off = ends.filter(([x, y]) => !Number.isInteger((x - ends[0][0]) / U) || !Number.isInteger((y - ends[0][1]) / U));
    h.assert(ends.length === names.length && !off.length, `${attrs}: ${JSON.stringify(ends)}`);
  }
});

h.test('luccet.circuit: what stops a schematic, at its line, with what was meant', () => {
  const ERRORS = [
    ['R1: resitor right', 1, /^line 1 \(R1: resitor right\): resitor is not a part$/, /did you mean resistor\?/],
    ['R1: resistor right\nwire to R2.end', 2, /nothing is named R2/, /did you mean R1\?/],
    ['U1: opamp\nwire to U1.inn', 2, /U1 is an opamp, which has no point inn/, /did you mean in-\?/],
    ['U1: opamp\nwire to U1', 2, /U1 is an opamp: name one of its points/, /U1\.in-, U1\.in\+, U1\.out/],
    ['resistor right 1', 1, /a resistor is 1\.5 long at least, and this one is 1/, /resistor right 2/],
    ['and {inputs=20}', 1, /inputs=20 is not a number of inputs/, /2 to 16/],
    ['not {inputs=2}', 1, /a not gate has one input/],
    ['wire to R1.end+(0,1)', 1, /write a space before and after the \+ of an offset/],
    ['led right {.bogus}', 1, /an led has no variant \.bogus/, /\.flip/],
    ['resistor {sid=left}', 1, /a resistor has no attribute sid/, /did you mean side\?/],
    ['resistor {side=top}', 1, /side=top is not a side/, /above, below, left, right/],
    ['resistor rihgt', 1, /rihgt is not something a resistor takes/, /did you mean right\?/],
    ['resistor right left', 1, /two directions: right and left/],
    ['resistor "a" "b" "c"', 1, /three texts/],
    ['R1: resistor\nR1: capacitor', 2, /R1 names the resistor on line 1 already/],
    ['here: point', 1, /here cannot be a name/],
    ['left: point', 1, /left cannot be a name/],
    ['wire to here', 1, /it goes nowhere/],
    ['nmos 3', 1, /an nmos is put by one of its points, not drawn to a length/],
    ['ground to (1, 1)', 1, /a ground is put at a point, not drawn to one/],
    ['resistor right 2 to (5, 0)', 1, /a length and a point to go to: give one/],
    ['resistor "open', 1, /a quote is never closed/],
    ['resistor {side=left', 1, /a \{ is never closed/],
    ['resistor ; capacitor', 1, /";" cannot stand here/],
    ['symbols din', 1, /symbols needs symbols us or symbols iec/],
    ['scale 9', 1, /scale needs a number from 0\.25 to 4/],
    ['at', 1, /a point is missing/],
    ['chip {left="A A"}', 1, /two pins are named A/],
    ['chip', 1, /a chip has no pins/],
    ['text', 1, /text needs its words in quotes/],
    ['# only a comment', null, /the circuit is empty/],
    ['wire right 1000\nwire down 1000', null, /more than 20000/],
  ];
  for (const [src, line, message, hint] of ERRORS) {
    const r = T.circuit(src);
    h.assert(r.error, `${JSON.stringify(src)} draws`);
    h.assert(r.error.line === line && message.test(r.error.message) && (!hint || hint.test(r.error.hint || '')), `${JSON.stringify(src)}: ${JSON.stringify(r.error)}`);
  }
  return `${ERRORS.length} errors`;
});

h.test('luccet.circuit: comments, names, settings and spacing', () => {
  const a = draw('# a divider\nR1: resistor down "R # not a comment" # a comment\nR2:resistor   down\n\n  ground  ');
  h.assert(/R # not a comment/.test(a) && (a.match(/data-part="resistor"/g) || []).length === 2, 'comments, names without a space, blank lines and indents');
  h.assert(draw('RESISTOR RIGHT') === draw('resistor right'), 'the words in any case');
  h.assert(draw('gnd') === draw('ground') && draw('vcc') === draw('supply') && draw('ac') === draw('acsource') && draw('pot') === draw('potentiometer'), 'aliases');
});

// Where a point lands: the start of a wire drawn from it, in units, y up.
const where = (src, ref) => {
  const d = paths(draw(`${src}\nwire at ${ref} right 1`), 'wire').pop();
  const [x, y] = /^M(-?[\d.]+) (-?[\d.]+)L/.exec(d).slice(1).map(Number);
  return [x / U, -y / U || 0];
};

h.test("the skill's table of points: each where the add-on puts it, from the point the part was put by", () => {
  const TABLE = [
    ['U1: opamp', { 'U1.in+': [0, -1], 'U1.out': [3, -0.5] }],
    ['U1: opamp {.flip}', { 'U1.in+': [0, 1], 'U1.out': [3, 0.5] }],
    ['Q1: npn', { 'Q1.collector': [1.5, 1.5], 'Q1.emitter': [1.5, -1.5] }],
    ['Q1: pnp', { 'Q1.emitter': [1.5, 1.5], 'Q1.collector': [1.5, -1.5] }],
    ['M1: nmos', { 'M1.drain': [1.5, 1.5], 'M1.source': [1.5, -1.5] }],
    ['M1: pmos', { 'M1.source': [1.5, 1.5], 'M1.drain': [1.5, -1.5] }],
    ['G1: nand {inputs=3}', { 'G1.in2': [0, -1], 'G1.in3': [0, -2], 'G1.out': [3, -1] }],
    ['G1: and', { 'G1.in2': [0, -1], 'G1.out': [3, -0.5] }],
    ['G1: not', { 'G1.out': [3, 0] }],
    ['U1: chip {left="A B" right="Y"}', { 'U1.B': [0, -1] }],
  ];
  for (const [src, points] of TABLE)
    for (const [ref, want] of Object.entries(points)) {
      const got = where(src, ref);
      h.assert(JSON.stringify(got) === JSON.stringify(want), `${src}: ${ref} at ${JSON.stringify(got)}, the skill says ${JSON.stringify(want)}`);
    }
});

h.test('skills/: each skill in the Agent Skills format; every circuit fence draws, every html note passes luccet check with the add-on', async () => {
  const dir = path.join(h.ROOT, 'skills');
  const names = fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isDirectory());
  h.assert(names.length && fs.existsSync(path.join(dir, 'README.md')), 'skills/ holds a README and a skill');
  let fences = 0;
  for (const name of names) {
    const md = fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8');
    const front = /^---\n([\s\S]*?)\n---\n/.exec(md);
    h.assert(front, `${name}: no frontmatter`);
    const fields = Object.fromEntries(front[1].split('\n').map((l) => /^([a-z-]+): (.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2]]));
    h.assert(fields.name === name && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) && name.length <= 64, `${name}: its name is ${fields.name}`);
    h.assert(fields.description && fields.description.length <= 1024, `${name}: its description is ${fields.description ? fields.description.length : 0} characters`);
    h.assert(Object.keys(fields).every((k) => ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'].includes(k)), `${name}: fields ${Object.keys(fields)}`);
    h.assert(md.split('\n').length <= 500, `${name}: ${md.split('\n').length} lines, more than 500`);
    h.assert(new RegExp(`\\[\`${name}\`\\]\\(${name}/SKILL\\.md\\)`).test(fs.readFileSync(path.join(dir, 'README.md'), 'utf8')), `${name}: not in skills/README.md`);
    for (const m of md.matchAll(/^( *)```circuit\n([\s\S]*?)^\1```$/gm)) {
      const src = m[2].replace(new RegExp(`^${m[1]}`, 'gm'), '');
      const r = T.circuit(src);
      h.assert(!r.error, `${name}: a circuit fence does not draw: ${r.error && `${r.error.message}; ${r.error.hint}`}\n${src}`);
      fences++;
    }
    for (const m of md.matchAll(/^```html\n([\s\S]*?)^```$/gm))
      await h.inTemp((tmp) => {
        fs.copyFileSync(path.join(h.ROOT, 'circuit.js'), path.join(tmp, 'circuit.js'));
        fs.writeFileSync(path.join(tmp, 'n.html'), `${m[1]}\n\`\`\`circuit\nresistor right\n\`\`\`\n`);
        const r = h.cli(['check', 'n.html'], { cwd: tmp });
        h.assert(r.code === 0 && /0 errors, 0 warnings, 0 infos/.test(r.err), `${name}: an html fence: ${r.out}${r.err}`);
      });
  }
  return `${fences} circuit fences`;
});

h.runTests();

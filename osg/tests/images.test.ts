// Which pictures are content, which belong to a control and which are
// decorative, against scripts/parse_html.py itself: made-up documents with
// pictures inside buttons, links, labels and widget roles, hidden and
// presentational wrappers, tooltips and badges, sizes in attributes and in
// styles (in any script's digits, and too large for a float), lazy loaders'
// srcset and data-src, tracking pixels, icon folders and names, and
// aria-labelledby targets. For each picture: the address with and without
// the page URL, the class and its reason, and whether a control has a name.
//
//   OSG_PARITY_PYTHON=/path/to/python node --test osg/tests/images.test.ts
//   FUZZ_IMAGES=20000 for more documents (default 4000).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { findAll, hasAttr, parseHtml } from '../checks/html.ts';
import { classifyImage, controlHasOwnLabel, controlImageHasAccessibleName, findEnclosingControl, pageIdMap, selectImageSrc } from '../checks/images.ts';
import { callPython } from './python.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..');
const DOCUMENTS = Number(process.env.FUZZ_IMAGES ?? 4000);

function harness(name: string, payload: unknown): any {
  const result = callPython([path.join(here, 'harness.py'), name], JSON.stringify(payload), repo);
  if (result.status !== 0) throw new Error(`harness ${name} failed (${result.status}):\n${result.stderr.slice(-4000)}`);
  return JSON.parse(result.stdout);
}

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(random: () => number, list: readonly T[]): T => list[Math.floor(random() * list.length)];

const PAGE_URLS = ['https://example.com/dir/page.html', 'https://example.com', 'https://example.com/a/b/?q=1#f', 'http://[::1]/x/', 'https://Example.COM:8443/'];

const SOURCES = [
  'https://cdn.example/products/shoe.jpg', '/img/icons/close.svg', 'icons/arrow.png', 'sprite.png', '/a/b/chevron-right.svg', '/uploads/2024/hero.jpg', '/img/spacer.gif',
  '/img/1x1.GIF', '/t/pixel.png', '/t/pixel.png.jpg', 'https://www.facebook.com/tr?id=1', 'https://facebook.com/tr/x', 'https://www.facebook.com/trx', 'https://px.ads.linkedin.com/collect',
  'https://sub.doubleclick.net/x.gif', 'https://notdoubleclick.net/x.gif', 'https://t.co/i/adsct?x', 'https://mc.yandex.ru/watch/1', 'https://www.googleadservices.com/pagead/conversion/1/',
  'data:image/gif;base64,R0lGODlhAQABAAAAACw=', 'DATA:image/png;base64,iVBOR', 'blob:https://x.example/1', 'about:blank', 'javascript:void(0)', 'JAVASCRIPT:x', 'http://[::1', 'http://[::1]/icons/a.png',
  'https://user@Host.EXAMPLE:8080/Icons/A.PNG', 'ftp://x.example/icon.png', '//cdn.example/photo.jpg', '../screenshot-1.png', 'img/hero_banner.webp', 'img/my.icon.png', 'mockup.final.png',
  ' /x.png ', '/diagram/', '/a/b/', 'https://x.example/a b.png', '/emoji/smile.png', '/blog/post/icon.png', '/gallery/badge-new.png', 'tooltip.svg', '/static/logo.svg', 'x'.repeat(2100),
  '\u{A0}/y.png', '/caf\u{E9}/photo.jpg', 'https://\u{FF21}.example/x.png', '/img/Spinner_Loader.gif', '/img/item', '', ' ',
];
const SRCSETS = [
  'a.jpg 1x, b.jpg 2x', 'a.jpg, b.jpg', 'a.jpg 100w,b.jpg 200w', ' , ,a.jpg', ',\u{B}', 'a.jpg\u{A0}1x', 'data:image/png;base64,AAA 1x, real.jpg 2x', 'javascript:x 1x',
  'http://[bad 1x, ok.jpg 2x', Array.from({ length: 12 }, (_, at) => `p${at}.jpg ${at + 1}x`).join(', '), `${'z'.repeat(8200)}.jpg 1x, late.jpg 2x`, '/icons/a.svg', '/products/a.jpg 2x', '',
  'a.jpg 1x,b.jpg', 'a.jpg,,b.jpg', '\u{2003}a.jpg', 'x.jpg 1x , , y.jpg',
];
const SIZES = ['48', '49', '0', '1', '1.4', '1.5', '2.5', '0.5', '48px', '48 PX', '48.5', '47.5', '\u{663}\u{662}', '\u{FF14}\u{FF19}', '9'.repeat(400), '-1', '', 'auto', ' 10 ', '10\n', '100%', '1e3', '20.', '.5', '200', '1\u{A0}'];
const STYLES = [
  'width:10px', 'height: 20PX;', 'WIDTH:1px; height:1px', `width:${'9'.repeat(400)}px`, 'display:none', 'visibility: hidden !important', 'max-width:10px', 'x;width:5px', 'width:100px;height:5px',
  'display: none', 'Display:None!important', 'width:\u{663}px', 'width:10pxx', 'width:10.5px', 'opacity:0',
];
const TABINDEXES = ['0', '-1', '-0', '+1', '1_0', '\u{663}', '-\u{663}', ' 0 ', 'x', '-0_0', '00', '1__0', '_1', ''];
const TEXTS = ['Save', '  ', '\u{A0}', '\u{200B}', 'Go &amp; see', '<span hidden>Hidden</span>', '<span aria-hidden="true">x</span>', '<span style="display:none">x</span>', '<!-- note -->', '<ruby>\u{6F22}<rt>kan</rt></ruby>', '<rt>only ruby</rt>', '<script>x</script>', '<style>p{}</style>', '<template>Tmpl</template>', '<noscript>NS</noscript>'];
const INSIDE = [
  '<input type="text" aria-label="Name">', '<input type="hidden" aria-label="x">', '<input title="t">', '<input type=" SUBMIT " title="t">', '<select aria-labelledby="l1"></select>', '<textarea title="x"></textarea>',
  '<svg aria-label="Logo"></svg>', '<svg><title>Logo</title></svg>', '<svg><title> </title></svg>', '<svg title="t"></svg>', '<svg><title hidden>t</title></svg>', '<svg aria-hidden="true"><title>t</title></svg>',
  '<img alt="Other">', '<img alt="">', '<img title="Other">', '<img hidden alt="Other">', '<a href="/in">Inner</a>', '<button>Inner</button>', '<span role="tooltip">Tip</span>', '<div role="dialog">Dialog</div>',
];
/** Elements aria-labelledby can point at, with the ids it names. */
const LABEL_TARGETS = [
  '<span id="l1">Label one</span>', '<span id="l2"></span>', '<span id="l3"><img alt="Pic"></span>', '<div id="l4" aria-label="L"></div>', '<span id="l5" hidden>Hidden label</span>', '<script id="l6">x</script>',
  '<svg id="l7"><title>Svg</title></svg>', '<img id="l8" alt="Alt">', '<span id="l9" title="T"></span>', '<span id="l1">Second l1</span>', '<span id=" l10 ">Spaced</span>', '<span id="">Empty</span>',
  '<span id="l11"><svg aria-label="S"></svg></span>', '<span id="l12"><span aria-hidden="true">x</span></span>',
];
const LABELLEDBY = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9', 'l10', 'l11', 'l12', 'l2 l1', 'missing', 'self', ''];

/** Elements a picture can sit in: [opening tag, closing tag]. */
const WRAPPERS: Array<[string, string]> = [
  ['<button>', '</button>'], ['<button aria-label="Close">', '</button>'], ['<button title="x">', '</button>'], ['<button aria-labelledby="l1">', '</button>'], ['<button aria-labelledby="l2 l5">', '</button>'],
  ['<button hidden>', '</button>'], ['<button style="display:none">', '</button>'], ['<button aria-hidden="true">', '</button>'], ['<button id="self" aria-labelledby="self">', '</button>'],
  ['<a href="/x">', '</a>'], ['<a>', '</a>'], ['<a href="/x" aria-label="Home">', '</a>'], ['<a href="">', '</a>'], ['<a href="/x" title=" ">', '</a>'],
  ['<label>', '</label>'], ['<details><summary>', '</summary></details>'],
  ['<div role="button">', '</div>'], ['<div role="button link">', '</div>'], ['<span role="link" tabindex="0">', '</span>'], ['<div role="tab">', '</div>'], ['<div role="Option">', '</div>'],
  ['<div role="presentation">', '</div>'], ['<div role="none">', '</div>'], ['<ul role="presentation"><li>', '</li></ul>'], ['<table role="none"><tr><td>', '</td></tr></table>'],
  ['<div role="tooltip">', '</div>'], ['<span class="tooltip">', '</span>'], ['<span class="Badge x">', '</span>'], ['<div data-tooltip>', '</div>'], ['<div data-tip="x">', '</div>'], ['<div class="popover"><span>', '</span></div>'],
  ['<nav>', '</nav>'], ['<section>', '</section>'], ['<figure>', '</figure>'], ['<main>', '</main>'], ['<div role="region">', '</div>'], ['<div role="dialog">', '</div>'], ['<dialog>', '</dialog>'],
  ['<div role="menu">', '</div>'], ['<div role="group">', '</div>'], ['<div role="navigation">', '</div>'],
  ['<div hidden>', '</div>'], ['<div style="display: none !important">', '</div>'], ['<div style="visibility:hidden">', '</div>'], ['<div aria-hidden="TRUE ">', '</div>'], ['<div aria-hidden="false">', '</div>'],
  ['<span class="sr-only">', '</span>'], ['<template>', '</template>'], ['<noscript>', '</noscript>'], ['<p>', '</p>'], ['<span>', '</span>'], ['<div>', '</div>'], ['<svg>', '</svg>'],
];

function imageTag(random: () => number): string {
  const attrs: string[] = [];
  const maybe = (chance: number, make: () => string) => {
    if (random() < chance) attrs.push(make());
  };
  maybe(0.85, () => `src="${pick(random, SOURCES)}"`);
  maybe(0.15, () => `${pick(random, ['srcset', 'data-srcset', 'data-lazy-srcset', 'data-perfmatters-srcset'])}="${pick(random, SRCSETS)}"`);
  maybe(0.15, () => `${pick(random, ['data-src', 'data-lazy-src', 'data-original', 'data-full-url', 'data-ewww-src'])}="${pick(random, SOURCES)}"`);
  maybe(0.6, () => pick(random, ['alt', 'alt=""', 'alt=" "', 'alt="Photo"', 'alt="\u{A0}"']));
  maybe(0.35, () => `width="${pick(random, SIZES)}"`);
  maybe(0.35, () => `height="${pick(random, SIZES)}"`);
  maybe(0.2, () => `style="${pick(random, STYLES)}"`);
  maybe(0.12, () => `role="${pick(random, ['button', 'presentation', 'none', 'presentation img', 'link', 'img', 'Button', 'checkbox'])}"`);
  maybe(0.1, () => `aria-hidden="${pick(random, ['true', 'TRUE ', 'false'])}"`);
  maybe(0.05, () => 'onclick="go()"');
  maybe(0.05, () => `usemap="${pick(random, ['#m', ' '])}"`);
  maybe(0.1, () => `tabindex="${pick(random, TABINDEXES)}"`);
  maybe(0.15, () => `class="${pick(random, ['icon', 'hero-img', 'ui_sprite', 'Emoji', 'photo', 'tracking-pixel', 'x.badge', 'ornament'])}"`);
  maybe(0.08, () => `id="${pick(random, ['icon-1', 'l1', 'Glyph', 'hero'])}"`);
  maybe(0.1, () => `aria-label="${pick(random, ['Open', ' ', ''])}"`);
  maybe(0.1, () => `aria-labelledby="${pick(random, LABELLEDBY)}"`);
  maybe(0.08, () => `title="${pick(random, ['Tip', ' '])}"`);
  maybe(0.04, () => 'hidden');
  for (let at = attrs.length - 1; at > 0; at--) {
    const other = Math.floor(random() * (at + 1));
    [attrs[at], attrs[other]] = [attrs[other], attrs[at]];
  }
  return `<img ${attrs.join(' ')}>`;
}

function fragment(random: () => number, depth: number): string {
  const parts: string[] = [];
  for (let n = 1 + Math.floor(random() * 3); n > 0; n--) {
    const roll = random();
    if (roll < 0.35) parts.push(imageTag(random));
    else if (roll < 0.5) parts.push(pick(random, TEXTS));
    else if (roll < 0.6) parts.push(pick(random, INSIDE));
    else if (roll < 0.65) parts.push(pick(random, LABEL_TARGETS));
    else if (depth < 5) {
      const [open, close] = pick(random, WRAPPERS);
      parts.push(open + fragment(random, depth + 1) + close);
    }
  }
  return parts.join('');
}

function documents(random: () => number): Array<{ html: string; url: string }> {
  const out: Array<{ html: string; url: string }> = [];
  for (let n = 0; n < DOCUMENTS; n++) {
    const targets = Array.from({ length: Math.floor(random() * 3) }, () => pick(random, LABEL_TARGETS)).join('');
    const base = random() < 0.1 ? `<base href="${pick(random, ['/other/', 'https://other.example/'])}">` : '';
    out.push({ html: `<html><head>${base}</head><body>${targets}${fragment(random, 0)}</body></html>`, url: pick(random, PAGE_URLS) });
  }
  // Written out once: the edges the made-up ones may miss.
  out.push(
    { html: '<button><img src="/a.png" width="49"></button>', url: PAGE_URLS[0] },
    { html: '<button aria-label="Close"><img src="/products/a.png" alt=""></button>', url: PAGE_URLS[0] },
    { html: '<a href="/x"><img src="/a.png" alt="Home"><span>Home</span></a>', url: PAGE_URLS[0] },
    { html: `<img src="/a.png" width="${'9'.repeat(400)}">`, url: PAGE_URLS[0] },
    { html: '<img srcset=",\u{B}" src="/a.png">', url: PAGE_URLS[0] },
    { html: '<img src="/a.png" tabindex="-\u{663}">', url: PAGE_URLS[0] },
    { html: '<div role="button"><section><div role="link"><img src="/a.png"></div></section></div>', url: PAGE_URLS[0] },
    { html: '<span class="badge"><span><span><img src="/a.png"></span></span></span>', url: PAGE_URLS[0] },
    { html: '<div role="tooltip"><span><span><span><img src="/a.png"></span></span></span></div>', url: PAGE_URLS[0] }
  );
  return out;
}

type Row = [string, string, string, string | null, boolean, string | null, boolean | null];

function portRows(doc: { html: string; url: string }): { images: Row[]; links: boolean[] } | { error: string } {
  const root = parseHtml(doc.html);
  const idMap = pageIdMap(root);
  try {
    const images = findAll(root, 'img').map((img): Row => {
      const src = selectImageSrc(img);
      const resolved = selectImageSrc(img, doc.url);
      const [imageClass, reason] = classifyImage(img, resolved || src, idMap);
      const control = findEnclosingControl(img);
      return [src, resolved, imageClass, reason, controlImageHasAccessibleName(img, idMap), control ? control.name : null, control ? controlHasOwnLabel(control, img, idMap) : null];
    });
    const links = findAll(root, 'a').filter((a) => hasAttr(a, 'href')).map((a) => controlHasOwnLabel(a, null, idMap));
    return { images, links };
  } catch (error) {
    return { error: String(error) };
  }
}

test('pictures: content, control or decorative, the reason, and whether a control has a name, as parse_html.py says', () => {
  const docs = documents(seeded(4848));
  const py: Array<{ images: Row[]; links: boolean[] } | { error: string }> = harness('images', { documents: docs });
  const differences: string[] = [];
  const reasons = new Map<string, number>();
  let images = 0;
  let errors = 0;
  docs.forEach((doc, index) => {
    const ts = portRows(doc);
    const theirs = py[index];
    if (JSON.stringify(ts) !== JSON.stringify(theirs)) {
      differences.push(`${doc.url} ${doc.html.slice(0, 300)}\n  port:   ${JSON.stringify(ts).slice(0, 400)}\n  Python: ${JSON.stringify(theirs).slice(0, 400)}`);
    }
    if ('error' in theirs) {
      errors++;
      return;
    }
    for (const row of theirs.images) {
      images++;
      const key = `${row[2]} ${row[3]}`;
      reasons.set(key, (reasons.get(key) ?? 0) + 1);
    }
  });
  assert.deepEqual(differences.slice(0, 8), [], `${differences.length} of ${docs.length} documents differ`);
  // Every class and reason came up often enough for agreeing to mean something.
  const wanted = [
    'content null', 'control interactive-control', 'decorative aria-hidden', 'decorative role-presentation', 'decorative hidden-control', 'decorative tracking-pixel',
    'decorative labeled-control-empty-alt', 'decorative small-dimensions', 'decorative ui-pattern', 'decorative ui-container',
  ];
  for (const key of wanted) assert.ok((reasons.get(key) ?? 0) >= 20, `${key}: only ${reasons.get(key) ?? 0} pictures`);
  assert.ok(images > DOCUMENTS, `only ${images} pictures`);
  assert.ok(errors > 0, 'some documents stop the script (a float too large, a srcset of other spaces)');
});

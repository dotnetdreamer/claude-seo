---
name: osg-sync
description: After this fork is synced with AgriciDaniel/claude-seo, bring osg/checks (the TypeScript copy of seven Python scripts that Open Screenshot Generator runs) back in line with the scripts, and check osg/manifest.json still names files that exist. Use when asked to "sync osg", "update the osg checks" or after pulling upstream.
---

# Bring osg/ in line with upstream

`osg/checks/` is a TypeScript version of seven scripts. Upstream changes them
often. This skill finds what changed and makes the TypeScript match, proven
by the tests in `osg/tests/`.

## 1. Set up once

```bash
python3 -m venv .venv
.venv/bin/pip install beautifulsoup4 lxml lxml_html_clean requests urllib3
```

(`requirements.txt` holds the versions upstream pins; those four are all the
parity tests import.)

## 2. See what moved

Find the last commit osg was checked against: the newest commit that touched
`osg/checks/`.

```bash
last=$(git log -1 --format=%H -- osg/checks)
git diff "$last"..HEAD -- scripts/page_checks.py scripts/parse_html.py scripts/agentic_check.py scripts/content_quality.py scripts/metadata_template.py scripts/url_safety.py scripts/sitemap_discovery.py
```

Read the diff. For each change, note whether it moves a threshold, a message,
a severity, a check id, a phrase list, the robots.txt agent list
(`AI_AGENTS`) or how a value is counted.

## 3. Run the parity tests

```bash
OSG_PARITY_PYTHON=.venv/bin/python node --test osg/tests/*.test.ts
```

If upstream raised its lxml, libxml2, BeautifulSoup or Python version, write
the tables again first: `make_entities.py`, `make_pyunicode.py`,
`make_codecs.py`, and `make_libxml.py` with the `HTMLparser.c` of the libxml2
lxml bundles (the script says where to get it). `checks/xml.ts` follows
libxml2's `parser.c`, `parserInternals.c` and `uri.c` of that version too
(namespace checks, which errors stop it and which it records, the URI
parse), so read their diff and match it. Then run the tests with larger
counts once, for example `FUZZ_PAGES=20000 FUZZ_TREES=20000 FUZZ_XML=40000
FUZZ_SITEMAPS=20000`.

In the TypeScript, never use JavaScript's own trim, `\s`, `\w`, `\d`, `\b`,
`\p{...}`, `toLowerCase()`, `sort()` or `.length` on text where the script uses
Python's: use `checks/py.ts`. Never write a lookbehind or use the `i` flag
(`osg/README.md` says why; `tests/webkit.test.ts` fails on either).
A failure names the page or file and shows the difference. Change the
matching file in `osg/checks/` until the tests pass. Keep the TypeScript
close to the Python line by line, so the next diff is easy to follow.

## 4. Cover what is new

The fixtures only prove what they exercise. For a new check, a new agent or a
new branch in the scripts, add a page to `osg/tests/fixtures/pages/` (an
`.html` and a `.json` with its `url` and optional `headers`), a file to
`fixtures/robots/`, `fixtures/llms/` or `fixtures/text/`, or a pair to
`fixtures/metadata-pairs.json`. Run the tests again. A new test that passes
before you change the TypeScript proves nothing: check it fails first.

## 5. Check the manifest

`osg/tests/manifest.test.ts` fails when a file in `osg/manifest.json` is gone,
or when a job's files no longer fit its `maxCharacters` together.

If upstream renamed or split a file, point the manifest at the new path. If a
job's files grew past its `maxCharacters`, raise it, with room for the next
few releases (the app sends 150,000 at most). The app skips a file that
doesn't fit and shows no message, so keep the most useful files first.
Released apps read the manifest from the main branch, so a push reaches them
without an app update. Put the same numbers in the app's `DEFAULT_MANIFEST`
(`src/lib/seo/source.ts`).

## 6. Commit and tell the app

Commit `osg/` on its own, with a message that names the upstream commit the
checks now match. Then, in Open Screenshot Generator, run
`npm run sync:seo-checks` to copy the new checks in, and run its unit tests.
The knowledge files need no app change: the app reads them from this
repository's main branch.

// What manifest.json promises the app: every file it names is here, and a
// job's files fit its maxCharacters together. The app sends a job its files
// in order and skips any that would pass the limit, without saying so, and
// released apps read this manifest from the main branch. Upstream's notes
// grow: "ask" lost cwv-thresholds.md that way in December 2026, and
// "fix-plan" never got the hreflang notes.
//
//   node --test osg/tests/manifest.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface Manifest {
  updates: string;
  jobs: Record<string, { files: string[]; maxCharacters: number }>;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'osg', 'manifest.json'), 'utf8')) as Manifest;

/** The five jobs the app knows (SEO_JOBS in its src/lib/seo/source.ts). */
const JOBS = ['fix-plan', 'ai-search', 'copy', 'google', 'ask'];

/** The most the app lets a job send, whatever the manifest says (MAX_CHARACTERS there). */
const APP_LIMIT = 150_000;

/** The paths the app will download (isKnowledgePath there). */
const APP_PATH = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*\.(md|json)$/;

test('every file the manifest names exists, under a path the app downloads', () => {
  assert.deepEqual(Object.keys(manifest.jobs).sort(), [...JOBS].sort());
  const paths = [manifest.updates, ...Object.values(manifest.jobs).flatMap((job) => job.files)];
  for (const file of paths) {
    assert.match(file, APP_PATH);
    assert.ok(fs.existsSync(path.join(root, file)), `${file} is gone: upstream moved or removed it`);
  }
});

test("a job's files fit its maxCharacters, so the app drops none", () => {
  const over: string[] = [];
  for (const [name, job] of Object.entries(manifest.jobs)) {
    assert.ok(job.maxCharacters <= APP_LIMIT, `${name}: the app sends ${APP_LIMIT} characters at most`);
    // .length, as the app counts: UTF-16 units.
    const total = job.files.reduce((sum, file) => sum + fs.readFileSync(path.join(root, file), 'utf8').length, 0);
    if (total > job.maxCharacters) over.push(`${name}: ${total} characters, limit ${job.maxCharacters}`);
  }
  assert.deepEqual(over, [], 'raise maxCharacters in osg/manifest.json, or take a file off the list');
});

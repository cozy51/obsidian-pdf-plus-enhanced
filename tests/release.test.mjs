import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const readJson = (name) => JSON.parse(read(name));

// Merging into main publishes the version in manifest.json, and BRAT relies on that release.
const manifest = readJson('manifest.json');
const beta = readJson('manifest-beta.json');

test('The version is consistent across the files used for a release', () => {
    assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
    assert.equal(readJson('package.json').version, manifest.version);
    assert.equal(beta.id, manifest.id);
    if (!beta.version.includes('beta')) assert.equal(beta.version, manifest.version);
});

test('CHANGELOG.md has a section for each version to release', () => {
    const lines = read('CHANGELOG.md').split(/\r?\n/);
    for (const { version } of [manifest, beta]) {
        assert.ok(lines.includes(`## ${version}`), `"## ${version}" is missing`);
    }
});

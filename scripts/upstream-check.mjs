#!/usr/bin/env node
/** Report whether a newer stable version of the original PDF++ is available. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { repository, version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).upstream;

const output = execFileSync('git', ['ls-remote', '--tags', '--refs', repository], { encoding: 'utf8' });
const compare = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const newer = output.split('\n')
    .map((line) => line.split('refs/tags/')[1])
    .filter((tag) => /^\d+\.\d+\.\d+$/.test(tag) && compare(tag, version) > 0)
    .sort(compare);

console.log(`Base version: ${version}`);
console.log(newer.length
    ? `Newer versions: ${newer.join(', ')}\n${repository}/compare/${version}...${newer.at(-1)}`
    : 'Up to date.');

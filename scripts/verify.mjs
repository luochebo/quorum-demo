import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { Script } from 'node:vm';
import { createHash } from 'node:crypto';

const root = new URL('https://example.org/quorum-demo/');
const read = file => readFileSync('dist/' + file, 'utf8');
const expected = new Set(['THIRD_PARTY_NOTICES.txt', 'vendor/LICENSE.md']);
const pages = ['index', 'sepolia'];
const allowed = new Set(['index.html', 'sepolia.html', 'app.js', 'sepolia.bundle.js',
  'wallet.js', 'vendor/ethers.umd.min.js', 'style.css', 'ballot.svg', 'logo.svg',
  'THIRD_PARTY_NOTICES.txt', 'vendor/LICENSE.md']);
let initialBytes = 0;
for (const name of pages) {
  const file = name + '.html';
  expected.add(file);
  const html = read(file);
  for (const [, path] of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    if (/^https:\/\//.test(path)) continue;
    const url = new URL(path, new URL(file, root));
    assert.ok(url.href.startsWith(root.href), file + ' leaves the project path: ' + path);
    const asset = url.pathname.slice(root.pathname.length) || 'index.html';
    expected.add(asset);
    const data = readFileSync('dist/' + asset);
    if (/\.(css|js|svg)$/.test(asset)) {
      const hash = createHash('sha256').update(data).digest('hex').slice(0, 12);
      assert.equal(url.searchParams.get('v'), hash, 'Stale asset: ' + path);
    }
    if (name === 'index' && asset.endsWith('.js')) initialBytes += data.length;
  }
}
for (const file of expected) {
  assert.ok(statSync('dist/' + file).size > 0, file);
  if (file.endsWith('.js')) new Script(read(file), { filename: file });
}
const actual = readdirSync('dist', { recursive: true })
  .filter(file => statSync('dist/' + file).isFile()).map(file => file.replaceAll('\\', '/'));
assert.deepEqual(new Set(actual), expected, 'Unexpected or missing public files');
assert.deepEqual(new Set(actual), allowed, 'Only approved production assets can be published');
for (const file of ['index.html','sepolia.html','app.js','sepolia.bundle.js']) {
  assert.doesNotMatch(read(file), /lesson-\d|部署练习|127\.0\.0\.1|localhost|sourceMappingURL/);
}
assert.doesNotMatch(read('index.html'), /wallet\.js|ethers\.umd/);
assert.doesNotMatch(read('app.js'), /metaMask\.|eth_requestAccounts|eth_accounts|eip6963|window\.ethereum/);
assert.match(read('THIRD_PARTY_NOTICES.txt'), /ethers@6\.17\.0/);
assert.ok(initialBytes > 0 && initialBytes < 40 * 1024, 'Home JS exceeds 40 KiB or is missing');
console.log('Verified %d pages and %d files. Initial demo JS: %d bytes.', pages.length, actual.length, initialBytes);

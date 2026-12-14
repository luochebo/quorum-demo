import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

// Both EVM exercises import the same library graph. Include licenses and
// versioned source archive URLs for the packages shipped in the browser.
export function writeNotices(metafile) {
  const read = path => readFileSync(path, 'utf8').trim();
  const packages = JSON.parse(read('package-lock.json')).packages;
  const roots = Object.keys(packages).filter(Boolean).sort((a,b) => b.length - a.length);
  const licenses = new Map();
  const seen = new Set();
  for (const file of Object.keys(metafile.inputs).sort()) {
    if (!file.startsWith('node_modules/')) continue;
    const root = roots.find(dir => file.startsWith(dir + '/'));
    if (!root) throw new Error('Missing dependency in lock file: ' + file);
    const pkg = packages[root];
    if (seen.has(pkg.resolved)) continue;
    seen.add(pkg.resolved);
    const license = readdirSync(root).find(name => /^licen[cs]e(\..*)?$/i.test(name));
    const text = license ? read(root+'/'+license) :
      pkg.license === 'MPL-2.0' ? read('node_modules/@ethereumjs/evm/LICENSE') : null;
    if (!text) throw new Error('Missing license: ' + root);
    const sources = licenses.get(text) || [];
    sources.push(root.split('node_modules/').pop() + '@' + pkg.version + ' (' + pkg.license + ')\n' + pkg.resolved);
    licenses.set(text, sources);
  }
  const notices = [
    read('LICENSE'),
    'ethers@6.17.0\nhttps://registry.npmjs.org/ethers/-/ethers-6.17.0.tgz\n\n' + read('dist/vendor/LICENSE.md'),
    'The bundled EthereumJS exercises include the following third-party packages.\nVersioned links point to their original npm source archives.',
    ...Array.from(licenses, ([text, sources]) => sources.join('\n') + '\n\n' + text)
  ];
  writeFileSync('dist/THIRD_PARTY_NOTICES.txt', notices.join('\n\n-----\n\n') + '\n');
}

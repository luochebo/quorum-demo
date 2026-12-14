import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import ethers from '../src/vendor/ethers.umd.min.js';
import { compile, compilePair } from '../lessons/compile.mjs';
import { deployment } from '../lessons/deployment.mjs';
import { writeNotices } from './notices.mjs';

const dev = process.argv.includes('--dev');
const lesson = dev ? undefined : process.argv[2];
if (lesson && !['4','5','6'].includes(lesson)) throw new Error('Unknown lesson: ' + lesson);
const pages = ['index', 'sepolia', 'lesson-3', 'lesson-4', 'lesson-5', 'lesson-6'];
const files = ['logo.svg', 'ballot.svg', 'vendor/LICENSE.md', 'vendor/ethers.umd.min.js'];
mkdirSync('dist/vendor', { recursive: true });
for (const file of files) copyFileSync('src/' + file, 'dist/' + file);

// Keep the wallet adapter as a classic script for the DevTools lessons.
const options = { target: 'es2022', charset: 'utf8', minify: !dev, legalComments: 'eof' };
await build({ ...options, entryPoints: ['src/style.css', 'src/wallet.js'], outdir: 'dist' });
await build({ ...options, entryPoints: ['src/app.js'], bundle: true, outfile: 'dist/app.js',
  sourcemap: dev ? 'inline' : false });

function bundle(input, output, define) {
  return build({
    ...options, entryPoints: ['lessons/' + input + '.mjs'], outfile: 'dist/' + output + '.bundle.js',
    bundle: true, metafile: true, minify: true,
    define: { 'process.env.NODE_ENV': '"production"', ...define }
  });
}

if (!lesson || lesson === '4' || lesson === '5') {
  const pair = lesson === '4' ? [compile()] : compilePair();
  const jobs = [];
  if (lesson !== '5') jobs.push(bundle('lesson-4', 'lesson-4', { VOTING_ARTIFACT: JSON.stringify(pair[0]) }));
  if (lesson !== '4') jobs.push(bundle('lesson-5', 'lesson-5', { VOTING_ARTIFACT: JSON.stringify(pair) }));
  const results = await Promise.all(jobs);
  writeNotices({ inputs: Object.assign({}, ...results.map(result => result.metafile.inputs)) });
}

if (!lesson || lesson === '6') {
  const { source, abi, runtime } = compile(undefined, 'contracts/QuorumVoting.sol');
  const deployed = deployment();
  const artifact = { source, abi, runtimeHash: ethers.keccak256(runtime), deployed };
  await Promise.all([
    bundle('lesson-6', 'lesson-6', { QUORUM: JSON.stringify(artifact) }),
    bundle('chain-ui', 'sepolia', { DEPLOYMENT: JSON.stringify(deployed) })
  ]);
}

// Refresh only changed scripts and styles on Pages, keeping stable lesson URLs.
const hashes = new Map();
function versionRef(match, path) {
  if (!hashes.has(path)) {
    const hash = createHash('sha256').update(readFileSync('dist/' + path)).digest('hex');
    hashes.set(path, hash.slice(0, 12));
  }
  return match.replace(path, path + '?v=' + hashes.get(path));
}
for (const page of pages) {
  if (lesson && !['index', 'lesson-3', 'lesson-' + lesson, lesson === '6' && 'sepolia'].includes(page)) continue;
  const html = readFileSync('src/' + page + '.html', 'utf8');
  writeFileSync('dist/' + page + '.html', dev ? html :
    html.replace(/(?:src|href)="([\w./-]+\.(?:css|js))"/g, versionRef));
}
console.log('Quorum built in dist/');

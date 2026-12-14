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
const local = dev || Boolean(lesson);
const outdir = local ? 'dist-dev' : 'dist';
const pages = ['index', 'sepolia'];
if (local) pages.push('lesson-3', 'lesson-4', 'lesson-5', 'lesson-6');
const files = ['logo.svg', 'ballot.svg', 'vendor/LICENSE.md', 'vendor/ethers.umd.min.js'];
mkdirSync(outdir + '/vendor', { recursive: true });
for (const file of files) copyFileSync('src/' + file, outdir + '/' + file);

// Keep the wallet adapter as a classic script for the DevTools lessons.
const options = { target: 'es2022', charset: 'utf8', minify: !dev, legalComments: 'eof' };
await build({ ...options, entryPoints: ['src/style.css', 'src/wallet.js'], outdir });
await build({ ...options, entryPoints: ['src/app.js'], bundle: true, outdir,
  define: { LOCAL_WALLET: JSON.stringify(local) },
  sourcemap: dev ? 'inline' : false });

function bundle(input, output, define) {
  return build({
    ...options, entryPoints: ['lessons/' + input + '.mjs'], outfile: outdir + '/' + output + '.bundle.js',
    bundle: true, metafile: true, minify: true,
    define: { 'process.env.NODE_ENV': '"production"', ...define }
  });
}

if (local && lesson !== '6') {
  const pair = lesson === '4' ? [compile()] : compilePair();
  const jobs = [];
  if (lesson !== '5') jobs.push(bundle('lesson-4', 'lesson-4', { VOTING_ARTIFACT: JSON.stringify(pair[0]) }));
  if (lesson !== '4') jobs.push(bundle('lesson-5', 'lesson-5', { VOTING_ARTIFACT: JSON.stringify(pair) }));
  const results = await Promise.all(jobs);
  writeNotices(outdir, Object.assign({}, ...results.map(result => result.metafile.inputs)));
}

if (!lesson || lesson === '6') {
  const deployed = deployment();
  if (local) {
    const { source, abi, runtime } = compile(undefined, 'contracts/QuorumVoting.sol');
    const artifact = { source, abi, runtimeHash: ethers.keccak256(runtime), deployed };
    await bundle('lesson-6', 'lesson-6', { QUORUM: JSON.stringify(artifact) });
  }
  const client = await bundle('chain-ui', 'sepolia', { DEPLOYMENT: JSON.stringify(deployed) });
  if (!local) writeNotices(outdir, client.metafile.inputs);
}

// Refresh only changed scripts and styles on Pages, keeping stable lesson URLs.
const hashes = new Map();
function versionRef(match, path) {
  if (!hashes.has(path)) {
    const hash = createHash('sha256').update(readFileSync(outdir + '/' + path)).digest('hex');
    hashes.set(path, hash.slice(0, 12));
  }
  return match.replace(path, path + '?v=' + hashes.get(path));
}
for (const page of pages) {
  if (lesson && !['index', 'lesson-3', 'lesson-' + lesson, lesson === '6' && 'sepolia'].includes(page)) continue;
  let html = readFileSync('src/' + page + '.html', 'utf8');
  if (local && page === 'index') html = html.replace('<script src="app.js"', '<script src="wallet.js" defer></script>\n  <script src="app.js"');
  writeFileSync(outdir + '/' + page + '.html', local ? html :
    html.replace(/(?:src|href)="([\w./-]+\.(?:css|js|svg))"/g, versionRef));
}
console.log('Quorum built in ' + outdir + '/');

import { build } from 'esbuild';
import { compile, compilePair } from './compile.mjs';
import { writeNotices } from './notices.mjs';

const lesson = process.argv[2] === '5' ? 5 : 4;
const artifact = lesson === 5 ? compilePair() : compile();
const result = await build({
  metafile: true,
  entryPoints: [`lessons/lesson-${lesson}.mjs`],
  outfile: `dist/lesson-${lesson}.bundle.js`,
  bundle: true, minify: true, platform: 'browser', target: 'es2022',
  define: { VOTING_ARTIFACT: JSON.stringify(artifact), 'process.env.NODE_ENV': '"production"' },
  legalComments: 'eof'
});
writeNotices(result.metafile);
console.log(`已编译 QuorumVoting.sol 并更新第 ${lesson} 节练习页`);

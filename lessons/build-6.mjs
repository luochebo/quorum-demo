import { build } from 'esbuild';
import { compile } from './compile.mjs';
import ethers from '../dist/vendor/ethers.umd.min.js';
import { deployment } from './deployment.mjs';

const { source, abi, runtime } = compile(undefined, 'contracts/QuorumVoting.sol');
const deployed = deployment();
const artifact = { source, abi, runtimeHash: ethers.keccak256(runtime), deployed };
await build({
  entryPoints: ['lessons/lesson-6.mjs'],
  outfile: 'dist/lesson-6.bundle.js', bundle: true, target: 'es2022',
  define: { QUORUM: JSON.stringify(artifact) }
});
console.log('已生成第六节源码和 ABI，运行时代码哈希', artifact.runtimeHash);
await build({
  entryPoints: ['lessons/chain-ui.mjs'],
  outfile: 'dist/sepolia.bundle.js', bundle: true, target: 'es2022',
  define: { DEPLOYMENT: JSON.stringify(deployed) }
});

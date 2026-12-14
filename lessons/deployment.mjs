import solcRemix from 'solc-remix';
import ethers from '../dist/vendor/ethers.umd.min.js';
import { compile } from './compile.mjs';

// 使用原部署的源码路径和 CRLF 换行，确保元数据也一致。
export function deployment() {
  const path = 'contracts/QuorumVoting.sol';
  const source = compile().source.replace(/\r?\n/g,'\r\n');
  const { abi, runtime } = compile(source, path, solcRemix, 'osaka');
  const runtimeHash = '0x2345c93d27d69abd068d91319108648fb76389c4ff289ca6be68eb6e0be69f86';
  if (ethers.keccak256(runtime) !== runtimeHash) throw new Error('本地源码与已部署的 Sepolia 版本不一致，请核对部署配置。');
  return { address: '0x7Ba686549E2279aDdBDD45886a72d135f76bBa4E', runtimeHash, abi };
}

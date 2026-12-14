import { readFileSync } from 'node:fs';
import solc from 'solc';

const file = 'QuorumVoting.sol';
export function compile(source = readFileSync(new URL('../contracts/' + file, import.meta.url), 'utf8'), path = file, compiler = solc, evmVersion = 'shanghai') {
  const result = JSON.parse(compiler.compile(JSON.stringify({
    language: 'Solidity',
    sources: { [path]: { content: source } },
    settings: {
      evmVersion,
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } }
    }
  })));
  for (const error of result.errors ?? []) {
    if (error.severity === 'error') throw new Error(error.formattedMessage);
    console.warn(error.formattedMessage);
  }
  const contract = result.contracts[path].QuorumVoting;
  return { source, abi: contract.abi, bytecode: '0x' + contract.evm.bytecode.object,
    runtime: '0x' + contract.evm.deployedBytecode.object };
}

// 只在编译时生成反例，不改动原合约的 createProposal 或磁盘源码。
export function compilePair() {
  const storage = compile();
  const source = storage.source.replace(
    /(function vote\([^{}]+\{[^{}]*?Proposal )storage( p = proposals\[id\];)/,
    '$1memory$2'
  );
  if (source === storage.source) throw new Error('请检查 vote 中的 Proposal storage p 声明');
  return [storage, compile(source)];
}

import ethers from '../dist/vendor/ethers.umd.min.js';
import { compilePair } from './compile.mjs';
import { createLab, accounts } from './evm.mjs';

// 两份源码只在 vote() 中差一个关键字。
const artifacts = compilePair();
const lab = await createLab(ethers);
const [a] = accounts;
for (const [index, artifact] of artifacts.entries()) {
  console.log('\n' + ['storage 原版', 'memory 反例'][index]);
  console.log('创建字节码长度', ethers.dataLength(artifact.bytecode), '字节');
  const contract = await lab.deploy(artifact);
  console.log('本地合约地址', contract.address);
  const [id] = await contract.call(a, 'createProposal', '第五节练习', 60);
  await contract.call(a, 'vote', id, 0);
  const { yes } = await contract.call(a, 'proposals', id);
  const [voted] = await contract.call(a, 'hasVoted', id, a);
  console.log('赞成票', yes.toString(), '  已投票', voted);
  try {
    await contract.call(a, 'vote', id, 0);
    throw new Error('意外允许了重复投票');
  } catch (error) {
    if (error.message !== 'Already voted') throw error;
    console.log('再次投票', error.message);
  }
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import ethers from '../dist/vendor/ethers.umd.min.js';
import { compilePair } from './compile.mjs';
import { accounts, createLab, deploy } from './evm.mjs';

const [artifact, memory] = compilePair();
const [a,b,c] = accounts;
test('第五节 · 两次部署状态独立，memory 反例记录了投票但没有写回票数', async () => {
  assert.deepEqual(artifact.abi, memory.abi);
  assert.notEqual(artifact.bytecode, memory.bytecode);
  const lab = await createLab(ethers);
  const left = await lab.deploy(artifact);
  const right = await lab.deploy(memory);
  assert.notEqual(left.address, right.address);
  for (const contract of [left,right]) {
    assert.equal((await contract.call(a, 'createProposal', '第五节', 60))[0], 1n);
  }
  await left.call(a,'vote',1,0);
  assert.equal((await right.call(a,'hasVoted',1,a))[0], false);
  assert.equal((await right.call(a,'proposals',1)).yes, 0n);
  await right.call(a,'vote',1,0);
  for (const contract of [left,right]) {
    assert.equal((await contract.call(a,'hasVoted',1,a))[0], true);
    await assert.rejects(contract.call(a,'vote',1,0), /Already voted/);
    assert.equal((await contract.call(a,'proposals',1)).yes, contract===left ? 1n : 0n);
  }
});
test('创建提案并读取编号、作者与截止时间', async () => {
  const vm = await deploy(artifact, ethers);
  const [id] = await vm.call(a, 'createProposal', '学习 Solidity', 60);
  assert.equal(id, 1n);
  const p = await vm.call(a, 'proposals', id);
  assert.equal(p.title, '学习 Solidity');
  assert.equal(p.author.toLowerCase(), a);
  assert.equal(p.deadline, 1700000060n);
});
test('三个地址分别投赞成、反对、弃权，拒绝重复投票，跨提案独立', async () => {
  const vm = await deploy(artifact, ethers);
  await vm.call(a, 'createProposal', '一', 60);
  await vm.call(a, 'vote', 1, 0);
  await assert.rejects(vm.call(a, 'vote', 1, 1), /Already voted/);
  await vm.call(b, 'vote', 1, 1);
  await vm.call(c, 'vote', 1, 2);
  const p = await vm.call(a, 'proposals', 1);
  assert.deepEqual([p.yes,p.no,p.abstain], [1n,1n,1n]);
  await vm.call(a, 'createProposal', '二', 60);
  assert.equal((await vm.call(a, 'hasVoted', 2, a))[0], false);
  await vm.call(a, 'vote', 2, 2);
  assert.equal((await vm.call(a, 'hasVoted', 2, a))[0], true);
});
test('拒绝空标题、零时长、不存在的提案与非法选项', async () => {
  const vm = await deploy(artifact, ethers);
  await assert.rejects(vm.call(a, 'createProposal', '', 60), /Empty title/);
  await assert.rejects(vm.call(a, 'createProposal', '一', 0), /Invalid duration/);
  await assert.rejects(vm.call(a, 'vote', 0, 0), /Unknown proposal/);
  await assert.rejects(vm.call(a, 'vote', 1, 0), /Unknown proposal/);
  await vm.call(a, 'createProposal', '一', 60);
  await assert.rejects(vm.call(a, 'vote', 1, 3), /revert/);
  assert.equal((await vm.call(a, 'hasVoted', 1, a))[0], false);
});
test('截止前一秒可投，截止时拒绝，票数不变', async () => {
  const vm = await deploy(artifact, ethers);
  await vm.call(a, 'createProposal', '一', 60);
  vm.advance(59);
  await vm.call(b, 'vote', 1, 0);
  vm.advance(1);
  await assert.rejects(vm.call(c, 'vote', 1, 0), /Voting closed/);
  assert.equal((await vm.call(a, 'proposals', 1)).yes, 1n);
});

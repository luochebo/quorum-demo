import { test } from 'node:test';
import assert from 'node:assert/strict';
import ethers from '../dist/vendor/ethers.umd.min.js';
import { inspect } from './sepolia.mjs';
import { compile } from './compile.mjs';
import { deploy, accounts } from './evm.mjs';
import { openVoting, loadPage, submitVoteAction } from './chain.mjs';
import { deployment } from './deployment.mjs';

const artifact = compile(undefined, 'contracts/QuorumVoting.sol');
artifact.runtimeHash = ethers.keccak256(artifact.runtime);
const sepolia = async () => ({ chainId: 11155111n });
const target = deployment();

test('第七节 · 只读提案分页、票数和防重复状态来自本地合约', async () => {
  const local = await deploy(artifact,ethers);
  const abi = new ethers.Interface(target.abi);
  const reader = {
    getNetwork: sepolia,
    getCode: async () => artifact.runtime,
    async call({ data }) {
      const { name, args } = abi.parseTransaction({data});
      return abi.encodeFunctionResult(name, await local.call(accounts[0],name,...args));
    }
  };
  const voting = await openVoting(reader,{ ...target, runtimeHash:artifact.runtimeHash },ethers);
  assert.equal((await loadPage(voting)).count,0n);
  await local.call(accounts[0],'createProposal','First',3600);
  await local.call(accounts[0],'createProposal','Second',3600);
  await local.call(accounts[0],'vote',2,0);
  const page = await loadPage(voting,null,1);
  assert.equal(page.rows[0].title,'Second');
  assert.deepEqual(page.rows[0].counts,[1n,0n,0n]);
  assert.equal((await loadPage(voting,page.next,1)).rows[0].title,'First');
  assert.equal(await voting.hasVoted(2,accounts[0]),true);
});

test('第七节 · 拒绝错误网络、不同代码和过期账户，模拟成功才交给钱包', async () => {
  const sent=[], simulated=[];
  const abi = new ethers.Interface(target.abi);
  const signer = {
    getAddress: async()=>accounts[0],
    call: async tx=>{
      const {name} = abi.parseTransaction(tx);
      simulated.push(name);
      return abi.encodeFunctionResult(name,name==='vote'?[]:[1n]);
    },
    sendTransaction: async tx=>{sent.push(tx);return {hash:'0x'+'0'.repeat(64)}}
  };
  const reader = {getNetwork:sepolia,getCode:async()=>artifact.runtime,getSigner:async()=>signer};
  const options = {reader,ethers,account:accounts[0],deployment:target,action:'createProposal',args:['First',3600],active:()=>true};
  await assert.rejects(submitVoteAction(options),/不匹配/);
  options.deployment = {...target,runtimeHash:artifact.runtimeHash};
  reader.getNetwork = async()=>({chainId:1n});
  await assert.rejects(submitVoteAction(options),/主网/);
  reader.getNetwork = sepolia;
  await assert.rejects(submitVoteAction({...options,account:accounts[1]}),/账户已改变/);
  await assert.rejects(submitVoteAction({...options,active:()=>false}),/已取消/);
  assert.equal(sent.length,0);
  await submitVoteAction(options);
  await submitVoteAction({...options,action:'vote',args:[1,0]});
  assert.deepEqual(simulated,['createProposal','createProposal','vote']);
  assert.deepEqual(sent.map(tx=>abi.parseTransaction(tx).name),['createProposal','vote']);
  for (const tx of sent) {
    assert.equal(tx.to,target.address);
    assert.equal(tx.value,0n);
    assert.equal(tx.chainId,11155111n);
  }
  signer.call = async()=>{throw new Error('Already voted')};
  await assert.rejects(submitVoteAction({...options,action:'vote',args:[1,0]}),/Already voted/);
  assert.equal(sent.length,2);
});

test('第六节 · 拒绝交易哈希、主网和无代码地址', async () => {
  await assert.rejects(inspect({}, '0x'+'1'.repeat(64), artifact, ethers), /交易哈希/);
  await assert.rejects(inspect({getNetwork: async()=>({ chainId: 1n })}, accounts[0], artifact, ethers), /主网/);
  await assert.rejects(inspect({getNetwork:sepolia,getCode:async()=>'0x'},accounts[0],artifact,ethers), /暂无代码/);
});

test('第六节 · 用本地 EVM 返回的提案数验证读取流程，区分代码匹配与接口可读', async () => {
  const contract = await deploy(artifact, ethers);
  const abi = new ethers.Interface(artifact.abi);
  const provider = {
    getNetwork: sepolia,
    getCode: async () => artifact.runtime,
    async call(tx) {
      assert.equal(tx.to.toLowerCase(), contract.address);
      assert.equal(tx.data, abi.encodeFunctionData('proposalCount'));
      return abi.encodeFunctionResult('proposalCount', await contract.call(accounts[0], 'proposalCount'));
    }
  };
  const read = () => inspect(provider,contract.address,artifact,ethers);
  const first = await read();
  assert.equal(first.matches,true);
  assert.equal(first.count,0n);
  await contract.call(accounts[0], 'createProposal', 'First vote', 3600);
  assert.equal((await read()).count,1n);
  provider.getCode = async ()=>'0x1234';
  assert.equal((await read()).matches,false);
  provider.call = async()=> '0x';
  await assert.rejects(read(),/未能读取/);
});

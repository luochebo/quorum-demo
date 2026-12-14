import { createLab, accounts } from './evm.mjs';

const artifacts = VOTING_ARTIFACT;
const $ = id => document.getElementById(id);
const ethers = window.ethers;
const [a] = accounts;
const contracts = [];
const steps = ['部署两个合约', '各创建一条提案', '在 storage 版投赞成', '在 memory 版投赞成', '两边再投一次'];
let index = 0;

artifacts.forEach((item, i) => {
  $('size' + i).textContent = '创建字节码 ' + ethers.dataLength(item.bytecode) + ' 字节';
});
$('source').textContent = artifacts[0].source.slice(artifacts[0].source.indexOf('function vote')).trim().slice(0,-1);
$('abi').textContent = JSON.stringify(artifacts[0].abi.find(item => item.name === 'vote'), null, 2);
$('bytes').textContent = artifacts.map((item,i) => ['storage', 'memory'][i]+'  '+item.bytecode.slice(0,66)+'…').join('\n');
$('log').textContent = '两份合约已由 solc 编译。点击部署，在同一个本地 EVM 中运行它们。无需钱包，刷新后本次数据清空。';
$('next').disabled = false;
$('reset').onclick = () => location.reload();

async function readVotes() {
  for (const [i, contract] of contracts.entries()) {
    const proposal = await contract.call(a, 'proposals', 1);
    const [voted] = await contract.call(a, 'hasVoted', 1, a);
    $('yes' + i).textContent = proposal.yes.toString();
    $('flag' + i).textContent = String(voted);
  }
}

async function runStep() {
  if (index === 0) {
    const lab = await createLab(ethers);
    for (const [i, artifact] of artifacts.entries()) {
      const contract = await lab.deploy(artifact);
      contracts.push(contract);
      $('address' + i).textContent = contract.address;
    }
    return '部署成功。两个本地合约地址不同，各自保存自己的提案和投票记录。';
  }
  if (index === 1) {
    for (const contract of contracts) await contract.call(a, 'createProposal', '第五节练习', 60);
    return '两边分别创建了提案 #1。先只在 storage 版投票，观察另一边是否变化。';
  }
  if (index === 2) {
    await contracts[0].call(a, 'vote', 1, 0);
    return 'storage 版中，p 引用提案本身，p.yes++ 写入了合约存储。另一份合约的状态仍是初始值。';
  }
  if (index === 3) {
    await contracts[1].call(a, 'vote', 1, 0);
    return 'memory 版调用成功，但 p 是一份临时副本，修改没有写回 proposals[1]。hasVoted 是直接写入的，所以它仍然变成了 true。';
  }
  const outcomes = [];
  for (const [i, contract] of contracts.entries()) {
    let outcome = '投票成功';
    try { await contract.call(a, 'vote', 1, 0); }
    catch (err) {
      if (err.message !== 'Already voted') throw err;
      outcome = err.message;
    }
    outcomes.push(['storage', 'memory'][i]+' → '+outcome);
  }
  return outcomes.join('\n')+'\n两个合约都检查 hasVoted。测试时要分别核对投票资格和票数。';
}

$('next').onclick = async () => {
  $('next').disabled = true;
  try {
    const message = await runStep();
    if (index > 0) await readVotes();
    $('log').textContent = message;
    index++;
    if (index === steps.length) {
      $('next').textContent = '实验完成';
    } else {
      $('step').textContent = '0'+(index+1)+' / 05';
      $('next').textContent = steps[index];
      $('next').disabled = false;
    }
  } catch (err) {
    $('log').textContent = '执行失败，请点击重新开始。'+err.message;
  }
};

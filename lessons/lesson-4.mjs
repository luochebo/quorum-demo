import { deploy, accounts } from './evm.mjs';

const artifact = VOTING_ARTIFACT;
const $ = id => document.getElementById(id);
const names = ['赞成', '反对', '弃权'];
let vm, id = 0n, closed = false;
$('source').textContent = artifact.source;
const user = () => accounts[Number($('actor').value)];
const label = () => 'ABC'[Number($('actor').value)];

function status(text, error = false) {
  $('receipt').textContent = text;
  $('receipt').classList.toggle('warn', error);
}
async function read() {
  const proposal = await vm.call(user(), 'proposals', id);
  const [voted] = await vm.call(user(), 'hasVoted', id, user());
  $('title').textContent = proposal.title;
  $('number').textContent = '提案 #' + id + (closed ? ' · 已截止' : ' · 投票中');
  $('sender').textContent = 'msg.sender = ' + user().slice(0,6) + '…' + user().slice(-4);
  $('voted').textContent = 'hasVoted[' + id + '][' + label() + '] = ' + voted;
  const counts = [proposal.yes, proposal.no, proposal.abstain];
  const total = counts.reduce((a,b) => a + b);
  counts.forEach((n,i) => {
    $('value'+i).textContent = n + ' 票';
    $('bar'+i).style.width = total ? Number(n)*100/Number(total)+'%' : '0%';
  });
}
async function run(action) {
  $('controls').disabled = true;
  try {
    await action();
    if (id) await read();
  } catch (err) {
    const messages = {
      'Already voted': '该地址已投过票。切换到另一个地址再试，观察票数变化。',
      'Voting closed': '已到截止时间，合约拒绝了这次投票。'
    };
    status((messages[err.message] || '执行失败，请重试。')+'\n'+err.message, true);
    if (id && messages[err.message]) await read();
  } finally {
    $('controls').disabled = !vm;
  }
}
async function start() {
  vm = await deploy(artifact, window.ethers);
  id = 0n;
  closed = false;
  $('actor').value = '0';
  $('ballot').hidden = true;
  $('setup').hidden = false;
  $('finish').disabled = false;
  status('合约已在本地部署。第一步，用地址 A 创建提案。');
}
$('create').onclick = () => run(async () => {
  const title = $('subject').value.trim();
  if (!title) return status('请输入提案标题。', true);
  [id] = await vm.call(user(), 'createProposal', title, 60);
  $('setup').hidden = true;
  $('ballot').hidden = false;
  status('提案已创建。先投赞成，再用同一地址投反对。');
});
$('actor').onchange = () => run(async () => status('当前调用者为地址 '+label()+'，试着投一票。'));
document.querySelectorAll('[data-choice]').forEach(button => {
  button.onclick = () => run(async () => {
    const choice = Number(button.dataset.choice);
    await vm.call(user(), 'vote', id, choice);
    status(`地址 ${label()} 调用 vote(${id}, ${choice}) 成功，${names[choice]}票 +1。\n再投一次，看看合约会怎样处理。`);
  });
});
$('finish').onclick = () => run(async () => {
  vm.advance(60);
  closed = true;
  $('finish').disabled = true;
  status('本地区块时间已推进 60 秒。再投一票，验证截止条件。');
});
$('reset').onclick = () => run(start);
run(start);

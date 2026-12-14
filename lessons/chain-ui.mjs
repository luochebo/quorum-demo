import { openVoting, loadPage, submitVoteAction } from './chain.mjs';
import { checkNetwork } from './sepolia.mjs';

const deployment = DEPLOYMENT;
const ethers = window.ethers;
const $ = id => document.getElementById(id);
const short = address => address.slice(0,6)+'…'+address.slice(-4);
const labels = ['赞成','反对','弃权'];
const scanner = 'https://sepolia.etherscan.io/';
const publicReader = new ethers.JsonRpcProvider('https://ethereum-sepolia-rpc.publicnode.com',
  11155111, { staticNetwork: true, batchMaxCount: 1 });
const modal = $('modal');
let account = null, generation = 0, listVersion = 0, cursor = null;
let pending = false, intent = null, choice = null;
$('contract').href = scanner+'address/'+deployment.address;
$('contract').textContent = short(deployment.address)+' ↗';
$('contract').title = deployment.address;
$('verify-contract').href = $('contract').href;
$('verify-contract').textContent = deployment.address + ' ↗';

function explain(error) {
  const text = [error.reason, error.shortMessage, error.message].join(' ');
  if (/Already voted/.test(text)) return '该地址已经投过票。';
  if (/Voting closed/.test(text)) return '投票已截止。';
  if (error.code === 4001 || error.code === 'ACTION_REJECTED') return '你已取消钱包请求。';
  if (error.code === 'INSUFFICIENT_FUNDS') return 'Sepolia 测试 ETH 不足以支付 Gas。';
  if (error.code === -32002) return '请先在 MetaMask 处理待确认请求。';
  if (!error.code && /[\u4e00-\u9fa5]/.test(error.message)) return error.message;
  return '请求失败，请检查网络和钱包后重试。';
}
function notify(message, hash) {
  $('tx').textContent = message;
  if (hash) {
    const link = document.createElement('a');
    link.href = scanner+'tx/'+hash;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = ' 查看交易 ↗';
    $('tx').append(link);
  }
}
function updated(address) {
  generation++;
  account = address;
  $('wallet').textContent = account ? short(account)+' · 断开' : '连接 MetaMask';
  if (modal.open) modal.close();
  if (!pending) notify(account ? '已连接 '+short(account)+'。写入操作需在 MetaMask 中确认。' : '当前仅浏览公开提案。');
  refresh();
}
function connected(address) {
  if (!address) throw new Error('未获得账户授权。');
  metaMask.listen(updated, () => {
    updated(account);
    if (!pending) notify('钱包网络已改变，请确认当前站点使用 Ethereum Sepolia。');
  });
  updated(address);
}
// Only the explicit confirmation button may ask for access to an account.
let requestedProposal;
function requestConnection(proposal) {
  requestedProposal = proposal;
  $('connection').showModal();
}
$('cancel-connect').onclick = () => $('connection').close();
$('request-connect').onclick = async () => {
  const proposal = requestedProposal;
  $('connection').close();
  $('wallet').disabled = true;
  try {
    await checkNetwork(metaMask.getProvider());
    const address = await metaMask.connect();
    await checkNetwork(metaMask.getProvider());
    connected(address);
  } catch (err) {
    notify(explain(err));
    return;
  } finally { $('wallet').disabled = false; }
  if (proposal !== undefined) await prepare(proposal);
};
$('wallet').onclick = () => {
  if (pending) return;
  if (!account) return requestConnection();
  metaMask.detach();
  updated(null);
};

function card(p) {
  const item = document.createElement('article');
  const closed = p.deadline <= BigInt(Math.floor(Date.now()/1000));
  const total = p.counts.reduce((s,n) => s+n,0n);
  const colors = ['green','purple','gray'];
  const date = new Date(Number(p.deadline)*1000).toLocaleString('zh-CN');
  item.className = 'card chain-card';
  item.innerHTML = `<div class="meta"><b>QIP-${p.id}</b> · ${short(p.author)}
    <span class="pill ${closed?'ended':''}">${closed?'已截止':'进行中'}</span></div>
    <h3 class="chain-title"></h3>
    <div class="bar">${p.counts.map((n,i)=>n?`<i style="flex:${n};background:var(--${colors[i]})"></i>`:'').join('')}</div>
    <div class="legend">${p.counts.map((n,i)=>`<span><i style="background:var(--${colors[i]})"></i>${labels[i]} <b>${n} 票</b></span>`).join('')}</div>
    <div class="row"><span>共 ${total} 票 · ${date} 截止</span><button class="light" ${closed?'disabled':''}>${closed?'已截止':'参与投票'}</button></div>`;
  item.querySelector('h3').textContent = p.title;
  item.querySelector('button').onclick = () => prepare(p);
  return item;
}
async function votingReader() {
  if (account) {
    try { return await openVoting(metaMask.getProvider(), deployment, ethers); }
    catch { /* 只读浏览可退回公开 RPC。提交时必须重新核对扩展。 */ }
  }
  const id = await publicReader.send('eth_chainId', []);
  if (BigInt(id) !== 11155111n) throw new Error('公开节点网络不匹配。');
  return openVoting(publicReader, deployment, ethers);
}
async function refresh(append = false) {
  const version = ++listVersion;
  $('refresh').disabled = $('more').disabled = true;
  $('status').textContent = '正在核对 Sepolia 合约并读取提案…';
  try {
    const contract = await votingReader();
    const {count,rows,next} = await loadPage(contract, append ? cursor : null);
    if (version !== listVersion) return;
    if (!append) $('cards').replaceChildren();
    $('count').textContent = '全部提案 · '+count;
    if (!count) {
      $('cards').innerHTML = '<div class="empty"><h3>还没有链上提案</h3><p>合约已部署。点击「创建提案」，发起第一场社区投票。</p></div>';
    } else $('cards').append(...rows.map(card));
    cursor = next;
    $('more').hidden = !next;
    $('status').textContent = '合约代码已核对 · '+(contract.runner === publicReader?'PublicNode':'MetaMask')+' · 更新于 '+new Date().toLocaleTimeString('zh-CN');
  } catch (err) {
    if (version !== listVersion) return;
    $('status').textContent = explain(err)+' 可连接 Sepolia 上的 MetaMask 后刷新。';
    if (!append) {
      $('cards').innerHTML = '<div class="empty"><h3>暂时无法读取链上提案</h3><p>请检查连接后点击刷新。</p></div>';
      $('count').textContent = '全部提案';
      $('more').hidden = true;
    }
  } finally {
    if (version === listVersion) $('refresh').disabled = $('more').disabled = false;
  }
}

async function prepare(proposal) {
  if (pending || $('wallet').disabled) return;
  if (!account) return requestConnection(proposal);
  const version = generation;
  try {
    const voting = await openVoting(metaMask.getProvider(), deployment, ethers);
    if (version !== generation) return;
    if (proposal && await voting.hasVoted(proposal.id, account)) {
      if (version === generation) notify('你已经参与了这条提案的投票。');
      return;
    }
    if (version !== generation || modal.open) return;
    intent = proposal;
    choice = null;
    $('dialog-title').textContent = proposal?'投票 · QIP-'+proposal.id:'创建 Sepolia 提案';
    $('message').textContent = '';
    $('sender').textContent = '账户 '+short(account)+' · 合约 '+deployment.address;
    $('submit').disabled = Boolean(proposal);
    if (proposal) {
      $('fields').innerHTML = '<p></p><div id="choices" class="row"></div>';
      $('fields').querySelector('p').textContent = proposal.title;
      labels.forEach((label,i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'light';
        button.textContent = label;
        button.setAttribute('aria-pressed','false');
        button.onclick = () => {
          choice = i;
          for (const option of $('choices').children) option.setAttribute('aria-pressed',String(option===button));
          $('submit').disabled = false;
        };
        $('choices').append(button);
      });
    } else {
      $('fields').innerHTML = `<label for="title">提案标题</label><input required id="title" maxlength="120" placeholder="是否设立社区开发者资助计划？">
        <label for="seconds">投票时长（秒）</label><input required type="number" min="1" max="31536000" step="1" id="seconds" value="3600">
        <small>3600 秒为 1 小时，86400 秒为 1 天。计时从交易所在区块开始。</small>`;
    }
    modal.showModal();
  } catch (err) { notify(explain(err)); }
}
$('action').onsubmit = async event => {
  event.preventDefault();
  if (pending || !account || (intent && choice === null)) return;
  const args = intent ? [intent.id,choice] : [$('title').value.trim(),Number($('seconds').value)];
  if (!intent && !args[0]) { $('message').textContent = '请输入提案标题。'; return; }
  const version = generation;
  const action = intent ? 'vote' : 'createProposal';
  const description = intent ? '投票' : '创建提案';
  pending = true;
  $('create').disabled = $('wallet').disabled = true;
  modal.querySelectorAll('button,input').forEach(el => el.disabled=true);
  $('message').textContent = '正在模拟交易，请核对 MetaMask 中的确认请求…';
  let tx;
  try {
    tx = await submitVoteAction({reader:metaMask.getProvider(),deployment,ethers,account,
      action,args,active:()=>version===generation});
    modal.close();
    notify('交易已提交，等待 Sepolia 确认…',tx.hash);
    const receipt = await tx.wait(1,120000);
    notify(receipt?.status===1 ? description+'已确认。' : '交易未成功，请检查交易记录。',tx.hash);
    await refresh();
  } catch (err) {
    if (tx) {
      notify(err.receipt?.status===0?'交易执行失败。':'暂未确认，请先查看交易状态，避免重复提交。',tx.hash);
      await refresh();
    } else if (modal.open) $('message').textContent = explain(err);
    else notify(explain(err));
  } finally {
    pending = false;
    $('create').disabled = $('wallet').disabled = false;
    modal.querySelectorAll('button,input').forEach(el => el.disabled=false);
  }
};
modal.oncancel = event => { if (pending) event.preventDefault(); };
$('cancel').onclick = () => modal.close();
$('refresh').onclick = () => refresh();
$('more').onclick = () => refresh(true);
$('create').onclick = () => prepare(null);
refresh();

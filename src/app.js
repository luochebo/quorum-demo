import { accounts, hour, seed, restore, tally, castVote } from './demo.mjs';
const $ = selector => document.querySelector(selector);
const modal = $('#modal');
const storageKey = 'quorum-local-demo-v1';
const colors = ['var(--green)', 'var(--purple)', 'var(--gray)'];
const labels = ['赞成', '反对', '弃权'];
const paths = {
  check:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
  wallet:'M19 8V5a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h15a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V6m19 7h-5a2 2 0 1 0 0 4h5',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0m4-3.8a4 4 0 0 1 0 7.6m5 10.2v-2a4 4 0 0 0-3-3.9',
  save:'M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  sort:'M3 6h14M3 11h10M3 16h6m9-5v10m-3.5-3.5L18 21l3.5-3.5',
  close:'M5 5l14 14M19 5 5 19'
};
function icon(name){
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
function escapeHTML(text){
  return String(text).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
const short = a => a.slice(0,6)+'…'+a.slice(-4);
const code = p => 'QIP-'+String(p.id).padStart(3,'0');
const dateFormat = new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const date = t => dateFormat.format(t);
function avatar(address){
  const n = parseInt(address.slice(2,8),16);
  const [bg,fg] = [['#fddccb','#fd804c'],['#d8f7b7','#7fbe47'],['#d4edff','#4c9ee4'],['#e1dafe','#916feb'],['#ffe9a5','#e9b23b'],['#fed9ed','#ec7bb7']][n%6];
  const faces = ['0100010 0011100 0111110 1101011 1111111 1011101 0100010','1000001 1100011 1111111 1011101 1111111 0111110 0010100','0011100 0111110 1111111 1001001 1111111 1111111 1010101'];
  let pixels='';
  faces[n%3].split(' ').forEach((row,y)=>[...row].forEach((v,x)=>{
    if(v==='1') pixels+=`<rect x="${x+2}" y="${y+2}" width="1" height="1"/>`;
  }));
  return `<svg aria-hidden="true" class="avatar" viewBox="0 0 11 11" style="background:${bg}" shape-rendering="crispEdges"><g fill="${fg}">${pixels}</g><path d="M3 5h1v1H3zM7 5h1v1H7z" fill="#262330"/></svg>`;
}
let state;
try { state = restore(localStorage.getItem(storageKey)); } catch { state = seed(); }
if (!LOCAL_WALLET) state.useMetaMask=false;
const walletPrompt=LOCAL_WALLET?'连接钱包':'选择身份';
let walletVersion=0;
let filter='all',selected=null,detailId=null,busy=false,timer,volatile=false;
const mine=()=>location.hash==='#mine';
const voted=p=>Object.hasOwn(p.votes,state.account);
const ended=p=>Date.now()>=p.end;
const saved=p=>state.saved.includes(p.id);
const find=id=>state.proposals.find(p=>p.id===Number(id));
function persist(){
  const snapshot={...state,account:state.useMetaMask?null:state.account};
  try{localStorage.setItem(storageKey,JSON.stringify(snapshot));volatile=false}catch{volatile=true}
  $('.network').innerHTML=`<span></span>${volatile?'临时演示':'本地投票'}`;
}
function toast(text){
  clearTimeout(timer);
  $('#toast').textContent=text+(volatile?'（仅本次页面有效）':'');
  $('#toast').hidden=false;
  timer=setTimeout(()=>$('#toast').hidden=true,2800);
}
function remaining(p){
  const m=Math.ceil((p.end-Date.now())/60000);
  if(m<=0) return date(p.end).split(' ')[0]+' 结束';
  const d=Math.floor(m/1440),h=Math.floor(m%1440/60);
  return '剩余 '+(d?d+' 天 '+(h?h+' 小时':''):h?h+' 小时 '+(m%60?m%60+' 分':''):m+' 分钟');
}
function meta(p,withSave){
  const status=ended(p)?'ended':voted(p)?'voted':'';
  const text=ended(p)?'已结束':voted(p)?'已投票':'进行中';
  return `<div class="meta"><div class="byline">${avatar(p.author)}<b>${code(p)}</b><em></em><span class="author">${p.author.length>18?short(p.author):p.author}</span></div>
    <span class="pill ${status}">${text}</span>${withSave?`<button class="save" data-action="save" data-id="${p.id}" aria-pressed="${saved(p)}" aria-label="${saved(p)?'取消收藏':'收藏'} ${code(p)}">${icon('save')}</button>`:''}</div>`;
}
function result(p,full=false,{total,counts,pct}=tally(p)){
  const bars=counts.map((c,i)=>c?`<i style="flex:${c};background:${colors[i]}"></i>`:'').join('');
  return `<div class="bar" style="${total?'':'background:var(--gray)'}">${bars}</div>
    <div class="legend">${labels.map((l,i)=>`<span><i style="background:${colors[i]}"></i>${l} <b>${pct[i]}%</b>${full?' · '+counts[i]+' 票':''}</span>`).join('')}</div>
    <div class="foot"><span>${icon('people')}${total.toLocaleString('en-US')} 票</span><span title="${date(p.end)}" class="${!ended(p)&&p.end-Date.now()<12*hour?'urgent':''}">${icon('clock')}${full?'截止于 '+date(p.end):'<time data-id="'+p.id+'">'+remaining(p)+'</time>'}</span></div>`;
}
// Only replay entrance motion on navigation, never on clock updates.
let lastList = '', nextDeadline = Infinity;
function render(){
  const now = Date.now();
  nextDeadline = state.proposals.reduce((next,p)=>p.end>now ? Math.min(next,p.end) : next, Infinity);
  const listKey = [location.hash, filter, $('#sort').value].join('|');
  $('#cards').classList.toggle('enter', lastList !== listKey);
  lastList = listKey;
  const accountLabel=state.useMetaMask?short(state.account||''):'演示钱包 '+'ABC'[accounts.indexOf(state.account)];
  $('#wallet').innerHTML=state.account?avatar(state.account)+accountLabel:icon('wallet')+walletPrompt;
  $('#heading').textContent=mine()?'我的治理':'提案广场';
  $('#subtitle').textContent=mine()?'跟踪你发起、参与和收藏的提案。':'用演示身份体验投票，数据仅保存在此浏览器。';
  $('#explore').classList.toggle('active',!mine());
  $('#personal').classList.toggle('active',mine());
  const options=mine()?[['voted','我投过的',voted],['created','我创建的',p=>p.author===state.account]]:[['all','全部提案',()=>true],['active','进行中',p=>!ended(p)],['ended','已结束',ended]];
  options.push(['saved','已收藏',saved]);
  const q=$('#search').value.trim().toLowerCase();
  const list=state.proposals.filter(p=>[code(p),p.title,p.body,p.author].join(' ').toLowerCase().includes(q));
  if(!options.some(([key])=>key===filter)) filter=options[0][0];
  $('#filters').innerHTML=options.map(([key,name,fn])=>`<button data-action="filter" data-filter="${key}" aria-pressed="${filter===key}">${name}<small>${list.filter(fn).length}</small></button>`).join('');
  const items=list.filter(options.find(o=>o[0]===filter)[2]);
  if($('#sort').value==='ending')items.sort((a,b)=>Number(ended(a))-Number(ended(b))||(ended(a)?b.end-a.end:a.end-b.end));
  const results=new Map(items.map(p=>[p,tally(p)]));
  if($('#sort').value==='popular')items.sort((a,b)=>results.get(b).total-results.get(a).total);
  const locked=mine()&&!state.account&&filter!=='saved';
  $('#cards').innerHTML=items.map((p,index)=>`<article class="card" style="--lag:${Math.min(index,5)*55}ms">${meta(p,true)}
    <button class="title" data-action="detail" data-id="${p.id}">${escapeHTML(p.title)}</button>
    <p class="summary">${escapeHTML(p.body.split('\n')[0])}</p>${result(p,false,results.get(p))}</article>`).join('')||
    `<div class="empty"><h3>${locked?walletPrompt:q?'没有匹配的提案':filter==='saved'?'还没有收藏':'这里还没有提案'}</h3>
    <p>${locked?'选择身份后查看该账户的本地记录。':q?'试试其他关键词，或清除搜索条件。':filter==='saved'?'点击卡片右上角的书签，稍后可以在这里找到它。':'去提案广场参与投票或发布第一条提案。'}</p>
    <button class="dark" data-action="${locked?'wallet':q?'clear':'home'}">${locked?walletPrompt:q?'清除搜索':'浏览全部提案'}</button></div>`;
}
function show(title,content){
  detailId=null;
  modal.innerHTML=`<div class="dialogHead"><h2 id="dialog-title">${escapeHTML(title)}</h2><button aria-label="关闭" class="close" data-action="close">${icon('close')}</button></div>${content}`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
let afterWallet=null;
function wallets(next=null){
  afterWallet=next;
  const choices=accounts.map((a,i)=>`<button class="identity ${state.account===a?'chosen':''}" data-action="choose" data-id="${i}">${avatar(a)}<div>演示钱包 ${'ABC'[i]}<small>${short(a)}</small></div><span>${state.account===a?'当前使用':'选择'}</span></button>`).join('');
  const disconnect=state.account?`<div class="actions"><button class="light" data-action="disconnect">${LOCAL_WALLET?'断开本页连接':'退出演示身份'}</button></div>`:'';
  if (!LOCAL_WALLET) {
    show('选择演示身份',`<p>使用模拟账户即可创建提案和投票。此页不会连接浏览器钱包，也不会发送交易。</p>${choices}${disconnect}`);
    return;
  }
  const connected=state.useMetaMask&&state.account;
  show(connected?'MetaMask 已连接':'连接钱包',`
  ${connected?`<section class="wallet-panel" aria-label="钱包信息">
    <div class="wallet-row"><span>原生币余额</span><button data-action="refresh-balance">刷新余额</button></div>
    <strong id="balance" role="status">查询中…</strong>
    <div class="wallet-row"><span id="chain-name">读取网络中…</span><span id="chain-id"></span></div>
    </section>
    <div class="wallet-row"><span>钱包地址</span><button data-action="copy-address">复制地址</button></div>
    <code class="wallet-address">${state.account}</code>
    <p class="wallet-note">余额通过 MetaMask 查询。投票仅保存在本地，断开本页连接会保留扩展中的站点授权。</p>`:
    `<p>连接后可查看地址、网络和余额，无需签名或支付费用。提案和投票会在本浏览器保存对应地址，不会上链。</p>
    <button class="dark metamask" data-action="metamask">${icon('wallet')}连接 MetaMask</button>
    <div id="wallet-status" role="status"></div>`}
  <details class="demos" ${state.account&&!connected?'open':''}><summary>使用演示钱包</summary>
  ${choices}
  </details>
  ${disconnect}`);
  if(LOCAL_WALLET&&connected)refreshBalance();
}

// 仅在打开面板、点击刷新或面板内切换账户/网络时请求数据。
let balanceVersion=0;
async function refreshBalance(){
  const output=$('#balance');
  if(!modal.open||!output||!state.useMetaMask||!state.account)return;
  const address=state.account;
  const request=++balanceVersion;
  const active=()=>request===balanceVersion&&modal.open&&output.isConnected&&state.account===address;
  const refresh=$('[data-action="refresh-balance"]');
  refresh.disabled=true;
  output.textContent='查询中…';
  $('#chain-name').textContent='读取网络中…';
  $('#chain-id').textContent='';
  try{
    const chain=await metaMask.network();
    if(!active())return;
    $('#chain-name').textContent=chain.name;
    $('#chain-id').textContent=`Chain ID ${chain.id} (${chain.hex})`;
    const raw=await metaMask.balance(address);
    if(!active())return;
    output.textContent=chain.usesETH?metaMask.formatETH(raw)+' ETH':raw+' 最小单位';
  }catch{
    if(!active())return;
    if(!$('#chain-id').textContent)$('#chain-name').textContent='无法读取网络';
    output.textContent='查询失败，请重试';
  }finally{if(active())refresh.disabled=false}
}
async function copyAddress(button){
  if(!state.useMetaMask||!state.account)return;
  try{
    await navigator.clipboard.writeText(state.account);
    button.textContent='已复制';
  }catch{button.textContent='请手动复制下方地址'}
  setTimeout(()=>button.textContent='复制地址',2000);
}
function setWallet(address,real){
  walletVersion++;
  if(LOCAL_WALLET)metaMask.detach();
  state.account=address;
  state.useMetaMask=Boolean(real&&address);
  if(LOCAL_WALLET&&state.useMetaMask)metaMask.listen(walletChanged,refreshBalance);
  persist();
  render();
}
function walletChanged(address){
  if(address===state.account)return;
  // 旧账户的确认窗口不能继续提交给新账户。
  const keepPanel=modal.open&&$('#balance')&&address;
  if(modal.open&&!keepPanel)modal.close();
  setWallet(address,true);
  if(keepPanel){wallets();return}
  toast(address?'已切换至 '+short(address):'MetaMask 连接已断开');
}
async function connectMetaMask(button){
  const version=++walletVersion;
  const status=$('#wallet-status');
  button.disabled=true;
  status.textContent='请在 MetaMask 中确认连接…';
  const active=()=>version===walletVersion&&modal.open&&button.isConnected;
  try{
    const address=await metaMask.connect();
    if(!active())return;
    if(!address){status.textContent='没有可用账户，请解锁钱包并选择账户。';return}
    setWallet(address,true);
    if(afterWallet)afterWallet();
    else{modal.close();toast('已连接 MetaMask '+short(address))}
  }catch(error){
    if(!active())return;
    if(error.cause==='library'){
      status.textContent='钱包组件加载失败，请检查网络后重新连接。';
    }else if(error.cause==='missing'){
      status.innerHTML='未检测到 MetaMask。请用已启用扩展的 Chrome 或 Edge 打开本页，安装后刷新。<a href="https://metamask.com/download" target="_blank" rel="noopener noreferrer">官方下载 ↗</a>';
    }else{
      status.textContent=error.code===4001?'已取消连接，可重新尝试。':
        error.code===-32002?'连接请求正在等待处理，请打开 MetaMask。':'连接失败，请检查扩展是否已启用并重试。';
    }
  }finally{button.disabled=false}
}
function create(){
  if(!state.account)return wallets(create);
  const end=new Date(Date.now()+7*24*hour);
  end.setMinutes(end.getMinutes()-end.getTimezoneOffset());
  show('创建提案',`<form id="proposal">
    <p>使用 ${short(state.account)} 发起本地投票，提案仅保存在当前浏览器。</p>
    <label for="subject">提案标题</label><input required id="subject" maxlength="64" placeholder="用一句话概括你的建议">
    <label for="description">提案说明</label><textarea required id="description" maxlength="2000" placeholder="说明提案的背景、具体计划和预期效果"></textarea>
    <label for="deadline">投票截止时间</label><input type="datetime-local" required id="deadline" value="${end.toISOString().slice(0,16)}"><small>使用当前设备的本地时间</small>
    <div id="error" role="alert"></div>
    <div class="actions"><button type="button" class="light" data-action="close">取消</button><button class="dark" type="submit">发布提案</button></div>
  </form>`);
  $('#subject').focus();
}
function detail(p){
  selected=null;
  let control='';
  if(ended(p)){
    const {counts,total}=tally(p);
    const verdict=!total?'暂无投票':counts[0]===counts[1]?'赞成与反对票数相同，未通过':counts[0]>counts[1]?'提案已通过':'提案未通过';
    control=`<p class="tip">投票已结束 · ${verdict}${voted(p)?'。你的选择为「'+labels[p.votes[state.account]]+'」':''}</p>`;
  }else if(voted(p)){
    control=`<p class="tip">你已投「${labels[p.votes[state.account]]}」。同一地址只能投票一次。</p>`;
  }else if(!state.account){
    control='<div class="actions"><button class="dark" data-action="connect-vote">选择身份并投票</button></div>';
  }else{
    control=`<p>本地投票 · ${short(state.account)} · 不上链</p><h3>你的选择</h3><div class="choice">${labels.map((l,i)=>`<button data-action="option" data-id="${i}" aria-pressed="false" style="--tint:${colors[i]}">${l}</button>`).join('')}</div>
      <div class="actions"><button class="light" data-action="close">取消</button><button id="vote" class="dark" data-action="vote" disabled>确认投票</button></div>`;
  }
  show(p.title,`${meta(p,false)}<p>${escapeHTML(p.body)}</p>${result(p,true)}${control}`);
  detailId=p.id;
}
function home(){
  filter='all';
  $('#search').value='';
  $('#sort').value='latest';
  if(mine())location.hash='explore';
  render();
}
function simulate(message,finish){
  const version=walletVersion;
  busy=true;
  modal.querySelectorAll('button').forEach(b=>b.disabled=true);
  $('.actions .dark').classList.add('waiting');
  $('.actions .dark').textContent=message;
  setTimeout(()=>{
    busy=false;
    if(version!==walletVersion)return;
    finish();
    persist();
    render();
  },600);
}
modal.addEventListener('submit',e=>{
  e.preventDefault();
  if(busy||e.target.id!=='proposal')return;
  const title=$('#subject').value.trim(),body=$('#description').value.trim(),end=Date.parse($('#deadline').value);
  if(!title||!body){$('#error').textContent='请填写标题和说明，内容不能全为空格。';return}
  if(!Number.isFinite(end)||end<=Date.now()+1000){$('#error').textContent='截止时间需晚于当前时间。';return}
  simulate('正在发布…',()=>{
    const p={id:state.proposals[0].id+1,author:state.account,title,body,end,base:[0,0,0],votes:{}};
    state.proposals.unshift(p);
    modal.close();
    home();
    toast(code(p)+' 已发布，可点击提案参与投票');
  });
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');
  if(!b||busy)return;
  const id=Number(b.dataset.id);
  switch(b.dataset.action){
    case 'guide':
      show('治理指南',`<h3>01　浏览与收藏</h3><p>无需连接钱包即可查看提案。点击书签可收藏，所有账户共享本机收藏。</p>
      <h3>02　创建与投票</h3><p>选择演示钱包即可创建提案。当前浏览器中，每个地址对每项提案只能投一次。</p>
      <h3>03　查看结果</h3><p>投票截止后，赞成票多于反对票即通过。弃权计入总票数，不影响胜负。结果仅供展示，不自动执行提案。</p>
      <p class="tip">本地演示使用示例票数。页面底部可以重置所有演示记录。</p>`);break;
    case 'network':
      show('本地投票','<p>这里的提案和投票均为本地演示，无需签名，不会发送交易。链上记录请到 Sepolia 页面查看。</p><p class="tip">投票和提案记录包含对应地址，仅保存在当前浏览器的当前访问地址下。</p>');break;
    case 'wallet':wallets();break;
    case 'refresh-balance':if(LOCAL_WALLET)refreshBalance();break;
    case 'copy-address':if(LOCAL_WALLET)copyAddress(b);break;
    case 'metamask':if(LOCAL_WALLET)connectMetaMask(b);break;
    case 'connect-vote':{
      const p=find(detailId);
      wallets(()=>detail(p));break;
    }
    case 'choose':{
      setWallet(accounts[id],false);
      if(afterWallet)afterWallet();
      else{modal.close();toast('已连接模拟钱包 '+ 'ABC'[id])}
      break;
    }
    case 'disconnect':setWallet(null,false);modal.close();toast(LOCAL_WALLET?'已断开本页连接':'已退出演示身份');break;
    case 'filter':filter=b.dataset.filter;render();break;
    case 'create':create();break;
    case 'detail':detail(find(id));break;
    case 'close':modal.close();break;
    case 'clear':$('#search').value='';render();break;
    case 'home':home();break;
    case 'save':{
      const remove=saved(find(id));
      state.saved=remove?state.saved.filter(x=>x!==id):[...state.saved,id];
      persist();render();
      if(!remove) $('#cards .save[data-id="'+id+'"]')?.classList.add('marked');
      toast(remove?'已取消收藏':'已加入收藏');break;
    }
    case 'option':
      selected=id;
      modal.querySelectorAll('.choice button').forEach((el,i)=>el.setAttribute('aria-pressed',String(id===i)));
      $('#vote').disabled=false;
      $('#vote').textContent='确认投「'+labels[id]+'」';
      break;
    case 'vote':{
      const p=find(detailId);
      if(selected===null||!state.account||ended(p)||voted(p)){detail(p);break}
      simulate('模拟确认中…',()=>{
        const accepted=castVote(p,state.account,selected);
        detail(p);
        if(accepted){
          const tip=modal.querySelector('.tip');
          tip.classList.add('success');
          tip.insertAdjacentHTML('afterbegin',icon('check'));
        }
      });
      break;
    }
    case 'reset':
      show('重置演示数据？','<p>本地创建的提案、投票记录和收藏将被清空，恢复初始的 8 条示例提案。</p><div class="actions"><button class="light" data-action="close">取消</button><button class="dark" data-action="confirm-reset">确认重置</button></div>');break;
    case 'confirm-reset':state=seed();setWallet(null,false);modal.close();home();toast('已恢复初始演示数据');break;
  }
});
modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
modal.addEventListener('click',e=>{
  if(e.target!==modal||busy)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
});
modal.addEventListener('close',()=>{detailId=null});
window.addEventListener('hashchange',()=>{
  if(modal.open&&!busy)modal.close();
  filter=mine()?'voted':'all';
  $('#search').value='';
  render();
});
$('#search').addEventListener('input',render);
$('#sort').addEventListener('change',render);
// Static star positions with independent CSS animation timelines.
const sky=$('.sky');
for(let i=0;i<74;i++){
  const star=document.createElement('i');
  star.style.cssText=`left:${(i*37.381)%100}%;top:${(i*i*0.714+i*19.3)%110}%;--size:${1+i%3*.7}px;--speed:${4+i%7}s;--delay:-${(i*1.43)%10}s`;
  sky.append(star);
}
const pointerGlow=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
let glowFrame, pointer;
$('#cards').addEventListener('pointermove',e=>{
  if(!pointerGlow.matches)return;
  pointer=e;
  if(glowFrame)return;
  glowFrame=requestAnimationFrame(()=>{
    glowFrame=null;
    const card=pointer.target.closest('.card');
    if(!card?.isConnected)return;
    const rect=card.getBoundingClientRect();
    card.style.setProperty('--x',(pointer.clientX-rect.left)+'px');
    card.style.setProperty('--y',(pointer.clientY-rect.top)+'px');
  });
});
$('#search-icon').innerHTML=icon('search');
$('#sort-icon').innerHTML=icon('sort');
// 只更新倒计时文本。只有提案跨过截止时间时，筛选和排序才需要重新计算。
function tick(){
  if(document.hidden||busy)return;
  if(modal.open&&detailId&&ended(find(detailId))&&modal.querySelector('.actions'))detail(find(detailId));
  if(modal.open)return;
  if(Date.now()>=nextDeadline){
    if(!document.querySelector('#cards :focus,#filters :focus'))render();
    return;
  }
  const byId=new Map(state.proposals.map(p=>[p.id,p]));
  for(const node of document.querySelectorAll('#cards time')){
    const p=byId.get(Number(node.dataset.id));
    if(ended(p))continue;
    const text=remaining(p);
    if(node.textContent!==text)node.textContent=text;
    node.parentElement.classList.toggle('urgent',p.end-Date.now()<12*hour);
  }
}
setInterval(tick,15000);
document.addEventListener('visibilitychange',tick);
persist();
render();
if(LOCAL_WALLET&&state.useMetaMask){
  const version=walletVersion;
  metaMask.whenAvailable(async()=>{
    try{
      const address=await metaMask.current();
      if(version!==walletVersion)return;
      setWallet(address,true);
      if(modal.open&&detailId)detail(find(detailId));
      else if(modal.open&&$('#wallet-status'))wallets(afterWallet);
    }catch{if(version===walletVersion)toast('暂时无法恢复连接，请重新连接 MetaMask')}
  });
}

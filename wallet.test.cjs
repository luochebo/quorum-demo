// node --test wallet.test.cjs
// 用内存中的假扩展练习连接，不需要安装 MetaMask 或提供真实地址。
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const {EventEmitter} = require('node:events');
const ethers = require('./src/vendor/ethers.umd.min.js');
const source = readFileSync(join(__dirname, 'src', 'wallet.js'), 'utf8');
const address = '0x' + 'AA'.repeat(20);
function setup(library = {ethers}) {
  const window = new EventTarget();
  const provider = new EventEmitter();
  const methods = [];
  provider.request = async ({method}) => {
    methods.push(method);
    return [address];
  };
  function announce(rdns = 'io.metamask') {
    window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {
      detail: {info: {rdns}, provider}
    }));
  }
  const context = {window, Event, ...library};
  const wallet = runInNewContext(source + '\nmetaMask', context);
  return {wallet, provider, methods, announce, context};
}

test('演示不下载 ethers，连接和恢复共享一次下载，加载失败后可以重试', async () => {
  const scripts = [];
  const document = {createElement: () => ({}), head: {append: script => scripts.push(script)}};
  const {wallet, announce, context} = setup({document});
  assert.equal(await wallet.current(), null);
  announce();
  assert.equal(scripts.length, 0);
  const first = wallet.connect();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(scripts[0].src, 'vendor/ethers.umd.min.js');
  scripts[0].onerror();
  await assert.rejects(first, {cause:'library'});
  const both = Promise.all([wallet.current(), wallet.connect()]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(scripts.length, 2);
  context.ethers = ethers;
  scripts[1].onload();
  assert.deepEqual(await both, [address.toLowerCase(),address.toLowerCase()]);
  assert.equal(await wallet.loadEthers(), ethers);
  assert.equal(scripts.length, 2);
});

test('不误连其他扩展，发现钱包时不弹窗', async () => {
  const {wallet, methods, announce} = setup();
  announce('org.example');
  await assert.rejects(wallet.connect(), {cause: 'missing'});
  announce();
  assert.deepEqual(methods, []);
  assert.equal(await wallet.connect(), address.toLowerCase());
  assert.equal(await wallet.current(), address.toLowerCase());
  assert.deepEqual(methods, ['eth_requestAccounts', 'eth_accounts']);
});

test('取消授权后可重试，忽略空账户和异常地址', async () => {
  const {wallet, provider, announce} = setup();
  announce();
  provider.request = async () => { throw Object.assign(new Error(), {code: 4001}); };
  await assert.rejects(wallet.connect(), {code: 4001});
  provider.request = async () => [];
  assert.equal(await wallet.current(), null);
  provider.request = async () => ['bad address'];
  assert.equal(await wallet.connect(), null);
  provider.request = async () => [address];
  assert.equal(await wallet.connect(), address.toLowerCase());
});

test('账户变化、撤销权限和断开事件仅触发一次，退出后不再跟随', () => {
  const {wallet, provider, announce} = setup();
  const updates = [];
  wallet.whenAvailable(() => wallet.listen(a => updates.push(a)));
  announce();
  wallet.listen(a => updates.push(a));
  provider.emit('accountsChanged', [address]);
  provider.emit('accountsChanged', []);
  provider.emit('disconnect');
  wallet.detach();
  provider.emit('accountsChanged', [address]);
  assert.deepEqual(updates, [address.toLowerCase(), null, null]);
});

test('0x1 为以太坊主网，余额按最新区块查询且保留到 1 Wei', async () => {
  const {wallet, provider, announce} = setup();
  announce();
  const calls = [];
  provider.request = async ({method, params}) => {
    calls.push([method, ...(params || [])]);
    return method === 'eth_chainId' ? '0x1' : '0xde0b6b3a7640001';
  };
  const chain = await wallet.network();
  assert.equal(chain.id, '1');
  assert.equal(chain.name, 'Ethereum 主网');
  assert.equal(chain.usesETH, true);
  const wei = await wallet.balance(address);
  assert.equal(wallet.formatETH(wei), '1.000000000000000001');
  assert.equal(wallet.formatETH(0n), '0');
  assert.equal(wallet.formatETH(1n), '0.000000000000000001');
  assert.equal(wallet.formatETH(1250000000000000000n), '1.25');
  assert.ok(calls.every(([method])=>['eth_chainId','eth_getBalance'].includes(method)));
  assert.deepEqual(calls.filter(([method])=>method==='eth_getBalance'),
    [['eth_getBalance', address.toLowerCase(), 'latest']]);
});

test('网络切换时更新一次，断开后停止监听，不把未知网络标为 ETH', async () => {
  const {wallet, provider, announce} = setup();
  announce();
  let updates = 0;
  const changed = () => updates++;
  wallet.listen(() => {}, changed);
  wallet.listen(() => {}, changed);
  const mainnet = wallet.getProvider();
  assert.ok(mainnet instanceof ethers.BrowserProvider);
  assert.equal(wallet.getProvider(), mainnet);
  provider.emit('chainChanged', '0xaa36a7');
  assert.notEqual(wallet.getProvider(), mainnet);
  provider.request = async () => '0xaa36a7';
  assert.equal((await wallet.network()).name, 'Sepolia 测试网');
  provider.emit('chainChanged', '0xffff');
  provider.request = async () => '0xffff';
  assert.equal((await wallet.network()).usesETH, false);
  wallet.detach();
  provider.emit('chainChanged', '0x1');
  assert.equal(updates, 2);
});

test('查询失败或返回异常值时不误报零余额', async () => {
  const {wallet, provider, announce} = setup();
  announce();
  provider.request = async ({method}) => method==='eth_chainId'?'0x1':null;
  await assert.rejects(wallet.balance(address));
  provider.request = async () => { throw new Error('网络异常'); };
  await assert.rejects(wallet.network(), /网络异常/);
});

test('练习三 · ETH 与 Wei 往返换算，无需钱包', () => {
  const wei = ethers.parseEther('0.01');
  assert.equal(wei, 10000000000000000n);
  assert.equal(ethers.formatEther(wei), '0.01');
  assert.throws(() => ethers.parseEther('0.0000000000000000001'));
});

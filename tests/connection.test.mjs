import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';

// Exercise the real event handlers with a simulated extension and an offline RPC.
const { outputFiles } = await build({
  entryPoints: ['lessons/chain-ui.mjs'], bundle: true, write: false,
  define: { DEPLOYMENT: JSON.stringify({address: '0x' + 'ab'.repeat(20)}) }
});
function setup(chainId) {
  const fields = new Map();
  const requests = [];
  const get = id => {
    if (!fields.has(id)) fields.set(id, {
      showModal() { this.open = true; },
      close() { this.open = false; },
      replaceChildren() {}
    });
    return fields.get(id);
  };
  const metaMask = {
    getProvider: () => ({getNetwork: async () => ({chainId})}),
    async connect() {
      requests.push('connect');
      throw Object.assign(new Error('Rejected'), {code: 4001});
    }
  };
  const ethers = {JsonRpcProvider: class { async send() { return '0x1'; } }};
  runInNewContext(outputFiles[0].text, {document: {getElementById:get}, window:{ethers}, metaMask});
  return {get, requests};
}

test('浏览、打开连接说明和取消不请求钱包授权', () => {
  const {get, requests} = setup(11155111n);
  for (const id of ['wallet','create']) {
    get(id).onclick();
    assert.equal(get('connection').open, true);
    get('cancel-connect').onclick();
    assert.equal(get('connection').open, false);
  }
  assert.deepEqual(requests, []);
});

test('钱包在主网时，确认连接也不会发出账户请求', async () => {
  const {get, requests} = setup(1n);
  get('wallet').onclick();
  await get('request-connect').onclick();
  assert.deepEqual(requests, []);
  assert.match(get('tx').textContent, /主网/);
  assert.equal(get('wallet').disabled, false);
});

test('Sepolia 上只有明确请求才触发连接，拒绝后返回浏览', async () => {
  const {get, requests} = setup(11155111n);
  get('wallet').onclick();
  await get('request-connect').onclick();
  assert.deepEqual(requests, ['connect']);
  assert.match(get('tx').textContent, /已取消/);
  assert.equal(get('connection').open, false);
  assert.equal(get('wallet').disabled, false);
});

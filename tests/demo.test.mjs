import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accounts, seed, restore, tally, castVote } from '../src/demo.mjs';

test('模拟投票按提案和地址去重，截止时拒绝投票', () => {
  const [a,b] = seed().proposals;
  const before = tally(a).total;
  assert.equal(castVote(a, accounts[0], 2, a.end-1), true);
  assert.equal(castVote(a, accounts[0], 1, a.end-1), false);
  assert.equal(castVote(b, accounts[0], 1, b.end-1), true);
  assert.equal(castVote(a, accounts[1], 0, a.end), false);
  assert.equal(castVote(a, accounts[1], 3, a.end-1), false);
  assert.equal(tally(a).total, before+1);
});

test('空提案票数为零，非空提案的百分比之和为 100', () => {
  const proposal = {base:[0,0,0],votes:{}};
  assert.deepEqual(tally(proposal).pct, [0,0,0]);
  proposal.base = [1,1,1];
  assert.deepEqual(tally(proposal).pct, [34,33,33]);
  for (const p of seed().proposals) {
    assert.equal(tally(p).pct.reduce((a,b) => a+b), 100);
  }
});

test('恢复演示投票和收藏，不将本地地址当成扩展授权', () => {
  const state = seed();
  state.saved = [8,99];
  state.account = accounts[1];
  castVote(state.proposals[0], state.account, 0);
  const restored = restore(JSON.stringify(state));
  assert.deepEqual(restored.saved, [8]);
  assert.equal(restored.account, state.account);
  assert.deepEqual(restored.proposals, state.proposals);
  state.account = '0x' + 'ab'.repeat(20);
  state.useMetaMask = true;
  assert.equal(restore(JSON.stringify(state)).account, null);
});

test('损坏的本地数据不会中断首页渲染', () => {
  for (const raw of ['{', 'null', '{"proposals":[]}', '{"proposals":[null]}']) {
    assert.equal(restore(raw).proposals.length, 8);
  }
  const state = seed();
  state.proposals[0].author = '<invalid>';
  assert.notEqual(restore(JSON.stringify(state)).proposals[0].author, '<invalid>');
});

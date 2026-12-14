import { checkNetwork } from './sepolia.mjs';

// 任何写操作都通过用户选择的扩展发出。公共 RPC 仅供浏览提案。
export async function openVoting(reader, deployment, ethers) {
  await checkNetwork(reader);
  const code = await reader.getCode(deployment.address);
  if (ethers.keccak256(code) !== deployment.runtimeHash) {
    throw new Error('合约代码与部署记录不匹配，已停止操作。');
  }
  return new ethers.Contract(deployment.address, deployment.abi, reader);
}

export async function loadPage(contract, cursor = null, size = 8) {
  const count = await contract.proposalCount();
  const high = cursor === null || cursor > count ? count : cursor;
  const ids = [];
  for (let i = high; i > 0n && ids.length < size; i--) ids.push(i);
  const rows = await Promise.all(ids.map(async id => {
    const p = await contract.proposals(id);
    return { id, title: p.title, author: p.author, deadline: p.deadline,
      counts: [p.yes, p.no, p.abstain] };
  }));
  return { rows, count, next: high - BigInt(ids.length) };
}

export async function submitVoteAction({reader, deployment, ethers, account, action, args, active}) {
  if (!['createProposal','vote'].includes(action)) throw new Error('未知操作');
  const contract = await openVoting(reader, deployment, ethers);
  const signer = await reader.getSigner(account);
  if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
    throw new Error('钱包账户已改变，请重新确认。');
  }
  const method = contract.connect(signer)[action];
  // 先模拟调用，捕获 Already voted、Voting closed 等回滚原因。
  await method.staticCall(...args);
  await checkNetwork(reader);
  if (!active()) throw new Error('账户或网络已更改，已取消本次请求。');
  return method(...args, {chainId: 11155111n, value: 0n});
}

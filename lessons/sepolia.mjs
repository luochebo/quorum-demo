// 只使用 Provider。这里不读取用户账号，也不请求签名。
export async function checkNetwork(provider) {
  const { chainId } = await provider.getNetwork();
  if (chainId !== 11155111n) {
    const current = chainId === 1n ? '以太坊主网（1）' : 'Chain ID ' + chainId;
    throw new Error('当前页面连接的是' + current + '。请在 MetaMask 中切换到 Ethereum Sepolia（11155111）再检查。');
  }
}

export async function inspect(provider, input, artifact, ethers) {
  if (!ethers.isAddress(input)) throw new Error('请填写合约地址（0x 加 40 位十六进制字符）。交易哈希不能用作地址。');
  const address = ethers.getAddress(input);
  await checkNetwork(provider);
  const code = await provider.getCode(address);
  if (code === '0x') throw new Error('Sepolia 上该地址暂无代码。请确认部署已成功，并核对合约地址。');
  const hash = ethers.keccak256(code);
  const matches = hash === artifact.runtimeHash || hash === artifact.deployed?.runtimeHash;
  const voting = new ethers.Contract(address, artifact.abi, provider);
  let count;
  try {
    count = await voting.proposalCount();
  } catch {
    throw new Error('地址上存在代码，但未能读取 proposalCount()。请核对合约与网络后重试。');
  }
  await checkNetwork(provider);
  return { address, matches, count };
}

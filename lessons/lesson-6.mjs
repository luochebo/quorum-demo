import { checkNetwork, inspect } from './sepolia.mjs';

const $ = id => document.getElementById(id);
const artifact = QUORUM;
$('address').value = artifact.deployed.address;
$('source').textContent = artifact.source;
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(artifact.source);
    $('copy').textContent = '已复制源码';
  } catch {
    $('preview').open = true;
    const selection = getSelection();
    selection.selectAllChildren($('source'));
    $('copy').textContent = '请按 Ctrl+C 复制';
  }
};

let version = 0;
function resetResult(message = '') {
  version++;
  $('result').textContent = message;
  $('result').classList.remove('warn');
  $('explorer').hidden = true;
  $('check').disabled = $('verify').disabled = false;
}
metaMask.whenAvailable(() => {
  metaMask.listen(() => {}, () => resetResult('网络已变化，请重新检查。'));
});
$('address').oninput = () => resetResult();
async function run(withAddress) {
  resetResult('读取中…');
  const request = version;
  $('check').disabled = $('verify').disabled = true;
  try {
    const address = $('address').value.trim();
    if (withAddress && !ethers.isAddress(address)) {
      throw new Error('请填入合约地址（0x 加 40 位十六进制字符），不要填交易哈希。');
    }
    const reader = metaMask.getProvider();
    if (!withAddress) {
      await checkNetwork(reader);
      if (request === version) $('result').textContent = '本页已连到 Ethereum Sepolia（11155111）。请在 Remix 和钱包确认窗口另行核对网络。';
      return;
    }
    const info = await inspect(reader, address, artifact, ethers);
    if (request !== version) return;
    $('result').textContent = 'Sepolia · proposalCount() = ' + info.count + '。' +
      (info.matches ? '运行时代码与本地编译结果完全一致。' :
        '代码哈希不同，仅确认接口可读。请核对源码、文件路径和编译设置，元数据也会影响哈希。');
    $('result').classList.toggle('warn', !info.matches);
    $('explorer').href = 'https://sepolia.etherscan.io/address/' + info.address;
    $('explorer').hidden = false;
  } catch (error) {
    if (version !== request) return;
    $('result').classList.add('warn');
    $('result').textContent = error.message === '未检测到 MetaMask' ?
      '未检测到 MetaMask。请在装有扩展的浏览器中打开本页。' :
      error.code ? '钱包或网络请求失败，请检查 MetaMask 的网络并重试。' : error.message;
  } finally {
    if (version === request) $('check').disabled = $('verify').disabled = false;
  }
}
$('check').onclick = () => run(false);
$('verify').onclick = () => run(true);

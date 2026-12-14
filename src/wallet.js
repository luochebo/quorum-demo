'use strict';
// 1. EIP-6963 让多个扩展分别报告自己的 provider（网页与钱包的通信接口）。
const metaMask = (() => {
  let provider = null;
  let reader = null;
  let stopListening = () => {};
  let onAvailable = null;
  let loading;

  // 首页的模拟投票无需 ethers。多次连接共享同一份下载，失败后允许重试。
  function loadEthers() {
    if (typeof ethers !== 'undefined') return Promise.resolve(ethers);
    if (!loading) {
      loading = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'vendor/ethers.umd.min.js';
        script.onerror = () => reject(new Error('钱包组件加载失败', { cause: 'library' }));
        script.onload = () => typeof ethers === 'undefined' ? script.onerror() : resolve(ethers);
        document.head.append(script);
      }).catch(error => {
        loading = null;
        throw error;
      });
    }
    return loading;
  }

  window.addEventListener('eip6963:announceProvider', event => {
    const detail = event.detail;
    if (provider || detail?.info?.rdns !== 'io.metamask') return;
    const candidate = detail.provider;
    if (typeof candidate?.request !== 'function' ||
        typeof candidate.on !== 'function' || typeof candidate.removeListener !== 'function') return;
    provider = candidate;
    onAvailable?.();
  });
  window.dispatchEvent(new Event('eip6963:requestProvider'));

  function firstAddress(addresses) {
    const address = Array.isArray(addresses) && addresses[0];
    return typeof address === 'string' && /^0x[a-f0-9]{40}$/i.test(address)
      ? address.toLowerCase() : null;
  }

  // 2. 只有用户点击「连接 MetaMask」时才请求授权。
  async function connect() {
    if (!provider) throw new Error('未检测到 MetaMask', { cause: 'missing' });
    const addresses = await provider.request({ method: 'eth_requestAccounts' });
    const address = firstAddress(addresses);
    if (address) await loadEthers();
    return address;
  }

  // 3. 刷新后只查询已经授权的账户，不弹出连接请求。
  async function current() {
    if (!provider) return null;
    const addresses = await provider.request({ method: 'eth_accounts' });
    const address = firstAddress(addresses);
    if (address) await loadEthers();
    return address;
  }

  // 4. 账户变化时重新渲染。空数组表示网站已经没有可用账户。
  function listen(update, onNetworkChange = () => {}) {
    stopListening();
    const changed = addresses => update(firstAddress(addresses));
    const switched = chainId => {
      reader = null;
      onNetworkChange(chainId);
    };
    const disconnected = () => update(null);
    provider.on('accountsChanged', changed);
    provider.on('chainChanged', switched);
    provider.on('disconnect', disconnected);
    stopListening = () => {
      provider.removeListener('accountsChanged', changed);
      provider.removeListener('chainChanged', switched);
      provider.removeListener('disconnect', disconnected);
      stopListening = () => {};
    };
  }

  // 5. 把已选中的 MetaMask 接口交给 ethers v6，复用同一网络的读取实例。
  function getProvider() {
    if (!provider) throw new Error('未检测到 MetaMask');
    if (!reader) reader = new ethers.BrowserProvider(provider);
    return reader;
  }

  async function network() {
    const { chainId } = await getProvider().getNetwork();
    const id = chainId.toString();
    const hex = ethers.toQuantity(chainId);
    const names = {
      '1': 'Ethereum 主网',
      '11155111': 'Sepolia 测试网',
      '8453': 'Base 主网',
      '10': 'OP Mainnet',
      '42161': 'Arbitrum One'
    };
    // 未识别的网络可能使用其他原生币，不能统一标记为 ETH。
    return { id, hex, name: names[id] || '其他网络', usesETH: Boolean(names[id]) };
  }

  // 6. getBalance 返回 bigint，formatEther 返回可显示的十进制字符串。
  async function balance(address) {
    return getProvider().getBalance(address, 'latest');
  }

  function formatETH(wei) {
    // 延续原面板的整数格式，例如 "0.0" 显示为 "0"。
    return ethers.formatEther(wei).replace(/\.0$/, '');
  }

  return {
    connect, current, listen, getProvider, network, balance, formatETH, loadEthers,
    whenAvailable(callback) {
      if (provider) callback();
      else onAvailable = callback;
    },
    // 这里只结束网页会话，不改变扩展内的站点授权。
    detach() {
      reader = null;
      onAvailable = null;
      stopListening();
    }
  };
})();

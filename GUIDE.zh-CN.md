# Quorum · 社区投票 DApp

打开[公网演示](https://luochebo.github.io/quorum-demo/)或[Sepolia 链上提案广场](https://luochebo.github.io/quorum-demo/sepolia.html)。两者的提案数据互相独立。下文的 127.0.0.1 链接供本地开发使用。

公网首页只提供演示身份。第 1 至 6 节的钱包练习与实验页请用 `npm run dev` 在本机运行。公网 Sepolia 页可直接浏览，点击连接会先展示账户权限和合约信息。若 MetaMask 提示网络钓鱼或清空钱包风险，请取消连接，不要签名或提交交易。

## 练习一 · 连接 MetaMask

目标是从浏览器扩展获取用户允许本站查看的以太坊地址，并在切换账户时更新页面。这里没有后端登录、签名或链上交易。提案和投票按地址保存在当前浏览器的 localStorage 中，用户可以自行更改，不能据此证明身份或统计真实选举结果。

## 1. 在装有扩展的浏览器里运行

从 [MetaMask 官网](https://metamask.com/download) 安装浏览器扩展。建议新建一个不存放资产的练习钱包。不用充值、领测试币或切换网络。不要把助记词、密码或私钥输入本项目、开发者工具或聊天窗口。

初次克隆项目后，在 quorum-demo 文件夹中打开 PowerShell，用 Node.js 24 和 npm 运行下面两条命令。日常开发只需第二条。

```powershell
npm ci --ignore-scripts
npm run dev
```

在装有扩展的 Chrome 或 Edge 中打开[本地提案广场](http://127.0.0.1:4174/#explore)。若端口已被占用，使用终端显示的地址，后续练习也使用同一端口。修改 src、lessons、contracts 或 scripts 后会自动重新构建，待终端再次显示地址后刷新网页。按 Ctrl+C 停止。不要直接双击 HTML。切换端口或浏览器时，站点授权和本地记录可能不同。

## 2. 观察网页如何发现钱包

打开 [src/index.html](src/index.html)。本地开发构建由 [build.mjs](scripts/build.mjs) 在 app.js 前插入 wallet.js，两个脚本都使用 defer。生产构建不会给首页加载钱包适配器。

打开 [src/wallet.js](src/wallet.js)。按 F12 在 Sources（源代码）里找到这个文件，在 `provider = candidate` 处打断点后刷新。按 F8 继续执行。

- 页面先监听 `eip6963:announceProvider`，然后发出 `eip6963:requestProvider`。
- 每个支持 EIP-6963 的钱包都可以回应。这里根据 `info.rdns` 选择声明为 `io.metamask` 的接口。这个标识用于区分扩展，不能验证扩展真伪。
- provider 就是页面和扩展之间的通信接口。发现它时，页面还没有向用户申请新权限。

## 3. 跟踪第一次连接

在 `connect()` 的 `const address = firstAddress(addresses)` 处打断点。点击右上角「连接钱包」或「演示钱包」，再选「连接 MetaMask」。只确认来自本地页面的账户访问请求。若要求交易或签名，请取消。

授权后看断点处的 `addresses`。它是数组，代码取第一个地址，检查格式并转为小写，避免同一个地址因大小写不同被当作两个用户。按 F8 继续，右上角应显示缩写地址。点击缩写可查看完整地址。

在 [src/app.js](src/app.js) 按顺序搜索以下函数。

1. `wallets()` 生成按钮，按钮的 data-action 为 metamask。
2. `connectMetaMask()` 禁用重复点击，等待 `metaMask.connect()`，捕获取消授权等错误。
3. `setWallet()` 更新 state.account，绑定事件，保存连接偏好，刷新界面。
4. `render()` 根据地址更新右上角按钮和「我的治理」。

## 4. 动手验证

| 操作 | 预期现象 | 关键代码 |
| --- | --- | --- |
| 首次连接时点取消 | 保持原有状态，可以重试 | 错误码 4001 |
| 同意连接后刷新 | 如果扩展仍允许访问，就恢复地址，无需重新弹窗 | current() 使用 eth_accounts |
| 在扩展中更改本站可访问的账户，使第一个账户发生变化 | 页面地址和个人记录随之更新 | accountsChanged → walletChanged() |
| 在扩展里撤销本站全部账户权限 | 页面回到未连接状态 | accountsChanged 返回空数组 |
| 点击「断开本页连接」后刷新 | 页面保持断开，扩展可能仍记得本站权限 | detach() 移除监听 |

如果没有出现弹窗，先看页面是否已显示地址。已授权的站点可能直接得到结果。若提示未检测到钱包，检查扩展是否在当前浏览器配置中启用、能否访问该站点，然后刷新。若提示已有待处理请求，打开 MetaMask 处理上一次请求。

## 5. 自己做一个小修改

在 app.js 中找到 `short` 函数，把 `slice(0,6)` 改成 `slice(0,8)`。刷新后检查地址前缀是否变长，再查看钱包弹窗里的完整地址。想一想为什么展示格式变了，投票记录依然可以找到。

在 quorum-demo 文件夹运行 `node --test wallet.test.cjs` 可以用模拟扩展检查钱包接口逻辑。测试使用 Node.js 24，不依赖真实钱包。

参考 [MetaMask Provider API](https://docs.metamask.com/metamask-connect/evm/reference/provider-api/) 和 [EIP-6963 多钱包发现标准](https://eips.ethereum.org/EIPS/eip-6963)。

## 练习二 · 看懂 0x1 和 ETH 余额

在已连接 MetaMask 的浏览器中刷新页面，点击右上角的地址。钱包面板会显示当前网络、Chain ID 和余额。创建提案和投票仍是本地操作。

1. 在 [wallet.js](src/wallet.js) 的 `network()` 中找到 `getNetwork()`。ethers 会通过钱包查询 `eth_chainId`，主网返回十六进制字符串 `'0x1'`，执行 `BigInt('0x1').toString()` 会得到十进制字符串 `'1'`。这里的 1 是网络编号。
2. 在 app.js 的 `const raw=await metaMask.balance(address)` 处打断点，然后在钱包面板点击「刷新余额」。按 F10 执行这一行，观察变量 raw。请求中的两个参数分别是当前账户地址和最新区块标记 `'latest'`。按 F8 继续。
3. 原生写法见下节对照。可以在本页控制台用虚构数据验证，输入 `metaMask.formatETH(1000000000000000001n)`，应得到 `'1.000000000000000001'`。
4. 在 [app.js](src/app.js) 搜索 `refreshBalance()`，查看查询结果如何写入面板。手动切换 MetaMask 网络时，`chainChanged` 会让已打开的面板重新查询。旧请求即使晚到也不会覆盖当前结果。未识别的网络显示原生币最小单位。

余额仅在面板中显示，不写入本地存储。查询失败时会提示重试。练习无需充值，无需分享地址或余额。

参考 [Ethereum JSON-RPC](https://ethereum.org/en/developers/docs/apis/json-rpc/#eth_getbalance) 和 [ETH 与 Wei 的换算](https://ethereum.org/en/developers/docs/intro-to-ether/)。

## 练习三 · 使用 ethers.js v6

先打开[单位换算练习](http://127.0.0.1:4174/lesson-3.html)，依次试试 0.01 ETH、1 Wei 和 1 ETH + 1 Wei。看清楚哪些值带引号、哪些值以 n 结尾。输入数字时使用十进制字符串，避免先转成 JavaScript Number 丢失精度。

本项目使用 npm 包 ethers@6.17.0 中的浏览器发行文件，放在 src/vendor，附有 MIT 许可证。模拟投票无需加载 ethers。首页在连接或恢复真实钱包时加载，也可在控制台执行 `await metaMask.loadEthers()` 主动加载。链上页面和练习页进入时即加载。

### 对照上节的原生写法

这里的 provider 指通过 EIP-6963 找到的 MetaMask 接口。以下两段示例在 wallet.js 内部使用同一个 provider 和地址。

```js
// 原生 JSON-RPC
const hex = await provider.request({
  method: 'eth_getBalance',
  params: [address, 'latest']
});
const wei = BigInt(hex);
const unit = 10n ** 18n;
const whole = wei / unit;
const fraction = (wei % unit).toString().padStart(18, '0').replace(/0+$/, '');
const eth = fraction ? whole + '.' + fraction : whole.toString();
```

```js
// ethers.js v6
const reader = new ethers.BrowserProvider(provider);
const wei = await reader.getBalance(address);
const eth = ethers.formatEther(wei);
```

两种方式读取的数值相同。整数的显示格式稍有区别，例如 ethers.formatEther(0n) 返回 "0.0"。钱包面板继续用 formatETH() 去掉末尾的 .0。

### 在应用里验证

在已连接 MetaMask 的浏览器里刷新[提案广场](http://127.0.0.1:4174/#explore)，打开 F12 控制台。依次运行以下代码。如果账户返回 null，请先在界面上连接 MetaMask。

```js
await metaMask.loadEthers()
ethers.version
const reader3 = metaMask.getProvider()
const net3 = await reader3.getNetwork()
net3.chainId
const account3 = await metaMask.current()
const amount3 = await reader3.getBalance(account3)
typeof amount3
ethers.formatEther(amount3)
```

在 Ethereum 主网上 net3.chainId 为 1n。余额是以 Wei 计的 bigint。最后一行返回字符串，在主网可与钱包面板的 ETH 数值核对。切换网络后，页面会创建新的 BrowserProvider，控制台里也要重新获取实例。

读取数据使用 Provider。代表账户签名或发送交易时会用到 Signer。本节只读，不请求签名。练习题：不用钱包，怎样把字符串 "0.125" 转成 Wei，再还原成 ETH？用练习页验证你的计算。

参考 [ethers v6 入门](https://docs.ethers.org/v6/getting-started/) 和 [单位换算 API](https://docs.ethers.org/v6/api/utils/#about-units)。

## 练习四 · 用 Solidity 限制每个地址只能投一票

打开[第四节练习](http://127.0.0.1:4174/lesson-4.html)，展开「查看合约源码」。本页在浏览器内存里用 EthereumJS EVM 执行 [QuorumVoting.sol](contracts/QuorumVoting.sol) 编译出的字节码。地址 A、B、C 和区块时间均由练习指定。不连接 MetaMask，不广播交易。每次刷新都会重新部署，投票应用原有的本地数据不受影响。

| 操作 | 观察结果 | 源码位置 |
| --- | --- | --- |
| 点击创建提案 | 第一条提案编号为 1，投票期 60 秒 | createProposal() |
| A 投赞成 | yes 增加 1，hasVoted[1][A] 变为 true | vote(1, 0) |
| A 再投反对 | Already voted，计票不变 | 第三个 require |
| B 投反对 | 投票成功，赞成和反对各 1 票 | msg.sender 变为 B 的地址 |
| 快进至截止时间，C 投弃权 | Voting closed，弃权仍为 0 | 第二个 require |

### 从一票读懂合约

1. `Proposal` 把提案标题、创建者、截止时间与三种票数放在一起。`proposals[id]` 根据编号找到提案。`Proposal storage p` 让 p 引用合约中这条记录，所以 `p.yes++` 会更改存储。
2. `msg.sender` 是当前调用者的地址。页面用 A、B、C 简写地址。外部调用 vote 时只传提案编号和选项。
3. `hasVoted[id][msg.sender]` 按提案和地址查找布尔值，默认是 false。首次投票成功后它被设为 true。换另一条提案时，同一个地址还有投票权。
4. `require` 条件为假时，本次调用回滚。截止条件使用严格小于，因此刚好到截止时间也不能投。这里的时间由快进按钮控制，等待一分钟不会自动截止。
5. `emit Voted(...)` 产生事件，记录了投票者和选项。选票公开，一个人可以控制多个地址。这份教学合约没有身份验证或实际治理执行逻辑。

### 修改合约后验证

在 quorum-demo 目录运行以下命令。首次从仓库获取源码时，先用 Node.js 24 执行 `npm ci --ignore-scripts`。当前工作区已安装依赖。

```powershell
npm test
npm run build:lesson4
```

测试会重新编译 Solidity 源码。第二条命令用 solc 0.8.30 编译、用 esbuild 更新浏览器脚本，刷新练习页即可。不要直接编辑生成的 dist-dev/lesson-4.bundle.js。练习页面只展示一条提案，测试还验证了同一个地址可以在另一条提案中投票。

思考题：如果只用 `mapping(address => bool)` 来记录已投票地址，A 在提案 1 投过票之后，还能参与提案 2 吗？

参考 [Solidity 投票示例](https://docs.soliditylang.org/en/latest/solidity-by-example.html#voting)、[全局变量](https://docs.soliditylang.org/en/latest/units-and-global-variables.html) 和 [映射类型](https://docs.soliditylang.org/en/latest/types.html#mapping-types)。

## 练习五 · 从编译到本地部署

打开[第五节实验](http://127.0.0.1:4174/lesson-5.html)。两份合约只在 vote 函数中相差一个关键词。原文件 [QuorumVoting.sol](contracts/QuorumVoting.sol) 保留 storage。反例由 [compilePair](lessons/compile.mjs) 在编译时生成，仅用于这节实验。

1. 点击部署。浏览器在同一个临时 EVM 中执行两份创建字节码，每个实例有独立的合约地址和存储。没有向公共网络发送交易。
2. 分别创建提案。两边第一条提案的编号都是 1。
3. 先在 storage 版投赞成。此时只有这一份合约的赞成票从 0 变为 1。
4. 在 memory 版投赞成。调用也成功，赞成票仍为 0。两个版本都把 hasVoted[1][A] 写成了 true。
5. 再次投票。两边都返回 Already voted。

### 为什么有这个差异

| 写法 | 在本合约中的含义 |
| --- | --- |
| `Proposal storage p = proposals[id]` | p 引用该提案，修改 p.yes 会直接修改合约状态 |
| `Proposal memory p = proposals[id]` | 把提案从存储复制到内存，仅修改 p.yes 不会自动写回 |
| `string calldata title` | 本次外部调用传入的只读标题，创建函数通过 p.title = title 保存它 |

两版都直接执行 `hasVoted[id][msg.sender] = true`。因此，一个只验证“重复投票被拒绝”的测试发现不了丢票问题。可以在 [voting.test.mjs](lessons/voting.test.mjs) 查看两项状态如何独立断言。

### 亲手编译和部署

在 quorum-demo 文件夹中打开 PowerShell，运行以下命令。

```powershell
npm run lesson5
```

[run-5.mjs](lessons/run-5.mjs) 会调用 solc 编译两份源码，在同一临时 EVM 部署两个实例，再分别创建提案、投票、读取结果并尝试重复投票。退出后本次 EVM 被丢弃，控制台显示的地址只对这次运行有效。

展开网页上的「查看编译结果」，对照这两项产物。

- ABI 描述函数、参数、返回值和事件，ethers.js 用它编码调用和解码结果。两个版本的 ABI 相同。
- 创建字节码包含 EVM 部署合约时执行的指令。这两个版本的字节码不同。部署后，合约地址处保存的是运行时代码。

网页使用预编译产物。改动源码后，在项目目录运行 `npm run build:lesson5` 再刷新。用 `npm test` 运行所有测试。重设练习只影响当前页面的临时 EVM。

练习题：在 memory 版修改完票数后加上 `proposals[id] = p;`，再读取提案的 yes 会得到多少？为什么原版不需要这一行？

参考 [Solidity 数据位置与赋值](https://docs.soliditylang.org/en/latest/types.html#data-location-and-assignment-behavior)、[编译器输出](https://docs.soliditylang.org/en/latest/using-the-compiler.html) 和 [ABI 规范](https://docs.soliditylang.org/en/latest/abi-spec.html)。

## 练习六 · 从 Remix VM 到 Ethereum Sepolia

用安装了 MetaMask 的浏览器打开[第六节实验](http://127.0.0.1:4174/lesson-6.html)。页面提供原版源码、编译参数、部署演练、水龙头和合约只读查询。沿用上一节的 storage 版本。部署交易需要在 Remix 发起并由你在钱包中确认。

1. 在 [Remix](https://remix.ethereum.org/) 中创建 `contracts/QuorumVoting.sol`，复制第六节页面中的源码。选择 Solidity 0.8.30、Shanghai、关闭优化。合约没有构造参数，Value 保持 0。
2. 先选 Remix VM，部署后读取 `proposalCount()`。创建标题为 First vote、持续 3600 秒的提案，再调用 `vote(1, 0)`。读取 `proposals(1)`，确认 yes 为 1。
3. 在 [MetaMask 显示测试网络](https://support.metamask.com/configure/networks/how-to-view-testnets-in-metamask/)，切换至 Ethereum Sepolia，从 [ethereum.org 列出的水龙头](https://ethereum.org/en/developers/docs/networks/#sepolia)获取测试 ETH。没有测试 ETH 时可继续使用 Remix VM。
4. 在 Remix 选择 Browser Extension 和 MetaMask，核对站点网络和账户。确认窗口只能是本次合约创建、Ethereum Sepolia、Chain ID 11155111、转账金额 0 ETH。部署仍会消耗测试 ETH 作为 Gas。不要使用主网。测试网记录公开，不提交敏感内容。
5. 等待部署成功，保存 Sepolia 的合约地址和部署交易哈希。用[区块浏览器](https://sepolia.etherscan.io/)按交易哈希查询状态，在第六节页面按合约地址读取提案数。Remix VM 中创建的测试提案不会迁移到新实例。

本页的网络检查只反映当前页面。查询代码见 [sepolia.mjs](lessons/sepolia.mjs)。检查器比较完整运行时代码的哈希，并调用只读函数。源码路径、换行、编译参数、元数据可能导致哈希不同。只有接口可读不能证明实现一致。修改合约后可用 `npm run build:lesson6` 重新生成页面所用的 ABI、源码和哈希，再运行 `npm test`。

参考 [Remix 编译设置](https://remix-ide.readthedocs.io/en/latest/compile.html)、[Remix 部署指南](https://remix-ide.readthedocs.io/en/latest/run.html) 和 [Solidity 元数据](https://docs.soliditylang.org/en/latest/metadata.html)。

## 练习七 · 用 ethers.js 与 Sepolia 合约交互

打开[链上提案广场](http://127.0.0.1:4174/sepolia.html)。页面使用 Ethereum Sepolia（11155111）上的 [QuorumVoting](https://sepolia.etherscan.io/address/0x7Ba686549E2279aDdBDD45886a72d135f76bBa4E)。当前部署用 solc 0.8.34、Osaka、关闭优化、路径 contracts/QuorumVoting.sol、CRLF 换行可以复现完整运行时代码。第六节原有的 0.8.30 / Shanghai 配置也保留作练习。检查器接受这两份编译结果，链上广场仅允许当前部署的代码哈希。

1. 查看 [chain.mjs](lessons/chain.mjs) 的 openVoting。先核对网络与运行时代码，再将合约地址、ABI、Provider 交给 ethers.Contract。未连接钱包时使用 PublicNode 的公开 Sepolia RPC。
2. 打开浏览器开发者工具的 Network 面板，点击刷新。观察 eth_getCode 和 eth_call。loadPage 先读 proposalCount()，再倒序调用 proposals(id)，每页最多 8 条。
3. 使用装有 MetaMask 的浏览器连接测试账户。创建提案需要标题和持续秒数。标题与投票公开，别填写隐私数据。合约没有提案说明字段，也不会自动执行投票结果。
4. 查看 submitVoteAction。写入使用 MetaMask 的 Signer，先通过 staticCall 模拟，再请求钱包确认。每个写操作都需要独立确认，会消耗测试 ETH 作为 Gas。确认前检查网络、合约地址、方法、参数和 0 ETH 转账金额。
5. [chain-ui.mjs](lessons/chain-ui.mjs) 负责等待回执、展示交易链接和更新列表。若交易长时间未确认，先在区块浏览器核对状态。切换账户、网络或离开页面不会撤销已广播的交易。

在项目目录执行 `npm run build:lesson6` 会一起生成部署练习和链上广场的脚本。修改源码后如需适配新部署，核对 [deployment.mjs](lessons/deployment.mjs) 中的编译配置、合约地址和链上运行时代码哈希。执行 `npm test` 运行本地测试，测试使用本地 EVM 和模拟签名者，不发送网络交易。

## 练习八 · 验证一笔链上投票

在 Sepolia 广场打开正在进行的提案。页面先调用 hasVoted 检查当前账户资格。自行选择选项并在钱包中核对交易后，可通过「查看交易」打开区块浏览器。核对状态、合约地址、Voted 事件中的提案编号和选项，再刷新广场比较票数。实际费用等于回执中的 gasUsed 乘以 effectiveGasPrice。只读查询不要求发送交易。

## 练习九 · GitHub 开源与 Pages 部署

本项目已有 [GitHub 仓库](https://github.com/luochebo/quorum-demo)。如果你在原工作区继续开发，直接跳到「日常更新」。在其他电脑上运行 `git clone https://github.com/luochebo/quorum-demo.git` 即可获取代码和历史。

### 第一次发布的步骤

1. 在项目文件夹中运行 `git init -b main`，再运行 `git rev-parse --show-toplevel` 核对仓库根目录。项目外的简历等文件不属于此仓库。
2. 在 GitHub 新建公开空仓库 quorum-demo。已有本地 README 和 LICENSE 时，创建远端时不要另外生成初始文件。
3. `git add` 选择准备提交的文件。`git diff --cached --stat` 显示暂存清单，确认没有 .env、密钥、个人资料或 node_modules。用 `git commit` 在本地创建一条可追踪的版本记录。
4. 用 `git remote add origin https://github.com/luochebo/quorum-demo.git` 关联远端，执行 `git push -u origin main`。-u 会记住本地 main 对应哪个远程分支。
5. 在仓库 Settings → Pages → Build and deployment → Source 选择 GitHub Actions。[发布流程](.github/workflows/pages.yml) 在 main 更新时运行，依次安装锁定依赖、测试、构建，再把 dist 目录作为网站发布。首次启用 Pages 后也可从 Actions 中手动运行工作流。

### 日常更新

在 [src](src/) 中修改页面、样式和钱包适配器，在 [demo.mjs](src/demo.mjs) 中修改演示计票规则。链上客户端仍在 [lessons](lessons/) 下。不要直接编辑 dist 文件夹，构建时会根据源码重新生成页面。

`npm run check` 依次运行单元测试、生产构建和发布检查。最后一步核对两张公开页面、资源版本、第三方许可和首页脚本大小。若发现练习页或其他未列入清单的文件，发布会中止。本地练习在 dist-dev 目录，GitHub Pages 只部署 dist。Pull Request 会自动运行相同的检查，合并或推送到 main 才会发布。

下面假设仅修改了前端样式。将 src/style.css 换成你实际修改的文件，提交说明也随改动调整。

```powershell
git status --short
npm run check
git add -- src/style.css
git diff --cached
git commit -m "Improve proposal card spacing"
git push
```

在 [Actions](https://github.com/luochebo/quorum-demo/actions) 找到相同提交，检查 build 和 deploy 是否都成功。再打开[公网首页](https://luochebo.github.io/quorum-demo/)与[链上页面](https://luochebo.github.io/quorum-demo/sepolia.html)验证。站点使用仓库子路径，页面内的资源使用相对链接。GitHub Pages 只发布前端，不会重新部署智能合约。

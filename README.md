# Quorum

A community voting DApp on Ethereum Sepolia. Create a proposal, vote once per address and check the result against the contract. The interface is in Simplified Chinese.

**[Try the demo](https://luochebo.github.io/quorum-demo/)** · **[Browse Sepolia proposals](https://luochebo.github.io/quorum-demo/sepolia.html)** · [中文开发教程](GUIDE.zh-CN.md) · [Contract on Etherscan](https://sepolia.etherscan.io/address/0x7Ba686549E2279aDdBDD45886a72d135f76bBa4E)

## Try it in a minute

| Mode | What to do | Where the data lives |
| --- | --- | --- |
| [Sandbox](https://luochebo.github.io/quorum-demo/) | Click **连接钱包 → 使用演示钱包** and choose A, B or C. Open a proposal and vote. | Example proposals and choices stay in browser storage. |
| [Sepolia](https://luochebo.github.io/quorum-demo/sepolia.html) | Read proposals without signing in. Connect MetaMask to create a proposal or vote. | Contract state on Ethereum Sepolia. Writes require test ETH for gas. |
| [Solidity lab](https://luochebo.github.io/quorum-demo/lesson-5.html) | Compare two versions of the voting function and reproduce a lost vote. | An in-memory EthereumJS EVM that resets on refresh. |

## How a vote works

1. The [wallet adapter](dist/wallet.js) discovers MetaMask using EIP-6963 and wraps the selected provider with ethers.js v6.
2. The [contract client](lessons/chain.mjs) checks the network and runtime code hash before it reads proposals or submits a vote. PublicNode provides read-only access without a wallet.
3. The [Sepolia UI](lessons/chain-ui.mjs) checks voting eligibility, simulates the call, requests wallet confirmation and refreshes the tally after a receipt arrives.
4. [QuorumVoting.sol](contracts/QuorumVoting.sol) checks the deadline and records participation by proposal ID and voter address. Each successful vote increments one counter and emits a `Voted` event.

### Deployment

| Setting | Value |
| --- | --- |
| Network | Ethereum Sepolia · chain ID `11155111` |
| Contract | [`0x7Ba686549E2279aDdBDD45886a72d135f76bBa4E`](https://sepolia.etherscan.io/address/0x7Ba686549E2279aDdBDD45886a72d135f76bBa4E) |
| Compiler | Solidity 0.8.34, Osaka, optimizer off |
| Reproduction | [Deployment settings and expected runtime hash](lessons/deployment.mjs) |

This is an educational testnet project. Voting is public. One person can control multiple addresses. The contract counts votes and does not execute proposals or manage a treasury. Never enter a recovery phrase or private key into the app.

## Run locally

Use Node.js 24, npm and Python 3. The repository includes the static frontend sources in `dist/`. Build the generated JavaScript files before serving it.

```sh
git clone https://github.com/luochebo/quorum-demo.git
cd quorum-demo
npm ci --ignore-scripts
npm test
npm run build
python -m http.server 4174 --bind 127.0.0.1 --directory dist
```

Open [the local demo](http://127.0.0.1:4174/) or [the local Sepolia client](http://127.0.0.1:4174/sepolia.html). Running tests requires neither a private key nor a blockchain connection.

- `npm test` exercises wallet discovery, network changes, voting rules, duplicate votes, deadline boundaries and transaction preparation.
- `npm run lesson5` compiles the storage and memory variants and deploys them in a temporary local EVM.
- `npm run build` rebuilds the browser exercises, deployment checker, contract client and license notices. Changes to the deployed contract source require updating the deployment settings after verifying a new deployment.

## Publishing

[GitHub Actions](https://github.com/luochebo/quorum-demo/actions) tests and builds each push to `main`. [The Pages workflow](.github/workflows/pages.yml) publishes only the resulting `dist/` directory. Publishing the frontend does not redeploy the contract.

## License

Original project code is available under the [MIT License](LICENSE). Third-party packages retain their own licenses. See the [ethers.js license](dist/vendor/LICENSE.md) and the [published notices and source archives](https://luochebo.github.io/quorum-demo/THIRD_PARTY_NOTICES.txt).

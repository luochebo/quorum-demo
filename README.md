# Quorum

A community voting DApp on Ethereum Sepolia. Create a proposal, vote once per address and check the result against the contract. The interface is in Simplified Chinese.

**[Try the demo](https://luochebo.github.io/quorum-demo/)** · **[Browse Sepolia proposals](https://luochebo.github.io/quorum-demo/sepolia.html)** · [中文开发教程](GUIDE.zh-CN.md) · [Contract on Etherscan](https://sepolia.etherscan.io/address/0x7Ba686549E2279aDdBDD45886a72d135f76bBa4E)

## Try it in a minute

| Mode | What to do | Where the data lives |
| --- | --- | --- |
| [Sandbox](https://luochebo.github.io/quorum-demo/) | Click **选择身份** and choose A, B or C. Open a proposal and vote. The public sandbox has no wallet integration. | Example proposals and choices stay in browser storage. |
| [Sepolia](https://luochebo.github.io/quorum-demo/sepolia.html) | Browse results without a wallet. Creating a proposal or voting requires a Sepolia test account. | Contract state on Ethereum Sepolia. Writes require test ETH for gas. |

**Wallet safety** — If MetaMask displays a phishing or asset-draining warning, cancel the request. You can inspect proposals without connecting. The app never needs your recovery phrase or a token approval.

## How a vote works

1. The [wallet adapter](src/wallet.js) discovers MetaMask using EIP-6963 and wraps the selected provider with ethers.js v6.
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

Use Node.js 24 and npm. The development server binds to the loopback interface and rebuilds on source changes. Refresh your browser after the terminal prints the preview URL.

```sh
git clone https://github.com/luochebo/quorum-demo.git
cd quorum-demo
npm ci --ignore-scripts
npm run dev
```

Open [the local demo](http://127.0.0.1:4174/) or [the local Sepolia client](http://127.0.0.1:4174/sepolia.html). Use the printed port if 4174 is busy. Running tests requires neither a private key nor a blockchain connection. Only the development server includes the wallet tutorial on the sandbox page and the standalone lesson pages (3–6).

### Source layout

| Directory | Responsibility |
| --- | --- |
| [src](src/) | HTML, CSS, wallet adapter, browser UI and [demo state and voting logic](src/demo.mjs) |
| [contracts](contracts/) | Solidity source for the voting contract |
| [lessons](lessons/) | Local EVM exercises, contract compilation, Sepolia client and its tests |
| [scripts](scripts/) | Local preview, production build, third-party notices and release checks |
| `dist/` | Two public pages and their assets. GitHub Pages only receives this directory. |
| `dist-dev/` | Local preview, including the learning exercises |

- `npm run check` runs the tests, production build and site verification used in CI. Run this before pushing.
- `npm test` exercises wallet discovery, network changes, local storage recovery, voting rules, duplicate votes, deadline boundaries and transaction preparation.
- `npm run lesson5` compiles the storage and memory variants and deploys them in a temporary local EVM.
- `npm run build` generates the public website, Sepolia client and license notices. Changes to the deployed contract source require updating the deployment settings after verifying a new deployment.

## Publishing

[GitHub Actions](https://github.com/luochebo/quorum-demo/actions) checks pull requests and pushes to `main`. [The Pages workflow](.github/workflows/pages.yml) publishes only the resulting `dist/` directory from `main`. Checks cover relative paths under the repository URL, asset hashes, license notices and a 40 KiB budget for initial sandbox scripts. Publishing the frontend does not redeploy the contract.

## License

Original project code is available under the [MIT License](LICENSE). Third-party packages retain their own licenses. See the [ethers.js license](src/vendor/LICENSE.md) and the [published notices and source archives](https://luochebo.github.io/quorum-demo/THIRD_PARTY_NOTICES.txt).

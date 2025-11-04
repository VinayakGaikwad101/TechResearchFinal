# BlockMarket — Full Project Documentation

Last updated: 2025-10-28

This document explains the BlockMarket project in depth. It is written to support a technical report, literature survey, and implementation notes. It covers architecture, smart contracts, frontend design, developer setup, deployment, testing, security considerations, and suggested directions for research and extension.

## Table of contents

- Project summary
- High-level architecture
- Repositories & folders (file map)
- Smart contracts (design, APIs, events)
  - Campaign.sol
  - Marketplace.sol
- Frontend (Next.js app)
  - Web3 integration (Web3Context)
  - Page flows and components
  - Image upload and Cloudinary integration
- Development environment & setup
  - Required tools and versions
  - Environment variables
  - Running local blockchain and deployment
  - Running the frontend
- Testing and verification
- Security considerations & vulnerabilities
- Performance, gas, and UX trade-offs
- How to use this for a technical report or literature survey
- Next steps and suggested improvements
- Appendix: useful commands and quick reference

## Project summary

BlockMarket is a full-stack decentralized application that integrates two primary dApps in one project:

- Campaign: a crowdfunding-style contract where users create campaigns with a funding goal and contributors can donate ETH. Campaign owners withdraw funds when goals are met or deadlines pass.
- Marketplace: a product listing and purchasing contract where sellers list items, buyers purchase a single unit of each listing, and the platform collects a fee.

The frontend is built with Next.js (app router) and TypeScript. It integrates with MetaMask (or other injected wallets) via a small Web3 provider (`Web3Context`) using ethers.js. Cloudinary is used for image hosting, with an API route that receives client uploads and forwards them to Cloudinary.

This repository includes a `blockchain` folder with Hardhat config and contracts, and a `src` folder with the Next.js application.

## High-level architecture

1. User (browser + MetaMask)
2. Frontend Next.js app (React/TypeScript)
   - Connects to injected provider (window.ethereum)
   - Uses ethers to create contract instances with signer
   - Uses Cloudinary API and a server-side upload endpoint for images
3. Smart contracts deployed to a blockchain (Hardhat local by default)

Data flow examples:

- Create Campaign: frontend uploads image → receives Cloudinary URL → calls Campaign.createCampaign(title, desc, imageUrl, goal, duration) → backend contract state updated → campaignCounter increments.
- Contribute: frontend calls Campaign.contribute(campaignId) with payable value → contract updates raisedAmount and contributions mapping.
- List Product: frontend uploads image → calls Marketplace.listProduct(title, desc, imageUrl, price) → contract stores product and assigns ID.
- Purchase Product: frontend calls Marketplace.purchaseProduct(productId) with exact value → contract transfers (sellerAmount) to seller and platform fee to owner.

## Repositories & folders (file map)

Top-level important files:

- `package.json` — Next.js app dependencies and scripts.
- `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, Tailwind and Next configuration.
- `DEPLOYMENT_GUIDE.md`, `PROJECT_SHOWCASE.md`, `README.md` — documentation and deployment notes.

`blockchain/` — Hardhat project

- `hardhat.config.ts` — Hardhat configuration (solidity 0.8.28, sepolia & localhost networks supported). Uses env vars for Infura and Etherscan.
- `contracts/` — contract sources: `Campaign.sol`, `Marketplace.sol`.
- `ignition/` — deployment artifacts and ignition module for deploys. (Contains deployments for chain-31337)

`src/` — Next.js application

- `app/` — Next.js app router pages and API routes
  - `page.tsx` — home
  - `campaigns/*` — campaign listing and detail pages
  - `marketplace/*` — marketplace listing and detail pages
  - `create-campaign/page.tsx`, `list-product/page.tsx` — forms for creating content
  - `api/upload/route.ts` — server-side Cloudinary upload route
- `components/` — reusable components: `Navbar.tsx`, `ImageUpload.tsx` etc.
- `contexts/` — `Web3Context.tsx` provides provider & contract instances to the app
- `contracts/` — `config.ts` provides deployed addresses, ABIs and types used by the frontend
- `lib/` — `cloudinary.ts` helper functions for client-side uploads and URL helpers

Artifacts (useful for report): `blockchain/artifacts/` and `blockchain/ignition/deployments/chain-31337` include compiled JSON and deployed addresses used in development.

## Smart contracts

Both contracts are authored in Solidity ^0.8.19 and are intentionally straightforward. They demonstrate common patterns (mappings, arrays, events, simple access control with owner checks) but lack advanced patterns (role-based access, upgradability). Each contract is described below including API functions and events.

### Campaign.sol — crowdfunding contract

Key data structures:

- struct CampaignData — stores owner (payable), title, description, imageUrl, goalAmount, raisedAmount, deadline (timestamp), isActive, goalReached.
- mapping(uint256 => CampaignData) campaigns
- mapping(uint256 => mapping(address => uint256)) contributions
- mapping(uint256 => address[]) contributors
- uint256 campaignCounter

Main functions (public/external):

- createCampaign(string title, string description, string imageUrl, uint256 goalAmount, uint256 durationInDays) -> returns campaignId

  - Validates goal > 0 and duration > 0
  - Sets deadline = now + durationInDays \* 1 days
  - Emits CampaignCreated(campaignId, owner, title, goalAmount, deadline)

- contribute(uint256 campaignId) payable

  - Requires campaign exists and active, and msg.value > 0
  - Adds contributor to contributors array when first time
  - Updates contributions mapping and raisedAmount
  - Sets goalReached if raisedAmount >= goalAmount
  - Emits ContributionMade

- withdrawFunds(uint256 campaignId)

  - onlyOwner
  - Requires raisedAmount > 0 and (goalReached || deadline passed)
  - Transfers raisedAmount to owner, resets raisedAmount, sets isActive=false
  - Emits FundsWithdrawn

- cancelCampaign(uint256 campaignId)

  - onlyOwner
  - Requires isActive and not goalReached
  - Refunds all contributors by iterating contributors array, resets contributions and raisedAmount
  - Emits CampaignCancelled

- getters: getCampaign, getAllCampaigns, getContributors, getContribution

Design notes & implications:

- Refund loop in cancelCampaign iterates over contributors and transfers each contribution. This is simple but could be gas-expensive for campaigns with many contributors. A more gas-efficient pattern is to let contributors withdraw their refunds (pull pattern) instead of the contract pushing funds to many addresses.
- Re-entrancy considerations: write operations reset values before transfer in withdrawFunds and in refund loop they reset contributions before transfer; that reduces re-entrancy risk but using a mutex (ReentrancyGuard) is still recommended.

### Marketplace.sol — single-unit product marketplace

Key data structures:

- enum ProductStatus { Available, Sold, Cancelled }
- struct Product { id, seller (payable), buyer, title, description, imageUrl, price, status, listedAt, soldAt }
- mapping(uint256 => Product) products
- mapping(address => uint256[]) sellerProducts
- mapping(address => uint256[]) buyerProducts
- uint256 productCounter
- uint256 platformFeePercent (basis points, default 250 -> 2.5%)
- address payable platformOwner (owner receives fees)

Main functions:

- constructor() sets platformOwner to deployer
- listProduct(title, description, imageUrl, price) -> productId

  - Validates price > 0 and non-empty title/description
  - pushes id to sellerProducts
  - emits ProductListed

- purchaseProduct(productId) payable

  - Requires product exists and is Available
  - Buyer cannot be seller
  - Requires msg.value == price
  - platformFee = price \* platformFeePercent / 10000
  - sellerAmount = price - platformFee
  - Transfers sellerAmount to seller, platformFee to platformOwner
  - updates product.status to Sold and pushes id to buyerProducts
  - emits ProductPurchased

- cancelProduct(productId) onlySeller on Available product

  - marks product Cancelled, emits ProductCancelled

- updatePlatformFee and transferPlatformOwnership — onlyPlatformOwner

Design notes & implications:

- Transfers: the marketplace uses immediate transfers to seller and platform owner. This is simple and gas-predictable but can fail if transfer recipient has unusual behavior. A pull-based payment model (with escrow or withdraw pattern) can be safer.
- platformFeePercent capped to 1000 (10%) in updatePlatformFee. Default is 250 (2.5%).

## Frontend (Next.js app)

The app uses Next.js (app router) and Tailwind classes for styling. It assumes a modern node environment and uses TypeScript and React 19.

Key libraries:

- ethers (v6) — for contract interaction
- wagmi / rainbowkit included in package.json (not used directly by current Web3Context but available for more advanced wallet UX)
- viem present (not directly used in read files)
- cloudinary & next-cloudinary for image handling

### Web3 integration

File: `src/contexts/Web3Context.tsx`

- Connects to injected provider (window.ethereum) using ethers.BrowserProvider
- Exposes provider, signer, account, campaignContract, marketplaceContract, isConnected, isLoading
- On connect: requests eth_requestAccounts, sets signer, address and attempts to switch MetaMask to local Hardhat chain using `wallet_switchEthereumChain` with chainId from `NETWORK_CONFIG`.
- Listens for accountsChanged and chainChanged to refresh or disconnect.

Front-end contract wiring:

- When signer exists the context constructs ethers.Contract instances for `CONTRACT_ADDRESSES.CAMPAIGN` and `CONTRACT_ADDRESSES.MARKETPLACE` using ABIs from `src/contracts/config.ts`.

Note about ABIs and addresses:

- `src/contracts/config.ts` contains addresses that are the default Hardhat local addresses (e.g., `0x5FbDB2...` and `0xe7f1...`). When deploying to other networks, update these addresses or make them environment-aware.

### Pages & Components

- `src/app/page.tsx` — home page. Loads featured campaigns and products (top 3 each) using `getAllCampaigns` and `getAvailableProducts` from contracts.
- `src/app/campaigns/*` — campaign listing with filtering, pagination, user-owned filter, and campaign details.
- `src/app/marketplace/*` — product listing with filters (available, sold, cancelled, purchased) and pagination.
- `src/app/create-campaign/page.tsx` — a form that uploads an image via `ImageUpload` and calls `campaignContract.createCampaign(...)` with parsed goal value (ethers.parseEther).
- `src/components/ImageUpload.tsx` — drag/drop upload UI, posts file to `/api/upload` (the server route), returns Cloudinary URL to parent.
- `src/app/api/upload/route.ts` — server-side Next.js API route that receives the multipart/form-data file, validates type/size, streams it to Cloudinary using their Node SDK, returns `secure_url`.

### Cloudinary integration

- The app uses `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` environment variables to configure uploads in `src/app/api/upload/route.ts` and `src/lib/cloudinary.ts`.
- The client `ImageUpload` component calls the upload API; alternatively the `lib/cloudinary.ts` exposes a direct upload endpoint to Cloudinary for client-side upload (requires unsigned preset or adding server proxy).

## Development environment & setup

Required tools & versions (inferred from project):

- Node.js (LTS; project uses modern Next 15 & TypeScript 5 — Node 18+ recommended)
- npm or yarn
- Hardhat (dev dependency in `blockchain/package.json`), `@nomicfoundation/hardhat-toolbox`
- MetaMask or other injected wallet

Environment variables (.env.local)

- NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME — Cloudinary cloud name (public)
- NEXT_PUBLIC_CLOUDINARY_API_KEY — Cloudinary API key (public)
- CLOUDINARY_API_SECRET — Cloudinary API secret (server only)
- INFURA_API_KEY — (optional) used by Hardhat config to connect to Sepolia via Infura
- PRIVATE_KEY — (optional) private key used by Hardhat config to deploy to testnets
- ETHERSCAN_API_KEY — (optional) for verification

Important security note: Never commit private keys or API secrets to version control. Use `.env.local` and a secure vault for CI.

Run local blockchain & deploy contracts

1. Start Hardhat node:

```powershell
npx hardhat node
```

2. Deploy to local network using ignition module included in repo (example in home page):

```powershell
npx hardhat ignition deploy ./ignition/modules/Deploy.ts --network localhost
```

This will produce deployed addresses and artifacts in `blockchain/ignition/deployments/chain-31337` (the repo already includes sample deployed artifacts and addresses).

Run frontend

1. Install dependencies (root):

```powershell
npm install
```

2. Create `.env.local` with required Cloudinary vars (and INFURA if using remote networks).

3. Run Next dev server:

```powershell
npm run dev
```

4. In MetaMask, connect to `http://127.0.0.1:8545` and import an account from Hardhat's list of accounts (the Hardhat node prints accounts). Then connect wallet in the app.

## Testing and verification

There are tests located in `blockchain/test/` (e.g., `Campaign.test.ts`, `Marketplace.test.ts`) but `package.json` in `blockchain/` has no test script defined in this repository copy (it currently echoes an error). Running unit tests requires adding a test runner script and dependencies (mocha/chai or similar) in `blockchain/package.json` or running Hardhat test directly in the blockchain folder.

Quick command to run Hardhat tests (from `blockchain` folder):

```powershell
cd blockchain
npx hardhat test
```

If tests are present and configured, they will execute against the in-process Hardhat network.

## Security considerations & best practices

Smart-contract observations:

- Refund loop (Campaign.cancelCampaign) pushes many transfers inside a loop. For campaigns with many contributors, a single cancel could exceed gas limits and fail. Prefer a withdraw/pull pattern where contributors can individually claim refunds.
- Use ReentrancyGuard (OpenZeppelin) where external transfers happen, and follow Checks-Effects-Interactions pattern (which the code mostly follows by resetting state before transfers).
- Consider safe send patterns and fallback handling if transfer fails (e.g., use call and handle return value).
- Validate inputs more strictly (length limits for titles/descriptions, limit number of contributors stored, etc.).

Frontend & user-flow:

- Do not rely on client-side addresses stored in `src/contracts/config.ts` for production — make addresses network-specific via environment variables or a lookup table.
- Be careful with chain switching: MetaMask may reject network add/switch. Provide clear fallback UX.

Cloudinary & privacy:

- Uploaded images are public by default. If privacy is required, configure Cloudinary to require signed uploads or restrict access.

## Performance, gas, and UX trade-offs

- Gas: iterating arrays on-chain is expensive. Avoid unbounded loops or provide pagination on-chain or index off-chain via events.
- UX: Use optimistic UI updates (show pending transaction status) and provide feedback when transactions are submitted or confirmed.

## How to use this document for a technical report or literature survey

Suggested sections for a report using this project:

1. Introduction & problem statement: decentralized marketplaces and crowdfunding; why blockchain matters (trustlessness, censorship resistance).
2. Related work: Kickstarter, OpenBazaar, OpenSea, Gitcoin; research on smart contracts for crowdfunding (examples: WeiFund, OpenFund projects).
3. System architecture: describe on-chain vs off-chain split, UI flow, storage of metadata off-chain (Cloudinary) vs on-chain (essentials only).
4. Security analysis: discuss reentrancy, front-running, denial-of-service by gas limits (refund loops), and suggestions to harden.
5. Performance: gas costs for listing, purchasing, donating; approximate gas cost calculation (estimate using Hardhat or Etherscan gas snapshots).
6. Experimental setup: local Hardhat network, test accounts, deployment process.
7. Results & discussion: ease-of-use, failure scenarios, scalability limitations.
8. Future work: layer-2 integration, indexers, provenance, IPFS + content addressing for images, meta-transactions, multi-sig withdrawals.

References and keywords to search for literature: smart contract crowdfunding, pull payment pattern, payment channels for marketplaces, Solidity reentrancy, gas optimization, off-chain indexing (The Graph), centralized media stores vs IPFS.

## Next steps & suggested improvements

- Replace on-chain refund push model with a pull-based refund mechanism.
- Add OpenZeppelin security modules (ReentrancyGuard, Ownable) and add role-based admin for marketplace fee updates.
- Add unit/integration tests for all edge cases (refunds, purchase race conditions, insufficient funds, invalid inputs).
- Add CI to run `npx hardhat test` and `npm run build` for the frontend.
- Integrate The Graph or a simple server to index events and provide faster query APIs.
- Consider abstracting provider selection into a more robust wallet manager (use wagmi/rainbowkit already in package.json).

## Appendix: useful commands

- Install dependencies (root): `npm install`
- Start Next dev server: `npm run dev`
- Start Hardhat node: `npx hardhat node`
- Deploy (ignition): `npx hardhat ignition deploy ./ignition/modules/Deploy.ts --network localhost`
- Run Hardhat tests: `cd blockchain && npx hardhat test`

## Detailed architecture (expanded)

This section expands the earlier high-level architecture into components, data flows, and operational considerations so you can include it in a technical report or use it to draw sequence diagrams.

Components

- Browser / Wallet: MetaMask (or any injected provider). Responsible for signing transactions and holding user keys.
- Next.js Frontend: React application (app router) that provides UI pages, forms and client-side logic. Also exposes a small server-side API route for Cloudinary uploads.
- Cloudinary (external service): stores images and serves optimized image variants. The app stores only the returned secure_url on-chain (or in contract metadata).
- Smart Contracts: `Campaign` and `Marketplace` deployed to an EVM-compatible chain (Hardhat local by default). They manage application state and funds.
- Indexer (optional): off-chain component that listens to contract events and builds fast query indexes (The Graph, or a small Node script). This is recommended for large data sets.

Sequence (Create Campaign)

1. User fills create form and uploads image.
2. Frontend POSTs the file to `/api/upload`.
3. Server-side route uploads image to Cloudinary and returns `secure_url`.
4. Frontend calls `campaignContract.createCampaign(title, desc, imageUrl, goalWei, durationDays)` using signer.
5. Transaction is mined and `CampaignCreated` event is emitted.
6. Optionally, an indexer listens for `CampaignCreated` and stores campaign metadata for fast search/UI.

Sequence (Purchase Product)

1. User clicks buy on a product.
2. Frontend sends a transaction with `value=price` to `marketplaceContract.purchaseProduct(productId)`.
3. On success, the contract transfers sellerAmount to seller and platformFee to platformOwner, updates product state and emits `ProductPurchased`.
4. Indexer or frontend polls the contract to update UI state.

Deployment notes

- For local development use Hardhat node and the included `ignition` module for deploy scripts.
- For testnets (Sepolia shown in `hardhat.config.ts`) set `INFURA_API_KEY` and `PRIVATE_KEY` in your environment.
- For production/mainnet, replace Cloudinary with IPFS or decentralized storage if immutability and censorship resistance are required.

## Blockchain basics (educational primer)

This project targets readers who might be writing a literature survey and need a short, accurate primer on blockchain and EVM fundamentals.

- Accounts: Externally Owned Accounts (EOAs) controlled by private keys (e.g., MetaMask). Contract accounts are code-holding addresses on-chain.
- Transactions: Signed messages sent to the network that change state (contract calls, transfers). They consume gas and include `value` for ETH transfers.
- Gas: Unit of computational work in EVM. Each opcode has a fixed gas cost; complex operations and storage writes cost more. Gas price (gwei) \* gas used = transaction fee.
- Units: Ether denominated in wei (1 ETH = 10^18 wei). Use libraries (ethers.js) to convert.
- Nonces and ordering: Each account nonce ensures unique transactions and ordering.
- Blocks & confirmations: Transactions are included in blocks. For local Hardhat, mined instantly; on public networks, wait for confirmations to be confident.
- Events & logs: Contracts emit events for off-chain listeners; storing and querying data off-chain using event logs is common.
- Testnets vs Mainnet: Use testnets (Sepolia, Goerli historically) for testing; do not use mainnet for development.
- ABI (Application Binary Interface): JSON or function signature array used by clients to encode/decode contract calls and events.

## Per-function ABI docs and gas estimates (practical)

Below are per-function descriptions for every externally-visible function in the two contracts. For each function we list: signature, inputs, outputs, modifiers, events emitted, storage writes, and a conservative gas estimate range based on typical EVM behavior. These are estimates — gas depends on network, compiler optimizations, and the state (e.g., whether arrays are empty).

How to measure exact gas in your environment

1. Deploy contracts on a local Hardhat node.
2. Use a script or tests that call functions and inspect the transaction receipt: `const receipt = await tx.wait(); console.log(receipt.gasUsed.toString())`.
3. Alternatively, use `hardhat-gas-reporter` plugin to produce a table of gas usage across tests.

Campaign.sol

- createCampaign(string \_title, string \_description, string \_imageUrl, uint256 \_goalAmount, uint256 \_durationInDays)

  - Visibility: external
  - Modifiers: none
  - Emits: CampaignCreated
  - Writes: campaigns[campaignCounter] (multiple storage slots), campaignCounter++
  - Approx gas: 150k — 350k (depends on string data length and storage writes). Strings increase gas proportional to bytes stored (SSTORE cost is substantial).

- contribute(uint256 \_campaignId) payable

  - Visibility: external, payable
  - Modifiers: campaignExists, campaignActive
  - Emits: ContributionMade
  - Writes: contributions[\_campaignId][msg.sender] (SSTORE), possibly pushes to contributors array (SSTORE), updates campaigns[_campaignId].raisedAmount (SSTORE)
  - Approx gas: 30k — 150k (baseline for a simple transfer+storage update; higher if first-time contributor requires array push and extra storage writes)

- withdrawFunds(uint256 \_campaignId)

  - Visibility: external
  - Modifiers: campaignExists, onlyOwner
  - Emits: FundsWithdrawn
  - Writes: reads raisedAmount, sets raisedAmount=0, sets isActive=false
  - External interaction: `campaign.owner.transfer(amount)` — external call
  - Reentrancy: contract zeroes state before transfer, reducing risk; still recommend ReentrancyGuard.
  - Approx gas: 30k — 120k (depends on storage writes and transfer gas cost)

- cancelCampaign(uint256 \_campaignId)

  - Visibility: external
  - Modifiers: campaignExists, onlyOwner
  - Emits: CampaignCancelled (after refunds)
  - Writes: sets isActive=false, iterates contributors and for each: sets contributions[...] = 0 then performs transfer, finally sets raisedAmount = 0
  - Critical note: gas cost scales with number of contributors; even if individual refund costs ~21k–50k per transfer, many refunds can make this function run out of gas. Use pull refunds instead.
  - Approx gas: highly variable — base 50k + (per contributor refund ~25k–50k). For N contributors, estimate: ~50k + N \* 30k (very approximate). This is the main reason this function is not suitable for high-volume campaigns.

- getCampaign, getAllCampaigns, getContributors, getContribution
  - Visibility: view
  - Gas: free (no gas when called off-chain via `call`); on-chain view usage consumes no state-changing gas but may consume gas if called from another contract.

Marketplace.sol

- constructor()

  - Sets `platformOwner = msg.sender`.
  - Approx gas: constructor deployment overhead (contract deployment cost) — depends on contract bytecode size.

- listProduct(string \_title, string \_description, string \_imageUrl, uint256 \_price)

  - Visibility: external
  - Emits: ProductListed
  - Writes: products[productCounter] (several SSTOREs), sellerProducts[msg.sender].push(productCounter), productCounter++
  - Approx gas: 120k — 300k (depends on string sizes)

- purchaseProduct(uint256 \_productId) payable

  - Visibility: external, payable
  - Modifiers: productExists, productAvailable
  - Emits: ProductPurchased
  - Writes: updates product.buyer, product.status, product.soldAt; pushes to buyerProducts; transfers funds to seller and platformOwner
  - External calls: two transfers (seller and platformOwner). If using `.transfer` or `.send` it costs the same gas, but using `.call` provides more flexibility.
  - Approx gas: 50k — 160k (transfer costs + writes). Note: if the transfer triggers fallback logic in receiver, gas usage may vary.

- cancelProduct(uint256 \_productId) onlySeller productAvailable

  - Marks status Cancelled, emits ProductCancelled
  - Approx gas: 30k — 80k (single storage write)

- updatePlatformFee(uint256 \_newFeePercent) onlyPlatformOwner

  - Simple state update and event — small gas cost (20k — 50k)

- getProduct(s), getPlatformStats, getSellerProducts, getBuyerProducts
  - view functions — no gas for off-chain calls

Notes on estimates

- These numbers are conservative ballpark ranges. The primary factors that increase gas are: number and size of storage writes (especially storing strings and arrays), whether you perform loops, and the gas price paid.
- To obtain precise gas numbers, run the functions in a controlled Hardhat test and log `receipt.gasUsed` after `await tx.wait()`.

Example: measuring gas usage in a Hardhat script (conceptual)

```js
// pseudocode: scripts/measureGas.js
const ContractFactory = await ethers.getContractFactory("Campaign");
const contract = await ContractFactory.deploy();
await contract.deployed();

const tx = await contract.createCampaign(
  "T",
  "D",
  "",
  ethers.parseEther("1"),
  30
);
const receipt = await tx.wait();
console.log("createCampaign gas used", receipt.gasUsed.toString());
```

Or, add `hardhat-gas-reporter` to your Hardhat config and run tests to produce a table automatically.

## Usage of each package / framework in this project

This project uses a small set of libraries. Below is a detailed list of each dependency in `package.json` and `blockchain/package.json` with a one-line description of how it is used and why it matters in this codebase.

Root `package.json` (frontend)

- @rainbow-me/rainbowkit — Wallet UI components (installed but not fully integrated). Useful for building a polished wallet connection flow and multi-wallet support.
- @tanstack/react-query — Data fetching and caching library for React. Not heavily used in current pages but useful for caching contract calls and server data.
- cloudinary — Official Cloudinary SDK. Used server-side in `/api/upload` to stream uploads to Cloudinary.
- ethers — Primary library for interacting with Ethereum: constructing providers, signers, encoding calls, and parsing values. The `Web3Context` uses `ethers.BrowserProvider` and `ethers.Contract`.
- next — Next.js framework (v15 app router) providing server/client rendering, API routes, and build tooling.
- next-cloudinary — helper utilities for integrating Cloudinary in Next apps (not strictly required but installed).
- react, react-dom — UI framework and DOM renderer.
- viem — Another web3 library (used for lower-level RPC interactions or alternate tooling). Present but not heavily used in the current app.
- wagmi — React hooks for Ethereum, useful for wallet management. Installed but the project currently uses a custom `Web3Context`. Migrating to `wagmi` can simplify wallet flows.

Dev dependencies (frontend)

- @eslint/eslintrc, eslint, eslint-config-next — Linting and code style enforcement.
- tailwindcss, @tailwindcss/postcss — Styling with Tailwind; provides the utility-first CSS used across pages.
- typescript, @types/\* — Type-checking and type definitions.

`blockchain/package.json` (backend / contracts)

- hardhat — Development environment for compiling, deploying, and testing Solidity contracts.
- @nomicfoundation/hardhat-toolbox — Convenience toolbox providing common plugins for testing, Ethers integration, solidity-coverage and others.

Why these were chosen (short rationale)

- ethers is the standard for frontend contract interactions: small API, well-documented, and works with modern TS.
- Hardhat provides a simple local blockchain for development, fast compilation, and integration with the ignition deploy module in this repo.
- Cloudinary is used for image hosting to keep image storage out of the blockchain to save gas and complexity.
- Tailwind provides rapid UI development with a small runtime cost.

---

PART III — Extended developer recipes, audits, diagrams, and reproducible experiments

This final part provides long-form, concrete content that can be copied into labs, technical appendices, and methodology sections. It intentionally contains step-by-step scripts, test matrices, CI/CD templates, deep-dive security analysis, and a starter bibliography. Use it as a living archive: adapt, run, and annotate with your experimental numbers.

A. Reproducible experiment: measuring gas, latency and UX flow

Purpose: produce repeatable measurements for `createCampaign`, `contribute`, `withdrawFunds`, `listProduct`, and `purchaseProduct`.

A.1 Hardware and environment

- Host: developer laptop (spec) — list CPU, RAM, OS (this section should be filled with your test machine specs for reproducibility). Example: Windows 11, Intel i7-10750H, 32GB RAM.
- Node: 18.x (check `node -v`)
- Hardhat: use local node (`npx hardhat node`) to avoid network variability
- Browser: MetaMask extension (version) — document version

A.2 Measurement harness (script)

Create `blockchain/scripts/experiment.ts` that:

1. Starts a fresh Hardhat node or assumes one is running.
2. Deploys fresh contracts (Campaign & Marketplace).
3. Runs a sequence of transactions for each target function, records gasUsed and timestamp before/after the receipt to compute wall-clock latency.
4. Writes results to a CSV/JSON file for post-processing.

Key fields to record per transaction:

- functionName
- txHash
- gasUsed
- effectiveGasPrice (if applicable)
- weiCost = gasUsed \* effectiveGasPrice
- etherCost = weiCost / 1e18
- durationMs = (receipt.blockTimestamp or local clock after tx.wait()) - (before send timestamp)

A.3 Example CSV header

functionName,txHash,gasUsed,effectiveGasPrice,weiCost,etherCost,durationMs,timestamp

A.4 Running the experiment

1. Start Hardhat:

```powershell
npx hardhat node
```

2. In another terminal run the experiment script:

```powershell
node ./blockchain/scripts/experiment.js
```

3. After running, examine the output CSV/JSON. Import into Excel, Google Sheets, or use Python (pandas) for plotting.

B. Full sample GitHub Actions CI (expanded)

This CI example does the following:

- checks out repository
- sets up Node.js
- installs dependencies
- runs Hardhat node in background
- deploys contracts on ephemeral local node
- runs tests and collects gas reports
- builds the Next.js application

File: `.github/workflows/full-ci.yml`

```yaml
name: Full CI

on:
  push:
    branches: [main, master]
  pull_request:
    branches: ["*"]

jobs:
  build-and-test:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: "18"

      - name: Install root deps
        run: npm ci

      - name: Install blockchain deps
        run: |
          cd blockchain
          npm ci

      - name: Start Hardhat node
        run: npx hardhat node &

      - name: Deploy contracts to localhost
        run: |
          cd blockchain
          npx hardhat run scripts/deploy.ts --network localhost

      - name: Run Hardhat tests
        run: |
          cd blockchain
          npx hardhat test --network localhost

      - name: Build frontend
        run: npm run build

      - name: Upload test artifacts
        uses: actions/upload-artifact@v4
        with:
          name: test-artifacts
          path: |
            blockchain/test-results
            coverage
```

C. The Graph: subgraph manifest and mapping pseudocode (detailed)

C.1 Why index? Querying allCampaigns or scanning on-chain storage is expensive — off-chain indexing provides scalable queries and rich filters.

C.2 Minimal `subgraph.yaml` (conceptual)

```
specVersion: 0.0.2
description: BlockMarket subgraph
repository: https://github.com/yourorg/yourrepo
dataSources:
  - kind: ethereum/contract
    name: Campaign
    network: mainnet
    source:
      address: '0x...'
      abi: Campaign
    mapping:
      kind: ethereum/events
      apiVersion: 0.0.5
      language: wasm/assemblyscript
      entities:
        - Campaign
        - Contribution
      abis:
        - name: Campaign
          file: ./abis/Campaign.json
      eventHandlers:
        - event: CampaignCreated(indexed uint256,indexed address,string,uint256,uint256)
          handler: handleCampaignCreated
        - event: ContributionMade(indexed uint256,indexed address,uint256)
          handler: handleContributionMade
      file: ./src/mappings/campaign.ts
```

C.3 Mapping handler pseudocode (AssemblyScript-like)

```
export function handleCampaignCreated(event: CampaignCreated): void {
  let id = event.params.campaignId.toString();
  let c = new Campaign(id);
  c.owner = event.params.owner.toHexString();
  c.title = event.params.title;
  c.goalAmount = event.params.goalAmount;
  c.deadline = event.params.deadline;
  c.save();
}

export function handleContributionMade(event: ContributionMade): void {
  let campaignId = event.params.campaignId.toString();
  let campaign = Campaign.load(campaignId);
  if (campaign == null) return;
  campaign.raisedAmount = campaign.raisedAmount.plus(event.params.amount);
  campaign.contributorsCount = campaign.contributorsCount.plus(BigInt.fromI32(1));
  campaign.save();

  let id = event.transaction.hash.toHex() + '-' + event.logIndex.toString();
  let contribution = new Contribution(id);
  contribution.campaign = campaignId;
  contribution.contributor = event.params.contributor.toHexString();
  contribution.amount = event.params.amount;
  contribution.timestamp = event.block.timestamp;
  contribution.save();
}
```

D. Migration: environment-aware `src/contracts/config.ts` (suggested code)

Instead of hardcoding addresses, use environment-based map that reads `NEXT_PUBLIC_NETWORK` and a fallback. Example pattern:

```ts
const ADDRESSES_BY_NETWORK: Record<string, { CAMPAIGN: string; MARKETPLACE: string }> = {
  localhost: {
    CAMPAIGN: process.env.NEXT_PUBLIC_CAMPAIGN_ADDRESS_LOCAL || '0x...'
    MARKETPLACE: process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS_LOCAL || '0x...'
  },
  sepolia: {
    CAMPAIGN: process.env.NEXT_PUBLIC_CAMPAIGN_ADDRESS_SEPOLIA || '0x...'
    MARKETPLACE: process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS_SEPOLIA || '0x...'
  }
}

export const CONTRACT_ADDRESSES = ADDRESSES_BY_NETWORK[process.env.NEXT_PUBLIC_NETWORK || 'localhost'];
```

E. Security deep-dive: example attack scenarios and concrete remediations

E.1 Scenario: Reentrancy during withdrawFunds

- Attack: a malicious campaign owner contract implements a fallback that reenters withdrawFunds.
- Mitigation: ensure Effects before Interactions, and/or add `ReentrancyGuard` and use `call` with checks.

E.2 Scenario: Denial of service via refund loop

- Attack: a campaign with thousands of contributors causes `cancelCampaign` to revert due to gas limit.
- Mitigation: switch to pull refunds; keep `cancelCampaign` to mark inactive and set `refundsEnabled = true`.

E.3 Scenario: Platform fee misconfiguration

- Attack: platform owner key compromise leads to fee theft.
- Mitigation: multi-sig ownership for platform fee control (use Gnosis Safe or a multisig contract), or timelock for fee changes.

F. Detailed testing matrix (large)

This matrix is a checklist for QA and the report. Each row should be an individual test case executed in CI or locally.

F.1 Campaign tests (examples of cases)

- Create campaign with valid inputs (happy path)
- Create campaign with 0 goal -> expect revert
- Create campaign with 0 days -> expect revert
- Contribute 0 ETH -> revert
- Contribute after deadline -> revert
- Multiple contributors -> verify contributions mapping and array
- Withdraw before deadline without goal reached -> revert
- Withdraw after deadline with raisedAmount > 0 -> succeed
- Cancel campaign with no contributors -> succeed
- Cancel campaign with contributors -> ensure refunds recorded

F.2 Marketplace tests (examples)

- List product with 0 price -> revert
- List product with empty title/description -> revert
- Purchase product with incorrect price -> revert
- Seller buying own product -> revert
- Purchase multiple times -> ensure state transitions to Sold and further purchases revert

G. Documentation QA checklist (for reviewers)

- Verify all contract function signatures are present and examples match ABI inputs/outputs.
- Confirm environment variables in `.env.local` are documented and not checked into repo.
- Validate that sample CI runs in a fresh checkout and produces artifacts.
- Ensure test coverage is adequate and failing tests are actionable.

H. Long-form literature pointers and suggested citations

Add the following to your bibliography as starting points; expand them with page numbers and DOIs where applicable:

- Buterin, V. — Ethereum whitepaper (2014)
- Wood, G. — Ethereum Yellow Paper
- OpenZeppelin Contracts documentation and security patterns
- Research papers on blockchain crowdfunding and decentralized marketplaces (use Google Scholar queries like "blockchain crowdfunding smart contracts").

I. Glossary (extensive)

- ABI — Application Binary Interface: encoding for contract function calls.
- EOA — Externally Owned Account: an account controlled by a private key.
- SSTORE — EVM opcode for writing to storage; expensive gas.
- gasUsed — The amount of gas a transaction actually consumed.
- gasLimit — The user-provided maximum gas for a transaction.
- txReceipt — The transaction receipt object returned by `await tx.wait()`.
- reentrancy — Attack where contract calls back into itself before state is updated.

J. How to incorporate results into the final technical report

1. System design — include architecture diagrams and component responsibilities.
2. Experimental setup — include hardware specs, exact software versions, and `package.json` or lockfile versions.
3. Methods — include scripts used for gas and latency measurement (include code in appendix).
4. Results — tables of gasUsed and cost in ETH + USD (use exchange rate at time of experiment).
5. Security analysis — include threat model and mitigation adopted.
6. Discussion — practical lessons learned (e.g., push vs pull refunds, off-chain indexing importance).

---

Closing notes: the expanded material above is intended to be copyable into `documentation.md` and used directly in a technical report. If you want I can next:

- Execute the experiment script locally and append measured gas / latency tables to `documentation.md` (requires running Hardhat locally in this environment).
- Generate SVG diagrams showing component interactions and add them to `docs/` and embed in `documentation.md`.
- Produce a `report-outline.md` and `bib.bib` with BibTeX entries for the references listed above.

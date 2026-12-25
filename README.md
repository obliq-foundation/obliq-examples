# OBLIQ examples

Runnable examples of **gasless transactions on Solana**: a user with **no SOL at all** swaps
or transfers tokens, and [OBLIQ](https://docs.obliq.inc) pays the network fee.

In the first three examples the transaction is free for the user. In `wdk-transfer-usdt` the
user pays OBLIQ back in USDT.

Each directory is a self-contained program. Clone it, fill in its environment variables, and
run it against mainnet.

| Example | What it proves |
| --- | --- |
| [`swap/`](./swap) | A wallet holding only USDT swaps through Jupiter. OBLIQ pays the fee, and the rent for the output token account if the wallet has never held it. |
| [`transfer-sol/`](./transfer-sol) | A native SOL transfer where the sender pays no fee. |
| [`transfer-usdt/`](./transfer-usdt) | An SPL token transfer to someone who has never held the token — OBLIQ opens their account and pays the rent. |
| [`wdk-transfer-usdt/`](./wdk-transfer-usdt) | A USDT transfer through Tether's WDK module `@tetherto/wdk-wallet-solana-gasless`. The wallet has no SOL, and the user pays the network fee in USDT. |

## How it works

The user's wallet is **not** the fee payer. The transaction is built with OBLIQ's account in
the fee-payer slot, the user signs only their own authority, and OBLIQ co-signs and submits:

```
  build v0 tx, payerKey = OBLIQ's fee payer
        │
  user signs their slot          ← their key never leaves their machine
        │
  signAndSendTransaction(base64) ← OBLIQ co-signs the fee payer and submits
        │
  signature
```

That is the whole idea. Two JSON-RPC calls — `getConfig` to learn the fee payer, and
`signAndSendTransaction` to submit. No SDK required; the first three examples call the RPC
directly, the same way the [live demo](https://demo.obliq.inc) does.

`wdk-transfer-usdt` uses Tether's WDK module for these calls. The module also adds a USDT
payment from the user to OBLIQ's fee payer to the same transaction.

## Before you run anything

> [!WARNING]
> **These run on Solana mainnet and move real funds.** Amounts are small by default — around
> $0.10 — but they are real. Use a throwaway wallet.

You need an **OBLIQ API key**. There is no self-service signup: tenants are provisioned by a
human so that each one gets a real, funded fee payer and a policy sized to what it sponsors.

1. [Request access](https://docs.obliq.inc/guides/onboarding/request-access). We reply
   with a **tenant id**, an **API key**, and your **fee-payer address**.
2. Send a little SOL to that fee-payer address — it is what pays your users' fees. The
   [dashboard](https://dashboard.obliq.inc) has a Gas screen for this.
3. `cp .env.example .env` in whichever example you want, and fill in two values.
   `wdk-transfer-usdt` needs more settings, a different type of key, and a tenant with
   user-paid fees. See [its README](./wdk-transfer-usdt/README.md).

### The two values, and why people mix them up

| | |
| --- | --- |
| `OBLIQ_API_KEY` | Authenticates **you** to OBLIQ. Looks like `obliq_prod_<key id>_<secret>`. Issued by us. |
| `USER_WALLET_SECRET_KEY` | Signs the transaction. **Your own** wallet's base58 secret key. We never see it, and it never leaves your machine. |

They are opposites: one is a credential we gave you, the other is a key we must never have.
Neither belongs in a browser bundle or a git commit — see
[Integration architecture](https://docs.obliq.inc/guides/integrate/architecture).
The one exception is an RPC-only API key, which a wallet app can contain.

There are also two separate pots of money, which is the other common confusion:

- **Your wallet** holds the token being spent — USDT for the swap, SOL for the SOL transfer.
  In `wdk-transfer-usdt` it also holds the USDT for the fee.
- **Your tenant's fee payer** holds the SOL that pays gas. Only this one is topped up via the
  dashboard.

## Run them

Fill in `.env` once at this level, then each example is its own package — so you `cd` into it
and install it separately.

**Swap** — USDT to SOL through Jupiter. It has a read-only dry run:

```bash
cd swap
npm install
npm run quote     # read-only: prints a live quote, sends nothing
npm start         # the real thing — spends AMOUNT_USDT
```

**Send SOL** — a native transfer where the sender pays no fee:

```bash
cd transfer-sol
npm install
npm start         # sends AMOUNT_SOL (0.001 by default)
```

**Send USDT** — an SPL transfer that opens the recipient's account if they have never held it:

```bash
cd transfer-usdt
npm install
npm start
```

> `transfer-usdt` needs the mint spelled out on mainnet — it will stop and tell you if you
> forget. Add to your `.env`:
> `USDT_MINT=Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB`

**Send USDT with Tether's WDK** — the user pays the network fee in USDT:

```bash
cd wdk-transfer-usdt
npm install
npm run quote     # read-only: prints the balance and the fee, sends nothing
npm start         # sends AMOUNT_USDT to RECIPIENT, and pays the fee in USDT
```

USDT is only the sample token. OBLIQ sponsors any SPL token. These examples assume a 6-decimal token on the classic Token program, like USDT. To use a different token, set the mint (`USDT_MINT` or `INPUT_MINT`) and change the decimals constant in `index.ts`.

Each prints a signature. Open it in an explorer and check the sending wallet's SOL balance:
it will not have moved.

## What OBLIQ actually pays

Measured on mainnet, read back from confirmed transactions (lower is better). In
`wdk-transfer-usdt` the user pays these costs back in USDT.

| | |
| --- | --- |
| Simple transfer | ~85,000 lamports |
| Swap | ~200,000–750,000 lamports, depending on route length |
| Opening an SPL token account | ~1,855,569 lamports of rent, unrecoverable |
| Opening a Token-2022 account | ~1,994,895 lamports — larger, because extensions make the account bigger |

Rent parameters change; read them from the chain with `getMinimumBalanceForRentExemption`
rather than hardcoding a constant.

## Documentation

- [Quickstart](https://docs.obliq.inc/guides/quickstart)
- [Sponsor a token transfer](https://docs.obliq.inc/guides/integrate/sponsor-a-transfer)
- [Sponsor a swap](https://docs.obliq.inc/guides/integrate/sponsor-a-swap)
- [JSON-RPC reference](https://docs.obliq.inc/api-reference/json-rpc/overview)
- [Errors](https://docs.obliq.inc/guides/integrate/errors)

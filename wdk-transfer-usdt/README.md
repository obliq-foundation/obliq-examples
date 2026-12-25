# Example: USDT Transfer with Tether WDK, Fee Paid in USDT

Send USDT on Solana from a wallet that has **0 SOL**. The user pays the network fee **in USDT**.

The example uses Tether's own module,
[`@tetherto/wdk-wallet-solana-gasless`](https://www.npmjs.com/package/@tetherto/wdk-wallet-solana-gasless),
with OBLIQ as its paymaster. All calls go through the module. There is no OBLIQ SDK and no
direct call to the OBLIQ API.

## How it works

1. The module builds the USDT transfer, with the OBLIQ fee payer as the transaction fee payer.
2. OBLIQ quotes the fee in USDT.
3. The module adds a USDT payment to the OBLIQ fee payer to the same transaction.
4. The user signs. The private key stays on your machine.
5. OBLIQ checks the payment, signs as the fee payer, and sends the transaction.

The transfer and the fee payment are in one transaction. If one fails, the other does not occur.

The only OBLIQ-specific part is the module configuration:

```ts
const account = WalletAccountSolanaGasless.fromPrivateKey(privateKey, {
  provider: SOLANA_RPC_URL,
  paymasterUrl: { rpcUrl: OBLIQ_RPC_URL, apiKey: OBLIQ_API_KEY },
  paymasterAddress: OBLIQ_FEE_PAYER,
  paymasterToken: { address: USDT_MINT },
  transferMaxFee: 1_000_000n, // 1 USDT
});
```

## What this costs you

This example runs on **Solana mainnet and moves real funds**. The wallet pays:

- `AMOUNT_USDT` to the recipient.
- The fee, in USDT, to OBLIQ.

**A new recipient costs more.** If the recipient has no USDT token account, the transaction
creates it. The fee then includes the rent for that account, converted to USDT. The rent was about
0.00075 SOL in December 2026, and the network can change it.
A transfer to a recipient that has a USDT token account does not include rent. Run
`npm run quote` to see the fee before you send.

## Before you run it

You need Node 20.19 or later and an OBLIQ tenant. See
[Request access](https://docs.obliq.inc/guides/onboarding/request-access).

Make sure that the tenant is ready:

- **User-paid fees are on.** The tenant config must have the USDT mint in `fee_tokens`. To set
  it, send `{"fee_tokens": ["<USDT mint>"]}` to `POST /v1/tenants/{id}/config` with your full
  tenant key. Without this setting, the example does not work.
- **The fee payer has SOL.** It pays the network fee and the rent before the user pays it back.
- **The fee payer has a USDT token account.** It receives the fee payments. To create
  the account, send a small amount of USDT to the fee-payer address.

> [!IMPORTANT]
> `OBLIQ_API_KEY` must be an **RPC-only key**. A wallet app gives its key to each user, so
> anyone can read it. An RPC-only key works on `/rpc` only. It cannot change the tenant or
> withdraw funds. Do not put a full tenant key in a wallet app.
>
> To create an RPC-only key, send `{"rpc_only": true}` to `POST /v1/tenants/{id}/keys` with your
> full tenant key.

## Run it

Create `.env` in this directory, or one level up to share it with the other examples. If both
files exist, the values in this directory win.

The other examples need a tenant that pays the fees for its users. If you also run them, use a
different tenant here, and put its settings in the `.env` of this directory.

```bash
OBLIQ_API_KEY=
OBLIQ_FEE_PAYER=
USER_WALLET_SECRET_KEY=
RECIPIENT=
```

Then run:

```bash
npm install
npm run quote     # shows the balance and the fee, signs nothing
npm start         # sends AMOUNT_USDT to RECIPIENT
```

### Settings

| Variable | Default | Notes |
|----------|---------|-------|
| `OBLIQ_API_KEY` | _(required)_ | The RPC-only key of your tenant |
| `OBLIQ_FEE_PAYER` | _(required)_ | The fee-payer address of your tenant. Read it from the [dashboard](https://dashboard.obliq.inc), or from the `getConfig` method |
| `USER_WALLET_SECRET_KEY` | _(required)_ | The secret key of **your own** wallet, in base58 or as a JSON array. Use a throwaway wallet |
| `RECIPIENT` | _(required)_ | The wallet address that receives the USDT. Do not use a token-account address |
| `AMOUNT_USDT` | `1.0` | At most 6 decimals. Shared with the `swap` and `transfer-usdt` examples |
| `MAX_FEE_USDT` | `1.0` | The highest fee that you accept. The module does not sign a transfer with a higher fee |
| `USDT_MINT` | `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB` | The mint to send, and to pay the fee in. The mint must have 6 decimals and use the classic Token program |
| `SOLANA_RPC_URL` | `https://api.mainnet-beta.solana.com` | |
| `OBLIQ_RPC_URL` | `https://mainnet.obliq.inc/rpc` | |

To read the fee payer from `getConfig`:

```bash
curl -s https://mainnet.obliq.inc/rpc \
  -H "content-type: application/json" \
  -H "authorization: Bearer $OBLIQ_API_KEY" \
  -d '{"jsonrpc":"2.0","id":1,"method":"getConfig","params":{}}'
```

The address is in `result.fee_payer`.

### Expected output

```
Wallet:    <your wallet address>
Balance:   <before> USDT, 0.000000000 SOL
Amount:    1.000000 USDT to <recipient>
Fee quote: <fee> USDT (limit 1.000000)

Sent:      <transaction hash>
Explorer:  https://explorer.solana.com/tx/<transaction hash>
Confirmed. Fee paid: <fee> USDT
Balance:   <before - 1 - fee> USDT, 0.000000000 SOL
```

The SOL balance is 0 before and after the transfer.

## When it stops

The example stops before it signs if:

- a required setting is missing,
- the amount is not valid,
- the USDT balance is lower than the amount plus the fee,
- the fee is higher than `MAX_FEE_USDT`.

If it stops with a different error after the `Fee quote` line, check the wallet in an explorer before you
run it again. The transfer can be on chain already, and a second run sends the USDT again.

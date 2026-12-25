/**
 * USDT transfer through Tether's WDK. The wallet needs no SOL: the OBLIQ
 * paymaster pays the network fee in SOL, and the user pays OBLIQ in USDT.
 *
 * All calls go through `@tetherto/wdk-wallet-solana-gasless`.
 *
 * Usage:
 *   npm run quote   # shows the balance and the fee, signs nothing
 *   npm start       # sends AMOUNT_USDT to RECIPIENT
 */
import { WalletAccountSolanaGasless } from "@tetherto/wdk-wallet-solana-gasless";
import dotenv from "dotenv";

// A `.env` in this directory wins. The `.env` one level up fills in the rest.
dotenv.config({ path: [".env", "../.env"], quiet: true });

const DECIMALS = 6;

function env(name: string, fallback?: string): string {
  const value = process.env[name]?.trim() || fallback;
  if (!value) throw new Error(`${name} is missing. Set it in .env.`);
  return value;
}

/** Converts a decimal string to base units. It uses no floating point, so the result is exact. */
function toBaseUnits(name: string, value: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec(value);
  const units = match ? BigInt(match[1] + (match[2] ?? "").padEnd(DECIMALS, "0")) : 0n;
  if (units === 0n) {
    throw new Error(`${name}="${value}" is not valid. Use a positive number with at most ${DECIMALS} decimals, for example 1.5.`);
  }
  return units;
}

function format(units: bigint, decimals = DECIMALS): string {
  const digits = units.toString().padStart(decimals + 1, "0");
  return `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
}

async function main() {
  const command = process.argv[2];
  if (command !== "quote" && command !== "transfer") throw new Error("Use `npm run quote` or `npm start`.");

  // Read all settings first. A missing setting stops the program before any network call.
  const secretKey = env("USER_WALLET_SECRET_KEY"); // base58, or a JSON array of bytes
  const token = env("USDT_MINT", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB");
  const recipient = env("RECIPIENT");
  const amount = toBaseUnits("AMOUNT_USDT", env("AMOUNT_USDT", "1.0"));
  const maxFee = toBaseUnits("MAX_FEE_USDT", env("MAX_FEE_USDT", "1.0"));

  const account = WalletAccountSolanaGasless.fromPrivateKey(
    secretKey.startsWith("[") ? Uint8Array.from(JSON.parse(secretKey)) : secretKey,
    {
      provider: env("SOLANA_RPC_URL", "https://api.mainnet-beta.solana.com"),
      paymasterUrl: {
        rpcUrl: env("OBLIQ_RPC_URL", "https://mainnet.obliq.inc/rpc"),
        apiKey: env("OBLIQ_API_KEY"),
      },
      paymasterAddress: env("OBLIQ_FEE_PAYER"),
      paymasterToken: { address: token },
      transferMaxFee: maxFee, // `transfer` refuses to sign when the fee is higher
    },
  );

  try {
    const balance = await account.getTokenBalance(token);
    console.log("Wallet:   ", await account.getAddress());
    console.log("Balance:  ", format(balance), "USDT,", format(await account.getBalance(), 9), "SOL");
    console.log("Amount:   ", format(amount), "USDT to", recipient);

    if (balance < amount) throw new Error("The USDT balance is lower than the amount.");
    const quote = await account.quoteTransfer({ token, recipient, amount });
    console.log("Fee quote:", format(quote.fee), `USDT (limit ${format(maxFee)})`);
    if (command === "quote") return;

    if (balance < amount + quote.fee) {
      throw new Error(`The USDT balance is too low. The transfer needs ${format(amount + quote.fee)} USDT (amount + fee).`);
    }

    // The module gets a new quote, adds the USDT fee payment to the transaction,
    // signs it, and sends it to OBLIQ.
    const { hash, fee } = await account.transfer({ token, recipient, amount });
    console.log("\nSent:     ", hash);
    console.log("Explorer: ", `https://explorer.solana.com/tx/${hash}`);

    const receipt = await account.waitForTransaction(hash);
    if (!receipt.success) throw new Error("The transaction failed on chain. The transfer did not occur.");
    console.log("Confirmed. Fee paid:", format(fee), "USDT");
    console.log("Balance:  ", format(await account.getTokenBalance(token)), "USDT,", format(await account.getBalance(), 9), "SOL");
  } finally {
    account.dispose(); // erases the private key from memory
  }
}

main().catch((error) => {
  console.error("\nError:", error.message ?? error);
  process.exit(1);
});

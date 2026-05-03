"use client";

import { useState } from "react";
import { lamports as sol } from "@solana/kit";
import { toast } from "sonner";
import { useWallet } from "./lib/wallet/context";
import { useBalance } from "./lib/hooks/use-balance";
import { lamportsToSolString } from "./lib/lamports";
import { useSolanaClient } from "./lib/solana-client-context";
import { ellipsify } from "./lib/explorer";
import { useCluster } from "./components/cluster-context";
import { ClusterSelect } from "./components/cluster-select";
import { WalletButton } from "./components/wallet-button";
import { Lobby } from "./components/lobby";

export default function Home() {
  const { wallet, status } = useWallet();
  const { getExplorerUrl } = useCluster();
  const client = useSolanaClient();

  const address = wallet?.account.address;
  const balance = useBalance(address);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAirdrop = async () => {
    if (!address) return;
    try {
      toast.info("Requesting airdrop...");
      const sig = await client.airdrop(address, sol(1_000_000_000n));
      toast.success("Airdrop received!", {
        description: sig ? (
          <a
            href={getExplorerUrl(`/tx/${sig}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            View transaction
          </a>
        ) : undefined,
      });
    } catch (err) {
      console.error("Airdrop failed:", err);
      const msg = err instanceof Error ? err.message : String(err);
      const isRateLimited =
        msg.includes("429") || msg.includes("Internal JSON-RPC error");
      toast.error(
        isRateLimited
          ? "Devnet faucet rate-limited. Use the web faucet instead."
          : "Airdrop failed. Try again later.",
        isRateLimited
          ? {
              description: (
                <a
                  href="https://faucet.solana.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  Open faucet.solana.com
                </a>
              ),
            }
          : undefined
      );
    }
  };

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-app-gradient opacity-25" />
      <div className="relative z-10">
        <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <span className="text-sm font-semibold tracking-wide text-foreground/80">
            Decentralized Tic Tac Toe
          </span>
          <div className="flex items-center gap-3">
            <ClusterSelect />
            <WalletButton />
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-6 pb-24">
          <section className="pt-4 pb-10">
            <h1 className="bg-gradient-to-r from-wisteria-blue via-powder-blue to-celadon bg-clip-text text-5xl font-black leading-tight tracking-tight text-transparent md:text-7xl">
              Tic Tac Toe
              <br />
              On Solana
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-sky-blue/70">
              Two wallets, one PDA, three-in-a-row. Every move is a devnet
              transaction. Pick an opponent, share the game address, and play.
            </p>
          </section>

          {status === "connected" && address && (
            <section className="mb-8 rounded-2xl border border-tropical-teal/40 bg-dark-teal/60 px-5 py-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-sky-blue">
                    Your devnet balance
                  </span>
                  <button
                    onClick={handleCopy}
                    className="flex cursor-pointer items-center gap-1.5 font-mono text-xs text-sky-blue/70 transition hover:text-electric-aqua"
                  >
                    {ellipsify(address, 4)}
                    {copied ? " · copied" : ""}
                  </button>
                </div>
                <button
                  onClick={handleAirdrop}
                  className="rounded-lg border border-sky-blue/60 px-3 py-1.5 text-xs font-medium text-sky-blue transition hover:bg-sky-blue/10"
                >
                  Request airdrop
                </button>
              </div>
              <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-sky-blue">
                {balance.lamports != null
                  ? lamportsToSolString(balance.lamports)
                  : "—"}
                <span className="ml-1.5 text-base font-normal text-sky-blue/60">
                  SOL
                </span>
              </p>
            </section>
          )}

          <Lobby />

          <footer className="mt-12 flex flex-wrap gap-4 text-xs text-sky-blue/50">
            <a
              href="https://explorer.solana.com/address/CVXwW52wHhVqQ5whZVfmgu28bcsGgYtmKf5KwPHSTfZb?cluster=devnet"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-4 hover:underline"
            >
              View program on explorer
            </a>
            <a
              href="https://faucet.solana.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-4 hover:underline"
            >
              Devnet faucet
            </a>
          </footer>
        </main>
      </div>
    </div>
  );
}

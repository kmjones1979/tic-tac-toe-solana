"use client";

import { use } from "react";
import Link from "next/link";
import { type Address, address as toAddress } from "@solana/kit";
import { GameBoard } from "../../components/game-board";
import { ClusterSelect } from "../../components/cluster-select";
import { WalletButton } from "../../components/wallet-button";

type Params = { pda: string };

export default function GamePage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { pda } = use(params);

  let gameAddress: Address | null = null;
  try {
    gameAddress = toAddress(pda);
  } catch {
    gameAddress = null;
  }

  return (
    <div className="relative min-h-screen bg-ink-black text-sky-blue">
      <div className="pointer-events-none absolute inset-0 bg-app-gradient opacity-10" />
      <div className="relative z-10">
        <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
          <Link
            href="/"
            className="text-sm font-semibold tracking-wide text-sky-blue/80 transition hover:text-electric-aqua"
          >
            ← Lobby
          </Link>
          <div className="flex items-center gap-3">
            <ClusterSelect />
            <WalletButton />
          </div>
        </header>

        <main className="mx-auto max-w-3xl px-6 pb-24">
          {gameAddress ? (
            <GameBoard gameAddress={gameAddress} />
          ) : (
            <div className="rounded-2xl border border-tropical-teal/40 bg-dark-teal/60 p-6 text-sky-blue">
              Invalid game address.
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

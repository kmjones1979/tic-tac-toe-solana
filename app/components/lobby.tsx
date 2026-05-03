"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { type Address, address as toAddress } from "@solana/kit";
import { toast } from "sonner";
import { useWallet } from "../lib/wallet/context";
import { useTicTacToe } from "../lib/hooks/use-tic-tac-toe";
import { useMyGames, type GameSummary } from "../lib/hooks/use-my-games";
import { findGamePda, isGameState } from "../generated/tic_tac_toe";
import { useCluster } from "./cluster-context";
import { ellipsify } from "../lib/explorer";
import { parseTransactionError } from "../lib/errors";

export function Lobby() {
  const { signer, status, wallet } = useWallet();
  const { setupGame, isSending } = useTicTacToe();
  const router = useRouter();
  const { getExplorerUrl } = useCluster();

  const me = wallet?.account.address as Address | undefined;
  const myGames = useMyGames(me);

  const [opponent, setOpponent] = useState("");
  const [openAddress, setOpenAddress] = useState("");

  const handleCreate = async () => {
    if (!signer || !me) {
      toast.error("Connect your wallet first.");
      return;
    }
    let playerTwo: Address;
    try {
      playerTwo = toAddress(opponent.trim());
    } catch {
      toast.error("Invalid opponent address.");
      return;
    }
    if (playerTwo === me) {
      toast.error("Pick an opponent that isn't you.");
      return;
    }

    const gameId = BigInt(Math.floor(Date.now() / 1000));
    try {
      const sig = await setupGame({ signer, gameId, playerTwo });
      const [pda] = await findGamePda({ playerOne: me, gameId });
      toast.success("Game created!", {
        description: (
          <a
            href={getExplorerUrl(`/tx/${sig}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            View transaction
          </a>
        ),
      });
      void myGames.mutate();
      router.push(`/game/${pda}`);
    } catch (err) {
      console.error("setupGame failed:", err);
      toast.error(parseTransactionError(err));
    }
  };

  const handleOpen = () => {
    let pda: Address;
    try {
      pda = toAddress(openAddress.trim());
    } catch {
      toast.error("Invalid game address.");
      return;
    }
    router.push(`/game/${pda}`);
  };

  const isConnected = status === "connected";

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-tropical-teal/40 bg-dark-teal/60 p-6 shadow-[0_24px_60px_-36px_rgba(122,156,198,0.45)]">
        <h2 className="text-lg font-semibold text-sky-blue">New game</h2>
        <p className="mt-1 text-sm text-sky-blue/70">
          Paste your opponent&apos;s wallet address and start a new on-chain
          tic-tac-toe game. You play X, they play O.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            placeholder="Opponent wallet address"
            value={opponent}
            onChange={(e) => setOpponent(e.target.value)}
            disabled={!isConnected || isSending}
            className="flex-1 rounded-lg border border-tropical-teal/40 bg-ink-black/80 px-4 py-2.5 font-mono text-sm text-sky-blue outline-none placeholder:text-sky-blue/40 focus:border-electric-aqua focus:ring-2 focus:ring-electric-aqua/40 disabled:opacity-50"
          />
          <button
            onClick={handleCreate}
            disabled={!isConnected || isSending || !opponent.trim()}
            className="rounded-lg bg-tropical-teal px-5 py-2.5 text-sm font-semibold text-lime-cream transition hover:bg-electric-aqua hover:shadow-aqua-glow disabled:opacity-40 disabled:hover:bg-tropical-teal disabled:hover:shadow-none"
          >
            {isSending ? "Creating..." : "Create game"}
          </button>
        </div>
        {!isConnected && (
          <p className="mt-3 text-xs text-sky-blue/60">
            Connect a wallet to create a game.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-tropical-teal/40 bg-dark-teal/60 p-6">
        <h2 className="text-lg font-semibold text-sky-blue">Open a game</h2>
        <p className="mt-1 text-sm text-sky-blue/70">
          Paste a game account address to jump into a game someone else created.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            placeholder="Game account address"
            value={openAddress}
            onChange={(e) => setOpenAddress(e.target.value)}
            className="flex-1 rounded-lg border border-tropical-teal/40 bg-ink-black/80 px-4 py-2.5 font-mono text-sm text-sky-blue outline-none placeholder:text-sky-blue/40 focus:border-electric-aqua focus:ring-2 focus:ring-electric-aqua/40"
          />
          <button
            onClick={handleOpen}
            disabled={!openAddress.trim()}
            className="rounded-lg border border-sky-blue/60 bg-transparent px-5 py-2.5 text-sm font-semibold text-sky-blue transition hover:bg-sky-blue/10 disabled:opacity-40"
          >
            Open
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-tropical-teal/40 bg-dark-teal/60 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-sky-blue">Your games</h2>
          <button
            onClick={() => myGames.mutate()}
            disabled={myGames.isLoading}
            className="text-xs text-sky-blue/70 underline-offset-4 hover:underline disabled:opacity-40"
          >
            {myGames.isLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
        {!isConnected && (
          <p className="mt-3 text-sm text-sky-blue/60">
            Connect a wallet to see games you started.
          </p>
        )}
        {isConnected &&
          (myGames.data?.length ?? 0) === 0 &&
          !myGames.isLoading && (
            <p className="mt-3 text-sm text-sky-blue/60">
              No games yet. Create one above.
            </p>
          )}
        <ul className="mt-4 space-y-2">
          {myGames.data?.map((g: GameSummary) => {
            const stateLabel = isGameState("Won", g.game.state)
              ? "Won"
              : isGameState("Tie", g.game.state)
                ? "Tie"
                : "Active";
            return (
              <li key={g.address}>
                <button
                  onClick={() => router.push(`/game/${g.address}`)}
                  className="flex w-full items-center justify-between rounded-xl border border-tropical-teal/40 bg-ink-black/60 px-4 py-3 text-left transition hover:border-electric-aqua hover:bg-dark-teal/80"
                >
                  <span className="font-mono text-xs text-sky-blue">
                    {ellipsify(g.address, 6)}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="text-xs text-sky-blue/70">
                      vs {ellipsify(g.game.players[1], 4)}
                    </span>
                    <span className="text-xs text-sky-blue/70">
                      turn {g.game.turn}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        stateLabel === "Active"
                          ? "bg-electric-aqua/20 text-electric-aqua"
                          : "bg-sky-blue/20 text-sky-blue"
                      }`}
                    >
                      {stateLabel}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

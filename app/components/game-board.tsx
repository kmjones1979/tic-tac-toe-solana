"use client";

import { useState, useMemo } from "react";
import type { Address } from "@solana/kit";
import { toast } from "sonner";
import { useGame } from "../lib/hooks/use-game";
import { useTicTacToe } from "../lib/hooks/use-tic-tac-toe";
import { useWallet } from "../lib/wallet/context";
import { useCluster } from "./cluster-context";
import { isGameState, type Game } from "../generated/tic_tac_toe";
import { ellipsify } from "../lib/explorer";
import { parseTransactionError } from "../lib/errors";

type Props = { gameAddress: Address };

const MARK_LABEL: Record<number, string> = { 0: "", 1: "X", 2: "O" };

export function GameBoard({ gameAddress }: Props) {
  const { account, isLoading, error } = useGame(gameAddress);
  const { play, closeGame, isSending } = useTicTacToe();
  const { wallet, signer } = useWallet();
  const { getExplorerUrl } = useCluster();
  const [pendingMove, setPendingMove] = useState<string | null>(null);

  const me = wallet?.account.address as Address | undefined;
  const game: Game | undefined = account?.exists ? account.data : undefined;

  const status = useMemo(() => derivedStatus(game, me), [game, me]);

  if (isLoading && !game) {
    return (
      <div className="rounded-2xl border border-tropical-teal/40 bg-dark-teal/40 p-6 text-sky-blue">
        Loading game...
      </div>
    );
  }
  if (error || !game) {
    return (
      <div className="rounded-2xl border border-tropical-teal/40 bg-dark-teal/40 p-6 text-sky-blue">
        Game not found at{" "}
        <span className="font-mono text-xs">{ellipsify(gameAddress, 6)}</span>.
      </div>
    );
  }

  const handleClick = async (row: number, col: number) => {
    if (!signer || !me) {
      toast.error("Connect your wallet to play.");
      return;
    }
    if (status.kind !== "your-turn") {
      toast.error(status.message);
      return;
    }
    const board = boardToMatrix(game.board);
    if (board[row][col] !== 0) return;

    const moveKey = `${row},${col}`;
    setPendingMove(moveKey);
    try {
      const sig = await play({ signer, game: gameAddress, row, col });
      toast.success("Move confirmed!", {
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
    } catch (err) {
      console.error("play failed:", err);
      toast.error(parseTransactionError(err));
    } finally {
      setPendingMove(null);
    }
  };

  const handleClose = async () => {
    if (!signer) return;
    try {
      const sig = await closeGame({ signer, game: gameAddress });
      toast.success("Game closed. Rent reclaimed.", {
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
    } catch (err) {
      console.error("close failed:", err);
      toast.error(parseTransactionError(err));
    }
  };

  const board = boardToMatrix(game.board);
  const finished = !isGameState("Active", game.state);

  return (
    <section className="space-y-6">
      <header className="rounded-2xl border border-tropical-teal/40 bg-dark-teal/60 p-5 shadow-aqua-glow/0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-sky-blue/70">
              Game
            </p>
            <p className="font-mono text-sm text-sky-blue">
              {ellipsify(gameAddress, 6)}
            </p>
          </div>
          <p
            className={`text-base font-semibold ${
              status.kind === "your-turn" || status.kind === "won-you"
                ? "text-electric-aqua"
                : "text-sky-blue"
            }`}
          >
            {status.message}
          </p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
          <PlayerLine
            label="X (player 1)"
            address={game.players[0]}
            isMe={me === game.players[0]}
          />
          <PlayerLine
            label="O (player 2)"
            address={game.players[1]}
            isMe={me === game.players[1]}
          />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-md grid-cols-3 gap-2 rounded-2xl border border-tropical-teal/60 bg-dark-teal p-3">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const isYourTurn = status.kind === "your-turn";
            const empty = cell === 0;
            const canClick = empty && isYourTurn && !isSending;
            const moveKey = `${r},${c}`;
            const isPending = pendingMove === moveKey;
            return (
              <button
                key={moveKey}
                onClick={() => handleClick(r, c)}
                disabled={!canClick}
                className={`flex aspect-square items-center justify-center rounded-xl border transition ${
                  cell === 0
                    ? canClick
                      ? "border-tropical-teal/40 bg-ink-black hover:bg-dark-teal hover:ring-2 hover:ring-electric-aqua cursor-pointer"
                      : "border-tropical-teal/30 bg-ink-black"
                    : "border-tropical-teal/40 bg-ink-black"
                } min-h-[96px] text-6xl font-black ${
                  cell === 1
                    ? "text-wisteria-blue drop-shadow-[0_0_12px_rgba(122,156,198,0.65)]"
                    : cell === 2
                      ? "text-powder-blue drop-shadow-[0_0_12px_rgba(159,187,204,0.75)]"
                      : ""
                } ${isPending ? "animate-pulse" : ""}`}
                aria-label={`tile ${r},${c}`}
              >
                {MARK_LABEL[cell] ?? ""}
              </button>
            );
          })
        )}
      </div>

      {finished && (
        <button
          onClick={handleClose}
          disabled={isSending}
          className="w-full rounded-lg border border-sky-blue/60 bg-transparent px-4 py-3 text-sm font-medium text-sky-blue transition hover:bg-sky-blue/10 disabled:opacity-50"
        >
          {isSending ? "Closing..." : "Close game and reclaim rent"}
        </button>
      )}
    </section>
  );
}

function PlayerLine({
  label,
  address,
  isMe,
}: {
  label: string;
  address: Address;
  isMe: boolean;
}) {
  return (
    <p
      className={`flex items-center justify-between rounded-lg border border-tropical-teal/30 bg-ink-black/60 px-3 py-2 ${
        isMe ? "ring-1 ring-electric-aqua/60" : ""
      }`}
    >
      <span className="text-sky-blue/80">{label}</span>
      <span className="font-mono text-sky-blue">
        {ellipsify(address, 4)}
        {isMe ? " · you" : ""}
      </span>
    </p>
  );
}

function boardToMatrix(
  rows: ReadonlyArray<Uint8Array | ArrayLike<number>>
): number[][] {
  return rows.map((row) => {
    const arr = Array.from(row as ArrayLike<number>);
    return [arr[0] ?? 0, arr[1] ?? 0, arr[2] ?? 0];
  });
}

type Status =
  | { kind: "not-connected"; message: string }
  | { kind: "spectator"; message: string }
  | { kind: "your-turn"; message: string }
  | { kind: "their-turn"; message: string }
  | { kind: "won-you"; message: string }
  | { kind: "won-them"; message: string }
  | { kind: "tie"; message: string };

function derivedStatus(
  game: Game | undefined,
  me: Address | undefined
): Status {
  if (!game) return { kind: "not-connected", message: "Loading..." };

  if (isGameState("Won", game.state)) {
    if (!me)
      return {
        kind: "won-them",
        message: `Game over — ${shortAddr(game.state.winner)} wins`,
      };
    if (me === game.state.winner) {
      return { kind: "won-you", message: "You won! 🎉" };
    }
    return {
      kind: "won-them",
      message: `${shortAddr(game.state.winner)} wins`,
    };
  }
  if (isGameState("Tie", game.state)) {
    return { kind: "tie", message: "Tie game" };
  }

  const turnIdx = game.turn % 2;
  const activePlayer = game.players[turnIdx];

  if (!me) {
    return {
      kind: "spectator",
      message: `${shortAddr(activePlayer)} to move (${turnIdx === 0 ? "X" : "O"})`,
    };
  }

  if (me === activePlayer) {
    return {
      kind: "your-turn",
      message: `Your turn — play ${turnIdx === 0 ? "X" : "O"}`,
    };
  }

  if (me === game.players[0] || me === game.players[1]) {
    return {
      kind: "their-turn",
      message: `Waiting for ${shortAddr(activePlayer)} to play ${turnIdx === 0 ? "X" : "O"}`,
    };
  }

  return {
    kind: "spectator",
    message: `${shortAddr(activePlayer)} to move (${turnIdx === 0 ? "X" : "O"})`,
  };
}

function shortAddr(a: Address) {
  return `${a.slice(0, 4)}...${a.slice(-4)}`;
}

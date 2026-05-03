"use client";

import { useCallback } from "react";
import type { Address, TransactionSigner } from "@solana/kit";
import { useSendTransaction } from "./use-send-transaction";
import {
  getSetupGameInstructionAsync,
  getPlayInstruction,
  getCloseGameInstruction,
} from "../../generated/tic_tac_toe";

export function useTicTacToe() {
  const { send, isSending } = useSendTransaction();

  const setupGame = useCallback(
    async (args: {
      signer: TransactionSigner;
      gameId: bigint;
      playerTwo: Address;
    }) => {
      const ix = await getSetupGameInstructionAsync({
        playerOne: args.signer,
        gameId: args.gameId,
        playerTwo: args.playerTwo,
      });
      return await send({ instructions: [ix] });
    },
    [send],
  );

  const play = useCallback(
    async (args: {
      signer: TransactionSigner;
      game: Address;
      row: number;
      col: number;
    }) => {
      const ix = getPlayInstruction({
        player: args.signer,
        game: args.game,
        row: args.row,
        col: args.col,
      });
      return await send({ instructions: [ix] });
    },
    [send],
  );

  const closeGame = useCallback(
    async (args: { signer: TransactionSigner; game: Address }) => {
      const ix = getCloseGameInstruction({
        player: args.signer,
        game: args.game,
      });
      return await send({ instructions: [ix] });
    },
    [send],
  );

  return { setupGame, play, closeGame, isSending };
}

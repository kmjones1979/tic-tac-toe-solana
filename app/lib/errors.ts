import {
  isSolanaError,
  SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM,
} from "@solana/kit";
import {
  getTicTacToeErrorMessage,
  TIC_TAC_TOE_ERROR__GAME_ALREADY_OVER,
  TIC_TAC_TOE_ERROR__NOT_PLAYERS_TURN,
  TIC_TAC_TOE_ERROR__TILE_OUT_OF_BOUNDS,
  TIC_TAC_TOE_ERROR__TILE_ALREADY_SET,
  TIC_TAC_TOE_ERROR__GAME_STILL_ACTIVE,
  TIC_TAC_TOE_ERROR__NOT_A_PLAYER,
  type TicTacToeError,
} from "../generated/tic_tac_toe";

const ERROR_CODES: Record<number, TicTacToeError> = {
  [TIC_TAC_TOE_ERROR__GAME_ALREADY_OVER]: TIC_TAC_TOE_ERROR__GAME_ALREADY_OVER,
  [TIC_TAC_TOE_ERROR__NOT_PLAYERS_TURN]: TIC_TAC_TOE_ERROR__NOT_PLAYERS_TURN,
  [TIC_TAC_TOE_ERROR__TILE_OUT_OF_BOUNDS]:
    TIC_TAC_TOE_ERROR__TILE_OUT_OF_BOUNDS,
  [TIC_TAC_TOE_ERROR__TILE_ALREADY_SET]: TIC_TAC_TOE_ERROR__TILE_ALREADY_SET,
  [TIC_TAC_TOE_ERROR__GAME_STILL_ACTIVE]: TIC_TAC_TOE_ERROR__GAME_STILL_ACTIVE,
  [TIC_TAC_TOE_ERROR__NOT_A_PLAYER]: TIC_TAC_TOE_ERROR__NOT_A_PLAYER,
};

export function parseTransactionError(err: unknown): string {
  if (err instanceof Error && err.message.includes("User rejected")) {
    return "Transaction was rejected by the wallet.";
  }

  if (
    isSolanaError(err, SOLANA_ERROR__INSTRUCTION_ERROR__CUSTOM) &&
    typeof err.context?.code === "number"
  ) {
    const known = ERROR_CODES[err.context.code];
    if (known !== undefined) {
      return getTicTacToeErrorMessage(known);
    }
  }

  const message = getDeepestMessage(err);
  return message.length > 200 ? `${message.slice(0, 200)}...` : message;
}

function getDeepestMessage(err: unknown): string {
  let deepest = err instanceof Error ? err.message : String(err);
  let current: unknown = err;

  while (current instanceof Error && current.cause) {
    current = current.cause;
    if (current instanceof Error) {
      deepest = current.message;
    }
  }

  return deepest;
}

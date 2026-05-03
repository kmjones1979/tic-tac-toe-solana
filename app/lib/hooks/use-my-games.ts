"use client";

import useSWR from "swr";
import {
  type Address,
  type Base58EncodedBytes,
  getBase58Decoder,
  getBase64Encoder,
} from "@solana/kit";
import { useSolanaClient } from "../solana-client-context";
import {
  GAME_DISCRIMINATOR,
  TIC_TAC_TOE_PROGRAM_ADDRESS,
  getGameDecoder,
  type Game,
} from "../../generated/tic_tac_toe";
import { getAddressEncoder } from "@solana/kit";

export type GameSummary = {
  address: Address;
  game: Game;
};

export function useMyGames(player?: Address) {
  const client = useSolanaClient();

  return useSWR(
    player ? (["my-games", player] as const) : null,
    async ([, p]) => {
      const base58 = getBase58Decoder();
      const discriminatorBase58 = base58.decode(
        GAME_DISCRIMINATOR,
      ) as Base58EncodedBytes;
      const playerBytes = getAddressEncoder().encode(p);
      const playerBase58 = base58.decode(playerBytes) as Base58EncodedBytes;

      const accounts = await client.rpc
        .getProgramAccounts(TIC_TAC_TOE_PROGRAM_ADDRESS, {
          encoding: "base64",
          filters: [
            { memcmp: { offset: 0n, bytes: discriminatorBase58, encoding: "base58" } },
            { memcmp: { offset: 8n, bytes: playerBase58, encoding: "base58" } },
          ],
        })
        .send();

      const decoder = getGameDecoder();
      const base64 = getBase64Encoder();
      return accounts.map((a) => {
        const dataB64 = a.account.data[0];
        const bytes = base64.encode(dataB64);
        return {
          address: a.pubkey,
          game: decoder.decode(bytes),
        } satisfies GameSummary;
      });
    },
    { refreshInterval: 30_000, revalidateOnFocus: true },
  );
}

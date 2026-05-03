"use client";

import { useEffect } from "react";
import useSWR from "swr";
import type { Address } from "@solana/kit";
import { useSolanaClient } from "../solana-client-context";
import { fetchMaybeGame } from "../../generated/tic_tac_toe";

export function useGame(address: Address | undefined) {
  const client = useSolanaClient();

  const { data, mutate, isLoading, error } = useSWR(
    address ? (["game", address] as const) : null,
    async ([, addr]) => {
      const result = await fetchMaybeGame(client.rpc, addr);
      return result.exists ? result : null;
    },
    { refreshInterval: 30_000, revalidateOnFocus: true },
  );

  useEffect(() => {
    if (!address) return;
    const ac = new AbortController();
    const subscribe = async () => {
      try {
        const notifications = await client.rpcSubscriptions
          .accountNotifications(address, { commitment: "confirmed" })
          .subscribe({ abortSignal: ac.signal });
        for await (const _notification of notifications) {
          await mutate();
        }
      } catch {
        /* fallback to swr polling */
      }
    };
    void subscribe();
    return () => ac.abort();
  }, [address, client, mutate]);

  return { account: data, mutate, isLoading, error };
}

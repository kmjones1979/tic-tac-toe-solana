import { createEmptyClient } from "@solana/kit";
import { rpc, rpcAirdrop } from "@solana/kit-plugin-rpc";

export type ClusterMoniker = "devnet";
export const CLUSTERS: ClusterMoniker[] = ["devnet"];

const DEVNET_RPC = "https://api.devnet.solana.com";
const DEVNET_WS = "wss://api.devnet.solana.com";

export function getClusterUrl(_cluster: ClusterMoniker = "devnet") {
  return DEVNET_RPC;
}

export function getClusterWsConfig(_cluster: ClusterMoniker = "devnet") {
  return undefined;
}

export function createSolanaClient(_cluster: ClusterMoniker = "devnet") {
  return createEmptyClient()
    .use(rpc(DEVNET_RPC, { url: DEVNET_WS }))
    .use(rpcAirdrop());
}

export type SolanaClient = ReturnType<typeof createSolanaClient>;

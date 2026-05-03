# Decentralized Tic Tac Toe — Solana

Two wallets, one PDA, three-in-a-row. A fully on-chain tic-tac-toe game on Solana
devnet, with an Anchor program and a Next.js UI.

> **Deployed program ID (devnet):** [`CVXwW52wHhVqQ5whZVfmgu28bcsGgYtmKf5KwPHSTfZb`](https://explorer.solana.com/address/CVXwW52wHhVqQ5whZVfmgu28bcsGgYtmKf5KwPHSTfZb?cluster=devnet)

## How a game works (30 seconds)

1. Player A connects a Phantom/Solflare wallet and clicks **Create game**, pasting
   Player B's wallet address. A `Game` PDA is initialized on devnet.
2. Player A copies the game URL (`/game/<pda>`) and sends it to Player B.
3. Player B opens the link in their own browser session and connects their
   wallet.
4. Both clients subscribe to the `Game` account; whenever it changes, the board
   updates live for both players.
5. Each click on an empty tile sends a `play` transaction. Win/tie detection
   runs on-chain after every move.
6. Either player can press **Close game and reclaim rent** once the game ends.

Screenshots:

- `docs/screenshot-lobby.png` — lobby with create/open/recent-games panels.
- `docs/screenshot-game.png` — in-progress board.

> Screenshots are placeholders until you capture them locally with `pnpm dev`.

## Prerequisites

- [Rust](https://rustup.rs/)
- [Solana CLI](https://solana.com/docs/intro/installation) — configured for
  devnet
- [Anchor](https://www.anchor-lang.com/docs/installation) ≥ 0.32
- [Node.js](https://nodejs.org/) ≥ 20
- [pnpm](https://pnpm.io/) (or npm / yarn / bun — scripts are package-manager
  agnostic)
- A browser-based Solana wallet (Phantom or Solflare) — two browser profiles or
  two devices to play a real game

## Run locally

```bash
pnpm install
pnpm setup           # builds the Anchor program + regenerates the codama client
pnpm dev             # starts Next.js on http://localhost:3000
```

Open <http://localhost:3000>, connect a wallet, click **Request airdrop** if you
need devnet SOL, then create or open a game.

## Deploy your own program

The repo ships with a working devnet deploy. To redeploy under your own
authority:

```bash
solana config set --url devnet
solana-keygen new                      # if you don't already have one
solana airdrop 2                       # rate-limited; see https://faucet.solana.com if blocked

cd anchor
anchor build
anchor keys sync                       # syncs declare_id! and Anchor.toml
anchor build                           # rebuild after keys sync
anchor deploy --provider.cluster devnet
cd ..

pnpm setup                             # regenerate client against the new IDL/program ID
```

After redeploying, the new program ID is automatically baked into
`app/generated/tic_tac_toe/pdas/game.ts` and `programs/ticTacToe.ts` by codama.

## Testing the program

The Anchor program ships with Rust + LiteSVM tests covering happy path, wrong
turn, occupied tile, tie, and close-after-tie:

```bash
pnpm anchor-build
pnpm anchor-test
```

```text
running 6 tests
test test_id ... ok
test tests::tests::rejects_already_set_tile ... ok
test tests::tests::rejects_wrong_player_turn ... ok
test tests::tests::full_winning_sequence ... ok
test tests::tests::tie_game_ends_in_tie ... ok
test tests::tests::close_game_after_tie_returns_rent ... ok
```

## Project layout

```
.
├── anchor/
│   ├── Anchor.toml                          # cluster=devnet, program ID
│   └── programs/tic_tac_toe/
│       ├── Cargo.toml
│       └── src/
│           ├── lib.rs                       # program: setup_game, play, close_game
│           └── tests.rs                     # LiteSVM tests
├── app/
│   ├── components/
│   │   ├── lobby.tsx                        # create / open / recent games
│   │   ├── game-board.tsx                   # 3x3 board + status + close
│   │   ├── cluster-select.tsx               # devnet badge
│   │   ├── wallet-button.tsx                # wallet-standard connect/disconnect
│   │   └── providers.tsx
│   ├── game/[pda]/page.tsx                  # /game/<pda> route
│   ├── generated/tic_tac_toe/               # codama-generated TS client
│   ├── lib/
│   │   ├── hooks/
│   │   │   ├── use-tic-tac-toe.ts           # setupGame / play / closeGame mutations
│   │   │   ├── use-game.ts                  # fetch + live-subscribe a Game account
│   │   │   ├── use-my-games.ts              # getProgramAccounts for player_one
│   │   │   ├── use-balance.ts
│   │   │   └── use-send-transaction.ts
│   │   ├── solana-client.ts                 # devnet-only RPC client
│   │   ├── explorer.ts
│   │   └── errors.ts                        # human-readable program error mapping
│   ├── globals.css                          # custom palette + Tailwind theme
│   ├── layout.tsx
│   └── page.tsx                             # lobby home page
├── codama.json
├── package.json
└── DEPLOY.md                                # exact deploy commands + program ID
```

## On-chain design

### `Game` account (PDA)

| Field     | Type           | Notes                                      |
| --------- | -------------- | ------------------------------------------ |
| `players` | `[Pubkey; 2]`  | `players[0]` is X, `players[1]` is O       |
| `turn`    | `u8`           | move counter; active player = `turn % 2`   |
| `board`   | `[[u8; 3]; 3]` | `0` empty, `1` = X, `2` = O                |
| `state`   | `GameState`    | `Active`, `Tie`, or `Won { winner }`       |
| `bump`    | `u8`           | PDA bump                                   |

PDA seeds: `[b"game", player_one.key(), game_id.to_le_bytes()]` — a single
player can run many concurrent games keyed by `game_id` (the UI uses a unix
timestamp).

### Instructions

| Instruction        | Signer    | Effect                                                                                                                            |
| ------------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `setup_game(game_id, player_two)` | player_one | Initializes the `Game` PDA. Pays init rent.                                                                                       |
| `play(row, col)`   | active player | Validates state, turn, bounds, and tile-empty. Writes the mark, increments `turn`, runs win/tie detection.                        |
| `close_game()`     | either player | Closes the `Game` account if it's not `Active` and refunds rent to the signer.                                                   |

### Errors

| Code | Variant            | Cause                                       |
| ---- | ------------------ | ------------------------------------------- |
| 6000 | `GameAlreadyOver`  | `play` after a Won/Tie state                |
| 6001 | `NotPlayersTurn`   | Wrong signer for the current turn parity    |
| 6002 | `TileOutOfBounds`  | `row` or `col` not in `[0,3)`               |
| 6003 | `TileAlreadySet`   | `board[row][col] != 0`                      |
| 6004 | `GameStillActive`  | `close_game` called before the game ended   |
| 6005 | `NotAPlayer`       | `close_game` called by a non-player wallet  |

## Cluster

This dApp is **devnet-only**. The cluster picker in the header is a static
badge and the underlying RPC URL is hard-coded to
`https://api.devnet.solana.com`. To run against a different cluster, edit
`app/lib/solana-client.ts` and `Anchor.toml`.

## Stack

| Layer          | Technology                                  |
| -------------- | ------------------------------------------- |
| Program        | Anchor 0.32 (Rust)                          |
| Tests          | LiteSVM (Rust, in-process)                  |
| Frontend       | Next.js 16 (App Router), React 19           |
| Styling        | Tailwind CSS v4 (CSS-first `@theme`)        |
| Solana client  | `@solana/kit` 6.x, wallet-standard          |
| Program client | Codama-generated TypeScript                 |

## License

MIT

# Deployment record

## Devnet deployment

| Field             | Value                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------- |
| Cluster           | `devnet`                                                                                    |
| Program ID        | `CVXwW52wHhVqQ5whZVfmgu28bcsGgYtmKf5KwPHSTfZb`                                              |
| ProgramData       | `F7kyzWFw5BfuY1JUwrB7vbA7zYJmDqrLy3gtNYpbYNs2`                                              |
| IDL account       | `2QtxeuL2Fqc9WjZ84nf99mTpkxhsenzLV9expdPzytKB`                                              |
| Authority         | `CMTECr2KhN3bccFAxw5SB5Nnx8MXX8qyQP2YQLexRwWY`                                              |
| Deploy slot       | `459824832`                                                                                 |
| Deploy signature  | `24fEnqs8dfEETfurG5BGdY1hg6n2EkVBWo4MK4kWSJiNX4Dhj8npStnBLjZCAcC3mMa8vKXE94GJEBxPZyHjb8PS`  |
| Program data size | 210 840 bytes (≈ 1.469 SOL of rent)                                                         |
| Anchor version    | `0.32.1`                                                                                    |
| Solana version    | matches the user's `solana --version` (Devnet `2.x`)                                        |

Explorer: <https://explorer.solana.com/address/CVXwW52wHhVqQ5whZVfmgu28bcsGgYtmKf5KwPHSTfZb?cluster=devnet>

## Exact commands run

```bash
# 1. Make sure CLI is on devnet
solana config set --url devnet

# 2. Inside the anchor workspace
cd anchor

# 3. First build creates target/deploy/tic_tac_toe-keypair.json
anchor build

# 4. Sync the freshly-generated program ID into declare_id! and Anchor.toml
anchor keys sync

# 5. Rebuild so the .so embeds the synced declare_id!
anchor build

# 6. Deploy to devnet
anchor deploy --provider.cluster devnet

# 7. Regenerate the typed TS client against the deployed IDL
cd ..
pnpm codama:js
```

Resulting log excerpt:

```text
Deploying cluster: https://api.devnet.solana.com
Upgrade authority: ~/.config/solana/id.json
Deploying program "tic_tac_toe"...
Program path: anchor/target/deploy/tic_tac_toe.so
Program Id: CVXwW52wHhVqQ5whZVfmgu28bcsGgYtmKf5KwPHSTfZb
Signature: 24fEnqs8dfEETfurG5BGdY1hg6n2EkVBWo4MK4kWSJiNX4Dhj8npStnBLjZCAcC3mMa8vKXE94GJEBxPZyHjb8PS
Program confirmed on-chain
Idl account created: 2QtxeuL2Fqc9WjZ84nf99mTpkxhsenzLV9expdPzytKB
Deploy success
```

## Sample game PDA

A game with `game_id = N` is at:

```
pda = find_program_address(
  [b"game", player_one_pubkey, game_id.to_le_bytes()],
  CVXwW52wHhVqQ5whZVfmgu28bcsGgYtmKf5KwPHSTfZb,
)
```

The frontend uses `Math.floor(Date.now() / 1000)` as the `game_id` when
creating a game from the lobby, so each new game gets a fresh PDA without you
having to track sequence numbers.

## Re-deploying / upgrading

The deployed program is upgradeable (default Anchor behavior). To push a new
build under the same program ID:

```bash
cd anchor
anchor build
anchor deploy --provider.cluster devnet
```

Anchor reuses `target/deploy/tic_tac_toe-keypair.json`, so the program ID stays
stable.

To close the program and reclaim the ~1.47 SOL of rent:

```bash
solana program close CVXwW52wHhVqQ5whZVfmgu28bcsGgYtmKf5KwPHSTfZb \
  --bypass-warning \
  --url devnet
```

> Closing a program is irreversible — the program ID can never be reused.
> Don't run this unless you mean it.

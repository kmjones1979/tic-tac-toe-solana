use anchor_lang::prelude::*;

#[cfg(test)]
mod tests;

declare_id!("CVXwW52wHhVqQ5whZVfmgu28bcsGgYtmKf5KwPHSTfZb");

#[program]
pub mod tic_tac_toe {
    use super::*;

    pub fn setup_game(
        ctx: Context<SetupGame>,
        game_id: u64,
        player_two: Pubkey,
    ) -> Result<()> {
        let game = &mut ctx.accounts.game;
        game.players = [ctx.accounts.player_one.key(), player_two];
        game.turn = 0;
        game.board = [[0u8; 3]; 3];
        game.state = GameState::Active;
        game.bump = ctx.bumps.game;
        msg!("game {} setup", game_id);
        Ok(())
    }

    pub fn play(ctx: Context<Play>, row: u8, col: u8) -> Result<()> {
        let game = &mut ctx.accounts.game;

        require!(
            matches!(game.state, GameState::Active),
            TicTacToeError::GameAlreadyOver
        );
        require!(row < 3 && col < 3, TicTacToeError::TileOutOfBounds);

        let active_index = (game.turn % 2) as usize;
        let active_player = game.players[active_index];
        require_keys_eq!(
            ctx.accounts.player.key(),
            active_player,
            TicTacToeError::NotPlayersTurn
        );

        let r = row as usize;
        let c = col as usize;
        require!(game.board[r][c] == 0, TicTacToeError::TileAlreadySet);

        let mark: u8 = (active_index as u8) + 1;
        game.board[r][c] = mark;
        game.turn = game.turn.checked_add(1).unwrap();

        if board_has_win(&game.board, mark) {
            game.state = GameState::Won {
                winner: active_player,
            };
        } else if game.turn == 9 {
            game.state = GameState::Tie;
        }

        Ok(())
    }

    pub fn close_game(_ctx: Context<CloseGame>) -> Result<()> {
        Ok(())
    }
}

fn board_has_win(board: &[[u8; 3]; 3], mark: u8) -> bool {
    for i in 0..3 {
        if board[i][0] == mark && board[i][1] == mark && board[i][2] == mark {
            return true;
        }
        if board[0][i] == mark && board[1][i] == mark && board[2][i] == mark {
            return true;
        }
    }
    if board[0][0] == mark && board[1][1] == mark && board[2][2] == mark {
        return true;
    }
    if board[0][2] == mark && board[1][1] == mark && board[2][0] == mark {
        return true;
    }
    false
}

#[derive(Accounts)]
#[instruction(game_id: u64)]
pub struct SetupGame<'info> {
    #[account(mut)]
    pub player_one: Signer<'info>,
    #[account(
        init,
        payer = player_one,
        space = 8 + Game::INIT_SPACE,
        seeds = [b"game", player_one.key().as_ref(), &game_id.to_le_bytes()],
        bump
    )]
    pub game: Account<'info, Game>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Play<'info> {
    pub player: Signer<'info>,
    #[account(mut)]
    pub game: Account<'info, Game>,
}

#[derive(Accounts)]
pub struct CloseGame<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(
        mut,
        close = player,
        constraint = !matches!(game.state, GameState::Active)
            @ TicTacToeError::GameStillActive,
        constraint = game.players[0] == player.key() || game.players[1] == player.key()
            @ TicTacToeError::NotAPlayer,
    )]
    pub game: Account<'info, Game>,
}

#[account]
#[derive(InitSpace)]
pub struct Game {
    pub players: [Pubkey; 2],
    pub turn: u8,
    pub board: [[u8; 3]; 3],
    pub state: GameState,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, InitSpace)]
pub enum GameState {
    Active,
    Tie,
    Won { winner: Pubkey },
}

#[error_code]
pub enum TicTacToeError {
    #[msg("Game is already over")]
    GameAlreadyOver,
    #[msg("It is not this player's turn")]
    NotPlayersTurn,
    #[msg("Tile coordinates are out of bounds")]
    TileOutOfBounds,
    #[msg("Tile is already taken")]
    TileAlreadySet,
    #[msg("Game is still active and cannot be closed")]
    GameStillActive,
    #[msg("Signer is not a participant in this game")]
    NotAPlayer,
}

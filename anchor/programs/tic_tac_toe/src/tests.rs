#[cfg(test)]
mod tests {
    use crate::{Game, GameState, ID as PROGRAM_ID};
    use anchor_lang::{AccountDeserialize, InstructionData};
    use litesvm::LiteSVM;
    use solana_sdk::{
        instruction::{AccountMeta, Instruction},
        pubkey::Pubkey,
        signature::Keypair,
        signer::Signer,
        system_program,
        transaction::Transaction,
    };

    const LAMPORTS_PER_SOL: u64 = 1_000_000_000;

    fn load_program(svm: &mut LiteSVM) {
        let bytes = include_bytes!("../../../target/deploy/tic_tac_toe.so");
        svm.add_program(PROGRAM_ID, bytes);
    }

    fn fund(svm: &mut LiteSVM, kp: &Keypair, sol: u64) {
        svm.airdrop(&kp.pubkey(), sol * LAMPORTS_PER_SOL).unwrap();
    }

    fn game_pda(player_one: &Pubkey, game_id: u64) -> (Pubkey, u8) {
        Pubkey::find_program_address(
            &[b"game", player_one.as_ref(), &game_id.to_le_bytes()],
            &PROGRAM_ID,
        )
    }

    fn build_setup_ix(player_one: &Pubkey, game_pda: &Pubkey, game_id: u64, player_two: Pubkey) -> Instruction {
        let data = crate::instruction::SetupGame { game_id, player_two }.data();
        Instruction {
            program_id: PROGRAM_ID,
            accounts: vec![
                AccountMeta::new(*player_one, true),
                AccountMeta::new(*game_pda, false),
                AccountMeta::new_readonly(system_program::ID, false),
            ],
            data,
        }
    }

    fn build_play_ix(player: &Pubkey, game_pda: &Pubkey, row: u8, col: u8) -> Instruction {
        let data = crate::instruction::Play { row, col }.data();
        Instruction {
            program_id: PROGRAM_ID,
            accounts: vec![
                AccountMeta::new_readonly(*player, true),
                AccountMeta::new(*game_pda, false),
            ],
            data,
        }
    }

    fn build_close_ix(player: &Pubkey, game_pda: &Pubkey) -> Instruction {
        let data = crate::instruction::CloseGame {}.data();
        Instruction {
            program_id: PROGRAM_ID,
            accounts: vec![
                AccountMeta::new(*player, true),
                AccountMeta::new(*game_pda, false),
            ],
            data,
        }
    }

    fn send(svm: &mut LiteSVM, payer: &Keypair, signers: &[&Keypair], ix: Instruction) -> Result<(), litesvm::types::FailedTransactionMetadata> {
        let blockhash = svm.latest_blockhash();
        let tx = Transaction::new_signed_with_payer(&[ix], Some(&payer.pubkey()), signers, blockhash);
        svm.send_transaction(tx).map(|_| ())
    }

    fn fetch_game(svm: &LiteSVM, pda: &Pubkey) -> Game {
        let acct = svm.get_account(pda).expect("game pda missing");
        Game::try_deserialize(&mut &acct.data[..]).expect("decode game")
    }

    fn setup_two_players(svm: &mut LiteSVM, game_id: u64) -> (Keypair, Keypair, Pubkey) {
        let p1 = Keypair::new();
        let p2 = Keypair::new();
        fund(svm, &p1, 5);
        fund(svm, &p2, 5);
        let (pda, _) = game_pda(&p1.pubkey(), game_id);
        let ix = build_setup_ix(&p1.pubkey(), &pda, game_id, p2.pubkey());
        send(svm, &p1, &[&p1], ix).expect("setup_game should succeed");
        (p1, p2, pda)
    }

    #[test]
    fn full_winning_sequence() {
        let mut svm = LiteSVM::new();
        load_program(&mut svm);
        let game_id = 42u64;
        let (p1, p2, pda) = setup_two_players(&mut svm, game_id);

        // Verify initial state
        let game = fetch_game(&svm, &pda);
        assert_eq!(game.players, [p1.pubkey(), p2.pubkey()]);
        assert_eq!(game.turn, 0);
        assert!(matches!(game.state, GameState::Active));

        // X wins along the top row: (0,0), (0,1), (0,2) for X with O playing column 1 below
        // Sequence: X(0,0), O(1,0), X(0,1), O(2,0), X(0,2) -> X wins top row
        let moves: &[(&Keypair, u8, u8)] = &[
            (&p1, 0, 0),
            (&p2, 1, 0),
            (&p1, 0, 1),
            (&p2, 2, 0),
            (&p1, 0, 2),
        ];
        for (kp, r, c) in moves {
            let ix = build_play_ix(&kp.pubkey(), &pda, *r, *c);
            send(&mut svm, kp, &[kp], ix).expect("play should succeed");
        }

        let game = fetch_game(&svm, &pda);
        assert_eq!(game.turn, 5);
        match game.state {
            GameState::Won { winner } => assert_eq!(winner, p1.pubkey()),
            other => panic!("expected Won, got {:?}", debug_state(&other)),
        }
    }

    #[test]
    fn rejects_wrong_player_turn() {
        let mut svm = LiteSVM::new();
        load_program(&mut svm);
        let (_p1, p2, pda) = setup_two_players(&mut svm, 1);

        // p2 tries to move on turn 0 (which is p1's turn)
        let ix = build_play_ix(&p2.pubkey(), &pda, 0, 0);
        let res = send(&mut svm, &p2, &[&p2], ix);
        assert!(res.is_err(), "expected NotPlayersTurn rejection");
    }

    #[test]
    fn rejects_already_set_tile() {
        let mut svm = LiteSVM::new();
        load_program(&mut svm);
        let (p1, p2, pda) = setup_two_players(&mut svm, 2);

        // p1 plays (0,0)
        let ix = build_play_ix(&p1.pubkey(), &pda, 0, 0);
        send(&mut svm, &p1, &[&p1], ix).unwrap();

        // p2 tries to play (0,0)
        let ix = build_play_ix(&p2.pubkey(), &pda, 0, 0);
        let res = send(&mut svm, &p2, &[&p2], ix);
        assert!(res.is_err(), "expected TileAlreadySet rejection");
    }

    #[test]
    fn tie_game_ends_in_tie() {
        let mut svm = LiteSVM::new();
        load_program(&mut svm);
        let (p1, p2, pda) = setup_two_players(&mut svm, 3);

        // Tie sequence:
        // X O X
        // X O X    (rows would have winners; need a no-winner sequence)
        // O X O
        //
        // Use known tie:
        //  X | O | X
        //  X | O | O
        //  O | X | X
        //
        // Move order (turn 0 = X = p1): (0,0)X, (0,1)O, (0,2)X, (1,1)O, (1,0)X, (1,2)O, (2,1)X, (2,0)O, (2,2)X
        let moves: &[(&Keypair, u8, u8)] = &[
            (&p1, 0, 0),
            (&p2, 0, 1),
            (&p1, 0, 2),
            (&p2, 1, 1),
            (&p1, 1, 0),
            (&p2, 1, 2),
            (&p1, 2, 1),
            (&p2, 2, 0),
            (&p1, 2, 2),
        ];
        for (kp, r, c) in moves {
            let ix = build_play_ix(&kp.pubkey(), &pda, *r, *c);
            send(&mut svm, kp, &[kp], ix).expect("play should succeed");
        }

        let game = fetch_game(&svm, &pda);
        assert_eq!(game.turn, 9);
        assert!(matches!(game.state, GameState::Tie), "expected Tie, got {:?}", debug_state(&game.state));
    }

    #[test]
    fn close_game_after_tie_returns_rent() {
        let mut svm = LiteSVM::new();
        load_program(&mut svm);
        let (p1, p2, pda) = setup_two_players(&mut svm, 4);

        let moves: &[(&Keypair, u8, u8)] = &[
            (&p1, 0, 0),
            (&p2, 0, 1),
            (&p1, 0, 2),
            (&p2, 1, 1),
            (&p1, 1, 0),
            (&p2, 1, 2),
            (&p1, 2, 1),
            (&p2, 2, 0),
            (&p1, 2, 2),
        ];
        for (kp, r, c) in moves {
            let ix = build_play_ix(&kp.pubkey(), &pda, *r, *c);
            send(&mut svm, kp, &[kp], ix).unwrap();
        }

        // p1 closes the game; lamports return to p1
        let before = svm.get_account(&p1.pubkey()).map(|a| a.lamports).unwrap_or(0);
        let ix = build_close_ix(&p1.pubkey(), &pda);
        send(&mut svm, &p1, &[&p1], ix).expect("close should succeed");
        let after = svm.get_account(&p1.pubkey()).map(|a| a.lamports).unwrap_or(0);
        assert!(after > before, "expected p1 lamports to increase from rent reclaim");
        let game_acct = svm.get_account(&pda);
        assert!(
            game_acct.is_none() || game_acct.as_ref().unwrap().lamports == 0,
            "expected game account to be closed"
        );
    }

    fn debug_state(s: &GameState) -> String {
        match s {
            GameState::Active => "Active".into(),
            GameState::Tie => "Tie".into(),
            GameState::Won { winner } => format!("Won({})", winner),
        }
    }
}

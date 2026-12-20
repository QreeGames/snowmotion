#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events as _},
    Env, String,
};

fn hash_from_u32(env: &Env, seed: u32) -> BytesN<32> {
    let mut bytes = [0u8; 32];
    bytes[0..4].copy_from_slice(&seed.to_be_bytes());
    BytesN::from_array(env, &bytes)
}

#[test]
fn test_initialization() {
    let env = Env::default();
    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    assert_eq!(client.get_admin(), admin);
    assert!(!client.is_paused());
    assert_eq!(client.get_current_season(), 1);
    assert_eq!(client.get_total_games(), 0);

    // Initializing again should fail
    let res = client.try_init(&admin);
    assert_eq!(res, Err(Ok(Error::AlreadyInitialized)));
}

#[test]
fn test_uninitialized_admin_returns_error() {
    let env = Env::default();
    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    assert_eq!(client.try_get_admin(), Err(Ok(Error::NotInitialized)));
}

#[test]
fn test_submit_score_and_sorting() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let charlie = Address::generate(&env);

    client.submit_score(&alice, &50, &0, &hash_from_u32(&env, 1));
    client.submit_score(&bob, &100, &1, &hash_from_u32(&env, 2));
    client.submit_score(&charlie, &75, &2, &hash_from_u32(&env, 3));

    let board = client.get_leaderboard();
    assert_eq!(board.len(), 3);

    // Sorted descending: Bob (100) -> Charlie (75) -> Alice (50)
    assert_eq!(board.get(0).unwrap().player, bob);
    assert_eq!(board.get(0).unwrap().score, 100);

    assert_eq!(board.get(1).unwrap().player, charlie);
    assert_eq!(board.get(1).unwrap().score, 75);

    assert_eq!(board.get(2).unwrap().player, alice);
    assert_eq!(board.get(2).unwrap().score, 50);

    // Player best tracking & global count
    assert_eq!(client.get_player_best(&bob), 100);
    assert_eq!(client.get_player_best(&alice), 50);
    assert_eq!(client.get_total_games(), 3);
}

#[test]
fn test_player_best_never_downgrades() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let player = Address::generate(&env);
    client.submit_score(&player, &90, &1, &hash_from_u32(&env, 10));
    client.submit_score(&player, &40, &1, &hash_from_u32(&env, 11));

    assert_eq!(client.get_player_best(&player), 90);
    let stats = client.get_player_stats(&player);
    assert_eq!(stats.games_played, 2);
    assert_eq!(stats.total_score, 130);
    assert_eq!(stats.best_score, 90);
    assert_eq!(stats.best_medium, 90);
}

#[test]
fn test_replay_protection() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let alice = Address::generate(&env);
    let hash = hash_from_u32(&env, 42);

    assert!(!client.is_game_recorded(&hash));
    client.submit_score(&alice, &80, &1, &hash);
    assert!(client.is_game_recorded(&hash));

    // Trying to submit with same hash must return GameAlreadyRecorded
    let res = client.try_submit_score(&alice, &85, &1, &hash);
    assert_eq!(res, Err(Ok(Error::GameAlreadyRecorded)));
}

#[test]
fn test_invalid_difficulty() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let player = Address::generate(&env);
    let hash = hash_from_u32(&env, 99);

    // Difficulty 3 is out of bounds (allowed: 0, 1, 2)
    let res = client.try_submit_score(&player, &100, &3, &hash);
    assert_eq!(res, Err(Ok(Error::InvalidDifficulty)));

    let board_res = client.try_get_difficulty_leaderboard(&3);
    assert_eq!(board_res, Err(Ok(Error::InvalidDifficulty)));
}

#[test]
fn test_per_difficulty_leaderboards_are_isolated() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let p1 = Address::generate(&env);
    let p2 = Address::generate(&env);

    client.submit_score(&p1, &30, &0, &hash_from_u32(&env, 1));
    client.submit_score(&p2, &60, &2, &hash_from_u32(&env, 2));
    client.submit_score(&p1, &45, &2, &hash_from_u32(&env, 3));

    let easy = client.get_difficulty_leaderboard(&0);
    let medium = client.get_difficulty_leaderboard(&1);
    let hard = client.get_difficulty_leaderboard(&2);

    assert_eq!(easy.len(), 1);
    assert_eq!(medium.len(), 0);
    assert_eq!(hard.len(), 2);
    assert_eq!(hard.get(0).unwrap().score, 60);
    assert_eq!(hard.get(1).unwrap().score, 45);
}

#[test]
fn test_leaderboard_respects_max_capacity() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let player = Address::generate(&env);
    for i in 1u32..=55u32 {
        client.submit_score(&player, &(i * 2), &1, &hash_from_u32(&env, i));
    }

    let board = client.get_leaderboard();
    assert_eq!(board.len(), MAX_LEADERBOARD_ENTRIES);
    // Highest score (110) is first, lowest retained (12) is last
    assert_eq!(board.get(0).unwrap().score, 110);
    assert_eq!(board.get(MAX_LEADERBOARD_ENTRIES - 1).unwrap().score, 12);
}

#[test]
fn test_achievement_badges_unlock_progressively() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let player = Address::generate(&env);

    // First game with score 10 -> BADGE_FIRST_GAME only
    client.submit_score(&player, &10, &0, &hash_from_u32(&env, 1));
    let stats = client.get_player_stats(&player);
    assert_eq!(stats.achievements_mask, BADGE_FIRST_GAME);

    // Hard mode with score 105 -> unlocks SCORE_25, SCORE_50, SCORE_100, HARD_VICTOR
    client.submit_score(&player, &105, &2, &hash_from_u32(&env, 2));
    let stats = client.get_player_stats(&player);
    let expected =
        BADGE_FIRST_GAME | BADGE_SCORE_25 | BADGE_SCORE_50 | BADGE_SCORE_100 | BADGE_HARD_VICTOR;
    assert_eq!(stats.achievements_mask, expected);
    assert_eq!(stats.best_easy, 10);
    assert_eq!(stats.best_hard, 105);

    // Play 8 more games (total 10) -> unlocks VETERAN_10
    for i in 3u32..=10u32 {
        client.submit_score(&player, &5, &1, &hash_from_u32(&env, i));
    }
    let final_stats = client.get_player_stats(&player);
    assert_eq!(final_stats.games_played, 10);
    assert_ne!(final_stats.achievements_mask & BADGE_VETERAN_10, 0);
}

#[test]
fn test_admin_transfer_and_pause_controls() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin1 = Address::generate(&env);
    let admin2 = Address::generate(&env);
    let player = Address::generate(&env);

    client.init(&admin1);
    client.set_admin(&admin2);
    assert_eq!(client.get_admin(), admin2);

    // Pause blocks submissions
    client.set_paused(&true);
    assert!(client.is_paused());
    let paused_res = client.try_submit_score(&player, &50, &1, &hash_from_u32(&env, 1));
    assert_eq!(paused_res, Err(Ok(Error::ContractPaused)));

    // Unpause resumes submissions
    client.set_paused(&false);
    assert!(!client.is_paused());
    let ok_score = client.submit_score(&player, &50, &1, &hash_from_u32(&env, 1));
    assert_eq!(ok_score, 50);
}

#[test]
#[should_panic]
fn test_submit_score_rejects_missing_admin_auth() {
    let env = Env::default();
    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    let player = Address::generate(&env);
    client.init(&admin);

    // Without mock_all_auths, admin.require_auth() must trap
    client.submit_score(&player, &40, &1, &hash_from_u32(&env, 1));
}

#[test]
fn test_player_alias_registration_and_validation() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let player = Address::generate(&env);
    assert_eq!(client.get_player_alias(&player), None);

    // Too short (1 char) -> InvalidAlias
    let short = String::from_str(&env, "A");
    assert_eq!(
        client.try_set_player_alias(&player, &short),
        Err(Ok(Error::InvalidAlias))
    );

    // Too long (21 chars) -> InvalidAlias
    let long = String::from_str(&env, "123456789012345678901");
    assert_eq!(
        client.try_set_player_alias(&player, &long),
        Err(Ok(Error::InvalidAlias))
    );

    // Valid handle
    let handle = String::from_str(&env, "FrostKing");
    client.set_player_alias(&player, &handle);
    assert_eq!(client.get_player_alias(&player), Some(handle));
}

#[test]
fn test_seasonal_leaderboards_preserve_history() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let p1 = Address::generate(&env);
    let p2 = Address::generate(&env);

    // Season 1 score
    client.submit_score(&p1, &70, &1, &hash_from_u32(&env, 1));
    assert_eq!(client.get_season_leaderboard(&1).len(), 1);

    // Start Season 2
    let new_season = client.start_new_season();
    assert_eq!(new_season, 2);
    assert_eq!(client.get_current_season(), 2);

    // Season 2 score
    client.submit_score(&p2, &95, &2, &hash_from_u32(&env, 2));

    // Season 1 remains preserved; Season 2 has only new entries; Global has both
    let s1 = client.get_season_leaderboard(&1);
    let s2 = client.get_season_leaderboard(&2);
    let global = client.get_leaderboard();

    assert_eq!(s1.len(), 1);
    assert_eq!(s1.get(0).unwrap().player, p1);
    assert_eq!(s2.len(), 1);
    assert_eq!(s2.get(0).unwrap().player, p2);
    assert_eq!(global.len(), 2);
}

#[test]
fn test_typed_events_emitted_on_score_submission() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(SnowmotionLeaderboard, ());
    let client = SnowmotionLeaderboardClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    client.init(&admin);

    let player = Address::generate(&env);
    client.submit_score(&player, &30, &1, &hash_from_u32(&env, 7));

    // Both AchievementUnlockedEvent and ScoreSubmittedEvent should be emitted
    let all_events = env.events().all();
    assert!(all_events.events().len() >= 2);
}

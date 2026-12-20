#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, BytesN, Env, Vec,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const INSTANCE_LIFETIME_THRESHOLD: u32 = 15 * DAY_IN_LEDGERS;
const INSTANCE_BUMP_AMOUNT: u32 = 30 * DAY_IN_LEDGERS;
const PERSISTENT_LIFETIME_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
const PERSISTENT_BUMP_AMOUNT: u32 = 90 * DAY_IN_LEDGERS;

const MAX_LEADERBOARD_ENTRIES: u32 = 50;

pub const BADGE_FIRST_GAME: u32 = 1 << 0;
pub const BADGE_SCORE_25: u32 = 1 << 1;
pub const BADGE_SCORE_50: u32 = 1 << 2;
pub const BADGE_SCORE_100: u32 = 1 << 3;
pub const BADGE_HARD_VICTOR: u32 = 1 << 4;
pub const BADGE_VETERAN_10: u32 = 1 << 5;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidDifficulty = 3,
    GameAlreadyRecorded = 4,
    Unauthorized = 5,
    ContractPaused = 6,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Admin,
    Paused,
    Leaderboard,
    DifficultyLeaderboard(u32),
    TotalGames,
    GameHash(BytesN<32>),
    PlayerBest(Address),
    PlayerStats(Address),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ScoreEntry {
    pub player: Address,
    pub score: u32,
    pub difficulty: u32, // 0 = Easy, 1 = Medium, 2 = Hard
    pub timestamp: u64,
    pub game_hash: BytesN<32>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PlayerStats {
    pub games_played: u32,
    pub total_score: u64,
    pub best_score: u32,
    pub best_easy: u32,
    pub best_medium: u32,
    pub best_hard: u32,
    pub last_played: u64,
    pub achievements_mask: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ScoreSubmittedEvent {
    #[topic]
    pub player: Address,
    pub score: u32,
    pub difficulty: u32,
    pub timestamp: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminTransferredEvent {
    #[topic]
    pub previous_admin: Address,
    pub new_admin: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PauseStateChangedEvent {
    #[topic]
    pub admin: Address,
    pub paused: bool,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AchievementUnlockedEvent {
    #[topic]
    pub player: Address,
    pub newly_unlocked_mask: u32,
    pub total_mask: u32,
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);
}

fn bump_persistent(env: &Env, key: &DataKey) {
    env.storage().persistent().extend_ttl(
        key,
        PERSISTENT_LIFETIME_THRESHOLD,
        PERSISTENT_BUMP_AMOUNT,
    );
}

fn insert_sorted_entry(
    env: &Env,
    board: &Vec<ScoreEntry>,
    new_entry: ScoreEntry,
    max_entries: u32,
) -> Vec<ScoreEntry> {
    let mut inserted = false;
    let mut new_board = Vec::new(env);
    let len = board.len();
    let mut i = 0;

    while i < len {
        let item = board.get(i).unwrap();
        if !inserted && new_entry.score >= item.score {
            new_board.push_back(new_entry.clone());
            inserted = true;
        }
        if new_board.len() < max_entries {
            new_board.push_back(item);
        }
        i += 1;
    }

    if !inserted && new_board.len() < max_entries {
        new_board.push_back(new_entry);
    }

    new_board
}

fn evaluate_achievements(stats: &PlayerStats, score: u32, difficulty: u32) -> u32 {
    let mut mask = stats.achievements_mask | BADGE_FIRST_GAME;
    if score >= 25 {
        mask |= BADGE_SCORE_25;
    }
    if score >= 50 {
        mask |= BADGE_SCORE_50;
    }
    if score >= 100 {
        mask |= BADGE_SCORE_100;
    }
    if difficulty == 2 && score >= 20 {
        mask |= BADGE_HARD_VICTOR;
    }
    if stats.games_played >= 10 {
        mask |= BADGE_VETERAN_10;
    }
    mask
}

#[contract]
pub struct SnowmotionLeaderboard;

#[contractimpl]
impl SnowmotionLeaderboard {
    /// Initialize the contract with an admin address. Can only be called once.
    pub fn init(env: Env, admin: Address) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::AlreadyInitialized);
        }
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Paused, &false);
        env.storage().instance().set(&DataKey::TotalGames, &0u64);

        let empty_board: Vec<ScoreEntry> = Vec::new(&env);
        env.storage()
            .instance()
            .set(&DataKey::Leaderboard, &empty_board);

        bump_instance(&env);
        Ok(())
    }

    /// Returns the contract admin address.
    pub fn get_admin(env: Env) -> Result<Address, Error> {
        env.storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(Error::NotInitialized)
    }

    /// Transfer contract admin / relayer privileges to a new address.
    pub fn set_admin(env: Env, new_admin: Address) -> Result<(), Error> {
        let current_admin = Self::get_admin(env.clone())?;
        current_admin.require_auth();

        env.storage().instance().set(&DataKey::Admin, &new_admin);
        bump_instance(&env);
        AdminTransferredEvent {
            previous_admin: current_admin,
            new_admin,
        }
        .publish(&env);
        Ok(())
    }

    /// Returns whether score submissions are currently paused.
    pub fn is_paused(env: Env) -> bool {
        env.storage()
            .instance()
            .get(&DataKey::Paused)
            .unwrap_or(false)
    }

    /// Emergency pause/unpause control restricted to contract admin.
    pub fn set_paused(env: Env, paused: bool) -> Result<(), Error> {
        let admin = Self::get_admin(env.clone())?;
        admin.require_auth();

        env.storage().instance().set(&DataKey::Paused, &paused);
        bump_instance(&env);
        PauseStateChangedEvent { admin, paused }.publish(&env);
        Ok(())
    }

    /// Returns total verified games recorded on-chain.
    pub fn get_total_games(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&DataKey::TotalGames)
            .unwrap_or(0)
    }

    /// Check if a game session hash has already been registered (replay guard).
    pub fn is_game_recorded(env: Env, game_hash: BytesN<32>) -> bool {
        env.storage()
            .persistent()
            .has(&DataKey::GameHash(game_hash))
    }

    /// Returns the top global leaderboard entries.
    pub fn get_leaderboard(env: Env) -> Vec<ScoreEntry> {
        env.storage()
            .instance()
            .get(&DataKey::Leaderboard)
            .unwrap_or_else(|| Vec::new(&env))
    }

    /// Returns the top leaderboard entries for a specific difficulty (0=Easy, 1=Medium, 2=Hard).
    pub fn get_difficulty_leaderboard(env: Env, difficulty: u32) -> Result<Vec<ScoreEntry>, Error> {
        if difficulty > 2 {
            return Err(Error::InvalidDifficulty);
        }
        let board = env
            .storage()
            .persistent()
            .get(&DataKey::DifficultyLeaderboard(difficulty))
            .unwrap_or_else(|| Vec::new(&env));
        Ok(board)
    }

    /// Returns the personal high score for a specific player address.
    pub fn get_player_best(env: Env, player: Address) -> u32 {
        env.storage()
            .persistent()
            .get(&DataKey::PlayerBest(player))
            .unwrap_or(0)
    }

    /// Returns cumulative profile statistics and achievement badges for a player.
    pub fn get_player_stats(env: Env, player: Address) -> PlayerStats {
        env.storage()
            .persistent()
            .get(&DataKey::PlayerStats(player))
            .unwrap_or(PlayerStats {
                games_played: 0,
                total_score: 0,
                best_score: 0,
                best_easy: 0,
                best_medium: 0,
                best_hard: 0,
                last_played: 0,
                achievements_mask: 0,
            })
    }

    /// Submit a verified game score (authorized backend relayer).
    pub fn submit_score(
        env: Env,
        player: Address,
        score: u32,
        difficulty: u32,
        game_hash: BytesN<32>,
    ) -> Result<u32, Error> {
        if Self::is_paused(env.clone()) {
            return Err(Error::ContractPaused);
        }

        if difficulty > 2 {
            return Err(Error::InvalidDifficulty);
        }

        // Replay attack prevention: Ensure the game session hash hasn't been submitted before
        if Self::is_game_recorded(env.clone(), game_hash.clone()) {
            return Err(Error::GameAlreadyRecorded);
        }

        // Authentication: Contract admin (authorized backend relayer) must authenticate submission
        let admin = Self::get_admin(env.clone())?;
        admin.require_auth();

        let timestamp = env.ledger().timestamp();

        // Mark game hash as recorded with extended TTL
        let hash_key = DataKey::GameHash(game_hash.clone());
        env.storage().persistent().set(&hash_key, &true);
        bump_persistent(&env, &hash_key);

        // Update player best score if higher
        let current_best = Self::get_player_best(env.clone(), player.clone());
        let best_key = DataKey::PlayerBest(player.clone());
        if score > current_best {
            env.storage().persistent().set(&best_key, &score);
            bump_persistent(&env, &best_key);
        } else if env.storage().persistent().has(&best_key) {
            bump_persistent(&env, &best_key);
        }

        // Update cumulative player stats and evaluate achievement badges
        let mut stats = Self::get_player_stats(env.clone(), player.clone());
        let prev_mask = stats.achievements_mask;
        stats.games_played = stats.games_played.saturating_add(1);
        stats.total_score = stats.total_score.saturating_add(u64::from(score));
        if score > stats.best_score {
            stats.best_score = score;
        }
        match difficulty {
            0 if score > stats.best_easy => stats.best_easy = score,
            1 if score > stats.best_medium => stats.best_medium = score,
            2 if score > stats.best_hard => stats.best_hard = score,
            _ => {}
        }
        stats.last_played = timestamp;
        stats.achievements_mask = evaluate_achievements(&stats, score, difficulty);

        let stats_key = DataKey::PlayerStats(player.clone());
        env.storage().persistent().set(&stats_key, &stats);
        bump_persistent(&env, &stats_key);

        let newly_unlocked = stats.achievements_mask & !prev_mask;
        if newly_unlocked != 0 {
            AchievementUnlockedEvent {
                player: player.clone(),
                newly_unlocked_mask: newly_unlocked,
                total_mask: stats.achievements_mask,
            }
            .publish(&env);
        }

        // Build score entry
        let new_entry = ScoreEntry {
            player: player.clone(),
            score,
            difficulty,
            timestamp,
            game_hash,
        };

        // Update global leaderboard
        let global_board = Self::get_leaderboard(env.clone());
        let updated_global = insert_sorted_entry(
            &env,
            &global_board,
            new_entry.clone(),
            MAX_LEADERBOARD_ENTRIES,
        );
        env.storage()
            .instance()
            .set(&DataKey::Leaderboard, &updated_global);

        // Update per-difficulty leaderboard
        let diff_key = DataKey::DifficultyLeaderboard(difficulty);
        let diff_board: Vec<ScoreEntry> = env
            .storage()
            .persistent()
            .get(&diff_key)
            .unwrap_or_else(|| Vec::new(&env));
        let updated_diff =
            insert_sorted_entry(&env, &diff_board, new_entry, MAX_LEADERBOARD_ENTRIES);
        env.storage().persistent().set(&diff_key, &updated_diff);
        bump_persistent(&env, &diff_key);

        // Increment global game counter
        let total_games = Self::get_total_games(env.clone()).saturating_add(1);
        env.storage()
            .instance()
            .set(&DataKey::TotalGames, &total_games);
        bump_instance(&env);

        // Emit strongly-typed leaderboard update event
        ScoreSubmittedEvent {
            player,
            score,
            difficulty,
            timestamp,
        }
        .publish(&env);

        Ok(score)
    }
}

mod test;

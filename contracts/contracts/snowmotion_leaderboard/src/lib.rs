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
    GameHash(BytesN<32>),
    PlayerBest(Address),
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

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);
}

fn bump_persistent(env: &Env, key: &DataKey) {
    env.storage()
        .persistent()
        .extend_ttl(key, PERSISTENT_LIFETIME_THRESHOLD, PERSISTENT_BUMP_AMOUNT);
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

    /// Check if a game session hash has already been registered (replay guard).
    pub fn is_game_recorded(env: Env, game_hash: BytesN<32>) -> bool {
        env.storage().persistent().has(&DataKey::GameHash(game_hash))
    }

    /// Returns the top global leaderboard entries.
    pub fn get_leaderboard(env: Env) -> Vec<ScoreEntry> {
        env.storage()
            .instance()
            .get(&DataKey::Leaderboard)
            .unwrap_or_else(|| Vec::new(&env))
    }

    /// Returns the personal high score for a specific player address.
    pub fn get_player_best(env: Env, player: Address) -> u32 {
        env.storage()
            .persistent()
            .get(&DataKey::PlayerBest(player))
            .unwrap_or(0)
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

        // Insert into leaderboard sorted descending by score
        let new_entry = ScoreEntry {
            player: player.clone(),
            score,
            difficulty,
            timestamp,
            game_hash,
        };

        let leaderboard = Self::get_leaderboard(env.clone());
        let mut inserted = false;
        let mut new_board = Vec::new(&env);

        let len = leaderboard.len();
        let mut i = 0;
        while i < len {
            let item = leaderboard.get(i).unwrap();
            if !inserted && new_entry.score >= item.score {
                new_board.push_back(new_entry.clone());
                inserted = true;
            }
            if new_board.len() < MAX_LEADERBOARD_ENTRIES {
                new_board.push_back(item);
            }
            i += 1;
        }

        if !inserted && new_board.len() < MAX_LEADERBOARD_ENTRIES {
            new_board.push_back(new_entry);
        }

        env.storage()
            .instance()
            .set(&DataKey::Leaderboard, &new_board);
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

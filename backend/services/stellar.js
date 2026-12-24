const StellarSdk = require("@stellar/stellar-sdk");

const {
	rpc: SorobanRpc,
	Keypair,
	StrKey,
	Networks,
	TransactionBuilder,
	Contract,
	nativeToScVal,
	scValToNative,
} = StellarSdk;

const DEFAULT_RPC_URL = "https://soroban-testnet.stellar.org";
const DEFAULT_CONTRACT_ID =
	"CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW";
const DEFAULT_PASSKEY_WASM_HASH =
	"dbd369b5e51d478b92952dc7e47a4735bf458de1746dc2bed3cbd1f89c4eba84";
const DEFAULT_PASSKEY_DEPLOYER =
	"GCAXJR53Y636OU6IFQVHLDC2HEBCOIY2LHN4PUJ4ECMSLB2GHXBDOCLT";

function getNetworkConfig() {
	const network =
		process.env.STELLAR_NETWORK === "mainnet" ? "mainnet" : "testnet";
	const networkPassphrase =
		network === "mainnet" ? Networks.PUBLIC : Networks.TESTNET;
	const rpcUrl = process.env.RPC_URL || DEFAULT_RPC_URL;
	const contractId = process.env.CONTRACT_ADDRESS || DEFAULT_CONTRACT_ID;

	return {
		network,
		networkPassphrase,
		rpcUrl,
		contractId,
	};
}

function getPasskeyConfig() {
	const wasmHash = (
		process.env.PASSKEY_WASM_HASH || DEFAULT_PASSKEY_WASM_HASH
	).trim();
	const relayerAddress = getRelayerAddress();
	const deployerAddress = (
		process.env.PASSKEY_DEPLOYER_ADDRESS ||
		relayerAddress ||
		DEFAULT_PASSKEY_DEPLOYER
	).trim();

	return {
		wasmHash,
		deployerAddress,
		ready: Boolean(relayerAddress && relayerAddress === deployerAddress),
	};
}

function getKeypair() {
	const raw = (process.env.STELLAR_SECRET_KEY || "").trim();
	if (!raw) {
		return null;
	}
	if (!StrKey.isValidEd25519SecretSeed(raw)) {
		throw new Error(
			"Invalid STELLAR_SECRET_KEY: expected a valid Stellar Ed25519 secret seed (S...)"
		);
	}
	return Keypair.fromSecret(raw);
}

function getRelayerAddress() {
	try {
		const kp = getKeypair();
		return kp ? kp.publicKey() : null;
	} catch {
		return null;
	}
}

function generateGuestAddress() {
	return Keypair.random().publicKey();
}

function isValidStellarAddress(addr) {
	if (typeof addr !== "string") return false;
	try {
		return (
			StrKey.isValidEd25519PublicKey(addr) || StrKey.isValidContract(addr)
		);
	} catch {
		return false;
	}
}

function parseGameHash(gameHash) {
	const clean = String(gameHash || "").replace(/^0x/, "");
	if (clean.length === 64 && /^[0-9a-fA-F]{64}$/.test(clean)) {
		return Buffer.from(clean, "hex");
	}
	throw new Error("Invalid gameHash: expected a 32-byte hex-encoded SHA-256 digest");
}

/**
 * Submit a verified score directly to the Soroban smart contract on Stellar.
 * Requires STELLAR_SECRET_KEY to be configured for the authorized relayer account.
 */
async function submitScoreOnChain({ player, score, difficulty, gameHash }) {
	if (!isValidStellarAddress(player)) {
		throw new Error("Invalid Stellar player address (expected G... StrKey)");
	}

	const keypair = getKeypair();
	if (!keypair) {
		throw new Error(
			"Relayer STELLAR_SECRET_KEY is not configured; skipping on-chain submission"
		);
	}

	const { rpcUrl, contractId, networkPassphrase } = getNetworkConfig();
	const safeDifficulty = Math.max(0, Math.min(Number(difficulty) || 0, 2));
	const safeScore = Math.max(0, Math.floor(Number(score) || 0));
	const hashBuffer = parseGameHash(gameHash);

	const server = new SorobanRpc.Server(rpcUrl);
	const contract = new Contract(contractId);
	const account = await server.getAccount(keypair.publicKey());

	const op = contract.call(
		"submit_score",
		nativeToScVal(player, { type: "address" }),
		nativeToScVal(safeScore, { type: "u32" }),
		nativeToScVal(safeDifficulty, { type: "u32" }),
		nativeToScVal(hashBuffer, { type: "bytes" })
	);

	const tx = new TransactionBuilder(account, {
		fee: "100000",
		networkPassphrase,
	})
		.addOperation(op)
		.setTimeout(30)
		.build();

	const preparedTx = await server.prepareTransaction(tx);
	preparedTx.sign(keypair);

	const sendResult = await server.sendTransaction(preparedTx);

	if (sendResult.status === "ERROR") {
		throw new Error(
			`Soroban RPC submission error: ${JSON.stringify(
				sendResult.errorResult || sendResult.errorResultXdr || sendResult
			)}`
		);
	}

	const txHash = sendResult.hash;

	// Poll Soroban RPC for transaction finality
	if (sendResult.status === "PENDING") {
		let getResponse = await server.getTransaction(txHash);
		let attempts = 0;
		while (getResponse.status === "NOT_FOUND" && attempts < 15) {
			await new Promise((resolve) => setTimeout(resolve, 1000));
			getResponse = await server.getTransaction(txHash);
			attempts += 1;
		}
		if (getResponse.status === "FAILED") {
			throw new Error(`Soroban transaction failed on-chain: ${txHash}`);
		}
	}

	return {
		txHash,
		status: "SUCCESS",
	};
}

/**
 * Helper to simulate read-only Soroban contract invocations without requiring a funded relayer key.
 */
async function simulateReadOnly(methodName, args = []) {
	const { rpcUrl, contractId, networkPassphrase } = getNetworkConfig();
	const server = new SorobanRpc.Server(rpcUrl);
	const contract = new Contract(contractId);

	const sourcePublicKey = getRelayerAddress() || generateGuestAddress();
	let account;
	try {
		account = await server.getAccount(sourcePublicKey);
	} catch {
		account = new StellarSdk.Account(sourcePublicKey, "0");
	}

	const op = contract.call(methodName, ...args);
	const tx = new TransactionBuilder(account, {
		fee: "100",
		networkPassphrase,
	})
		.addOperation(op)
		.setTimeout(30)
		.build();

	const simResult = await server.simulateTransaction(tx);
	if (simResult.result && simResult.result.retval) {
		return scValToNative(simResult.result.retval);
	}
	return null;
}

/**
 * Fetch global leaderboard from on-chain Soroban contract storage.
 */
async function getOnChainLeaderboard() {
	try {
		const parsed = await simulateReadOnly("get_leaderboard");
		if (Array.isArray(parsed)) {
			return parsed.map((item) => ({
				address: item.player,
				score: Number(item.score),
				difficulty: Number(item.difficulty),
				timestamp: Number(item.timestamp) * 1000,
			}));
		}
	} catch (err) {
		console.warn(
			"Could not fetch leaderboard directly via Soroban RPC:",
			err.message
		);
	}
	return null;
}

/**
 * Fetch per-player profile stats and achievement badges from on-chain Soroban storage.
 */
async function getPlayerStatsOnChain(player) {
	if (!isValidStellarAddress(player)) {
		return null;
	}
	try {
		const parsed = await simulateReadOnly("get_player_stats", [
			nativeToScVal(player, { type: "address" }),
		]);
		if (parsed && typeof parsed === "object") {
			return {
				gamesPlayed: Number(parsed.games_played || 0),
				totalScore: Number(parsed.total_score || 0),
				bestScore: Number(parsed.best_score || 0),
				bestEasy: Number(parsed.best_easy || 0),
				bestMedium: Number(parsed.best_medium || 0),
				bestHard: Number(parsed.best_hard || 0),
				lastPlayed: Number(parsed.last_played || 0) * 1000,
				achievementsMask: Number(parsed.achievements_mask || 0),
			};
		}
	} catch (err) {
		console.warn(
			"Could not fetch player stats directly via Soroban RPC:",
			err.message
		);
	}
	return null;
}

/**
 * Fetch global on-chain telemetry (current season, total verified games, pause flag, top score).
 */
async function getGlobalStatsOnChain() {
	try {
		const [totalGamesRaw, currentSeasonRaw, isPausedRaw, leaderboard] =
			await Promise.all([
				simulateReadOnly("get_total_games"),
				simulateReadOnly("get_current_season"),
				simulateReadOnly("is_paused"),
				getOnChainLeaderboard(),
			]);

		if (totalGamesRaw === null && currentSeasonRaw === null) {
			return null;
		}

		const topScore =
			Array.isArray(leaderboard) && leaderboard.length > 0
				? Number(leaderboard[0].score || 0)
				: 0;

		return {
			totalGames: Number(totalGamesRaw || 0),
			currentSeason: Number(currentSeasonRaw || 1),
			isPaused: Boolean(isPausedRaw),
			topScore,
			leaderboardCount: Array.isArray(leaderboard) ? leaderboard.length : 0,
		};
	} catch (err) {
		console.warn(
			"Could not fetch global stats directly via Soroban RPC:",
			err.message
		);
		return null;
	}
}

module.exports = {
	submitScoreOnChain,
	getOnChainLeaderboard,
	getPlayerStatsOnChain,
	getGlobalStatsOnChain,
	getNetworkConfig,
	getPasskeyConfig,
	getKeypair,
	isValidStellarAddress,
	getRelayerAddress,
	generateGuestAddress,
	parseGameHash,
};

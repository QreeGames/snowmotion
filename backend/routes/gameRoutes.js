const express = require("express");
const crypto = require("crypto");
const prisma = require("../services/prisma");
const {
	submitScoreOnChain,
	getOnChainLeaderboard,
	getPlayerStatsOnChain,
	getGlobalStatsOnChain,
	getNetworkConfig,
	getPasskeyConfig,
	generateGuestAddress,
	isValidStellarAddress,
} = require("../services/stellar");
const { createRateLimiter } = require("../middleware/rateLimit");
const {
	validateScorePayload,
	validateSessionTiming,
} = require("../validators/scoreValidator");

const router = express.Router();

// Start game session (supports connected Stellar wallets and frictionless guest play)
router.post("/start-game", createRateLimiter(20, 60000), async (req, res) => {
	try {
		let { player } = req.body || {};
		let isGuest = false;

		if (!player || player === "guest" || !isValidStellarAddress(player)) {
			player = generateGuestAddress();
			isGuest = true;
		}

		// Cryptographically secure 32-byte SHA-256 hex digest (Soroban BytesN<32>)
		const salt = crypto.randomBytes(32).toString("hex");
		const gameHash = crypto
			.createHash("sha256")
			.update(`${player}:${Date.now()}:${salt}`)
			.digest("hex");

		await prisma.gameSession.create({
			data: {
				gameHash,
				playerAddress: player.toUpperCase(),
			},
		});

		res.json({ gameHash, player, isGuest });
	} catch (error) {
		console.error("Start game error:", error);
		res.status(500).json({ error: "Failed to create game session" });
	}
});

// Submit score with server-side anti-cheat verification & Soroban relayer attestation
router.post("/submit-score", createRateLimiter(10, 60000), async (req, res) => {
	try {
		const { player, score, difficulty, gameHash } = req.body || {};

		const payloadCheck = validateScorePayload({
			player,
			score,
			difficulty,
			gameHash,
		});
		if (!payloadCheck.valid) {
			return res.status(400).json({ error: payloadCheck.error });
		}

		const { parsedScore, parsedDifficulty } = payloadCheck;

		const session = await prisma.gameSession.findUnique({
			where: { gameHash },
		});

		if (
			!session ||
			session.playerAddress.toUpperCase() !== player.toUpperCase()
		) {
			return res.status(400).json({ error: "Invalid game session" });
		}

		if (session.isUsed) {
			return res.status(400).json({ error: "Game session already used" });
		}

		const timingCheck = validateSessionTiming(session.createdAt, parsedScore);
		if (!timingCheck.valid) {
			return res.status(400).json({ error: timingCheck.error });
		}

		const timestamp = Math.floor(Date.now() / 1000);
		let txHash = null;
		try {
			const onChainResult = await submitScoreOnChain({
				player,
				score: parsedScore,
				difficulty: parsedDifficulty,
				gameHash,
			});
			txHash = onChainResult.txHash;
		} catch (chainErr) {
			console.warn("Soroban on-chain score submission notice:", chainErr.message);
		}

		await prisma.gameSession.update({
			where: { id: session.id },
			data: {
				isUsed: true,
				score: parsedScore,
				difficulty: parsedDifficulty,
				submittedAt: new Date(),
			},
		});

		res.json({
			success: true,
			txHash: txHash || null,
			timestamp,
			message: txHash
				? "Score verified and submitted to Stellar blockchain"
				: "Score verified and recorded",
		});
	} catch (error) {
		console.error("Error submitting score:", error);
		res.status(500).json({ error: "Failed to verify or submit score" });
	}
});

// Get leaderboard from Soroban contract (with SQLite/Turso Prisma fallback)
router.get("/leaderboard", async (req, res) => {
	try {
		const onChainLeaderboard = await getOnChainLeaderboard();
		if (onChainLeaderboard && onChainLeaderboard.length > 0) {
			return res.json(onChainLeaderboard);
		}

		const sessions = await prisma.gameSession.findMany({
			where: { isUsed: true, score: { not: null } },
			orderBy: { score: "desc" },
			take: 50,
		});

		const formatted = sessions.map((s) => ({
			address: s.playerAddress,
			score: s.score || 0,
			difficulty: s.difficulty ?? 1,
			timestamp: s.submittedAt ? new Date(s.submittedAt).getTime() : Date.now(),
		}));

		res.json(formatted);
	} catch (error) {
		console.error("Error fetching leaderboard:", error);
		res.status(500).json({ error: "Failed to fetch leaderboard" });
	}
});

// Get player profile stats & achievement badges (on-chain first, Prisma fallback)
router.get("/player/:address", async (req, res) => {
	try {
		const { address } = req.params;
		if (!isValidStellarAddress(address)) {
			return res
				.status(400)
				.json({ error: "Invalid Stellar public key (expected G...)" });
		}

		const onChainStats = await getPlayerStatsOnChain(address);
		if (onChainStats && onChainStats.gamesPlayed > 0) {
			return res.json({ address, source: "soroban", ...onChainStats });
		}

		const sessions = await prisma.gameSession.findMany({
			where: {
				playerAddress: address.toUpperCase(),
				isUsed: true,
				score: { not: null },
			},
			orderBy: { submittedAt: "desc" },
		});

		let totalScore = 0;
		let bestScore = 0;
		let bestEasy = 0;
		let bestMedium = 0;
		let bestHard = 0;
		let achievementsMask = 0;

		for (const s of sessions) {
			const sc = s.score || 0;
			const diff = s.difficulty ?? 1;
			totalScore += sc;
			if (sc > bestScore) bestScore = sc;
			if (diff === 0 && sc > bestEasy) bestEasy = sc;
			if (diff === 1 && sc > bestMedium) bestMedium = sc;
			if (diff === 2 && sc > bestHard) bestHard = sc;

			achievementsMask |= 1 << 0; // FIRST_GAME
			if (sc >= 25) achievementsMask |= 1 << 1;
			if (sc >= 50) achievementsMask |= 1 << 2;
			if (sc >= 100) achievementsMask |= 1 << 3;
			if (diff === 2 && sc >= 20) achievementsMask |= 1 << 4;
		}
		if (sessions.length >= 10) achievementsMask |= 1 << 5;

		res.json({
			address,
			source: "database",
			gamesPlayed: sessions.length,
			totalScore,
			bestScore,
			bestEasy,
			bestMedium,
			bestHard,
			lastPlayed:
				sessions[0]?.submittedAt
					? new Date(sessions[0].submittedAt).getTime()
					: 0,
			achievementsMask,
		});
	} catch (error) {
		console.error("Error fetching player stats:", error);
		res.status(500).json({ error: "Failed to fetch player stats" });
	}
});

let cachedStats = null;
let cachedStatsAt = 0;
const STATS_CACHE_TTL_MS = 15_000;

// Live global stats (Soroban contract first with 15s cache, Prisma fallback)
router.get("/stats", async (_req, res) => {
	try {
		const now = Date.now();
		if (cachedStats && now - cachedStatsAt < STATS_CACHE_TTL_MS) {
			return res.json(cachedStats);
		}

		const { network, contractId } = getNetworkConfig();
		const onChain = await getGlobalStatsOnChain();

		if (onChain) {
			const payload = {
				source: "soroban",
				network,
				contractId,
				...onChain,
				updatedAt: now,
			};
			cachedStats = payload;
			cachedStatsAt = now;
			return res.json(payload);
		}

		const [totalGames, topEntry] = await Promise.all([
			prisma.gameSession.count({
				where: { isUsed: true, score: { not: null } },
			}),
			prisma.gameSession.findFirst({
				where: { isUsed: true, score: { not: null } },
				orderBy: { score: "desc" },
				select: { score: true },
			}),
		]);

		const fallbackPayload = {
			source: "database",
			network,
			contractId,
			totalGames,
			currentSeason: 1,
			isPaused: false,
			topScore: topEntry?.score || 0,
			leaderboardCount: Math.min(totalGames, 50),
			updatedAt: now,
		};
		res.json(fallbackPayload);
	} catch (error) {
		console.error("Error fetching global stats:", error);
		res.status(500).json({ error: "Failed to fetch global stats" });
	}
});

// Expose public Stellar network, contract & @blue-stellar/passkey configuration
router.get("/config", (_req, res) => {
	const { network, networkPassphrase, rpcUrl, contractId } = getNetworkConfig();
	const passkey = getPasskeyConfig();
	res.json({
		network,
		networkPassphrase,
		rpcUrl,
		contractId,
		passkey,
	});
});

module.exports = router;

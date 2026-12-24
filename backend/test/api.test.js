const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { execSync } = require("node:child_process");
const { Keypair } = require("@stellar/stellar-sdk");

// Isolate test database & disable external relayer calls before importing server/prisma
const tmpDbPath = path.join(
	os.tmpdir(),
	`snowmotion-api-test-${process.pid}-${Date.now()}.db`
);
process.env.DATABASE_URL = `file:${tmpDbPath}`;
process.env.TURSO_AUTH_TOKEN = "";
process.env.STELLAR_SECRET_KEY = "";
process.env.RPC_URL = "http://127.0.0.1:1"; // fail-fast offline RPC so fallback is tested cleanly

execSync("npx prisma db push --skip-generate", {
	cwd: path.join(__dirname, ".."),
	env: process.env,
	stdio: "pipe",
});

const app = require("../server");
const prisma = require("../services/prisma");
const { resetRateLimits } = require("../middleware/rateLimit");

let server;
let baseUrl;

test.before(async () => {
	resetRateLimits();
	await new Promise((resolve) => {
		server = app.listen(0, "127.0.0.1", () => {
			const addr = server.address();
			baseUrl = `http://127.0.0.1:${addr.port}`;
			resolve();
		});
	});
});

test.after(async () => {
	if (server) {
		await new Promise((resolve) => server.close(resolve));
	}
	await prisma.$disconnect();
	for (const suffix of ["", "-journal", "-wal", "-shm"]) {
		const target = `${tmpDbPath}${suffix}`;
		if (fs.existsSync(target)) {
			fs.unlinkSync(target);
		}
	}
});

test("GET / and GET /api return service metadata and endpoint index", async () => {
	for (const route of ["/", "/api"]) {
		const res = await fetch(`${baseUrl}${route}`);
		assert.equal(res.status, 200);
		const body = await res.json();
		assert.match(body.service, /SnowMotion/i);
		assert.equal(body.network, "testnet");
		assert.ok(body.endpoints.stats);
		assert.ok(body.endpoints.passkeyDeploy);
	}
});

test("GET /api/health returns OK, security headers, and Stellar network metadata", async () => {
	const res = await fetch(`${baseUrl}/api/health`);
	assert.equal(res.status, 200);
	assert.equal(res.headers.get("x-content-type-options"), "nosniff");
	assert.equal(res.headers.get("x-frame-options"), "DENY");
	assert.equal(res.headers.get("x-powered-by"), null);
	const body = await res.json();
	assert.equal(body.status, "OK");
	assert.equal(body.network, "testnet");
	assert.equal(body.relayerConfigured, false);
	assert.ok(body.contractId);
});

test("GET /api/config returns Stellar network passphrase and contractId", async () => {
	const res = await fetch(`${baseUrl}/api/config`);
	assert.equal(res.status, 200);
	const body = await res.json();
	assert.equal(body.network, "testnet");
	assert.equal(body.networkPassphrase, "Test SDF Network ; September 2015");
	assert.ok(body.contractId);
});

test("POST /api/start-game creates valid guest Stellar identity when guest requested", async () => {
	const res = await fetch(`${baseUrl}/api/start-game`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ player: "guest" }),
	});
	assert.equal(res.status, 200);
	const body = await res.json();
	assert.equal(body.isGuest, true);
	assert.match(body.player, /^G[A-Z2-7]{55}$/);
	assert.match(body.gameHash, /^[0-9a-f]{64}$/);
});

test("Full session lifecycle: start -> anti-cheat reject -> valid submit -> replay reject -> stats & leaderboard", async () => {
	const player = Keypair.random().publicKey();

	// 1. Start session
	const startRes = await fetch(`${baseUrl}/api/start-game`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ player }),
	});
	assert.equal(startRes.status, 200);
	const { gameHash, isGuest } = await startRes.json();
	assert.equal(isGuest, false);

	// 2. Reject instant high score (anti-cheat burst check)
	const rapidRes = await fetch(`${baseUrl}/api/submit-score`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ player, score: 30, difficulty: 2, gameHash }),
	});
	assert.equal(rapidRes.status, 400);

	// 3. Backdate session creation by 30 seconds to simulate real gameplay
	await prisma.gameSession.update({
		where: { gameHash },
		data: { createdAt: new Date(Date.now() - 30_000) },
	});

	// 4. Valid submission succeeds
	const submitRes = await fetch(`${baseUrl}/api/submit-score`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ player, score: 30, difficulty: 2, gameHash }),
	});
	assert.equal(submitRes.status, 200);
	const submitBody = await submitRes.json();
	assert.equal(submitBody.success, true);

	// 5. Replay attack on same gameHash must be rejected
	const replayRes = await fetch(`${baseUrl}/api/submit-score`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ player, score: 30, difficulty: 2, gameHash }),
	});
	assert.equal(replayRes.status, 400);
	const replayBody = await replayRes.json();
	assert.match(replayBody.error, /already used/i);

	// 6. Player stats & achievements endpoint reflects the hard-mode 30pt run
	const statsRes = await fetch(`${baseUrl}/api/player/${player}`);
	assert.equal(statsRes.status, 200);
	const stats = await statsRes.json();
	assert.equal(stats.gamesPlayed, 1);
	assert.equal(stats.bestScore, 30);
	assert.equal(stats.bestHard, 30);
	// Badges: FIRST_GAME (1) | SCORE_25 (2) | HARD_VICTOR (16) = 19
	assert.equal(stats.achievementsMask, 19);

	// 7. Leaderboard returns recorded entry
	const lbRes = await fetch(`${baseUrl}/api/leaderboard`);
	assert.equal(lbRes.status, 200);
	const lb = await lbRes.json();
	assert.ok(Array.isArray(lb));
	assert.ok(lb.some((e) => e.address === player && e.score === 30));
});

test("GET /api/player/:address rejects invalid non-Stellar addresses", async () => {
	const res = await fetch(
		`${baseUrl}/api/player/0x742d35Cc6634C0532925a3b844Bc454e4438f44e`
	);
	assert.equal(res.status, 400);
});

test("GET /api/stats returns global season, contractId, and recorded game counts", async () => {
	const res = await fetch(`${baseUrl}/api/stats`);
	assert.equal(res.status, 200);
	const body = await res.json();
	assert.equal(body.network, "testnet");
	assert.ok(body.contractId);
	assert.equal(body.currentSeason, 1);
	assert.equal(body.isPaused, false);
	assert.ok(body.totalGames >= 1);
	assert.ok(body.topScore >= 30);
});

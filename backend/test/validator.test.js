const test = require("node:test");
const assert = require("node:assert/strict");
const { Keypair } = require("@stellar/stellar-sdk");
const {
	validateScorePayload,
	validateSessionTiming,
} = require("../validators/scoreValidator");
const {
	isValidStellarAddress,
	parseGameHash,
} = require("../services/stellar");

const validStellarAddr = Keypair.random().publicKey();
const validHash = "a".repeat(64);

test("isValidStellarAddress accepts G... public keys and C... smart accounts, rejects EVM/invalid addresses", () => {
	assert.equal(isValidStellarAddress(validStellarAddr), true);
	// Valid Soroban C... smart account / contract address
	assert.equal(
		isValidStellarAddress(
			"CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW"
		),
		true
	);
	assert.equal(isValidStellarAddress("0x742d35Cc6634C0532925a3b844Bc454e4438f44e"), false);
	assert.equal(isValidStellarAddress("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"), false);
	assert.equal(isValidStellarAddress("CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"), false);
	assert.equal(isValidStellarAddress("guest"), false);
	assert.equal(isValidStellarAddress(""), false);
	assert.equal(isValidStellarAddress(null), false);
});

test("parseGameHash decodes 32-byte hex digests and rejects malformed inputs", () => {
	const buf = parseGameHash(validHash);
	assert.equal(buf.length, 32);

	const prefixed = parseGameHash(`0x${validHash}`);
	assert.equal(prefixed.length, 32);

	assert.throws(() => parseGameHash("not-a-hash"), /Invalid gameHash/);
	assert.throws(() => parseGameHash("abcd"), /Invalid gameHash/);
});

test("validateScorePayload validates player, score, difficulty, and caps", () => {
	const ok = validateScorePayload({
		player: validStellarAddr,
		score: 42,
		difficulty: 1,
		gameHash: validHash,
	});
	assert.equal(ok.valid, true);
	assert.equal(ok.parsedScore, 42);
	assert.equal(ok.parsedDifficulty, 1);

	const evmFail = validateScorePayload({
		player: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
		score: 10,
		difficulty: 0,
		gameHash: validHash,
	});
	assert.equal(evmFail.valid, false);

	const negScore = validateScorePayload({
		player: validStellarAddr,
		score: -5,
		difficulty: 0,
		gameHash: validHash,
	});
	assert.equal(negScore.valid, false);

	const floatScore = validateScorePayload({
		player: validStellarAddr,
		score: 12.5,
		difficulty: 0,
		gameHash: validHash,
	});
	assert.equal(floatScore.valid, false);

	const badDiff = validateScorePayload({
		player: validStellarAddr,
		score: 10,
		difficulty: 3,
		gameHash: validHash,
	});
	assert.equal(badDiff.valid, false);

	const capExceeded = validateScorePayload({
		player: validStellarAddr,
		score: 501,
		difficulty: 2,
		gameHash: validHash,
	});
	assert.equal(capExceeded.valid, false);
});

test("validateSessionTiming enforces anti-cheat duration, rate, and expiration bounds", () => {
	const now = Date.now();

	// Realistic run: 30 seconds, score 24 (0.8 pts/sec)
	const realistic = validateSessionTiming(new Date(now - 30_000), 24, now);
	assert.equal(realistic.valid, true);
	assert.equal(realistic.elapsedSeconds, 30);

	// Suspiciously rapid burst: 2 seconds, score 8
	const burst = validateSessionTiming(new Date(now - 2_000), 8, now);
	assert.equal(burst.valid, false);
	assert.match(burst.error, /rapid/i);

	// Excessive rate: 10 seconds, score 80 (8 pts/sec > 6)
	const fast = validateSessionTiming(new Date(now - 10_000), 80, now);
	assert.equal(fast.valid, false);
	assert.match(fast.error, /rate exceeds/i);

	// Expired session: 35 minutes old
	const expired = validateSessionTiming(new Date(now - 35 * 60 * 1000), 15, now);
	assert.equal(expired.valid, false);
	assert.match(expired.error, /expired/i);
});

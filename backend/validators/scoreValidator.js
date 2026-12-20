const { isValidStellarAddress } = require("../services/stellar");

const VALID_DIFFICULTIES = [0, 1, 2];
const SESSION_TTL_SECONDS = 1800; // 30 minutes
const MIN_DURATION_FOR_HIGH_SCORE_SEC = 4;
const HIGH_SCORE_BURST_THRESHOLD = 5;
const MAX_SCORE_RATE_PER_SEC = 6;
const MAX_ALLOWED_SCORE = 500;

/**
 * Validate raw score submission request fields.
 * Returns { valid: true, parsedScore, parsedDifficulty } or { valid: false, error }.
 */
function validateScorePayload({ player, score, difficulty, gameHash }) {
	if (
		!player ||
		!isValidStellarAddress(player) ||
		score === undefined ||
		score === null ||
		difficulty === undefined ||
		difficulty === null ||
		!gameHash ||
		typeof gameHash !== "string"
	) {
		return {
			valid: false,
			error: "Missing or invalid required fields (valid Stellar G... address required)",
		};
	}

	const parsedScore = Number(score);
	const parsedDifficulty = Number(difficulty);

	if (!Number.isInteger(parsedScore) || parsedScore < 0) {
		return {
			valid: false,
			error: "Score must be a non-negative integer",
		};
	}

	if (!VALID_DIFFICULTIES.includes(parsedDifficulty)) {
		return {
			valid: false,
			error: "Difficulty must be 0 (easy), 1 (medium), or 2 (hard)",
		};
	}

	if (parsedScore > MAX_ALLOWED_SCORE) {
		return {
			valid: false,
			error: "Score exceeds maximum allowed threshold",
		};
	}

	return {
		valid: true,
		parsedScore,
		parsedDifficulty,
	};
}

/**
 * Validate gameplay duration and score pacing anti-cheat bounds.
 * Returns { valid: true, elapsedSeconds } or { valid: false, error }.
 */
function validateSessionTiming(createdAt, parsedScore, nowMs = Date.now()) {
	const createdAtMs = new Date(createdAt).getTime();
	const elapsedSeconds = Math.max(1, Math.floor((nowMs - createdAtMs) / 1000));

	if (elapsedSeconds > SESSION_TTL_SECONDS) {
		return {
			valid: false,
			error: "Game session has expired (max 30 minutes allowed)",
		};
	}

	if (
		elapsedSeconds < MIN_DURATION_FOR_HIGH_SCORE_SEC &&
		parsedScore > HIGH_SCORE_BURST_THRESHOLD
	) {
		return {
			valid: false,
			error: "Suspiciously rapid score submission detected",
		};
	}

	if (parsedScore > 10 && parsedScore / elapsedSeconds > MAX_SCORE_RATE_PER_SEC) {
		return {
			valid: false,
			error: "Score rate exceeds maximum realistic gameplay bounds",
		};
	}

	return {
		valid: true,
		elapsedSeconds,
	};
}

module.exports = {
	validateScorePayload,
	validateSessionTiming,
	VALID_DIFFICULTIES,
	SESSION_TTL_SECONDS,
	MAX_SCORE_RATE_PER_SEC,
	MAX_ALLOWED_SCORE,
};

import { describe, it, expect } from "vitest";
import {
	isValidStellarPublicKey,
	isValidStellarContractId,
	isValidStellarAddress,
} from "../stellarWallets";
import { ACHIEVEMENTS, decodeAchievements } from "../achievements";

describe("isValidStellarPublicKey", () => {
	it("accepts valid Stellar Ed25519 public keys with valid CRC16 checksum", () => {
		expect(
			isValidStellarPublicKey(
				"GBELXTVUSO745SBIL6OINE3FR3YB4BTXKOL5BY7LK6GC5AOQJCZOVMBX"
			)
		).toBe(true);
		expect(
			isValidStellarPublicKey(
				"GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7"
			)
		).toBe(true);
	});

	it("rejects keys with invalid checksum, EVM addresses, or malformed strings", () => {
		// Corrupted last character breaks CRC16 checksum
		expect(
			isValidStellarPublicKey(
				"GBELXTVUSO745SBIL6OINE3FR3YB4BTXKOL5BY7LK6GC5AOQJCZOVMBY"
			)
		).toBe(false);
		// Legacy EVM address must be rejected
		expect(
			isValidStellarPublicKey("0x742d35Cc6634C0532925a3b844Bc454e4438f44e")
		).toBe(false);
		// All-A dummy key has invalid checksum
		expect(
			isValidStellarPublicKey(
				"GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
			)
		).toBe(false);
		expect(isValidStellarPublicKey("")).toBe(false);
		expect(isValidStellarPublicKey("guest")).toBe(false);
	});
});

describe("isValidStellarContractId & isValidStellarAddress", () => {
	const validContractId =
		"CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW";
	const validPublicKey =
		"GCAXJR53Y636OU6IFQVHLDC2HEBCOIY2LHN4PUJ4ECMSLB2GHXBDOCLT";

	it("validates Soroban C... smart-account contract IDs including CRC16 checksum", () => {
		expect(isValidStellarContractId(validContractId)).toBe(true);
		// Corrupted last char breaks CRC16 checksum
		expect(
			isValidStellarContractId(
				"CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJX"
			)
		).toBe(false);
		expect(isValidStellarContractId(validPublicKey)).toBe(false);
	});

	it("isValidStellarAddress accepts both classic G... and passkey C... addresses", () => {
		expect(isValidStellarAddress(validPublicKey)).toBe(true);
		expect(isValidStellarAddress(validContractId)).toBe(true);
		expect(
			isValidStellarAddress("0x742d35Cc6634C0532925a3b844Bc454e4438f44e")
		).toBe(false);
		expect(isValidStellarAddress("invalid")).toBe(false);
	});
});

describe("decodeAchievements", () => {
	it("decodes Soroban achievement bitmasks accurately", () => {
		expect(decodeAchievements(0)).toEqual([]);

		// FIRST_GAME (1) | SCORE_25 (2) | HARD_VICTOR (16) = 19
		const unlocked = decodeAchievements(19);
		expect(unlocked.map((b) => b.id)).toEqual([
			"first_game",
			"score_25",
			"hard_victor",
		]);

		// All 6 achievements unlocked = 63
		expect(decodeAchievements(63)).toHaveLength(ACHIEVEMENTS.length);
	});
});

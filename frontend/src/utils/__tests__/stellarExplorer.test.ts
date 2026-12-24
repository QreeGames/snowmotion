import { describe, it, expect } from "vitest";
import {
	getStellarExplorerTxUrl,
	getStellarExplorerAddressUrl,
	isValidStellarTxHash,
	buildShareScoreText,
	buildXShareUrl,
} from "../stellarExplorer";

describe("stellarExplorer URL builders", () => {
	const classic = "GCAXJR53Y636OU6IFQVHLDC2HEBCOIY2LHN4PUJ4ECMSLB2GHXBDOCLT";
	const contract = "CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW";
	const txHash = "5f22b71808397c5847521d01aaccd0866cb1d23d0ad35978fc52163b694e5970";

	it("routes classic G... addresses to /account and C... smart accounts to /contract", () => {
		expect(getStellarExplorerAddressUrl(classic, "testnet")).toBe(
			`https://stellar.expert/explorer/testnet/account/${classic}`
		);
		expect(getStellarExplorerAddressUrl(contract, "testnet")).toBe(
			`https://stellar.expert/explorer/testnet/contract/${contract}`
		);
		expect(getStellarExplorerAddressUrl(contract, "mainnet")).toBe(
			`https://stellar.expert/explorer/public/contract/${contract}`
		);
	});

	it("builds transaction explorer URLs for testnet and mainnet", () => {
		expect(getStellarExplorerTxUrl(txHash, "testnet")).toBe(
			`https://stellar.expert/explorer/testnet/tx/${txHash}`
		);
		expect(getStellarExplorerTxUrl(txHash, "mainnet")).toBe(
			`https://stellar.expert/explorer/public/tx/${txHash}`
		);
	});

	it("validates 64-char hex Stellar transaction hashes", () => {
		expect(isValidStellarTxHash(txHash)).toBe(true);
		expect(isValidStellarTxHash(txHash.toUpperCase())).toBe(true);
		expect(isValidStellarTxHash("offchain-123")).toBe(false);
		expect(isValidStellarTxHash(null)).toBe(false);
		expect(isValidStellarTxHash(undefined)).toBe(false);
	});

	it("builds verified share text with Stellar Expert link when txHash is valid", () => {
		const text = buildShareScoreText({
			score: 74,
			difficulty: "hard",
			txHash,
			network: "testnet",
		});
		expect(text).toContain("I just scored 74 on HARD mode in SnowMotion on Stellar!");
		expect(text).toContain(
			`Verified on-chain: https://stellar.expert/explorer/testnet/tx/${txHash}`
		);
		expect(text).toContain("Play: https://snowmotion.vercel.app");
	});

	it("omits explorer link when txHash is absent or non-hex and encodes X intent URL", () => {
		const text = buildShareScoreText({
			score: 28,
			difficulty: "easy",
			txHash: "pending-ref",
			network: "testnet",
		});
		expect(text).not.toContain("Verified on-chain:");

		const xUrl = buildXShareUrl({
			score: 74,
			difficulty: "medium",
			txHash,
			network: "mainnet",
		});
		expect(xUrl.startsWith("https://x.com/intent/tweet?text=")).toBe(true);
		const decoded = decodeURIComponent(xUrl.split("?text=")[1]);
		expect(decoded).toContain("MEDIUM mode");
		expect(decoded).toContain(`/explorer/public/tx/${txHash}`);
	});
});

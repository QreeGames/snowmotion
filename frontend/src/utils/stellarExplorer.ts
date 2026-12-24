import { STELLAR_NETWORK } from "../config/blueConfig";

function explorerSegment(network?: string): "public" | "testnet" {
	const resolved = network || STELLAR_NETWORK;
	return resolved === "mainnet" || resolved === "public" ? "public" : "testnet";
}

/**
 * Returns the Stellar Expert URL for a 64-character hex transaction hash.
 */
export function getStellarExplorerTxUrl(
	txHash: string,
	network?: string
): string {
	return `https://stellar.expert/explorer/${explorerSegment(network)}/tx/${txHash}`;
}

/**
 * Returns the Stellar Expert URL for either a classic G... account (/account/...)
 * or a Soroban C... contract / Passkey Smart Account (/contract/...).
 */
export function getStellarExplorerAddressUrl(
	address: string,
	network?: string
): string {
	const pathType = address.startsWith("C") ? "contract" : "account";
	return `https://stellar.expert/explorer/${explorerSegment(network)}/${pathType}/${address}`;
}

/**
 * Checks whether a value is a 64-character hex Stellar transaction hash.
 */
export function isValidStellarTxHash(
	value: string | null | undefined
): value is string {
	return typeof value === "string" && /^[a-fA-F0-9]{64}$/.test(value);
}

export interface ShareScoreParams {
	score: number;
	difficulty: string;
	txHash?: string | null;
	network?: string;
	appUrl?: string;
}

const DEFAULT_APP_URL = "https://snowmotion.vercel.app";

/**
 * Builds a shareable plain-text proof string for a verified SnowMotion run.
 */
export function buildShareScoreText({
	score,
	difficulty,
	txHash,
	network,
	appUrl = DEFAULT_APP_URL,
}: ShareScoreParams): string {
	const mode = difficulty.trim().toUpperCase();
	const lines = [
		`I just scored ${score} on ${mode} mode in SnowMotion on Stellar!`,
	];
	if (isValidStellarTxHash(txHash)) {
		lines.push(`Verified on-chain: ${getStellarExplorerTxUrl(txHash, network)}`);
	}
	lines.push(`Play: ${appUrl}`);
	return lines.join("\n");
}

/**
 * Builds a pre-filled X (Twitter) intent URL for sharing a verified run.
 */
export function buildXShareUrl(params: ShareScoreParams): string {
	const text = buildShareScoreText(params);
	return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

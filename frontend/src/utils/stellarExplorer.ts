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

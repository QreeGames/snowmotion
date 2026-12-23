import { BlueClient, StellarWalletsKitAdapter } from "@blue-stellar/core";
import { PasskeyConnector, type SmartAccountDeployRequest } from "@blue-stellar/passkey";
import type { BlueConnectTheme } from "@blue-stellar/ui";
import { Networks } from "@stellar/stellar-sdk";

export const STELLAR_NETWORK =
	import.meta.env.VITE_STELLAR_NETWORK === "mainnet" ? "mainnet" : "testnet";

export const STELLAR_NETWORK_PASSPHRASE =
	STELLAR_NETWORK === "mainnet" ? Networks.PUBLIC : Networks.TESTNET;

export const STELLAR_RPC_URL =
	import.meta.env.VITE_RPC_URL ||
	(STELLAR_NETWORK === "mainnet"
		? "https://soroban-mainnet.stellar.org"
		: "https://soroban-testnet.stellar.org");

export const API_BASE_URL =
	import.meta.env.VITE_API_URL || "http://localhost:3001";

export const PASSKEY_WASM_HASH =
	import.meta.env.VITE_PASSKEY_WASM_HASH ||
	"dbd369b5e51d478b92952dc7e47a4735bf458de1746dc2bed3cbd1f89c4eba84";

export const PASSKEY_DEPLOYER =
	import.meta.env.VITE_PASSKEY_DEPLOYER ||
	"GCAXJR53Y636OU6IFQVHLDC2HEBCOIY2LHN4PUJ4ECMSLB2GHXBDOCLT";

/**
 * Neo-Brutalist theme configuration for @blue-stellar/ui ConnectButton, ConnectModal & AccountModal.
 */
export const SNOWMOTION_BLUE_THEME: BlueConnectTheme = {
	accentColor: "#FFE600",
	accentColorForeground: "#000000",
	backgroundColor: "#FFFDF0",
	color: "#000000",
	mutedColor: "#374151",
	borderColor: "#000000",
	borderWidth: "3px",
	borderRadius: "0px",
	boxShadow: "4px 4px 0px #000000",
	fontWeight: 900,
	letterSpacing: "0.04em",
	textTransform: "uppercase",
};

/**
 * Sends PasskeyConnector's smart-account deployment request to SnowMotion's
 * gasless relayer endpoint (/api/deploy-account).
 */
export async function deployPasskeyAccount(
	request: SmartAccountDeployRequest
): Promise<void> {
	const response = await fetch(`${API_BASE_URL}/api/deploy-account`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify(request),
	});

	if (!response.ok) {
		const payload = await response.json().catch(() => ({}));
		throw new Error(
			payload.error || `Passkey smart-account deployment failed (${response.status})`
		);
	}
}

/**
 * Creates a SnowMotion-configured BlueClient supporting:
 * 1. WebAuthn Passkey Smart Accounts (@blue-stellar/passkey) — FaceID / TouchID
 * 2. Stellar Wallets Kit (@blue-stellar/core) — Freighter, Albedo, xBull, LOBSTR, Rabet
 */
export function createSnowmotionBlueClient(): BlueClient {
	return new BlueClient({
		rpcUrl: STELLAR_RPC_URL,
		networkPassphrase: STELLAR_NETWORK_PASSPHRASE,
		network: STELLAR_NETWORK,
		connectors: [
			new PasskeyConnector({
				id: "passkey",
				name: "Passkey Smart Account",
				rpName: "SnowMotion",
				networkPassphrase: STELLAR_NETWORK_PASSPHRASE,
				rpcUrl: STELLAR_RPC_URL,
				wasmHash: PASSKEY_WASM_HASH,
				deployerAddress: PASSKEY_DEPLOYER,
				deploy: deployPasskeyAccount,
			}),
			new StellarWalletsKitAdapter({
				id: "stellar-kit",
				name: "Freighter / Stellar Wallets",
			}),
		],
	});
}

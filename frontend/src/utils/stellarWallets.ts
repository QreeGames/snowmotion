// Stellar Wallets Detection, Validation & Connection Engine
import {
	isConnected as isFreighterAvailable,
	requestAccess as requestFreighterAccess,
	getAddress as getFreighterAddress,
} from "@stellar/freighter-api";

export interface StellarWalletOption {
	id: string;
	name: string;
	icon: string;
	description: string;
	isInstalled?: boolean;
	downloadUrl: string;
	type: "extension" | "web" | "mobile";
}

export interface MobileStellarWallet {
	id: string;
	name: string;
	icon: string;
	badge: string;
	description: string;
	url: string;
	iosUrl?: string;
	androidUrl?: string;
}

interface XBullWindow {
	xBullSDK?: {
		connect: (permissions: {
			canRequestPublicKey?: boolean;
			canRequestSign?: boolean;
		}) => Promise<void>;
		getPublicKey: () => Promise<string>;
	};
	xbull?: {
		getPublicKey?: () => Promise<string>;
	};
	freighter?: unknown;
	rabet?: unknown;
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const ED25519_PUBLIC_KEY_VERSION = 6 << 3; // 48 (0x30) -> 'G'
const CONTRACT_ID_VERSION = 2 << 3; // 16 (0x10) -> 'C'

function crc16XModem(bytes: Uint8Array): number {
	let crc = 0x0000;
	for (let i = 0; i < bytes.length; i++) {
		let code = (crc >>> 8) & 0xff;
		code ^= bytes[i] & 0xff;
		code ^= code >>> 4;
		crc = (crc << 8) & 0xffff;
		crc ^= code;
		code = (code << 5) & 0xffff;
		crc ^= code;
		code = (code << 7) & 0xffff;
		crc ^= code;
	}
	return crc & 0xffff;
}

function decodeBase32(input: string): Uint8Array | null {
	if (input.length !== 56) return null;
	const output = new Uint8Array(35);
	let buffer = 0;
	let bitsLeft = 0;
	let outIdx = 0;

	for (let i = 0; i < input.length; i++) {
		const val = BASE32_ALPHABET.indexOf(input[i]);
		if (val === -1) return null;
		buffer = (buffer << 5) | val;
		bitsLeft += 5;
		if (bitsLeft >= 8) {
			bitsLeft -= 8;
			output[outIdx++] = (buffer >>> bitsLeft) & 0xff;
		}
	}

	return outIdx === 35 ? output : null;
}

/**
 * Validates a Stellar Ed25519 public key (G...) including version byte and CRC16-XModem checksum.
 */
export function isValidStellarPublicKey(address: string): boolean {
	if (typeof address !== "string" || !/^G[A-Z2-7]{55}$/.test(address)) {
		return false;
	}
	const decoded = decodeBase32(address);
	if (!decoded || decoded[0] !== ED25519_PUBLIC_KEY_VERSION) {
		return false;
	}
	const payload = decoded.subarray(0, 33);
	const expectedChecksum = crc16XModem(payload);
	const actualChecksum = decoded[33] | (decoded[34] << 8);
	return expectedChecksum === actualChecksum;
}

/**
 * Validates a Soroban contract / Passkey Smart Account address (C...) including CRC16-XModem checksum.
 */
export function isValidStellarContractId(address: string): boolean {
	if (typeof address !== "string" || !/^C[A-Z2-7]{55}$/.test(address)) {
		return false;
	}
	const decoded = decodeBase32(address);
	if (!decoded || decoded[0] !== CONTRACT_ID_VERSION) {
		return false;
	}
	const payload = decoded.subarray(0, 33);
	const expectedChecksum = crc16XModem(payload);
	const actualChecksum = decoded[33] | (decoded[34] << 8);
	return expectedChecksum === actualChecksum;
}

/**
 * Validates either a classic Stellar Ed25519 public key (G...) or a Soroban smart-account contract ID (C...).
 */
export function isValidStellarAddress(address: string): boolean {
	return isValidStellarPublicKey(address) || isValidStellarContractId(address);
}

export const MOBILE_STELLAR_WALLETS: MobileStellarWallet[] = [
	{
		id: "lobstr",
		name: "LOBSTR Wallet",
		icon: "L",
		badge: "Popular",
		description: "Leading mobile wallet for Stellar Lumens (XLM) & Stellar assets.",
		url: "https://lobstr.co",
		iosUrl: "https://apps.apple.com/app/lobstr-stellar-lumens-wallet/id1404357892",
		androidUrl: "https://play.google.com/store/apps/details?id=com.lobstr.client",
	},
	{
		id: "freighter-mobile",
		name: "Freighter Mobile",
		icon: "F",
		badge: "Official SDF",
		description: "Official self-custody wallet created by the Stellar Development Foundation.",
		url: "https://www.freighter.app",
		iosUrl: "https://apps.apple.com/app/freighter-wallet/id6475765715",
		androidUrl: "https://play.google.com/store/apps/details?id=app.freighter.mobile",
	},
	{
		id: "albedo",
		name: "Albedo Web Signer",
		icon: "A",
		badge: "Instant Web",
		description: "Zero install needed! Works on any mobile or desktop browser via secure popup.",
		url: "https://albedo.link",
	},
	{
		id: "xbull",
		name: "xBull Wallet",
		icon: "X",
		badge: "Open Source",
		description: "Multi-platform open-source Stellar wallet for power users.",
		url: "https://xbull.app",
		iosUrl: "https://apps.apple.com/app/xbull-wallet/id1605315570",
		androidUrl: "https://play.google.com/store/apps/details?id=com.xbull.app",
	},
];

/**
 * Detect installed Stellar browser extensions
 */
export async function detectExtensions(): Promise<{
	freighter: boolean;
	xbull: boolean;
	rabet: boolean;
}> {
	let freighter = false;
	try {
		const res = await isFreighterAvailable();
		freighter = Boolean(typeof res === "boolean" ? res : res?.isConnected);
	} catch {
		freighter =
			typeof window !== "undefined" &&
			Boolean((window as unknown as XBullWindow).freighter);
	}

	const win = typeof window !== "undefined" ? (window as unknown as XBullWindow) : null;
	const xbull = Boolean(win?.xBullSDK || win?.xbull);
	const rabet = Boolean(win?.rabet);

	return { freighter, xbull, rabet };
}

/**
 * Connect to Freighter Extension
 */
export async function connectFreighter(): Promise<string> {
	try {
		const access = await requestFreighterAccess();
		if (access && typeof access === "object" && access.address) {
			return access.address;
		}

		const addr = await getFreighterAddress();
		if (addr && typeof addr === "object" && addr.address) {
			return addr.address;
		}
		if (typeof addr === "string" && addr) {
			return addr;
		}

		throw new Error("Unable to retrieve public key from Freighter");
	} catch (err) {
		const msg = err instanceof Error ? err.message : String(err);
		throw new Error(`Freighter error: ${msg}. Make sure Freighter extension is unlocked.`);
	}
}

/**
 * Connect to xBull Browser Extension
 */
export async function connectXBull(): Promise<string> {
	if (typeof window === "undefined") {
		throw new Error("Window not available");
	}
	const win = window as unknown as XBullWindow;

	try {
		if (win.xBullSDK) {
			await win.xBullSDK.connect({ canRequestPublicKey: true });
			const pubkey = await win.xBullSDK.getPublicKey();
			if (pubkey && isValidStellarPublicKey(pubkey)) {
				return pubkey;
			}
		} else if (win.xbull?.getPublicKey) {
			const pubkey = await win.xbull.getPublicKey();
			if (pubkey && isValidStellarPublicKey(pubkey)) {
				return pubkey;
			}
		}
		throw new Error("xBull wallet extension not detected or returned an invalid key");
	} catch (err) {
		const msg = err instanceof Error ? err.message : String(err);
		throw new Error(`xBull error: ${msg}`);
	}
}

/**
 * Connect to Albedo Web Signer using official @albedo-link/intent SDK (lazy-loaded)
 */
export async function connectAlbedo(): Promise<string> {
	if (typeof window === "undefined") {
		throw new Error("Window not available");
	}

	const { default: albedo } = await import("@albedo-link/intent");
	const token = albedo.generateRandomToken();
	const result = await albedo.publicKey({ token });

	if (!result?.pubkey || !isValidStellarPublicKey(result.pubkey)) {
		throw new Error("Albedo did not return a valid Stellar public key");
	}

	return result.pubkey;
}

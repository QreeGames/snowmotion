import { describe, it, expect } from "vitest";
import {
	getStellarExplorerTxUrl,
	getStellarExplorerAddressUrl,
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
});

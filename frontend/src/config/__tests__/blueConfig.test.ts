import { describe, it, expect } from "vitest";
import {
	createSnowmotionBlueClient,
	SNOWMOTION_BLUE_THEME,
	STELLAR_NETWORK_PASSPHRASE,
	PASSKEY_WASM_HASH,
	PASSKEY_DEPLOYER,
} from "../blueConfig";
import { isValidStellarPublicKey } from "../../utils/stellarWallets";

describe("@blue-stellar SDK configuration", () => {
	it("creates a BlueClient with PasskeyConnector and StellarWalletsKitAdapter", () => {
		const client = createSnowmotionBlueClient();
		const connectors = client.getConnectors();
		const ids = connectors.map((c) => c.id);

		expect(ids).toContain("passkey");
		expect(ids).toContain("stellar-kit");
		expect(client.getNetworkPassphrase()).toBe(STELLAR_NETWORK_PASSPHRASE);
	});

	it("configures valid passkey WASM hash and deployer StrKey", () => {
		expect(PASSKEY_WASM_HASH).toMatch(/^[0-9a-f]{64}$/);
		expect(isValidStellarPublicKey(PASSKEY_DEPLOYER)).toBe(true);
	});

	it("defines SnowMotion Neo-Brutalist BlueConnectTheme tokens", () => {
		expect(SNOWMOTION_BLUE_THEME.accentColor).toBe("#FFE600");
		expect(SNOWMOTION_BLUE_THEME.borderColor).toBe("#000000");
		expect(SNOWMOTION_BLUE_THEME.borderRadius).toBe("0px");
	});
});

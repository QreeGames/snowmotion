const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { Keypair, Networks } = require("@stellar/stellar-sdk");
const { deriveSmartAccountAddress } = require("@blue-stellar/passkey");
const passkeyRoutes = require("../routes/passkeyRoutes");
const { resetRateLimits } = require("../middleware/rateLimit");

let server;
let baseUrl;
const originalSecret = process.env.STELLAR_SECRET_KEY;
const originalDeployer = process.env.PASSKEY_DEPLOYER_ADDRESS;

test.before(async () => {
	resetRateLimits();
	const app = express();
	app.use(express.json());
	app.use("/api", passkeyRoutes);

	await new Promise((resolve) => {
		server = app.listen(0, "127.0.0.1", () => {
			const addr = server.address();
			baseUrl = `http://127.0.0.1:${addr.port}`;
			resolve();
		});
	});
});

test.after(async () => {
	process.env.STELLAR_SECRET_KEY = originalSecret || "";
	if (originalDeployer === undefined) {
		delete process.env.PASSKEY_DEPLOYER_ADDRESS;
	} else {
		process.env.PASSKEY_DEPLOYER_ADDRESS = originalDeployer;
	}
	if (server) {
		await new Promise((resolve) => server.close(resolve));
	}
});

test("GET /api/deploy-account reports readiness and public passkey metadata", async () => {
	process.env.STELLAR_SECRET_KEY = "";
	const res = await fetch(`${baseUrl}/api/deploy-account`);
	assert.equal(res.status, 200);
	const body = await res.json();
	assert.equal(body.ready, false);
	assert.equal(body.network, "testnet");
	assert.match(body.wasmHash, /^[0-9a-f]{64}$/);
	assert.match(body.deployerAddress, /^G[A-Z2-7]{55}$/);
});

test("POST /api/deploy-account returns 503 when relayer secret is unset", async () => {
	resetRateLimits();
	process.env.STELLAR_SECRET_KEY = "";
	const res = await fetch(`${baseUrl}/api/deploy-account`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({}),
	});
	assert.equal(res.status, 503);
});

test("POST /api/deploy-account validates secp256r1 key, salt, and derived contractId", async () => {
	resetRateLimits();
	const kp = Keypair.random();
	process.env.STELLAR_SECRET_KEY = kp.secret();
	process.env.PASSKEY_DEPLOYER_ADDRESS = kp.publicKey();

	// Invalid publicKeyHex
	const badKey = await fetch(`${baseUrl}/api/deploy-account`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			contractId: "C...",
			publicKeyHex: "abcd",
			saltHex: "11".repeat(32),
			deployerAddress: kp.publicKey(),
			networkPassphrase: Networks.TESTNET,
		}),
	});
	assert.equal(badKey.status, 400);

	// Mismatched contractId vs derived smart account address
	const saltHex = "22".repeat(32);
	const derived = deriveSmartAccountAddress({
		deployerAddress: kp.publicKey(),
		salt: Buffer.from(saltHex, "hex"),
		networkPassphrase: Networks.TESTNET,
	});
	assert.match(derived, /^C[A-Z2-7]{55}$/);

	const mismatch = await fetch(`${baseUrl}/api/deploy-account`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			contractId: "CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW",
			publicKeyHex: `04${"ab".repeat(64)}`,
			saltHex,
			deployerAddress: kp.publicKey(),
			networkPassphrase: Networks.TESTNET,
		}),
	});
	assert.equal(mismatch.status, 400);
	const mismatchBody = await mismatch.json();
	assert.match(mismatchBody.error, /does not match/i);
});

const express = require("express");
const {
	TransactionBuilder,
	rpc: SorobanRpc,
	xdr,
	Address,
} = require("@stellar/stellar-sdk");
const {
	buildDeploySmartAccountOperation,
	deriveSmartAccountAddress,
} = require("@blue-stellar/passkey");
const {
	getKeypair,
	getNetworkConfig,
	getPasskeyConfig,
} = require("../services/stellar");
const { createRateLimiter } = require("../middleware/rateLimit");

const router = express.Router();

const HEX_65 = /^[0-9a-fA-F]{130}$/;
const HEX_32 = /^[0-9a-fA-F]{64}$/;
const CONFIRM_TIMEOUT_MS = 30_000;

async function contractExists(server, contractId) {
	const key = xdr.LedgerKey.contractData(
		new xdr.LedgerKeyContractData({
			contract: Address.fromString(contractId).toScAddress(),
			key: xdr.ScVal.scvLedgerKeyContractInstance(),
			durability: xdr.ContractDataDurability.persistent,
		})
	);
	const { entries } = await server.getLedgerEntries(key);
	return Array.isArray(entries) && entries.length > 0;
}

/**
 * GET /api/deploy-account
 * Health/readiness endpoint for @blue-stellar/passkey smart-account deployment.
 */
router.get("/deploy-account", (_req, res) => {
	const { wasmHash, deployerAddress, ready } = getPasskeyConfig();
	const { network, networkPassphrase } = getNetworkConfig();

	res.json({
		ready,
		network,
		networkPassphrase,
		deployerAddress,
		wasmHash,
		message: ready
			? "Passkey smart-account deployment is ready."
			: "Set STELLAR_SECRET_KEY matching deployerAddress to enable sponsored passkey deployment.",
	});
});

/**
 * POST /api/deploy-account
 * Sponsored Soroban deployment callback for @blue-stellar/passkey PasskeyConnector.
 * Reconstructs the createCustomContract operation server-side from publicKeyHex + saltHex
 * so this route can only deploy verified @blue-stellar/passkey smart accounts.
 */
router.post(
	"/deploy-account",
	createRateLimiter(5, 60_000),
	async (req, res) => {
		try {
			const deployer = getKeypair();
			const { wasmHash, deployerAddress } = getPasskeyConfig();
			const { rpcUrl, networkPassphrase } = getNetworkConfig();

			if (!deployer) {
				return res.status(503).json({
					error:
						"Passkey smart-account deployment is not configured on this server (missing STELLAR_SECRET_KEY).",
				});
			}

			if (deployer.publicKey() !== deployerAddress) {
				return res.status(503).json({
					error:
						"Configured relayer key does not match PASSKEY_DEPLOYER_ADDRESS.",
				});
			}

			const {
				contractId,
				publicKeyHex,
				saltHex,
				deployerAddress: reqDeployer,
				networkPassphrase: reqPassphrase,
			} = req.body || {};

			if (typeof publicKeyHex !== "string" || !HEX_65.test(publicKeyHex)) {
				return res.status(400).json({
					error:
						"publicKeyHex must be a 65-byte uncompressed secp256r1 public key in hex.",
				});
			}

			if (typeof saltHex !== "string" || !HEX_32.test(saltHex)) {
				return res.status(400).json({
					error: "saltHex must be a 32-byte hex string.",
				});
			}

			if (reqDeployer !== deployerAddress || reqPassphrase !== networkPassphrase) {
				return res.status(400).json({
					error: "Request was built for a different deployer or Stellar network.",
				});
			}

			const salt = Buffer.from(saltHex, "hex");
			const expectedContractId = deriveSmartAccountAddress({
				deployerAddress,
				salt,
				networkPassphrase,
			});

			if (contractId !== expectedContractId) {
				return res.status(400).json({
					error: "contractId does not match the provided deployer and salt.",
				});
			}

			const server = new SorobanRpc.Server(rpcUrl);

			if (await contractExists(server, expectedContractId)) {
				return res.json({
					contractId: expectedContractId,
					alreadyDeployed: true,
				});
			}

			const operation = buildDeploySmartAccountOperation({
				deployerAddress,
				wasmHash,
				salt,
				publicKeyBytes: Buffer.from(publicKeyHex, "hex"),
			});

			const sourceAccount = await server.getAccount(deployerAddress);
			const tx = await server.prepareTransaction(
				new TransactionBuilder(sourceAccount, {
					fee: "100000",
					networkPassphrase,
				})
					.addOperation(operation)
					.setTimeout(60)
					.build()
			);
			tx.sign(deployer);

			const sent = await server.sendTransaction(tx);
			if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
				return res.status(502).json({
					error: `Soroban RPC rejected smart-account deployment (${sent.status}).`,
				});
			}

			const deadline = Date.now() + CONFIRM_TIMEOUT_MS;
			while (Date.now() < deadline) {
				const result = await server.getTransaction(sent.hash);
				if (result.status === "SUCCESS") {
					return res.json({
						contractId: expectedContractId,
						hash: sent.hash,
					});
				}
				if (result.status === "FAILED") {
					return res.status(502).json({
						error: "Smart-account deployment transaction failed on-chain.",
						hash: sent.hash,
					});
				}
				await new Promise((resolve) => setTimeout(resolve, 1000));
			}

			return res.status(504).json({
				error: "Smart-account deployment timed out waiting for confirmation.",
				hash: sent.hash,
			});
		} catch (error) {
			console.error("Passkey smart-account deploy error:", error);
			return res.status(502).json({
				error: `Smart-account deployment failed: ${error.message || "unknown error"}`,
			});
		}
	}
);

module.exports = router;

const express = require("express");
const { getNetworkConfig, getRelayerAddress } = require("../services/stellar");
const pkg = require("../package.json");

const router = express.Router();

function buildServiceIndex() {
	const { network, contractId } = getNetworkConfig();
	return {
		service: "SnowMotion Relayer & Anti-Cheat API",
		version: pkg.version,
		network,
		contractId,
		relayerConfigured: Boolean(getRelayerAddress()),
		endpoints: {
			health: "GET /api/health",
			config: "GET /api/config",
			stats: "GET /api/stats",
			leaderboard: "GET /api/leaderboard",
			playerStats: "GET /api/player/:address",
			startGame: "POST /api/start-game",
			submitScore: "POST /api/submit-score",
			passkeyDeploy: "GET|POST /api/deploy-account",
		},
		repository: "https://github.com/QreeGames/snowmotion",
	};
}

router.get("/", (_req, res) => {
	res.json(buildServiceIndex());
});

router.get("/health", (_req, res) => {
	const { network, contractId } = getNetworkConfig();
	res.json({
		status: "OK",
		network,
		contractId,
		relayerConfigured: Boolean(getRelayerAddress()),
		timestamp: Date.now(),
	});
});

module.exports = router;
module.exports.buildServiceIndex = buildServiceIndex;

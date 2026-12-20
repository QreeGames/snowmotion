const express = require("express");
const { getNetworkConfig, getRelayerAddress } = require("../services/stellar");

const router = express.Router();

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

const express = require("express");
const cors = require("cors");
require("dotenv").config();

const gameRoutes = require("./routes/gameRoutes");
const healthRoutes = require("./routes/healthRoutes");
const passkeyRoutes = require("./routes/passkeyRoutes");
const { securityHeaders } = require("./middleware/securityHeaders");
const { getRelayerAddress, getNetworkConfig } = require("./services/stellar");

const app = express();
const PORT = process.env.PORT || 3001;
app.disable("x-powered-by");
app.use(securityHeaders);

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
	.split(",")
	.map((o) => o.trim())
	.filter(Boolean);

app.use(
	cors({
		origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
	})
);
app.use(express.json({ limit: "64kb" }));

app.get("/", (_req, res) => {
	res.json(healthRoutes.buildServiceIndex());
});

app.use("/api", healthRoutes);
app.use("/api", gameRoutes);
app.use("/api", passkeyRoutes);

if (require.main === module) {
	app.listen(PORT, () => {
		const { network, contractId } = getNetworkConfig();
		const relayer = getRelayerAddress();
		console.log(`SnowMotion backend running on port ${PORT} (${network})`);
		console.log(`Contract address: ${contractId}`);
		if (relayer) {
			console.log(`Relayer address: ${relayer}`);
		} else {
			console.log("Relayer key not configured — running in DB-only verification mode");
		}
	});
}

module.exports = app;

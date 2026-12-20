const { PrismaClient } = require("@prisma/client");
const { PrismaLibSql } = require("@prisma/adapter-libsql");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

let prisma;

function resolveDatabaseUrl(rawUrl) {
	if (!rawUrl) {
		const defaultPath = path.join(__dirname, "../prisma/dev.db");
		return `file:${defaultPath}`;
	}
	if (rawUrl.startsWith("file:./") || rawUrl.startsWith("file:../")) {
		const relPath = rawUrl.slice("file:".length);
		const absPath = path.resolve(path.join(__dirname, "../prisma"), relPath);
		return `file:${absPath}`;
	}
	return rawUrl;
}

function getPrismaClient() {
	const rawUrl = process.env.DATABASE_URL || "file:./dev.db";
	const rawToken = process.env.TURSO_AUTH_TOKEN;

	const url = resolveDatabaseUrl(rawUrl);
	let authToken = rawToken;

	// Extract authToken from URL query parameter if present
	if (url.includes("authToken=")) {
		try {
			const parsed = new URL(url);
			authToken = parsed.searchParams.get("authToken") || rawToken;
		} catch {
			// keep existing token
		}
	}

	const config = { url };
	if (authToken && !url.startsWith("file:")) {
		config.authToken = authToken;
	}

	const adapter = new PrismaLibSql(config);
	return new PrismaClient({ adapter });
}

if (process.env.NODE_ENV === "production") {
	prisma = getPrismaClient();
} else {
	if (!global.__db) {
		global.__db = getPrismaClient();
	}
	prisma = global.__db;
}

module.exports = prisma;

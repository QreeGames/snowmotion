const rateLimits = new Map();

function pruneExpiredEntries(now) {
	if (rateLimits.size < 1000) return;
	for (const [key, record] of rateLimits.entries()) {
		if (now > record.resetTime) {
			rateLimits.delete(key);
		}
	}
}

function createRateLimiter(limit = 10, windowMs = 60000) {
	return (req, res, next) => {
		const forwarded = req.headers["x-forwarded-for"];
		const ip =
			(typeof forwarded === "string" ? forwarded.split(",")[0].trim() : null) ||
			req.ip ||
			"127.0.0.1";
		const key = `${req.path}:${ip}`;
		const now = Date.now();

		pruneExpiredEntries(now);

		const record = rateLimits.get(key) || {
			count: 0,
			resetTime: now + windowMs,
		};

		if (now > record.resetTime) {
			record.count = 1;
			record.resetTime = now + windowMs;
		} else {
			record.count += 1;
		}
		rateLimits.set(key, record);

		if (record.count > limit) {
			return res.status(429).json({
				error: "Too many requests. Please slow down.",
				retryAfterMs: Math.max(0, record.resetTime - now),
			});
		}

		next();
	};
}

function resetRateLimits() {
	rateLimits.clear();
}

module.exports = {
	createRateLimiter,
	resetRateLimits,
};

const test = require("node:test");
const assert = require("node:assert/strict");
const { createRateLimiter, resetRateLimits } = require("../middleware/rateLimit");

function mockRes() {
	return {
		statusCode: 200,
		body: null,
		status(code) {
			this.statusCode = code;
			return this;
		},
		json(payload) {
			this.body = payload;
			return this;
		},
	};
}

test("createRateLimiter allows requests up to limit and rejects excess with 429", () => {
	resetRateLimits();
	const limiter = createRateLimiter(2, 60_000);
	const req = { path: "/api/test", ip: "10.0.0.1", headers: {} };

	let nextCalls = 0;
	const next = () => {
		nextCalls += 1;
	};

	limiter(req, mockRes(), next);
	limiter(req, mockRes(), next);
	assert.equal(nextCalls, 2);

	const blockedRes = mockRes();
	limiter(req, blockedRes, next);
	assert.equal(nextCalls, 2);
	assert.equal(blockedRes.statusCode, 429);
	assert.match(blockedRes.body.error, /Too many requests/i);
	assert.equal(typeof blockedRes.body.retryAfterMs, "number");
});

test("createRateLimiter tracks different IPs independently", () => {
	resetRateLimits();
	const limiter = createRateLimiter(1, 60_000);
	let nextCalls = 0;
	const next = () => {
		nextCalls += 1;
	};

	limiter({ path: "/api/x", ip: "10.0.0.1", headers: {} }, mockRes(), next);
	limiter({ path: "/api/x", ip: "10.0.0.2", headers: {} }, mockRes(), next);
	assert.equal(nextCalls, 2);
});

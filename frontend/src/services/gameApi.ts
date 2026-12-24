export interface GameSession {
	gameHash: string;
	player?: string;
	isGuest?: boolean;
}

export interface SubmitScoreRequest {
	player: string;
	score: number;
	difficulty: number; // 0=easy, 1=medium, 2=hard
	gameHash: string;
}

export interface SubmitScoreResponse {
	success: boolean;
	txHash: string;
	message: string;
}

export interface LeaderboardEntry {
	address: string;
	score: number;
	difficulty: number;
	timestamp: number;
}

export interface PlayerStatsResponse {
	address: string;
	source: "soroban" | "database";
	gamesPlayed: number;
	totalScore: number;
	bestScore: number;
	bestEasy: number;
	bestMedium: number;
	bestHard: number;
	lastPlayed: number;
	achievementsMask: number;
}

export interface ContractConfigResponse {
	network: "testnet" | "mainnet";
	networkPassphrase: string;
	rpcUrl: string;
	contractId: string;
}

export interface GlobalStatsResponse {
	source: "soroban" | "database";
	network: "testnet" | "mainnet";
	contractId: string;
	totalGames: number;
	currentSeason: number;
	isPaused: boolean;
	topScore: number;
	leaderboardCount: number;
	updatedAt: number;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

export const gameApi = {
	async startGame(player?: string): Promise<GameSession> {
		const response = await fetch(`${API_BASE_URL}/api/start-game`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ player: player || "guest" }),
		});

		if (!response.ok) {
			throw new Error("Failed to start game session");
		}

		return response.json();
	},

	async submitScore(request: SubmitScoreRequest): Promise<SubmitScoreResponse> {
		const response = await fetch(`${API_BASE_URL}/api/submit-score`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify(request),
		});

		if (!response.ok) {
			const error = await response.json();
			throw new Error(error.error || "Failed to submit score");
		}

		return response.json();
	},

	async getLeaderboard(): Promise<LeaderboardEntry[]> {
		const response = await fetch(`${API_BASE_URL}/api/leaderboard`);
		if (!response.ok) {
			throw new Error("Failed to fetch leaderboard");
		}
		return response.json();
	},

	async getPlayerStats(address: string): Promise<PlayerStatsResponse | null> {
		try {
			const response = await fetch(
				`${API_BASE_URL}/api/player/${encodeURIComponent(address)}`
			);
			if (!response.ok) return null;
			return response.json();
		} catch {
			return null;
		}
	},

	async getContractConfig(): Promise<ContractConfigResponse | null> {
		try {
			const response = await fetch(`${API_BASE_URL}/api/config`);
			if (!response.ok) return null;
			return response.json();
		} catch {
			return null;
		}
	},

	async getGlobalStats(): Promise<GlobalStatsResponse | null> {
		try {
			const response = await fetch(`${API_BASE_URL}/api/stats`);
			if (!response.ok) return null;
			return response.json();
		} catch {
			return null;
		}
	},
};

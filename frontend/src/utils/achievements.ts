export interface AchievementBadge {
	bit: number;
	id: string;
	label: string;
	requirement: string;
	color: string;
}

export const ACHIEVEMENTS: AchievementBadge[] = [
	{
		bit: 1 << 0,
		id: "first_game",
		label: "FIRST RUN",
		requirement: "Record your first verified game on Stellar",
		color: "#00F0FF",
	},
	{
		bit: 1 << 1,
		id: "score_25",
		label: "25+ CLUB",
		requirement: "Score 25+ points in a single game",
		color: "#00FF66",
	},
	{
		bit: 1 << 2,
		id: "score_50",
		label: "50+ ELITE",
		requirement: "Score 50+ points in a single game",
		color: "#FFE600",
	},
	{
		bit: 1 << 3,
		id: "score_100",
		label: "CENTURY",
		requirement: "Score 100+ points in a single game",
		color: "#FF007A",
	},
	{
		bit: 1 << 4,
		id: "hard_victor",
		label: "HARD VICTOR",
		requirement: "Score 20+ points on Hard difficulty",
		color: "#FF9100",
	},
	{
		bit: 1 << 5,
		id: "veteran_10",
		label: "VETERAN",
		requirement: "Record 10+ verified games on-chain",
		color: "#B388FF",
	},
];

export function decodeAchievements(mask: number): AchievementBadge[] {
	return ACHIEVEMENTS.filter((badge) => (mask & badge.bit) !== 0);
}

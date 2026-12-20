import React from "react";
import { ACHIEVEMENTS, decodeAchievements } from "../utils/achievements";

interface PlayerBadgesProps {
	achievementsMask: number;
	gamesPlayed?: number;
	bestScore?: number;
	showLocked?: boolean;
}

export const PlayerBadges: React.FC<PlayerBadgesProps> = ({
	achievementsMask,
	gamesPlayed,
	bestScore,
	showLocked = true,
}) => {
	const badgesToRender = showLocked
		? ACHIEVEMENTS
		: decodeAchievements(achievementsMask);

	if (badgesToRender.length === 0) return null;

	return (
		<div className="bg-white border-3 border-black p-3.5 shadow-[3px_3px_0px_#000] text-left">
			<div className="flex items-center justify-between mb-2">
				<span className="text-[11px] font-black uppercase tracking-wider text-black">
					ON-CHAIN ACHIEVEMENTS
				</span>
				{gamesPlayed !== undefined && bestScore !== undefined && (
					<span className="text-[10px] font-black uppercase text-gray-600">
						{gamesPlayed} GAMES • BEST {bestScore}
					</span>
				)}
			</div>

			<div className="flex flex-wrap gap-1.5">
				{badgesToRender.map((badge) => {
					const unlocked = (achievementsMask & badge.bit) !== 0;
					return (
						<span
							key={badge.id}
							title={`${badge.label}: ${badge.requirement}`}
							style={{
								backgroundColor: unlocked ? badge.color : "#F3F4F6",
							}}
							className={`px-2 py-1 border-2 border-black text-[10px] font-black uppercase tracking-tight ${
								unlocked
									? "text-black shadow-[2px_2px_0px_#000]"
									: "text-gray-400 opacity-60 line-through"
							}`}
						>
							{badge.label}
						</span>
					);
				})}
			</div>
		</div>
	);
};

export default PlayerBadges;

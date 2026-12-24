import React, { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useWeb3 } from "../hooks/useWeb3";
import { useGameStore } from "../store/gameStore";
import { gameApi, type PlayerStatsResponse } from "../services/gameApi";
import { DIFFICULTY_CONFIGS, type DifficultyLevel } from "../types/difficulty";
import {
	getStellarExplorerTxUrl,
	getStellarExplorerAddressUrl,
	isValidStellarTxHash,
	buildShareScoreText,
	buildXShareUrl,
} from "../utils/stellarExplorer";
import PlayerBadges from "./PlayerBadges";

interface GameOverModalProps {
	score: number;
	difficulty: DifficultyLevel;
	onRestart: () => void;
	onShowLeaderboard: () => void;
	onShowInstructions: () => void;
}

interface LeaderboardEntry {
	address: string;
	score: number;
	timestamp: number;
	difficulty: DifficultyLevel;
}

const GameOverModal: React.FC<GameOverModalProps> = ({
	score,
	difficulty,
	onRestart,
	onShowLeaderboard,
	onShowInstructions,
}) => {
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isSubmitted, setIsSubmitted] = useState(false);
	const [txHash, setTxHash] = useState<string | null>(null);
	const [playerStats, setPlayerStats] = useState<PlayerStatsResponse | null>(null);
	const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
	const [error, setError] = useState<string | null>(null);
	const copyResetTimer = useRef<number | null>(null);
	const queryClient = useQueryClient();
	const { submitScore, isConnected, isPasskey, connect, address, network } = useWeb3();

	useEffect(() => {
		return () => {
			if (copyResetTimer.current !== null) {
				window.clearTimeout(copyResetTimer.current);
			}
		};
	}, []);

	const handleCopyScoreProof = async () => {
		const shareText = buildShareScoreText({
			score,
			difficulty: DIFFICULTY_CONFIGS[difficulty].label,
			txHash,
			network,
		});
		try {
			await navigator.clipboard.writeText(shareText);
			setCopyStatus("copied");
		} catch {
			setCopyStatus("failed");
		}
		if (copyResetTimer.current !== null) {
			window.clearTimeout(copyResetTimer.current);
		}
		copyResetTimer.current = window.setTimeout(() => {
			setCopyStatus("idle");
		}, 2000);
	};

	const saveScoreLocally = (
		walletAddress: string,
		scoreValue: number,
		difficultyLevel: DifficultyLevel
	) => {
		try {
			const savedScores = localStorage.getItem("snowmotion-scores");
			const scores: LeaderboardEntry[] = savedScores
				? JSON.parse(savedScores)
				: [];

			scores.push({
				address: walletAddress,
				score: scoreValue,
				timestamp: Date.now(),
				difficulty: difficultyLevel,
			});

			localStorage.setItem("snowmotion-scores", JSON.stringify(scores));
		} catch (err) {
			console.error("Error saving score locally:", err);
		}
	};

	const handleSubmitScore = async () => {
		const targetAddress = address || useGameStore.getState().guestAddress;
		if (!targetAddress) {
			setError("Player address not available");
			return;
		}

		setIsSubmitting(true);
		setError(null);

		try {
			const gameHash = useGameStore.getState().gameHash;
			if (!gameHash) {
				throw new Error("No game session found");
			}

			const difficultyMap: Record<DifficultyLevel, number> = { easy: 0, medium: 1, hard: 2 };
			const hash = await submitScore(score, difficultyMap[difficulty], gameHash, targetAddress);
			setTxHash(hash);

			saveScoreLocally(targetAddress, score, difficulty);
			setIsSubmitted(true);
			queryClient.invalidateQueries({ queryKey: ["snowmotion-global-stats"] });
			queryClient.invalidateQueries({
				queryKey: ["snowmotion-player-stats", targetAddress],
			});

			// Fetch updated on-chain badges & profile summary
			gameApi
				.getPlayerStats(targetAddress)
				.then((stats) => {
					if (stats) setPlayerStats(stats);
				})
				.catch(() => {
					// non-blocking badge display
				});
		} catch (err) {
			const errorMessage =
				err instanceof Error ? err.message : "Failed to submit score";
			setError(errorMessage);
			if (targetAddress) {
				saveScoreLocally(targetAddress, score, difficulty);
			}
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<div className="fixed inset-0 flex items-center justify-center bg-black/75 backdrop-blur-xs z-50 p-4 sm:p-6 overflow-y-auto">
			<div className="bg-[#FFFDF0] border-4 border-black p-6 sm:p-8 max-w-md w-full text-center shadow-[8px_8px_0px_#000] relative">
				<button
					type="button"
					onClick={onShowInstructions}
					className="absolute top-4 right-4 bg-[#00F0FF] hover:bg-[#7df5ff] text-black border-2 border-black px-3 py-1 shadow-[2px_2px_0px_#000] cursor-pointer font-black text-xs uppercase active:translate-x-0.5 active:translate-y-0.5"
				>
					HELP
				</button>

				{/* Header */}
				<div className="inline-block bg-[#FF007A] text-white border-4 border-black shadow-[4px_4px_0px_#000] px-6 py-2 -rotate-1 mb-5">
					<h2 className="text-2xl sm:text-3xl font-black uppercase tracking-wider">
						GAME OVER
					</h2>
				</div>

				{/* Score Box */}
				<div className="bg-[#FFE600] border-4 border-black p-6 shadow-[5px_5px_0px_#000] mb-6">
					<div className="text-5xl sm:text-6xl font-black text-black">
						{score}
					</div>
					<div className="text-xs font-black uppercase tracking-widest text-black mt-2">
						FINAL SCORE • {DIFFICULTY_CONFIGS[difficulty].label} MODE
					</div>
				</div>

				{/* Wallet / Passkey / Guest Status */}
				{isConnected && address ? (
					<div className="mb-5 text-xs font-black text-black flex items-center justify-center gap-3 bg-white p-2.5 border-2 border-black">
						<a
							href={getStellarExplorerAddressUrl(address, network)}
							target="_blank"
							rel="noopener noreferrer"
							className="hover:underline"
							title="View on Stellar Expert"
						>
							{isPasskey ? "PASSKEY" : "ACCOUNT"}: {address.slice(0, 6)}...{address.slice(-4)} ↗
						</a>
						<button
							type="button"
							onClick={connect}
							className="underline text-blue-700 font-black uppercase cursor-pointer"
						>
							Manage
						</button>
					</div>
				) : (
					<div className="mb-5 p-2.5 bg-[#00F0FF]/15 border-2 border-black flex items-center justify-between text-xs">
						<span className="font-black text-black uppercase">
							GUEST: {address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "ON-CHAIN ID"}
						</span>
						<button
							type="button"
							onClick={connect}
							className="text-[11px] font-black underline uppercase text-black cursor-pointer"
						>
							Link Wallet
						</button>
					</div>
				)}

				{/* Submission result */}
				{!isSubmitted ? (
					<div className="mb-6">
						{error && (
							<div className="mb-4 p-3 bg-red-100 border-2 border-black text-red-800 text-xs font-black uppercase">
								{error}
							</div>
						)}
						<button
							type="button"
							onClick={handleSubmitScore}
							disabled={isSubmitting}
							className="w-full bg-[#00F0FF] hover:bg-[#6ef5ff] disabled:opacity-50 text-black border-3 border-black py-3.5 font-black text-sm uppercase shadow-[4px_4px_0px_#000] active:translate-x-1 active:translate-y-1 active:shadow-none cursor-pointer transition-all"
						>
							{isSubmitting
								? "VERIFYING & RECORDING..."
								: "SUBMIT SCORE ON-CHAIN (GASLESS)"}
						</button>
					</div>
				) : (
					<div className="mb-6 space-y-3">
						<div className="p-4 bg-[#00FF66] border-3 border-black shadow-[4px_4px_0px_#000]">
							<div className="text-sm font-black text-black uppercase mb-1.5">
								VERIFIED &amp; RECORDED ON-CHAIN
							</div>
							{isValidStellarTxHash(txHash) ? (
								<a
									href={getStellarExplorerTxUrl(txHash, network)}
									target="_blank"
									rel="noopener noreferrer"
									className="text-xs font-bold text-black underline break-all block mt-2"
								>
									VIEW TRANSACTION ON STELLAR EXPERT ↗
								</a>
							) : txHash ? (
								<div className="text-[11px] font-mono text-black mt-1">
									REF: {txHash}
								</div>
							) : null}
						</div>

						<div className="grid grid-cols-2 gap-2.5">
							<button
								type="button"
								onClick={handleCopyScoreProof}
								className={`${
									copyStatus === "copied"
										? "bg-[#FFE600]"
										: copyStatus === "failed"
											? "bg-red-200"
											: "bg-white hover:bg-[#FFFDF0]"
								} text-black border-2 border-black py-2 px-2.5 font-black text-[11px] uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer transition-all`}
							>
								{copyStatus === "copied"
									? "COPIED!"
									: copyStatus === "failed"
										? "COPY FAILED"
										: "COPY SCORE PROOF"}
							</button>
							<a
								href={buildXShareUrl({
									score,
									difficulty: DIFFICULTY_CONFIGS[difficulty].label,
									txHash,
									network,
								})}
								target="_blank"
								rel="noopener noreferrer"
								className="bg-[#00F0FF] hover:bg-[#7ef6ff] text-black border-2 border-black py-2 px-2.5 font-black text-[11px] uppercase shadow-[2px_2px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all inline-flex items-center justify-center"
							>
								SHARE ON X ↗
							</a>
						</div>

						{playerStats && playerStats.achievementsMask > 0 && (
							<PlayerBadges
								achievementsMask={playerStats.achievementsMask}
								gamesPlayed={playerStats.gamesPlayed}
								bestScore={playerStats.bestScore}
								showLocked={false}
							/>
						)}
					</div>
				)}

				{/* Actions */}
				<div className="flex gap-4">
					<button
						type="button"
						onClick={onRestart}
						className="flex-1 bg-[#00FF66] hover:bg-[#52ff99] text-black border-3 border-black py-3 font-black text-sm uppercase shadow-[3px_3px_0px_#000] active:translate-x-1 active:translate-y-1 active:shadow-none cursor-pointer transition-all"
					>
						PLAY AGAIN
					</button>
					<button
						type="button"
						onClick={onShowLeaderboard}
						className="flex-1 bg-white hover:bg-gray-100 text-black border-3 border-black py-3 font-black text-sm uppercase shadow-[3px_3px_0px_#000] active:translate-x-1 active:translate-y-1 active:shadow-none cursor-pointer transition-all"
					>
						LEADERBOARD
					</button>
				</div>
			</div>
		</div>
	);
};

export default GameOverModal;

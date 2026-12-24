import React from "react";
import { useQuery } from "@tanstack/react-query";
import { gameApi } from "../services/gameApi";

const FALLBACK_CONTRACT_ID =
	"CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW";

export const OnChainStatsBar: React.FC = () => {
	const { data, isLoading } = useQuery({
		queryKey: ["snowmotion-global-stats"],
		queryFn: () => gameApi.getGlobalStats(),
		staleTime: 15_000,
		refetchInterval: 30_000,
	});

	const contractId = data?.contractId || FALLBACK_CONTRACT_ID;
	const network = data?.network === "mainnet" ? "public" : "testnet";
	const explorerUrl = `https://stellar.expert/explorer/${network}/contract/${contractId}`;

	return (
		<section
			aria-label="Live Soroban on-chain statistics"
			className="bg-black text-white border-b-4 border-black py-4 px-4 sm:px-8"
		>
			<div className="max-w-6xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
				<div className="bg-[#111] border-2 border-[#FFE600] p-3 flex flex-col justify-between">
					<span className="text-[10px] font-black uppercase tracking-wider text-[#FFE600]">
						ACTIVE SEASON
					</span>
					<div className="text-xl sm:text-2xl font-black uppercase mt-1">
						{isLoading ? "..." : `SEASON #${data?.currentSeason ?? 1}`}
					</div>
				</div>

				<div className="bg-[#111] border-2 border-[#00FF66] p-3 flex flex-col justify-between">
					<span className="text-[10px] font-black uppercase tracking-wider text-[#00FF66]">
						VERIFIED RUNS
					</span>
					<div className="text-xl sm:text-2xl font-black uppercase mt-1">
						{isLoading ? "..." : (data?.totalGames ?? 0).toLocaleString()}
					</div>
				</div>

				<div className="bg-[#111] border-2 border-[#00F0FF] p-3 flex flex-col justify-between">
					<span className="text-[10px] font-black uppercase tracking-wider text-[#00F0FF]">
						HIGHEST SCORE
					</span>
					<div className="text-xl sm:text-2xl font-black uppercase mt-1">
						{isLoading ? "..." : `${data?.topScore ?? 0} PTS`}
					</div>
				</div>

				<a
					href={explorerUrl}
					target="_blank"
					rel="noopener noreferrer"
					className="bg-[#111] hover:bg-[#1d1d1d] border-2 border-[#FF007A] p-3 flex flex-col justify-between transition-colors"
				>
					<span className="text-[10px] font-black uppercase tracking-wider text-[#FF007A] flex items-center justify-between">
						<span>SOROBAN CONTRACT</span>
						<span>{data?.source === "soroban" ? "LIVE ↗" : "EXPLORER ↗"}</span>
					</span>
					<div className="text-xs sm:text-sm font-mono font-bold text-white mt-1.5 truncate">
						{contractId.slice(0, 8)}...{contractId.slice(-6)}
					</div>
				</a>
			</div>
		</section>
	);
};

export default OnChainStatsBar;

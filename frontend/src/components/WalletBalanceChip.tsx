import React, { useState } from "react";
import { useAccount, useBalance } from "@blue-stellar/react";
import { STELLAR_NETWORK } from "../config/blueConfig";

interface WalletBalanceChipProps {
	address?: string | null;
}

/**
 * Displays live XLM balance for connected classic (G...) or Passkey Smart Accounts (C...)
 * powered by @blue-stellar/react's ledger-reactive useBalance() hook.
 * Includes a 1-click Stellar Testnet Friendbot button when a classic account is unfunded.
 */
export const WalletBalanceChip: React.FC<WalletBalanceChipProps> = ({
	address: propAddress,
}) => {
	const account = useAccount();
	const activeAddress = propAddress || (account.isConnected ? account.address : undefined);
	const [isFunding, setIsFunding] = useState(false);
	const [fundError, setFundError] = useState<string | null>(null);

	const { data, isLoading, refetch } = useBalance({
		address: activeAddress,
		watch: Boolean(activeAddress),
		refetchInterval: 20_000,
	});

	if (!activeAddress) return null;

	const numericBalance = data ? Number.parseFloat(data.formatted) : 0;
	const isUnfundedClassicTestnet =
		STELLAR_NETWORK === "testnet" &&
		activeAddress.startsWith("G") &&
		!isLoading &&
		(!data || Number.isNaN(numericBalance) || numericBalance <= 0);

	const handleFriendbotFund = async () => {
		if (!activeAddress.startsWith("G") || isFunding) return;
		setIsFunding(true);
		setFundError(null);
		try {
			const res = await fetch(
				`https://friendbot.stellar.org/?addr=${encodeURIComponent(activeAddress)}`
			);
			if (!res.ok) {
				throw new Error("Friendbot funding failed");
			}
			await refetch();
		} catch (err) {
			setFundError(
				err instanceof Error ? err.message : "Could not reach Testnet Friendbot"
			);
		} finally {
			setIsFunding(false);
		}
	};

	const formattedBalance = data
		? `${Number.parseFloat(data.formatted).toLocaleString(undefined, {
				maximumFractionDigits: 2,
			})} ${data.symbol}`
		: "0 XLM";

	return (
		<div className="inline-flex items-center gap-2 flex-wrap">
			<span className="bg-white border-2 border-black px-2.5 py-0.5 font-mono font-black text-[11px] uppercase text-black shadow-[2px_2px_0px_#000]">
				{isLoading ? "SYNCING XLM..." : formattedBalance}
			</span>

			{isUnfundedClassicTestnet && (
				<button
					type="button"
					onClick={handleFriendbotFund}
					disabled={isFunding}
					className="bg-[#00F0FF] hover:bg-[#70f7ff] disabled:opacity-60 border-2 border-black px-2.5 py-0.5 font-black text-[10px] uppercase text-black shadow-[2px_2px_0px_#000] cursor-pointer active:translate-x-0.5 active:translate-y-0.5"
				>
					{isFunding ? "FUNDING..." : "+ FUND TESTNET XLM"}
				</button>
			)}

			{fundError && (
				<span className="text-[10px] font-black text-red-700 uppercase">
					{fundError}
				</span>
			)}
		</div>
	);
};

export default WalletBalanceChip;

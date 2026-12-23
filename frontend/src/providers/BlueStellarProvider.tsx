import React, { useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BlueProvider, useAccount } from "@blue-stellar/react";
import { createSnowmotionBlueClient } from "../config/blueConfig";
import { useGameStore } from "../store/gameStore";

const BlueAccountSync: React.FC = () => {
	const { address, isConnected, accountType, connector } = useAccount();
	const setConnectedAddress = useGameStore((s) => s.setConnectedAddress);
	const setConnectedWalletName = useGameStore((s) => s.setConnectedWalletName);
	const setConnectedAccountType = useGameStore((s) => s.setConnectedAccountType);

	useEffect(() => {
		if (isConnected && address) {
			setConnectedAddress(address);
			setConnectedWalletName(
				accountType === "smart-passkey"
					? "Passkey"
					: connector?.name || "Stellar Wallet"
			);
			setConnectedAccountType(accountType || "classic");
		} else {
			// Clear only when Blue explicitly disconnects an active Blue session
			const current = useGameStore.getState();
			if (current.connectedAccountType) {
				setConnectedAddress(null);
				setConnectedWalletName(null);
				setConnectedAccountType(null);
			}
		}
	}, [
		isConnected,
		address,
		accountType,
		connector,
		setConnectedAddress,
		setConnectedWalletName,
		setConnectedAccountType,
	]);

	return null;
};

interface BlueStellarProviderProps {
	children: ReactNode;
}

export const BlueStellarProvider: React.FC<BlueStellarProviderProps> = ({
	children,
}) => {
	const [queryClient] = useState(
		() =>
			new QueryClient({
				defaultOptions: {
					queries: {
						staleTime: 5_000,
						refetchOnWindowFocus: false,
					},
				},
			})
	);

	const [blueClient] = useState(() => createSnowmotionBlueClient());

	return (
		<QueryClientProvider client={queryClient}>
			<BlueProvider client={blueClient} autoConnect>
				<BlueAccountSync />
				{children}
			</BlueProvider>
		</QueryClientProvider>
	);
};

export default BlueStellarProvider;

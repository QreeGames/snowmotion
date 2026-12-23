import { useCallback } from "react";
import { useAccount, useDisconnect } from "@blue-stellar/react";
import { useGameStore } from "../store/gameStore";
import { gameApi } from "../services/gameApi";
import {
	STELLAR_NETWORK,
	STELLAR_NETWORK_PASSPHRASE,
} from "../config/blueConfig";

export const useStellarWallet = () => {
	const blueAccount = useAccount();
	const { disconnectAsync: disconnectBlue } = useDisconnect();

	const {
		connectedAddress,
		connectedWalletName,
		connectedAccountType,
		guestAddress,
		isWalletModalOpen,
		openWalletModal,
		closeWalletModal,
		setConnectedAddress,
		setConnectedWalletName,
		setConnectedAccountType,
	} = useGameStore();

	const handleConnected = useCallback(
		(
			newAddress: string,
			newWalletName: string,
			accountType: "classic" | "smart-passkey" | "custom" = "classic"
		) => {
			setConnectedAddress(newAddress);
			setConnectedWalletName(newWalletName);
			setConnectedAccountType(accountType);
		},
		[setConnectedAddress, setConnectedWalletName, setConnectedAccountType]
	);

	const disconnect = useCallback(async () => {
		try {
			if (blueAccount.isConnected) {
				await disconnectBlue();
			}
		} catch (err) {
			console.warn("Error disconnecting Blue wallet:", err);
		} finally {
			setConnectedAddress(null);
			setConnectedWalletName(null);
			setConnectedAccountType(null);
		}
	}, [
		blueAccount.isConnected,
		disconnectBlue,
		setConnectedAddress,
		setConnectedWalletName,
		setConnectedAccountType,
	]);

	const currentAddress =
		(blueAccount.isConnected && blueAccount.address) || connectedAddress;
	const currentAccountType =
		(blueAccount.isConnected && blueAccount.accountType) ||
		connectedAccountType;
	const effectiveAddress = currentAddress || guestAddress;

	const resolvedWalletName = currentAddress
		? currentAccountType === "smart-passkey"
			? "Passkey"
			: blueAccount.connector?.name || connectedWalletName || "Stellar Wallet"
		: "Guest Arcade";

	const submitScore = useCallback(
		async (
			score: number,
			difficulty: number,
			gameHash: string,
			playerOverride?: string
		): Promise<string> => {
			const player =
				playerOverride ||
				currentAddress ||
				useGameStore.getState().guestAddress;
			if (!player) {
				throw new Error("No player identity available");
			}

			const result = await gameApi.submitScore({
				player,
				score,
				difficulty,
				gameHash,
			});

			return result.txHash;
		},
		[currentAddress]
	);

	return {
		address: effectiveAddress,
		connectedAddress: currentAddress,
		guestAddress,
		accountType: currentAccountType,
		isPasskey: currentAccountType === "smart-passkey",
		isConnected: Boolean(currentAddress),
		isGuest: !currentAddress && Boolean(guestAddress),
		walletName: resolvedWalletName,
		network: blueAccount.network || STELLAR_NETWORK,
		networkPassphrase:
			blueAccount.networkPassphrase || STELLAR_NETWORK_PASSPHRASE,
		isModalOpen: isWalletModalOpen,
		openModal: openWalletModal,
		closeModal: closeWalletModal,
		connect: openWalletModal,
		disconnect,
		handleConnected,
		submitScore,
	};
};

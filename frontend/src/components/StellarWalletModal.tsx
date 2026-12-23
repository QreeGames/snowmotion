import React, { useEffect } from "react";
import { useAccount } from "@blue-stellar/react";
import { BlueConnectModal, BlueAccountModal } from "@blue-stellar/ui";
import { SNOWMOTION_BLUE_THEME } from "../config/blueConfig";

interface StellarWalletModalProps {
	isOpen: boolean;
	onClose: () => void;
	onConnected: (address: string, walletName: string) => void;
}

/**
 * Wallet & Passkey modal powered by @blue-stellar/ui, @blue-stellar/react, and @blue-stellar/passkey.
 * Supports WebAuthn Passkey Smart Accounts (C...) and Stellar Wallets Kit (Freighter, Albedo, xBull, LOBSTR).
 */
export const StellarWalletModal: React.FC<StellarWalletModalProps> = ({
	isOpen,
	onClose,
	onConnected,
}) => {
	const { address, isConnected, accountType, connector } = useAccount();

	useEffect(() => {
		if (isConnected && address) {
			const label =
				accountType === "smart-passkey"
					? "Passkey"
					: connector?.name || "Stellar Wallet";
			onConnected(address, label);
		}
	}, [isConnected, address, accountType, connector, onConnected]);

	if (isConnected && address) {
		return (
			<BlueAccountModal
				isOpen={isOpen}
				onClose={onClose}
				theme={SNOWMOTION_BLUE_THEME}
			/>
		);
	}

	return (
		<BlueConnectModal
			isOpen={isOpen}
			onClose={onClose}
			title="Connect to SnowMotion"
			theme={SNOWMOTION_BLUE_THEME}
		/>
	);
};

export default StellarWalletModal;

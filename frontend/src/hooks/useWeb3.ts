import { useStellarWallet } from "./useStellarWallet";

export const useWeb3 = () => {
	const stellar = useStellarWallet();

	return {
		address: stellar.address,
		connectedAddress: stellar.connectedAddress,
		accountType: stellar.accountType,
		isPasskey: stellar.isPasskey,
		isConnected: stellar.isConnected,
		isGuest: stellar.isGuest,
		isConnecting: false,
		network: stellar.network,
		networkPassphrase: stellar.networkPassphrase,
		error: null,
		walletName: stellar.walletName,
		connect: stellar.openModal,
		disconnect: stellar.disconnect,
		submitScore: stellar.submitScore,
		isModalOpen: stellar.isModalOpen,
		openModal: stellar.openModal,
		closeModal: stellar.closeModal,
		handleConnected: stellar.handleConnected,
	};
};

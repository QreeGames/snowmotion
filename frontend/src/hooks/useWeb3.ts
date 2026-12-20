import { useStellarWallet } from "./useStellarWallet";

const STELLAR_NETWORK =
	import.meta.env.VITE_STELLAR_NETWORK === "mainnet" ? "mainnet" : "testnet";

const STELLAR_PASSPHRASE =
	STELLAR_NETWORK === "mainnet"
		? "Public Global Stellar Network ; September 2015"
		: "Test SDF Network ; September 2015";

export const useWeb3 = () => {
	const stellar = useStellarWallet();

	return {
		address: stellar.address,
		isConnected: stellar.isConnected,
		isGuest: stellar.isGuest,
		isConnecting: false,
		network: STELLAR_NETWORK,
		networkPassphrase: STELLAR_PASSPHRASE,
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

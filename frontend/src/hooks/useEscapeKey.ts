import { useEffect } from "react";

export function useEscapeKey(isOpen: boolean, onClose?: () => void): void {
	useEffect(() => {
		if (!isOpen || !onClose) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				onClose();
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [isOpen, onClose]);
}

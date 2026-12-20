// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEscapeKey } from "../useEscapeKey";
import { GameInstructions } from "../../components/GameInstructions";
import StellarWalletModal from "../../components/StellarWalletModal";

declare global {
	var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

const EscapeHarness: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
	isOpen,
	onClose,
}) => {
	useEscapeKey(isOpen, onClose);
	return <div>harness</div>;
};

describe("keyboard accessibility and modal ARIA semantics", () => {
	let container: HTMLDivElement;
	let root: Root;

	beforeEach(() => {
		globalThis.IS_REACT_ACT_ENVIRONMENT = true;
		container = document.createElement("div");
		document.body.appendChild(container);
		root = createRoot(container);
	});

	afterEach(() => {
		act(() => {
			root.unmount();
		});
		container.remove();
		vi.restoreAllMocks();
	});

	it("calls onClose on Escape only when open", () => {
		const onClose = vi.fn();

		act(() => {
			root.render(<EscapeHarness isOpen={false} onClose={onClose} />);
		});
		window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		expect(onClose).not.toHaveBeenCalled();

		act(() => {
			root.render(<EscapeHarness isOpen={true} onClose={onClose} />);
		});
		window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
		expect(onClose).not.toHaveBeenCalled();

		window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it("exposes dialog ARIA attributes and closes on Escape in GameInstructions", () => {
		const onClose = vi.fn();

		act(() => {
			root.render(<GameInstructions onClose={onClose} showStartButton={false} />);
		});

		const dialog = container.querySelector('[role="dialog"]');
		expect(dialog).not.toBeNull();
		expect(dialog?.getAttribute("aria-modal")).toBe("true");
		expect(dialog?.getAttribute("aria-labelledby")).toBe("game-instructions-modal-title");
		expect(container.querySelector('[aria-label="Close instructions"]')).not.toBeNull();

		window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it("exposes dialog ARIA attributes, tab semantics, and Escape dismissal in StellarWalletModal", () => {
		const onClose = vi.fn();
		const onConnected = vi.fn();

		act(() => {
			root.render(
				<StellarWalletModal isOpen={true} onClose={onClose} onConnected={onConnected} />
			);
		});

		const dialog = container.querySelector('[role="dialog"]');
		expect(dialog).not.toBeNull();
		expect(dialog?.getAttribute("aria-modal")).toBe("true");
		expect(dialog?.getAttribute("aria-labelledby")).toBe("stellar-wallet-modal-title");
		expect(container.querySelector('[aria-label="Close wallet modal"]')).not.toBeNull();

		const tablist = container.querySelector('[role="tablist"]');
		expect(tablist).not.toBeNull();
		const tabs = container.querySelectorAll('[role="tab"]');
		expect(tabs.length).toBe(3);
		expect(tabs[0].getAttribute("aria-selected")).toBe("true");

		window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});
});

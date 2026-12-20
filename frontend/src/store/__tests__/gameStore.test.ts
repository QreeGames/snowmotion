import { describe, it, expect, beforeEach } from "vitest";
import { useGameStore } from "../gameStore";
import { INITIAL_LIVES, TIMER_DURATION, WRONG_ITEM_PENALTY } from "../../types/game";

describe("useGameStore gameplay mechanics", () => {
	beforeEach(() => {
		useGameStore.getState().resetGame();
		useGameStore.setState({
			isPlaying: true,
			isGameOver: false,
			isPaused: false,
			selectedCharacter: "snowman",
			timerSeconds: TIMER_DURATION,
			lives: INITIAL_LIVES,
		});
	});

	it("assembles a full snowman in strict order and awards points + combo", () => {
		const store = useGameStore.getState();
		const sequence = ["snowball", "coal", "carrot", "hat"] as const;

		sequence.forEach((part, idx) => {
			const id = `item-${idx}`;
			store.spawnItem({ id, type: part, x: 50, y: 20, speed: 0.3 });
			useGameStore.getState().collectItem(id, part);
		});

		const next = useGameStore.getState();
		expect(next.score).toBe(2);
		expect(next.combo).toBe(1);
		expect(next.collectedParts).toEqual({});
	});

	it("awards bonus points when optional accessory is collected before finishing", () => {
		const store = useGameStore.getState();
		const sequence = ["snowball", "scarf", "coal", "carrot", "hat"] as const;

		sequence.forEach((part, idx) => {
			const id = `bonus-${idx}`;
			store.spawnItem({ id, type: part, x: 50, y: 20, speed: 0.3 });
			useGameStore.getState().collectItem(id, part);
		});

		const next = useGameStore.getState();
		expect(next.score).toBe(4);
		expect(next.combo).toBe(1);
	});

	it("penalizes timer and resets combo when catching wrong part out of order", () => {
		useGameStore.setState({ combo: 3, timerSeconds: 30 });
		useGameStore.getState().spawnItem({
			id: "wrong-1",
			type: "carrot",
			x: 40,
			y: 20,
			speed: 0.3,
		});
		useGameStore.getState().collectItem("wrong-1", "carrot");

		const next = useGameStore.getState();
		expect(next.combo).toBe(0);
		expect(next.timerSeconds).toBe(30 - WRONG_ITEM_PENALTY);
		expect(next.collectedParts).toEqual({});
	});

	it("handles hazard spike hits and triggers game over at 0 lives", () => {
		useGameStore.setState({ lives: 1, combo: 4 });
		useGameStore.getState().spawnItem({
			id: "spike-1",
			type: "hazard_spike",
			x: 50,
			y: 25,
			speed: 0.4,
		});
		useGameStore.getState().collectItem("spike-1", "hazard_spike");

		const next = useGameStore.getState();
		expect(next.lives).toBe(0);
		expect(next.combo).toBe(0);
		expect(next.isGameOver).toBe(true);
		expect(next.isPlaying).toBe(false);
	});

	it("activates blizzard slowdown and ticks down to deactivation", () => {
		useGameStore.getState().spawnItem({
			id: "bliz-1",
			type: "power_blizzard",
			x: 50,
			y: 25,
			speed: 0.3,
		});
		useGameStore.getState().collectItem("bliz-1", "power_blizzard");

		expect(useGameStore.getState().isBlizzardActive).toBe(true);
		expect(useGameStore.getState().blizzardTimeLeft).toBe(6);

		for (let i = 0; i < 6; i++) {
			useGameStore.getState().tickBlizzard();
		}
		expect(useGameStore.getState().isBlizzardActive).toBe(false);
		expect(useGameStore.getState().blizzardTimeLeft).toBe(0);
	});

	it("blocks item collection while game is paused", () => {
		useGameStore.setState({ isPaused: true, score: 0 });
		useGameStore.getState().spawnItem({
			id: "star-1",
			type: "power_star",
			x: 50,
			y: 25,
			speed: 0.3,
		});
		useGameStore.getState().collectItem("star-1", "power_star");

		expect(useGameStore.getState().score).toBe(0);
		expect(useGameStore.getState().items).toHaveLength(1);
	});
});

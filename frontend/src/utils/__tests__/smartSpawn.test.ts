import { describe, it, expect } from "vitest";
import { getSmartSpawnItem } from "../smartSpawn";
import { CHARACTERS, type CharacterId } from "../../types/character";
import type { ItemType } from "../../types/game";

const SPECIAL_ITEMS: ItemType[] = [
	"power_cocoa",
	"power_blizzard",
	"power_star",
	"hazard_spike",
];

describe("getSmartSpawnItem", () => {
	const characterIds = Object.keys(CHARACTERS) as CharacterId[];

	for (const characterId of characterIds) {
		it(`only spawns valid parts or powerups/hazards for ${characterId}`, () => {
			const charConfig = CHARACTERS[characterId];
			const allowed = new Set<string>([
				...charConfig.requiredParts,
				charConfig.bonusPart,
				...SPECIAL_ITEMS,
			]);

			for (let i = 0; i < 60; i++) {
				const spawned = getSmartSpawnItem({
					characterId,
					nextNeededItem: charConfig.requiredParts[0],
					currentItems: [],
					timerSeconds: 20,
					combo: i % 5,
					difficulty: i % 3 === 0 ? "easy" : i % 3 === 1 ? "medium" : "hard",
					lives: (i % 3) + 1,
				});
				expect(allowed.has(spawned)).toBe(true);
			}
		});
	}

	it("never returns undefined even when nextNeededItem is null", () => {
		const item = getSmartSpawnItem({
			characterId: "snowman",
			nextNeededItem: null,
			currentItems: ["snowball", "coal"],
			timerSeconds: 5,
			combo: 2,
			difficulty: "hard",
			lives: 1,
		});
		expect(typeof item).toBe("string");
		expect(item.length).toBeGreaterThan(0);
	});
});

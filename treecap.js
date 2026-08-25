import {
	system, world, ItemStack, CustomCommandParamType, CommandPermissionLevel
} from "@minecraft/server";

const MAX_BLOCKS = 128;
const MAX_LEAVES = 256;
const DIRECTIONS = [
	{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 },
	{ x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 },
	{ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }
];

const LOGS = new Set([
	"minecraft:oak_log", "minecraft:spruce_log", "minecraft:birch_log",
	"minecraft:jungle_log", "minecraft:acacia_log", "minecraft:dark_oak_log",
	"minecraft:mangrove_log", "minecraft:cherry_log", "minecraft:crimson_stem",
	"minecraft:warped_stem"
]);

const ORES = new Set([
	"minecraft:coal_ore", "minecraft:deepslate_coal_ore", "minecraft:iron_ore",
	"minecraft:deepslate_iron_ore", "minecraft:copper_ore", "minecraft:deepslate_copper_ore",
	"minecraft:gold_ore", "minecraft:deepslate_gold_ore", "minecraft:redstone_ore",
	"minecraft:deepslate_redstone_ore", "minecraft:lapis_ore", "minecraft:deepslate_lapis_ore",
	"minecraft:diamond_ore", "minecraft:deepslate_diamond_ore", "minecraft:emerald_ore",
	"minecraft:deepslate_emerald_ore", "minecraft:nether_quartz_ore", "minecraft:ancient_debris"
]);

const trackedFurnaces = new Map();

function isLeaf(typeId) {
	return typeId.endsWith("_leaves");
}

function positionKey(position) {
	return `${position.x},${position.y},${position.z}`;
}

function neighbors(position) {
	return DIRECTIONS.map((direction) => ({
		x: position.x + direction.x,
		y: position.y + direction.y,
		z: position.z + direction.z
	}));
}

function collectConnected(block, matches) {
	const found = [];
	const queue = neighbors(block.location);
	const visited = new Set([positionKey(block.location)]);
	for (const location of queue) visited.add(positionKey(location));

	while (queue.length > 0 && found.length < MAX_BLOCKS) {
		const location = queue.shift();
		const current = block.dimension.getBlock(location);
		if (!current || !matches(current.typeId)) continue;
		found.push(current);
		for (const next of neighbors(location)) {
			const key = positionKey(next);
			if (!visited.has(key)) {
				visited.add(key);
				queue.push(next);
			}
		}
	}
	return found;
}

function destroy(block) {
	block.dimension.runCommand(`setblock ${block.location.x} ${block.location.y} ${block.location.z} air destroy`);
}

function removeTreeLeaves(logs) {
	const leaves = new Map();
	for (const log of logs) {
		for (let x = -3; x <= 3; x++) {
			for (let y = -3; y <= 4; y++) {
				for (let z = -3; z <= 3; z++) {
					if (leaves.size >= MAX_LEAVES) return leaves.values();
					const location = { x: log.location.x + x, y: log.location.y + y, z: log.location.z + z };
					const leaf = log.dimension.getBlock(location);
					if (leaf && isLeaf(leaf.typeId)) leaves.set(positionKey(location), leaf);
				}
			}
		}
	}
	return leaves.values();
}

world.afterEvents.playerBreakBlock.subscribe((event) => {
	if (!event.player.isSneaking) return;
	const brokenType = event.brokenBlockPermutation.type.id;
	const block = event.block;
	if (LOGS.has(brokenType)) {
		const logs = collectConnected(block, (typeId) => typeId === brokenType);
		logs.push(block);
		for (const log of logs) destroy(log);
		for (const leaf of removeTreeLeaves(logs)) destroy(leaf);
	} else if (ORES.has(brokenType)) {
		const vein = collectConnected(block, (typeId) => typeId === brokenType);
		vein.push(block);
		for (const ore of vein) destroy(ore);
	}
});

function rememberFurnace(block) {
	if (["minecraft:furnace", "minecraft:lit_furnace", "minecraft:blast_furnace", "minecraft:lit_blast_furnace", "minecraft:smoker", "minecraft:lit_smoker"].includes(block.typeId)) {
		trackedFurnaces.set(`${block.dimension.id}:${positionKey(block.location)}`, block);
	}
}

world.afterEvents.playerInteractWithBlock.subscribe((event) => rememberFurnace(event.block));

const RECIPES = new Map([
	["minecraft:raw_iron", "minecraft:iron_ingot"], ["minecraft:raw_gold", "minecraft:gold_ingot"],
	["minecraft:raw_copper", "minecraft:copper_ingot"], ["minecraft:beef", "minecraft:cooked_beef"],
	["minecraft:chicken", "minecraft:cooked_chicken"], ["minecraft:porkchop", "minecraft:cooked_porkchop"],
	["minecraft:potato", "minecraft:baked_potato"], ["minecraft:cod", "minecraft:cooked_cod"],
	["minecraft:salmon", "minecraft:cooked_salmon"], ["minecraft:sand", "minecraft:glass"],
	["minecraft:cobblestone", "minecraft:stone"], ["minecraft:oak_log", "minecraft:charcoal"]
]);
const FUEL = new Set(["minecraft:coal", "minecraft:charcoal", "minecraft:coal_block", "minecraft:lava_bucket", "minecraft:oak_log"]);

const markers = new Map();
const directionEnabled = new Map();
const navigationTargets = new Map();

function playerFromOrigin(origin) {
	return origin.sourceEntity?.typeId === "minecraft:player" ? origin.sourceEntity : undefined;
}

function markerKey(name) {
	return name.trim().toLowerCase();
}

function tell(player, message) {
	player?.sendMessage(`§b[Fast Miner]§r ${message}`);
}

function compassDirection(yaw) {
	const directions = ["S", "SW", "W", "NW", "N", "NE", "E", "SE"];
	const index = Math.round(yaw / 45);
	return directions[((index % directions.length) + directions.length) % directions.length];
}

function directionTo(from, to) {
	const x = to.x - from.x;
	const z = to.z - from.z;
	if (Math.abs(x) < 1 && Math.abs(z) < 1) return "here";
	return compassDirection(Math.atan2(-x, z) * 180 / Math.PI);
}

function registerCommands(customCommandRegistry) {
	const options = { permissionLevel: CommandPermissionLevel.Any };
	customCommandRegistry.registerCommand({
		...options, name: "fastminer:placemar", description: "Place a named marker.",
		mandatoryParameters: [{ name: "name", type: CustomCommandParamType.String }]
	}, (origin, name) => {
		const player = playerFromOrigin(origin);
		if (!player) return;
		markers.set(markerKey(name), { name, dimension: player.dimension.id, location: { ...player.location } });
		tell(player, `Marker ${name} placed at ${Math.floor(player.location.x)}, ${Math.floor(player.location.y)}, ${Math.floor(player.location.z)}.`);
	});

	customCommandRegistry.registerCommand({
		...options, name: "fastminer:locatemar", description: "Navigate to a named marker.",
		mandatoryParameters: [{ name: "name", type: CustomCommandParamType.String }]
	}, (origin, name) => {
		const player = playerFromOrigin(origin);
		const marker = markers.get(markerKey(name));
		if (!player) return;
		if (!marker) {
			tell(player, `No marker named ${name}.`);
			return;
		}
		navigationTargets.set(player.id, markerKey(name));
		tell(player, `${marker.name}: ${Math.floor(marker.location.x)}, ${Math.floor(marker.location.y)}, ${Math.floor(marker.location.z)} in ${marker.dimension}. Direction: ${directionTo(player.location, marker.location)}.`);
	});

	customCommandRegistry.registerCommand({
		...options, name: "fastminer:deletemar", description: "Delete a named marker.",
		mandatoryParameters: [{ name: "name", type: CustomCommandParamType.String }]
	}, (origin, name) => {
		const player = playerFromOrigin(origin);
		if (!player) return;
		if (markers.delete(markerKey(name))) tell(player, `Marker ${name} deleted.`);
		else tell(player, `No marker named ${name}.`);
	});

	customCommandRegistry.registerCommand({
		...options, name: "fastminer:dir", description: "Turn the compass on or off.",
		mandatoryParameters: [{ name: "state", type: CustomCommandParamType.String }]
	}, (origin, state) => {
		const player = playerFromOrigin(origin);
		if (!player) return;
		const enabled = state.toLowerCase() === "on";
		directionEnabled.set(player.id, enabled);
		tell(player, `Direction display ${enabled ? "on" : "off"}.`);
	});
}

system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => registerCommands(customCommandRegistry));

system.runInterval(() => {
	for (const player of world.getPlayers()) {
		if (!directionEnabled.has(player.id)) directionEnabled.set(player.id, true);
		if (!directionEnabled.get(player.id)) continue;
		const markerName = navigationTargets.get(player.id);
		const marker = markerName && markers.get(markerName);
		const facing = compassDirection(player.getRotation().y);
		if (marker && marker.dimension === player.dimension.id) {
			const distance = Math.round(Math.hypot(marker.location.x - player.location.x, marker.location.z - player.location.z));
			player.onScreenDisplay.setActionBar(`Facing ${facing}  |  ${marker.name}: ${directionTo(player.location, marker.location)} ${distance}m`);
		} else {
			player.onScreenDisplay.setActionBar(`Facing ${facing}`);
		}
	}
}, 10);

system.runInterval(() => {
	for (const [key, furnace] of trackedFurnaces) {
		try {
			const inventory = furnace.getComponent("minecraft:inventory")?.container;
			if (!inventory) continue;
			const input = inventory.getItem(0);
			const fuel = inventory.getItem(1);
			const output = inventory.getItem(2);
			const resultId = input && RECIPES.get(input.typeId);
			if (!resultId || !fuel || !FUEL.has(fuel.typeId)) continue;
			if (output && (output.typeId !== resultId || output.amount >= 64)) continue;
			inventory.setItem(0, input.amount > 1 ? new ItemStack(input.typeId, input.amount - 1) : undefined);
			inventory.setItem(1, fuel.amount > 1 ? new ItemStack(fuel.typeId, fuel.amount - 1) : undefined);
			inventory.setItem(2, output ? new ItemStack(resultId, output.amount + 1) : new ItemStack(resultId, 1));
		} catch {
			trackedFurnaces.delete(key);
		}
	}
}, 20);

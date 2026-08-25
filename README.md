# Fast Miner

Hold sneak while breaking a log to remove the connected tree and nearby leaves.
Hold sneak while breaking an ore to remove the connected vein. Each operation is
limited to keep very large structures from locking the game.

Furnaces, blast furnaces, and smokers that a player opens are accelerated by
processing one valid input every second. The accelerated recipes cover raw
metals, common food, glass, stone, and charcoal.

The pack requires a current Minecraft Bedrock release with Script API 2.9.0.
Import `FastMiner.mcpack` into Minecraft by opening the file, then enable the
Fast Miner behavior pack when creating or editing a world. `manifest.json`
loads `treecap.js` automatically. The original `MinecraftBedrockTreeCapitator.zip`
is a source archive and is not the Minecraft import file.

The compass is on by default and shows the eight-point direction you are
facing. Bedrock requires a namespace for script commands, so use these exact
commands:

- `/fastminer:dir off` or `/fastminer:dir on` to toggle the compass.
- `/fastminer:placemar <name>` to save your current position.
- `/fastminer:locatemar <name>` to show the marker direction and distance.
- `/fastminer:deletemar <name>` to remove a marker.

Markers are kept for the current world session. Run `/locatemar` again after
reloading the behavior pack or world.
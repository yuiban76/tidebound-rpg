// The pictures Blender renders for fights (art/backdrops.py, art/foes.py): a backdrop for each kind of island and for
// the open sea, and a portrait for each side a foe fights for. Vite gives each its own file, so a fight downloads only
// the backdrop it stands on.
import type { Faction } from '../../packages/world/foes.ts'
import green from './assets/scenes/green.webp?url'
import town from './assets/scenes/town.webp?url'
import desert from './assets/scenes/desert.webp?url'
import snow from './assets/scenes/snow.webp?url'
import jungle from './assets/scenes/jungle.webp?url'
import stone from './assets/scenes/stone.webp?url'
import dark from './assets/scenes/dark.webp?url'
import cloud from './assets/scenes/cloud.webp?url'
import sea from './assets/scenes/sea.webp?url'
import marine from './assets/foes/marine.webp?url'
import government from './assets/foes/government.webp?url'
import pirate from './assets/foes/pirate.webp?url'
import bandit from './assets/foes/bandit.webp?url'
import tyrant from './assets/foes/tyrant.webp?url'
import beast from './assets/foes/beast.webp?url'
import civilian from './assets/foes/civilian.webp?url'

const scenes: Record<string, string> = { green, town, desert, snow, jungle, stone, dark, cloud, sea }
const faces: Record<Faction, string> = { marine, government, pirate, bandit, tyrant, beast, civilian }

/** The backdrop for a biome of the sea chart (packages/world/seachart.ts), or 'sea' for a fight on the water. */
export const sceneFor = (biome: string) => scenes[biome] ?? scenes.green
/** The portrait of a foe of this side. */
export const foeFace = (faction: Faction) => faces[faction] ?? faces.civilian

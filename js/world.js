// Assembles the world: static layout + baked ground + baked building/prop sprites.
import { createWorldData } from './world-data.js';
import { bakeGround, GROUND_SCALE } from './ground.js';
import { makeBuildingSprite } from './buildings.js';
import { buildPropSprites } from './props.js';

export { GROUND_SCALE };
export { W, H, WALK_RECTS, PLAZAS, ROAD_RECTS, DISTRICTS, BOSS_INFO, GATE_RECT, PLAYER_START, NPC_START, CRISTO } from './world-data.js';

export function buildWorld() {
  const world = createWorldData();
  world.ground = bakeGround(world);
  for (const b of world.buildings) b.sprite = makeBuildingSprite(b);
  buildPropSprites(world);
  return world;
}

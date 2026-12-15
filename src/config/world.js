// Мир: размеры сетки, зоны биомов, дороги, город.
// config — нижний слой: импортирует только другие конфиги.
import { getParcelForTile } from './parcels.js';

// originX — мировая X верхней вершины клетки (0, 0). Не зависит от размера экрана (B10):
// левый край поля — в точке 0.
export const gridConfig = {
    width: 40,
    height: 40,
    tileWidth: 64,
    tileHeight: 32,
    originX: 0,
    originY: 160
};
gridConfig.originX = gridConfig.height * gridConfig.tileWidth / 2;

export const ZONES = {
    town: { x0: 26, y0: 18, x1: 32, y1: 24 }
};
export const ROAD_COLS = [24, 25];
export const ROAD_ROWS = [24, 25];

export function getOwnerType(x, y) {
    if (ROAD_COLS.includes(x) || ROAD_ROWS.includes(y)) return 'public';
    const t = ZONES.town;
    if (x >= t.x0 && x <= t.x1 && y >= t.y0 && y <= t.y1) return 'public';
    const parcel = getParcelForTile(x, y);
    if (parcel) return parcel.owner;
    return 'public';
}

export const WATER_ZONE = { x0: 0, y0: 0, x1: 1, y1: 39 };
export const FOREST_ZONE = { x0: 26, y0: 4, x1: 35, y1: 15 };

export function getBiome(x, y) {
    const w = WATER_ZONE;
    if (x >= w.x0 && x <= w.x1 && y >= w.y0 && y <= w.y1) return 'water';
    const f = FOREST_ZONE;
    if (x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1) return 'forest';
    return 'grass';
}

// Изометрические координаты: клетка ↔ мир. Чистая математика, без Phaser.
import { gridConfig } from '../config/world.js';

export function getTileCoords(worldX, worldY) {
    const dx = worldX - gridConfig.originX;
    const dy = worldY - gridConfig.originY;

    const isoX = (dx / (gridConfig.tileWidth / 2) + dy / (gridConfig.tileHeight / 2)) / 2;
    const isoY = (dy / (gridConfig.tileHeight / 2) - dx / (gridConfig.tileWidth / 2)) / 2;

    const tileX = Math.floor(isoX);
    const tileY = Math.floor(isoY);

    if (tileX >= 0 && tileX < gridConfig.width && tileY >= 0 && tileY < gridConfig.height) {
        return { x: tileX, y: tileY };
    }
    return null;
}

export function getTileCenterWorld(x, y) {
    const cx = gridConfig.originX + (x - y) * (gridConfig.tileWidth / 2);
    const cy = gridConfig.originY + (x + y) * (gridConfig.tileHeight / 2);
    return { x: cx, y: cy + gridConfig.tileHeight / 2 };
}

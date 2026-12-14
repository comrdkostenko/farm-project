// Отрисовка поля: текстуры клеток и посадок по состоянию state.farmGrid, подсветка клетки под курсором.
import { gridConfig } from '../config/world.js';
import { state } from '../state/gameState.js';

// Рамка клетки под курсором; создаётся в create()
let hoverGraphics = null;

export function renderBoard() {
    for (let y = 0; y < gridConfig.height; y++) {
        for (let x = 0; x < gridConfig.width; x++) {
            const cell = state.farmGrid[y][x];
            if (!cell.tileSprite) continue;

            if (cell.biome === 'grass') {
                let tileKey = (cell.owner === 'public') ? 'tile_public' : 'tile_grass';
                if (cell.owner === 'player') {
                    if (cell.state === 1) tileKey = 'tile_plowed';
                    else if (cell.state === 5) tileKey = 'tile_stubble';
                    else if (cell.state === 6) tileKey = 'tile_harvested_veg';
                    else if (cell.state === 2) tileKey = cell.isWatered ? 'tile_watered' : 'tile_cultivated';
                }
                cell.tileSprite.setTexture(tileKey);
            }

            if (cell.cropSprite) {
                if (cell.crop && cell.owner === 'player') {
                    const key = `crop_${cell.crop.type}_${cell.crop.stage}`;
                    cell.cropSprite.setTexture(key).setVisible(true);
                } else {
                    cell.cropSprite.setVisible(false);
                }
            }
        }
    }
}

export function createHoverGraphics(scene) {
    hoverGraphics = scene.add.graphics().setDepth(200);
    scene.worldGroup.add(hoverGraphics);
}

export function clearHover() {
    hoverGraphics.clear();
}

// Жёлтый ромб по контуру клетки tile = { x, y }
export function drawHover(tile) {
    const topCx = gridConfig.originX + (tile.x - tile.y) * (gridConfig.tileWidth / 2);
    const topCy = gridConfig.originY + (tile.x + tile.y) * (gridConfig.tileHeight / 2);

    hoverGraphics.lineStyle(2, 0xffea00, 1);
    hoverGraphics.beginPath();
    hoverGraphics.moveTo(topCx, topCy);
    hoverGraphics.lineTo(topCx + gridConfig.tileWidth / 2, topCy + gridConfig.tileHeight / 2);
    hoverGraphics.lineTo(topCx, topCy + gridConfig.tileHeight);
    hoverGraphics.lineTo(topCx - gridConfig.tileWidth / 2, topCy + gridConfig.tileHeight / 2);
    hoverGraphics.closePath();
    hoverGraphics.strokePath();
}

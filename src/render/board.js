// Отрисовка поля: текстуры клеток и посадок по состоянию state.farmGrid, подсветка клетки под курсором.
import { gridConfig } from '../config/world.js';
import { getCellTextureKey } from '../config/cells.js';
import { DEPTH } from '../config/depth.js';
import { state } from '../state/gameState.js';

// Рамка клетки под курсором; создаётся в create()
let hoverGraphics = null;
// Клетка, вокруг которой сейчас нарисована рамка (x = null — рамки нет)
const hoverTile = { x: null, y: null };

// Полный проход по всем клеткам — только при старте игры (create()).
// После действия на клетке или покупки участка — renderCell для изменённых клеток.
export function renderBoard() {
    for (let y = 0; y < gridConfig.height; y++) {
        for (let x = 0; x < gridConfig.width; x++) {
            renderCell(x, y);
        }
    }
}

// Текстура земли и посадки одной клетки по её состоянию в state.farmGrid
export function renderCell(x, y) {
    const cell = state.farmGrid[y][x];
    if (!cell.tileSprite) return;

    if (cell.biome === 'grass') {
        let tileKey = (cell.owner === 'public') ? 'tile_public' : 'tile_grass';
        if (cell.owner === 'player') tileKey = getCellTextureKey(cell);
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

export function createHoverGraphics(scene) {
    hoverGraphics = scene.add.graphics().setDepth(DEPTH.HOVER);
    scene.worldGroup.add(hoverGraphics);
}

// Вызывается каждый кадр из update(); tile = { x, y } или null (курсор вне поля или над интерфейсом).
// Рамка перерисовывается, только когда клетка под курсором сменилась (B19).
export function updateHover(tile) {
    const x = tile ? tile.x : null;
    const y = tile ? tile.y : null;
    if (x === hoverTile.x && y === hoverTile.y) return;
    hoverTile.x = x;
    hoverTile.y = y;

    hoverGraphics.clear();
    if (tile) drawHover(tile);
}

// Жёлтый ромб по контуру клетки tile = { x, y }
function drawHover(tile) {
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

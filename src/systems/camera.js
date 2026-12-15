// Камера мира: перетаскивание, зум колесом и клик по клетке (без перетаскивания).
import { getTileCoords } from '../core/iso.js';

// Состояние перетаскивания — внутреннее дело модуля
let isDragging = false;
let isDownOnGame = false;   // касание началось на холсте, а не на HTML-панели
let dragStartX = 0, dragStartY = 0;

// isModalOpen() и onTileClick(scene, x, y) передаёт main.js:
// камера не знает про интерфейс и про то, что делает клик по клетке.
// Интерфейс — HTML поверх холста: касания панелей до холста не доходят (ui/hud.js → blockGameInput),
// поэтому Phaser получает pointerdown только от игрового поля.
export function setupCameraControls(scene, { isModalOpen, onTileClick }) {
    scene.input.on('pointerdown', (pointer) => {
        isDownOnGame = true;
        isDragging = false;
        dragStartX = pointer.x;
        dragStartY = pointer.y;
    });

    scene.input.on('pointermove', (pointer) => {
        if (pointer.isDown && isDownOnGame) {
            const dist = Phaser.Math.Distance.Between(dragStartX, dragStartY, pointer.x, pointer.y);
            if (dist > 6) {
                isDragging = true;
                scene.mainCam.scrollX -= (pointer.x - pointer.prevPosition.x) / scene.mainCam.zoom;
                scene.mainCam.scrollY -= (pointer.y - pointer.prevPosition.y) / scene.mainCam.zoom;
            }
        }
    });

    scene.input.on('wheel', (pointer, gameObjects, deltaX, deltaY) => {
        let zoom = scene.mainCam.zoom - deltaY * 0.001;
        zoom = Phaser.Math.Clamp(zoom, 0.4, 2.2);
        scene.mainCam.setZoom(zoom);
    });

    scene.input.on('pointerup', (pointer) => {
        const wasDownOnGame = isDownOnGame;
        isDownOnGame = false;
        if (isModalOpen()) return;
        if (wasDownOnGame && !isDragging) {
            const worldPoint = scene.mainCam.getWorldPoint(pointer.x, pointer.y);
            const tile = getTileCoords(worldPoint.x, worldPoint.y);
            if (tile) {
                onTileClick(scene, tile.x, tile.y);
            }
        }
        isDragging = false;
    });

    // Отпустили не над холстом (над HTML-панелью или за окном): клика по клетке нет
    scene.input.on('pointerupoutside', () => {
        isDownOnGame = false;
        isDragging = false;
    });
}

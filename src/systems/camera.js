// Камера мира: перетаскивание, зум колесом и клик по клетке (без перетаскивания).
import { getTileCoords } from '../core/iso.js';

// Состояние перетаскивания — внутреннее дело модуля
let isDragging = false;
let dragStartX = 0, dragStartY = 0;

// isPointerOverUI(pointer), isModalOpen() и onTileClick(scene, x, y) передаёт main.js:
// камера не знает про интерфейс и про то, что делает клик по клетке.
export function setupCameraControls(scene, { isPointerOverUI, isModalOpen, onTileClick }) {
    scene.input.on('pointerdown', (pointer) => {
        if (isPointerOverUI(pointer)) return;
        isDragging = false;
        dragStartX = pointer.x;
        dragStartY = pointer.y;
    });

    scene.input.on('pointermove', (pointer) => {
        if (pointer.isDown) {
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
        if (isModalOpen()) return;
        if (!isDragging && !isPointerOverUI(pointer)) {
            const worldPoint = scene.mainCam.getWorldPoint(pointer.x, pointer.y);
            const tile = getTileCoords(worldPoint.x, worldPoint.y);
            if (tile) {
                onTileClick(scene, tile.x, tile.y);
            }
        }
        isDragging = false;
    });
}

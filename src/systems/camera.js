// Камера мира: перетаскивание, зум колесом и клик по клетке (без перетаскивания).
import { getTileCoords } from '../core/iso.js';
import { PIXEL_RATIO } from '../core/screen.js';

// Координаты указателя — в пикселях холста, то есть CSS-пиксели × k (core/screen.js, B10).
// Масштаб игрока (колесо, пределы ZOOM_MIN–ZOOM_MAX) — в CSS-пикселях; камера мира получает k × масштаб игрока.
const ZOOM_MIN = 0.4, ZOOM_MAX = 2.2;
const DRAG_THRESHOLD = 6 * PIXEL_RATIO;   // 6 CSS-пикселей — дальше касание считается перетаскиванием

// Состояние перетаскивания и масштаб игрока — внутреннее дело модуля
let playerZoom = 1;
let isDragging = false;
let isDownOnGame = false;   // касание началось на холсте, а не на HTML-панели
let dragStartX = 0, dragStartY = 0;

// isModalOpen() и onTileClick(scene, x, y) передаёт main.js:
// камера не знает про интерфейс и про то, что делает клик по клетке.
// Интерфейс — HTML поверх холста: касания панелей до холста не доходят (ui/hud.js → blockGameInput),
// поэтому Phaser получает pointerdown только от игрового поля.
export function setupCameraControls(scene, { isModalOpen, onTileClick }) {
    scene.mainCam.setZoom(PIXEL_RATIO * playerZoom);

    scene.input.on('pointerdown', (pointer) => {
        isDownOnGame = true;
        isDragging = false;
        dragStartX = pointer.x;
        dragStartY = pointer.y;
    });

    scene.input.on('pointermove', (pointer) => {
        if (pointer.isDown && isDownOnGame) {
            const dist = Phaser.Math.Distance.Between(dragStartX, dragStartY, pointer.x, pointer.y);
            if (dist > DRAG_THRESHOLD) {
                isDragging = true;
                scene.mainCam.scrollX -= (pointer.x - pointer.prevPosition.x) / scene.mainCam.zoom;
                scene.mainCam.scrollY -= (pointer.y - pointer.prevPosition.y) / scene.mainCam.zoom;
            }
        }
    });

    scene.input.on('wheel', (pointer, gameObjects, deltaX, deltaY) => {
        playerZoom = Phaser.Math.Clamp(playerZoom - deltaY * 0.001, ZOOM_MIN, ZOOM_MAX);
        scene.mainCam.setZoom(PIXEL_RATIO * playerZoom);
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

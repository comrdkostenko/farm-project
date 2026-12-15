// Камера мира: жесты на игровом поле — касание (клик), перетаскивание, щипок, колесо.
// Автомат: «нет касания» → «касание» → «перетаскивание» или «щипок» (B11, DECISIONS 2026-12-15 «Зум щипком»).
import { getTileCoords } from '../core/iso.js';
import { PIXEL_RATIO } from '../core/screen.js';

// Координаты указателя — в пикселях холста, то есть CSS-пиксели × k (core/screen.js, B10).
// Масштаб игрока (колесо, щипок, пределы ZOOM_MIN–ZOOM_MAX) — в CSS-пикселях; камера мира получает k × масштаб игрока.
const ZOOM_MIN = 0.4, ZOOM_MAX = 2.2;
const DRAG_THRESHOLD = 6 * PIXEL_RATIO;   // 6 CSS-пикселей — дальше касание считается перетаскиванием
const WHEEL_ZOOM_SPEED = 0.001;           // шаг колеса: масштаб × e^(−deltaY · скорость)

const MODE = {
    IDLE: 'idle',       // пальцев на поле нет
    TOUCH: 'touch',     // один палец, сдвиг меньше порога; отпустили — касание (клик)
    DRAG: 'drag',       // один палец двигает карту; клика при отпускании нет
    PINCH: 'pinch'      // два пальца: масштаб и сдвиг; клика нет, пока не отпущены все пальцы
};

// Состояние жеста и масштаб игрока — внутреннее дело модуля (в сохранение не идут)
const gesture = {
    mode: MODE.IDLE,
    pointers: new Map(),    // id указателя → { x, y } — последняя позиция; только касания, начатые на поле
    startX: 0, startY: 0,   // где началось касание (для порога)
    target: null,           // здание или табличка под пальцем в начале касания
    pinchDist: 0            // расстояние между пальцами на прошлом шаге щипка
};
let playerZoom = 1;

// isModalOpen() и onTileClick(scene, x, y) передаёт main.js:
// камера не знает про интерфейс и про то, что делает клик по клетке.
// Здание и табличка, которым нужен клик, подписываются на событие 'tap' (obj.on('tap', …)):
// камера шлёт его на отпускании касания, если касание началось на этом объекте. Иначе — клик по клетке.
// Интерфейс — HTML поверх холста: касания панелей до холста не доходят (ui/hud.js → blockGameInput),
// поэтому Phaser получает pointerdown только от игрового поля.
export function setupCameraControls(scene, { isModalOpen, onTileClick }) {
    const cam = scene.mainCam;
    cam.setZoom(PIXEL_RATIO * playerZoom);

    // currentlyOver — интерактивные объекты под указателем, верхний первым (Phaser, topOnly)
    scene.input.on('pointerdown', (pointer, currentlyOver) => {
        if (isModalOpen()) return;
        if (gesture.pointers.size >= 2) return;   // третий палец не участвует
        gesture.pointers.set(pointer.id, { x: pointer.x, y: pointer.y });

        if (gesture.pointers.size === 1) {
            gesture.mode = MODE.TOUCH;
            gesture.startX = pointer.x;
            gesture.startY = pointer.y;
            gesture.target = currentlyOver[0] || null;
        } else {
            startPinch();
        }
    });

    scene.input.on('pointermove', (pointer) => {
        const p = gesture.pointers.get(pointer.id);
        if (!p) return;
        if (isModalOpen()) { resetGesture(); return; }   // окно открылось посреди жеста — жест закончен

        const dx = pointer.x - p.x;
        const dy = pointer.y - p.y;
        p.x = pointer.x;
        p.y = pointer.y;

        if (gesture.mode === MODE.TOUCH) {
            const dist = Phaser.Math.Distance.Between(gesture.startX, gesture.startY, pointer.x, pointer.y);
            if (dist <= DRAG_THRESHOLD) return;
            gesture.mode = MODE.DRAG;
        }
        if (gesture.mode === MODE.DRAG) {
            cam.scrollX -= dx / cam.zoom;
            cam.scrollY -= dy / cam.zoom;
        } else if (gesture.mode === MODE.PINCH) {
            movePinch(dx / 2, dy / 2);
        }
    });

    scene.input.on('pointerup', (pointer) => {
        if (!gesture.pointers.has(pointer.id)) return;
        // Прерванное касание (touchcancel: жест «назад» с края, шторка, звонок) Phaser 4.3 присылает как
        // pointerup — это не клик. pointer.wasCanceled не годится: в 4.3 он не сбрасывается
        const isCanceled = pointer.event?.type === 'touchcancel';
        const isTap = gesture.mode === MODE.TOUCH && !isCanceled;
        const target = gesture.target;
        releasePointer(pointer.id);
        if (!isTap || isModalOpen()) return;

        // Сначала здание или табличка, на которых началось касание, потом клетка
        if (target && target.active && target.listenerCount('tap') > 0) {
            target.emit('tap', pointer);
            return;
        }
        const worldPoint = cam.getWorldPoint(pointer.x, pointer.y);
        const tile = getTileCoords(worldPoint.x, worldPoint.y);
        if (tile) onTileClick(scene, tile.x, tile.y);
    });

    // Отпустили не над холстом (над HTML-панелью или за окном): клика нет
    scene.input.on('pointerupoutside', (pointer) => {
        if (gesture.pointers.has(pointer.id)) releasePointer(pointer.id);
    });

    // Колесо — та же zoomAt, что и щипок: масштаб вокруг курсора
    scene.input.on('wheel', (pointer, gameObjects, deltaX, deltaY) => {
        if (isModalOpen()) return;
        zoomAt(cam, pointer.x, pointer.y, playerZoom * Math.exp(-deltaY * WHEEL_ZOOM_SPEED));
    });

    function startPinch() {
        gesture.mode = MODE.PINCH;
        gesture.target = null;
        gesture.pinchDist = pinchGeometry().dist;
    }

    // Один палец щипка сдвинулся на (dx, dy) — середина между пальцами сдвинулась на половину.
    // Карта едет за серединой, масштаб меняется во столько раз, во сколько изменилось расстояние, вокруг середины
    function movePinch(midDx, midDy) {
        const { midX, midY, dist } = pinchGeometry();
        cam.scrollX -= midDx / cam.zoom;
        cam.scrollY -= midDy / cam.zoom;
        if (gesture.pinchDist > 0 && dist > 0) {
            zoomAt(cam, midX, midY, playerZoom * dist / gesture.pinchDist);
        }
        gesture.pinchDist = dist;
    }

    // Палец отпущен. Остался один после щипка — он двигает карту от своей текущей точки (позиция в
    // gesture.pointers уже свежая, поэтому карта не прыгает); касанием это уже не станет.
    function releasePointer(id) {
        gesture.pointers.delete(id);
        if (gesture.pointers.size === 0) resetGesture();
        else if (gesture.mode === MODE.PINCH) gesture.mode = MODE.DRAG;
    }
}

function pinchGeometry() {
    const [a, b] = gesture.pointers.values();
    return {
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        dist: Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y)
    };
}

function resetGesture() {
    gesture.mode = MODE.IDLE;
    gesture.pointers.clear();
    gesture.target = null;
}

// Масштаб игрока newZoom (в пределах ZOOM_MIN–ZOOM_MAX) вокруг точки экрана (screenX, screenY):
// точка мира под ней остаётся на месте. Считаем сами, а не через getWorldPoint: его матрица обновляется
// раз за кадр, а за кадр может прийти несколько движений пальцев.
function zoomAt(cam, screenX, screenY, newZoom) {
    newZoom = Phaser.Math.Clamp(newZoom, ZOOM_MIN, ZOOM_MAX);
    const before = screenToWorld(cam, screenX, screenY);
    playerZoom = newZoom;
    cam.setZoom(PIXEL_RATIO * playerZoom);
    const after = screenToWorld(cam, screenX, screenY);
    cam.scrollX += before.x - after.x;
    cam.scrollY += before.y - after.y;
}

// Камера Phaser масштабирует вокруг своей середины (origin 0.5):
// экран = (мир − scroll − середина) × zoom + середина + положение камеры
function screenToWorld(cam, screenX, screenY) {
    const ox = cam.width * cam.originX;
    const oy = cam.height * cam.originY;
    return {
        x: (screenX - cam.x - ox) / cam.zoom + ox + cam.scrollX,
        y: (screenY - cam.y - oy) / cam.zoom + oy + cam.scrollY
    };
}

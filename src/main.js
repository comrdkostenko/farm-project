// Точка входа: загрузка 2.5D-спрайтов, конфиг Phaser, сцена (preload / create / update).
// Связывает модули между собой: только здесь ui и render подключаются к systems.
// Подключается из index.html как <script type="module"> — нужен локальный сервер или GitHub Pages.
import { gridConfig, getBiome, getOwnerType } from './config/world.js';
import { getParcelForTile } from './config/parcels.js';
import { BUILDINGS, getBuildingAt } from './config/buildings.js';
import { TILE_PALETTE } from './config/palette.js';
import { DEPTH } from './config/depth.js';
import { ENGINE } from './config/engine.js';
import { SAVE } from './config/save.js';
import { getTileCoords, getTileCenterWorld } from './core/iso.js';
import { PIXEL_RATIO, getCanvasSize } from './core/screen.js';
import { state } from './state/gameState.js';
import { BUILD_CANVAS_W, BUILD_CANVAS_H, BUILD_ORIGIN_Y, generateTexture, drawIsoTile, drawWaterTile, drawForestTile,
         drawBuilding2x2, generateCropTextures, generateFarmerTexture, generateSignTexture } from './render/textures.js';
import { renderBoard, renderCell, createHoverGraphics, updateHover } from './render/board.js';
import { createCadastralGraphics, renderParcelSigns } from './render/cadastre.js';
import { initFarming, executeTileAction, updateGrowth, rebuildGrowing } from './systems/farming.js';
import { loadGame, saveGame, deleteSave, watchOtherTabs } from './systems/save.js';
import { tick as tickClock, setSpeed, setHidden, skip as skipTime, getDayTime } from './systems/clock.js';
import { moveFarmerToAndExecute, updateFarmerMovement } from './systems/character.js';
import { setupCameraControls } from './systems/camera.js';
import { createUI, updateInventoryUI, updateClockUI, showWarning, spawnFloatingText,
         updatePlayerToolLabel } from './ui/hud.js';
import { openShopModal, openMarketModal, openStorageModal, openParcelPurchaseModal, isModalOpen } from './ui/modals.js';
import { createDevPanel } from './ui/devPanel.js';
import { TEXT } from './ui/theme.js';

// systems/farming.js не импортирует ui и render — передаём нужные функции
initFarming({ showWarning, spawnFloatingText, updateInventoryUI, renderCell,
              openShopModal, openMarketModal, openParcelPurchaseModal });

// Холст — в пикселях устройства (CSS-размер × k), браузер ужимает его обратно zoom = 1/k (B10, core/screen.js).
// Scale.RESIZE в Phaser 4.3 zoom не учитывает (холст = CSS-размер), поэтому Scale.NONE и свой resize — fitToScreen().
const container = document.getElementById('game-container');
const initialSize = getCanvasSize(container);
const config = {
    type: Phaser.WEBGL, // только WebGL: Canvas-рендер в Phaser 4 устарел (DECISIONS «Движок», 2026-12-14)
    width: initialSize.width,
    height: initialSize.height,
    parent: container,
    backgroundColor: '#111a10',
    fps: { limit: ENGINE.fpsLimit }, // почему не 60 — в config/engine.js (B23)
    input: { activePointers: 2 },    // два пальца — щипок (B11, systems/camera.js)
    scale: {
        mode: Phaser.Scale.NONE,
        zoom: 1 / PIXEL_RATIO
    },
    scene: { preload: preload, create: create, update: update }
};

// Спрайты из assets/sprites.js декодируем до старта Phaser:
// тогда в preload() их можно добавить синхронно через textures.addImage.
// Если файла нет или картинка не загрузилась — остаётся текстура, нарисованная кодом.
const SPRITES = window.SPRITES || {};
const spriteImages = {};

function loadSprites() {
    return Promise.all(Object.entries(SPRITES).map(([key, s]) => new Promise(resolve => {
        const img = new Image();
        img.onload = () => { spriteImages[key] = img; resolve(); };
        img.onerror = () => resolve();
        img.src = s.src;
    })));
}

// Игра скрыта (свёрнута вкладка или окно, телефон в другом приложении, погас экран) — часы на паузе.
// Окно видно, но не в фокусе — время идёт (DECISIONS 2026-12-15 «Время идёт только в открытой игре»).
document.addEventListener('visibilitychange', () => setHidden(document.hidden));
setHidden(document.hidden);

// Щипок не должен увеличивать страницу (B11). Android — user-scalable=no в index.html и touch-action в CSS;
// iOS Safari user-scalable не слушает — отменяем его жест масштаба.
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });

// Сохранение загружается до старта Phaser: create() выставит владельцев клеток по купленным
// участкам и нарисует поле и таблички уже по загруженному state. Индекс роста — заново.
const loadResult = loadGame();
rebuildGrowing();

let game;
loadSprites().then(() => { game = new Phaser.Game(config); });

function preload() {
    Object.entries(TILE_PALETTE).forEach(([key, c]) => {
        generateTexture(this, key, drawIsoTile(c.top, c.side));
    });

    generateTexture(this, 'biome_water', drawWaterTile());
    generateTexture(this, 'biome_forest', drawForestTile());

    BUILDINGS.forEach(b => {
        const key = 'building_' + b.id;
        if (spriteImages[key]) this.textures.addImage(key, spriteImages[key]);
        else generateTexture(this, key, drawBuilding2x2(b.wall, b.wallSide, b.roof), BUILD_CANVAS_W, BUILD_CANVAS_H);
    });

    generateCropTextures(this);
    generateFarmerTexture(this);
    generateSignTexture(this);
}

function create() {
    const scene = this;

    scene.worldGroup = scene.add.group();
    scene.uiGroup = scene.add.group();

    // Генерация мирового поля
    for (let y = 0; y < gridConfig.height; y++) {
        for (let x = 0; x < gridConfig.width; x++) {
            const cx = gridConfig.originX + (x - y) * (gridConfig.tileWidth / 2);
            const cy = gridConfig.originY + (x + y) * (gridConfig.tileHeight / 2);

            const biome = getBiome(x, y);
            const building = (biome === 'grass') ? getBuildingAt(x, y) : null;
            const parcel = getParcelForTile(x, y);
            const owner = (biome !== 'grass') ? 'public' : getOwnerType(x, y);

            let groundKey;
            if (biome === 'water') groundKey = 'biome_water';
            else if (biome === 'forest') groundKey = 'biome_forest';
            else if (owner === 'public') groundKey = 'tile_public';
            else groundKey = 'tile_grass';

            const tileSprite = scene.add.sprite(cx, cy, groundKey).setOrigin(0.5, 0).setDepth(x + y + DEPTH.TILE);
            scene.worldGroup.add(tileSprite);

            let cropSprite = scene.add.sprite(cx, cy + gridConfig.tileHeight / 2, 'tile_grass')
                .setOrigin(0.5, 0.333)
                .setVisible(false)
                .setDepth(x + y + DEPTH.CROP);
            scene.worldGroup.add(cropSprite);

            state.farmGrid[y][x].owner = owner;
            state.farmGrid[y][x].parcelId = parcel ? parcel.id : null;
            state.farmGrid[y][x].biome = biome;
            state.farmGrid[y][x].building = building;
            state.farmGrid[y][x].isBuilding = building !== null;
            state.farmGrid[y][x].tileSprite = tileSprite;
            state.farmGrid[y][x].cropSprite = cropSprite;
        }
    }

    // Отрисовка построек
    BUILDINGS.forEach(b => {
        const topCx = gridConfig.originX + (b.x0 - b.y0) * (gridConfig.tileWidth / 2);
        const topCy = gridConfig.originY + (b.x0 + b.y0) * (gridConfig.tileHeight / 2);
        const worldX = topCx;
        const worldY = topCy + gridConfig.tileHeight;

        // Спрайт из Blender несёт свой якорь и масштаб (рендер ×2), рисованная текстура — общие
        const spr = spriteImages['building_' + b.id] ? SPRITES['building_' + b.id] : null;
        const buildingSprite = scene.add.sprite(worldX, worldY, 'building_' + b.id)
            .setOrigin(spr ? spr.originX : 0.5, spr ? spr.originY : BUILD_ORIGIN_Y)
            .setScale(spr ? spr.scale : 1)
            .setInteractive({ useHandCursor: true })
            .setDepth(b.x1 + b.y1 + DEPTH.BUILDING);

        // 'tap' шлёт systems/camera.js на отпускании касания без сдвига и щипка (B11)
        buildingSprite.on('tap', () => {
            if (b.id === 'shop') openShopModal(scene);
            else if (b.id === 'market') openMarketModal(scene);
        });

        scene.worldGroup.add(buildingSprite);

        const label = scene.add.text(worldX, worldY - 110, b.name, TEXT.buildingLabel)
            .setOrigin(0.5).setDepth(b.x1 + b.y1 + DEPTH.BUILDING_LABEL);
        scene.worldGroup.add(label);
    });

    renderParcelSigns(scene, p => openParcelPurchaseModal(scene, p));

    createCadastralGraphics(scene);
    createHoverGraphics(scene);

    // Персонаж
    const initPos = getTileCenterWorld(state.player.gridX, state.player.gridY);
    state.player.sprite = scene.add.sprite(initPos.x, initPos.y, 'farmer')
        .setOrigin(0.5, 0.8)
        .setDepth(state.player.gridX + state.player.gridY + DEPTH.FARMER);
    scene.worldGroup.add(state.player.sprite);

    createUI(scene, { getDayTime, openShop: openShopModal, openMarket: openMarketModal, openStorage: openStorageModal });
    createDevPanel(scene, { setSpeed, skipTime, getDayTime }, { resetSave });

    // Камеры
    scene.mainCam = scene.cameras.main;
    scene.uiCam = scene.cameras.add(0, 0, scene.scale.width, scene.scale.height);

    scene.mainCam.ignore(scene.uiGroup);
    scene.uiCam.ignore(scene.worldGroup);

    const fieldWidth = (gridConfig.width + gridConfig.height) * (gridConfig.tileWidth / 2);
    const fieldHeight = (gridConfig.width + gridConfig.height) * (gridConfig.tileHeight / 2);
    const margin = 200;
    scene.mainCam.setBounds(
        gridConfig.originX - fieldWidth / 2 - margin,
        gridConfig.originY - margin,
        fieldWidth + margin * 2,
        fieldHeight + margin * 2
    );

    setupCameraControls(scene, { isModalOpen, onTileClick });
    renderBoard();
    updateInventoryUI();

    // Камера — на фермера (после загрузки он может стоять не на стартовой клетке)
    const startX = gridConfig.originX + (state.player.gridX - state.player.gridY) * (gridConfig.tileWidth / 2);
    const startY = gridConfig.originY + (state.player.gridX + state.player.gridY) * (gridConfig.tileHeight / 2);
    scene.mainCam.centerOn(startX, startY);

    setupAutosave(scene);
    if (loadResult.status === 'broken') {
        showWarning(scene, loadResult.backedUp
            ? '⚠️ Сохранение повреждено или несовместимо — начата новая игра. Старые данные отложены в резерв.'
            : '⚠️ Сохранение повреждено — начата новая игра. Отложить его не удалось, автосохранение выключено.');
    } else if (loadResult.status === 'newer') {
        showWarning(scene, '⚠️ Сохранение сделано более новой версией игры — обновите страницу (Ctrl+F5).\nПока не обновите, прогресс здесь не сохраняется.', SAVE.warningMs);
    } else if (loadResult.status === 'unavailable') {
        showWarning(scene, '⚠️ Браузер не даёт сохранять игру — прогресс не сохранится.');
    }

    scene.scale.on('resize', (gameSize) => {
        // Панели игрока — HTML, их раскладку при повороте экрана ведёт css/ui.css
        scene.uiCam.setSize(gameSize.width, gameSize.height);
    });
    watchScreenSize(scene);
}

// Размер экрана поменялся (поворот, окно, панель адреса, экранная клавиатура) — холст под новый CSS-размер × k.
// visualViewport ловит изменения, о которых window 'resize' на телефоне сообщает не всегда.
// Пересчёт — не чаще раза за кадр. Камеры в (0, 0) размером с прежний экран Phaser подгоняет сам;
// середину вида мира сохраняем, чтобы карта не уезжала при повороте.
function watchScreenSize(scene) {
    let pending = false;
    const fitToScreen = () => {
        pending = false;
        const size = getCanvasSize(container);
        if (size.width === scene.scale.width && size.height === scene.scale.height) return;
        const mid = scene.mainCam.midPoint;
        const midX = mid.x, midY = mid.y;
        scene.scale.resize(size.width, size.height);
        scene.mainCam.centerOn(midX, midY);
    };
    const request = () => {
        if (pending) return;
        pending = true;
        requestAnimationFrame(fitToScreen);
    };
    window.addEventListener('resize', request);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', request);
}

// Автосохранение: при скрытии игры (Android может закрыть свёрнутое приложение — DECISIONS 2026-12-15),
// при уходе со страницы (pagehide: закрытие вкладки, перезагрузка) и раз в SAVE.autosaveMs.
// Пока игра скрыта, часы стоят и менять нечего — по таймеру не пишем.
// Игра записана в другой вкладке — здесь запись выключается (watchOtherTabs), одно предупреждение.
function setupAutosave(scene) {
    watchOtherTabs(() => {
        showWarning(scene, '⚠️ Игра открыта в другой вкладке — здесь прогресс больше не сохраняется.\nЗакройте эту вкладку или обновите страницу.', SAVE.warningMs);
    });
    const autosave = () => {
        if (saveGame().firstFailure) {
            showWarning(scene, '⚠️ Не удалось сохранить игру: память браузера недоступна или заполнена.');
        }
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });
    window.addEventListener('pagehide', autosave);
    setInterval(() => { if (!document.hidden) autosave(); }, SAVE.autosaveMs);
}

// DEV-панель «Сбросить сохранение»: удалить и перезапустить игру. false — удалить не удалось.
function resetSave() {
    if (!deleteSave()) return false;
    window.location.reload();
    return true;
}

// Клик по клетке (не по интерфейсу и не конец перетаскивания) — вызывает systems/camera.js
function onTileClick(scene, x, y) {
    if (state.gameMode === 'game') {
        if (state.player.isMoving) {
            showWarning(scene, '⏳ Персонаж выполняет перемещение!');
            return;
        }
        moveFarmerToAndExecute(scene, x, y);
    } else {
        if (state.isCadastralLayerActive) {
            const parcel = getParcelForTile(x, y);
            if (parcel && parcel.owner === 'npc') {
                openParcelPurchaseModal(scene, parcel);
                return;
            }
        }
        executeTileAction(scene, x, y);
    }
}

function update(time, delta) {
    const scene = this;
    const pointer = scene.input.activePointer;

    // Один общий тик игрового времени: часы, затем рост посадок
    tickClock(time);
    updateGrowth();

    // Фермер пока ходит по реальному времени (перевод на игровое — этап 6, B14)
    updateFarmerMovement(scene, delta);

    updatePlayerToolLabel();
    updateClockUI();

    // Клетка под курсором считается каждый кадр (камера могла сдвинуться), рамка рисуется только при смене клетки.
    // Курсор ушёл с холста на HTML-панель — рамку прячем (isOver снимается при уходе мыши с холста)
    let tile = null;
    if (scene.input.isOver) {
        const worldPoint = scene.mainCam.getWorldPoint(pointer.x, pointer.y);
        tile = getTileCoords(worldPoint.x, worldPoint.y);
    }
    updateHover(tile);
}

// Интерфейс поверх игры (uiCam): верхняя панель, инвентарь, предупреждения, панель инструментов.
import { CROPS } from '../config/crops.js';
import { DEPTH } from '../config/depth.js';
import { TOOLS, toolLabel } from '../config/tools.js';
import { getTileCenterWorld } from '../core/iso.js';
import { state } from '../state/gameState.js';
import { clearCadastralOverlay, renderCadastralOverlay } from '../render/cadastre.js';
import { COLORS, TEXT, BUTTON } from './theme.js';

// Ссылки на объекты интерфейса: создаются в createUI() (окна — в ui/modals.js)
export const ui = {
    statusText: null,
    inventoryText: null,
    warningText: null,
    warningTimer: null,         // таймер, который спрячет предупреждение
    legendText: null,
    topBarBg: null,
    bottomBarBg: null,
    modeToggleBtn: null,
    toolbarButtons: [],
    cadastralToggleBtn: null,
    cropSubmenuGroup: null,
    playerToolLabel: null,      // подпись инструмента над фермером (в worldGroup)
    activeModalContainer: null  // открытое окно магазина / рынка / участка
};

export function createUI(scene) {
    const w = scene.scale.width;
    const h = scene.scale.height;

    ui.topBarBg = scene.add.rectangle(w / 2, 28, w, 56, COLORS.panelBg, COLORS.panelAlpha);
    scene.uiGroup.add(ui.topBarBg);

    ui.statusText = scene.add.text(20, 20, `Инструмент: ${toolLabel(state.currentTool)}`, TEXT.status);
    scene.uiGroup.add(ui.statusText);

    ui.inventoryText = scene.add.text(w - 20, 18, '', TEXT.inventory).setOrigin(1, 0);
    scene.uiGroup.add(ui.inventoryText);

    ui.warningText = scene.add.text(w / 2, 90, '', TEXT.warning).setOrigin(0.5).setVisible(false);
    scene.uiGroup.add(ui.warningText);

    ui.modeToggleBtn = scene.add.text(w / 2 - 130, 28, '🎮 Режим: ИГРА', {
        ...BUTTON.top, backgroundColor: COLORS.modeGame
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    ui.modeToggleBtn.on('pointerdown', () => toggleGameDevMode(scene));
    scene.uiGroup.add(ui.modeToggleBtn);

    ui.cadastralToggleBtn = scene.add.text(w / 2 + 130, 28, '🗺️ Карта: ВЫКЛ', {
        ...BUTTON.top, backgroundColor: COLORS.mapOff
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    ui.cadastralToggleBtn.on('pointerdown', () => toggleCadastralLayer(scene));
    scene.uiGroup.add(ui.cadastralToggleBtn);

    ui.legendText = scene.add.text(w / 2, 60, 'Включите карту земель 🗺️, чтобы смотреть и покупать участки', TEXT.legend)
        .setOrigin(0.5, 0);
    scene.uiGroup.add(ui.legendText);

    ui.bottomBarBg = scene.add.rectangle(w / 2, h - 35, w, 70, COLORS.panelBg, COLORS.panelAlpha);
    scene.uiGroup.add(ui.bottomBarBg);

    ui.cropSubmenuGroup = scene.add.container(0, h - 80).setVisible(false);
    scene.uiGroup.add(ui.cropSubmenuGroup);

    const cropSubBg = scene.add.rectangle(w / 2, 0, 360, 36, COLORS.submenuBg, 0.95).setStrokeStyle(1, COLORS.submenuStroke);
    ui.cropSubmenuGroup.add(cropSubBg);

    const cropKeys = ['wheat', 'carrot', 'apple'];
    cropKeys.forEach((key, idx) => {
        const crop = CROPS[key];
        const btnX = w / 2 - 110 + idx * 110;
        const btn = scene.add.text(btnX, 0, `${crop.icon} ${crop.name}`, BUTTON.crop)
            .setOrigin(0.5).setInteractive({ useHandCursor: true });

        btn.on('pointerdown', () => selectCrop(key));
        ui.cropSubmenuGroup.add(btn);
    });

    const tools = Object.keys(TOOLS);

    ui.toolbarButtons = [];
    const spacing = Math.min(120, (w - 40) / tools.length);
    const startX = w / 2 - ((tools.length - 1) * spacing) / 2;

    tools.forEach((id, i) => {
        const btn = scene.add.text(startX + i * spacing, h - 35, toolLabel(id), BUTTON.tool)
            .setOrigin(0.5).setInteractive({ useHandCursor: true });

        btn.on('pointerdown', () => setTool(scene, id));
        scene.uiGroup.add(btn);
        ui.toolbarButtons.push(btn);
    });

    ui.playerToolLabel = scene.add.text(0, 0, toolLabel(state.currentTool), TEXT.toolLabel).setOrigin(0.5).setDepth(DEPTH.TOOL_LABEL);
    scene.worldGroup.add(ui.playerToolLabel);
}

export function repositionUI(scene, w, h) {
    ui.topBarBg.setPosition(w / 2, 28).setSize(w, 56);
    ui.bottomBarBg.setPosition(w / 2, h - 35).setSize(w, 70);
    ui.inventoryText.setPosition(w - 20, 18);
    ui.cadastralToggleBtn.setPosition(w / 2 + 130, 28);
    ui.modeToggleBtn.setPosition(w / 2 - 130, 28);
    ui.legendText.setPosition(w / 2, 60);
    ui.cropSubmenuGroup.setPosition(0, h - 80);

    const spacing = Math.min(120, (w - 40) / ui.toolbarButtons.length);
    const startX = w / 2 - ((ui.toolbarButtons.length - 1) * spacing) / 2;
    ui.toolbarButtons.forEach((btn, i) => {
        btn.setPosition(startX + i * spacing, h - 35);
    });
}

export function updateInventoryUI() {
    ui.inventoryText.setText(
        `🪙 ${state.money} монет  |  ` +
        `🌱 Семена: 🌾${state.inventory.seeds.wheat} 🥕${state.inventory.seeds.carrot} 🍎${state.inventory.seeds.apple}  |  ` +
        `📦 Урожай: 🌾${state.inventory.harvest.wheat} 🥕${state.inventory.harvest.carrot} 🍎${state.inventory.harvest.apple}`
    );
}

// durationMs — сколько показывать; таймер прошлого предупреждения снимается, чтобы он не спрятал новое раньше срока
export function showWarning(scene, text, durationMs = 3500) {
    ui.warningText.setText(text).setVisible(true);
    if (ui.warningTimer) ui.warningTimer.remove();
    ui.warningTimer = scene.time.delayedCall(durationMs, () => ui.warningText.setVisible(false));
}

export function spawnFloatingText(scene, tileX, tileY, text, color) {
    const pos = getTileCenterWorld(tileX, tileY);
    const floatText = scene.add.text(pos.x, pos.y - 15, text, { ...TEXT.floating, fill: color }).setOrigin(0.5).setDepth(tileX + tileY + DEPTH.FLOATING_TEXT);

    scene.tweens.add({
        targets: floatText,
        y: pos.y - 50,
        alpha: 0,
        duration: 1200,
        onComplete: () => floatText.destroy()
    });
}

export function setTool(scene, tool) {
    if (state.gameMode === 'game' && state.player.isMoving) {
        showWarning(scene, '⏳ Нельзя менять инструмент, пока персонаж в пути!');
        return;
    }
    state.currentTool = tool;

    // У посева в подписи — выбранная культура
    const label = (tool === 'plant')
        ? `${toolLabel('plant')} (${CROPS[state.selectedCropType].name})`
        : toolLabel(tool);

    ui.statusText.setText(`Инструмент: ${label}`);
    if (ui.playerToolLabel) ui.playerToolLabel.setText(label);
    ui.cropSubmenuGroup.setVisible(tool === 'plant');
}

export function selectCrop(cropKey) {
    state.selectedCropType = cropKey;
    const toolName = `${toolLabel('plant')} (${CROPS[cropKey].name})`;
    ui.statusText.setText(`Инструмент: ${toolName}`);
    if (ui.playerToolLabel) ui.playerToolLabel.setText(`${TOOLS.plant.icon} ${CROPS[cropKey].name}`);
}

export function toggleGameDevMode(scene) {
    if (state.player.isMoving) {
        showWarning(scene, '⏳ Нельзя менять режим во время движения персонажа!');
        return;
    }
    if (state.gameMode === 'game') {
        state.gameMode = 'dev';
        ui.modeToggleBtn.setText('🛠️ Режим: DEV').setBackgroundColor(COLORS.modeDev);
        showWarning(scene, '🛠️ Включен Режим Разработчика. Быстрое редактирование клеток без ходьбы.');
    } else {
        state.gameMode = 'game';
        ui.modeToggleBtn.setText('🎮 Режим: ИГРА').setBackgroundColor(COLORS.modeGame);
        showWarning(scene, '🎮 Включен Игровой Режим. Фермер ходит к клеткам и использует инструмент.');
    }
}

export function toggleCadastralLayer(scene) {
    state.isCadastralLayerActive = !state.isCadastralLayerActive;
    if (state.isCadastralLayerActive) {
        ui.cadastralToggleBtn.setText('🗺️ Карта: ВКЛ').setBackgroundColor(COLORS.mapOn);
        // Контуры рисуются один раз; после покупки участка их перерисовывает окно покупки (ui/modals.js)
        renderCadastralOverlay(scene);
        showWarning(scene, '🗺️ Карта земель включена. Нажмите на любой участок, чтобы посмотреть его или купить.');
    } else {
        ui.cadastralToggleBtn.setText('🗺️ Карта: ВЫКЛ').setBackgroundColor(COLORS.mapOff);
        clearCadastralOverlay();
    }
}

export function isPointerOverUI(pointer) {
    return pointer.y < 60 || pointer.y > window.innerHeight - 75;
}

// Подпись инструмента следует за фермером; вызывается из update()
export function updatePlayerToolLabel() {
    if (ui.playerToolLabel && state.player.sprite) {
        ui.playerToolLabel.setPosition(state.player.sprite.x, state.player.sprite.y - 42);
    }
}

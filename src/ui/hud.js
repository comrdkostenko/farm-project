// Интерфейс поверх игры (uiCam): верхняя панель, инвентарь, предупреждения, панель инструментов.
import { CROPS } from '../config/crops.js';
import { getTileCenterWorld } from '../core/iso.js';
import { state } from '../state/gameState.js';
import { clearCadastralOverlay } from '../render/cadastre.js';

// Ссылки на объекты интерфейса: создаются в createUI() (окна — в ui/modals.js)
export const ui = {
    statusText: null,
    inventoryText: null,
    warningText: null,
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

    ui.topBarBg = scene.add.rectangle(w / 2, 28, w, 56, 0x11161d, 0.9);
    scene.uiGroup.add(ui.topBarBg);

    ui.statusText = scene.add.text(20, 20, 'Инструмент: 🚜 Вспашка', {
        fontSize: '14px', fill: '#ffcc00', fontStyle: 'bold'
    });
    scene.uiGroup.add(ui.statusText);

    ui.inventoryText = scene.add.text(w - 20, 18, '', {
        fontSize: '13px', fill: '#ffffff', align: 'right'
    }).setOrigin(1, 0);
    scene.uiGroup.add(ui.inventoryText);

    ui.warningText = scene.add.text(w / 2, 90, '', {
        fontSize: '14px', fill: '#ffdd55', backgroundColor: '#000000ee', padding: { x: 12, y: 6 }
    }).setOrigin(0.5).setVisible(false);
    scene.uiGroup.add(ui.warningText);

    ui.modeToggleBtn = scene.add.text(w / 2 - 130, 28, '🎮 Режим: ИГРА', {
        fontSize: '13px', fill: '#ffffff', backgroundColor: '#2b8a3e', padding: { x: 10, y: 6 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    ui.modeToggleBtn.on('pointerdown', () => toggleGameDevMode(scene));
    scene.uiGroup.add(ui.modeToggleBtn);

    ui.cadastralToggleBtn = scene.add.text(w / 2 + 130, 28, '🗺️ Карта: ВЫКЛ', {
        fontSize: '13px', fill: '#ffffff', backgroundColor: '#3a4e68', padding: { x: 10, y: 6 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    ui.cadastralToggleBtn.on('pointerdown', () => toggleCadastralLayer(scene));
    scene.uiGroup.add(ui.cadastralToggleBtn);

    ui.legendText = scene.add.text(w / 2, 60, 'Включите карту земель 🗺️, чтобы смотреть и покупать участки', {
        fontSize: '11px', fill: '#aaaaaa'
    }).setOrigin(0.5, 0);
    scene.uiGroup.add(ui.legendText);

    ui.bottomBarBg = scene.add.rectangle(w / 2, h - 35, w, 70, 0x11161d, 0.9);
    scene.uiGroup.add(ui.bottomBarBg);

    ui.cropSubmenuGroup = scene.add.container(0, h - 80).setVisible(false);
    scene.uiGroup.add(ui.cropSubmenuGroup);

    const cropSubBg = scene.add.rectangle(w / 2, 0, 360, 36, 0x1a2636, 0.95).setStrokeStyle(1, 0x3d6b8a);
    ui.cropSubmenuGroup.add(cropSubBg);

    const cropKeys = ['wheat', 'carrot', 'apple'];
    cropKeys.forEach((key, idx) => {
        const crop = CROPS[key];
        const btnX = w / 2 - 110 + idx * 110;
        const btn = scene.add.text(btnX, 0, `${crop.icon} ${crop.name}`, {
            fontSize: '12px', fill: '#ffffff', backgroundColor: '#2c4f66', padding: { x: 8, y: 4 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });

        btn.on('pointerdown', () => selectCrop(key));
        ui.cropSubmenuGroup.add(btn);
    });

    const tools = [
        { id: 'plow', label: '🚜 Вспашка' },
        { id: 'cultivate', label: '⚙️ Культивация' },
        { id: 'plant', label: '🌱 Посев' },
        { id: 'water', label: '💧 Полив' },
        { id: 'harvest', label: '🌾 Сбор' },
        { id: 'uproot', label: '🪓 Расчистка' }
    ];

    ui.toolbarButtons = [];
    const spacing = Math.min(120, (w - 40) / tools.length);
    const startX = w / 2 - ((tools.length - 1) * spacing) / 2;

    tools.forEach((t, i) => {
        const btn = scene.add.text(startX + i * spacing, h - 35, t.label, {
            fontSize: '12px', fill: '#ffffff', backgroundColor: '#2d4c1e', padding: { x: 8, y: 8 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });

        btn.on('pointerdown', () => setTool(scene, t.id, t.label));
        scene.uiGroup.add(btn);
        ui.toolbarButtons.push(btn);
    });

    ui.playerToolLabel = scene.add.text(0, 0, '🚜 Вспашка', {
        fontSize: '11px', fill: '#ffffff', backgroundColor: '#000000aa', padding: { x: 4, y: 2 }
    }).setOrigin(0.5).setDepth(200);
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

export function showWarning(scene, text) {
    ui.warningText.setText(text).setVisible(true);
    scene.time.delayedCall(3500, () => ui.warningText.setVisible(false));
}

export function spawnFloatingText(scene, tileX, tileY, text, color) {
    const pos = getTileCenterWorld(tileX, tileY);
    const floatText = scene.add.text(pos.x, pos.y - 15, text, {
        fontSize: '15px', fill: color, fontStyle: 'bold', stroke: '#000000', strokeThickness: 3
    }).setOrigin(0.5).setDepth(tileX + tileY + 2);

    scene.tweens.add({
        targets: floatText,
        y: pos.y - 50,
        alpha: 0,
        duration: 1200,
        onComplete: () => floatText.destroy()
    });
}

export function setTool(scene, tool, label) {
    if (state.gameMode === 'game' && state.player.isMoving) {
        showWarning(scene, '⏳ Нельзя менять инструмент, пока персонаж в пути!');
        return;
    }
    state.currentTool = tool;

    const toolIcons = {
        plow: '🚜 Вспашка',
        cultivate: '⚙️ Культивация',
        plant: `🌱 Посев (${CROPS[state.selectedCropType].name})`,
        water: '💧 Полив',
        harvest: '🌾 Сбор',
        uproot: '🪓 Расчистка'
    };

    ui.statusText.setText(`Инструмент: ${toolIcons[tool]}`);
    if (ui.playerToolLabel) ui.playerToolLabel.setText(toolIcons[tool]);
    ui.cropSubmenuGroup.setVisible(tool === 'plant');
}

export function selectCrop(cropKey) {
    state.selectedCropType = cropKey;
    const toolName = `🌱 Посев (${CROPS[cropKey].name})`;
    ui.statusText.setText(`Инструмент: ${toolName}`);
    if (ui.playerToolLabel) ui.playerToolLabel.setText(`🌱 ${CROPS[cropKey].name}`);
}

export function toggleGameDevMode(scene) {
    if (state.player.isMoving) {
        showWarning(scene, '⏳ Нельзя менять режим во время движения персонажа!');
        return;
    }
    if (state.gameMode === 'game') {
        state.gameMode = 'dev';
        ui.modeToggleBtn.setText('🛠️ Режим: DEV').setBackgroundColor('#c92a2a');
        showWarning(scene, '🛠️ Включен Режим Разработчика. Быстрое редактирование клеток без ходьбы.');
    } else {
        state.gameMode = 'game';
        ui.modeToggleBtn.setText('🎮 Режим: ИГРА').setBackgroundColor('#2b8a3e');
        showWarning(scene, '🎮 Включен Игровой Режим. Фермер ходит к клеткам и использует инструмент.');
    }
}

export function toggleCadastralLayer(scene) {
    state.isCadastralLayerActive = !state.isCadastralLayerActive;
    if (state.isCadastralLayerActive) {
        ui.cadastralToggleBtn.setText('🗺️ Карта: ВКЛ').setBackgroundColor('#2a75d3');
        showWarning(scene, '🗺️ Карта земель включена. Нажмите на любой участок, чтобы посмотреть его или купить.');
    } else {
        ui.cadastralToggleBtn.setText('🗺️ Карта: ВЫКЛ').setBackgroundColor('#3a4e68');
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

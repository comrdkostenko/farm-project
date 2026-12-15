// Земледелие: действия инструментов на клетке и рост культур.
// systems не импортирует ui и render: функции интерфейса и отрисовки
// (предупреждения, всплывающий текст, окна, renderCell) подключает main.js через initFarming().
// После действия перерисовывается только изменённая клетка: hooks.renderCell(x, y).
// Рост — в игровом времени (systems/clock.js): у посадки nextStageAt — игровое время конца
// текущей стадии; updateGrowth() из update() проверяет только растущие клетки.
// cell.crop — только простые данные (тип, стадия, сроки): переживает JSON.stringify без потерь.
import { CROPS } from '../config/crops.js';
import { CELL } from '../config/cells.js';
import { TOOLS, toolDoneText } from '../config/tools.js';
import { getParcelForTile } from '../config/parcels.js';
import { gridConfig } from '../config/world.js';
import { state } from '../state/gameState.js';
import { getGameTime } from './clock.js';

// Индекс растущих клеток (ключ y * ширина + x), чтобы тик не обходил все 1600 клеток.
// Производные данные: в сохранение не идут, после загрузки собираются заново — rebuildGrowing().
const growing = new Set();

const hooks = {
    showWarning: null,
    spawnFloatingText: null,
    updateInventoryUI: null,
    renderCell: null,
    openShopModal: null,
    openMarketModal: null,
    openParcelPurchaseModal: null
};

export function initFarming(fns) {
    Object.assign(hooks, fns);
}

export function executeTileAction(scene, x, y) {
    const cell = state.farmGrid[y][x];

    if (cell.owner === 'npc') {
        const parcel = getParcelForTile(x, y);
        if (parcel) {
            hooks.showWarning(scene, `⛔ Чужая земля (${parcel.name}). Купите участок, чтобы работать здесь!`);
            if (state.isCadastralLayerActive) hooks.openParcelPurchaseModal(scene, parcel);
        }
        return;
    }

    if (cell.owner === 'public') {
        if (cell.building) {
            if (cell.building.id === 'shop') hooks.openShopModal(scene);
            else if (cell.building.id === 'market') hooks.openMarketModal(scene);
        } else {
            hooks.showWarning(scene, '🚧 Это общественная земля (дорога / город / лес). Здесь нельзя вести сельхозработы!');
        }
        return;
    }

    // Выполнение инструментов на земле игрока
    if (state.currentTool === 'plow') {
        // Вспахать можно только дикую траву, стерню после зерна или убранную грядку
        if (cell.state === CELL.GRASS || cell.state === CELL.STUBBLE || cell.state === CELL.HARVESTED_BED) {
            cell.state = CELL.PLOWED;
            cell.isWatered = false;
            hooks.spawnFloatingText(scene, x, y, toolDoneText('plow'), TOOLS.plow.doneColor);
            hooks.renderCell(x, y);
        } else if (cell.state === CELL.PLOWED) {
            hooks.showWarning(scene, 'Земля уже вспахана!');
        } else if (cell.state === CELL.CULTIVATED) {
            hooks.showWarning(scene, 'Земля уже прокультивирована!');
        }
    } else if (state.currentTool === 'cultivate') {
        // ТЕПЕРЬ ПОСЛЕ УБОРКИ ПОЛЕ НЕЛЬЗЯ СРАЗУ КУЛЬТИВИРОВАТЬ! Нужно сначала снова вспахать.
        if (cell.state === CELL.PLOWED) {
            cell.state = CELL.CULTIVATED;
            removeCrop(cell, x, y);
            hooks.spawnFloatingText(scene, x, y, toolDoneText('cultivate'), TOOLS.cultivate.doneColor);
            hooks.renderCell(x, y);
        } else if (cell.state === CELL.STUBBLE || cell.state === CELL.HARVESTED_BED) {
            hooks.showWarning(scene, '⚠️ После сбора урожая поле нужно снова ВСПАХАТЬ плугом!');
        } else {
            hooks.showWarning(scene, 'Сначала вспашите необработанную землю!');
        }
    } else if (state.currentTool === 'plant') {
        if (cell.state !== CELL.CULTIVATED) {
            hooks.showWarning(scene, 'Для посева земля должна быть прокультивирована!');
            return;
        }
        if (cell.crop) {
            hooks.showWarning(scene, 'Здесь уже есть посев!');
            return;
        }

        if (state.inventory.seeds[state.selectedCropType] <= 0) {
            hooks.showWarning(scene, `❌ Нет семян: ${CROPS[state.selectedCropType].name}! Купите в Магазине семян.`);
            return;
        }

        state.inventory.seeds[state.selectedCropType]--;
        hooks.updateInventoryUI();

        const cropData = CROPS[state.selectedCropType];
        // Длительность стадии считается в момент её начала, с учётом полива на этот момент
        cell.crop = {
            type: state.selectedCropType,
            stage: 1,
            maxStage: cropData.maxStage,
            nextStageAt: cropData.maxStage > 1 ? getGameTime() + getGrowthDelay(cell, cropData) : null
        };
        if (cell.crop.nextStageAt !== null) growing.add(cellKey(x, y));

        hooks.spawnFloatingText(scene, x, y, `${TOOLS.plant.icon} ${cropData.name}`, TOOLS.plant.doneColor);
        hooks.renderCell(x, y);
    } else if (state.currentTool === 'water') {
        if (!cell.isWatered) {
            cell.isWatered = true;
            hooks.spawnFloatingText(scene, x, y, toolDoneText('water'), TOOLS.water.doneColor);
            hooks.renderCell(x, y);
        } else {
            hooks.showWarning(scene, 'Участок уже полит!');
        }
    } else if (state.currentTool === 'harvest') {
        if (cell.crop && cell.crop.stage === cell.crop.maxStage) {
            const type = cell.crop.type;
            const cropData = CROPS[type];
            state.inventory.harvest[type]++;
            hooks.updateInventoryUI();

            hooks.spawnFloatingText(scene, x, y, `+1 ${cropData.icon} ${cropData.name}`, TOOLS.harvest.doneColor);
            removeCrop(cell, x, y);
            // После сбора поле переходит в состояние культуры (стерня / грядка) и требует повторной вспашки
            cell.state = cropData.afterHarvestState;
            hooks.renderCell(x, y);
        } else {
            hooks.showWarning(scene, 'Урожай еще не созрел или поле пустое!');
        }
    } else if (state.currentTool === 'uproot') {
        removeCrop(cell, x, y);
        cell.state = CELL.GRASS;
        cell.isWatered = false;
        hooks.spawnFloatingText(scene, x, y, toolDoneText('uproot'), TOOLS.uproot.doneColor);
        hooks.renderCell(x, y);
    }
}

// Тик роста: вызывается из update() после clock.advance(). Проверяет только растущие клетки.
// За один большой скачок времени посадка может пройти несколько стадий: следующая стадия
// отсчитывается от конца предыдущей (nextStageAt), а не от «сейчас». Клетка перерисовывается
// только при смене стадии.
export function updateGrowth() {
    if (growing.size === 0) return;
    const now = getGameTime();
    for (const key of growing) {
        const x = key % gridConfig.width;
        const y = (key - x) / gridConfig.width;
        const cell = state.farmGrid[y][x];
        const crop = cell.crop;
        if (!crop || crop.nextStageAt === null || crop.stage >= crop.maxStage) {
            growing.delete(key);
            continue;
        }
        if (now < crop.nextStageAt) continue;

        const cropData = CROPS[crop.type];
        while (crop.stage < crop.maxStage && now >= crop.nextStageAt) {
            crop.stage++;
            crop.nextStageAt = crop.stage < crop.maxStage ? crop.nextStageAt + getGrowthDelay(cell, cropData) : null;
        }
        if (crop.nextStageAt === null) growing.delete(key);
        hooks.renderCell(x, y);
    }
}

// Индекс растущих клеток заново по farmGrid (клетки, где crop.nextStageAt !== null) —
// после загрузки сохранения (main.js). Полный обход — только при старте.
export function rebuildGrowing() {
    growing.clear();
    for (let y = 0; y < gridConfig.height; y++) {
        for (let x = 0; x < gridConfig.width; x++) {
            const crop = state.farmGrid[y][x].crop;
            if (crop && crop.nextStageAt !== null) growing.add(cellKey(x, y));
        }
    }
}

function cellKey(x, y) {
    return y * gridConfig.width + x;
}

function removeCrop(cell, x, y) {
    cell.crop = null;
    growing.delete(cellKey(x, y));
}

// Время одной стадии роста в игровых секундах: на политой клетке — с множителем полива из конфига
function getGrowthDelay(cell, cropData) {
    return cell.isWatered ? cropData.growthTime * TOOLS.water.growthTimeFactor : cropData.growthTime;
}

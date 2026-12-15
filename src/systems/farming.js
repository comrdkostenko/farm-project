// Земледелие: действия инструментов на клетке и рост культур.
// systems не импортирует ui и render: функции интерфейса и отрисовки
// (предупреждения, всплывающий текст, окна, renderCell) подключает main.js через initFarming().
// После действия перерисовывается только изменённая клетка: hooks.renderCell(x, y).
import { CROPS } from '../config/crops.js';
import { CELL } from '../config/cells.js';
import { TOOLS, toolDoneText } from '../config/tools.js';
import { getParcelForTile } from '../config/parcels.js';
import { state } from '../state/gameState.js';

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
            resetCropTimer(cell);
            cell.state = CELL.CULTIVATED;
            cell.crop = null;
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
        cell.crop = {
            type: state.selectedCropType,
            stage: 1,
            maxStage: cropData.maxStage,
            timer: null
        };

        hooks.spawnFloatingText(scene, x, y, `${TOOLS.plant.icon} ${cropData.name}`, TOOLS.plant.doneColor);
        hooks.renderCell(x, y);

        const growthDelay = getGrowthDelay(cell, cropData);
        cell.crop.timer = scene.time.addEvent({
            delay: growthDelay,
            callback: () => advanceCropStage(scene, x, y)
        });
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
            resetCropTimer(cell);
            cell.crop = null;
            // После сбора поле переходит в состояние культуры (стерня / грядка) и требует повторной вспашки
            cell.state = cropData.afterHarvestState;
            hooks.renderCell(x, y);
        } else {
            hooks.showWarning(scene, 'Урожай еще не созрел или поле пустое!');
        }
    } else if (state.currentTool === 'uproot') {
        resetCropTimer(cell);
        cell.crop = null;
        cell.state = CELL.GRASS;
        cell.isWatered = false;
        hooks.spawnFloatingText(scene, x, y, toolDoneText('uproot'), TOOLS.uproot.doneColor);
        hooks.renderCell(x, y);
    }
}

function advanceCropStage(scene, x, y) {
    const cell = state.farmGrid[y][x];
    if (cell.crop && cell.crop.stage < cell.crop.maxStage) {
        cell.crop.stage++;
        hooks.renderCell(x, y);
        if (cell.crop.stage < cell.crop.maxStage) {
            const cropData = CROPS[cell.crop.type];
            const growthDelay = getGrowthDelay(cell, cropData);
            cell.crop.timer = scene.time.addEvent({
                delay: growthDelay,
                callback: () => advanceCropStage(scene, x, y)
            });
        }
    }
}

// Время одной стадии роста: на политой клетке — с множителем полива из конфига
function getGrowthDelay(cell, cropData) {
    return cell.isWatered ? cropData.growthTime * TOOLS.water.growthTimeFactor : cropData.growthTime;
}

function resetCropTimer(cell) {
    if (cell.crop && cell.crop.timer) {
        cell.crop.timer.destroy();
        cell.crop.timer = null;
    }
}

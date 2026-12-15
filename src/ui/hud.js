// Интерфейс игрока поверх игры — HTML-элементы (#hud), а не объекты Phaser:
// монеты и время сверху, тосты, кнопки зданий справа внизу, инструменты и подменю посева снизу слева.
// Раскладка и стиль — css/ui.css (DECISIONS 2026-12-15 «Интерфейс на телефоне»).
// В Phaser остаются подпись инструмента над фермером и всплывающий текст (оба в worldGroup).
import { CROPS } from '../config/crops.js';
import { DEPTH } from '../config/depth.js';
import { TOOLS, toolLabel } from '../config/tools.js';
import { getTileCenterWorld } from '../core/iso.js';
import { state } from '../state/gameState.js';
import { clearCadastralOverlay, renderCadastralOverlay } from '../render/cadastre.js';
import { TEXT, FLOATING } from './theme.js';

// Ссылки на объекты интерфейса: создаются в createUI() (окна — в ui/modals.js)
export const ui = {
    root: null,                 // <div id="hud">
    money: null,                // число монет
    clock: null,                // дата и время
    clockText: '',              // что написано сейчас — DOM трогаем только при смене минуты
    getDayTime: null,           // из main.js (ui не импортирует systems)
    toast: null,
    toastTimer: null,           // таймер, который спрячет тост
    toolButtons: {},            // id инструмента → кнопка
    cropButtons: {},            // id культуры → кнопка
    cropCounts: {},             // id культуры → число семян на кнопке
    cropSubmenu: null,
    mapButton: null,
    playerToolLabel: null,      // подпись инструмента над фермером (в worldGroup)
    floatingTexts: [],          // пул всплывающего текста (в worldGroup), порядок — по времени последнего показа
    activeModal: null,          // открытое окно (<div id="modal">, ui/modals.js)
    onInventoryChange: null     // обновить открытое окно при смене монет и запасов (ставит ui/modals.js)
};

// Кнопки зданий справа внизу (сверху вниз)
const BUILDING_BUTTONS = [
    { id: 'shop',    icon: '🏪', label: 'Магазин' },
    { id: 'market',  icon: '⚖️', label: 'Рынок' },
    { id: 'map',     icon: '🗺️', label: 'Карта' },
    { id: 'storage', icon: '📦', label: 'Склад' }
];

// actions: { getDayTime, openShop, openMarket, openStorage } — из main.js
// (hud не импортирует modals: modals импортирует hud)
export function createUI(scene, actions) {
    ui.getDayTime = actions.getDayTime;

    const root = document.createElement('div');
    root.id = 'hud';
    root.innerHTML = `
        <div class="ui-chip ui-money">🪙 <span data-f="money"></span></div>
        <div class="ui-chip ui-clock">🕒 <span data-f="clock"></span></div>
        <div class="ui-buildings">
            ${BUILDING_BUTTONS.map(b => iconButton(b.icon, b.label, `data-b="${b.id}"`)).join('')}
        </div>
        <div class="ui-tools">
            <div class="ui-crops" data-f="crops" hidden>
                ${Object.entries(CROPS).map(([id, c]) => `
                    <button data-crop="${id}" title="${c.name}">
                        <span class="ui-icon">${c.icon}</span><span class="ui-count" data-count="${id}">0</span>
                    </button>`).join('')}
                <button class="ui-close" data-a="closeCrops" title="Скрыть">✕</button>
            </div>
            <div class="ui-toolbar">
                ${Object.entries(TOOLS).map(([id, t]) => iconButton(t.icon, t.name, `data-tool="${id}"`)).join('')}
            </div>
        </div>`;

    ui.root = root;
    ui.money = root.querySelector('[data-f="money"]');
    ui.clock = root.querySelector('[data-f="clock"]');
    // Тост — отдельно от #hud: он должен быть виден и поверх затемнения окна
    ui.toast = document.createElement('div');
    ui.toast.className = 'ui-toast';
    ui.toast.hidden = true;
    document.body.appendChild(ui.toast);
    ui.cropSubmenu = root.querySelector('[data-f="crops"]');
    ui.mapButton = root.querySelector('[data-b="map"]');
    root.querySelectorAll('[data-tool]').forEach(btn => { ui.toolButtons[btn.dataset.tool] = btn; });
    root.querySelectorAll('[data-crop]').forEach(btn => { ui.cropButtons[btn.dataset.crop] = btn; });
    root.querySelectorAll('[data-count]').forEach(el => { ui.cropCounts[el.dataset.count] = el; });

    // Нажатия — по click: он приходит после отпускания, клетка под кнопкой его не получает
    Object.entries(ui.toolButtons).forEach(([id, btn]) => btn.addEventListener('click', () => onToolButton(scene, id)));
    Object.entries(ui.cropButtons).forEach(([id, btn]) => btn.addEventListener('click', () => selectCrop(id)));
    root.querySelector('[data-a="closeCrops"]').addEventListener('click', () => { ui.cropSubmenu.hidden = true; });

    root.querySelector('[data-b="shop"]').addEventListener('click', () => actions.openShop(scene));
    root.querySelector('[data-b="market"]').addEventListener('click', () => actions.openMarket(scene));
    ui.mapButton.addEventListener('click', () => toggleCadastralLayer(scene));
    root.querySelector('[data-b="storage"]').addEventListener('click', () => actions.openStorage(scene));

    blockGameInput(root);
    document.body.appendChild(root);

    markSelected();
    updateClockUI();

    ui.playerToolLabel = scene.add.text(0, 0, playerLabel(), TEXT.toolLabel).setOrigin(0.5).setDepth(DEPTH.TOOL_LABEL);
    scene.worldGroup.add(ui.playerToolLabel);

    for (let i = 0; i < FLOATING.poolStart; i++) createFloatingText(scene);
}

function iconButton(icon, label, attrs) {
    return `<button class="ui-iconbtn" ${attrs}><span class="ui-icon">${icon}</span><span class="ui-label">${label}</span></button>`;
}

// Касания и колесо над панелью не доходят до Phaser: карта не двигается и не масштабируется.
// Отпускание Phaser слушает на window — его глотаем, только если нажатие началось на панели.
// Нажали на поле и отпустили над панелью — отпускание Phaser получает (pointerupoutside),
// иначе он считает кнопку зажатой и карта «прилипает» к курсору.
const PRESS_PAIRS = { mousedown: 'mouseup', touchstart: 'touchend', pointerdown: 'pointerup' };

export function blockGameInput(el) {
    Object.entries(PRESS_PAIRS).forEach(([down, up]) => {
        let startedHere = false;
        el.addEventListener(down, e => { startedHere = true; e.stopPropagation(); });
        el.addEventListener(up, e => {
            if (!startedHere) return;
            startedHere = false;
            e.stopPropagation();
        });
        // Нажали на панели, отпустили в другом месте — сброс
        window.addEventListener(up, () => { startedHere = false; });
    });
    el.addEventListener('wheel', e => e.stopPropagation());
}

export function updateInventoryUI() {
    ui.money.textContent = state.money.toLocaleString('ru-RU');
    Object.entries(ui.cropCounts).forEach(([id, el]) => { el.textContent = state.inventory.seeds[id]; });
    if (ui.onInventoryChange) ui.onInventoryChange();
}

// Вызывается каждый кадр из update(); текст меняется раз в игровую минуту
export function updateClockUI() {
    const t = ui.getDayTime();
    const text = `День ${t.day}, ${String(t.hours).padStart(2, '0')}:${String(t.minutes).padStart(2, '0')}`;
    if (text === ui.clockText) return;
    ui.clockText = text;
    ui.clock.textContent = text;
}

// Тост под верхней строкой. durationMs — сколько показывать; таймер прошлого тоста
// снимается, чтобы он не спрятал новый раньше срока. scene тосту не нужен (таймер — setTimeout),
// параметр оставлен: так showWarning вызывают farming.js, modals.js и main.js.
export function showWarning(scene, text, durationMs = 3500) {
    ui.toast.textContent = text;
    ui.toast.hidden = false;
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => { ui.toast.hidden = true; }, durationMs);
}

// Всплывающий текст над клеткой. Объекты из пула ui.floatingTexts: новая текстура на каждое действие
// не создаётся (B21). Свободных нет — создаём новый, пока их меньше FLOATING.poolMax, иначе берём тот,
// что показывается дольше всех. Это обычный Text (Canvas), а не BitmapText, — чтобы оставались эмодзи.
export function spawnFloatingText(scene, tileX, tileY, text, color) {
    const pool = ui.floatingTexts;
    const t = pool.find(o => !o.active) || (pool.length < FLOATING.poolMax ? createFloatingText(scene) : pool[0]);
    scene.tweens.killTweensOf(t);   // занятый объект: прежний подъём не должен спрятать новую надпись
    pool.splice(pool.indexOf(t), 1);
    pool.push(t);

    // Цвет — прямо в стиль: setFill перерисовал бы текстуру, а потом ещё раз setText. Так — одна перерисовка
    const colorChanged = t.style.color !== color;
    t.style.color = color;
    if (t.text !== text) t.setText(text);
    else if (colorChanged) t.updateText();

    const pos = getTileCenterWorld(tileX, tileY);
    t.setPosition(pos.x, pos.y - FLOATING.offsetY)
        .setDepth(tileX + tileY + DEPTH.FLOATING_TEXT)
        .setAlpha(1)
        .setVisible(true)
        .setActive(true);

    scene.tweens.add({
        targets: t,
        y: pos.y - FLOATING.offsetY - FLOATING.rise,
        alpha: 0,
        duration: FLOATING.durationMs,
        onComplete: () => t.setVisible(false).setActive(false)
    });
}

// Скрытый свободный объект пула (active = false — свободен)
function createFloatingText(scene) {
    const t = scene.add.text(0, 0, '', TEXT.floating).setOrigin(0.5).setVisible(false).setActive(false);
    scene.worldGroup.add(t);
    ui.floatingTexts.push(t);
    return t;
}

// Повторное нажатие на выбранный Посев открывает и закрывает подменю культур
function onToolButton(scene, id) {
    if (id === 'plant' && state.currentTool === 'plant') {
        ui.cropSubmenu.hidden = !ui.cropSubmenu.hidden;
        return;
    }
    setTool(scene, id);
}

export function setTool(scene, tool) {
    if (state.gameMode === 'game' && state.player.isMoving) {
        showWarning(scene, '⏳ Нельзя менять инструмент, пока персонаж в пути!');
        return;
    }
    state.currentTool = tool;
    ui.cropSubmenu.hidden = tool !== 'plant';
    markSelected();
}

export function selectCrop(cropKey) {
    state.selectedCropType = cropKey;
    markSelected();
}

// Подсветка выбранного инструмента и культуры, подпись над фермером
function markSelected() {
    Object.entries(ui.toolButtons).forEach(([id, btn]) => btn.classList.toggle('ui-active', id === state.currentTool));
    Object.entries(ui.cropButtons).forEach(([id, btn]) => btn.classList.toggle('ui-active', id === state.selectedCropType));
    if (ui.playerToolLabel) ui.playerToolLabel.setText(playerLabel());
}

// У посева — выбранная культура: «🌱 Пшеница»
function playerLabel() {
    return state.currentTool === 'plant'
        ? `${TOOLS.plant.icon} ${CROPS[state.selectedCropType].name}`
        : toolLabel(state.currentTool);
}

export function toggleCadastralLayer(scene) {
    state.isCadastralLayerActive = !state.isCadastralLayerActive;
    ui.mapButton.classList.toggle('ui-active', state.isCadastralLayerActive);
    if (state.isCadastralLayerActive) {
        // Контуры рисуются один раз; после покупки участка их перерисовывает окно покупки (ui/modals.js)
        renderCadastralOverlay(scene);
        showWarning(scene, '🗺️ Карта земель включена. Нажмите на любой участок, чтобы посмотреть его или купить.');
    } else {
        clearCadastralOverlay();
    }
}

// Подпись инструмента следует за фермером; вызывается из update()
export function updatePlayerToolLabel() {
    if (ui.playerToolLabel && state.player.sprite) {
        ui.playerToolLabel.setPosition(state.player.sprite.x, state.player.sprite.y - 42);
    }
}

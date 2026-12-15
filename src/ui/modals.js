// Окна: Магазин семян, Рынок, Склад, покупка участка — HTML поверх затемнённой игры (#modal).
// Раскладка — по art/reference/ui-style-final-shop.png: заголовок и крестик, строки товаров,
// монеты игрока внизу. Стиль — css/ui.css (.ui-modal…). Оформление пока временное (этап 8).
import { CROPS } from '../config/crops.js';
import { state } from '../state/gameState.js';
import { renderCell } from '../render/board.js';
import { renderCadastralOverlay, renderParcelSigns } from '../render/cadastre.js';
import { ui, showWarning, updateInventoryUI, spawnFloatingText, blockGameInput } from './hud.js';
import { COLORS } from './theme.js';

const MAX_QTY = 999;        // потолок счётчика — чтобы число влезало в кнопку
const CELLS_PER_HA = 100;   // клетка 10×10 м (GDD §2)

let escListenerAdded = false;

// Общая основа окна: закрывает прежнее, строит затемнение, панель с заголовком и крестиком,
// тело (содержимое добавляет fillBody(body)) и подвал с монетами игрока.
// refresh() вызывается при любом изменении монет и запасов, пока окно открыто (ui.onInventoryChange).
// Закрытие — по click: крестик, касание затемнения вне окна, Esc (B18).
// wide — окно со строками товаров: на широком экране шире, строка в одну линию.
function createModal({ title, wide = false }, fillBody) {
    closeModal();

    const overlay = document.createElement('div');
    overlay.id = 'modal';
    overlay.className = 'ui-modal-overlay';
    overlay.innerHTML = `
        <div class="ui-modal${wide ? ' ui-modal-wide' : ''}" role="dialog" aria-label="${title}">
            <div class="ui-modal-head">
                <div class="ui-modal-title">${title}</div>
                <button class="ui-modal-close" data-a="close" title="Закрыть">✕</button>
            </div>
            <div class="ui-modal-body"></div>
            <div class="ui-modal-foot">🪙 <span data-f="money"></span></div>
        </div>`;

    const moneyEl = overlay.querySelector('[data-f="money"]');
    const refreshBody = fillBody(overlay.querySelector('.ui-modal-body')) || (() => {});
    const refresh = () => {
        moneyEl.textContent = state.money.toLocaleString('ru-RU');
        refreshBody();
    };

    overlay.querySelector('[data-a="close"]').addEventListener('click', closeModal);

    // Затемнение закрывает окно, только если касание на нём и началось: окно открывается
    // по pointerdown на здании или табличке, и отпускание того же пальца не должно его закрыть
    let downOnOverlay = false;
    overlay.addEventListener('pointerdown', e => { downOnOverlay = e.target === overlay; });
    overlay.addEventListener('click', e => {
        if (downOnOverlay && e.target === overlay) closeModal();
        downOnOverlay = false;
    });

    if (!escListenerAdded) {
        window.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
        escListenerAdded = true;
    }

    blockGameInput(overlay);
    document.body.appendChild(overlay);
    ui.activeModal = overlay;
    ui.onInventoryChange = refresh;
    refresh();
}

// Строка товара со счётчиком −/+ и «Макс».
// getMax() — сколько можно сейчас (хватает монет / есть урожая), startQty(max) — с чего начинать,
// action(qty) — купить или продать; label(qty) — подпись кнопки действия.
function tradeRow(body, { icon, name, price, sub, getMax, startQty, label, action }) {
    const row = document.createElement('div');
    row.className = 'ui-row';
    row.innerHTML = `
        <div class="ui-row-icon">${icon}</div>
        <div class="ui-row-info">
            <div class="ui-row-name">${name}</div>
            <div class="ui-row-sub" data-f="sub"></div>
        </div>
        <div class="ui-row-price">${price} 🪙 / шт.</div>
        <div class="ui-row-actions">
            <div class="ui-counter">
                <button data-a="minus" title="Меньше">−</button>
                <span data-f="qty"></span>
                <button data-a="plus" title="Больше">+</button>
            </div>
            <button class="ui-max" data-a="max">Макс</button>
            <button class="ui-primary" data-a="do"></button>
        </div>`;
    body.appendChild(row);

    const el = name => row.querySelector(`[data-f="${name}"]`);
    const btn = a => row.querySelector(`[data-a="${a}"]`);
    let qty = startQty(Math.min(getMax(), MAX_QTY));

    // Число на счётчике — от 1 до доступного. Доступно 0 — кнопки серые, на счётчике
    // 1 в Магазине (цена одной штуки на кнопке) или 0 на Рынке (продавать нечего)
    const write = () => {
        const max = Math.min(getMax(), MAX_QTY);
        qty = max > 0 ? Math.min(Math.max(qty, 1), max) : Math.min(qty, 1);
        el('qty').textContent = qty;
        el('sub').textContent = sub();
        btn('do').textContent = label(qty);
        btn('do').disabled = max === 0;
        btn('minus').disabled = qty <= 1;
        btn('plus').disabled = qty >= max;
        btn('max').disabled = max === 0 || qty === max;
    };

    btn('minus').addEventListener('click', () => { qty--; write(); });
    btn('plus').addEventListener('click', () => { qty++; write(); });
    btn('max').addEventListener('click', () => { qty = Math.min(getMax(), MAX_QTY); write(); });
    btn('do').addEventListener('click', () => {
        if (qty < 1 || qty > getMax()) return;
        const after = action(qty);
        if (after !== undefined) qty = after;
        updateInventoryUI();    // перерисует и это окно (ui.onInventoryChange)
    });

    return write;
}

export function openShopModal(scene) {
    createModal({ title: '🏪 Магазин семян', wide: true }, (body) => {
        const writers = Object.entries(CROPS).map(([key, crop]) => tradeRow(body, {
            icon: crop.icon,
            name: crop.name,
            price: crop.seedPrice,
            sub: () => `Семян: ${state.inventory.seeds[key]}`,
            getMax: () => Math.floor(state.money / crop.seedPrice),
            startQty: () => 1,
            label: (qty) => `Купить · ${qty * crop.seedPrice} 🪙`,
            action: (qty) => {
                const cost = qty * crop.seedPrice;
                if (state.money < cost) return;
                state.money -= cost;
                state.inventory.seeds[key] += qty;
                showWarning(scene, `Куплено: ${crop.icon} ${crop.name} × ${qty} за ${cost} 🪙`);
            }
        }));
        return () => writers.forEach(w => w());
    });
}

export function openMarketModal(scene) {
    createModal({ title: '⚖️ Рынок', wide: true }, (body) => {
        const writers = Object.entries(CROPS).map(([key, crop]) => tradeRow(body, {
            icon: crop.icon,
            name: crop.name,
            price: crop.sellPrice,
            sub: () => `Урожая: ${state.inventory.harvest[key]}`,
            getMax: () => state.inventory.harvest[key],
            startQty: (max) => max,     // по умолчанию — весь урожай: «продать всё» одним нажатием
            label: (qty) => `Продать · ${qty * crop.sellPrice} 🪙`,
            action: (qty) => {
                const earned = qty * crop.sellPrice;
                state.money += earned;
                state.inventory.harvest[key] -= qty;
                spawnFloatingText(scene, state.player.gridX, state.player.gridY, `+${earned} 🪙`, COLORS.gold);
                showWarning(scene, `Продано: ${crop.icon} ${crop.name} × ${qty} на ${earned} 🪙`);
                return state.inventory.harvest[key];    // остаток — снова «всё»
            }
        }));
        return () => writers.forEach(w => w());
    });
}

// Склад — только просмотр: семена и урожай по культурам
export function openStorageModal() {
    createModal({ title: '📦 Склад' }, (body) => {
        body.innerHTML = `
            <div class="ui-table">
                <div class="ui-table-head"></div><div class="ui-table-head">Семена</div><div class="ui-table-head">Урожай</div>
                ${Object.entries(CROPS).map(([key, crop]) => `
                    <div class="ui-table-name">${crop.icon} ${crop.name}</div>
                    <div class="ui-table-num" data-seeds="${key}"></div>
                    <div class="ui-table-num" data-harvest="${key}"></div>`).join('')}
            </div>`;
        return () => Object.keys(CROPS).forEach(key => {
            body.querySelector(`[data-seeds="${key}"]`).textContent = state.inventory.seeds[key];
            body.querySelector(`[data-harvest="${key}"]`).textContent = state.inventory.harvest[key];
        });
    });
}

export function openParcelPurchaseModal(scene, parcel) {
    const cells = (parcel.x1 - parcel.x0 + 1) * (parcel.y1 - parcel.y0 + 1);
    createModal({ title: '📜 Участок' }, (body) => {
        body.innerHTML = `
            <div class="ui-parcel">
                <div class="ui-row-name">${parcel.name}</div>
                <div>Площадь: ${cells} клеток (${(cells / CELLS_PER_HA).toLocaleString('ru-RU')} га)</div>
                <div>Цена: ${parcel.price.toLocaleString('ru-RU')} 🪙</div>
                <button class="ui-primary ui-wide-btn" data-a="buy">Купить участок · ${parcel.price.toLocaleString('ru-RU')} 🪙</button>
                <div class="ui-hint" data-f="hint"></div>
            </div>`;
        const buyBtn = body.querySelector('[data-a="buy"]');
        const hint = body.querySelector('[data-f="hint"]');
        buyBtn.addEventListener('click', () => buyParcel(scene, parcel));
        return () => {
            const lack = parcel.price - state.money;
            buyBtn.disabled = lack > 0;
            hint.textContent = lack > 0 ? `Не хватает ${lack.toLocaleString('ru-RU')} 🪙` : '';
        };
    });
}

function buyParcel(scene, parcel) {
    if (state.money < parcel.price) return;
    state.money -= parcel.price;
    parcel.owner = 'player';

    // Владелец меняется только у клеток участка — их и перерисовываем
    for (let y = parcel.y0; y <= parcel.y1; y++) {
        for (let x = parcel.x0; x <= parcel.x1; x++) {
            state.farmGrid[y][x].owner = 'player';
            renderCell(x, y);
        }
    }

    closeModal();
    updateInventoryUI();
    renderParcelSigns(scene, p => openParcelPurchaseModal(scene, p));
    if (state.isCadastralLayerActive) renderCadastralOverlay(scene);

    spawnFloatingText(scene, parcel.signPos ? parcel.signPos.x : parcel.x0, parcel.signPos ? parcel.signPos.y : parcel.y0, '🎉 Земля куплена!', COLORS.success);
    showWarning(scene, `🎉 Поздравляем! Земля "${parcel.name}" перешла в вашу собственность.`);
}

export function closeModal() {
    if (ui.activeModal) {
        ui.activeModal.remove();
        ui.activeModal = null;
        ui.onInventoryChange = null;
    }
}

export function isModalOpen() {
    return !!ui.activeModal;
}

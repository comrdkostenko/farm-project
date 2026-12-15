// Сохранение и загрузка игры в localStorage. Без Phaser: работает только с объектом state
// и владельцами участков (parcel.owner в config/parcels.js — пока единственные изменяемые данные в config).
// Формат: один ключ SAVE.key, значение — JSON { version, savedAt, data }.
// savedAt — реальное время записи, только для информации: на игру не влияет (DECISIONS 2026-12-15).
// Сохраняется только изменяемое состояние игры. Не сохраняются: спрайты и объекты Phaser,
// производные данные (владелец, биом и здание клетки — из конфигов и купленных участков;
// индекс растущих клеток — systems/farming.js, rebuildGrowing), выбор в интерфейсе
// (инструмент, культура, режим, карта) и скорость часов — после загрузки всегда ×1.
// Испорченное или несовместимое сохранение не стирается, а перекладывается в SAVE.backupKey.
import { SAVE } from '../config/save.js';
import { CROPS } from '../config/crops.js';
import { CELL } from '../config/cells.js';
import { PARCELS } from '../config/parcels.js';
import { gridConfig } from '../config/world.js';
import { state } from '../state/gameState.js';

// Переводы старых сохранений: MIGRATIONS[n](save) возвращает сохранение версии n + 1.
// Формат сменился — поднять SAVE.version и добавить сюда перевод с прежней версии.
const MIGRATIONS = {};

const CELL_STATES = new Set(Object.values(CELL));

// Состояние самого модуля (не игры) — в сохранение не идёт
const runtime = {
    disabled: false, // запись выключена: сохранение сброшено (до перезагрузки) или испорченное не удалось отложить в резерв
    failed: false    // прошлая запись не удалась — повторно игрока не предупреждаем
};

// Загрузка при старте игры, до create(): тогда create() сам выставит владельцев клеток
// по купленным участкам, а renderBoard() нарисует поле.
// Возвращает { status }: 'none' — сохранения нет, 'loaded', 'broken' (+ reason, backedUp),
// 'unavailable' — localStorage недоступен (запрещён в браузере).
export function loadGame() {
    let raw;
    try {
        raw = localStorage.getItem(SAVE.key);
    } catch (e) {
        console.warn('[сохранение] localStorage недоступен:', e);
        runtime.failed = true; // игрок уже предупреждён при старте
        return { status: 'unavailable' };
    }
    if (raw === null) return { status: 'none' };

    let data;
    try {
        data = readSave(raw);
    } catch (e) {
        console.warn('[сохранение] не загружено, начата новая игра:', e.message);
        const backedUp = moveToBackup(raw);
        if (!backedUp) runtime.disabled = true; // иначе автосохранение затрёт единственную копию
        return { status: 'broken', reason: e.message, backedUp };
    }
    applyData(data);
    return { status: 'loaded' };
}

// Запись текущей игры. Возвращает { ok, firstFailure }: firstFailure — запись не удалась
// впервые подряд (предупредить игрока один раз, а не каждые 30 с).
export function saveGame() {
    if (runtime.disabled) return { ok: false, firstFailure: false };
    try {
        const save = { version: SAVE.version, savedAt: new Date().toISOString(), data: collectData() };
        localStorage.setItem(SAVE.key, JSON.stringify(save));
        runtime.failed = false;
        return { ok: true, firstFailure: false };
    } catch (e) {
        console.warn('[сохранение] не удалось записать:', e);
        const firstFailure = !runtime.failed;
        runtime.failed = true;
        return { ok: false, firstFailure };
    }
}

// Сброс (DEV-панель): удалить сохранение. После успеха запись выключена до перезагрузки,
// иначе pagehide при перезагрузке запишет текущую игру обратно. Резерв не трогаем.
export function deleteSave() {
    try {
        localStorage.removeItem(SAVE.key);
    } catch (e) {
        console.warn('[сохранение] не удалось удалить:', e);
        return false;
    }
    runtime.disabled = true;
    return true;
}

// --- Сбор данных из state ---

function collectData() {
    // Клетки — только изменённые: дикая трава без полива и посадки — состояние по умолчанию
    const cells = [];
    for (let y = 0; y < gridConfig.height; y++) {
        for (let x = 0; x < gridConfig.width; x++) {
            const cell = state.farmGrid[y][x];
            if (cell.state === CELL.GRASS && !cell.isWatered && !cell.crop) continue;
            const crop = cell.crop
                ? { type: cell.crop.type, stage: cell.crop.stage, nextStageAt: cell.crop.nextStageAt }
                : null;
            cells.push({ x, y, state: cell.state, watered: cell.isWatered, crop });
        }
    }
    return {
        money: state.money,
        inventory: { seeds: { ...state.inventory.seeds }, harvest: { ...state.inventory.harvest } },
        clock: { gameTime: state.clock.gameTime },
        // Клетка, где фермер стоит (или откуда вышел); незаконченный путь не сохраняется
        player: { gridX: state.player.gridX, gridY: state.player.gridY },
        ownedParcels: PARCELS.filter(p => p.owner === 'player').map(p => p.id),
        cells
    };
}

// --- Чтение и проверка ---

// Разбор строки из localStorage. Любая ошибка — исключение: загрузка целиком отменяется,
// в state ничего не попадает (проверка идёт до applyData).
function readSave(raw) {
    let save = JSON.parse(raw);
    check(isObject(save) && Number.isInteger(save.version), 'нет номера версии');
    check(save.version <= SAVE.version, `версия ${save.version} новее игры (${SAVE.version})`);
    while (save.version < SAVE.version) {
        const migrate = MIGRATIONS[save.version];
        check(migrate, `нет перевода с версии ${save.version}`);
        save = migrate(save);
    }
    return checkData(save.data);
}

function checkData(d) {
    check(isObject(d), 'нет данных');
    check(isNumber(d.money), 'монеты');
    check(isObject(d.inventory), 'инвентарь');
    const seeds = checkCounts(d.inventory.seeds, 'семена');
    const harvest = checkCounts(d.inventory.harvest, 'урожай');
    check(isObject(d.clock) && isNumber(d.clock.gameTime) && d.clock.gameTime >= 0, 'игровое время');
    check(isObject(d.player) && isCellPos(d.player.gridX, d.player.gridY), 'позиция фермера');
    check(Array.isArray(d.ownedParcels) && d.ownedParcels.every(id => typeof id === 'string'), 'участки');
    check(Array.isArray(d.cells), 'клетки');
    return {
        money: d.money,
        seeds,
        harvest,
        gameTime: d.clock.gameTime,
        player: { gridX: d.player.gridX, gridY: d.player.gridY },
        ownedParcels: d.ownedParcels,
        cells: d.cells.map(checkCell)
    };
}

// Счётчики по культурам: известные культуры — целые ≥ 0, отсутствующие остаются как в новой игре,
// неизвестные ключи пропускаются
function checkCounts(obj, what) {
    check(isObject(obj), what);
    const out = {};
    for (const type of Object.keys(CROPS)) {
        if (obj[type] === undefined) continue;
        check(Number.isInteger(obj[type]) && obj[type] >= 0, `${what}: ${type}`);
        out[type] = obj[type];
    }
    return out;
}

function checkCell(c, i) {
    const where = `клетка №${i}`;
    check(isObject(c) && isCellPos(c.x, c.y), `${where}: координаты`);
    check(CELL_STATES.has(c.state), `${where}: состояние`);
    check(typeof c.watered === 'boolean', `${where}: полив`);
    let crop = null;
    if (c.crop !== null) {
        const cr = c.crop;
        check(isObject(cr) && typeof cr.type === 'string' && Object.hasOwn(CROPS, cr.type), `${where}: культура`);
        const maxStage = CROPS[cr.type].maxStage; // из конфига, а не из сохранения
        check(Number.isInteger(cr.stage) && cr.stage >= 1 && cr.stage <= maxStage, `${where}: стадия`);
        // Растущая посадка — со сроком конца стадии, созревшая — без
        if (cr.stage < maxStage) check(isNumber(cr.nextStageAt), `${where}: срок стадии`);
        else check(cr.nextStageAt === null, `${where}: срок стадии`);
        crop = { type: cr.type, stage: cr.stage, maxStage, nextStageAt: cr.nextStageAt };
    }
    return { x: c.x, y: c.y, state: c.state, watered: c.watered, crop };
}

function check(ok, what) {
    if (!ok) throw new Error(`неверные данные: ${what}`);
}

function isObject(v) {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNumber(v) {
    return typeof v === 'number' && Number.isFinite(v);
}

function isCellPos(x, y) {
    return Number.isInteger(x) && Number.isInteger(y) &&
        x >= 0 && x < gridConfig.width && y >= 0 && y < gridConfig.height;
}

// --- Применение проверенных данных ---

function applyData(d) {
    state.money = d.money;
    Object.assign(state.inventory.seeds, d.seeds);
    Object.assign(state.inventory.harvest, d.harvest);
    // Только игровое время: скорость (state.clock.speed) не сохраняется — после загрузки ×1
    state.clock.gameTime = d.gameTime;
    state.player.gridX = state.player.targetX = d.player.gridX;
    state.player.gridY = state.player.targetY = d.player.gridY;
    // Участки только покупаются: отмечаем купленные, владельцев клеток выставит create()
    PARCELS.forEach(p => {
        if (d.ownedParcels.includes(p.id)) p.owner = 'player';
    });
    for (const c of d.cells) {
        const cell = state.farmGrid[c.y][c.x];
        cell.state = c.state;
        cell.isWatered = c.watered;
        cell.crop = c.crop;
    }
}

// Испорченное сохранение — в резерв (прежний резерв заменяется), основной ключ освобождается.
// Если на копию не хватает места — сначала освобождаем основной ключ, потом пишем резерв;
// не вышло и это — возвращаем данные на место. true — данные лежат в резерве.
function moveToBackup(raw) {
    try {
        localStorage.setItem(SAVE.backupKey, raw);
        localStorage.removeItem(SAVE.key);
        return true;
    } catch (e) {
        try {
            localStorage.removeItem(SAVE.key);
            localStorage.setItem(SAVE.backupKey, raw);
            return true;
        } catch (e2) {
            console.warn('[сохранение] не удалось отложить в резерв:', e2);
            try { localStorage.setItem(SAVE.key, raw); } catch (e3) { /* больше ничего сделать нельзя */ }
            return false;
        }
    }
}

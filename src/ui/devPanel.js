// DEV-панель для замеров и тестов: FPS, число объектов сцены, игровое время и его скорость,
// +монеты, сброс сохранения, переключатель «Режим: ИГРА / DEV» (DECISIONS 2026-12-15 «Интерфейс на телефоне»).
// Сделана на HTML поверх canvas, а не объектами Phaser: не попадает в счётчик объектов,
// не зависит от камеры и масштаба карты. Стили — #dev-panel и #dev-toggle в index.html.
// Включение: клавиша ` (на русской раскладке — «ё», ловим по e.code) или кнопка DEV,
// которая показывается только при параметре ?dev в адресе (для телефона).
import { state } from '../state/gameState.js';
import { TIME } from '../config/time.js';
import { ENGINE } from '../config/engine.js';
import { PIXEL_RATIO, FORCED_PIXEL_RATIO } from '../core/screen.js';
import { showWarning, updateInventoryUI, blockGameInput } from './hud.js';

const UPDATE_MS = 500;      // цифры обновляются раз в 0,5 с, а не каждый кадр
const MIN_WINDOW_MS = 5000; // минимальный FPS — за последние 5 с
const PAUSE_MS = 1000;      // кадр длиннее секунды — вкладка была скрыта: замер начинаем заново
const ADD_MONEY = 100;

// Внутреннее состояние панели (не игры) — как состояние перетаскивания в systems/camera.js
const dev = {
    scene: null,
    clock: null,            // функции часов из main.js: { setSpeed, skipTime, getDayTime } (ui не импортирует systems)
    save: null,             // функции сохранения из main.js: { resetSave }
    root: null,             // <div id="dev-panel">
    modeButton: null,       // «Режим: ИГРА / DEV»
    fields: {},             // элементы, в которые пишутся цифры
    visible: false,
    lastFrame: 0,           // performance.now() прошлого кадра
    windowStart: 0,         // начало текущего окна 0,5 с
    frames: 0,              // кадров в текущем окне
    worstFrame: 0,          // самый долгий кадр текущего окна, мс
    history: []             // [{ fps, worst }] последних окон — на 5 с
};

export function createDevPanel(scene, clock, save) {
    dev.scene = scene;
    dev.clock = clock;
    dev.save = save;
    dev.root = buildPanel();
    document.body.appendChild(dev.root);

    window.addEventListener('keydown', (e) => {
        if (e.code === 'Backquote' && !e.repeat) toggleDevPanel();
    });

    if (new URLSearchParams(window.location.search).has('dev')) {
        const btn = document.createElement('button');
        btn.id = 'dev-toggle';
        btn.textContent = 'DEV';
        btn.addEventListener('click', toggleDevPanel);
        blockGameInput(btn);
        document.body.appendChild(btn);
    }
}

export function toggleDevPanel() {
    dev.visible = !dev.visible;
    dev.root.hidden = !dev.visible;
    // Пока панель скрыта, обработчик кадра снят — панель ничего не стоит
    if (dev.visible) {
        resetMeasure();
        writeStatic();
        writeClock();
        dev.scene.events.on('update', onFrame);
    } else {
        dev.scene.events.off('update', onFrame);
    }
}

function buildPanel() {
    const root = document.createElement('div');
    root.id = 'dev-panel';
    root.hidden = true;
    root.innerHTML = `
        <div class="dev-title">DEV-панель <span class="dev-hint">\` — скрыть</span></div>
        <div>FPS: <b data-f="fps">—</b> · мин за 5 с: <b data-f="fpsMin">—</b></div>
        <div>Худший кадр за 5 с: <b data-f="worst">—</b> мс</div>
        <div>Объектов в сцене: <b data-f="objects">—</b> (видимых <b data-f="visible">—</b>)</div>
        <div class="dev-muted" data-f="info"></div>
        <div class="dev-muted" data-f="screen"></div>
        <div class="dev-buttons">
            ${ENGINE.pixelRatioOptions.map(v => `<button data-k="${v}">k = ${v}</button>`).join('')}
            <button data-k="">k авто</button>
        </div>
        <div>Игровое время: <b data-f="clock">—</b></div>
        <div class="dev-buttons">
            ${TIME.devSpeeds.map(v => `<button data-speed="${v}">${speedLabel(v)}</button>`).join('')}
            <button data-a="skip">+1 игровой час</button>
        </div>
        <div class="dev-buttons">
            <button data-a="mode"></button>
        </div>
        <div class="dev-buttons">
            <button data-a="money">+${ADD_MONEY} 🪙</button>
            <button data-a="reset">Сбросить сохранение</button>
        </div>`;
    root.querySelectorAll('[data-f]').forEach(el => { dev.fields[el.dataset.f] = el; });
    dev.modeButton = root.querySelector('[data-a="mode"]');
    dev.modeButton.addEventListener('click', toggleGameDevMode);
    writeMode();
    root.querySelector('[data-a="money"]').addEventListener('click', addMoney);
    root.querySelector('[data-a="reset"]').addEventListener('click', resetSave);
    root.querySelectorAll('[data-speed]').forEach(btn => {
        btn.addEventListener('click', () => { dev.clock.setSpeed(Number(btn.dataset.speed)); writeClock(); });
    });
    root.querySelectorAll('[data-k]').forEach(btn => {
        btn.classList.toggle('dev-active', btn.dataset.k === String(FORCED_PIXEL_RATIO ?? ''));
        btn.addEventListener('click', () => setPixelRatio(btn.dataset.k));
    });
    root.querySelector('[data-a="skip"]').addEventListener('click', () => {
        dev.clock.skipTime(TIME.devSkipSeconds);
        writeClock();
    });
    blockGameInput(root);
    return root;
}

// Замер FPS при разной плотности холста (B10): ?k= в адресе и перезагрузка — тексты сразу с нужной
// чёткостью, замер с чистого листа. ?dev и другие параметры остаются; игра сохранится при уходе со страницы.
function setPixelRatio(k) {
    const url = new URL(window.location.href);
    if (k) url.searchParams.set('k', k);
    else url.searchParams.delete('k');
    window.location.assign(url.toString());
}

// «Режим: DEV» — клик по клетке выполняет действие сразу, без ходьбы фермера
function toggleGameDevMode() {
    if (state.player.isMoving) {
        showWarning(dev.scene, '⏳ Нельзя менять режим во время движения персонажа!');
        return;
    }
    state.gameMode = state.gameMode === 'game' ? 'dev' : 'game';
    writeMode();
    showWarning(dev.scene, state.gameMode === 'dev'
        ? '🛠️ Включен Режим Разработчика. Быстрое редактирование клеток без ходьбы.'
        : '🎮 Включен Игровой Режим. Фермер ходит к клеткам и использует инструмент.');
}

function writeMode() {
    const isDev = state.gameMode === 'dev';
    dev.modeButton.textContent = isDev ? '🛠️ Режим: DEV' : '🎮 Режим: ИГРА';
    dev.modeButton.classList.toggle('dev-active', isDev);
}

function speedLabel(speed) {
    return speed === 0 ? '⏸ Пауза' : `×${speed}`;
}

// День и чч:мм; активная кнопка скорости подсвечена
function writeClock() {
    const t = dev.clock.getDayTime();
    const hh = String(t.hours).padStart(2, '0');
    const mm = String(t.minutes).padStart(2, '0');
    dev.fields.clock.textContent = `день ${t.day}, ${hh}:${mm} · ${speedLabel(state.clock.speed)}`;
    dev.root.querySelectorAll('[data-speed]').forEach(btn => {
        btn.classList.toggle('dev-active', Number(btn.dataset.speed) === state.clock.speed);
    });
}

function addMoney() {
    state.money += ADD_MONEY;
    updateInventoryUI();
}

// Удалить сохранение и перезапустить игру (сама перезагрузка — в main.js). Резерв не трогается.
function resetSave() {
    if (!window.confirm('Удалить сохранение и начать новую игру?')) return;
    if (!dev.save.resetSave()) showWarning(dev.scene, '⚠️ Не удалось удалить сохранение (память браузера недоступна)');
}

function resetMeasure() {
    const now = performance.now();
    dev.lastFrame = now;
    dev.windowStart = now;
    dev.frames = 0;
    dev.worstFrame = 0;
    dev.history = [];
}

// Каждый кадр — только счётчик и сравнение; текст пишется раз в UPDATE_MS
function onFrame() {
    const now = performance.now();
    const frameMs = now - dev.lastFrame;
    dev.lastFrame = now;

    if (frameMs > PAUSE_MS) {
        resetMeasure();
        return;
    }
    dev.frames++;
    if (frameMs > dev.worstFrame) dev.worstFrame = frameMs;

    const elapsed = now - dev.windowStart;
    if (elapsed < UPDATE_MS) return;

    dev.history.push({ fps: dev.frames * 1000 / elapsed, worst: dev.worstFrame });
    if (dev.history.length > MIN_WINDOW_MS / UPDATE_MS) dev.history.shift();
    dev.windowStart = now;
    dev.frames = 0;
    dev.worstFrame = 0;

    writeStats();
}

function writeStats() {
    const h = dev.history;
    let min = Infinity, worst = 0;
    for (const w of h) {
        if (w.fps < min) min = w.fps;
        if (w.worst > worst) worst = w.worst;
    }

    // Объекты списка отображения сцены (дети контейнеров не считаются)
    const list = dev.scene.children.list;
    let visible = 0;
    for (let i = 0; i < list.length; i++) if (list[i].visible) visible++;

    dev.fields.fps.textContent = Math.round(h[h.length - 1].fps);
    dev.fields.fpsMin.textContent = Math.round(min);
    dev.fields.worst.textContent = Math.round(worst);
    dev.fields.objects.textContent = list.length;
    dev.fields.visible.textContent = visible;
    writeClock();
    writeStatic();
}

// Условия замера: рендерер, CSS-размер, размер холста, k и плотность пикселей экрана (B10).
// Обновляется и раз в 0,5 с вместе с FPS — размер меняется при повороте экрана.
function writeStatic() {
    const game = dev.scene.game;
    const renderer = game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas';
    const canvas = game.canvas;
    dev.fields.info.textContent = `${renderer} · DPR ${window.devicePixelRatio}`;
    dev.fields.screen.textContent =
        `CSS ${canvas.clientWidth}×${canvas.clientHeight} · холст ${canvas.width}×${canvas.height} · ` +
        `k ${PIXEL_RATIO}${FORCED_PIXEL_RATIO ? ' (из адреса)' : ''}`;
}

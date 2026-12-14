// DEV-панель для замеров и тестов: FPS, число объектов сцены, +монеты, сброс сохранения.
// Сделана на HTML поверх canvas, а не объектами Phaser: не попадает в счётчик объектов,
// не зависит от камер и uiGroup (B16). Стили — #dev-panel и #dev-toggle в index.html.
// Включение: клавиша ` (на русской раскладке — «ё», ловим по e.code) или кнопка DEV,
// которая показывается только при параметре ?dev в адресе (для телефона).
import { state } from '../state/gameState.js';
import { showWarning, updateInventoryUI } from './hud.js';

const UPDATE_MS = 500;      // цифры обновляются раз в 0,5 с, а не каждый кадр
const MIN_WINDOW_MS = 5000; // минимальный FPS — за последние 5 с
const PAUSE_MS = 1000;      // кадр длиннее секунды — вкладка была скрыта: замер начинаем заново
const ADD_MONEY = 100;

// Внутреннее состояние панели (не игры) — как состояние перетаскивания в systems/camera.js
const dev = {
    scene: null,
    root: null,             // <div id="dev-panel">
    fields: {},             // элементы, в которые пишутся цифры
    visible: false,
    lastFrame: 0,           // performance.now() прошлого кадра
    windowStart: 0,         // начало текущего окна 0,5 с
    frames: 0,              // кадров в текущем окне
    worstFrame: 0,          // самый долгий кадр текущего окна, мс
    history: []             // [{ fps, worst }] последних окон — на 5 с
};

export function createDevPanel(scene) {
    dev.scene = scene;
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
        <div class="dev-buttons">
            <button data-a="money">+${ADD_MONEY} 🪙</button>
            <button data-a="reset">Сбросить сохранение</button>
        </div>`;
    root.querySelectorAll('[data-f]').forEach(el => { dev.fields[el.dataset.f] = el; });
    root.querySelector('[data-a="money"]').addEventListener('click', addMoney);
    root.querySelector('[data-a="reset"]').addEventListener('click', resetSave);
    blockGameInput(root);
    return root;
}

// Phaser слушает mouseup / touchend на window: без этого отпускание кнопки над панелью
// засчитывается как клик по клетке под ней
function blockGameInput(el) {
    ['mousedown', 'mouseup', 'touchstart', 'touchend', 'pointerdown', 'pointerup', 'wheel']
        .forEach(type => el.addEventListener(type, e => e.stopPropagation()));
}

function addMoney() {
    state.money += ADD_MONEY;
    updateInventoryUI();
}

// Заглушка: сохранения пока нет (задача «Сохранение и загрузка» в ROADMAP, этап 0)
function resetSave() {
    showWarning(dev.scene, '🛠️ Сохранения ещё нет — сбрасывать нечего');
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
}

// Условия замера: рендерер, размер холста, плотность пикселей экрана (см. B10)
function writeStatic() {
    const game = dev.scene.game;
    const renderer = game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas';
    dev.fields.info.textContent =
        `${renderer} · ${game.scale.width}×${game.scale.height} · DPR ${window.devicePixelRatio}`;
}

// Игровые часы. Без Phaser: main.js передаёт из update() отметку времени кадра (tick),
// часы сами считают прошедшее реальное время и двигают игровое (advance).
// delta из Phaser не берём: Phaser сглаживает его и, пока окно не в фокусе или сразу после
// возврата фокуса, режет каждый кадр до 16,7 мс — при FPS ниже 60 время шло бы медленнее. Сами значения (gameTime, speed) лежат в state.clock —
// как всё изменяемое состояние игры, и попадут в сохранение.
// Скрытие страницы (автопауза) — флаг здесь, а не в state: в сохранение он не нужен.
import { TIME, SECONDS_PER_DAY, SECONDS_PER_HOUR } from '../config/time.js';
import { state } from '../state/gameState.js';

const runtime = {
    hidden: false,   // игра скрыта (вкладка свёрнута, приложение в фоне) — время стоит
    lastNow: null    // отметка прошлого кадра, мс; null — отсчёт начнётся со следующего кадра
};

// Кадр игры: nowMs — отметка времени кадра (time из update() Phaser, это performance.now)
export function tick(nowMs) {
    if (runtime.lastNow !== null) advance(nowMs - runtime.lastNow);
    runtime.lastNow = nowMs;
}

// Шаг кадра: realDeltaMs — реальные миллисекунды с прошлого кадра
export function advance(realDeltaMs) {
    const speed = getEffectiveSpeed();
    if (speed === 0 || !(realDeltaMs > 0)) return;
    const dt = Math.min(realDeltaMs, TIME.maxFrameMs);
    state.clock.gameTime += dt / 1000 * TIME.scale * speed;
}

// Скорость, выбранная вручную (0 — пауза). Автопауза её не трогает:
// ручная пауза, поставленная до скрытия, после возврата остаётся.
export function setSpeed(speed) {
    state.clock.speed = speed;
}

export function setHidden(hidden) {
    runtime.hidden = hidden;
    runtime.lastNow = null; // время, пока игра была скрыта, не засчитывается даже частично
}

export function getEffectiveSpeed() {
    return runtime.hidden ? 0 : state.clock.speed;
}

export function getGameTime() {
    return state.clock.gameTime;
}

// Мгновенный скачок времени (DEV «+1 игровой час», позже — пропуск ночи).
// Системы догоняют его на ближайшем тике сами.
export function skip(gameSeconds) {
    state.clock.gameTime += gameSeconds;
}

// День и время суток вычисляются из gameTime, отдельно не хранятся. День 1 начинается в 00:00.
export function getDayTime(gameTime = state.clock.gameTime) {
    const t = Math.floor(gameTime);
    const inDay = t % SECONDS_PER_DAY;
    return {
        day: Math.floor(t / SECONDS_PER_DAY) + 1,
        hours: Math.floor(inDay / SECONDS_PER_HOUR),
        minutes: Math.floor(inDay % SECONDS_PER_HOUR / 60)
    };
}

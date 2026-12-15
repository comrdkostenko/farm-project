// Тема для того, что пока рисует Phaser: подпись инструмента над фермером и всплывающий текст
// (ui/hud.js, ui/modals.js), подписи зданий (main.js).
// Панели и окна игрока — HTML, их стиль — CSS-переменные в css/ui.css.
// Стили — обычные объекты Phaser TextStyle; вариант с другим цветом — через spread
// ({ ...TEXT.toolLabel, fill: COLORS.gold }); у всплывающего текста цвет задаёт spawnFloatingText.
// resolution: k — текст в мире растеризуется с плотностью экрана, иначе под камерой мира (масштаб k × масштаб
// игрока) он мылится (B10, core/screen.js).
import { PIXEL_RATIO } from '../core/screen.js';

export const COLORS = {
    gold: '#ffcc00',            // всплывающая надпись «+N 🪙» после продажи
    text: '#ffffff',
    labelBg: '#000000aa',       // подписи в мире: инструмент над фермером, название здания
    success: '#00ff44'          // всплывающая надпись «Земля куплена!»
};

export const TEXT = {
    toolLabel: { fontSize: '11px', fill: COLORS.text, backgroundColor: COLORS.labelBg, padding: { x: 4, y: 2 }, resolution: PIXEL_RATIO },
    buildingLabel: { fontSize: '12px', fill: COLORS.text, backgroundColor: COLORS.labelBg, padding: { x: 6, y: 4 }, resolution: PIXEL_RATIO }, // название над зданием (main.js)
    floating:  { fontSize: '15px', fontStyle: 'bold', stroke: '#000000', strokeThickness: 3, resolution: PIXEL_RATIO }  // цвет задаёт spawnFloatingText
};

// Всплывающий текст над клеткой (ui/hud.js → spawnFloatingText): объекты из пула, а не новый на каждое действие (B21)
export const FLOATING = {
    poolStart: 4,       // сколько объектов создать заранее
    poolMax: 8,         // больше не создаём — берём тот, что показывается дольше всех
    offsetY: 15,        // появляется на столько выше центра клетки
    rise: 35,           // и поднимается ещё на столько
    durationMs: 1200    // подъём и затухание
};

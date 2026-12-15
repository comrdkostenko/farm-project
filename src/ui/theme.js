// Тема для того, что пока рисует Phaser: подпись инструмента над фермером и всплывающий текст
// (ui/hud.js, ui/modals.js), подписи зданий (main.js).
// Панели и окна игрока — HTML, их стиль — CSS-переменные в css/ui.css.
// Стили — обычные объекты Phaser TextStyle; вариант с другим цветом — через spread:
// { ...TEXT.floating, fill: COLORS.gold }.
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
    floating:  { fontSize: '15px', fontStyle: 'bold', stroke: '#000000', strokeThickness: 3, resolution: PIXEL_RATIO }  // + fill: цвет надписи
};

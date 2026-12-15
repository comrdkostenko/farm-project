// Тема для того, что пока рисует Phaser: окна (ui/modals.js), подпись инструмента над фермером
// и всплывающий текст (ui/hud.js), подписи зданий (main.js).
// Панели игрока — HTML, их стиль — CSS-переменные в css/ui.css.
// Стили — обычные объекты Phaser TextStyle; вариант с другим фоном — через spread:
// { ...BUTTON.small, backgroundColor: COLORS.buy }.

export const COLORS = {
    gold: '#ffcc00',            // заголовки окон
    marketTitle: '#00ccff',     // заголовок окна Рынка
    text: '#ffffff',
    textMuted: '#aaaaaa',       // кнопка «Отмена»
    labelBg: '#000000aa',       // подписи в мире: инструмент над фермером, название здания
    close: '#8b2626',           // кнопка «Закрыть»
    buy: '#3d7224',             // «Купить» в Магазине семян
    sell: '#c98a2c',            // «Продать всё» на Рынке
    buyParcel: '#2b8a3e',       // «Купить участок»
    success: '#00ff44'          // всплывающая надпись «Земля куплена!»
};

// Окна: затемнение под окном и панель (у каждого окна свой фон и рамка)
export const MODAL = {
    overlayColor: 0x000000,
    overlayAlpha: 0.65,
    panelAlpha: 0.95,
    strokeWidth: 3,
    shop:   { fill: 0x22170d, stroke: 0x7a5230 },
    market: { fill: 0x12222e, stroke: 0x3d6b8a },
    parcel: { fill: 0x182416, stroke: 0x52b788 }
};

export const TEXT = {
    toolLabel: { fontSize: '11px', fill: COLORS.text, backgroundColor: COLORS.labelBg, padding: { x: 4, y: 2 } },
    buildingLabel: { fontSize: '12px', fill: COLORS.text, backgroundColor: COLORS.labelBg, padding: { x: 6, y: 4 } }, // название над зданием (main.js)
    floating:  { fontSize: '15px', fontStyle: 'bold', stroke: '#000000', strokeThickness: 3 }, // + fill: цвет надписи
    title:     { fontSize: '18px', fill: COLORS.gold, fontStyle: 'bold' },                    // заголовок окна
    item:      { fontSize: '14px', fill: COLORS.text },                                       // строка товара
    itemSmall: { fontSize: '13px', fill: COLORS.text },
    desc:      { fontSize: '14px', fill: COLORS.text, align: 'center', lineSpacing: 6 }
};

export const BUTTON = {
    small:  { fontSize: '12px', fill: COLORS.text, padding: { x: 8, y: 5 } },   // + backgroundColor
    large:  { fontSize: '14px', fill: COLORS.text, padding: { x: 16, y: 10 } }, // + backgroundColor
    close:  { fontSize: '14px', fill: COLORS.text, backgroundColor: COLORS.close, padding: { x: 16, y: 6 } },
    cancel: { fontSize: '13px', fill: COLORS.textMuted, padding: { x: 10, y: 5 } }
};

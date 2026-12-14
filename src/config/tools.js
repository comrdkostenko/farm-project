// Ручные инструменты: подпись и иконка (кнопка, статус, подпись над фермером),
// всплывающая надпись после действия (doneText) и её цвет (doneColor).
// water.growthTimeFactor — множитель времени стадии роста на политой клетке (0.6 = растёт быстрее).
// Порядок ключей — порядок кнопок на нижней панели. Логика действий — systems/farming.js.

export const TOOLS = {
    plow:      { name: 'Вспашка',     icon: '🚜', doneText: 'Вспахано',       doneColor: '#d4a373' },
    cultivate: { name: 'Культивация', icon: '⚙️', doneText: 'Культивировано', doneColor: '#a3b18a' },
    plant:     { name: 'Посев',       icon: '🌱', doneColor: '#52b788' },  // надпись — название культуры
    water:     { name: 'Полив',       icon: '💧', doneText: 'Полито',         doneColor: '#48cae4', growthTimeFactor: 0.6 },
    harvest:   { name: 'Сбор',        icon: '🌾', doneColor: '#ffb703' },  // надпись — «+1» и культура
    uproot:    { name: 'Расчистка',   icon: '🪓', doneText: 'Очищено',        doneColor: '#e63946' }
};

// «🚜 Вспашка» — подпись инструмента
export function toolLabel(id) {
    return `${TOOLS[id].icon} ${TOOLS[id].name}`;
}

// «🚜 Вспахано» — всплывающая надпись после действия (для инструментов с doneText)
export function toolDoneText(id) {
    return `${TOOLS[id].icon} ${TOOLS[id].doneText}`;
}

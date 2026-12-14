// Культуры: рост, цены, состояние земли после сбора.

export const CROPS = {
    wheat: { name: 'Пшеница', icon: '🌾', type: 'field', growthTime: 3000, maxStage: 3, afterHarvestState: 5, seedPrice: 5, sellPrice: 12 },
    carrot: { name: 'Морковь', icon: '🥕', type: 'vegetable', growthTime: 2500, maxStage: 3, afterHarvestState: 6, seedPrice: 8, sellPrice: 18 },
    apple: { name: 'Яблоня', icon: '🍎', type: 'tree', growthTime: 4500, maxStage: 3, afterHarvestState: 2, seedPrice: 25, sellPrice: 16 }
};

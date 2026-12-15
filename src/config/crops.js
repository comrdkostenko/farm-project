// Культуры: рост, цены, состояние земли после сбора.
// growthTime — длительность одной стадии роста в ИГРОВЫХ секундах (config/time.js):
// на скорости ×1 180 игровых с = 3 реальных с. Политая клетка — × TOOLS.water.growthTimeFactor.
import { CELL } from './cells.js';

export const CROPS = {
    wheat: { name: 'Пшеница', icon: '🌾', type: 'field', growthTime: 180, maxStage: 3, afterHarvestState: CELL.STUBBLE, seedPrice: 5, sellPrice: 12 },
    carrot: { name: 'Морковь', icon: '🥕', type: 'vegetable', growthTime: 150, maxStage: 3, afterHarvestState: CELL.HARVESTED_BED, seedPrice: 8, sellPrice: 18 },
    apple: { name: 'Яблоня', icon: '🍎', type: 'tree', growthTime: 270, maxStage: 3, afterHarvestState: CELL.CULTIVATED, seedPrice: 25, sellPrice: 16 }
};

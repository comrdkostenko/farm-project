// Состояния клетки поля (cell.state) и текстуры земли для них.
// Числа сохранены прежними (0, 1, 2, 5, 6) — менять их нельзя без переноса сохранений.

export const CELL = {
    GRASS: 0,          // дикая трава
    PLOWED: 1,         // вспахано
    CULTIVATED: 2,     // культивировано — можно сеять и поливать
    STUBBLE: 5,        // стерня после сбора зерновых
    HARVESTED_BED: 6   // грядка после сбора овощей
};

// Текстура земли игрока по состоянию клетки: dry — обычная, watered — если клетка полита.
// Полив виден только на культивированной земле (см. BUGS B4).
export const CELL_TEXTURE = {
    [CELL.GRASS]: { dry: 'tile_grass' },
    [CELL.PLOWED]: { dry: 'tile_plowed' },
    [CELL.CULTIVATED]: { dry: 'tile_cultivated', watered: 'tile_watered' },
    [CELL.STUBBLE]: { dry: 'tile_stubble' },
    [CELL.HARVESTED_BED]: { dry: 'tile_harvested_veg' }
};

// Ключ текстуры земли игрока для клетки
export function getCellTextureKey(cell) {
    const tex = CELL_TEXTURE[cell.state];
    if (!tex) return 'tile_grass';
    return (cell.isWatered && tex.watered) || tex.dry;
}

// Палитра тайлов земли: цвет верха и боковых граней ромба (рисуются кодом, render/textures.js → drawIsoTile).
// Источник правды для цветов тайлов — этот файл; docs/ART.md ссылается сюда.

// Ключ — имя текстуры; для каждой в preload() генерируется ромб drawIsoTile(top, side)
export const TILE_PALETTE = {
    tile_grass:         { top: '#4e8b32', side: '#3d7224' }, // трава
    tile_plowed:        { top: '#5c3a21', side: '#422814' }, // вспахано
    tile_cultivated:    { top: '#8c5a2b', side: '#6b421d' }, // культивировано
    tile_watered:       { top: '#2b4763', side: '#1b2f42' }, // полито
    tile_stubble:       { top: '#bfa143', side: '#947a2d' }, // стерня
    tile_harvested_veg: { top: '#704214', side: '#4a2c0d' }, // грядка после сбора
    tile_public:        { top: '#7a7a7a', side: '#5c5c5c' }  // общественная земля
};

// Основа тайлов биомов; рисунок поверх (волны, кроны) — в drawWaterTile / drawForestTile
export const BIOME_PALETTE = {
    water:  { top: '#1a4d7a', side: '#123655' },
    forest: { top: '#2f4d23', side: '#233a1a' }
};

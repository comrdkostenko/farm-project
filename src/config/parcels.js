// Участки (наделы) и их владельцы.
// Внимание: parcel.owner меняется при покупке участка (ui/modals.js) — это пока единственные изменяемые данные в config.

export const PARCELS = [
    {
        id: 'player_start',
        name: '🏡 Домашняя ферма',
        owner: 'player',
        price: 0,
        x0: 4, y0: 4, x1: 13, y1: 13,
        signPos: null
    },
    {
        id: 'north_farm',
        name: '🌾 Северное поле',
        owner: 'npc',
        price: 1200,
        x0: 4, y0: 14, x1: 13, y1: 23,
        signPos: { x: 8, y: 14 }
    },
    {
        id: 'east_farm',
        name: '🚜 Восточное поле',
        owner: 'npc',
        price: 1500,
        x0: 14, y0: 4, x1: 23, y1: 13,
        signPos: { x: 14, y: 8 }
    },
    {
        id: 'south_farm',
        name: '🌳 Южный луг',
        owner: 'npc',
        price: 2000,
        x0: 14, y0: 14, x1: 23, y1: 23,
        signPos: { x: 14, y: 14 }
    }
];

export function getParcelForTile(x, y) {
    return PARCELS.find(p => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) || null;
}

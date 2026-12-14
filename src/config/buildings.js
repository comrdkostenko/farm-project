// Здания города: занимаемые клетки и цвета для текстуры, нарисованной кодом.

export const BUILDINGS = [
    {
        id: 'shop', name: '🏪 Магазин семян',
        x0: 27, y0: 19, x1: 28, y1: 20,
        wall: '#8c5a2b', wallSide: '#66401c', roof: '#b23b3b'
    },
    {
        id: 'market', name: '📦 Рынок',
        x0: 29, y0: 19, x1: 30, y1: 20,
        wall: '#3d6b8a', wallSide: '#2c4f66', roof: '#c98a2c'
    }
];

export function getBuildingAt(x, y) {
    for (const b of BUILDINGS) {
        if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return b;
    }
    return null;
}

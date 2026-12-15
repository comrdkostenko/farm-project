// Состояние игры: всё, что меняется во время игры, — только в объекте state.
// Импортированную переменную в ES-модуле нельзя переприсвоить, а поля объекта — можно:
// state.money -= 10 работает из любого модуля.
import { gridConfig } from '../config/world.js';
import { CELL } from '../config/cells.js';

// Клетки поля farmGrid[y][x]; биом, владелец и спрайты заполняются в create()
function createFarmGrid() {
    return Array(gridConfig.height).fill(null).map(() =>
        Array(gridConfig.width).fill(null).map(() => ({
            state: CELL.GRASS, // состояния — CELL в config/cells.js
            owner: 'public',
            parcelId: null,
            biome: 'grass',
            building: null,
            isBuilding: false,
            isWatered: false,
            crop: null,
            tileSprite: null,
            cropSprite: null
        }))
    );
}

export const state = {
    money: 1500,
    isCadastralLayerActive: false,
    gameMode: 'game', // 'game' | 'dev'
    currentTool: 'plow',
    selectedCropType: 'wheat',

    inventory: {
        seeds: { wheat: 5, carrot: 3, apple: 1 },
        harvest: { wheat: 0, carrot: 0, apple: 0 }
    },

    farmGrid: createFarmGrid(),

    // Игровые часы (логика — systems/clock.js): gameTime — игровые секунды с начала игры,
    // speed — выбранная скорость (0 — пауза, 1 — обычная, больше — DEV-ускорение)
    clock: {
        gameTime: 0,
        speed: 1
    },

    // Персонаж игрока
    player: {
        gridX: 8,
        gridY: 8,
        sprite: null,
        targetX: 8,
        targetY: 8,
        isMoving: false,
        pendingAction: null
    }
};

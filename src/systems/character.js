// Фермер: идёт к выбранной клетке и по прибытии выполняет действие инструмента.
import { DEPTH } from '../config/depth.js';
import { FARMER } from '../config/farmer.js';
import { getTileCenterWorld } from '../core/iso.js';
import { state } from '../state/gameState.js';
import { executeTileAction } from './farming.js';

export function moveFarmerToAndExecute(scene, x, y) {
    state.player.targetX = x;
    state.player.targetY = y;
    state.player.isMoving = true;
    state.player.pendingAction = { x: x, y: y };
}

// Шаг движения фермера; вызывается из update() каждый кадр.
// delta — время кадра в мс (от Phaser): шаг = скорость × время, поэтому скорость не зависит от FPS (B14).
export function updateFarmerMovement(scene, delta) {
    if (state.player.isMoving) {
        const targetPos = getTileCenterWorld(state.player.targetX, state.player.targetY);
        const dist = Phaser.Math.Distance.Between(state.player.sprite.x, state.player.sprite.y, targetPos.x, targetPos.y);
        const step = FARMER.speed * delta / 1000;

        // Цель ближе одного шага — встаём на неё (иначе при долгом кадре фермер перескочит цель и будет дрожать)
        if (dist <= step) {
            state.player.sprite.setPosition(targetPos.x, targetPos.y);
            state.player.gridX = state.player.targetX;
            state.player.gridY = state.player.targetY;
            state.player.isMoving = false;
            state.player.sprite.setDepth(state.player.gridX + state.player.gridY + DEPTH.FARMER);

            if (state.player.pendingAction) {
                const act = state.player.pendingAction;
                state.player.pendingAction = null;
                executeTileAction(scene, act.x, act.y);
            }
        } else {
            const angle = Phaser.Math.Angle.Between(state.player.sprite.x, state.player.sprite.y, targetPos.x, targetPos.y);
            state.player.sprite.x += Math.cos(angle) * step;
            state.player.sprite.y += Math.sin(angle) * step;
        }
    }
}

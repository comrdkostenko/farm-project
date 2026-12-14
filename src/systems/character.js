// Фермер: идёт к выбранной клетке и по прибытии выполняет действие инструмента.
import { DEPTH } from '../config/depth.js';
import { getTileCenterWorld } from '../core/iso.js';
import { state } from '../state/gameState.js';
import { executeTileAction } from './farming.js';

export function moveFarmerToAndExecute(scene, x, y) {
    state.player.targetX = x;
    state.player.targetY = y;
    state.player.isMoving = true;
    state.player.pendingAction = { x: x, y: y };
}

// Шаг движения фермера; вызывается из update() каждый кадр
export function updateFarmerMovement(scene) {
    if (state.player.isMoving) {
        const targetPos = getTileCenterWorld(state.player.targetX, state.player.targetY);
        const dist = Phaser.Math.Distance.Between(state.player.sprite.x, state.player.sprite.y, targetPos.x, targetPos.y);

        if (dist < 4) {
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
            const speed = 4.0;
            state.player.sprite.x += Math.cos(angle) * speed;
            state.player.sprite.y += Math.sin(angle) * speed;
        }
    }
}

// Карта земель: контуры участков (кадастровый слой) и таблички «продаётся».
// Включение слоя и окно покупки — в ui (toggleCadastralLayer, openParcelPurchaseModal).
import { gridConfig } from '../config/world.js';
import { PARCELS } from '../config/parcels.js';
import { DEPTH } from '../config/depth.js';
import { getTileCenterWorld } from '../core/iso.js';

// Создаются в create(); меняются только в этом модуле
let cadastralGraphics = null;
let parcelSignSprites = [];

export function createCadastralGraphics(scene) {
    cadastralGraphics = scene.add.graphics().setDepth(DEPTH.CADASTRE);
    scene.worldGroup.add(cadastralGraphics);
}

export function clearCadastralOverlay() {
    cadastralGraphics.clear();
}

// Рисуется не каждый кадр, а при включении карты (ui/hud.js) и после покупки участка (ui/modals.js)
export function renderCadastralOverlay(scene) {
    cadastralGraphics.clear();

    PARCELS.forEach(p => {
        const isPlayer = p.owner === 'player';
        const strokeColor = isPlayer ? 0x00ff44 : 0xff9900;
        const fillColor = isPlayer ? 0x00ff44 : 0xff9900;

        const p0 = getTileCenterWorld(p.x0, p.y0);
        const p1 = getTileCenterWorld(p.x1 + 1, p.y0);
        const p2 = getTileCenterWorld(p.x1 + 1, p.y1 + 1);
        const p3 = getTileCenterWorld(p.x0, p.y1 + 1);

        cadastralGraphics.lineStyle(3, strokeColor, 0.9);
        cadastralGraphics.fillStyle(fillColor, 0.15);

        cadastralGraphics.beginPath();
        cadastralGraphics.moveTo(p0.x, p0.y - gridConfig.tileHeight / 2);
        cadastralGraphics.lineTo(p1.x, p1.y - gridConfig.tileHeight / 2);
        cadastralGraphics.lineTo(p2.x, p2.y - gridConfig.tileHeight / 2);
        cadastralGraphics.lineTo(p3.x, p3.y - gridConfig.tileHeight / 2);
        cadastralGraphics.closePath();

        cadastralGraphics.fillPath();
        cadastralGraphics.strokePath();
    });
}

// onSignClick(parcel) — что делать по клику на табличку (окно покупки, задаёт ui)
export function renderParcelSigns(scene, onSignClick) {
    parcelSignSprites.forEach(s => s.destroy());
    parcelSignSprites = [];

    PARCELS.forEach(p => {
        if (p.owner === 'npc' && p.signPos) {
            const pos = getTileCenterWorld(p.signPos.x, p.signPos.y);
            const signSprite = scene.add.sprite(pos.x, pos.y, 'sign_sale')
                .setOrigin(0.5, 0.8)
                .setInteractive({ useHandCursor: true })
                .setDepth(p.signPos.x + p.signPos.y + DEPTH.SIGN);

            signSprite.on('tap', () => onSignClick(p));   // 'tap' — от systems/camera.js (B11)
            scene.worldGroup.add(signSprite);
            // После покупки участка таблички создаются заново, когда камеры уже настроены:
            // camera.ignore(worldGroup) их не помечал — без этого их рисует и камера интерфейса (B16)
            if (scene.uiCam) scene.uiCam.ignore(signSprite);
            parcelSignSprites.push(signSprite);
        }
    });
}

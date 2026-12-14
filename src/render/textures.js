// Текстуры, нарисованные кодом (Canvas API): тайлы, биомы, здания, культуры, фермер, табличка.
// 2.5D-спрайты из assets/sprites.js подключаются в preload() (src/main.js), эти — запасной вариант.
import { gridConfig } from '../config/world.js';
import { BIOME_PALETTE } from '../config/palette.js';

// Здание 2×2, нарисованное кодом: размеры холста и якорь (точка нижнего угла площадки)
export const BUILD_CANVAS_W = gridConfig.tileWidth * 2;
const BUILD_DIAMOND_H = gridConfig.tileHeight * 2;
const BUILD_WALL_H = 70;
const BUILD_ROOF_H = 40;
export const BUILD_CANVAS_H = BUILD_DIAMOND_H + BUILD_WALL_H + BUILD_ROOF_H;
const BUILD_ANCHOR_X = BUILD_CANVAS_W / 2;
const BUILD_ANCHOR_Y = BUILD_CANVAS_H - BUILD_DIAMOND_H / 2;
export const BUILD_ORIGIN_Y = BUILD_ANCHOR_Y / BUILD_CANVAS_H;

export function generateTexture(scene, key, drawFn, w = 64, h = 48) {
    const canvas = scene.textures.createCanvas(key, w, h);
    const ctx = canvas.context;
    drawFn(ctx);
    canvas.refresh();
}

export function drawIsoTile(topColor, sideColor) {
    return (ctx) => {
        ctx.fillStyle = topColor;
        ctx.beginPath();
        ctx.moveTo(32, 0); ctx.lineTo(64, 16); ctx.lineTo(32, 32); ctx.lineTo(0, 16);
        ctx.closePath(); ctx.fill();

        ctx.fillStyle = sideColor;
        ctx.beginPath();
        ctx.moveTo(0, 16); ctx.lineTo(32, 32); ctx.lineTo(32, 40); ctx.lineTo(0, 24);
        ctx.closePath(); ctx.fill();

        ctx.beginPath();
        ctx.moveTo(32, 32); ctx.lineTo(64, 16); ctx.lineTo(64, 24); ctx.lineTo(32, 40);
        ctx.closePath(); ctx.fill();
    };
}

export function drawForestTile() {
    return (ctx) => {
        drawIsoTile(BIOME_PALETTE.forest.top, BIOME_PALETTE.forest.side)(ctx);
        ctx.fillStyle = '#1f3a17';
        ctx.beginPath(); ctx.arc(20, 14, 9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(42, 10, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2e5c22';
        ctx.beginPath(); ctx.arc(20, 12, 7, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(42, 8, 8, 0, Math.PI * 2); ctx.fill();
    };
}

export function drawWaterTile() {
    return (ctx) => {
        drawIsoTile(BIOME_PALETTE.water.top, BIOME_PALETTE.water.side)(ctx);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(14, 14); ctx.quadraticCurveTo(20, 10, 26, 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(34, 18); ctx.quadraticCurveTo(40, 14, 46, 18); ctx.stroke();
    };
}

export function drawBuilding2x2(wallColor, wallSideColor, roofColor) {
    return (ctx) => {
        const ax = BUILD_ANCHOR_X;
        const ay = BUILD_ANCHOR_Y;
        const s = 1.8;

        ctx.fillStyle = wallColor;
        ctx.beginPath();
        ctx.moveTo(ax - 20 * s, ay);
        ctx.lineTo(ax,          ay + 10 * s);
        ctx.lineTo(ax + 20 * s, ay);
        ctx.lineTo(ax + 20 * s, ay - 30 * s);
        ctx.lineTo(ax,          ay - 40 * s);
        ctx.lineTo(ax - 20 * s, ay - 30 * s);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = wallSideColor;
        ctx.beginPath();
        ctx.moveTo(ax,          ay + 10 * s);
        ctx.lineTo(ax + 20 * s, ay);
        ctx.lineTo(ax + 20 * s, ay - 30 * s);
        ctx.lineTo(ax,          ay - 20 * s);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = roofColor;
        ctx.beginPath();
        ctx.moveTo(ax,           ay - 55 * s);
        ctx.lineTo(ax + 25 * s,  ay - 35 * s);
        ctx.lineTo(ax,           ay - 15 * s);
        ctx.lineTo(ax - 25 * s,  ay - 35 * s);
        ctx.closePath();
        ctx.fill();
    };
}

export function generateFarmerTexture(scene) {
    generateTexture(scene, 'farmer', (ctx) => {
        ctx.fillStyle = '#3366cc';
        ctx.fillRect(12, 22, 8, 14);
        ctx.fillStyle = '#cc3333';
        ctx.fillRect(10, 10, 12, 13);
        ctx.fillStyle = '#ffcc99';
        ctx.beginPath(); ctx.arc(16, 7, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e6b800';
        ctx.beginPath(); ctx.arc(16, 4, 8, 0, Math.PI * 2); ctx.fill();
    }, 32, 40);
}

export function generateSignTexture(scene) {
    generateTexture(scene, 'sign_sale', (ctx) => {
        ctx.fillStyle = '#5a3d28';
        ctx.fillRect(14, 18, 4, 20);
        ctx.fillStyle = '#d49b4b';
        ctx.fillRect(4, 4, 24, 16);
        ctx.strokeStyle = '#3d2512';
        ctx.lineWidth = 1;
        ctx.strokeRect(4, 4, 24, 16);
        ctx.fillStyle = '#900000';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('$', 12, 16);
    }, 32, 40);
}

export function generateCropTextures(scene) {
    const types = ['wheat', 'carrot', 'apple'];
    types.forEach(type => {
        for (let stage = 1; stage <= 3; stage++) {
            generateTexture(scene, `crop_${type}_${stage}`, (ctx) => drawPlant(ctx, type, stage));
        }
    });
}

function drawPlant(ctx, type, stage) {
    const cx = 32;
    const cy = 16;

    if (stage === 1) {
        ctx.fillStyle = '#66cc33';
        ctx.beginPath(); ctx.arc(cx - 3, cy, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 3, cy - 1, 3, 0, Math.PI * 2); ctx.fill();
        return;
    }

    if (type === 'wheat') {
        if (stage === 2) {
            ctx.fillStyle = '#88cc33';
            ctx.fillRect(cx - 2, cy - 12, 4, 14);
        } else {
            ctx.fillStyle = '#e6b800';
            ctx.fillRect(cx - 3, cy - 20, 6, 22);
            ctx.beginPath(); ctx.arc(cx, cy - 22, 6, 0, Math.PI * 2); ctx.fill();
        }
    } else if (type === 'carrot') {
        if (stage === 2) {
            ctx.fillStyle = '#44aa22';
            ctx.beginPath(); ctx.arc(cx, cy - 8, 6, 0, Math.PI * 2); ctx.fill();
        } else {
            ctx.fillStyle = '#228811';
            ctx.beginPath(); ctx.arc(cx, cy - 12, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ff6600';
            ctx.beginPath(); ctx.arc(cx, cy + 2, 4, 0, Math.PI * 2); ctx.fill();
        }
    } else if (type === 'apple') {
        if (stage === 2) {
            ctx.fillStyle = '#553311'; ctx.fillRect(cx - 2, cy - 10, 4, 12);
            ctx.fillStyle = '#2f5d1e'; ctx.beginPath(); ctx.arc(cx, cy - 14, 8, 0, Math.PI * 2); ctx.fill();
        } else {
            ctx.fillStyle = '#553311'; ctx.fillRect(cx - 3, cy - 14, 6, 16);
            ctx.fillStyle = '#227711'; ctx.beginPath(); ctx.arc(cx, cy - 22, 14, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#cc0000';
            ctx.beginPath(); ctx.arc(cx - 5, cy - 20, 3, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(cx + 6, cy - 24, 3, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(cx + 2, cy - 16, 3, 0, Math.PI * 2); ctx.fill();
        }
    }
}

// Окна: Магазин семян, Рынок, покупка участка.
import { CROPS } from '../config/crops.js';
import { state } from '../state/gameState.js';
import { renderBoard } from '../render/board.js';
import { renderCadastralOverlay, renderParcelSigns } from '../render/cadastre.js';
import { ui, showWarning, updateInventoryUI, spawnFloatingText } from './hud.js';

export function openShopModal(scene) {
    closeModal();

    const container = scene.add.container(scene.scale.width / 2, scene.scale.height / 2);
    const bgOverlay = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, 0.65).setInteractive();
    const panel = scene.add.rectangle(0, 0, 480, 320, 0x22170d, 0.95).setStrokeStyle(3, 0x7a5230);

    const title = scene.add.text(0, -120, '🏪 МАГАЗИН СЕМЯН', {
        fontSize: '18px', fill: '#ffcc00', fontStyle: 'bold'
    }).setOrigin(0.5);

    container.add([bgOverlay, panel, title]);

    let startY = -60;
    Object.keys(CROPS).forEach((key) => {
        const crop = CROPS[key];
        const itemText = scene.add.text(-190, startY, `${crop.icon} ${crop.name} — ${crop.seedPrice} 🪙 / шт.`, {
            fontSize: '14px', fill: '#ffffff'
        }).setOrigin(0, 0.5);

        const buyBtn = scene.add.text(140, startY, 'Купить 1 шт.', {
            fontSize: '12px', fill: '#fff', backgroundColor: '#3d7224', padding: { x: 8, y: 5 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });

        buyBtn.on('pointerdown', () => {
            if (state.money >= crop.seedPrice) {
                state.money -= crop.seedPrice;
                state.inventory.seeds[key]++;
                updateInventoryUI();
                showWarning(scene, `Приобретено: ${crop.name}`);
                openShopModal(scene);
            } else {
                showWarning(scene, '❌ Недостаточно монет!');
            }
        });

        container.add([itemText, buyBtn]);
        startY += 45;
    });

    const closeBtn = scene.add.text(0, 115, '✖ Закрыть', {
        fontSize: '14px', fill: '#ffffff', backgroundColor: '#8b2626', padding: { x: 16, y: 6 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    closeBtn.on('pointerdown', closeModal);
    container.add(closeBtn);

    scene.uiGroup.add(container);
    ui.activeModalContainer = container;
}

export function openMarketModal(scene) {
    closeModal();

    const container = scene.add.container(scene.scale.width / 2, scene.scale.height / 2);
    const bgOverlay = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, 0.65).setInteractive();
    const panel = scene.add.rectangle(0, 0, 500, 340, 0x12222e, 0.95).setStrokeStyle(3, 0x3d6b8a);

    const title = scene.add.text(0, -130, '📦 РЫНОК', {
        fontSize: '18px', fill: '#00ccff', fontStyle: 'bold'
    }).setOrigin(0.5);

    container.add([bgOverlay, panel, title]);

    let startY = -70;
    Object.keys(CROPS).forEach((key) => {
        const crop = CROPS[key];
        const count = state.inventory.harvest[key];

        const itemText = scene.add.text(-210, startY, `${crop.icon} ${crop.name}: ${count} шт. (Цена: ${crop.sellPrice} 🪙)`, {
            fontSize: '13px', fill: '#ffffff'
        }).setOrigin(0, 0.5);

        const sellBtn = scene.add.text(150, startY, 'Продать всё', {
            fontSize: '12px', fill: '#fff', backgroundColor: '#c98a2c', padding: { x: 8, y: 5 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });

        sellBtn.on('pointerdown', () => {
            const currentCount = state.inventory.harvest[key];
            if (currentCount > 0) {
                const earned = currentCount * crop.sellPrice;
                state.money += earned;
                state.inventory.harvest[key] = 0;
                updateInventoryUI();
                spawnFloatingText(scene, state.player.gridX, state.player.gridY, `+${earned} 🪙`, '#ffcc00');
                showWarning(scene, `Продано ${crop.name} на сумму ${earned} 🪙!`);
                openMarketModal(scene);
            } else {
                showWarning(scene, `❌ Нет урожая ${crop.name} для сбыта!`);
            }
        });

        container.add([itemText, sellBtn]);
        startY += 45;
    });

    const closeBtn = scene.add.text(0, 120, '✖ Закрыть', {
        fontSize: '14px', fill: '#ffffff', backgroundColor: '#8b2626', padding: { x: 16, y: 6 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    closeBtn.on('pointerdown', closeModal);
    container.add(closeBtn);

    scene.uiGroup.add(container);
    ui.activeModalContainer = container;
}

export function openParcelPurchaseModal(scene, parcel) {
    closeModal();

    const container = scene.add.container(scene.scale.width / 2, scene.scale.height / 2);
    const bgOverlay = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, 0.65).setInteractive();
    const panel = scene.add.rectangle(0, 0, 440, 260, 0x182416, 0.95).setStrokeStyle(3, 0x52b788);

    const title = scene.add.text(0, -90, `📜 УЧАСТОК`, {
        fontSize: '18px', fill: '#ffcc00', fontStyle: 'bold'
    }).setOrigin(0.5);

    const desc = scene.add.text(0, -45, `${parcel.name}\nПлощадь: 100 клеток\nСтоимость: ${parcel.price} 🪙`, {
        fontSize: '14px', fill: '#ffffff', align: 'center', lineSpacing: 6
    }).setOrigin(0.5);

    const buyBtn = scene.add.text(0, 30, `Купить участок (${parcel.price} 🪙)`, {
        fontSize: '14px', fill: '#ffffff', backgroundColor: '#2b8a3e', padding: { x: 16, y: 10 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    buyBtn.on('pointerdown', () => {
        if (state.money >= parcel.price) {
            state.money -= parcel.price;
            parcel.owner = 'player';

            for (let y = parcel.y0; y <= parcel.y1; y++) {
                for (let x = parcel.x0; x <= parcel.x1; x++) {
                    state.farmGrid[y][x].owner = 'player';
                }
            }

            updateInventoryUI();
            renderParcelSigns(scene, p => openParcelPurchaseModal(scene, p));
            renderBoard();
            if (state.isCadastralLayerActive) renderCadastralOverlay(scene);

            spawnFloatingText(scene, parcel.signPos ? parcel.signPos.x : parcel.x0, parcel.signPos ? parcel.signPos.y : parcel.y0, '🎉 Земля куплена!', '#00ff44');
            showWarning(scene, `🎉 Поздравляем! Земля "${parcel.name}" перешла в вашу собственность.`);
            closeModal();
        } else {
            showWarning(scene, `❌ Недостаточно монет! Требуется: ${parcel.price} 🪙`);
        }
    });

    const closeBtn = scene.add.text(0, 85, '✖ Отмена', {
        fontSize: '13px', fill: '#aaaaaa', padding: { x: 10, y: 5 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    closeBtn.on('pointerdown', closeModal);

    container.add([bgOverlay, panel, title, desc, buyBtn, closeBtn]);
    scene.uiGroup.add(container);
    ui.activeModalContainer = container;
}

export function closeModal() {
    if (ui.activeModalContainer) {
        ui.activeModalContainer.destroy();
        ui.activeModalContainer = null;
    }
}

export function isModalOpen() {
    return !!ui.activeModalContainer;
}

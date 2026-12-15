// Окна: Магазин семян, Рынок, покупка участка.
import { CROPS } from '../config/crops.js';
import { state } from '../state/gameState.js';
import { renderCell } from '../render/board.js';
import { renderCadastralOverlay, renderParcelSigns } from '../render/cadastre.js';
import { ui, showWarning, updateInventoryUI, spawnFloatingText } from './hud.js';
import { COLORS, MODAL, TEXT, BUTTON } from './theme.js';

// Общая основа окна: закрывает предыдущее окно, строит затемнение, панель и заголовок,
// вызывает fillContent(container) — содержимое окна добавляет вызывающий, — и последней
// добавляет кнопку закрытия (поверх содержимого, если оно когда-нибудь наедет на неё).
// Окно попадает в uiGroup и запоминается в ui.activeModalContainer.
// theme — фон и рамка панели из MODAL; closeLabel / closeStyle — подпись и стиль кнопки закрытия.
function createModal(scene, { width, height, theme, title, titleY, titleColor = COLORS.gold,
                              closeY, closeLabel = '✖ Закрыть', closeStyle = BUTTON.close }, fillContent) {
    closeModal();

    const container = scene.add.container(scene.scale.width / 2, scene.scale.height / 2);
    const bgOverlay = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, MODAL.overlayColor, MODAL.overlayAlpha)
        .setInteractive();
    const panel = scene.add.rectangle(0, 0, width, height, theme.fill, MODAL.panelAlpha)
        .setStrokeStyle(MODAL.strokeWidth, theme.stroke);

    const titleText = scene.add.text(0, titleY, title, { ...TEXT.title, fill: titleColor }).setOrigin(0.5);
    container.add([bgOverlay, panel, titleText]);

    fillContent(container);

    const closeBtn = scene.add.text(0, closeY, closeLabel, closeStyle)
        .setOrigin(0.5).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', closeModal);
    container.add(closeBtn);

    scene.uiGroup.add(container);
    ui.activeModalContainer = container;
}

export function openShopModal(scene) {
    createModal(scene, {
        width: 480, height: 320, theme: MODAL.shop,
        title: '🏪 МАГАЗИН СЕМЯН', titleY: -120, closeY: 115
    }, (container) => {
        let startY = -60;
        Object.keys(CROPS).forEach((key) => {
            const crop = CROPS[key];
            const itemText = scene.add.text(-190, startY, `${crop.icon} ${crop.name} — ${crop.seedPrice} 🪙 / шт.`, TEXT.item)
                .setOrigin(0, 0.5);

            const buyBtn = scene.add.text(140, startY, 'Купить 1 шт.', { ...BUTTON.small, backgroundColor: COLORS.buy })
                .setOrigin(0.5).setInteractive({ useHandCursor: true });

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
    });
}

export function openMarketModal(scene) {
    createModal(scene, {
        width: 500, height: 340, theme: MODAL.market,
        title: '📦 РЫНОК', titleY: -130, titleColor: COLORS.marketTitle, closeY: 120
    }, (container) => {
        let startY = -70;
        Object.keys(CROPS).forEach((key) => {
            const crop = CROPS[key];
            const count = state.inventory.harvest[key];

            const itemText = scene.add.text(-210, startY, `${crop.icon} ${crop.name}: ${count} шт. (Цена: ${crop.sellPrice} 🪙)`, TEXT.itemSmall)
                .setOrigin(0, 0.5);

            const sellBtn = scene.add.text(150, startY, 'Продать всё', { ...BUTTON.small, backgroundColor: COLORS.sell })
                .setOrigin(0.5).setInteractive({ useHandCursor: true });

            sellBtn.on('pointerdown', () => {
                const currentCount = state.inventory.harvest[key];
                if (currentCount > 0) {
                    const earned = currentCount * crop.sellPrice;
                    state.money += earned;
                    state.inventory.harvest[key] = 0;
                    updateInventoryUI();
                    spawnFloatingText(scene, state.player.gridX, state.player.gridY, `+${earned} 🪙`, COLORS.gold);
                    showWarning(scene, `Продано ${crop.name} на сумму ${earned} 🪙!`);
                    openMarketModal(scene);
                } else {
                    showWarning(scene, `❌ Нет урожая ${crop.name} для сбыта!`);
                }
            });

            container.add([itemText, sellBtn]);
            startY += 45;
        });
    });
}

export function openParcelPurchaseModal(scene, parcel) {
    createModal(scene, {
        width: 440, height: 260, theme: MODAL.parcel,
        title: '📜 УЧАСТОК', titleY: -90,
        closeY: 85, closeLabel: '✖ Отмена', closeStyle: BUTTON.cancel
    }, (container) => {
        const desc = scene.add.text(0, -45, `${parcel.name}\nПлощадь: 100 клеток\nСтоимость: ${parcel.price} 🪙`, TEXT.desc)
            .setOrigin(0.5);

        const buyBtn = scene.add.text(0, 30, `Купить участок (${parcel.price} 🪙)`, { ...BUTTON.large, backgroundColor: COLORS.buyParcel })
            .setOrigin(0.5).setInteractive({ useHandCursor: true });

        buyBtn.on('pointerdown', () => {
            if (state.money >= parcel.price) {
                state.money -= parcel.price;
                parcel.owner = 'player';

                // Владелец меняется только у клеток участка — их и перерисовываем
                for (let y = parcel.y0; y <= parcel.y1; y++) {
                    for (let x = parcel.x0; x <= parcel.x1; x++) {
                        state.farmGrid[y][x].owner = 'player';
                        renderCell(x, y);
                    }
                }

                updateInventoryUI();
                renderParcelSigns(scene, p => openParcelPurchaseModal(scene, p));
                if (state.isCadastralLayerActive) renderCadastralOverlay(scene);

                spawnFloatingText(scene, parcel.signPos ? parcel.signPos.x : parcel.x0, parcel.signPos ? parcel.signPos.y : parcel.y0, '🎉 Земля куплена!', COLORS.success);
                showWarning(scene, `🎉 Поздравляем! Земля "${parcel.name}" перешла в вашу собственность.`);
                closeModal();
            } else {
                showWarning(scene, `❌ Недостаточно монет! Требуется: ${parcel.price} 🪙`);
            }
        });

        container.add([desc, buyBtn]);
    });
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

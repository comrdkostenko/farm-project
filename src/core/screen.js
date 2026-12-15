// Экран: плотность пикселей k и размер холста (B10, DECISIONS 2026-12-15 «Резкость: Scale.NONE + zoom 1/k»).
// Холст рисуется в k раз крупнее CSS-размера и ужимается браузером обратно (zoom 1/k) — на телефоне
// с devicePixelRatio 2–3 картинка не растягивается и не мылится. k не больше ENGINE.maxPixelRatio:
// на ×3 пикселей было бы в 2,25 раза больше, чем на ×2.
// k считается один раз при загрузке страницы; сменить его (масштаб браузера, DEV-замер) — перезагрузка.
import { ENGINE } from '../config/engine.js';

// DEV-замер: ?k=1|1.5|2 в адресе задаёт k вручную; другое значение — обычный k
function readForcedRatio() {
    const value = Number(new URLSearchParams(window.location.search).get('k'));
    return ENGINE.pixelRatioOptions.includes(value) ? value : null;
}

export const FORCED_PIXEL_RATIO = readForcedRatio();
export const PIXEL_RATIO = FORCED_PIXEL_RATIO ?? Math.min(window.devicePixelRatio || 1, ENGINE.maxPixelRatio);

// Размер холста в пикселях устройства для CSS-размера контейнера
export function getCanvasSize(container) {
    const cssWidth = container.clientWidth || window.innerWidth;
    const cssHeight = container.clientHeight || window.innerHeight;
    return {
        cssWidth, cssHeight,
        width: Math.round(cssWidth * PIXEL_RATIO),
        height: Math.round(cssHeight * PIXEL_RATIO)
    };
}

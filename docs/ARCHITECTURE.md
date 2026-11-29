# Архитектура кода

## Сейчас (v0.1.0)
Вся игра — один файл `index.html` (~1200 строк), одна сцена Phaser с функциями `preload / create / update`. Phaser 3.60.0 лежит локально в `lib/phaser.min.js` (без CDN: работает без интернета, версия зафиксирована). Обновлять — заменой файла и записью в SOURCES.

### Основные части файла
| Блок | Что делает |
|---|---|
| `gridConfig`, `PARCELS`, `ZONES`, `ROAD_*`, `WATER_ZONE`, `FOREST_ZONE`, `BUILDINGS`, `CROPS` | Данные мира и игры (конфиги) |
| `farmGrid[y][x]` | Состояние каждой клетки: `state`, `owner`, `parcelId`, `biome`, `building`, `isWatered`, `crop`, ссылки на спрайты |
| `playerMoney`, `inventory`, `playerCharacter` | Состояние игрока |
| `preload()` | Генерация всех текстур кодом (`generateTexture` + функции `draw*`) |
| `create()` | Создание спрайтов клеток, зданий, табличек, персонажа, интерфейса и камер |
| `update()` | Движение фермера, подсветка клетки под курсором, кадастровый слой |
| `executeTileAction()` | Вся логика инструментов |
| `open*Modal()` | Окна Магазина семян, Рынка, покупки участка |
| `renderBoard()` | Обновление текстур всех клеток по их состоянию |

### 2.5D-спрайты
- Исходники: `art/blender/*.py` (одна модель = один скрипт, общие камера/свет/материалы — `iso_common.py`).
- Скрипт рендерит `assets/<ключ_текстуры>.png` и пересобирает `assets/sprites.js`: `window.SPRITES[ключ] = { src (base64), w, h, originX, originY, scale }`. Список спрайтов и их якорей — `art/blender/sprites.txt`.
- base64 нужен, чтобы игра работала через `file://` (Phaser грузит PNG через XHR, а это блокируется для локальных файлов).
- `index.html` подключает `assets/sprites.js` до основного скрипта; `loadSprites()` декодирует картинки, и только потом создаётся `Phaser.Game`. В `preload()` спрайт добавляется `textures.addImage(ключ)`, иначе текстура рисуется кодом, как раньше.
- Спрайт рендерится ×2 и выводится с `scale: 0.5` — чётко при зуме.

### Камеры
- `mainCam` (= `cameras.main`) показывает `worldGroup`, игнорирует `uiGroup`. Перемещение и зум.
- `uiCam` показывает `uiGroup`, игнорирует `worldGroup`. Не двигается.
- Любой новый объект **обязательно** добавлять в одну из групп, иначе его покажут обе камеры.

### Координаты
- Клетка → мир: `getTileCenterWorld(x, y)`; верхний угол ромба: `originX + (x - y) * 32`, `originY + (x + y) * 16`.
- Мир → клетка: `getTileCoords(worldX, worldY)`.
- Глубина отрисовки: `x + y` (+0.5 посадка, +0.8 персонаж, +1 таблички).

### Известные слабые места
- Рост идёт через `scene.time.addEvent` — таймеры не сохранить и не ускорить.
- `renderBoard()` перебирает все 1600 клеток на каждое действие.
- `isPointerOverUI()` проверяет высоту экрана жёсткими числами.
- Нет сохранения.

## Целевая структура (этап 0)
ES-модули без сборщика, `index.html` только подключает `src/main.js`:
```
index.html
lib/phaser.min.js
src/
  main.js          — запуск Phaser, сцена, камеры
  config/          — world.js, crops.js, buildings.js, parcels.js
  state/           — gameState.js (деньги, инвентарь, сетка), save.js
  systems/         — farming.js, economy.js, time.js, character.js
  render/          — textures.js, board.js, overlays.js
  ui/              — hud.js, toolbar.js, modals/*.js
assets/            — готовые спрайты PNG (рендер из Blender)
art/blender/       — Python-скрипты моделей и рендера (исходники графики)
docs/
```
Важно: ES-модули не работают при открытии файла двойным кликом (`file://`). Запуск — через GitHub Pages или локальный сервер (например, расширение Live Server в VS Code).

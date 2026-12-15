# Архитектура кода

## Сейчас (ES-модули, не выпущено)
Игра разбита на ES-модули без сборщика. `index.html` — только разметка, стили и подключение скриптов:
1. `lib/phaser.min.js` — Phaser 4.3.0 локально (без CDN: работает без интернета, версия зафиксирована; обновлять заменой файла и записью в SOURCES);
2. `assets/sprites.js` — 2.5D-спрайты (`window.SPRITES`);
3. `<script type="module" src="src/main.js">` — сама игра;
4. `css/ui.css` — раскладка и стиль панелей игрока (CSS-переменные в `:root`).

`Phaser` и `window.SPRITES` — глобальные из обычных `<script>`, остальное только через `import`.

**Phaser 4** (с 15.12.2026, до этого 3.60). Что важно знать при правках:
- Рендер — `Phaser.WEBGL`: без WebGL игра не запустится, экран остаётся чёрным (в 4.3 откат на Canvas есть только у `Phaser.AUTO`, а Canvas-рендер в v4 устарел). Сообщение игроку — BUGS B24.
- `camera.ignore(группа)` работает как в 3.60 — метит только тех, кто уже в группе; B16 переход не исправил.
- `Graphics` (рамка под курсором, контуры кадастра) пересобирается каждый кадр, пока в нём есть команды, и в 4.x это дороже, чем в 3.60 (замер — CHANGELOG). Обводки рисуются через SDF (4.3): края линий по всей длине сглажены мягче, чем в 3.60, а углы острые, а не срезанные.
- `fps.limit` переносит остаток кадра (в 3.60 обнулял — B23).
- Текстуры, нарисованные кодом, — `textures.createCanvas` + `refresh()`, как и раньше; `Create.GenerateTexture` из v3 удалён, мы его не используем.

**Запуск — только через сервер** (GitHub Pages или локальный, см. README): браузер не загружает ES-модули по `file://`, двойной клик по `index.html` больше не работает.

### Модули
| Модуль | Строк | Что внутри |
|---|---|---|
| `src/main.js` | ~280 | Точка входа: `loadGame()` + `rebuildGrowing()` → `loadSprites()` → `new Phaser.Game`, конфиг Phaser, сцена `preload / create / update`, клик по клетке `onTileClick`, автосохранение `setupAutosave`, сброс `resetSave` для DEV-панели. Связывает модули: передаёт функции ui/render в systems |
| `config/world.js` | ~40 | `gridConfig`, `ZONES`, `ROAD_COLS/ROWS`, `WATER_ZONE`, `FOREST_ZONE`, `getBiome`, `getOwnerType` |
| `config/parcels.js` | ~40 | `PARCELS`, `getParcelForTile` |
| `config/buildings.js` | ~20 | `BUILDINGS`, `getBuildingAt` |
| `config/crops.js` | ~10 | `CROPS`; `growthTime` — длительность стадии в игровых секундах |
| `config/palette.js` | ~20 | `TILE_PALETTE` (цвета тайлов земли по ключу текстуры — по ним `preload()` генерирует текстуры), `BIOME_PALETTE` (основа воды и леса) |
| `config/tools.js` | ~25 | `TOOLS` — ручные инструменты: подпись, иконка, всплывающая надпись после действия и её цвет; порядок ключей = порядок кнопок; `water.growthTimeFactor` — множитель времени роста на политой клетке. `toolLabel(id)`, `toolDoneText(id)` |
| `config/depth.js` | ~20 | `DEPTH` — слои отрисовки: добавки к `x + y` (`TILE`, `CROP`, `BUILDING`, `BUILDING_LABEL`, `FARMER`, `SIGN`, `FLOATING_TEXT`) и слои поверх мира (`CADASTRE`, `HOVER`, `TOOL_LABEL`) |
| `config/engine.js` | ~15 | `ENGINE.fpsLimit` — ограничение FPS в конфиге Phaser (60; история с 62 — B23); `maxPixelRatio` — предел плотности пикселей холста (2, B10), `pixelRatioOptions` — значения `?k=` для DEV-замера |
| `config/time.js` | ~15 | `TIME` — масштаб времени (`scale` = 60: 1 реальная с на ×1 = 1 игровая минута), потолок шага кадра `maxFrameMs` (250), скорости и прыжок DEV-панели; `SECONDS_PER_HOUR`, `SECONDS_PER_DAY` |
| `config/save.js` | ~10 | `SAVE` — версия формата сохранения, ключи localStorage (`farm-project.save`, резерв `farm-project.save.backup`), интервал автосохранения `autosaveMs` (30 с), длительность предупреждения «прогресс не сохраняется» `warningMs` |
| `config/farmer.js` | ~5 | `FARMER.speed` — скорость ходьбы фермера в px/с (до км/ч, этап 6) |
| `config/cells.js` | ~30 | `CELL` — состояния клетки, `CELL_TEXTURE` — текстура земли по состоянию (сухая / политая), `getCellTextureKey(cell)` |
| `state/gameState.js` | ~50 | Объект `state` (всё изменяемое состояние игры) и создание `farmGrid` |
| `core/iso.js` | ~25 | `getTileCoords`, `getTileCenterWorld` — математика координат |
| `core/screen.js` | ~25 | Плотность пикселей холста `PIXEL_RATIO` = k (один раз при загрузке; `FORCED_PIXEL_RATIO` — из `?k=`), `getCanvasSize(container)` — размер холста = CSS-размер × k. Подробности — «Холст и плотность пикселей» ниже |
| `systems/farming.js` | ~195 | `executeTileAction` (вся логика инструментов); рост: `updateGrowth()` (тик из `update()` по индексу растущих клеток `growing`), `rebuildGrowing()` (индекс заново по `farmGrid` — после загрузки), `getGrowthDelay` (время стадии в игровых секундах с учётом полива), `removeCrop` (убирает посадку и из индекса) |
| `systems/save.js` | ~280 | Сохранение без Phaser: `loadGame()` (чтение → перевод старых версий `MIGRATIONS` → проверка → применение к `state` и `PARCELS`; испорченное — в резерв, более новое — не трогать), `saveGame()`, `deleteSave()`, `watchOtherTabs()`. Подробности — «Сохранение» ниже |
| `systems/clock.js` | ~60 | Игровые часы без Phaser: `tick(nowMs)` из `update()` (сам считает реальное время между кадрами), `advance(realDeltaMs)`, `setSpeed`, `setHidden` (автопауза), `skip(gameSeconds)`, `getGameTime`, `getEffectiveSpeed`, `getDayTime` (день и чч:мм вычисляются из `gameTime`). Значения — в `state.clock` |
| `systems/character.js` | ~40 | `moveFarmerToAndExecute`, `updateFarmerMovement(scene, delta)` (шаг движения из `update()`: `FARMER.speed × delta`, не зависит от FPS) |
| `systems/camera.js` | ~170 | `setupCameraControls`: автомат жестов на поле (`MODE`: нет касания / касание / перетаскивание / щипок, B11) — клик по клетке, событие `'tap'` зданию или табличке, перетаскивание, щипок; колесо; общая `zoomAt` (масштаб вокруг точки экрана). Масштаб игрока `playerZoom` (0.4–2.2) и состояние жеста `gesture` — внутри модуля, камера мира — `k × playerZoom`. Касание засчитывается, только если началось на холсте; отпускание не над холстом (`pointerupoutside`) — без клика |
| `render/textures.js` | ~180 | `generateTexture`, функции `draw*`, `generate*Texture`, константы `BUILD_*` |
| `render/board.js` | ~75 | `renderCell(x, y)` — текстуры одной клетки (после действия и покупки участка), `renderBoard` — все клетки (только при старте игры), рамка клетки под курсором (`createHoverGraphics`, `updateHover(tile)` — перерисовывает рамку, только если клетка сменилась) |
| `render/cadastre.js` | ~65 | Кадастровый слой (`renderCadastralOverlay`, `clearCadastralOverlay`) и таблички «продаётся» (`renderParcelSigns`) |
| `ui/hud.js` | ~220 | Панели игрока **на HTML** (`<div id="hud">`, стиль — `css/ui.css`): монеты, дата и время, тост, кнопки Магазин / Рынок / Карта / Склад, инструменты и подменю посева (кнопки строятся из `TOOLS` и `CROPS`). Объект `ui`, `createUI(scene, { getDayTime, openShop, openMarket })`, `updateInventoryUI`, `updateClockUI` (из `update()`, DOM — только при смене минуты), `showWarning` (тост), `setTool`, `selectCrop`, `toggleCadastralLayer`, `blockGameInput` (общий для HTML поверх игры). В Phaser остаются подпись инструмента над фермером и `spawnFloatingText` (надписи из пула `ui.floatingTexts`, B21) |
| `ui/modals.js` | ~230 | Окна **на HTML** (`<div id="modal">`, стиль — `css/ui.css`): `openShopModal`, `openMarketModal`, `openStorageModal`, `openParcelPurchaseModal`, `closeModal`, `isModalOpen`. Общая основа `createModal({ title, wide }, fillBody)` и строка товара со счётчиком −/+ и «Макс» `tradeRow` |
| `ui/devPanel.js` | ~195 | DEV-панель (`createDevPanel(scene, { setSpeed, skipTime, getDayTime }, { resetSave })`, `toggleDevPanel`): FPS, число объектов, игровое время и скорость (пауза / ×1 / ×10 / ×60), «+1 игровой час», +монеты, сброс сохранения (с подтверждением), переключатель «Режим: ИГРА / DEV». Функции часов и сброса передаёт `main.js` (ui не импортирует systems). **HTML поверх canvas**, а не объекты Phaser; стили `#dev-panel`, `#dev-toggle` — в `index.html`. Пока скрыта, обработчик кадра (`scene.events 'update'`) снят |
| `ui/theme.js` | ~30 | Тема того, что пока рисует Phaser: `COLORS`, `TEXT` (подпись над фермером и зданием, всплывающий текст), `FLOATING` (пул и движение всплывающего текста). Стиль HTML-панелей и окон — не здесь, а в `css/ui.css` |

### Направление зависимостей
Кто кого может импортировать (стрелка — «импортирует»):
```
config          → только другие config
state           → config
core            → config
systems, render → config, state, core
ui              → render, state, core, config (не systems); внутри ui — hud, theme
main            → всё
```
- `config` — нижний слой: импортирует только другие конфиги (`world.js` → `parcels.js`).
- `state` → config; `core` → config.
- `systems` и `render` → config, state, core (systems может импортировать другую систему: `character` → `farming`, `farming` → `clock`).
- `ui` → render, state, core, config и другие ui (`modals` → `hud`, `theme`); systems не импортирует — связь ui и systems только через колбэки из `main.js`. `main` связывает всё.
- Циклических импортов нет. Если нижнему слою нужно вызвать верхний, это делается через параметр или колбэк, а не через импорт:
  - `initFarming({ showWarning, spawnFloatingText, updateInventoryUI, renderCell, open*Modal })` — `main.js` передаёт в `systems/farming.js` функции интерфейса и отрисовки;
  - `setupCameraControls(scene, { isModalOpen, onTileClick })` — камера не знает, что делает клик по клетке;
  - `createUI(scene, { getDayTime, openShop, openMarket })` — время и окна для кнопок панели (`hud` не импортирует `modals`: `modals` импортирует `hud`);
  - `renderParcelSigns(scene, onSignClick)` — клик по табличке открывает окно покупки, его передаёт вызывающий;
  - `createDevPanel(scene, { setSpeed, skipTime, getDayTime }, { resetSave })` — DEV-панель управляет часами и сбрасывает сохранение через функции из `main.js`.

### Состояние
- **`state`** (`state/gameState.js`) — всё, что меняется во время игры: `money`, `gameMode`, `currentTool`, `selectedCropType`, `isCadastralLayerActive`, `inventory`, `farmGrid`, `clock` (`gameTime` — игровые секунды с начала игры, `speed` — выбранная скорость, 0 — пауза), `player` (фермер). Импортированную переменную в ES-модуле нельзя переприсвоить, а поле объекта можно: `state.money -= 10` работает из любого модуля. Новые изменяемые значения добавлять сюда же.
- **Новое окно** строится через `createModal({ title, wide }, body => { …; return refresh })` в `ui/modals.js`: она закрывает прежнее окно, строит затемнение, панель с заголовком и крестиком, подвал с монетами игрока и вызывает переданную функцию — та заполняет `body` и возвращает `refresh()`, которая обновляет числа окна. Пока окно открыто, `refresh` лежит в `ui.onInventoryChange` и вызывается из `updateInventoryUI()` (окно обновляется и от действий вне его, например DEV «+100 🪙»). Окно запоминается в `ui.activeModal`. Строка товара со счётчиком — `tradeRow(body, { getMax, startQty, label, action, … })`.
- **`ui`** (`ui/hud.js`) — ссылки на элементы интерфейса: HTML (`root`, `money`, `clock`, `toast` и его таймер `toastTimer`, `toolButtons`, `cropButtons`, `cropCounts`, `cropSubmenu`, `mapButton`) и Phaser (`playerToolLabel`, пул всплывающего текста `floatingTexts`); открытое окно — `activeModal`.
- Графика слоёв живёт внутри своего модуля: `hoverGraphics` — `render/board.js`, `cadastralGraphics` и таблички — `render/cadastre.js`, состояние перетаскивания — `systems/camera.js`.
- Исключение, оставшееся от прототипа: `parcel.owner` в `PARCELS` меняется при покупке участка — в сохранение идёт отдельно, списком `ownedParcels`.

### Клетка `state.farmGrid[y][x]`
`state` — одно из `CELL` (`config/cells.js`: `GRASS`, `PLOWED`, `CULTIVATED`, `STUBBLE`, `HARVESTED_BED`; числа — только там, в коде пишутся имена), `owner`, `parcelId`, `biome`, `building`, `isBuilding`, `isWatered`, `crop`, ссылки на спрайты `tileSprite`, `cropSprite`.
`crop` — `null` или простые данные `{ type, stage, maxStage, nextStageAt }`; `nextStageAt` — игровое время конца текущей стадии, у созревшей посадки `null`.

### Игровое время
- Один тик в `update()` (`main.js`): `tickClock(time)` → `updateGrowth()`. Часы берут отметку кадра `time`, а не `delta`: Phaser сглаживает `delta` и вне фокуса режет его до 16,7 мс. Шаг кадра ≤ `TIME.maxFrameMs`.
- Автопауза: `main.js` слушает `visibilitychange` и вызывает `setHidden(document.hidden)`. Флаг скрытия — в `systems/clock.js` (не в `state`, в сохранение не идёт), ручная скорость `state.clock.speed` им не меняется — поэтому ручная пауза после возврата остаётся. При смене видимости отсчёт кадра сбрасывается, и время скрытия не засчитывается даже частично.
- Сроки — только в игровом времени: `scene.time` остаётся для эффектов интерфейса (скрыть предупреждение, всплывающий текст), не для правил игры.
- Индекс растущих клеток `growing` (`systems/farming.js`) — производные данные: в сохранение не идёт, при загрузке собирается заново из `farmGrid` (`rebuildGrowing()`, клетки с `crop.nextStageAt !== null`).

### Сохранение
- `systems/save.js`, без Phaser. Один ключ localStorage `SAVE.key`, значение — JSON `{ version, savedAt, data }`; `savedAt` — реальное время, только для информации.
- `data`: `money`, `inventory` (`seeds`, `harvest`), `clock.gameTime`, `player` (`gridX`, `gridY`), `ownedParcels` (id участков игрока), `cells` — только клетки не в состоянии по умолчанию (не трава, полита или с посадкой): `{ x, y, state, watered, crop: { type, stage, nextStageAt } | null }`; `maxStage` при загрузке берётся из `CROPS`.
- Не сохраняются: спрайты и объекты Phaser; производное (владелец, биом, здание клетки — из конфигов и `ownedParcels`; индекс `growing`); выбор в интерфейсе (`currentTool`, `selectedCropType`, `gameMode`, `isCadastralLayerActive`); путь фермера (`isMoving`, `pendingAction`); `clock.speed` — после загрузки всегда ×1.
- **Загрузка — до `new Phaser.Game`** (`main.js`): `loadGame()` правит `state` и `PARCELS`, затем `rebuildGrowing()`; `create()` выставляет владельцев клеток по `PARCELS` (`getOwnerType`), ставит таблички на непроданные участки, `renderBoard()` рисует поле. Отдельной перерисовки после загрузки не нужно.
- Загрузка в два шага: `readSave` разбирает и проверяет всё (числа, координаты в сетке, `CELL`, культура из `CROPS`, стадия, срок) и только потом `applyData` пишет в `state`. Ошибка на любом шаге — в `state` ничего не попадает. Испорченные данные (`check` → `Error`) перекладываются в `SAVE.backupKey` (прежний резерв заменяется), игра стартует новой, `main.js` показывает предупреждение. Не удалось отложить в резерв — данные остаются в основном ключе, автосохранение выключено, чтобы их не затереть.
- **Версии формата.** Сменился формат `data` — поднять `SAVE.version` и добавить в `MIGRATIONS` перевод с прежней версии (`MIGRATIONS[n](save)` → сохранение версии n + 1). Старое сохранение без перевода — как испорченное (в резерв).
- **Сохранение новее игры** (`checkKnown` → `NewerSaveError`): версия больше `SAVE.version` или культура, которой нет в `CROPS` (ключ в `seeds` / `harvest` или `crop.type` клетки). Не в резерв и не перезаписывать: `loadGame()` возвращает `'newer'`, запись выключена до перезагрузки, ключ остаётся как был — его загрузит новая версия (например, после Ctrl+F5 вместо копии страницы из кэша). Поэтому неизвестные культуры не пропускаются молча. Убрать культуру из игры — только с переводом в `MIGRATIONS`, иначе старые сохранения будут считаться «новее игры».
- Автосохранение (`setupAutosave` в `main.js`): `visibilitychange` → скрыта, `pagehide`, `setInterval` раз в `SAVE.autosaveMs`, пока игра видна. Все обращения к localStorage — в `try/catch`; первая неудачная запись подряд — одно предупреждение игроку. `saveGame()` не пишет, если JSON `data` совпадает с последней записью или загрузкой (`runtime.lastData`): скрытая вкладка (часы стоят) при `pagehide` не затирает чужую запись.
- **Несколько вкладок** (`watchOtherTabs` в `save.js`, подключается в `setupAutosave`): событие `storage` по `SAVE.key` приходит только в остальные вкладки — значит, сохранение записала или удалила другая вкладка. Здесь запись выключается до перезагрузки (`runtime.disabled`), колбэк из `main.js` один раз показывает предупреждение (`SAVE.warningMs`). Пишет та вкладка, что записала последней; блокировок и «главной вкладки» нет.
- Сброс (DEV): `deleteSave()` удаляет ключ и выключает запись до перезагрузки (иначе `pagehide` при перезагрузке запишет игру обратно), затем `location.reload()`.

### 2.5D-спрайты
- Исходники: `art/blender/*.py` (одна модель = один скрипт, общие камера/свет/материалы — `iso_common.py`).
- Скрипт рендерит `assets/<ключ_текстуры>.png` и пересобирает `assets/sprites.js`: `window.SPRITES[ключ] = { src (base64), w, h, originX, originY, scale }`. Список спрайтов и их якорей — `art/blender/sprites.txt`.
- base64 был нужен, чтобы игра работала через `file://` (Phaser грузит PNG через XHR, а это блокируется для локальных файлов). После перехода на ES-модули игра всё равно запускается только через сервер, так что base64 больше не обязателен (см. BUGS, «на потом»).
- `index.html` подключает `assets/sprites.js` обычным `<script>` до модулей; в `src/main.js` `loadSprites()` декодирует картинки, и только потом создаётся `Phaser.Game`. В `preload()` спрайт добавляется `textures.addImage(ключ)`, иначе текстура рисуется кодом (`render/textures.js`).
- Спрайт рендерится ×2 и выводится с `scale: 0.5` — чётко при зуме.

### Холст и плотность пикселей (B10)
- Режим `Scale.NONE`: холст = CSS-размер `#game-container` × k (`core/screen.js`), `zoom: 1/k` — браузер ужимает его обратно. Изменение экрана ловит `watchScreenSize` в `main.js` (`window` и `visualViewport` 'resize', не чаще раза за кадр) → `scene.scale.resize()`; камеры в (0, 0) размером с прежний экран Phaser подгоняет сам, середину вида мира `main.js` возвращает на место.
- Координаты указателя (`pointer.x/y`) — в пикселях холста, то есть CSS × k. Всё, что задано в CSS-пикселях (порог перетаскивания), умножается на k; камера мира — `k × масштаб игрока`; `uiCam` — масштаб 1, то есть объекты в `uiGroup` в k раз мельче, чем были (сейчас там пусто, кроме двойника всплывающего текста — B16).
- Текст Phaser в мире — `resolution: k` (`TEXT` в `ui/theme.js`), иначе мылится под камерой с масштабом k.

### HTML поверх игры
- DEV-панель (`ui/devPanel.js`, z-index 10), панели игрока (`ui/hud.js`, `#hud`, 5), окна (`ui/modals.js`, `#modal`, 8 — затемнение закрывает и игру, и панели), тост (9 — виден поверх затемнения). Слой `#hud` сам пропускает касания к холсту (`pointer-events: none`), нажимаются только панели.
- Окно закрывается по `click`: крестик, Esc, касание затемнения — только если касание на затемнении и **началось**: касание, начатое под окном (на поле или кнопке панели), не должно его закрыть. Здание и табличка открывают окно на отпускании касания: `systems/camera.js` шлёт им событие `'tap'` (B11).
- Phaser слушает `mousedown`/`touchstart` на canvas, а `mouseup`/`touchend` — ещё и на `window` (`input.windowEvents`). Поэтому у HTML-элемента поверх игры вызывается `blockGameInput(el)` (`ui/hud.js`): нажатие и колесо над ним до Phaser не доходят (карта не двигается и не масштабируется), а отпускание глотается, **только если нажатие началось на этом элементе**. Нажали на поле и отпустили над панелью — Phaser получает отпускание как `pointerupoutside` (клика по клетке нет), иначе он считал бы кнопку зажатой и карта «прилипала» к курсору.
- Рамка клетки под курсором прячется, когда мышь ушла с холста на панель (`scene.input.isOver`).
- Масштаб страницы выключен (B11): `touch-action: none` у `#game-container`, `#hud`, тоста, затемнения окна, DEV-панели и кнопок; `pan-y` у списка окна `.ui-modal-body` и кнопок окна (прокрутка пальцем); `user-scalable=no` в viewport; на iOS — `preventDefault` на `gesturestart` (`main.js`). Новый HTML-элемент поверх игры — с `touch-action: none` (или `pan-y`, если он прокручивается).
- Нажатия кнопок — по `click`: он приходит после отпускания.

### Камера
- Камера одна: `mainCam` (= `cameras.main`) — мир, перемещение и зум. Интерфейс игрока, окна и DEV-панель — HTML поверх холста, своей камеры у них нет (DECISIONS 2026-12-15 «Одна камера вместо двух»).
- Объекты мира всё равно добавляются в `worldGroup` — список объектов мира на случай второй камеры (мини-карта, обзор). За кадр группа ничего не стоит: она не в списке отображения и не в списке обновления.
- Новая камера — только вместе с правилом, какие объекты она игнорирует. `camera.ignore(группа)` помечает лишь объекты, которые уже в группе в момент вызова; объект, созданный позже, вторая камера нарисует ещё раз (двойник, B16).
- Размер камеры при изменении экрана Phaser подгоняет сам (`watchScreenSize` в `main.js` сохраняет только середину вида).

### Координаты
- Клетка → мир: `getTileCenterWorld(x, y)`; верхний угол ромба: `originX + (x - y) * 32`, `originY + (x + y) * 16`.
- Мир → клетка: `getTileCoords(worldX, worldY)`.
- Глубина отрисовки: объект на клетке — `x + y + DEPTH.<слой>`, слои поверх мира (кадастр, рамка под курсором, подпись инструмента) — фиксированные `DEPTH.<слой>`. Значения и порядок слоёв — только в `config/depth.js`; чисел в `setDepth` в коде нет.

### Известные слабые места

## Целевая структура (этап 0) — ✅ выполнено
Разбиение на ES-модули без сборщика сделано (см. «Сейчас» и DECISIONS «ES-модули без сборщика»). Из прежнего плана файлы появятся вместе со своими задачами, пустых заготовок нет:
- ~~`state/save.js`~~ — сохранение сделано в `systems/save.js` (логика чтения, проверки и записи, а не состояние);
- `systems/economy.js`, `ui/toolbar.js`, `ui/modals/*.js` — когда модули `farming`, `hud`, `modals` станут слишком большими.

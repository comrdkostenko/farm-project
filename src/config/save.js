// Сохранение игры в localStorage (логика — systems/save.js).
// Ключи с префиксом проекта: на comrdkostenko.github.io один localStorage на все проекты владельца.
export const SAVE = {
    version: 1,                          // версия формата; при смене формата — перенос в MIGRATIONS (systems/save.js)
    key: 'farm-project.save',            // само сохранение
    backupKey: 'farm-project.save.backup', // сюда перекладывается испорченное или несовместимое сохранение
    autosaveMs: 30000,                   // автосохранение раз в 30 реальных секунд (и при скрытии игры)
    warningMs: 10000                     // сколько висит предупреждение «прогресс здесь не сохраняется» (обычные — 3,5 с)
};

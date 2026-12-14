// Черновик: вместо core/storage.js. Тот же API (init, get, set, remove, wipe, isAvailable),
// но данные лежат в памяти страницы, IndexedDB не открывается. Тестовый набор есть с первой загрузки.
function storage() { }

// Тема из адреса (?theme=light|dark) попадает в настройки, иначе игра возьмёт тёмную по умолчанию
const themeFromUrl = new URLSearchParams(location.search).get('theme');
const memoryKV = new Map([
    ['word_sets', [buildTestSet()]],
    ...(themeFromUrl ? [['settings', { isDark: themeFromUrl !== 'light' }]] : []),
]);

storage.init = async () => { };
storage.get = async (key) => (memoryKV.has(key) ? structuredClone(memoryKV.get(key)) : undefined);
storage.set = async (key, value) => { memoryKV.set(key, structuredClone(value)); return true; };
storage.remove = async (key) => { memoryKV.delete(key); return true; };
storage.wipe = async () => { memoryKV.clear(); return true; };
storage.isAvailable = () => true;

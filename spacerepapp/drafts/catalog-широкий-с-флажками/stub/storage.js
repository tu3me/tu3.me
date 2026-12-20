// Черновик: вместо core/storage.js. Тот же API (init, get, set, remove, wipe, isAvailable),
// но данные лежат в памяти страницы, IndexedDB не открывается. Тестовый набор есть с первой загрузки.
function storage() { }

// Тема из адреса (?theme=light|dark) попадает в настройки, иначе игра возьмёт тёмную по умолчанию
const themeFromUrl = new URLSearchParams(location.search).get('theme');
const memoryKV = new Map([
    // Three sets, so that the shape of the sets one under another (the option Широкий) can be judged
    ['word_sets', (() => {
        const first = buildTestSet();
        const second = buildTestSet();
        second.id = '1002';
        second.title = 'Второй набор';
        second.words = second.words.slice(4, 16);
        // A set with no progress, first in the list: not one word answered, so every card is white and the progress bar is not lit
        const fresh = buildTestSet();
        fresh.id = '1000';
        fresh.title = 'Набор без прогресса';
        fresh.words = fresh.words.slice(0, 12).map((w) => ({ ...w, repetitions: [] }));
        return [fresh, first, second];
    })()],
    // The first screen ("Your language") is for a catalog with no languages saved: the mockup has them, so it opens on the sets
    ['settings', { isDark: themeFromUrl !== 'light', myLang: 'ru', learnLangs: ['en'], langsAsked: true }],
]);

storage.init = async () => { };
storage.get = async (key) => (memoryKV.has(key) ? structuredClone(memoryKV.get(key)) : undefined);
storage.set = async (key, value) => { memoryKV.set(key, structuredClone(value)); return true; };
storage.remove = async (key) => { memoryKV.delete(key); return true; };
storage.wipe = async () => { memoryKV.clear(); return true; };
storage.isAvailable = () => true;

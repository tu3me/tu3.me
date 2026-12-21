// Черновик: вместо core/storage.js. Тот же API (init, get, set, remove, wipe, isAvailable),
// но данные лежат в памяти страницы, IndexedDB не открывается. Тестовый набор есть с первой загрузки.
function storage() { }

// Тема из адреса (?theme=light|dark) попадает в настройки, иначе игра возьмёт тёмную по умолчанию
const themeFromUrl = new URLSearchParams(location.search).get('theme');
const memoryKV = new Map([
    // Four sets, so that the shape of the sets one under another (the option Широкий) can be judged
    ['word_sets', (() => {
        const first = buildTestSet();
        const second = buildTestSet();
        second.id = '1002';
        second.title = 'Второй набор';
        second.words = second.words.slice(4, 16);
        // A set with no progress, first in the list: not one word answered, so every card is white and the progress bar is not lit.
        // The first answer given to a word of it plays the bar (see firstProgress in index.html)
        const fresh = buildTestSet();
        fresh.id = '1000';
        fresh.title = 'Набор без прогресса';
        // All the words of the test set, none answered: more than ten rows, so that the cut of the words can be seen
        fresh.words = fresh.words.map((w) => ({ ...w, repetitions: [] }));
        // The catalog puts the latest touched set on top, and a set is touched when it is made (createdAt = the moment of buildTestSet), so
        // the three, built within a millisecond or two of each other, came out in a different order at different loads. Set apart
        // by a second each, the order is the one of this list
        // A set at 80%: twelve words, ten of them on the eleventh stage and two on the twelfth (134 of 168 stages), every word long learned
        const far = buildTestSet();
        far.id = '1004';
        far.title = 'Набор на 80%';
        const now = Date.now();
        far.words = far.words.slice(12, 24).map((w, i) => ({ ...w, repetitions: repetitionsForStage(i < 10 ? 11 : 12, now) }));
        // A set with FEW words ready to be repeated (under nine, so that the number beside the total stays plain: no swelling, no hop):
        // twelve words on the fifth stage, five of them with their time come and seven answered a minute ago, which wait
        const few = buildTestSet();
        few.id = '1005';
        few.title = 'Набор с 5 готовыми';
        few.words = few.words.slice(24, 36).map((w, i) => {
            const ripe = repetitionsForStage(5, now);
            // Moved forward by the whole interval, the last answer comes to a minute ago: the next one is far off
            const waiting = ripe.map((r) => ({ ...r, timestamp: r.timestamp + STAGE_INTERVALS[5] }));
            return { ...w, repetitions: i < 5 ? ripe : waiting };
        });
        const base = Date.now();
        // The set with few ready words stands second, under the one with no progress
        [fresh, few, first, second, far].forEach((set, i, all) => { set.createdAt = base + (all.length - i) * 1000; set.changedAt = set.createdAt; });
        return [fresh, few, first, second, far];
    })()],
    // The first screen ("Your language") is for a catalog with no languages saved: the mockup has them, so it opens on the sets
    // The view of the sets (the eye button) as it is set from the start: no translations, no dots of the repetitions
    ['set_views', Object.fromEntries(['1000', TEST_SET_ID, '1002', '1004', '1005'].map((id) => [id, { translation: false, missed: false, regular: false, early: false }]))],
    ['settings', { isDark: themeFromUrl !== 'light', myLang: 'ru', learnLangs: ['en'], langsAsked: true }],
]);

storage.init = async () => { };
storage.get = async (key) => (memoryKV.has(key) ? structuredClone(memoryKV.get(key)) : undefined);
storage.set = async (key, value) => { memoryKV.set(key, structuredClone(value)); return true; };
storage.remove = async (key) => { memoryKV.delete(key); return true; };
storage.wipe = async () => { memoryKV.clear(); return true; };
storage.isAvailable = () => true;

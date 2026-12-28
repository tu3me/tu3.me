// Черновик: вместо core/storage.js. Тот же API (init, get, set, remove, wipe, isAvailable),
// но данные лежат в памяти страницы, IndexedDB не открывается. Тестовый набор есть с первой загрузки.
function storage() { }

// Тема из адреса (?theme=light|dark) попадает в настройки, иначе игра возьмёт тёмную по умолчанию
const themeFromUrl = new URLSearchParams(location.search).get('theme');
// Pictures drawn in the calendar, to try the play button (the triangle under the calendar), which turns the calendar page by page, a page
// at a time, from the first to the last: a page is seven weeks of seven days, so a frame is a square of 7 x 7 days, a day kept
// (nine different words right) a lit pixel and a day missed a dark one, and the pages one after another are the frames of a film.
// Made as the history of a set of its own, which is archived: no screen shows it, but the calendar reads every set, the archived too.
// The film stands on pages 1 to 10 of the calendar (page 0 holds only the first answer of all, a missed word, which fixes where the pages
// start) and the page of today follows it, so the play button runs from the empty page through the ten frames to today. The pages are laid
// out as calendar.js does, for a week that starts on Monday (the default for Russian): with another first day of the week the picture is
// shifted a day. A pixel or two of the last frames may come from the real answers of the last days of the test sets.
const FILM = [
    // six creatures, each a picture of its own, not a film (the eyes, the mouth and the like are the days missed): a cat, an alien of the
    // old arcade games, a ghost, a bear, a rabbit and an octopus
    ['#.....#', '##...##', '#######', '#.###.#', '#######', '.#####.', '..###..'],
    ['..#.#..', '...#...', '.#####.', '##.#.##', '#######', '#.#.#.#', '.#...#.'],
    ['..###..', '.#####.', '##.#.##', '#######', '#######', '#######', '#.#.#.#'],
    ['##...##', '##...##', '#######', '#.###.#', '###.###', '#######', '.#####.'],
    ['.#...#.', '.#...#.', '.#####.', '.#.#.#.', '.#####.', '.##.##.', '..###..'],
    ['..###..', '.#####.', '#.###.#', '#######', '.#.#.#.', '#.#.#.#', '.......'],
    // a heart that beats: small, large, small, large (4 frames)
    ['.......', '..#.#..', '.#####.', '.#####.', '..###..', '...#...', '.......'],
    ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
    ['.......', '..#.#..', '.#####.', '.#####.', '..###..', '...#...', '.......'],
    ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...']
];

function drawnDays() {
    const DAYMS = 86400000;
    const PLAN = 9;
    const PAGE = 7;
    const BEHIND = 4;
    const dayOf = (ts) => Math.floor((ts - new Date(ts).getTimezoneOffset() * 60000) / DAYMS);
    const weekOf = (day) => day - ((((day + 4) % 7) - 1 + 14) % 7);
    // The calendar counts its pages from five weeks before the week of the very first answer (BEHIND, four, in the copy of calendar.js
    // here). The pages are laid out so that the film fills pages 1..N and the page of today is the next one: the first answer of all
    // (a word missed, which lights nothing) is put in the week four weeks into page 0, and the days of the film are counted from page 1
    const anchor = weekOf(dayOf(Date.now())) - (FILM.length + 1) * PAGE * 7;
    const start = anchor + PAGE * 7;
    const atNoon = (day) => day * DAYMS + 12 * 3600000 + new Date(day * DAYMS).getTimezoneOffset() * 60000;
    const words = Array.from({ length: PLAN }, (_, i) => ({ original: 'day ' + (i + 1), translation: 'день ' + (i + 1), srs: true, missed: false, repetitions: [] }));

    words[0].repetitions.push({ timestamp: atNoon(anchor + BEHIND * 7), result: 0, game: 'flashcards' });

    FILM.forEach((frame, f) => frame.forEach((line, row) => [...line].forEach((pixel, col) => {
        if (pixel !== '#') return;
        const at = atNoon(start + f * PAGE * 7 + row * 7 + col);
        words.forEach((word) => word.repetitions.push({ timestamp: at, result: 1, game: 'flashcards' }));
    })));

    const created = atNoon(anchor + BEHIND * 7);

    return { id: '3000', title: 'История дней', originalLang: 'en', translationLang: 'ru', words, archived: true, createdAt: created, changedAt: created };
}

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
        // twelve words on the second stage (only the first element of the bar is lit, so that the signs of the others can all be seen), seven answered a minute ago, which wait, in the upper rows, and under them five with their time come
        const few = buildTestSet();
        few.id = '1005';
        few.title = 'Набор с 5 готовыми';
        few.words = few.words.slice(24, 36).map((w, i) => {
            const ripe = repetitionsForStage(2, now);
            // Moved forward by the whole interval, the last answer comes to a minute ago: the next one is far off
            const waiting = ripe.map((r) => ({ ...r, timestamp: r.timestamp + STAGE_INTERVALS[2] }));
            return { ...w, repetitions: i < 7 ? waiting : ripe };
        });
        const base = Date.now();
        // The set with few ready words stands second, under the one with no progress
        [fresh, few, first, second, far].forEach((set, i, all) => { set.createdAt = base + (all.length - i) * 1000; set.changedAt = set.createdAt; });
        // The old answers of the words of the test sets are spread over years (241 days between two, from the stage-12 words eight years
        // back) and fall on the same days for the words of a box, and a day with nine words right is a lit day in the calendar. The
        // calendar would be a hundred pages long with lit pixels scattered over it that belong to no picture. So each word's older answers
        // are pulled in to ten days apart, with a few days' shift that is different for each word (which breaks the same-day answers up):
        // the history of the longest-learnt word (stage 14, whose last answer is itself 240 days back) is about a year. The last answer of a word, which sets its stage and its time, stays
        [fresh, few, first, second, far].forEach((set) => set.words.forEach((word, i) => {
            const reps = word.repetitions || [];
            const last = reps.length ? reps[reps.length - 1].timestamp : 0;
            reps.forEach((rep, k) => { if (k < reps.length - 1) rep.timestamp = last - (reps.length - 1 - k) * 10 * 86400000 + ((i * 53) % 9) * 86400000; });
        }));
        // The bank of the calendar (the tray): four words taken into it today, the last of them a minute ago. Four standing words, the five
        // places left to nine, and Add. (A word is in the bank from the moment of its `at`; the days since then would strike the last
        // words standing for every day missed, and there are none between that moment and now)
        // Nine words are made ready, and the option 8 of the page says how many of them stand in the bank (from none to all nine; four by
        // default): the first of them, the last of those the one taken last (see __setBankWords, which the page calls when the number is changed)
        const stamp = Date.now();
        const NINE = [['lighthouse', 'маяк'], ['harvest', 'урожай'], ['whisper', 'шёпот'], ['journey', 'путешествие'], ['compass', 'компас'],
            ['meadow', 'луг'], ['ember', 'уголёк'], ['anchor', 'якорь'], ['horizon', 'горизонт']]
            .map(([original, translation], i) => ({ original, translation, at: stamp - (8 - i) * 60000 }));
        const asked = window.__asked && window.__asked.has('8') ? Math.round(Number(window.__asked.get('8'))) : 2;
        const tray = {
            id: 'tray', tray: true, title: 'Tray', originalLang: 'en', translationLang: 'ru',
            words: NINE.slice(0, Math.min(9, Math.max(0, Number.isFinite(asked) ? asked : 2))).map((word) => ({ ...word })),
            createdAt: stamp - 9 * 60000, changedAt: stamp
        };
        window.__setBankWords = (n) => {
            const set = store.allSets().find((one) => one.tray);
            if (set) set.words = NINE.slice(0, Math.min(9, Math.max(0, Math.round(n)))).map((word) => ({ ...word }));
        };
        return [fresh, few, first, second, far, drawnDays(), tray];
    })()],
    // The first screen ("Your language") is for a catalog with no languages saved: the mockup has them, so it opens on the sets
    // The view of the sets (the eye button) as it is set from the start: no translations, no dots of the repetitions
    ['set_views', {
        ...Object.fromEntries(['1000', TEST_SET_ID, '1002', '1004', '1005'].map((id) => [id, { translation: false, missed: false, regular: false, early: false }])),
        // The history of days: no timers, so that no answer of it is an early one, which the calendar leaves out
        3000: { srs: false }
    }],
    ['settings', { isDark: themeFromUrl !== 'light', myLang: 'ru', learnLangs: ['en'], langsAsked: true }],
]);

storage.init = async () => { };
storage.get = async (key) => (memoryKV.has(key) ? structuredClone(memoryKV.get(key)) : undefined);
storage.set = async (key, value) => { memoryKV.set(key, structuredClone(value)); return true; };
storage.remove = async (key) => { memoryKV.delete(key); return true; };
storage.wipe = async () => { memoryKV.clear(); return true; };
storage.isAvailable = () => true;

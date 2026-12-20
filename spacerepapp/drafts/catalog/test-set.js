// Тестовый набор для черновика. Только данные: лежат в памяти страницы (stub/storage.js),
// никуда не пишутся. Набор с id 1001 есть при каждой загрузке.
const TEST_SET_ID = '1001';

// Длинное выражение на каждую коробку: оно первым в своей коробке (коробка 1…14 — по порядку)
const TEST_SET_PHRASES = [
    ['good morning to you', 'доброе утро тебе'],
    ['see you again soon', 'увидимся снова скоро'],
    ['once upon a time', 'жили-были однажды'],
    ['at the very end', 'в самом конце'],
    ['in the middle of', 'посреди чего-то'],
    ['get up early in', 'вставать рано утром'],
    ['a cup of hot tea', 'чашка горячего чая'],
    ['the best day ever', 'лучший день вообще'],
    ['happy birthday', 'с днём рождения'],
    ['make a wish and blow', 'загадать желание и дунуть'],
    ['look after your health', 'беречь своё здоровье'],
    ['bread and butter for', 'хлеб с маслом для'],
    ['rain or shine we go', 'дождь или солнце мы идём'],
    ['by the way thanks', 'кстати, спасибо']
];

// Короткие слова: по три на каждую коробку (слова 1–3 идут в коробку 1, 4–6 в коробку 2 и т. д.)
const TEST_SET_WORDS = [
    ['apple', 'яблоко'], ['house', 'дом'], ['water', 'вода'], ['book', 'книга'], ['sun', 'солнце'],
    ['tree', 'дерево'], ['river', 'река'], ['bread', 'хлеб'], ['cat', 'кошка'], ['door', 'дверь'],
    ['window', 'окно'], ['table', 'стол'], ['chair', 'стул'], ['car', 'машина'], ['road', 'дорога'],
    ['city', 'город'], ['friend', 'друг'], ['school', 'школа'], ['garden', 'сад'], ['flower', 'цветок'],
    ['mountain', 'гора'], ['forest', 'лес'], ['bird', 'птица'], ['fish', 'рыба'], ['horse', 'лошадь'],
    ['milk', 'молоко'], ['coffee', 'кофе'], ['tea', 'чай'], ['morning', 'утро'], ['evening', 'вечер'],
    ['night', 'ночь'], ['winter', 'зима'], ['summer', 'лето'], ['rain', 'дождь'], ['snow', 'снег'],
    ['wind', 'ветер'], ['fire', 'огонь'], ['stone', 'камень'], ['letter', 'письмо'], ['music', 'музыка'],
    ['money', 'деньги'], ['color', 'цвет']
];

// Интервалы стадий (как в core/srs.js по умолчанию): стадия s ждёт INTERVALS[s]
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const STAGE_INTERVALS = [0, 0, 5 * MINUTE_MS, 15 * MINUTE_MS, 45 * MINUTE_MS, 120 * MINUTE_MS, 360 * MINUTE_MS,
    DAY_MS, 3 * DAY_MS, 7 * DAY_MS, 14 * DAY_MS, 30 * DAY_MS, 60 * DAY_MS, 120 * DAY_MS, 240 * DAY_MS];

// Историю ответов строим так, чтобы слово стояло на нужной стадии и было к повтору сейчас:
// стадия n = n-1 верных ответов подряд, каждый на 241 день позже предыдущего (раньше срока не придётся),
// последний — за минуту до срока следующего повтора
function repetitionsForStage(stage, now) {
    if (stage < 2) return [];
    const count = stage - 1;
    const last = now - STAGE_INTERVALS[stage] - MINUTE_MS;
    const reps = [];
    for (let k = 0; k < count; k++) {
        reps.push({ timestamp: last - (count - 1 - k) * 241 * DAY_MS, result: 1, game: 'flashcards' });
    }
    return reps;
}

const ALL_IN_FIRST_BOX = new URLSearchParams(location.search).get('b') === '8';

function buildTestSet() {
    const now = Date.now();
    const words = [];
    for (let box = 1; box <= 14; box++) {
        // В каждой коробке сначала выражение, потом три коротких слова
        const items = [TEST_SET_PHRASES[box - 1], ...TEST_SET_WORDS.slice((box - 1) * 3, box * 3)];
        // Восьмой вариант (?b=8): все слова в первой коробке, стадия 0
        const stage = (box === 1 || ALL_IN_FIRST_BOX) ? 0 : box;
        items.forEach(([original, translation]) => {
            words.push({ original, translation, srs: true, missed: false, repetitions: repetitionsForStage(stage, now) });
        });
    }
    return {
        id: TEST_SET_ID,
        title: 'Тестовый набор',
        originalLang: 'en',
        translationLang: 'ru',
        words,
        createdAt: now,
        changedAt: now
    };
}

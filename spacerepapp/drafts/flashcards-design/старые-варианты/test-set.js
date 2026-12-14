// Тестовый набор для черновика. Только данные: лежат в памяти страницы (stub/storage.js),
// никуда не пишутся. Набор с id 1001 есть при каждой загрузке.
const TEST_SET_ID = '1001';

const TEST_SET_WORDS = [
    ['apple', 'яблоко'], ['house', 'дом'], ['water', 'вода'], ['book', 'книга'], ['sun', 'солнце'],
    ['tree', 'дерево'], ['river', 'река'], ['bread', 'хлеб'], ['cat', 'кошка'], ['door', 'дверь']
];

function buildTestSet() {
    const now = Date.now();
    return {
        id: TEST_SET_ID,
        name: 'Тестовый набор',
        originalLang: 'en',
        translationLang: 'ru',
        words: TEST_SET_WORDS.map(([original, translation]) => ({ original, translation, srs: true, missed: false })),
        createdAt: now,
        changedAt: now
    };
}

// Черновик: localStorage и sessionStorage — в памяти страницы, а не в браузере.
// Код ядра читает их синхронно, поэтому подменяем до первого скрипта: при перезагрузке
// всё сбрасывается, и ничего не остаётся на диске браузера.
(() => {
    class MemoryStorage {
        constructor() { this._m = new Map(); }
        get length() { return this._m.size; }
        key(i) { return [...this._m.keys()][i] ?? null; }
        getItem(k) { k = String(k); return this._m.has(k) ? this._m.get(k) : null; }
        setItem(k, v) { this._m.set(String(k), String(v)); }
        removeItem(k) { this._m.delete(String(k)); }
        clear() { this._m.clear(); }
    }
    for (const name of ['localStorage', 'sessionStorage']) {
        Object.defineProperty(window, name, { value: new MemoryStorage(), configurable: true });
    }
})();

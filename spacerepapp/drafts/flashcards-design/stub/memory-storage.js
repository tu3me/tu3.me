// Черновик: localStorage и sessionStorage — в памяти страницы, а не в браузере.
// Код ядра читает их синхронно, поэтому подменяем до первого скрипта.
//
// Тема хранится в адресе: ?theme=light или ?theme=dark. При перезагрузке страница
// берёт тему из адреса, а при переключении в игре адрес обновляется (replaceState).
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

    const local = new MemoryStorage();

    // Ядро хранит тему ключом 'dark': '1' — тёмная, '0' — светлая (см. base.js)
    const params = new URLSearchParams(location.search);
    if (params.has('theme')) local.setItem('dark', params.get('theme') === 'light' ? '0' : '1');

    const write = MemoryStorage.prototype.setItem.bind(local);
    local.setItem = (k, v) => {
        write(k, v);
        if (k !== 'dark') return;
        const url = new URL(location.href);
        url.searchParams.set('theme', String(v) === '0' ? 'light' : 'dark');
        try { history.replaceState(history.state, '', url); } catch (e) { }
    };

    Object.defineProperty(window, 'localStorage', { value: local, configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: new MemoryStorage(), configurable: true });
})();

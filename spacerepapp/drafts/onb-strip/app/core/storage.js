/**
 * Mock copy: nothing is saved. The app's key-value store held in memory, so
 * that a reload starts the mockups over, and no database appears in the
 * browser -- on tu3.me the mock shares an origin with the app.
 */
function storage() {
    const held = new Map();

    storage.init = async () => { };
    storage.get = async (key) => structuredClone(held.get(key));
    storage.set = async (key, value) => { held.set(key, structuredClone(value)); return true; };
    storage.remove = async (key) => { held.delete(key); return true; };
    storage.wipe = async () => { held.clear(); return true; };
    storage.isAvailable = () => true;
}

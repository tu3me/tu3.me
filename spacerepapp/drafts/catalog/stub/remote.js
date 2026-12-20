// Черновик: вместо core/remote.js. Сервера нет: всё, что ушло бы на сайт, здесь no-op.
// remote.enabled() = false — аналитика и синхронизация сами выключаются и ничего не отправляют.
function remote() { }

remote.live = () => false;
remote.init = async () => { };
remote.enabled = () => false;
remote.meta = () => ({});
remote.update = async () => { };
remote.post = async () => null;
remote.newId = () => 'draft';
remote.normalize = (x) => x;
remote.valid = () => false;
remote.grouped = (x) => x;
remote.platform = () => 'w';
remote.version = () => 'draft';

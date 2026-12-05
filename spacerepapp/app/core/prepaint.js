/*
 * The only script that runs before the first frame: loaded from <head> without
 * defer, so it executes while <body> is still being parsed.
 *
 * Everything here has to be synchronous, which is the whole reason localStorage
 * appears in a project that otherwise keeps everything in IndexedDB. Both values
 * below decide how the page looks, and both are needed before anything is drawn:
 * an async read would paint one way and then repaint, and in the extension that
 * happens on every single navigation.
 *
 * document.body does not exist yet, so everything is done on documentElement.
 */
(function () {
    const root = document.documentElement;

    try {
        // A mirror of settings.isDark in IndexedDB, which stays the source of
        // truth. If the two ever disagree, theme.apply() corrects this one at
        // boot and the page repaints once — cheaper than never being right.
        // Absent means dark: that is what a first run gets, for everyone and
        // regardless of the system preference. Stamped either way, so the
        // stylesheet, the tag below and theme.apply() all agree from frame one.
        const dark = localStorage.getItem('dark');
        root.dataset.theme = dark === '0' ? 'light' : 'dark';

        /*
         * The width the corner was last dragged to -- see resizeGrip in base.js.
         *
         * Here, and not where the dragging is, because body takes its width
         * from this property and the stylesheet is the only thing that paints
         * before the page has been built. Applied a script later, every
         * navigation would open at 410 and jump -- and in the popup the jump is
         * the window.
         *
         * Nothing is stored until the corner is dragged, and the shape of what
         * is stored is checked rather than trusted: a value that is not a
         * number is not a width, and the stylesheet's own default is a
         * perfectly good answer.
         */
        const width = /^\d+$/.exec(localStorage.getItem('app-width') || '');

        // Bare, with no unit on it: the stylesheet divides by it. A length
        // would be the one thing calc() cannot divide by.
        if (width) root.style.setProperty('--app-width', width[0]);

        // The phone's viewport follows: the page asks for 380, the width shown
        // when nothing is stored, and a stored width is what the body is wide
        // instead. Laid out at anything narrower, the body runs past the edge
        // of the screen -- see the viewport tag in the pages. The popup ignores
        // the tag.
        //
        // On iOS no zoom above 1 as well (the owner, 5 December 2026): Safari
        // zooms into a field whose type is under 16px of the screen, and every
        // field here is -- 13px laid out, shown at about 15. A limit on the
        // scale is what stops it, and Safari lets a person pinch past it all
        // the same. The cost: on an iPhone wider than the app, the app stands
        // at its own size in the middle, as on a desktop, rather than filling
        // the screen. Not on Android, where nothing zooms into a field and the
        // limit would take pinching away.
        const viewport = document.querySelector('meta[name="viewport"]');
        const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
            || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        if (viewport) viewport.setAttribute('content', 'width=' + (width ? width[0] : 380) + (ios ? ', maximum-scale=1' : ''));

        // Popup only: on the web the window height is given from outside and
        // there is nothing to reserve.
        //
        // The extension popup takes its height from the document, and the
        // document is built by script after two async reads — so without this
        // the popup collapses to its minimum on every navigation and springs
        // back a moment later. Reserving the height the popup had a moment ago
        // keeps the frame still; bootGame/bootCatalog release it once the real
        // content is laid out.
        if (location.protocol === 'chrome-extension:') {
            // Everything popup-shaped in the stylesheet hangs off this class, and
            // it has to be here rather than in a later script: the height cap it
            // switches on has to hold for the first frame too.
            root.classList.add('in-popup');

            const height = localStorage.getItem('popup-height');
            root.style.setProperty('--boot-height', (height || 480) + 'px');
        }
    } catch (e) {
        // Storage can be switched off entirely. The stylesheet then falls back to
        // prefers-color-scheme and to no reservation, which is merely the old
        // behaviour rather than a broken one.
    }
})();

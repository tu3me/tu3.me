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
         * The width set by Size in the settings -- see appWidth in
         * base.js (the handle in the app's corner until 6 December 2026).
         *
         * Here, and not where Size is, because body takes its width
         * from this property and the stylesheet is the only thing that paints
         * before the page has been built. Applied a script later, every
         * navigation would open at 410 and jump -- and in the popup the jump is
         * the window.
         *
         * Nothing is stored until Size is changed, and the shape of what
         * is stored is checked rather than trusted: a value that is not a
         * number is not a width, and the stylesheet's own default is a
         * perfectly good answer.
         */
        const width = /^\d+$/.exec(localStorage.getItem('app-width') || '');

        /*
         * Never wider than the screen (the owner, 6 December 2026): Size can
         * make the app narrower anywhere and wider only as far as there is
         * room. This is the first frame's half of it -- what is known before
         * the page is laid out; appWidth in base.js keeps it so afterwards,
         * against the window as it is and as it changes.
         *
         * A phone and an iPad lay the page out at the device's width, and the
         * app is fitted inside that by its own zoom. A phone fills its screen
         * unless Size asked for less -- the narrow side of it, so a phone
         * turned on its side shows the same column in the middle rather than
         * one two and a half times the size; an iPad stands at the desktop's
         * width, kept or 380, in the middle. Everywhere else -- a desktop
         * browser, the popup -- the width kept is the width shown, bare, with
         * no unit on it: the stylesheet divides by it, and a length would be
         * the one thing calc() cannot divide by. The popup is held under the
         * 800 Chrome stops it at.
         *
         * Until 6 December 2026 an Android phone was laid out at the width
         * kept and scaled to its screen, which filled the screen whatever the
         * width -- a width changed there changed nothing. Laid out at its own
         * width, as iOS has been since the day before, it can be narrower.
         */
        const ua = navigator.userAgent;
        const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const phone = /iPhone|iPod|Android/.test(ua);
        const kept = width ? Number(width[0]) : null;

        if (phone) {
            root.style.setProperty('--app-width', Math.floor(Math.min(kept || Infinity, screen.width, screen.height)));
        } else if (kept) {
            root.style.setProperty('--app-width', location.protocol === 'chrome-extension:' ? Math.min(kept, 800) : kept);
        }

        // The viewport: the device's width on a phone and an iPad, see above.
        // A desktop browser and the popup ignore the tag; it says 380 for them,
        // the width shown when nothing is kept.
        //
        // On iOS with a cap on the scale as well (the owner, 5 December 2026).
        // Safari zooms into a field whose type is under 16px of the screen, and
        // every field here is -- 13px laid out, shown at about 15. What stops
        // it is a cap, and the cap only holds where the page already stands at
        // it: `width=380, maximum-scale=1` still zoomed a little on an iPhone 11
        // and left the page scrolling sideways, because at 380 the page is
        // shown at some scale other than 1, and the zoom went from there to the
        // cap. Device-width at an initial scale of 1 is the one form shown at
        // exactly 1. Safari still lets a person pinch past the cap. Not on
        // Android, where nothing zooms into a field and the cap would take
        // pinching away.
        const viewport = document.querySelector('meta[name="viewport"]');
        if (viewport) viewport.setAttribute('content', phone || ios
            ? 'width=device-width, initial-scale=1' + (ios ? ', maximum-scale=1' : '')
            : 'width=380');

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

    /*
     * The dots of a game just left, gathered in a heap where its row was
     * (page.gather in game-page.js; the owner, 2 January 2027): drawn at once on
     * the catalog, before its first frame and over everything, so that the
     * game's heap is still there as the catalog comes -- for the ring of the day
     * to take them in (playRing in calendar.js). Read once, a reload has none.
     * On the root and not in the body: the places written down are the
     * screen's, and the body is zoomed. Gone by itself, fading, if nothing has
     * taken it: a catalog that drew no ring, or drew it out of sight.
     */
    try {
        const kept = sessionStorage.getItem('ring-handoff');
        sessionStorage.removeItem('ring-handoff');

        const handoff = kept && JSON.parse(kept);
        const catalog = /(^|\/)(index\.html)?$/.test(location.pathname);

        if (handoff && catalog && Date.now() - handoff.at < 8000 && Array.isArray(handoff.dots)) {
            const heap = document.createElement('div');
            heap.id = 'ring-handoff';
            heap.dataset.run = handoff.run || '';
            heap.style.cssText = 'position: fixed; inset: 0; z-index: 95; pointer-events: none;';

            handoff.dots.forEach(dot => {
                const el = document.createElement('span');
                const paint = dot.hollow ? `border: ${dot.d * 0.3}px solid ${dot.colour};` : `background: ${dot.colour};`;
                el.style.cssText = `position: absolute; left: ${dot.x - dot.d / 2}px; top: ${dot.y - dot.d / 2}px; width: ${dot.d}px; height: ${dot.d}px; box-sizing: border-box; border-radius: 50%; ${paint}`;
                heap.append(el);
            });

            root.append(heap);

            setTimeout(() => {
                if (heap.dataset.taken || !heap.isConnected) return;
                heap.style.transition = 'opacity 0.3s';
                heap.style.opacity = '0';
                setTimeout(() => heap.remove(), 320);
            }, 6000);
        }
    } catch (e) {
        // No session storage, or nothing sensible in it: the catalog draws the ring in as it did
    }
})();

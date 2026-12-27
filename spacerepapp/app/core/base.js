/*
 * Shared shell utilities: the DOM helper, navigation between pages and the
 * light/dark flag. Everything here is needed by the catalog and by every game
 * page alike, and nothing here knows about words or repetitions.
 */

// Appends html to a parent (document.body when called with one argument)
// and returns the created element.
function $(...parent_html) {
    let p = parent_html.length == 2 ? parent_html[0] : document.body;
    p.insertAdjacentHTML('beforeend', '\n' + parent_html.at(-1) + '\n');
    return p.lastElementChild;
}

/**
 * Navigation. Every transition writes before it leaves, because leaving
 * destroys the document together with any transaction still in flight.
 */
function nav() {
    // Every page of the app sits at the root — index.html next to flashcards.html
    // and the rest — so a bare relative path resolves identically from all of
    // them. Only the scripts live in folders, and nothing navigates to a script.

    // The files are always .html. What differs is whether something on the other
    // end will fill the name in: GitHub Pages resolves /flashcards to
    // flashcards.html and / to index.html, so the site gets the tidy address.
    //
    // Everywhere else the full name is required, and that is two cases, not one.
    // The extension serves by exact path. And file:// has no server at all — the
    // folder opened by double-clicking index.html, which is a property worth
    // keeping: it is half the reason this project uses plain scripts instead of
    // modules. Asking "is this the web" rather than "is this the extension" keeps
    // both of them working.
    //
    // Note that a static server which does not resolve extensionless paths would
    // break this — hence devserver.py rather than python -m http.server.
    const onWeb = location.protocol === 'http:' || location.protocol === 'https:';
    const PAGE_EXT = onWeb ? '' : '.html';
    const HOME = onWeb ? './' : 'index.html';

    // In the extension the popup always reopens at action.default_popup, so the
    // entry point is moved along with the player. Scoped to the browser session
    // on purpose — after a restart the catalog is the right place to land, and
    // the "Continue" banner is there to pick the session back up.
    nav.setEntryPoint = (page) => {
        if (globalThis.chrome && chrome.action && chrome.action.setPopup) {
            chrome.action.setPopup({ popup: page });
        }
    };

    nav.home = async () => {
        nav.setEntryPoint('index.html');
        await store.save();
        location.href = HOME;
    };

    // Only the identifier travels in the URL. The words themselves are read back
    // from the store by the game, so recordRepetition() still resolves the live
    // word inside its own set. The page is the game's id -- see registry.js.
    nav.game = async (game, setId, allowEarly) => {
        await store.save();
        const early = allowEarly ? '&early=1' : '';
        location.href = `${game.id}${PAGE_EXT}?set=${encodeURIComponent(setId)}${early}`;
    };

    // Picking an unfinished session back up, as opposed to starting a fresh one
    // on the same set. Only this way in does the game restore its saved state.
    nav.resume = async (game, setId) => {
        await store.save();
        location.href = `${game.id}${PAGE_EXT}?set=${encodeURIComponent(setId)}&resume=1`;
    };
}
nav();

/**
 * The light/dark flag: one boolean for the whole app plus the ground it paints.
 * The palettes themselves stay inside the catalog and inside each game.
 */
/*
 * One record holds every setting, so every write to it starts by reading it.
 *
 * Two settings saved independently would each write their own idea of what the
 * record contains, and the second one to be changed would drop the first. Rare
 * enough — a person changing a setting — that the extra read costs nothing worth
 * measuring.
 */
/*
 * And the writes go one after another, through one queue: a read and a write
 * of the record are two steps apart, and two writes in flight at once had the
 * later one put back what the earlier one had changed. After an answer in the
 * catalog the strip, the hunt for a hidden game and the catalog itself each
 * write a key, and the hunt's sign was put back to where it had been before
 * (27 December 2026).
 */
let settingsWriting = Promise.resolve();

// Several keys changed in one read and one write, in the same queue -- sync's languages
function updateSettings(change) {
    const write = async () => {
        const saved = (await storage.get('settings')) || {};
        change(saved);
        return storage.set('settings', saved);
    };

    settingsWriting = settingsWriting.then(write, write);

    return settingsWriting;
}

function saveSetting(key, value) {
    return updateSettings(saved => { saved[key] = value; });
}

function theme() {
    let isDark = false;

    theme.isDark = () => isDark;

    // The attribute is what the stylesheet keys off. The localStorage copy exists
    // only so prepaint.js can read it synchronously on the next page — IndexedDB
    // remains the source of truth, and refreshing the mirror here is what keeps a
    // stale cache from surviving more than one frame.
    theme.apply = (value) => {
        isDark = !!value;

        const root = document.documentElement;
        root.dataset.theme = isDark ? 'dark' : 'light';

        try {
            const mirror = isDark ? '1' : '0';
            if (localStorage.getItem('dark') !== mirror) localStorage.setItem('dark', mirror);
        } catch (e) { }
    };

    theme.set = (value) => {
        theme.apply(value);
        return saveSetting('isDark', isDark);
    };
}
theme();

/**
 * Keeps the extension popup from collapsing on every navigation.
 *
 * The popup takes its height from the document, and the document is built by
 * script after two async reads. prepaint.js reserves the height the popup had a
 * moment ago; this releases the reservation once the content is really laid out,
 * and remembers whatever height the popup settles at for next time.
 */
function popupHeight() {
    const inPopup = location.protocol === 'chrome-extension:';
    let timer = null;

    // innerHeight, not scrollHeight: it is the popup's actual height, already
    // capped by Chrome at 600. Storing the content height instead would reserve
    // a tall catalog's 768.3px on a short game page and leave dead space below it.
    function remember() {
        clearTimeout(timer);
        timer = setTimeout(() => {
            try { localStorage.setItem('popup-height', window.innerHeight); } catch (e) { }
        }, 200);
    }

    // Two frames: the first lets the just-appended content into the layout, the
    // second measures a settled page rather than one mid-reflow.
    popupHeight.release = () => {
        if (!inPopup) return;
        requestAnimationFrame(() => requestAnimationFrame(() => {
            document.documentElement.style.setProperty('--boot-height', '0px');
            remember();
        }));
    };

    // In the popup a window resize *is* Chrome resizing the popup, so this
    // measures exactly the thing being stored — including the changes that happen
    // mid-session, such as a quiz question with more options than the last.
    if (inPopup) window.addEventListener('resize', remember);
}
popupHeight();

/**
 * The width the app is shown at: Size in the settings, a minus, a plus and a
 * reset (the owner, 6 December 2026). Until then a handle in the app's
 * top-left corner was dragged sideways, and a card of the onboarding pointed
 * at it; both went for a control found where the other settings are. A slider
 * stood there for an hour first, and was taken back: the buttons make one
 * exact step a press, a per cent of the default width.
 *
 * Never wider than the screen, on every device (the owner, the same day):
 * narrower anywhere, wider only as far as there is room. A phone fills its
 * screen until Size asks for less, so there the plus has nothing to add until
 * the minus has been pressed. The room is the window on the web, the screen's
 * narrow side on a phone -- see prepaint.js -- and in the popup the 800 Chrome
 * stops it at: the popup's own window follows the app, so it is no measure of
 * how wide the app may be, and asking it would close the loop CLAUDE.md warns
 * about.
 *
 * Width and nothing else. Height is the one measurement the app has always
 * been able to work out for itself -- it is as tall as what is in it, and in
 * the popup Chrome caps that at 600 anyway.
 *
 * The width outlives the page. The popup is rebuilt from scratch on every
 * navigation, and a width that went with it would last until the first game
 * was opened -- so the number goes to localStorage and comes back out in
 * prepaint.js, before <body> is parsed, as the custom property the body takes
 * its width from. Re-applying it from here instead would put a frame of the
 * old width at the top of every navigation, which in a popup is the window
 * itself jumping. What is done here is keeping it inside the room once the
 * page is laid out and whenever the window changes.
 *
 * It is not a layout: the app is the same 350px drawing at every width, shown
 * larger or smaller (see --app-scale in app.css).
 */
const appWidth = (() => {
    // Read back by prepaint.js, which is the only other place that knows it,
    // and by track.js, which sends it with each visit.
    const KEY = 'app-width';

    // The stylesheet's own default (see app.css), for no width kept, and the
    // narrowest Size goes: 80% of it.
    const DEFAULT = 380;
    const LEAST = 304;

    const root = document.documentElement;
    const popup = location.protocol === 'chrome-extension:';
    const phone = /iPhone|iPod|Android/.test(navigator.userAgent);

    let saveTimer = null;

    // The width asked for, or null for none: the screen's width on a phone,
    // 380 everywhere else.
    let wanted = null;

    try {
        const kept = /^\d+$/.exec(localStorage.getItem(KEY) || '');
        if (kept) wanted = Number(kept[0]);
    } catch (e) { }

    // As wide as the app may be without leaving the screen.
    function room() {
        if (popup) return Math.min(800, screen.availWidth || 800);

        const inside = root.clientWidth || Infinity;

        return phone ? Math.min(screen.width, screen.height, inside) : inside;
    }

    function current() {
        const asked = wanted === null ? (phone ? Infinity : DEFAULT) : wanted;

        return Math.floor(Math.min(asked, room()));
    }

    function apply() {
        const shown = current();

        if (shown === DEFAULT && !phone) root.style.removeProperty('--app-width');
        else root.style.setProperty('--app-width', shown);
    }

    // Written behind a pause: presses come quickly one after another, and only
    // the last of them is a width anybody chose. Nothing is kept for the
    // default, so that a phone goes on filling whatever screen it has.
    function keep() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            try {
                if (wanted === null) localStorage.removeItem(KEY);
                else localStorage.setItem(KEY, wanted);
            } catch (e) { }
        }, 200);
    }

    // A per cent of the default width, up or down from what is shown. Up to
    // the room and no further, which on a phone is the screen it fills: a
    // width that reaches the room there is no longer a width asked for, and
    // nor is the default anywhere else.
    function step(by) {
        const next = Math.round(DEFAULT * (Math.round(current() / DEFAULT * 100) + by) / 100);
        const most = room();
        const width = Math.min(most, Math.max(LEAST, next));

        wanted = phone ? (next >= most ? null : width) : (width === DEFAULT ? null : width);
        apply();
        keep();
    }

    function reset() {
        wanted = null;
        apply();
        keep();
    }

    const canShrink = () => current() > LEAST;
    const canGrow = () => current() < Math.floor(room());

    // Laid out at last, and then whenever the window changes: a window made
    // narrower than the app takes the app in with it. Not in the popup, whose
    // window is the app's own size and follows it.
    if (!popup) {
        document.addEventListener('DOMContentLoaded', apply);
        window.addEventListener('resize', apply);
    }

    return { current, step, reset, canShrink, canGrow, DEFAULT };
})();

/**
 * The browser's own right-click menu, off.
 *
 * This is an app and not a page. What the menu offers — Back, Reload, View
 * source, Save as, Translate — is either meaningless here or a way out of the
 * app by accident, and in the popup it opens a list taller than the window it
 * is opened in, over the thing that was right-clicked.
 *
 * Anything editable keeps it, and that is not a nicety. A set of words gets
 * into this app by being pasted into the new-set form, and on a phone the only
 * way to paste is the menu a long press raises: a long press fires contextmenu
 * like a right click does, so refusing it there would leave the box with no way
 * to fill it and no keyboard shortcut to fall back on.
 *
 * The test is what the element is rather than where it sits, so nothing in
 * core has to know which screen grew a text box.
 */
/**
 * The hand that shows someone where to press.
 *
 * Yellow, and the same yellow in both themes. A colour that changes with the
 * theme is two colours — the rule the game colours are kept by (core/icons.js) —
 * and this one's whole job is to be the brightest thing on a screen nobody has
 * learned yet. The dark outline is what makes that work on the light theme,
 * where a flat yellow on a white card is 1.9 against it and would read as a
 * smudge rather than a hand.
 *
 * It hangs inside the thing it points at rather than being placed against it.
 * A floating element would have to be positioned in the screen's pixels while
 * the app is laid out in its own — see appScale — and moved again every time
 * the handle resizes the app or the list under it grows. A child moves with its
 * parent for nothing.
 *
 * Nothing about it takes a press. It overhangs the button it is pointing at,
 * and a press that landed on the hint instead of the button would be a hint
 * that blocked the very thing it was asking for.
 */
// The hand, drawn once, and now the only thing made of it. There was a second —
// a fist holding up a card with a question on it, which offered to explain the
// colours on the shelf — and it went when the question moved into a card of the
// catalog's own; see onboarding.js. The name stays all the same: a path this long
// reads as a name and not as an argument.
const HAND_PATH = 'M11 21.5a6 6 0 0 1-6-6v-2.1a1.6 1.6 0 0 1 3.2 0v1.1V5.4a1.8 1.8 0 0 1 3.6 0v5.8a1.5 1.5 0 0 1 3 0v.7a1.5 1.5 0 0 1 3 0v.8a1.5 1.5 0 0 1 3 0v2.8a6 6 0 0 1-6 6z';

function pointingHand() {
    const HAND = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" style="display: block;">
        <path d="${HAND_PATH}" fill="#eab308" stroke="#7c4a03" stroke-width="1.1" stroke-linejoin="round" />
    </svg>`;

    let shown = null;

    function place(el) {
        if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
        return el;
    }

    /*
     * Two ways to hang it, and the second exists because of what the first asks
     * of the target.
     *
     * By default the hand goes inside the thing it points at, which is the cheap
     * one: a child moves with its parent through every redraw and every drag of
     * the size handle, and nothing has to be measured. It needs a target big
     * enough to have a hand standing in it and willing not to clip what hangs
     * out — a button on a card is both.
     *
     * `into` is for targets that are neither. A letter box on the snake's word
     * bar is twelve pixels wide inside a bar of fixed height, so a hand put in
     * one is a hand mostly cut off. Given somewhere else to live, the hand is
     * placed over the target instead — measured in the layout's own pixels
     * rather than the screen's, see appRect, because that is what a left and a
     * top are read as from inside the app's zoom.
     *
     * Standing in the target it sits 25 of its 52 below it, which puts the
     * fingernail on the last line of the page: the catalog's last card is the
     * last thing there is. Placed over one it overlaps by six — what is under it
     * there is a board, not the end of the world.
     *
     * The press it is asking for is what takes it down either way, and the hand
     * arranges that itself on the target: whoever puts a hand up is spared
     * knowing how it comes down, and nothing else on the screen can answer for
     * it — a hint dismissed by an unrelated tap is a hint gone before it was
     * understood.
     */
    pointingHand.at = (target, opts) => {
        pointingHand.clear();
        if (!target) return null;

        const size = (opts && opts.size) || 52;
        const host = opts && opts.into;

        if (host) {
            place(host);

            const a = appRect(target);
            const h = appRect(host);

            shown = $(host, `<span class="pointing-hand" style="position: absolute; left: ${a.left - h.left + a.width / 2}px; top: ${a.bottom - h.top}px; margin: -6px 0 0 -${size / 2}px; pointer-events: none; z-index: 5;">${HAND(size)}</span>`);
        } else {
            place(target);

            shown = $(target, `<span class="pointing-hand" style="position: absolute; left: 50%; top: 100%; margin: -27.1px 0 0 -${size / 2}px; pointer-events: none; z-index: 5;">${HAND(size)}</span>`);
        }
        target.addEventListener('pointerdown', pointingHand.clear, { once: true });

        return shown;
    };

    pointingHand.clear = () => {
        if (shown) shown.remove();
        shown = null;
    };
}
pointingHand();

function noContextMenu() {
    document.addEventListener('contextmenu', (event) => {
        const el = event.target;

        if (el instanceof Element
            && el.closest('input, textarea, [contenteditable]:not([contenteditable="false"])')) {
            return;
        }

        event.preventDefault();
    });
}
noContextMenu();

/**
 * How large the app is being shown against how large it is drawn, and the
 * usual thing done with that number.
 *
 * The app is one 350px-wide drawing shown at whatever size the handle was
 * dragged to, and the way that is done is a zoom on body — see app.css. Inside
 * that zoom a style is written in the layout's pixels, while
 * getBoundingClientRect, the viewport's own size and a pointer's clientX all
 * speak the screen's. At the size the app is drawn at the two are the same and
 * the difference cannot be seen, which is the whole danger of it: the few
 * places that measure the screen and then write a length back into the page
 * are right until somebody drags the handle, and then they are wrong by
 * exactly the scale.
 *
 * appRect is that conversion for the usual case — where is this element, in
 * the units something inside the page can be positioned with.
 */
function appScale() {
    const drawn = document.body.clientWidth;

    return drawn ? document.body.getBoundingClientRect().width / drawn : 1;
}

function appRect(el) {
    const box = el.getBoundingClientRect();
    const scale = appScale();

    return {
        left: box.left / scale, right: box.right / scale,
        top: box.top / scale, bottom: box.bottom / scale,
        width: box.width / scale, height: box.height / scale
    };
}

// How far the panel is from the button it hangs under, and how close it may
// come to the edge of the screen before it stops following.
const ANCHOR_GAP = 6.8;
const SCREEN_EDGE = 10.2;

/*
 * Hangs the panel under the button that opened it, right edges together.
 *
 * Right rather than left because the button is the last thing in the header:
 * lined up by its left edge the panel would hang off the screen. Clamped all
 * the same — the header is laid out by the browser, and a measurement is
 * worth less than the check that it landed somewhere visible.
 *
 * The height it is allowed is whatever is left below it, so a panel that
 * outgrows the screen scrolls inside itself instead of running off the
 * bottom. Read off the viewport, which is safe to read and unsafe to decide:
 * a fixed element takes no part in how wide the popup ends up, so measuring
 * it here closes no loop — see app.css on why no CSS rule may.
 *
 * Returns where the button is, in the panel's own coordinates, for the
 * transform to grow from.
 */
function hangUnder(panel, anchor) {
    // Both in the layout's pixels rather than the screen's: the panel is
    // positioned from inside the app's zoom, and a rect and the viewport
    // are measured outside it. See appScale.
    const a = appRect(anchor);
    const room = document.documentElement.clientHeight / appScale();

    const left = Math.max(SCREEN_EDGE, a.right - panel.offsetWidth);
    const top = a.bottom + ANCHOR_GAP;

    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.maxHeight = `${Math.max(120, room - top - SCREEN_EDGE)}px`;

    return `${a.left + a.width / 2 - left}px ${a.top + a.height / 2 - top}px`;
}

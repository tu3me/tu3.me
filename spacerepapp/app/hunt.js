/**
 * The hidden games of a set, and the hunt for them: the owner's model of 27
 * December 2026 (drafts/catalog/MOTIVATION.md). The look and the ways of the
 * sign are the catalog's mockup at its default options (drafts/catalog/,
 * hunt.js and the page), written anew here: the mockup had no brief to be
 * cheap, and drew a sign of every kind into every set to try them.
 *
 * Every game of a set starts hidden -- a dashed outline in a colour, with a
 * sign in it -- and the set opens them anew, one after another, in a fixed
 * order (the owner): Quiz, Wordcraft, Flashcards, Snake, Word search. Until
 * the first is open, the set's words are repeated in the catalog's own card.
 *
 * A game's sign comes out when the set's bar lights an element of its own: the
 * second for the first game, the fourth, sixth, eighth and tenth for the
 * others. In the very first set, for the very first game, it comes out sooner
 * too: once any hidden game has been pressed and the set has any progress --
 * the press is what makes the player wonder, a part of the onboarding.
 *
 * Out, the sign hides behind the set's words, in the third row or the lowest
 * there is, and looks out from behind its card now and then, now and then
 * moving to the next card of the row. Each time its card is pressed it runs up
 * a row, and from the first into the bar, where it stands on the element after
 * the ones lit -- on one already lit if all are, which opens it at once. When
 * its element lights, the sign beats in its colour; pressed, it is the
 * achievement: a plate with the sign, then the sign flies into the hidden game
 * that wears it, and the outline crumbles off the game's own tile.
 *
 * What is open is the set's: a record of the catalog's own in the set's
 * journal of achievements, `{ opened: 'quiz', at }` under `catalog` (see
 * store.achieve), which travels with the set and lives as long as it. Where
 * the sign is in its hunt is the device's (settings.hunt) and nothing else's:
 * lost, the hunt starts again from its row on that device, which costs a few
 * presses.
 */
function hunt() {
    const ORDER = ['quiz', 'wordcraft', 'flashcards', 'snake', 'search'];
    const MARKS = [2, 4, 6, 8, 10];

    // The signs a hidden game may wear, and the colours, dealt to a set by its id -- the same set the same way on every
    // device and at every draw (the mockup dealt them at random on every load)
    const KINDS = ['fire', 'heart', 'gift', 'star', 'lock', 'bolt', 'crown', 'trophy', 'gem', 'key'];
    const PALETTE = ['#ef6f5a', '#d9a520', '#9b72d4', '#4a90d9', '#2f9e6e', '#e86aa6', '#17a5b8', '#f08a24', '#7a8cf0', '#8bbf2f', '#d95b8c', '#3fb8a0'];

    // The row it first hides in, counted from nought: the third (the owner)
    const FIRST_ROW = 2;
    const SIZE = 19;

    // The elements of the bar a sign may stand on: the thirteenth is the plate of the percent (the catalog's mockup)
    const BAR = 12;

    const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches;

    // What the catalog lends: the drawing of a sign, a dot of the bar made a sign where it stands, and what follows a game
    // opened (settings are written with base.js's saveSetting, the device's own record)
    let drawSign = () => '';
    let signStep = () => {};
    let signInk = () => '#94a3b8';
    let opened = () => {};

    // Where each set's sign is: { game, row, card } while it hides (a row of the words, from the top, and the card it is
    // behind, by its place among them), { game, dot } once it is in the bar. And whether a hidden game was ever pressed
    // on this device -- see released
    let state = {};
    let pressedOnce = false;

    const persist = () => saveSetting('hunt', state);

    // The card each set's sign hides behind on this screen, by set id: chosen anew when the words are drawn
    const hidingIn = new Map();

    const hashOf = (text) => [...String(text)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7) >>> 0;
    const dealt = new Map();

    function looksOf(set) {
        if (dealt.has(set.id)) return dealt.get(set.id);

        let seed = hashOf(set.id) || 1;
        const next = () => {
            seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
            return seed / 4294967296;
        };
        const deal = (list) => {
            const out = list.slice();
            for (let i = out.length - 1; i > 0; i--) {
                const k = Math.floor(next() * (i + 1));
                [out[i], out[k]] = [out[k], out[i]];
            }
            return out;
        };
        const kinds = deal(KINDS);
        const colours = deal(PALETTE);
        const looks = Object.fromEntries(ORDER.map((game, i) => [game, { kind: kinds[i], colour: colours[i] }]));

        dealt.set(set.id, looks);
        return looks;
    }

    const openedIn = (set) => new Set(((set.achievements && set.achievements.catalog) || []).map(entry => entry.opened).filter(Boolean));

    // The next game the set opens, or null when it has them all
    const nextOf = (set) => {
        const open = openedIn(set);
        return ORDER.find(game => !open.has(game)) || null;
    };

    // Whether the sign of the set's next game is out
    function released(set, lit) {
        const game = nextOf(set);
        if (!game) return false;

        const k = ORDER.indexOf(game);
        if (lit >= MARKS[k]) return true;

        const first = k === 0 && store.sets().every(one => openedIn(one).size === 0);
        return first && pressedOnce && lit >= 1;
    }

    // The sign's state for a set, made when it comes out and dropped when its game is opened or it has no game to go to
    function stateOf(set, lit) {
        const game = nextOf(set);
        let mine = state[set.id];

        if (mine && mine.game !== game) {
            delete state[set.id];
            mine = null;
            persist();
        }

        if (!mine && game && released(set, lit)) {
            mine = state[set.id] = { game: game, row: FIRST_ROW };
            persist();
        }

        return mine || null;
    }

    /* ------------------------------------------------------------------ *
     *  The words: the sign behind them
     * ------------------------------------------------------------------ */

    const shown = (el) => !!el && el.style.display !== 'none' && el.offsetParent !== null;

    // The rows of the words as laid out: each a list of its cards, top first
    function rowsOf(box) {
        const rows = [];
        [...box.querySelectorAll('.word-bubble-card')].filter(shown).forEach(card => {
            const last = rows[rows.length - 1];
            if (last && Math.abs(last[0].offsetTop - card.offsetTop) < 4) last.push(card);
            else rows.push([card]);
        });
        return rows;
    }

    /*
     * The little window just outside one edge of the card, where the sign is
     * seen when it looks out: everything of it inside the card is cut off by
     * the window, so it is never seen through the card, and no card has to be
     * lifted for it (the mockup lifted the card above the rest for each look).
     * Over the neighbours while it looks: it is to be seen.
     */
    const SIDES = {
        top: { turn: 0, hid: [0, SIZE + 1], out: (d) => [0, d] },
        bottom: { turn: 180, hid: [0, -SIZE - 1], out: (d) => [0, -d] },
        left: { turn: -42, hid: [SIZE + 1, 0], out: (d) => [d, 0] },
        right: { turn: 42, hid: [-SIZE - 1, 0], out: (d) => [-d, 0] }
    };
    const shift = ([x, y], turn) => `translate(${x}px, ${y}px) rotate(${turn}deg)`;

    function stand(peeker, card, side) {
        const flat = side === 'top' || side === 'bottom';
        const wide = flat ? SIZE + 6 : SIZE + 1;
        const high = flat ? SIZE + 1 : SIZE + 2;
        const along = card.offsetLeft + card.offsetWidth * (0.28 + Math.random() * 0.44) - wide / 2;
        const middle = card.offsetTop + (card.offsetHeight - high) / 2;

        peeker.style.left = `${Math.round(flat ? along : side === 'left' ? card.offsetLeft - wide + 1 : card.offsetLeft + card.offsetWidth - 1)}px`;
        peeker.style.top = `${Math.round(!flat ? middle : side === 'top' ? card.offsetTop - high + 1 : card.offsetTop + card.offsetHeight - 1)}px`;
        peeker.style.width = `${wide}px`;
        peeker.style.height = `${high}px`;
        peeker.firstChild.style.transform = shift(SIDES[side].hid, SIDES[side].turn);

        // Which card of the set it is behind, by its place among them: to look at, there is no other way to tell
        peeker.dataset.card = String([...card.parentElement.querySelectorAll('.word-bubble-card')].indexOf(card));
    }

    // One look out from behind the card, from a side at random, a little further or less, and back; now and then with
    // one short wag of the head
    function peep(peeker, card, side) {
        const names = Object.keys(SIDES);
        side = side || names[Math.floor(Math.random() * names.length)];
        stand(peeker, card, side);

        const long = 600 + Math.random() * 900;
        const far = SIDES[side].out(2 + Math.random() * 5);
        const hid = SIDES[side].hid;
        const turn = SIDES[side].turn;
        const rise = Math.min(0.4, (150 + Math.random() * 400) / long);
        const fall = Math.min(0.4, (150 + Math.random() * 400) / long);
        const wag = [];

        if (Math.random() < 0.2) {
            const lean = (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 6);
            const half = Math.min(0.5 - Math.max(rise, fall), (130 + Math.random() * 60) / long);
            [[-half, 0], [-half / 2, lean], [half / 2, -lean * 0.6], [half, 0]].forEach(([at, by]) => wag.push({ transform: shift(far, turn + by), offset: 0.5 + at }));
        }

        peeker.style.zIndex = '30';
        peeker.firstChild.getAnimations().forEach(old => old.cancel());
        peeker.firstChild.animate([
            { transform: shift(hid, turn) },
            { transform: shift(far, turn), offset: rise },
            ...wag,
            { transform: shift(far, turn), offset: 1 - fall },
            { transform: shift(hid, turn) }
        ], { duration: long, easing: 'ease-in-out' }).finished.then(() => { peeker.style.zIndex = ''; }, () => {});
    }

    // The sign's outline, in the colour of the card it is on, so that it stands out on the words of any colour
    const OUTLINE = ['0.5px 0', '-0.5px 0', '0 0.5px', '0 -0.5px'].map(at => `drop-shadow(${at} 0 var(--sign-line, #000))`).join(' ');

    const signHtml = (look) => `<span style="display: block; width: ${SIZE}px; height: ${SIZE}px; filter: ${OUTLINE};">${drawSign(look.kind, SIZE, look.colour, 1)}</span>`;

    // The sign behind a card of the words: its little window put there, and its looks out started. `fresh` -- it has just
    // run here: it looks out at once, so that it is seen where it went, except in the top row of the words, where it
    // lies low (popping up over that card straight away it seemed not to have hidden at all)
    function place(set, box, at, fresh) {
        const mine = state[set.id];
        const host = box.closest('.set-card');
        let peeker = box.querySelector(':scope > .hunt-peek');

        if (!peeker) {
            peeker = document.createElement('span');
            peeker.className = 'hunt-peek';
            peeker.innerHTML = signHtml(looksOf(set)[mine.game]);
            peeker.style.setProperty('--sign-line', getComputedStyle(host).backgroundColor);
            box.style.position = 'relative';
            box.append(peeker);
        }

        const index = [...box.querySelectorAll('.word-bubble-card')].indexOf(at);
        if (mine.card !== index) {
            mine.card = index;
            persist();
        }

        hidingIn.set(set.id, at);
        stand(peeker, at, 'top');

        const top = rowsOf(box)[0] || [];
        if (fresh && MOTION && !top.includes(at)) {
            peep(peeker, at, 'top');
            later(peeker, set, 2500 + Math.random() * 3000);
        } else {
            later(peeker, set, fresh ? 4000 : 600 + Math.random() * 6000);
        }
    }

    // When anything was last pressed: the sign keeps still for a while after it, and while a card of a word is open
    let pressed = 0;
    document.addEventListener('pointerdown', () => { pressed = performance.now(); }, true);
    const busy = () => !!document.querySelector('.word-card-overlay, .achieve-veil');

    function later(peeker, set, wait) {
        clearTimeout(peeker.__timer);
        peeker.__timer = setTimeout(() => {
            if (!peeker.isConnected) return;

            const card = hidingIn.get(set.id);
            if (!card || !card.isConnected || busy() || document.hidden) {
                later(peeker, set, 2000 + Math.random() * 3000);
                return;
            }

            // Now and then, left to itself, it moves to the next card of its row instead of looking out
            if (performance.now() - pressed > 4000 && Math.random() < 0.3) {
                const row = rowsOf(peeker.parentElement).find(list => list.includes(card)) || [];
                const here = row.indexOf(card);
                const beside = [row[here - 1], row[here + 1]].filter(Boolean);
                if (beside.length) {
                    const to = beside[Math.floor(Math.random() * beside.length)];
                    const mine = state[set.id];
                    hidingIn.set(set.id, to);
                    if (mine) {
                        mine.card = [...peeker.parentElement.querySelectorAll('.word-bubble-card')].indexOf(to);
                        persist();
                    }
                    peep(peeker, to, to.offsetLeft > card.offsetLeft ? 'left' : 'right');
                    later(peeker, set, 3500 + Math.random() * 7000);
                    return;
                }
            }

            peep(peeker, card);
            later(peeker, set, 3500 + Math.random() * 7000);
        }, wait);
    }

    /*
     * After a set is drawn: its sign, if it is out and in hiding, goes behind
     * the card of its row it was behind (any card of the row the first time),
     * and starts looking out from there.
     */
    function mount(card, set, lit) {
        const mine = stateOf(set, lit);
        const box = card.querySelector('.set-words-bubbles');

        if (!box) return;
        box.querySelectorAll(':scope > .hunt-peek, :scope > .hunt-run').forEach(el => el.remove());
        if (!mine || !(mine.row >= 0)) {
            hidingIn.delete(set.id);
            return;
        }

        // Laid out once the words have folded to their rows: the next frame
        requestAnimationFrame(() => {
            if (!box.isConnected) return;

            const rows = rowsOf(box);
            if (!rows.length) return;

            const row = rows[Math.min(mine.row, rows.length - 1)];
            const kept = box.querySelectorAll('.word-bubble-card')[mine.card];
            place(set, box, kept && row.includes(kept) ? kept : row[Math.floor(Math.random() * row.length)], false);
        });
    }

    /*
     * A card of the words opened: if the set's sign was behind it, it has been
     * found (after the catalog's mockup). Bared, it takes fright -- now and
     * then, and never quite the same way -- and dashes off: under the nearest
     * card of the row above, which bobs as it gets in, or from the first row
     * into the bar, onto the element after the ones lit, or onto the last one
     * of them, lit, if all are. On its way to the bar it shrinks and loses its
     * colour, and is the sign of the bar from then on. All of it while the card
     * comes out, which is slower for it (see flipOut in catalog.js): the page
     * is dimmed only as the card arrives. Hands back whether it was found.
     */
    function pressedWord(set, bubble, lit) {
        const mine = state[set.id];
        const at = hidingIn.get(set.id);

        if (!mine || !(mine.row >= 0) || !at || !at.isConnected || (bubble && at !== bubble && !at.contains(bubble))) return false;

        const box = at.parentElement;
        const rows = rowsOf(box);
        const row = rows.findIndex(list => list.includes(at));
        const peeker = box.querySelector(':scope > .hunt-peek');
        const look = looksOf(set)[mine.game];

        if (peeker) {
            clearTimeout(peeker.__timer);
            peeker.remove();
        }
        hidingIn.delete(set.id);

        // Seen behind the card as it goes, somewhere along it
        const runner = document.createElement('span');
        const x0 = at.offsetLeft + at.offsetWidth * (0.3 + Math.random() * 0.4) - SIZE / 2;
        const y0 = at.offsetTop + (at.offsetHeight - SIZE) / 2;
        runner.className = 'hunt-run';
        runner.innerHTML = signHtml(look);
        runner.style.cssText = `position: absolute; left: 0; top: 0; z-index: -100000; pointer-events: none; translate: ${x0}px ${y0}px;`;
        runner.style.setProperty('--sign-line', getComputedStyle(box.closest('.set-card')).backgroundColor);
        box.append(runner);

        if (row > 0) {
            const middle = (el) => el.offsetLeft + el.offsetWidth / 2;
            const to = rows[row - 1].slice().sort((a, b) => Math.abs(middle(a) - middle(at)) - Math.abs(middle(b) - middle(at)))[0];

            mine.row = row - 1;
            persist();
            dash(set, box, runner, [x0, y0], to);
        } else {
            delete mine.row;
            delete mine.card;
            mine.dot = Math.min(lit + 1, BAR);
            persist();
            toBar(set, box.closest('.set-card'), runner, look, mine.dot, lit);
        }

        return true;
    }

    /*
     * Caught out: never quite the same way, and often with hardly any fright.
     * It may be off at once (the most often), or give one start, or freeze for
     * a moment and stare, or twitch, or -- now and then -- have the whole of it:
     * a crouch, a jump with a stretch and a shake from side to side. While this
     * lasts it lies over the cards (its own has gone up out of the words), so
     * that nothing of the jump is cut. Hands back how long it lasts.
     */
    const DIP = 70;

    function fright(runner) {
        const icon = runner.firstElementChild;
        const pose = (x, y, turn, wide, tall) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${wide}, ${tall})`;
        const dice = Math.random();
        const kind = dice < 0.3 ? 'none' : dice < 0.5 ? 'start' : dice < 0.65 ? 'stare' : dice < 0.85 ? 'twitch' : 'shake';
        const long = { none: 0, start: 100 + Math.random() * 50, stare: 140 + Math.random() * 110, twitch: 170 + Math.random() * 60, shake: 300 }[kind];
        const jump = 6 + Math.random() * 7;
        const way = Math.random() < 0.5 ? 1 : -1;
        const lean = 9 + Math.random() * 8;

        // Each: the moments of it as [x, y, turn, wide, tall, when]
        const moves = {
            none: [],
            start: [[0, -jump * 0.6, lean * 0.5 * way, 0.85, 1.45, 0.55]],
            stare: [[0, -3, 0, 1.3, 1.3, 0.2], [0, -3, 0, 1.3, 1.3, 0.8]],
            twitch: [[0, 4, 0, 1.35, 0.65, 0.16], [0, -jump * 0.7, 0, 0.88, 1.4, 0.42], [-2 * way, -jump * 0.45, -lean * 0.6 * way, 1.15, 1.15, 0.68], [0, 2, 0, 1.3, 0.75, 0.9]],
            shake: [[0, 4, 0, 1.35, 0.65, 0.16], [0, -jump, 0, 0.85, 1.55, 0.4], [-3 * way, 4 - jump, -lean * way, 1.25, 1.25, 0.58], [3 * way, 5 - jump, lean * way, 1.2, 1.2, 0.74], [0, 2, 0, 1.3, 0.75, 0.9]]
        }[kind];

        setTimeout(() => {
            runner.style.zIndex = '40';
            if (!long) return;

            icon.animate([
                { transform: pose(0, 0, 0, 1, 1) },
                ...moves.map(([x, y, turn, wide, tall, offset]) => ({ transform: pose(x, y, turn, wide, tall), offset })),
                { transform: pose(0, 0, 0, 1, 1) }
            ], { duration: long, easing: 'linear' });

            // No squeak from one that does not stop to be frightened
            sfx.note(kind === 'start' ? 30 : 60, 900, kind === 'start' ? 1900 : 1650, kind === 'shake' ? 0.11 : 0.07, 0.055, 'sine');
        }, DIP * 0.6);

        return long;
    }

    // Three puffs left where it started from, drifting back and fading. `host` is what they are put in, `fixed` for one
    // over the page
    function dust(host, x, y, ux, uy, fixed) {
        for (let i = 0; i < 3; i++) {
            const puff = document.createElement('span');
            const size = 4 + i * 1.5;
            const side = (i - 1) * 7;
            puff.style.cssText = `position: ${fixed ? 'fixed' : 'absolute'}; left: ${x + SIZE / 2 - size / 2 - uy * side}px; top: ${y + SIZE / 2 - size / 2 + ux * side}px; width: ${size}px; height: ${size}px; border-radius: 50%; background: rgba(226, 232, 240, 0.85); z-index: ${fixed ? 91 : 40}; pointer-events: none;`;
            host.append(puff);
            puff.animate([
                { transform: 'translate(0, 0) scale(0.5)', opacity: 0.9 },
                { transform: `translate(${-ux * (14 + i * 5)}px, ${-uy * (14 + i * 5)}px) scale(1.5)`, opacity: 0 }
            ], { duration: 320 + i * 60, easing: 'ease-out', fill: 'forwards' });
            setTimeout(() => puff.remove(), 520 + i * 60);
        }
    }

    /*
     * The dash of a caught mouse, under a card of the row above: it draws back
     * for an instant (some do not), then is off all at once, faster and
     * faster, stretched along its way and jinking once on it, dust kicked up
     * where it was, and it is gone under the card without slowing down. The
     * card is knocked as the sign gets in under it, not before: a quick bob.
     * On its way it is over the cards after the one it makes for and under
     * that one.
     */
    const WIND = 80;
    const RUN = 360;

    function dash(set, box, runner, [x0, y0], to) {
        const x1 = to.offsetLeft + to.offsetWidth * (0.3 + Math.random() * 0.4) - SIZE / 2;
        const y1 = to.offsetTop + (to.offsetHeight - SIZE) / 2;
        const settle = () => {
            runner.remove();
            if (!box.isConnected || !to.isConnected || !state[set.id] || !(state[set.id].row >= 0)) return;
            sfx.bubble(6);
            place(set, box, to, true);
        };

        if (!MOTION) {
            settle();
            return;
        }

        const startled = fright(runner);

        setTimeout(() => {
            const wind = Math.random() < 0.4 ? 1 : WIND;
            const run = RUN * (0.7 + Math.random() * 0.3);
            const icon = runner.firstElementChild;
            const length = Math.hypot(x1 - x0, y1 - y0) || 1;
            const ux = (x1 - x0) / length;
            const uy = (y1 - y0) / length;
            const angle = Math.atan2(uy, ux) * 180 / Math.PI;
            const way = ux >= 0 ? 1 : -1;

            // Stretched (or squeezed) along its way, the drawing itself staying upright
            const shape = (long, wide, lean) => `rotate(${angle}deg) scale(${long}, ${wide}) rotate(${-angle}deg) rotate(${lean}deg)`;
            const spot = (x, y) => `${x}px ${y}px`;

            // To one side of its way and back, once
            const jink = (part, by) => spot(x0 + (x1 - x0) * part - uy * by, y0 + (y1 - y0) * part + ux * by);
            const back = spot(x0 - ux * 5, y0 - uy * 5);

            sfx.bubble(10);
            sfx.bubble(14, 70);
            runner.style.zIndex = '-100000';
            icon.animate([{ transform: shape(1, 1, 0) }, { transform: shape(0.7, 1.3, -14 * way) }], { duration: wind, easing: 'ease-out', fill: 'forwards' });
            runner.animate([{ translate: spot(x0, y0) }, { translate: back }], { duration: wind, easing: 'ease-out', fill: 'forwards' });

            setTimeout(() => {
                runner.style.zIndex = String((parseInt(to.style.zIndex, 10) || 0) - 1);
                sfx.note(0, 500, 1900, 0.13, 0.05, 'triangle');
                dust(box, x0, y0, ux, uy, false);

                setTimeout(() => {
                    to.animate([{ translate: '0 0' }, { translate: '0 -5px', offset: 0.35 }, { translate: '0 2px', offset: 0.7 }, { translate: '0 0' }], { duration: 200, easing: 'ease-out' });
                }, run * 0.85);

                icon.animate([
                    { transform: shape(0.7, 1.3, -14 * way) },
                    { transform: shape(1.7, 0.6, 16 * way), offset: 0.25 },
                    { transform: shape(1.5, 0.7, -10 * way), offset: 0.45 },
                    // Its own shape again well before it is under the card: stretched to the end, it stuck out over the
                    // card's top, bent out of shape, and looked to be peeping out deformed
                    { transform: shape(1, 1, 0), offset: 0.75 },
                    { transform: shape(1, 1, 0) }
                ], { duration: run, easing: 'linear', fill: 'forwards' });
                runner.animate([
                    { translate: back },
                    { translate: jink(0.18, 6), offset: 0.38 },
                    { translate: jink(0.5, -5), offset: 0.66 },
                    { translate: spot(x1, y1) }
                ], { duration: run, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' });

                // By a timer rather than the animation's end, which a page out of sight never reaches
                setTimeout(settle, run + 20);
            }, wind);
        }, DIP * 0.6 + startled);
    }

    /*
     * Into the bar: off at once from where it was bared, over the page and
     * under the card coming out, up to its element, shrinking to the size of
     * the bar's signs and losing its colour on the way; the element is given
     * the sign where it stands, without the set drawn anew, and bobs with it.
     */
    const TO_BAR = 280;

    function toBar(set, card, runner, look, dot, lit) {
        const step = card.querySelectorAll('.set-progress-step')[dot - 1];
        const sign = { dot, kind: look.kind, colour: look.colour, reached: lit >= dot, game: state[set.id].game };
        const land = () => {
            if (!step || !step.isConnected) return;
            signStep(step, sign);
            reach(set, sign);
            bind(set, step, sign);
            if (MOTION) step.animate([{ transform: 'scale(1)' }, { transform: 'scale(2.2)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 600, easing: 'ease-out' });
        };

        if (!MOTION || !step) {
            runner.remove();
            land();
            return;
        }

        const startled = fright(runner);

        setTimeout(() => {
            const scale = appScale();
            const from = runner.getBoundingClientRect();
            const to = step.getBoundingClientRect();
            const x0 = from.left / scale;
            const y0 = from.top / scale;
            const x1 = (to.left + to.width / 2) / scale - SIZE / 2;
            const y1 = (to.top + to.height / 2) / scale - SIZE / 2;
            const length = Math.hypot(x1 - x0, y1 - y0) || 1;
            const side = x1 >= x0 ? 1 : -1;
            const pose = (x, y, turn, k) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${k})`;

            // A layer over the page, under the card coming out, in the page's own units
            const layer = document.createElement('span');
            layer.style.cssText = `position: fixed; left: 0; top: 0; width: ${Math.ceil(innerWidth / scale)}px; height: ${Math.ceil(innerHeight / scale)}px; z-index: 90; pointer-events: none;`;
            layer.innerHTML = `<span style="position: absolute; left: 0; top: 0; display: grid; --sign-line: ${runner.style.getPropertyValue('--sign-line')};">${signHtml(look).replace('display: block;', 'display: block; grid-area: 1 / 1;')}<span style="grid-area: 1 / 1; opacity: 0;">${drawSign(look.kind, SIZE, signInk(), 1)}</span></span>`;
            runner.remove();
            document.body.append(layer);

            const flyer = layer.firstElementChild;
            const [coloured, grey] = flyer.children;

            dust(document.body, x0, y0, (x1 - x0) / length, (y1 - y0) / length, true);
            coloured.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: TO_BAR, fill: 'forwards' });
            grey.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: TO_BAR, fill: 'forwards' });
            flyer.animate([{ transform: pose(x0, y0, 0, 1) }, { transform: pose(x1, y1, 10 * side, 11 / SIZE) }],
                { duration: TO_BAR, easing: 'cubic-bezier(0.45, 0.05, 0.85, 0.6)', fill: 'forwards' });

            setTimeout(() => {
                layer.remove();
                land();
            }, TO_BAR + 20);
        }, DIP * 0.6 + startled);
    }

    /* ------------------------------------------------------------------ *
     *  The bar: the sign on its element
     * ------------------------------------------------------------------ */

    // The sign that stands in the set's bar, if any: on which element, how it looks, and whether its element is lit
    function barSign(set, lit) {
        const mine = stateOf(set, lit);
        if (!mine || !mine.dot) return null;

        const look = looksOf(set)[mine.game];
        return { dot: mine.dot, kind: look.kind, colour: look.colour, reached: lit >= mine.dot, game: mine.game };
    }

    // After the bar is drawn: the sign whose element has lit sounds, once in this page's life, and is to be pressed
    const sounded = new Set();

    function reach(set, sign) {
        const key = `${set.id}:${sign.game}`;
        if (!sign.reached || sounded.has(key)) return;

        sounded.add(key);
        sfx.note(250, 660, 990, 0.25, 0.07, 'sine');
        sfx.note(360, 990, 1320, 0.35, 0.06, 'sine');
    }

    function bind(set, step, sign) {
        const svg = step.querySelector('svg');
        if (!svg || !sign.reached) return;

        svg.addEventListener('click', (event) => {
            event.stopPropagation();
            claim(set, svg, sign);
        });
    }

    function mountBar(card, set, lit) {
        const sign = barSign(set, lit);
        if (!sign) return;

        const step = card.querySelectorAll('.set-progress-step')[sign.dot - 1];
        if (!step) return;

        reach(set, sign);
        bind(set, step, sign);
    }

    // A wave run along the bar by a press: the sign of the set, in hiding, hears it and looks out at once
    function curious(card, set) {
        const peeker = card.querySelector('.set-words-bubbles > .hunt-peek');
        const at = hidingIn.get(set.id);
        if (!peeker || !at || !at.isConnected || busy() || !MOTION) return;

        peep(peeker, at);
        later(peeker, set, 3500 + Math.random() * 7000);
    }

    /* ------------------------------------------------------------------ *
     *  The hidden tile
     * ------------------------------------------------------------------ */

    /*
     * A press on a hidden game: the sign in the outline melts into the murk,
     * the words surface out of it -- "Hidden game", "Find it!" by turns --
     * stay a moment and sink back, and the sign comes out of the murk again,
     * as the answer in a magic ball. A bell of the game's own pitch rings as
     * the words come. It is also what lets the very first sign out early (see
     * released): once the words have sunk back, the catalog is drawn again for
     * it, if the set has the progress that sign needs -- drawn at once, it took
     * the words away before they were read.
     */
    const MELT = 600;
    const SURFACE = 1000;
    const STAY = 1800;
    const hinted = new Map();

    function pressHidden(set, game, tile, lit) {
        const icon = tile.querySelector('.hidden-icon');
        const words = tile.querySelector('.hidden-words');
        if (!icon || !words) return;

        const n = hinted.get(set.id + game) || 0;
        hinted.set(set.id + game, n + 1);
        words.textContent = tr(n % 2 ? 'hiddenHint2' : 'hiddenHint1');

        const pitch = { flashcards: 523.25, quiz: 587.33, wordcraft: 659.25, snake: 783.99, search: 880 }[game] || 659.25;
        const f = pitch * (n % 2 ? 1 : 1.5);
        sfx.note(0, f * 1.2, f * 0.6, 0.45, 0.035, 'sine');
        sfx.note(560, f, f, 0.8, 0.05, 'sine');
        sfx.note(700, f * 1.5, f * 1.5, 0.7, 0.03, 'sine');

        const murk = (offset) => ({ opacity: 0, filter: 'blur(7px)', offset });
        const clear = (offset) => ({ opacity: 1, filter: 'blur(0px)', offset });
        const all = MELT + SURFACE + STAY + SURFACE + MELT;
        const words_ = MELT + SURFACE + STAY + SURFACE;
        [icon, words].forEach(el => el.getAnimations().forEach(a => a.cancel()));

        // Without motion the words are simply there for a while, and the sign gone meanwhile
        if (!MOTION) {
            icon.animate([{ opacity: 0 }, { opacity: 0 }], { duration: words_ });
            words.animate([{ opacity: 1 }, { opacity: 1 }], { duration: words_ });
        } else {
            icon.animate([clear(0), murk(MELT / all), murk((all - MELT) / all), clear(1)], { duration: all, easing: 'ease-in-out' });
            words.animate([murk(0), murk(MELT / words_), clear((MELT + SURFACE) / words_), clear((MELT + SURFACE + STAY) / words_), murk(1)], { duration: words_, easing: 'ease-in-out' });
        }

        if (!pressedOnce) {
            pressedOnce = true;
            saveSetting('huntPressed', true);
            if (lit >= 1 && released(set, lit)) setTimeout(() => opened(), MOTION ? all + 100 : 0);
        }
    }

    /* ------------------------------------------------------------------ *
     *  The achievement, and the game it opens
     * ------------------------------------------------------------------ */

    /*
     * The sign out of the bar onto a plate in the middle of the screen, with
     * its words, little lights floating up round it and the sound of an
     * achievement; a press anywhere, and the plate goes, the sign flies into the
     * hidden game that wears it, and the outline of the game crumbles off its
     * tile. Over the page, in the body, so the catalog drawing the sets anew
     * cannot take it away.
     */
    function claim(set, svg, sign) {
        if (document.querySelector('.achieve-veil')) return;

        sfx.achieve();

        const dark = document.documentElement.dataset.theme !== 'light';
        const colour = sign.colour;
        const scale = appScale();
        const veil = document.createElement('div');
        veil.className = 'achieve-veil';
        veil.style.cssText = `position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; background: ${dark ? 'rgba(3, 14, 21, 0.6)' : 'rgba(21, 48, 64, 0.34)'}; cursor: pointer;`;
        veil.innerHTML = `<div class="achieve-plate" role="dialog" aria-modal="true" aria-label="${tr('achievement')}" style="box-sizing: border-box; width: 270px; max-width: calc(100% - 40px); display: flex; flex-direction: column; align-items: center; gap: 18px; padding: 30px 22px 28px; border-radius: 28px; background: ${dark ? 'linear-gradient(165deg, #17445f, #0f2b3c 65%)' : 'linear-gradient(165deg, #fffdf8, #f3ece0 70%)'}; border: 2px solid ${colour}; box-shadow: 0 0 0 5px ${colour}33, 0 0 60px ${colour}55, 0 26px 60px rgba(0, 0, 0, 0.5);">
                <span style="position: relative; width: 190px; height: 150px; display: grid; place-items: center;">
                    <span class="achieve-sky" style="position: absolute; inset: 0; pointer-events: none;"></span>
                    <span class="achieve-sign" style="position: relative; display: block; width: 84px; height: 84px; filter: drop-shadow(0 0 12px ${colour}aa);">${drawSign(sign.kind, 84, colour, 1)}</span>
                </span>
                <p style="margin: 0; font-size: 23px; font-weight: 900; line-height: 1.15; letter-spacing: -0.02em; text-align: center; text-wrap: balance; color: ${dark ? '#fff' : '#0f2b3c'};">${tr('achievement')}</p>
            </div>`;
        document.body.append(veil);

        const plate = veil.querySelector('.achieve-plate');
        const big = veil.querySelector('.achieve-sign');
        const start = svg.getBoundingClientRect();
        const end = plate.getBoundingClientRect();

        if (MOTION) {
            veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
            plate.animate([
                { transform: `translate(${(start.left + start.width / 2 - end.left - end.width / 2) / scale}px, ${(start.top + start.height / 2 - end.top - end.height / 2) / scale}px) scale(${Math.max(0.05, start.width / end.width)})`, opacity: 0 },
                { opacity: 1, offset: 0.2 },
                { transform: 'scale(1.06)', offset: 0.78 },
                { transform: 'none', opacity: 1 }
            ], { duration: 640, easing: 'cubic-bezier(0.3, 1, 0.5, 1)' });
            big.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.14 }, { transform: 'scale(1)', offset: 0.28 }, { transform: 'scale(1.15)', offset: 0.42 }, { transform: 'scale(1)', offset: 0.7 }, { transform: 'scale(1)' }],
                { duration: 1500, delay: 650, iterations: Infinity, easing: 'ease-in-out' });

            // Round it little lights float up slowly, over and over: dots and small four-pointed stars
            const sky = veil.querySelector('.achieve-sky');
            const lights = [colour, '#ffffff', '#ffd23f', colour, '#ffffff'];
            const star = (size, fill) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="display: block;"><path d="M12 1c.8 6.2 3.6 9.6 11 11-7.4 1.4-10.2 4.8-11 11-.8-6.2-3.6-9.6-11-11C8.4 10.6 11.2 7.2 12 1z" fill="${fill}"/></svg>`;
            for (let i = 0; i < 26; i++) {
                const one = document.createElement('span');
                const pointed = i % 3 === 0;
                const size = pointed ? 10 + Math.random() * 10 : 4 + Math.random() * 4;
                const angle = Math.random() * Math.PI * 2;
                const radius = 38 + Math.random() * 52;
                const tint = lights[i % lights.length];
                one.style.cssText = `position: absolute; left: ${95 + Math.cos(angle) * radius * 1.15 - size / 2}px; top: ${75 + Math.sin(angle) * radius * 0.85 - size / 2}px; width: ${size}px; height: ${size}px; ${pointed ? '' : `border-radius: 50%; background: ${tint}; box-shadow: 0 0 6px ${tint};`} opacity: 0;`;
                if (pointed) one.innerHTML = star(size, tint);
                sky.append(one);
                one.animate([
                    { transform: 'translate(0, 6px) scale(0.3)', opacity: 0 },
                    { opacity: 0.95, offset: 0.35 },
                    { transform: `translate(${(Math.random() - 0.5) * 26}px, ${-(18 + Math.random() * 30)}px) scale(1) rotate(${pointed ? 90 : 0}deg)`, opacity: 0 }
                ], { duration: 2400 + Math.random() * 2000, delay: 500 + Math.random() * 1400, iterations: Infinity, easing: 'ease-in-out' });
            }

            burst(veil, (start.left + start.width / 2) / scale, (start.top + start.height / 2) / scale, [colour, '#ffffff', '#ffd23f', colour], 16, 40, 40);
        }

        let gone = false;
        const leave = async () => {
            if (gone) return;
            gone = true;
            document.removeEventListener('keydown', onKey);

            // The game is open from this press: written first, so that a page shut in the middle of what follows has it
            store.achieve(set.id, 'catalog', 'opened', sign.game);
            delete state[set.id];
            persist();
            store.save();

            const from = big.getBoundingClientRect();
            const tile = document.querySelector(`.set-card[data-set-id="${CSS.escape(String(set.id))}"] .set-hidden-btn[data-game="${sign.game}"] .set-tile`);
            veil.querySelectorAll('.achieve-plate > *').forEach(el => { if (!el.contains(big)) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }); });
            plate.animate([{ backgroundColor: getComputedStyle(plate).backgroundColor }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
            veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, fill: 'forwards' });

            // The sign on its own, out of the plate and into the tile it opens
            if (tile && MOTION) {
                const to = tile.getBoundingClientRect();
                const flyer = document.createElement('span');
                flyer.style.cssText = `position: fixed; left: ${from.left / scale}px; top: ${from.top / scale}px; width: ${from.width / scale}px; height: ${from.height / scale}px; z-index: 80; pointer-events: none;`;
                flyer.innerHTML = drawSign(sign.kind, from.width / scale, colour, 1);
                document.body.append(flyer);
                big.style.visibility = 'hidden';
                const dx = (to.left + to.width / 2 - from.left - from.width / 2) / scale;
                const dy = (to.top + to.height / 2 - from.top - from.height / 2) / scale;
                await flyer.animate([
                    { transform: 'none' },
                    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 60}px) scale(0.7) rotate(-12deg)`, offset: 0.55 },
                    { transform: `translate(${dx}px, ${dy}px) scale(${26 / (from.width / scale)})` }
                ], { duration: 700, easing: 'cubic-bezier(0.45, 0, 0.3, 1)', fill: 'forwards' }).finished.catch(() => {});
                flyer.remove();
                veil.remove();
                crumble(tile, colour);
                await new Promise(resolve => setTimeout(resolve, 420));
            } else {
                veil.remove();
            }

            opened(set.id, sign.game);
        };
        const onKey = (event) => { if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') leave(); };
        document.addEventListener('keydown', onKey);
        veil.addEventListener('click', leave);
    }

    // Bits out of a point, flying apart and going -- the sign leaving the bar
    function burst(host, cx, cy, colours, count, from, by) {
        for (let i = 0; i < count; i++) {
            const bit = document.createElement('span');
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
            const reach = from + Math.random() * by;
            const size = 4 + Math.random() * 4;
            bit.style.cssText = `position: fixed; left: ${cx - size / 2}px; top: ${cy - size / 2}px; width: ${size}px; height: ${size}px; border-radius: ${i % 3 ? '50%' : '1.5px'}; background: ${colours[i % colours.length]}; pointer-events: none;`;
            host.append(bit);
            bit.animate([
                { transform: 'translate(0, 0) scale(1)', opacity: 0 },
                { opacity: 1, offset: 0.15 },
                { transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach}px) rotate(${Math.random() * 360}deg) scale(0.4)`, opacity: 0 }
            ], { duration: 750 + Math.random() * 350, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'backwards' }).finished.then(() => bit.remove(), () => bit.remove());
        }
    }

    /*
     * The outline of a hidden game crumbling off its tile, as the sign lands
     * in it: the dashed edge breaks into its dashes, which fall away turning,
     * the sign in the middle flashes and goes, and the game's own tile is drawn
     * under it when the catalog draws the set again (opened). Pieces of the
     * page's own over the tile, in the body, so that the redraw does not cut
     * them short.
     */
    function crumble(tile, colour) {
        const scale = appScale();
        const r = tile.getBoundingClientRect();
        const box = { x: r.left / scale, y: r.top / scale, w: r.width / scale, h: r.height / scale };
        const host = document.createElement('span');
        host.style.cssText = 'position: fixed; inset: 0; z-index: 80; pointer-events: none;';
        document.body.append(host);

        // Twelve dashes round the edge, each falling its own way
        const DASHES = 12;
        for (let i = 0; i < DASHES; i++) {
            const t = i / DASHES;
            const side = Math.floor(t * 4);
            const along = (t * 4) % 1;
            const x = side === 0 ? box.x + along * box.w : side === 1 ? box.x + box.w : side === 2 ? box.x + (1 - along) * box.w : box.x;
            const y = side === 0 ? box.y : side === 1 ? box.y + along * box.h : side === 2 ? box.y + box.h : box.y + (1 - along) * box.h;
            const flat = side % 2 === 0;
            const piece = document.createElement('span');
            piece.style.cssText = `position: absolute; left: ${x - (flat ? 4 : 1.5)}px; top: ${y - (flat ? 1.5 : 4)}px; width: ${flat ? 8 : 3}px; height: ${flat ? 3 : 8}px; border-radius: 1.5px; background: ${colour};`;
            host.append(piece);
            const out = [x - (box.x + box.w / 2), y - (box.y + box.h / 2)];
            const len = Math.hypot(out[0], out[1]) || 1;
            piece.animate([
                { transform: 'none', opacity: 1 },
                { transform: `translate(${out[0] / len * (14 + Math.random() * 12)}px, ${out[1] / len * 10 - 6}px) rotate(${(Math.random() - 0.5) * 200}deg)`, opacity: 1, offset: 0.35 },
                { transform: `translate(${out[0] / len * (24 + Math.random() * 16)}px, ${30 + Math.random() * 30}px) rotate(${(Math.random() - 0.5) * 520}deg)`, opacity: 0 }
            ], { duration: 820 + Math.random() * 260, easing: 'cubic-bezier(0.3, 0, 0.6, 1)', fill: 'forwards' });
        }

        // A flash where the sign landed, and the crack of it
        const flash = document.createElement('span');
        flash.style.cssText = `position: absolute; left: ${box.x + box.w / 2 - 30}px; top: ${box.y + box.h / 2 - 30}px; width: 60px; height: 60px; border-radius: 50%; background: radial-gradient(circle, #ffffff 0%, ${colour}aa 35%, transparent 70%);`;
        host.append(flash);
        flash.animate([{ transform: 'scale(0.2)', opacity: 1 }, { transform: 'scale(1.6)', opacity: 0 }], { duration: 520, easing: 'ease-out', fill: 'forwards' });
        burst(host, box.x + box.w / 2, box.y + box.h / 2, [colour, '#ffffff', '#ffd23f'], 14, 26, 30);

        [0, 50, 110].forEach((at, k) => sfx.pop(at, 0.12 - k * 0.025, 0.06));
        sfx.note(160, 1046.5, 1046.5, 0.5, 0.05, 'triangle');
        sfx.note(260, 1568, 1568, 0.6, 0.035, 'sine');

        tile.style.transition = 'opacity 0.2s';
        tile.style.opacity = '0';
        setTimeout(() => host.remove(), 1300);
    }

    /*
     * The game's own tile, just opened, comes up out of where the outline was:
     * the catalog calls this once it has drawn the set with it.
     */
    function arrive(tile) {
        if (!tile || !MOTION) return;
        tile.animate([{ transform: 'scale(0.5)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)' }], { duration: 520, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)' });
    }

    hunt.ORDER = ORDER;
    hunt.use = (lend) => {
        drawSign = lend.drawSign || drawSign;
        signStep = lend.signStep || signStep;
        signInk = lend.signInk || signInk;
        opened = lend.opened || opened;
    };
    hunt.setSaved = (settings) => {
        state = (settings && settings.hunt && typeof settings.hunt === 'object') ? settings.hunt : {};
        pressedOnce = !!(settings && settings.huntPressed);
    };
    hunt.hidden = (set, game) => ORDER.includes(game) && !openedIn(set).has(game);
    hunt.look = (set, game) => looksOf(set)[game];
    hunt.mount = mount;
    hunt.mountBar = mountBar;
    hunt.curious = curious;
    hunt.barSign = barSign;
    hunt.pressedWord = pressedWord;
    hunt.pressHidden = pressHidden;
    hunt.arrive = arrive;
}
hunt();

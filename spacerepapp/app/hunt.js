/**
 * The hidden games of a set, and the hunt for them: the owner's model of 27
 * December 2026 (drafts/catalog/MOTIVATION.md) as the owner changed it on 1
 * January 2027. The look and the ways of the sign are the catalog's mockup at
 * its default options (drafts/catalog/, hunt.js and the page -- its option 18
 * for the chase), written anew here: the mockup had no brief to be cheap, and
 * drew a sign of every kind into every set to try them.
 *
 * Every game of a set starts hidden -- a dashed outline in a colour, with a
 * sign in it -- and the set opens them one after another. The set where a
 * game was opened first of all opens them in the order of the row (the
 * owner): Quiz, Wordcraft, Flashcards, Snake, Word search; every other set in
 * an order of its own, dealt by its id, the same on every device. A set of
 * fewer than LEAST words opens none: it shows empty cards for the rest (see
 * the words in catalog.js). The cards of the words ask nothing (the mockup's
 * 18): a word is repeated in a game, and so a set has nothing to repeat its
 * words with until its first game is found.
 *
 * The first game's sign comes out once FIRST_AFTER of the set's cards have
 * been opened. Every next one is a gift of the calendar, some days after the
 * game before it was opened (calendar.js): pressed on its day, the sign jumps
 * out of the calendar into its set, the page scrolled to it on the way
 * (fromCalendar). Until 1 January 2027 the signs came out as the set's bar lit
 * its elements and ran up into the bar to be taken there, and a game waited on
 * the intervals of the repetitions: the owner took it off the bar so that
 * nothing holds a player up.
 *
 * Out, the sign hides behind one of the set's words and looks out from behind
 * its card now and then, now and then moving house to the card beside it; a
 * wave run along the bar by a press brings it out towards the press. Each
 * time its card is opened it runs like a mouse from a cat to a card next to it
 * -- beside it, above or below -- the new and the due words first, and of
 * those the ones not opened yet. Each run in a row is slower than the one
 * before, and a tired sign weaves as it goes; a card opened elsewhere, or REST
 * left in peace, and it has its breath back. Opened under its card after RUNS
 * runs, it has no run left: it pants, totters and keels over where its card
 * lay, and the card coming back slaps down on it and turns over with the sign
 * on its face. Pressed, that is the achievement: a plate with the sign, then
 * the sign flies into the hidden game that wears it, and the outline crumbles
 * off the game's own tile.
 *
 * What is open is the set's: a record of the catalog's own in the set's
 * journal of achievements, `{ opened: 'quiz', at }` under `catalog` (see
 * store.achieve), which travels with the set and lives as long as it. Where
 * the sign is in its hunt, and how many cards were opened before it came out,
 * is the device's (settings.hunt) and nothing else's: lost, the hunt starts
 * again on that device, which costs a few presses.
 */
function hunt() {
    const ORDER = ['quiz', 'wordcraft', 'flashcards', 'snake', 'search'];

    // The words a set needs before any of its games can open (the owner, 1 January 2027)
    const LEAST = 10;

    // The cards of a set opened before the sign of its first game comes out (the owner)
    const FIRST_AFTER = 2;

    /*
     * The chase (the mockup's 18): the runs a sign has in it, how much slower
     * each run in a row is than the first, how long it rests before it is
     * fresh again, and how long it takes to be down once it can run no more --
     * the card of the word waits that long before it comes out over the spot.
     */
    const RUNS = 5;
    const TIRE = 0.6;
    const REST = 10000;
    const FALL = 2450;

    // The signs a hidden game may wear, and the colours, dealt to a set by its id -- the same set the same way on every
    // device and at every draw (the mockup dealt them at random on every load). The gift left them on 1 January 2027, as
    // in the mockup (the owner, 31 December 2026): a gift is what the calendar gives, and a game must not be told by it
    const KINDS = ['fire', 'heart', 'star', 'lock', 'bolt', 'crown', 'trophy', 'gem', 'key'];
    const PALETTE = ['#ef6f5a', '#d9a520', '#9b72d4', '#4a90d9', '#2f9e6e', '#e86aa6', '#17a5b8', '#f08a24', '#7a8cf0', '#8bbf2f', '#d95b8c', '#3fb8a0'];

    const SIZE = 19;

    const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches;

    // What the catalog lends: the drawing of a sign, and what follows a game opened (settings are written with base.js's
    // saveSetting, the device's own record)
    let drawSign = () => '';
    let opened = () => {};

    // Each set's hunt on this device, by set id: `peeks`, the cards opened before its first game's sign came out; and
    // while a sign is out, `game`, whose it is, and where it is -- `card`, the card it hides behind (by its place among
    // the words), `stranded`, the card whose spot it was left out on (`tired`, down there for good), or `face`, the card
    // that turned over with it on its face
    let state = {};

    const persist = () => saveSetting('hunt', state);

    // The card each set's sign hides behind on this screen, by set id: chosen anew when the words are drawn
    const hidingIn = new Map();

    // The runs each sign has made in a row, and when it made the last, by set id -- for the life of the page
    const runs = new Map();
    const ranAt = new Map();

    // The cards opened in this page's life, `set id:place`: the sign runs to the others first
    const seen = new Set();

    const hashOf = (text) => [...String(text)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7) >>> 0;

    // A list shuffled by a seed: the same seed, the same order
    function dealBy(seed, list) {
        let at = seed || 1;
        const next = () => {
            at = (Math.imul(at, 1103515245) + 12345) >>> 0;
            return at / 4294967296;
        };
        const out = list.slice();
        for (let i = out.length - 1; i > 0; i--) {
            const k = Math.floor(next() * (i + 1));
            [out[i], out[k]] = [out[k], out[i]];
        }
        return out;
    }

    const dealt = new Map();

    function looksOf(set) {
        if (dealt.has(set.id)) return dealt.get(set.id);

        const kinds = dealBy(hashOf(set.id), KINDS);
        const colours = dealBy(hashOf(set.id) ^ 0x5bd1e995, PALETTE);
        const looks = Object.fromEntries(ORDER.map((game, i) => [game, { kind: kinds[i], colour: colours[i] }]));

        dealt.set(set.id, looks);
        return looks;
    }

    // The games the set has opened, the first opening of each, in the order they were opened
    function openingsOf(set) {
        const first = new Map();
        ((set.achievements && set.achievements.catalog) || []).forEach(entry => {
            if (!ORDER.includes(entry.opened) || !Number.isFinite(entry.at)) return;
            if (!first.has(entry.opened) || entry.at < first.get(entry.opened)) first.set(entry.opened, entry.at);
        });
        return [...first].map(([game, at]) => ({ game, at })).sort((a, b) => a.at - b.at);
    }

    const openedIn = (set) => new Set(openingsOf(set).map(entry => entry.game));
    const enough = (set) => (set.words || []).length >= LEAST;

    /*
     * The set of the first game ever opened, the deleted sets too: it opens its
     * games in the order of the row, and every other set in one dealt by its
     * id (the owner). Before any game is open, every set is that one.
     */
    function firstSet() {
        let first = null;
        store.allSets().forEach(set => {
            if (set.tray || set.traybank) return;
            const at = openingsOf(set).reduce((least, entry) => Math.min(least, entry.at), Infinity);
            if (at < Infinity && (!first || at < first.at)) first = { id: set.id, at };
        });
        return first && first.id;
    }

    const orderOf = (set) => {
        const first = firstSet();
        return first === null || first === set.id ? ORDER : dealBy(hashOf('order' + set.id), ORDER);
    };

    // The next game the set opens, or null when it has them all
    const nextGame = (set) => {
        const open = openedIn(set);
        return orderOf(set).find(game => !open.has(game)) || null;
    };

    const FIELDS = ['game', 'card', 'stranded', 'tired', 'face'];

    // The sets whose sign has just come out, to be drawn looking out at once (see mount and back)
    const justOut = new Set();

    /*
     * The sign of the set, if it is out: what state says, made good against
     * the set as it is now -- its game opened meanwhile on another device takes
     * it back in, and the set's first sign comes out once enough cards were
     * opened. (From 1 January 2027 for a day the calendar and the ring were
     * signs to be found as well; the owner had them back on the card of the day
     * the same evening.)
     */
    function stateOf(set) {
        const mine = state[set.id];
        if (!mine) return null;

        const game = nextGame(set);
        if (mine.game && mine.game !== game) {
            FIELDS.forEach(key => delete mine[key]);
            persist();
        }
        if (!game || !enough(set)) return null;

        if (!mine.game && !openedIn(set).size && (mine.peeks || 0) >= FIRST_AFTER) {
            mine.game = game;
            justOut.add(set.id);
            persist();
        }

        return mine.game ? mine : null;
    }

    // A sign that has run and not rested since lies low: it neither looks out nor moves house of its own accord (the
    // mockup's 18)
    const winded = (set) => runs.has(set.id) && performance.now() - ranAt.get(set.id) < REST;

    const boxOf = (set) => document.querySelector(`.set-card[data-set-id="${CSS.escape(String(set.id))}"] .set-words-bubbles`);
    // The cards of the words, the ones folded out of sight in a long set too (shown tells them apart): a card's place
    // among them is its word's place in the set
    const cardsIn = (box) => [...box.querySelectorAll('.word-bubble-card')];
    const placeOf = (card) => cardsIn(card.parentElement).indexOf(card);

    /* ------------------------------------------------------------------ *
     *  The words: the sign behind them
     * ------------------------------------------------------------------ */

    const shown = (el) => !!el && el.style.display !== 'none' && el.offsetParent !== null;

    // The rows of the words as laid out: each a list of its cards, top first
    function rowsOf(box) {
        const rows = [];
        cardsIn(box).filter(shown).forEach(card => {
            const last = rows[rows.length - 1];
            if (last && Math.abs(last[0].offsetTop - card.offsetTop) < 4) last.push(card);
            else rows.push([card]);
        });
        return rows;
    }

    const middleOf = (el) => el.offsetLeft + el.offsetWidth / 2;
    const nearest = (cards, x) => cards.slice().sort((a, b) => Math.abs(middleOf(a) - x) - Math.abs(middleOf(b) - x))[0];

    // The cards next to one: on either side in its row, and the ones over and under it in the rows above and below (the
    // nearest where none stands over it)
    function neighboursOf(box, card) {
        const rows = rowsOf(box);
        const r = rows.findIndex(row => row.includes(card));
        if (r < 0) return [];

        const own = rows[r];
        const k = own.indexOf(card);
        const near = [own[k - 1], own[k + 1]].filter(Boolean);

        [r - 1, r + 1].filter(n => n >= 0 && n < rows.length).forEach(n => {
            const line = rows[n];
            const over = line.filter(el => el.offsetLeft < card.offsetLeft + card.offsetWidth && el.offsetLeft + el.offsetWidth > card.offsetLeft);
            near.push(...(over.length ? over : [nearest(line, middleOf(card))]));
        });

        return near;
    }

    /*
     * Where the sign would rather be (the mockup's 18): a new word first, then
     * one due, then one whose time has not come; and of each, one not opened in
     * this page's life before one that was. One of the likeliest, at random.
     */
    function rankOf(set, card) {
        const place = placeOf(card);
        const word = (set.words || [])[place];
        const progress = word && spacedRepetitions.getWordProgress(word);
        const stage = !progress ? 1 : !progress.stage ? 0 : progress.nextRepetition === null || Date.now() >= progress.nextRepetition ? 1 : 2;

        return stage + (seen.has(`${set.id}:${place}`) ? 3 : 0);
    }

    function choose(set, cards) {
        if (!cards.length) return null;

        const ranks = cards.map(card => rankOf(set, card));
        const least = Math.min(...ranks);
        const best = cards.filter((_, i) => ranks[i] === least);

        return best[Math.floor(Math.random() * best.length)];
    }

    /*
     * The little window at one edge of the card, where the sign is seen when
     * it looks out: whatever of it would stand outside the window is cut off.
     * While it looks out, its card is lifted over the other cards and the sign
     * put just under it, as the catalog's mockup does: the card's own edge stays
     * over the sign, which is wholly under its card, its outline too, and the
     * sign over the cards round it, to be seen. Until 27 December 2026 the sign
     * lay over its own card as well, the window a pixel into it, and the card's
     * edge seemed to run on under the sign (the owner). At rest it is under them
     * all, and out of its window.
     *
     * The top corners are for a look towards a wave run along the bar by a
     * press beyond the card's side -- see curious.
     */
    const TALL = SIZE + 1;
    const SIDES = {
        top: { turn: 0, hid: [0, TALL], out: (d) => [0, d] },
        bottom: { turn: 180, hid: [0, -TALL], out: (d) => [0, -d] },
        left: { turn: -42, hid: [TALL, 0], out: (d) => [d, 0] },
        right: { turn: 42, hid: [-TALL, 0], out: (d) => [-d, 0] },
        cornerRight: { turn: 45, hid: [-TALL, TALL], out: (d) => [-d * 0.7, d * 0.7] },
        cornerLeft: { turn: -45, hid: [TALL, TALL], out: (d) => [d * 0.7, d * 0.7] }
    };
    const LOOKS = ['top', 'bottom', 'left', 'right'];
    const shift = ([x, y], turn) => `translate(${x}px, ${y}px) rotate(${turn}deg)`;

    // `along`: where on the top or the bottom edge, from 0 to 1 (anywhere in the middle part, when not said)
    function stand(peeker, card, side, along) {
        if (side === 'cornerRight' || side === 'cornerLeft') {
            // The window reaches over the card -- what is in there is under the card anyway -- and the sign comes out
            // from under the very corner
            const box = SIZE + 8;

            peeker.style.left = `${Math.round(side === 'cornerRight' ? card.offsetLeft + card.offsetWidth - box * 0.6 : card.offsetLeft - box * 0.4)}px`;
            peeker.style.top = `${Math.round(card.offsetTop - box * 0.62)}px`;
            peeker.style.width = `${box}px`;
            peeker.style.height = `${box}px`;
        } else {
            const flat = side === 'top' || side === 'bottom';
            const wide = flat ? SIZE + 6 : TALL;
            const high = flat ? TALL : SIZE + 2;
            const x = card.offsetLeft + card.offsetWidth * (along === undefined ? 0.28 + Math.random() * 0.44 : along) - wide / 2;
            const middle = card.offsetTop + (card.offsetHeight - high) / 2;

            peeker.style.left = `${Math.round(flat ? x : side === 'left' ? card.offsetLeft - wide + 1 : card.offsetLeft + card.offsetWidth - 1)}px`;
            peeker.style.top = `${Math.round(!flat ? middle : side === 'top' ? card.offsetTop - high + 1 : card.offsetTop + card.offsetHeight - 1)}px`;
            peeker.style.width = `${wide}px`;
            peeker.style.height = `${high}px`;
        }
        peeker.firstChild.style.transform = shift(SIDES[side].hid, SIDES[side].turn);

        // Which card of the set it is behind, by its place among them: to look at, there is no other way to tell
        peeker.dataset.card = String(placeOf(card));
    }

    // The card over the rest and the sign just under it, for `ms`; then each back where it was
    function lift(card, peeker, ms) {
        if (card.__z === undefined) card.__z = card.style.zIndex;
        card.style.zIndex = '31';
        peeker.style.zIndex = '30';

        clearTimeout(card.__lowered);
        card.__lowered = setTimeout(() => {
            card.style.zIndex = card.__z;
            delete card.__z;
            if (peeker.isConnected) peeker.style.zIndex = '-100000';
        }, ms + 20);
    }

    /*
     * One look out from behind the card, a little further or less, and back;
     * now and then with one short wag of the head. `keen` is a look towards a
     * wave along the bar (see curious): 'sniff' longer, further out and always
     * with the wag, 'glance' one quick look.
     */
    function peep(peeker, card, side, along, keen) {
        side = side || LOOKS[Math.floor(Math.random() * LOOKS.length)];
        stand(peeker, card, side, along);

        const long = keen === 'sniff' ? 1300 + Math.random() * 600 : keen ? 900 + Math.random() * 400 : 600 + Math.random() * 900;
        const far = SIDES[side].out(keen === 'sniff' ? 1 + Math.random() * 2 : 2 + Math.random() * 5);
        const hid = SIDES[side].hid;
        const turn = SIDES[side].turn;
        const rise = Math.min(0.4, (150 + Math.random() * 400) / long);
        const fall = Math.min(0.4, (150 + Math.random() * 400) / long);
        const wag = [];

        if (keen === 'sniff' || (!keen && Math.random() < 0.2)) {
            const lean = (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 6);
            const half = Math.min(0.5 - Math.max(rise, fall), (130 + Math.random() * 60) / long);
            [[-half, 0], [-half / 2, lean], [half / 2, -lean * 0.6], [half, 0]].forEach(([at, by]) => wag.push({ transform: shift(far, turn + by), offset: 0.5 + at }));
        }

        lift(card, peeker, long);
        peeker.firstChild.getAnimations().forEach(old => old.cancel());
        peeker.firstChild.animate([
            { transform: shift(hid, turn) },
            { transform: shift(far, turn), offset: rise },
            ...wag,
            { transform: shift(far, turn), offset: 1 - fall },
            { transform: shift(hid, turn) }
        ], { duration: long, easing: 'ease-in-out' });
    }

    // The sign's outline, in the colour of the card it is on, so that it stands out on the words of any colour
    const OUTLINE = ['0.5px 0', '-0.5px 0', '0 0.5px', '0 -0.5px'].map(at => `drop-shadow(${at} 0 var(--sign-line, #000))`).join(' ');

    const signHtml = (look) => `<span style="display: block; width: ${SIZE}px; height: ${SIZE}px; filter: ${OUTLINE};">${drawSign(look.kind, SIZE, look.colour, 1)}</span>`;

    // The colour of the set's own card, for the sign's outline
    const groundOf = (box) => getComputedStyle(box.closest('.set-card')).backgroundColor;

    // The sign behind a card of the words: its little window put there, and its looks out started. `fresh` -- it has just
    // run here, or come out: it looks out at once, so that it is seen where it went
    function place(set, box, at, fresh, wait) {
        const mine = state[set.id];
        let peeker = box.querySelector(':scope > .hunt-peek');

        if (!peeker) {
            peeker = document.createElement('span');
            peeker.className = 'hunt-peek';
            peeker.style.zIndex = '-100000';
            peeker.innerHTML = signHtml(looksOf(set)[mine.game]);
            peeker.style.setProperty('--sign-line', groundOf(box));
            box.style.position = 'relative';
            box.append(peeker);
        }

        const index = placeOf(at);
        if (mine.card !== index) {
            mine.card = index;
            persist();
        }

        hidingIn.set(set.id, at);
        stand(peeker, at, 'top');

        if (fresh && MOTION) {
            peep(peeker, at, 'top');
            later(peeker, set, 2500 + Math.random() * 3000);
        } else {
            later(peeker, set, fresh ? 4000 : wait || 600 + Math.random() * 6000);
        }
    }

    // When anything was last pressed: the sign keeps still for a while after it, and while a card of a word or a window is open
    let pressed = 0;
    document.addEventListener('pointerdown', () => { pressed = performance.now(); }, true);
    const busy = () => !!document.querySelector('.word-card-overlay, .achieve-veil, .cal-reveal-veil, .cal-prize-veil, .cal-pick-veil');

    function later(peeker, set, wait) {
        clearTimeout(peeker.__timer);
        peeker.__timer = setTimeout(() => {
            if (!peeker.isConnected) return;

            const card = hidingIn.get(set.id);
            if (!card || !card.isConnected || busy() || document.hidden || winded(set)) {
                later(peeker, set, 2000 + Math.random() * 3000);
                return;
            }

            // Now and then, left to itself, it moves house instead of looking out
            if (MOTION && performance.now() - pressed > 4000 && Math.random() < 0.45 && scamper(set, peeker, card)) return;

            peep(peeker, card);
            later(peeker, set, 3500 + Math.random() * 7000);
        }, wait);
    }

    /*
     * To a card beside it in its row, of its own accord (the catalog's mockup;
     * until 27 December 2026 it was simply under the other card the next time
     * it looked out, which the owner saw as a jump). It never runs blind:
     * first it looks out over its card -- or under it -- by the corner it means
     * to leave by, looks about, ducks, and only then dashes: over the corners,
     * under them, straight through the gap, or in a longer leap along the tops
     * (or the bottoms) of the two cards. Never from middle to middle, which on
     * long cards is a long run in the open: from just inside the edge facing
     * the neighbour to just inside the neighbour's nearest one. Now and then it
     * thinks better of it and stays. While it looks, its card is over the rest
     * and the sign just under it; for the dash both cards, and the sign under
     * them over all the rest: it comes out from under the one and goes in under
     * the other, and a leap over the top is not hidden by the row above. Out in
     * the open it is not behind any card, and a press finds nothing. Hands back
     * whether it went at all.
     */
    const placeAt = (x, y, turn, size) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${size})`;

    function scamper(set, peeker, from) {
        const box = peeker.parentElement;
        const row = rowsOf(box).find(list => list.includes(from)) || [];
        const here = row.indexOf(from);
        const beside = openOf([row[here - 1], row[here + 1]]);
        const mine = state[set.id];

        if (!beside.length || !mine || !mine.game || winded(set)) return false;

        const to = beside[Math.floor(Math.random() * beside.length)];
        const rand = (lo, hi) => lo + Math.random() * (hi - lo);
        const edges = (el) => ({ left: el.offsetLeft, top: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight, y: el.offsetTop + (el.offsetHeight - SIZE) / 2 });
        const a = edges(from);
        const b = edges(to);
        const way = b.left > a.left ? 1 : -1;
        const inside = (e, side) => (side > 0 ? e.right - SIZE - 1 : e.left + 1);
        const gap = (way > 0 ? (a.right + b.left) / 2 : (a.left + b.right) / 2) - SIZE / 2;
        const level = (e, name) => (name === 'top' ? e.top + 1 : name === 'bottom' ? e.bottom - SIZE - 1 : e.y);

        // By which way: a hop over the corners, a duck under them, straight through the gap, or a longer leap from the top
        // edge of one card to the top edge of the other (or from the bottom to the bottom), those two starting and ending
        // a share of each card's length in from the facing sides
        const [from0, to0, over, inset] = [
            ['top', 'top', -rand(7, 12), 0],
            ['bottom', 'bottom', rand(7, 12), 0],
            ['middle', 'middle', rand(-4, 4), 0],
            ['top', 'top', -rand(20, 28), rand(0.2, 0.35)],
            ['bottom', 'bottom', rand(20, 28), rand(0.2, 0.35)]
        ][Math.floor(Math.random() * 5)];
        const x0 = inside(a, way) - way * (a.right - a.left) * inset;
        const x1 = inside(b, -way) + way * (b.right - b.left) * inset;
        const y0 = level(a, from0);
        const y1 = level(b, to0);
        const turn = way * rand(10, 24);
        const dash = rand(380, 1150);
        const wary = rand(550, 1450);
        const back = Math.random() < 0.15;
        const below = from0 === 'bottom';
        const out = below ? a.bottom - rand(7, 9) : a.top - SIZE + rand(7, 9);
        const look = x0 - way * rand(0, 4);
        const head = below ? 180 : 0;
        const total = back ? wary : wary + dash;
        const when = (part) => wary * part / total;
        const steps = [
            { transform: placeAt(look, level(a, below ? 'bottom' : 'top'), head, 0.85), offset: 0, easing: 'ease-out' },
            { transform: placeAt(look, out, head + turn * 0.6, 1), offset: when(0.2) },
            { transform: placeAt(look + way * 4, out, head + turn * 0.9, 1), offset: when(0.38), easing: 'ease-in-out' },
            { transform: placeAt(look - way * 3, out, head - turn * 0.6, 1), offset: when(0.58), easing: 'ease-in-out' },
            { transform: placeAt(look + way * 4, out, head + turn * 0.8, 1), offset: when(0.78), easing: 'ease-in' },
            { transform: placeAt(x0, y0, 0, 0.85), offset: when(1), easing: 'ease-in' }
        ];

        // Over the top, most times it only looks towards the neighbour and holds still
        if (!below && Math.random() < 0.75) steps.slice(1, 5).forEach(step => { step.transform = placeAt(look, out, turn * 0.35, 1); });

        if (!back) {
            steps.push({ transform: placeAt(gap, (y0 + y1) / 2 + over, turn, 1.05), offset: (wary + dash * 0.5) / total, easing: 'ease-out' });
            steps.push({ transform: placeAt(x1, y1, 0, 0.85), offset: 1 });
        }

        hidingIn.delete(set.id);
        clearTimeout(peeker.__timer);
        peeker.style.visibility = 'hidden';

        const runner = document.createElement('span');
        runner.className = 'hunt-run';
        runner.style.cssText = 'position: absolute; left: 0; top: 0; display: grid; pointer-events: none;';
        runner.style.setProperty('--sign-line', peeker.style.getPropertyValue('--sign-line'));
        runner.innerHTML = signHtml(looksOf(set)[mine.game]);
        box.append(runner);

        const ends = back ? [from] : [from, to];
        ends.forEach(card => {
            if (card.__z === undefined) card.__z = card.style.zIndex;
        });
        from.style.zIndex = '31';
        runner.style.zIndex = '30';
        if (!back) setTimeout(() => { to.style.zIndex = '31'; }, wary);

        runner.animate(steps, { duration: total, easing: 'linear', fill: 'forwards' });

        // By a timer rather than the animation's end, which a page out of sight never reaches
        setTimeout(() => {
            ends.forEach(card => {
                card.style.zIndex = card.__z;
                delete card.__z;
            });
            runner.remove();
            peeker.style.visibility = '';

            const there = back ? from : to;
            if (!box.isConnected || !there.isConnected || !state[set.id] || !state[set.id].game) return;
            place(set, box, there, false, 1800 + Math.random() * 4000);
        }, total + 20);

        return true;
    }

    /*
     * The chase (the catalog's mockup, option 13.1, the owner, 28 December
     * 2026). A word whose timer runs is the sign's last choice: a dashed line
     * runs round it, just inside its ragged edge, and the sign hides under it,
     * runs to it only when there is no other card for it -- a new word or one
     * due comes first, to be opened (the owner, 1 January 2027; until then it
     * was closed to the sign, and with nothing but dashed cards round it the
     * sign flung itself at them and stayed out on the spot where its card lay).
     * It never moves house to one of its own accord. Pressed out from under its
     * card with an open one near, the sign may first try a dashed one and
     * bounce off its edge. The set's view can take the line off (`dashes`,
     * the owner, 2 January 2027: the bubble comes with data-undashed), and the
     * word stays the sign's last choice all the same.
     */
    // (the word's own timer, which the bubble says with data-waits whatever the set's view: with the spaced repetition
    // system switched off in it the plate of the timer is not drawn, and until 2 January 2027 that made every card of
    // the set an open one)
    const timed = (card) => card.hasAttribute('data-waits');
    const openOf = (cards) => cards.filter(card => card && !timed(card));

    // The ragged edge of a card (its --bubble-edge, a shape() of app.css) drawn again as a path, INSET in from it
    const INSET = 2.6;
    const lengthOf = (text, base) => [...text.matchAll(/([+-]?)\s*([\d.]+)(px|%)/g)]
        .reduce((sum, [, sign, v, unit]) => sum + (sign === '-' ? -1 : 1) * (unit === '%' ? base * v / 100 : Number(v)), 0);
    const pathOf = (shape, w, h) => shape.trim().replace(/^shape\(/, '').replace(/\)$/, '').split(',').map(part => {
        const c = (part.match(/calc\([^)]*\)|[\d.]+(?:px|%)/g) || []).map((t, i) => lengthOf(t, i % 2 ? h : w).toFixed(2));
        return /^\s*from/.test(part) ? `M${c[0]} ${c[1]}` : c.length === 4 ? `Q${c[2]} ${c[3]} ${c[0]} ${c[1]}` : '';
    }).join('') + 'Z';

    // (drawn where the plate of the timer is, a look, as the plate is)
    function edge(card) {
        let line = card.querySelector(':scope > .chase-line');
        if (!card.querySelector(':scope > .bubble-timer-badge') || card.hasAttribute('data-undashed')) {
            if (line) line.remove();
            return;
        }

        const shape = getComputedStyle(card).getPropertyValue('--bubble-edge');
        const w = card.offsetWidth + 0.8 - 2 * INSET;
        const h = card.offsetHeight + 0.8 - 2 * INSET;
        const key = `${w} ${h} ${shape.length}`;
        if (!shape || !card.offsetWidth || (line && line.dataset.key === key)) return;

        if (!line) {
            line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            line.setAttribute('class', 'chase-line');
            line.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
            card.append(line);
        }
        line.dataset.key = key;
        line.style.left = line.style.top = `${INSET - 0.4}px`;
        line.setAttribute('width', w);
        line.setAttribute('height', h);

        // A whole number of dashes, so that the two ends of the line meet without a stub
        const path = line.firstChild;
        path.setAttribute('d', pathOf(shape, w, h));
        const total = path.getTotalLength();
        const dash = total / Math.max(1, Math.round(total / 6.5));
        path.setAttribute('stroke-dasharray', `${dash * 0.55} ${dash * 0.45}`);
    }

    // Again after every change of the words -- a card drawn anew, a timer come or gone -- once a frame at most
    let edging = 0;
    const edgeAll = () => {
        edging = edging || requestAnimationFrame(() => {
            edging = 0;
            document.querySelectorAll('.set-words-bubbles .bubble-uneven').forEach(edge);
        });
    };
    new MutationObserver(edgeAll).observe(document.documentElement, { childList: true, subtree: true, characterData: true });

    // The sign on the face of the card that slapped down on it: the word and the timer hidden under it
    function faceOf(card, look) {
        let face = card.querySelector(':scope > .sign-face');
        if (!face) {
            face = document.createElement('span');
            face.className = 'sign-face';
            face.innerHTML = signHtml(look);
            face.style.setProperty('--sign-line', getComputedStyle(card).backgroundColor);
            card.append(face);
        }
        card.classList.add('hunt-face');
        return face;
    }

    /*
     * The card back over the sign lying on its spot (the catalog's mockup, as
     * the owner had it: 1 January 2027): it comes down on it from a little
     * above and a little larger, the sign under it as it lies; smacks down --
     * a burst of noise, a low thud -- and squashes with the smack; and turns
     * over about the level axis, the sign going on its face as it stands edge
     * on, so that it is on the side turned up and not on the one with the
     * word. Until then it was a small hop and a turn about the upright axis,
     * and the sign showed on both sides. By timers rather than the animations'
     * ends, which a page out of sight never reaches.
     */
    const SLAP_DOWN = 300;
    const SLAP_SQUASH = 160;
    const SLAP_EDGE = 170;
    const SLAP_ROUND = 210;

    function slap(card, look, lying) {
        if (!MOTION) {
            faceOf(card, look);
            if (lying) lying.remove();
            return;
        }

        // Over the sign it comes down on, which stands over the words (see lyingAt), for as long as it takes
        const was = { position: card.style.position, zIndex: card.style.zIndex };
        if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
        card.style.zIndex = '41';

        card.animate([
            { translate: '0 -14px', scale: '1.15' },
            { translate: '0 -18px', scale: '1.18', offset: 0.5 },
            { translate: '0 0', scale: '1' }
        ], { duration: SLAP_DOWN, easing: 'ease-in' });

        setTimeout(() => {
            if (lying) lying.remove();
            sfx.pop(0, 0.5, 0.11);
            sfx.note(0, 190, 60, 0.14, 0.16, 'sine');
            card.animate([{ scale: '1.2 0.7' }, { scale: '1 1' }], { duration: SLAP_SQUASH, easing: 'ease-out' });
        }, SLAP_DOWN);

        let edge = null;
        setTimeout(() => {
            edge = card.animate([{ rotate: '1 0 0 0deg' }, { rotate: '1 0 0 90deg' }], { duration: SLAP_EDGE, easing: 'ease-in', fill: 'forwards' });
        }, SLAP_DOWN + SLAP_SQUASH);

        setTimeout(() => {
            card.style.position = was.position;
            card.style.zIndex = was.zIndex;
            if (edge) edge.cancel();
            if (!card.isConnected) return;

            faceOf(card, look);
            card.animate([{ rotate: '1 0 0 -90deg' }, { rotate: '1 0 0 0deg' }], { duration: SLAP_ROUND, easing: 'ease-out' });
        }, SLAP_DOWN + SLAP_SQUASH + SLAP_EDGE);
    }

    // The sign down on the spot of a card, over the words: keeling over (`falling`, the mockup's sign-end in app.css), or
    // lying there already
    function lyingAt(box, card, look, falling) {
        box.querySelectorAll(':scope > .hunt-sit').forEach(el => el.remove());

        const one = document.createElement('span');
        one.className = 'hunt-sit';
        one.innerHTML = signHtml(look);
        one.style.cssText = `position: absolute; left: 0; top: 0; z-index: 40; pointer-events: none; translate: ${middleOf(card) - SIZE / 2}px ${card.offsetTop + (card.offsetHeight - SIZE) / 2}px;`;
        one.style.setProperty('--sign-line', groundOf(box));
        one.firstElementChild.classList.add(falling && MOTION ? 'is-falling' : 'is-down');
        box.style.position = 'relative';
        box.append(one);

        return one;
    }

    /*
     * After a set is drawn: its sign, if it is out, goes back where it was --
     * behind the card it was behind (one of the likeliest the first time), on
     * the face of the card that took it, or down on the spot of the card that
     * is out, to be slapped as that comes back.
     */
    function mount(card, set) {
        const mine = stateOf(set);
        const box = card.querySelector('.set-words-bubbles');

        if (!box) return;
        box.querySelectorAll(':scope > .hunt-peek, :scope > .hunt-run, :scope > .hunt-sit').forEach(el => el.remove());
        if (!mine) {
            hidingIn.delete(set.id);
            return;
        }

        // Laid out once the words have folded to their rows: the next frame
        requestAnimationFrame(() => {
            if (!box.isConnected) return;

            const cards = cardsIn(box);
            if (!cards.length) return;

            const look = looksOf(set)[mine.game];

            if (mine.stranded !== undefined) {
                const at = cards[mine.stranded];

                // Down for good while its card is out; once the card is back, it is on its face
                if (at && mine.tired && busy()) {
                    hidingIn.delete(set.id);
                    lyingAt(box, at, look, false);
                    return;
                }
                if (at && mine.tired) mine.face = mine.stranded;
                else if (at) mine.card = mine.stranded;
                delete mine.stranded;
                delete mine.tired;
                persist();
            }

            if (mine.face !== undefined) {
                if (cards[mine.face]) {
                    hidingIn.delete(set.id);
                    faceOf(cards[mine.face], look);
                    return;
                }
                delete mine.face;
                persist();
            }

            const seenNow = cards.filter(shown);
            const kept = cards[mine.card];
            const open = openOf(seenNow);
            const pool = open.length ? open : seenNow;
            if (!pool.length) return;

            // (just out, the set's first sign: it looks out at once)
            const fresh = justOut.delete(set.id);
            if (fresh) sfx.note(0, 900, 1650, 0.11, 0.07, 'sine');
            place(set, box, kept && pool.includes(kept) ? kept : choose(set, pool), fresh);
        });
    }

    /*
     * A card of the words put back (a card asks nothing, so every card is put
     * back so). The sign down on its spot is slapped by it as it lands; one
     * left out there hides under it again; and the set's first sign, once
     * enough of its cards have been opened, comes out now, as the card goes
     * back -- it looks out from behind one of the words at once.
     */
    const LANDS = 400;

    function back(set) {
        const mine = state[set.id];
        const box = boxOf(set);
        const cards = box ? cardsIn(box) : [];

        if (mine && mine.game && mine.stranded !== undefined) {
            const card = cards[mine.stranded];
            const tired = mine.tired;

            if (tired && card) mine.face = mine.stranded;
            else if (card) mine.card = mine.stranded;
            delete mine.stranded;
            delete mine.tired;
            persist();
            if (!card) return;

            box.querySelectorAll(':scope > .hunt-run').forEach(el => el.remove());
            if (tired) {
                const look = looksOf(set)[mine.game];
                const lying = box.querySelector(':scope > .hunt-sit');
                setTimeout(() => { if (card.isConnected) slap(card, look, lying); }, LANDS);
            } else {
                place(set, box, card, false);
            }
            return;
        }

        if (!box || hidingIn.has(set.id) || (mine && mine.face !== undefined) || !stateOf(set)) return;

        setTimeout(() => {
            const now = boxOf(set);
            const live = stateOf(set);
            if (!now || !live || hidingIn.has(set.id) || live.face !== undefined) return;

            const all = cardsIn(now).filter(shown);
            const open = openOf(all);
            const at = choose(set, open.length ? open : all);
            if (!at) return;

            justOut.delete(set.id);
            sfx.note(0, 900, 1650, 0.11, 0.07, 'sine');
            place(set, now, at, true);
        }, LANDS);
    }

    // Cards turned through on the big card slap nothing (the mockup, 29 December 2026): a sign left out on the spot of the
    // card turned from -- run out of breath or not -- slips under that card, and has its breath back
    function passOver(set) {
        const mine = state[set.id];
        if (!mine || !mine.game || mine.stranded === undefined) return;

        const box = boxOf(set);
        const card = box ? cardsIn(box)[mine.stranded] : null;
        if (card) mine.card = mine.stranded;
        delete mine.stranded;
        delete mine.tired;
        persist();
        runs.delete(set.id);

        if (!box) return;
        box.querySelectorAll(':scope > .hunt-run, :scope > .hunt-sit').forEach(el => el.remove());
        if (card) place(set, box, card, false);
    }

    // A press on the card with the sign on its face: the achievement, and no word is opened. Hands back whether it was that
    function takeFace(set, card) {
        const mine = state[set.id];
        if (!mine || !mine.game || mine.face === undefined || !card || card !== cardsIn(card.parentElement)[mine.face]) return false;

        const look = looksOf(set)[mine.game];
        const face = card.querySelector('.sign-face svg') || card;
        claim(set, face, { kind: look.kind, colour: look.colour, game: mine.game });
        return true;
    }

    /*
     * A card of the words opened: counted towards the set's first sign, and if
     * the set's sign was behind it, it has been found (after the catalog's
     * mockup). Bared, it takes fright -- now and then, and never quite the same
     * way -- and is off like a mouse from a cat (the owner, 27 December 2026),
     * and only ever under a card next to it, never past one, and straight
     * there: beside it, above or below, where it would rather be (choose); now
     * and then it tries a dashed card first and bounces off its edge. A run
     * takes the longer the further it goes (STRIDE): a dash of one length for
     * every way looked like the sign being somewhere else all at once. Each run
     * in a row is slower by TIRE, and the tired one weaves (the mockup's 18).
     *
     * A card opened elsewhere gives it its breath back. Its own card opened
     * after RUNS runs, it runs no more: it is down on the spot (spent).
     *
     * All of it while the card of the word comes out, beside the word and off
     * it (see placeCard in catalog.js), so that it is seen: the page is dimmed
     * only as the card arrives. Hands back how long the run takes, in ms;
     * nothing where the sign was not there.
     */
    const BOUNCE = 0.35;

    function pressedWord(set, bubble) {
        const index = bubble ? placeOf(bubble) : -1;
        if (index >= 0) seen.add(`${set.id}:${index}`);

        if (!openedIn(set).size) {
            const book = state[set.id] || (state[set.id] = {});
            if ((book.peeks || 0) < FIRST_AFTER) {
                book.peeks = (book.peeks || 0) + 1;
                persist();
            }
        }

        const mine = stateOf(set);
        const at = hidingIn.get(set.id);

        if (!mine || !at || !at.isConnected) return 0;

        if (bubble && at !== bubble && !at.contains(bubble)) {
            runs.delete(set.id);
            return 0;
        }

        const now = performance.now();
        if (now - (ranAt.get(set.id) || 0) > REST) runs.delete(set.id);
        ranAt.set(set.id, now);
        const n = (runs.get(set.id) || 0) + 1;
        runs.set(set.id, n);

        const box = at.parentElement;
        const peeker = box.querySelector(':scope > .hunt-peek');
        const look = looksOf(set)[mine.game];

        if (peeker) {
            clearTimeout(peeker.__timer);
            peeker.remove();
        }
        hidingIn.delete(set.id);

        if (n > RUNS) return spent(set, box, at, look);

        // Seen behind the card as it goes, somewhere along it
        const runner = document.createElement('span');
        const from = under(at);
        runner.className = 'hunt-run';
        runner.innerHTML = signHtml(look);
        runner.style.cssText = `position: absolute; left: 0; top: 0; z-index: -100000; pointer-events: none; translate: ${from[0]}px ${from[1]}px;`;
        runner.style.setProperty('--sign-line', groundOf(box));
        box.append(runner);

        const start = MOTION ? DIP * 0.6 + fright(runner) : 0;
        const slow = 1 + TIRE * (n - 1);

        const near = neighboursOf(box, at);
        const open = openOf(near);
        const shut = near.filter(card => timed(card)).sort(() => Math.random() - 0.5);

        // No card round it at all (a set of one word): it is left out on the spot
        if (!near.length) return strand(set, box, runner, from, at, [], start, slow);

        // Under an open card when there is one, and under a dashed one when there is nothing else
        const to = choose(set, open.length ? open : shut);
        const legs = [
            ...(open.length && shut.length && Math.random() < BOUNCE ? [{ to: under(shut[0]), card: shut[0], part: 0.55, bump: true }] : []),
            { to: under(to), card: to, part: 1, knock: true }
        ];

        return run(box, runner, from, legs, start, slow, () => {
            runner.remove();
            if (!box.isConnected || !to.isConnected || !state[set.id] || !state[set.id].game) return;
            sfx.bubble(6);
            place(set, box, to, true);
        });
    }

    // Left with no card round it: at each of `shut`, if any, and back to the spot, and out on the spot it stays
    function strand(set, box, runner, from, at, shut, start, slow) {
        const mine = state[set.id];
        mine.stranded = placeOf(at);
        persist();

        const legs = [];
        shut.forEach(card => {
            legs.push({ to: under(card), card, part: 0.55, bump: true });
            legs.push({ to: from, card: at, part: 1 });
        });

        return run(box, runner, from, legs, start, slow, () => { runner.style.zIndex = '40'; });
    }

    // No run left in it: down on the spot of its card, for the card to slap as it comes back -- see back
    function spent(set, box, at, look) {
        const mine = state[set.id];
        mine.stranded = placeOf(at);
        mine.tired = true;
        delete mine.card;
        persist();
        runs.delete(set.id);

        lyingAt(box, at, look, true);

        // A squeak as it is found out, the breath going out of it, and the bump of its fall
        sfx.note(60, 900, 1650, 0.11, 0.07, 'sine');
        sfx.note(700, 620, 380, 0.5, 0.04, 'sine');
        sfx.thud(FALL - 250);

        return MOTION ? FALL : 0;
    }

    // Where the sign lies under a card: somewhere along its middle
    const under = (card) => [card.offsetLeft + card.offsetWidth * (0.3 + Math.random() * 0.4) - SIZE / 2, card.offsetTop + (card.offsetHeight - SIZE) / 2];

    /*
     * A run under the words: the legs one after another from `start` ms from
     * now, and `then` when it is over. The first starts with a draw back (some
     * do not). A dash takes RUN for every STRIDE of its way, the length of a run
     * to the row above, and never less, and `slow` times that for a sign that
     * has run before. Hands back when it is over, in ms from now.
     */
    const WIND = 80;
    const RUN = 360;
    const STRIDE = 65;

    function run(box, runner, from, legs, start, slow, then) {
        if (!MOTION) {
            then();
            return 0;
        }

        let t = start;
        let here = from;

        legs.forEach((one, i) => {
            const end = [here[0] + (one.to[0] - here[0]) * one.part, here[1] + (one.to[1] - here[1]) * one.part];
            const length = Math.hypot(end[0] - here[0], end[1] - here[1]);
            const leg = {
                from: here,
                end,
                wind: i === 0 && slow === 1 && Math.random() >= 0.4 ? WIND : 1,
                ms: RUN * (0.7 + Math.random() * 0.3) * Math.max(1, length / STRIDE) * slow,
                card: one.card,
                knock: one.knock,
                slow
            };

            setTimeout(() => (slow > 1 ? trudge : dash)(box, runner, leg), t);
            t += leg.wind + leg.ms;

            // Into the dashed edge of a card: it shudders, with a knock
            if (one.bump) {
                setTimeout(() => {
                    sfx.note(0, 260, 110, 0.09, 0.05, 'square');
                    one.card.animate([{ translate: '0 0' }, { translate: '2px -2px' }, { translate: '-2px 1px' }, { translate: '0 0' }], { duration: 200 });
                }, t);
                t += 120;
            }
            here = end;
        });

        setTimeout(then, t + 20);
        return t + 20;
    }

    // The card it goes under bobs as it gets in; on its way the sign is over the cards after the one it makes for and
    // under that one
    function knockAt(leg) {
        if (leg.knock) setTimeout(() => {
            leg.card.animate([{ translate: '0 0' }, { translate: '0 -5px', offset: 0.35 }, { translate: '0 2px', offset: 0.7 }, { translate: '0 0' }], { duration: 200, easing: 'ease-out' });
        }, leg.ms * 0.85);
    }

    /*
     * One leg, the dash of a caught mouse: it draws back for an instant, then
     * is off all at once, faster and faster, stretched along its way and
     * jinking once on it, dust kicked up where it was, and it is gone under the
     * card without slowing down -- or, cut short, it slows to a stop.
     */
    function dash(box, runner, leg) {
        const icon = runner.firstElementChild;
        const [x0, y0] = leg.from;
        const [x1, y1] = leg.end;
        const length = Math.hypot(x1 - x0, y1 - y0) || 1;
        const ux = (x1 - x0) / length;
        const uy = (y1 - y0) / length;
        const angle = Math.atan2(uy, ux) * 180 / Math.PI;
        const way = ux >= 0 ? 1 : -1;
        const jog = Math.min(6, length / 8);

        // Stretched (or squeezed) along its way, the drawing itself staying upright
        const shape = (long, wide, lean) => `rotate(${angle}deg) scale(${long}, ${wide}) rotate(${-angle}deg) rotate(${lean}deg)`;
        const spot = (x, y) => `${x}px ${y}px`;

        // To one side of its way and back, once
        const jink = (part, by) => spot(x0 + (x1 - x0) * part - uy * by, y0 + (y1 - y0) * part + ux * by);
        const back = spot(x0 - ux * 5, y0 - uy * 5);

        if (leg.wind > 1) {
            sfx.bubble(10);
            sfx.bubble(14, 70);
            runner.style.zIndex = '-100000';
            icon.animate([{ transform: shape(1, 1, 0) }, { transform: shape(0.7, 1.3, -14 * way) }], { duration: leg.wind, easing: 'ease-out', fill: 'forwards' });
            runner.animate([{ translate: spot(x0, y0) }, { translate: back }], { duration: leg.wind, easing: 'ease-out', fill: 'forwards' });
        }

        setTimeout(() => {
            const from = leg.wind > 1 ? back : spot(x0, y0);

            runner.style.zIndex = String((parseInt(leg.card.style.zIndex, 10) || 0) - 1);
            sfx.note(0, 500, 1900, 0.13, 0.05, 'triangle');
            dust(box, x0, y0, ux, uy, false);
            knockAt(leg);

            icon.animate([
                { transform: shape(0.7, 1.3, -14 * way) },
                { transform: shape(1.7, 0.6, 16 * way), offset: 0.25 },
                { transform: shape(1.5, 0.7, -10 * way), offset: 0.45 },
                // Its own shape again well before it is under the card: stretched to the end, it stuck out over the
                // card's top, bent out of shape, and looked to be peeping out deformed
                { transform: shape(1, 1, 0), offset: 0.75 },
                { transform: shape(1, 1, 0) }
            ], { duration: leg.ms, easing: 'linear', fill: 'forwards' });
            runner.animate([
                { translate: from },
                { translate: jink(0.18, jog), offset: 0.38 },
                { translate: jink(0.5, -jog * 0.8), offset: 0.66 },
                { translate: spot(x1, y1) }
            ], { duration: leg.ms, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' });
        }, leg.wind);
    }

    /*
     * A leg of a sign that has run before (the mockup's 18): it does not run
     * straight, it weaves from side to side, leaning, and drags on between one
     * stumble and the next -- the wider and the more leaning, the more it has
     * run.
     */
    function trudge(box, runner, leg) {
        const icon = runner.firstElementChild;
        const [x0, y0] = leg.from;
        const [x1, y1] = leg.end;
        const length = Math.hypot(x1 - x0, y1 - y0) || 1;
        const side = [-(y1 - y0) / length, (x1 - x0) / length];
        const wide = 2.6 * leg.slow;
        const sway = (t) => Math.sin(Math.PI * 5 * t) * Math.sin(Math.PI * t);
        const frames = Array.from({ length: 25 }, (_, i) => {
            const t = i / 24;
            const along = t - 0.8 * Math.sin(Math.PI * 4 * t) / (Math.PI * 4);
            return { translate: `${x0 + (x1 - x0) * along + side[0] * sway(t) * wide}px ${y0 + (y1 - y0) * along + side[1] * sway(t) * wide}px` };
        });

        runner.style.zIndex = String((parseInt(leg.card.style.zIndex, 10) || 0) - 1);
        sfx.note(0, 420, 900, 0.16, 0.04, 'triangle');
        knockAt(leg);

        icon.animate(frames.map((_, i) => ({ transform: `rotate(${(sway(i / 24) * 7 * leg.slow).toFixed(2)}deg)` })), { duration: leg.ms, easing: 'linear', fill: 'forwards' });
        runner.animate(frames, { duration: leg.ms, easing: 'linear', fill: 'forwards' });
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

    /* ------------------------------------------------------------------ *
     *  Out of the calendar
     * ------------------------------------------------------------------ */

    /*
     * The gift of the calendar pressed (calendar.js): the sign of the set's
     * next game is out, written down at once, and jumps out of the calendar
     * into its set. It leaps up off its day; the page scrolls to the set's
     * words where they are not in sight, the sign hanging where it is, so that
     * the player sees where it goes (the owner, 1 January 2027); and it comes
     * down on an arc to the card it makes for, which bobs as it gets in under
     * it, and looks out from there at once. Over the page, in a layer of its
     * own in the body, in the page's units. Hands back whether it went.
     */
    const HOP = 320;
    const DIVE = 560;

    function fromCalendar(set, from) {
        const game = nextGame(set);
        if (!game || !enough(set)) return false;

        const mine = state[set.id] || (state[set.id] = {});
        FIELDS.forEach(key => delete mine[key]);
        mine.game = game;
        persist();
        runs.delete(set.id);

        const look = looksOf(set)[game];
        const hideIn = () => {
            const box = boxOf(set);
            if (!box || !state[set.id] || state[set.id].game !== game) return null;

            const all = cardsIn(box).filter(shown);
            const open = openOf(all);
            return choose(set, open.length ? open : all);
        };
        const settle = (card) => {
            if (!card || !card.isConnected) return;
            card.animate([{ translate: '0 0' }, { translate: '0 -5px', offset: 0.35 }, { translate: '0 2px', offset: 0.7 }, { translate: '0 0' }], { duration: 200, easing: 'ease-out' });
            sfx.bubble(6);
            place(set, card.parentElement, card, true);
        };

        if (!MOTION || !from || !boxOf(set)) {
            settle(hideIn());
            return true;
        }

        const scale = appScale();
        const start = from.getBoundingClientRect();
        const size = Math.max(0.6, start.width / scale / SIZE);
        const pose = (x, y, turn, k) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${k})`;

        const layer = document.createElement('span');
        layer.style.cssText = `position: fixed; left: 0; top: 0; width: ${Math.ceil(innerWidth / scale)}px; height: ${Math.ceil(innerHeight / scale)}px; z-index: 90; pointer-events: none;`;
        layer.innerHTML = `<span style="position: absolute; left: 0; top: 0; --sign-line: #0f2b3c;">${signHtml(look)}</span>`;
        document.body.append(layer);

        const flyer = layer.firstElementChild;
        const x0 = (start.left + start.width / 2) / scale - SIZE / 2;
        const y0 = (start.top + start.height / 2) / scale - SIZE / 2;
        const up = y0 - 34;

        sfx.note(0, 700, 1500, 0.14, 0.07, 'sine');
        flyer.animate([{ transform: pose(x0, y0, 0, size) }, { transform: pose(x0, up, -12, size * 1.15) }], { duration: HOP, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'forwards' });

        setTimeout(async () => {
            await bring(boxOf(set));

            const card = hideIn();
            if (!card) {
                layer.remove();
                return;
            }

            const to = card.getBoundingClientRect();
            const x1 = (to.left + to.width / 2) / scale - SIZE / 2;
            const y1 = (to.top + to.height / 2) / scale - SIZE / 2;
            const peak = Math.min(up, y1) - 40;
            const frames = Array.from({ length: 21 }, (_, i) => {
                const t = i / 20;
                const u = 1 - t;
                return {
                    transform: pose(u * x0 + t * x1, u * u * up + 2 * u * t * peak + t * t * y1, -12 * u + 18 * t, size * 1.15 * u + 0.85 * t)
                };
            });

            sfx.whoosh(0);
            flyer.animate(frames, { duration: DIVE, easing: 'cubic-bezier(0.45, 0, 0.7, 1)', fill: 'forwards' });
            setTimeout(() => {
                layer.remove();
                settle(card);
            }, DIVE + 20);
        }, HOP);

        return true;
    }

    // The page scrolled so that `el` is in sight under the header, in the middle of what is left where it fits there;
    // resolved once it is there (or at once where it is in sight already)
    function bring(el) {
        return new Promise(done => {
            if (!el) return done();

            const r = el.getBoundingClientRect();
            const head = document.querySelector('.dict-header');
            const top = head ? Math.max(0, head.getBoundingClientRect().bottom) : 0;
            const room = innerHeight - top;

            if (r.top >= top - 2 && r.bottom <= innerHeight + 2) return done();

            // (as far as the page goes: at its top or its foot already, there is nothing to wait for)
            const most = document.documentElement.scrollHeight - innerHeight;
            const by = Math.max(-scrollY, Math.min(most - scrollY, r.top - top - Math.max(8, (room - r.height) / 2)));
            if (Math.abs(by) < 2) return done();

            // Done once the page is there: scrollend says when, the end of a scroll before this one included, which is
            // why the place is looked at; the timer is for a browser without it
            const goal = scrollY + by;
            let over = false;
            const finish = () => {
                if (over) return;
                over = true;
                window.removeEventListener('scrollend', check);
                done();
            };
            const check = () => { if (Math.abs(scrollY - goal) <= 2) finish(); };

            window.addEventListener('scrollend', check);
            window.scrollBy({ top: by, behavior: 'smooth' });
            setTimeout(finish, 1500);
        });
    }

    /*
     * A wave run along the bar by a press: the sign of the set, in hiding,
     * hears it and looks out a moment later, towards it -- out of its card's
     * top edge, the bar being over all the words, at the place on the edge
     * nearest to the press (`x`, on the screen), or out of the top corner on
     * that side when the press was beyond the card's side (the owner, 27
     * December 2026; the mockup looked out of the top, the top right corner or
     * the right edge, at random, and this did not mind the sides at all).
     */
    function curious(card, set, x) {
        const peeker = card.querySelector('.set-words-bubbles > .hunt-peek');
        if (!peeker || !MOTION || winded(set)) return;

        clearTimeout(peeker.__timer);
        peeker.__timer = setTimeout(() => {
            const at = hidingIn.get(set.id);
            if (!peeker.isConnected || !at || !at.isConnected || busy()) return;

            const r = at.getBoundingClientRect();
            const beyond = SIZE * appScale() * 0.3;
            const side = x > r.right + beyond ? 'cornerRight' : x < r.left - beyond ? 'cornerLeft' : 'top';

            peep(peeker, at, side, Math.min(0.85, Math.max(0.15, (x - r.left) / r.width)), Math.random() < 0.55 ? 'sniff' : 'glance');
            later(peeker, set, 3500 + Math.random() * 7000);
        }, 120 + Math.random() * 300);
    }

    /* ------------------------------------------------------------------ *
     *  The hidden tile
     * ------------------------------------------------------------------ */

    /*
     * A press on a hidden game: the sign in the outline melts into the murk,
     * the words surface out of it -- "Hidden game", "Find it!" by turns --
     * stay a moment and sink back, and the sign comes out of the murk again,
     * as the answer in a magic ball. A bell of the game's own pitch rings as
     * the words come, and they stand clear soon after it, some 0.7 s from the
     * press: the timing of the mockup, where at 1.35 and 1.05 s they seemed to
     * lag behind the bell (the owner, 29 December 2026). Here they stood clear
     * at some 1.8 s until 2 January 2027, the whole taking 5 s where the
     * mockup's takes 3, the easing laid over all of it (the owner, that day).
     */
    const MELT = 500;       // the sign going; the words begin to surface with it half gone
    const SURFACE = 450;    // the words coming
    const STAY = 1200;      // the words, clear, before they sink
    const SINK = 500;       // the words going
    const BACK = 600;       // the sign coming back
    const hinted = new Map();

    // The way a tile's hint is going, while it goes: its animations, and the time its words sink
    const hinting = new WeakMap();

    /*
     * A press while a tile's hint is still going takes that one away, in
     * whatever phase it is, and starts its own from what is on the screen, so
     * nothing jumps: the sign melts on from where it is, and words on the
     * screen melt away where they stand while the new ones surface in their
     * place -- as in the mockup. Until 2 January 2027 a press here started
     * over from the beginning: the sign came back whole for a moment, the
     * words were gone at once (the owner, that day: the reaction to a press
     * was not the mockup's).
     */
    function pressHidden(set, game, tile) {
        const icon = tile.querySelector('.hidden-icon');
        const words = tile.querySelector('.hidden-words');
        if (!icon || !words) return;

        const n = hinted.get(set.id + game) || 0;
        hinted.set(set.id + game, n + 1);

        const pitch = { flashcards: 523.25, quiz: 587.33, wordcraft: 659.25, snake: 783.99, search: 880 }[game] || 659.25;
        const f = pitch * (n % 2 ? 1 : 1.5);
        sfx.note(0, f * 1.2, f * 0.6, 0.45, 0.035, 'sine');
        sfx.note(560, f, f, 0.8, 0.05, 'sine');
        sfx.note(560, f * 3, f * 3, 0.15, 0.012, 'sine');
        sfx.note(700, f * 1.5, f * 1.5, 0.7, 0.03, 'sine');

        const murk = { opacity: 0, filter: 'blur(7px)' };
        const clear = { opacity: 1, filter: 'blur(0px)' };
        // (what an animation on its way has made of it this moment)
        const lookNow = (el) => {
            const style = getComputedStyle(el);
            return { opacity: style.opacity, filter: style.filter === 'none' ? 'blur(0px)' : style.filter };
        };

        const prev = hinting.get(tile);
        const iconFrom = prev ? lookNow(icon) : clear;
        const shown = prev ? lookNow(words) : null;
        if (prev) {
            clearTimeout(prev.timer);
            prev.anims.forEach(a => a.cancel());
            hinting.delete(tile);
        }
        [icon, words].forEach(el => el.getAnimations().forEach(a => a.cancel()));

        // Without motion the words are simply there for a while, and the sign gone meanwhile
        if (!MOTION) {
            words.textContent = tr(n % 2 ? 'hiddenHint2' : 'hiddenHint1');
            icon.animate([{ opacity: 0 }, { opacity: 0 }], { duration: MELT / 2 + SURFACE + STAY + SINK });
            words.animate([{ opacity: 1 }, { opacity: 1 }], { duration: MELT / 2 + SURFACE + STAY + SINK });
            return;
        }

        const crossfade = !!shown && parseFloat(shown.opacity) > 0.05;
        if (crossfade) {
            const old = words.cloneNode(true);
            old.classList.remove('hidden-words');
            words.after(old);
            old.animate([shown, murk], { duration: SINK, easing: 'ease-in', fill: 'forwards' }).onfinish = () => old.remove();
        }
        words.textContent = tr(n % 2 ? 'hiddenHint2' : 'hiddenHint1');

        const run = { anims: [], timer: 0 };
        hinting.set(tile, run);
        const add = (anim) => { run.anims.push(anim); return anim; };

        const melt = add(icon.animate([iconFrom, murk], { duration: MELT, easing: 'ease-in-out', fill: 'forwards' }));
        // The words wait for the sign to be half gone, and none when it was going already and had no words up
        const wait = prev && !crossfade ? 0 : MELT / 2;
        add(words.animate([murk, clear], { duration: SURFACE, delay: wait, easing: 'ease-out', fill: 'both' }));
        run.timer = setTimeout(() => {
            const out = add(words.animate([clear, murk], { duration: SINK, easing: 'ease-in', fill: 'forwards' }));
            out.onfinish = () => {
                words.getAnimations().forEach(a => a.cancel());
                melt.cancel();
                add(icon.animate([murk, clear], { duration: BACK, easing: 'ease-out' })).onfinish = () => {
                    if (hinting.get(tile) === run) hinting.delete(tile);
                };
            };
        }, wait + SURFACE + STAY);
    }

    /* ------------------------------------------------------------------ *
     *  The achievement, and the game it opens
     * ------------------------------------------------------------------ */

    /*
     * The sign off the card onto a plate in the middle of the screen, with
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
                flyer.animate([
                    { transform: 'none' },
                    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 60}px) scale(0.7) rotate(-12deg)`, offset: 0.55 },
                    { transform: `translate(${dx}px, ${dy}px) scale(${26 / (from.width / scale)})` }
                ], { duration: 700, easing: 'cubic-bezier(0.45, 0, 0.3, 1)', fill: 'forwards' });

                // By a timer rather than the animation's end, which a page out of sight never reaches
                await new Promise(resolve => setTimeout(resolve, 700));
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

    // Bits out of a point, flying apart and going -- the sign leaving the card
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
    hunt.LEAST = LEAST;
    hunt.use = (lend) => {
        drawSign = lend.drawSign || drawSign;
        opened = lend.opened || opened;
    };
    hunt.setSaved = (settings) => {
        state = (settings && settings.hunt && typeof settings.hunt === 'object') ? settings.hunt : {};
    };
    hunt.hidden = (set, game) => ORDER.includes(game) && !openedIn(set).has(game);
    hunt.look = (set, game) => looksOf(set)[game];

    // What the calendar reads of a set to give its gifts: the games it opened and when, the next one, whether its sign is
    // out on this device, and whether the set has the words to open any. (A sign whose game has been opened since, on
    // another device, is not out, though state has not caught up with it yet: that happens as the set is drawn.)
    hunt.plan = (set) => {
        const mine = state[set.id];
        const next = nextGame(set);

        return { opened: openingsOf(set), next, out: !!(mine && mine.game && mine.game === next), enough: enough(set) };
    };
    hunt.fromCalendar = fromCalendar;
    hunt.bring = bring;

    // The sign of a game as the calendar draws it, `size` across, in the game's colour
    hunt.sign = (look, size) => drawSign(look.kind, size, look.colour, 1);
    hunt.mount = mount;
    hunt.curious = curious;
    hunt.pressedWord = pressedWord;
    hunt.pressHidden = pressHidden;
    hunt.arrive = arrive;
    hunt.back = back;
    hunt.passOver = passOver;
    hunt.takeFace = takeFace;
}
hunt();

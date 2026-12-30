// Option 3.3.0 of the mockup: the progress bar with no signs, and the signs hide behind the cards of the words. Now and then one peeps out from
// behind its card -- over the top, from a side or from under it -- or, in place of a peep, scampers over to the next card of its row. A press
// on a card opens it as ever, and the sign behind it makes off: under a card of the row above, or from the first row up into the progress
// bar, where it turns into the sign that stands there in 3.3. Which sign belongs to which element is the setting of 3.3.x; the signs of
// elements already lit, or already taken, or switched off, do not hide
(() => {
    const root = document.documentElement;
    // (the letter of 14 and the summary of 15 hide whether or not the signs of the bar do)
    const on = () => root.dataset.hunt === '1' || !!root.dataset.letter || !!root.dataset.daysign;
    // The card each sign of a set hides behind: title -> Map(sign -> place of the card among the set's cards)
    const where = new Map();
    const flying = new Set();
    const SIZE = 19;
    const TALL = 20;
    const zoom = () => document.body.currentCSSZoom || 1;
    const titleOf = (card) => (card.querySelector('h4') || {}).textContent;
    const cardsOf = (set) => [...set.querySelectorAll('.set-words-bubbles .word-bubble-card')];
    const shown = (card) => !!card && card.style.display !== 'none' && card.offsetParent !== null;
    // (13.4: the letter is a sign of its own, an envelope, and stands for no element of the bar)
    const ENVELOPE = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2.5" fill="#fff6dd" stroke="#8a5a1f" stroke-width="1.6"/><path d="M3 7l9 7 9-7" fill="none" stroke="#8a5a1f" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="14.5" r="2.6" fill="#f0654f"/></svg>`;
    // (15: the summary of the day, a sheet of a calendar; drawn with paths only -- the pointer of the letter's plate is found by its rect)
    // (drawn after the ring of the card of the day, the owner, 29 December 2026: nine thick segments with narrow gaps, one of them at
    // the top, in the ring's own colours -- all filled, green answers and one missed -- and the gold card with its question
    // mark inside; the dark disc is the page the real ring stands on, so that it reads over the light word cards too)
    const DAY = (size) => {
        const arc = (colour, from, n) => `<circle cx="12" cy="12" r="9.3" pathLength="90" stroke="${colour}" stroke-dasharray="${Array.from({ length: n }, (_, i) => `8.3 ${i === n - 1 ? 90 - (n - 1) * 10 - 8.3 : 1.7}`).join(' ')}" stroke-dashoffset="${-(from * 10 + 0.85)}"/>`;

        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11.8" fill="#112b3b"/><g fill="none" stroke-width="2.5" transform="rotate(-90 12 12)">${arc('#4fd1a5', 0, 8)}${arc('#ef6f5a', 8, 1)}</g><rect x="6.6" y="7.9" width="10.8" height="8.4" rx="2.1" fill="#f2b807"/><path d="M10.5 10.9c0-.9.65-1.45 1.55-1.45s1.5.55 1.5 1.35c0 .65-.35.95-.85 1.3-.45.3-.65.55-.65 1.05" fill="none" stroke="#3a2a12" stroke-width="1.25" stroke-linecap="round"/><circle cx="12.05" cy="14.6" r=".8" fill="#3a2a12"/></svg>`;
    };
    // The two that stand for no element of the bar: they stay among the words
    const loose = (kind) => kind === 'letter' || kind === 'day';
    const sign = (kind, size) => (kind === 'day' ? DAY(size) : kind === 'letter' ? ENVELOPE(size) : window.__signSvg(kind, size, (window.__signColours || {})[kind] || '#ffd23f', 1));
    // Under 13.4 it wanders among the words of the first set until it has been caught and opened
    const letterHere = (title) => !!root.dataset.letter && !window.__letterRead && titleOf(document.querySelector('.set-card') || document.body) === title;

    /*
     * The hunt of the option 13 (the owner, 28 December 2026). A word whose timer runs has a dashed line round it, and no sign gets under
     * such a card. A sign bared by a press makes for a card next to its own only -- it cannot leap over one -- and may first try a dashed
     * one and bounce off its edge. With dashed cards all round, it dashes about and stays on the empty spot; the card coming back with a
     * timer slaps it,
     * turns over with the sign on its face, and a press on it gives the achievement
     */
    const chasing = () => on() && !!root.dataset.chase;
    const timed = (card) => !!card.querySelector(':scope > .bubble-timer-badge');
    const wordOf = (card) => (card.querySelector('.bubble-word-text') || {}).textContent || '';
    // A sign left with nowhere to go: title:kind -> the card (its word, or its place where no word is shown) and how far things have got
    const stranded = new Map();

    // The signs of a set that have to hide: the elements that are not lit, one sign to an element -- and the letter, where it lives
    const dayHere = (title) => !!root.dataset.daysign && !window.__dayFound && titleOf(document.querySelector('.set-card') || document.body) === title;
    const hiding = (title) => (letterHere(title) ? ['letter'] : []).concat(dayHere(title) ? ['day'] : [], root.dataset.hunt === '1' ? barSigns(title) : []);
    const barSigns = (title) => {
        const state = (window.__barState || {})[title];
        if (!state || !state.ringed) return [];
        const dots = new Set();
        return Object.entries(window.__barIcons || {}).filter(([_, dot]) => {
            const key = title + ':' + dot;
            // Element 13 is under the percent in the new bar: nowhere to run to
            if ((window.__barOff || {})[_] || dot < 1 || dot > 12 || dot <= state.lit || dots.has(dot) || window.__barReturned.has(key) || window.__barCollected.has(key)) return false;
            dots.add(dot);
            return true;
        }).map(([kind]) => kind);
    };

    // Where the peeker stands for each side of its card: a little window just outside that edge (`pos`), and how far the sign inside it is moved
    // to be out of sight, which is back into the card (`hid`). `turn` leans the sign the way it looks out: head down from under the card
    const SIDES = {
        top: { turn: 0, hid: [0, TALL], out: (d) => [0, d] },
        bottom: { turn: 180, hid: [0, -TALL], out: (d) => [0, -d] },
        left: { turn: -42, hid: [TALL, 0], out: (d) => [d, 0] },
        right: { turn: 42, hid: [-TALL, 0], out: (d) => [-d, 0] },
        // (the top right corner: only for a look towards the sound of a bar, whose percent stands up there)
        corner: { turn: 45, hid: [-TALL, TALL], out: (d) => [-d * 0.7, d * 0.7] }
    };
    const shift = ([x, y], turn) => `translate(${x}px, ${y}px) rotate(${turn}deg)`;
    const stand = (peeker, card) => {
        const side = peeker.__side;
        if (side === 'corner') {
            // (the window reaches over the card: what is in there is behind it anyway, and the sign comes out from under the very corner)
            const box = SIZE + 8;
            peeker.style.left = Math.round(card.offsetLeft + card.offsetWidth - box * 0.6) + 'px';
            peeker.style.top = Math.round(card.offsetTop - box * 0.62) + 'px';
            peeker.style.width = box + 'px';
            peeker.style.height = box + 'px';
            peeker.firstChild.style.transform = shift(SIDES.corner.hid, SIDES.corner.turn);
            peeker.dataset.card = String(cardsOf(card.closest('.set-card')).indexOf(card));
            return;
        }
        const flat = side === 'top' || side === 'bottom';
        const wide = flat ? SIZE + 6 : TALL;
        const high = flat ? TALL : SIZE + 2;
        const along = card.offsetLeft + card.offsetWidth * peeker.__along - wide / 2;
        const middle = card.offsetTop + (card.offsetHeight - high) / 2;
        const left = Math.round(flat ? along : side === 'left' ? card.offsetLeft - wide + 1 : card.offsetLeft + card.offsetWidth - 1) + 'px';
        const top = Math.round(!flat ? middle : side === 'top' ? card.offsetTop - high + 1 : card.offsetTop + card.offsetHeight - 1) + 'px';
        const set = (name, value) => { if (peeker.style[name] !== value) peeker.style[name] = value; };
        set('left', left);
        set('top', top);
        set('width', wide + 'px');
        set('height', high + 'px');
        peeker.firstChild.style.transform = shift(SIDES[side].hid, SIDES[side].turn);
        // The card it is behind, for the trying out
        peeker.dataset.card = String(cardsOf(card.closest('.set-card')).indexOf(card));
    };

    // A black line round a sign: without it a sign over a card of its own colour is hardly seen
    const OUTLINE = ['0.5px 0', '-0.5px 0', '0 0.5px', '0 -0.5px'].map((at) => `drop-shadow(${at} 0 var(--sign-line, #000))`).join(' ');

    // While it looks out, the sign lies over the neighbouring cards, to be seen the better, and only its own card is over it: for that time
    // the card is lifted above the rest and the sign put just below it. Several signs may be out at once (at a curious sound all of them
    // are), so the lifted ones are stacked as they lie: a lower row over an upper one, and in a row the left over the right, the way the
    // signs look then. With one height for all of them a sign from a lower row was covered by the lifted card of the row above
    const lifted = new Set();
    const restack = () => {
        const cards = [...new Set([...lifted].map((one) => one.card))]
            .sort((a, b) => (Math.abs(a.offsetTop - b.offsetTop) > 10 ? a.offsetTop - b.offsetTop : b.offsetLeft - a.offsetLeft));
        // (two steps to a card, the sign under its own; few enough to stay under what flies over the page)
        cards.forEach((card, i) => { card.style.zIndex = String(13 + 2 * i); });
        lifted.forEach((one) => { one.el.style.zIndex = String(12 + 2 * cards.indexOf(one.card)); });
    };
    const peekOver = (card, el, ms) => {
        if (!card.__lifts) {
            card.__z = card.style.zIndex;
            card.__lifts = 0;
        }
        card.__lifts++;
        const one = { card, el };
        lifted.add(one);
        restack();
        setTimeout(() => {
            lifted.delete(one);
            el.style.zIndex = '-1000';
            if (!--card.__lifts) card.style.zIndex = card.__z;
            restack();
        }, ms);
    };

    // One look out: from behind the card, at a side taken at random, a little further or less, and back. Mostly it only looks; only a long freeze gets one sway
    // (the owner, 28 December 2026). For as long as it feels like: often a quick glance, never longer than a second and a half
    // `brief` is what is seen just after a run: it does not put its head out, only its edge flickers there -- it has only just got away
    // `keen` is a look towards a curious sound: 'sniff' is longer and further out; 'glance' is one quick look and gone
    const peep = (peeker, card, from, brief, keen) => {
        if (winded(peeker.closest('.set-card'), peeker.dataset.kind)) return;
        const mates = [...card.parentElement.querySelectorAll(':scope > .sign-peek')].filter((el) => el.dataset.card === peeker.dataset.card);
        const names = mates.length > 1 ? ['top', 'bottom'] : ['top', 'bottom', 'left', 'right'];
        peeker.__side = from || names[Math.floor(Math.random() * names.length)];
        // (towards a sound they take the whole of the top edge, corners and all; several on one card spread from corner to corner)
        const spread = (n, of) => n / (of - 1) + (0.5 - n / (of - 1)) * Math.random() * 0.3;
        peeker.__along = keen ? (mates.length > 1 ? spread(mates.indexOf(peeker), mates.length) : Math.random())
            : mates.length > 1 ? 0.5 + beside(mates.indexOf(peeker), mates.length) / card.offsetWidth : 0.28 + Math.random() * 0.44;
        stand(peeker, card);
        const long = brief ? 230 + Math.random() * 110 : keen === 'sniff' ? 1300 + Math.random() * 600 : keen ? 900 + Math.random() * 400 : 600 + Math.random() * 900;
        peekOver(card, peeker, long);
        const side = SIDES[peeker.__side];
        const d = keen === 'sniff' ? 1 + Math.random() * 2 : 2 + Math.random() * 5;
        const far = side.out(d);
        // (a flicker: a few pixels out of the whole height of the sign's box)
        const show = 0.2 + Math.random() * 0.08;
        // (towards a sound it does not come out so far: about three quarters of the way)
        const part = brief ? show : keen ? 0.68 + Math.random() * 0.12 : 1;
        const reach = side.hid.map((v, n) => v + (far[n] - v) * part);
        // (out and back take their own time whatever the stay: a long look is not a slow one. Each way has a speed of its own, taken at
        // random: one pops out and creeps back, another peers out slowly and whips away. A flicker is quick both ways)
        const pace = () => (brief ? 130 : 150 + Math.random() * 400);
        const rise = Math.min(brief ? 0.45 : 0.4, pace() / long);
        const fall = Math.min(brief ? 0.45 : 0.4, pace() / long);
        // (frozen there long enough, it sways once: to one side and back)
        const sway = [];
        if (!brief && long >= 900) {
            const lean = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 5);
            const half = Math.min(0.5 - Math.max(rise, fall), 170 / long);
            [[-half, 0], [0, lean], [half, 0]].forEach(([at, turn]) => sway.push({ transform: shift(reach, side.turn + turn), offset: 0.5 + at }));
        }
        peeker.firstChild.getAnimations().forEach((old) => old.cancel());
        peeker.firstChild.animate([
            { transform: shift(side.hid, side.turn) },
            { transform: shift(reach, side.turn), offset: rise },
            ...sway,
            { transform: shift(reach, side.turn), offset: 1 - fall },
            { transform: shift(side.hid, side.turn) }
        ], { duration: long, easing: 'ease-in-out' });
    };

    // (18: one that has been run and has not rested since lies low -- it neither looks out nor moves house of its own accord (the owner,
    // 29 December 2026). `runs` and `ranAt` are the chase's, further down)
    const winded = (set, kind) => {
        const key = set && titleOf(set) + ':' + kind;
        return !!root.dataset.peek && runs.has(key) && performance.now() - ranAt.get(key) < REST;
    };

    // When the reader last pressed anything: the signs keep still under their cards for a while after it, and while a card is open
    let pressed = 0;
    document.addEventListener('pointerdown', () => { pressed = performance.now(); }, true);
    const busy = () => !!document.querySelector('.word-card-overlay');

    const later = (peeker, wait) => {
        clearTimeout(peeker.__timer);
        peeker.__timer = setTimeout(() => {
            if (!peeker.isConnected) return;
            const set = peeker.closest('.set-card');
            const card = set && cardsOf(set)[Number(peeker.dataset.card)];
            if (!card || busy()) { later(peeker, 2000 + Math.random() * 3000); return; }
            // Now and then, left to itself, it moves house instead of looking out
            if (performance.now() - pressed > 4000 && Math.random() < 0.45 && scamper(set, peeker, card)) return;
            peep(peeker, card);
            later(peeker, 3500 + Math.random() * 7000);
        }, wait);
    };

    // A curious sound (the wave of a bar, run by a press on its percent): every sign in hiding looks out to see what it is, each in its own
    // way. Some are out as the wave starts, some when it is half way along, some when it has all but reached the percent; some stay to sniff
    // at it, others only glance and are gone. The three moments are dealt round in a random order, so that each of them has its takers
    window.__signsCurious = () => {
        const all = [...document.querySelectorAll('.set-card .sign-peek')]
            .map((peeker) => ({ peeker, order: Math.random() }))
            .sort((a, b) => a.order - b.order);
        all.forEach(({ peeker }, i) => {
            const set = peeker.closest('.set-card');
            const card = cardsOf(set)[Number(peeker.dataset.card)];
            if (!shown(card)) return;

            // (the start, the middle and the end of the wave, in milliseconds from the press: from, and how much further at random)
            const [from, spread] = [[0, 100], [240, 180], [560, 380]][i % 3];
            clearTimeout(peeker.__timer);
            peeker.__timer = setTimeout(() => {
                if (!peeker.isConnected) return;
                // (out of the top edge only, towards the bar the sound comes from: the owner, 28 December 2026)
                if (!busy()) peep(peeker, card, 'top', false, Math.random() < 0.55 ? 'sniff' : 'glance');
                later(peeker, 3500 + Math.random() * 7000);
            }, from + Math.random() * spread);
        });
    };

    const keepLetter = () => {
        const gear = document.getElementById('settings-btn');
        let icon = document.querySelector('.letter-kept');
        if (!root.dataset.letter || !window.__letterKept || !gear) { if (icon) icon.remove(); return; }
        if (icon && icon.nextElementSibling === gear) return;
        if (!icon) {
            icon = document.createElement('button');
            icon.type = 'button';
            icon.className = 'letter-kept';
            const ru = typeof tr !== 'function' || tr('onbNew') === 'новое';
            icon.setAttribute('aria-label', ru ? 'Письмо от разработчика' : 'A letter from the developer');
            icon.title = icon.getAttribute('aria-label');
            icon.innerHTML = ENVELOPE(23);
            icon.onclick = () => openLetter(icon);
        }
        gear.before(icon);
    };

    const sync = () => {
        keepLetter();
        // The contour of the signs is the colour of the ground the words of a set lie on (the theme's own), for every sign wherever it is
        const ground = document.querySelector('.set-card');
        if (ground) document.documentElement.style.setProperty('--sign-line', getComputedStyle(ground).backgroundColor);
        document.querySelectorAll('.set-card').forEach((set) => {
            const box = set.querySelector('.set-words-bubbles');
            if (!box) return;
            const old = new Map([...box.querySelectorAll(':scope > .sign-peek')].map((el) => [el.dataset.kind, el]));
            if (!on() || !window.__signSvg) { old.forEach((el) => el.remove()); return; }
            const title = titleOf(set);
            const cards = cardsOf(set);
            const wanted = hiding(title);
            const held = holdStranded(set, title, box, cards, wanted);
            if (!where.has(title)) where.set(title, new Map());
            const map = where.get(title);
            [...map.keys()].forEach((kind) => { if (!wanted.includes(kind)) map.delete(kind); });
            wanted.forEach((kind) => {
                if (flying.has(title + ':' + kind) || stranded.has(title + ':' + kind)) return;
                // A card folded away (or gone) gives up its sign, which finds another
                const fits = (card) => shown(card) && !(chasing() && (timed(card) || held.has(card)));
                if (!fits(cards[map.get(kind)])) {
                    map.delete(kind);
                    const taken = new Set(map.values());
                    const free = cards.map((_, i) => i).filter((i) => fits(cards[i]) && !taken.has(i));
                    if (!free.length) return;
                    map.set(kind, free[Math.floor(Math.random() * free.length)]);
                }
                let peeker = old.get(kind);
                if (!peeker) {
                    peeker = document.createElement('span');
                    peeker.className = 'sign-peek';
                    peeker.dataset.kind = kind;
                    peeker.__along = 0.28 + Math.random() * 0.44;
                    peeker.__side = 'top';
                    peeker.innerHTML = `<span>${sign(kind, SIZE)}</span>`;
                    stand(peeker, cards[map.get(kind)]);
                    box.append(peeker);
                    later(peeker, 600 + Math.random() * 6000);
                } else {
                    stand(peeker, cards[map.get(kind)]);
                }
                old.delete(kind);
            });
            old.forEach((el) => el.remove());
        });
    };

    const middle = (el) => el.offsetLeft + el.offsetWidth / 2;

    // The sign has arrived behind a card: it is put there, and looks out at once if asked, so that it is seen where it went
    const settle = (set, title, kind, index, soon) => {
        flying.delete(title + ':' + kind);
        if (!where.has(title)) return;
        where.get(title).set(kind, index);
        sync();
        const peeker = set.querySelector(`.sign-peek[data-kind="${kind}"]`);
        if (peeker) later(peeker, soon);
    };

    // A layer over the whole page (but under the opened card of a word) for a sign on the move. It had a hole where the pressed card
    // lay, for the sign to come out from under it -- but the card has gone from there by then, and the hole cut the sign by the outline
    // of nothing. The units are the page's own (it is zoomed)
    const layer = (inner) => {
        const z = zoom();
        const root = document.createElement('span');
        root.style.cssText = `position: fixed; left: 0; top: 0; width: ${Math.ceil(innerWidth / z)}px; height: ${Math.ceil(innerHeight / z)}px; z-index: 90; pointer-events: none;`;
        const runner = document.createElement('span');
        runner.className = 'sign-run';
        runner.style.cssText = 'position: absolute; left: 0; top: 0; display: grid;';
        runner.innerHTML = inner;
        root.append(runner);
        document.body.append(root);
        return { root, runner };
    };
    // The place of a card in those units: its edges, and where the sign stands (its corner) to be in the middle of it, out of sight
    const place = (card) => {
        const z = zoom();
        const r = card.getBoundingClientRect();
        const box = { left: r.left / z, top: r.top / z, right: r.right / z, bottom: r.bottom / z };
        box.x = (box.left + box.right) / 2 - SIZE / 2;
        box.y = (box.top + box.bottom) / 2 - SIZE / 2;
        return box;
    };
    const at = (x, y, turn, size) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${size})`;

    // A card knocked from below as a sign, caught out by a press, gets in under it: a hop up and back (seen through the veil, so not too
    // small). One that moves house of its own accord slips in without a knock
    const hop = (card) => card.animate([{ translate: '0 0' }, { translate: '0 -8px', offset: 0.35 }, { translate: '0 3px', offset: 0.7 }, { translate: '0 0' }], { duration: 240, easing: 'ease-out' });

    // The cards a sign would rather run to, of those it can: a new word before one due for a repeat, that before one still waiting for its
    // time, and any of them before one the person has just opened (the owner, 29 December 2026)
    const opened = new Set();
    const rank = (set, el) => {
        const title = titleOf(set);
        const word = wordOf(el);
        const data = typeof store !== 'undefined' && store.sets().find((one) => String(one.id) === set.dataset.setId);
        const found = data && (data.words || []).find((one) => one.original === word);
        const progress = found && spacedRepetitions.getWordProgress(found);
        const state = !progress ? 1 : !progress.stage ? 0 : Date.now() >= progress.nextRepetition ? 1 : 2;
        return state + (opened.has(title + ':' + word) ? 3 : 0);
    };
    const preferred = (set, list) => {
        const ranks = list.map(({ el }) => rank(set, el));
        const least = Math.min(...ranks);
        return list.filter((_, n) => ranks[n] === least);
    };

    // To a neighbour in the same row, of its own accord: out from under its card, a flicker through the gap and in under the other
    const scamper = (set, peeker, from) => {
        const title = titleOf(set);
        const kind = peeker.dataset.kind;
        if (winded(set, kind)) return false;
        const cards = cardsOf(set);
        const row = cards.map((el, i) => ({ el, i })).filter(({ el }) => shown(el) && el.offsetTop === from.offsetTop);
        const here = row.findIndex(({ el }) => el === from);
        const taken = new Set(where.get(title).values());
        // A card with no sign behind it first; with more signs than cards to spare, two may share one for a while
        const beside = [row[here - 1], row[here + 1]].filter(Boolean).filter((one) => !(chasing() && timed(one.el)));
        const free = beside.filter((one) => !taken.has(one.i));
        const near = preferred(set, free.length ? free : beside);
        if (!near.length) return false;
        const to = near[Math.floor(Math.random() * near.length)];
        flying.add(title + ':' + kind);
        clearTimeout(peeker.__timer);
        peeker.remove();
        // In the measure of the words themselves, where the sign runs: under every card of them, so that a card covers it whatever it is doing
        // at the moment (a ready one jumps and swells), which holes cut in a layer over the page could not follow
        const box = (el) => ({ left: el.offsetLeft, top: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight,
            x: el.offsetLeft + (el.offsetWidth - SIZE) / 2, y: el.offsetTop + (el.offsetHeight - SIZE) / 2 });
        const a = box(from);
        const b = box(to.el);
        const way = b.x > a.x ? 1 : -1;
        // Never from middle to middle (on long cards that is a long run in the open): from just inside the edge facing the neighbour to just
        // inside the neighbour's nearest one, so that all that is seen is a flicker in the gap between the two
        const near1 = (box, side) => (side > 0 ? box.right - SIZE - 1 : box.left + 1);
        const gap = (way > 0 ? (a.right + b.left) / 2 : (a.left + b.right) / 2) - SIZE / 2;
        const rand = (lo, hi) => lo + Math.random() * (hi - lo);
        const level = (box, name) => (name === 'top' ? box.top + 1 : name === 'bottom' ? box.bottom - SIZE - 1 : box.y);
        // By which way: a hop over the corners, a duck under them, straight through the gap, or a longer leap from the top edge of one card
        // to the top edge of the other (or from the bottom to the bottom). The last two start and end a way in from the facing sides, by the
        // share `inset` of each card's length -- not from the middle, but from the part that looks where it is going
        const [from0, to0, over, inset] = [
            ['top', 'top', -rand(7, 12), 0],
            ['bottom', 'bottom', rand(7, 12), 0],
            ['middle', 'middle', rand(-4, 4), 0],
            ['top', 'top', -rand(20, 28), rand(0.2, 0.35)],
            ['bottom', 'bottom', rand(20, 28), rand(0.2, 0.35)]
        ][Math.floor(Math.random() * 5)];
        const x0 = near1(a, way) - way * (a.right - a.left) * inset;
        const x1 = near1(b, -way) + way * (b.right - b.left) * inset;
        const y0 = level(a, from0);
        const y1 = level(b, to0);
        const turn = way * rand(10, 24);
        const dash = rand(380, 1150);
        // It never runs blind: first it looks out over (or under) its own card by the corner it means to leave by, holds still there
        // (no looking about: no sway, the owner, 28 December 2026), ducks, and only then dashes -- or, now and then, thinks better of it
        const wary = rand(550, 1450);
        const back = Math.random() < 0.15;
        const under = from0 === 'bottom';
        const out = under ? a.bottom - rand(7, 9) : a.top - SIZE + rand(7, 9);
        const look = x0 - way * rand(0, 4);
        const head = under ? 180 : 0;
        const total = back ? wary : wary + dash;
        const when = (part) => wary * part / total;
        const steps = [
            { transform: at(look, level(a, under ? 'bottom' : 'top'), head, 0.85), offset: 0, easing: 'ease-out' },
            { transform: at(look, out, head + turn * 0.35, 1), offset: when(0.2) },
            // (the same one sway while it holds still, if the hold is long enough)
            ...(wary >= 900 ? [[0.42, 0.35], [0.52, 1], [0.62, 0.35]].map(([part, lean]) => ({ transform: at(look, out, head + turn * lean, 1), offset: when(part), easing: 'ease-in-out' })) : []),
            { transform: at(look, out, head + turn * 0.35, 1), offset: when(0.78), easing: 'ease-in' },
            { transform: at(x0, y0, 0, 0.85), offset: when(1), easing: 'ease-in' }
        ];
        if (!back) {
            steps.push({ transform: at(gap, (y0 + y1) / 2 + over, turn, 1.05), offset: (wary + dash * 0.5) / total, easing: 'ease-out' });
            steps.push({ transform: at(x1, y1, 0, 0.85), offset: 1 });
        }
        const runner = document.createElement('span');
        runner.className = 'sign-run';
        runner.style.cssText = 'position: absolute; left: 0; top: 0; display: grid; z-index: -1000; pointer-events: none;';
        runner.innerHTML = sign(kind, SIZE);
        set.querySelector('.set-words-bubbles').append(runner);
        peekOver(from, runner, wary);
        // For the dash the two cards are lifted and the sign put just under them, over all the rest: it comes out from under the one and
        // goes in under the other, and a leap over the top is not hidden by the row above
        const ends = [from, to.el];
        const lift = back ? 0 : setTimeout(() => {
            ends.forEach((card) => { card.style.zIndex = '31'; });
            runner.style.zIndex = '30';
        }, wary + 5);
        runner.animate(steps, { duration: total, easing: 'linear', fill: 'forwards' }).finished.finally(() => {
            clearTimeout(lift);
            if (!back) {
                ends.forEach((card) => { card.style.zIndex = card.__z || ''; });
                restack();
            }
            runner.remove();
            settle(set, title, kind, back ? row[here].i : to.i, 1800 + Math.random() * 4000);
        });
        return true;
    };

    /*
     * A press on a card with a sign behind it: the card opens at once, as any card here does (see flip), and meanwhile the sign it has bared takes fright (SEEN: it jumps, shakes once) and dashes off under a
     * card above (DASH), which lifts a little to let it in, or from the first row into the bar. The page is dimmed as the card comes, the sign seen through the veil.
     * While it sits and runs the sign is an element lying under all the cards of the set (they are stacked from nought down, so it is put
     * far below them): no clipping, the cards themselves cover it.
     */
    const DIP = 70;
    const SEEN = 300;
    const DASH = 440;

    const hidden = (set, card, kind, along) => {
        const el = document.createElement('span');
        el.className = 'sign-run sign-under';
        el.innerHTML = sign(kind, SIZE);
        const x = card.offsetLeft + card.offsetWidth * along - SIZE / 2;
        const y = card.offsetTop + (card.offsetHeight - SIZE) / 2;
        el.style.cssText = `position: absolute; left: 0; top: 0; z-index: -1000; pointer-events: none; translate: ${x}px ${y}px;`;
        set.querySelector('.set-words-bubbles').append(el);
        return { el, x, y };
    };
    // Caught out: never quite the same way, and often with hardly any fright. It may be off at once (the most often), or give one start,
    // or freeze for a moment and stare, or twitch, or -- now and then -- have the whole of it: a crouch, a jump with a stretch and a shake
    // from side to side. While this lasts it lies over the cards (its own has fallen away), so that nothing of the jump is cut. Hands
    // back how long it lasts (nothing longer than the whole of it)
    const fright = (set, under) => {
        const icon = under.el.firstElementChild;
        const pose = (x, y, turn, wide, tall) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${wide}, ${tall})`;
        const dice = Math.random();
        const kind = dice < 0.3 ? 'none' : dice < 0.5 ? 'start' : dice < 0.65 ? 'stare' : dice < 0.85 ? 'twitch' : 'shake';
        const long = { none: 0, start: 100 + Math.random() * 50, stare: 140 + Math.random() * 110, twitch: 170 + Math.random() * 60, shake: SEEN }[kind];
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
            under.el.style.zIndex = '40';
            if (long) {
                icon.animate([
                    { transform: pose(0, 0, 0, 1, 1) },
                    ...moves.map(([x, y, turn, wide, tall, offset]) => ({ transform: pose(x, y, turn, wide, tall), offset })),
                    { transform: pose(0, 0, 0, 1, 1) }
                ], { duration: long, easing: 'linear' });
            }
            // (no squeak from one that does not stop to be frightened)
            if (long && window.__cardAnim !== 4 && typeof sfx !== 'undefined') sfx.note(kind === 'start' ? 30 : 60, 900, kind === 'start' ? 1900 : 1650, kind === 'shake' ? 0.11 : 0.07, 0.055, 'sine');
        }, DIP * 0.6);
        // Under the cards again for the dash
        setTimeout(() => { under.el.style.zIndex = '-1000'; }, DIP * 0.6 + long);
        return long;
    };

    /*
     * The dash of a caught mouse: it draws back for an instant, then is off all at once, faster and faster, stretched along its way and
     * jinking once on it, dust kicked up where it was, and it is gone under the card without slowing down
     */
    const WIND = 80;
    const RUN = 360;
    const scurry = (set, under, x1, y1, to) => {
        // (some draw back before they go, some do not; some are quicker than others, none slower)
        const wind = Math.random() < 0.4 ? 1 : WIND;
        const run = RUN * (0.7 + Math.random() * 0.3);
        const icon = under.el.firstElementChild;
        const x0 = under.x;
        const y0 = under.y;
        const length = Math.hypot(x1 - x0, y1 - y0) || 1;
        const ux = (x1 - x0) / length;
        const uy = (y1 - y0) / length;
        const angle = Math.atan2(uy, ux) * 180 / Math.PI;
        // Stretched (or squeezed) along its way, the drawing itself staying upright
        const shape = (long, wide, lean) => `rotate(${angle}deg) scale(${long}, ${wide}) rotate(${-angle}deg) rotate(${lean}deg)`;
        const spot = (x, y) => `${x}px ${y}px`;
        // To one side of its way and back, once
        const jink = (part, by) => spot(x0 + (x1 - x0) * part - uy * by, y0 + (y1 - y0) * part + ux * by);
        const back = spot(x0 - ux * 5, y0 - uy * 5);
        const way = ux >= 0 ? 1 : -1;
        icon.animate([{ transform: shape(1, 1, 0) }, { transform: shape(0.7, 1.3, -14 * way) }], { duration: wind, easing: 'ease-out', fill: 'forwards' });
        return under.el.animate([{ translate: spot(x0, y0) }, { translate: back }], { duration: wind, easing: 'ease-out', fill: 'forwards' }).finished.then(() => {
            // Over the cards that come after the one it makes for, and under that one
            under.el.style.zIndex = String((parseInt(to.style.zIndex, 10) || 0) - 1);
            if (typeof sfx !== 'undefined') sfx.note(0, 500, 1900, 0.13, 0.05, 'triangle');
            dust(set.querySelector('.set-words-bubbles'), x0, y0, ux, uy);
            // The card it makes for is knocked as the sign gets in under it, not before: a quick bob up and back. (The dash speeds up, so
            // it is at the card's edge late in its time)
            setTimeout(() => {
                hop(to);
            }, run * 0.85);
            icon.animate([
                { transform: shape(0.7, 1.3, -14 * way) },
                { transform: shape(1.7, 0.6, 16 * way), offset: 0.25 },
                { transform: shape(1.5, 0.7, -10 * way), offset: 0.45 },
                // (its own shape again well before it is under the card: stretched to the end, it stuck out over the card's top, bent out
                // of shape, and looked to be peeping out deformed)
                { transform: shape(1, 1, 0), offset: 0.75 },
                { transform: shape(1, 1, 0) }
            ], { duration: run, easing: 'linear', fill: 'forwards' });
            return under.el.animate([
                { translate: back },
                { translate: jink(0.18, 6), offset: 0.38 },
                { translate: jink(0.5, -5), offset: 0.66 },
                { translate: spot(x1, y1) }
            ], { duration: run, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' }).finished;
        });
    };
    // Three puffs left where it started from, drifting back and fading. `box` is what they are put in: the words of a set, or the page itself
    // (`where` = 'fixed', for a sign flying over it)
    const dust = (box, x, y, ux, uy, where = 'absolute') => {
        for (let i = 0; i < 3; i++) {
            const puff = document.createElement('span');
            const size = 4 + i * 1.5;
            const side = (i - 1) * 7;
            puff.className = 'sign-run';
            puff.style.cssText = `position: ${where}; left: ${x + SIZE / 2 - size / 2 - uy * side}px; top: ${y + SIZE / 2 - size / 2 + ux * side}px; width: ${size}px; height: ${size}px; border-radius: 50%; background: rgba(226, 232, 240, 0.85); z-index: ${where === 'fixed' ? 91 : 40}; pointer-events: none;`;
            box.append(puff);
            puff.animate([
                { transform: 'translate(0, 0) scale(0.5)', opacity: 0.9 },
                { transform: `translate(${-ux * (14 + i * 5)}px, ${-uy * (14 + i * 5)}px) scale(1.5)`, opacity: 0 }
            ], { duration: 320 + i * 60, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => puff.remove());
        }
    };

    const toRow = (set, title, kind, from, to, index) => {
        flying.add(title + ':' + kind);
        const next = 0.3 + Math.random() * 0.4;
        const under = hidden(set, from, kind, 0.3 + Math.random() * 0.4);
        const x1 = to.offsetLeft + to.offsetWidth * next - SIZE / 2;
        const y1 = to.offsetTop + (to.offsetHeight - SIZE) / 2;
        const startled = fright(set, under);
        setTimeout(() => {
            if (window.__ui) window.__ui.open();
            scurry(set, under, x1, y1, to).finally(() => {
                under.el.remove();
                if (window.__ui) window.__ui.land(0);
                settle(set, title, kind, index, 4000);
                // It looks out at once from where it has got to -- except in the top row of the words: there it lies low, and looks out in
                // its own time (settle), as popping up over that card straight away it seemed not to have hidden at all
                const top = Math.min(...cardsOf(set).filter(shown).map((card) => card.offsetTop));
                const peeker = set.querySelector(`.sign-peek[data-kind="${kind}"]`);
                if (peeker && to.offsetTop > top + to.offsetHeight / 2) peep(peeker, to, 'top', true);
            });
        }, DIP * 0.6 + startled);
    };

    // The cards next to this one: beside it in its row, and in the rows above and below those that stand over or under some of its length
    // (where none does, the nearest)
    const neighbours = (cards, card) => {
        const all = cards.map((el, i) => ({ el, i })).filter(({ el }) => shown(el));
        const tops = [...new Set(all.map(({ el }) => el.offsetTop))].sort((a, b) => a - b);
        const row = tops.indexOf(card.offsetTop);
        const inRow = (n) => all.filter(({ el }) => el.offsetTop === tops[n]).sort((a, b) => a.el.offsetLeft - b.el.offsetLeft);
        const own = inRow(row);
        const here = own.findIndex(({ el }) => el === card);
        const near = [own[here - 1], own[here + 1]].filter(Boolean);
        [row - 1, row + 1].filter((n) => n >= 0 && n < tops.length).forEach((n) => {
            const line = inRow(n);
            const over = line.filter(({ el }) => el.offsetLeft < card.offsetLeft + card.offsetWidth && el.offsetLeft + el.offsetWidth > card.offsetLeft);
            near.push(...(over.length ? over : [...line].sort((a, b) => Math.abs(middle(a.el) - middle(card)) - Math.abs(middle(b.el) - middle(card))).slice(0, 1)));
        });
        return near;
    };
    // The card next in the same row that stands nearer `goal` across than this one and is not dashed; none means this is as near as it gets
    const closerTo = (set, cards, card, goal) => {
        if (!goal) return null;
        const at = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
        const row = cards.map((el, i) => ({ el, i })).filter(({ el }) => shown(el) && el.offsetTop === card.offsetTop).sort((a, b) => a.el.offsetLeft - b.el.offsetLeft);
        const here = row.findIndex(({ el }) => el === card);
        const off = (el) => Math.abs(at(el) - at(goal));
        return [row[here - 1], row[here + 1]].filter((one) => one && !timed(one.el) && off(one.el) < off(card))[0] || null;
    };
    // `toward` is the card it has already made up its mind for (on its way to the bar): no trying of dashed ones then
    const chaseAway = (set, title, kind, card, cards, bared, toward) => {
        const near = neighbours(cards, card);
        const taken = new Set(where.get(title).values());
        const open = near.filter(({ el }) => !timed(el));
        const shut = near.filter(({ el }) => timed(el)).sort(() => Math.random() - 0.5);
        const pool = preferred(set, open.filter(({ i }) => !taken.has(i)).length ? open.filter(({ i }) => !taken.has(i)) : open);
        const to = toward || pool[Math.floor(Math.random() * pool.length)];
        // (11.3: where it is making for is part of the way the card keeps clear of)
        if (to) spots.push(to.el);
        // With somewhere to go it sometimes tries a dashed card first; with nowhere, it flings itself at up to three of them
        const bumps = toward ? [] : to ? (Math.random() < 0.5 ? shut.slice(0, 1) : []) : shut.slice(0, 3);
        bumps.forEach(({ el }) => spots.push(el));
        // (18: each run in a row is slower than the last)
        const slow = 1 + 0.6 * Math.max(0, (runs.get(title + ':' + kind) || 1) - 1);
        flying.add(title + ':' + kind);
        const under = hidden(set, card, kind, bared);
        const home = [under.x, under.y];
        let here = home;
        const go = (spot, ms, easing) => {
            let frames = [{ translate: `${here[0]}px ${here[1]}px` }, { translate: `${spot[0]}px ${spot[1]}px` }];
            // (18, tired: it does not run straight -- it weaves from side to side, leaning, and drags on between one stumble and the next)
            if (slow > 1) {
                const [fx, fy] = here;
                const length = Math.hypot(spot[0] - fx, spot[1] - fy) || 1;
                const side = [-(spot[1] - fy) / length, (spot[0] - fx) / length];
                const wide = 2.6 * slow;
                frames = Array.from({ length: 25 }, (_, i) => {
                    const t = i / 24;
                    const along = t - 0.8 * Math.sin(Math.PI * 4 * t) / (Math.PI * 4);
                    const off = Math.sin(Math.PI * 5 * t) * Math.sin(Math.PI * t) * wide;
                    return { translate: `${fx + (spot[0] - fx) * along + side[0] * off}px ${fy + (spot[1] - fy) * along + side[1] * off}px`, rotate: `${Math.sin(Math.PI * 5 * t) * Math.sin(Math.PI * t) * 7 * slow}deg` };
                });
                easing = 'linear';
            }
            const run = under.el.animate(frames, { duration: ms, easing, fill: 'forwards' });
            here = spot;
            return run.finished;
        };
        const startled = fright(set, under);
        // (11.4: the card stepped aside goes on as the one the sign is running under starts its hop)
        let landed = null;
        if (to) hops.push(new Promise((done) => { landed = done; }));
        setTimeout(async () => {
            under.el.style.zIndex = '40';
            for (const { el } of bumps) {
                // As far as the edge of that card, on the straight line to its middle
                const dx = el.offsetLeft + el.offsetWidth / 2 - (home[0] + SIZE / 2);
                const dy = el.offsetTop + el.offsetHeight / 2 - (home[1] + SIZE / 2);
                const t = Math.max(0.15, 1 - Math.min((el.offsetWidth / 2 + SIZE / 3) / (Math.abs(dx) || 1), (el.offsetHeight / 2 + SIZE / 3) / (Math.abs(dy) || 1)));
                await go([home[0] + dx * t, home[1] + dy * t], 190 * slow, 'cubic-bezier(0.5, 0, 0.9, 0.6)');
                if (typeof sfx !== 'undefined') sfx.note(0, 260, 110, 0.09, 0.05, 'square');
                el.animate([{ translate: '0 0' }, { translate: `${Math.sign(dx) * 3}px ${Math.sign(dy) * 3}px` }, { translate: '0 0' }], { duration: 180 });
                under.el.firstElementChild.animate([{ transform: 'scale(1.4, 0.6)' }, { transform: 'rotate(-25deg)', offset: 0.5 }, { transform: 'none' }], { duration: 260 });
                await go(home, 170 * slow, 'ease-out');
            }
            if (to) {
                under.el.style.zIndex = String((parseInt(to.el.style.zIndex, 10) || 0) - 1);
                setTimeout(() => { hop(to.el); landed(); }, 250 * slow);
                await go([to.el.offsetLeft + (to.el.offsetWidth - SIZE) / 2, to.el.offsetTop + (to.el.offsetHeight - SIZE) / 2], 300 * slow, 'cubic-bezier(0.5, 0, 0.9, 0.6)');
                under.el.remove();
                settle(set, title, kind, to.i, 4000);
                return;
            }
            under.el.remove();
            flying.delete(title + ':' + kind);
            where.get(title).delete(kind);
            stranded.set(title + ':' + kind, { title, kind, word: wordOf(card), index: cards.indexOf(card), away: false, face: false, since: performance.now() });
            sync();
        }, DIP * 0.6 + startled);
    };

    // Where the `n`-th of `of` signs on one card stands, from the middle of it: side by side, none over another
    const beside = (n, of) => (n - (of - 1) / 2) * (SIZE + 1);
    const FACE_GAP = 1;
    // (how far from the card's sides the signs on its face keep)
    const FACE_EDGE = 4;
    // The signs turned up on the card: they cover the word, and the plate of a timer goes
    const putFace = (card, entries) => {
        // Each keeps the place it was given: one taken off the card leaves its place empty, and the rest do not move up
        if (entries.some((entry) => !entry.slot)) entries.forEach((entry, n) => { entry.slot = { n, of: entries.length }; });
        const places = Array.from({ length: entries[0].slot.of }, (_, n) => (entries.find((entry) => entry.slot.n === n) || {}).kind || '');
        let face = card.querySelector(':scope > .sign-face');
        if (face && face.dataset.kinds === places.join(' ')) return;
        if (!face) {
            face = document.createElement('span');
            face.className = 'sign-face';
            card.append(face);
        }
        face.dataset.kinds = places.join(' ');
        face.innerHTML = places.map((kind) => (kind ? sign(kind, SIZE).replace('<svg ', `<svg data-kind="${kind}" `) : `<span style="width: ${SIZE}px"></span>`)).join('');
        // Side by side while there is room; on a narrower card they overlap one another rather than be cut at its edges
        const signs = [...face.children];
        const over = signs.length > 1 ? Math.min(0, (card.offsetWidth - 2 * FACE_EDGE - signs.length * SIZE) / (signs.length - 1) - FACE_GAP) : 0;
        signs.forEach((one, n) => { one.style.flex = 'none'; one.style.marginLeft = n ? over + 'px' : ''; });
    };
    // The card has come back with a timer: it rises a little, slaps down on the signs, and turns over with them on its face
    const slap = async (card, entries, sitters) => {
        entries.forEach((entry) => { entry.face = 'turning'; });
        // (18: one that stopped because it could run no more is seen lying there for a moment before the card comes down on it)
        sitters.forEach((sitter) => {
            sitter.style.zIndex = '-1000';
            // (18: one lying on its side stays as it lies, under the card coming down on it)
            if (sitter.hasAttribute('data-tired')) return;
            sitter.firstElementChild.getAnimations().forEach((old) => old.cancel());
            sitter.firstElementChild.animate([{ transform: 'none' }, { transform: 'none', offset: 0.7 }, { transform: 'scale(1.8, 0.15)' }], { duration: 300, fill: 'forwards' });
        });
        await card.animate([{ translate: '0 -14px', scale: '1.15' }, { translate: '0 -18px', scale: '1.18', offset: 0.5 }, { translate: '0 0', scale: '1' }], { duration: 300, easing: 'ease-in' }).finished;
        sitters.forEach((sitter) => sitter.remove());
        // (the slap: a short burst of noise for the smack, a low thud under it)
        if (typeof sfx !== 'undefined') {
            sfx.pop(0, 0.5, 0.11);
            sfx.note(0, 190, 60, 0.14, 0.16, 'sine');
        }
        await card.animate([{ scale: '1.2 0.7' }, { scale: '1 1' }], { duration: 160, easing: 'ease-out' }).finished;
        await card.animate([{ rotate: '1 0 0 0deg' }, { rotate: '1 0 0 90deg' }], { duration: 170, easing: 'ease-in' }).finished;
        entries.forEach((entry) => { entry.face = true; });
        if (card.isConnected) putFace(card, entries);
        card.animate([{ rotate: '1 0 0 -90deg' }, { rotate: '1 0 0 0deg' }], { duration: 210, easing: 'ease-out' });
        sync();
    };
    // (cards turned through by a swipe slap nothing: a sign left out in the open slips under its card, as under one put back with no timer)
    window.__passOver = (set) => {
        if (!set) return;
        const title = titleOf(set);
        const cards = cardsOf(set);
        [...stranded.entries()].forEach(([key, entry]) => {
            if (entry.title !== title || entry.face) return;
            const card = cards.find((el) => entry.word && wordOf(el) === entry.word) || cards[entry.index];
            stranded.delete(key);
            if (card && where.has(title)) where.get(title).set(entry.kind, cards.indexOf(card));
        });
        sync();
    };
    // What the stranded signs of a set look like now; hands back the cards they are on
    const holdStranded = (set, title, box, cards, wanted) => {
        const on = new Map();
        const sitters = new Map([...box.querySelectorAll(':scope > .sign-sit')].map((el) => [el.dataset.kind, el]));
        [...stranded.values()].filter((entry) => entry.title === title).forEach((entry) => {
            const { kind } = entry;
            if (!chasing() || !wanted.includes(kind)) { stranded.delete(title + ':' + kind); return; }
            const card = cards.find((el) => entry.word && wordOf(el) === entry.word) || cards[entry.index];
            if (!shown(card)) return;
            // Back without a timer (a mistake, or put away by a press beside it): no slap, the sign hides under it as before
            if (!entry.face && !entry.tired && !timed(card) && !busy() && (entry.away || performance.now() - entry.since > 1500) && card.style.visibility !== 'hidden') {
                stranded.delete(title + ':' + kind);
                if (where.has(title)) where.get(title).set(kind, cards.indexOf(card));
                return;
            }
            if (!on.has(card)) on.set(card, []);
            on.get(card).push(entry);
        });
        box.querySelectorAll('.sign-face').forEach((face) => { if (!on.has(face.parentElement)) face.remove(); });
        on.forEach((entries, card) => {
            const mine = entries.map((entry) => sitters.get(entry.kind));
            entries.forEach((entry) => sitters.delete(entry.kind));
            if (entries.some((entry) => entry.face === 'turning')) return;
            if (entries.every((entry) => entry.face === true)) {
                putFace(card, entries);
                mine.forEach((el) => el && el.remove());
                return;
            }
            if (busy()) entries.forEach((entry) => { entry.away = true; });
            // (the card is back once the opened one has gone; the wait is for a press that opened nothing)
            else if (entries.every((entry) => entry.away || performance.now() - entry.since > 1500) && card.style.visibility !== 'hidden') { slap(card, entries, mine.filter(Boolean)); return; }
            entries.forEach((entry, n) => {
                let one = mine[n];
                if (!one) {
                    one = document.createElement('span');
                    one.className = 'sign-run sign-under sign-sit';
                    one.dataset.kind = entry.kind;
                    one.innerHTML = sign(entry.kind, SIZE);
                    if (entry.tired) one.setAttribute('data-tired', '');
                    box.append(one);
                }
                const translate = `${card.offsetLeft + (card.offsetWidth - SIZE) / 2 + beside(n, entries.length)}px ${card.offsetTop + (card.offsetHeight - SIZE) / 2}px`;
                one.style.cssText = `position: absolute; left: 0; top: 0; z-index: 1; pointer-events: none; translate: ${translate};`;
            });
        });
        sitters.forEach((el) => el.remove());
        return new Set(on.keys());
    };

    // Into the bar: off at once, up to its element -- but it may first ram elements other signs already sit in, bouncing off each, before
    // it finds its own, shrinks and loses its colour, and is the sign of the bar from then on. The element is given its sign
    // where it stands, without the sets being drawn anew: the card of the word is opened after this
    const toBar = async (set, title, kind, from, seen) => {
        const dot = window.__barIcons[kind];
        const steps = [...set.querySelectorAll('.set-progress-step')];
        const step = steps[dot - 1];
        if (!step) { flying.delete(title + ':' + kind); return; }
        flying.add(title + ':' + kind);
        const z = zoom();
        const a = place(from);
        // (from where it was seen behind the sunk card)
        let here = seen ? [seen[0], seen[1]] : [a.x, a.y];
        let lean = 0;
        let size = 1;
        const centre = (el) => {
            const b = el.getBoundingClientRect();
            return [(b.left + b.width / 2) / z - SIZE / 2, (b.top + b.height / 2) / z - SIZE / 2];
        };
        // The ink of the empty elements of this set (their ring): what the sign turns into
        const ink = (getComputedStyle(step).boxShadow.match(/rgba?\([^)]*\)/) || ['rgba(155, 180, 193, 0.6)'])[0];
        const { root, runner } = layer(`<span style="grid-area: 1 / 1;">${sign(kind, SIZE)}</span><span style="grid-area: 1 / 1; opacity: 0;">${window.__signSvg(kind, SIZE, ink, 1)}</span>`);
        const pose = ([x, y], turn, k) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${k})`;
        runner.style.transform = pose(here, lean, size);
        // One leg of the way: from where it is to a new spot
        const go = (to, turn, k, duration, easing) => {
            // Every leg starts or turns sharply, and kicks up dust behind it
            const length = Math.hypot(to[0] - here[0], to[1] - here[1]) || 1;
            dust(document.body, here[0], here[1], (to[0] - here[0]) / length, (to[1] - here[1]) / length, 'fixed');
            const run = runner.animate([{ transform: pose(here, lean, size) }, { transform: pose(to, turn, k) }], { duration: duration, easing: easing, fill: 'forwards' });
            here = to;
            lean = turn;
            size = k;
            return run.finished;
        };
        const rush = 'cubic-bezier(0.45, 0.05, 0.85, 0.6)';
        const way = (x) => (x >= here[0] ? 1 : -1);
        // It never rams an empty element. Where other signs sit close by (within three places -- it does not fling about the whole bar),
        // half the time it first tries those taken ones -- one to three of them, coming up to its own last -- and the other half goes
        // straight to its place
        const taken = steps.filter((el, i) => i !== dot - 1 && Math.abs(i - (dot - 1)) <= 3 && el.offsetWidth && el.querySelector('svg'));
        const misses = [];
        if (taken.length && Math.random() < 0.5) {
            const far = (el) => Math.abs(steps.indexOf(el) - (dot - 1));
            const count = 1 + Math.floor(Math.random() * Math.min(3, taken.length));
            // (some of them it rams twice running; no more than four bumps in all, the nearest kept: faster than that they are not seen)
            misses.push(...taken.sort((p, q) => far(p) - far(q)).slice(0, count).reverse().flatMap((el) => (Math.random() < 0.5 ? [el, el] : [el])).slice(-4));
        }
        const tries = misses.length;
        // Fear grows with every miss: each leg, the bounce and the last dash are quicker than the ones before
        const haste = (i) => Math.pow(0.62, i);
        for (let i = 0; i < tries; i++) {
            const wrong = misses[i];
            const [x, y] = centre(wrong);
            const side = way(x);
            await go([x, y + 3], 24 * side, 0.8, 300 * haste(i), rush);
            // Bumps into it: the element shudders, the sign is thrown back down and staggers
            if (typeof sfx !== 'undefined') sfx.note(0, 260 - i * 20, 110, 0.09, 0.05, 'square');
            wrong.animate([{ translate: '0 0' }, { translate: `${2 * side}px -3px` }, { translate: `${-2 * side}px 1px` }, { translate: '0 0' }], { duration: 200 * haste(i) });
            await go([x - 6 * side, y + 20], -28 * side, 1, 170 * haste(i), 'ease-out');
        }
        const [x1, y1] = centre(step);
        const side = way(x1);
        const last = 280 * haste(tries);
        runner.children[0].animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: last, fill: 'forwards' });
        runner.children[1].animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: last, fill: 'forwards' });
        await go([x1, y1], 10 * side, 11 / SIZE, last, rush);
        root.remove();
        window.__barReturned.add(title + ':' + dot);
        if (where.has(title)) where.get(title).delete(kind);
        flying.delete(title + ':' + kind);
        if (window.__ui) window.__ui.reach();
        const now = [...document.querySelectorAll('.set-card')].find((el) => titleOf(el) === title);
        const arrived = now && now.querySelectorAll('.set-progress-step')[dot - 1];
        if (!arrived) return;
        if (!arrived.querySelector('svg')) {
            arrived.style.boxShadow = 'none';
            arrived.style.background = 'transparent';
            arrived.style.display = 'grid';
            arrived.style.placeItems = 'center';
            arrived.style.overflow = 'visible';
            arrived.innerHTML = window.__signSvg(kind, 11, ink, 1);
        }
        arrived.animate([{ transform: 'scale(1)' }, { transform: 'scale(2.2)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 600, easing: 'ease-out' });
    };

    // What the opening card does when a sign is behind it (catalog.js asks as it opens one): see __leaf
    let leaf = null;
    // Where the signs making off from the pressed card are seen: that card, and what each makes for
    let spots = [];
    let sent = [];
    let hops = [];
    // The card last pressed, and a copy of it laid over the page exactly where it is
    let pressedCard = null;
    // (five for the trying of it, 29 December 2026; the owner means to raise it)
    const RUNS = 5;
    // (how long one that can run no more takes to be down: sign-end below; it starts already in mid-breath, or there is a still moment first)
    const FALL = 2450;
    const REST = 10000;
    const ranAt = new Map();
    const runs = new Map();
    const twin = (card) => {
        if (!card || !card.isConnected) return null;
        const z = zoom();
        const r = card.getBoundingClientRect();
        const look = getComputedStyle(card);
        const copy = card.cloneNode(true);
        ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'color'].forEach((name) => { copy.style[name] = look[name]; });
        Object.assign(copy.style, {
            position: 'fixed', left: `${r.left / z}px`, top: `${r.top / z}px`, width: `${r.width / z}px`, height: `${r.height / z}px`,
            margin: '0', animation: 'none', transform: 'none', translate: 'none', visibility: 'visible', zIndex: '101', pointerEvents: 'none'
        });
        copy.classList.remove('word-bubble-card');
        // (its ragged edge goes by its place among the words, which the copy no longer has)
        copy.style.setProperty('--bubble-edge', look.getPropertyValue('--bubble-edge'));
        document.body.append(copy);
        return copy;
    };

    // A card coming out of the words, with a sign behind it or not: one even movement -- it slips down, flips once about the level axis and, growing, sweeps to the middle
    // of the screen. The path and the growth are one curve, sampled, with no stops on the way
    // With a sign behind the card it takes longer and grows late (SLOW), so that the sign has made off from where the card lay before the
    // big card gets there: the slide and the flip are what there is to look at meanwhile
    const FLIP = 650;
    const DROP = 110;
    const SLOW = 1650;
    const DEEP = 135;
    // The page dims quickly and late: the veil is done just as the big card (coming in `arrives` ms) stands in its place. Sign or no
    // sign: a sign making off is seen through the veil well enough, and held back the veil left the big card on a bright page
    const DIM = 220;
    const dimAt = (wash, arrives) => wash.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DIM, delay: Math.max(0, arrives - DIM), easing: 'ease-in-out', fill: 'backwards' });
    const flip = (cardEl, wash, buttons, [dx, dy, sx, sy], gone, slow, aside) => {
        const inOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
        // The flip takes the middle of the way; edge on exactly half way through it, where it comes round from the other edge
        const FROM = 0.08;
        const TO = 0.82;
        const long = slow ? SLOW : FLIP;
        // (under 11.4 a card with no sign behind it goes over the top, the way one with a sign does)
        const drop = slow ? DEEP : aside ? 0 : window.__cardAnim === 4 ? -DROP : DROP;
        const frame = (p, angle, seen) => {
            // With a sign, the card first only slips away down, and sets off for the middle well into the move
            const e = inOut(slow ? Math.max(0, (p - 0.42) / 0.58) : p);
            const u = 1 - e;
            const x = slow ? u * dx : u * u * dx + 2 * u * e * dx;
            // (quick to get off its place, to bare it, then still drifting down a little as the rise begins: it never stands still)
            const y = slow ? (dy + drop * Math.sin(Math.PI / 2 * Math.min(1, p / 0.55))) * u : u * u * dy + 2 * u * e * (dy + drop);
            const part = slow ? Math.pow(inOut(Math.max(0, (p - 0.55) / 0.45)), 1.3) : Math.pow(e, 1.4);
            const wide = sx + (1 - sx) * part;
            const tall = sy + (1 - sy) * part;
            const pose = (tx, ty, kx, ky) => `perspective(900px) translate(${tx}px, ${ty}px) rotateX(${angle}deg) scale(${kx}, ${ky})`;
            // `twin` is the same pose for the copy of the bubble, which starts where the bubble is and at its size
            // (11.4: the copy was made where the card lay, and has been moved from there)
            const [hx, hy] = aside ? aside.home : [dx, dy];
            return { offset: p, card: { offset: p, opacity: seen, transform: pose(x, y, wide, tall) }, twin: pose(x - hx, y - hy, wide / sx, tall / sy) };
        };
        const turned = (p) => {
            const q = Math.min(1, Math.max(0, (p - FROM) / (TO - FROM)));
            return 180 * q * q * (3 - 2 * q);
        };
        const half = (FROM + TO) / 2;
        const times = [...Array(33).keys()].map((i) => i / 32).filter((p) => Math.abs(p - half) > 0.005);
        const before = [...times.filter((p) => p < half).map((p) => frame(p, -turned(p), 0)), frame(half, -90, 0)];
        const after = [frame(half, 90, 1), ...times.filter((p) => p > half).map((p) => frame(p, 180 - turned(p), 1))];
        // Until it is edge on, what is seen is the card as it lay among the words, its words in their own size; it is changed for the big one
        // at the very moment neither can be read. Without the copy the big card's words showed at once, shrunk: a jump of the text
        const copy = aside ? aside.copy : twin(pressedCard);
        cardEl.animate([...(copy ? before : before.map((f) => ({ ...f, card: { ...f.card, opacity: 1 } }))), ...after].map((f) => f.card), { duration: long });
        if (copy) {
            copy.animate(before.map((f) => ({ offset: f.offset / half, transform: f.twin })), { duration: long * half, fill: 'forwards' })
                .finished.finally(() => copy.remove());
        }
        window.__dropButtons(cardEl, buttons, long);
        dimAt(wash, long);
        return true;
    };
    // A sign making for the bar that the big card would cover: it takes as long as it takes (up to three wrong elements first), so the
    // card does not race it, nor stop for it. It drifts: slipping down, ever slower but never still, turning slowly over and edging towards
    // the middle; and once the sign is in its element it goes on from wherever it has got to -- the turn finished, up and growing
    // (On the slow move alone the card was over the element before the sign got there; waiting at the bottom, it seemed to have stuck)
    const DRIFT = 3200;
    const ADMIRE = 380;
    const RISE = 800;
    const holdBack = (cardEl, wash, buttons, [dx, dy, sx, sy], gone) => {
        const copy = twin(pressedCard);
        if (!copy) return flip(cardEl, wash, buttons, [dx, dy, sx, sy], gone, true);
        const pose = (tx, ty, angle, kx, ky) => `perspective(900px) translate(${tx}px, ${ty}px) rotateX(${angle}deg) scale(${kx}, ${ky})`;
        // Where the drifting copy is at the part `p` of its drift, counted from where the card lay
        const drift = (p) => ({ x: -dx * 0.22 * p, y: DEEP * (1 - Math.pow(1 - p, 2.2)), angle: -62 * Math.pow(p, 0.85), k: 1 + 0.18 * p });
        const sink = copy.animate([...Array(33).keys()].map((i) => {
            const d = drift(i / 32);
            return { offset: i / 32, transform: pose(d.x, d.y, d.angle, d.k, d.k) };
        }), { duration: DRIFT, fill: 'forwards' });
        const unseen = [cardEl, buttons];
        unseen.forEach((el) => { el.style.opacity = '0'; el.style.pointerEvents = 'none'; });
        wash.style.opacity = '0';
        gone.finally(() => setTimeout(() => {
            const at = drift(Math.min(1, (Number(sink.currentTime) || 0) / DRIFT));
            unseen.forEach((el) => { el.style.opacity = ''; el.style.pointerEvents = ''; });
            wash.style.opacity = '';
            // (the card was put away meanwhile)
            if (!cardEl.isConnected) { copy.remove(); return; }
            dimAt(wash, RISE);
            // The way on, from there: still turning the same way, the last of the fall spent as it sets off up
            const turn = (q) => 1 - Math.pow(1 - q, 1.6);
            const angle = (q) => at.angle + (-180 - at.angle) * turn(q);
            // (when it comes edge on: the copy gives way to the card)
            const half = 1 - Math.pow(1 - (-90 - at.angle) / (-180 - at.angle), 1 / 1.6);
            const frame = (q) => {
                const h = q * q * (3 - 2 * q);
                const x = (dx + at.x) * (1 - h);
                const y = (dy + at.y) * (1 - h) + 34 * Math.sin(Math.PI * q) * (1 - q);
                const part = Math.pow(h, 1.3);
                return { x, y, wide: sx * at.k + (1 - sx * at.k) * part, tall: sy * at.k + (1 - sy * at.k) * part };
            };
            const times = [...Array(33).keys()].map((i) => i / 32).filter((q) => Math.abs(q - half) > 0.005);
            const card = (q, back, seen) => {
                const f = frame(q);
                return { offset: q, opacity: seen, transform: pose(f.x, f.y, back ? 180 + angle(q) : angle(q), f.wide, f.tall) };
            };
            cardEl.animate([
                ...times.filter((q) => q < half).map((q) => card(q, false, 0)), card(half, false, 0),
                card(half, true, 1), ...times.filter((q) => q > half).map((q) => card(q, true, 1))
            ], { duration: RISE });
            copy.animate([...times.filter((q) => q < half), half].map((q) => {
                const f = frame(q);
                return { offset: q / half, transform: pose(f.x - dx, f.y - dy, angle(q), f.wide / sx, f.tall / sy) };
            }), { duration: RISE * half, fill: 'forwards' }).finished.finally(() => { sink.cancel(); copy.remove(); });
            window.__dropButtons(cardEl, buttons, RISE);
        }, ADMIRE));
        return true;
    };
    /*
     * The option 11.2: the card does not swell as it flies. It goes to the middle as small as it lay among the words, along an arc, and
     * only there, turning over once, grows into the big one. With a sign making off the arc is laid so that the card does not cover where
     * the sign runs -- the way is what spares the sign: the card neither slows down nor waits for it
     */
    const FLY = 900;
    const GROW = 480;
    // A point of a curve of the third order
    const bend = ([a, b, c, d], t) => {
        const u = 1 - t;
        return [0, 1].map((n) => u * u * u * a[n] + 3 * u * u * t * b[n] + 3 * u * t * t * c[n] + t * t * t * d[n]);
    };
    const between = (from, to) => from + Math.random() * (to - from);
    // The curve from where the card lies (`start`) to the middle (`end`), in the pixels of the window. Nothing to keep clear of: one gentle
    // bow to one side or the other
    const bow = (start, end) => {
        const length = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1;
        const by = (Math.random() < 0.5 ? -1 : 1) * between(60, 140);
        const side = [-(end[1] - start[1]) / length * by, (end[0] - start[0]) / length * by];
        return [start, ...[0.33, 0.67].map((p) => [0, 1].map((n) => start[n] + (end[n] - start[n]) * p + side[n])), end];
    };
    // With a sign on the run: of many arcs tried at random the one that covers the least of its way (`way`, points), on the screen and not
    // long. The end may be a little off the middle, clear of what the sign makes for -- the card goes to its place as it grows
    const clear = (start, middle, size, way) => {
        const ends = [[0, 0], [0, 110], [-110, 60], [110, 60], [0, -110]].map(([x, y]) => [middle[0] + x, middle[1] + y]);
        const tried = [...Array(160).keys()].map((n) => {
            const end = ends[n % ends.length];
            const curve = [
                start,
                [start[0] + between(-190, 190), start[1] + between(-90, 210)],
                [start[0] + (end[0] - start[0]) * 0.7 + between(-150, 150), start[1] + (end[1] - start[1]) * 0.7 + between(-120, 120)],
                end
            ];
            let covered = 0;
            let out = 0;
            let length = 0;
            let last = start;
            for (let i = 1; i <= 24; i++) {
                const t = i / 24;
                const at = bend(curve, t);
                length += Math.hypot(at[0] - last[0], at[1] - last[1]);
                last = at;
                if (at[0] < size[0] / 2 || at[0] > innerWidth - size[0] / 2 || at[1] < size[1] / 2 || at[1] > innerHeight - size[1] / 2) out++;
                // (the first steps lie over the card's own place, where the sign was: there is no other way off it)
                if (t < 0.2) continue;
                way.forEach(([x, y]) => { if (Math.abs(x - at[0]) < size[0] / 2 + 12 && Math.abs(y - at[1]) < size[1] / 2 + 12) covered += i === 24 ? 6 : 1; });
            }
            return { curve, score: covered * 1000 + out * 300 + length + Math.hypot(end[0] - middle[0], end[1] - middle[1]) };
        }).sort((a, b) => a.score - b.score);
        // (one of the few best, so that it is not the same every time)
        const good = tried.slice(0, 5).filter((t) => t.score < tried[0].score + 220);
        return good[Math.floor(Math.random() * good.length)].curve;
    };
    const smallFlight = (cardEl, wash, buttons, [dx, dy, sx, sy], gone) => {
        const copy = twin(pressedCard);
        if (!copy) return false;
        const pose = (tx, ty, angle, kx, ky) => `perspective(900px) translate(${tx}px, ${ty}px) rotateX(${angle}deg) scale(${kx}, ${ky})`;
        const inOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
        // The arc is laid in the pixels of the window; the card's own pixels are counted from its middle, where the big one will stand
        const z = zoom();
        const box = pressedCard.getBoundingClientRect();
        const start = [box.left + box.width / 2, box.top + box.height / 2];
        const middle = [start[0] - dx * z, start[1] - dy * z];
        let curve = null;
        if (gone) {
            // The way of each sign: from the card to what it makes for, and a little to each side of that (in the bar it tries its neighbours)
            const way = [];
            spots.slice(1).filter((el) => el && el.isConnected).forEach((el) => {
                const r = el.getBoundingClientRect();
                const to = [r.left + r.width / 2, r.top + r.height / 2];
                for (let i = 0; i <= 8; i++) way.push([start[0] + (to[0] - start[0]) * i / 8, start[1] + (to[1] - start[1]) * i / 8]);
                way.push([to[0] - 45, to[1]], [to[0] + 45, to[1]]);
            });
            if (way.length) curve = clear(start, middle, [box.width, box.height], way);
        }
        curve = curve || bow(start, middle);
        // Where the small card is at the part `p` of its way
        const at = (p) => {
            const [x, y] = bend(curve, inOut(p));
            return { x: (x - middle[0]) / z, y: (y - middle[1]) / z };
        };
        const way = copy.animate([...Array(33).keys()].map((i) => {
            const f = at(i / 32);
            return { offset: i / 32, transform: pose(f.x - dx, f.y - dy, 0, 1, 1) };
        }), { duration: FLY, fill: 'forwards' });
        const unseen = [cardEl, buttons];
        unseen.forEach((el) => { el.style.opacity = '0'; el.style.pointerEvents = 'none'; });
        dimAt(wash, FLY + GROW);
        const grow = () => {
            const from = at(1);
            unseen.forEach((el) => { el.style.opacity = ''; el.style.pointerEvents = ''; });
            // (the card was put away meanwhile)
            if (!cardEl.isConnected) { copy.remove(); return; }
            // One turn as it grows: edge on early, while it is still small, where the copy gives way to the card
            const HALF = 0.34;
            const angle = (q) => -180 * (q < HALF ? 0.5 * Math.pow(q / HALF, 1.4) : 0.5 + 0.5 * (1 - Math.pow(1 - (q - HALF) / (1 - HALF), 1.8)));
            const frame = (q) => {
                const h = 1 - Math.pow(1 - q, 3);
                const part = inOut(q);
                return { x: from.x * (1 - h), y: from.y * (1 - h), wide: sx + (1 - sx) * part, tall: sy + (1 - sy) * part };
            };
            const times = [...Array(33).keys()].map((i) => i / 32).filter((q) => Math.abs(q - HALF) > 0.005);
            const card = (q, back, seen) => {
                const f = frame(q);
                return { offset: q, opacity: seen, transform: pose(f.x, f.y, back ? 180 + angle(q) : angle(q), f.wide, f.tall) };
            };
            cardEl.animate([
                ...times.filter((q) => q < HALF).map((q) => card(q, false, 0)), card(HALF, false, 0),
                card(HALF, true, 1), ...times.filter((q) => q > HALF).map((q) => card(q, true, 1))
            ], { duration: GROW });
            copy.animate([...times.filter((q) => q < HALF), HALF].map((q) => {
                const f = frame(q);
                return { offset: q / HALF, transform: pose(f.x - dx, f.y - dy, angle(q), f.wide / sx, f.tall / sy) };
            }), { duration: GROW * HALF, fill: 'forwards' }).finished.finally(() => { way.cancel(); copy.remove(); });
            window.__dropButtons(cardEl, buttons, GROW);
        };
        way.finished.then(grow, grow);
        return true;
    };

    // The option 11.3 (the owner, 29 December 2026): the card flies as fast as ever, but to a place of its own -- the middle when no sign
    // is making off, and otherwise the nearest to the middle where it lies over no part of the sign's way, from where it sets off to
    // where it is making for
    const CLEAR = 10;
    window.__cardPlace = (table) => {
        if (window.__cardAnim !== 3 || !leaf) return;
        const boxes = spots.filter((el) => el && el.isConnected).map((el) => el.getBoundingClientRect());
        if (!boxes.length) return;
        const middles = boxes.map((r) => [r.left + r.width / 2, r.top + r.height / 2]);
        // The way as points: every place itself, and the straight lines between it and the one the sign starts from
        const way = [];
        boxes.forEach((r) => way.push([r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]));
        middles.slice(1).forEach(([x, y]) => {
            for (let i = 0; i <= 12; i++) way.push([middles[0][0] + (x - middles[0][0]) * i / 12, middles[0][1] + (y - middles[0][1]) * i / 12]);
        });
        const big = table.getBoundingClientRect();
        const zoom = big.width / table.offsetWidth || 1;
        const steps = (least, most) => {
            const all = [0];
            for (let v = 12; v <= Math.max(-least, most); v += 12) {
                if (v <= most) all.push(v);
                if (-v >= least) all.push(-v);
            }
            return all;
        };
        const across = steps(8 - big.left, document.documentElement.clientWidth - 8 - big.right);
        const down = steps(8 - big.top, window.innerHeight - 8 - big.bottom);
        let best = null;
        across.forEach((x) => down.forEach((y) => {
            const over = way.filter(([px, py]) => px > big.left + x - CLEAR && px < big.right + x + CLEAR && py > big.top + y - CLEAR && py < big.bottom + y + CLEAR).length;
            const score = over * 1e5 + Math.hypot(x, y);
            if (!best || score < best.score) best = { x, y, score };
        }));
        table.style.translate = `${best.x / zoom}px ${best.y / zoom}px`;
    };

    /*
     * The option 11.4 (the owner, 29 December 2026): the flip of 11.1, but with a sign behind it the card first only steps up,
     * as small as it lay, and stands there while the sign plays its part; only then does it turn over and grow
     */
    const STEP = 170;
    const stepAside = (cardEl, wash, buttons, [dx, dy, sx, sy], gone) => {
        const copy = twin(pressedCard);
        if (!copy) return flip(cardEl, wash, buttons, [dx, dy, sx, sy], gone, false);
        // (always up: stepping now up and now down, by where the sign was making for, looked unsettled -- the owner, 29 December 2026)
        const by = -(pressedCard.getBoundingClientRect().height / zoom() + 10);
        const pose = (ty) => `perspective(900px) translate(0px, ${ty}px) rotateX(0deg) scale(1, 1)`;
        copy.animate([{ transform: pose(0) }, { transform: pose(by) }], { duration: STEP, easing: 'ease-out', fill: 'forwards' });
        // (the squeak of one found out, at every lift and the only sound of it: left to the sign's fright it came only some of the
        // times, and over the rustle of the card -- the owner, 29 December 2026)
        if (typeof sfx !== 'undefined') sfx.note(60, 900, 1650, 0.11, 0.07, 'sine');
        const unseen = [cardEl, buttons];
        unseen.forEach((el) => { el.style.opacity = '0'; el.style.pointerEvents = 'none'; });
        wash.style.opacity = '0';
        // (a running sign: on as the card it runs under starts to hop -- the owner, 29 December 2026; one making for
        // the bar, as soon as it is there. One that does not run, too tired, takes its time to fall, and that is `gone`)
        // (only the signs this press has sent running: others move house of their own accord, and are not waited for)
        const mine = sent.filter((key) => flying.has(key));
        const arrived = () => new Promise((resolve) => {
            const from = performance.now();
            const look = () => (mine.some((key) => flying.has(key)) && performance.now() - from < 5000 ? setTimeout(look, 30) : resolve());
            look();
        });
        (hops.length ? Promise.all(hops) : mine.length ? arrived() : gone).then(() => {
            unseen.forEach((el) => { el.style.opacity = ''; el.style.pointerEvents = ''; });
            wash.style.opacity = '';
            if (!cardEl.isConnected) { copy.remove(); return; }
            flip(cardEl, wash, buttons, [dx, dy + by, sx, sy], null, false, { copy, home: [dx, dy] });
        });
        return true;
    };

    // (11.4, a card about to be lifted off a sign: it makes no sound of its own, the sign's squeak is it)
    window.__squeaks = () => window.__cardAnim === 4 && !!leaf;

    window.__leaf = (cardEl, from, wash, buttons) => {
        const numbers = (on() || window.__cardAnim === 2) && /translate\(([^p]+)px, ([^p]+)px\) scale\(([^,]+), ([^)]+)\)/.exec(from);
        if (!numbers) return false;
        const gone = leaf;
        leaf = null;
        // The slower move, which keeps out of the sign's way, is only for when the big card (or its buttons) would come to lie where the sign
        // sets off from or where it is making for. Most often it does not -- a set lower down the page, say -- and the card moves as any does
        const big = [cardEl, buttons].map((el) => el.getBoundingClientRect());
        const hides = (el) => {
            const at = el && el.isConnected && el.getBoundingClientRect();
            return !!at && big.some((r) => r.left < at.right && r.right > at.left && r.top < at.bottom && r.bottom > at.top);
        };
        const covered = !!gone && spots.some(hides);
        const values = numbers.slice(1).map(Number);
        if (window.__cardAnim === 2) return smallFlight(cardEl, wash, buttons, values, gone);
        if (window.__cardAnim === 4 && gone) return stepAside(cardEl, wash, buttons, values, gone);
        // (11.5 stands clear of the words: it waits for nothing and makes no dip or turn, it just goes up and grows, the app's own way)
        if (window.__cardAnim === 5) return false;
        if (covered && gone.bar) return holdBack(cardEl, wash, buttons, values, gone);
        return flip(cardEl, wash, buttons, values, gone, covered);
    };

    document.addEventListener('click', (event) => {
        const card = event.target.closest && event.target.closest('.word-bubble-card');
        const set = card && card.closest('.set-card');
        if (!set || busy()) return;
        // A card turned up with a sign: the press takes the sign, it does not open the word
        const face = card.querySelector(':scope > .sign-face');
        if (face) {
            event.stopPropagation();
            event.preventDefault();
            const pressed = event.target.closest('.sign-face > svg') || face.querySelector(':scope > svg');
            if (pressed && pressed.dataset.kind === 'letter') foundLetter(pressed);
            else if (pressed && pressed.dataset.kind === 'day') foundDay(pressed);
            else if (window.__achieve && pressed) window.__achieve(pressed, window.__barIcons[pressed.dataset.kind]);
            return;
        }
        pressedCard = card;
        if (!on()) return;
        const title = titleOf(set);
        opened.add(title + ':' + wordOf(card));
        const cards = cardsOf(set);
        const index = cards.indexOf(card);
        // Every sign behind this card (two may share one for a while)
        let found = [...(where.get(title) || [])].filter(([kind, place]) => place === index && !flying.has(title + ':' + kind));
        // (18: every sign has a count of its own, of the cards opened in a row with it behind them. Each time it runs slower; a press on
        // any other card gives it time to rest, and it is fast again. Past RUNS runs it is too tired for another: it stays, and the card
        // coming back slaps it)
        if (root.dataset.peek) {
            const under = new Set(found.map(([kind]) => title + ':' + kind));
            [...runs.keys()].forEach((key) => { if (!under.has(key) && !flying.has(key)) runs.delete(key); });
            // (left in peace under its card for REST, it has got its breath back too, and the chase starts over)
            under.forEach((key) => {
                const now = performance.now();
                if (now - (ranAt.get(key) || 0) > REST) runs.delete(key);
                ranAt.set(key, now);
                runs.set(key, (runs.get(key) || 0) + 1);
            });
            const spent = found.filter(([kind]) => runs.get(title + ':' + kind) > RUNS);
            spent.forEach(([kind]) => {
                const peeker = set.querySelector(`.sign-peek[data-kind="${kind}"]`);
                if (peeker) { clearTimeout(peeker.__timer); peeker.remove(); }
                where.get(title).delete(kind);
                runs.delete(title + ':' + kind);
                stranded.set(title + ':' + kind, { title, kind, word: wordOf(card), index, away: false, face: false, tired: true, since: performance.now() });
            });
            found = found.filter((one) => !spent.includes(one));
            // (at once, not at the next tick: the panting starts as the card is lifted off it)
            if (spent.length) {
                sent = [];
                setTimeout(sync, 0);
                // (where the big card would lie over that place, it hangs back until the sign is down -- see holdBack)
                spots = [card];
                leaf = Object.assign(new Promise((done) => setTimeout(done, FALL)), { bar: true });
                setTimeout(() => { leaf = null; }, 0);
            }
        }
        if (!found.length) return;
        const tops = [...new Set(cards.filter(shown).map((el) => el.offsetTop))].sort((a, b) => a - b);
        const row = tops.indexOf(card.offsetTop);
        const above = row > 0 ? cards.map((el, i) => ({ el, i })).filter(({ el }) => shown(el) && el.offsetTop === tops[row - 1]) : [];
        const taken = new Set(where.get(title).values());
        sent = found.map(([kind]) => title + ':' + kind);
        hops = [];
        // The card falls away and bares who is behind it
        const toTheBar = [];
        spots = [card];
        found.forEach(([kind], n) => {
            // (where it is bared, as a share of the card: several stand side by side)
            const bared = found.length > 1 ? 0.5 + beside(n, found.length) / card.offsetWidth : 0.3 + Math.random() * 0.4;
            const peeker = set.querySelector(`.sign-peek[data-kind="${kind}"]`);
            if (peeker) { clearTimeout(peeker.__timer); peeker.remove(); }
            // In the top row, under the chase, it first works its way along the row, a card a press, to the one nearest its place in the
            // bar, so as not to run in the open past cards it could have gone under (the owner, 28 December 2026)
            const closer = row <= 0 && chasing() && !loose(kind) && !root.dataset.peek ? closerTo(set, cards, card, set.querySelectorAll('.set-progress-step')[window.__barIcons[kind] - 1]) : null;
            if (closer) {
                spots.push(closer.el);
                chaseAway(set, title, kind, card, cards, bared, closer);
                return;
            }
            // (the letter and the day have no place in the bar: they stay among the words, whatever the row)
            if (row <= 0 && !loose(kind) && !root.dataset.peek) {
                // From the first row it is the bar it makes for: seen behind the sunk card, then up it goes
                flying.add(title + ':' + kind);
                spots.push(set.querySelectorAll('.set-progress-step')[window.__barIcons[kind] - 1]);
                const under = hidden(set, card, kind, bared);
                const startled = fright(set, under);
                toTheBar.push(new Promise((done) => setTimeout(() => {
                    const z = zoom();
                    const r = under.el.getBoundingClientRect();
                    under.el.remove();
                    toBar(set, title, kind, card, [r.left / z, r.top / z]).finally(done);
                }, DIP * 0.6 + startled)));
                return;
            }
            if (chasing()) {
                chaseAway(set, title, kind, card, cards, bared);
                return;
            }
            const free = above.filter(({ i }) => !taken.has(i));
            const to = [...(free.length ? free : above)].sort((a, b) => Math.abs(middle(a.el) - middle(card)) - Math.abs(middle(b.el) - middle(card)))[0];
            taken.add(to.i);
            spots.push(to.el);
            toRow(set, title, kind, card, to.el, to.i);
        });
        // (for the opening that this very press is about to bring)
        leaf = toTheBar.length ? Promise.all(toTheBar) : new Promise((done) => setTimeout(done, DIP + SEEN + DASH + 500));
        leaf.bar = toTheBar.length > 0;
        setTimeout(() => { leaf = null; }, 0);
    }, true);

    window.__huntReset = () => {
        where.clear();
        flying.clear();
        stranded.clear();
        window.__letterRead = false;
        window.__letterKept = false;
        window.__dayFound = false;
        runs.clear();
        window.__barReturned.clear();
    };
    window.__huntSync = sync;

    /*
     * The letter of the developer (13.4, the owner, 28 December 2026: in place of the first three onboarding cards): the envelope flies
     * from its card to the screen as the first fold of the sheet, and the others unroll below it
     */
    const SWING = 180;
    const FLIGHT = 240;
    // A fold swung about its upper crease: down from behind the sheet above, or (`back`) up behind it again. Its back is darker, out of
    // the light
    const BEHIND = { transform: 'perspective(1100px) rotateX(-180deg)', filter: 'brightness(0.8)' };
    const EDGE_ON = { transform: 'perspective(1100px) rotateX(-90deg)', filter: 'brightness(0.62)', offset: 0.5 };
    const FLAT = { transform: 'perspective(1100px) rotateX(0deg)', filter: 'brightness(1)' };
    const swing = (fold, delay, back) => {
        // (paper: a short dry rush as it swings)
        if (typeof sfx !== 'undefined') sfx.gust(delay, SWING, 0.13, 2.6, back);
        return fold.animate(back ? [FLAT, EDGE_ON, BEHIND] : [BEHIND, EDGE_ON, FLAT],
            { duration: SWING, delay, easing: 'cubic-bezier(.3, .25, .7, .85)', fill: back ? 'forwards' : 'backwards' }).finished;
    };
    const tuck = (fold, ms) => fold.animate([{ visibility: 'hidden' }, { visibility: 'hidden' }], { duration: ms });
    // Taken off its card, it is an achievement like any other sign: the plate says what was found, and a press on the envelope there opens
    // the letter. Sent away without that, the letter waits in the header
    const foundLetter = (from) => {
        const ru = typeof tr !== 'function' || tr('onbNew') === 'новое';
        if (!window.__achieve) { openLetter(from); return; }
        window.__achieve(from, undefined, {
            title: ru ? 'Вы нашли письмо от разработчика' : 'You have found a letter from the developer',
            done: (envelope) => {
                if (envelope) { openLetter(envelope); return; }
                window.__letterKept = true;
                sync();
            }
        });
        window.__letterRead = true;
        sync();
    };
    // Caught, the summary of the day comes to its place at the head of the screen, once its plate has been put away
    const foundDay = (from) => {
        const show = () => {
            window.__dayFound = true;
            if (window.onboarding) onboarding.setSession();
            if (typeof catalog !== 'undefined' && catalog.render) catalog.render();
            sync();
            const strip = document.querySelector('.onb-strip');
            if (!strip) return;
            strip.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            strip.animate([{ opacity: 0, scale: '0.6' }, { opacity: 1, scale: '1.04', offset: 0.7 }, { opacity: 1, scale: '1' }], { duration: 520, easing: 'ease-out' });
        };
        if (!window.__achieve) { show(); return; }
        const ru = typeof tr !== 'function' || tr('onbNew') === 'новое';
        window.__achieve(from, undefined, { title: ru ? 'Вы нашли сводку дня' : 'You have found the summary of the day', done: () => setTimeout(show, 260) });
        // (gone from its card at once, not to be taken twice)
        window.__dayFound = true;
        sync();
        window.__dayFound = false;
    };
    const openLetter = (from) => {
        const ru = typeof tr !== 'function' || tr('onbNew') === 'новое';
        const t = (inRussian, inEnglish) => (ru ? inRussian : inEnglish);
        // What stood on the first three onboarding cards, in their own words, under the heading of the letter (the owner, 28 December 2026)
        const say = (key, fill) => (typeof tr === 'function' ? tr(key, fill) : key);
        // The ladder of the second card: each word with what it asks of one under it, the second wearing the plate of its timer (and the
        // dashed line of the option 13), the third jumping
        const rung = ([fill, ink], note, n) => {
            const plate = n !== 1 ? '' : `<span class="bubble-timer-badge letter-plate" data-timed-plate>${t('4м', '4m')}</span>`;
            const word = `<span class="bubble-uneven letter-word" ${n === 1 ? 'data-timed' : ''} style="--bubble: ${fill}; color: ${ink};">${t('слово', 'word')}</span>`;
            return `<span class="letter-rung"><span class="${n === 2 ? 'letter-jump' : ''}">${word}</span>${plate}<span class="letter-note">${note}</span></span>`;
        };
        const ladder = [
            [['#eceef1', '#3d4450'], say('onbNew')], [['#f7e9bd', '#6b5417'], t('подождать', 'wait')],
            [['#bdeef0', '#155a60'], t('повторить', 'repeat')], [['#cf9bf5', '#3d1360'], say('onbLearned') + '!']
        ].map(([paper, note], n) => rung(paper, note, n)).join('<span class="letter-arrow">→</span>');
        const about = say('onbStartBody', { this: say('onbThis') })
            .replace('интервальным повторением', (words) => `<b style="color: #1f6fc2;">${words}</b>`)
            .replace('игровыми механиками', (words) => `<b style="color: #7a4fd1;">${words}</b>`);
        const veil = document.createElement('div');
        veil.className = 'letter-veil';
        veil.innerHTML = `<div class="letter" role="dialog" aria-label="${t('Письмо от разработчика', 'A letter from the developer')}">
            <div class="letter-fold letter-top">
                <p class="letter-hello">${t('Письмо от разработчика', 'A letter from the developer')}</p>
                <p class="letter-head">${say('onbStartTitle')}</p>
                <p>${about}</p>
            </div>
            <div class="letter-fold letter-mid">
                <p class="letter-head">${say('onbColoursTitle')}</p>
                <p>${t('С каждым повторением:', 'With every repetition:')}</p>
                <div class="letter-ladder">${ladder}</div>
            </div>
            <div class="letter-fold letter-bottom">
                <p class="letter-head">${say('onbFreeTitle', { free: `<span style="color: #178a5c;">${say('onbFreeWord')}</span>` })}</p>
                <p>${say('onbPromise').replace('Поздравляем — вы', 'Поздравляем! Вы')}</p>
                <button type="button" class="letter-close">${t('Понятно', 'Got it')}</button>
            </div>
        </div>`;
        const start = from.getBoundingClientRect();
        document.body.append(veil);
        window.__letterRead = true;
        sync();
        if (typeof sfx !== 'undefined') sfx.gust(0, FLIGHT, 0.12, 1.6);
        const [top, mid, bottom] = veil.querySelectorAll('.letter-fold');
        const to = top.getBoundingClientRect();
        const z = zoom();
        veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
        // It unrolls downwards, as paper does (the owner, 28 December 2026): the packet comes with the developer's words to the fore, and
        // each next fold swings down from behind the one above, round the crease between them. Behind is kept by the order the folds are
        // painted in (the upper over the lower), and by their being of one height; nothing fades
        top.animate([
            { transform: `translate(${(start.left + start.width / 2 - to.left - to.width / 2) / z}px, ${(start.top + start.height / 2 - to.top - to.height / 2) / z}px) scale(0.06)` },
            { transform: 'none' }
        ], { duration: FLIGHT, easing: 'cubic-bezier(.2, .7, .2, 1)' });
        // (nothing is behind the packet while it flies)
        tuck(mid, FLIGHT - 10);
        swing(mid, FLIGHT, false);
        // (the last fold is tucked behind the middle one until that is down)
        tuck(bottom, FLIGHT + SWING);
        swing(bottom, FLIGHT + SWING, false);
        const kept = document.querySelector('.letter-kept');
        if (kept) kept.style.visibility = 'hidden';
        // Read, it folds back up and goes to the header, beside the settings, to be opened again whenever wanted
        let closing = false;
        const close = async () => {
            if (closing) return;
            closing = true;
            window.__letterKept = true;
            sync();
            const icon = document.querySelector('.letter-kept');
            if (icon) icon.style.visibility = 'hidden';
            // (and rolls up the same way back, from the foot; once behind, a fold is put out of sight, as the packet leaves it)
            for (const fold of [bottom, mid]) {
                await swing(fold, 0, true);
                fold.style.visibility = 'hidden';
            }
            if (icon) {
                const goal = icon.getBoundingClientRect();
                const now = top.getBoundingClientRect();
                const k = zoom();
                veil.animate([{ background: 'rgba(6, 12, 20, 0.72)' }, { background: 'rgba(6, 12, 20, 0)' }], { duration: 420, fill: 'forwards' });
                await top.animate([
                    { transform: 'none', opacity: 1 },
                    { opacity: 1, offset: 0.8 },
                    { transform: `translate(${(goal.left + goal.width / 2 - now.left - now.width / 2) / k}px, ${(goal.top + goal.height / 2 - now.top - now.height / 2) / k}px) scale(0.07)`, opacity: 0.4 }
                ], { duration: 420, easing: 'cubic-bezier(.5, 0, .7, .4)', fill: 'forwards' }).finished;
                icon.style.visibility = '';
                icon.animate([{ scale: '1' }, { scale: '1.5' }, { scale: '1' }], { duration: 300, easing: 'ease-out' });
                if (typeof sfx !== 'undefined') sfx.note(0, 700, 1100, 0.09, 0.06, 'sine');
            }
            veil.remove();
        };
        veil.addEventListener('click', (ev) => { if (ev.target === veil || ev.target.closest('.letter-close')) close(); });
    };
    const style = document.createElement('style');
    style.textContent = `
        .achieve-veil .achieve-sign:has(rect) { cursor: pointer; }
        .letter-veil { position: fixed; inset: 0; z-index: 200; display: flex; overflow: auto; padding: 16px; box-sizing: border-box; background: rgba(6, 12, 20, 0.72); }
        .letter { display: grid; grid-auto-rows: 1fr; margin: auto; width: 100%; max-width: 320px; color: #3f2f1c; font-size: 13.6px; line-height: 1.45; text-align: left; }
        .letter-fold { position: relative; display: flex; flex-direction: column; justify-content: center; padding: 4px 20px; background: #fbf3dd; }
        .letter-fold p { margin: 8px 0; }
        .letter-top { z-index: 3; border-radius: 4px 4px 0 0; }
        .letter-mid { z-index: 2; border-top: 1.5px dashed #b39a62; transform-origin: 50% 0; }
        .letter-bottom { z-index: 1; border-top: 1.5px dashed #b39a62; border-radius: 0 0 4px 4px; transform-origin: 50% 0; }
        .letter-hello { font-size: 18px; font-weight: 800; }
        .letter-head { font-size: 15.5px; font-weight: 800; }
        .letter-ladder { display: flex; align-items: center; justify-content: center; gap: 7px; padding: 2px 0 30px; }
        .letter-rung { position: relative; display: inline-flex; }
        .letter-word { position: relative; display: inline-flex; padding: 5.1px 6px; font-size: 11.5px; font-weight: 800; line-height: 1.15; }
        .letter-plate { position: absolute; z-index: 2; right: -6px; bottom: -7px; padding: 1px 3.6px; border: 1px solid #5b4a2c; border-radius: 10px; background: #fff; color: #3f2f1c; font-size: 9.2px; font-weight: 800; line-height: 1; white-space: nowrap; }
        .letter-jump { display: inline-flex; animation: letter-jump 1.1s ease-in-out infinite; }
        @keyframes letter-jump { 0%, 60%, 100% { translate: 0 0; } 75% { translate: 0 -5px; } }
        .letter-note { position: absolute; top: calc(100% + 6px); left: 50%; translate: -50%; white-space: nowrap; font-size: 10.5px; color: #7a6445; }
        .letter-close { display: block; margin: 12px auto 0; padding: 8px 26px; border: 0; border-radius: 10px; background: #f0654f; color: #fff; font: inherit; font-weight: 800; cursor: pointer; }
        .letter-kept { display: inline-flex; align-items: center; justify-content: center; width: 34.1px; height: 34.1px; margin-right: 6px; padding: 0; border: 0; background: none; cursor: pointer; }
        html[data-hunt="1"] .set-words-bubbles, html[data-letter] .set-words-bubbles, html[data-daysign] .set-words-bubbles { position: relative; }
        .sign-peek { position: absolute; z-index: -1000; overflow: hidden; pointer-events: none; }
        .sign-peek > span { display: flex; justify-content: center; align-items: center; height: 100%; transform-origin: 50% 50%; filter: ${OUTLINE}; }
        .sign-under > svg { display: block; filter: ${OUTLINE}; }
        .sign-run:not(:empty) { filter: ${OUTLINE}; }
        .sign-face { position: absolute; inset: -0.4px; z-index: 4; display: flex; align-items: center; justify-content: center; gap: ${FACE_GAP}px; background: var(--bubble); clip-path: var(--bubble-edge); }
        .sign-face > svg { display: block; filter: ${OUTLINE}; }
        .sign-sit[data-tired] > svg { transform-origin: 50% 90%; animation: sign-end 2.6s -0.15s both; }
        /* It stands panting hard, takes a step, totters and keels over backwards, and does not get up. It turns about its feet
           (50% 90%), so lying down its middle is 40% to the side of them: the step is that long, and it comes to lie in the
           very middle of the place the card will cover (the owner, 29 December 2026) */
        @keyframes sign-end {
            0% { transform: scale(1, 1); }
            8% { transform: scale(1.22, 0.74); }
            18% { transform: scale(0.9, 1.2); }
            28% { transform: scale(1.22, 0.74); }
            38% { transform: scale(0.9, 1.2); }
            48% { transform: scale(1.22, 0.74); }
            56% { transform: scale(1, 1); animation-timing-function: ease-out; }
            64% { transform: translate(20%, -22%) rotate(10deg); animation-timing-function: ease-in; }
            71% { transform: translate(40%, 0) rotate(0); animation-timing-function: ease-in-out; }
            77% { transform: translate(40%, 0) rotate(14deg); animation-timing-function: cubic-bezier(0.5, 0, 1, 0.6); }
            91% { transform: translate(40%, -40%) rotate(-92deg); animation-timing-function: ease-out; }
            95% { transform: translate(40%, -56%) rotate(-80deg); animation-timing-function: ease-in; }
            100% { transform: translate(40%, -40%) rotate(-90deg); }
        }
        .word-bubble-card:has(> .sign-face) > .bubble-timer-badge { visibility: hidden; }
        .word-bubble-card:has(> .sign-face) > .chase-line { z-index: 5; }`;
    document.documentElement.append(style);
    document.addEventListener('DOMContentLoaded', () => new MutationObserver(sync).observe(document.body, { childList: true, subtree: true }));
    window.addEventListener('load', sync);
    // The cards move without the page being drawn anew (the fold of a long set, a turn of the phone): looked at again now and then
    setInterval(sync, 700);
})();

// A COPY of app/calendar.js for this mockup, with two changes: (1) a page of the calendar is SEVEN weeks, not nine (PAGE 7, and so
// BEHIND 4 and AHEAD 2: the week of today on the fifth row, four behind and two ahead); (2) the bank under it shows two rows of
// cards, not three (47px, not 73). The app's file stays as it is; made again from the app's file when that changes.
/**
 * The days a player kept to the plan, and what that earned them: the
 * calendar, the piggy bank and the gifts. The owner's design, 7-9 December
 * 2026; the look is variant 43 of drafts/onb-strip/calendar.html, and the
 * card stands fourth in the onboarding strip (onboarding.js) for now.
 *
 * The plan of a day is nine words answered right, each a different word, and
 * not ahead of its time: a repetition before the word's timer is up is not
 * counted (the owner) -- it changes nothing about the word either, see
 * srs.js. Eighteen is a day done twice over, drawn in gold. Every game
 * counts.
 *
 * Nothing here is kept. The days are read off the answers themselves, which
 * every set already carries and every device already has: a calendar of its
 * own would be a second account of the same events, free to drift from the
 * first, and would start empty on the day it shipped where this one starts
 * with everything already played. The plan is the same for every day, past
 * ones included; should it ever change, the days before need the plan they
 * had written down somewhere (the owner: not yet).
 *
 * The bank is filled from the tray bank the owner puts on the server for
 * each player (server/traybank.py). A day the plan is kept earns a word: the card with
 * the question mark starts to jump, and pressed, flies out into a window of
 * three words of the tray bank, of which the player takes one (the owner, 9
 * December 2026). A day missed strikes the last word out, and a kept day after
 * that brings the struck word back instead of earning a new one. Nine words
 * not struck can go to the catalog as a set (Add).
 *
 * Two hidden sets hold it (the owner, 9 December 2026), travelling with the
 * other sets and shown by nothing (see store.sets): the tray bank
 * (`traybank`), which the words come from, and the tray (`tray`), which
 * they go into. A word taken is moved
 * whole, the word and its translation, from the one to the other, so nothing
 * done to the tray bank afterwards touches the bank. What is struck out, and
 * how many words wait to be taken, is played out from the days.
 *
 * The gifts come with the streak (the owner, 9 December 2026; by days kept in
 * all for the few hours before): on the 3rd day of a run of kept days, then
 * the 7th, the 14th, the 30th and so on. On a gift's day the plan is not
 * needed: opening the app and taking the gift keeps the day. A gift's day
 * left without either breaks the run, and the next gift is three days on,
 * the counting begun again. For now each gift is one free generation of a
 * set by the model, on top of three everybody starts with -- see gensLeft.
 *
 * On its day the gift grows in the calendar and stands there jumping, over
 * the days and moving none of them; pressed, it bursts, and the generation
 * it holds flies out to the middle of the screen with a +1, and pressed
 * again, into the New set button -- see collectGift. Taken, it goes into the
 * journal, which is how its day is known to be kept.
 *
 * Catalog only, like onboarding.js.
 */
function calendar() {
    const PLAN = 9;
    const GOLD = 18;
    // The mockup (the option 12.3): the segments of the ring of the day, and with them the words it takes to fill it, may be changed
    const ringSize = () => window.__ringSize || PLAN;

    // Free generations everybody starts with (the owner).
    const FREE_GENS = 3;

    // The days of a run on which a gift comes, then every fifty after the last.
    const GIFTS = [3, 7, 14, 30, 50, 100];

    const DAY = 86400000;

    // A page of the calendar is nine weeks, the first day of the week on top
    // -- Saturday, Sunday or Monday, a setting (see setWeekStart). It opens
    // with the week of today on its sixth row, so that five weeks behind and
    // three ahead show, the gift among them as a rule.
    const PAGE = 7;
    const BEHIND = 4;
    const AHEAD = 2;

    // A week's row and the gap under it, before they are put on whole pixels
    // of the screen -- see mountDays.
    const WEEK = 11;
    const GAP = 2;

    /*
     * The draft's colours on the navy, taken as they are; the cream has the
     * nearest of its own. Fills read the same on both, so they are shared
     * (FACE); what is written in mint, gold or coral goes deep enough on the
     * cream to be read.
     */
    const COLOURS = {
        dark: { empty: '#1d3f52', slot: '#1a4154', dash: '#4a7186', unlit: '#2f5669', arrow: '#5c7c8f', word: '#eef1f3', off: '#2b5062', pop: '#1a4154', mint: '#4fd1a5', gold: '#f2b807', coral: '#ef6f5a' },
        light: { empty: '#e3d9c8', slot: '#e3d9c8', dash: '#b9a782', unlit: '#d3c5ab', arrow: '#a8977c', word: '#ffffff', off: '#e8dfd0', pop: '#ffffff', mint: '#1f8469', gold: '#a87600', coral: '#c63f2a' }
    };
    // The rewards, lowest first, in three sets (12.7 in the address, "7 цвета окантовки" in the panel): the six stones and metals there
    // were at first (1), and four whose names sound of themselves in any language (2, the default) -- silver, gold, diamond and the
    // perfect day, which keeps the violet the amethyst had. AWARD and MEDALS are those of the set chosen: see useSet
    const SETS = {
        1: { emerald: '#3ddc84', silver: '#d6deea', gold: '#ffcc4d', ruby: '#f2557f', diamond: '#8be4f7', amethyst: '#b794f6' },
        2: { silver: '#aebfd6', gold: '#ffcc4d', diamond: '#8be4f7', perfect: '#b794f6' },
        // (the four with a ruby in the middle, for a richer palette to draw in the calendar with: 3)
        3: { silver: '#aebfd6', gold: '#ffcc4d', ruby: '#f2557f', diamond: '#8be4f7', perfect: '#b794f6' }
    };
    let AWARD = SETS[2];
    let MEDALS = Object.keys(AWARD);
    const useSet = () => {
        AWARD = SETS[window.__ringColors] || SETS[2];
        MEDALS = Object.keys(AWARD);
    };
    // What a full ring of `length` answers is worth by the mistakes among them (12.5.2, 12.5.3): an equal share of the ring to each reward
    // of the set, the best for the fewest mistakes. Of six that is a sixth each, from amethyst to emerald; of four or five a quarter or a fifth each, from the
    // perfect day to silver. The arcs of 12.6.3 are the same shares, so a dot always stands on the arc of its own colour
    const medalFor = (reds, length) => MEDALS[MEDALS.length - Math.max(1, Math.ceil(reds * MEDALS.length / length))];

    // How many parts the layer `index` of the ring of a day holds (0 is the first one): the first one times the coefficient of the
    // option (12.6 in the address) for each layer, rounded -- counted from the first one, so that a coefficient too small to add a
    // whole segment at once still adds up to one. Of dots (12.13) with the calculated coefficient (12.14, box 9.1 of the panel) a new
    // layer takes as many as go round it close together, of the size the dots have when it appears, and stays so when they get smaller
    const DOTS_AT = 25;
    const dotsStep = (layers) => (layers > 2 ? Math.min(7.2, 15 / (layers - 1)) : layers > 1 ? 10 : 0);
    const dotsRadius = (layers) => (layers > 2 ? 0.36 * dotsStep(layers) : 3.5);
    const ringLength = (size, index) => {
        if (index && window.__ringDots && window.__ringCalc !== false && window.__ringMode === 5) {
            return Math.floor(2 * Math.PI * DOTS_AT / (2 * dotsRadius(index + 1) * 1.22));
        }

        return Math.max(1, Math.round(size * Math.pow(window.__ringGrowth || 1, index)));
    };

    // The last of what the rings of the day have earned (the newest, not the best: it is the one that names the day), or null
    // where none has been closed (or the option is off). It is what the day is
    // called in the card and the colour it stands in the calendar. `log` is the answers in their order, where it is known
    const dayMedal = (right, wrong, size, log) => {
        useSet();
        if (!(window.__ringAward > 1) || window.__ringMode !== 5) return null;

        const total = right + wrong;
        let best = null;

        for (let from = 0, ring = 0; ; ring++) {
            const length = ringLength(size, ring);
            if (from + length > total) return best;

            let reds = 0;
            for (let i = from; i < from + length; i++) {
                if (log ? log[i] === false : Math.floor((i + 1) * wrong / total) !== Math.floor(i * wrong / total)) reds++;
            }

            best = medalFor(reds, length);
            from += length;
        }
    };

    // Pictures drawn with days (the mockup: the calendar is meant to be painted in by the colours of the days, and there is more than a year
    // of empty weeks behind): creatures of 7 by 7 in the colours of the rewards, a page of the calendar each. s silver, g gold, d diamond,
    // p the perfect day, k an eye
    const CREATURES = [
        ['..p.p..', '.ppppp.', 'ppkpkpp', 'ppppppp', 'p.ppp.p', 'p.p.p.p', '..p.p..'],
        ['g.....g', 'gg...gg', 'ggggggg', 'gkgggkg', 'gggsggg', '.ggggg.', '..ggg..'],
        ['..ddd..', '.ddddd.', 'dkddkdd', 'ddddddd', 'ddddddd', 'ddddddd', 'd.d.d.d'],
        ['..ppp..', '.ppppp.', '.pkpkp.', '.ppppp.', 'ppppppp', 'p.p.p.p', 'p.p.p.p'],
        ['s.....s', 'sssssss', 'sgksgks', 'sssgsss', '.sssss.', '.sssss.', '..g.g..'],
        ['.......', '..ddd.d', '.dddddd', 'dkddddd', '.dddddd', '..ddd.d', '.......'],
        ['...g...', '.sssss.', '.sdsds.', '.sssss.', 'sssssss', 's.sss.s', '..s.s..'],
        ['..ggg..', '.ggggg.', '.gkgkg.', 'ggpppgg', 'ggggggg', '.ggggg.', '..p.p..'],
        ['.......', 'dd...dd', 'dkdddkd', 'ddddddd', 'dpppppd', '.ddddd.', 'dd...dd']
    ];
    // (the colours are those of the set of rewards chosen, 12.7: of four, or of six, where some creatures take the ruby and the emerald
    // the four have not got -- by their place in the list)
    const SIX = { 3: { p: 'ruby' }, 6: { d: 'ruby' }, 7: { p: 'ruby' }, 8: { d: 'emerald', p: 'ruby' } };
    const pixel = (dot, at) => {
        if (dot === 'k') return null;
        const six = MEDALS.length === 6;
        // (the ruby creatures stay ruby in the set of five; a colour the set has not got falls back to the usual one)
        const own = SIX[at] && SIX[at][dot];
        const name = own && AWARD[own] ? own : { s: 'silver', g: 'gold', d: 'diamond', p: six ? 'amethyst' : 'perfect' }[dot];

        return AWARD[name];
    };

    const FACE = { done: '#4fd1a5', gold: '#f2b807', missed: '#ef6f5a99' };
    const ACCENT = '#ef6f5a';

    // The outline of the bonus word's card, which today's nine segments are
    // laid along: a path of 90 from the top's middle, a segment and its gap
    // ten of it. Each segment is a stroke of its own, lit whole or not at all.
    const OUTLINE = 'M25 3.5H38.5a8 8 0 0 1 8 8v17a8 8 0 0 1-8 8H11.5a8 8 0 0 1-8-8v-17a8 8 0 0 1 8-8Z';
    // The same outline drawn in by `inset`, for the layers of the mockup's option 12.5
    // The circle of 12.0 reaches to the left edge of the cards of the sets under it: wider and higher than the place of the ring, which it
    // overflows (the card around it is not moved by it)
    const ROUND = 25.2;
    // The edging of the round ring (12.6 of the panel, shown with the rewards): 1 none, 2 corners, 3 a band all round, 4 that band only while the pointer is over the ring. The band takes
    // room, and the circle is drawn in by as much, so that the two together stand where the circle stood
    const edging = () => (window.__ringRound && window.__ringAward > 1 && window.__ringMode === 5 ? window.__ringEdge || 1 : 1);
    const roundRadius = () => ROUND - (edging() === 3 ? 2.4 : 0);
    const outlineIn = (inset) => {
        // Option 12.0 of the mockup: a circle instead, begun at the top and walked the same way
        if (window.__ringRound) {
            const radius = roundRadius() - inset;

            return `M25 ${20 - radius}a${radius} ${radius} 0 0 1 0 ${2 * radius}a${radius} ${radius} 0 0 1 0 ${-2 * radius}Z`;
        }

        const r = Math.max(2, 8 - inset * 0.6);
        const wide = 43 - 2 * inset - 2 * r;
        const high = 33 - 2 * inset - 2 * r;

        return `M25 ${3.5 + inset}h${wide / 2}a${r} ${r} 0 0 1 ${r} ${r}v${high}a${r} ${r} 0 0 1 ${-r} ${r}h${-wide}a${r} ${r} 0 0 1 ${-r} ${-r}v${-high}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
    };

    // The gaps between the segments, cut across the whole ring by straight strips of one width. A dash ends across the line of the outline,
    // so a gap made by the dashes opened into a wedge on a corner and the segments looked ragged. One mask for all the segments of an
    // outline; its id tells everything it depends on, so that copies of the ring on one page agree
    const cutsOf = (inset, count, gap) => {
        const id = `ring-cut-${window.__ringRound ? 'o' : 'r'}-${count}-${Math.round(inset * 100)}`;
        const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        probe.setAttribute('d', outlineIn(inset));
        const total = probe.getTotalLength();
        const at = (length) => probe.getPointAtLength((length + total) % total);
        const lines = Array.from({ length: count }, (_, i) => {
            const here = i / count * total;
            const point = at(here);
            const back = at(here - 0.1);
            const on = at(here + 0.1);
            // (half of the strip, square to the outline, long enough to cross the stroke)
            const reach = 4 / (Math.hypot(on.x - back.x, on.y - back.y) || 1);
            const x = -(on.y - back.y) * reach;
            const y = (on.x - back.x) * reach;

            return `<line x1="${point.x - x}" y1="${point.y - y}" x2="${point.x + x}" y2="${point.y + y}" />`;
        }).join('');

        return {
            id,
            html: `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="70" height="60"><rect x="-10" y="-10" width="70" height="60" fill="#fff" /><g stroke="#000" stroke-width="${gap * total / 90}">${lines}</g></mask></defs>`,
        };
    };

    /*
     * A day as a number: days since 1 January 1970 on this device's clock,
     * midnight to midnight where the player is. The offset is the one of
     * that moment, so a change of summer time moves no answer into another
     * day. The date of a day is read back in UTC, which is what the number
     * counts in.
     */
    const dayOf = (ts) => Math.floor((ts - new Date(ts).getTimezoneOffset() * 60000) / DAY);
    const dateOf = (day) => new Date(day * DAY);

    // The day a week starts on, as Date counts them: 0 Sunday, 1 Monday, 6
    // Saturday. Handed in by the catalog, from the settings or, where nobody
    // has chosen, from the reader's language -- see weekStartFor.
    let weekStart = 1;

    // The first day of the week a day is in. 1 January 1970 was a Thursday.
    const weekOf = (day) => day - ((((day + 4) % 7) - weekStart + 14) % 7);

    /*
     * The first day of the week where a language is spoken, for the reader
     * who has not chosen one: the region of the browser's own locale when it
     * is in that language (en-GB starts on Monday, en-US on Sunday), and the
     * region the language is likeliest to mean otherwise. The browser knows
     * the answer (Intl.Locale, getWeekInfo -- weekInfo before Chrome 130);
     * a short list of regions stands in where it does not. A week that starts
     * on Friday, the Maldives', starts on Saturday here: the three days are
     * what the setting offers.
     */
    const SUNDAY = 'AG AS BD BR BS BT BW BZ CA CN CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'.split(' ');
    const SATURDAY = 'AF BH DJ DZ EG IQ IR JO KW LY MV OM QA SD SY'.split(' ');

    function weekStartFor(lang) {
        const tag = (navigator.languages || []).find(t => t.split('-')[0] === lang) || lang || 'en';
        let first = null;

        try {
            const locale = new Intl.Locale(tag).maximize();
            const info = typeof locale.getWeekInfo === 'function' ? locale.getWeekInfo() : locale.weekInfo;

            if (info && info.firstDay) first = info.firstDay;
            else if (SUNDAY.includes(locale.region)) first = 7;
            else if (SATURDAY.includes(locale.region)) first = 6;
        } catch (e) {
            // A tag Intl does not take: Monday, the commonest
        }

        return first === 7 ? 0 : first === 6 || first === 5 ? 6 : 1;
    }

    const threshold = (i) => (i < GIFTS.length ? GIFTS[i] : GIFTS[GIFTS.length - 1] + 50 * (i - GIFTS.length + 1));

    const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    /*
     * Everything the card shows, worked out from the sets as they are now.
     *
     * Every set is read, the deleted ones too: they were played, and the
     * days they were played on happened. The tray bank has no answers. In a
     * set whose timers are switched off (the eye's menu, see store.viewOf)
     * nothing is early: every word of it is offered as due.
     */
    function read(now = Date.now()) {
        const today = dayOf(now);
        const words = new Map();
        let first = null;
        let wrong = 0;

        store.allSets().forEach(set => {
            if (set.traybank) return;

            const timed = store.viewOf(set).srs;

            (set.words || []).forEach(word => {
                if (!word.repetitions || !word.repetitions.length) return;

                spacedRepetitions.getWordProgress(word, now).answers.forEach(answer => {
                    const day = dayOf(answer.timestamp);

                    if (first === null || day < first) first = day;

                    if (!answer.success) {
                        if (day === today) wrong++;
                        return;
                    }

                    if (answer.early && timed) return;

                    if (!words.has(day)) words.set(day, new Set());
                    words.get(day).add(set.id + '\n' + word.original);
                });
            });
        });

        // The days start with the first answer ever given: before it there
        // is nothing to have missed.
        if (first === null || first > today) first = today;

        const count = (day) => (words.has(day) ? words.get(day).size : 0);

        // The gifts taken, by the day they were the gift of.
        const taken = new Set(store.inventory()
            .filter(entry => entry.type === 'genGift' && Number.isInteger(entry.day))
            .map(entry => entry.day));

        /*
         * The runs, day by day. A day is kept by its plan, or, on a gift's
         * day, by the gift taken. Today counts once it is kept and is not
         * missed until it is over: a run lives on through a today not yet
         * played. `step` is which gift of the run comes next, and starts over
         * with the run.
         *
         * A gift is taken on its day (the owner): today's waits to be taken
         * (`ready`), and so it does when the plan has kept the day already.
         * A gift's day gone by untaken but kept by its plan keeps the run, and
         * its gift is gone with the day. Were those to wait, a history from
         * before the gifts came with the streak would hand a long-time player
         * a gift for every run in it at once.
         */
        const plan = (day) => count(day) >= PLAN;
        const byGift = new Set();
        const earned = [];
        let due = null;
        let total = 0;
        let run = 0;
        let record = 0;
        let step = 0;

        for (let day = first; day <= today; day++) {
            const gift = run + 1 === threshold(step);
            const kept = plan(day) || (gift && taken.has(day));

            if (kept) {
                total++;
                run++;
                record = Math.max(record, run);

                if (!plan(day)) byGift.add(day);

                if (gift) {
                    earned.push(day);
                    step++;
                }
            } else if (day < today) {
                run = 0;
                step = 0;
            } else if (gift) {
                due = day;
            }
        }

        const ready = due !== null || (earned.includes(today) && !taken.has(today)) ? [today] : [];
        const keptToday = plan(today) || byGift.has(today);

        return {
            today: today,
            first: first,
            count: count,
            kept: (day) => plan(day) || byGift.has(day),
            wrong: wrong,
            total: total,
            streak: run,
            record: record,

            // Gifts taken, which is what the generations count -- see gensLeft.
            gifts: earned.filter(day => taken.has(day)).length,

            // Today, when today's gift is there to take.
            ready: ready,

            // The day the next gift comes if every day from today is kept:
            // today is a day of the run once it is kept, or the next one.
            giftDay: ready.length ? ready[0] : today + threshold(step) - run - (keptToday ? 0 : 1),

            bank: bankOf(first, today, count, byGift)
        };
    }

    /*
     * The bank, played out day by day from the day the tray bank came (its
     * `createdAt`, which server/traybank.py keeps when the set is topped up).
     *
     * The tray keeps every word ever taken into it, in the order taken,
     * each with the moment it was (`at`); a word that has gone on to the
     * catalog with Add stays, marked with the moment it went (`taken`). The
     * words standing in the bank are the ones not gone; keeping the gone ones
     * is what lets the past be played out as it was.
     *
     * A kept day earns a word to take, or brings back the first struck one
     * if there is one; a missed day strikes the last word still standing. A
     * gift's day kept by the gift alone does neither: the plan is what the
     * bank is for. The struck words are therefore always the last ones. Each
     * day's own events are played before the day itself is: the words taken
     * in and the words gone out that day, in the order they happened.
     *
     * The three words offered are the first three of the tray bank, less any
     * the bank has already -- the set is the server's too, and a copy of it
     * topped up there may come back with a word this device moved. The two
     * passed over are moved to the set's end when one is taken (takeWord), so
     * the next offer is three new words while the set lasts.
     */
    const OFFER = 3;

    const sourceSet = () => store.allSets().find(set => set.traybank && !set.archived) || null;
    const traySet = () => store.allSets().find(set => set.tray && !set.archived) || null;

    function bankOf(first, today, count, byGift) {
        const source = sourceSet();
        const kept = traySet();
        const all = ((kept && kept.words) || []).slice().sort((a, b) => (a.at || 0) - (b.at || 0));

        const gone = new Map();
        all.forEach(w => { if (w.taken) gone.set(w.taken, (gone.get(w.taken) || 0) + 1); });

        const events = all.map(w => ({ at: w.at || 0, word: w }))
            .concat([...gone].map(([at, n]) => ({ at: at, count: n })))
            .sort((a, b) => a.at - b.at);

        let standing = 0;
        let struck = 0;
        let earned = 0;
        let next = 0;

        const play = (until) => {
            while (next < events.length && dayOf(events[next].at) <= until) {
                const event = events[next++];

                if (event.word) standing++;
                else standing -= Math.min(event.count, standing - struck);
            }
        };

        const since = source && source.createdAt ? dayOf(source.createdAt) : all.length ? dayOf(all[0].at || 0) : null;

        if (since !== null) {
            for (let day = Math.max(first, since); day <= today; day++) {
                play(day);

                if (count(day) >= PLAN) {
                    if (struck) struck--;
                    else earned++;
                } else if (day < today && !byGift.has(day) && standing - struck > 0) {
                    struck++;
                }
            }

            play(Infinity);
        }

        const words = all.filter(w => !w.taken);
        const have = new Set(all.map(w => w.original));
        const queue = ((source && source.words) || []).filter(w => !have.has(w.original));
        const pending = Math.max(0, earned - all.length);

        struck = Math.min(struck, words.length);

        return {
            source: source,
            words: words,
            struck: struck,
            ready: words.length - struck,
            pending: pending,
            offer: pending ? queue.slice(0, OFFER) : [],

            // The three that would be offered, earned or not -- see rehearsal.
            next: queue.slice(0, OFFER)
        };
    }

    /*
     * A word taken: moved whole from the tray bank into the bank, with
     * the moment, and the two words offered beside it moved to the source's
     * end. Both sets are dated, as any change a person makes to a set is, and
     * go to the server and the other devices like one. The bank is made the
     * first time, in the source's two languages.
     */
    async function takeWord(chosen, shown) {
        const source = sourceSet();
        if (!source) return;

        let bank = traySet();

        if (!bank) {
            bank = { id: 'tray', tray: true, title: 'Tray', originalLang: source.originalLang, translationLang: source.translationLang, words: [] };
            store.addSet(bank, true);
        }

        const passed = shown.map(w => w.original).filter(w => w !== chosen.original);
        const rest = source.words.filter(w => w.original !== chosen.original);

        source.words = rest.filter(w => !passed.includes(w.original)).concat(rest.filter(w => passed.includes(w.original)));
        bank.words.push({ original: chosen.original, translation: chosen.translation, at: Date.now() });

        store.touch(source);
        store.touch(bank);
        await store.save();
    }

    /*
     * Free generations of a set by the model left: three to start with and
     * one a gift taken, less every one spent -- each the person asked for, a
     * Regenerate included, and none of the attempts the form makes by itself
     * when a reply fails its check (the owner). The spending is the
     * profile's journal (store.inventory), and so are the gifts taken.
     *
     * Kept on the device only, for now: the server does not count them yet
     * (the owner, 9 December 2026).
     */
    function gensLeft() {
        const spent = store.inventory().filter(entry => entry.type === 'genSpent').length;

        return Math.max(0, FREE_GENS + read().gifts - spent);
    }

    function monthName(at, form) {
        const name = new Intl.DateTimeFormat(tr.now, { month: form, timeZone: 'UTC' }).format(at).replace('.', '');

        return name.charAt(0).toLocaleUpperCase(tr.now) + name.slice(1);
    }

    // What the card was last drawn from, for mount to wire up.
    let drawn = null;

    // The row the calendar was left on in this page's life -- scrolled or
    // paged there -- so that a redraw of the catalog does not take it back.
    let stood = null;

    // What the catalog does after the bank changed -- a word picked, a set
    // made, a gift taken: send it on, draw again. And a redraw alone, for a
    // rehearsal, which changes nothing to send.
    let changed = () => {};
    let redraw = () => {};

    // The gifts already grown into sight in this page's life, by day.
    const grown = new Set();

    /*
     * A rehearsal of the two moments, for trying the screens out (the owner,
     * 9 December 2026: for testing, nothing written). A press on the card of
     * the word today earns fills its nine segments and sets it jumping; a
     * press on the small gift ahead grows it there. From then on each goes as
     * it would -- the window of three words, the burst of the gift and its
     * flight -- with nothing put in the journal: no word picked, no gift
     * taken, no generation added. A word taken in a rehearsal stands at the
     * end of the bank until the page is loaded again.
     */
    const rehearsal = { word: false, gift: null, words: [] };

    // The three words a rehearsal offers: those the bank would offer next,
    // less the ones a rehearsal took already, and where there is no tray bank
    // three words of the sets on the list.
    function rehearsedOffer() {
        const taken = new Set(rehearsal.words.map(w => w.original));
        const next = read().bank.next.filter(w => !taken.has(w.original));

        if (next.length) return next;

        return store.sets().flatMap(set => set.words || []).filter(w => !taken.has(w.original)).slice(0, OFFER);
    }

    // A line round the grown gift, in the ink of the headings -- light on the
    // navy, navy on the cream -- so that it does not run into the coloured
    // days under it (the owner, 9 December 2026). An emoji has no edge to
    // draw, so it is four shadows of itself, one to each side.
    const OUTLINE_OF = (ink) => [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]
        .map(([x, y]) => `drop-shadow(${x}px ${y}px 0 ${ink})`).join(' ');

    const SPARK = (size, fill) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" aria-hidden="true" style="display: block;"><path d="M12 2c.7 5.4 3.1 8.2 10 10-6.9 1.8-9.3 4.6-10 10-.7-5.4-3.1-8.2-10-10 6.9-1.8 9.3-4.6 10-10z"></path></svg>`;

    /*
     * The card, as markup: the calendar and its three figures on the left,
     * today and the bank on the right.
     */
    // `only`: the calendar column alone (the figures under it included), for the window that shows the calendar as a gift (see openReveal)
    function html(look, only) {
        useSet();
        const c = COLOURS[look.dark ? 'dark' : 'light'];
        const s = read();

        // The option 9.3 of the mockup: the card starts as the day alone; a press on it gives the calendar (openReveal), after which the
        // card is the one of 9.1 -- the calendar at the left, the day smaller at the right -- but with no bank yet. The calendar that is
        // given is empty (the days are not lived yet): only today stands out. `only` is the picture that flies out of the card, which is
        // the empty calendar with nothing round it
        const nocalMode = document.documentElement.dataset.nocal === '1' && !window.__calMeasuring;
        const revealed = nocalMode && !!window.__calRevealed;
        const blank = !!only || revealed;

        // The first page starts five weeks before the week of the first
        // answer, so that a new player opens on today with a little of the
        // month before it. Pages are counted from there, and stay where they
        // are: they are what a picture drawn in the calendar is drawn on.
        const anchor = weekOf(s.first) - BEHIND * 7;
        const todayRow = (weekOf(s.today) - anchor) / 7;
        const rows = Math.ceil((todayRow + AHEAD + 1) / PAGE) * PAGE;
        const open = Math.max(0, Math.min(rows - PAGE, todayRow - BEHIND));

        drawn = { s: s, c: c, look: look, open: open, anchor: anchor };

        const cells = [];
        // What today has earned so far (12.5.2, 12.5.3), for its cell here and the heading of the card
        const todayWrong = nocalMode ? (window.__firstDayWrong || 0) : s.wrong;
        const todayRight = nocalMode ? Math.max(0, (window.__firstDayN || 0) - todayWrong) : s.count(s.today);
        const medal = dayMedal(todayRight, todayWrong, ringSize(), nocalMode ? (window.__ringLog || []) : null);

        for (let i = 0; i < rows * 7; i++) {
            const day = anchor + i;
            const n = s.count(day);
            const snap = i % 7 ? '' : 'scroll-snap-align: start; ';
            const ring = day === s.today ? ` box-sizing: border-box; border: 1.5px solid ${look.heading};` : '';

            // The next gift, small, on its day ahead. A gift to take is drawn
            // over the days instead, large -- see the button below.
            if (!blank && !s.ready.length && rehearsal.gift === null && day === s.giftDay) {
                cells.push(`<span class="cal-gift-try" data-day="${day}" style="${snap}display: grid; place-items: center; border-radius: 2.5px; font-size: 10px; line-height: 1; cursor: pointer;${ring}">🎁</span>`);
                continue;
            }

            let fill = day === s.today ? 'transparent' : c.empty;
            let ink = look.body;

            // (nothing but the colours of the rewards, 12.7, is ever in the calendar: a day missed has none)
            if (blank) {
                if (day === s.today) {
                    fill = AWARD.gold;
                    ink = '#06281c';
                }
            } else if (day >= s.first && day <= s.today) {
                if (n >= GOLD) {
                    fill = AWARD.gold;
                    ink = '#06281c';
                } else if (s.kept(day)) {
                    fill = AWARD.silver;
                    ink = '#06281c';
                }
            }

            // The pages the record plays through (every seven weeks from the very first), those wholly before the one the calendar opens
            // on, the nearest first: one creature on each, on the days that have nothing of their own to show
            const page = Math.floor(i / 7 / PAGE);
            const back = Math.floor(open / PAGE) - page;
            if (back >= 1 && (page === 0 || back <= CREATURES.length) && (blank || day < s.first)) {
                // (the very first page holds no picture: one does not know yet that days can be drawn with, one just studies and skips a
                // day now and then -- a mess of rewards and missed days, which are left empty, the same on every redraw)
                if (page === 0) {
                    const luck = Math.abs(Math.sin((i + 1) * 12.9898) * 43758.5453) % 1;
                    if (luck > 0.35) fill = AWARD[MEDALS[Math.floor((luck - 0.35) / 0.65 * MEDALS.length)]];
                } else {
                    const dot = CREATURES[back - 1][Math.floor(i / 7) % PAGE][i % 7];
                    if (dot !== '.') fill = pixel(dot, back - 1) || fill;
                }
            }

            if (medal && day === s.today) {
                fill = AWARD[medal];
                ink = medal === 'ruby' || medal === 'amethyst' || medal === 'perfect' ? '#fff' : '#06281c';
            }

            cells.push(`<span${blank && day === s.today ? ' class="cal-today"' : ''} style="${snap}border-radius: 2.5px; display: grid; place-items: center; font-size: 7.5px; font-weight: 700; line-height: 1; color: ${ink}; background: ${fill};${ring}"><span class="cal-date">${dateOf(day).getUTCDate()}</span></span>`);
        }

        // A month has the weeks whose last day is in it. Its name, turned, keeps
        // to what is on screen of those weeks; a month of another year says
        // which.
        const blocks = [];

        for (let row = 0; row < rows; row++) {
            const end = dateOf(anchor + row * 7 + 6);
            const key = end.getUTCFullYear() * 12 + end.getUTCMonth();
            const last = blocks[blocks.length - 1];

            if (last && last.key === key) last.rows++;
            else blocks.push({ key: key, at: end, row: row, rows: 1 });
        }

        // A month with a single week here -- only ever the first or the last
        // -- goes unnamed: a turned name in eleven pixels is two letters of it.
        const year = dateOf(s.today).getUTCFullYear();
        const nowAt = dateOf(s.today);
        const nowKey = nowAt.getUTCFullYear() * 12 + nowAt.getUTCMonth();
        // The picture of the gift names the month of today alone (no other month, no year)
        const labels = blocks.filter(block => block.rows > 1 && (!only || block.key === nowKey)).map(block => {
            const text = block.at.getUTCFullYear() === year ? monthName(block.at, 'long')
                : `${monthName(block.at, 'short')} ’${String(block.at.getUTCFullYear()).slice(2)}`;
            const size = text.length > 9 ? 7.5 : text.length > 7 ? 8 : 9;

            return `<span${block.key === nowKey ? '' : ' data-extra'} style="position: absolute; left: 0; top: calc(var(--pitch, 13px) * ${block.row}); width: 10px; height: calc(var(--pitch, 13px) * ${block.rows} - var(--gap, 2px));"><span style="position: sticky; top: 7px; display: block; width: 10px; height: calc(var(--pitch, 13px) * ${Math.min(4, block.rows)} - var(--gap, 2px)); overflow: hidden; writing-mode: vertical-rl; transform: rotate(180deg); text-align: center; font-size: ${size}px; font-weight: 700; line-height: 10px; color: ${look.body};">${esc(text)}</span></span>`;
        }).join('');

        const arrow = (up, side) => `<svg class="cal-arrow ${up ? 'is-up' : 'is-down'}" width="10" height="7" viewBox="0 0 10 7" aria-hidden="true" style="${side}: 0; ${up ? 'top' : 'bottom'}: 0; fill: ${c.arrow};${side === 'left' ? ` background: ${look.ground};` : ''}"><path d="${up ? 'M5 1.5 8.5 5.5h-7z' : 'M1.5 1.5h7L5 5.5z'}" /></svg>`;

        // The three figures are also the calendar's pager, unmarked (the
        // owner): the total turns nine weeks back, the streak nine ahead, and
        // the record plays every page from the first -- see mountDays.
        const stat = (cls, go, n, text, colour) => `<button type="button" class="${cls}" data-cal="${go}" style="padding: 0; border: none; background: none; font-family: inherit; text-align: center; line-height: 1; cursor: pointer; user-select: none; -webkit-user-select: none;"><b style="display: block; font-size: 13px; line-height: 1.05; color: ${colour};">${n}</b><span style="display: block; font-size: 9px; font-weight: 700; line-height: 1; color: ${look.body};">${esc(text)}</span></button>`;

        // Today: the words to go and the nine segments round the word they
        // earn; past nine, what is left to gold, the segments turning gold.
        // The option 9.3: the day is a new one, and its words are counted by the reviews of the cards of words made here (see calendar.reviewed), from
        // none; each review lights one segment of the ring
        const n = nocalMode ? (window.__firstDayN || 0) : s.count(s.today);
        const size = ringSize();
        const top = size + GOLD - PLAN;
        const heading = n < size ? tr('calMore', { n: size - n }) : n < top ? tr('calGold', { n: top - n }) : tr('calGolden');
        // A day with a reward is named after the last one
        const en = !(document.documentElement.lang || '').startsWith('ru');
        const NAMES = { perfect: ['Perfect day!', 'Идеальный день!'], emerald: ['Emerald day!', 'Изумрудный день!'], silver: ['Silver day!', 'Серебряный день!'], gold: ['', ''], ruby: ['Ruby day!', 'Рубиновый день!'], diamond: ['Diamond day!', 'Бриллиантовый день!'], amethyst: ['Amethyst day!', 'Аметистовый день!'] };
        // (gold keeps the words of the app's own golden day)
        const named = !medal ? '' : medal === 'gold' ? tr('calGolden') : NAMES[medal][en ? 0 : 1];
        // The word that names the reward -- the first one of the heading -- carries its colour: in the letters (12.5.3), in a hard shadow
        // under white letters, as in comics (12.5.4), in a dashed line under the word (12.5.5), or in letters over a plain shadow (12.5.6). "day" stays as any heading is
        const title = medal ? named : heading;
        const cut = title.indexOf(' ');
        // (hard as in comics, or blurred when the box of that option is ticked: see 12.5.4.1 and 12.5.6.1)
        const shade = (colour, option) => ((window.__ringBlur || {})[option]
            ? `2px 3px 5px ${colour}, 0 0 10px ${colour}`
            : `1px 1px 0 ${colour}, 2px 2px 0 ${colour}, 3px 3px 0 ${colour}`);
        const paint = medal && {
            3: `color: ${AWARD[medal]};`,
            4: `text-shadow: ${shade(AWARD[medal], 4)};`,
            5: `text-decoration: underline dashed ${AWARD[medal]}; text-decoration-thickness: 3px; text-underline-offset: 5px; text-decoration-skip-ink: none;`,
            // (4 the other way about: the letters in the colour, the hard shadow under them as a heading's letters are)
            6: `color: ${AWARD[medal]}; text-shadow: ${shade(look.heading, 6)};`,
            // (an outline round white letters: drawn under them, so that they keep their own thickness)
            7: `-webkit-text-stroke: 3px ${AWARD[medal]}; paint-order: stroke fill;`,
            8: `color: ${AWARD[medal]}; -webkit-text-stroke: 3px ${look.heading}; paint-order: stroke fill;`,
            // (no shadow: the letters are the heading's colour at the top and run down into the reward's)
            9: `display: inline-block; background: linear-gradient(180deg, ${look.heading} 64%, ${AWARD[medal]} 76%); -webkit-background-clip: text; background-clip: text; color: transparent;`,
            // (the same running from left to right: from the heading's colour into the reward's)
            10: `display: inline-block; background: linear-gradient(90deg, ${look.heading} 20%, ${AWARD[medal]} 85%); -webkit-background-clip: text; background-clip: text; color: transparent;`
        }[window.__ringAward];
        const headingHtml = paint && cut > 0
            ? `<span class="cal-reward-word" data-colour="${AWARD[medal]}" style="${paint} cursor: pointer;">${esc(title.slice(0, cut))}</span>${esc(title.slice(cut))}`
            : esc(title);
        // Over the heading beside the ring: how many answers the day has, the same number as the ring has lit
        const done = nocalMode ? window.__firstDayN || 0 : n;
        const form = done % 10 === 1 && done % 100 !== 11 ? 'повторение' : done % 10 >= 2 && done % 10 <= 4 && (done % 100 < 12 || done % 100 > 14) ? 'повторения' : 'повторений';
        // How many cards (a card may hold several words) wait to be repeated now: those begun whose time has come, or, when there are none, those not begun yet
        const words = store.sets().flatMap((set) => store.wordsOf(set.id)).map((item) => item.word);
        const begun = words.filter((word) => (word.repetitions || []).length);
        const waiting = begun.filter((word) => spacedRepetitions.isWordDue(word)).length || words.length - begun.length;
        const waitingForm = waiting % 10 === 1 && waiting % 100 !== 11 ? ['карточка', 'готова'] : waiting % 10 >= 2 && waiting % 10 <= 4 && (waiting % 100 < 12 || waiting % 100 > 14) ? ['карточки', 'готовы'] : ['карточек', 'готовы'];
        const waitingWord = en ? `card${waiting === 1 ? '' : 's'}` : waitingForm[0];
        const waitingEnd = en ? 'ready to repeat' : `${waitingForm[1]} к повторению`;
        // Once there are answers: how many of them out of how many wait
        const share = waiting ? `${done} / ${waiting}` : `${done}`;
        const doneWord = en ? `review${done === 1 && !waiting ? '' : 's'}` : waiting ? 'повторений' : form;
        const small = `margin: 0; font-size: 11px; font-weight: 700; line-height: 1.2; white-space: nowrap; color: ${look.body};`;
        const soFar = done ? `<p class="cal-so-far" data-flip="sofar" style="${small}">${en ? `${share} ${doneWord} today already` : `Сегодня уже ${share} ${doneWord}`}</p>`
            : waiting ? `<p class="cal-so-far" data-flip="sofar" style="${small}">${en ? 'Today' : 'Сегодня'} ${waiting} ${waitingWord}<br>${waitingEnd}</p>` : '';
        // Options 21.2 to 21.4: the answers of the day in large letters beside the ring; the name of the day in one line under the ring, in
        // the room between it and the words (2), in one line over it (3), or not at all (4)
        const ringText = Number(document.documentElement.dataset.ringtext) || 1;
        const under = ringText > 1;
        const nameLine = (margin) => `<h2 data-flip="head" style="margin: ${margin}; font-size: 18px; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; white-space: nowrap; color: ${look.heading};">${headingHtml}</h2>`;
        const soWords = (first, number, word, of) => `<p class="cal-so-far" data-flip="sofar" style="margin: 0; font-weight: 800; line-height: 1.2; white-space: nowrap; color: ${look.heading};"><span style="display: block; font-size: 15px; color: ${look.body};">${first}</span><span style="display: block; font-size: ${number > 99 ? 17 : of ? 18 : 19}px;"><span ${medal && ringText === 4 ? `class="cal-reward-word" data-colour="${AWARD[medal]}" ` : ''}style="color: ${medal ? AWARD[medal] : FACE.done};${medal && ringText === 4 ? ' cursor: pointer;' : ''}">${number}</span>${of ? ` / ${of}` : ''} <span ${of ? `style="font-size: ${number > 99 ? 11.5 : 13}px;"` : ''}>${word}</span></span></p>`;
        // (the number is in the colour of the reward; three figures take a smaller letter, or the line stood out of the app)
        const soReady = !waiting ? '' : `<p class="cal-so-far" data-flip="sofar" style="margin: 0; font-weight: 800; line-height: 1.15; white-space: nowrap; color: ${look.heading};"><span style="display: block; font-size: 14px; color: ${look.body};">${en ? 'Today' : 'Сегодня'}</span><span style="display: block; font-size: 19px;"><span style="color: ${FACE.done};">${waiting}</span> ${waitingWord}</span><span style="display: block; font-size: 12.5px; color: ${look.body};">${waitingEnd}</span></p>`;
        const soLarge = !done ? soReady : en ? soWords('Today already', done, doneWord, waiting) : soWords('Сегодня уже', done, doneWord, waiting);
        // In 12.5.2 a square of that colour stands in the row under the heading, before the two counters, as high as they are
        const medalSquare = (side) => (medal && window.__ringAward === 2 ? `<span class="cal-medal" style="flex: none; align-self: center; width: ${side}px; height: ${side}px; border-radius: ${side / 4}px; background: ${AWARD[medal]};"></span>` : '');
        // What a plate of the counters says: the answers made in their time with a full dot and the early ones with a ring, the same two
        // marks as on the card of a word (there in grey and red, here in the green and the red of the plates)
        const counts = (all, kind, colour) => {
            const early = Math.min(all, nocalMode ? window[kind] || 0 : 0);
            const dot = (shape) => `<svg viewBox="0 0 10 10" width="0.62em" height="0.62em" style="margin-right: 0.3em;" aria-hidden="true">${shape}</svg>`;

            // (a count of none is not shown, nor its dot; a plate with neither is not there at all -- see pill)
            return [
                [all - early, `<circle cx="5" cy="5" r="5" fill="${colour}" />`],
                [early, `<circle cx="5" cy="5" r="3.5" fill="none" stroke="${colour}" stroke-width="3" />`]
            ].filter(([count]) => count > 0).map(([count, shape]) => `${dot(shape)}${Math.min(count, 999)}`).join('<span style="display: inline-block; width: 0.6em;"></span>');
        };
        // A press on the counters tells what the marks of the dots mean: the colour is the answer, a full dot or a hollow one is whether the
        // review was at its time. It opens over the counters -- under them it would be cut off by the foot of the card
        const tallyHint = () => {
            const row = (shape, colour, ru, english) => `<span style="display: flex; align-items: center; gap: 7px;"><svg viewBox="0 0 10 10" width="9" height="9" style="flex: none;" aria-hidden="true">${shape === 'full' ? `<circle cx="5" cy="5" r="5" fill="${colour}" />` : `<circle cx="5" cy="5" r="3.5" fill="none" stroke="${colour}" stroke-width="3" />`}</svg>${en ? english : ru}</span>`;
            return `<span class="cal-tally-hint" hidden style="position: absolute; right: 0; bottom: calc(100% + 7px); z-index: 7; padding: 7px 10px; border-radius: 9px; background: ${c.pop}; border: 1px solid ${c.dash}; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25); font-size: 11.5px; font-weight: 600; line-height: 1.5; text-align: left; white-space: nowrap; color: ${look.heading};">${row('full', c.mint, 'верно, в срок', 'right, on time')}${row('ring', c.mint, 'верно, раньше срока', 'right, ahead of time')}${row('full', c.coral, 'ошибка, в срок', 'wrong, on time')}${row('ring', c.coral, 'ошибка, раньше срока', 'wrong, ahead of time')}</span>`;
        };
        // A rehearsal shows the nine segments full -- see rehearsal.
        // The option 9.3, after the calendar has been given and before the first word is taken: the day's nine are full and the card jumps, waiting
        // for the word (a press on the card gives the three to pick from, as in a rehearsal)
        const giftWord = revealed && !window.__calBank;
        const trial = giftWord || (rehearsal.word && !(s.bank.pending > 0 && s.bank.offer.length > 0));
        // The option 12.2 of the mockup: the ring is the balance of the day -- from its top the right answers go round to the right, the
        // mistakes to the left. More of both than it has places for, and they share it in proportion (either keeping one place at least).
        // In 9.3 the day is counted by all its answers, so there the right ones are what is left of them after the mistakes
        // (only a rehearsal shows it all lit: after the calendar has been given the ring is the same day still, smaller and nothing else)
        // (nor in 9.3, where an armed word leaves the ring the day it was)
        const rehearsed = trial && !giftWord && !nocalMode;
        const balance = window.__ringMode >= 2 && !rehearsed;
        const wrong = nocalMode ? (window.__firstDayWrong || 0) : s.wrong;
        const right = nocalMode ? Math.max(0, n - wrong) : n;
        let red = wrong;
        let green = right;
        // 12.3, the dynamic one: as many segments as in the others until all of them are coloured, then one more for every word reviewed; none of
        // them turns gold
        const growing = balance && window.__ringMode >= 3;
        const layered = balance && window.__ringMode === 5;
        const count = growing && !layered ? Math.max(size, right + wrong) : size;
        if (green + red > count) {
            red = Math.min(right ? count - 1 : count, Math.max(wrong ? 1 : 0, Math.round(count * wrong / (right + wrong))));
            green = count - red;
        }
        // (the outline is 90 long: a segment and its gap share it, the gap no more than a third of the two when they are many)
        // (Each path shows one dash and no more: a pattern as long as the outline came round again where the browser measured it a hair
        // short, and a sliver of a segment stood at the top of an inner layer)
        const unit = 90 / count;
        const gap = Math.min(2, unit / 3);
        const cuts = cutsOf(0, count, gap);
        // 12.9 of the panel of the mockup: the ring is of dots round the word card, as on the icon of «learn 10 words» (the owner, 30 December
        // 2026) -- a dot in the place of each segment, grey until answered, then green or red
        const dotted = !!window.__ringDots && window.__ringMode === 5;
        const beads = (inset, colours, width, fixed, hollow, gap) => {
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            const length = (() => { path.setAttribute('d', outlineIn(inset)); return path.getTotalLength(); })();
            const r = fixed || Math.min(width * 0.85, length / colours.length * 0.36);
            // (drawn in by what the dot is wider than the stroke, so that its edge stands where the stroke's did)
            path.setAttribute('d', outlineIn(inset + (fixed ? 0 : Math.max(0, r - width / 2))));
            const round = path.getTotalLength();
            // (12.16, box 9.3 of the panel: a thin faint ring through the middle of the dots, under them, to tell the layers apart when
            // there are very many dots)
            const thread = window.__ringThread
                ? `<path class="ring-thread" d="${path.getAttribute('d')}" fill="none" stroke="${look.dark ? '#7890a6' : '#8a9bab'}" stroke-width="0.8" />`
                : '';

            return thread + colours.map((colour, i) => {
                // (the dot of a reward has a place of its own among these, `gap`: its size and the number of the dot it stands before. The
                // others move up to make room, or it lay over one and an answer was not to be seen)
                let along = i / colours.length * round;
                if (gap && colours.length > 1) {
                    const half = Math.max(gap.radius + r + 0.25, round / (colours.length + 1));
                    along = (gap.at / colours.length * round + half + (i - gap.at + colours.length) % colours.length * (round - 2 * half) / (colours.length - 1)) % round;
                }
                const at = path.getPointAtLength(along);

                // (an early one is a small ring, of the proportions of the mark on the plates of the card -- see counts)
                const look = hollow && hollow[i]
                    ? `r="${(r * 0.7).toFixed(2)}" fill="none" stroke="${colour}" stroke-width="${(r * 0.6).toFixed(2)}"`
                    : `r="${r.toFixed(2)}" fill="${colour}"`;

                return `<circle class="ring-bead" style="transform-box: fill-box; transform-origin: center;" cx="${at.x.toFixed(2)}" cy="${at.y.toFixed(2)}" ${look} />`;
            }).join('');
        };
        const lights = [];
        let segments = cuts.html + Array.from({ length: count }, (_, i) => {
            const lit = rehearsed ? FACE.done
                : balance ? (i < green ? (!growing && n > size && i < n - size ? FACE.gold : FACE.done) : i >= count - red ? c.coral : c.unlit)
                : n >= size ? (i < n - size ? FACE.gold : FACE.done) : (i < n ? FACE.done : c.unlit);

            lights.push(lit);
            return `<path d="${outlineIn(0)}" pathLength="90" fill="none" stroke="${lit}" stroke-width="6" stroke-dasharray="0 ${i * unit} ${unit} 1000" mask="url(#${cuts.id})" />`;
        }).join('');
        if (dotted) segments = beads(0, lights, 6);
        // How far the ring reaches past its radius: half of the arcs, or more with dots, which are wider than the arcs. The edging of
        // 12.6 keeps its distance from there -- measured from the arcs, the dots ate up part of the distance set in 12.6.5
        let reach = dotted ? 3 : 2.3;
        const full = right + wrong >= size;
        // (the radius of what is left free in the middle of the ring, in the units of the drawing: what stands there is sized by it)
        let hole = ROUND - 2.3;
        // 12.5, layers: when a ring is full, the next answer brings another one, to be coloured by it. The newest is the outer one, on the outline
        // itself; the older ones are drawn in towards the card, closer together the more of them there are. Each is coloured by its own
        // answers, the same way. (Oldest first in the drawing, so that a segment keeps its place in the list as layers are added)
        if (layered) {
            const total = right + wrong;
            // (how many each holds: see ringLength)
            const rings = [];
            for (let from = 0; ;) {
                const length = ringLength(size, rings.length);
                rings.push({ from, length });
                if (total <= from + length) break;
                from += length;
            }
            const layers = rings.length;
            // (where the order of the answers is not known, the mistakes are spread evenly through them)
            const log = window.__ringLog || [];
            const wasRight = (i) => (nocalMode ? log[i] !== false : Math.floor((i + 1) * wrong / total) === Math.floor(i * wrong / total));
            // The outer layer is always as thick as the only ring of a day (4.6 on the card) and stands where it does; the older ones are
            // thinner, the more of them the thinner, and go in from its inner edge -- deep into the
            // middle, as far as the question card there: the room was standing empty while the layers got hair thin
            const step = layers > 1 ? Math.min(5, 14.5 / (layers - 1)) : 0;
            const thin = Math.min(3.6, step * 0.7);
            if (layers > 1) hole = ROUND - (2.3 + (step - thin) + thin / 2 + (layers - 2) * step) - thin / 2;
            // Layers of dots: all the dots are of one size, that fits the tightest layer and the step between the layers. (A single layer
            // is drawn as it was, by `beads` itself)
            // (12.15, box 9.2 of the panel: the first layer is not held off by the size of what stands in the middle -- it comes in until
            // its dots are as close as those of the outer one, the object in the middle is made smaller to fit, and the layers between
            // are spread evenly)
            const spread = DOTS_AT - (layers - 1) * dotsStep(layers);
            const inner = dotted && window.__ringShrink ? Math.min(spread, DOTS_AT * rings[0].length / rings[layers - 1].length) : spread;
            const radiusOf = (k) => (layers > 1 ? inner + (DOTS_AT - inner) * k / (layers - 1) : DOTS_AT);
            const bead = dotted && layers > 1
                ? Math.min(dotsRadius(layers), ...rings.map((ring, k) => 0.44 * 2 * Math.PI * radiusOf(k) / ring.length))
                : 0;
            if (bead) {
                hole = radiusOf(0) - bead;
                reach = DOTS_AT + bead - ROUND;
            }
            // (the dots of the rewards go after all the layers, or the outer ones lay over the dots of the inner)
            const dots = [];
            // (the dot that names the day -- the last one earned, on the outermost of the closed layers -- is twice as wide as its layer and
            // lies on top)
            let best = null;
            // (the dots are drawn after the layers have been gone through: the last reward is bigger than the rest, and takes more room)
            const bodies = [];
            segments = Array.from({ length: layers }, (_, k) => {
                const depth = layers - 1 - k;
                const width = layers === 1 ? 6 : depth ? thin : 4.6;
                const inset = bead ? roundRadius() - radiusOf(k) : depth ? 2.3 + (step - thin) + thin / 2 + (depth - 1) * step : 0;
                const { from, length } = rings[k];
                const mine = Array.from({ length: Math.max(0, Math.min(length, total - from)) }, (_, i) => wasRight(from + i));
                const share = 90 / length;
                const space = Math.min(2, share / 3);
                const greens = mine.filter(Boolean).length;
                const reds = mine.length - greens;
                // (12.17, box 9.4 of the panel: which of this layer's dots are of early reviews. The green ones stand in the order of
                // their answers, the red ones in the same order from the end)
                const early = (right) => (dotted && window.__ringEarly && nocalMode
                    ? mine.map((was, i) => [was, !!(window.__earlyLog || [])[from + i]]).filter(([was]) => was === right).map((answer) => answer[1])
                    : []);
                const [earlyGreens, earlyReds] = [early(true), early(false)];
                const hollow = Array.from({ length }, (_, i) => (i < greens ? !!earlyGreens[i] : i >= length - reds && !!earlyReds[length - 1 - i]));
                const cuts = cutsOf(inset, length, space);
                const paths = Array.from({ length }, (_, i) => {
                    const lit = i < greens ? FACE.done : i >= length - reds ? c.coral : c.unlit;

                    return `<path d="${outlineIn(inset)}" pathLength="90" fill="none" stroke="${lit}" stroke-width="${width}" stroke-dasharray="0 ${i * share} ${share} 1000" mask="url(#${cuts.id})" />`;
                }).join('');

                // A full ring is rewarded (12.5.2, 12.5.3): a dot as wide as the ring where its green meets its red, in the colour of
                // the reward (see medalFor); the last of them is made bigger below
                let medal = '';
                if (window.__ringAward > 1 && mine.length === length) {
                    const earned = medalFor(reds, length);
                    const colour = AWARD[earned];
                    const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                    probe.setAttribute('d', outlineIn(inset));
                    const spot = probe.getPointAtLength((greens / length % 1) * probe.getTotalLength());
                    // (a ring of one layer is drawn thinner on the card than it is written here, see below)
                    const across = width === 6 ? 4.6 : width;

                    // (round, so that it looks right wherever on the outline it stands)
                    // (the white contour of 0.6 goes outside the colour: laid over the edge it ate into the dot)
                    medal = `<circle class="ring-medal" cx="${spot.x}" cy="${spot.y}" r="${across / 2 + 0.3}" fill="${colour}" stroke="#fff" stroke-width="0.6" style="transform-box: fill-box; transform-origin: center;" />`;
                    best = { k, across };
                }

                if (medal) dots[k] = `<g class="ring-dots" data-k="${k}" style="transform-origin: 25px 20px;">${medal}</g>`;

                let body = paths;
                if (dotted) {
                    const colours = Array.from({ length }, (_, i) => (i < greens ? FACE.done : i >= length - reds ? c.coral : c.unlit));
                    const across = width === 6 ? 4.6 : width;
                    const rewarded = !!medal;
                    bodies[k] = (grown) => beads(inset, colours, width, bead, hollow, rewarded ? { at: greens % length, radius: (grown ? across : across / 2) + 0.6 } : null);
                    body = `<!--dots ${k}-->`;
                }

                return `${dotted ? '' : cuts.html}<g class="ring-layer" data-inset="${inset}" style="transform-origin: 25px 20px;">${body}</g>`;
            }).join('');
            bodies.forEach((draw, k) => { segments = segments.replace(`<!--dots ${k}-->`, () => draw(!!best && best.k === k)); });
            if (best) {
                const top = dots[best.k].replace(/ r="[^"]*"/, ` r="${best.across + 0.3}"`);
                delete dots[best.k];
                dots.push(top);
            }
            segments += dots.join('');
        }
        // 12.4: once the segments of the start are all coloured, an arrow comes out from under the card in the middle and points at where the
        // green ones meet the red ones; it follows that place as it shifts. (Groups and lines, no paths: the paths of the ring are its segments)
        if (growing && window.__ringMode === 4 && full) {
            const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            probe.setAttribute('d', outlineIn(0));
            const point = probe.getPointAtLength((right / (right + wrong) % 1) * probe.getTotalLength());
            const angle = Math.atan2(point.y - 20, point.x - 25);
            // (the tip stops just short of the ring)
            const reach = Math.hypot(point.x - 25, point.y - 20) - 3;
            const degrees = angle * 180 / Math.PI;
            segments += `<g class="ring-arrow" data-turn="${degrees}" style="transform: translate(${25 + Math.cos(angle) * reach}px, ${20 + Math.sin(angle) * reach}px) rotate(${degrees}deg);"><line x1="${-reach}" y1="0" x2="-3" y2="0" stroke="${look.heading}" stroke-width="2" stroke-linecap="round" /><polygon points="0,0 -4.5,-2.8 -4.5,2.8" fill="${look.heading}" /></g>`;
        }
        const earned = n >= size;
        // 12.6, 2: the corners the circle leaves free are edged thinly, each in the colour of the reward its diagonal of the ring earns: from
        // the top left, clockwise, amethyst, emerald, gold, ruby. There are four of them for six rewards: silver and diamond, whose sixths are
        // at the sides, have none. They take no room, and are there once the day has a reward
        if (edging() === 2 && medal) {
            const half = ROUND + 4.6 / 2 - (window.__ringLine || 1) / 2;
            // (the rounding of 12.6.2 in the units of the drawing, 40 high; a rounding longer than the straight part leaves the curve alone)
            const bend = Math.min(half - 2, window.__ringBend === undefined ? 9 : window.__ringBend);
            const arm = Math.min(half * 0.5, half - bend);
            const corner = `M ${-half} ${-arm} V ${-half + bend} Q ${-half} ${-half} ${-half + bend} ${-half} H ${-arm}`;

            segments += `<g class="ring-frame" transform="translate(25 20)">${(MEDALS.length === 6 ? ['amethyst', 'emerald', 'gold', 'ruby'] : AWARD.ruby ? ['perfect', 'gold', 'ruby', 'diamond'] : ['perfect', 'silver', 'gold', 'diamond']).map((name, i) => `<path data-frame d="${corner}" transform="rotate(${i * 90})" fill="none" stroke="${AWARD[name]}" stroke-width="${window.__ringLine || 1}" stroke-linecap="round" />`).join('')}</g>`;
        }
        // 12.6, 3: a thin band round the circle tells where the green has to meet the red for each reward: six equal parts from the top in the
        // colours of the rewards -- anticlockwise, the way the mistakes go, from amethyst down to emerald. It is there from the first answer:
        // it is what one is playing for
        // (12.6, 4: the same band, unseen until the pointer is over the ring, reward or none -- see mount. The circle is not drawn in
        // for it, so for that moment it stands a little outside)
        // (12.6, 5: in place of the band, a glow in the same five colours that starts where the band would and dissolves outwards; it
        // is seen under the same pointer as the band of 4. How far from the ring it starts and how far it spreads are the two
        // numbers beside 6.5 in the panel: 12.18 and 12.19 in the address)
        if (edging() === 5) {
            const from = roundRadius() + reach + (window.__ringGlowGap >= 0 ? window.__ringGlowGap : 2);
            const spread = window.__ringGlowWide > 0 ? window.__ringGlowWide : 7;
            const to = from + spread;
            const middle = (from + to) / 2;
            const at = (turn) => `${25 + middle * Math.sin(turn * 2 * Math.PI)} ${20 - middle * Math.cos(turn * 2 * Math.PI)}`;
            // (the gradients are named apart: the card is drawn more than once on a page)
            const mark = `glow${window.__glows = (window.__glows || 0) + 1}`;

            segments += `<g class="ring-frame ring-popup" style="opacity: 0">${MEDALS.map((name, i) => {
                const stop = (radius, opacity) => `<stop offset="${(radius / to).toFixed(3)}" stop-color="${AWARD[name]}" stop-opacity="${opacity}" />`;

                return `<radialGradient id="${mark}-${i}" gradientUnits="userSpaceOnUse" cx="25" cy="20" r="${to}">${stop(from, 0.95)}${stop(from + spread * 0.3, 0.5)}${stop(to, 0)}</radialGradient>`
                    + `<path data-frame d="M ${at(i / MEDALS.length + 0.006)} A ${middle} ${middle} 0 0 1 ${at((i + 1) / MEDALS.length - 0.006)}" fill="none" stroke="url(#${mark}-${i})" stroke-width="${to - from}" />`;
            }).join('')}</g>`;
        }
        if (edging() === 3 || edging() === 4) {
            // (12.6.4 and 12.6.5 set how thick the band of 6.4 is and how far from the ring it runs; 6.3 keeps its own)
            const thick = edging() === 4 && window.__ringPopLine > 0 ? window.__ringPopLine : 1.2;
            const radius = edging() === 4 ? roundRadius() + reach + (window.__ringPopGap >= 0 ? window.__ringPopGap : 1.1) + thick / 2 : roundRadius() + reach + 1.7;
            const at = (turn) => `${25 + radius * Math.sin(turn * 2 * Math.PI)} ${20 - radius * Math.cos(turn * 2 * Math.PI)}`;
            // (in turns, clockwise from the top; a sliver is left between neighbours)
            const arcs = MEDALS.map((name, i) => [name, i / MEDALS.length, (i + 1) / MEDALS.length]);

            segments += `<g class="ring-frame${edging() === 4 ? ' ring-popup" style="opacity: 0' : ''}">${arcs.map(([name, start, end]) => {
                const a = start + 0.006;
                const z = end - 0.006;

                return `<path data-frame d="M ${at(a)} A ${radius} ${radius} 0 0 1 ${at(z)}" fill="none" stroke="${AWARD[name]}" stroke-width="${thick}" />`;
            }).join('')}</g>`;
        }

        // A word to pick and words to pick it from: the card jumps, and is
        // pressed -- see openPick. Otherwise it is the word today earns, or
        // the tick once it is earned.
        // (9.3, before the calendar is given: the nine words are in, and the card of the day jumps; a press on it gives the calendar)
        const ready = (s.bank.pending > 0 && s.bank.offer.length > 0) || trial || (nocalMode && !revealed && n >= size);
        const note = (text, colour) => `<span style="font-size: 11px; font-weight: 600; color: ${colour};">${text}</span>`;

        // The bank: the word alone on each bubble and its translation under a
        // press, both in one cell so the bubble is the width of the longer
        // from the start; the struck ones crossed out; places for the rest of
        // the nine; and Add, which says what is missing when there is.
        const b = s.bank;

        // The rehearsal's words after the bank's own, never struck.
        // In 9.3 the bank is empty when it comes: the words it has are the ones taken here
        const shown = revealed ? rehearsal.words.slice() : b.words.concat(rehearsal.words);
        const word = (w, i) => {
            const off = !revealed && i < b.words.length && i >= b.words.length - b.struck;

            return `<button type="button" class="cal-word bubble-uneven" style="box-sizing: border-box; flex: none; height: 21px; display: inline-grid; justify-items: center; align-items: center; --bubble: ${off ? c.off : c.word}; color: ${off ? look.body : '#26343c'}; padding: 3px 8px; border: none; background: transparent; font-family: inherit; font-size: 11px; font-weight: 800; line-height: 1.2; cursor: pointer; scroll-snap-align: start;${off ? ` text-decoration: line-through; text-decoration-color: ${c.coral}; text-decoration-thickness: 2px;` : ''}"><span style="grid-area: 1 / 1;">${esc(w.original)}</span><span style="grid-area: 1 / 1; visibility: hidden;">${esc(w.translation)}</span></button>`;
        };
        const place = `<span class="cal-place" style="box-sizing: border-box; flex: none; width: 36px; height: 21px; border-radius: 6px; background: ${c.slot}; scroll-snap-align: start;"></span>`;
        const can = b.ready >= PLAN;
        const add = `<button type="button" class="cal-bank-add" aria-disabled="${!can}" style="flex: none; height: 21px; padding: 0 9px; border: none; border-radius: 6px; background: ${ACCENT}; color: #fff; font-family: inherit; font-size: 11px; font-weight: 800; line-height: 1; opacity: ${can ? 1 : 0.45}; cursor: pointer; scroll-snap-align: start;">${esc(tr('bankAdd'))}</button>`;

        // The bonus word's button (what it is: the word to pick, or the one that is earned) and the small pill of a counter, for the card in both of
        // its shapes: with the calendar (the ring at the left of the heading and the pills under it, as in the card of the day alone) and without it
        // What stands in the middle of the ring, the card of a word or the box (12.8), takes the colour of the day: that of the reward
        // earned, once the ring has one. Before that it is gold while it waits and green once taken
        const dayColour = medal ? AWARD[medal] : null;
        const dayInk = medal === 'ruby' || medal === 'amethyst' || medal === 'perfect' ? '#fff' : null;
        // (the box, drawn here in that colour: the ribbon is white on a ruby one, its own coral would be lost)
        // (the other box, 8.3: a flat box of the craft kind, as the rest of the app is -- edges cut by hand, not quite straight, a brown
        // line round them as on the timer plates, a lid and a strip of tape; no bow and no question mark)
        const cubeOf = (colour) => {
            const line = 'stroke="#4a3323" stroke-width="1.2" stroke-linejoin="round"';
            const body = 'M3.6 10.6Q14 9.8 24.5 10.4Q25.3 17 24.4 24Q23.9 25.3 22.3 25.3Q14 26 5.4 25.4Q3.9 25.2 3.7 23.8Q3 17 3.6 10.6Z';
            const lid = 'M2.2 5.6Q14 3.8 25.6 4.6Q26.9 4.8 26.8 6.2L26.9 10.4Q26.8 11.7 25.4 11.7Q14 11.4 2.8 12.3Q1.3 12.3 1.3 10.9L1 7.1Q1 5.8 2.2 5.6Z';
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 27" preserveAspectRatio="none">`
                + `<path d="${body}" fill="${colour}" ${line}/><path d="M4.2 12.4Q14 11.8 24 12.2L23.9 14.2Q14 13.7 4.1 14.5Z" fill="#4a3323" fill-opacity=".16"/>`
                + `<path d="${lid}" fill="${colour}" ${line}/><path d="${lid}" fill="#fff" fill-opacity=".16"/>`
                + `<path d="M11.6 4.9 16.6 4.6 16.8 17.6 15.5 16.7 14.2 17.9 12.9 16.8 11.7 17.7Z" fill="#fdf3dc" fill-opacity=".75"/></svg>`;

            return `url(data:image/svg+xml,${encodeURIComponent(svg).replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/'/g, '%27')})`;
        };
        const boxOf = (colour) => {
            const ribbon = colour === '#f2557f' ? '#fff' : '#ef6f5a';
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 27" preserveAspectRatio="none">`
                + `<rect x="3" y="11" width="22" height="15" rx="2.5" fill="${colour}"/><rect x="3" y="13" width="22" height="2" fill="#000" fill-opacity=".12"/>`
                + `<rect x="1" y="6" width="26" height="7" rx="2" fill="${colour}"/><rect x="1" y="6" width="26" height="7" rx="2" fill="#fff" fill-opacity=".2"/>`
                + `<rect x="12" y="6" width="4" height="7" fill="${ribbon}"/>`
                + `<path d="M14 6C11 0 5 1 7 4.5C8 6 11 6 14 6ZM14 6C17 0 23 1 21 4.5C20 6 17 6 14 6Z" fill="${ribbon}"/></svg>`;

            return `url(data:image/svg+xml,${encodeURIComponent(svg).replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/'/g, '%27')})`;
        };
        // (how many times over its size at many layers the object in the middle of the ring of 12.5 stands: by the room left free there)
        const grown = window.__ringRound ? Math.max(0.74, Math.min(1.45, 0.74 + (hole - 8.4) * 0.055)) / 0.74 : 1;
        const bonusBtn = ready
            ? `<button type="button" class="cal-bonus bubble-uneven"${trial ? ' data-trial="1"' : ''} aria-label="${esc(tr('bankPick'))}" style="--bubble: ${dayColour || FACE.gold}; --box: ${boxOf(dayColour || FACE.gold)}; --cube: ${cubeOf(dayColour || FACE.gold)}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: ${dayInk || '#3a2800'}; cursor: pointer; transform-origin: 50% 100%; animation: cal-jump 1.3s ease-in-out infinite;"><span class="cal-q">?</span></button>`
            : `<button type="button" class="cal-bonus-try bubble-uneven" style="--bubble: ${dayColour || (earned ? FACE.done : FACE.gold)}; --box: ${boxOf(dayColour || (earned ? FACE.done : FACE.gold))}; --cube: ${cubeOf(dayColour || (earned ? FACE.done : FACE.gold))}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: ${dayInk || (earned ? '#06281c' : '#3a2800')}; cursor: pointer;">${earned ? '✓' : '<span class="cal-q">?</span>'}</button>`;
        // (21.5: without their plates, the figures stand on the card itself, in the same letters: larger ones did not fit)
        const pillMark = (text, colour) => (text ? `<span style="display: inline-block; ${document.documentElement.dataset.bareplates === '1' || document.documentElement.dataset.oneplate === '1' ? 'padding: 3px 0; font-size: 11.5px;' : `padding: 3px 9px; border-radius: 999px; background: ${c.slot}; font-size: 11.5px;`} font-weight: 800; line-height: 1.1; color: ${colour};">${text}</span>` : '');

        // The mockup (the option 9 of the page): the card without the calendar, the bank and the three figures, the day alone, as tall as the
        // other cards of the strip (the strip stands the card in the middle of that height). On the left the nine segments round the word
        // it earns, grown to the size of the card; on the right the heading, large, and under it the day's tally (data-flip="tally") as two pills (the
        // words right today and the mistakes). Nothing here is pressed but the bonus word
        // The option 9.3 of the mockup: the card starts as the day alone; a press on it gives the calendar (openReveal), after which the
        // card is the one of 9.1 -- the calendar at the left, the day smaller at the right -- but with no bank yet
        // The mockup, 20 (the owner, 30 December 2026): while no game is unlocked the card of the day is three goals -- to find a game, to
        // learn 10 words, to get the calendar
        if (document.documentElement.dataset.findgame && !only && !window.__goalRing) {
            const ru = tr('calMore', { n: 2 }).match(/[а-яё]/i);
            const icon = (paths, size = 21) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" overflow="visible" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
            const goals = [
                [FACE.gold, ru ? 'Найти игру' : 'Find a game', `<path class="goal-pad" d="M6.6 4.6h10.8a6 6 0 0 1 5.9 7.1l-.8 4.3a2.9 2.9 0 0 1-5 1.4l-1.7-1.9H8.2l-1.7 1.9a2.9 2.9 0 0 1-5-1.4l-.8-4.3a6 6 0 0 1 5.9-7.1z" fill="${FACE.gold}" stroke="none"></path><path d="M7 7.9v5.2M4.4 10.5h5.2" stroke="#3a2a12" stroke-width="2.2"></path><circle cx="17.9" cy="9" r="1.7" fill="#ef6f5a" stroke="none"></circle><circle cx="15.3" cy="12.2" r="1.7" fill="${FACE.done}" stroke="none"></circle>`],
                [ACCENT, ru ? 'Получить календарь' : 'Get the calendar', ['ddmd', 'dddd', 'dgnn', 'nnnn'].map((week, y) => [...week].map((day, x) => `<rect x="${1.25 + x * 5.6}" y="${1.25 + y * 5.6}" width="4.7" height="4.7" rx="1.2" stroke="none" fill="${{ d: FACE.done, m: '#ef6f5a', g: FACE.gold, n: '#7890a6' }[day]}"></rect>`).join('')).join('')],
                [FACE.done, ru ? 'Найти трекер повторений' : 'Find the review tracker', Array.from({ length: 10 }, (_, i) => `<circle cx="${(12 + 9.9 * Math.sin(i * Math.PI / 5)).toFixed(2)}" cy="${(12 - 9.9 * Math.cos(i * Math.PI / 5)).toFixed(2)}" r="2.3" class="goal-dot" fill="#7890a6" stroke="none"></circle>`).join('') + `<rect x="7.2" y="8.4" width="9.6" height="7.2" rx="1.8" fill="${FACE.gold}" stroke="none"></rect>`],
            ];
            // (the number of tasks done, the option 20.2, marks the first of them; a press on a row does nothing)
            const ticked = window.__goals || (window.__goals = new Set(Array.from({ length: Number(document.documentElement.dataset.goalsdone) || 0 }, (_, i) => i)));
            // (the icon stands before its words, the owner, 30 December 2026; a task done is struck through, with a green tick at its end)
            const tick = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${FACE.done}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l4.8 4.8L19.5 7"></path></svg>`;
            const ink = look.heading;
            const tint = (share) => `color-mix(in srgb, ${ink} ${share}%, transparent)`;
            // (20.1: long German words in place of the goals, to try a layout on; 20.2-20.5: the layout itself, the ring by default)
            const layout = document.documentElement.dataset.goalslayout || '20.2';
            const alt = !!document.documentElement.dataset.goalsalt;
            // (20.2.1: longer phrases in the ring, of no particular language but the interface's, to see them go onto a second line)
            const wordy = !alt && layout === '20.2' && !!document.documentElement.dataset.goalslong;
            if (wordy) (ru ? ['Найти игру, спрятанную среди слов', 'Получить свой календарь занятий', 'Найти трекер своих повторений за день']
                : ['Find the game hidden among your words', 'Get your own calendar of studies', 'Find the tracker of your daily reviews']).forEach((text, i) => { goals[i][1] = text; });
            if (alt) ['Ein verstecktes Spiel finden', 'Deinen Kalender freischalten', 'Den Wiederholungs-Tracker finden'].forEach((text, i) => { goals[i][1] = text; });
            const count = (n) => `${n}/${goals.length}`;
            if (!window.__goalsHeard) {
                window.__goalsHeard = true;
                // (a task is done by doing it: a press on it does nothing, and goes no further to the card under it)
                document.addEventListener('click', (ev) => {
                    if (ev.target.closest && ev.target.closest('.goal-row')) ev.stopPropagation();
                }, true);
                // FOR TESTING ONLY, as the right presses of the mockup are: a right press on the sign of the calendar plays the giving of the
                // calendar, to look at the animation. In the working app the sign will do nothing of the kind -- the calendar comes when the
                // task is done. A second right press brings the ring back and plays it again
                document.addEventListener('contextmenu', (ev) => {
                    const sign = ev.target.closest && ev.target.closest('.goal-icon-cal');
                    const ring = sign && sign.closest('.goal-list').querySelector('.goal-ring');
                    if (!ring || document.querySelector('.cal-reveal-veil')) return;
                    ev.preventDefault();
                    ev.stopPropagation();
                    window.__goalCal = false;
                    ring.querySelectorAll('.goal-calendar').forEach((el) => el.remove());
                    ring.getAnimations({ subtree: true }).forEach((a) => a.cancel());
                    [...ring.children].forEach((el) => { el.style.opacity = ''; });
                    ring.querySelectorAll('.goal-rocket, .goal-rocket + h2').forEach((el) => { el.style.visibility = ''; });
                    openReveal(sign, ring);
                }, true);
                // (for testing only too: a right press on the sign of the ring plays the giving of the tracker, see openRingGift)
                document.addEventListener('contextmenu', (ev) => {
                    const sign = ev.target.closest && ev.target.closest('.goal-icon-ring');
                    if (!sign || document.querySelector('.cal-reveal-veil')) return;
                    ev.preventDefault();
                    ev.stopPropagation();
                    openRingGift(sign);
                }, true);
            }
            // (a calendar already given stays over the ring through a repaint of the card)
            if (window.__goalCal) {
                requestAnimationFrame(() => {
                    const ring = document.querySelector('.goal-ring');
                    if (!ring || ring.querySelector('.goal-calendar')) return;
                    [...ring.children].forEach((el) => { el.style.opacity = '0'; });
                    putGoalCalendar(ring);
                });
            }
            // (the two plate layouts part their rows by hairlines)
            const lined = layout === '20.4' || layout === '20.5';
            const struck = (words, i) => `<span class="goal-words" style="text-decoration: ${ticked.has(i) ? 'line-through' : 'none'}; text-decoration-thickness: 1.5px; opacity: ${ticked.has(i) ? 0.55 : 1};">${words}</span>`;
            const rows = goals.map(([colour, text, paths], i) => `${i && lined ? `<li aria-hidden="true" style="height: 1px; margin-left: 33px; background: ${tint(13)}; transform: scaleY(0.7);"></li>` : ''}<li class="goal-row" data-goal="${i}" role="checkbox" aria-checked="${ticked.has(i)}" style="display: flex; gap: 8px; align-items: center; height: ${{ '20.3': 29, '20.4': 35, '20.5': 30 }[layout] || 33}px; cursor: default;">
                    <span${i === 1 ? ' class="goal-icon-cal"' : i === 2 ? ' class="goal-icon-ring"' : ''} style="flex: none; width: 25px; height: 25px; display: grid; place-items: center; color: ${colour};">${icon(paths, /goal-dot|goal-pad/.test(paths) ? 23 : 18)}</span>
                    <span class="goal-text" style="min-width: 0; font-size: 13.5px; font-weight: 600; line-height: 1.15; letter-spacing: -0.01em; text-wrap: balance; overflow-wrap: anywhere; color: ${ink};">${struck(text.slice(0, text.lastIndexOf(' ') + 1), i)}<span style="white-space: nowrap;">${struck(text.slice(text.lastIndexOf(' ') + 1), i)}<span class="goal-tick" style="display: ${ticked.has(i) ? 'inline-block' : 'none'}; margin-left: 6px; line-height: 0; vertical-align: -2px;">${tick}</span></span></span>
                </li>`).join('');
            // (no plate and no lines, the owner, 30 December 2026, in the height the card of the day had, 118px: at the left a ring of
            // three arcs, one for each goal, green as they are done, with their count in it; at the right the three goals)
            const counted = (size) => `<span class="goal-count" style="font-size: ${size}px; font-weight: 800; line-height: 1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; color: ${ink};">${count(ticked.size)}</span>`;
            const title = (text, size) => `<h2 style="margin: 0; font-size: ${size}px; font-weight: 800; line-height: 1; letter-spacing: 0.08em; text-transform: uppercase; color: ${ink}; opacity: 0.55;">${text}</h2>`;
            const rest = tint(16);
            const font = "font-family: -apple-system, 'SF Pro Text', 'Segoe UI', system-ui, sans-serif;";
            const list = `<ul style="margin: 0; padding: 0; min-width: 0; list-style: none; display: flex; flex-direction: column;">${rows}</ul>`;
            const heading = alt ? 'Heute' : ru ? 'Сегодня' : 'Today';
            // 20.3: the title above, three short bars for the ring, and the rows the whole width of the card
            if (layout === '20.3') {
                const bars = goals.map((_, k) => `<span class="goal-seg" data-rest="${rest}" style="width: 22px; height: 5px; border-radius: 3px; background: ${k < ticked.size ? FACE.done : rest};"></span>`).join('');
                return `<div class="goal-list" style="box-sizing: border-box; width: 100%; height: 118px; display: flex; flex-direction: column; justify-content: center; gap: 6px; padding: 0 4px; ${font}">
                <div style="display: flex; align-items: center; gap: 10px;">
                    ${title(heading, 12)}
                    <span style="display: flex; gap: 4px; margin-left: auto;">${bars}</span>
                    ${counted(13)}
                </div>
                ${list}
            </div>`;
            }
            const big = `<h2 style="margin: 0; font-size: ${layout === '20.4' ? 20 : 17}px; font-weight: 800; line-height: 1.1; letter-spacing: -0.025em; color: ${ink};">${heading}</h2>`;
            const small = `<span style="opacity: 0.55;">${counted(12.5)}</span>`;
            // 20.4: one rounded plate, the title and the count at the left, the rows at the right
            if (layout === '20.4') {
                return `<div class="goal-list" style="box-sizing: border-box; width: 100%; height: 118px; display: flex; gap: 14px; align-items: center; padding: 5px 10px 5px 16px; border-radius: 22px; background: ${tint(7)}; ${font}">
                <div style="flex: none; display: flex; flex-direction: column; align-items: flex-start; gap: 5px;">${big}${small}</div>
                <div style="flex: 1; min-width: 0;">${list}</div>
            </div>`;
            }
            // 20.5: as a list of iOS: the title and the count, and under them the rows on a rounded plate
            if (layout === '20.5') {
                return `<div class="goal-list" style="box-sizing: border-box; width: 100%; height: 118px; display: flex; flex-direction: column; gap: 4px; ${font}">
                <div style="display: flex; align-items: baseline; justify-content: space-between; height: 19px; padding: 0 6px;">${big}${small}</div>
                <div style="box-sizing: border-box; padding: 1px 10px; border-radius: 16px; background: ${tint(7)};">${list}</div>
            </div>`;
            }
            // (the word for today stands inside the ring: a long one is set a little smaller and without the spacing; 20.2.1 tries it
            // with a longer one)
            const long = wordy ? (ru ? 'На сегодня' : 'For today') : heading;
            // (arcs of a circle of 100: each goal a third of it, parted from its neighbours, the first from the top)
            const arcs = goals.map((_, k) => `<circle class="goal-seg" data-rest="${rest}" cx="44" cy="44" r="39" pathLength="100" fill="none" stroke-width="7" stroke-linecap="round" stroke-dasharray="25.33 74.67" stroke-dashoffset="${-(k * 33.333 + 4)}" style="stroke: ${k < ticked.size ? FACE.done : rest};"></circle>`).join('');
            // 20.6: the layout of 20.2 with no arcs and no count: a sign that calls to begin, in the room of the ring (the calendar comes there
            // just the same, see putGoalCalendar)
            const begin = `<div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 9px;">
                        <span class="goal-rocket" aria-hidden="true" style="display: inline-block; font-size: 46px; line-height: 1;">${rocketSign()}</span>
                        <h2 style="margin: 0; font-size: 14px; font-weight: 800; line-height: 1.1; letter-spacing: -0.01em; white-space: nowrap; color: ${ink};">${[...(alt ? 'Los geht’s!' : ru ? 'Начнём!' : 'Let’s start!')].map((letter) => `<span class="goal-letter" style="display: inline-block; white-space: pre;">${letter}</span>`).join('')}</h2>
                    </div>`;
            return `<div class="goal-list" style="box-sizing: border-box; width: 100%; height: 118px; display: flex; gap: 22px; align-items: center; padding: 0 4px; ${font}">
                <div class="goal-ring" style="flex: none; position: relative; width: 88px; height: 88px;">
                    ${layout === '20.6' ? begin : `<svg width="88" height="88" viewBox="0 0 88 88" style="position: absolute; inset: 0; transform: rotate(-90deg);" aria-hidden="true">${arcs}</svg>
                    <div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;">
                        ${counted(22)}
                        ${long.length > 8 ? title(long, 8).replace('letter-spacing: 0.08em', 'letter-spacing: 0') : title(long, 8.5)}
                    </div>`}
                </div>
                ${list}
            </div>`;
        }

        if (nocalMode && !revealed && !only) {
            const pill = (text, colour) => (text ? `<span style="display: inline-block; padding: 4px 11px; border-radius: 999px; background: ${c.slot}; font-size: 13px; font-weight: 800; line-height: 1.1; color: ${colour};">${text}</span>` : '');
            const ring = segments.replace(/stroke-width="6"/g, 'stroke-width="4.6"');
            const bonusButton = ready
                ? `<button type="button" class="cal-bonus bubble-uneven"${trial ? ' data-trial="1"' : ''} aria-label="${esc(tr('bankPick'))}" style="--bubble: ${dayColour || FACE.gold}; --box: ${boxOf(dayColour || FACE.gold)}; --cube: ${cubeOf(dayColour || FACE.gold)}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: ${dayInk || '#3a2800'}; cursor: pointer; transform-origin: 50% 100%; animation: cal-jump 1.3s ease-in-out infinite;"><span class="cal-q">?</span></button>`
                : `<button type="button" class="cal-bonus-try bubble-uneven" style="--bubble: ${dayColour || (earned ? FACE.done : FACE.gold)}; --box: ${boxOf(dayColour || (earned ? FACE.done : FACE.gold))}; --cube: ${cubeOf(dayColour || (earned ? FACE.done : FACE.gold))}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: ${dayInk || (earned ? '#06281c' : '#3a2800')}; cursor: pointer;">${earned ? '✓' : '<span class="cal-q">?</span>'}</button>`;

            return `<div style="width: 100%; display: flex; gap: 18px; align-items: center; padding-right: 3.6px;">
                <span data-flip="ring" style="flex: none; position: relative; width: 94px; height: 75px; display: grid; place-items: center;">
                    <svg width="94" height="75" viewBox="0 0 50 40" style="position: absolute; inset: 0; overflow: visible;">${ring}</svg>
                    <span class="ring-hold" style="display: inline-block; transform: scale(${window.__ringMode === 5 ? 1.05 * grown : 1.6});">${bonusButton}</span>
                </span>
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px;">
                    ${soFar}
                    <h2 data-flip="head" style="margin: 0; font-size: 25px; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; color: ${look.heading}; text-wrap: balance; min-width: 0;">${headingHtml}</h2>
                    <span data-flip="tally" style="position: relative; cursor: pointer; display: inline-flex; gap: 8px; white-space: nowrap;">${medalSquare(22)}${pill(counts(balance ? right : n, '__earlyRight', c.mint), c.mint)}${pill(counts(balance ? wrong : nocalMode ? 0 : s.wrong, '__earlyWrong', c.coral), c.coral)}${tallyHint()}</span>
                </div>
            </div>`;
        }

        // blank: the first day with the calendar (9.3), so the three figures are one each
        const leftCol = `<div data-flip="cal" style="flex: none; position: relative; left: -3.6px;">
                    <div style="position: relative;">
                        <div class="cal-scroll" data-open="${open}" style="height: calc(var(--pitch, 13px) * ${PAGE} - var(--gap, 2px)); overflow-y: scroll; overscroll-behavior: contain; scroll-snap-type: y mandatory;">
                            <div style="position: relative; display: flex; gap: 3px;">
                                <div style="position: relative; width: 10px;">${labels}</div>
                                <div class="cal-grid" style="display: grid; grid-template-columns: repeat(7, 12px); grid-auto-rows: var(--week, ${WEEK}px); gap: var(--gap, ${GAP}px) 2px; align-content: start;">${cells.join('')}</div>
                            </div>
                        </div>
                        ${only ? '' : arrow(true, 'left') + arrow(false, 'left')}
                        ${!blank && (s.ready.length || rehearsal.gift !== null) ? `<button type="button" class="cal-gift" data-day="${s.ready.length ? s.ready[0] : rehearsal.gift}"${s.ready.length ? '' : ' data-trial="1"'} aria-label="${esc(tr('calGift'))}" style="position: absolute; left: 0; top: 0; z-index: 4; visibility: hidden; translate: -50% -100%; padding: 0; border: none; background: none; font-size: 26px; line-height: 1; cursor: pointer; transform-origin: 50% 100%; animation: cal-jump 1.3s ease-in-out infinite; filter: ${OUTLINE_OF(look.heading)} drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));">🎁</button>` : ''}
                    </div>
                    ${only ? '' : `<div data-extra style="margin: 6px 0 0 13px; display: flex; justify-content: space-between; gap: 6px;">
                        ${stat('cal-total', 'prev', blank ? 1 : s.total, tr('calTotal'), c.mint)}${stat('cal-record', 'play', blank ? 1 : s.record, tr('calRecord'), c.gold)}${stat('cal-streak', 'next', blank ? 1 : s.streak, tr('calStreak'), c.coral)}
                    </div>`}
                </div>`;

        if (only) return leftCol;

        return `<div style="display: flex; gap: 12px; align-items: stretch; padding-right: 3.6px; width: 100%; min-width: 0; box-sizing: border-box;">
                ${leftCol}
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; margin-left: -3.6px;${revealed && !window.__calBank ? ' justify-content: center;' : ''}">
                    ${document.documentElement.dataset.calold === '1' ? `
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; height: 64px;">
                        <div style="min-width: 0;"><h2 style="margin: 0; font-size: 21px; font-weight: 800; line-height: 1.15; letter-spacing: -0.02em; color: ${look.heading}; text-wrap: balance; min-width: 0;">${headingHtml}</h2></div>
                        <div style="flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; align-self: flex-start;">
                            <span style="position: relative; width: 50px; height: 40px; display: grid; place-items: center;">
                                <svg width="50" height="40" viewBox="0 0 50 40" style="position: absolute; inset: 0; overflow: visible;">${segments}</svg>
                                ${bonusBtn}
                            </span>
                            <span style="display: inline-flex; gap: 8px; white-space: nowrap; line-height: 1;">${medalSquare(11)}${note(counts(n, '__earlyRight', c.mint), c.mint)}${note(counts(nocalMode ? 0 : s.wrong, '__earlyWrong', c.coral), c.coral)}</span>
                        </div>
                    </div>
                    ` : `
                    <!-- With the bank under it the row of the ring is at the top of the card, and the circle (wider than its place) stuck out
                         above the calendar beside it: it stands that much lower, its top in line with the calendar's. -->
                    ${ringText === 3 ? nameLine('0') : ''}
                    <div style="display: flex; align-items: center; gap: 13px; height: 64px;">
                        <span data-flip="ring" style="${window.__ringRound && !(revealed && !window.__calBank) ? 'translate: 0 2px; ' : ''}flex: none; position: relative; width: 62px; height: 50px; display: grid; place-items: center;">
                            <svg width="62" height="50" viewBox="0 0 50 40" style="position: absolute; inset: 0; overflow: visible;">${segments.replace(/stroke-width="6"/g, 'stroke-width="4.6"')}</svg>
                            <span class="ring-hold" style="display: inline-block; transform: scale(${window.__ringMode === 5 ? 0.74 * grown : 1.12});">${bonusBtn}</span>
                        </span>
                        <div style="min-width: 0; display: flex; flex-direction: column; ${soFar && !(revealed && !window.__calBank) ? (ringText > 2 ? 'gap: 5px' : 'align-self: flex-start; gap: 5px') : 'gap: 7px'};">
                            ${under ? soLarge : `${soFar}
                            <h2 data-flip="head" style="margin: 0; font-size: 18px; font-weight: 800; line-height: 1.12; letter-spacing: -0.02em; color: ${look.heading}; text-wrap: balance; min-width: 0;">${headingHtml}</h2>`}
                            <span data-flip="tally" style="position: relative; cursor: pointer; display: inline-flex; gap: 6px; white-space: nowrap;${document.documentElement.dataset.oneplate === '1' ? ` align-self: flex-start; padding: 0 9px; border-radius: 999px; background: ${c.slot};` : ''}">${medalSquare(19)}${pillMark(counts(right, '__earlyRight', c.mint), c.mint)}${pillMark(counts(wrong, '__earlyWrong', c.coral), c.coral)}${tallyHint()}</span>
                        </div>
                    </div>
                    ${ringText === 2 ? nameLine('6px 0 0') : ''}
                    `}
                    ${revealed && !window.__calBank ? '' : `<div class="cal-bank" style="position: relative; margin-top: 10px;">
                        <span style="position: absolute; inset: -5px -6px; border: 1.5px dashed ${c.dash}; border-radius: 11px; pointer-events: none;"></span>
                        <div class="bank-scroll" style="display: flex; flex-wrap: wrap; gap: 5px 4px; align-content: flex-start; height: 47px; overflow-y: scroll; overscroll-behavior: contain; scroll-snap-type: y mandatory;">${shown.map(word).join('')}${place.repeat(Math.max(0, PLAN - shown.length))}${add}</div>
                        ${arrow(true, 'right')}${arrow(false, 'right')}
                        <div class="cal-bank-hint" hidden style="position: absolute; right: -6px; top: calc(100% + 9px); z-index: 6; max-width: 210px; padding: 6px 9px; border-radius: 9px; background: ${c.pop}; border: 1px solid ${c.dash}; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25); font-size: 11.5px; font-weight: 600; line-height: 1.3; color: ${look.heading};">${esc(tr('bankNeed', { n: Math.max(1, PLAN - b.ready) }))}</div>
                    </div>`}
                </div>
            </div>`;
    }

    // The marks that there is more up or down, each shown while there is.
    function hints(box, wrap) {
        const up = wrap.querySelector('.cal-arrow.is-up');
        const down = wrap.querySelector('.cal-arrow.is-down');

        // The picture of the gift has no arrows
        if (!up || !down) return () => {};

        return () => {
            up.classList.toggle('is-on', box.scrollTop > 1);
            down.classList.toggle('is-on', box.scrollTop < box.scrollHeight - box.clientHeight - 1);
        };
    }

    /*
     * The calendar scrolls, a week at a time when let go, and its figures
     * page it: nine weeks back or ahead from wherever it stands, at once and
     * without scrolling, or every page from the first, 200 ms each, which
     * any of the three stops. The dates show under the pointer and while it
     * scrolls, not after a jump by the figures: the picture is what is
     * looked at then.
     */
    function mountDays(box, root) {
        // A week and the gap under it on whole pixels of the screen. The app
        // is zoomed, and 13 of its pixels are some 14.1 of the screen's: each
        // page then started at another fraction of one, and was drawn a pixel
        // lower than the one before as the record played them (in the draft).
        const zoom = box.currentCSSZoom || 1;
        const dpr = window.devicePixelRatio || 1;
        const whole = (px) => Math.max(1, Math.round(px * zoom * dpr)) / dpr / zoom + 0.001;
        const week = whole(WEEK);
        const gap = whole(GAP);

        box.style.setProperty('--week', `${week}px`);
        box.style.setProperty('--gap', `${gap}px`);
        box.style.setProperty('--pitch', `${week + gap}px`);
        // Kept for the neighbours of a slide (onboarding.js), which are drawn unmounted and would otherwise stand at the fallback sizes
        window.__calMetrics = { week, gap, pitch: week + gap };

        const cells = box.querySelector('.cal-grid').children;
        const rows = cells.length / 7;
        const update = hints(box, box.parentElement);
        let last = -1;

        const jump = (row) => {
            box.scrollTop = cells[Math.max(0, Math.min(rows - PAGE, row)) * 7].offsetTop;
            last = box.scrollTop;
            update();
        };
        const standing = () => Math.round(box.scrollTop / (week + gap));

        jump(stood !== null ? stood : drawn.open);

        // The gift to take, over its day: its foot on the day's foot, kept
        // there as the weeks scroll, and gone while its day is out of sight.
        // Grown out of the day the first time it is drawn in a page's life.
        const gift = box.parentElement.querySelector('.cal-gift');

        if (gift) {
            const cell = cells[Number(gift.dataset.day) - drawn.anchor];
            const place = () => {
                if (!cell) return;

                const scale = appScale();
                const wrap = box.parentElement.getBoundingClientRect();
                const at = cell.getBoundingClientRect();
                const view = box.getBoundingClientRect();

                gift.style.left = `${(at.left - wrap.left + at.width / 2) / scale}px`;
                gift.style.top = `${(at.bottom - wrap.top) / scale}px`;
                gift.style.visibility = at.bottom > view.top + 2 && at.top < view.bottom - 2 ? '' : 'hidden';
            };

            place();
            box.addEventListener('scroll', place);
            gift.addEventListener('click', () => collectGift(gift));

            if (!grown.has(gift.dataset.day)) {
                grown.add(gift.dataset.day);
                gift.animate([{ scale: 0.3 }, { scale: 1.15, offset: 0.7 }, { scale: 1 }], { duration: 650, delay: 250, easing: 'ease-out', fill: 'backwards' });
            }
        }

        /*
         * Only a scroll somebody made moves where the calendar stands. A box
         * that is hidden for a moment and shown again -- the catalog does that
         * to the strip around its forms -- comes back scrolled to the top, with
         * a scroll event, and that was being kept as the row the reader had
         * gone to: the calendar opened on its first page from then on. So a
         * scroll counts within a moment of a wheel, a touch, a press or a key
         * on the box, and a box shown again goes back to its row.
         */
        let handled = 0;
        let resting = 0;

        ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(type => box.addEventListener(type, () => { handled = Date.now(); }, { passive: true }));

        box.addEventListener('scroll', () => {
            update();

            if (Math.abs(box.scrollTop - last) < 1) return;

            last = box.scrollTop;

            if (Date.now() - handled > 1500) return;

            stood = standing();
            box.classList.add('is-scrolling');
            clearTimeout(resting);
            resting = setTimeout(() => box.classList.remove('is-scrolling'), 900);
        });

        let shown = box.clientHeight > 0;

        new ResizeObserver(() => {
            const now = box.clientHeight > 0;

            if (now && !shown) jump(stood !== null ? stood : drawn.open);
            shown = now;
        }).observe(box);

        let playing = 0;

        root.querySelectorAll('[data-cal]').forEach(button => button.addEventListener('click', () => {
            const was = playing;

            clearInterval(playing);
            playing = 0;

            if (button.dataset.cal !== 'play') {
                // (by the same pages as the record plays, whatever week it stands at, so that a picture drawn on a page comes whole; the
                // page it opens on is between two of them and is kept as a stop of its own)
                const at = standing();
                const last = (Math.floor(drawn.open / PAGE) - 1) * PAGE;
                const back = button.dataset.cal === 'prev';
                let to = back ? Math.ceil(at / PAGE - 1) * PAGE : (Math.floor(at / PAGE) + 1) * PAGE;
                if (back && at > last && at <= drawn.open) to = last;
                if (!back && at < drawn.open && to > last) to = drawn.open;
                jump(to);
                stood = standing();
                return;
            }

            if (was) return;

            let page = 0;
            jump(page);

            playing = setInterval(() => {
                page += PAGE;

                if (!box.isConnected || page >= drawn.open) {
                    clearInterval(playing);
                    playing = 0;
                    if (box.isConnected) jump(drawn.open);
                    stood = null;
                    return;
                }

                jump(page);
            }, 200);
        }));
    }

    // The bank opens on its end: the words last earned, the places left and Add.
    function mountBank(bank) {
        const update = hints(bank, bank.parentElement);
        const hint = bank.parentElement.querySelector('.cal-bank-hint');
        let hiding = 0;

        bank.scrollTop = bank.scrollHeight;
        update();
        bank.addEventListener('scroll', update);

        bank.addEventListener('click', (event) => {
            const word = event.target.closest('.cal-word');

            if (word) {
                [...word.children].forEach(face => { face.style.visibility = face.style.visibility ? '' : 'hidden'; });
                return;
            }

            if (!event.target.closest('.cal-bank-add')) return;

            // Not ready: what is missing, said at the press rather than under
            // the pointer, which a phone has none of (the owner).
            if (drawn.s.bank.ready < PLAN) {
                hint.hidden = false;
                clearTimeout(hiding);
                hiding = setTimeout(() => { hint.hidden = true; }, 2600);
                return;
            }

            addSet();
        });
    }

    /*
     * The words standing in the bank, made a set of the person's own: on the
     * list, dated and sent like a set they wrote. Named in their own
     * language, as everything the app writes into a set is (tr.of), with the
     * day it was made, since there will be more than one.
     */
    async function addSet() {
        const bank = read().bank;
        const kept = traySet();

        if (bank.ready < PLAN || !kept) return;

        const own = kept.translationLang;
        const going = bank.words.slice(0, bank.ready);
        const day = new Intl.DateTimeFormat(tr.forLang(own), { day: 'numeric', month: 'short' }).format(new Date());
        const now = Date.now();

        store.addSet({
            id: now.toString(),
            title: `${tr.of(own, 'bankSetName')} · ${day}`,
            words: going.map(w => ({ original: w.original, translation: w.translation })),
            originalLang: kept.originalLang,
            translationLang: own
        }, true);

        // The words gone stay in the bank, marked: see bankOf.
        going.forEach(w => { w.taken = now; });
        store.touch(kept);

        await store.save();
        changed();
    }

    /*
     * The gift taken. Written down at the first press -- into the journal,
     * with the day it was the gift of, which is what keeps that day -- so a
     * page closed in the middle of what follows has lost nothing.
     *
     * It bursts where it stood, into bits of the app's colours, and what it
     * held comes out of it to the middle of the screen: the spark of a
     * generation and +1. A press anywhere then and that shrinks away into
     * the New set button, where generations are spent, and the button gives
     * a little jump to take it. Over the whole page and inside the body's
     * zoom, as the window of words is -- see openPick.
     */
    async function collectGift(gift) {
        if (gift.dataset.taken || document.querySelector('.cal-prize-veil')) return;

        gift.dataset.taken = '1';

        const trial = !!gift.dataset.trial;
        if (!trial) await store.takeGift(Number(gift.dataset.day));

        const c = COLOURS[drawn.look.dark ? 'dark' : 'light'];
        const scale = appScale();
        const from = gift.getBoundingClientRect();
        const x = (from.left + from.width / 2) / scale;
        const y = (from.top + from.height / 2) / scale;

        const veil = document.createElement('div');
        veil.className = 'cal-prize-veil';
        veil.style.cssText = `position: fixed; inset: 0; z-index: 60; background: ${drawn.look.dark ? 'rgba(3, 14, 21, 0.45)' : 'rgba(21, 48, 64, 0.22)'};`;
        document.body.append(veil);
        veil.animate([{ backgroundColor: 'rgba(0, 0, 0, 0)' }, {}], { duration: 350 });

        const colours = [FACE.gold, ACCENT, FACE.done, '#ffffff', '#b79cf0'];

        for (let i = 0; i < 18; i++) {
            const bit = document.createElement('span');
            const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.35;
            const reach = 30 + Math.random() * 40;
            const size = 4 + Math.random() * 4;

            bit.style.cssText = `position: absolute; left: ${x - size / 2}px; top: ${y - size / 2}px; width: ${size}px; height: ${size}px; border-radius: ${i % 3 ? '50%' : '1.5px'}; background: ${colours[i % colours.length]}; pointer-events: none;`;
            veil.append(bit);
            bit.animate([
                { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
                { transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach}px) rotate(${Math.random() * 360}deg)`, opacity: 0 }
            ], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' });
        }

        gift.style.animation = 'none';
        gift.animate([{ scale: 1, opacity: 1 }, { scale: 1.9, opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });

        const prize = document.createElement('button');
        prize.type = 'button';
        prize.className = 'cal-prize';
        prize.setAttribute('aria-label', tr('calGift'));
        prize.innerHTML = `${SPARK(34, FACE.gold)}<span>+1</span>`;
        prize.style.cssText = `position: absolute; left: 50%; top: 50%; translate: -50% -50%; display: inline-flex; align-items: center; gap: 8px; padding: 12px 22px 12px 16px; border: 2px solid ${FACE.gold}; border-radius: 99px; background: ${c.pop}; color: ${drawn.look.heading}; font-family: inherit; font-size: 30px; font-weight: 900; line-height: 1; cursor: pointer; box-shadow: 0 14px 40px rgba(0, 0, 0, 0.35);`;
        veil.append(prize);

        const to = prize.getBoundingClientRect();
        prize.animate([
            { transform: `translate(${x - (to.left + to.width / 2) / scale}px, ${y - (to.top + to.height / 2) / scale}px) scale(0.2)`, opacity: 0 },
            { opacity: 1, offset: 0.3 },
            { transform: 'none', opacity: 1 }
        ], { duration: 560, delay: 120, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)', fill: 'backwards' });
        prize.style.animation = 'cal-prize-breathe 1.6s ease-in-out 0.8s infinite';
        prize.focus({ preventScroll: true });

        let flying = false;

        veil.addEventListener('click', async () => {
            if (flying) return;
            flying = true;

            prize.style.animation = 'none';

            const button = document.querySelector('#add-set-btn');
            const at = prize.getBoundingClientRect();

            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 450, fill: 'forwards' });

            if (button && button.getBoundingClientRect().width) {
                const end = button.getBoundingClientRect();

                await prize.animate([{ transform: 'none', opacity: 1 }, {
                    transform: `translate(${(end.left + end.width / 2 - at.left - at.width / 2) / scale}px, ${(end.top + end.height / 2 - at.top - at.height / 2) / scale}px) scale(0.12)`,
                    opacity: 0.7
                }], { duration: 560, easing: 'cubic-bezier(0.55, 0, 0.35, 1)', fill: 'forwards' }).finished;

                veil.remove();
                await button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' }).finished;
            } else {
                veil.remove();
            }

            if (trial) {
                rehearsal.gift = null;
                redraw();
            } else {
                changed();
            }
        });
    }

    // The bank comes into the card (9.3), in two parts. First (growBank, when the word sets off): the bank is drawn, but none of it is shown --
    // its frame, its places and Add are held back -- while the day's ring, heading and counters, which stood in the middle of the card while there
    // was no bank, rise to the top of the right column; `was` holds where they stood. Then (revealBank, when the word has landed in its place):
    // the frame grows round the word, and the places and Add come after it one by one
    const bankParts = () => {
        const bankBox = document.querySelector('.onb-card .cal-bank');
        if (!bankBox) return null;

        return { frame: bankBox.firstElementChild, places: [...bankBox.querySelectorAll('.cal-place')], add: bankBox.querySelector('.cal-bank-add') };
    };

    function growBank(was, scale) {
        const parts = bankParts();

        if (parts) [parts.frame, ...parts.places, parts.add].forEach((el) => { if (el) el.style.opacity = '0'; });

        document.querySelectorAll('.onb-card [data-flip]').forEach((el) => {
            const old = was[el.dataset.flip];
            const now = el.getBoundingClientRect();
            if (!old || el.dataset.flip === 'cal' || !now.width) return;

            el.animate([
                { transform: `translate(${(old.left - now.left) / scale}px, ${(old.top - now.top) / scale}px)` },
                { transform: 'none' }
            ], { duration: 520, easing: 'cubic-bezier(0.3, 1.1, 0.4, 1)' });
        });
    }

    function revealBank() {
        const parts = bankParts();
        if (!parts) return;

        const ease = 'cubic-bezier(0.3, 1.2, 0.5, 1)';

        // The frame grows from the word outwards
        parts.frame.style.opacity = '';
        parts.frame.style.transformOrigin = '0 50%';
        parts.frame.animate([{ opacity: 0, transform: 'scaleX(0.15)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: ease, fill: 'backwards' });

        // And the places after it, one by one, Add the last
        [...parts.places, parts.add].forEach((el, i) => {
            if (!el) return;
            el.style.opacity = '';
            el.animate([{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 260 + i * 70, easing: ease, fill: 'backwards' });
        });
    }

    /*
     * The three words to pick from. The card flies out of its place and opens
     * into a window over the page, the three words in it as bubbles of a set
     * -- the word and under it its translation, in the colours of a word
     * nothing has happened to yet. Nothing is written in it (the owner): that
     * one is to be taken is said by the bubbles themselves, which hop one
     * after another, over and over, until one is pressed. The one pressed
     * flies down into the bank and the window goes; pressed outside, or Esc,
     * and the window folds back into the card, which goes on jumping.
     *
     * Over the whole page, in the body, so the catalog redrawing under it
     * cannot take it away; inside the body's zoom, so rectangles read off the
     * page are divided by it before they move anything (appScale in base.js).
     */
    function openPick(card) {
        const trial = !!card.dataset.trial;
        const bank = { offer: trial ? rehearsedOffer() : read().bank.offer };

        if (!bank.offer.length || document.querySelector('.cal-pick-veil')) return;

        if (window.__ui) window.__ui.open();

        const c = COLOURS[drawn.look.dark ? 'dark' : 'light'];
        const stone = (drawn.look.ramp || tokens.stages())[0];
        const veil = document.createElement('div');

        veil.className = 'cal-pick-veil';
        veil.style.cssText = `position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: ${drawn.look.dark ? 'rgba(3, 14, 21, 0.55)' : 'rgba(21, 48, 64, 0.28)'};`;
        veil.innerHTML = `<div class="cal-pick" role="dialog" aria-modal="true" aria-label="${esc(tr('bankPick'))}" style="display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 190px; max-width: 270px; padding: 22px 22px; border-radius: 19.7px; background: ${c.pop}; box-shadow: 0 18px 50px rgba(0, 0, 0, 0.35);">
                ${bank.offer.map((w, i) => `<button type="button" class="cal-pick-word bubble-uneven" data-word="${esc(w.original)}" style="--bubble: ${stone.fill}; display: inline-flex; flex-direction: column; align-items: center; gap: 2.6px; max-width: 100%; padding: 6.8px 13px; border: none; background: transparent; font-family: inherit; text-align: center; cursor: pointer; animation: cal-pick-nudge 2.4s ease-in-out ${0.6 + i * 0.4}s infinite;"><span style="font-size: 14.5px; font-weight: 800; line-height: 1.15; color: ${stone.ink}; overflow-wrap: anywhere;">${esc(w.original)}</span><span style="font-size: 12.3px; font-weight: 600; line-height: 1.1; color: ${stone.sub}; overflow-wrap: anywhere;">${esc(w.translation)}</span></button>`).join('')}
            </div>`;

        document.body.append(veil);

        const panel = veil.firstElementChild;
        const words = [...panel.querySelectorAll('.cal-pick-word')];
        const scale = appScale();

        // The card's rectangle as a transform of the window's: the window
        // starts as the card, in its gold, and grows into itself.
        const as = (from) => {
            const to = panel.getBoundingClientRect();

            return `translate(${(from.left + from.width / 2 - to.left - to.width / 2) / scale}px, ${(from.top + from.height / 2 - to.top - to.height / 2) / scale}px) scale(${from.width / to.width}, ${from.height / to.height})`;
        };

        const cardNow = () => {
            const live = card.isConnected ? card : document.querySelector('.cal-bonus');
            return live && live.getBoundingClientRect().width ? live : null;
        };

        const start = cardNow();
        if (start) {
            panel.animate([
                { transform: as(start.getBoundingClientRect()), backgroundColor: FACE.gold, borderRadius: '40px', boxShadow: 'none' },
                { transform: 'none', backgroundColor: c.pop, borderRadius: '19.7px' }
            ], { duration: 380, easing: 'cubic-bezier(0.3, 1.2, 0.5, 1)' });
            start.style.visibility = 'hidden';
        }

        veil.animate([{ backgroundColor: 'rgba(0, 0, 0, 0)' }, {}], { duration: 300 });
        words.forEach((word, i) => word.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'none' }],
            { duration: 240, delay: 230 + i * 70, easing: 'ease-out', fill: 'backwards' }));

        words[0].focus({ preventScroll: true });

        let done = false;

        const finish = () => {
            document.removeEventListener('keydown', onKey);
            veil.remove();
        };

        // Folded back into the card, nothing picked.
        const fold = async () => {
            if (done) return;
            done = true;
            if (window.__ui) window.__ui.close();

            const back = cardNow();
            words.forEach(word => word.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }));
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 260, fill: 'forwards' });
            await panel.animate([{}, back
                ? { transform: as(back.getBoundingClientRect()), backgroundColor: FACE.gold, borderRadius: '40px', boxShadow: 'none' }
                : { opacity: 0, transform: 'scale(0.8)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished;

            if (back) back.style.visibility = '';
            finish();
        };

        // One taken: into the journal, and flown into the bank. The bank is drawn again at once, with the word in it but not shown, and the word
        // that was pressed goes to where the bank has put it: it is the same card, which shrinks to the card of the bank on the way (the
        // translation folds away, the type gets smaller, the colour turns into the bank's), and takes the place of the hidden one without a break.
        // Where the place is is asked for on every frame: the bank scrolls and grows while the word is on its way
        const take = async (word) => {
            if (done) return;
            done = true;
            // A word got is an achievement: its sound, as the word is taken
            if (window.__achieveSound) window.__achieveSound();

            const chosen = bank.offer.find(w => w.original === word.dataset.word);

            // The first word of the bank (9.3): the bank comes with it
            const firstBank = trial && !!window.__calRevealed && !window.__calBank;
            const wasAt = {};

            if (firstBank) document.querySelectorAll('.onb-card [data-flip]').forEach((el) => { wasAt[el.dataset.flip] = el.getBoundingClientRect(); });

            // Where the bank stood scrolled: the bank is drawn again with the word in it, and it is to stand where it stood, not at its start
            const oldBank = document.querySelector('.onb-card .bank-scroll');
            const keepLeft = oldBank ? oldBank.scrollLeft : 0;

            if (trial) {
                rehearsal.word = false;
                rehearsal.words.push(chosen);
            } else {
                await takeWord(chosen, bank.offer);
            }

            if (firstBank) {
                window.__calBank = true;
                (window.__onbRepaint || redraw)();
                growBank(wasAt, scale);
            } else if (trial) {
                redraw();
            } else {
                changed();
            }

            // The card of the word in the bank: the last one of it
            const chipNow = () => {
                const box = document.querySelector('.onb-card .bank-scroll') || document.querySelector('.bank-scroll');
                const chips = box ? box.querySelectorAll('.cal-word') : [];
                return chips.length ? chips[chips.length - 1] : null;
            };
            // The drawn-again bank stands where the old one stood. If the place of the new word is out of sight there (scrolled away, or past
            // the edge), it is scrolled to first, and the word is brought to the place in the time that takes. Done once for each bank drawn
            let seenBank = null;
            let FLY = 560;
            const settleBank = () => {
                const box = document.querySelector('.onb-card .bank-scroll');
                if (!box || box === seenBank || firstBank) return;

                seenBank = box;
                box.dataset.rowed = '1';
                box.scrollLeft = keepLeft;

                const chip = chipNow();
                if (!chip || !window.__bankGlide) return;

                const a = chip.getBoundingClientRect();
                const b = box.getBoundingClientRect();

                if (a.left >= b.left - 1 && a.right <= b.right + 1) return;

                FLY = 860;
                window.__bankGlide(box, () => {
                    const now = chipNow();
                    const edge = now ? now.nextElementSibling || now : null;
                    return edge ? Math.max(0, box.scrollLeft + edge.getBoundingClientRect().right - box.getBoundingClientRect().right) : box.scrollWidth;
                });
            };

            settleBank();

            const from = word.getBoundingClientRect();
            const ghost = word.cloneNode(true);
            const [original, translation] = ghost.children;
            const natural = translation.offsetHeight;
            const startFont = parseFloat(getComputedStyle(word.firstElementChild).fontSize);
            const startPad = [6.8, 13];

            ghost.style.cssText += `; position: fixed; z-index: 70; margin: 0; box-sizing: border-box; overflow: hidden; justify-content: center; pointer-events: none; animation: none; left: ${from.left / scale}px; top: ${from.top / scale}px; width: ${from.width / scale}px; height: ${from.height / scale}px;`;
            translation.style.overflow = 'hidden';
            document.body.append(ghost);
            word.style.animation = 'none';
            word.style.visibility = 'hidden';
            words.filter(w => w !== word).forEach(w => w.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.8)' }], { duration: 200, fill: 'forwards' }));
            panel.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none' }], { duration: 260, fill: 'forwards' });
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 420, fill: 'forwards' });

            // The card of the new word in the bank is, until the word lands, the empty place it takes: a place's width and colour, with the word in it
            // not shown. It stretches to the width of the word while the word comes, and the cards after it move over with it (the bank had
            // jumped to the new widths all at once). The first word of the bank has no place before it and is only held back
            const SLOT = 36;
            const stand = (chip) => {
                chip.__stood = true;
                const natural = chip.getBoundingClientRect().width / scale;

                // What the card had of its own is kept to be put back: its colour (set in its style) and the translation, which is hidden
                // under the word until a press
                chip.__own = { bubble: chip.style.getPropertyValue('--bubble'), seen: [...chip.children].map((el) => el.style.visibility) };
                chip.style.setProperty('--bubble', c.slot);
                chip.style.overflow = 'hidden';
                [...chip.children].forEach((el) => { el.style.visibility = 'hidden'; });
                chip.__grow = chip.animate([{ width: `${SLOT}px` }, { width: `${natural}px` }], { duration: FLY * 0.8, easing: 'cubic-bezier(0.3, 0.9, 0.4, 1)', fill: 'both' });
            };
            const unstand = (chip) => {
                if (chip.__grow) chip.__grow.cancel();
                chip.__grow = null;
                if (chip.__own.bubble) chip.style.setProperty('--bubble', chip.__own.bubble);
                else chip.style.removeProperty('--bubble');
                chip.style.overflow = '';
                [...chip.children].forEach((el, i) => { el.style.visibility = chip.__own.seen[i]; });
            };
            const t0 = performance.now();
            const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
            const mix = (a, b, p) => `color-mix(in srgb, ${a} ${(1 - p) * 100}%, ${b} ${p * 100}%)`;
            let last = from;

            await new Promise((resolve) => {
                const frame = (now) => {
                    const t = Math.min(1, (now - t0) / FLY);
                    const p = ease(t);
                    settleBank();

                    const chip = chipNow();

                    if (chip) {
                        if (firstBank) chip.style.visibility = 'hidden';
                        else if (!chip.__stood) stand(chip);

                        const at = chip.getBoundingClientRect();
                        const view = chip.closest('.bank-scroll').getBoundingClientRect();

                        // While the place is out of the bank's window the word makes for the nearest point of it, and meets the place as the scroll
                        // brings it in
                        last = { left: Math.min(Math.max(at.left, view.left), Math.max(view.left, view.right - at.width)), top: at.top, width: at.width, height: at.height };
                    }

                    const left = from.left + (last.left - from.left) * p;
                    const top = from.top + (last.top - from.top) * p;
                    const width = from.width + (last.width - from.width) * p;
                    const height = from.height + (last.height - from.height) * p;

                    ghost.style.left = `${left / scale}px`;
                    ghost.style.top = `${top / scale}px`;
                    ghost.style.width = `${width / scale}px`;
                    ghost.style.height = `${height / scale}px`;
                    ghost.style.padding = `${startPad[0] + (3 - startPad[0]) * p}px ${startPad[1] + (8 - startPad[1]) * p}px`;
                    ghost.style.gap = `${2.6 * (1 - p)}px`;
                    ghost.style.setProperty('--bubble', mix(stone.fill, c.word, p));
                    original.style.fontSize = `${startFont + (11 - startFont) * p}px`;
                    original.style.color = mix(stone.ink, '#26343c', p);
                    translation.style.maxHeight = `${natural * (1 - p)}px`;
                    translation.style.opacity = String(Math.max(0, 1 - p * 1.7));

                    if (t < 1) requestAnimationFrame(frame);
                    else resolve();
                };

                requestAnimationFrame(frame);
            });

            const chip = chipNow();
            if (chip) {
                chip.style.visibility = '';
                if (chip.__stood) unstand(chip);
            }
            ghost.remove();
            // The card of the word is in its place in the bank: a soft pop
            if (window.__ui) window.__ui.land(0);
            if (firstBank) revealBank();
            finish();
        };

        const onKey = (event) => {
            if (event.key === 'Escape') fold();
        };

        document.addEventListener('keydown', onKey);
        veil.addEventListener('click', (event) => {
            const word = event.target.closest('.cal-pick-word');

            if (word) take(word);
            else if (!event.target.closest('.cal-pick')) fold();
        });
    }

    // The words under the calendar that the gift shows, in every language of the interface (put into the app's table once, and read by tr()
    // like any other string)
    const REVEAL_TEXT = {
        en: 'You got a calendar to track your progress',
        ru: 'Вы получили календарь для отслеживания прогресса',
        uk: 'Ви отримали календар для відстеження прогресу',
        es: 'Has recibido un calendario para seguir tu progreso',
        fr: 'Tu as reçu un calendrier pour suivre ta progression',
        de: 'Du hast einen Kalender erhalten, um deinen Fortschritt zu verfolgen',
        it: 'Hai ricevuto un calendario per tenere traccia dei progressi',
        pt: 'Você recebeu um calendário para acompanhar o seu progresso',
        nl: 'Je hebt een kalender gekregen om je voortgang bij te houden',
        pl: 'Otrzymujesz kalendarz do śledzenia postępów',
        tr: 'İlerlemeni takip etmek için bir takvim kazandın',
        ja: '進捗を記録するカレンダーを手に入れました',
        ko: '진행 상황을 기록하는 달력을 받았습니다',
        zh: '你获得了一个用来追踪进度的日历',
        vi: 'Bạn đã nhận được lịch để theo dõi tiến trình'
    };

    // The line under the picture of the calendar that is given, likewise
    const REVEAL_TEXT2 = {
        en: 'This day has made it into history!',
        ru: 'Этот день попал в историю!',
        uk: 'Цей день потрапив в історію!',
        es: '¡Este día ha pasado a la historia!',
        fr: 'Ce jour est entré dans l’histoire !',
        de: 'Dieser Tag ist in die Geschichte eingegangen!',
        it: 'Questo giorno è entrato nella storia!',
        pt: 'Este dia entrou para a história!',
        nl: 'Deze dag is in de geschiedenis gegaan!',
        pl: 'Ten dzień przeszedł do historii!',
        tr: 'Bu gün tarihe geçti!',
        ja: 'この日は歴史に刻まれました！',
        ko: '이 날은 역사에 남았습니다!',
        zh: '这一天载入了历史！',
        vi: 'Ngày này đã đi vào lịch sử!'
    };

    /*
     * The calendar as a gift (the option 9.3 of the mockup, where the card starts as the day alone). A press on the card sends the
     * calendar out of it to the middle of the screen, grown, with a line under it; a press anywhere then puts it where it lives: it flies
     * there, and the day shrinks and moves to the right of it, into the card of 9.1 (without the bank, which comes later).
     *
     * The card is drawn again for the landing, and what moves is found by data-flip: the new elements start from where the old ones stood
     * (and the calendar from where it hung on the screen) and come to their places. Over the whole page, in the body, as openPick is.
     */
    // The calendar in the place of the ring of the goals (option 20.2). It is the calendar of the card of the day as given (9.1), with its
    // figures and arrows, at its own size: the card is drawn aside as it is after the giving, and its left column is taken. So it
    // lands as it lands there. It is a little larger than the ring and stands over its middle
    // A part of the card of the day (`flip` as in data-flip), taken from a card drawn aside: with the calendar given or not
    function dayPart(flip, given) {
        return dayCard(given).querySelector(`[data-flip="${flip}"]`);
    }

    function dayCard(given) {
        const [had, shown] = [window.__goalRing, window.__calRevealed];
        window.__goalRing = true;
        window.__calRevealed = given;
        const holder = document.createElement('div');
        holder.innerHTML = html(drawn.look);
        window.__goalRing = had;
        window.__calRevealed = shown;

        return holder;
    }

    function cardCalendar() {
        return dayPart('cal', true);
    }

    // The giving of the tracker (the ring of the day), for trying it out: a pop-up as the one of the calendar, and on a press the ring
    // flies to its place on the card of the day, which comes in the place of the list of the goals (with the calendar at its left, if
    // that has been given). The list is back after a reload
    // What a gift pushes out of the goals leaves upwards, dipping a little first
    const FLY_UP = [{ translate: '0 0', opacity: 1 }, { opacity: 1, offset: 0.55 }, { translate: '0 -170px', opacity: 0 }];
    const FLY_UP_EASE = 'cubic-bezier(0.5, -0.25, 0.75, 0.6)';

    // 20.6.1: the rockets to choose from, 1 the emoji. The drawn ones have the emoji's volume (shades across the body) and are drawn
    // upright, then leant as the emoji is, up and to the right, so that the same quarter turn stands every one of them before it takes off.
    // (Flat and outline ones were tried first: all of them looked poorer than the emoji)
    const ROCKETS = {
        // pearl: white with red
        2: '<defs><linearGradient id="rk2b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="#e8edf6"/><stop offset="1" stop-color="#a9b4c9"/></linearGradient><linearGradient id="rk2f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a6b"/><stop offset="1" stop-color="#d9364b"/></linearGradient><linearGradient id="rk2n" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff8a75"/><stop offset="1" stop-color="#d2334d"/></linearGradient><linearGradient id="rk2g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fe3ff"/><stop offset="1" stop-color="#2668d9"/></linearGradient><linearGradient id="rk2x" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd34d"/><stop offset="1" stop-color="#ff5a36"/></linearGradient></defs><path d="M28 52.500C26.500 56.500 30 59 32 64C34 59 37.500 56.500 36 52.500Z" fill="url(#rk2x)"/><path d="M30 52.500C29.500 55 31 57 32 59.500C33 57 34.500 55 34 52.500Z" fill="#fff6c2"/><path d="M22 31C15 34.500 11.500 42 12 53C15.500 49 19.500 46.500 25.500 45.500Z" fill="url(#rk2f)"/><path d="M42 31C49 34.500 52.500 42 52 53C48.500 49 44.500 46.500 38.500 45.500Z" fill="url(#rk2f)"/><path d="M26.500 47.500H37.500L35.500 52H28.500Z" fill="#56607a"/><path d="M32 2C41.500 9.500 45 21 44 33.500C43.500 39.500 42 44 40 47.500H24C22 44 20.500 39.500 20 33.500C19 21 22.500 9.500 32 2Z" fill="url(#rk2b)"/><path d="M32 2C36.700 5.700 40 10.300 42 15.500C35.500 18 28.500 18 22 15.500C24 10.300 27.300 5.700 32 2Z" fill="url(#rk2n)"/><circle cx="32" cy="27" r="7.500" fill="#c2cbdc"/><circle cx="32" cy="27" r="5.200" fill="url(#rk2g)"/><path d="M28.600 26.200a3.600 3.600 0 0 1 3.400-2.900" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity="0.9"/><path d="M32 36.500C33.600 40 33.600 46 32 50C30.400 46 30.400 40 32 36.500Z" fill="url(#rk2f)"/>',
        // sunset: from orange to violet
        3: '<defs><linearGradient id="rk3b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffb36b"/><stop offset="0.5" stop-color="#f0609e"/><stop offset="1" stop-color="#7b4fd6"/></linearGradient><linearGradient id="rk3f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a63e8"/><stop offset="1" stop-color="#3f2a8f"/></linearGradient><linearGradient id="rk3n" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd59a"/><stop offset="1" stop-color="#f0609e"/></linearGradient><linearGradient id="rk3g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a2d7a"/><stop offset="1" stop-color="#161038"/></linearGradient><linearGradient id="rk3x" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd34d"/><stop offset="1" stop-color="#ff5a36"/></linearGradient></defs><path d="M28 52.500C26.500 56.500 30 59 32 64C34 59 37.500 56.500 36 52.500Z" fill="url(#rk3x)"/><path d="M30 52.500C29.500 55 31 57 32 59.500C33 57 34.500 55 34 52.500Z" fill="#fff6c2"/><path d="M22 31C15 34.500 11.500 42 12 53C15.500 49 19.500 46.500 25.500 45.500Z" fill="url(#rk3f)"/><path d="M42 31C49 34.500 52.500 42 52 53C48.500 49 44.500 46.500 38.500 45.500Z" fill="url(#rk3f)"/><path d="M26.500 47.500H37.500L35.500 52H28.500Z" fill="#56607a"/><path d="M32 2C41.500 9.500 45 21 44 33.500C43.500 39.500 42 44 40 47.500H24C22 44 20.500 39.500 20 33.500C19 21 22.500 9.500 32 2Z" fill="url(#rk3b)"/><path d="M32 2C36.700 5.700 40 10.300 42 15.500C35.500 18 28.500 18 22 15.500C24 10.300 27.300 5.700 32 2Z" fill="url(#rk3n)"/><circle cx="32" cy="27" r="7.500" fill="#ffffff"/><circle cx="32" cy="27" r="5.200" fill="url(#rk3g)"/><path d="M28.600 26.200a3.600 3.600 0 0 1 3.400-2.900" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity="0.9"/><path d="M32 36.500C33.600 40 33.600 46 32 50C30.400 46 30.400 40 32 36.500Z" fill="url(#rk3f)"/>',
        // mint: the green of the app
        4: '<defs><linearGradient id="rk4b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a9f5dc"/><stop offset="0.5" stop-color="#3fd0ae"/><stop offset="1" stop-color="#137d86"/></linearGradient><linearGradient id="rk4f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b9fb0"/><stop offset="1" stop-color="#0d4f6b"/></linearGradient><linearGradient id="rk4n" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4fffb"/><stop offset="1" stop-color="#8fe6cd"/></linearGradient><linearGradient id="rk4g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a6b86"/><stop offset="1" stop-color="#0b2a40"/></linearGradient><linearGradient id="rk4x" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd34d"/><stop offset="1" stop-color="#ff5a36"/></linearGradient></defs><path d="M28 52.500C26.500 56.500 30 59 32 64C34 59 37.500 56.500 36 52.500Z" fill="url(#rk4x)"/><path d="M30 52.500C29.500 55 31 57 32 59.500C33 57 34.500 55 34 52.500Z" fill="#fff6c2"/><path d="M22 31C15 34.500 11.500 42 12 53C15.500 49 19.500 46.500 25.500 45.500Z" fill="url(#rk4f)"/><path d="M42 31C49 34.500 52.500 42 52 53C48.500 49 44.500 46.500 38.500 45.500Z" fill="url(#rk4f)"/><path d="M26.500 47.500H37.500L35.500 52H28.500Z" fill="#56607a"/><path d="M32 2C41.500 9.500 45 21 44 33.500C43.500 39.500 42 44 40 47.500H24C22 44 20.500 39.500 20 33.500C19 21 22.500 9.500 32 2Z" fill="url(#rk4b)"/><path d="M32 2C36.700 5.700 40 10.300 42 15.500C35.500 18 28.500 18 22 15.500C24 10.300 27.300 5.700 32 2Z" fill="url(#rk4n)"/><circle cx="32" cy="27" r="7.500" fill="#eafff8"/><circle cx="32" cy="27" r="5.200" fill="url(#rk4g)"/><path d="M28.600 26.200a3.600 3.600 0 0 1 3.400-2.900" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity="0.9"/><path d="M32 36.500C33.600 40 33.600 46 32 50C30.400 46 30.400 40 32 36.500Z" fill="url(#rk4f)"/>',
        // gold
        5: '<defs><linearGradient id="rk5b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff1b8"/><stop offset="0.45" stop-color="#f5c144"/><stop offset="1" stop-color="#a86d12"/></linearGradient><linearGradient id="rk5f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d99a26"/><stop offset="1" stop-color="#7a4b0a"/></linearGradient><linearGradient id="rk5n" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff8d8"/><stop offset="0.6" stop-color="#f7cd5c"/><stop offset="1" stop-color="#b97d18"/></linearGradient><linearGradient id="rk5g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a3a6e"/><stop offset="1" stop-color="#1b1433"/></linearGradient><linearGradient id="rk5x" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd34d"/><stop offset="1" stop-color="#ff5a36"/></linearGradient></defs><path d="M28 52.500C26.500 56.500 30 59 32 64C34 59 37.500 56.500 36 52.500Z" fill="url(#rk5x)"/><path d="M30 52.500C29.500 55 31 57 32 59.500C33 57 34.500 55 34 52.500Z" fill="#fff6c2"/><path d="M22 31C15 34.500 11.500 42 12 53C15.500 49 19.500 46.500 25.500 45.500Z" fill="url(#rk5f)"/><path d="M42 31C49 34.500 52.500 42 52 53C48.500 49 44.500 46.500 38.500 45.500Z" fill="url(#rk5f)"/><path d="M26.500 47.500H37.500L35.500 52H28.500Z" fill="#56607a"/><path d="M32 2C41.500 9.500 45 21 44 33.500C43.500 39.500 42 44 40 47.500H24C22 44 20.500 39.500 20 33.500C19 21 22.500 9.500 32 2Z" fill="url(#rk5b)"/><path d="M32 2C36.700 5.700 40 10.300 42 15.500C35.500 18 28.500 18 22 15.500C24 10.300 27.300 5.700 32 2Z" fill="url(#rk5n)"/><circle cx="32" cy="27" r="7.500" fill="#fff3c4"/><circle cx="32" cy="27" r="5.200" fill="url(#rk5g)"/><path d="M28.600 26.200a3.600 3.600 0 0 1 3.400-2.900" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity="0.9"/><path d="M32 36.500C33.600 40 33.600 46 32 50C30.400 46 30.400 40 32 36.500Z" fill="url(#rk5f)"/>'
    };
    // 6: the emoji of Windows itself, traced from a screenshot of it, so that it is the same on every device. It is drawn leaning already,
    // in the pixels of that screenshot (a 300px emoji on the page enlarged by 1.08), and is as large as the emoji at 46px
    const AS_EMOJI = '<defs><linearGradient id="rk6b" gradientUnits="userSpaceOnUse" x1="100" y1="100" x2="250" y2="250"><stop offset="0" stop-color="#c3b6c0"/><stop offset="0.25" stop-color="#e3d9e1"/><stop offset="0.6" stop-color="#f3e9f1"/><stop offset="1" stop-color="#e6d2ee"/></linearGradient><linearGradient id="rk6n" gradientUnits="userSpaceOnUse" x1="250" y1="70" x2="310" y2="20"><stop offset="0" stop-color="#e9203f"/><stop offset="0.55" stop-color="#ff5a70"/><stop offset="1" stop-color="#f8324f"/></linearGradient><linearGradient id="rk6s" gradientUnits="userSpaceOnUse" x1="60" y1="150" x2="60" y2="215"><stop offset="0" stop-color="#f4486f"/><stop offset="1" stop-color="#d91f55"/></linearGradient><linearGradient id="rk6f" gradientUnits="userSpaceOnUse" x1="70" y1="190" x2="150" y2="275"><stop offset="0" stop-color="#f4305f"/><stop offset="0.28" stop-color="#ff6c97"/><stop offset="0.55" stop-color="#ff2470"/><stop offset="1" stop-color="#ff3d8a"/></linearGradient><radialGradient id="rk6d" gradientUnits="userSpaceOnUse" cx="118" cy="188" r="62"><stop offset="0" stop-color="#8d7486" stop-opacity="0.45"/><stop offset="1" stop-color="#8d7486" stop-opacity="0"/></radialGradient><linearGradient id="rk6r" gradientUnits="userSpaceOnUse" x1="130" y1="300" x2="190" y2="250"><stop offset="0" stop-color="#ff2f86"/><stop offset="1" stop-color="#f23a70"/></linearGradient><linearGradient id="rk6z" gradientUnits="userSpaceOnUse" x1="60" y1="250" x2="110" y2="290"><stop offset="0" stop-color="#6b57a6"/><stop offset="1" stop-color="#3b2f68"/></linearGradient><linearGradient id="rk6x" gradientUnits="userSpaceOnUse" x1="80" y1="260" x2="20" y2="320"><stop offset="0" stop-color="#e8722c"/><stop offset="0.5" stop-color="#ff9038"/><stop offset="1" stop-color="#ffa64a"/></linearGradient><linearGradient id="rk6w" gradientUnits="userSpaceOnUse" x1="226" y1="87" x2="226" y2="141"><stop offset="0" stop-color="#3f74f2"/><stop offset="1" stop-color="#6fc8ff"/></linearGradient></defs><path d="M46 246C26 249 10 266 8 290C7 302 6 320 11 325C17 330 24 317 31 317C38 318 36 327 45 327C68 325 88 311 94 291Z" fill="url(#rk6x)"/><path d="M19 176C23 169 32 167 92 151L72 214L52 218C38 206 14 188 19 176Z" fill="url(#rk6s)"/><path d="M118 290L192 247C186 263 176 297 168 316C163 327 154 328 146 321Z" fill="url(#rk6r)"/><path d="M48 245C46 234 56 227 66 231L121 284C122 296 108 302 97 295Z" fill="url(#rk6z)"/><path d="M242 28C190 50 138 76 104 124C82 156 70 184 57 225L126 285C160 268 188 256 214 234C262 192 288 146 310 96Z" fill="url(#rk6b)"/><path d="M242 28C190 50 138 76 104 124C82 156 70 184 57 225L126 285C160 268 188 256 214 234C262 192 288 146 310 96Z" fill="url(#rk6d)"/><path d="M242 28C264 18 288 12 304 14C320 16 328 28 326 44C324 62 318 80 310 96Z" fill="url(#rk6n)"/><path d="M242 28L310 96" stroke="#c8426a" stroke-width="3" opacity="0.55"/><circle cx="226" cy="114" r="38.500" fill="#968c9f"/><circle cx="226" cy="114" r="27" fill="url(#rk6w)"/><path d="M51 222C50 212 55 208 65 205L141 180C156 176 166 187 160 201L124 285C119 296 110 297 102 290L57 243C53 237 51 230 51 222Z" fill="url(#rk6f)"/>';
    function rocketSign() {
        if (document.documentElement.dataset.rocket === '6') return `<svg width="47.700" height="47.700" viewBox="0 0 336 336" overflow="visible" style="display: block; margin: -0.850px 0;">${AS_EMOJI}</svg>`;
        const drawn = ROCKETS[Number(document.documentElement.dataset.rocket)];
        return drawn ? `<svg width="56" height="56" viewBox="0 0 64 64" overflow="visible" style="display: block; margin: -5px 0;"><g transform="rotate(45 32 32)">${drawn}</g></svg>` : '🚀';
    }

    // Each letter wanders about its own point, to no time with the others: `reach` is how far, in px
    function shakeLetters(words, reach, delay) {
        const off = () => (Math.random() * 2 - 1) * reach;
        words.querySelectorAll('.goal-letter').forEach((letter) => {
            const points = Array.from({ length: 5 }, () => ({ transform: `translate(${off()}px, ${off()}px) rotate(${off() * 5}deg)` }));
            letter.animate([{ transform: 'none' }, ...points, { transform: 'none' }], { duration: 380 + Math.random() * 180, delay, iterations: Infinity });
        });
    }

    // A task of the day is done: struck through, with its tick, and counted on the ring
    function markGoal(row) {
        window.__goals.add(Number(row.dataset.goal));
        row.setAttribute('aria-checked', 'true');
        row.querySelectorAll('.goal-words').forEach((words) => {
            words.style.textDecoration = 'line-through';
            words.style.opacity = '0.55';
        });
        row.querySelector('.goal-tick').style.display = 'inline-block';
        const list = row.closest('.goal-list');
        const done = window.__goals.size;
        const counter = list.querySelector('.goal-count');
        if (counter) counter.textContent = `${done}/3`;
        list.querySelectorAll('.goal-seg').forEach((seg, k) => { seg.style[seg.tagName === 'circle' ? 'stroke' : 'background'] = k < done ? FACE.done : seg.dataset.rest; });
    }

    function openRingGift(from) {
        if (window.__achieveSound) window.__achieveSound();
        const ru = tr('calMore', { n: 2 }).match(/[а-яё]/i);
        const look = drawn.look;
        const scale = appScale();
        const BIG = 1.8;
        // (the tracker is given empty and gathers the reviews of the day once it is in its place: the day is put aside till then)
        const day = ['__firstDayN', '__firstDayWrong', '__ringLog', '__earlyLog'].map((key) => [key, window[key]]);
        window.__firstDayN = window.__firstDayWrong = 0;
        window.__ringLog = [];
        window.__earlyLog = [];
        // (its place is the one of the card with the calendar, at the right of it: the calendar is the task before this one)
        // (the ring comes with its edging of the colours of the rewards, the option 12.6, shown for the whole of the way; with no edging
        // chosen there, the thin band of 12.6.4)
        const edge = window.__ringEdge;
        if (!(edge > 1)) window.__ringEdge = 4;
        const ring = dayPart('ring', true);
        window.__ringEdge = edge;
        const bands = ring.querySelectorAll('.ring-frame');
        bands.forEach((band) => { band.style.opacity = '1'; });
        const words = (text, size, weight, colour) => `<p class="ring-gift-words" style="margin: 0; font-size: ${size}px; font-weight: ${weight}; line-height: 1.2; text-align: center; text-wrap: balance; color: ${colour};">${text}</p>`;
        const veil = document.createElement('div');
        veil.className = 'cal-reveal-veil';
        veil.style.cssText = `position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: ${look.dark ? 'rgba(3, 14, 21, 0.55)' : 'rgba(21, 48, 64, 0.3)'};`;
        veil.innerHTML = `<div class="ring-gift-plate" style="position: relative; isolation: isolate; box-sizing: border-box; width: 310px; max-width: calc(100% - 28px); display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 22px 22px 24px;">
                <span class="ring-gift-back" style="position: absolute; inset: 0; z-index: -1; border-radius: 26px; background: linear-gradient(165deg, ${look.dark ? '#16405a' : '#fffdf8'}, ${look.dark ? '#0d2638' : '#f3ecdb'}); box-shadow: 0 18px 46px rgba(0, 0, 0, 0.4);"></span>
                <span class="ring-gift-words" style="display: flex; align-items: center; gap: 10px;">${SPARK(15, FACE.gold)}${SPARK(26, FACE.gold)}${SPARK(15, FACE.gold)}</span>
                ${words(ru ? 'Это ваш трекер повторений!' : 'Your review tracker!', 23, 900, look.heading)}
                <div class="ring-gift-frame" style="border-radius: 50%; background: ${look.dark ? '#0f2a3c' : '#fbf7ea'};"><div class="ring-gift-fly" style="position: relative;"></div></div>
                ${words(ru ? 'Он показывает повторения за день' : 'It shows the reviews of the day', 16, 700, look.body)}
            </div>`;
        document.body.append(veil);

        const fly = veil.querySelector('.ring-gift-fly');
        ring.style.position = 'absolute';
        ring.style.margin = '0';
        ring.style.transformOrigin = '0 0';
        fly.append(ring);
        // (the ring is laid out at the size of the card and shown grown)
        const [width, height] = [ring.offsetWidth, ring.offsetHeight];
        ring.style.left = '0';
        ring.style.top = '0';
        ring.style.scale = String(BIG);
        fly.style.width = `${width * BIG}px`;
        fly.style.height = `${height * BIG}px`;

        // A round ground under the ring takes in the whole of what is drawn, the edging too, which stands out of the box of the ring: so
        // the page does not show through the ring on its way
        const frame = veil.querySelector('.ring-gift-frame');
        const box = ring.getBoundingClientRect();
        const drawnParts = [...ring.querySelectorAll('svg path, svg circle')].map((part) => part.getBoundingClientRect()).filter((r) => r.width);
        const out = Math.max(0, ...drawnParts.map((r) => Math.max(box.top - r.top, r.bottom - box.bottom, box.left - r.left, r.right - box.right)));
        frame.style.padding = `${out / scale + 8}px`;

        const plate = veil.querySelector('.ring-gift-plate');
        const start = from.getBoundingClientRect();
        const end = plate.getBoundingClientRect();
        veil.animate([{ backgroundColor: 'rgba(0, 0, 0, 0)' }, {}], { duration: 320 });
        plate.animate([
            { transform: `translate(${(start.left + start.width / 2 - end.left - end.width / 2) / scale}px, ${(start.top + start.height / 2 - end.top - end.height / 2) / scale}px) scale(${Math.max(0.1, start.width / end.width)})`, opacity: 0 },
            { opacity: 1, offset: 0.25 },
            { transform: 'none', opacity: 1 }
        ], { duration: 560, easing: 'cubic-bezier(0.3, 1.2, 0.5, 1)' });

        let landing = false;
        const land = () => {
            if (landing) return;
            landing = true;
            document.removeEventListener('keydown', onKey);
            if (window.__ui) window.__ui.close();

            veil.querySelectorAll('.ring-gift-words, .ring-gift-back').forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }));
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 620, fill: 'forwards' });
            // (all of the list goes but the calendar, if it has been given: it is in its place already, and only moves)
            const list = from.closest('.goal-list');
            const stays = list.querySelector('.goal-calendar');
            const going = [...list.children].filter((el) => !stays || !el.contains(stays));
            // It flies away upwards, a row after a row: the card is drawn anew only when the last of them has left
            const rows = going.flatMap((el) => (el.querySelector('.goal-row') ? [...el.children] : [el]));
            const flights = rows.map((el, i) => el.animate(FLY_UP, { duration: 380, delay: i * 70, easing: FLY_UP_EASE, fill: 'forwards' }));
            const gone = { finished: Promise.all(flights.map((flight) => flight.finished)) };

            const put = () => {
                // Where the calendar stood over the ring of the goals, it goes on from there to its place on the card
                const calendarWas = document.querySelector('.goal-calendar [data-flip="cal"]');
                const was = calendarWas && calendarWas.getBoundingClientRect();
                window.__goalRing = true;
                window.__calRevealed = true;
                (window.__onbRepaint || redraw)();

                const place = document.querySelector('.onb-card [data-flip="ring"]');
                if (!place) { veil.remove(); return; }
                place.style.visibility = 'hidden';
                document.querySelectorAll('.onb-card [data-flip]').forEach((el) => {
                    if (el === place) return;
                    const now = el.getBoundingClientRect();
                    if (el.dataset.flip === 'cal' && was && now.width) {
                        el.style.transformOrigin = '0 0';
                        el.animate([{ transform: `translate(${(was.left - now.left) / scale}px, ${(was.top - now.top) / scale}px)` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(0.3, 1.1, 0.4, 1)' });
                    } else el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 240, fill: 'backwards' });
                });

                // Tried out and corrected twice, for the rounding of the zoomed page (as the flight of the calendar). The frame flies, the
                // ring in it
                const to = place.getBoundingClientRect();
                const air = ring.getBoundingClientRect();
                const outer = frame.getBoundingClientRect();
                frame.style.transformOrigin = '0 0';
                let ratio = to.width / air.width;
                let dx = (to.left - (air.left - outer.left) * ratio - outer.left) / scale;
                let dy = (to.top - (air.top - outer.top) * ratio - outer.top) / scale;
                for (let i = 0; i < 2; i++) {
                    frame.style.translate = `${dx}px ${dy}px`;
                    frame.style.scale = String(ratio);
                    const q = ring.getBoundingClientRect();
                    ratio *= to.width / q.width;
                    dx += (to.left - q.left) / scale;
                    dy += (to.top - q.top) / scale;
                }
                frame.style.translate = '';
                frame.style.scale = '';
                if (window.__ui) window.__ui.land(370);

                const flight = frame.animate([
                    { translate: '0px 0px', scale: '1' },
                    { translate: `${dx}px ${dy}px`, scale: String(ratio) }
                ], { duration: 620, easing: 'cubic-bezier(0.3, 1.1, 0.4, 1)', fill: 'forwards' });
                // Landed, the edging and the ground dissolve, and then the card's own ring takes the place of the one that flew
                const settle = () => {
                    const melt = frame.animate([{}, { backgroundColor: 'transparent' }], { duration: 320, easing: 'ease-out', fill: 'forwards' });
                    bands.forEach((band) => band.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out', fill: 'forwards' }));
                    const done = () => {
                        const standing = document.querySelector('.onb-card [data-flip="ring"]');
                        if (standing) standing.style.visibility = '';
                        veil.remove();
                        replayDay(Object.fromEntries(day));
                    };
                    melt.finished.then(done, done);
                };
                flight.finished.then(settle, settle);
            };
            gone.finished.then(put, put);
        };
        const onKey = (event) => {
            if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') { event.preventDefault(); land(); }
        };
        document.addEventListener('keydown', onKey);
        veil.addEventListener('click', land);
    }

    // The reviews of the day are applied to the empty ring of the card one after another, quickly: the card is drawn anew after each, as
    // it would stand then -- the layers come one by one, the rewards as a ring is filled, the words beside the ring count along. (It was
    // the finished picture lit up dot by dot at first, which is not how a day is gathered)
    function replayDay(day) {
        const count = day.__firstDayN || 0;
        const log = day.__ringLog || [];
        const early = day.__earlyLog || [];
        // (the whole of it takes three seconds at most: the time between the answers is counted from their number)
        const step = Math.min(130, 3000 / count);
        let began = 0;
        let shown = 0;
        const find = (selector) => Array.from(document.querySelectorAll(`.onb-card [data-flip="ring"] ${selector}`));
        const itemsOf = (group) => {
            const beads = group.querySelectorAll('.ring-bead');

            return Array.from(beads.length ? beads : group.querySelectorAll('path[stroke-dasharray]'));
        };

        // (only the column of the ring is drawn anew at each answer: the whole card, mounted again, took 0.2 s a time, and a day of forty
        // answers crawled. The card is drawn properly once, after the last one)
        const column = (root) => {
            let part = root && root.querySelector('[data-flip="ring"]');
            while (part && part.parentElement && !part.parentElement.querySelector(':scope > [data-flip="cal"]')) part = part.parentElement;

            return part;
        };
        const draw = () => {
            const standing = column(document.querySelector('.onb-card'));
            const fresh = column(dayCard(true));
            if (standing && fresh) standing.innerHTML = fresh.innerHTML;
            else (window.__onbRepaint || redraw)();
        };

        const apply = () => {
            // (as many as are due by now: a drawing takes longer than the step of a long day, and then several come at once)
            const n = Math.min(count, Math.max(shown + 1, Math.floor((performance.now() - began) / step) + 1));
            const had = shown;
            shown = n;
            const insets = find('.ring-layer').map((layer) => Number(layer.dataset.inset));
            const medals = find('.ring-medal').length;
            window.__firstDayN = n;
            window.__ringLog = log.slice(0, n);
            window.__earlyLog = early.slice(0, n);
            window.__firstDayWrong = window.__ringLog.filter((right) => right === false).length;
            window.__lastWrong = log[n - 1] === false;
            draw();

            // The layers there were draw in to make room for a new one, which settles round them
            const layers = find('.ring-layer');
            if (insets.length && layers.length > insets.length) {
                layers.forEach((layer, k) => {
                    const now = Number(layer.dataset.inset);
                    const from = insets[k] === undefined ? { opacity: 0, scale: '1.2' } : { scale: String((roundRadius() - insets[k]) / (roundRadius() - now)) };
                    layer.style.transformOrigin = '25px 20px';
                    layer.animate([from, { opacity: 1, scale: '1' }], { duration: 160, easing: 'ease-out' });
                });
            }
            // Those just applied jump: the right ones fill a layer from its start, the mistakes from its end
            const all = layers.length ? layers : find('svg').slice(0, 1);
            let before = 0;
            all.forEach((layer) => {
                const items = itemsOf(layer);
                let right = 0;
                let wrong = 0;
                window.__ringLog.slice(before, before + items.length).forEach((was, i) => {
                    const item = was === false ? items[items.length - ++wrong] : items[right++];
                    if (item && before + i >= had) item.animate(item.tagName === 'circle' ? [{ scale: '0.4' }, { scale: '1.5', offset: 0.6 }, { scale: '1' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
                });
                before += items.length;
            });
            find('.ring-medal').slice(medals).forEach((medal) => medal.animate([{ scale: '0' }, { scale: '1.6', offset: 0.6 }, { scale: '1' }], { duration: 300, easing: 'ease-out' }));

            if (n < count) {
                setTimeout(apply, Math.max(0, began + n * step - performance.now()));
                return;
            }
            // (after the jump of the last one)
            setTimeout(() => {
                (window.__onbRepaint || redraw)();
                if (window.__ui) window.__ui.wave(Math.min(count, ringSize()), count >= ringSize());
            }, 320);
        };

        if (count) {
            began = performance.now();
            apply();
        }
    }

    function putGoalCalendar(ring) {
        const wrap = document.createElement('div');
        wrap.className = 'goal-calendar';
        wrap.style.cssText = 'position: absolute; z-index: 1; width: max-content;';
        const column = cardCalendar();
        column.style.left = '0';
        wrap.append(column);
        ring.append(wrap);
        const box = wrap.querySelector('.cal-scroll');
        if (box) mountDays(box, wrap);
        // It stands where it will stand on the card of the day, so that it does not move when the ring comes beside it (it stood over the
        // middle of the ring at first, and jumped aside then). The place is found by laying the card out, unseen, where the list is
        const list = ring.closest('.goal-list');
        const aside = dayCard(true);
        aside.style.cssText = `position: absolute; visibility: hidden; left: 0; top: 0; width: ${list.offsetWidth}px;`;
        list.parentElement.append(aside);
        const scale = appScale();
        const [card, there, at, here] = [aside, aside.querySelector('[data-flip="cal"]'), list, ring].map((el) => el.getBoundingClientRect());
        aside.remove();
        wrap.style.left = `${(there.left - card.left + at.left - here.left) / scale}px`;
        wrap.style.top = `${(there.top - card.top + at.top - here.top) / scale}px`;

        return wrap;
    }

    // `onto`: the ring of the goals, where the calendar goes to in place of the card of the day (see putGoalCalendar)
    function openReveal(from, onto) {
        if (document.querySelector('.cal-reveal-veil') || !drawn) return;

        // The sound of an achievement (the page's: it is the same for the signs of the bar)
        if (window.__achieveSound) window.__achieveSound();

        if (typeof UI_STRINGS !== 'undefined' && !UI_STRINGS.en.calReveal) {
            Object.keys(REVEAL_TEXT).forEach((tag) => {
                if (UI_STRINGS[tag]) { UI_STRINGS[tag].calReveal = REVEAL_TEXT[tag]; UI_STRINGS[tag].calReveal2 = REVEAL_TEXT2[tag]; }
            });
        }

        const look = drawn.look;
        const c = COLOURS[look.dark ? 'dark' : 'light'];
        const scale = appScale();
        const BIG = 1.7;
        // (the rocket of 20.6 stands upright as soon as the gift is on the screen, to take off when the calendar flies)
        const waiting = onto && onto.querySelector('.goal-rocket');
        if (waiting) shakeLetters(waiting.nextElementSibling, 1.6, 180);
        if (waiting) waiting.animate([{ transform: 'translateY(0) rotate(0deg)' }, { transform: 'translateY(5px) rotate(-45deg)' }], { duration: 480, delay: 180, easing: 'ease-in-out', fill: 'forwards' });
        const veil = document.createElement('div');
        const title = `margin: 0; font-size: 23px; font-weight: 900; line-height: 1.15; letter-spacing: -0.02em; text-align: center; text-wrap: balance; color: ${look.heading};`;
        const note = `margin: 0; font-size: 16px; font-weight: 700; line-height: 1.3; text-align: center; text-wrap: balance; color: ${look.body};`;

        // One plate holds the line above the calendar, the calendar and the line under it, so that the words are not lost on the veil
        veil.className = 'cal-reveal-veil';
        veil.style.cssText = `position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: ${look.dark ? 'rgba(3, 14, 21, 0.55)' : 'rgba(21, 48, 64, 0.3)'};`;
        // (the look of the plate is a layer of its own behind the rest: the plate and the words fade when the calendar is let go, and the calendar,
        // which is the card's own calendar on its way, does not fade with them)
        veil.innerHTML = `<div class="cal-reveal-plate" style="position: relative; isolation: isolate; box-sizing: border-box; width: 310px; max-width: calc(100% - 28px); display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 22px 22px 24px; pointer-events: none;">
                <span class="cal-reveal-back" style="position: absolute; inset: 0; z-index: -1; border-radius: 26px; background: linear-gradient(165deg, ${look.dark ? '#16405a' : '#fffdf8'}, ${look.ground} 60%); border: 1px solid ${c.dash}; box-shadow: 0 0 0 1px ${FACE.gold}40, 0 0 50px ${FACE.gold}33, 0 24px 60px rgba(0, 0, 0, 0.45);"></span>
                <span class="cal-reveal-spark" style="display: flex; align-items: center; gap: 10px;">${SPARK(15, FACE.gold)}${SPARK(26, FACE.gold)}${SPARK(15, FACE.gold)}</span>
                <p class="cal-reveal-top" style="${title}">${esc(tr('calReveal2', undefined, REVEAL_TEXT2.en))}</p>
                <div class="cal-reveal-frame" style="padding: 16px 18px; border-radius: 18px; border: 2px solid ${FACE.gold}; background: ${look.dark ? 'rgba(3, 14, 21, 0.28)' : 'rgba(168, 118, 0, 0.06)'}; box-shadow: 0 0 22px ${FACE.gold}30, inset 0 0 18px ${FACE.gold}12;">
                    <div class="cal-reveal-fly" style="position: relative;"><div class="cal-reveal-cal" style="position: absolute; left: 0; top: 0; transform-origin: 0 0; scale: ${BIG};">${html(look, true)}</div></div>
                </div>
                <p class="cal-reveal-bottom" style="${note}">${esc(tr('calReveal', undefined, REVEAL_TEXT.en))}</p>
            </div>`;
        document.body.append(veil);

        const plate = veil.querySelector('.cal-reveal-plate');
        const fly = veil.querySelector('.cal-reveal-fly');
        const cal = veil.querySelector('.cal-reveal-cal');

        // The calendar takes its place in the layout at the size it has when grown (it is laid out small and scaled)
        fly.style.width = `${cal.offsetWidth * BIG}px`;
        fly.style.height = `${cal.offsetHeight * BIG}px`;

        const box = cal.querySelector('.cal-scroll');
        if (box) mountDays(box, cal);

        // Out of the card: the plate from where the button is, small and not there yet, to the middle of the screen
        const start = from.getBoundingClientRect();
        const end = plate.getBoundingClientRect();
        const dx = (start.left + start.width / 2 - end.left - end.width / 2) / scale;
        const dy = (start.top + start.height / 2 - end.top - end.height / 2) / scale;
        const small = Math.max(0.1, start.width / end.width);

        veil.animate([{ backgroundColor: 'rgba(0, 0, 0, 0)' }, {}], { duration: 320 });
        plate.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(${small})`, opacity: 0 },
            { opacity: 1, offset: 0.25 },
            { transform: 'none', opacity: 1 }
        ], { duration: 560, easing: 'cubic-bezier(0.3, 1.2, 0.5, 1)' });

        let landed = false;

        const land = () => {
            if (landed) return;
            landed = true;
            document.removeEventListener('keydown', onKey);
            if (window.__ui) window.__ui.close();

            // Where everything stands now: the elements of the day in the card, and the calendar in the air (it is the one that goes on)
            const was = {};
            document.querySelectorAll('.onb-card [data-flip]').forEach((el) => { was[el.dataset.flip] = el.getBoundingClientRect(); });
            const airBox = cal.querySelector('.cal-scroll');
            const air0 = airBox.getBoundingClientRect();
            // The frame goes with the calendar, as one thing: it is what flies (the calendar is in it)
            const frame = veil.querySelector('.cal-reveal-frame');
            const elem0 = frame.getBoundingClientRect();

            // The plate and the words go out where they hang; the calendar in its yellow frame is left in the air, and goes on
            [veil.querySelector('.cal-reveal-back'), veil.querySelector('.cal-reveal-spark'), veil.querySelector('.cal-reveal-top'), veil.querySelector('.cal-reveal-bottom')]
                .forEach((el) => el && el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }));
            frame.style.transformOrigin = '0 0';

            // The card is drawn as the card of 9.1 without the bank, at once, and its calendar is held back: the one in the air takes its place
            if (onto) {
                window.__goalCal = true;
            } else {
                window.__calRevealed = true;
                (window.__onbRepaint || redraw)();
            }

            const cardCal = onto ? putGoalCalendar(onto) : document.querySelector('.onb-card [data-flip="cal"]');
            const cardBox = onto ? cardCal.querySelector('.cal-scroll') : document.querySelector('.onb-card .cal-scroll');
            if (cardCal) cardCal.style.visibility = 'hidden';
            // The ring of the goals flies away upwards while the calendar is on its way, so that nothing lies under it where it lands
            // (the rocket of 20.6 does not merely leave: it stands upright already, and takes off with the calendar, its words with it)
            const rocket = onto && onto.querySelector('.goal-rocket');
            if (rocket) {
                // It takes off as a copy over everything: the calendar gets to this place sooner than the rocket can leave it. Its words go
                // with it, under it, their letters trembling about like the smoke of the engine
                const lift = (el, turn) => {
                    const flyer = el.cloneNode(true);
                    flyer.classList.remove('goal-rocket');
                    flyer.style.cssText += `position: fixed; left: 0; top: 0; margin: 0; z-index: 2147483000; pointer-events: none; transform: ${turn};`;
                    veil.parentElement.append(flyer);
                    const [at, stood] = [flyer, el].map((node) => node.getBoundingClientRect());
                    flyer.style.left = `${(stood.left - at.left) / scale}px`;
                    flyer.style.top = `${(stood.top - at.top) / scale}px`;
                    el.style.visibility = 'hidden';
                    return flyer;
                };
                const words = lift(rocket.nextElementSibling, 'none');
                shakeLetters(words, 3.5, 0);
                const flights = [[lift(rocket, 'rotate(-45deg)'), 'translateY(5px) rotate(-45deg)', 'translateY(-260px) rotate(-45deg)'], [words, 'translateY(0)', 'translateY(-265px)']];
                flights.forEach(([flyer, from, to]) => {
                    const takeoff = flyer.animate([{ transform: from }, { transform: to }], { duration: 850, easing: 'cubic-bezier(0.45, 0, 0.8, 0.6)', fill: 'forwards' });
                    takeoff.finished.then(() => flyer.remove(), () => flyer.remove());
                });
            } else if (onto) [...onto.children].filter((el) => el !== cardCal).forEach((el) => el.animate(FLY_UP, { duration: 380, easing: FLY_UP_EASE, fill: 'forwards' }));
            // The one in the air shows its dates, so the card's must have them before it takes over: put on at the swap, they came in by
            // their own transition from nothing, and the calendar blinked as it landed
            if (cardBox) cardBox.classList.add('cal-show-dates');

            const duration = 620;
            const easing = 'cubic-bezier(0.3, 1.1, 0.4, 1)';

            // The rest of the card (the ring, the heading, the counters) comes from where it stood
            document.querySelectorAll('.onb-card [data-flip]').forEach((el) => {
                if (onto || el.dataset.flip === 'cal') return;

                const old = was[el.dataset.flip];
                const now = el.getBoundingClientRect();
                if (!old || !now.width || !now.height) return;

                el.style.transformOrigin = '0 0';
                el.animate([
                    { transform: `translate(${(old.left - now.left) / scale}px, ${(old.top - now.top) / scale}px) scale(${old.width / now.width}, ${old.height / now.height})` },
                    { transform: 'none' }
                ], { duration, easing });
            });

            // The calendar flies: the same element, from where it hangs to where the card's calendar stands, shrinking by the way. It is placed so
            // that its box of days comes onto the card's (the card's has the figures under it, the one in the air has not)
            const settle = () => {
                // The calendar in the air gives way to the card's own, in the same place; the frame has melted away on the way here
                cal.style.visibility = 'hidden';
                if (cardCal) cardCal.style.visibility = '';
                // The calendar has landed: its task is done
                if (onto) {
                    const row = onto.closest('.goal-list').querySelector('.goal-row[data-goal="1"]');
                    if (row) markGoal(row);
                }

                // What the card's calendar has that the one in the air had not comes in as the one in the air turns into it
                document.querySelectorAll('.onb-card [data-extra], .onb-card .cal-arrow').forEach((el) => {
                    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
                });

                // The dates stay in the cells for a moment, and then go out: the cells stay, and today
                if (cardBox) {
                    setTimeout(() => {
                        cardBox.classList.add('cal-fade-dates');
                        cardBox.classList.remove('cal-show-dates');
                        setTimeout(() => cardBox.classList.remove('cal-fade-dates'), 700);
                    }, 500);
                }

                const gone = () => veil.remove();
                melt.finished.then(gone, gone);
            };

            // The frame melts while the calendar is on its way, so that it takes its place with none round it; the dimming of the screen
            // goes with it
            const melt = frame.animate([{}, { borderColor: 'transparent', backgroundColor: 'transparent', boxShadow: '0 0 0 transparent' }], { duration: duration * 0.8, easing: 'ease-out', fill: 'forwards' });
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: duration, easing: 'ease-in-out', fill: 'forwards' });

            if (cardBox && cardBox.getBoundingClientRect().width) {
                const to = cardBox.getBoundingClientRect();
                let r = to.width / air0.width;
                // Where the element has to stand for its box of days to stand at `to` (the box is at the offset air0 - elem0 in it, which shrinks by r)
                let dx = (to.left - (air0.left - elem0.left) * r - elem0.left) / scale;
                let dy = (to.top - (air0.top - elem0.top) * r - elem0.top) / scale;

                // Tried out and corrected twice, for the rounding of the zoomed page: put as it will stand, the box is read, and the shift is made up
                for (let i = 0; i < 2; i++) {
                    frame.style.translate = `${dx}px ${dy}px`;
                    frame.style.scale = String(r);
                    const q = airBox.getBoundingClientRect();
                    frame.style.translate = '';
                    frame.style.scale = '';
                    r *= to.width / q.width;
                    dx += (to.left - q.left) / scale;
                    dy += (to.top - q.top) / scale;
                }

                if (window.__ui) window.__ui.land(duration * 0.6);

                frame.animate([
                    { translate: '0px 0px', scale: '1' },
                    { translate: `${dx}px ${dy}px`, scale: String(r) }
                ], { duration, easing, fill: 'forwards' }).finished.then(settle, settle);
            } else {
                settle();
            }

            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 420, fill: 'forwards' });
        };

        const onKey = (event) => {
            if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') land();
        };

        document.addEventListener('keydown', onKey);
        veil.addEventListener('click', land);
    }

    // The ring of the day (the data-flip="ring" of the card of 9.3): the segments that have come to be lit are drawn in with a short fade, one
    // after another, and the card is drawn again at once for the rest of it (the heading, the counters, the jump of the button at nine)
    function fillDay(to, quiet) {
        const from = window.__firstDayN || 0;
        if (to <= from) return;

        const parts = () => Array.from(document.querySelectorAll('.onb-card [data-flip="ring"] svg path:not([data-frame])'));
        const before = parts().map((part) => part.getAttribute('stroke'));
        const layers = () => Array.from(document.querySelectorAll('.onb-card [data-flip="ring"] .ring-layer'));
        const insets = layers().map((layer) => Number(layer.dataset.inset));
        const arrow = () => document.querySelector('.onb-card [data-flip="ring"] .ring-arrow');
        const stood = arrow() && { transform: arrow().style.transform, turn: Number(arrow().dataset.turn) };
        const medals = () => document.querySelectorAll('.onb-card .ring-medal');
        const had = medals().length;
        const held = document.querySelector('.onb-card .ring-hold');
        const heldAt = held && held.style.transform;
        window.__firstDayN = to;
        (window.__onbRepaint || redraw)();

        // (a new dot pops up a moment after the answer)
        Array.from(medals()).slice(had).forEach((el) => el.animate([{ scale: '0' }, { scale: '1.6', offset: 0.6 }, { scale: '1' }], { duration: 500, delay: 500, easing: 'ease-out', fill: 'backwards' }));

        // (those that have changed their colour: the next one on the right, or, in 12.2, on the left as well)
        // (in 12.3, when a segment is added, they all move over to make room: only the new one is faded in -- the last on its side)
        const now = parts();
        const reds = now.length - (window.__firstDayWrong || 0);
        const fresh = (window.__ringMode === 3 || window.__ringMode === 4) && to === from + 1 && now.length > before.length && before.length >= ringSize()
            ? [now[window.__lastWrong ? reds : reds - 1]].filter(Boolean)
            : now.filter((part, i) => part.getAttribute('stroke') !== before[i]);
        fresh.forEach((part, i) => {
            part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: i * Math.min(70, 600 / now.length), easing: 'ease-out', fill: 'backwards' });
        });

        // A layer more (12.5): the ones there were draw in towards the card, and the new one settles round them from outside
        // (and what stands in the middle makes itself smaller along with the room left there)
        const hold = document.querySelector('.onb-card .ring-hold');
        if (heldAt && hold && hold.style.transform !== heldAt) hold.animate([{ transform: heldAt }, { transform: hold.style.transform }], { duration: 450, delay: 700, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)', fill: 'backwards' });

        const rings = layers();
        if (insets.length && rings.length > insets.length) {
            rings.forEach((layer, k) => {
                const now = Number(layer.dataset.inset);
                const was = insets[k];
                const from = was === undefined
                    ? { opacity: 0, transform: 'scale(1.2)' }
                    : { transform: window.__ringRound ? `scale(${(roundRadius() - was) / (roundRadius() - now)})` : `scale(${(43 - 2 * was) / (43 - 2 * now)}, ${(33 - 2 * was) / (33 - 2 * now)})` };
                // (its dot, which lies above all the layers, moves with it)
                [layer, document.querySelector(`.onb-card [data-flip="ring"] .ring-dots[data-k="${k}"]`)].forEach((part) => part && part.animate([from, { opacity: 1, transform: 'none' }], { duration: 450, delay: 700, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)', fill: 'backwards' }));
            });
        }

        // The arrow of 12.4, a moment after the answer (the card of the word is still on its way off): it swings over to its new place by the
        // shorter way round, or, the first time, comes out from under the card in the middle
        const needle = arrow();
        if (needle) {
            const aim = needle.style.transform;
            const turn = Number(needle.dataset.turn);
            let start;
            if (stood) {
                const swing = ((turn - stood.turn + 540) % 360) - 180;
                start = stood.transform.replace(/rotate\([^)]*\)/, `rotate(${turn - swing}deg)`);
            } else {
                start = `translate(25px, 20px) rotate(${turn}deg)`;
            }
            needle.animate([{ transform: start }, { transform: aim }], { duration: stood ? 450 : 600, delay: 700, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)', fill: 'backwards' });
        }

        if (window.__ui && !quiet) window.__ui.wave(Math.min(to, ringSize()) - from, to >= ringSize());
    }

    // The crest goes from segment to segment: each swells and lightens a little in its own colour (white with a glow was too bright), a note for each, and the button in the middle pulses at the end
    function waveRing(box) {
        // (along the outer ring alone, where there are layers: the newest is the last drawn)
        const layers = box.querySelectorAll('svg .ring-layer');
        const parts = [...(layers.length ? layers[layers.length - 1] : box.querySelector('svg')).querySelectorAll('path[stroke-dasharray], .ring-bead')];
        // (however many there are, the whole of it, the button's pulse too, takes a second at most)
        const STEP = Math.min(70, 600 / parts.length);
        parts.forEach((part, i) => {
            // (a dot of the ring of 12.9 has no stroke to thicken: it swells itself)
            if (part.classList.contains('ring-bead')) {
                part.animate([{ scale: '1', filter: 'brightness(1)' }, { offset: 0.4, scale: '1.45', filter: 'brightness(1.6)' }, { scale: '1', filter: 'brightness(1)' }], { duration: 340, delay: i * STEP, easing: 'ease-out' });
                return;
            }
            const calm = { strokeWidth: part.getAttribute('stroke-width'), filter: 'brightness(1)' };
            const crest = { offset: 0.4, strokeWidth: String(Number(part.getAttribute('stroke-width')) * 1.4), filter: 'brightness(1.4)' };
            part.animate([calm, crest, calm], { duration: 340, delay: parts.indexOf(part) * STEP, easing: 'ease-out' });
        });
        // (the button keeps the scale it stands at)
        const middle = box.querySelector(':scope > span');
        if (middle) {
            middle.animate([{ scale: '1' }, { scale: '1.35', offset: 0.35 }, { scale: '1' }], { duration: 400, delay: parts.length * STEP, easing: 'ease-out' });
        }
        if (window.__ui) window.__ui.wave(parts.length, true);
    }

    // A word of the cards has been reviewed (the catalog calls this after each answer): in 9.3 it lights one segment of the day's ring, before
    // the calendar is given and after. Kept on the page alone: after a reload the day is again what the options say
    calendar.reviewed = (result, early) => {
        if (document.documentElement.dataset.nocal !== '1' || window.__calMeasuring) return;

        window.__lastWrong = !result;
        (window.__ringLog = window.__ringLog || [])[window.__firstDayN || 0] = !!result;
        (window.__earlyLog = window.__earlyLog || [])[window.__firstDayN || 0] = !!early;
        if (!result) window.__firstDayWrong = (window.__firstDayWrong || 0) + 1;
        // (the ones made ahead of their time, counted apart for the plates)
        if (early) window[result ? '__earlyRight' : '__earlyWrong'] = (window[result ? '__earlyRight' : '__earlyWrong'] || 0) + 1;
        // (without a sound of its own: the answer has one, and the two lay over each other)
        fillDay((window.__firstDayN || 0) + 1, true);
    };

    // For trying the ring out from the options panel: the day is made to have `right` right answers and `wrong` mistakes. More of them
    // come as reviews of cards do (the ring answers to them the same way, all at once), the new mistakes spread among the new right ones;
    // fewer take the latest ones of that kind back
    // (with the calendar given as well: the ring beside it is the same day's ring, and the panel has to reach it there too)
    // The day as typed in the panel: the reviews made in their time and, on top of them, the ones made ahead of their time (right answers
    // and mistakes of each). The ring and the card count both together; how many are early is kept apart for the plates and the dots
    calendar.day = ([right, wrong], [earlyRight, earlyWrong]) => {
        window.__earlyRight = earlyRight;
        window.__earlyWrong = earlyWrong;
        calendar.tally(right + earlyRight, wrong + earlyWrong, earlyRight, earlyWrong);
    };

    // `right` and `wrong` are all the answers of the day, the early ones among them. The answers keep the order they were added in (the
    // dots of the ring stand in it): a new one goes to the end, and one taken back is the latest of its kind. Whether an answer is early
    // is kept beside the log, in __earlyLog
    calendar.tally = (right, wrong, earlyRight = 0, earlyWrong = 0) => {
        const answers = Array.from({ length: window.__firstDayN || 0 }, (_, i) => ({ right: (window.__ringLog || [])[i] !== false, early: !!(window.__earlyLog || [])[i] }));
        const want = [
            { right: true, early: false, n: right - earlyRight }, { right: true, early: true, n: earlyRight },
            { right: false, early: false, n: wrong - earlyWrong }, { right: false, early: true, n: earlyWrong }
        ];
        const same = (kind) => (answer) => answer.right === kind.right && answer.early === kind.early;
        let taken = false;
        want.forEach((kind) => {
            for (let over = answers.filter(same(kind)).length - kind.n; over > 0; over--) {
                answers.splice(answers.map(same(kind)).lastIndexOf(true), 1);
                taken = true;
            }
        });
        // (several kinds added at once are spread evenly through one another)
        const added = [];
        want.forEach((kind) => {
            const more = kind.n - answers.filter(same(kind)).length;
            for (let i = 0; i < more; i++) added.push({ right: kind.right, early: kind.early, at: (i + 0.5) / more });
        });
        answers.push(...added.sort((x, y) => x.at - y.at));
        const log = answers.map((answer) => answer.right);
        window.__earlyLog = answers.map((answer) => answer.early);

        window.__ringLog = log;
        window.__firstDayWrong = log.filter((answer) => !answer).length;
        window.__lastWrong = log[log.length - 1] === false;
        // In the other layouts of option 9 there is no card of the day to fill, but what was typed is kept all the same: the address is
        // written from it, and it was lost from there at the next press in the panel
        if (document.documentElement.dataset.nocal !== '1') {
            window.__firstDayN = log.length;
            return;
        }
        if (taken || log.length < (window.__firstDayN || 0)) {
            window.__firstDayN = log.length;
            (window.__onbRepaint || redraw)();
        } else {
            fillDay(log.length, true);
        }
    };

    function mount(root) {
        if (!drawn) return;

        const box = root.querySelector('.cal-scroll');
        if (box) mountDays(box, root);

        const bank = root.querySelector('.bank-scroll');
        if (bank) mountBank(bank);

        // The card of the day alone (the option 9.3): a press on the jumping card with the question mark, and nowhere else, gives the
        // calendar, in place of the three words
        const plain = document.documentElement.dataset.nocal === '1' && !window.__calRevealed && !root.querySelector('.cal-scroll');
        const bonus = root.querySelector('.cal-bonus');
        const tryWord = root.querySelector('.cal-bonus-try');

        // The calendar is given, the bank is not yet there: a press on that card gives the three words, and the one taken flies to the
        // card and the bank grows from it (see openPick)
        const afterGift = document.documentElement.dataset.nocal === '1' && !!window.__calRevealed && !window.__calBank && !!root.querySelector('.cal-scroll');

        if (plain && (bonus || tryWord)) {
            const card = root.firstElementChild;
            // Before the nine words are in, the card with the question mark gives nothing (there is the ring to fill first)
            card.addEventListener('click', (event) => {
                if ((window.__firstDayN || 0) >= ringSize() && event.target.closest('.cal-bonus, .cal-bonus-try')) openReveal(bonus || tryWord);
            });
            // The short way, for trying it out: a right press fills the whole ring at once, and the card jumps, with no cards of words reviewed
            card.addEventListener('contextmenu', (event) => {
                event.preventDefault();
                fillDay(ringSize());
            });
        } else if (afterGift && bonus) {
            bonus.addEventListener('click', () => openPick(bonus));
        } else {
            if (bonus) bonus.addEventListener('click', () => openPick(bonus));

            // For trying it out, the next word is armed by a right press only, as the ring is filled by one before the calendar: a left press
            // on the card armed it too, and words went into the bank as long as one kept pressing
            const card = root.firstElementChild;
            if (card && tryWord) card.addEventListener('contextmenu', (event) => {
                event.preventDefault();
                rehearsal.word = true;
                (window.__onbRepaint || redraw)();
            });
        }

        // 12.6.4: the band of the ring is seen while the pointer is over the ring, and no longer; a press where there is no pointer to hold over it
        // (a finger) shows it for a second. "Over the ring" is its circle, not the box it sits in, which is lower than the circle is high
        const card = root.firstElementChild;
        const dial = root.querySelector('[data-flip="ring"]');
        const band = dial && dial.querySelector('.ring-popup');
        // A press on the ring runs a wave along it, as along the bar at a press on its sign -- whether it is full or not, and with the
        // calendar given or not (it ran only before the nine were in, and seemed broken once the day was full). A press on the word in the
        // middle of a full ring is its own: it gives or picks
        // (the whole of its circle is the ring: between the dots of 12.13, where the circle stands out of its box, a press met nothing)
        if (dial && card) card.addEventListener('click', (event) => {
            const box = dial.querySelector('svg').getBoundingClientRect();
            const within = Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2) <= (ROUND + 2.3) * box.width / 50;
            if (!dial.contains(event.target) && !within) return;
            if ((window.__firstDayN || 0) >= ringSize() && event.target.closest('.cal-bonus')) return;
            waveRing(dial);
        });
        if (card && band) {
            const over = (event) => {
                const box = dial.querySelector('svg').getBoundingClientRect();

                // (the circle and half the width of the ring, in the units of the drawing, 50 wide)
                return Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2) <= (ROUND + 2.3) * box.width / 50;
            };
            band.style.transition = 'opacity 0.12s';
            card.addEventListener('pointermove', (event) => {
                if (event.pointerType === 'mouse') band.style.opacity = over(event) ? 1 : 0;
            });
            card.addEventListener('pointerleave', () => { band.style.opacity = 0; });
            dial.addEventListener('click', (event) => {
                if (event.pointerType !== 'mouse') band.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1300, easing: 'linear' });
            });
        }

        // With the dots goes the piece of the edging that is theirs (the owner, 1 January 2027): the sixth of the way round where a reward
        // of that colour stands, so that it is seen what the colour of a dot has to do with its place on the ring. It fades in and is gone again
        // just as the dots come to rest
        const showSector = (svg, colour) => {
            const i = MEDALS.findIndex((name) => AWARD[name] === colour);
            if (i < 0) return;
            svg.querySelectorAll('.ring-sector').forEach((old) => old.remove());
            // (just outside the dot that stands farthest from the middle)
            const outer = Math.max(0, ...[...svg.querySelectorAll('.ring-bead, .ring-medal')].map((dot) => Math.hypot(dot.cx.baseVal.value - 25, dot.cy.baseVal.value - 20) + dot.r.baseVal.value));
            const thick = 2;
            const radius = (outer || ROUND + 3) + 1 + thick / 2;
            const at = (turn) => `${25 + radius * Math.sin(turn * 2 * Math.PI)} ${20 - radius * Math.cos(turn * 2 * Math.PI)}`;
            const arc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            const shape = { class: 'ring-sector', d: `M ${at(i / MEDALS.length)} A ${radius} ${radius} 0 0 1 ${at((i + 1) / MEDALS.length)}`, fill: 'none', stroke: colour, 'stroke-width': thick, 'stroke-linecap': 'round', opacity: 0 };
            Object.entries(shape).forEach(([key, value]) => arc.setAttribute(key, value));
            svg.append(arc);
            arc.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }], { duration: 900, easing: 'linear', fill: 'forwards' })
                .finished.finally(() => arc.remove());
        };

        // 12.5.3-5: a press on the word of the reward sends the dots of its colour each round a small circle about its own place and back.
        // (A short pulse in place was too little to see; wide wanderings about the whole ring were more than was wanted)
        if (card) card.addEventListener('click', (event) => {
            const tally = event.target.closest('[data-flip="tally"]');
            const hint = card.querySelector('.cal-tally-hint');
            if (hint) hint.hidden = !tally || !hint.hidden;
        });

        if (card) card.addEventListener('click', (event) => {
            const word = event.target.closest('.cal-reward-word');
            const svg = card.querySelector('[data-flip="ring"] svg');
            if (!word || !svg) return;
            const dots = [...svg.querySelectorAll('.ring-medal')].filter((dot) => dot.getAttribute('fill') === word.dataset.colour && !dot.__away);
            if (!dots.length) return;
            // (one sound for the whole flight and nothing else, at the press or on the way home: the achievement sound 10.15 of the options)
            if (window.__playAchieve) window.__playAchieve(14);
            showSector(svg, word.dataset.colour);

            // Over the question card in the middle while they are about, not behind it; presses still go to the card
            svg.style.zIndex = '3';
            svg.style.pointerEvents = 'none';
            // (how far from its place a dot circles, in the units of the drawing: about its own width across the circle)
            const reach = 4;
            const smooth = (v) => v * v * v * (v * (v * 6 - 15) + 10);
            dots.forEach((dot) => {
                dot.__away = true;
                svg.append(dot);
                const way = Math.random() < 0.5 ? -1 : 1;
                const from = Math.random() * Math.PI * 2;
                // Out from the place, once round it and home again: the way out and the way back take a quarter of a turn each, so that it
                // neither starts nor stops with a jerk
                const frames = Array.from({ length: 61 }, (_, i) => {
                    const t = i / 60;
                    const far = reach * smooth(Math.min(1, t / 0.25, (1 - t) / 0.25));
                    const angle = from + way * Math.PI * 3 * t;
                    // (a little bigger while it is about, growing and coming back with the way out and home)
                    return { translate: `${(Math.cos(angle) * far).toFixed(2)}px ${(Math.sin(angle) * far).toFixed(2)}px`, scale: (1 + 0.35 * far / reach).toFixed(3) };
                });
                dot.animate(frames, { duration: 900, easing: 'linear' }).finished.finally(() => {
                    delete dot.__away;
                    if (![...svg.querySelectorAll('.ring-medal')].some((one) => one.__away)) {
                        svg.style.zIndex = '';
                        svg.style.pointerEvents = '';
                    }
                });
            });
        });

const tryGift = root.querySelector('.cal-gift-try');
        if (tryGift) tryGift.addEventListener('click', () => {
            rehearsal.gift = Number(tryGift.dataset.day);
            grown.delete(tryGift.dataset.day);
            redraw();
        });
    }

    calendar.read = read;
    calendar.takeWord = takeWord;
    calendar.giftReady = () => read().ready.length > 0;
    calendar.gensLeft = gensLeft;
    calendar.html = html;
    calendar.mount = mount;
    // 9.3 starts over: no word taken in the rehearsal remains in the bank
    calendar.reset = () => { rehearsal.word = false; rehearsal.words = []; };
    calendar.onChanged = (then) => { changed = then; };
    calendar.onRedraw = (then) => { redraw = then; };
    calendar.weekStartFor = weekStartFor;
    calendar.setWeekStart = (day) => { weekStart = [0, 1, 6].includes(day) ? day : 1; };
}
calendar();

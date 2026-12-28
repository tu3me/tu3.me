/**
 * The ring of the day, the calendar it gives, the piggy bank it fills and the
 * gifts the calendar brings: the owner's model of 23-27 December 2026
 * (drafts/catalog/MOTIVATION.md). The look is the catalog's mockup,
 * drafts/catalog/, at its default options; written anew here rather than
 * copied, since the mockup had no brief to be cheap. The card stands fourth in
 * the onboarding strip (onboarding.js), as its summary.
 *
 * Three blocks, each with gifts of its own (the owner): the ring fills the
 * bank, the calendar gives freezes and generations, and a set opens its games
 * (catalog.js).
 *
 * The ring counts every answer of the day -- every game, the catalog's own
 * card, early answers and repeats included (the owner: all of them, for now).
 * Its first round is ten answers and each round after it twice the one
 * before, drawn as a layer of its own round the older ones. Right answers go
 * round one way and mistakes the other, and where they meet as the round
 * closes is the colour it earns: five of them, silver up to perfect, the more
 * right the dearer. The day is named by the last round closed, not the best
 * one (the owner), and painted in the calendar in its colour. One round closed
 * keeps a day.
 *
 * Nothing here is kept but what a press took. The days, the rounds and their
 * colours, the streak and the freezes it spent are read off the answers
 * themselves, which every set already carries and every device already has: a
 * calendar of its own would be a second account of the same events, free to
 * drift from the first. So a change of these rules changes the past days too
 * -- the owner's call for now, with few players about.
 *
 * The very first round ever closed gives the calendar itself: until then the
 * card is the day alone, and the card in the middle of the ring jumps once the
 * round is full; pressed, the calendar comes out in a window and flies into
 * the card. Taken, it goes into the journal (`calendar`, store.takeCalendar),
 * which is how the card knows to show it.
 *
 * Every round closed after that is a word for the bank: the card in the ring
 * jumps, and pressed, opens into three words to take one of. A day missed
 * strikes the last word out -- a frozen day too: a freeze is the calendar's,
 * and the bank's day is missed all the same (the owner) -- and after a miss
 * the first round closed brings the struck word back instead of a new one.
 * Ten words not struck go to the catalog as a set (Add).
 *
 * The words are vocab.js's reserve, in its order, passing over any the
 * player has in a set or in the bank already (the owner, 27 December 2026).
 * The two passed over come back with one new one the next time by that alone,
 * and nothing is remembered for it. A tray bank the owner put on the server by
 * hand (server/traybank.py) comes first, where there is one for the pair.
 *
 * The gifts come with the streak: the first on the 7th day of a run, and each
 * interval after it two days longer -- the 16th, the 27th, the 40th (the
 * owner, 27 December 2026; 3, 7, 14, 30 and on until then). A freeze and a
 * generation of a set by the model come in turn, the freeze first. On a
 * gift's day the plan is not needed: taking the gift keeps the day; one left
 * without either breaks the run, and the counting starts again. A gift is
 * taken on its day, or is gone with it.
 *
 * A freeze is spent by itself, on a day missed while a run is going: the run
 * lives on, and the day adds nothing to it. Two are held at most. They stand
 * in the catalog's header, by the gear (see freezeSvg).
 *
 * Catalog only, like onboarding.js.
 */
function calendar() {
    // The first round of a day, and how much bigger each next one is
    const RING = 10;
    const GROWTH = 2;

    // Words of the bank that make a set
    const BANK = 10;

    // Free generations everybody starts with (the owner).
    const FREE_GENS = 3;

    // Freezes held at most
    const FREEZE_MOST = 2;

    const OFFER = 3;

    const DAY = 86400000;

    // A page of the calendar is seven weeks, the first day of the week on top
    // -- Saturday, Sunday or Monday, a setting (see setWeekStart). It opens
    // with the week of today on its fifth row: four weeks behind, two ahead,
    // the gift among them as a rule. Nine weeks until the mockup of December
    // 2026, which the owner took with seven.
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
     * (FACE); what is written in mint or coral goes deep enough on the cream
     * to be read.
     */
    const COLOURS = {
        dark: { empty: '#1d3f52', slot: '#1a4154', dash: '#4a7186', unlit: '#2f5669', arrow: '#5c7c8f', word: '#eef1f3', off: '#2b5062', pop: '#1a4154', mint: '#4fd1a5', gold: '#f2b807', coral: '#ef6f5a' },
        light: { empty: '#e3d9c8', slot: '#e3d9c8', dash: '#b9a782', unlit: '#d3c5ab', arrow: '#a8977c', word: '#ffffff', off: '#e8dfd0', pop: '#ffffff', mint: '#1f8469', gold: '#a87600', coral: '#c63f2a' }
    };
    const FACE = { done: '#4fd1a5', gold: '#f2b807' };
    const ACCENT = '#ef6f5a';

    /*
     * The rewards of a round, lowest first, in the colours of the mockup's
     * five (its option 12.7.3): silver, gold, ruby, diamond and the perfect
     * day, whose names say something in any language. Each takes an equal
     * share of the ring: of ten answers, two mistakes at most for perfect,
     * four for diamond, six for ruby, eight for gold.
     */
    const MEDALS = ['silver', 'gold', 'ruby', 'diamond', 'perfect'];
    const MEDAL = { silver: '#aebfd6', gold: '#ffcc4d', ruby: '#f2557f', diamond: '#8be4f7', perfect: '#b794f6' };
    const MEDAL_NAME = { silver: 'daySilver', gold: 'dayGold', ruby: 'dayRuby', diamond: 'dayDiamond', perfect: 'dayPerfect' };
    // The dark ones are written on in white, the light ones in the deep green of a kept day
    const inkOn = (medal) => (medal === 'ruby' || medal === 'perfect' ? '#fff' : '#06281c');
    const medalFor = (reds, length) => MEDALS[MEDALS.length - Math.max(1, Math.ceil(reds * MEDALS.length / length))];

    // Ice: a frozen day in the calendar, and a freeze held
    const ICE = '#8fd3f4';

    // The day of a run the k-th gift comes on (from 0): 7, then 9 more, 11 more... -- the owner, 27 December 2026
    const giftAt = (k) => 7 * (k + 1) + k * (k + 1);
    const giftKind = (k) => (k % 2 ? 'gen' : 'freeze');

    const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches;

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

    const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const norm = (text) => String(text || '').trim().toLocaleLowerCase();

    // The pair of languages the bank is made in before it has a word: the catalog's -- see setPair
    let pairOf = () => null;

    // The rounds a day's answers closed, in order: where each starts, how long it is, its mistakes, what it earned
    // and the moment of the answer that closed it
    function ringsOf(list) {
        const rings = [];

        for (let from = 0, k = 0; ; k++) {
            const length = RING * Math.pow(GROWTH, k);
            if (from + length > list.length) return rings;

            let reds = 0;
            for (let i = from; i < from + length; i++) if (!list[i].ok) reds++;

            rings.push({ from, length, reds, medal: medalFor(reds, length), at: list[from + length - 1].t });
            from += length;
        }
    }

    /*
     * Everything the card shows, worked out from the sets as they are now.
     *
     * Every set is read, the deleted ones too: they were played, and the
     * days they were played on happened. The bank's two sets have no answers.
     * In a set whose timers are switched off (the eye's menu, see
     * store.viewOf) nothing is early: every word of it is offered as due.
     */
    function read(now = Date.now()) {
        const today = dayOf(now);
        const days = new Map();
        let first = null;

        store.allSets().forEach(set => {
            if (set.traybank || set.tray) return;

            const timed = store.viewOf(set).srs;

            (set.words || []).forEach(word => {
                if (!word.repetitions || !word.repetitions.length) return;

                spacedRepetitions.getWordProgress(word, now).answers.forEach(answer => {
                    const day = dayOf(answer.timestamp);

                    if (first === null || day < first) first = day;
                    if (!days.has(day)) days.set(day, []);
                    days.get(day).push({ t: answer.timestamp, ok: !!answer.success, early: !!answer.early && timed });
                });
            });
        });

        // The days start with the first answer ever given: before it there
        // is nothing to have missed.
        if (first === null || first > today) first = today;

        const ringsBy = new Map();
        days.forEach((list, day) => {
            list.sort((a, b) => a.t - b.t);
            ringsBy.set(day, ringsOf(list));
        });

        const answers = (day) => days.get(day) || [];
        const rings = (day) => ringsBy.get(day) || [];
        const ringed = (day) => rings(day).length > 0;
        const medal = (day) => {
            const closed = rings(day);
            return closed.length ? closed[closed.length - 1].medal : null;
        };

        const journal = store.inventory();
        const calendarAt = journal.reduce((at, entry) => (entry.type === 'calendar' && (at === null || entry.at < at) ? entry.at : at), null);

        // The gifts taken, by the day they were the gift of, and what they were
        const taken = new Map();
        journal.forEach(entry => {
            if ((entry.type === 'genGift' || entry.type === 'freezeGift') && Number.isInteger(entry.day)) taken.set(entry.day, entry.type);
        });

        /*
         * The runs, day by day. A day is kept by a round closed, or, on a
         * gift's day, by the gift taken. Today counts once it is kept and is
         * not missed until it is over: a run lives on through a today not yet
         * played. `step` is which gift of the run comes next, and starts over
         * with the run.
         *
         * A day missed while a run goes and a freeze is held is frozen: the run
         * lives on and the day adds nothing to it, and the freeze is spent. A
         * freeze comes in on the day of its gift, taken.
         *
         * A gift's day gone by untaken but kept by a round keeps the run, and
         * its gift is gone with the day. Were those to wait, a long history
         * would hand a player a gift for every run in it at once.
         */
        const byGift = new Set();
        const frozen = new Set();
        const earned = [];
        let due = null;
        let total = 0;
        let run = 0;
        let record = 0;
        let step = 0;
        let freezes = 0;

        for (let day = first; day <= today; day++) {
            const gift = run + 1 === giftAt(step);
            const kept = ringed(day) || (gift && taken.has(day));

            if (kept) {
                total++;
                run++;
                record = Math.max(record, run);

                if (!ringed(day)) byGift.add(day);

                if (gift) {
                    earned.push({ day: day, kind: giftKind(step) });
                    if (taken.get(day) === 'freezeGift') freezes = Math.min(FREEZE_MOST, freezes + 1);
                    step++;
                }
            } else if (day < today) {
                if (run > 0 && freezes > 0) {
                    frozen.add(day);
                    freezes--;
                } else {
                    run = 0;
                    step = 0;
                }
            } else if (gift) {
                due = { day: day, kind: giftKind(step) };
            }
        }

        const own = due || earned.find(g => g.day === today) || null;
        const ready = own && !taken.has(today) ? own : null;
        const keptToday = ringed(today) || byGift.has(today);

        return {
            today: today,
            first: first,
            answers: answers,
            rings: rings,
            medal: medal,
            kept: (day) => ringed(day) || byGift.has(day),
            frozen: frozen,
            total: total,
            streak: run,
            record: record,
            freezes: freezes,

            // Today's gift, when it is there to take, and what it is
            ready: ready,

            // The day the next gift comes if every day from today is kept:
            // today is a day of the run once it is kept, or the next one.
            giftDay: ready ? ready.day : today + giftAt(step) - run - (keptToday ? 0 : 1),

            // The generations gifts brought, which is what the free ones count up from -- see gensLeft
            gens: journal.filter(entry => entry.type === 'genGift').length,

            calendarAt: calendarAt,

            // Whether a round was ever closed: the calendar waits to be taken from then on
            firstRing: [...ringsBy.values()].some(list => list.length > 0),

            bank: bankOf(first, today, rings, byGift, calendarAt)
        };
    }

    const traySet = () => store.allSets().find(set => set.tray && !set.archived) || null;

    /*
     * The bank, played out day by day from the day the calendar was taken.
     *
     * The tray keeps every word ever taken into it, in the order taken,
     * each with the moment it was (`at`); a word that has gone on to the
     * catalog with Add stays, marked with the moment it went (`taken`). The
     * words standing in the bank are the ones not gone; keeping the gone ones
     * is what lets the past be played out as it was.
     *
     * Every round closed after the calendar's moment earns a word to take, or
     * brings back the first struck one if there is one; a missed day -- a
     * frozen one included -- strikes the last word still standing. A gift's
     * day kept by the gift alone does neither. The struck words are therefore
     * always the last ones. Each day's own events are played before the day
     * itself is: the words taken in and the words gone out that day.
     */
    function bankOf(first, today, rings, byGift, calendarAt) {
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

        if (calendarAt !== null) {
            for (let day = Math.max(first, dayOf(calendarAt)); day <= today; day++) {
                play(day);

                const closed = rings(day);

                closed.forEach(ring => {
                    if (ring.at <= calendarAt) return;
                    if (struck) struck--;
                    else earned++;
                });

                if (!closed.length && day < today && !byGift.has(day) && standing - struck > 0) struck++;
            }

            play(Infinity);
        }

        const words = all.filter(w => !w.taken);
        const pending = Math.max(0, earned - all.length);

        struck = Math.min(struck, words.length);

        return {
            words: words,
            struck: struck,
            ready: words.length - struck,
            pending: pending,
            offer: pending ? offerOf(kept, all) : []
        };
    }

    // The three words to take one of: the reserve of the bank's pair in its order, less every word the player has
    // in a set or in the bank -- see the head of this file
    function offerOf(kept, all) {
        const pair = kept ? { learn: kept.originalLang, own: kept.translationLang } : pairOf();
        if (!pair || !pair.learn || !pair.own) return [];

        const have = new Set(all.map(w => norm(w.original)));
        store.sets().forEach(set => (set.words || []).forEach(w => have.add(norm(w.original))));

        const legacy = store.allSets().find(set => set.traybank && !set.archived && set.originalLang === pair.learn && set.translationLang === pair.own);
        const source = ((legacy && legacy.words) || []).concat(vocab.reserve(pair.learn, pair.own) || []);
        const out = [];

        for (const w of source) {
            const key = norm(w.original);
            if (!key || have.has(key)) continue;

            // A word two rows of a column share is offered once
            have.add(key);
            out.push({ original: w.original, translation: w.translation });
            if (out.length === OFFER) break;
        }

        return out;
    }

    /*
     * A word taken: put at the end of the bank, with the moment. The bank is
     * made the first time, in the pair the catalog is in, and dated as any
     * set a person changes, so it goes to the server and the other devices
     * like one.
     */
    async function takeWord(chosen) {
        let bank = traySet();

        if (!bank) {
            const pair = pairOf();
            if (!pair || !pair.learn || !pair.own) return;

            bank = { id: 'tray', tray: true, title: 'Tray', originalLang: pair.learn, translationLang: pair.own, words: [] };
            store.addSet(bank, true);
        }

        bank.words.push({ original: chosen.original, translation: chosen.translation, at: Date.now() });

        store.touch(bank);
        await store.save();
    }

    /*
     * Free generations of a set by the model left: three to start with and
     * one a gift that brought one, less every one spent -- each the person asked for, a
     * Regenerate included, and none of the attempts the form makes by itself
     * when a reply fails its check (the owner). The spending is the
     * profile's journal (store.inventory), and so are the gifts taken.
     *
     * Kept on the device only, for now: the server does not count them yet
     * (the owner, 9 December 2026).
     */
    function gensLeft() {
        const spent = store.inventory().filter(entry => entry.type === 'genSpent').length;

        return Math.max(0, FREE_GENS + read().gens - spent);
    }

    function monthName(at, form) {
        const name = new Intl.DateTimeFormat(tr.now, { month: form, timeZone: 'UTC' }).format(at).replace('.', '');

        return name.charAt(0).toLocaleUpperCase(tr.now) + name.slice(1);
    }

    // What the card was last drawn from, for mount to wire up.
    let drawn = null;

    // The row the calendar was left on in this page's life -- scrolled
    // there -- so that a redraw of the catalog does not take it back.
    let stood = null;

    // What the catalog does after something changed -- a word picked, a set
    // made, a gift or the calendar taken: send it on, draw again. And a
    // redraw alone.
    let changed = () => {};
    let redraw = () => {};

    // The gifts already grown into sight in this page's life, by day.
    const grown = new Set();

    // How many of today's answers the ring showed when it was last drawn in this page's life, so that the ones that
    // came since are drawn in one by one -- see growRing
    let ringShown = null;

    // A line round the grown gift, in the ink of the headings -- light on the
    // navy, navy on the cream -- so that it does not run into the coloured
    // days under it (the owner, 9 December 2026). An emoji has no edge to
    // draw, so it is four shadows of itself, one to each side.
    const OUTLINE_OF = (ink) => [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]
        .map(([x, y]) => `drop-shadow(${x}px ${y}px 0 ${ink})`).join(' ');

    const SPARK = (size, fill) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" aria-hidden="true" style="display: block;"><path d="M12 2c.7 5.4 3.1 8.2 10 10-6.9 1.8-9.3 4.6-10 10-.7-5.4-3.1-8.2-10-10 6.9-1.8 9.3-4.6 10-10z"></path></svg>`;

    // A freeze: a snowflake of three strokes with a fork at each end, in ice -- the calendar's own and the header's
    const freezeSvg = (size, colour = ICE) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: block;"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" /><path d="M9.2 4.3 12 6.6l2.8-2.3M9.2 19.7 12 17.4l2.8 2.3M4.6 10.6l3.3-.4-1.1-3.2M19.4 13.4l-3.3.4 1.1 3.2M4.6 13.4l3.3.4-1.1 3.2M19.4 10.6l-3.3-.4 1.1-3.2" /></svg>`;

    /*
     * ---- The ring ----
     *
     * In the units of a drawing 50 wide and 40 high, a circle round its middle
     * (the mockup's option 12.9.1: round): wider and higher than the place it
     * stands in, which it overflows. The newest round runs on its edge, as
     * thick as a round alone would be; the older ones go in from it, the more
     * of them the thinner, as far as the card in the middle. Each segment is an
     * arc of its own -- the mockup cut one outline into dashes with a mask, a
     * mask per layer per draw -- and a round that is full has a dot where its
     * green met its red, in the colour it earned; the dot of the last one,
     * which names the day, twice the size and on top.
     */
    const R0 = 25.2;
    const turnAt = (turn, r) => [25 + r * Math.sin(turn * 2 * Math.PI), 20 - r * Math.cos(turn * 2 * Math.PI)];
    const arc = (a, b, r) => {
        const [x1, y1] = turnAt(a, r);
        const [x2, y2] = turnAt(b, r);
        return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 ${b - a > 0.5 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
    };

    function ringSvg(list, c) {
        // The layers: the rounds of the day, closed or filling, and one at least
        const layers = [];
        for (let from = 0, k = 0; ; k++) {
            const length = RING * Math.pow(GROWTH, k);
            layers.push({ from, length });
            if (list.length <= from + length) break;
            from += length;
        }

        const count = layers.length;
        const step = count > 1 ? Math.min(5, 14.5 / (count - 1)) : 0;
        const thin = Math.min(3.6, step * 0.7);
        const depthAt = (depth) => (depth ? 2.3 + (step - thin) + thin / 2 + (depth - 1) * step : 0);
        const hole = count > 1 ? R0 - depthAt(count - 1) - thin / 2 : R0 - 2.3;

        let paths = '';
        const dots = [];

        layers.forEach((layer, k) => {
            const depth = count - 1 - k;
            const width = depth ? thin : 4.6;
            const r = R0 - depthAt(depth);
            const mine = list.slice(layer.from, layer.from + layer.length);

            // The right ones from the top round to the right, the mistakes from the top round to the left; each
            // segment knows the answer it stands for, for the drawing in of the new ones (growRing)
            const seg = new Array(layer.length).fill(null);
            let greens = 0;
            let reds = 0;
            mine.forEach((answer, j) => {
                if (answer.ok) seg[greens++] = { colour: FACE.done, at: layer.from + j };
                else seg[layer.length - 1 - reds++] = { colour: c.coral, at: layer.from + j };
            });

            // The gap between two segments as wide on every layer: the mockup's, a third of a segment at most
            const gap = Math.min(2, 90 / layer.length / 3) / 90 * (R0 / r);

            let g = '';
            for (let i = 0; i < layer.length; i++) {
                const s = seg[i];
                g += `<path${s ? ` data-at="${s.at}"` : ''} d="${arc(i / layer.length + gap / 2, (i + 1) / layer.length - gap / 2, r)}" fill="none" stroke="${s ? s.colour : c.unlit}" stroke-width="${width}" />`;
            }
            paths += `<g class="ring-layer" data-from="${layer.from}">${g}</g>`;

            if (mine.length === layer.length) {
                const [x, y] = turnAt(greens / layer.length % 1, r);
                dots.push({ x, y, width, medal: medalFor(reds, layer.length), at: layer.from + layer.length - 1 });
            }
        });

        const last = dots[dots.length - 1];
        const medals = dots.map(d => `<circle class="ring-medal" data-medal="${d.medal}" data-at="${d.at}" cx="${d.x.toFixed(2)}" cy="${d.y.toFixed(2)}" r="${((d === last ? 2 : 1) * d.width / 2 + 0.3).toFixed(2)}" fill="${MEDAL[d.medal]}" stroke="#fff" stroke-width="0.6" />`).join('');

        // Round the circle, a band in five parts tells where the green has to meet the red for each reward: from the
        // top round to the right, silver to perfect. Seen while the pointer is over the ring, or for a moment after a
        // press on it (the mockup's 12.6.1.4)
        const radius = R0 + 2.3 + 2 + 1;
        const band = MEDALS.map((m, i) => `<path d="${arc(i / 5 + 0.006, (i + 1) / 5 - 0.006, radius)}" fill="none" stroke="${MEDAL[m]}" stroke-width="2" />`).join('');

        return { svg: `${paths}${medals}<g class="ring-band">${band}</g>`, hole };
    }

    /*
     * The card, as markup. Before the calendar is taken it is the day alone: the
     * ring, large, at the left, and the heading and the day's two counts. After,
     * the calendar and its three figures at the left, and at the right the ring,
     * smaller, the heading and the counts, and under them the bank, once it has
     * a word. `only` draws the calendar column alone and blank but for today, for
     * the window it is given in (see openReveal).
     */
    // `measure`: the card as it is once it holds the calendar and the bank, drawn only to be measured (the strip of the
    // onboarding is that tall from the start) and never mounted
    function html(look, only, measure) {
        const c = COLOURS[look.dark ? 'dark' : 'light'];
        const s = read();
        const blank = !!only;
        const shown = measure ? {} : { s: s, c: c, look: look };

        if (!measure) drawn = shown;

        const list = s.answers(s.today);
        const medal = s.medal(s.today);
        const calendarIn = s.calendarAt !== null;

        // The card in the middle jumps while something waits: the calendar, before it is taken, once a round is full; a
        // word to take, after
        const waitsCalendar = !calendarIn && s.firstRing;
        const waitsWord = calendarIn && s.bank.pending > 0 && s.bank.offer.length > 0;
        const waits = waitsCalendar || waitsWord;

        const heading = medal ? dayName(medal) : esc(tr('calMore', { n: Math.max(1, RING - list.length) }));

        // What a plate of the counters says: the answers made in their time with a full dot and the early ones with a
        // ring, the two marks of the card of a word (there in grey and red, here in the plates' mint and coral). A
        // count of none is not shown, and a plate with neither is not there at all
        const counts = (answers, colour) => {
            const early = answers.filter(a => a.early).length;
            const dot = (shape) => `<svg viewBox="0 0 10 10" width="0.62em" height="0.62em" style="margin-right: 0.3em;" aria-hidden="true">${shape}</svg>`;

            return [
                [answers.length - early, `<circle cx="5" cy="5" r="5" fill="${colour}" />`],
                [early, `<circle cx="5" cy="5" r="3.5" fill="none" stroke="${colour}" stroke-width="3" />`]
            ].filter(([n]) => n > 0).map(([n, shape]) => `${dot(shape)}${Math.min(n, 999)}`).join('<span style="display: inline-block; width: 0.6em;"></span>');
        };
        const pill = (text, colour, big) => (text ? `<span style="display: inline-block; padding: ${big ? '4px 11px' : '3px 9px'}; border-radius: 999px; background: ${c.slot}; font-size: ${big ? 13 : 11.5}px; font-weight: 800; line-height: 1.1; color: ${colour};">${text}</span>` : '');
        const tally = (big) => `<span data-flip="tally" style="display: inline-flex; gap: ${big ? 8 : 6}px; white-space: nowrap;">${pill(counts(list.filter(a => a.ok), c.mint), c.mint, big)}${pill(counts(list.filter(a => !a.ok), c.coral), c.coral, big)}</span>`;

        // The card in the middle of the ring: in the colour of the day once it has one, gold before; a question mark
        // while there is something to come, a tick when today has its round and nothing waits
        const ring = ringSvg(list, c);
        const grown = Math.max(0.74, Math.min(1.45, 0.74 + (ring.hole - 8.4) * 0.055)) / 0.74;
        const colour = medal ? MEDAL[medal] : FACE.gold;
        const ink = medal ? inkOn(medal) : '#3a2800';
        const mark = waits || !medal ? '?' : '✓';
        const middle = `<button type="button" class="${waits ? 'cal-bonus' : 'cal-bonus-try'} bubble-uneven"${waits ? ` aria-label="${esc(tr(waitsCalendar ? 'calGiftCalendar' : 'bankPick'))}"` : ' tabindex="-1" aria-hidden="true"'} style="--bubble: ${colour}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: ${ink}; cursor: pointer; transform-origin: 50% 100%;${waits ? ' animation: cal-jump 1.3s ease-in-out infinite;' : ''}">${mark}</button>`;
        const ringBox = (w, h, scale) => `<span data-flip="ring" class="cal-ring" style="flex: none; position: relative; width: ${w}px; height: ${h}px; display: grid; place-items: center;">
                <svg width="${w}" height="${h}" viewBox="0 0 50 40" style="position: absolute; inset: 0; overflow: visible;">${ring.svg}</svg>
                <span class="ring-hold" style="display: inline-block; transform: scale(${(scale * grown).toFixed(3)});">${middle}</span>
            </span>`;

        if (!calendarIn && !only && !measure) {
            return `<div class="cal-day-alone" style="width: 100%; display: flex; gap: 18px; align-items: center; padding-right: 3.6px;">
                ${ringBox(94, 75, 1.05)}
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px;">
                    <h2 data-flip="head" style="margin: 0; font-size: 25px; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; color: ${look.heading}; text-wrap: balance; min-width: 0;">${heading}</h2>
                    ${tally(true)}
                </div>
            </div>`;
        }

        // The first page starts four weeks before the week of the first
        // answer, so that a new player opens on today with a little of the
        // month before it. Pages are counted from there, and stay where they
        // are: they are what a picture drawn in the calendar would be drawn on.
        const anchor = weekOf(s.first) - BEHIND * 7;
        const todayRow = (weekOf(s.today) - anchor) / 7;
        const rows = Math.ceil((todayRow + AHEAD + 1) / PAGE) * PAGE;
        const open = Math.max(0, Math.min(rows - PAGE, todayRow - BEHIND));

        shown.open = open;
        shown.anchor = anchor;

        // A day is the colour of what it earned, frozen in ice, or nothing (the mockup: nothing but the rewards' colours
        // is ever in the calendar, a day missed has none)
        const cells = [];

        for (let i = 0; i < rows * 7; i++) {
            const day = anchor + i;
            const snap = i % 7 ? '' : 'scroll-snap-align: start; ';
            const edge = day === s.today ? ` box-sizing: border-box; border: 1.5px solid ${look.heading};` : '';

            // The next gift, small, on its day ahead. A gift to take is drawn
            // over the days instead, large -- see the button below.
            if (!blank && !s.ready && day === s.giftDay && day > s.today) {
                cells.push(`<span style="${snap}display: grid; place-items: center; border-radius: 2.5px; font-size: 10px; line-height: 1;">🎁</span>`);
                continue;
            }

            let fill = day === s.today ? 'transparent' : c.empty;
            let ink = look.body;
            const earned = blank ? (day === s.today ? 'gold' : null) : s.medal(day);
            const frozen = !blank && !earned && s.frozen.has(day);

            if (earned) {
                fill = MEDAL[earned];
                ink = inkOn(earned);
            } else if (frozen) {
                fill = `${ICE}40`;
                ink = look.heading;
            }

            // A frozen day wears its snowflake, the date over it under the pointer as on any day
            const flake = frozen ? `<span style="grid-area: 1 / 1; opacity: 0.9;">${freezeSvg(8)}</span>` : '';

            cells.push(`<span${blank && day === s.today ? ' class="cal-today"' : ''} style="${snap}border-radius: 2.5px; display: grid; place-items: center; font-size: 7.5px; font-weight: 700; line-height: 1; color: ${ink}; background: ${fill};${edge}">${flake}<span class="cal-date" style="grid-area: 1 / 1;">${dateOf(day).getUTCDate()}</span></span>`);
        }

        // A month has the weeks whose last day is in it. Its name, turned, keeps
        // to what is on screen of those weeks; a month of another year says
        // which. The picture of the calendar given names the month of today
        // alone.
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
        const labels = blocks.filter(block => block.rows > 1 && (!blank || block.key === nowKey)).map(block => {
            const text = block.at.getUTCFullYear() === year ? monthName(block.at, 'long')
                : `${monthName(block.at, 'short')} ’${String(block.at.getUTCFullYear()).slice(2)}`;
            const size = text.length > 9 ? 7.5 : text.length > 7 ? 8 : 9;

            return `<span style="position: absolute; left: 0; top: calc(var(--pitch, 13px) * ${block.row}); width: 10px; height: calc(var(--pitch, 13px) * ${block.rows} - var(--gap, 2px));"><span style="position: sticky; top: 7px; display: block; width: 10px; height: calc(var(--pitch, 13px) * ${Math.min(4, block.rows)} - var(--gap, 2px)); overflow: hidden; writing-mode: vertical-rl; transform: rotate(180deg); text-align: center; font-size: ${size}px; font-weight: 700; line-height: 10px; color: ${look.body};">${esc(text)}</span></span>`;
        }).join('');

        const arrow = (up, side) => `<svg class="cal-arrow ${up ? 'is-up' : 'is-down'}" width="10" height="7" viewBox="0 0 10 7" aria-hidden="true" style="${side}: 0; ${up ? 'top' : 'bottom'}: 0; fill: ${c.arrow};${side === 'left' ? ` background: ${look.ground};` : ''}"><path d="${up ? 'M5 1.5 8.5 5.5h-7z' : 'M1.5 1.5h7L5 5.5z'}" /></svg>`;

        // The three figures. Until 27 December 2026 they paged the calendar too, unmarked, and the record played every
        // page; the owner took that for a thing to try the mockup with
        const stat = (n, text, colour) => `<span style="text-align: center; line-height: 1;"><b style="display: block; font-size: 13px; line-height: 1.05; color: ${colour};">${n}</b><span style="display: block; font-size: 9px; font-weight: 700; line-height: 1; color: ${look.body};">${esc(text)}</span></span>`;

        const giftOn = !blank && s.ready;
        const calColumn = `<div data-flip="cal" style="flex: none; position: relative; left: -3.6px;">
                <div style="position: relative;">
                    <div class="cal-scroll" style="height: calc(var(--pitch, 13px) * ${PAGE} - var(--gap, 2px)); overflow-y: scroll; overscroll-behavior: contain; scroll-snap-type: y mandatory;">
                        <div style="position: relative; display: flex; gap: 3px;">
                            <div style="position: relative; width: 10px;">${labels}</div>
                            <div class="cal-grid" style="display: grid; grid-template-columns: repeat(7, 12px); grid-auto-rows: var(--week, ${WEEK}px); gap: var(--gap, ${GAP}px) 2px; align-content: start;">${cells.join('')}</div>
                        </div>
                    </div>
                    ${blank ? '' : arrow(true, 'left') + arrow(false, 'left')}
                    ${giftOn ? `<button type="button" class="cal-gift" data-day="${s.ready.day}" data-kind="${s.ready.kind}" aria-label="${esc(tr(s.ready.kind === 'freeze' ? 'calGiftFreeze' : 'calGift'))}" style="position: absolute; left: 0; top: 0; z-index: 4; visibility: hidden; translate: -50% -100%; padding: 0; border: none; background: none; font-size: 26px; line-height: 1; cursor: pointer; transform-origin: 50% 100%; animation: cal-jump 1.3s ease-in-out infinite; filter: ${OUTLINE_OF(look.heading)} drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));">🎁</button>` : ''}
                </div>
                ${blank ? '' : `<div class="cal-figures" style="margin: 6px 0 0 13px; display: flex; justify-content: space-between; gap: 6px;">
                    ${stat(s.total, tr('calTotal'), c.mint)}${stat(s.record, tr('calRecord'), c.gold)}${stat(s.streak, tr('calStreak'), c.coral)}
                </div>`}
            </div>`;

        if (only) return calColumn;

        // The bank: the word alone on each bubble and its translation under a
        // press, both in one cell so the bubble is the width of the longer
        // from the start; the struck ones crossed out; places for the rest of
        // the ten; and Add, which says what is missing when there is. One row
        // that scrolls sideways (the mockup's option 7.2), there once it has a
        // word or one is waiting to be taken.
        const b = s.bank;
        const bankOn = b.words.length > 0 || waitsWord || !!measure;
        const word = (w, i) => {
            const off = i >= b.words.length - b.struck;

            return `<button type="button" class="cal-word bubble-uneven" style="box-sizing: border-box; flex: none; height: 21px; display: inline-grid; justify-items: center; align-items: center; --bubble: ${off ? c.off : c.word}; color: ${off ? look.body : '#26343c'}; padding: 3px 8px; border: none; background: transparent; font-family: inherit; font-size: 11px; font-weight: 800; line-height: 1.2; cursor: pointer;${off ? ` text-decoration: line-through; text-decoration-color: ${c.coral}; text-decoration-thickness: 2px;` : ''}"><span style="grid-area: 1 / 1;">${esc(w.original)}</span><span style="grid-area: 1 / 1; visibility: hidden;">${esc(w.translation)}</span></button>`;
        };
        const place = `<span class="cal-place" style="box-sizing: border-box; flex: none; width: 36px; height: 21px; border-radius: 6px; background: ${c.slot};"></span>`;
        const can = b.ready >= BANK;
        const add = `<button type="button" class="cal-bank-add" aria-disabled="${!can}" style="flex: none; height: 21px; padding: 0 9px; border: none; border-radius: 6px; background: ${ACCENT}; color: #fff; font-family: inherit; font-size: 11px; font-weight: 800; line-height: 1; opacity: ${can ? 1 : 0.45}; cursor: pointer;">${esc(tr('bankAdd'))}</button>`;
        const bank = bankOn ? `<div class="cal-bank" style="position: relative; margin-top: auto;">
                <span style="position: absolute; inset: -5px -6px; border: 1.5px dashed ${c.dash}; border-radius: 11px; pointer-events: none;"></span>
                <div class="bank-scroll" style="display: flex; flex-wrap: nowrap; align-items: center; gap: 4px; padding: 1px 0; margin: -1px 0; overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; touch-action: pan-x pan-y;">${b.words.map(word).join('')}${place.repeat(Math.max(0, BANK - b.words.length))}${add}</div>
                <div class="cal-bank-hint" hidden style="position: absolute; right: -6px; top: calc(100% + 9px); z-index: 6; max-width: 210px; padding: 6px 9px; border-radius: 9px; background: ${c.pop}; border: 1px solid ${c.dash}; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25); font-size: 11.5px; font-weight: 600; line-height: 1.3; color: ${look.heading};">${esc(tr('bankNeed', { n: Math.max(1, BANK - b.ready) }))}</div>
            </div>` : '';

        return `<div style="display: flex; gap: 12px; align-items: stretch; padding-right: 3.6px; width: 100%; min-width: 0; box-sizing: border-box;">
                ${calColumn}
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; margin-left: -3.6px;${bankOn ? '' : ' justify-content: center;'}">
                    <div style="display: flex; align-items: center; gap: 13px; height: 64px;">
                        ${ringBox(62, 50, 0.74)}
                        <div style="min-width: 0; display: flex; flex-direction: column; gap: 7px;">
                            <h2 data-flip="head" style="margin: 0; font-size: 18px; font-weight: 800; line-height: 1.12; letter-spacing: -0.02em; color: ${look.heading}; text-wrap: balance; min-width: 0;">${heading}</h2>
                            ${tally(false)}
                        </div>
                    </div>
                    ${bank}
                </div>
            </div>`;
    }

    // The name of a day after its reward, the reward's own word in its colour: the strings mark that word with
    // asterisks, since where it stands in the phrase is the language's business ("*Ruby* day!", "*ルビー*の日！")
    function dayName(medal) {
        const [before, word, after] = (tr(MEDAL_NAME[medal]) + '**').split('*');

        return `${esc(before)}<span class="cal-reward-word" data-medal="${medal}" style="color: ${MEDAL[medal]}; cursor: pointer;">${esc(word)}</span>${esc(after)}`;
    }

    // The marks that there is more up or down, each shown while there is.
    function hints(box, wrap) {
        const up = wrap.querySelector('.cal-arrow.is-up');
        const down = wrap.querySelector('.cal-arrow.is-down');

        if (!up || !down) return () => {};

        return () => {
            up.classList.toggle('is-on', box.scrollTop > 1);
            down.classList.toggle('is-on', box.scrollTop < box.scrollHeight - box.clientHeight - 1);
        };
    }

    /*
     * The calendar scrolls, a week at a time when let go. The dates show under
     * the pointer and while it scrolls, and not the rest of the time, when the
     * colours are what is read.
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
            gift.addEventListener('click', (event) => {
                event.stopPropagation();
                collectGift(gift);
            });

            if (!grown.has(gift.dataset.day)) {
                grown.add(gift.dataset.day);
                if (MOTION) gift.animate([{ scale: 0.3 }, { scale: 1.15, offset: 0.7 }, { scale: 1 }], { duration: 650, delay: 250, easing: 'ease-out', fill: 'backwards' });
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
    }

    /*
     * The bank is one row and stands at its end, the word taken last at its right edge, scrolled there once the card is
     * laid out; a word pressed shows its translation, and Add says what is missing while the bank is short of ten.
     */
    function mountBank(bank) {
        const hint = bank.parentElement.querySelector('.cal-bank-hint');
        let hiding = 0;

        const words = bank.querySelectorAll('.cal-word');
        const lastWord = words[words.length - 1];
        requestAnimationFrame(() => {
            if (!bank.isConnected) return;
            const edge = lastWord ? lastWord.nextElementSibling || lastWord : null;
            const goal = edge ? Math.max(0, edge.offsetLeft + edge.offsetWidth - bank.clientWidth) : 0;
            if (MOTION && typeof bank.scrollTo === 'function') bank.scrollTo({ left: goal, behavior: 'smooth' });
            else bank.scrollLeft = goal;
        });

        bank.addEventListener('click', (event) => {
            const word = event.target.closest('.cal-word');

            if (word) {
                [...word.children].forEach(face => { face.style.visibility = face.style.visibility ? '' : 'hidden'; });
                return;
            }

            if (!event.target.closest('.cal-bank-add')) return;

            // Not ready: what is missing, said at the press rather than under
            // the pointer, which a phone has none of (the owner).
            if (drawn.s.bank.ready < BANK) {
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

        if (bank.ready < BANK || !kept) return;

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
     * generation or the snowflake of a freeze, and +1. A press anywhere then
     * and that shrinks away to where it is kept -- the New set button, where
     * generations are spent, or the freezes in the header -- which gives a
     * little jump to take it. Over the whole page and inside the body's zoom,
     * as the window of words is -- see openPick.
     */
    async function collectGift(gift) {
        if (gift.dataset.taken || document.querySelector('.cal-prize-veil')) return;

        gift.dataset.taken = '1';

        const freeze = gift.dataset.kind === 'freeze';
        const day = Number(gift.dataset.day);
        await (freeze ? store.takeFreeze(day) : store.takeGift(day));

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

        const colours = freeze ? [ICE, '#ffffff', '#c8ecff', ACCENT, FACE.gold] : [FACE.gold, ACCENT, FACE.done, '#ffffff', '#b79cf0'];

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

        const tone = freeze ? ICE : FACE.gold;
        const prize = document.createElement('button');
        prize.type = 'button';
        prize.className = 'cal-prize';
        prize.setAttribute('aria-label', tr(freeze ? 'calGiftFreeze' : 'calGift'));
        prize.innerHTML = `${freeze ? freezeSvg(34) : SPARK(34, FACE.gold)}<span>+1</span>`;
        prize.style.cssText = `position: absolute; left: 50%; top: 50%; translate: -50% -50%; display: inline-flex; align-items: center; gap: 8px; padding: 12px 22px 12px 16px; border: 2px solid ${tone}; border-radius: 99px; background: ${c.pop}; color: ${drawn.look.heading}; font-family: inherit; font-size: 30px; font-weight: 900; line-height: 1; cursor: pointer; box-shadow: 0 14px 40px rgba(0, 0, 0, 0.35);`;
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

            // Where it is kept: the freezes in the header (the gear where there is none yet), or the New set button
            const button = freeze ? (document.querySelector('.dict-freezes') || document.querySelector('#settings-btn')) : document.querySelector('#add-set-btn');
            const at = prize.getBoundingClientRect();

            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 450, fill: 'forwards' });

            if (button && button.getBoundingClientRect().width) {
                const end = button.getBoundingClientRect();

                await prize.animate([{ transform: 'none', opacity: 1 }, {
                    transform: `translate(${(end.left + end.width / 2 - at.left - at.width / 2) / scale}px, ${(end.top + end.height / 2 - at.top - at.height / 2) / scale}px) scale(0.12)`,
                    opacity: 0.7
                }], { duration: 560, easing: 'cubic-bezier(0.55, 0, 0.35, 1)', fill: 'forwards' }).finished;

                veil.remove();
                changed();

                const landed = freeze ? document.querySelector('.dict-freezes') || button : button;
                if (landed && landed.isConnected) landed.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
            } else {
                veil.remove();
                changed();
            }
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
        const offer = read().bank.offer;

        if (!offer.length || document.querySelector('.cal-pick-veil')) return;

        const c = COLOURS[drawn.look.dark ? 'dark' : 'light'];
        const stone = (drawn.look.ramp || tokens.stages())[0];
        const gold = getComputedStyle(card).getPropertyValue('--bubble').trim() || FACE.gold;
        const veil = document.createElement('div');

        veil.className = 'cal-pick-veil';
        veil.style.cssText = `position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: ${drawn.look.dark ? 'rgba(3, 14, 21, 0.55)' : 'rgba(21, 48, 64, 0.28)'};`;
        veil.innerHTML = `<div class="cal-pick" role="dialog" aria-modal="true" aria-label="${esc(tr('bankPick'))}" style="display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 190px; max-width: 270px; padding: 22px 22px; border-radius: 19.7px; background: ${c.pop}; box-shadow: 0 18px 50px rgba(0, 0, 0, 0.35);">
                ${offer.map((w, i) => `<button type="button" class="cal-pick-word bubble-uneven" data-word="${esc(w.original)}" style="--bubble: ${stone.fill}; display: inline-flex; flex-direction: column; align-items: center; gap: 2.6px; max-width: 100%; padding: 6.8px 13px; border: none; background: transparent; font-family: inherit; text-align: center; cursor: pointer; animation: cal-pick-nudge 2.4s ease-in-out ${0.6 + i * 0.4}s infinite;"><span style="font-size: 14.5px; font-weight: 800; line-height: 1.15; color: ${stone.ink}; overflow-wrap: anywhere;">${esc(w.original)}</span><span style="font-size: 12.3px; font-weight: 600; line-height: 1.1; color: ${stone.sub}; overflow-wrap: anywhere;">${esc(w.translation)}</span></button>`).join('')}
            </div>`;

        document.body.append(veil);

        const panel = veil.firstElementChild;
        const words = [...panel.querySelectorAll('.cal-pick-word')];
        const scale = appScale();

        // The card's rectangle as a transform of the window's: the window
        // starts as the card, in its colour, and grows into itself.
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
                { transform: as(start.getBoundingClientRect()), backgroundColor: gold, borderRadius: '40px', boxShadow: 'none' },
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

            const back = cardNow();
            words.forEach(word => word.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }));
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 260, fill: 'forwards' });
            await panel.animate([{}, back
                ? { transform: as(back.getBoundingClientRect()), backgroundColor: gold, borderRadius: '40px', boxShadow: 'none' }
                : { opacity: 0, transform: 'scale(0.8)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished;

            if (back) back.style.visibility = '';
            finish();
        };

        // One taken: into the bank, and flown into its first empty place in sight -- or, before the bank is there,
        // into the card it came out of, which the bank then grows beside
        const take = async (word) => {
            if (done) return;
            done = true;

            const chosen = offer.find(w => w.original === word.dataset.word);
            await takeWord(chosen);

            const box = document.querySelector('.bank-scroll');
            const slot = box && [...box.querySelectorAll('.cal-place')].find(el => {
                const r = el.getBoundingClientRect();
                const b = box.getBoundingClientRect();
                return r.left >= b.left - 1 && r.right <= b.right + 1;
            });
            const target = slot || box || cardNow() || card;
            const from = word.getBoundingClientRect();

            word.style.animation = 'none';
            words.filter(w => w !== word).forEach(w => w.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.8)' }], { duration: 200, fill: 'forwards' }));
            panel.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none' }], { duration: 260, fill: 'forwards' });
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 420, fill: 'forwards' });

            if (target && target.isConnected) {
                const to = target.getBoundingClientRect();
                await word.animate([{ transform: 'none' }, {
                    transform: `translate(${(to.left + to.width / 2 - from.left - from.width / 2) / scale}px, ${(to.top + to.height / 2 - from.top - from.height / 2) / scale}px) scale(${Math.max(0.35, to.height / from.height)})`,
                    opacity: 0.85
                }], { duration: 480, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' }).finished;
            }

            finish();
            changed();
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

    /*
     * The calendar given (the mockup's option 9.3). The card in the ring opens
     * into a plate over the page: a line, the calendar, empty but for today,
     * and a line under it, in a gold frame. A press anywhere, and it is taken
     * -- into the journal, at once -- and the calendar flies down into the card,
     * which is drawn again with the calendar in it; the plate and its words fade
     * where they hang. Over the page and inside the body's zoom, as the other
     * windows of this card are.
     */
    function openReveal(from) {
        if (document.querySelector('.cal-reveal-veil') || !drawn) return;

        sfx.achieve();

        const look = drawn.look;
        const c = COLOURS[look.dark ? 'dark' : 'light'];
        const scale = appScale();
        const BIG = 1.7;
        const title = `margin: 0; font-size: 23px; font-weight: 900; line-height: 1.15; letter-spacing: -0.02em; text-align: center; text-wrap: balance; color: ${look.heading};`;
        const note = `margin: 0; font-size: 16px; font-weight: 700; line-height: 1.3; text-align: center; text-wrap: balance; color: ${look.body};`;

        const veil = document.createElement('div');
        veil.className = 'cal-reveal-veil';
        veil.style.cssText = `position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: ${look.dark ? 'rgba(3, 14, 21, 0.55)' : 'rgba(21, 48, 64, 0.3)'}; cursor: pointer;`;
        veil.innerHTML = `<div class="cal-reveal-plate" role="dialog" aria-modal="true" aria-label="${esc(tr('calReveal2'))}" style="position: relative; isolation: isolate; box-sizing: border-box; width: 310px; max-width: calc(100% - 28px); display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 22px 22px 24px; pointer-events: none;">
                <span class="cal-reveal-fade" style="position: absolute; inset: 0; z-index: -1; border-radius: 26px; background: linear-gradient(165deg, ${look.dark ? '#16405a' : '#fffdf8'}, ${look.ground} 60%); border: 1px solid ${c.dash}; box-shadow: 0 0 0 1px ${FACE.gold}40, 0 0 50px ${FACE.gold}33, 0 24px 60px rgba(0, 0, 0, 0.45);"></span>
                <span class="cal-reveal-fade" style="display: flex; align-items: center; gap: 10px;">${SPARK(15, FACE.gold)}${SPARK(26, FACE.gold)}${SPARK(15, FACE.gold)}</span>
                <p class="cal-reveal-fade" style="${title}">${esc(tr('calReveal2'))}</p>
                <div class="cal-reveal-frame" style="padding: 16px 18px; border-radius: 18px; border: 2px solid ${FACE.gold}; background: ${look.dark ? 'rgba(3, 14, 21, 0.28)' : 'rgba(168, 118, 0, 0.06)'}; box-shadow: 0 0 22px ${FACE.gold}30, inset 0 0 18px ${FACE.gold}12;">
                    <div class="cal-reveal-fly" style="position: relative;"><div class="cal-reveal-cal" style="position: absolute; left: 0; top: 0; transform-origin: 0 0; scale: ${BIG};">${html(look, true)}</div></div>
                </div>
                <p class="cal-reveal-fade" style="${note}">${esc(tr('calReveal'))}</p>
            </div>`;
        document.body.append(veil);

        const plate = veil.querySelector('.cal-reveal-plate');
        const fly = veil.querySelector('.cal-reveal-fly');
        const cal = veil.querySelector('.cal-reveal-cal');
        const frame = veil.querySelector('.cal-reveal-frame');

        // The calendar takes its place in the layout at the size it has grown to: it is laid out small and scaled
        fly.style.width = `${cal.offsetWidth * BIG}px`;
        fly.style.height = `${cal.offsetHeight * BIG}px`;

        const days = cal.querySelector('.cal-scroll');
        if (days) mountDays(days, cal);

        // Out of the card: the plate from where the card is, small and not there yet, to the middle of the screen
        const start = from.getBoundingClientRect();
        const end = plate.getBoundingClientRect();

        if (MOTION) {
            veil.animate([{ backgroundColor: 'rgba(0, 0, 0, 0)' }, {}], { duration: 320 });
            plate.animate([
                { transform: `translate(${(start.left + start.width / 2 - end.left - end.width / 2) / scale}px, ${(start.top + start.height / 2 - end.top - end.height / 2) / scale}px) scale(${Math.max(0.1, start.width / end.width)})`, opacity: 0 },
                { opacity: 1, offset: 0.25 },
                { transform: 'none', opacity: 1 }
            ], { duration: 560, easing: 'cubic-bezier(0.3, 1.2, 0.5, 1)' });
        }

        let landed = false;

        const land = async () => {
            if (landed) return;
            landed = true;
            document.removeEventListener('keydown', onKey);

            // Where the card's own pieces stand now, and the calendar in the air, before the card is drawn with it
            const was = {};
            document.querySelectorAll('.onb-card [data-flip]').forEach(el => { was[el.dataset.flip] = el.getBoundingClientRect(); });
            const air = frame.getBoundingClientRect();

            veil.querySelectorAll('.cal-reveal-fade').forEach(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }));
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 500, fill: 'forwards' });

            await store.takeCalendar();
            changed();

            // The card's calendar takes the place of the one in the air, which goes to it shrinking; the rest of the
            // card -- the ring, the heading, the counts -- comes from where it stood
            const cardCal = document.querySelector('.onb-card [data-flip="cal"]');
            const duration = MOTION ? 620 : 0;
            const easing = 'cubic-bezier(0.3, 1.1, 0.4, 1)';

            document.querySelectorAll('.onb-card [data-flip]').forEach(el => {
                if (el.dataset.flip === 'cal') return;

                const old = was[el.dataset.flip];
                const now = el.getBoundingClientRect();
                if (!old || !now.width || !now.height || !duration) return;

                el.style.transformOrigin = '0 0';
                el.animate([
                    { transform: `translate(${(old.left - now.left) / scale}px, ${(old.top - now.top) / scale}px) scale(${old.width / now.width}, ${old.height / now.height})` },
                    { transform: 'none' }
                ], { duration, easing });
            });

            if (cardCal && duration) {
                const target = cardCal.getBoundingClientRect();
                cardCal.style.visibility = 'hidden';
                frame.style.transformOrigin = '0 0';
                await frame.animate([
                    { transform: 'none', opacity: 1 },
                    { transform: `translate(${(target.left - air.left) / scale}px, ${(target.top - air.top) / scale}px) scale(${target.width / air.width}, ${target.height / air.height})`, opacity: 0.6 }
                ], { duration, easing, fill: 'forwards' }).finished;
                cardCal.style.visibility = '';
                cardCal.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 200 });
            }

            veil.remove();
        };

        const onKey = (event) => {
            if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') land();
        };

        document.addEventListener('keydown', onKey);
        veil.addEventListener('click', land);
    }

    /*
     * The answers that came since the ring was last drawn, drawn in one by one:
     * each new segment fades in after the one before it, a layer that has just
     * begun comes in from a little outside, and a round that has closed puts
     * out its dot. The first draw of a page has nothing new: the ring stands as
     * it is.
     */
    function growRing(root) {
        const count = drawn.s.answers(drawn.s.today).length;
        const key = `${drawn.s.today}`;
        const was = ringShown && ringShown.key === key ? ringShown.count : count;

        ringShown = { key, count };

        if (!MOTION || was >= count) return;

        const box = root.querySelector('[data-flip="ring"]');
        if (!box) return;

        const fresh = [...box.querySelectorAll('path[data-at]')].filter(p => +p.dataset.at >= was).sort((a, b) => a.dataset.at - b.dataset.at);
        fresh.forEach((path, i) => path.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 120 + i * 70, easing: 'ease-out', fill: 'backwards' }));

        box.querySelectorAll('.ring-layer').forEach(layer => {
            const from = +layer.dataset.from;
            if (from > 0 && from >= was) layer.animate([{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)', fill: 'backwards', delay: 80 });
        });

        box.querySelectorAll('.ring-medal').forEach(dot => {
            if (+dot.dataset.at < was) return;
            dot.style.transformBox = 'fill-box';
            dot.style.transformOrigin = 'center';
            dot.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.4)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 520, delay: 200 + fresh.length * 70, easing: 'ease-out', fill: 'backwards' });
        });
    }

    // A wave along the newest round: what is still to fill is all of it (a press before there is anything to take)
    function waveRing(box) {
        const layers = box.querySelectorAll('.ring-layer');
        const parts = layers.length ? [...layers[layers.length - 1].querySelectorAll('path')] : [];
        const STEP = 35;

        parts.forEach((part, i) => {
            const width = Number(part.getAttribute('stroke-width'));
            part.animate([
                { strokeWidth: width, filter: 'brightness(1)' },
                { strokeWidth: width * 1.4, filter: 'brightness(1.4)', offset: 0.4 },
                { strokeWidth: width, filter: 'brightness(1)' }
            ], { duration: 340, delay: i * STEP, easing: 'ease-out' });
        });

        const SEMIS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
        parts.slice(0, SEMIS.length).forEach((_, i) => sfx.bubble(SEMIS[i] * 2, i * STEP * parts.length / SEMIS.length, true));
    }

    // The rewards of one colour go each round a small circle about its place and home again, at a press on the word
    // of that colour in the heading (the mockup's 12.5.3-5)
    function circleMedals(box, medal) {
        const svg = box.querySelector('svg');
        const dots = [...box.querySelectorAll(`.ring-medal[data-medal="${medal}"]`)].filter(dot => !dot.__away);
        if (!svg || !dots.length) return;

        sfx.haze();

        const reach = 4;
        const smooth = (v) => v * v * v * (v * (v * 6 - 15) + 10);

        dots.forEach(dot => {
            dot.__away = true;
            const way = Math.random() < 0.5 ? -1 : 1;
            const from = Math.random() * Math.PI * 2;
            const frames = Array.from({ length: 61 }, (_, i) => {
                const t = i / 60;
                const far = reach * smooth(Math.min(1, t / 0.25, (1 - t) / 0.25));
                const angle = from + way * Math.PI * 3 * t;
                return { transform: `translate(${(Math.cos(angle) * far).toFixed(2)}px, ${(Math.sin(angle) * far).toFixed(2)}px) scale(${(1 + 0.35 * far / reach).toFixed(3)})` };
            });
            dot.style.transformBox = 'fill-box';
            dot.style.transformOrigin = 'center';
            dot.animate(frames, { duration: MOTION ? 900 : 1, easing: 'linear' }).finished.finally(() => { delete dot.__away; });
        });
    }

    function mount(root) {
        if (!drawn) return;

        const box = root.querySelector('.cal-scroll');
        if (box) mountDays(box, root);

        const bank = root.querySelector('.bank-scroll');
        if (bank) mountBank(bank);

        const bonus = root.querySelector('.cal-bonus');
        if (bonus) bonus.addEventListener('click', (event) => {
            event.stopPropagation();
            if (drawn.s.calendarAt === null) openReveal(bonus);
            else openPick(bonus);
        });

        const ring = root.querySelector('[data-flip="ring"]');
        let lift = () => {};

        if (ring) {
            const band = ring.querySelector('.ring-band');

            // The band of the rewards: seen while the pointer is over the circle itself (not the box it sits in, which
            // is lower than the circle is high), or for a moment after a press where there is no pointer to hold
            const over = (event) => {
                const r = ring.querySelector('svg').getBoundingClientRect();
                return Math.hypot(event.clientX - r.left - r.width / 2, event.clientY - r.top - r.height / 2) <= (R0 + 2.3) * r.width / 50;
            };

            /*
             * The band, the wave and the circling dots reach above the ring's
             * box, and with the bank under it the ring stands at the top of the
             * card, where the page's header -- it sticks to the top, over
             * everything -- hid their top (the owner, 27 December 2026). The
             * ring is lifted over the header while any of them is seen, and only
             * then: at rest it goes under the header with the rest of the page
             * when the page scrolls.
             */
            let lowerAt = 0;
            const settle = () => ring.classList.toggle('is-up', band.classList.contains('is-on') || performance.now() < lowerAt);
            lift = (ms) => {
                lowerAt = Math.max(lowerAt, performance.now() + ms);
                settle();
                setTimeout(settle, ms + 20);
            };

            ring.addEventListener('pointermove', (event) => {
                if (event.pointerType !== 'mouse') return;
                band.classList.toggle('is-on', over(event));
                settle();
            });
            ring.addEventListener('pointerleave', () => {
                band.classList.remove('is-on');
                settle();
            });
            ring.addEventListener('click', (event) => {
                // As long as the band after a press, and the wave round the newest layer, the longest of them
                lift(1800);
                if (event.pointerType !== 'mouse') band.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1300, easing: 'linear' });
                if (!event.target.closest('.cal-bonus')) waveRing(ring);
            });
        }

        root.addEventListener('click', (event) => {
            const word = event.target.closest('.cal-reward-word');
            if (!word || !ring) return;

            lift(1000);
            circleMedals(ring, word.dataset.medal);
        });

        growRing(root);
    }

    calendar.read = read;
    calendar.takeWord = takeWord;

    // Something to take today, which opens the strip on this card -- see onboarding.js: a gift of the calendar, or
    // the calendar itself, once a round is full
    calendar.giftReady = () => {
        const s = read();
        return !!s.ready || (s.firstRing && s.calendarAt === null);
    };
    calendar.gensLeft = gensLeft;
    calendar.freezes = () => read().freezes;
    calendar.freezeSvg = freezeSvg;
    calendar.html = html;
    calendar.mount = mount;
    calendar.onChanged = (then) => { changed = then; };
    calendar.onRedraw = (then) => { redraw = then; };
    calendar.setPair = (then) => { pairOf = then; };
    calendar.weekStartFor = weekStartFor;
    calendar.setWeekStart = (day) => { weekStart = [0, 1, 6].includes(day) ? day : 1; };
}
calendar();

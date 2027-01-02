/**
 * The card of the day: the ring of the day, the calendar, the piggy bank the
 * ring fills and the gifts the calendar brings -- the owner's model of 23-27
 * December 2026 (drafts/catalog/MOTIVATION.md) as the owner changed it on 1
 * January 2027. The look is the catalog's mockup, drafts/catalog/, at its
 * default options; written anew here rather than copied, since the mockup had
 * no brief to be cheap. The card stands fourth in the onboarding strip
 * (onboarding.js), as its summary.
 *
 * Three blocks, each with gifts of its own (the owner): the ring fills the
 * bank, the calendar gives the set its next game, and a set's games open by
 * the hunt for their signs (hunt.js).
 *
 * The ring is on the card from the first day; the calendar is its gift (the
 * owner, 1 January 2027, in the evening): until it is taken the card is the
 * day alone, the ring and the words beside it, and the first round closed
 * makes the card in the ring jump, which pressed opens the calendar in a
 * window (openReveal). Taken, it goes into the journal (`calendar`, see
 * store.js), which is how the card knows to show it. For a day the first day
 * was three goals instead (the mockup's option 20.6) -- to find a game, to
 * get the calendar and to find the tracker of the reviews -- the calendar and
 * the ring signs to be caught among the words.
 *
 * The ring counts every answer of the day -- every game, early answers and
 * repeats included (the owner: all of them, for now). It is of dots, a dot an
 * answer, and a grey one for every card to be repeated now, which its answer
 * takes; its first round is ten and each round after it as many as go round
 * its layer a pitch apart, the layers a pitch apart too, drawn as a layer of
 * its own round the older ones (see ringLength and ringSvg). Right answers go round one way and mistakes
 * the other, and where they meet as the round closes is the colour it earns:
 * five of them, silver up to perfect, the more right the dearer. The day is
 * named by the last round closed, not the best one (the owner), and painted
 * in the calendar in its colour. One round closed keeps a day.
 *
 * Nothing here is kept but what a press took. The days, the rounds and their
 * colours, the streak, the gifts and when they come are read off the answers
 * and the sets' journals of achievements, which every device already has: a
 * calendar of its own would be a second account of the same events, free to
 * drift from the first. So a change of these rules changes the past days too
 * -- the owner's call for now, with few players about.
 *
 * Every round closed once the calendar is in is a word for the bank: the card
 * in the ring jumps, and pressed, opens into three words to take one of. A day
 * missed strikes the last word out, and after a miss the first round closed
 * brings the struck word back instead of a new one. Ten words not struck go to
 * the catalog as a set (Add), and never fewer. The very first round ever
 * closed gives the calendar instead of a word.
 *
 * The words are vocab.js's reserve, in its order, passing over any the
 * player has in a set or in the bank already (the owner, 27 December 2026).
 * The two passed over come back with one new one the next time by that alone,
 * and nothing is remembered for it. A tray bank the owner put on the server by
 * hand (server/traybank.py) comes first, where there is one for the pair.
 *
 * The gift (the owner, 1 January 2027) is one at a time: the nearest of the
 * sets' next games. A set's second game comes two days after its first was
 * opened, the third three days after the second, the fourth four, the fifth
 * five (gapAfter); a set's first game is found by its cards (hunt.js), and a
 * set short of words opens none. Once there is nothing left to open, the gift
 * is a free generation of a set by the model, the first six days after the
 * last game and every next one a day further away (GEN_FIRST). Dots stand on
 * the days up to the gift's, and come in one after another, the gift after
 * them, once a page's life. On its day -- or any day after: a gift waits to be
 * taken -- it jumps over today; pressed, the sign of a game jumps out of the
 * calendar into its set, where it is to be caught (hunt.fromCalendar), and a
 * generation bursts out and flies to the New set button. Until then the gifts
 * came with the streak (the 7th day of a run, and each interval after it two
 * days longer), a freeze and a generation in turn, and went with their day.
 *
 * A freeze is spent by itself, on a day missed while a run is going: the run
 * lives on, and the day adds nothing to it. Two are held at most, and no gift
 * brings one any more; those taken until 1 January 2027 keep. They stand in the
 * catalog's header, by the gear (see freezeSvg).
 *
 * Catalog only, like onboarding.js.
 */
function calendar() {
    // The first round of a day; the rounds after it take as many dots as go round their layer a pitch apart -- see
    // ringLength
    const RING = 10;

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

    // The gold ring round the day gone by being looked at, drawn outside the day
    const PICK_RING = 2;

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

    /*
     * The look of a hint that pops up over the page -- the card's, and the
     * notes over the word card the catalog brings up (the owner, 2 January
     * 2027: those were cream and larger, in a look of their own) -- the card's
     * lifted navy, or white on the cream, with a fine line round it, in the ink
     * of the page.
     */
    const hintLook = (dark, ink) => {
        const c = COLOURS[dark ? 'dark' : 'light'];
        return `border-radius: 9px; background: ${c.pop}; border: 1px solid ${c.dash}; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25); font-size: 11.5px; font-weight: 600; color: ${ink};`;
    };

    const FACE = { done: '#4fd1a5', gold: '#f2b807' };
    const ACCENT = '#ef6f5a';

    /*
     * The rewards of a round, lowest first. Each takes an equal share of the
     * ring: of ten answers, two mistakes at most for the best, four for the
     * next, six, eight. The names are the ones the mockup gave them (its
     * option 12.7.3: silver, gold, ruby, diamond and the perfect day) and stay
     * as names only: nothing on the screen says them any more, and the colours
     * mean nothing but the order (the owner, 2 January 2027). They are chosen
     * for the pictures the days of the calendar will draw in pixels: five hues
     * from cool to warm -- blue, violet, pink, orange, yellow -- apart from the
     * mint and the coral of the answers and from the ice of a frozen day, and
     * light enough to stand out on the navy. On the cream they are faint, the
     * yellow most (as the gold was). Until that day they were the medals'
     * colours: #aebfd6, #ffcc4d, #f2557f, #8be4f7, #b794f6.
     */
    const MEDALS = ['silver', 'gold', 'ruby', 'diamond', 'perfect'];
    const MEDAL = { silver: '#6f9bf7', gold: '#a78bfa', ruby: '#f472b6', diamond: '#fb923c', perfect: '#fcd34d' };
    // Written on in the deep green of a kept day, which reads on every one of them better than white does
    const inkOn = () => '#06281c';
    const medalFor = (reds, length) => MEDALS[MEDALS.length - Math.max(1, Math.ceil(reds * MEDALS.length / length))];

    // Ice: a frozen day in the calendar, and a freeze held
    const ICE = '#8fd3f4';

    // The days after a set's k-th game was opened (from 1) that its next comes in, as a gift (the owner, 1 January 2027):
    // 2, 3, 4 and 5. And the first generation once nothing is left to open, the days after the last game; each next one
    // a day further away
    const gapAfter = (k) => k + 1;
    const GEN_FIRST = 6;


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
            const length = ringLength(k);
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
     * An answer ahead of its timer is early in any set, whatever its view says
     * (the owner, 2 January 2027: until then nothing was early in a set whose
     * timers were switched off in the eye's menu, every word of it being
     * offered as due -- see duePool in store.js).
     */
    function read(now = Date.now()) {
        const today = dayOf(now);
        const days = new Map();
        let first = null;

        store.allSets().forEach(set => {
            if (set.traybank || set.tray) return;

            (set.words || []).forEach(word => {
                if (!word.repetitions || !word.repetitions.length) return;

                // The run of a game each answer came in, its mark whole (store.js, runMark): what the last game added
                // to the ring is read off it -- see growRing
                const runs = new Map(word.repetitions.map(rep => [rep.timestamp, rep.run || '']));

                spacedRepetitions.getWordProgress(word, now).answers.forEach(answer => {
                    const day = dayOf(answer.timestamp);

                    if (first === null || day < first) first = day;
                    if (!days.has(day)) days.set(day, []);
                    days.get(day).push({ t: answer.timestamp, ok: !!answer.success, early: !!answer.early, run: runs.get(answer.timestamp) || '' });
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
        const firstOf = (type) => journal.reduce((at, entry) => (entry.type === type && (at === null || entry.at < at) ? entry.at : at), null);
        const calendarAt = firstOf('calendar');

        // The gifts taken, by the day they were taken on: a generation, or until 1 January 2027 a freeze. Such a day is
        // kept, as a day was when a gift came with the streak and was taken on it
        const taken = new Map();
        journal.forEach(entry => {
            if ((entry.type === 'genGift' || entry.type === 'freezeGift') && Number.isInteger(entry.day)) taken.set(entry.day, entry.type);
        });

        /*
         * The runs, day by day. A day is kept by a round closed, or by a gift
         * taken on it. Today counts once it is kept and is not missed until it
         * is over: a run lives on through a today not yet played.
         *
         * A day missed while a run goes and a freeze is held is frozen: the run
         * lives on and the day adds nothing to it, and the freeze is spent. A
         * freeze came in on the day it was taken.
         */
        const byGift = new Set();
        const frozen = new Set();
        let total = 0;
        let run = 0;
        let record = 0;
        let freezes = 0;

        for (let day = first; day <= today; day++) {
            if (ringed(day) || taken.has(day)) {
                total++;
                run++;
                record = Math.max(record, run);

                if (!ringed(day)) byGift.add(day);
                if (taken.get(day) === 'freezeGift') freezes = Math.min(FREEZE_MOST, freezes + 1);
            } else if (day < today) {
                if (run > 0 && freezes > 0) {
                    frozen.add(day);
                    freezes--;
                } else {
                    run = 0;
                }
            }
        }

        const gift = giftOf(journal);

        /*
         * The cards to be repeated now (the owner, 1 January 2027): the ones
         * not begun -- stage 0 -- and the ones whose time has come, an empty
         * dot of the ring each (see ringSvg). Of every live set but one short of
         * words with none of its games open: no game asks its words yet, and
         * their dots could never be filled. By the timers of the words
         * themselves, in a set whose timers are switched off too.
         */
        const dueNow = (word) => {
            const next = spacedRepetitions.getWordProgress(word, now).nextRepetition;
            return next === null || now >= next;
        };
        const toRepeat = store.sets()
            .filter(set => !set.tray && !set.traybank && ((set.words || []).length >= hunt.LEAST || hunt.ORDER.some(game => !hunt.hidden(set, game))))
            .reduce((n, set) => n + (set.words || []).filter(dueNow).length, 0);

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

            // The one gift of the calendar, and whether its day has come -- see giftOf
            gift: gift,
            ready: !!gift && gift.day <= today,

            // The generations gifts brought, which is what the free ones count up from -- see gensLeft
            gens: journal.filter(entry => entry.type === 'genGift').length,

            calendarAt: calendarAt,
            toRepeat: toRepeat,

            // Whether a round was ever closed: the calendar waits to be taken from then on
            firstRing: [...ringsBy.values()].some(list => list.length > 0),

            bank: bankOf(first, today, rings, byGift, calendarAt)
        };
    }

    /*
     * The gift: of the sets that have found their first game and have a next
     * one whose sign is not out yet, the one whose next game comes first --
     * gapAfter(k) days after its k-th was opened; the first of the list if two
     * come on one day. A set's first game is found by its cards, not given
     * (hunt.js), and a set short of words opens nothing. With nothing left to
     * open in any set, a generation: GEN_FIRST days after the last game opened
     * anywhere, or after the last generation taken since, each one a day
     * further than the one before. None while something is still to be opened
     * but not by the calendar -- a first game, or a sign out being caught.
     */
    function giftOf(journal) {
        let best = null;
        let more = false;
        let lastGame = null;

        store.allSets().forEach(set => {
            if (set.tray || set.traybank) return;

            const plan = hunt.plan(set);
            plan.opened.forEach(entry => { if (lastGame === null || entry.at > lastGame) lastGame = entry.at; });

            if (set.archived || !plan.enough || !plan.next) return;
            more = true;
            if (!plan.opened.length || plan.out) return;

            const day = dayOf(plan.opened[plan.opened.length - 1].at) + gapAfter(plan.opened.length);
            if (!best || day < best.day) best = { kind: 'game', day: day, set: set, game: plan.next, look: hunt.look(set, plan.next) };
        });

        if (best || more || lastGame === null) return best;

        const since = journal.filter(entry => entry.type === 'genGift' && entry.at > lastGame).sort((a, b) => a.at - b.at);
        const from = since.length ? since[since.length - 1].at : lastGame;

        return { kind: 'gen', day: dayOf(from) + GEN_FIRST + since.length };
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

    // The gifts whose way has come into sight in this page's life, one key to a gift -- see growPath
    const grown = new Set();

    // The calendar being handed over, the card drawn meanwhile without the dots on the way to the gift -- see openReveal
    let handing = false;

    // How many of today's answers the ring showed when it was last drawn in this page's life, and in how many layers, so
    // that the ones that came since are drawn in one by one -- see growRing
    let ringShown = null;

    /*
     * And on the page's first drawing of it, what the last game added, to be
     * drawn in the same way (the owner, 1 January 2027): back from a game the
     * page is a new one, and knew nothing of how the ring stood before. Read
     * off the answers, not kept: the answers of today of the run the last of
     * them came in (its mark, see read), if that was a little while ago at
     * most -- a page opened later has nothing to show, and the ring stands.
     */
    const JUST_PLAYED = 10 * 60 * 1000;

    function lastGameOf(list) {
        const last = list[list.length - 1];
        if (!last || !last.run || Date.now() - last.t > JUST_PLAYED) return 0;

        return list.filter(answer => answer.run === last.run).length;
    }

    // A day gone by whose ring the card shows instead of today's, pressed in the calendar; none for today -- see html
    let viewing = null;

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
     * A ring of dots round the card in its middle (the catalog's mockup, its
     * option 12 at 12.13: the owner, 30 December 2026), in the units of a
     * drawing 50 wide and 40 high: wider and higher than the place it stands
     * in, which it overflows. A dot is an answer, green or red -- the right
     * ones from the top round to the right, the mistakes from the top round to
     * the left -- and an answer before its time is a small ring instead, as on
     * the plates of the counters (12.17); and a card to be repeated now is a
     * grey dot, after the green ones, which its answer takes (the owner, 1
     * January 2027). So the ring holds from the morning as many dots as there
     * is to repeat, in as many layers as they take, one at least, and a layer
     * they do not fill is closed with grey rings, the places an answer before
     * its time would take; a word whose time comes again in the day adds a grey
     * dot, and an answer with nothing left to repeat -- an early one -- takes
     * the next place. The words beside the ring count the grey dots only. Each
     * round closed is a layer: the newest runs on the outside, the older ones
     * inside it, all their dots of one size that fits the tightest (12.14). A
     * layer that is full has the dot of its reward where its green met its red,
     * in its colour, the dots round it making room; the dot of the last one,
     * which names the day, twice the size and on top. Until 1 January 2027 the
     * ring was of arcs, and each round twice the one before; until the evening
     * of that day a round was drawn whole, grey where it had no answers, and
     * the next one came in only once it was full. For an hour that evening the
     * last layer had only the dots there were, its other places empty.
     *
     * The first round is RING dots; each round after it as many as go round its
     * layer a pitch apart, the layers a pitch apart too -- 16, 23, 29, 35, 41
     * (see ringLength).
     */
    const R0 = 25.2;
    const DOTS_AT = 25;

    // The ring drawn in one measure, the pitch -- from a dot to the next along its layer, and from a layer to the next
    // (see ringSvg): a dot's radius is DOT_SHARE of it, and the reward's MEDAL_SIZE dots, with a little more round it
    // (see the gap there). The card's half-diagonal, CARD_SHARE of it, stops as far short of the first layer's dots
    // as a layer's dots stand from the next layer's -- a pitch less two dots' radii (the owner, 2 January 2027: it was
    // 0.7, and there was room to spare round it)
    const DOT_SHARE = 1 / 2.8;
    const CARD_SHARE = RING / (2 * Math.PI) - DOT_SHARE - (1 - 2 * DOT_SHARE);
    const MEDAL_SIZE = 1.26;

    /*
     * A reward is a triangle with a corner to the middle of the ring, its
     * corners rounded, in a white ring as the dot was (the owner, 2 January
     * 2027: until then a dot of its colour in a white ring; the triangle went
     * without the ring first, its shape thought enough to tell it from the
     * dots, and it stood out too little among them). From its middle to a
     * corner, in shares of the radius the dot had, and how much of a side the
     * rounding of a corner takes at either end: about as much of it to be seen
     * as of the dot, and the corner to the middle short of the layer inside.
     */
    const MEDAL_CORNER = 1.4;
    const MEDAL_ROUND = 0.16;

    /*
     * The white ring round the reward: a share of a dot, and never under what
     * shows white on the screen (the owner, 2 January 2027): in a ring of three
     * layers a share of a dot was a third of a pixel, and grey more than white,
     * and 0.9 of the ring's measure, a pixel and a fifth, was too thick.
     */
    const MEDAL_RIM = 0.15;
    const MEDAL_RIM_LEAST = 0.55;

    // The card in the middle holding something to take: at least this much of its own size, 25 by 19, to be pressed
    const TAKE_CARD = 1.15;

    /*
     * How large a reward's dot grows while it moves -- circling its place, or
     * coming out as its round closes: to a little over a dot of a ring of one
     * layer, whatever layers the ring has (the owner, 2 January 2027: grown by
     * a share of its own size, in a ring of many layers it stayed small while
     * it circled, and was hard to see) -- as large as the day's reward stands
     * in a ring of one layer, but three times its own size at most: grown all
     * the way in a ring of many layers, it stood out too much over the dots
     * round it, and twice was too little (the owner, the same day). As a scale
     * of its own size, never below one.
     */
    const MEDAL_PEAK = 1.2;
    const MEDAL_GROW_MOST = 3;
    const peakOf = (dot) => Math.min(MEDAL_GROW_MOST, Math.max(1, MEDAL_PEAK * DOT_SHARE * DOTS_AT / layerAt(0) / +dot.dataset.r));

    /*
     * How many dots each round is (the owner, 2 January 2027): as many as go
     * round its layer a pitch apart, the layers a pitch apart as well, so that
     * every dot of the ring stands as far from the next as any other does. The
     * first is RING, a pitch and a half or so from the middle, and every layer
     * out is a pitch further and a whole turn of pitches longer -- 10, 16, 23,
     * 29, 35, 41, 48. The rounds of the days gone by are counted with these
     * too, their rewards and the words they earned: until that day they were
     * 10, 18, 24, 35, 47, 59, from the way the ring was drawn then.
     */
    const ringLength = (k) => (k ? Math.round(RING + 2 * Math.PI * k) : RING);

    // How far out the k-th layer stands, in pitches: the first where its RING dots go round a pitch apart
    const layerAt = (k) => RING / (2 * Math.PI) + k;

    const turnAt = (turn, r) => [25 + r * Math.sin(turn * 2 * Math.PI), 20 - r * Math.cos(turn * 2 * Math.PI)];
    const arc = (a, b, r) => {
        const [x1, y1] = turnAt(a, r);
        const [x2, y2] = turnAt(b, r);
        return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 ${b - a > 0.5 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
    };

    function ringSvg(list, c, toRepeat = 0) {
        // The dots: the answers of the day and after them the cards to be repeated now. The layers they fill: the
        // rounds, closed or filling, and one at least
        const total = list.length + toRepeat;
        const layers = [];
        for (let from = 0, k = 0; ; k++) {
            const length = ringLength(k);
            layers.push({ from, length });
            if (total <= from + length) break;
            from += length;
        }

        const count = layers.length;

        /*
         * Where each layer runs, in one measure, the pitch (the owner, 2
         * January 2027): a pitch from a dot to the next along a layer and from
         * a layer to the next, the first layer where its ten go round so, the
         * card in the middle inside it, with room round it. The whole is drawn
         * at the pitch that puts the outermost layer at DOTS_AT: two layers
         * stand by the edge with the card and empty room inside, and every layer
         * more makes all of it smaller alike -- the card, the dots, the room
         * between them -- the layers coming in to fill the middle, a view from
         * further off. Until then the layers were crowded into a band round a
         * card that kept its size (for a day, they were drawn so without their
         * sizes changing, and were a pitch apart along a layer and not from one
         * to the next).
         */
        const pitch = DOTS_AT / layerAt(count - 1);
        const bead = pitch * DOT_SHARE;
        const radiusOf = (k) => pitch * layerAt(k);
        const hole = pitch * CARD_SHARE;
        const reach = DOTS_AT + bead - R0;
        const rim = Math.max(MEDAL_RIM * bead, MEDAL_RIM_LEAST);

        let body = '';
        const medals = [];

        // The layer whose reward names the day: the last one full
        const lastFull = layers.filter(layer => list.length >= layer.from + layer.length).length - 1;

        layers.forEach((layer, k) => {
            const depth = count - 1 - k;
            const r = bead;
            const radius = radiusOf(k);
            const round = 2 * Math.PI * radius;
            const mine = list.slice(layer.from, layer.from + layer.length);
            const across = bead * MEDAL_SIZE;

            // The right ones from the top round to the right, the mistakes from the top round to the left; each dot
            // knows the answer it stands for, for the drawing in of the new ones (growRing). The grey ones go on from
            // the green ones
            const seat = new Array(layer.length).fill(null);
            let greens = 0;
            let reds = 0;
            mine.forEach((answer, j) => {
                const one = { colour: answer.ok ? FACE.done : c.coral, at: layer.from + j, early: answer.early };
                if (answer.ok) seat[greens++] = one;
                else seat[layer.length - 1 - reds++] = one;
            });
            const greys = Math.max(0, Math.min(layer.length, total - layer.from) - mine.length);
            for (let i = 0; i < greys; i++) seat[greens + i] = { colour: c.unlit };

            // The places left in the layer, there only to close it, are grey rings: the look of an answer before its
            // time, which is what would fill them (the owner, 1 January 2027), so the grey dots stay the cards there are
            for (let i = 0; i < layer.length; i++) if (!seat[i]) seat[i] = { colour: c.unlit, hollow: true };

            /*
             * The reward, and the room the dots leave it: for the layer that
             * names the day alone, the last one full, its colour being the
             * day's (the owner, 2 January 2027: until then every full layer had
             * one, and the one that names the day was larger than the others).
             */
            const named = k === lastFull;
            const gap = named ? { at: greens % layer.length, radius: across + 0.3 * bead } : null;
            const half = gap ? Math.max(gap.radius + r + 0.15 * bead, round / (layer.length + 1)) : 0;

            let g = '';
            for (let i = 0; i < layer.length; i++) {
                const along = gap && layer.length > 1
                    ? (gap.at / layer.length * round + half + ((i - gap.at + layer.length) % layer.length) * (round - 2 * half) / (layer.length - 1)) % round
                    : i / layer.length * round;
                const one = seat[i];
                const [x, y] = turnAt(along / round, radius);
                const look = one.early || one.hollow
                    ? `r="${(r * 0.7).toFixed(2)}" fill="none" stroke="${one.colour}" stroke-width="${(r * 0.6).toFixed(2)}"`
                    : `r="${r.toFixed(2)}" fill="${one.colour}"`;

                g += `<circle class="ring-bead"${one.at !== undefined ? ` data-at="${one.at}"` : ''} cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" ${look} />`;
            }
            body += `<g class="ring-layer" data-from="${layer.from}">${g}</g>`;

            if (named) {
                const size = across + 0.15 * bead;
                // (one too large for its corner to stop short of the layer inside moves out, as far as the layer
                // outside lets it: the tip of a rounded corner stands back from the corner by 3/4 of its rounding)
                const room = pitch - 1.15 * bead;
                const tip = (1 - 0.75 * MEDAL_ROUND) * MEDAL_CORNER * size + rim / 2;
                const base = MEDAL_CORNER * size / 2 + rim / 2;
                const out = Math.max(0, Math.min(tip - room, room - base));
                const [x, y] = turnAt(greens / layer.length % 1, radius + out);
                medals.push({ x, y, r: size, medal: medalFor(reds, layer.length), at: layer.from + layer.length - 1 });
            }
        });

        // (its middle kept, for it to swell and turn about: see playRing and circleMedals)
        const dots = medals.map(d => {
            const toward = Math.atan2(20 - d.y, 25 - d.x);
            const corners = [0, 1, 2].map(k => {
                const a = toward + k * 2 * Math.PI / 3;
                return [d.x + MEDAL_CORNER * d.r * Math.cos(a), d.y + MEDAL_CORNER * d.r * Math.sin(a)];
            });
            const point = ([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`;
            const cutFrom = (from, to) => point([from[0] + (to[0] - from[0]) * MEDAL_ROUND, from[1] + (to[1] - from[1]) * MEDAL_ROUND]);
            // (each corner cut back along both its sides, and a curve round it from one cut to the other)
            let shape = `M${cutFrom(corners[0], corners[1])}`;
            for (let k = 1; k <= 3; k++) {
                const here = corners[k % 3];
                shape += `L${cutFrom(here, corners[k - 1])}Q${point(here)} ${cutFrom(here, corners[(k + 1) % 3])}`;
            }
            return `<path class="ring-medal" data-medal="${d.medal}" data-at="${d.at}" data-x="${d.x.toFixed(2)}" data-y="${d.y.toFixed(2)}" data-r="${d.r.toFixed(2)}" d="${shape}Z" fill="${MEDAL[d.medal]}" stroke="#fff" stroke-width="${rim.toFixed(2)}" style="transform-origin: ${d.x.toFixed(2)}px ${d.y.toFixed(2)}px;" />`;
        }).join('');

        // Round the ring, a band in five parts tells where the green has to meet the red for each reward: from the top
        // round to the right, silver to perfect. Seen while the pointer is over the ring, or for a moment after a press on
        // it (the mockup's 12.6.1.4, 2.0 thick and 2.0 off the dots); and each part of it on its own, as the rewards of
        // its colour circle (the mockup, 31 December 2026 -- see circleMedals)
        const radius = R0 + reach + 2 + 1;
        const parts = (cls) => MEDALS.map((m, i) => `<path${cls ? ` class="${cls}" data-medal="${m}" pathLength="1"` : ''} d="${arc(i / 5 + 0.006, (i + 1) / 5 - 0.006, radius)}" fill="none" stroke="${MEDAL[m]}" stroke-width="2" />`).join('');

        return { svg: `${body}${dots}<g class="ring-band">${parts('')}</g><g class="ring-sectors">${parts('ring-sector')}</g>`, hole, reach, dot: bead };
    }

    /*
     * The card, as markup. Until the calendar and the ring are both in, it is
     * the goals of the first day (goalsHtml): the rocket at the left, where the
     * calendar comes, or the calendar once it has. After, the calendar and its
     * three figures at the left, and at the right the ring, the heading and the
     * counts, and under them the bank, once it has a word. `only` draws the
     * calendar column alone and blank but for today, for the window it is
     * given in (see openReveal).
     */
    // `measure`: the card as it is once it holds the calendar and the bank, drawn only to be measured (the strip of the
    // onboarding is that tall from the start) and never mounted
    function html(look, only, measure) {
        const c = COLOURS[look.dark ? 'dark' : 'light'];
        const s = read();
        const blank = !!only;
        const shown = measure ? {} : { s: s, c: c, look: look };

        if (!measure) drawn = shown;

        const calendarIn = s.calendarAt !== null;

        /*
         * A day gone by, pressed in the calendar (the owner, 1 January 2027):
         * the ring shows it as it stood at the end of that day -- its answers,
         * its rounds and rewards, the last layer closed with empty places --
         * and the words beside it say which day it was, and how many answers it
         * had, or, with none, that it was a day off. Today's cards to repeat are
         * not in it, nor anything to take. From the first day with answers to
         * yesterday; the day pressed again, or today, brings today back.
         */
        const past = !only && !measure && calendarIn && viewing !== null && viewing >= s.first && viewing < s.today ? viewing : null;
        shown.past = past;
        const day = past !== null ? past : s.today;
        const list = s.answers(day);
        const medal = s.medal(day);

        // The card in the middle jumps while something waits: the calendar, before it is taken, once a round is full; a
        // word to take, after
        const waitsCalendar = !calendarIn && s.firstRing;
        const waitsWord = calendarIn && past === null && s.bank.pending > 0 && s.bank.offer.length > 0;
        const waits = waitsCalendar || waitsWord;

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

        // The card in the middle of the ring: in the colour of the day once it has one, gold before, grey on a day gone
        // by with no round closed. A question mark on it while there is something under it to take, and nothing else
        // (the owner, 2 January 2027: the tick of a day with its round and the dash of a day gone by without one were
        // too small in a ring of many layers to be seen; a card before a round had the question mark till then, with
        // nothing under it)
        const ring = ringSvg(list, c, past !== null ? 0 : s.toRepeat);
        const spent = past !== null && !medal;
        const colour = medal ? MEDAL[medal] : spent ? c.unlit : FACE.gold;
        const ink = medal ? inkOn(medal) : spent ? look.body : '#3a2800';
        const mark = waits ? '?' : '';
        const middle = `<button type="button" class="${waits ? 'cal-bonus' : 'cal-bonus-try'} bubble-uneven"${waits ? ` aria-label="${esc(tr(waitsCalendar ? 'calGiftCalendar' : 'bankPick'))}"` : ' tabindex="-1" aria-hidden="true"'} style="--bubble: ${colour}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: ${ink}; cursor: pointer; transform-origin: 50% 100%;${waits ? ' animation: cal-jump 1.3s ease-in-out infinite;' : ''}">${mark}</button>`;
        /*
         * And its size, at the ring's own measure (the owner, 2 January 2027):
         * while it holds nothing, a share of the pitch (CARD_SHARE, the
         * half-diagonal of its 25 by 19), with room round it inside the first
         * layer -- a layer more, and it is smaller with the dots, down to a dot
         * or two -- and while it holds something to take, at a size to be
         * pressed (TAKE_CARD), over the inner dots, the layers staying as they
         * are. Until then the layers kept a hole for it at the size it had.
         */
        const held = (w) => {
            const rest = ring.hole * (w / 50) / Math.hypot(12.5, 9.5);
            return waits ? Math.max(rest, TAKE_CARD) : rest;
        };
        const ringBox = (w, h) => `<span data-flip="ring" class="cal-ring" style="flex: none; position: relative; width: ${w}px; height: ${h}px; display: grid; place-items: center;">
                <svg width="${w}" height="${h}" viewBox="0 0 50 40" style="position: absolute; inset: 0; overflow: visible;">${ring.svg}</svg>
                <span class="ring-hold" style="position: relative; z-index: 1; display: inline-block; transform: scale(${held(w).toFixed(3)});">${middle}</span>
            </span>`;

        /*
         * The words beside the ring (the mockup's 21.4 and 21.6, the owner, 31
         * December 2026 -- 1 January 2027): before any answer today, how many
         * cards are to be repeated now, as many as the ring has grey dots, and
         * from the first answer, how many answers the day has, the number in the
         * colour of the day's reward (pressed, its rewards circle -- see
         * circleMedals). Under them the counters, on one plate, a press on which
         * tells what the dots mean. The name of the day went from here the same
         * day; it was the heading until then. Until the evening of 1 January
         * the answers had the cards still waiting after them, "14 / 3", and the
         * cards were the begun ones whose time had come or, with none, the ones
         * not begun.
         */
        const waiting = s.toRepeat;
        const starred = (text, style, attrs) => {
            const [before, number, after] = (text + '**').split('*');
            return `${esc(before)}<span${attrs} style="${style}">${esc(number)}</span>${esc(after)}`;
        };
        const line = (text, size, colour) => `<span style="display: block; font-size: ${size}px;${colour ? ` color: ${colour};` : ''}">${text}</span>`;

        // (a day gone by is named by its date, in the language of the screen: "Tue, 30 December")
        const dateLine = () => {
            const text = new Intl.DateTimeFormat(tr.now, { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dateOf(day));
            return text.charAt(0).toLocaleUpperCase(tr.now) + text.slice(1);
        };
        const soFar = past !== null && !list.length
            ? `<p data-flip="head" class="cal-so-far" style="margin: 0; font-weight: 800; line-height: 1.2; white-space: nowrap; color: ${look.heading};">${line(esc(dateLine()), 15, look.body)}${line(esc(tr('ringDayOff')), 17)}<span style="display: block; margin-top: 1px; font-size: 11.5px; line-height: 1.25; white-space: normal; text-wrap: balance; color: ${look.body};">${esc(tr('ringDayOffNote'))}</span></p>`
            : list.length
            ? `<p data-flip="head" class="cal-so-far" style="margin: 0; font-weight: 800; line-height: 1.2; white-space: nowrap; color: ${look.heading};">${line(esc(past !== null ? dateLine() : tr('ringSoFar')), 15, look.body)}${line(starred(tr('ringDone', { n: list.length }), `color: ${medal ? MEDAL[medal] : FACE.done};${medal ? ' cursor: pointer;' : ''}`, `${medal ? ` class="cal-reward-word" data-medal="${medal}"` : ''} data-count="${list.length}"`), list.length > 99 ? 17 : 19)}</p>`
            : waiting ? `<p data-flip="head" class="cal-so-far" style="margin: 0; font-weight: 800; line-height: 1.15; white-space: nowrap; color: ${look.heading};">${line(esc(tr('ringToday')), 14, look.body)}${line(starred(tr('ringCards', { n: waiting }), `color: ${FACE.done};`, ''), 19)}${line(esc(tr('ringCardsEnd', { n: waiting })), 12.5, look.body)}</p>` : '';
        const count = (text, colour) => (text ? `<span style="display: inline-block; padding: 3px 0; font-size: 11.5px; font-weight: 800; line-height: 1.1; color: ${colour};">${text}</span>` : '');
        const legendRow = (hollow, colour, key) => `<span style="display: flex; align-items: center; gap: 7px;"><svg viewBox="0 0 10 10" width="9" height="9" style="flex: none;" aria-hidden="true">${hollow ? `<circle cx="5" cy="5" r="3.5" fill="none" stroke="${colour}" stroke-width="3" />` : `<circle cx="5" cy="5" r="5" fill="${colour}" />`}</svg>${esc(tr(key))}</span>`;
        const legend = `<span class="cal-tally-hint" hidden style="position: absolute; right: 0; bottom: calc(100% + 7px); z-index: 7; padding: 7px 10px; ${hintLook(look.dark, look.heading)} line-height: 1.5; text-align: left; white-space: nowrap;">${legendRow(false, c.mint, 'tallyRightOnTime')}${legendRow(true, c.mint, 'tallyRightEarly')}${legendRow(false, c.coral, 'tallyWrongOnTime')}${legendRow(true, c.coral, 'tallyWrongEarly')}</span>`;
        const plate = list.length ? `<span data-flip="tally" class="cal-tally" style="position: relative; cursor: pointer; align-self: flex-start; display: inline-flex; gap: 6px; padding: 0 9px; border-radius: 999px; background: ${c.slot}; white-space: nowrap;">${count(counts(list.filter(a => a.ok), c.mint), c.mint)}${count(counts(list.filter(a => !a.ok), c.coral), c.coral)}${legend}</span>` : '';

        /*
         * Before the calendar is taken the card is the day alone (the owner, 1
         * January 2027, in the evening: the ring is on the card from the start,
         * and the first round closed gives the calendar, as it did until that
         * morning): the ring, large, at the left, and at the right the words
         * beside it and the counters. For a day it was the goals of the first
         * day instead -- to find a game, to get the calendar, to find the
         * tracker -- the calendar and the ring signs to be caught among the
         * words.
         */
        if (!calendarIn && !only && !measure) {
            return `<div class="cal-day-alone" style="width: 100%; display: flex; gap: 18px; align-items: center; padding-right: 3.6px;">
                ${ringBox(94, 75)}
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px;">
                    ${soFar}
                    ${plate}
                </div>
            </div>`;
        }

        // The first page starts four weeks before the week of the first
        // answer, so that a new player opens on today with a little of the
        // month before it. Pages are counted from there, and stay where they
        // are: they are what a picture drawn in the calendar would be drawn on.
        // The last page reaches the gift, however far ahead it is.
        const anchor = weekOf(s.first) - BEHIND * 7;
        const todayRow = (weekOf(s.today) - anchor) / 7;
        const giftRow = !blank && s.gift ? (weekOf(Math.max(s.gift.day, s.today)) - anchor) / 7 : 0;
        const rows = Math.ceil((Math.max(todayRow + AHEAD, giftRow) + 1) / PAGE) * PAGE;
        const open = Math.max(0, Math.min(rows - PAGE, todayRow - BEHIND));

        shown.open = open;
        shown.anchor = anchor;

        // A day is the colour of what it earned, frozen in ice, or nothing (the mockup: nothing but the rewards' colours
        // is ever in the calendar, a day missed has none)
        const cells = [];
        const gift = !blank ? s.gift : null;
        const giftColour = FACE.gold;

        for (let i = 0; i < rows * 7; i++) {
            const day = anchor + i;
            const snap = i % 7 ? '' : 'scroll-snap-align: start; ';
            const edge = day === s.today ? ` box-sizing: border-box; border: 1.5px solid ${look.heading};` : '';

            // A day gone by is pressed for its ring, and today brings today's back; the one looked at is ringed in gold
            const pressed = !blank && calendarIn && day >= s.first && day <= s.today;
            const picked = day === past ? ` box-shadow: 0 0 0 ${PICK_RING}px ${FACE.gold};` : '';

            // The gift, small, on its day ahead: the sign of the game it is, or a parcel for a generation. A gift to take
            // is drawn over the days instead, large -- see the button below
            if (gift && !s.ready && day === gift.day) {
                cells.push(`<span class="cal-gift-soon" style="${snap}display: grid; place-items: center; border-radius: 2.5px; font-size: 10px; line-height: 1; cursor: pointer;"><span style="display: inline-block;">${giftFace()}</span></span>`);
                continue;
            }

            // And a dot on each day between today and the gift's, in the gift's colour: the way to it
            const path = gift && day > s.today && day < gift.day ? `<span class="cal-path-dot" style="grid-area: 1 / 1; width: 3.6px; height: 3.6px; border-radius: 50%; background: ${giftColour};"></span>` : '';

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

            cells.push(`<span${day === s.today ? ` class="${blank ? 'cal-today ' : ''}cal-now"` : ''}${pressed ? ` data-day="${day}"` : ''} style="${snap}border-radius: 2.5px; display: grid; place-items: center; font-size: 7.5px; font-weight: 700; line-height: 1; color: ${ink}; background: ${fill};${edge}${picked}${pressed && day !== s.today ? ' cursor: pointer;' : ''}">${flake}${path}<span class="cal-date" style="grid-area: 1 / 1;">${dateOf(day).getUTCDate()}</span></span>`);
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
        const giftLabel = giftOn && gift.kind === 'game' ? tr('calGiftGame') : tr('calGift');
        /*
         * The scroller clips at its padding box, and the gold ring round the
         * day looked at is drawn outside the day: it was cut at the right on the
         * last day of the week, and at the top or the bottom in the first or
         * the last week in sight (the owner, 2 January 2027). So the scroller
         * has room for it, taken back by its margins, and nothing moves: the
         * ring's width at the right, and above and below a gap between weeks,
         * the weeks stopping a gap lower (scroll-padding). A gap and not the
         * ring's width: the gap is 2 pixels of the screen, a little less than 2
         * of the zoomed app's, and the rest showed an edge of the week beyond.
         * The box round it is a flow-root to keep the margins in: the arrows and
         * the gift stand in it, where they stood.
         *
         * What the room above and below shows, besides, is the gap under a week
         * scrolled away and over one to come: the months' names went on into it
         * past the arrows, in bits, so the column of the names is cut off there
         * (clip-path, the column 10 pixels wide); and the ring of a day in such
         * a week lay in it, a gold line over the calendar, so the ring is off
         * while its day is out of the box (see mountDays).
         */
        const calColumn = `<div data-flip="cal" style="flex: none; position: relative; left: -3.6px;">
                <div style="position: relative; display: flow-root;">
                    <div class="cal-scroll" style="height: calc(var(--pitch, 13px) * ${PAGE} - var(--gap, 2px)); padding: var(--gap, 2px) ${PICK_RING}px var(--gap, 2px) 0; margin: calc(-1 * var(--gap, 2px)) -${PICK_RING}px calc(-1 * var(--gap, 2px)) 0; scroll-padding-block: var(--gap, 2px); clip-path: polygon(10px 0, 100% 0, 100% 100%, 10px 100%, 10px calc(100% - var(--gap, 2px)), 0 calc(100% - var(--gap, 2px)), 0 var(--gap, 2px), 10px var(--gap, 2px)); overflow-y: scroll; overscroll-behavior: contain; scroll-snap-type: y mandatory;">
                        <div style="position: relative; display: flex; gap: 3px;">
                            <div style="position: relative; width: 10px;">${labels}</div>
                            <div class="cal-grid" style="display: grid; grid-template-columns: repeat(7, 12px); grid-auto-rows: var(--week, ${WEEK}px); gap: var(--gap, ${GAP}px) 2px; align-content: start;">${cells.join('')}</div>
                        </div>
                    </div>
                    ${blank ? '' : arrow(true, 'left') + arrow(false, 'left')}
                    ${gift && !s.ready ? `<div class="cal-gift-hint" hidden style="position: absolute; left: 0; z-index: 7; width: max-content; max-width: 190px; padding: 6px 9px; ${hintLook(look.dark, look.heading)} line-height: 1.3; text-wrap: balance;">${esc(giftSoonWords(s, gift))}</div>` : ''}
                    ${giftOn ? `<button type="button" class="cal-gift" data-day="${s.today}" data-kind="${gift.kind}" aria-label="${esc(giftLabel)}" style="position: absolute; left: 0; top: 0; z-index: 4; visibility: hidden; translate: -50% -100%; padding: 0; border: none; background: none; font-size: 26px; line-height: 1; cursor: pointer; transform-origin: 50% 100%; animation: cal-jump 1.3s ease-in-out infinite; filter: ${OUTLINE_OF(look.heading)} drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));">${giftFace()}</button>` : ''}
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
        // word: the first one taken stands in the card alone, and the bank
        // comes round it (revealBank; the owner, 2 January 2027 -- until then
        // it stood empty while a word waited to be taken).
        const b = s.bank;
        const bankOn = b.words.length > 0 || !!measure;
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
                <div class="cal-bank-hint" hidden style="position: absolute; right: -6px; top: calc(100% + 9px); z-index: 6; max-width: 210px; padding: 6px 9px; ${hintLook(look.dark, look.heading)} line-height: 1.3;">${esc(tr('bankNeed', { n: Math.max(1, BANK - b.ready) }))}</div>
            </div>` : '';

        return `<div style="display: flex; gap: 12px; align-items: stretch; padding-right: 3.6px; width: 100%; min-width: 0; box-sizing: border-box;">
                ${calColumn}
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; margin-left: -3.6px;${bankOn ? '' : ' justify-content: center;'}">
                    <div class="cal-day-row" style="display: flex; align-items: center; gap: 13px; height: 64px;">
                        ${ringBox(62, 50)}
                        <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px;">
                            ${soFar}
                            ${plate}
                        </div>
                    </div>
                    ${bank}
                </div>
            </div>`;
    }

    /*
     * What a gift looks like: a parcel, whatever is in it -- a game's sign comes
     * out of it only as it is opened, so that which game is next is not known
     * (the owner, 1 January 2027). Drawn (the owner, 2 January 2027; the emoji
     * until then, which every system drew in a way of its own): a box in the
     * gold of the way to it, under a lid a shade lighter and a little wider, a
     * ribbon down them and a bow of two loops on top in a bright red (GIFT_RED;
     * the app's coral at first, which the owner found too pale the same day).
     * An em square, as the emoji was, so that the type round it says how large
     * it is; and as large in its square as the emoji stood in its own.
     */
    const GIFT_RED = '#e8202c';
    const GIFT_KNOT = '#b3121c';
    const GIFT_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" style="display: block; width: 1em; height: 1em; overflow: visible;">
            <path d="M12 7.9C9.5 2.6 4.3 2.3 4.9 5.8 5.3 8 9 8.3 12 7.9zM12 7.9c2.5-5.3 7.7-5.6 7.1-2.1-.4 2.2-4.1 2.5-7.1 2.1z" fill="${GIFT_RED}" />
            <rect x="3" y="12.2" width="18" height="10" rx="1.5" fill="${FACE.gold}" />
            <rect x="1.6" y="7.6" width="20.8" height="5" rx="1.4" fill="${MEDAL.gold}" />
            <path d="M10.3 7.6h3.4v14.6h-3.4z" fill="${GIFT_RED}" />
            <rect x="10.4" y="6.3" width="3.2" height="2.9" rx="1.2" fill="${GIFT_KNOT}" />
        </svg>`;
    const giftFace = () => GIFT_SVG;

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
        const hint = hints(box, box.parentElement);

        // The ring of the day looked at, on while any of the day is in the box, the room over and under the weeks
        // included, and off while none is: out of sight by a week, its lower or upper edge lay in that room -- see html
        const picked = drawn.past !== null && drawn.past !== undefined ? cells[drawn.past - drawn.anchor] : null;
        const ring = picked ? picked.style.boxShadow : '';
        const update = () => {
            hint();
            if (!picked) return;

            const at = picked.getBoundingClientRect();
            const view = box.getBoundingClientRect();
            picked.style.boxShadow = at.bottom > view.top + 0.5 && at.top < view.bottom - 0.5 ? ring : 'none';
        };
        let last = -1;

        const jump = (row) => {
            box.scrollTop = cells[Math.max(0, Math.min(rows - PAGE, row)) * 7].offsetTop;
            last = box.scrollTop;
            update();
        };
        const standing = () => Math.round(box.scrollTop / (week + gap));

        jump(stood !== null ? stood : drawn.open);

        // The gift to take, over today: its foot on the day's foot, kept there
        // as the weeks scroll, and gone while its day is out of sight. It comes
        // in after the dots on the way to it, once a page's life (growPath).
        const gift = box.parentElement.querySelector('.cal-gift');

        if (gift) {
            const cell = cells[Number(gift.dataset.day) - drawn.anchor];
            const place = () => {
                if (!cell || gift.dataset.taken) return;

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
                if (gift.dataset.kind === 'game') takeGame(gift);
                else collectGift(gift);
            });
        }

        // A day gone by, pressed: its ring on the card, or today's again -- see html
        box.querySelector('.cal-grid').addEventListener('click', (event) => {
            const cell = event.target.closest('[data-day]');
            if (!cell) return;

            event.stopPropagation();
            const day = Number(cell.dataset.day);
            const next = day === drawn.s.today || day === viewing ? null : day;
            if (next === viewing) return;

            viewing = next;
            redrawDay(root);
        });

        /*
         * The gift of a day to come, pressed: a wave runs from today along the
         * dots to it, and a hint says what it takes -- so many days without a
         * break, the days until its day (the owner, 2 January 2027) -- over
         * the gift's row or under it, whichever leaves it more of the calendar.
         * A press that puts the hint away runs no wave.
         */
        const soon = box.querySelector('.cal-gift-soon');
        const soonHint = box.parentElement.querySelector('.cal-gift-hint');
        if (soon) soon.addEventListener('click', (event) => {
            event.stopPropagation();
            if (!soonHint) return wavePath(box);
            if (!showHint(soonHint, soon, 4000)) return;
            placeHint(soonHint, soon, box);
            wavePath(box);
        });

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
     *
     * A card drawn again in its place -- a day of the calendar pressed, the catalog drawn anew -- brings the bank back
     * where it stood, at once, over the same words (bankKept): it ran to its end again at every one of them, every
     * press on the calendar scrolling it (the owner, 2 January 2027). A word come or gone, and it runs to its end, as
     * when the page opens. What it is scrolled to by the run is not where it was left: the end is.
     */
    let bankKept = null;

    function mountBank(bank) {
        const hint = bank.parentElement.querySelector('.cal-bank-hint');

        const words = bank.querySelectorAll('.cal-word');
        const lastWord = words[words.length - 1];
        const sig = [...words].map(w => w.dataset.word || w.textContent).join('\n');
        const again = !!bankKept && bankKept.sig === sig;
        let running = false;

        bank.addEventListener('scroll', () => {
            if (!running) bankKept = { sig, left: bank.scrollLeft };
        }, { passive: true });

        if (again) bank.scrollLeft = bankKept.left;
        requestAnimationFrame(() => {
            if (!bank.isConnected) return;

            // (and once more laid out, where it was not yet when mounted)
            if (again) {
                bank.scrollLeft = bankKept.left;
                return;
            }

            const edge = lastWord ? lastWord.nextElementSibling || lastWord : null;
            const goal = edge ? Math.max(0, edge.offsetLeft + edge.offsetWidth - bank.clientWidth) : 0;
            bankKept = { sig, left: goal };
            if (MOTION && typeof bank.scrollTo === 'function') {
                running = true;
                setTimeout(() => { running = false; }, 900);
                bank.scrollTo({ left: goal, behavior: 'smooth' });
            } else {
                bank.scrollLeft = goal;
            }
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
                showHint(hint, event.target.closest('.cal-bank-add'), 2600);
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
     * The gift of a game taken (the owner, 1 January 2027): its sign is out,
     * and jumps out of the calendar into its set, the page scrolled to it
     * (hunt.fromCalendar). The calendar is drawn again once it is there, with
     * the next gift, if there is one, and its dots.
     */
    const OPEN_SHOW = 900;

    function takeGame(button) {
        const gift = drawn && drawn.s.gift;
        if (!gift || gift.kind !== 'game' || button.dataset.taken) return;

        button.dataset.taken = '1';
        button.style.animation = 'none';

        // The parcel bursts where it stands, and the sign of the game rises out of it, larger, a moment to be seen -- then
        // it is off into its set
        const scale = appScale();
        const r = button.getBoundingClientRect();
        const x = (r.left + r.width / 2) / scale;
        const y = (r.top + r.height / 2) / scale;
        const layer = document.createElement('span');
        layer.style.cssText = 'position: fixed; inset: 0; z-index: 85; pointer-events: none;';
        document.body.append(layer);
        bitsAt(layer, x, y, [FACE.gold, ACCENT, FACE.done, '#ffffff', gift.look.colour]);

        const sign = document.createElement('span');
        sign.style.cssText = `position: absolute; left: ${x - 12}px; top: ${y - 12}px; width: 24px; height: 24px; filter: ${OUTLINE_OF(drawn.look.heading)} drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));`;
        sign.innerHTML = hunt.sign(gift.look, 24);
        layer.append(sign);

        button.animate([{ scale: 1, opacity: 1 }, { scale: 1.9, opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
        sfx.pop(0, 0.3, 0.1);
        if (MOTION) sign.animate([
            { transform: 'translateY(6px) scale(0.2)', opacity: 0 },
            { transform: 'translateY(-16px) scale(1.45)', opacity: 1, offset: 0.6 },
            { transform: 'translateY(-12px) scale(1.2)', opacity: 1 }
        ], { duration: 520, easing: 'ease-out', fill: 'forwards' });
        sfx.note(120, 660, 1320, 0.35, 0.06, 'sine');

        setTimeout(() => {
            const sent = hunt.fromCalendar(gift.set, sign);
            layer.remove();
            button.style.visibility = 'hidden';
            if (sent) setTimeout(() => { if (!document.querySelector('.word-card-overlay, .achieve-veil')) redraw(); }, 2400);
        }, MOTION ? OPEN_SHOW : 0);
    }

    // Bits of the app's colours out of a point, flying apart and going: a gift bursting. In `host`, over the page
    function bitsAt(host, x, y, colours) {
        if (!MOTION) return;

        for (let i = 0; i < 18; i++) {
            const bit = document.createElement('span');
            const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.35;
            const reach = 30 + Math.random() * 40;
            const size = 4 + Math.random() * 4;

            bit.style.cssText = `position: absolute; left: ${x - size / 2}px; top: ${y - size / 2}px; width: ${size}px; height: ${size}px; border-radius: ${i % 3 ? '50%' : '1.5px'}; background: ${colours[i % colours.length]}; pointer-events: none;`;
            host.append(bit);
            bit.animate([
                { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
                { transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach}px) rotate(${Math.random() * 360}deg)`, opacity: 0 }
            ], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' });
        }
    }

    /*
     * A wave from today to the gift (the owner, 1 January 2027): today's cell
     * swells, then each dot on the way in turn, a note rising with each, and
     * the gift hops at the end -- how far off it is, shown rather than counted.
     */
    const WAVE_STEP = 90;

    function wavePath(box) {
        const today = box.querySelector('.cal-now');
        const dots = [...box.querySelectorAll('.cal-path-dot')];
        const gift = box.querySelector('.cal-gift-soon > span');
        const swell = (el, delay, by) => el.animate([{ transform: 'scale(1)' }, { transform: `scale(${by})`, offset: 0.4 }, { transform: 'scale(1)' }], { duration: 320, delay, easing: 'ease-out' });

        if (!MOTION) return;
        if (today) swell(today, 0, 1.18);
        dots.forEach((dot, i) => {
            swell(dot, WAVE_STEP * (i + 1), 2);
            sfx.bubble(4 + i * 2, WAVE_STEP * (i + 1), true);
        });
        if (gift) {
            const at = WAVE_STEP * (dots.length + 1);
            gift.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-5px) scale(1.35)', offset: 0.45 }, { transform: 'translateY(0) scale(1)' }], { duration: 420, delay: at, easing: 'ease-out' });
            sfx.note(at, 990, 1320, 0.3, 0.05, 'sine');
        }
    }

    /*
     * The gift of a generation taken. Written down at the first press -- into
     * the journal, with the day it was taken on, which keeps that day -- so a
     * page closed in the middle of what follows has lost nothing.
     *
     * It bursts where it stood, into bits of the app's colours, and what it
     * held comes out of it to the middle of the screen: the spark of a
     * generation and +1. A press anywhere then and that shrinks away to the
     * New set button, where generations are spent, which gives a little jump
     * to take it. Over the whole page and inside the body's zoom, as the window
     * of words is -- see openPick. Until 1 January 2027 a gift could be a
     * freeze too, which went to the freezes in the header.
     */
    async function collectGift(gift) {
        if (gift.dataset.taken || document.querySelector('.cal-prize-veil')) return;

        gift.dataset.taken = '1';

        const day = Number(gift.dataset.day);
        await store.takeGift(day);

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

        bitsAt(veil, x, y, [FACE.gold, ACCENT, FACE.done, '#ffffff', '#b79cf0']);

        gift.style.animation = 'none';
        gift.animate([{ scale: 1, opacity: 1 }, { scale: 1.9, opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });

        const tone = FACE.gold;
        const prize = document.createElement('button');
        prize.type = 'button';
        prize.className = 'cal-prize';
        prize.setAttribute('aria-label', tr('calGift'));
        prize.innerHTML = `${SPARK(34, FACE.gold)}<span>+1</span>`;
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

            // Where it is kept: the New set button
            const button = document.querySelector('#add-set-btn');
            const at = prize.getBoundingClientRect();

            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 450, fill: 'forwards' });

            if (button && button.getBoundingClientRect().width) {
                const end = button.getBoundingClientRect();

                prize.animate([{ transform: 'none', opacity: 1 }, {
                    transform: `translate(${(end.left + end.width / 2 - at.left - at.width / 2) / scale}px, ${(end.top + end.height / 2 - at.top - at.height / 2) / scale}px) scale(0.12)`,
                    opacity: 0.7
                }], { duration: 560, easing: 'cubic-bezier(0.55, 0, 0.35, 1)', fill: 'forwards' });

                // By a timer rather than the animation's end, which a page out of sight never reaches
                await wait(560);
                veil.remove();
                changed();

                if (button.isConnected) button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
            } else {
                veil.remove();
                changed();
            }
        });
    }

    // The word's way into the bank, and the longer one to a place out of sight (the mockup's); the width of an empty place
    const TAKE_FLY = 560;
    const TAKE_FLY_FAR = 860;
    const PLACE_WIDE = 36;

    /*
     * The bank coming into the card with its first word, in two parts (the
     * catalog's mockup, its 9.3, the owner, 2 January 2027). First, as the word
     * sets off (growBank): the bank is drawn with the word in it, but its
     * frame, its places and Add are held back, and the day's ring, words and
     * counters, which stood in the middle of the column while there was no
     * bank, rise to its top from where they stood (`was`). Then, the word
     * landed in its place (revealBank): the frame grows round the word, out
     * from it, and the places and Add come after it one by one.
     */
    const bankParts = () => {
        const box = document.querySelector('.onb-card .cal-bank');
        if (!box) return null;

        return { frame: box.firstElementChild, places: [...box.querySelectorAll('.cal-place')], add: box.querySelector('.cal-bank-add') };
    };

    function growBank(was, scale) {
        const parts = bankParts();

        if (MOTION && parts) [parts.frame, ...parts.places, parts.add].forEach(el => { if (el) el.style.opacity = '0'; });

        document.querySelectorAll('.onb-card [data-flip]').forEach(el => {
            const old = was[el.dataset.flip];
            const now = el.getBoundingClientRect();
            if (!MOTION || !old || el.dataset.flip === 'cal' || !now.width) return;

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
        const shown = [parts.frame, ...parts.places, parts.add].filter(Boolean);

        shown.forEach(el => { el.style.opacity = ''; });
        if (!MOTION) return;

        // The frame out from the word, which stands at its left end
        parts.frame.style.transformOrigin = '0 50%';
        parts.frame.animate([{ opacity: 0, transform: 'scaleX(0.15)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: ease, fill: 'backwards' });

        // And the places after it, one by one, Add the last
        shown.slice(1).forEach((el, i) => {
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

        /*
         * One taken (the catalog's mockup, the owner, 2 January 2027): into the
         * bank, and flown there. The card is drawn again at once, with the word
         * in the bank but not shown, and the word pressed goes to where the bank
         * has put it: it is the same card, which shrinks to the card of the bank
         * on the way -- the translation folds away, the type gets smaller, the
         * colour turns into the bank's -- and takes the place of the hidden one
         * without a break. Where the place is is asked for on every frame: the
         * bank scrolls and the place grows while the word is on its way.
         *
         * Into a bank with words, the card of the new one is, until the word
         * lands, the empty place it takes -- a place's width and colour, the
         * word in it not shown -- and it stretches to the word's width as the
         * word comes, the places after it moving over with it. The bank stands
         * where it stood, and glides on to the place (mountBank), the word
         * taking longer when the place was out of sight. The first word of the
         * bank comes alone, and the bank comes round it when it has landed
         * (growBank, revealBank). Until then the word flew into the first empty
         * place in sight, and the card was drawn again after it.
         *
         * The sound of an achievement as the word is taken, and a soft pop as
         * it lands, the mockup's.
         */
        const take = async (word) => {
            if (done) return;
            done = true;

            const chosen = offer.find(w => w.original === word.dataset.word);
            const first = read().bank.words.length === 0;
            const bankNow = () => document.querySelector('.onb-card .bank-scroll') || document.querySelector('.bank-scroll');
            const chipNow = () => {
                const box = bankNow();
                const chips = box ? box.querySelectorAll('.cal-word') : [];
                return chips.length ? chips[chips.length - 1] : null;
            };

            // Where the card's pieces stood, for the bank to come in under them, and where the bank stood scrolled
            const was = {};
            if (first) document.querySelectorAll('.onb-card [data-flip]').forEach(el => { was[el.dataset.flip] = el.getBoundingClientRect(); });
            const old = bankNow();
            const keepLeft = old ? old.scrollLeft : 0;

            sfx.achieve();
            await takeWord(chosen);
            changed();

            const box = bankNow();
            if (box && !first) box.scrollLeft = keepLeft;
            if (first) growBank(was, scale);

            words.filter(w => w !== word).forEach(w => w.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.8)' }], { duration: 200, fill: 'forwards' }));
            panel.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none' }], { duration: 260, fill: 'forwards' });
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 420, fill: 'forwards' });

            const target = chipNow();
            if (!MOTION || !target) {
                finish();
                if (first) revealBank();
                return;
            }

            // Longer to a place out of sight, which the bank has to bring in first
            const inSight = (el) => {
                const at = el.getBoundingClientRect();
                const view = el.closest('.bank-scroll').getBoundingClientRect();
                return at.left >= view.left - 1 && at.right <= view.right + 1;
            };
            const fly = inSight(target) ? TAKE_FLY : TAKE_FLY_FAR;

            const from = word.getBoundingClientRect();
            const ghost = word.cloneNode(true);
            const [original, translation] = ghost.children;
            const folds = translation.offsetHeight;
            const startFont = parseFloat(getComputedStyle(word.firstElementChild).fontSize);
            const startPad = [6.8, 13];

            ghost.style.cssText += `; position: fixed; z-index: 70; margin: 0; box-sizing: border-box; overflow: hidden; justify-content: center; pointer-events: none; animation: none; left: ${from.left / scale}px; top: ${from.top / scale}px; width: ${from.width / scale}px; height: ${from.height / scale}px;`;
            translation.style.overflow = 'hidden';
            document.body.append(ghost);
            word.style.animation = 'none';
            word.style.visibility = 'hidden';

            // What the card in the bank had of its own, kept to be put back, and the colours the word turns into there
            const own = { bubble: target.style.getPropertyValue('--bubble'), seen: [...target.children].map(el => el.style.visibility) };
            const bubbleTo = own.bubble || c.word;
            const inkTo = getComputedStyle(target).color;
            const natural = target.getBoundingClientRect().width / scale;

            // The place it takes, standing in for it until it lands; the first word of the bank has none, and is only held back
            let grow = null;
            if (first) {
                target.style.visibility = 'hidden';
            } else {
                target.style.setProperty('--bubble', c.slot);
                target.style.overflow = 'hidden';
                [...target.children].forEach(el => { el.style.visibility = 'hidden'; });
                grow = target.animate([{ width: `${PLACE_WIDE}px` }, { width: `${natural}px` }], { duration: fly * 0.8, easing: 'cubic-bezier(0.3, 0.9, 0.4, 1)', fill: 'both' });
            }

            const t0 = performance.now();
            const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
            const mix = (a, b, p) => `color-mix(in srgb, ${a} ${(1 - p) * 100}%, ${b} ${p * 100}%)`;
            let last = from;

            await new Promise(resolve => {
                const frame = (now) => {
                    const t = Math.min(1, (now - t0) / fly);
                    const p = ease(t);

                    if (target.isConnected) {
                        const at = target.getBoundingClientRect();
                        const view = target.closest('.bank-scroll').getBoundingClientRect();

                        // While the place is out of the bank's window the word makes for the nearest point of it, and meets the place
                        // as the bank brings it in
                        last = { left: Math.min(Math.max(at.left, view.left), Math.max(view.left, view.right - at.width)), top: at.top, width: at.width, height: at.height };
                    }

                    ghost.style.left = `${(from.left + (last.left - from.left) * p) / scale}px`;
                    ghost.style.top = `${(from.top + (last.top - from.top) * p) / scale}px`;
                    ghost.style.width = `${(from.width + (last.width - from.width) * p) / scale}px`;
                    ghost.style.height = `${(from.height + (last.height - from.height) * p) / scale}px`;
                    ghost.style.padding = `${startPad[0] + (3 - startPad[0]) * p}px ${startPad[1] + (8 - startPad[1]) * p}px`;
                    ghost.style.gap = `${2.6 * (1 - p)}px`;
                    ghost.style.setProperty('--bubble', mix(stone.fill, bubbleTo, p));
                    original.style.fontSize = `${startFont + (11 - startFont) * p}px`;
                    original.style.color = mix(stone.ink, inkTo, p);
                    translation.style.maxHeight = `${folds * (1 - p)}px`;
                    translation.style.opacity = String(Math.max(0, 1 - p * 1.7));

                    if (t < 1) requestAnimationFrame(frame);
                    else resolve();
                };

                requestAnimationFrame(frame);
            });

            // Landed: the card of the bank is itself again, and the word that flew goes
            if (grow) grow.cancel();
            if (own.bubble) target.style.setProperty('--bubble', own.bubble);
            else target.style.removeProperty('--bubble');
            target.style.overflow = '';
            target.style.visibility = '';
            [...target.children].forEach((el, i) => { el.style.visibility = own.seen[i]; });
            ghost.remove();
            sfx.bubble(6);
            if (first) revealBank();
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

    /*
     * The calendar given (the mockup's option 9.3), once the first round of the
     * ring is full. The card in the ring opens into a plate over the page: a
     * line, the calendar, empty but for today, and a line under it, in a gold
     * frame. A press anywhere, and it is taken -- into the journal, at once --
     * and the calendar flies down into the card, which is drawn again with the
     * calendar in it, the ring and the words beside it going from where they
     * stood to where they stand now; the plate and its words fade where they
     * hang. Landed, the dots on the way to the next gift come in. Over the page
     * and inside the body's zoom, as the other windows of this card are. (For a
     * day, 1 January 2027, the calendar was a sign to be found among the words
     * and came out of it; the owner had it back in the ring that evening.)
     */
    const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    function openReveal(from) {
        if (document.querySelector('.cal-reveal-veil') || !drawn) return;
        handing = true;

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

        // Out of the card in the ring: the plate from where it is, small and not there yet, to the middle of the screen
        const first = from.getBoundingClientRect();
        const end = plate.getBoundingClientRect();

        if (MOTION) {
            veil.animate([{ backgroundColor: 'rgba(0, 0, 0, 0)' }, {}], { duration: 320 });
            plate.animate([
                { transform: `translate(${(first.left + first.width / 2 - end.left - end.width / 2) / scale}px, ${(first.top + first.height / 2 - end.top - end.height / 2) / scale}px) scale(${Math.max(0.1, first.width / end.width)})`, opacity: 0 },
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
            // card -- the ring, the words beside it, the counts -- comes from where it stood
            const card = document.querySelector('.onb-card');
            const cardCal = card && card.querySelector('[data-flip="cal"]');
            const duration = MOTION ? 620 : 0;
            const easing = 'cubic-bezier(0.3, 1.1, 0.4, 1)';

            if (card && duration) card.querySelectorAll('[data-flip]').forEach(el => {
                if (el.dataset.flip === 'cal') return;

                const old = was[el.dataset.flip];
                const now = el.getBoundingClientRect();
                if (!old || !now.width || !now.height) return;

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
                frame.animate([
                    { transform: 'none', opacity: 1 },
                    { transform: `translate(${(target.left - air.left) / scale}px, ${(target.top - air.top) / scale}px) scale(${target.width / air.width}, ${target.height / air.height})`, opacity: 0.6 }
                ], { duration, easing, fill: 'forwards' });

                // By a timer rather than the animation's end, which a page out of sight never reaches
                await wait(duration);
                cardCal.style.visibility = '';
                cardCal.animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 200 });
            }

            veil.remove();
            handing = false;
            if (card) growPath(card);
        };

        const onKey = (event) => {
            if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') land();
        };

        document.addEventListener('keydown', onKey);
        veil.addEventListener('click', land);
    }

    /*
     * The dots on the way to the gift come in one after another, and the gift
     * after them, a soft note each: once a page's life for each gift, the first
     * time the calendar shows it (the owner, 1 January 2027: at every load).
     */
    const PATH_STEP = 130;

    function growPath(root) {
        const s = drawn && drawn.s;
        if (!s || !s.gift || handing) return;

        const key = `${s.gift.kind}:${s.gift.day}:${s.gift.set ? s.gift.set.id : ''}:${s.gift.game || ''}`;
        if (grown.has(key)) return;
        grown.add(key);
        if (!MOTION) return;

        const dots = [...root.querySelectorAll('.cal-path-dot')];
        const gift = root.querySelector('.cal-gift-soon > span, .cal-gift');

        dots.forEach((dot, i) => {
            dot.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.6)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 360, delay: 250 + i * PATH_STEP, easing: 'ease-out', fill: 'backwards' });
            sfx.bubble(4 + i * 2, 250 + i * PATH_STEP, true);
        });
        if (gift) {
            gift.animate([{ scale: 0.3, opacity: 0 }, { scale: 1.3, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], { duration: 650, delay: 250 + dots.length * PATH_STEP, easing: 'ease-out', fill: 'backwards' });
            sfx.note(250 + dots.length * PATH_STEP, 990, 1320, 0.3, 0.05, 'sine');
        }
    }

    /*
     * Dots filled in one after another over their empty look (the owner, 1
     * January 2027: they came out of nothing, over bare places in the ring).
     * Each is drawn grey first -- a grey dot, as the card to repeat it stood
     * for, or a grey ring where it is an answer before its time, as the empty
     * place it took -- and takes its colour at its turn, swelling a little. By
     * timers, which a page out of sight still keeps.
     */
    function fillIn(dots, times) {
        const grey = drawn.c.unlit;

        dots.forEach(dot => {
            const side = dot.getAttribute('fill') === 'none' ? 'stroke' : 'fill';
            const colour = dot.getAttribute(side);
            dot.setAttribute(side, grey);

            setTimeout(() => {
                if (!dot.isConnected) return;
                dot.setAttribute(side, colour);
                dot.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
            }, times.get(dot));
        });
    }

    /*
     * The answers that came since the ring was last drawn, drawn in one by one
     * (see playRing). The first draw of a page has the last game's, if it was
     * a little while ago (lastGameOf), and nothing else new: the ring stands as
     * it is. `since`, where given, is the count to draw in from -- nought for the
     * ring just given, which gathers the whole day, its dots in three seconds at
     * most.
     */
    /*
     * The heap of dots a game just left hands over (page.gather, prepaint.js),
     * if it is the heap of the run the last answer of today came in, and not
     * taken yet. The ring then takes that run's answers of today away and draws
     * them in again from the heap, at every way back from the game however
     * long it took, and with nothing kept of what was shown (the owner, 2
     * January 2027); without one -- a page opened again -- the last game is
     * drawn in only if it ended a little while ago (lastGameOf).
     */
    function heapFor(list) {
        const heap = document.getElementById('ring-handoff');
        const last = list[list.length - 1];
        return heap && !heap.dataset.taken && last && last.run && heap.dataset.run === last.run ? heap : null;
    }

    function growRing(root, since) {
        const list = drawn.s.answers(drawn.s.today);
        const count = list.length;
        const key = `${drawn.s.today}`;
        const layers = [...root.querySelectorAll('[data-flip="ring"] .ring-layer')];
        const before = ringShown && ringShown.key === key ? ringShown : null;
        const heap = !ringShown && since === undefined ? heapFor(list) : null;
        const ofHeap = heap ? list.filter(answer => answer.run === list[list.length - 1].run).length : 0;
        const was = since !== undefined ? since : before ? before.count : ringShown ? count : count - (heap ? ofHeap : lastGameOf(list));
        const wasLayers = since !== undefined ? 1
            : before ? before.layers
            : was < count ? layers.filter(layer => +layer.dataset.from <= was).length : layers.length;

        // (a heap that is not this ring's goes, fading)
        if (!heap && !ringShown && since === undefined) dropHeap(document.getElementById('ring-handoff'));

        ringShown = { key, count, layers: layers.length };

        return playRing(root, was, wasLayers, heap);
    }

    /*
     * A heap handed over by a game: its dots fly into the ring as the answers
     * they stand for, each coming to its place as the place takes its colour,
     * at the place's size and in its colour (the owner, 2 January 2027). One
     * that no ring takes -- another game's, or a ring out of sight -- fades.
     */
    const HEAP_FLY = 420;

    function dropHeap(heap) {
        if (!heap || heap.dataset.taken) return null;

        heap.dataset.taken = '1';
        heap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
        setTimeout(() => heap.remove(), 320);
        return null;
    }

    function flyInto(el, bead, colour) {
        const svg = bead.ownerSVGElement;
        if (!el.isConnected || !svg || !bead.isConnected) return el.remove();

        // The place as the screen has it: the circle, and a ring's line round it where it is a ring
        const view = svg.getBoundingClientRect();
        const k = view.width / 50;
        const hollow = bead.getAttribute('fill') === 'none';
        const r = (+bead.getAttribute('r') + (hollow ? +bead.getAttribute('stroke-width') / 2 : 0)) * k;
        const x = view.left + +bead.getAttribute('cx') * k;
        const y = view.top + +bead.getAttribute('cy') * k;
        const from = el.getBoundingClientRect();

        el.animate([
            { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` },
            { left: `${x - r}px`, top: `${y - r}px`, width: `${2 * r}px`, height: `${2 * r}px`, ...(hollow ? { borderColor: colour, borderWidth: `${0.6 * r}px` } : { backgroundColor: colour }) }
        ], { duration: HEAP_FLY, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'forwards' });
        setTimeout(() => el.remove(), HEAP_FLY);
    }

    /*
     * The ring drawn in from where it stood: the answers from `was` on, and
     * the layers from `wasLayers` on, which were not there. Inside out, a
     * layer at a time (the owner, 2 January 2027: the new layers came in
     * while the dots of the old ones were filling, and every reward came out
     * after them all): a layer's new answers fill in one after another, its
     * reward comes out as it closes, and only then does the layer round it
     * come in, if it was not there, to fill in its turn. The layers that were
     * there, on the page's first drawing, are the ones the last game began in
     * and inside it; the ones it went on into come in. The same for a day gone
     * by, pressed in the calendar, from nought (fillRing).
     */
    const LAYER_IN = 300;
    const MEDAL_OUT = 380;

    function playRing(root, was, wasLayers, heap) {
        const box = root.querySelector('[data-flip="ring"]');
        if (!MOTION || !box) return dropHeap(heap) || 0;

        const layers = [...box.querySelectorAll('.ring-layer')];
        const fresh = [...box.querySelectorAll('.ring-bead[data-at]')].filter(p => +p.dataset.at >= was).sort((a, b) => a.dataset.at - b.dataset.at);
        const step = Math.min(70, 2800 / Math.max(1, fresh.length));
        const medals = [...box.querySelectorAll('.ring-medal')].filter(dot => +dot.dataset.at >= was);

        // A heap of the game's dots, one to each new answer, flies in where the ring is in sight; the first of them has
        // its way to go before its place takes its colour
        const seen = box.getBoundingClientRect();
        const flying = heap && fresh.length && heap.children.length >= fresh.length && seen.bottom > 0 && seen.top < innerHeight ? [...heap.children].slice(-fresh.length) : null;
        if (flying) {
            heap.dataset.taken = '1';
            // (the dots of a run over midnight that were yesterday's have no place in today's ring)
            [...heap.children].slice(0, heap.children.length - fresh.length).forEach(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }));
        } else {
            dropHeap(heap);
        }

        // When each new layer comes in (of answers or of cards to repeat), each new dot takes its colour, and each
        // reward comes out: a layer at a time
        const times = new Map();
        let t = 120 + (flying ? HEAP_FLY : 0);
        let end = 0;

        layers.forEach((layer, k) => {
            if (k > 0 && k >= wasLayers) {
                layer.animate([{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)', fill: 'backwards', delay: t });
                end = Math.max(end, t + 450);
                t += LAYER_IN;
            }

            fresh.filter(dot => dot.parentNode === layer).forEach(dot => {
                times.set(dot, t);
                end = Math.max(end, t + 300);
                t += step;
            });

            const from = +layer.dataset.from;
            const length = layer.querySelectorAll('.ring-bead').length;
            const medal = medals.find(dot => +dot.dataset.at >= from && +dot.dataset.at < from + length);
            if (!medal) return;

            medal.animate([{ transform: 'scale(0)' }, { transform: `scale(${Math.max(1.4, peakOf(medal)).toFixed(3)})`, offset: 0.6 }, { transform: 'scale(1)' }], { duration: 520, delay: t, easing: 'ease-out', fill: 'backwards' });
            end = Math.max(end, t + 520);
            t += MEDAL_OUT;
        });

        if (!fresh.length) return end;

        const colours = fresh.map(dot => dot.getAttribute(dot.getAttribute('fill') === 'none' ? 'stroke' : 'fill'));
        fillIn(fresh, times);

        if (flying) {
            fresh.forEach((dot, i) => setTimeout(() => flyInto(flying[i], dot, colours[i]), times.get(dot) - HEAP_FLY));
            setTimeout(() => heap.remove(), end);
        }

        // The number beside it counts up with the dots, the word after it in the form for each number
        const number = root.querySelector('.cal-so-far [data-count]');
        if (number) {
            const show = (n) => {
                const [before, figure, after] = (tr('ringDone', { n }) + '**').split('*');
                const ahead = number.previousSibling;
                const behind = number.nextSibling;
                number.textContent = figure;
                if (ahead && ahead.nodeType === Node.TEXT_NODE) ahead.textContent = before;
                else if (before) number.before(before);
                if (behind && behind.nodeType === Node.TEXT_NODE) behind.textContent = after;
                else if (after) number.after(after);
            };
            show(Math.max(was, 1));
            fresh.forEach((dot, i) => setTimeout(() => { if (number.isConnected) show(was + i + 1); }, times.get(dot)));
        }

        return end;
    }

    // A wave along the newest round, the outer layer only (the mockup, 31 December 2026): its dots swell and brighten one
    // after another, from the top round to the right
    function waveRing(box) {
        const layers = box.querySelectorAll('.ring-layer');
        const parts = layers.length ? [...layers[layers.length - 1].querySelectorAll('.ring-bead')] : [];
        const STEP = 35;

        parts.forEach((part, i) => {
            part.animate([
                { transform: 'scale(1)', filter: 'brightness(1)' },
                { transform: 'scale(1.45)', filter: 'brightness(1.4)', offset: 0.4 },
                { transform: 'scale(1)', filter: 'brightness(1)' }
            ], { duration: 340, delay: i * STEP, easing: 'ease-out' });
        });

        const SEMIS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
        parts.slice(0, SEMIS.length).forEach((_, i) => sfx.bubble(SEMIS[i] * 2, i * STEP * parts.length / SEMIS.length, true));
    }

    // How long the rewards circle (circleMedals); and the wave along the band meanwhile: how long it takes on a part of
    // its way at the mean, how long a part it has gone past takes to fade behind it, and how long the last part stays
    // at full at the least
    const CIRCLE = 900;
    const SECTOR_DRAW = 120;
    const SECTOR_TAIL = 300;
    const SECTOR_STAY = 80;

    // The reward goes round a small circle about its place and home again, at a press on the word of its colour in the
    // heading (the mockup's 12.5.3-5; with a reward to every full layer until 2 January 2027, all of that colour did)
    function circleMedals(box, medal) {
        const svg = box.querySelector('svg');
        const dots = [...box.querySelectorAll(`.ring-medal[data-medal="${medal}"]`)].filter(dot => !dot.__away);
        if (!svg || !dots.length) return;

        sfx.haze();

        /*
         * The band shows at the ring's edge while they circle: a wave draws it
         * from the top round to the right, part after part, a little slower as
         * it comes to the part in their colour, and the parts it has gone past
         * fade behind it; their part stays a little and is gone as they come
         * home (the owner, 2 January 2027). The wave starts with the circling
         * and is over within it, however far it has to go: the press takes no
         * longer than before. The same day the parts first lit whole, one every
         * 100 ms, and the wave was abrupt; from 1 January only their part
         * showed, as in the mockup.
         */
        if (MOTION) {
            const sectors = [...svg.querySelectorAll('.ring-sector')].slice(0, MEDALS.indexOf(medal) + 1);
            const way = sectors.length * SECTOR_DRAW;
            // (when the wave's head is where: half as fast again as its mean at the top, half as fast at the end)
            const when = (share) => way * (1.5 - Math.sqrt(2.25 - 2 * share));
            const drawing = (offset, opacity, rest) => ({ opacity, strokeDasharray: '1 1', strokeDashoffset: offset, ...rest });

            sectors.forEach((sector, i) => {
                const last = i === sectors.length - 1;
                const starts = when(i / sectors.length);
                const drawn = when((i + 1) / sectors.length);
                const ends = last ? CIRCLE : drawn + SECTOR_TAIL;
                const at = (t) => (t - starts) / (ends - starts);
                sector.animate([
                    drawing(1, 1),
                    last ? drawing(0, 1, { offset: at(drawn) }) : drawing(0, 1, { offset: at(drawn), easing: 'ease-in-out' }),
                    ...(last ? [drawing(0, 1, { offset: at(Math.max(0.6 * CIRCLE, drawn + SECTOR_STAY)), easing: 'ease-in-out' })] : []),
                    drawing(0, 0)
                ], { duration: ends - starts, delay: starts });
            });
        }

        const reach = 4;
        const smooth = (v) => v * v * v * (v * (v * 6 - 15) + 10);

        dots.forEach(dot => {
            dot.__away = true;
            const peak = peakOf(dot);
            const x = +dot.dataset.x;
            const y = +dot.dataset.y;
            const toward = Math.atan2(20 - y, 25 - x);
            const way = Math.random() < 0.5 ? -1 : 1;
            const from = Math.random() * Math.PI * 2;
            const frames = Array.from({ length: 61 }, (_, i) => {
                const t = i / 60;
                const far = reach * smooth(Math.min(1, t / 0.25, (1 - t) / 0.25));
                const angle = from + way * Math.PI * 3 * t;
                const dx = Math.cos(angle) * far;
                const dy = Math.sin(angle) * far;
                // (its corner kept to the middle of the ring wherever the circle takes it)
                const turn = ((Math.atan2(20 - y - dy, 25 - x - dx) - toward) * 180 / Math.PI + 540) % 360 - 180;
                return { transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${turn.toFixed(1)}deg) scale(${(1 + (peak - 1) * far / reach).toFixed(3)})` };
            });
            dot.animate(frames, { duration: MOTION ? CIRCLE : 1, easing: 'linear' }).finished.finally(() => { delete dot.__away; });
        });
    }

    /*
     * What the hint of a gift to come says (the owner, 2 January 2027): so
     * many days without a break, the days until its day; a gift tomorrow, to
     * come for it then -- and to practise some more first while today has no
     * ring closed.
     */
    function giftSoonWords(s, gift) {
        const n = gift.day - s.today;
        if (n > 1) return tr('calGiftSoon', { n });
        return tr(s.rings(s.today).length ? 'calGiftTomorrow' : 'calGiftTomorrowPractice');
    }

    /*
     * The card's hints -- what the dots mean, what the bank is short of, what
     * the gift to come takes -- one at a time, and put away by the next press
     * anywhere at all, the hint itself included, or when their time is up (the
     * owner, 2 January 2027: until then a press elsewhere left them up until
     * their time was up). A press on what brought one up puts it away too,
     * and brings nothing up again: showHint says whether it did bring it up.
     */
    let hintUp = null;

    function hideHint() {
        if (!hintUp) return;
        hintUp.el.hidden = true;
        clearTimeout(hintUp.timer);
        hintUp = null;
    }

    function showHint(el, by, ms) {
        const again = !!hintUp && hintUp.el === el;
        hideHint();
        if (again || !el) return false;

        el.hidden = false;
        hintUp = { el, by, timer: setTimeout(hideHint, ms) };
        return true;
    }

    // (before what is pressed hears of it: the thing that brought the hint up is left to put it away itself)
    document.addEventListener('pointerdown', (event) => {
        if (hintUp && !(hintUp.by && event.target instanceof Node && hintUp.by.contains(event.target))) hideHint();
    }, true);

    // A hint over the thing pressed or under it, whichever leaves it more of the box it is in sight in; in the page's
    // measure, the rects being the screen's, with the body's zoom in them
    function placeHint(hint, at, box) {
        const frame = hint.offsetParent;
        if (!frame) return;

        const outer = frame.getBoundingClientRect();
        const k = outer.width / frame.offsetWidth || 1;
        const cell = at.getBoundingClientRect();
        const view = box.getBoundingClientRect();
        const over = cell.top - view.top > view.bottom - cell.bottom;

        hint.style.top = over ? '' : `${(cell.bottom - outer.top) / k + 5}px`;
        hint.style.bottom = over ? `${(outer.bottom - cell.top) / k + 5}px` : '';
    }

    function mount(root) {
        if (!drawn) return;

        const box = root.querySelector('.cal-scroll');
        if (box) mountDays(box, root);

        const bank = root.querySelector('.bank-scroll');
        if (bank) mountBank(bank);

        mountDay(root);

        if (!handing) growPath(root);
    }

    /*
     * What of the card is the day's -- the ring, the words beside it, the
     * counters -- with its presses and its drawing in: at the card's drawing,
     * and on its own again when a day of the calendar is pressed (redrawDay).
     */
    function mountDay(root) {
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

        // The counters pressed: what the dots mean, for a moment -- see showHint
        const plate = root.querySelector('.cal-tally');
        if (plate) plate.addEventListener('click', (event) => {
            event.stopPropagation();
            showHint(plate.querySelector('.cal-tally-hint'), plate, 3200);
        });

        // (heard on the ring's row, which a day pressed draws anew, and not on the card, which would hear it twice then)
        const row = (ring && ring.closest('.cal-day-row')) || root;
        row.addEventListener('click', (event) => {
            const word = event.target.closest('.cal-reward-word');
            if (!word || !ring) return;

            lift(1000);
            circleMedals(ring, word.dataset.medal);
        });

        fitWords(root);

        if (!handing) {
            // Over the page's header while its dots are drawn in and swell, as for the band and the wave: at the top of
            // the card, under the header, their top was cut off (the owner, 1 January 2027)
            const filling = drawn.past ? fillRing(root) : growRing(root);
            if (filling) lift(filling);
        }
    }

    /*
     * A day of the calendar pressed, or today brought back: the ring's row --
     * the ring, the words beside it, the counters -- drawn again for it, and
     * the gold ring moved to it in the calendar; nothing else of the card is
     * touched (the owner, 2 January 2027: the whole card was drawn again at
     * every press, and the bank under it ran to its end every time).
     */
    function redrawDay(root) {
        const row = root.querySelector('.cal-day-row');
        if (!row || !drawn || !drawn.look) return redrawCard();

        const fresh = document.createElement('div');
        fresh.innerHTML = html(drawn.look);
        const next = fresh.querySelector('.cal-day-row');
        if (!next) return redrawCard();

        row.replaceWith(next);
        root.querySelectorAll('.cal-grid [data-day]').forEach(cell => {
            const now = fresh.querySelector(`.cal-grid [data-day="${cell.dataset.day}"]`);
            cell.style.boxShadow = now ? now.style.boxShadow : '';
        });
        mountDay(root);
    }

    // The ring of a day gone by drawn in as it is shown, as today's is after a game, but from nought (the owner, 2 January
    // 2027: until then its answers came quicker, its layers stood from the start, and its rewards came after them all).
    // What today's ring showed last (ringShown) is not touched
    const fillRing = (root) => playRing(root, 0, 1);

    // The words beside the ring in the room they have: a line too long for it -- a number of three figures, a long word
    // of another language -- takes a smaller letter until it fits, down to 11 (the owner, 1 January 2027: the word of
    // the answers stood out over the edge of the app)
    function fitWords(root) {
        root.querySelectorAll('.cal-so-far > span').forEach(line => {
            let size = parseFloat(line.style.fontSize);
            while (line.scrollWidth > line.clientWidth + 0.5 && size > 11) {
                size -= 0.5;
                line.style.fontSize = `${size}px`;
            }
        });
    }

    /*
     * The ring keeps up with the day while the page is open (the owner, 1
     * January 2027): a word whose time comes adds its grey dot. The catalog
     * asks at every tick of its bubbles (refreshBubbles), and the card of the
     * day is drawn again in its place when the dots have changed, and only
     * then -- into a new element rather than the old one filled again, so
     * that what mount hung on the old one goes with it. Not while a window
     * of this card is open.
     */
    function keepUp() {
        if (!drawn || !drawn.look || !drawn.s || handing || document.querySelector('.cal-reveal-veil, .cal-pick-veil')) return;

        const body = document.querySelector('.onb-card .onb-body');
        if (!body || !body.querySelector('[data-flip="ring"]')) return;

        const s = read();
        const then = drawn.s;
        if (s.today === then.today && s.toRepeat === then.toRepeat && s.answers(s.today).length === then.answers(then.today).length) return;

        redrawCard();
    }

    // The card of the day drawn again where it stands -- into a new element rather than the old one filled again, so
    // that what mount hung on the old one goes with it
    function redrawCard() {
        const body = document.querySelector('.onb-card .onb-body');
        if (!drawn || !drawn.look || !body || !body.querySelector('[data-flip="ring"]')) return;

        const fresh = body.cloneNode(false);
        fresh.innerHTML = html(drawn.look);
        body.replaceWith(fresh);
        mount(fresh);
    }

    calendar.read = read;
    calendar.takeWord = takeWord;
    calendar.keepUp = keepUp;

    // Each arrival at the screen -- the page opened, or served again whole by the browser's Back button, a game played
    // in between -- starts on today, whatever day gone by was being looked at: today's ring is what draws in what was
    // added (the owner, 1 January 2027). See catalog.setSession
    calendar.setSession = () => { viewing = null; };

    // Back from a game a little while ago with answers of today: the strip opens on this card, for the ring to draw
    // them in -- see onboarding.js and growRing
    calendar.justPlayed = () => {
        const s = read();
        const list = s.answers(s.today);
        return lastGameOf(list) > 0 || !!heapFor(list);
    };

    // Something to take today, which opens the strip on this card -- see onboarding.js: the calendar itself, once a
    // round is full, and after it a gift of the calendar whose day has come. (A game's gift may come due before the
    // calendar is taken, a set's first game found and its ring not closed yet: it waits, unseen, for the calendar.)
    calendar.giftReady = () => {
        const s = read();
        return s.calendarAt === null ? s.firstRing : s.ready;
    };
    calendar.gensLeft = gensLeft;
    calendar.freezes = () => read().freezes;
    calendar.freezeSvg = freezeSvg;
    calendar.hintLook = hintLook;
    calendar.html = html;
    calendar.mount = mount;
    calendar.onChanged = (then) => { changed = then; };
    calendar.onRedraw = (then) => { redraw = then; };
    calendar.setPair = (then) => { pairOf = then; };
    calendar.weekStartFor = weekStartFor;
    calendar.setWeekStart = (day) => { weekStart = [0, 1, 6].includes(day) ? day : 1; };
}
calendar();

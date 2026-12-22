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
    const FACE = { done: '#4fd1a5', gold: '#f2b807', missed: '#ef6f5a99' };
    const ACCENT = '#ef6f5a';

    // The outline of the bonus word's card, which today's nine segments are
    // laid along: a path of 90 from the top's middle, a segment and its gap
    // ten of it. Each segment is a stroke of its own, lit whole or not at all.
    const OUTLINE = 'M25 3.5H38.5a8 8 0 0 1 8 8v17a8 8 0 0 1-8 8H11.5a8 8 0 0 1-8-8v-17a8 8 0 0 1 8-8Z';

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
    function html(look) {
        const c = COLOURS[look.dark ? 'dark' : 'light'];
        const s = read();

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

        for (let i = 0; i < rows * 7; i++) {
            const day = anchor + i;
            const n = s.count(day);
            const snap = i % 7 ? '' : 'scroll-snap-align: start; ';
            const ring = day === s.today ? ` box-sizing: border-box; border: 1.5px solid ${look.heading};` : '';

            // The next gift, small, on its day ahead. A gift to take is drawn
            // over the days instead, large -- see the button below.
            if (!s.ready.length && rehearsal.gift === null && day === s.giftDay) {
                cells.push(`<span class="cal-gift-try" data-day="${day}" style="${snap}display: grid; place-items: center; border-radius: 2.5px; font-size: 10px; line-height: 1; cursor: pointer;${ring}">🎁</span>`);
                continue;
            }

            let fill = day === s.today ? 'transparent' : c.empty;
            let ink = look.body;

            if (day >= s.first && day <= s.today) {
                if (n >= GOLD) {
                    fill = FACE.gold;
                    ink = '#06281c';
                } else if (s.kept(day)) {
                    fill = FACE.done;
                    ink = '#06281c';
                } else if (day < s.today) {
                    fill = FACE.missed;
                    ink = '#fff';
                }
            }

            cells.push(`<span style="${snap}border-radius: 2.5px; display: grid; place-items: center; font-size: 7.5px; font-weight: 700; line-height: 1; color: ${ink}; background: ${fill};${ring}"><span class="cal-date">${dateOf(day).getUTCDate()}</span></span>`);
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
        const labels = blocks.filter(block => block.rows > 1).map(block => {
            const text = block.at.getUTCFullYear() === year ? monthName(block.at, 'long')
                : `${monthName(block.at, 'short')} ’${String(block.at.getUTCFullYear()).slice(2)}`;
            const size = text.length > 9 ? 7.5 : text.length > 7 ? 8 : 9;

            return `<span style="position: absolute; left: 0; top: calc(var(--pitch, 13px) * ${block.row}); width: 10px; height: calc(var(--pitch, 13px) * ${block.rows} - var(--gap, 2px));"><span style="position: sticky; top: 7px; display: block; width: 10px; height: calc(var(--pitch, 13px) * ${Math.min(4, block.rows)} - var(--gap, 2px)); overflow: hidden; writing-mode: vertical-rl; transform: rotate(180deg); text-align: center; font-size: ${size}px; font-weight: 700; line-height: 10px; color: ${look.body};">${esc(text)}</span></span>`;
        }).join('');

        const arrow = (up, side) => `<svg class="cal-arrow ${up ? 'is-up' : 'is-down'}" width="10" height="7" viewBox="0 0 10 7" aria-hidden="true" style="${side}: 0; ${up ? 'top' : 'bottom'}: 0; fill: ${c.arrow};${side === 'left' ? ` background: ${look.ground};` : ''}"><path d="${up ? 'M5 1.5 8.5 5.5h-7z' : 'M1.5 1.5h7L5 5.5z'}" /></svg>`;

        // The three figures are also the calendar's pager, unmarked (the
        // owner): the total turns nine weeks back, the streak nine ahead, and
        // the record plays every page from the first -- see mountDays.
        const stat = (cls, go, n, text, colour) => `<button type="button" class="${cls}" data-cal="${go}" style="padding: 0; border: none; background: none; font-family: inherit; text-align: center; line-height: 1; cursor: pointer; user-select: none; -webkit-user-select: none;"><b style="display: block; font-size: 13px; line-height: 1.05; color: ${colour};">${n}</b><span style="display: block; font-size: 9px; font-weight: 700; line-height: 1; color: ${look.body};">${esc(text)}</span></button>`;

        // Today: the words to go and the nine segments round the word they
        // earn; past nine, what is left to gold, the segments turning gold.
        const n = s.count(s.today);
        const heading = n < PLAN ? tr('calMore', { n: PLAN - n }) : n < GOLD ? tr('calGold', { n: GOLD - n }) : tr('calGolden');
        // A rehearsal shows the nine segments full -- see rehearsal.
        const trial = rehearsal.word && !(s.bank.pending > 0 && s.bank.offer.length > 0);
        const segments = Array.from({ length: PLAN }, (_, i) => {
            const lit = trial ? FACE.done : n >= PLAN ? (i < n - PLAN ? FACE.gold : FACE.done) : (i < n ? FACE.done : c.unlit);

            return `<path d="${OUTLINE}" pathLength="90" fill="none" stroke="${lit}" stroke-width="6" stroke-dasharray="8 82" stroke-dashoffset="${-(1 + i * 10)}" />`;
        }).join('');
        const earned = n >= PLAN;

        // A word to pick and words to pick it from: the card jumps, and is
        // pressed -- see openPick. Otherwise it is the word today earns, or
        // the tick once it is earned.
        const ready = (s.bank.pending > 0 && s.bank.offer.length > 0) || trial;
        const note = (text, colour) => `<span style="font-size: 11px; font-weight: 600; color: ${colour};">${text}</span>`;

        // The bank: the word alone on each bubble and its translation under a
        // press, both in one cell so the bubble is the width of the longer
        // from the start; the struck ones crossed out; places for the rest of
        // the nine; and Add, which says what is missing when there is.
        const b = s.bank;

        // The rehearsal's words after the bank's own, never struck.
        const shown = b.words.concat(rehearsal.words);
        const word = (w, i) => {
            const off = i < b.words.length && i >= b.words.length - b.struck;

            return `<button type="button" class="cal-word bubble-uneven" style="box-sizing: border-box; flex: none; height: 21px; display: inline-grid; justify-items: center; align-items: center; --bubble: ${off ? c.off : c.word}; color: ${off ? look.body : '#26343c'}; padding: 3px 8px; border: none; background: transparent; font-family: inherit; font-size: 11px; font-weight: 800; line-height: 1.2; cursor: pointer; scroll-snap-align: start;${off ? ` text-decoration: line-through; text-decoration-color: ${c.coral}; text-decoration-thickness: 2px;` : ''}"><span style="grid-area: 1 / 1;">${esc(w.original)}</span><span style="grid-area: 1 / 1; visibility: hidden;">${esc(w.translation)}</span></button>`;
        };
        const place = `<span class="cal-place" style="box-sizing: border-box; flex: none; width: 36px; height: 21px; border-radius: 6px; background: ${c.slot}; scroll-snap-align: start;"></span>`;
        const can = b.ready >= PLAN;
        const add = `<button type="button" class="cal-bank-add" aria-disabled="${!can}" style="flex: none; height: 21px; padding: 0 9px; border: none; border-radius: 6px; background: ${ACCENT}; color: #fff; font-family: inherit; font-size: 11px; font-weight: 800; line-height: 1; opacity: ${can ? 1 : 0.45}; cursor: pointer; scroll-snap-align: start;">${esc(tr('bankAdd'))}</button>`;

        // The bonus word's button (what it is: the word to pick, or the one that is earned) and the small pill of a counter, for the card in both of
        // its shapes: with the calendar (the ring at the left of the heading and the pills under it, as in the card of the day alone) and without it
        const bonusBtn = ready
            ? `<button type="button" class="cal-bonus bubble-uneven"${trial ? ' data-trial="1"' : ''} aria-label="${esc(tr('bankPick'))}" style="--bubble: ${FACE.gold}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: #3a2800; cursor: pointer; transform-origin: 50% 100%; animation: cal-jump 1.3s ease-in-out infinite;">?</button>`
            : `<button type="button" class="cal-bonus-try bubble-uneven" style="--bubble: ${earned ? FACE.done : FACE.gold}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: ${earned ? '#06281c' : '#3a2800'}; cursor: pointer;">${earned ? '✓' : '?'}</button>`;
        const pillMark = (text, colour) => `<span style="display: inline-block; padding: 3px 9px; border-radius: 999px; background: ${c.slot}; font-size: 11.5px; font-weight: 800; line-height: 1.1; color: ${colour};">${text}</span>`;

        // The mockup (the option 9 of the page): the card without the calendar, the bank and the three figures, the day alone, as tall as the
        // other cards of the strip (the strip stands the card in the middle of that height). On the left the nine segments round the word
        // it earns, grown to the size of the card; on the right the heading, large, and under it the two counters as two pills (the
        // words right today and the mistakes). Nothing here is pressed but the bonus word
        if (document.documentElement.dataset.nocal === '1' && !window.__calMeasuring) {
            const pill = (text, colour) => `<span style="display: inline-block; padding: 4px 11px; border-radius: 999px; background: ${c.slot}; font-size: 13px; font-weight: 800; line-height: 1.1; color: ${colour};">${text}</span>`;
            const ring = segments.replace(/stroke-width="6"/g, 'stroke-width="4.6"');
            const bonusButton = ready
                ? `<button type="button" class="cal-bonus bubble-uneven"${trial ? ' data-trial="1"' : ''} aria-label="${esc(tr('bankPick'))}" style="--bubble: ${FACE.gold}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: #3a2800; cursor: pointer; transform-origin: 50% 100%; animation: cal-jump 1.3s ease-in-out infinite;">?</button>`
                : `<button type="button" class="cal-bonus-try bubble-uneven" style="--bubble: ${earned ? FACE.done : FACE.gold}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; padding: 0; border: none; background: transparent; font-family: inherit; font-size: 13px; font-weight: 900; color: ${earned ? '#06281c' : '#3a2800'}; cursor: pointer;">${earned ? '✓' : '?'}</button>`;

            return `<div style="width: 100%; display: flex; gap: 18px; align-items: center; padding-right: 3.6px;">
                <span style="flex: none; position: relative; width: 94px; height: 75px; display: grid; place-items: center;">
                    <svg width="94" height="75" viewBox="0 0 50 40" style="position: absolute; inset: 0;">${ring}</svg>
                    <span style="display: inline-block; transform: scale(1.6);">${bonusButton}</span>
                </span>
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px;">
                    <h2 style="margin: 0; font-size: 25px; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; color: ${look.heading}; text-wrap: balance; min-width: 0;">${esc(heading)}</h2>
                    <span style="display: inline-flex; gap: 8px; white-space: nowrap;">${pill('✓ ' + Math.min(n, 999), c.mint)}${pill('✕ ' + s.wrong, c.coral)}</span>
                </div>
            </div>`;
        }

        return `<div style="display: flex; gap: 12px; align-items: stretch; padding-right: 3.6px;">
                <div style="flex: none; position: relative; left: -3.6px;">
                    <div style="position: relative;">
                        <div class="cal-scroll" data-open="${open}" style="height: calc(var(--pitch, 13px) * ${PAGE} - var(--gap, 2px)); overflow-y: scroll; overscroll-behavior: contain; scroll-snap-type: y mandatory;">
                            <div style="position: relative; display: flex; gap: 3px;">
                                <div style="position: relative; width: 10px;">${labels}</div>
                                <div class="cal-grid" style="display: grid; grid-template-columns: repeat(7, 12px); grid-auto-rows: var(--week, ${WEEK}px); gap: var(--gap, ${GAP}px) 2px; align-content: start;">${cells.join('')}</div>
                            </div>
                        </div>
                        ${arrow(true, 'left')}${arrow(false, 'left')}
                        ${s.ready.length || rehearsal.gift !== null ? `<button type="button" class="cal-gift" data-day="${s.ready.length ? s.ready[0] : rehearsal.gift}"${s.ready.length ? '' : ' data-trial="1"'} aria-label="${esc(tr('calGift'))}" style="position: absolute; left: 0; top: 0; z-index: 4; visibility: hidden; translate: -50% -100%; padding: 0; border: none; background: none; font-size: 26px; line-height: 1; cursor: pointer; transform-origin: 50% 100%; animation: cal-jump 1.3s ease-in-out infinite; filter: ${OUTLINE_OF(look.heading)} drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));">🎁</button>` : ''}
                    </div>
                    <div style="margin: 6px 0 0 13px; display: flex; justify-content: space-between; gap: 6px;">
                        ${stat('cal-total', 'prev', s.total, tr('calTotal'), c.mint)}${stat('cal-record', 'play', s.record, tr('calRecord'), c.gold)}${stat('cal-streak', 'next', s.streak, tr('calStreak'), c.coral)}
                    </div>
                </div>
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; margin-left: -3.6px;">
                    ${document.documentElement.dataset.calold === '1' ? `
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; height: 64px;">
                        <div style="min-width: 0;"><h2 style="margin: 0; font-size: 21px; font-weight: 800; line-height: 1.15; letter-spacing: -0.02em; color: ${look.heading}; text-wrap: balance; min-width: 0;">${esc(heading)}</h2></div>
                        <div style="flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; align-self: flex-start;">
                            <span style="position: relative; width: 50px; height: 40px; display: grid; place-items: center;">
                                <svg width="50" height="40" viewBox="0 0 50 40" style="position: absolute; inset: 0;">${segments}</svg>
                                ${bonusBtn}
                            </span>
                            <span style="display: inline-flex; gap: 8px; white-space: nowrap; line-height: 1;">${note('✓ ' + Math.min(n, 999), c.mint)}${note('✕ ' + s.wrong, c.coral)}</span>
                        </div>
                    </div>
                    ` : `
                    <div style="display: flex; align-items: center; gap: 13px; height: 64px;">
                        <span style="flex: none; position: relative; width: 62px; height: 50px; display: grid; place-items: center;">
                            <svg width="62" height="50" viewBox="0 0 50 40" style="position: absolute; inset: 0;">${segments.replace(/stroke-width="6"/g, 'stroke-width="4.8"')}</svg>
                            <span style="display: inline-block; transform: scale(1.12);">${bonusBtn}</span>
                        </span>
                        <div style="min-width: 0; display: flex; flex-direction: column; gap: 7px;">
                            <h2 style="margin: 0; font-size: 18px; font-weight: 800; line-height: 1.12; letter-spacing: -0.02em; color: ${look.heading}; text-wrap: balance; min-width: 0;">${esc(heading)}</h2>
                            <span style="display: inline-flex; gap: 6px; white-space: nowrap;">${pillMark('✓ ' + Math.min(n, 999), c.mint)}${pillMark('✕ ' + s.wrong, c.coral)}</span>
                        </div>
                    </div>
                    `}
                    <div class="cal-bank" style="position: relative; margin-top: 10px;">
                        <span style="position: absolute; inset: -5px -6px; border: 1.5px dashed ${c.dash}; border-radius: 11px; pointer-events: none;"></span>
                        <div class="bank-scroll" style="display: flex; flex-wrap: wrap; gap: 5px 4px; align-content: flex-start; height: 47px; overflow-y: scroll; overscroll-behavior: contain; scroll-snap-type: y mandatory;">${shown.map(word).join('')}${place.repeat(Math.max(0, PLAN - shown.length))}${add}</div>
                        ${arrow(true, 'right')}${arrow(false, 'right')}
                        <div class="cal-bank-hint" hidden style="position: absolute; right: -6px; top: calc(100% + 9px); z-index: 6; max-width: 210px; padding: 6px 9px; border-radius: 9px; background: ${c.pop}; border: 1px solid ${c.dash}; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25); font-size: 11.5px; font-weight: 600; line-height: 1.3; color: ${look.heading};">${esc(tr('bankNeed', { n: Math.max(1, PLAN - b.ready) }))}</div>
                    </div>
                </div>
            </div>`;
    }

    // The marks that there is more up or down, each shown while there is.
    function hints(box, wrap) {
        const up = wrap.querySelector('.cal-arrow.is-up');
        const down = wrap.querySelector('.cal-arrow.is-down');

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
                jump(standing() + (button.dataset.cal === 'prev' ? -PAGE : PAGE));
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

            const back = cardNow();
            words.forEach(word => word.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }));
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 260, fill: 'forwards' });
            await panel.animate([{}, back
                ? { transform: as(back.getBoundingClientRect()), backgroundColor: FACE.gold, borderRadius: '40px', boxShadow: 'none' }
                : { opacity: 0, transform: 'scale(0.8)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished;

            if (back) back.style.visibility = '';
            finish();
        };

        // One taken: into the journal, and flown into the bank's first place,
        // or into the bank where none shows.
        const take = async (word) => {
            if (done) return;
            done = true;

            const chosen = bank.offer.find(w => w.original === word.dataset.word);

            if (trial) {
                rehearsal.word = false;
                rehearsal.words.push(chosen);
            } else {
                await takeWord(chosen, bank.offer);
            }

            const box = document.querySelector('.bank-scroll');
            const slot = box && [...box.querySelectorAll('.cal-place')].find(el => {
                const r = el.getBoundingClientRect();
                const b = box.getBoundingClientRect();
                return r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
            });
            const target = (slot || box);
            const from = word.getBoundingClientRect();

            word.style.animation = 'none';
            words.filter(w => w !== word).forEach(w => w.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.8)' }], { duration: 200, fill: 'forwards' }));
            panel.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none' }], { duration: 260, fill: 'forwards' });
            veil.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 420, fill: 'forwards' });

            if (target) {
                const to = target.getBoundingClientRect();
                await word.animate([{ transform: 'none' }, {
                    transform: `translate(${(to.left + to.width / 2 - from.left - from.width / 2) / scale}px, ${(to.top + to.height / 2 - from.top - from.height / 2) / scale}px) scale(${Math.max(0.35, to.height / from.height)})`,
                    opacity: 0.85
                }], { duration: 480, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' }).finished;
            }

            finish();

            if (trial) redraw();
            else changed();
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

    function mount(root) {
        if (!drawn) return;

        const box = root.querySelector('.cal-scroll');
        if (box) mountDays(box, root);

        const bank = root.querySelector('.bank-scroll');
        if (bank) mountBank(bank);

        const bonus = root.querySelector('.cal-bonus');
        if (bonus) bonus.addEventListener('click', () => openPick(bonus));

        const tryWord = root.querySelector('.cal-bonus-try');
        if (tryWord) tryWord.addEventListener('click', () => {
            rehearsal.word = true;
            redraw();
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
    calendar.onChanged = (then) => { changed = then; };
    calendar.onRedraw = (then) => { redraw = then; };
    calendar.weekStartFor = weekStartFor;
    calendar.setWeekStart = (day) => { weekStart = [0, 1, 6].includes(day) ? day : 1; };
}
calendar();

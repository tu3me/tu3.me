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
 * The bank is read off the days in the same way, and off the bonus set the
 * owner puts on the server for each player (server/bonus.py): a day the plan
 * is kept gives its next word, a day missed strikes the last word out, and a
 * kept day after that brings the struck word back instead of giving a new
 * one. Nine words not struck can go to the catalog as a set (Add), and the
 * set made remembers how many it took (`fromBank`), which is how the bank
 * knows where it stands afterwards: nothing in the bank is written down.
 *
 * The gifts are counted by days kept in all, not in a row, so a missed day
 * delays none of them; for now each is one free generation of a set by the
 * model, on top of three everybody starts with -- see gensLeft.
 *
 * Catalog only, like onboarding.js.
 */
function calendar() {
    const PLAN = 9;
    const GOLD = 18;

    // Free generations everybody starts with (the owner).
    const FREE_GENS = 3;

    // Days kept in all at which a gift comes, then every fifty after the last.
    const GIFTS = [3, 7, 14, 30, 50, 100];

    const DAY = 86400000;

    // A page of the calendar is nine weeks, Monday on top. It opens with the
    // week of today on its sixth row, so that five weeks behind and three
    // ahead show, the gift among them as a rule.
    const PAGE = 9;
    const BEHIND = 5;
    const AHEAD = 3;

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

    // 1 January 1970 was a Thursday.
    const mondayOf = (day) => day - (((day + 3) % 7) + 7) % 7;

    const threshold = (i) => (i < GIFTS.length ? GIFTS[i] : GIFTS[GIFTS.length - 1] + 50 * (i - GIFTS.length + 1));

    function giftsBy(total) {
        let i = 0;
        while (threshold(i) <= total) i++;
        return i;
    }

    const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    /*
     * Everything the card shows, worked out from the sets as they are now.
     *
     * Every set is read, the deleted ones too: they were played, and the
     * days they were played on happened. The bonus set has no answers. In a
     * set whose timers are switched off (the eye's menu, see store.viewOf)
     * nothing is early: every word of it is offered as due.
     */
    function read(now = Date.now()) {
        const today = dayOf(now);
        const words = new Map();
        let first = null;
        let wrong = 0;

        store.allSets().forEach(set => {
            if (set.bonus) return;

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

        // Today counts once it is kept, and is not missed until it is over:
        // a streak lives on through a today not yet played.
        let total = 0;
        let run = 0;
        let record = 0;

        for (let day = first; day <= today; day++) {
            if (count(day) >= PLAN) {
                total++;
                run++;
                record = Math.max(record, run);
            } else if (day < today) {
                run = 0;
            }
        }

        const gifts = giftsBy(total);
        const next = threshold(gifts);
        const kept = count(today) >= PLAN;

        return {
            today: today,
            first: first,
            count: count,
            wrong: wrong,
            total: total,
            streak: run,
            record: record,
            gifts: gifts,

            // The day the next gift comes if every day from today is kept:
            // today is the first of them while it is not kept yet.
            giftDay: today + (next - total) - (kept ? 0 : 1),

            bank: bankOf(first, today, count)
        };
    }

    /*
     * The bank, played out day by day from the day the bonus set came (its
     * `createdAt`, which server/bonus.py keeps when the set is topped up).
     *
     * The struck words are always the last ones: a missed day strikes the
     * last word still standing, and a kept day brings back the first of the
     * struck. A set made from the bank takes the words standing at that
     * moment, from the front; it is played on the day it was made, after
     * that day itself, which is the order they happened in whichever way
     * round they did. No more is taken than stands, so a set made on
     * another device's idea of the bank cannot take the struck words with
     * it.
     *
     * When the bonus set runs out, a kept day gives nothing new; it still
     * brings a struck word back.
     */
    function bankOf(first, today, count) {
        const bonus = store.allSets().find(set => set.bonus && !set.archived) || null;
        const pool = (bonus && bonus.words) || [];
        const takes = store.allSets()
            .filter(set => set.fromBank > 0 && set.createdAt)
            .map(set => ({ day: dayOf(set.createdAt), count: set.fromBank }))
            .sort((a, b) => a.day - b.day);

        let earned = 0;
        let taken = 0;
        let struck = 0;
        let next = 0;

        if (pool.length) {
            const start = Math.max(first, bonus.createdAt ? dayOf(bonus.createdAt) : first);

            for (let day = start; day <= today; day++) {
                if (count(day) >= PLAN) {
                    if (struck) struck--;
                    else if (earned < pool.length) earned++;
                } else if (day < today && earned - taken - struck > 0) {
                    struck++;
                }

                while (next < takes.length && takes[next].day <= day) {
                    taken += Math.min(takes[next].count, earned - taken - struck);
                    next++;
                }
            }
        }

        const words = pool.slice(taken, earned);

        return { bonus: bonus, words: words, struck: struck, ready: words.length - struck };
    }

    /*
     * Free generations of a set by the model left: three to start with and
     * one a gift, less every one spent -- each the person asked for, a
     * Regenerate included, and none of the attempts the form makes by itself
     * when a reply fails its check (the owner). The spending is the
     * profile's journal (store.inventory); the gifts are read off the days.
     *
     * Kept on the device only, for now: the server does not count them yet
     * (the owner, 9 December 2026).
     */
    function gensLeft() {
        const spent = store.inventory().filter(entry => entry.kind === 'gen').length;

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

    // What the catalog does after the bank made a set: save it on, draw again.
    let saved = () => {};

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
        const anchor = mondayOf(s.first) - BEHIND * 7;
        const todayRow = (mondayOf(s.today) - anchor) / 7;
        const rows = Math.ceil((todayRow + AHEAD + 1) / PAGE) * PAGE;
        const open = Math.max(0, Math.min(rows - PAGE, todayRow - BEHIND));

        drawn = { s: s, c: c, look: look, open: open };

        const cells = [];

        for (let i = 0; i < rows * 7; i++) {
            const day = anchor + i;
            const n = s.count(day);
            const snap = i % 7 ? '' : 'scroll-snap-align: start; ';
            const ring = day === s.today ? ` box-sizing: border-box; border: 1.5px solid ${look.heading};` : '';

            if (day === s.giftDay && day >= s.today) {
                cells.push(`<span title="${esc(tr('calGift'))}" style="${snap}display: grid; place-items: center; border-radius: 2.5px; font-size: 10px; line-height: 1;${ring}">🎁</span>`);
                continue;
            }

            let fill = day === s.today ? 'transparent' : c.empty;
            let ink = look.body;

            if (day >= s.first && day <= s.today) {
                if (n >= GOLD) {
                    fill = FACE.gold;
                    ink = '#06281c';
                } else if (n >= PLAN) {
                    fill = FACE.done;
                    ink = '#06281c';
                } else if (day < s.today) {
                    fill = FACE.missed;
                    ink = '#fff';
                }
            }

            cells.push(`<span style="${snap}border-radius: 2.5px; display: grid; place-items: center; font-size: 7.5px; font-weight: 700; line-height: 1; color: ${ink}; background: ${fill};${ring}"><span class="cal-date">${dateOf(day).getUTCDate()}</span></span>`);
        }

        // A month has the weeks whose Sunday is in it. Its name, turned, keeps
        // to what is on screen of those weeks; a month of another year says
        // which.
        const blocks = [];

        for (let row = 0; row < rows; row++) {
            const sunday = dateOf(anchor + row * 7 + 6);
            const key = sunday.getUTCFullYear() * 12 + sunday.getUTCMonth();
            const last = blocks[blocks.length - 1];

            if (last && last.key === key) last.rows++;
            else blocks.push({ key: key, at: sunday, row: row, rows: 1 });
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
        const stat = (cls, go, n, text, hint, colour) => `<button type="button" class="${cls}" data-cal="${go}" title="${esc(hint)}" style="padding: 0; border: none; background: none; font-family: inherit; text-align: center; line-height: 1; cursor: pointer; user-select: none; -webkit-user-select: none;"><b style="display: block; font-size: 13px; line-height: 1.05; color: ${colour};">${n}</b><span style="display: block; font-size: 9px; font-weight: 700; line-height: 1; color: ${look.body};">${esc(text)}</span></button>`;

        // Today: the words to go and the nine segments round the word they
        // earn; past nine, what is left to gold, the segments turning gold.
        const n = s.count(s.today);
        const heading = n < PLAN ? tr('calMore', { n: PLAN - n }) : n < GOLD ? tr('calGold', { n: GOLD - n }) : tr('calGolden');
        const segments = Array.from({ length: PLAN }, (_, i) => {
            const lit = n >= PLAN ? (i < n - PLAN ? FACE.gold : FACE.done) : (i < n ? FACE.done : c.unlit);

            return `<path d="${OUTLINE}" pathLength="90" fill="none" stroke="${lit}" stroke-width="6" stroke-dasharray="8 82" stroke-dashoffset="${-(1 + i * 10)}" />`;
        }).join('');
        const earned = n >= PLAN;
        const note = (text, colour) => `<span style="font-size: 11px; font-weight: 600; color: ${colour};">${text}</span>`;

        // The bank: the word alone on each bubble and its translation under a
        // press, both in one cell so the bubble is the width of the longer
        // from the start; the struck ones crossed out; places for the rest of
        // the nine; and Add, which says what is missing when there is.
        const b = s.bank;
        const word = (w, i) => {
            const off = i >= b.words.length - b.struck;

            return `<button type="button" class="cal-word bubble-uneven" style="box-sizing: border-box; flex: none; height: 21px; display: inline-grid; justify-items: center; align-items: center; --bubble: ${off ? c.off : c.word}; color: ${off ? look.body : '#26343c'}; padding: 3px 8px; border: none; background: transparent; font-family: inherit; font-size: 11px; font-weight: 800; line-height: 1.2; cursor: pointer; scroll-snap-align: start;${off ? ` text-decoration: line-through; text-decoration-color: ${c.coral}; text-decoration-thickness: 2px;` : ''}"><span style="grid-area: 1 / 1;">${esc(w.original)}</span><span style="grid-area: 1 / 1; visibility: hidden;">${esc(w.translation)}</span></button>`;
        };
        const place = `<span style="box-sizing: border-box; flex: none; width: 44px; height: 21px; border-radius: 6px; background: ${c.slot}; scroll-snap-align: start;"></span>`;
        const can = b.ready >= PLAN;
        const add = `<button type="button" class="cal-bank-add" aria-disabled="${!can}" style="flex: none; height: 21px; padding: 0 9px; border: none; border-radius: 6px; background: ${ACCENT}; color: #fff; font-family: inherit; font-size: 11px; font-weight: 800; line-height: 1; opacity: ${can ? 1 : 0.45}; cursor: pointer; scroll-snap-align: start;">${esc(tr('bankAdd'))}</button>`;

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
                    </div>
                    <div style="margin: 6px 0 0 13px; display: flex; justify-content: space-between; gap: 6px;">
                        ${stat('cal-total', 'prev', s.total, tr('calTotal'), tr('calTotalHint'), c.mint)}${stat('cal-record', 'play', s.record, tr('calRecord'), tr('calRecordHint'), c.gold)}${stat('cal-streak', 'next', s.streak, tr('calStreak'), tr('calStreakHint'), c.coral)}
                    </div>
                </div>
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; margin-left: -3.6px;">
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; height: 64px;">
                        <div style="min-width: 0;"><h2 style="margin: 0; font-size: 21px; font-weight: 800; line-height: 1.15; letter-spacing: -0.02em; color: ${look.heading}; text-wrap: balance; min-width: 0;">${esc(heading)}</h2></div>
                        <div style="flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; align-self: flex-start;">
                            <span title="${esc(tr('calNewWord'))}" style="position: relative; width: 50px; height: 40px; display: grid; place-items: center;">
                                <svg width="50" height="40" viewBox="0 0 50 40" style="position: absolute; inset: 0;">${segments}</svg>
                                <span class="bubble-uneven" style="--bubble: ${earned ? FACE.done : FACE.gold}; display: inline-flex; align-items: center; justify-content: center; width: 25px; height: 19px; font-size: 13px; font-weight: 900; color: ${earned ? '#06281c' : '#3a2800'};">${earned ? '✓' : '?'}</span>
                            </span>
                            <span style="display: inline-flex; gap: 8px; white-space: nowrap; line-height: 1;">${note('✓ ' + Math.min(n, 999), c.mint)}${note('✕ ' + s.wrong, c.coral)}</span>
                        </div>
                    </div>
                    <div class="cal-bank" title="${esc(tr('bankTitle'))}" style="position: relative; margin-top: 10px;">
                        <span style="position: absolute; inset: -5px -6px; border: 1.5px dashed ${c.dash}; border-radius: 11px; pointer-events: none;"></span>
                        <div class="bank-scroll" style="display: flex; flex-wrap: wrap; gap: 5px 4px; align-content: flex-start; height: 73px; overflow-y: scroll; overscroll-behavior: contain; scroll-snap-type: y mandatory;">${b.words.map(word).join('')}${place.repeat(Math.max(0, PLAN - b.words.length))}${add}</div>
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

        let resting = 0;

        box.addEventListener('scroll', () => {
            update();

            if (Math.abs(box.scrollTop - last) < 1) return;

            last = box.scrollTop;
            stood = standing();
            box.classList.add('is-scrolling');
            clearTimeout(resting);
            resting = setTimeout(() => box.classList.remove('is-scrolling'), 900);
        });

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

        if (bank.ready < PLAN || !bank.bonus) return;

        const own = bank.bonus.translationLang;
        const words = bank.words.slice(0, bank.ready).map(w => ({ original: w.original, translation: w.translation }));
        const day = new Intl.DateTimeFormat(tr.forLang(own), { day: 'numeric', month: 'short' }).format(new Date());

        store.addSet({
            id: Date.now().toString(),
            title: `${tr.of(own, 'bankSetName')} · ${day}`,
            words: words,
            originalLang: bank.bonus.originalLang,
            translationLang: own,
            fromBank: words.length
        }, true);

        await store.save();
        saved();
    }

    function mount(root) {
        if (!drawn) return;

        const box = root.querySelector('.cal-scroll');
        if (box) mountDays(box, root);

        const bank = root.querySelector('.bank-scroll');
        if (bank) mountBank(bank);
    }

    calendar.read = read;
    calendar.gensLeft = gensLeft;
    calendar.html = html;
    calendar.mount = mount;
    calendar.onSaved = (then) => { saved = then; };
}
calendar();

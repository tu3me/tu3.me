/**
 * The cards between the header and the list: what this app is, and what the
 * screen under them means.
 *
 * Two things used to say part of this, and each said it once. A hand slid in
 * from the edge of the shelf offering to explain the colours; the corner of the
 * window blinked until somebody took hold of it. Both worked, and both cost the
 * same three things: a piece of machinery of its own, a flag of its own in the
 * settings, and a way of its own to go away for good. Between them they covered
 * two of the five things a reader of this screen does not know, and there was
 * nowhere to put the third.
 *
 * One strip of cards covers all five under one rule:
 *
 *   every card is in the strip from the first day, and the arrows go through
 *     all of them, in order, whenever the strip is up;
 *   every card has a moment — see `moment` on each — which is when the strip
 *     opens on that card by itself, and the earliest it can be marked read;
 *   the strip is always on the screen, and where it opens is decided by what
 *     the reader has read and where they left it — see decide.
 *
 * Which gives the two behaviours the hand and the corner were written for, for
 * free. The colours card is where the strip goes at the moment there is a
 * colour on the screen, which is exactly where the hand used to come in, and
 * the corner card at the moment the corner used to start blinking. For a reader
 * who never presses an arrow the strip advances by itself: the next visit opens
 * on the next card that has something to say.
 *
 * Going away is the one thing it does not do at all, since 6 December 2026
 * (the owner). Until then it stood until the reader sent it away -- a cross on
 * every card, a switch in the settings, and a round question mark on both tying
 * the one to the other. The card's title is the catalog's large title now, the
 * place the iOS design draft has "Today" in, and a screen does not send its
 * own title away. Before the cross it retired by itself once every card whose
 * moment had come was drawn, the way the hand and the blinking did.
 *
 * Reading ahead costs nothing, and that is why the moment governs the read-mark
 * as well. Somebody who pages through the whole thing on the first evening has
 * looked at a ladder of colours with no colours on the screen yet; that is
 * theirs to do, and the card still arrives by itself on the day it means
 * something. What the moments decide is only where the strip opens — never
 * what the reader is allowed to look at, and never whether it is there at all.
 *
 * Its own file because the catalog is four thousand lines of its own, and the
 * two meet only at the handful of functions at the bottom of this one. The
 * colours are handed in rather than worked out here -- the page's own, since
 * the strip is the top of the page -- see catalog.setTheme, which owns that
 * palette.
 *
 * Catalog only: nothing on a game page builds one of these.
 */
function onboarding() {
    /*
     * The look of the strip, handed in by the catalog on every theme change —
     * see onboarding.setLook for what is in it.
     */
    let look = {};

    /*
     * The module's two settings keys, written one at a time.
     *
     * saveSetting is a read of the whole record, a change and a write back, so
     * two of them in flight at once lose one of the changes -- and these two go
     * off together: a draw writes the read-mark of the card it shows and the
     * place it stands on. A queue of our own is enough for that, since nothing
     * else writes these two keys. (A third, `onboarding`, was the switch in the
     * settings until 6 December 2026; what older settings hold under it is
     * read by nobody.)
     */
    let writing = Promise.resolve();

    function save(key, value) {
        const next = () => saveSetting(key, value);

        writing = writing.then(next, next);

        return writing;
    }

    // settings.onboardingRead: the ids of the cards already drawn for this
    // reader. The one fact here that cannot be derived from anything else —
    // reading leaves no mark on the data — so it is written down, and "Clear
    // data" takes it with everything else, which is right: a shelf that has been
    // reset is a shelf nobody has been shown anything on.
    const read = new Set();

    /*
     * settings.onboardingAt: the card the reader was last left looking at.
     *
     * Written down because closing the popup is not an answer to anything. A
     * strip of cards is read a few at a time -- the popup is shut by a
     * click anywhere else on the screen, and a game page is a navigation away
     * and back -- and a booklet that falls open at page one every time is one
     * nobody gets to the end of.
     *
     * The id and not the number. Cards come and go by what gets written here
     * later -- the corner's went on 6 December 2026; an index is a promise
     * about the shape of a list, and this is a promise about one card.
     */
    let at = null;

    /*
     * Whether the strip is on this screen, and which card it stands on. Both
     * decided once and then kept for the life of the page.
     *
     * Once, because the answer must not change under the reader. Drawing a card
     * marks it read, so a strip that asked the question again on every redraw
     * would vanish the moment anything else on the screen changed — the sound
     * being muted, a form being opened — and it would do it while the card was
     * being read. In the popup the page is rebuilt on every navigation anyway,
     * so "the life of the page" is one visit: the strip retires on the way back
     * from a game, which is a screen the reader is arriving at rather than one
     * they are looking at.
     */
    let live = null;
    let place = 0;

    /*
     * The strip turns forward by itself as flashcards are answered (the owner,
     * 27 December 2026): the second card after two answers, the third after
     * four, the fourth -- the summary, with the ring of the day -- after six.
     * Repeats of one card count as well. Only forward, and only as a mark is
     * passed: a reader who has paged further is not taken back, and one who
     * has paged back to read again is not taken away until the next mark.
     *
     * A card of the catalog's words opened counts as an answer does (1 January
     * 2027): a card asks nothing since then, and a new player answers nothing
     * until a game is found. They are counted on the device
     * (settings.cardsOpened), and a card put back turns the strip there and
     * then, where it passes a mark (cardOpened).
     *
     * The mark passed last is written down (settings.onboardingAuto), so that a
     * page opened again does not turn the strip a second time for it. Where
     * nothing is written -- a reader from before -- the marks already passed
     * count as passed, and nothing turns.
     */
    const AUTO_MARKS = [2, 4, 6];
    let autoStep = null;
    let cardsOpened = 0;

    const answersGiven = () => store.allSets().reduce((n, set) => (set.tray || set.traybank ? n
        : n + (set.words || []).reduce((m, w) => m + ((w.repetitions && w.repetitions.length) || 0), 0)), 0);
    const stepFor = (count) => AUTO_MARKS.filter(mark => count >= mark).length;
    const stepNow = () => stepFor(answersGiven() + cardsOpened);

    /*
     * Which way the last arrow went, so the card comes in from that side.
     *
     * Spent by the draw that follows it and not kept: the catalog redraws itself
     * for its own reasons -- a sound muted, a form opened -- and a card that
     * slid in again on every one of those would be a page turning by itself.
     */
    let turn = 0;

    /*
     * What the app promises the people who are here now. Said in the "All
     * games" dialog as well until 29 October 2026, when the dialog went, with
     * a second line after it -- "More games to help you remember words are
     * coming soon" -- that the card left out: it is about games that are
     * coming, and the game that is coming is a tile on every set's row now.
     *
     * The words are in i18n.js with the rest of what the cards say.
     */

    // Has anything, anywhere, ever been answered. Asked of the words rather than
    // kept as a flag, so it answers itself: the first repetition ever recorded
    // opens the card about colours, and clearing the data closes it again.
    function answered() {
        return store.sets().some(set =>
            (set.words || []).some(w => w.repetitions && w.repetitions.length > 0));
    }

    /* ------------------------------------------------------------------ *
     *  Pieces the cards are built out of
     * ------------------------------------------------------------------ */

    // The body text of every card, and the one size it is set in: the iOS
    // design draft's subhead under the large title, 15 at 350/390, upright and
    // in the muted grey (the owner, 5 December 2026; 11.8 semibold italic on a
    // tinted card until then). Muted rather than the ink the heading is in:
    // this is prose over a shelf of word sets, and the sets are what the
    // screen is for.
    const text = (html) => `<span style="font-size: 13.5px; font-weight: 400; line-height: 1.35; color: ${look.body};">${html}</span>`;

    const note = (html) => `<span style="font-size: 11.3px; font-weight: 600; line-height: 1.3; color: ${look.body};">${html}</span>`;

    /*
     * A bubble standing in for the ones on the cards below, at the size they are
     * drawn there. The whole job of the colours card is recognising the thing
     * outside it, and a swatch shrunk to fit a sentence is a swatch that has to
     * be matched up rather than simply seen.
     */
    /*
     * Except where the word itself does not fit. Four of these and three arrows
     * are measured to the width of the card with a word of four letters in them,
     * and "слово" at that size already pushes the row out of it. Five letters and more
     * give up the side padding and a size, which is the smallest change that keeps
     * four of them on the card, and the one bubble on the screen that is a
     * picture of the others can afford it.
     *
     * In the bubbles' own shape -- see bubble-uneven in app.css.
     */
    const chip = (fill, ink, extra) => {
        const word = tr('onbWord');
        const long = word.length > 4;

        return `<span class="bubble-uneven" style="display: inline-flex; align-items: center; justify-content: center; --bubble: ${fill}; color: ${ink}; padding: 5.1px ${long ? 4.3 : 8.5}px; font-size: ${long ? 10.8 : 13.3}px; font-weight: 800; line-height: 1.15; ${extra || ''}">${word}</span>`;
    };

    /*
     * Drawn rather than typed. The arrow in a font is set on its own
     * sidebearings — space to its left and right that belongs to it and cannot
     * be taken back — and three of those are most of what makes this row too
     * wide. A path is exactly as wide as the mark.
     *
     * It leans and the shaft bends, because the row it joins is bubbles with
     * rounded corners and a hand-drawn line belongs among them better than a
     * ruled one. The head is the last two strokes of the same gesture rather
     * than a filled triangle, for the same reason.
     */
    const ramp = () => look.ramp || tokens.stages();

    const arrow = (extra) => `<svg width="13" height="10" viewBox="0 0 13 10" fill="none"
        stroke="${look.body}" stroke-width="1.5" stroke-linecap="round"
        stroke-linejoin="round" aria-hidden="true" style="flex: none; display: block; ${extra || ''}">
        <path d="M1.1 6.1c2.3-1 4.8-1.3 7.6-.9" />
        <path d="M6.3 2.9 9.2 5.1 6.1 7.4" />
    </svg>`;

    /*
     * The rungs shown on the colours card, and they are not evenly spaced.
     *
     * Stage 2 is why. It is what a word wears after one right answer — the first
     * change anybody ever sees — so it earns a place beside the stone it came
     * from rather than being averaged away into the middle of the arc. The rest
     * is ends and a middle.
     *
     * Four of them, because four bubbles and three arrows are what fits the
     * width of this card, and because the arrows gave up the room rather than
     * the bubbles: an arrow is a direction and reads at any size, while a bubble
     * that has shrunk is no longer the thing it is standing in for.
     */
    const RUNGS = [0, 2, 8, 14];

    /*
     * A fade, handed out down a card so that its parts arrive one after
     * another rather than all at once.
     *
     * A card that is a list of things -- four rungs with arrows between them,
     * three rows of legend -- is read in the order it is written, and arriving
     * in that order is the cheapest way of saying so. Landing together, the four
     * colours are a palette; landing left to right, they are a word getting
     * older, which is the whole of what that card has to say.
     *
     * The step is short enough that the run is one movement and not a queue.
     * Thirty in front of all of it, which is less than a blink: it is not a
     * pause, it is the first thing not being already there when the card is.
     * Twice as quick since the catalog's mockup of December 2026 -- 140 a
     * part, 45 apart; 220 and 90 after 60 until then.
     */
    const AFTER = (i) => `animation: onb-mark 140ms ease-out ${30 + i * 45}ms both;`;

    /*
     * No card draws arrows any more. The first one had two until 6 December
     * 2026, off the word "this" and to the New set button, and the card about
     * the corner of the window one up to that corner until the corner itself
     * went the same day -- the width is set in the settings now (the owner).
     */

    /* ------------------------------------------------------------------ *
     *  The cards
     * ------------------------------------------------------------------ */

    /*
     * In the order they are shown, which is the order they come true in.
     *
     * `moment` is when the card has something to say that is on the screen:
     * two of them are always true — what the app is, and what it promises —
     * and the one between waits for the colours it is about.
     *
     * The corner of the window had a card between those, waiting for a game
     * to have been opened and shown only where there is a mouse, until the
     * corner went on 6 December 2026: the width is set in the settings now.
     *
     * What a bubble says besides its colour, and what the dots under the word
     * are, had a card each until 4 November 2026: the menu behind the eye on a
     * set's card names them now, the marks drawn beside their names, and it is
     * there when the reader wants to know (the owner's call).
     */
    const CARDS = [
        {
            id: 'start',
            moment: () => true,
            title: () => tr('onbStartTitle'),
            // The two things the app is made of each in a colour of its own (the catalog's mockup, December 2026):
            // marked in each language's sentence, where it names them
            body: () => text(tr('onbStartBody', { this: tr('onbThis') })
                .replace(/<rep>(.*?)<\/rep>/, (all, words) => `<span style="color: ${look.dark ? '#7cc4ff' : '#1f6fc2'};">${words}</span>`)
                .replace(/<game>(.*?)<\/game>/, (all, words) => `<span style="color: ${look.dark ? '#c4a6ff' : '#7a4fd1'};">${words}</span>`))
        },
        {
            id: 'colours',
            moment: answered,
            title: () => tr('onbColoursTitle'),
            body: () => {
                const stage = ramp();

                // Rung, arrow, rung, arrow: the pieces in the order they are
                // drawn, which is also the order they arrive in.
                const ladder = [];

                // What each rung asks of one, under it (the catalog's mockup, December 2026): the second waits -- it
                // wears the plate of a running timer, as a word on a set does -- and the third is ready to be
                // repeated, and hops as such words do. The hop is on a box of its own: the word itself has the fade
                // of its arrival for its animation
                const NOTES = [tr('onbNew'), tr('onbWait'), tr('onbRepeat'), `${tr('onbLearned')}!`];

                RUNGS.forEach((s, i) => {
                    if (i) ladder.push(arrow(AFTER(ladder.length)));

                    const plate = i !== 1 ? '' : `<span class="bubble-timer-badge" style="position: absolute; left: 50%; bottom: -5px; translate: -50% 0; font-size: 9.2px; font-weight: 800; line-height: 1; padding: 1px 3.6px; border-radius: 10.2px; white-space: nowrap; letter-spacing: -0.2px; border: 1px solid ${look.timerEdge}; background: ${look.timerPaper}; color: ${look.timerInk}; ${AFTER(ladder.length)}">${look.timer ? look.timer() : ''}</span>`;
                    const hop = i === 2 ? ` animation: bounce ${look.bounce}ms ease-in-out infinite;` : '';

                    ladder.push(`<span style="position: relative; display: inline-flex;"><span style="display: inline-flex;${hop}">${chip(stage[s].fill, stage[s].ink, AFTER(ladder.length))}</span>${plate}<span style="position: absolute; top: calc(100% + 5.1px); left: 50%; translate: -50%; white-space: nowrap; ${AFTER(ladder.length)}">${note(NOTES[i])}</span></span>`);
                });

                // A line saying what the rungs are, and the rungs close together in a row of their own width at the
                // left edge, in line with the heading (spread to both edges until the mockup), the words under them
                return `${text(tr('onbEvery'))}
                    <div style="width: fit-content; max-width: 100%; margin: 6.8px 0 0;">
                        <div style="display: flex; align-items: center; justify-content: flex-start; gap: 6px; padding-bottom: 20px;">${ladder.join('')}</div>
                    </div>`;
            }
        },
        {
            /*
             * One word of the heading in the mint, and it is the word the card
             * is about: everything else on this card is the condition on it.
             * The strip is the app talking about itself in a quiet voice, so
             * there is nothing else here to compete with a single coloured
             * word.
             *
             * The mint rather than the coral, because the two are not
             * interchangeable here: coral is the colour of the thing to press
             * and of the answer that was wrong, mint of progress and of what
             * went right -- see `ok` in tokens.js. This word is good news and
             * nothing to press, which is the mint's half of that pair.
             *
             * The heading is built rather than written out, for the reason the
             * bodies are: a card that names a colour has to be made when the
             * colours are known, and the strip is handed those -- see setLook.
             */
            id: 'free',
            moment: () => true,
            title: () => tr('onbFreeTitle', { free: `<span style="color: ${look.ok};">${tr('onbFreeWord')}</span>` }),
            body: () => text(tr('onbPromise'))
        },
        {
            /*
             * The calendar, the piggy bank and the gifts -- see calendar.js
             * (the owner, 9 December 2026; a picture of it from the day
             * before). No large title: it has its own heading inside, beside
             * the word today earns. Due from the start, since the ring is on it
             * from the first day (1 January 2027; once something had been
             * answered until then); and wired up after it is drawn (`mount`),
             * since it scrolls and is pressed.
             *
             * Not a card of the onboarding's funnel -- see remember: it is no
             * help card, and the analytics are a stage of their own.
             */
            id: 'calendar',
            untracked: true,
            moment: () => true,
            title: null,
            body: () => calendar.html(look),
            // As tall as it is once it holds the calendar and the bank: the strip is that tall from the start
            measure: () => calendar.html(look, false, true),
            mount: (root) => calendar.mount(root),
            // (on the day of a gift or of the calendar, and back from a game, for the ring to draw in what it added)
            urgent: () => calendar.giftReady() || calendar.justPlayed()
        }
    ];

    /* ------------------------------------------------------------------ *
     *  Drawing it
     * ------------------------------------------------------------------ */

    const STEP = (back) => `<svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: block;">
        <path d="${back ? 'M6.6 1.6 1.6 7.5 6.6 13.4' : 'M2.4 1.6 7.4 7.5 2.4 13.4'}" />
    </svg>`;

    /*
     * An arrow either side of the dots, and where there is nothing to turn to
     * there is no arrow: the first card has only the one on the right, the last
     * only the one on the left. Hidden rather than taken out, so that the dots
     * stand still as the cards turn.
     *
     * In a row of their own under the prose, centred, since 6 December 2026:
     * the heading they stood beside became the large title, and the title
     * keeps the whole width of the column -- see paint. Before that, from 5
     * December, at the end of the heading's row, and until then the press was
     * the whole side of the card.
     *
     * Seen only while the pointer is over that row, the same day (the owner):
     * a swipe across the strip is the way to turn a card now -- see
     * swipeable -- and the arrows are for a mouse, which cannot swipe. Where
     * nothing hovers they are not there at all, pressable or not. See onb-nav
     * in app.css.
     *
     * Hung under the strip since 9 December 2026 (the owner), taking no room
     * of the column: the list's heading stands its own 19.7 under the card,
     * as it does under the strip of the calendar draft (variant 43), and the
     * row hangs down into that gap. In the row it was, 3.4 under the card, the
     * dots all but touched the dashed line round the calendar's bank, and the
     * heading stood 24 lower than in the draft. The dots' middle is NAV_DROP
     * under the card, which moves the dots and nothing else: 17 at first,
     * half way between the foot of that line, 5 under it, and the capitals of
     * the heading, 29 under it; 21 the same day (the owner), a little nearer
     * the heading than the line. Only as wide as the arrows and the dots, so
     * that it lies over as little of the heading's row as it can.
     */
    const NAV_DROP = 21;

    const step = (back, off) => `<button class="onb-step" data-back="${back ? 1 : 0}" data-press="${back ? 'back' : 'next'}"
        aria-label="${tr(back ? 'onbPrevCard' : 'onbNextCard')}"${off ? ' tabindex="-1" aria-hidden="true"' : ''}
        style="display: inline-flex; align-items: center; justify-content: center; width: 20.5px; height: 20.5px; flex: none;
        padding: 0; background: transparent; border: none; color: ${look.softColor}; cursor: pointer;${off ? ' visibility: hidden;' : ''}">${STEP(back)}</button>`;

    /*
     * How many cards there are and which one this is: a dot for each (the
     * owner's call, 4 November 2026), the one standing here in the muted ink,
     * the rest faint. Not pressable: the arrows either
     * side are what turns a card, and a target this small would only be
     * something to miss.
     */
    const PIP = 4.4;

    const pips = (count, here) => `<span class="onb-pips" role="img" aria-label="${tr('onbCardOf', { n: here + 1, of: count })}" style="display: inline-flex; align-items: center; gap: 4.3px; padding: 0 1.7px; pointer-events: none;">
            ${Array.from({ length: count }, (_, i) => `<span style="display: block; width: ${PIP}px; height: ${PIP}px; border-radius: 50%; background: ${look.softColor}; opacity: ${i === here ? 1 : 0.3};"></span>`).join('')}
        </span>`;

    /*
     * How long the card takes to grow or shrink into the next card's height.
     *
     * Two hundred, which is a little longer than the page turn inside it (180,
     * see onb-turn): the words are already the new card's while the box is
     * still becoming it, and a box that finished first would have waited for
     * them.
     */
    const GROW = 200;

    /*
     * The height of the card, eased from the height the last one had.
     *
     * The cards are different heights -- a legend of three rows is not a
     * sentence and neither is a drawn bubble -- and every page turn moved the
     * whole shelf under the strip by the difference, in one frame. The turn is
     * 180ms of the words sliding; the shelf jumping in the middle of it is the
     * one thing in that movement nobody asked for.
     *
     * Written in the browser's own numbers at both ends -- getComputedStyle
     * gives the height the box actually has, which is the content box here, and
     * reading the old card while its own transition is still running starts the
     * new one from wherever it had got to rather than from where it was going.
     *
     * Clipped while it moves, and only while it moves. A box that is still
     * growing has the new card's full height of content in it already, and
     * without the clip the last lines of it would stand outside the card on the
     * page.
     */
    function settle(card, was) {
        const now = getComputedStyle(card).height;

        // Within a pixel is no change: the strip holds one height for every card (see `tallest`), and a fraction of a
        // pixel between two of them started the clip all the same, cutting the card's bottom edge for a moment
        if (!was || Math.abs(parseFloat(was) - parseFloat(now)) < 1) return;

        card.style.height = was;
        card.style.overflow = 'hidden';

        // The old height has to be the browser's idea of the current one before
        // the new one is asked for, or there is nothing to move between.
        void card.offsetHeight;

        card.style.transition = `height ${GROW}ms ease-out`;
        card.style.height = now;

        setTimeout(() => {
            card.style.transition = '';
            card.style.height = '';
            card.style.overflow = '';
        }, GROW + 40);
    }

    /*
     * A heading, which is a plain string on every card but one.
     *
     * The exception is the card with a coloured word in it, and it is written
     * as a function for the reason every body is: the strip is handed its
     * colours rather than knowing them -- see setLook -- so anything naming one
     * has to be built at the moment of drawing and not at the moment this file
     * is read.
     */
    const heading = (card) => (typeof card.title === 'function' ? card.title() : card.title);

    function paint(strip, cards) {
        const card = cards[place];
        const from = turn;

        // Measured before the card it belongs to is thrown away. Empty on the
        // first paint of a strip, which is a card arriving rather than one card
        // becoming another -- and a card that grew out of nothing on every
        // redraw of the catalog would be a strip that never stood still.
        const standing = strip.querySelector('.onb-card');
        const was = standing ? getComputedStyle(standing).height : '';

        turn = 0;

        mark(card);
        remember(card);

        /*
         * The card's title is the screen's large title, since 6 December 2026
         * (the owner): set where the iOS design draft has "Today", at its size
         * -- 34 of 390, 30.5 here -- and turning with the card. The titles were
         * written short for it: each fits the column on one line at this size
         * in every language, with some room over for the wider system fonts of
         * the phones. Under it the prose, in the page's muted grey and upright,
         * and under the card the arrows and the dots, out of the flow -- see
         * NAV_DROP. Beside the card rather than in it, so that the clip the
         * card wears while it grows (settle) does not take them away.
         *
         * No card around any of it since 5 December 2026: until then it was a
         * hairline card tinted blue and set in italic, the app talking about
         * itself in the margin; `.onb-card` kept the name. In from the edge by
         * the 3.6 the draft keeps its title in from the cards.
         */
        const enter = from ? ` --onb-from: ${from > 0 ? 10 : -10}px; animation: onb-turn 180ms ease-out;` : '';

        tallest = measure(strip, cards);
        strip.innerHTML = `${cardHtml(card, enter)}${navHtml(cards)}`;

        settle(strip.querySelector('.onb-card'), was);

        if (card.mount) card.mount(strip.querySelector('.onb-body'));

        wire(strip, cards);
    }

    /*
     * The strip is as tall as its tallest card, whichever card stands (the
     * catalog's mockup, December 2026): the height does not move between
     * cards, and nothing under the strip with it. Every card is drawn once in
     * a hidden copy of the strip's width and measured -- the calendar's card
     * as it is with the calendar and the bank in it, even before it holds them
     * (see `measure` on it), so that the strip does not grow the day it does.
     * A card with a heading keeps the heading and the text in the middle of
     * that height, and so does the day alone; the calendar fills it and stands
     * at the top.
     */
    let tallest = 0;

    function measure(strip, cards) {
        const ghost = document.createElement('div');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.style.cssText = 'position: absolute; left: 0; top: 0; width: 100%; visibility: hidden; pointer-events: none; z-index: -1;';
        strip.append(ghost);

        let most = 0;
        cards.forEach(card => {
            const title = heading(card);
            ghost.innerHTML = `<div class="onb-card" style="position: relative; padding: 0 0 0 3.6px;">
                ${title ? `<h2 class="onb-title" style="margin: 0; font-size: 30.5px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em;">${title}</h2>` : ''}
                <div class="onb-body" style="${title ? 'margin-top: 5.1px;' : ''}">${(card.measure || card.body)()}</div>
            </div>`;
            most = Math.max(most, parseFloat(getComputedStyle(ghost.firstElementChild).height) || 0);
        });

        ghost.remove();
        return most;
    }

    // A card as the strip draws it, standing or coming in: its heading, if it has one, and its body
    const CENTRE = ' display: flex; flex-direction: column; justify-content: center;';

    function cardHtml(card, enter) {
        const title = heading(card);
        const html = card.body();

        // The day alone -- the calendar's card before it holds the calendar -- in the middle of the strip's height
        const alone = !title && html.includes('cal-day-alone') ? ` min-height: ${tallest}px; display: flex; align-items: center;` : '';

        return `<div class="onb-card" style="position: relative; padding: 0 0 0 3.6px; min-height: ${tallest}px;${title ? CENTRE : ''}">
                ${title ? `<h2 class="onb-title" style="margin: 0; font-size: 30.5px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em; color: ${look.heading};${enter || ''}">${title}</h2>` : ''}
                <div class="onb-body" style="${title ? 'margin-top: 5.1px;' : ''}${alone}${enter || ''}">${html}</div>
            </div>`;
    }

    const navHtml = (cards) => `<div class="onb-nav" style="position: absolute; top: 100%; left: 3.6px; right: 0; width: fit-content; margin: ${NAV_DROP - 20.5 / 2}px auto 0; display: flex; align-items: center;">
                ${step(true, place === 0)}${pips(cards.length, place)}${step(false, place === cards.length - 1)}
            </div>`;

    function wire(strip, cards) {
        strip.querySelectorAll('.onb-step').forEach(btn => btn.addEventListener('click', () => {
            go(strip, cards, btn.dataset.back === '1' ? -1 : 1);
        }));
    }

    /*
     * Cards are turned by sliding, and a swipe is that slide held in the hand
     * (the catalog's mockup, December 2026; until then the new card was drawn
     * in place, its words sliding in a little).
     *
     * The card standing goes off to the left -- to the right, going back --
     * and the next comes in from the other side, by itself in SLIDE ms for an
     * arrow. A finger, or a mouse dragged, takes hold of the same movement:
     * the card follows it across and the neighbour comes in a card's width
     * off and moves with it; let go past a quarter of the width, or in a quick
     * flick, and the turn is finished from where it was left at the speed it
     * was going; short of that, the cards go back. Past either end the card
     * gives a third of the way, and goes back.
     *
     * The card that came in stays where it stands, and is wired up as the
     * card (arrive): drawn again, the calendar and the bank under it were
     * rebuilt on the last frame, their scrolls back at the start for a moment.
     */
    const SLIDE = 260;
    let sliding = false;

    // The card a turn brings in: drawn and mounted beside the strip's card, a card's width off to one side
    function neighbour(strip, card) {
        const ghost = document.createElement('div');

        ghost.className = 'onb-ghost';
        ghost.setAttribute('aria-hidden', 'true');
        ghost.style.cssText = 'position: absolute; left: 0; top: 0; width: 100%; pointer-events: none;';
        ghost.innerHTML = cardHtml(card, '');
        strip.append(ghost);

        // Mounted before the slide and not after it: the calendar scrolls to its page and the bank to its end only by
        // the mount, and a card that came in without them went through all of it on the last frame
        if (card.mount) card.mount(ghost.querySelector('.onb-body'));

        return ghost;
    }

    // One card on, or one back, from where the cards stand (`from`, in the strip's own pixels: 0 for an arrow) to the
    // end of the turn; with `dir` 0, back to where they were. `speed` is the hand's, in pixels a millisecond
    function slide(strip, cards, dir, from, ghosts, speed) {
        const standing = strip.querySelector('.onb-card');
        const width = strip.offsetWidth;
        const to = dir === 0 ? 0 : -dir * width;
        const move = Math.abs(to - from);
        const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1
            : Math.max(110, Math.min(SLIDE, move / width * SLIDE, speed ? move / speed : SLIDE));
        const moving = [[standing, 0]];

        if (ghosts.next) moving.push([ghosts.next, width]);
        if (ghosts.prev) moving.push([ghosts.prev, -width]);

        sliding = true;
        strip.style.overflowX = 'clip';

        moving.forEach(([el, base]) => el.animate([
            { transform: `translateX(${base + from}px)` },
            { transform: `translateX(${base + to}px)` }
        ], { duration, easing: 'ease-out', fill: 'forwards' }));

        // By a timer rather than the animation's end, which a page out of sight never reaches
        setTimeout(() => {
            moving.forEach(([el]) => {
                el.getAnimations().forEach(run => run.cancel());
                el.style.transform = '';
            });
            strip.style.overflowX = '';
            sliding = false;

            const arrived = dir > 0 ? ghosts.next : dir < 0 ? ghosts.prev : null;
            [ghosts.next, ghosts.prev].forEach(ghost => { if (ghost && ghost !== arrived) ghost.remove(); });

            if (dir === 0) return;

            place = Math.min(Math.max(place + dir, 0), cards.length - 1);
            arrive(strip, cards, arrived);
        }, duration + 20);
    }

    // The card that has slid in becomes the strip's card where it stands: the old one goes, and the new is given what
    // paint gives a card -- the mark of reading, and the arrows and the dots of its place
    function arrive(strip, cards, ghost) {
        const card = cards[place];
        const nav = strip.querySelector('.onb-nav');

        if (!ghost || !nav) {
            if (ghost) ghost.remove();
            paint(strip, cards);
            hint(strip, cards);
            return;
        }

        mark(card);
        remember(card);

        // The card is not taken out of the copy it came in: a node moved loses its scroll offsets (the calendar went back
        // to its first page). The copy takes the place of the old card in the flow
        strip.querySelector('.onb-card').remove();
        ghost.className = 'onb-arrived';
        ghost.removeAttribute('aria-hidden');
        ghost.style.cssText = 'position: relative;';
        nav.outerHTML = navHtml(cards);
        wire(strip, cards);
        hint(strip, cards);
    }

    /*
     * To show that the strip goes sideways (the catalog's mockup, the owner,
     * 30 December 2026): a moment after a card comes to stand it drives a
     * quarter of the way left, the next one peeking in from the right, holds
     * there a moment, and both go back. Each of the cards before the summary
     * of the day, once a load (the owner, 1 January 2027: the first one only
     * until then) -- as the strip opens on it, or turns to it by itself as the
     * player goes (see AUTO_MARKS). Not the summary, which has nothing after
     * it; and none once the strip has been touched, by a finger, an arrow, a
     * key or a wheel: whoever has turned it knows it turns.
     */
    let touched = false;
    const hinted = new Set();
    let hintWaits = 0;

    function hint(strip, cards) {
        const card = cards[place];
        if (touched || !card || card.id === 'calendar' || place >= cards.length - 1 || hinted.has(card.id)) return;

        const spare = () => { touched = true; };
        ['pointerdown', 'wheel', 'keydown'].forEach(type => strip.addEventListener(type, spare, { once: true, passive: true }));

        clearTimeout(hintWaits);
        hintWaits = setTimeout(() => {
            if (touched || sliding || cards[place] !== card || hinted.has(card.id) || !strip.isConnected) return;
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

            const standing = strip.querySelector('.onb-card');
            const next = neighbour(strip, cards[place + 1]);
            const width = strip.offsetWidth;
            const reach = width * 0.24;

            // The next card stands off to the side from the first moment to the last, and not only while it moves: it
            // is drawn over the first one, and in the moment between the end of the move and its going it flashed
            // there (the owner, 1 January 2027)
            next.style.transform = `translateX(${width}px)`;

            hinted.add(card.id);
            sliding = true;
            strip.style.overflowX = 'clip';

            const moving = [[standing, 0], [next, width]];
            moving.forEach(([el, base]) => el.animate([
                { transform: `translateX(${base}px)`, easing: 'ease-in-out' },
                { transform: `translateX(${base - reach}px)`, offset: 0.42 },
                { transform: `translateX(${base - reach}px)`, offset: 0.56, easing: 'ease-in-out' },
                { transform: `translateX(${base}px)` }
            ], { duration: 1200, fill: 'forwards' }));

            // By a timer rather than the animation's end, which a page out of sight never reaches
            setTimeout(() => {
                next.remove();
                standing.getAnimations().forEach(run => run.cancel());
                strip.style.overflowX = '';
                sliding = false;
            }, 1220);
        }, 1200);
    }

    // One card on, or one back, and nothing past either end.
    function go(strip, cards, dir) {
        const next = Math.min(Math.max(place + dir, 0), cards.length - 1);

        if (next === place || sliding) return;

        const ghost = neighbour(strip, cards[next]);
        slide(strip, cards, dir, 0, dir > 0 ? { next: ghost } : { prev: ghost }, 0);
    }

    /*
     * A swipe across the strip turns the card, the way the arrows do (the
     * owner, 6 December 2026): left for the next, right for the one before,
     * as pages turn under a finger -- held in the hand since the catalog's
     * mockup (see slide).
     *
     * It starts when the finger has gone eight pixels sideways, and half as
     * far again sideways as up or down: anything more upright is the page
     * being scrolled, and the strip leaves that to the browser -- touch-action:
     * pan-y on the strip. A scroll that took the finger over shows up as a
     * pointercancel, which sends the cards back. A drag that begins on the
     * bank is the bank's: it scrolls sideways by itself.
     *
     * On the strip rather than on a card, because the card is drawn again on
     * every turn and the strip is not. The pointer is captured only once a
     * drag has begun: captured from the start, it would take the clicks away
     * from the arrows.
     */
    function swipeable(strip, cards) {
        let from = null;
        const zoomOf = () => strip.currentCSSZoom || 1;

        // Where the cards stand for a hand `off` pixels along: the card, and the neighbour it uncovers
        const follow = (off) => {
            const width = strip.offsetWidth;
            const has = off < 0 ? place < cards.length - 1 : place > 0;
            const shown = has ? off : off / 3;

            strip.querySelector('.onb-card').style.transform = `translateX(${shown}px)`;

            if (off < 0 && has && !from.ghosts.next) from.ghosts.next = neighbour(strip, cards[place + 1]);
            if (off > 0 && has && !from.ghosts.prev) from.ghosts.prev = neighbour(strip, cards[place - 1]);
            if (from.ghosts.next) from.ghosts.next.style.transform = `translateX(${width + shown}px)`;
            if (from.ghosts.prev) from.ghosts.prev.style.transform = `translateX(${-width + shown}px)`;
        };

        strip.addEventListener('pointerdown', (event) => {
            if (event.button > 0 || sliding) return;
            if (event.target.closest && event.target.closest('.bank-scroll')) return;
            from = { x: event.clientX, y: event.clientY, id: event.pointerId, dx: 0, started: false, ghosts: {}, last: { x: event.clientX, t: performance.now() }, speed: 0 };
        });

        strip.addEventListener('pointermove', (event) => {
            if (!from || event.pointerId !== from.id) return;

            from.dx = event.clientX - from.x;
            const dy = event.clientY - from.y;

            if (!from.started) {
                if (Math.abs(from.dx) < 8 || Math.abs(from.dx) < 1.5 * Math.abs(dy)) return;

                from.started = true;
                strip.style.overflowX = 'clip';
                strip.style.userSelect = 'none';
                try { strip.setPointerCapture(event.pointerId); } catch (e) { /* the pointer is gone */ }
            }

            const now = performance.now();
            if (now - from.last.t > 30) {
                from.speed = (event.clientX - from.last.x) / (now - from.last.t) / zoomOf();
                from.last = { x: event.clientX, t: now };
            }

            follow(from.dx / zoomOf());
        });

        const end = (event, cancelled) => {
            if (!from || event.pointerId !== from.id) return;

            const held = from;
            from = null;
            if (!held.started) return;

            strip.style.userSelect = '';

            const off = held.dx / zoomOf();
            const exists = off < 0 ? place < cards.length - 1 : place > 0;

            // A quarter of the width, or a flick quick enough the same way, finishes the turn
            const flick = Math.abs(held.speed) > 0.35 && Math.sign(held.speed) === Math.sign(off);
            const commit = !cancelled && exists && (Math.abs(off) > strip.offsetWidth / 4 || flick);

            slide(strip, cards, commit ? (off < 0 ? 1 : -1) : 0, exists ? off : off / 3, held.ghosts, commit ? Math.abs(held.speed) : 0);
        };

        strip.addEventListener('pointerup', (event) => end(event, false));
        strip.addEventListener('pointercancel', (event) => end(event, true));

        /*
         * Two fingers on a touchpad: a sideways swipe comes as wheel events with
         * a deltaX, and enough of it turns the card, once. The events go on for
         * a second after the fingers are lifted (the momentum) and die away
         * unevenly, so the size is smoothed, and a new swipe is taken for one
         * only when that size has come up well over the lowest it fell to, at
         * least a slide after the turn -- or when the fingers have gone the
         * other way two steps running. Anything less is the tail of the swipe
         * that turned the card, which two cards had come out of. Up and down is
         * the page's, and sideways over the bank is the bank's.
         */
        let swept = 0;
        let spent = false;
        let quiet = 0;
        let trough = Infinity;
        let smooth = 0;
        let way = 0;
        let turnedAt = 0;
        let against = 0;

        strip.addEventListener('wheel', (event) => {
            if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
            if (event.target.closest && event.target.closest('.bank-scroll')) return;

            event.preventDefault();
            clearTimeout(quiet);
            quiet = setTimeout(() => { swept = 0; spent = false; trough = Infinity; smooth = 0; against = 0; }, 180);

            const size = Math.abs(event.deltaX);
            const now = performance.now();
            smooth = smooth * 0.6 + size * 0.4;

            if (spent) {
                if (now - turnedAt > 120) trough = Math.min(trough, smooth);
                against = Math.sign(event.deltaX) !== way ? against + 1 : 0;

                if (now - turnedAt >= 320 && (smooth >= trough * 2 + 14 || (against >= 2 && size > 12))) {
                    spent = false;
                    swept = 0;
                    trough = Infinity;
                    against = 0;
                }
            }

            if (spent || sliding) return;

            swept += event.deltaX;
            if (Math.abs(swept) < 50) return;

            way = Math.sign(swept);
            spent = true;
            turnedAt = now;
            trough = Infinity;
            against = 0;
            swept = 0;
            go(strip, cards, way > 0 ? 1 : -1);
        }, { passive: false });
    }

    /*
     * Drawn is read, from the moment there is something to see.
     *
     * A card the reader paged past without looking at is a card they were shown,
     * which is all this mark has ever claimed — and a strip standing on the same
     * card for ever because nobody pressed an arrow is the thing it exists to
     * prevent.
     *
     * Before its moment, nothing is written. The colours card read on the first
     * evening is a ladder beside an empty shelf: it was looked at, and it has
     * still not been shown the thing it is about, so it keeps its right to turn
     * up by itself on the day there are colours out there.
     */
    function mark(card) {
        if (read.has(card.id) || !card.moment()) return;

        read.add(card.id);
        save('onboardingRead', Array.from(read));
    }

    /*
     * And where they are, written down as soon as they are there rather than on
     * the way out: there is no way out to hang it on. A popup is closed by a
     * click somewhere else entirely, and the page is simply gone.
     *
     * Only when it changes, because the catalog redraws itself for its own
     * reasons -- a sound muted, a form opened -- and each of those comes through
     * here with the same card standing in the same place.
     */
    function remember(card) {
        if (at === card.id) return;

        at = card.id;
        save('onboardingAt', at);

        // Which cards are reached, and in what order, is the onboarding's
        // funnel -- see docs/BACKEND.md. The calendar is no card of it.
        if (!card.untracked) track('onb_show', card.id);
    }

    // Every card, and not "every card that is due": the strip is a booklet and
    // the arrows go through the whole of it. (Every card this device could
    // show while the corner's card was one only a mouse got.)
    function here() {
        return CARDS;
    }

    /*
     * Whether the strip is on the screen, and where it opens — the question that
     * is asked once a page.
     *
     * It is on the screen unless it was sent away. That is the whole of the
     * first half now: the strip used to take itself off once everything due had
     * been read, and the reader is the one who decides that -- see the head of
     * this file, where the two things it replaced are what the old rule was
     * copied from.
     *
     * Where it opens has three answers, in this order.
     *
     * The card the reader was left on, if that card is still unread: it is the
     * page they had open, and nothing it has to say has been said yet. This is
     * the whole of what the memory is for -- the cards are not read in one
     * sitting, and a booklet that falls open at page one every time is one
     * nobody finishes.
     *
     * Otherwise the first unread card whose moment has come, which is the rule
     * the strip is built on: the colours the moment there are colours on the
     * screen, the corner the moment a game has been drawn at some width.
     * Having read the card they stopped on, the reader is done with it, and
     * what is left is whatever the strip is up for today.
     *
     * And failing that, where they were anyway -- a strip with nothing due
     * still stands, and the last card read is still better than the first card
     * written. Nought is for a reader with no page of their own: the first
     * visit.
     */
    function decide(cards) {
        if (live !== null) return;

        // The first card with something to say that has not been said: what the
        // strip is here for today, if anything.
        const due = cards.findIndex(card => !read.has(card.id) && card.moment());
        const kept = cards.findIndex(card => card.id === at);

        live = cards.length > 0;

        // A card that has to be seen today comes first: the calendar on the
        // day of a gift, which is taken by opening the app, and back from a
        // game, whose answers its ring draws in -- see calendar.js.
        const urgent = cards.findIndex(card => card.urgent && card.urgent());

        place = urgent >= 0 ? urgent
            : kept >= 0 && !read.has(cards[kept].id) ? kept
                : due >= 0 ? due
                    : Math.max(0, kept);

        turn = 0;
    }

    /* ------------------------------------------------------------------ *
     *  What the catalog uses
     * ------------------------------------------------------------------ */

    // Everything the strip wears, from the catalog's own palette: it is the top
    // of the page and wears the page's colours. `ramp` and
    // `bounce` are the bubbles' own colour scale and the tempo of their hop,
    // which the colours card is a legend for, and `ok` is the app's mint, which
    // one word of one heading is written in.
    onboarding.setLook = (value) => { look = value || {}; };

    /*
     * Handed in once per arrival at this screen -- at boot, and again when the
     * browser's Back button serves the catalog out of the bfcache -- which is
     * also the one moment the question below should be asked again. A page
     * restored whole has the same `live` it was frozen with, and a game played
     * in between is exactly what opens the next card.
     */
    onboarding.setSession = () => {
        live = null;
    };

    onboarding.setSaved = (settings) => {
        at = (settings && settings.onboardingAt) || null;
        autoStep = settings && Number.isInteger(settings.onboardingAuto) ? settings.onboardingAuto : null;
        cardsOpened = settings && Number.isInteger(settings.cardsOpened) ? settings.cardsOpened : 0;

        read.clear();
        ((settings && settings.onboardingRead) || []).forEach(id => read.add(id));

        live = null;
    };

    /*
     * Draw the strip, or draw nothing. Between the header and the list's
     * heading, which is where it is called from — see render in catalog.js.
     *
     * Nothing under it. What stands between the strip and the first set is the
     * list's own 6.8, because adjacent margins down a block column collapse to
     * the larger of the two and the list's is the larger — a number written
     * here would be invisible under 6.8 and a gap the cards below do not have
     * over it.
     *
     * Nought in particular rather than merely small, because the catalog pulls
     * this margin negative to slide the new-set form up over the strip, and
     * collapsing is not linear across zero: a margin that starts positive
     * spends the first pixels of that slide being collapsed away instead of
     * moving anything, which is a form growing while nothing under it stirs.
     * See coverStrip in catalog.js.
     *
     * In front of `before`, when given: the catalog draws the list's heading
     * first. Its top margin is the one "Today" had, the title standing where
     * that did.
     */
    onboarding.at = (parent, before) => {
        const cards = here();

        decide(cards);

        if (!live || cards.length === 0) return null;

        // A mark of the answers passed since the last one turns the strip on to its card, if it stands short of it
        const step = stepNow();
        if (autoStep === null) autoStep = step;
        if (step > autoStep) {
            autoStep = step;
            save('onboardingAuto', step);
            if (step > place) {
                place = step;
                turn = 1;
            }
        }

        place = Math.min(place, cards.length - 1);

        const strip = $(parent, `<div class="onb-strip" style="position: relative; margin: 3.4px 0 0; touch-action: pan-y;"></div>`);

        if (before) parent.insertBefore(strip, before);

        paint(strip, cards);
        swipeable(strip, cards);
        hint(strip, cards);

        return strip;
    };

    // A card of the catalog's words put back (see openWordCard): counted, and the strip on the screen slides on to the
    // card of a mark it passes, as the arrows turn it -- the catalog is not drawn again for it
    onboarding.cardOpened = () => {
        cardsOpened++;
        save('cardsOpened', cardsOpened);

        const step = stepNow();
        if (autoStep === null || step <= autoStep) return;

        autoStep = step;
        save('onboardingAuto', step);

        const strip = document.querySelector('.onb-strip');
        if (strip && live && step > place) go(strip, here(), step - place);
    };
}
onboarding();

/**
 * The "Flashcards" game: a set seen as a shelf of boxes, one box to a stage --
 * the Leitner box system, which is what the ladder in srs.js always was. Owns
 * its state, its palette and its drawing. Talks to the outside only through
 * store, and through page for navigation.
 *
 * Asked for by the owner on 20 November 2026, after two pictures of a craft
 * cabinet of card boxes: the boxes are not a second model of the set but the
 * same stages drawn as places, so nothing here decides where a card goes --
 * srs.js does, from the answers, and the card flies to wherever it says.
 */
function flashcards(container) {
    let state = getEmptyState();
    let palette = {};

    /*
     * `sessionPool` is the run: the cards taken out of the box the player
     * chose, one after another. Null on the shelf. The name and `sessionAt`
     * are what page.save reads for the analytics (see noteRun there).
     *
     * `wide` is the fifteen-box shelf, kept once it has been shown in this
     * session -- see layoutOf.
     */
    function getEmptyState() {
        return { selectedSetId: null, currentIndex: 0, isFlipped: false, hasBeenFlipped: false, sessionPool: null, sessionAt: null, allowEarly: false, wide: false };
    }

    const MINUTE = 60 * 1000;
    const HOUR = 60 * MINUTE;
    const DAY = 24 * HOUR;

    // Animations are skipped, not slowed, for somebody who has asked for less
    // motion: every one of them here is decoration on a change of state.
    const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = (ms) => (MOTION ? ms : 1);

    // Keyboard: ← turns the card over, → is done with this word
    const KEYS = ['ArrowLeft', 'ArrowRight'];

    let keyHandler = null;

    // One listener at a time, dropped by cleanup() when the screen goes away
    function bindKeys(onKey) {
        unbindKeys();
        keyHandler = (e) => {
            if (e.repeat || !KEYS.includes(e.code)) return;
            e.preventDefault(); // arrows would scroll the popup otherwise
            onKey(e.code);
        };
        window.addEventListener('keydown', keyHandler);
    }

    function unbindKeys() {
        if (keyHandler) window.removeEventListener('keydown', keyHandler);
        keyHandler = null;
    }

    /*
     * How big the word is, and how small it is allowed to get.
     *
     * A card holds one word and shows it to a person who may be holding the
     * phone at arm's length, so the word should be the thing in the room rather
     * than something sitting politely in the middle of a card with space all
     * round it.
     *
     * Not every word fits even here, and the card is not allowed to grow: an
     * index card is the size it is whatever is written on it. So the size is
     * where the fitting starts rather than where it ends.
     *
     * The floor is where the word stops being readable at arm's length. A line
     * that cannot fit even there is a line that was never going to fit — it
     * overflows, and overflowing is a better answer than a size nobody can read.
     */
    const WORD_SIZE = 30;
    const WORD_MIN = 12.8;

    /*
     * The speaker leads the line, as though it were its first letter.
     *
     * One place for it everywhere: this is what an option in the quiz has
     * always looked like, and a card and a question were each putting the same
     * icon somewhere else — a corner here, a corner there — so the one thing
     * that means "this can be heard" was in three places depending on what was
     * offering it.
     *
     * Sized in em, so it is a letter's worth of icon at whatever size the line
     * ends up: on a card that size is not known until the word has been fitted
     * to the face, and a speaker fixed in pixels would be half the line on a
     * long phrase and a speck on a short one.
     *
     * A letter's worth means a capital's worth, and two measurements decide what
     * that costs. The drawing fills two thirds of its own square — the 24-unit
     * path runs from y=4 to y=20 — and a capital in this face stands 0.7 of the
     * type size. So the box has to be larger than the type, not smaller, to put
     * the same height of ink on the line: 0.7 over two thirds.
     *
     * And it has to hang a little lower. An inline-flex box rests its bottom
     * edge on the baseline, so the empty sixth below the drawing would hold the
     * speaker up off the line; dropped by that sixth, its foot stands where the
     * foot of a capital stands.
     *
     * The gap is the same fraction of the icon that a quiz option leaves beside
     * its own: ten pixels against eighteen.
     */
    const SAY_INK = 2 / 3;
    const CAP_HEIGHT = 0.7;

    const round3 = (n) => Math.round(n * 1000) / 1000;

    const SAY_SCALE = round3(CAP_HEIGHT / SAY_INK);
    const SAY_DROP = round3((1 - SAY_INK) / 2);

    const SAY_LEAD = `margin-top: 0; margin-right: 0.55em; font-size: ${SAY_SCALE}em; vertical-align: -${SAY_DROP}em;`;

    /*
     * Shrinks the line until it fits the face it is on.
     *
     * By the rendered height rather than by counting letters: what fits is
     * decided by the font, the script and where the browser puts the line
     * breaks, and only the browser knows all three.
     *
     * A pixel at a time, downwards, because the answer is usually one or two
     * steps away and a search would cost more reflows than the walk does.
     *
     * The room is the whole of the face, less its padding -- and the padding
     * at the top is where the card's coloured band is, so the band is kept
     * clear without a measurement of its own.
     */
    function fitWord(face) {
        const text = face && face.querySelector('.flashcards-word-text');
        if (!text) return;

        const box = getComputedStyle(face);

        const room = face.clientHeight
            - parseFloat(box.paddingTop) - parseFloat(box.paddingBottom);

        let size = WORD_SIZE;
        text.style.fontSize = size + 'px';

        while (text.offsetHeight > room && size > WORD_MIN) {
            size -= 1;
            text.style.fontSize = size + 'px';
        }
    }

    // A word off a card goes straight into markup, and a word is whatever
    // somebody typed into the box.
    function escapeText(text) {
        return String(text)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    /*
     * The line as a row of letters inside a row of words.
     *
     * Every letter is its own target because a tap has to be able to land on
     * one. What lies between the words — spaces, commas, the question mark —
     * stays as plain text: the only thing that can be tapped is a thing that
     * can be said.
     *
     * Letters come from speech.letters, which counts them the way a reader
     * does: й is written as two code units and न्न as three, and splitting
     * there would hand back half a letter to say out loud.
     */
    function lineHtml(text) {
        const tinted = 'border-radius: 3.4px;';

        return speech.words(text).map(part => {
            if (part.isWord) {
                // The same corner on the letter as on the word around it: both
                // are filled while they are being said, and a square mark inside
                // a rounded one reads as two different kinds of thing.
                const letters = speech.letters(part.text)
                    .map(ch => `<span class="say-letter" data-press style="${tinted}">${escapeText(ch)}</span>`)
                    .join('');

                return `<span class="say-word" style="${tinted}">${letters}</span>`;
            }

            // What sits between the words stays as it was written and takes
            // no colour: a comma has nothing to say, and marking it would be
            // pointing at a thing the tap cannot reach.
            return escapeText(part.text);
        }).join('');
    }

    /*
     * What the last tap lit, so it can be put out when the voice stops.
     *
     * One mark at a time for the whole screen, because one thing at a time is
     * being said: two marks up at once would be claiming both are, and only the
     * later one is.
     *
     * Flashcards paints its own, rather than sharing with the quiz. The two started
     * with the same behaviour and the quiz still has it; this screen went on to
     * three depths of tap, and a shared version would have had to keep doing
     * what the quiz needs while doing this as well.
     */
    let lit = [];

    /*
     * Which mark is up, counted rather than named.
     *
     * The voice that finishes has to take its own mark down and nobody else's.
     * By the time it stops, a later tap may have put up a different one — that
     * tap's own voice is what will clear it — so what stops speaking checks the
     * number it was given against the number that is up now, and keeps quiet if
     * they differ.
     */
    let marks = 0;

    /*
     * The colour goes on and comes off in the frame it is asked for, both ways.
     *
     * It used to fade in over a fifth of a second, which is measurable and was
     * measured: the colour was a fifth of the way there at 30ms and only
     * arrived at 200. That reads as the app thinking it over, and a tap wants
     * answering.
     */
    function unlight() {
        lit.forEach(el => {
            el.style.background = '';
            el.style.color = '';
        });
        lit = [];
    }

    function light(marked) {
        unlight();

        lit = marked.map(m => m.el);

        marked.forEach(({ el, fill, ink }) => {
            if (fill) el.style.background = fill;
            if (ink) el.style.color = ink;
        });

        marks += 1;
        return marks;
    }

    /*
     * What to do when this mark's voice stops, or turns out never to have
     * started.
     *
     * Only if it is still the mark that is up: by the time a voice stops, a
     * later tap may have put a different one there, and that tap's own voice is
     * what will clear it.
     *
     * And never sooner than a short spell after it went up. There are three
     * ways to be told the sound is over — it ended, there was no voice for the
     * language, or the voice list had not arrived yet and the word turned out
     * unsayable once it did — and the last two answer within a quarter of a
     * second, which put the colour on the card and took it off again in one
     * blink. On a card in a language this device cannot say, that was every tap.
     */
    const MARK_LEAST = 450;

    function until(mark) {
        const born = Date.now();

        return () => {
            if (mark !== marks) return;

            const left = MARK_LEAST - (Date.now() - born);
            if (left <= 0) return unlight();

            setTimeout(() => { if (mark === marks) unlight(); }, left);
        };
    }

    /*
     * A tap goes deeper the more it is repeated: the letter under the finger,
     * then the word it belongs to, then the whole line.
     *
     * Counted here rather than read off the event's own click count, which
     * phones do not agree about — a second tap is a zoom gesture to some of
     * them, and the count never arrives.
     *
     * One gesture is taps inside the same word, not taps on the same letter. A
     * finger lands where it lands: a glyph is a couple of dozen pixels wide and
     * a fingertip is wider, so the second tap of a double tap often comes down
     * on the letter next door — and in Japanese, where 日本語 is one word of
     * three glyphs, that is most of the time. The word is the thing being
     * pointed at, so the word is what holds the count; a tap in a different
     * word starts again at its letter.
     *
     * Each tap acts at once instead of waiting to see whether another is
     * coming. Waiting would put a quarter of a second between every single tap
     * and its answer, and a tap that answers late reads as a tap that missed.
     */
    const TAP_GAP = 500;

    /*
     * A colour for every word of the line, and the same colour every time that
     * word is marked.
     *
     * Taken from the bubble ramp, four steps far enough apart to be told at a
     * glance and not close enough to read as a series: the words of a line are
     * not in an order that means anything, they are simply not each other.
     */
    const WORD_FILLS = [3, 6, 9, 12];

    function wordsIn(face) {
        return Array.from(face.querySelectorAll('.say-word'));
    }

    function tint(el, place) {
        const stage = tokens.stages()[WORD_FILLS[place % WORD_FILLS.length]];
        return { el, fill: stage.fill, ink: stage.ink };
    }

    const SAY_DELAY = 250;

    let taps = 0;
    let tapped = null;
    let tapTimer = null;
    let sayTimer = null;

    function forgetTaps() {
        clearTimeout(tapTimer);

        // A word still waiting its quarter second belongs to the card that was
        // tapped. Press "Know" fast enough and it would be said over the next
        // one, which is a different word entirely.
        clearTimeout(sayTimer);

        taps = 0;
        tapped = null;
    }

    function listen(face, text, lang) {
        if (!face) return;

        face.addEventListener('click', (e) => {
            const letter = e.target.closest('.say-letter');

            // Beside the words, or on the speaker under them: the whole line,
            // which is the third depth reached without the first two. The
            // speaker's is the one sound the switch in the header leaves
            // alone -- see speech.say.
            if (!letter) {
                forgetTaps();
                return sayLine(face, text, lang, e.target.closest('.say-all'));
            }

            const word = letter.closest('.say-word');

            if (word !== tapped) {
                taps = 0;
                tapped = word;
            }

            taps = Math.min(3, taps + 1);

            clearTimeout(tapTimer);
            tapTimer = setTimeout(forgetTaps, TAP_GAP);

            // The letter is the one under the finger; the word is the one the
            // gesture is being counted in.
            if (taps === 1) return sayLetter(face, letter, lang);
            if (taps === 2) return sayWord(face, word, lang);

            sayLine(face, text, lang);
        });
    }

    /*
     * The colour lands with the finger; the voice waits to see what the finger
     * meant.
     *
     * A quarter of a second, which is the gap between the two taps of a double
     * tap. Without it a letter starts being said the instant it is touched and
     * is cut off by its word a moment later, and every double tap comes out as
     * a stutter. With it the second tap arrives before the first has made a
     * sound, and what is heard is the one thing that was asked for.
     *
     * Only the voice waits: the mark goes up at once, before it is known
     * whether the device even has a voice for this. If the asking comes back
     * silent, the mark goes off again.
     *
     * All three depths are filled, in one colour: the mark widens from the
     * letter to its word to the line, and the letter takes that word's colour
     * off the same ramp — see WORD_FILLS.
     */
    function sayLater(text, lang, mark, asked) {
        clearTimeout(sayTimer);

        sayTimer = setTimeout(() => {
            const done = until(mark);

            // Nothing heard -- no voice for this script, or the sound is off --
            // and then there is nothing to wait behind: the mark stands its
            // minimum and goes. The silence itself is not answered; see
            // speech.say.
            if (!speech.say(text, lang, done, asked)) done();
        }, SAY_DELAY);
    }

    function sayLetter(face, letter, lang) {
        const place = wordsIn(face).indexOf(letter.closest('.say-word'));

        sayLater(letter.textContent, lang, light([tint(letter, Math.max(0, place))]));
    }

    function sayWord(face, word, lang) {
        if (!word) return;

        sayLater(word.textContent, lang, light([tint(word, wordsIn(face).indexOf(word))]));
    }

    function sayLine(face, text, lang, asked) {
        // A colour each, so the line reads as the words it is made of rather
        // than as one long stripe.
        sayLater(text, lang, light(wordsIn(face).map(tint)), asked);
    }

    /*
     * ---- The shelf ----
     *
     * One box per stage, numbered by the stage, as the settings panel numbers
     * the rungs of the ladder (0 to 14): a box is not a new thing to learn
     * the numbers of, it is the stage a card is on, made into a place. Box 0
     * holds what nothing has happened to yet, box 1 what was got wrong with
     * nothing to fall back on.
     *
     * Six boxes to begin with, two to a shelf -- the first picture the owner
     * gave -- and all fifteen, three to a shelf, once a card needs the seventh:
     * the second picture, asked for "when the player reaches stage 7". Six
     * boxes are stages 0 to 5, so the seventh box is stage 6, and a card
     * answered up to it is the moment the shelf grows. It does not shrink
     * back within the session when that card is later got wrong: a cabinet
     * that rebuilt itself under the player twice in one sitting would be
     * moving the boxes they had just learned the places of.
     */
    const FEW = 6;

    /*
     * Every length a box is drawn with, for each of the two shelves.
     *
     * Two sets of numbers rather than one scaled: the boxes of the wide shelf
     * are two thirds the size, and two thirds of the lettering is lettering
     * nobody can read -- the figures on a box get a floor of their own (8.6px)
     * while the cardboard around them shrinks freely.
     *
     *   rowGap, plank   wall showing above a box, and the shelf under it
     *   wallTop, slant  where the inside of the box starts, and how far its
     *                   side walls lean before they reach the front
     *   card*           the cards standing in it; `raise` is how much higher a
     *                   card ready to be repeated stands than one still waiting
     *   frontTop        where the front of the box starts -- what is above it
     *                   is the cards and the inside
     *   plate*, foot*   the label holder, and the line of figures under it
     */
    const LAYOUTS = {
        few: {
            name: 'few', cols: 2, count: FEW, padX: 10, gap: 12, rowGap: 10, plank: 9, boxH: 112,
            wallTop: 16, slant: 18, slantX: 7, cardW: 84, cardH: 50, band: 9, cardRound: 3, cardTop: 13, raise: 9,
            frontTop: 42, round: 6, plateTop: 9, plateH: 22, plateW: 72, platePad: 11, plateFont: 12.3, rivet: 2.6,
            footX: 8, footBottom: 8, footFont: 10.5, footIcon: 10, pillPad: '2.4px 6.5px', badgeFont: 11.3, badgeIcon: 13
        },
        all: {
            name: 'all', cols: 3, count: 15, padX: 8, gap: 8, rowGap: 7, plank: 7, boxH: 80,
            wallTop: 10, slant: 12, slantX: 5, cardW: 56, cardH: 34, band: 6, cardRound: 2.5, cardTop: 8, raise: 6,
            frontTop: 29, round: 5, plateTop: 6, plateH: 17, plateW: 52, platePad: 8, plateFont: 9.6, rivet: 2,
            footX: 5, footBottom: 5, footFont: 8.6, footIcon: 8.5, pillPad: '1.6px 4.4px', badgeFont: 9.6, badgeIcon: 11
        }
    };

    const stageOf = (word) => spacedRepetitions.getWordStats(word).stage || 0;

    function layoutOf() {
        return state.wide ? LAYOUTS.all : LAYOUTS.few;
    }

    /*
     * The card out of its box: on the table being answered, or in the air
     * between two boxes. It is counted in neither -- a card in the hand is not
     * in a box -- so the box it came out of shows one fewer the moment it
     * leaves, and the box it goes to one more only when it lands.
     */
    let held = null;

    // Which box the run is being played out of, for the cheer when it is done
    let openStage = null;

    // Whether the session was closed by finishing a run -- see openBox
    let closed = false;

    // A flight in the air; the shelf takes no presses until it lands
    let busy = false;

    // Bumped by every full redraw: a flight that lands on a screen drawn since
    // it took off has nothing left to land on
    let drawn = 0;

    let stageEl = null;
    let refreshTimer = null;

    const same = (a, b) => !!a && !!b && a.word.original === b.word.original;

    /*
     * What every box holds: how many cards, how many of them ready, and when
     * the first of the rest will be.
     *
     * Ready is the store's own rule -- store.duePool -- so a set with the
     * spaced repetition system switched off has every card ready, as it has in
     * every other game.
     */
    function shelfCounts() {
        const setId = state.selectedSetId;
        const due = new Set(store.duePool(setId, false).map(i => i.word.original));
        const boxes = spacedRepetitions.intervals().map(() => ({ total: 0, ready: 0, soonest: null }));

        store.wordsOf(setId).forEach(item => {
            if (same(item, held)) return;

            const progress = spacedRepetitions.getWordProgress(item.word);
            const box = boxes[progress.stage || 0];

            box.total += 1;

            if (due.has(item.word.original)) box.ready += 1;
            else if (progress.nextRepetition && (!box.soonest || progress.nextRepetition < box.soonest)) box.soonest = progress.nextRepetition;
        });

        return boxes;
    }

    // The highest stage anything in the set has reached, the card in the hand
    // included
    function highest() {
        return store.wordsOf(state.selectedSetId).reduce((top, item) => Math.max(top, stageOf(item.word)), 0);
    }

    /*
     * The interval on a box, in the notation the settings panel writes it in
     * and the bubbles wear: "45m", "2h", "14d" -- in the largest unit that
     * divides it exactly, so a rung someone typed as 90m reads back as 90m.
     *
     * Box 0 has no interval -- nothing has happened to what is in it, and its
     * rung is never read (see srs.js) -- so it says what it holds instead. Box
     * 1 waits for nothing: what an error leaves there is asked again now.
     */
    function spanText(stage) {
        if (stage === 0) return 'new';

        const ms = spacedRepetitions.intervals()[stage];
        if (!ms) return 'now';
        if (ms % DAY === 0) return `${ms / DAY}d`;
        if (ms % HOUR === 0) return `${ms / HOUR}h`;
        return `${Math.round(ms / MINUTE)}m`;
    }

    // How long until a moment, as the bubbles' badges say it
    function timerText(at) {
        const mins = Math.max(1, Math.ceil((at - Date.now()) / MINUTE));
        if (mins < 60) return `${mins}m`;

        const hours = Math.floor(mins / 60);
        if (hours < 24) return `${hours}h`;

        return `${Math.floor(hours / 24)}d`;
    }

    const CLOCK = (size, colour) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${colour}" stroke-width="2.6" stroke-linecap="round" aria-hidden="true" style="display: block; flex: none;"><circle cx="12" cy="12" r="8.6" /><path d="M12 7.4V12l3 2" /></svg>`;

    /*
     * The colour of the cards in a box: the colour the bubbles wear on that
     * stage, on the band across the top of each card -- the bubble ramp,
     * where the boxes say what the shelf in the catalog says in dots.
     *
     * Box 1 in the stone of a word that has been got wrong, with the red line
     * of FAIL_INK along its top: the pale yellow its slot holds on the ramp is
     * a colour nothing wears (see tokens.stages), and catalog.js draws the
     * same state the same way.
     */
    function bandOf(stage) {
        const ramp = tokens.stages();
        return stage === 1 ? ramp[0].fill : ramp[stage].fill;
    }

    function inkOf(stage) {
        return stage === 1 ? palette.failInk : tokens.stages()[stage].ink;
    }

    /*
     * Where the cards stand in a box: a little apart and leaning different
     * ways, as cards dropped into a box do. Four at most -- a box holding
     * forty shows the same handful at the top, and its figure says the rest.
     * `x` is a share of the box's width, so the two shelves place them alike.
     */
    const SPOTS = [{ x: -0.15, r: -6 }, { x: 0.11, r: 4.5 }, { x: -0.03, r: -1.5 }, { x: 0.17, r: 7.5 }];

    function boxInner(stage, info, L) {
        const p = palette;
        const band = bandOf(stage);
        const failTop = stage === 1 ? `border-top: 1.5px solid ${p.failInk};` : '';

        const shown = Math.min(SPOTS.length, info.total);

        // Ready cards stand up out of the box: the ones nearest the back, so
        // that they show above the waiting ones in front of them
        const up = info.ready ? Math.max(1, Math.round(shown * info.ready / info.total)) : 0;

        const cards = SPOTS.slice(0, shown).map((spot, i) => {
            const top = L.cardTop - (i < up ? L.raise : 0);
            return `<span style="position: absolute; left: calc(50% - ${L.cardW / 2}px + ${spot.x * 100}%); top: ${top}px; width: ${L.cardW}px; height: ${L.cardH}px; box-sizing: border-box; border-radius: ${L.cardRound}px; background: linear-gradient(180deg, ${band} 0, ${band} ${L.band}px, ${p.paper} ${L.band}px); border: 1px solid ${p.cardEdge}; ${failTop} box-shadow: 0 1px 2px rgba(40, 20, 5, 0.28); transform: rotate(${spot.r}deg);"></span>`;
        }).join('');

        // The inside of the box, its back and side walls leaning out towards
        // the front, over a lighter copy of itself a pixel and a half higher:
        // the cut edge of the cardboard, all along the rim.
        const walls = `polygon(${L.slantX}px 0, calc(100% - ${L.slantX}px) 0, 100% ${L.slant}px, 100% 100%, 0 100%, 0 ${L.slant}px)`;
        const inside = `<span style="position: absolute; left: 0; right: 0; top: ${L.wallTop - 1.5}px; bottom: 0; background: ${p.kraftTop}; clip-path: ${walls};"></span>`
            + `<span style="position: absolute; left: 0.8px; right: 0.8px; top: ${L.wallTop}px; bottom: 0; background: linear-gradient(180deg, ${p.insideTop}, ${p.insideBottom}); clip-path: ${walls}; box-shadow: inset 0 9px 10px rgba(50, 28, 8, 0.4);"></span>`;

        const rivet = (side) => `<span style="position: absolute; ${side}: ${L.rivet + 1}px; top: 50%; width: ${L.rivet}px; height: ${L.rivet}px; margin-top: -${L.rivet / 2}px; border-radius: 50%; background: ${p.labelRim};"></span>`;

        const plate = `<span style="position: absolute; left: 50%; top: ${L.plateTop}px; transform: translateX(-50%); display: flex; align-items: center; justify-content: center; height: ${L.plateH}px; min-width: ${L.plateW}px; padding: 0 ${L.platePad}px; box-sizing: border-box; border-radius: 3px; background: linear-gradient(180deg, ${p.labelLight}, ${p.labelPaper}); border: 1.5px solid ${p.labelRim}; box-shadow: 0 1px 0 rgba(255, 240, 210, 0.45), inset 0 1px 2px rgba(80, 50, 20, 0.22); font-size: ${L.plateFont}px; font-weight: 800; color: ${p.labelInk}; white-space: nowrap; letter-spacing: 0.01em;">${rivet('left')}Box ${stage}${rivet('right')}</span>`;

        const ready = info.ready > 0;

        const pill = `<span style="display: inline-flex; align-items: baseline; padding: ${L.pillPad}; border-radius: 99px; background: ${ready ? p.readyBg : p.pillBg}; color: ${ready ? p.readyInk : p.pillInk}; border: 1px solid ${ready ? p.readyEdge : p.pillEdge}; white-space: nowrap; font-variant-numeric: tabular-nums;"><span>${info.ready}</span><span style="opacity: 0.72;">/${info.total}</span></span>`;

        const span = `<span style="display: inline-flex; align-items: center; gap: 2px; color: ${p.stampInk}; white-space: nowrap;">${stage ? CLOCK(L.footIcon, p.stampInk) : ''}${spanText(stage)}</span>`;

        const foot = `<span style="position: absolute; left: ${L.footX}px; right: ${L.footX}px; bottom: ${L.footBottom}px; display: flex; align-items: center; justify-content: space-between; gap: 3px; font-size: ${L.footFont}px; font-weight: 800; line-height: 1;">${span}${pill}</span>`;

        const front = `<span class="flashcards-box-front" style="position: absolute; left: 0; right: 0; top: ${L.frontTop}px; bottom: 0; border-radius: 3px 3px ${L.round}px ${L.round}px; border: 1px solid ${p.kraftEdge}; background: repeating-linear-gradient(97deg, rgba(110, 70, 30, 0.06) 0 1px, transparent 1px 5px), linear-gradient(180deg, ${p.kraftTop}, ${p.kraftMid} 60%, ${p.kraftBottom}); box-shadow: inset 0 2px 0 ${p.kraftLip}, inset 0 -6px 9px rgba(100, 60, 25, 0.2), 0 2px 2px rgba(30, 15, 5, 0.35);">${plate}${foot}</span>`;

        return inside + cards + front;
    }

    /*
     * What a press on a box will do, for the analytics (data-press, see
     * ANALYTICS.md): open it -- the number alone -- open it ahead of the
     * timers, shake because nothing in it is ready, or shake because it is
     * empty.
     */
    function pressOf(stage, info) {
        if (!info.total) return `${stage}-empty`;
        if (info.ready) return `${stage}`;
        return earlyAllowed() ? `${stage}-early` : `${stage}-wait`;
    }

    function labelOf(stage, info) {
        return `Box ${stage}: ${info.ready} ready of ${info.total}, ${stage === 0 ? 'new cards' : `repeated after ${spanText(stage)}`}`;
    }

    /*
     * Ahead of the timers, by the store's own rule: only when the player
     * asked for it on the way in -- the catalog's "Play anyway" -- and only
     * while nothing at all in the set is ready (see store.duePool). Then every
     * box opens with all it holds. Otherwise a box with nothing ready only
     * shakes and shows its timer: the owner's call, the same day, in place of
     * a dialog asking whether to play early.
     */
    function earlyAllowed() {
        return !!state.allowEarly && store.duePool(state.selectedSetId, false).length === 0;
    }

    function boxHtml(stage, info, L) {
        return `<button class="flashcards-box" data-stage="${stage}" data-press="${pressOf(stage, info)}" aria-label="${labelOf(stage, info)}" title="${labelOf(stage, info)}" style="position: relative; display: block; width: 100%; height: ${L.boxH}px; padding: 0; margin: 0; border: none; background: transparent; cursor: pointer; font-family: inherit; -webkit-tap-highlight-color: transparent;">${boxInner(stage, info, L)}</button>`;
    }

    /*
     * The cabinet: a wooden frame, a back of boards, and the boxes standing
     * on shelves in rows of two or three -- the boxes in stage order, left to
     * right and top to bottom, the way the boxes of the pictures are numbered.
     */
    function cabinetHtml() {
        const p = palette;
        const L = layoutOf();
        const counts = shelfCounts();

        let rows = '';

        for (let first = 0; first < L.count; first += L.cols) {
            let boxes = '';
            for (let s = first; s < Math.min(first + L.cols, L.count); s++) boxes += boxHtml(s, counts[s], L);

            rows += `<div class="flashcards-row" style="position: relative; display: grid; grid-template-columns: repeat(${L.cols}, minmax(0, 1fr)); column-gap: ${L.gap}px; padding: ${L.rowGap}px ${L.padX}px 0;">${boxes}</div>
                <div class="flashcards-plank" style="position: relative; z-index: 1; height: ${L.plank}px; background: linear-gradient(180deg, ${p.plankTop} 0, ${p.plankMid} 2px, ${p.plankBottom} 100%); box-shadow: 0 4px 6px ${p.plankShade}, inset 0 1px 0 rgba(255, 232, 195, 0.35);"></div>`;
        }

        const boards = `repeating-linear-gradient(90deg, transparent 0 63px, ${p.wallSeam} 63px 64.4px), repeating-linear-gradient(90deg, rgba(255, 235, 200, 0.035) 0 1px, transparent 1px 7px), linear-gradient(90deg, rgba(0, 0, 0, 0.14), rgba(255, 255, 255, 0.04) 50%, rgba(0, 0, 0, 0.14))`;

        return `<div class="flashcards-cabinet" data-layout="${L.name}" style="position: relative; padding: 9px 8px 8px; border-radius: 12px; border: 1px solid ${p.frameEdge}; background: linear-gradient(180deg, ${p.frameTop}, ${p.frameBottom}); box-shadow: inset 0 1px 0 rgba(255, 225, 180, 0.25), 0 6px 14px rgba(30, 15, 5, 0.3);">
            <div class="flashcards-wall" style="position: relative; border-radius: 6px; overflow: hidden; background: ${boards}, ${p.wall}; box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.45), inset 0 0 0 1px rgba(0, 0, 0, 0.25);">${rows}</div>
        </div>`;
    }

    function boxEl(stage) {
        return stageEl ? stageEl.querySelector(`.flashcards-box[data-stage="${stage}"]`) : null;
    }

    /*
     * The figures and the cards of every box, drawn again in place: after a
     * card leaves or lands, and every so often while the shelf is looked at,
     * because a timer runs out without anybody pressing anything.
     */
    function refreshBoxes() {
        if (!stageEl) return;

        const L = layoutOf();
        const counts = shelfCounts();

        stageEl.querySelectorAll('.flashcards-box').forEach(box => {
            const stage = +box.dataset.stage;
            const info = counts[stage];

            box.querySelectorAll(':scope > span').forEach(el => el.remove());
            box.insertAdjacentHTML('afterbegin', boxInner(stage, info, L));

            box.dataset.press = pressOf(stage, info);
            box.setAttribute('aria-label', labelOf(stage, info));
            box.title = labelOf(stage, info);
        });
    }

    /*
     * Where something is inside the stage, in the stage's own pixels.
     *
     * Walked up the offsets rather than read off getBoundingClientRect: the
     * page stands inside a zoom (see app.css), and what a rectangle measures
     * is the zoomed screen, where the transforms below are written in the
     * layout's own units.
     */
    function offsetIn(el) {
        let x = 0;
        let y = 0;

        for (let n = el; n && n !== stageEl; n = n.offsetParent) {
            x += n.offsetLeft;
            y += n.offsetTop;

            const up = n.offsetParent;
            if (up && up !== stageEl) {
                x += up.clientLeft;
                y += up.clientTop;
            }
        }

        return { x, y };
    }

    // The middle of the box's mouth: where a card comes out and goes in
    function mouthOf(box) {
        const L = layoutOf();
        const at = offsetIn(box);
        return { x: at.x + box.offsetWidth / 2, y: at.y + L.cardTop + L.cardH * 0.45 };
    }

    /*
     * ---- The card on the table ----
     */
    const CARD_W = 268;
    const CARD_H = 158;
    const BAND = 22;

    // The card lies a little askew, as a card put down by hand does
    const TILT = -1.2;
    const REST = `rotate(${TILT}deg)`;

    /*
     * An index card: cream paper, a coloured band across the top -- the
     * colour of the box it came out of on the front, plain kraft on the back,
     * so the two sides are told apart before a word of either is read -- a
     * red rule under the band and faint blue ones down the rest.
     */
    function faceStyle(paper, band, rotate) {
        const p = palette;

        return `position: absolute; width: 100%; height: 100%; backface-visibility: hidden; -webkit-backface-visibility: hidden; ${rotate ? 'transform: rotateY(180deg);' : ''} box-sizing: border-box; border-radius: 9px; border: 1px solid ${p.cardEdge}; background: linear-gradient(180deg, ${band} 0, ${band} ${BAND}px, ${p.margin} ${BAND}px, ${p.margin} ${BAND + 1.5}px, transparent ${BAND + 1.5}px), repeating-linear-gradient(180deg, transparent 0 19px, ${p.rule} 19px 20px), ${paper}; box-shadow: 0 10px 22px rgba(40, 22, 6, 0.4), 0 1px 0 rgba(0, 0, 0, 0.08); display: flex; flex-direction: column; justify-content: center; align-items: center; padding: ${BAND + 9}px 14px 10px; cursor: pointer;`;
    }

    function cardHtml(item) {
        const p = palette;
        const stage = stageOf(item.word);
        const tag = (ink) => `<span style="position: absolute; left: 11px; top: 0; height: ${BAND}px; display: flex; align-items: center; font-size: 10.2px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: ${ink}; pointer-events: none;">Box ${stage}</span>`;
        const word = `font-size: ${WORD_SIZE}px; font-weight: 700; line-height: 1.15; color: ${p.ink}; text-align: center; word-break: break-word;`;

        return `<div class="flashcards-card" style="position: absolute; left: 0; top: 0; width: ${CARD_W}px; height: ${CARD_H}px; perspective: 1000px; transform: ${REST};">
            <div class="flashcards-flipper-inner" id="card-inner" style="width: 100%; height: 100%; position: relative; transform-style: preserve-3d; transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1); transform: ${state.isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)'};">
                <div class="card-face-front" data-press style="${faceStyle(p.paper, bandOf(stage), false)}">
                    ${tag(inkOf(stage))}
                    <div class="flashcards-word-text" style="${word}">${speech.speakerHtml(item.word.original, item.originalLang, p.sayIcon, SAY_LEAD)}${lineHtml(item.word.original)}</div>
                </div>
                <div class="card-face-back" data-press style="${faceStyle(p.paperBack, p.backBand, true)}">
                    ${tag(p.stampInk)}
                    <div class="flashcards-word-text" style="${word}">${speech.speakerHtml(item.word.translation, item.translationLang, p.sayIcon, SAY_LEAD)}${item.word.translation ? lineHtml(item.word.translation) : '—'}</div>
                </div>
            </div>
        </div>`;
    }

    /*
     * Two buttons, the same two throughout: turn the card over, or move on.
     *
     * Flip works every time it is pressed, and a player who wants to look at
     * the two sides one after the other can.
     *
     * Icons rather than words -- the owner's call, 11 November 2026: the
     * game is played by people learning a language, often in an interface
     * language that is not theirs, and "Flip" and "Know" had to be read
     * before they could be pressed. A tick for Know, and a card being
     * turned for Flip (see FLIP_ICON).
     *
     * The arrows at the outer ends stay: they are the keys (← and →) and
     * need no language either. The words stay too, as the buttons' names for
     * a screen reader and the tooltip.
     *
     * Coloured as the buttons of the pictures, a salmon and a sage, raised on
     * an edge of their own colour: a button in a cabinet of cardboard and
     * wood is a thing that is pressed down, and shows it.
     */
    const ICON = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

    /*
     * Flip, after the picture the owner gave on 11 November: a card tipped
     * over, and a heavy arrow that comes in from beside it, swings down and
     * round and points back into it -- the card being turned. Where the arrow
     * crosses the card a gap is cut round it, so the two do not run into one
     * shape. The mask is on a group rather than on the card: on the card it
     * would be turned with the card's own tilt.
     */
    const FLIP_ARROW = 'M18.8 7.2C22.2 9.6 20.8 16.6 12.2 13.6';
    const FLIP_HEAD = 'M8.6 12.35L13.4 11.15L11.6 16.25Z';

    // The card both icons stand on, cut round whatever is drawn over it
    // -- the mask, whose id has to be the icon's own, as both are on the
    // page at once
    const onCard = (gap, over) => `<svg ${ICON} width="28" height="28">`
        + `<defs><mask id="${gap}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">`
        + `<rect width="24" height="24" fill="white" />${over.replace(/<path /g, '<path stroke="black" ').replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${+w + 2.8}"`).replace(/fill="currentColor"/g, 'fill="black"')}`
        + '</mask></defs>'
        + `<g mask="url(#${gap})"><rect x="3.5" y="3" width="13" height="17.5" rx="2.6" transform="rotate(-10 10 11.75)" fill="currentColor" fill-opacity="0.5" stroke="none" /></g>`
        + `${over}</svg>`;

    const FLIP_ICON = onCard('flashcards-flip-gap', `<path d="${FLIP_ARROW}" stroke-width="2.8" /><path d="${FLIP_HEAD}" stroke-width="1.4" fill="currentColor" />`);

    // Know on the same card: a tick laid on it, running out past its edge as
    // Flip's arrow does
    const KNOW_ICON = onCard('flashcards-know-gap', '<path d="M6.5 12.5l4 4L20.5 6" stroke-width="3" />');

    const KEY_LEFT = `<svg ${ICON} width="16" height="16" stroke-width="2.4" style="opacity: 0.75;"><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></svg>`;
    const KEY_RIGHT = `<svg ${ICON} width="16" height="16" stroke-width="2.4" style="opacity: 0.75;"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>`;

    const CLOSE_ICON = `<svg ${ICON} width="15" height="15" stroke-width="2.6"><path d="M6 6l12 12M18 6L6 18" /></svg>`;

    const BUTTON = 'flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; height: 46px; padding: 0 8px; box-sizing: border-box; border: none; border-radius: 12px; cursor: pointer; color: #ffffff; transition: transform 0.08s, box-shadow 0.08s;';

    const lifted = (edge) => `0 3px 0 ${edge}, 0 6px 12px rgba(30, 15, 5, 0.28)`;
    const raised = (edge) => `box-shadow: ${lifted(edge)};`;

    // Pressed down onto its edge while the finger is on it
    function press(btn, edge) {
        const down = () => {
            btn.style.transform = 'translateY(2px)';
            btn.style.boxShadow = `0 1px 0 ${edge}, 0 3px 6px rgba(30, 15, 5, 0.25)`;
        };
        const up = () => {
            btn.style.transform = '';
            btn.style.boxShadow = lifted(edge);
        };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointerleave', up);
        btn.addEventListener('pointercancel', up);
    }

    /*
     * The table: the cabinet dimmed under a wash, the card on it and the two
     * buttons under the card. A press on the wash -- or on the cross in its
     * corner -- puts the card back in its box and leaves the run, which is
     * the way back to the shelf: a run is every ready card in a box, forty
     * of them in a box of new words, and nobody should have to answer forty
     * to choose another box.
     */
    function overlayHtml() {
        const p = palette;

        return `<div class="flashcards-overlay" style="position: absolute; left: 0; top: 0; right: 0; bottom: 0; z-index: 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 13px;">
            <div class="flashcards-wash" data-press style="position: absolute; left: 0; top: 0; right: 0; bottom: 0; border-radius: 12px; background: ${p.wash}; cursor: pointer;"></div>
            <button class="flashcards-close" aria-label="Back to the shelf" title="Back to the shelf" style="position: absolute; top: 8px; right: 8px; display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; padding: 0; border-radius: 50%; background: linear-gradient(180deg, ${p.labelLight}, ${p.labelPaper}); border: 1.5px solid ${p.labelRim}; color: ${p.labelInk}; cursor: pointer; box-shadow: 0 2px 4px rgba(20, 10, 2, 0.35);">${CLOSE_ICON}</button>
            <div class="flashcards-card-slot" style="position: relative; width: ${CARD_W}px; height: ${CARD_H}px; flex: none;"></div>
            <div class="flashcards-buttons-row" style="position: relative; display: flex; gap: 9px; width: ${CARD_W}px; flex: none;">
                <button class="flashcards-btn-flip" id="btn-flip" aria-label="Flip" title="Flip the card" style="${BUTTON} background: linear-gradient(180deg, ${p.flipLight}, ${p.flipBg}); ${raised(p.flipEdge)}">${KEY_LEFT}${FLIP_ICON}</button>
                <button class="flashcards-btn-know" id="btn-know" aria-label="Know" title="I know it" style="${BUTTON} background: linear-gradient(180deg, ${p.knowLight}, ${p.knowBg}); ${raised(p.knowEdge)}">${KNOW_ICON}${KEY_RIGHT}</button>
            </div>
        </div>`;
    }

    const overlayEl = () => (stageEl ? stageEl.querySelector('.flashcards-overlay') : null);
    const cardEl = () => (stageEl ? stageEl.querySelector('.flashcards-card') : null);

    function ensureOverlay() {
        let overlay = overlayEl();
        if (overlay) return overlay;

        overlay = $(stageEl, overlayHtml());

        // Laid out unseen, and brought in by showTable
        ['.flashcards-wash', '.flashcards-buttons-row', '.flashcards-close'].forEach(sel => {
            const el = overlay.querySelector(sel);
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
        });

        overlay.querySelector('.flashcards-wash').addEventListener('click', putBack);
        overlay.querySelector('.flashcards-close').addEventListener('click', putBack);

        const flipBtn = overlay.querySelector('#btn-flip');
        const knowBtn = overlay.querySelector('#btn-know');

        press(flipBtn, palette.flipEdge);
        press(knowBtn, palette.knowEdge);

        flipBtn.addEventListener('click', flip);
        knowBtn.addEventListener('click', know);

        return overlay;
    }

    // The card for the item, laid in the slot and wired: a click on a face
    // says the word it landed on, in that face's language -- see listen
    function layCard(item) {
        const overlay = ensureOverlay();
        const slot = overlay.querySelector('.flashcards-card-slot');

        slot.innerHTML = '';
        const card = $(slot, cardHtml(item));

        listen(card.querySelector('.card-face-front'), item.word.original, item.originalLang);
        listen(card.querySelector('.card-face-back'), item.word.translation, item.translationLang);

        // Both faces, and both now: the back is turned away but it is laid out
        // all the same, and a size worked out only when it comes round would be
        // worked out in the middle of the turn.
        fitWord(card.querySelector('.card-face-front'));
        fitWord(card.querySelector('.card-face-back'));

        return card;
    }

    // The table's furniture in and out: the wash, the buttons and the cross
    function showTable(on) {
        const overlay = overlayEl();
        if (!overlay) return;

        const fade = (el, to) => {
            if (!el) return;
            el.style.pointerEvents = to ? '' : 'none';
            el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: to }], { duration: dur(220), easing: 'ease-out', fill: 'forwards' });
        };

        fade(overlay.querySelector('.flashcards-wash'), on ? 1 : 0);
        fade(overlay.querySelector('.flashcards-buttons-row'), on ? 1 : 0);
        fade(overlay.querySelector('.flashcards-close'), on ? 1 : 0);
    }

    /*
     * ---- Flights ----
     *
     * A card out of a box: from the box's mouth, small and askew, up out of
     * it and over to the table, growing on the way. And back into one: lifted
     * over the box, and dropped in.
     *
     * The wash goes while the card flies home, so that the box it lands in is
     * seen as it lands, and comes back with the next card.
     */
    function flyOut(card, box) {
        const from = mouthOf(box);
        const at = offsetIn(card.parentNode);
        const dx = from.x - (at.x + CARD_W / 2);
        const dy = from.y - (at.y + CARD_H / 2);
        const s = layoutOf().cardW / CARD_W;

        return card.animate([
            { transform: `translate(${dx}px, ${dy + 6}px) scale(${s}) rotate(-6deg)`, opacity: 0 },
            { transform: `translate(${dx}px, ${dy - 16}px) scale(${s * 1.15}) rotate(-4deg)`, opacity: 1, offset: 0.22 },
            { transform: REST, opacity: 1 }
        ], { duration: dur(520), easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' });
    }

    function flyIn(card, box) {
        const to = mouthOf(box);
        const at = offsetIn(card.parentNode);
        const dx = to.x - (at.x + CARD_W / 2);
        const dy = to.y - (at.y + CARD_H / 2);
        const s = layoutOf().cardW / CARD_W;

        return card.animate([
            { transform: REST, opacity: 1 },
            { transform: `translate(${dx}px, ${dy - 24}px) scale(${s * 1.08}) rotate(5deg)`, opacity: 1, offset: 0.72 },
            { transform: `translate(${dx}px, ${dy + 8}px) scale(${s}) rotate(3deg)`, opacity: 0 }
        ], { duration: dur(560), easing: 'ease-in-out', fill: 'forwards' });
    }

    const settled = (animation) => animation.finished.catch(() => null);

    // Rays round a box: a card landing up (mint), down (coral), or a box
    // played out (gold, and wider)
    function burst(box, colour, big) {
        if (!box || !MOTION) return;

        const at = offsetIn(box);
        const size = Math.max(box.offsetWidth, box.offsetHeight) * (big ? 1.5 : 1.25);
        const cx = at.x + box.offsetWidth / 2;
        const cy = at.y + box.offsetHeight / 2 + 4;

        const rays = Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2 + 0.3;
            const r1 = 34;
            const r2 = big ? 47 : 43;
            return `<line x1="${50 + Math.cos(a) * r1}" y1="${50 + Math.sin(a) * r1}" x2="${50 + Math.cos(a) * r2}" y2="${50 + Math.sin(a) * r2}" />`;
        }).join('');

        const svg = $(stageEl, `<svg viewBox="0 0 100 100" aria-hidden="true" style="position: absolute; left: ${cx - size / 2}px; top: ${cy - size / 2}px; width: ${size}px; height: ${size}px; z-index: 4; pointer-events: none; overflow: visible;" fill="none" stroke="${colour}" stroke-width="${big ? 4 : 3.4}" stroke-linecap="round">${rays}</svg>`);

        settled(svg.animate([
            { transform: 'scale(0.7)', opacity: 0 },
            { transform: 'scale(0.95)', opacity: 1, offset: 0.3 },
            { transform: 'scale(1.18)', opacity: 0 }
        ], { duration: big ? 720 : 520, easing: 'ease-out' })).then(() => svg.remove());
    }

    function bump(box) {
        if (!box) return;
        box.animate([
            { transform: 'scale(1)' },
            { transform: 'scale(1.07, 0.95)', offset: 0.3 },
            { transform: 'scale(0.98, 1.03)', offset: 0.65 },
            { transform: 'scale(1)' }
        ], { duration: dur(320), easing: 'ease-out' });
    }

    /*
     * A box with nothing ready in it, pressed: it shakes, and a kitchen timer
     * comes up on it with the time until its first card is ready, the hand
     * ticking round -- the owner's call, 20 November 2026, in place of the
     * dialog the catalog shows. An empty box only shakes.
     */
    function refuse(box, soonest) {
        if (!box) return;

        box.animate([
            { transform: 'translateX(0) rotate(0)' },
            { transform: 'translateX(-4px) rotate(-2deg)', offset: 0.15 },
            { transform: 'translateX(4px) rotate(2deg)', offset: 0.35 },
            { transform: 'translateX(-3px) rotate(-1.4deg)', offset: 0.55 },
            { transform: 'translateX(2px) rotate(0.8deg)', offset: 0.75 },
            { transform: 'translateX(0) rotate(0)' }
        ], { duration: dur(460), easing: 'ease-out' });

        if (!soonest) {
            sfx.thud();
            return;
        }

        // Tick, tock, tick, tock: a high and a lower click by turns
        [0, 260, 520, 780].forEach((t, k) => sfx.note(t, k % 2 ? 1500 : 2100, k % 2 ? 1500 : 2100, 0.03, 0.07, 'triangle'));

        const was = box.querySelector('.flashcards-timer');
        if (was) was.remove();

        const p = palette;
        const L = layoutOf();

        const timer = $(box, `<span class="flashcards-timer" aria-hidden="true" style="position: absolute; left: 50%; top: ${Math.max(0, L.cardTop - 6)}px; z-index: 2; display: inline-flex; align-items: center; gap: 3px; padding: 2.5px 7px 2.5px 4px; border-radius: 99px; background: linear-gradient(180deg, ${p.labelLight}, ${p.labelPaper}); border: 1.5px solid ${p.labelRim}; box-shadow: 0 3px 6px rgba(20, 10, 2, 0.35); font-size: ${L.badgeFont}px; font-weight: 800; line-height: 1; color: ${p.labelInk}; white-space: nowrap; transform: translateX(-50%); pointer-events: none;">
            <svg viewBox="0 0 24 24" width="${L.badgeIcon}" height="${L.badgeIcon}" fill="none" stroke="${p.labelInk}" stroke-width="2.6" stroke-linecap="round" style="display: block; flex: none;">
                <circle cx="12" cy="13" r="8.4" /><path d="M10 2.6h4M12 2.6v2" />
                <path class="flashcards-timer-hand" d="M12 13V8.2" style="transform-box: view-box; transform-origin: 12px 13px;" />
            </svg>${timerText(soonest)}</span>`);

        timer.animate([
            { transform: 'translateX(-50%) scale(0.5)', opacity: 0 },
            { transform: 'translateX(-50%) scale(1.08)', opacity: 1, offset: 0.08 },
            { transform: 'translateX(-50%) scale(1)', opacity: 1, offset: 0.14 },
            { transform: 'translateX(-50%) scale(1)', opacity: 1, offset: 0.86 },
            { transform: 'translateX(-50%) scale(0.9)', opacity: 0 }
        ], { duration: 2400, easing: 'linear', fill: 'forwards' }).finished.catch(() => null).then(() => timer.remove());

        // The hand goes round in steps, as a timer's does
        const hand = timer.querySelector('.flashcards-timer-hand');
        if (MOTION) hand.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 2000, easing: 'steps(8, end)' });
    }

    /*
     * ---- The run ----
     *
     * Choosing a box deals a run: its ready cards, shuffled, one after the
     * other until none is left -- which is the goal the owner set, every card
     * out of one box and into another. A new run on the same page after the
     * last was played out goes the way snake's "Grow more" does: the session
     * the last one ended is opened again (page.reopen), so that the run is
     * written, saved and offered by the catalog like any other.
     */
    function openBox(stage) {
        if (busy || state.sessionPool) return;

        const setId = state.selectedSetId;
        const box = boxEl(stage);
        const inBox = store.wordsOf(setId).filter(item => stageOf(item.word) === stage);

        if (!inBox.length) return refuse(box, null);

        const due = store.duePool(setId, false).filter(item => stageOf(item.word) === stage);

        if (!due.length && !earlyAllowed()) {
            const soonest = inBox.reduce((first, item) => {
                const at = spacedRepetitions.getWordProgress(item.word).nextRepetition;
                return at && (!first || at < first) ? at : first;
            }, null);

            return refuse(box, soonest);
        }

        // Ahead of the timers, everything the box holds -- duePool's own
        // answer when nothing is due, shuffled as it shuffles
        const pool = due.length ? due : store.duePool(setId, true).filter(item => stageOf(item.word) === stage);

        if (closed) {
            page.reopen();
            closed = false;
        }

        state.sessionPool = pool;
        state.currentIndex = 0;
        state.isFlipped = false;
        state.hasBeenFlipped = false;

        // When this run was dealt its words, which is what every answer in it
        // will be stamped with -- see store.recordRepetition. Kept in the
        // saved state so that closing the popup mid-run does not start a
        // second one in the records.
        state.sessionAt = Date.now();

        page.save();
        takeOut();
    }

    // The next card of the run up out of its box and onto the table
    function takeOut() {
        busy = true;
        const token = drawn;

        held = state.sessionPool[state.currentIndex];
        openStage = stageOf(held.word);
        refreshBoxes();

        const box = boxEl(openStage);
        const card = layCard(held);

        showTable(true);
        sfx.whoosh();

        settled(flyOut(card, box)).then(() => {
            if (token !== drawn) return;
            busy = false;
        });
    }

    /*
     * Seeing the translation is the mistake itself, so it is recorded the
     * moment the card turns. Once, not once per press: the card can be turned
     * back and turned again, and none of that unsees what was already seen.
     */
    function markRevealed() {
        if (state.hasBeenFlipped) return;
        state.hasBeenFlipped = true;

        // A mistake made, and heard as one -- see sfx.lose
        sfx.lose(120);

        store.recordRepetition(held, 0, 'flashcards', { at: state.sessionAt, size: state.sessionPool.length });
        store.save();
    }

    // The card is turned by hand rather than by a redraw: the flip is a
    // half-second of animation, and rebuilding the card mid-turn would start
    // it again from wherever it had got to.
    function flip() {
        if (busy || !held) return;

        sfx.whoosh();
        markRevealed();

        state.isFlipped = !state.isFlipped;

        const inner = stageEl.querySelector('#card-inner');
        if (inner) inner.style.transform = state.isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)';

        page.save();
    }

    /*
     * Right is "done with this one", and what that is worth depends on
     * whether the card was turned.
     *
     * Untouched, it is the word answered from memory and counts. Turned, the
     * mistake was written down at the turn and there is nothing left to score
     * — pressing this then only moves on, and passing it a result would write
     * a correct answer over the wrong one.
     *
     * Either way the card then goes to the box of the stage it is on now,
     * which srs.js decides: up one for a right answer on time, nowhere for a
     * right answer ahead of the timer, and down by the penalty for a wrong one
     * (three stages, never below box 1). The game draws where it goes and has
     * no say in it.
     */
    function know() {
        if (busy || !held) return;

        const item = held;

        if (!state.hasBeenFlipped) {
            store.recordRepetition(item, 1, 'flashcards', { at: state.sessionAt, size: state.sessionPool.length });

            // Known: the chime of the stage the word has come to
            sfx.chime(stageOf(item.word));
        } else {
            sfx.whoosh();
        }

        state.currentIndex += 1;
        state.isFlipped = false;
        state.hasBeenFlipped = false;

        const last = state.currentIndex >= state.sessionPool.length;

        // Closed before the flight rather than after it: the popup may be shut
        // while the card is in the air, and the run is over either way
        if (last) closeRun('done');
        else page.save();

        store.save();

        putAway(item, last ? 'done' : 'next');
    }

    // The card back into the box it is in now, and the run left -- see
    // overlayHtml
    function putBack() {
        if (busy || !held) return;

        const item = held;
        sfx.whoosh();

        closeRun('shelf');
        putAway(item, 'shelf');
    }

    function closeRun(why) {
        state.sessionPool = null;
        state.currentIndex = 0;
        state.isFlipped = false;
        state.hasBeenFlipped = false;
        state.sessionAt = null;

        closed = true;
        store.save();

        // `why` for the analytics: `done`, every card of the run answered;
        // `shelf`, put back half way -- see ANALYTICS.md
        page.endSession(why);
    }

    /*
     * The card flies to the box of its stage, and what follows the landing:
     * the next card out, or the end of the run.
     *
     * A card going to the seventh box while only six are standing grows the
     * shelf first, and lands in the box that has just appeared.
     */
    function putAway(item, then) {
        busy = true;
        const token = drawn;
        const from = openStage;
        const dest = stageOf(item.word);

        forgetTaps();
        unlight();
        showTable(false);

        const go = () => {
            const box = boxEl(dest);
            const card = cardEl();

            settled(flyIn(card, box)).then(() => {
                if (token !== drawn) return;

                held = null;
                card.remove();
                refreshBoxes();

                bump(box);
                sfx.pop(0, 0.14, 0.09);

                if (dest > from) burst(box, palette.upRay);
                if (dest < from) burst(box, palette.downRay);

                if (then === 'next') return setTimeout(() => { if (token === drawn) takeOut(); }, dur(140));

                const overlay = overlayEl();
                if (overlay) overlay.remove();
                busy = false;

                // A box played out: every card that was ready in it has gone
                if (then === 'done') {
                    setTimeout(() => {
                        if (token !== drawn) return;
                        burst(boxEl(from), palette.doneRay, true);
                        bump(boxEl(from));
                        sfx.caught();
                    }, dur(260));
                }
            });
        };

        if (dest >= FEW && !state.wide) return widen(go);
        go();
    }

    /*
     * Six boxes become fifteen under a card in the air. The new shelf comes
     * up a box at a time, and the card is held where it is on the screen
     * while the cabinet grows taller under it.
     */
    function widen(then) {
        state.wide = true;
        page.save();

        const old = stageEl.querySelector('.flashcards-cabinet');
        const slot = stageEl.querySelector('.flashcards-card-slot');
        const before = slot ? offsetIn(slot).y : 0;

        old.insertAdjacentHTML('afterend', cabinetHtml());
        old.remove();

        stageEl.querySelectorAll('.flashcards-box').forEach((box, i) => {
            box.animate([{ transform: 'scale(0.82)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: dur(280), delay: dur(i * 22), easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)', fill: 'backwards' });
        });

        const card = cardEl();
        if (card && slot) {
            const shift = before - offsetIn(slot).y;
            card.animate([{ transform: `translateY(${shift}px) ${REST}` }, { transform: REST }], { duration: dur(300), easing: 'ease-out' });
        }

        setTimeout(then, dur(560));
    }

    /*
     * ---- The screen ----
     */
    function render() {
        container.innerHTML = '';

        // The nodes that were lit are gone with it, so there is nothing to put
        // back — and a tap on the card that was here counts towards nothing on
        // the card that replaces it.
        lit = [];
        forgetTaps();

        // Whatever was in the air belongs to the screen that is gone
        drawn += 1;
        busy = false;
        clearInterval(refreshTimer);

        // A run whose last card was answered and whose flight was cut short:
        // over, as know() had already said
        if (state.sessionPool && state.currentIndex >= state.sessionPool.length) closeRun('done');

        state.wide = state.wide || highest() >= FEW;
        held = state.sessionPool ? state.sessionPool[state.currentIndex] : null;
        openStage = held ? stageOf(held.word) : null;

        const set = store.sets().find(s => s.id === state.selectedSetId);
        const p = palette;

        const header = $(container, `<div class="flashcards-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6.8px;">
            <div class="flashcards-header-info" style="display: flex; flex: 1; align-items: center; gap: 6.8px;">
                <a class="back-btn" href="index.html" title="Back" style="display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; width: 29px; height: 29px; flex: none; background: transparent; border: 1px solid ${p.chromeBorder}; border-radius: 10.2px; color: ${p.backBtn}; cursor: pointer; padding: 0; text-decoration: none;"><svg viewBox="0 0 24 24" width="18.8" height="18.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H5" /><path d="M11 6l-6 6 6 6" /></svg></a>
            </div>
            <div class="flashcards-title" style="display: flex; flex: 0 1 auto; min-width: 0; max-width: 210px; justify-content: center;">
                <span style="display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 4px 12px; border-radius: 6px; background: linear-gradient(180deg, ${p.labelLight}, ${p.labelPaper}); border: 1.5px solid ${p.labelRim}; box-shadow: inset 0 1px 2px rgba(80, 50, 20, 0.2); font-size: 12.3px; font-weight: 800; color: ${p.labelInk};">${escapeText((set && set.title) || 'Flashcards')}</span>
            </div>
        </div>`);

        header.querySelector('.back-btn').addEventListener('click', (e) => {
            e.preventDefault();

            // Whatever is being said belongs to this screen and goes with it.
            speech.hush();
            page.home();
        });

        page.settingsButton(header, p.backBtn, p.chromeBorder);

        stageEl = $(container, `<div class="flashcards-stage" style="position: relative;">${cabinetHtml()}</div>`);

        stageEl.addEventListener('click', (e) => {
            const box = e.target.closest('.flashcards-box');
            if (box && !e.target.closest('.flashcards-overlay')) openBox(+box.dataset.stage);
        });

        if (held) {
            layCard(held);
            showTable(true);
        }

        // One key each, and both buttons are there to press while a card is
        // on the table. Clicked rather than called, so that a key is counted
        // as the press it stands for.
        bindKeys((code) => {
            if (busy || !held) return;
            const btn = stageEl.querySelector(code === 'ArrowLeft' ? '#btn-flip' : '#btn-know');
            if (btn) btn.click();
        });

        // The figures again every so often: a card's timer runs out while the
        // shelf is being looked at, and the box it is in becomes ready.
        refreshTimer = setInterval(() => { if (!busy) refreshBoxes(); }, 20000);

        // Drawn before the voices were known, which means the speaker beside
        // the word was drawn on trust. One redraw when the list lands settles
        // it -- unless a card is in the air, which the next card drawn settles.
        speech.onVoices(voicesKnown);

        page.save();
    }

    function voicesKnown() {
        if (!busy) render();
    }

    flashcards.render = render;

    flashcards.setTheme = (isDark) => {
        const t = tokens.of(isDark);

        /*
         * Wood, cardboard and paper, in both themes: they are things, and a
         * thing does not change colour when the lights go down -- it gets
         * darker. So the dark theme has the same cabinet in a walnut and the
         * same kraft a shade deeper; the cards stay light paper with dark ink
         * in both, as the bubbles keep their pale fills.
         *
         * Only the way out and the gear are the app's, in its own chrome --
         * they are the page's furniture, not the cabinet's.
         */
        const light = {
            frameTop: '#a8733f', frameBottom: '#8b5b30', frameEdge: '#6a4220',
            wall: '#734a28', wallSeam: 'rgba(40, 20, 5, 0.4)',
            plankTop: '#d29e63', plankMid: '#b8824b', plankBottom: '#94612f', plankShade: 'rgba(35, 18, 5, 0.45)',
            kraftTop: '#e2ba84', kraftMid: '#d4a56c', kraftBottom: '#c7965d', kraftEdge: '#a5753e', kraftLip: 'rgba(255, 238, 205, 0.55)',
            insideTop: '#a87a45', insideBottom: '#936838',
            paper: '#fdf8ee', paperBack: '#f8efde', cardEdge: 'rgba(120, 88, 48, 0.32)',
            labelLight: '#fffaf0', labelPaper: '#f6ebd2', labelRim: '#a98244', labelInk: '#4a3422', stampInk: '#5a3c20',
            pillBg: '#f6ebd2', pillInk: '#6b4a2b', pillEdge: 'rgba(107, 74, 43, 0.35)',
            readyBg: '#5e9d6d', readyInk: '#ffffff', readyEdge: '#467c54',
            flipLight: '#e88d74', flipBg: '#dc765d', flipEdge: '#b05640',
            knowLight: '#7cb68b', knowBg: '#64a274', knowEdge: '#467f56',
            wash: 'rgba(48, 28, 10, 0.52)',
            upRay: '#7fd497', downRay: '#ff8a70', doneRay: '#ffd36b'
        };

        const dark = {
            frameTop: '#6e4829', frameBottom: '#58391f', frameEdge: '#3b2414',
            wall: '#3f2817', wallSeam: 'rgba(0, 0, 0, 0.45)',
            plankTop: '#9a6a44', plankMid: '#7d5434', plankBottom: '#5f3e24', plankShade: 'rgba(0, 0, 0, 0.55)',
            kraftTop: '#c69d69', kraftMid: '#b78d59', kraftBottom: '#a97f4c', kraftEdge: '#7f5a2e', kraftLip: 'rgba(255, 232, 195, 0.4)',
            insideTop: '#88633a', insideBottom: '#755330',
            paper: '#f3ebdb', paperBack: '#ece1cb', cardEdge: 'rgba(90, 62, 30, 0.4)',
            labelLight: '#f7eedb', labelPaper: '#eadcbd', labelRim: '#9c7740', labelInk: '#43301f', stampInk: '#47301b',
            pillBg: '#eadcbd', pillInk: '#5e4127', pillEdge: 'rgba(80, 55, 30, 0.4)',
            readyBg: '#4f8c5e', readyInk: '#ffffff', readyEdge: '#3a6b47',
            flipLight: '#d47b63', flipBg: '#c4664f', flipEdge: '#934634',
            knowLight: '#6aa279', knowBg: '#558e65', knowEdge: '#3b6a4a',
            wash: 'rgba(8, 5, 2, 0.58)',
            upRay: '#7fd497', downRay: '#ff8a70', doneRay: '#ffd36b'
        };

        palette = {
            ...(isDark ? dark : light),

            // The way out and the gear stand on the page, like dict's header
            // buttons, and are outlined the same — see tokens.chrome.
            chromeBorder: t.chrome,
            backBtn: t.muted,

            // Ink on cream paper whichever the theme: the card is paper in both
            ink: '#3a2a1c',
            rule: 'rgba(96, 138, 190, 0.2)',
            margin: 'rgba(214, 96, 82, 0.5)',
            backBand: isDark ? '#d9be92' : '#e6cfa6',

            // The speaker beside the word is an offer rather than the thing to
            // press, so it sits quiet until it answers -- a faded brown on the
            // paper, which is light in both themes.
            sayIcon: '#a08868',

            // The red of a word just got wrong, as catalog.js draws stage 1
            failInk: '#e0412a'
        };
    };

    flashcards.start = (setId, allowEarly) => {
        state.selectedSetId = setId;
        state.allowEarly = allowEarly;
    };

    flashcards.getState = () => ({
        selectedSetId: state.selectedSetId,
        currentIndex: state.currentIndex,
        isFlipped: state.isFlipped,
        hasBeenFlipped: state.hasBeenFlipped,
        sessionPool: state.sessionPool,

        // Goes with the pool it belongs to. Left out, a run that was interrupted
        // came back nameless, and the answers after the break were recorded
        // without saying which run they were part of.
        sessionAt: state.sessionAt,

        allowEarly: state.allowEarly,
        wide: state.wide
    });

    flashcards.setState = (snap) => {
        if (!snap) return;
        state = { ...getEmptyState(), ...snap };
    };
}

bootGame('flashcards', flashcards);

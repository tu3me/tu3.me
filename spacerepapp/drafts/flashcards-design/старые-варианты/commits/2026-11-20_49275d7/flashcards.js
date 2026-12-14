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
     * `wide` is the fourteen-box shelf, kept once it has been shown in this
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
     * the rungs of the ladder -- except stages 0 and 1, which share box 1 (the
     * owner's call, 20 November 2026). Both are the cards that wait for
     * nothing: what nothing has happened to yet, and what an error has taken
     * back to the floor. A box each made two boxes the player had to open one
     * after the other to do the same thing in, and a box 0 nobody counts from.
     * So the boxes are 1 to 14 and box N is stage N everywhere else.
     *
     * Six boxes to begin with, two to a shelf -- the first picture the owner
     * gave -- and all fourteen, three to a shelf, once a card needs the
     * seventh: the second picture, asked for "when the player reaches stage
     * 7", which is exactly box 7. The fifteenth place of the wide shelf holds
     * a plant in a pot rather than an empty hole. The shelf does not shrink
     * back within the session when the card that grew it is later got wrong:
     * a cabinet that rebuilt itself under the player twice in one sitting
     * would be moving the boxes they had just learned the places of.
     */
    const FEW = 6;
    const LAST = 14;

    const boxOf = (stage) => Math.max(1, stage || 0);

    /*
     * Every length a box is drawn with, for each of the two shelves. The width
     * is not here: it is what the shelf leaves once the gaps are taken out --
     * see layoutOf.
     *
     * Two sets of numbers rather than one scaled: the boxes of the wide shelf
     * are two thirds the size, and two thirds of the lettering is lettering
     * nobody can read -- the figures on a box get a floor of their own (8.4px)
     * while the cardboard around them shrinks freely.
     *
     *   padX, gap, rowGap   the wall showing round the boxes: wider than the
     *                       first drawing, at the owner's word, with the boxes
     *                       a little smaller for it
     *   rimTop, frontTop    the top of the back wall, and of the front: the
     *                       box is seen a little from above, so what lies
     *                       between them is the opening, with the cards in it
     *   inset               how much narrower the back wall looks than the
     *                       front -- the side walls running away from the eye
     *   layers, raise       how many cards at most stand in view, and how much
     *                       higher a card ready to be repeated stands
     *   plate*, foot*       the label holder, and the line of figures under it
     */
    const LAYOUTS = {
        few: {
            name: 'few', cols: 2, count: FEW, padX: 16, gap: 20, rowGap: 14, plank: 9, boxH: 100,
            rimTop: 7, frontTop: 36, inset: 7, round: 3, layers: 5, band: 4.8, raise: 5,
            plateTop: 8, plateH: 21, platePad: 9, plateFont: 11.8, ear: 3.4,
            footBottom: 9, footFont: 10.4, footIcon: 10, footGap: 6, pillPad: '2.6px 7px',
            badgeFont: 11.3, badgeIcon: 13
        },
        all: {
            name: 'all', cols: 3, count: LAST, padX: 11, gap: 13, rowGap: 10, plank: 8, boxH: 72,
            rimTop: 5, frontTop: 26, inset: 5, round: 2.5, layers: 4, band: 3.4, raise: 3.6,
            plateTop: 5, plateH: 16, platePad: 6, plateFont: 9.2, ear: 2.6,
            footBottom: 5.5, footFont: 8.4, footIcon: 8.4, footGap: 3.5, pillPad: '1.6px 4.6px',
            badgeFont: 9.6, badgeIcon: 11
        }
    };

    // The cabinet's own frame and the wall's edge, which the boxes stand inside
    const FRAME_PAD = 8;
    const FRAME_EDGE = 1.2;
    const WALL_EDGE = 1;

    const stageOf = (word) => spacedRepetitions.getWordStats(word).stage || 0;

    /*
     * The shelf in force, with the width of a box worked out from the room
     * the page gives: written down, the width would be one more number to
     * keep in step with the page's padding.
     */
    function layoutOf() {
        const L = state.wide ? LAYOUTS.all : LAYOUTS.few;
        const cs = getComputedStyle(container);
        const room = container.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const wall = room - 2 * (FRAME_PAD + FRAME_EDGE + WALL_EDGE);
        const w = Math.floor((wall - 2 * L.padX - (L.cols - 1) * L.gap) / L.cols * 10) / 10;

        return { ...L, w };
    }

    /*
     * The card out of its box: on the table being answered, or in the air
     * between two boxes. It is counted in neither -- a card in the hand is not
     * in a box -- so the box it came out of shows one fewer the moment it
     * leaves, and the box it goes to one more only when it lands.
     */
    let held = null;

    // Which box the run is being played out of, for the cheer when it is done
    let openNumber = null;

    // Whether the session was closed by finishing a run -- see openBox
    let closed = false;

    // A flight in the air; the shelf takes no presses until it lands
    let busy = false;

    // Bumped by every full redraw: a flight that lands on a screen drawn since
    // it took off has nothing left to land on
    let drawn = 0;

    // The arrows over the shelf are shown once a page, when it opens
    let introduced = false;

    let stageEl = null;
    let refreshTimer = null;

    const same = (a, b) => !!a && !!b && a.word.original === b.word.original;

    /*
     * What every box holds: how many cards and of which stages, how many of
     * them ready, and when the first of the rest will be. By box number, 1 to
     * 14; the slot at 0 is empty.
     *
     * Ready is the store's own rule -- store.duePool -- so a set with the
     * spaced repetition system switched off has every card ready, as it has in
     * every other game.
     */
    function shelfCounts() {
        const setId = state.selectedSetId;
        const due = new Set(store.duePool(setId, false).map(i => i.word.original));
        const boxes = Array.from({ length: LAST + 1 }, () => ({ total: 0, ready: 0, soonest: null, stages: [] }));

        store.wordsOf(setId).forEach(item => {
            if (same(item, held)) return;

            const progress = spacedRepetitions.getWordProgress(item.word);
            const box = boxes[boxOf(progress.stage)];

            box.total += 1;
            box.stages.push(progress.stage || 0);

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
     * Box 1 waits as stage 1 does, which is for nothing unless somebody has
     * changed it: what is in it is asked again now.
     */
    function spanText(box) {
        const ms = spacedRepetitions.intervals()[box];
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
     * The colour of a card: the band across its top, in the colour the
     * bubbles wear on its stage -- softened, mixed a quarter of the way towards
     * the kraft and taken down a little, because the owner's pictures are in
     * the soft colours of a painted storybook, and the ramp's pastels are lit
     * from behind beside them. Softened, they still climb the same way.
     *
     * The two stages of box 1 are told apart: a grey blue for a card nothing
     * has happened to -- the stone of the ramp, which on cream paper is no
     * colour at all -- and a soft salmon for one just got wrong, the red the
     * catalog draws that state in, as soft as the rest.
     */
    const KRAFT_MIX = [0xea, 0xdf, 0xc6];

    function soften(hex) {
        const n = parseInt(hex.slice(1), 16);
        const rgb = [n >> 16, (n >> 8) & 255, n & 255];
        return '#' + rgb.map((c, i) => Math.round((c * 0.74 + KRAFT_MIX[i] * 0.26) * 0.9).toString(16).padStart(2, '0')).join('');
    }

    function bandOf(stage) {
        if (stage === 0) return '#c3d1d8';
        if (stage === 1) return '#e8b29b';
        return soften(tokens.stages()[stage].fill);
    }

    // How many cards stand in view for so many in the box: a few more as the
    // box fills, never more than the box has room to show
    function layersFor(total, most) {
        const n = total <= 0 ? 0 : total === 1 ? 1 : total <= 3 ? 2 : total <= 7 ? 3 : total <= 14 ? 4 : 5;
        return Math.min(most, n);
    }

    // The stages of the cards in view, spread over what the box holds: in box
    // 1, the wrong ones at the back and the new ones in front of them
    function bandsFor(info, k) {
        const sorted = info.stages.slice().sort((a, b) => b - a);
        if (sorted.length <= k) return sorted.slice(0, k).map(bandOf);

        return Array.from({ length: k }, (_, i) => bandOf(sorted[Math.round(i * (sorted.length - 1) / Math.max(1, k - 1))]));
    }

    /*
     * A box, drawn: an open cardboard box seen a little from above, as in the
     * pictures. The front is a plain rectangle; above it the opening, its back
     * wall narrower than the front as the side walls run away from the eye,
     * the cut edge of the card showing light all round the rim. In the
     * opening the cards stand on end one behind the other, as cards stand in
     * a file -- the back ones higher, so that each shows the coloured band
     * across its top -- and a card ready to be repeated stands a little
     * higher than the others.
     *
     * Everything is drawn round with the same brown ink, as the pictures are:
     * it is the line, more than the colours, that makes them look painted
     * rather than rendered.
     *
     * In SVG, sized to the box in pixels, so that the lines fall on the same
     * places at either size; the lettering stays HTML on top -- see boxInner.
     */
    function boxSvg(n, info, L) {
        const p = palette;
        const W = L.w;
        const H = L.boxH;
        const ft = L.frontTop;
        const rt = L.rimTop;
        const ins = L.inset;
        const r = (v) => Math.round(v * 100) / 100;

        const k = layersFor(info.total, L.layers);
        const up = info.ready ? Math.max(1, Math.round(k * info.ready / info.total)) : 0;
        const bands = bandsFor(info, k);

        let cards = '';

        // The inner face of a side wall, where it is at a height: the cards
        // stand between the two, so a card further back is a narrower card
        const wallTop = rt + 2.2;
        const wallAt = (y) => (ins + 1.6) + (2.4 - (ins + 1.6)) * Math.min(1, Math.max(0, (y - wallTop) / (ft - wallTop)));

        // Spread over the whole depth of the box, back to front, however many
        // there are, so that every card shows its own strip; a single card
        // stands a little way in from the back. Each sits a hair to one side
        // or the other, as cards put in by hand do.
        const JITTER = [0, 0.9, -0.7, 0.5, -1];

        for (let i = 0; i < k; i++) {
            const depth = k === 1 ? 0.3 : i / (k - 1);
            const stand = rt + 3 + depth * (ft - rt - 9);
            const y = stand - (i < up ? L.raise : 0);
            const left = wallAt(stand) + 1.1 + JITTER[i];
            const w = W - 2 * wallAt(stand) - 2.2;
            const h = ft + 3 - y;
            const rule = y + L.band + 2.6;

            cards += `<rect x="${r(left)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="1.6" fill="${p.paper}" />`
                + `<rect x="${r(left + 0.4)}" y="${r(y + 0.4)}" width="${r(w - 0.8)}" height="${L.band}" rx="1.2" fill="${bands[i]}" />`
                + (rule < ft - 1 ? `<path d="M${r(left + 3)} ${r(rule)}H${r(left + w * 0.55)}" stroke="${p.cardRule}" stroke-width="0.8" stroke-linecap="round" />` : '')
                + `<rect x="${r(left)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="1.6" fill="none" stroke="${p.cardLine}" stroke-width="0.9" />`;
        }

        const id = `fc-kraft-${L.name}-${n}`;

        return `<svg class="flashcards-box-art" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none;">
            <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.kraft}" /><stop offset="1" stop-color="${p.kraftLow}" /></linearGradient></defs>
            <ellipse cx="${r(W / 2)}" cy="${H - 0.5}" rx="${r(W * 0.5)}" ry="2.4" fill="${p.boxShadow}" />
            <polygon points="0.6,${ft} ${ins},${rt} ${r(W - ins)},${rt} ${r(W - 0.6)},${ft}" fill="${p.rim}" stroke="${p.line}" stroke-width="1.1" stroke-linejoin="round" />
            <polygon points="${r(ins + 1.6)},${rt + 2.2} ${r(W - ins - 1.6)},${rt + 2.2} ${r(W - ins - 1.6)},${ft} ${r(ins + 1.6)},${ft}" fill="${p.inside}" />
            <polygon points="2.4,${ft} ${r(ins + 1.6)},${rt + 2.2} ${r(ins + 1.6)},${ft}" fill="${p.insideLeft}" />
            <polygon points="${r(W - 2.4)},${ft} ${r(W - ins - 1.6)},${rt + 2.2} ${r(W - ins - 1.6)},${ft}" fill="${p.insideRight}" />
            ${cards}
            <rect x="0.55" y="${ft}" width="${r(W - 1.1)}" height="${r(H - ft - 0.55)}" rx="${L.round}" fill="url(#${id})" stroke="${p.line}" stroke-width="1.1" />
            <path d="M2.6 ${ft + 1.7}H${r(W - 2.6)}" stroke="${p.kraftLight}" stroke-width="1.1" stroke-linecap="round" />
        </svg>`;
    }

    // The label holder of a card file: a frame with a round ear at each end
    // and a slip of paper in it
    function plateHtml(text, size, pad, height, ear) {
        const p = palette;
        const earCss = (side) => `position: absolute; ${side}: 0; top: 50%; width: ${ear * 2}px; height: ${ear * 2}px; margin-top: -${ear}px; box-sizing: border-box; border-radius: 50%; background: ${p.brass}; border: 1px solid ${p.line};`;

        return `<span style="position: relative; display: inline-flex; align-items: center; height: ${height}px; padding: 0 ${ear}px; box-sizing: border-box;">
            <span style="${earCss('left')}"></span><span style="${earCss('right')}"></span>
            <span style="position: relative; display: flex; align-items: center; height: 100%; min-width: 0; padding: 1.6px; box-sizing: border-box; border-radius: 3px; background: ${p.brass}; border: 1px solid ${p.line};">
                <span style="display: block; height: 100%; min-width: 0; overflow: hidden; text-overflow: ellipsis; padding: 0 ${pad}px; box-sizing: border-box; border-radius: 1.6px; background: ${p.labelPaper}; box-shadow: inset 0 0 0 0.6px rgba(84, 64, 47, 0.3); font-size: ${size}px; line-height: ${height - 5.2}px; font-weight: 700; color: ${p.labelInk}; white-space: nowrap;">${text}</span>
            </span>
        </span>`;
    }

    function boxInner(n, info, L) {
        const p = palette;
        const ready = info.ready > 0;

        const plate = `<span style="position: absolute; left: 50%; top: ${L.frontTop + L.plateTop}px; transform: translateX(-50%); display: flex;">${plateHtml(`Box ${n}`, L.plateFont, L.platePad, L.plateH, L.ear)}</span>`;

        const span = `<span style="display: inline-flex; align-items: center; gap: 2px; color: ${p.stampInk}; white-space: nowrap;">${CLOCK(L.footIcon, p.stampInk)}${spanText(n)}</span>`;

        const pill = `<span style="display: inline-flex; align-items: baseline; padding: ${L.pillPad}; border-radius: 99px; background: ${ready ? p.ready : p.pill}; color: ${ready ? p.readyInk : p.pillInk}; border: 1px solid ${p.line}; white-space: nowrap; font-variant-numeric: tabular-nums;"><span>${info.ready}</span><span style="opacity: 0.75;">/${info.total}</span></span>`;

        const foot = `<span style="position: absolute; left: 0; right: 0; bottom: ${L.footBottom}px; display: flex; align-items: center; justify-content: center; gap: ${L.footGap}px; font-size: ${L.footFont}px; font-weight: 700; line-height: 1;">${span}${pill}</span>`;

        return boxSvg(n, info, L) + plate + foot;
    }

    /*
     * What a press on a box will do, for the analytics (data-press, see
     * ANALYTICS.md): open it -- the number alone -- open it ahead of the
     * timers, shake because nothing in it is ready, or shake because it is
     * empty.
     */
    function pressOf(n, info) {
        if (!info.total) return `${n}-empty`;
        if (info.ready) return `${n}`;
        return earlyAllowed() ? `${n}-early` : `${n}-wait`;
    }

    function labelOf(n, info) {
        return `Box ${n}: ${info.ready} ready of ${info.total}, repeated ${spanText(n) === 'now' ? 'straight away' : `after ${spanText(n)}`}`;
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

    function boxHtml(n, info, L) {
        return `<button class="flashcards-box" data-box="${n}" data-press="${pressOf(n, info)}" aria-label="${labelOf(n, info)}" title="${labelOf(n, info)}" style="position: relative; display: block; width: ${L.w}px; height: ${L.boxH}px; padding: 0; margin: 0; border: none; background: transparent; cursor: pointer; font-family: inherit; -webkit-tap-highlight-color: transparent;">${boxInner(n, info, L)}</button>`;
    }

    /*
     * The fifteenth place of the wide shelf, where there is no fifteenth box:
     * a plant in a clay pot, drawn in the same ink.
     */
    function plantHtml(L) {
        const p = palette;
        const W = L.w;
        const H = L.boxH;
        const c = W / 2;
        const leaf = (x, y, rx, ry, turn, fill) => `<g transform="translate(${x} ${y}) rotate(${turn})"><ellipse rx="${rx}" ry="${ry}" fill="${fill}" stroke="${p.line}" stroke-width="1" /><path d="M0 ${ry - 1.5}V${-ry + 2}" stroke="${p.leafVein}" stroke-width="0.8" stroke-linecap="round" /></g>`;

        return `<div class="flashcards-plant" aria-hidden="true" style="position: relative; width: ${W}px; height: ${H}px;">
            <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position: absolute; left: 0; top: 0; overflow: visible;">
                <ellipse cx="${c}" cy="${H - 0.5}" rx="${W * 0.22}" ry="2.2" fill="${p.boxShadow}" />
                ${leaf(c - 15, H - 34, 3.6, 8.5, -58, p.leafDark)}
                ${leaf(c + 15, H - 34, 3.6, 8.5, 58, p.leafDark)}
                ${leaf(c - 8, H - 42, 4.8, 11.5, -26, p.leaf)}
                ${leaf(c + 8, H - 42, 4.8, 11.5, 26, p.leaf)}
                ${leaf(c, H - 47, 5, 13, 0, p.leaf)}
                <polygon points="${c - 13},${H - 23} ${c + 13},${H - 23} ${c + 10.5},${H - 1} ${c - 10.5},${H - 1}" fill="${p.pot}" stroke="${p.line}" stroke-width="1.1" stroke-linejoin="round" />
                <rect x="${c - 16}" y="${H - 29}" width="32" height="7" rx="2" fill="${p.potRim}" stroke="${p.line}" stroke-width="1.1" />
            </svg>
        </div>`;
    }

    /*
     * The cabinet: a wooden frame, a back of boards, and the boxes standing
     * on shelves in rows of two or three -- in order, left to right and top to
     * bottom, the way the boxes of the pictures are numbered.
     */
    function cabinetHtml() {
        const p = palette;
        const L = layoutOf();
        const counts = shelfCounts();
        const places = L.cols * Math.ceil(L.count / L.cols);

        let rows = '';

        for (let first = 1; first <= places; first += L.cols) {
            let cells = '';

            for (let n = first; n < first + L.cols; n++) cells += n <= L.count ? boxHtml(n, counts[n], L) : plantHtml(L);

            rows += `<div class="flashcards-row" style="position: relative; display: grid; grid-template-columns: repeat(${L.cols}, ${L.w}px); justify-content: space-between; padding: ${L.rowGap}px ${L.padX}px 0;">${cells}</div>
                <div class="flashcards-plank" style="position: relative; z-index: 1; height: ${L.plank}px; box-sizing: border-box; border-top: 1px solid ${p.line}; border-bottom: 1px solid ${p.line}; background: linear-gradient(180deg, ${p.plankTop} 0, ${p.plankTop} 2.6px, ${p.plankFront} 2.6px); box-shadow: 0 3px 4px ${p.plankShade};"></div>`;
        }

        const boards = `repeating-linear-gradient(90deg, transparent 0 52px, ${p.wallSeam} 52px 53.2px), linear-gradient(180deg, ${p.wallShade}, transparent 30px)`;

        return `<div class="flashcards-cabinet" data-layout="${L.name}" style="position: relative; padding: 9px ${FRAME_PAD}px ${FRAME_PAD}px; border-radius: 10px; border: ${FRAME_EDGE}px solid ${p.line}; background: linear-gradient(180deg, ${p.frame}, ${p.frameLow}); box-shadow: inset 0 1px 0 rgba(255, 236, 205, 0.22), 0 5px 12px rgba(40, 25, 12, 0.22);">
            <div class="flashcards-wall" style="position: relative; border-radius: 4px; overflow: hidden; border: ${WALL_EDGE}px solid ${p.line}; background: ${boards}, ${p.wall};">${rows}</div>
        </div>`;
    }

    function boxEl(n) {
        return stageEl ? stageEl.querySelector(`.flashcards-box[data-box="${n}"]`) : null;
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
            const n = +box.dataset.box;
            const info = counts[n];

            box.innerHTML = boxInner(n, info, L);
            box.dataset.press = pressOf(n, info);
            box.setAttribute('aria-label', labelOf(n, info));
            box.title = labelOf(n, info);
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

    // The middle of the box's opening: where a card comes out and goes in
    function mouthOf(box) {
        const L = layoutOf();
        const at = offsetIn(box);
        return { x: at.x + box.offsetWidth / 2, y: at.y + (L.rimTop + L.frontTop) / 2 };
    }

    /*
     * ---- The arrows ----
     *
     * When the shelf opens, dashed arrows draw themselves from box to box, 1
     * to 2 to 3 and on to the last -- the way a card travels when it is
     * answered right, which is the whole of the game in one look (the owner's
     * call, 20 November 2026; the dashed arrows are the pictures'). Along the
     * shelf they arc over the gap; from the end of a shelf to the start of the
     * next they sweep down across it. Then they fade.
     *
     * Once a page and not on every redraw, and not over a card already on the
     * table. A press anywhere takes them away at once; they take no presses
     * themselves.
     */
    function introArrows(token) {
        if (!MOTION || token !== drawn || held || !stageEl) return;

        const L = layoutOf();
        const p = palette;
        const boxes = Array.from(stageEl.querySelectorAll('.flashcards-box'));
        if (boxes.length < 2) return;

        const spots = boxes.map(box => ({ ...offsetIn(box), w: box.offsetWidth, h: box.offsetHeight }));
        const f = (v) => Math.round(v * 10) / 10;

        const STEP = state.wide ? 120 : 190;
        const DRAW = state.wide ? 300 : 380;

        let defs = '';
        let body = '';

        const routes = spots.slice(1).map((b, i) => {
            const a = spots[i];
            let from, to, c1, c2;

            if (Math.abs(a.y - b.y) < 2) {
                from = { x: a.x + a.w * 0.72, y: a.y + L.rimTop + 2 };
                to = { x: b.x + b.w * 0.28, y: b.y + L.rimTop + 2 };
                c1 = { x: from.x + 6, y: a.y - L.rowGap - 4 };
                c2 = { x: to.x - 6, y: b.y - L.rowGap - 4 };
            } else {
                // From the foot of the box, clear of its label and figures
                from = { x: a.x + a.w * 0.14, y: a.y + a.h - 2 };
                to = { x: b.x + b.w * 0.72, y: b.y + L.rimTop + 2 };
                c1 = { x: from.x - 12, y: from.y + 18 };
                c2 = { x: to.x + 22, y: to.y - 22 };
            }

            return { from, to, c1, c2 };
        });

        routes.forEach((route, i) => {
            const { from, to, c1, c2 } = route;
            const d = `M${f(from.x)} ${f(from.y)}C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(to.x)} ${f(to.y)}`;

            // The head points the way the curve arrives
            const ang = Math.atan2(to.y - c2.y, to.x - c2.x);
            const wing = (turn) => `${f(to.x - Math.cos(ang + turn) * 6.5)} ${f(to.y - Math.sin(ang + turn) * 6.5)}`;
            const head = `M${wing(0.5)}L${f(to.x)} ${f(to.y)}L${wing(-0.5)}`;

            defs += `<mask id="fc-arrow-${i}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="${stageEl.offsetWidth + 40}" height="${stageEl.offsetHeight + 40}"><path class="flashcards-arrow-reveal" d="${d}" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" /></mask>`;

            body += `<g class="flashcards-arrow" data-i="${i}">
                <g mask="url(#fc-arrow-${i})">
                    <path d="${d}" transform="translate(0.9 1.3)" fill="none" stroke="${p.arrowShade}" stroke-width="2.6" stroke-dasharray="6 4.4" stroke-linecap="round" />
                    <path d="${d}" fill="none" stroke="${p.arrow}" stroke-width="2.2" stroke-dasharray="6 4.4" stroke-linecap="round" />
                </g>
                <g class="flashcards-arrow-head" opacity="0">
                    <path d="${head}" transform="translate(0.9 1.3)" fill="none" stroke="${p.arrowShade}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
                    <path d="${head}" fill="none" stroke="${p.arrow}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
                </g>
            </g>`;
        });

        const layer = $(stageEl, `<svg class="flashcards-arrows" aria-hidden="true" width="${stageEl.offsetWidth}" height="${stageEl.offsetHeight}" style="position: absolute; left: 0; top: 0; z-index: 2; pointer-events: none; overflow: visible;"><defs>${defs}</defs>${body}</svg>`);

        layer.querySelectorAll('.flashcards-arrow').forEach((arrow, i) => {
            const reveal = layer.querySelector(`#fc-arrow-${i} .flashcards-arrow-reveal`);
            const length = reveal.getTotalLength();

            reveal.style.strokeDasharray = `${length}`;
            reveal.style.strokeDashoffset = `${length}`;

            reveal.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: DRAW, delay: i * STEP, easing: 'ease-in-out', fill: 'forwards' });
            arrow.querySelector('.flashcards-arrow-head').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: i * STEP + DRAW - 60, fill: 'forwards' });
        });

        const total = (routes.length - 1) * STEP + DRAW;

        const leave = (quick) => {
            if (!layer.isConnected || layer.dataset.leaving) return;
            layer.dataset.leaving = '1';
            settled(layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: quick ? 150 : 500, easing: 'ease-in', fill: 'forwards' })).then(() => layer.remove());
        };

        setTimeout(() => leave(false), total + 1300);
        stageEl.addEventListener('pointerdown', () => leave(true), { once: true });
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
     * An index card: cream paper drawn round in the shelf's ink, a band
     * across the top in the soft colour of its stage on the front and plain
     * kraft on the back -- so the two sides are told apart before a word of
     * either is read -- a faint red rule under the band and faint blue ones
     * down the rest.
     */
    function faceStyle(paper, band, rotate) {
        const p = palette;

        return `position: absolute; width: 100%; height: 100%; backface-visibility: hidden; -webkit-backface-visibility: hidden; ${rotate ? 'transform: rotateY(180deg);' : ''} box-sizing: border-box; border-radius: 10px; border: 1.3px solid ${p.line}; background: linear-gradient(180deg, ${band} 0, ${band} ${BAND}px, ${p.line} ${BAND}px, ${p.line} ${BAND + 1}px, ${p.margin} ${BAND + 1}px, ${p.margin} ${BAND + 2}px, transparent ${BAND + 2}px), repeating-linear-gradient(180deg, transparent 0 19px, ${p.rule} 19px 20px), ${paper}; box-shadow: 0 8px 18px rgba(55, 35, 18, 0.32); display: flex; flex-direction: column; justify-content: center; align-items: center; padding: ${BAND + 9}px 14px 10px; cursor: pointer;`;
    }

    function cardHtml(item) {
        const p = palette;
        const stage = stageOf(item.word);
        const tag = `<span style="position: absolute; left: 12px; top: 0; height: ${BAND}px; display: flex; align-items: center; font-size: 10.2px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: ${p.labelInk}; pointer-events: none;">Box ${boxOf(stage)}</span>`;
        const word = `font-size: ${WORD_SIZE}px; font-weight: 700; line-height: 1.15; color: ${p.ink}; text-align: center; word-break: break-word;`;

        return `<div class="flashcards-card" style="position: absolute; left: 0; top: 0; width: ${CARD_W}px; height: ${CARD_H}px; perspective: 1000px; transform: ${REST};">
            <div class="flashcards-flipper-inner" id="card-inner" style="width: 100%; height: 100%; position: relative; transform-style: preserve-3d; transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1); transform: ${state.isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)'};">
                <div class="card-face-front" data-press style="${faceStyle(p.paper, bandOf(stage), false)}">
                    ${tag}
                    <div class="flashcards-word-text" style="${word}">${speech.speakerHtml(item.word.original, item.originalLang, p.sayIcon, SAY_LEAD)}${lineHtml(item.word.original)}</div>
                </div>
                <div class="card-face-back" data-press style="${faceStyle(p.paperBack, p.backBand, true)}">
                    ${tag}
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
     * Coloured as the buttons of the pictures, a terracotta and a sage, drawn
     * round in the shelf's ink and raised on an edge of their own colour: a
     * button in a cabinet of cardboard and wood is a thing that is pressed
     * down, and shows it.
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

    const KEY_LEFT = `<svg ${ICON} width="16" height="16" stroke-width="2.4" style="opacity: 0.8;"><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></svg>`;
    const KEY_RIGHT = `<svg ${ICON} width="16" height="16" stroke-width="2.4" style="opacity: 0.8;"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>`;

    const CLOSE_ICON = `<svg ${ICON} width="14" height="14" stroke-width="2.6"><path d="M6 6l12 12M18 6L6 18" /></svg>`;

    const BUTTON = 'flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; height: 46px; padding: 0 8px; box-sizing: border-box; border-radius: 13px; cursor: pointer; color: #ffffff; transition: transform 0.08s, box-shadow 0.08s;';

    const lifted = (edge) => `0 3px 0 ${edge}, 0 6px 12px rgba(40, 25, 12, 0.22)`;
    const raised = (edge) => `box-shadow: ${lifted(edge)};`;

    // Pressed down onto its edge while the finger is on it
    function press(btn, edge) {
        const down = () => {
            btn.style.transform = 'translateY(2px)';
            btn.style.boxShadow = `0 1px 0 ${edge}, 0 3px 6px rgba(40, 25, 12, 0.2)`;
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
     * buttons under the card. Under the card, the cards of the run still to
     * come, as a second card showing at its edge -- none on the last one. A
     * press on the wash -- or on the cross in its corner -- puts the card back
     * in its box and leaves the run, which is the way back to the shelf: a run
     * is every ready card in a box, forty of them in a box of new words, and
     * nobody should have to answer forty to choose another box.
     */
    function overlayHtml() {
        const p = palette;

        return `<div class="flashcards-overlay" style="position: absolute; left: 0; top: 0; right: 0; bottom: 0; z-index: 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 13px;">
            <div class="flashcards-wash" data-press style="position: absolute; left: 0; top: 0; right: 0; bottom: 0; border-radius: 10px; background: ${p.wash}; cursor: pointer;"></div>
            <button class="flashcards-close" aria-label="Back to the shelf" title="Back to the shelf" style="position: absolute; top: 8px; right: 8px; display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; padding: 0; box-sizing: border-box; border-radius: 50%; background: ${p.labelPaper}; border: 1.3px solid ${p.line}; box-shadow: inset 0 0 0 2px ${p.brass}, 0 2px 4px rgba(30, 18, 8, 0.3); color: ${p.labelInk}; cursor: pointer;">${CLOSE_ICON}</button>
            <div class="flashcards-card-slot" style="position: relative; width: ${CARD_W}px; height: ${CARD_H}px; flex: none;">
                <div class="flashcards-deck" style="position: absolute; left: 0; top: 0; width: 100%; height: 100%; box-sizing: border-box; border-radius: 10px; border: 1.3px solid ${p.line}; background: linear-gradient(180deg, ${p.backBand} 0, ${p.backBand} ${BAND}px, ${p.line} ${BAND}px, ${p.line} ${BAND + 1}px, transparent ${BAND + 1}px), ${p.paperBack}; transform: translate(7px, 5px) rotate(3.2deg); box-shadow: 0 8px 16px rgba(55, 35, 18, 0.28);"></div>
            </div>
            <div class="flashcards-buttons-row" style="position: relative; display: flex; gap: 10px; width: ${CARD_W}px; flex: none;">
                <button class="flashcards-btn-flip" id="btn-flip" aria-label="Flip" title="Flip the card" style="${BUTTON} border: 1.3px solid ${p.line}; background: ${p.flip}; ${raised(p.flipEdge)}">${KEY_LEFT}${FLIP_ICON}</button>
                <button class="flashcards-btn-know" id="btn-know" aria-label="Know" title="I know it" style="${BUTTON} border: 1.3px solid ${p.line}; background: ${p.know}; ${raised(p.knowEdge)}">${KNOW_ICON}${KEY_RIGHT}</button>
            </div>
        </div>`;
    }

    const overlayEl = () => (stageEl ? stageEl.querySelector('.flashcards-overlay') : null);
    const cardEl = () => (stageEl ? stageEl.querySelector('.flashcards-card') : null);

    // The table's furniture, which comes and goes with the card on it
    const TABLE = ['.flashcards-wash', '.flashcards-buttons-row', '.flashcards-close', '.flashcards-deck'];

    function ensureOverlay() {
        let overlay = overlayEl();
        if (overlay) return overlay;

        overlay = $(stageEl, overlayHtml());

        // Laid out unseen, and brought in by showTable
        TABLE.forEach(sel => {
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

        const was = slot.querySelector('.flashcards-card');
        if (was) was.remove();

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

    // Whether cards of the run are still to come after the one on the table
    const moreToCome = () => !!state.sessionPool && state.currentIndex < state.sessionPool.length - 1;

    // The table's furniture in and out: the wash, the buttons, the cross, and
    // the cards still to come under the card
    function showTable(on) {
        const overlay = overlayEl();
        if (!overlay) return;

        const fade = (el, to) => {
            if (!el) return;
            el.style.pointerEvents = to ? '' : 'none';
            el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: to }], { duration: dur(220), easing: 'ease-out', fill: 'forwards' });
        };

        TABLE.forEach(sel => fade(overlay.querySelector(sel), on && (sel !== '.flashcards-deck' || moreToCome()) ? 1 : 0));
    }

    /*
     * ---- Flights ----
     *
     * A card out of a box: from the box's opening, small and askew, up out of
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
        const s = layoutOf().w * 0.62 / CARD_W;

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
        const s = layoutOf().w * 0.62 / CARD_W;

        return card.animate([
            { transform: REST, opacity: 1 },
            { transform: `translate(${dx}px, ${dy - 24}px) scale(${s * 1.08}) rotate(5deg)`, opacity: 1, offset: 0.72 },
            { transform: `translate(${dx}px, ${dy + 8}px) scale(${s}) rotate(3deg)`, opacity: 0 }
        ], { duration: dur(560), easing: 'ease-in-out', fill: 'forwards' });
    }

    const settled = (animation) => animation.finished.catch(() => null);

    // Rays round a box: a card landing up (sage), down (terracotta), or a box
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

        const timer = $(box, `<span class="flashcards-timer" aria-hidden="true" style="position: absolute; left: 50%; top: ${Math.max(0, L.rimTop - 6)}px; z-index: 2; display: inline-flex; align-items: center; gap: 3px; padding: 2.5px 7px 2.5px 4px; border-radius: 99px; background: ${p.labelPaper}; border: 1.3px solid ${p.line}; box-shadow: 0 3px 6px rgba(30, 18, 8, 0.3); font-size: ${L.badgeFont}px; font-weight: 700; line-height: 1; color: ${p.labelInk}; white-space: nowrap; transform: translateX(-50%); pointer-events: none;">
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
    function openBox(n) {
        if (busy || state.sessionPool) return;

        const setId = state.selectedSetId;
        const box = boxEl(n);
        const inBox = store.wordsOf(setId).filter(item => boxOf(stageOf(item.word)) === n);

        if (!inBox.length) return refuse(box, null);

        const due = store.duePool(setId, false).filter(item => boxOf(stageOf(item.word)) === n);

        if (!due.length && !earlyAllowed()) {
            const soonest = inBox.reduce((first, item) => {
                const at = spacedRepetitions.getWordProgress(item.word).nextRepetition;
                return at && (!first || at < first) ? at : first;
            }, null);

            return refuse(box, soonest);
        }

        // Ahead of the timers, everything the box holds -- duePool's own
        // answer when nothing is due, shuffled as it shuffles
        const pool = due.length ? due : store.duePool(setId, true).filter(item => boxOf(stageOf(item.word)) === n);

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
        openNumber = boxOf(stageOf(held.word));
        refreshBoxes();

        const box = boxEl(openNumber);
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
        const from = openNumber;
        const dest = boxOf(stageOf(item.word));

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

        if (dest > FEW && !state.wide) return widen(go);
        go();
    }

    /*
     * Six boxes become fourteen under a card in the air. The new shelf comes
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

        stageEl.querySelectorAll('.flashcards-box, .flashcards-plant').forEach((box, i) => {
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

        state.wide = state.wide || boxOf(highest()) > FEW;
        held = state.sessionPool ? state.sessionPool[state.currentIndex] : null;
        openNumber = held ? boxOf(stageOf(held.word)) : null;

        const set = store.sets().find(s => s.id === state.selectedSetId);
        const p = palette;

        const header = $(container, `<div class="flashcards-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6.8px;">
            <div class="flashcards-header-info" style="display: flex; flex: 1; align-items: center; gap: 6.8px;">
                <a class="back-btn" href="index.html" title="Back" style="display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; width: 29px; height: 29px; flex: none; background: transparent; border: 1px solid ${p.chromeBorder}; border-radius: 10.2px; color: ${p.backBtn}; cursor: pointer; padding: 0; text-decoration: none;"><svg viewBox="0 0 24 24" width="18.8" height="18.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H5" /><path d="M11 6l-6 6 6 6" /></svg></a>
            </div>
            <div class="flashcards-title" style="display: flex; flex: 0 1 auto; min-width: 0; max-width: 214px; justify-content: center;">${plateHtml(escapeText((set && set.title) || 'Flashcards'), 12.3, 11, 26, 4)}</div>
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
            if (box && !e.target.closest('.flashcards-overlay')) openBox(+box.dataset.box);
        });

        if (held) {
            layCard(held);
            showTable(true);
        }

        // The arrows once a page, over the shelf the player arrives at
        if (!introduced && !held) {
            introduced = true;
            const token = drawn;
            setTimeout(() => introArrows(token), 350);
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
         * Wood, cardboard and paper in the soft, warm colours of the owner's
         * pictures -- a painted storybook rather than a photograph: nothing
         * saturated, little gradient, and everything drawn round in one dark
         * brown ink (`line`).
         *
         * The same things in both themes, because they are things: in the dark
         * one the wood and the kraft are a shade down, the cards stay light
         * paper with dark ink, as the bubbles keep their pale fills. Only the
         * way out and the gear are the app's, in its own chrome -- they are
         * the page's furniture, not the cabinet's.
         */
        const light = {
            line: '#54402f',
            frame: '#93735a', frameLow: '#86674e',
            wall: '#ab8d6f', wallSeam: 'rgba(78, 57, 40, 0.32)', wallShade: 'rgba(60, 40, 25, 0.22)',
            plankTop: '#c4a483', plankFront: '#a08060', plankShade: 'rgba(60, 40, 25, 0.28)',
            kraft: '#cfaa80', kraftLow: '#c39d72', kraftLight: '#e3cba8', rim: '#dcc09b',
            inside: '#8c6d52', insideLeft: '#7c5f47', insideRight: '#9d7c5e',
            boxShadow: 'rgba(55, 35, 20, 0.22)',
            paper: '#fcf6e4', paperBack: '#f5ecd6', cardLine: '#7d634d', cardRule: 'rgba(125, 99, 77, 0.35)',
            brass: '#caa57f', labelPaper: '#f9f0dd', labelInk: '#4a3628', stampInk: '#5a4331',
            pill: '#6f5644', pillInk: '#fbf3e3', ready: '#7d9e77', readyInk: '#ffffff',
            flip: '#dc9470', flipEdge: '#ae6c4d', know: '#90bd99', knowEdge: '#679773',
            wash: 'rgba(72, 50, 30, 0.42)',
            arrow: '#fff7e6', arrowShade: 'rgba(50, 32, 18, 0.5)',
            upRay: '#a8d4a2', downRay: '#eda083', doneRay: '#f0cb72',
            leaf: '#93b087', leafDark: '#7a9970', leafVein: '#5f7d56', pot: '#c98b69', potRim: '#d79d7c'
        };

        const dark = {
            ...light,
            line: '#3e2e21',
            frame: '#725a47', frameLow: '#654f3e',
            wall: '#856c56', wallSeam: 'rgba(35, 24, 15, 0.38)', wallShade: 'rgba(25, 15, 8, 0.3)',
            plankTop: '#a2876c', plankFront: '#806650', plankShade: 'rgba(15, 8, 3, 0.4)',
            kraft: '#c09c74', kraftLow: '#b28f69', kraftLight: '#d4b994', rim: '#cdb08c',
            inside: '#7a5f47', insideLeft: '#6b533e', insideRight: '#8a6d53',
            boxShadow: 'rgba(20, 12, 5, 0.3)',
            paper: '#f6eedc', paperBack: '#eee3cb',
            brass: '#bf9a75', labelPaper: '#f3e8d2',
            wash: 'rgba(12, 8, 4, 0.5)'
        };

        palette = {
            ...(isDark ? dark : light),

            // The way out and the gear stand on the page, like dict's header
            // buttons, and are outlined the same — see tokens.chrome.
            chromeBorder: t.chrome,
            backBtn: t.muted,

            // Ink on cream paper whichever the theme: the card is paper in both
            ink: '#3a2a1c',
            rule: 'rgba(110, 145, 170, 0.18)',
            margin: 'rgba(214, 120, 100, 0.35)',
            backBand: isDark ? '#d6bf9a' : '#e3cfaa',

            // The speaker beside the word is an offer rather than the thing to
            // press, so it sits quiet until it answers -- a faded brown on the
            // paper, which is light in both themes.
            sayIcon: '#a08868'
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

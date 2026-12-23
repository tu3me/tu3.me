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
     * `currentIndex` is how many of them have been answered, so the first not
     * yet answered; `view` the card on the table, which is that one or, gone
     * back to with the arrows in the header, one answered before it; `answers`
     * what each was answered, by its place in the run, with the moment the
     * answer was written. A card is answered once: one gone back to is only
     * shown with its answer (see layCard), so the word's history is never
     * rewritten here.
     */
    function getEmptyState() {
        return { selectedSetId: null, currentIndex: 0, view: 0, answers: [], rounds: [], isFlipped: false, sessionPool: null, sessionAt: null, allowEarly: false };
    }

    const MINUTE = 60 * 1000;
    const HOUR = 60 * MINUTE;
    const DAY = 24 * HOUR;

    // Animations are skipped, not slowed, for somebody who has asked for less
    // motion: every one of them here is decoration on a change of state.
    const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = (ms) => (MOTION ? ms : 1);

    // Keyboard: ← don't know, → know, ↑ ↓ or space turns the card over
    const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];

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
     * The room is the whole of the face, less its padding.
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
     * The speaker before the word says it, in its face's language. It is all
     * of the card that speaks now: a press anywhere else on the card turns it
     * over (the owner's call, 20 November 2026), where until then the letter,
     * the word and the line under a finger were said, one deeper at each tap.
     * The speaker's is the one sound the switch in the header leaves alone --
     * see speech.say.
     */
    function sayFrom(speaker, text, lang) {
        if (text) speech.say(text, lang, () => {}, speaker);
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
     * All fourteen, three to a shelf -- the second picture the owner gave --
     * with the fifteenth place holding the desk lamp (see the night below).
     * For most of 20 November the shelf began with five boxes, two to a
     * shelf, and grew when a card needed the sixth; the owner took that out
     * the same evening.
     */
    const LAST = 14;

    const boxOf = (stage) => Math.max(1, stage || 0);

    /*
     * Every length a box is drawn with. The width is not here: it is what the
     * shelf leaves once the gaps are taken out -- see layoutOf.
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
     *   badgeTop, foot*     the badge saying how the box asks (see boxBadge),
     *                       below the front's top edge, and the line of
     *                       figures at the foot of the front -- low, a pixel
     *                       off the bottom (5.5 under the label it replaced),
     *                       to leave the badge its room
     *   aim                 where the night's desk lamp points from the free
     *                       place, in radians: up and to the left, 50 degrees
     *                       above the level (the owner, 15 December 2026; it
     *                       pointed at the middle of the cabinet, about 68)
     *   badge*              the timer a box shows when pressed with nothing
     *                       ready in it (see refuse)
     */
    const SHELF = {
        name: 'all', cols: 3, count: LAST, padX: 14, gap: 13, rowGap: 10, plank: 8, boxH: 76,
        rimTop: 3, frontTop: 32, inset: 9, round: 2.5, layers: 4, band: 3.4, raise: 3.6,
        badgeTop: 6, aim: -130 * Math.PI / 180,
        footBottom: 1, footFont: 8.4, footIcon: 8.4, footGap: 3.5,
        badgeFont: 9.6, badgeIcon: 11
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
        const L = SHELF;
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

    // The verdict on the card asked another way, from the moment it is given until answer() writes it -- a wrong
    // one waits on the table for a press (see verdict, settle). Its progress dot and its sound go with the verdict
    let pendingAnswer = null;

    // Which box the run is being played out of, for the cheer when it is done
    let openNumber = null;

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
        const boxes = Array.from({ length: LAST + 1 }, () => ({ total: 0, ready: 0, soonest: null, painted: false, strung: false }));

        // The lowest and the highest stage in the set, the card on the table
        // among them: it is taken out of its box, not out of the game, and a
        // box would lose its string the moment its last laggard was lifted
        let low = Infinity;
        let high = -Infinity;

        store.wordsOf(setId).forEach(item => {
            const progress = spacedRepetitions.getWordProgress(item.word);
            const stage = progress.stage || 0;
            low = Math.min(low, stage);
            high = Math.max(high, stage);

            if (same(item, held)) return;

            const box = boxes[boxOf(progress.stage)];

            box.total += 1;

            if (due.has(item.word.original)) box.ready += 1;
            else if (progress.nextRepetition && (!box.soonest || progress.nextRepetition < box.soonest)) box.soonest = progress.nextRepetition;
        });

        /*
         * The shelf as a picture of how far the set has come (the owner, 22
         * November 2026): a box takes its stage's colour once a card has got
         * as far as its stage -- one card at stage 5 or above paints box 5 --
         * and its string of lights once every card has; by the end of the
         * game, every box painted and strung. Box 1 by the same count: painted
         * at the first answer, strung once every word has been answered at
         * least once. By where the cards are now, as everything on the shelf
         * is: a card got wrong goes back three boxes, and may take a string
         * down with it.
         */
        boxes.forEach((box, n) => {
            box.painted = n >= 1 && high >= n;
            box.strung = n >= 1 && low >= n;
        });

        return boxes;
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
     * The colour of a stage, which a box takes once a card has got as far as
     * it (see boxTone) -- until December 2026 the colour of the band across
     * the top of a card, too: the colour the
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

    /*
     * The boxes with a card ready in them hop now and then, one at a time and
     * at no fixed beat -- a double hop, two in a row, the second a little
     * lower: the owner's call, 20 November 2026, in place of the cards inside
     * them hopping as the catalog's bubbles do. Not while a card is on the
     * table, and not at all with the set's Bounce switched off in its view
     * menu, the same switch that stills the bubbles.
     *
     * With a soft rustle as a box goes up (the owner, December 2026; as it
     * landed until 19 December, which was heard as late), but only for the
     * first HOP_SOUNDS hops after the player last did anything: then the hops
     * go on without a sound until the next press or key (the owner, 15
     * December 2026), so that a shelf left open is not a noise that never
     * stops. As the last one heard ends, the gear shows for a moment that the
     * sound has gone quiet (page.showSilenced); its coming back is not shown.
     * A tab out of sight neither hops nor rustles.
     *
     * The draft of 13-14 December hopped every three to six seconds in hard
     * steps (step-end keyframes); the owner kept the app's beat and smooth hop.
     * The run up the shelf when the page opened (arrows from box to box, a
     * box hopping after each with a rising pop) was taken out on 15 December
     * 2026, by the owner's decision.
     *
     * Up and down only, with no squash and stretch (19 December 2026). The
     * app is shown at a zoom (see app.css), so a box stands on a fraction of
     * a screen pixel; a box set moving was drawn as a layer of its own,
     * snapped to whole pixels, and drawn back in its place once it stopped
     * -- and the owner saw its pixels settle a moment after every hop. Every
     * box is a layer all the time now (see boxHtml), so it is drawn the one
     * way still and moving; and nothing that moves a box scales it, because
     * a layer that has been scaled is drawn again at the scale it was taken
     * to, and the box would look different after its first hop than before.
     */
    const HOP_LENGTH = 700;

    function hopBox(box) {
        if (!box) return;

        box.animate([
            { transform: 'translateY(0)' },
            { transform: 'translateY(-3px)', offset: 0.15 },
            { transform: 'translateY(0.4px)', offset: 0.32 },
            { transform: 'translateY(0)', offset: 0.46 },
            { transform: 'translateY(-2.4px)', offset: 0.6 },
            { transform: 'translateY(0.25px)', offset: 0.78 },
            { transform: 'translateY(0)' }
        ], { duration: HOP_LENGTH, easing: 'ease-out' });
    }

    function bouncing() {
        const set = store.sets().find(s => s.id === state.selectedSetId);
        return MOTION && !!set && store.viewOf(set).bounce;
    }

    let idleTimer = null;

    const HOP_SOUNDS = 9;
    let hopsHeard = 0;

    // Anything the player does gives the hops their sound back. In the capture phase, so that nothing on the page
    // can keep it from being seen
    ['pointerdown', 'keydown'].forEach(type => window.addEventListener(type, () => { hopsHeard = 0; }, true));

    function idleHops(token) {
        clearTimeout(idleTimer);

        idleTimer = setTimeout(() => {
            if (token !== drawn || !stageEl) return;

            if (!busy && !held && !tableUp && !covered && !document.hidden && bouncing()) {
                const ready = Array.from(stageEl.querySelectorAll('.flashcards-box')).filter(box => /^\d+$/.test(box.dataset.press));

                if (ready.length) {
                    hopBox(ready[Math.floor(Math.random() * ready.length)]);

                    // A very short, quiet breath of noise as the box goes up, a little different in loudness every
                    // time. It came as the box first landed, 220 ms on (32% of the 700 ms hop), and was heard as
                    // late (the owner, 19 December 2026)
                    if (hopsHeard < HOP_SOUNDS) {
                        hopsHeard += 1;
                        sfx.gust(0, 25, 0.012 + Math.random() * 0.006);

                        // The last one heard: once its box is down, the gear turns over for a moment to show the
                        // sound struck through -- the hops go quiet now, nothing is switched off (the owner, the
                        // same day). Not if it was not heard, nor if the player has done anything meanwhile
                        if (hopsHeard === HOP_SOUNDS && sfx.audible()) {
                            setTimeout(() => {
                                if (token === drawn && hopsHeard >= HOP_SOUNDS && !covered && !tableUp && !document.hidden) page.showSilenced();
                            }, HOP_LENGTH);
                        }
                    }
                }
            }

            idleHops(token);
        }, 900 + Math.random() * 1400);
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
     * Everything is drawn round, as the pictures are -- once in the shelf's
     * dark ink, which made the boxes look drawn for children (the owner, 22
     * November 2026); now in a darker shade of the box's own card (boxLine,
     * see boxTone).
     *
     * And it has depth, which the first flat drawing of it lost (the owner,
     * the same day): the front darker towards its foot and at both ends, as a
     * box lit from above is; the inside darker the deeper it goes; the cards
     * at the back in the box's shadow, each with the shadow of the one in
     * front of it across it. The box cast its shadow on the wall and the
     * shelf too until the owner took it off, the same picture in hand (22
     * November 2026).
     *
     * A long box, going a good way back into the cabinet (the owner, 22
     * November 2026): its back edge higher above the front and narrower than
     * it was (rimTop, inset), and all of the opening -- the rim, the cards --
     * darker the further back it is, in the dark at the back of the cabinet
     * (`depthShade`).
     *
     * In SVG, sized to the box in pixels, so that the lines fall on the same
     * places at either size; the lettering stays HTML on top -- see boxInner.
     */
    /*
     * The cardboard of a box with cards in it, in its stage's colour (the
     * owner's picture, 22 November 2026), once a card has got as far as it
     * (see shelfCounts): the hue its cards wear (bandOf)
     * laid on the kraft at the kraft's own lightness -- painted cardboard,
     * its light and its shading where they were, only the colour changed.
     * The stages' own colours are pale pastels, and mixed into the kraft
     * they only bleached it: half and half, even three parts to one, the
     * boxes came out a washed khaki beside the picture's teal and coral.
     * Less of it inside, which is in the box's own shadow; at night less
     * colour all round, the room being dark. A box no card has reached
     * stays plain kraft.
     */
    function boxTone(n, info) {
        const p = palette;
        const tone = info.painted ? paintedTone(n, p) : p;

        /*
         * Every line on a box -- round its front and rim, its label and its
         * tag -- in a darker shade of the box's own cardboard, not the
         * shelf's dark ink (the owner, 22 November 2026, beside a picture of
         * the same shelf: with the near-black outline the boxes looked drawn
         * for children). So a box is told from the wall by its colour and its
         * shadow, as in the picture, and the line only firms up its edge.
         */
        return { ...tone, boxLine: mixHex(tone.kraftLow, p.line, isNight ? 0.5 : 0.55) };
    }

    /*
     * By day a quieter colour than first tried (0.36, the owner: too
     * bright), and quieter again beside the owner's picture of the shelf
     * (22 November 2026), whose teal box is a greyed sage (0.25 until then);
     * at night quieter still.
     */
    function paintedTone(n, p) {
        const { h } = toHsl(bandOf(n));
        const sat = isNight ? 0.16 : 0.2;
        const paint = (key, share) => mixHex(p[key], fromHsl(h, sat, toHsl(p[key]).l), share);

        return {
            ...p,
            kraft: paint('kraft', 0.85), kraftMid: paint('kraftMid', 0.85), kraftLow: paint('kraftLow', 0.85),
            kraftLight: paint('kraftLight', 0.8), rim: paint('rim', 0.8),
            inside: paint('inside', 0.5), insideLow: paint('insideLow', 0.45)
        };
    }

    // #rrggbb to hue (degrees), saturation and lightness (0..1), and back
    function toHsl(hex) {
        const v = parseInt(hex.slice(1), 16);
        const [r, g, b] = [v >> 16, (v >> 8) & 255, v & 255].map(c => c / 255);
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const l = (max + min) / 2;
        const d = max - min;
        if (!d) return { h: 0, s: 0, l };

        const s = d / (1 - Math.abs(2 * l - 1));
        const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        return { h: (h * 60 + 360) % 360, s, l };
    }

    function fromHsl(h, s, l) {
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs((h / 60) % 2 - 1));
        const m = l - c / 2;
        const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
        return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
    }

    function boxSvg(n, info, L, garland) {
        const p = boxTone(n, info);
        const W = L.w;
        const H = L.boxH;
        const ft = L.frontTop;
        const rt = L.rimTop;
        const ins = L.inset;
        const r = (v) => Math.round(v * 100) / 100;

        const k = layersFor(info.total, L.layers);
        const up = info.ready ? Math.max(1, Math.round(k * info.ready / info.total)) : 0;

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

            // Plain paper while it is in a box -- the box wears the stage's
            // colour now (22 November 2026, the owner: white, if not snow
            // white, and not coloured; for two days before that each card in
            // a box was in its stage's colour). An older paper than the card
            // on the table's, which by day shone out of the boxes too white
            // (the owner). Further back further into the box's shadow, and
            // at night all of it in the dark of the room
            const tint = mixHex(p.boxPaper, p.cardShade, (isNight ? 0.4 : 0) + (1 - depth) * 0.3);

            // The shadow this card throws on the one behind it
            const cast = i > 0 ? `<rect x="${r(left - 0.5)}" y="${r(y - 2.6)}" width="${r(w + 1)}" height="2.8" rx="1.4" fill="${p.cardCast}" />` : '';

            // Its edge a little darker than its own paper, not drawn round
            // in ink: the cast above it is what parts it from the next
            cards += cast
                + `<rect x="${r(left)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="1.6" fill="${tint}" stroke="${mixHex(tint, p.cardLine, 0.6)}" stroke-width="0.8" />`;
        }

        // The inside all one, the two side walls the colour of the back (the
        // owner, 22 November 2026: each was a shade of its own, the left
        // darker, the right lighter), and the corners where they meet it
        // drawn as dark lines, as in the owner's picture
        const id = `fc-${L.name}-${n}`;
        const front = `x="0.55" y="${ft}" width="${r(W - 1.1)}" height="${r(H - ft - 0.55)}" rx="${L.round}"`;

        /*
         * Its shadow hard and flat, as everything in the owner's picture is
         * (22 November 2026), and all one shade: on the back of the cabinet
         * its own outline moved to the right, as a lamp up to the left would
         * throw it, and under it a band it stands in, running a little way up
         * its left side at the bottom corner and out to the right as far as
         * the outline -- the box drawn over all but a strip down its right
         * side and along its foot. The two are one path, wound the same way,
         * so that where they overlap the shade is laid once and not twice;
         * the band was darker than the outline for an evening, and the owner
         * asked for the one line.
         *
         * Until that day a drop-shadow filter on the drawing and a soft patch
         * under its foot -- the filter the dearest thing on the shelf, worked
         * out again whenever the box was drawn -- and for an hour no shadow
         * at all.
         */
        const CAST = { x: 5.5, y: 1.5 };
        const cast = (x, y) => `${r(x + CAST.x)} ${r(y + CAST.y)}`;
        const band = { x0: -1.6, x1: W + CAST.x, y0: H - 6.5, y1: H + 3, round: 2.5 };
        const shadow = `M${cast(ins, rt)}L${cast(W - ins, rt)}L${cast(W, ft)}L${cast(W, H)}L${cast(0, H)}L${cast(0, ft)}Z`
            + `M${r(band.x0 + band.round)} ${r(band.y0)}H${r(band.x1 - band.round)}A${band.round} ${band.round} 0 0 1 ${r(band.x1)} ${r(band.y0 + band.round)}V${r(band.y1 - band.round)}A${band.round} ${band.round} 0 0 1 ${r(band.x1 - band.round)} ${r(band.y1)}H${r(band.x0 + band.round)}A${band.round} ${band.round} 0 0 1 ${r(band.x0)} ${r(band.y1 - band.round)}V${r(band.y0 + band.round)}A${band.round} ${band.round} 0 0 1 ${r(band.x0 + band.round)} ${r(band.y0)}Z`;

        return `<svg class="flashcards-box-art" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none;">
            <defs>
                <linearGradient id="${id}-k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.kraft}" /><stop offset="0.55" stop-color="${p.kraftMid}" /><stop offset="1" stop-color="${p.kraftLow}" /></linearGradient>
                <linearGradient id="${id}-e" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.edgeShade}" /><stop offset="0.14" stop-color="${p.edgeShade}" stop-opacity="0" /><stop offset="0.8" stop-color="${p.edgeShade}" stop-opacity="0" /><stop offset="1" stop-color="${p.edgeShade}" /></linearGradient>
                <linearGradient id="${id}-i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.inside}" /><stop offset="1" stop-color="${p.insideLow}" /></linearGradient>
                <linearGradient id="${id}-d" gradientUnits="userSpaceOnUse" x1="0" y1="${rt}" x2="0" y2="${ft}"><stop offset="0" stop-color="${p.depthShade}" /><stop offset="0.75" stop-color="${p.depthShade}" stop-opacity="0" /></linearGradient>
            </defs>
            <path d="${shadow}" fill="${p.wallCast}" />
            <polygon points="0.6,${ft} ${ins},${rt} ${r(W - ins)},${rt} ${r(W - 0.6)},${ft}" fill="${p.rim}" stroke="${p.boxLine}" stroke-width="1" stroke-linejoin="round" />
            <polygon points="2.4,${ft} ${r(ins + 1.6)},${rt + 2.2} ${r(W - ins - 1.6)},${rt + 2.2} ${r(W - 2.4)},${ft}" fill="url(#${id}-i)" />
            <path d="M${r(ins + 1.6)} ${rt + 2.2}V${ft}M${r(W - ins - 1.6)} ${rt + 2.2}V${ft}" stroke="${mixHex(p.insideLow, '#1a120c', 0.5)}" stroke-width="1" />
            <path d="M${r(ins + 1.8)} ${rt + 2.9}H${r(W - ins - 1.8)}" stroke="${p.rimShade}" stroke-width="1.4" />
            ${cards}
            <polygon points="0.6,${ft} ${ins},${rt} ${r(W - ins)},${rt} ${r(W - 0.6)},${ft}" fill="url(#${id}-d)" />
            <rect x="1" y="${ft - 1.6}" width="${r(W - 2)}" height="3" fill="${p.frontCast}" />
            <rect ${front} fill="url(#${id}-k)" stroke="${p.boxLine}" stroke-width="1" />
            <rect ${front} fill="url(#${id}-e)" />
            <path d="M2.6 ${ft + 1.7}H${r(W - 2.6)}" stroke="${p.kraftLight}" stroke-width="1.2" stroke-linecap="round" />
            ${garland ? garland.art : ''}
        </svg>`;
    }

    /*
     * The fairy lights on a box: a string of small bulbs on every box all the
     * set's cards have got as far as (see shelfCounts) -- the owner's call, 22
     * November 2026. From 20 November until then they hung on every box with
     * a card ready in it and on no other, in place of a string round the
     * whole cabinet and the neon stars between the boxes, so that the boxes
     * that wanted opening were the lit ones; that is the mustard tag's to say
     * now, and the hop's.
     *
     * Thrown over the box rather than strung along a line -- the owner, after
     * a picture of Christmas lights on these boxes: a loose string that goes
     * over the top and the opening, round a front corner, hangs down a side
     * into the gap, or lies in a loop along the foot; bulbs at uneven steps
     * and of uneven sizes. Which of four drapes, which way round, and every
     * bend of it a little off, is the box's number's to say -- a seeded
     * random -- so a box keeps its string from one look to the next. All of
     * them keep clear of the label and the figures in the middle of the front.
     *
     * At night the light is deep and warm, amber rather than yellow: a hot
     * white core in every bulb, a wide halo that lightens the cardboard round
     * it (screened over the box's drawing), a soft band of light along the
     * whole wire, the box itself warmed by it, and a few sparks in the air.
     * Bulbs and sparks twinkle each in its own time (see twinkle). By day the
     * string is off: glass the colour of the kraft and a thin wire, nothing
     * that asks to be looked at -- the mustard tag on the box says the same
     * thing by day.
     */
    const BULBS = ['#ffa63a', '#ffb44a', '#ff9d36', '#ffbe5a', '#ffaa44'];

    // A small random that gives the same numbers for the same seed
    function seeded(seed) {
        let x = (seed * 7919 + 104729) % 233280;
        return () => {
            x = (x * 9301 + 49297) % 233280;
            return x / 233280;
        };
    }

    // The four drapes, as the points the string passes through: over the top
    // and down a side past the front corner; across the top, round the other
    // front corner and in a loop along the foot; heaped at the foot with an
    // end thrown up over a back corner; down a side from across the top
    const DRAPES = [
        (W, H, ft, rt) => [[-5, rt + 1], [W * 0.18, rt - 7], [W * 0.5, rt + 9], [W * 0.8, rt - 2], [W + 3, ft + 3], [W + 5, ft + 22], [W + 1, H - 10]],
        (W, H, ft, rt) => [[W + 6, rt - 4], [W * 0.62, rt + 7], [W * 0.3, rt - 3], [2, ft + 3], [-4, ft + 18], [W * 0.18, H + 1], [W * 0.55, H - 3], [W * 0.85, H + 1.5], [W + 4, H - 8]],
        (W, H, ft, rt) => [[-5, H - 12], [W * 0.12, H + 1.5], [W * 0.34, H - 5], [W * 0.56, H + 1], [W * 0.8, H - 4], [W + 4, H - 14], [W + 6, ft + 6], [W - 6, rt - 5], [W * 0.62, rt + 3]],
        (W, H, ft, rt) => [[W * 0.85, rt - 6], [W * 0.55, rt + 6], [W * 0.25, rt - 2], [-3, ft + 1], [-6, ft + 20], [-2, H - 16], [-5, H - 4]]
    ];

    // A smooth curve through the points, as Catmull-Rom is: the path, and
    // the curve sampled finely, for the bulbs to be spaced along it
    function smooth(pts) {
        const f = (v) => Math.round(v * 10) / 10;
        const samples = [];
        let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;

        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i - 1] || pts[i];
            const p1 = pts[i];
            const p2 = pts[i + 1];
            const p3 = pts[i + 2] || p2;
            const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
            const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];

            d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;

            for (let k = 0; k < 12; k++) {
                const t = k / 12;
                const u = 1 - t;
                samples.push({
                    x: u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0],
                    y: u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]
                });
            }
        }

        const last = pts[pts.length - 1];
        samples.push({ x: last[0], y: last[1] });

        return { d, samples };
    }

    function garlandSvg(n, L) {
        const p = palette;
        const f = (v) => Math.round(v * 10) / 10;
        const rnd = seeded(n * 31 + 3);
        const W = L.w;

        const drape = DRAPES[n % DRAPES.length];
        const mirror = rnd() < 0.5;
        const jitter = 1.8;

        const pts = drape(W, L.boxH, L.frontTop, L.rimTop).map(([x, y]) => [
            (mirror ? W - x : x) + (rnd() - 0.5) * 2 * jitter,
            y + (rnd() - 0.5) * 2 * jitter
        ]);

        const { d, samples } = smooth(pts);

        // Bulbs at uneven steps along the string
        const run = [0];
        for (let i = 1; i < samples.length; i++) run.push(run[i - 1] + Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y));

        const pointAt = (dist) => {
            let i = 1;
            while (i < run.length - 1 && run[i] < dist) i++;
            const k = (dist - run[i - 1]) / Math.max(0.001, run[i] - run[i - 1]);
            return { x: samples[i - 1].x + (samples[i].x - samples[i - 1].x) * k, y: samples[i - 1].y + (samples[i].y - samples[i - 1].y) * k };
        };

        const length = run[run.length - 1];
        const stops = [];
        for (let dist = 6 + rnd() * 10; dist < length - 3; dist += 22 + rnd() * 10) stops.push(dist);

        let bulbs = '';
        let sparks = '';

        const lights = [];

        stops.forEach((dist, k) => {
            const pt = pointAt(dist);
            lights.push(pt);
            const c = Math.floor(rnd() * BULBS.length);
            const big = 1 + rnd() * 0.55;
            const x = f(pt.x);
            const y = f(pt.y + 2.2 * big);
            const socket = `<rect x="${f(pt.x - 0.9)}" y="${f(pt.y)}" width="1.8" height="1.2" fill="${p.line}" opacity="${isNight ? 1 : 0.5}" />`;

            if (!isNight) {
                bulbs += `${socket}<ellipse cx="${x}" cy="${y}" rx="${f(1.3 * big)}" ry="${f(1.8 * big)}" fill="${mixHex(BULBS[c], p.kraft, 0.62)}" stroke="${p.line}" stroke-opacity="0.45" stroke-width="0.5" />`;
                return;
            }

            const halo = 11 * big * (0.85 + rnd() * 0.35);

            // Its own group, the socket left out, for switching on (see lightUp)
            bulbs += `${socket}<g class="flashcards-bulb"><circle class="flashcards-bulb-bloom" cx="${x}" cy="${y}" r="${f(halo * 2.6)}" fill="url(#fc-bloom)" /><circle class="flashcards-bulb-glow" cx="${x}" cy="${y}" r="${f(halo)}" fill="url(#fc-bulb-${c})" /><ellipse cx="${x}" cy="${y}" rx="${f(1.7 * big)}" ry="${f(2.2 * big)}" fill="#ffd36a" stroke="#4a2a10" stroke-width="0.4" /><circle cx="${x}" cy="${f(pt.y + 2 * big)}" r="${f(1.2 * big)}" fill="#fff6d0" /></g>`;

            // Every so often a spark in the air beside the string
            if (k % 2 === 0) {
                const sx = pt.x + (rnd() - 0.5) * 22;
                const sy = pt.y + (rnd() - 0.5) * 18;
                sparks += `<circle class="flashcards-spark" cx="${f(sx)}" cy="${f(sy)}" r="${f(0.6 + rnd() * 0.7)}" fill="#ffe9b4" />`;
            }
        });

        const wire = `<path d="${d}" fill="none" stroke="${isNight ? '#2a1a0e' : p.line}" stroke-opacity="${isNight ? 0.9 : 0.4}" stroke-width="0.8" stroke-linecap="round" />`;

        // By day nothing on it moves, and it stays in the box's drawing
        if (!isNight) return { art: `<g class="flashcards-garland">${wire}${bulbs}</g>`, lights: '' };

        // The box warmed by its lights, and a band of light along the wire
        const front = `x="0.55" y="${L.frontTop}" width="${f(W - 1.1)}" height="${f(L.boxH - L.frontTop - 0.55)}" rx="${L.round}"`;
        const warm = `<rect ${front} fill="url(#fc-box-lit)" />`;

        /*
         * And the light the bulbs throw on the box itself, in patches rather
         * than evenly (the owner): a few soft warm pools of different sizes
         * and strengths, each where a bulb hangs -- a bulb outside the box
         * lights the edge nearest it -- kept to the box's own outline, and
         * still: they breathed slowly once, and on an old phone that was the
         * whole box drawn again at every frame (see twinkle). Which bulbs, how
         * big and how strong
         * is the box's seeded random, so it keeps its light from one look to
         * the next.
         */
        const clipId = `fc-lit-${n}`;
        const ins = L.inset;
        const clip = `<clipPath id="${clipId}"><rect ${front} /><polygon points="0.6,${L.frontTop} ${ins},${L.rimTop} ${f(W - ins)},${L.rimTop} ${f(W - 0.6)},${L.frontTop}" /></clipPath>`;

        const pools = lights.filter((_, k) => k % 2 === (n % 2)).slice(0, 4).map(pt => {
            const rx = W * (0.26 + rnd() * 0.3);
            const ry = L.boxH * (0.24 + rnd() * 0.26);
            const cx = Math.max(-W * 0.1, Math.min(W * 1.1, pt.x + (rnd() - 0.5) * 10));
            const cy = Math.max(L.rimTop, Math.min(L.boxH, pt.y + 4 + rnd() * 10));
            return `<ellipse class="flashcards-box-glow" cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#fc-box-spot)" fill-opacity="${f(0.45 + rnd() * 0.45)}" />`;
        }).join('');

        const patches = `<defs>${clip}</defs><g clip-path="url(#${clipId})">${pools}</g>`;
        /*
         * The band along the wire, soft at its edges: strokes laid one over
         * another, each narrower than the last, where it was one stroke under
         * a blur filter -- a blur is worked out afresh at every repaint, and
         * old phones stuttered (21 November 2026). Four steps of a faint
         * orange read as the blur did.
         */
        const spill = `<g fill="none" stroke="#ff9a35" stroke-linecap="round">${[34, 26, 16, 6].map(w => `<path d="${d}" stroke-opacity="0.04" stroke-width="${w}" />`).join('')}</g>`;

        /*
         * `art` goes into the box's drawing and is drawn once; `lights` --
         * the wire, the bulbs, the sparks, which twinkle -- over it, in a
         * drawing of its own. Inside the box's drawing every twinkle drew the
         * box again at every frame, its drop shadow and all while it had one
         * (until 22 November 2026).
         *
         * Laid over the cardboard as it is, not screened over it: until 15
         * December 2026 the warm light, the pools and the band were each
         * `mix-blend-mode: screen`, and old Safari blended them afresh under
         * every card that flew past. On the dark cardboard of the night the
         * two come out nearly the same.
         */
        return {
            art: `<g class="flashcards-garland-light">${warm}${patches}${spill}</g>`,
            lights: `<g class="flashcards-garland">${wire}${bulbs}<g class="flashcards-sparks">${sparks}</g></g>`
        };
    }

    /*
     * The garlands coming on when the lamp turns night on: the room goes dark
     * at once, and only then the strings light up, each at its own moment and
     * each bulb a little apart from the others, catching once as it comes on
     * (the owner) -- not all of them with the room, which read as the light
     * never having gone off. The light a string throws on its box comes up
     * with its bulbs.
     */
    // By when every string is lit, from the start of lightUp
    const LIT_UP = 380 + 1100 + 520 + 240;

    // The lamp's light coming on: up, and a little tremble -- it does not
    // drop back towards dark (the owner)
    const FLICKER = [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0.85, offset: 0.5 }, { opacity: 1 }];

    function lightUp() {
        const set = [];
        if (!isNight || !MOTION || !stageEl) return set;

        const DARK = 380;
        const on = [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0.45, offset: 0.55 }, { opacity: 1 }];

        stageEl.querySelectorAll('.flashcards-box').forEach(box => {
            if (!box.querySelector('.flashcards-bulb')) return;

            const at = DARK + Math.random() * 1100;

            box.querySelectorAll('.flashcards-bulb').forEach(bulb => {
                set.push(bulb.animate(on, { duration: 240, delay: at + Math.random() * 520, easing: 'linear', fill: 'backwards' }));
            });

            // In three steps, not smoothly: the light on the box is in the
            // box's drawing, and each step is that drawing done again --
            // forty-odd times in a smooth fade, and with the drop shadow the
            // box had until 22 November 2026
            box.querySelectorAll('.flashcards-garland-light, .flashcards-sparks').forEach(el => {
                set.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: at + 120, easing: 'steps(3, end)', fill: 'backwards' }));
            });
        });

        return set;
    }

    /*
     * Every lit bulb breathing in its own time, at night -- dimming a little,
     * never going out -- and the sparks coming and going. Nothing else on the
     * shelf moves on its own, and that is the point (21 November 2026, old
     * phones stuttering at night): what an endless animation touches is drawn
     * again at every frame, and so it is only the bulbs and the sparks, in a
     * drawing of their own with no filter on it (see garlandSvg). The light
     * on the boxes and the band along the wire used to breathe too, the band
     * under a blur, the whole under each box's drop shadow.
     *
     * `root` is the stage, or a box drawn again. While the wash is over the
     * shelf -- a card on the table, or flying between two cards of a run --
     * the twinkling is held: nobody looks at the shelf then, and what twinkles
     * under a flying card is drawn again at every frame of its flight (see
     * showTable, putAway).
     *
     * Once to an element: a bulb already twinkling is left as it is. The draft
     * of December 2026 drew the night again at every move of a finger folding
     * the lamp, and every redraw set every bulb twinkling once more on top of
     * what it had -- a second of the swipe, hundreds of endless animations.
     *
     * Held under the wash of the settings panel too (`covered`, see
     * page.settingsButton), and the boxes do not hop there: until 19 December
     * 2026 both went on under it, the hops with their rustle (the owner).
     */
    let twinkling = [];
    let tableUp = false;
    let twinkled = new WeakSet();
    let covered = false;

    const shelfHidden = () => covered || !!overlayEl();

    function twinkle(root) {
        if (!isNight || !MOTION || !root) return;

        twinkling = twinkling.filter(a => a.effect && a.effect.target && a.effect.target.isConnected);

        // Each box its own rhythms, not the same pattern again in every box
        const k = root.dataset && root.dataset.box ? +root.dataset.box * 5 : 0;
        const add = (el, frames, timing) => {
            if (twinkled.has(el)) return;
            twinkled.add(el);

            const a = el.animate(frames, { ...timing, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
            if (shelfHidden()) a.pause();
            twinkling.push(a);
        };

        root.querySelectorAll('.flashcards-bulb-glow').forEach((el, j) => {
            const i = j + k;
            add(el, [{ opacity: 1 }, { opacity: 0.6 + (i % 3) * 0.1 }], { duration: 1100 + (i * 337) % 1300, delay: (i * 211) % 900 });
        });

        root.querySelectorAll('.flashcards-spark').forEach((el, j) => {
            const i = j + k;
            add(el, [{ opacity: 0.1 }, { opacity: 1 }], { duration: 700 + (i * 271) % 900, delay: (i * 157) % 1200 });
        });
    }

    function holdTwinkle(hold) {
        twinkling.forEach(a => hold || covered ? a.pause() : a.play());
    }

    // One colour `share` of the way to another, both #rrggbb
    function mixHex(a, b, share) {
        const x = parseInt(a.slice(1), 16);
        const y = parseInt(b.slice(1), 16);
        const ch = (v, s) => (v >> s) & 255;
        return '#' + [16, 8, 0].map(s => Math.round(ch(x, s) + (ch(y, s) - ch(x, s)) * share).toString(16).padStart(2, '0')).join('');
    }

    /*
     * The count on a box as a paper tag (the owner, 21 November 2026:
     * craftier than the round pill it was): cut to a point at the left with a
     * hole punched in it, drawn round in the box's line, on cream paper, and
     * hung a little askew, each box its own way.
     *
     * How many cards the box holds, and that only, on the same paper whatever
     * it holds (the owner's mockup "таблички в коробках", 20 December 2026):
     * how many of them are ready is said by the red tab standing up out of
     * the box (see tabHtml). Until then the tag read `ready/total`, on
     * mustard paper while cards were ready (22 November 2026; green before).
     *
     * The ink round it is the tag itself one pixel larger behind the paper:
     * a CSS border cannot follow the cut point, and a clip-path cuts a
     * border off.
     */
    function countTag(n, info) {
        const p = boxTone(n, info);
        const [top, foot] = p.tag;
        const tip = 5.5;
        const cut = (point, shoulder) => `polygon(${shoulder}px 0, 100% 0, 100% 100%, ${shoulder}px 100%, ${point}px 50%)`;
        const tilt = (((n * 37) % 7) - 3) * 0.6;

        return `<span style="display: inline-flex; padding: 1px; background: ${p.boxLine}; clip-path: ${cut(0, tip)}; -webkit-clip-path: ${cut(0, tip)}; transform: rotate(${tilt}deg);">`
            + `<span style="position: relative; display: inline-flex; align-items: baseline; padding: 1.8px 4.4px 1.6px ${tip + 4.2}px; background: linear-gradient(180deg, ${top}, ${foot}); color: ${p.tagInk}; clip-path: ${cut(0.4, tip - 0.6)}; -webkit-clip-path: ${cut(0.4, tip - 0.6)}; white-space: nowrap; font-variant-numeric: tabular-nums;">`
            + `<span style="position: absolute; left: ${tip - 1.4}px; top: 50%; width: 3.2px; height: 3.2px; margin-top: -1.6px; box-sizing: border-box; border-radius: 50%; background: ${p.kraftMid}; border: 0.8px solid ${p.boxLine};"></span>`
            + `<span>${info.total}</span>`
            + `</span></span>`;
    }

    /*
     * ---- The tab of a box with cards ready ----
     *
     * A red index tab standing up out of the cards at the right of the box,
     * with how many of them are ready on it: which boxes have something to
     * repeat, and how much, at a glance across the shelf (the owner's mockup
     * "таблички в коробках", 20 December 2026 -- its paper tabs on the right,
     * turned up out of the box with two bounces, at twice the speed, one wind
     * for them all).
     *
     * It stands in the opening, so the front's top edge cuts it: the clip
     * round it ends there, and the tab runs on below by TAB_FOOT, so that a
     * turn about its foot never shows where it ends. Each box's tab sits and
     * leans its own way, as tabs in a real stack do -- by the box's number,
     * so that it stays put however often the shelf is drawn (the mockup drew
     * them anew at every load).
     *
     * Not a part of the box's drawing (boxParts), and kept through its
     * redraws (refreshBoxes): the number going down after every card is a
     * figure changed in place, not a box drawn again, and a tab half way
     * through its turn goes on turning.
     */
    const TAB_W = 28;
    const TAB_FOOT = 14;
    const TAB_TONE = { top: '#e8483c', foot: '#c22f27', line: '#7d1d18' };

    // Where the tab of box `n` stands: its width -- more for three figures, as box 1 of a big set may hold -- how far
    // right of the box's middle, its right side kept off the box's, and how far it leans
    function tabPlace(n, ready, L) {
        const w = TAB_W + Math.max(0, String(ready).length - 2) * 10;
        const x = Math.min(20 + (n * 3) % 8, L.w / 2 - w / 2 - 3);
        return { w, x, lean: ((n * 7) % 9 - 4) * 0.9 };
    }

    function tabHtml(n, ready, L) {
        const { w, x, lean } = tabPlace(n, ready, L);
        return `<span class="flashcards-tab-clip" style="position: absolute; left: 0; right: 0; top: 0; height: ${L.frontTop + 0.6}px; overflow: hidden; pointer-events: none;">`
            + `<span class="flashcards-tab" data-lean="${lean}" style="position: absolute; left: 50%; margin-left: ${x - w / 2}px; top: ${L.rimTop + 2}px; width: ${w}px; height: ${L.frontTop - L.rimTop - 1.4 + TAB_FOOT}px; box-sizing: border-box; padding-top: 5px; display: flex; justify-content: center; border: 1px solid ${TAB_TONE.line}; border-bottom: none; border-radius: 4px 4px 0 0; background: linear-gradient(180deg, ${TAB_TONE.top}, ${TAB_TONE.foot}); color: #fff; font-size: 17px; font-weight: 800; line-height: 1; transform: rotate(${lean}deg); transform-origin: 50% 100%;">${ready}</span></span>`;
    }

    // A new number on a tab that stays, without a turn
    function numberTab(tab, n, ready, L) {
        if (tab.textContent === String(ready)) return;

        const { w, x } = tabPlace(n, ready, L);
        tab.textContent = ready;
        tab.style.width = `${w}px`;
        tab.style.marginLeft = `${x - w / 2}px`;
    }

    /*
     * A tab turned out of its box or into it, about its foot. Out: from lying
     * in the box, towards its middle (it stands at the right), up past the
     * upright and back, twice, coming to rest. In: a little lift away first,
     * then down. The tab's lean is a part of the one rotation, rather than
     * the `rotate` property over its transform: Safari before 14.1 has none.
     * Lying it is wholly under the clip, at -90 degrees whatever its lean --
     * with the lean in, one end of it showed a sliver above the front.
     */
    const TAB_LENGTH = 488;
    const TAB_STAGGER = 22;
    const TAB_LYING = 'rotate(-90deg)';

    function turnTab(tab, out, delay) {
        const lean = +tab.dataset.lean;
        const up = (deg) => `rotate(${lean + deg}deg)`;
        const frames = out
            ? [{ transform: TAB_LYING, easing: 'ease-out' }, { transform: up(7), offset: 0.5, easing: 'ease-in-out' },
                { transform: up(-3.5), offset: 0.68, easing: 'ease-in-out' }, { transform: up(1.5), offset: 0.82, easing: 'ease-in-out' },
                { transform: up(-0.5), offset: 0.92, easing: 'ease-in-out' }, { transform: up(0) }]
            : [{ transform: up(0), easing: 'ease-out' }, { transform: up(6), offset: 0.22, easing: 'ease-in' }, { transform: TAB_LYING }];

        return tab.animate(frames, { duration: TAB_LENGTH, delay, fill: out ? 'backwards' : 'forwards' });
    }

    // One wind for all the tabs that turn together, as they set out: the card's whoosh (sfx.whoosh) a good step
    // higher and a little different every time, its band climbing out and falling in
    function tabWind(out, delay) {
        const pitch = 1.3 * (0.85 + Math.random() * 0.4) * (0.94 + Math.random() * 0.12);
        const length = Math.max(90, Math.min(260, TAB_LENGTH * 0.35)) * (0.85 + Math.random() * 0.3);
        sfx.gust(delay, length, 0.085 * (0.8 + Math.random() * 0.4), pitch, !out);
    }

    /*
     * The tabs come out of their boxes as the game opens (the owner, 23
     * December 2026), half a second after the shelf is drawn (the owner, the
     * same day): the shelf is seen first, and the first frames of a page are
     * not the turn's. Once a page.
     * The shelf is drawn again for the other theme and when the voices come
     * to be known (voicesKnown) -- often while the tabs are on their way --
     * and they go on from where they were: the moment they set out at is
     * kept (tabsAt). Not with a card on the table as the page opens, its wash
     * over the shelf.
     */
    const TAB_WAIT = 500;
    let tabsAt = null;

    function tabsOut() {
        const tabs = Array.from(stageEl.querySelectorAll('.flashcards-tab'));

        // The page's clock rather than the animations' own (document.timeline), whose zero is the same: that one
        // stands at the last frame drawn, and while the page loads it was a good 0.2 s behind -- the tabs set out 0.3
        // s after the shelf, not 0.5
        const now = performance.now();

        if (tabsAt === null) {
            tabsAt = MOTION && !held && tabs.length ? now + TAB_WAIT : -Infinity;
            if (tabsAt > now) tabWind(true, TAB_WAIT);
        }

        if (now > tabsAt + TAB_LENGTH + tabs.length * TAB_STAGGER) return;

        tabs.forEach((tab, i) => { turnTab(tab, true, i * TAB_STAGGER).startTime = tabsAt; });
    }

    /*
     * The tabs brought into line with what the boxes hold, after every redraw
     * of the figures (refreshBoxes). A tab that stays gets its new number in
     * place, with no turn: the count goes down card by card through a run
     * (the owner). A box come to have cards ready turns its tab out, one left
     * with none turns it in -- but not with a run out or the table up: the
     * box a run is played from keeps its tab, down to 0 while its last card
     * is on the table, until the run is put away -- played out, or the card
     * put back -- and turns it in then only if nothing in it is left to
     * repeat (the owner, 23 December 2026). Nor under the settings panel,
     * until it goes (flashcards.covered). Called once more as the table goes
     * (putAway), with the figures of the last redraw.
     */
    let tabCounts = null;

    function placeTabs(counts) {
        if (counts) tabCounts = counts;
        if (!stageEl || !tabCounts) return;

        const L = layoutOf();
        const wait = covered || !!held || !!state.sessionPool || !!overlayEl();
        const out = [];
        const away = [];

        stageEl.querySelectorAll('.flashcards-box').forEach(box => {
            const n = +box.dataset.box;
            const ready = tabCounts[n].ready;
            const clip = box.querySelector('.flashcards-tab-clip');

            // On its way in, and the box has cards ready again: up at once, which is rare enough to be plain
            if (clip && clip.dataset.going && ready) {
                clip.firstElementChild.getAnimations().forEach(a => a.cancel());
                delete clip.dataset.going;
            }

            if (clip && clip.dataset.going) return;

            if (clip) {
                numberTab(clip.firstElementChild, n, ready, L);
                if (!ready && !wait) away.push(clip);
                return;
            }

            if (!ready || wait) return;

            box.querySelector('.flashcards-badge').insertAdjacentHTML('beforebegin', tabHtml(n, ready, L));
            out.push(box.querySelector('.flashcards-tab'));
        });

        away.forEach((clip, i) => {
            clip.dataset.going = 'in';
            if (!MOTION) return clip.remove();
            turnTab(clip.firstElementChild, false, i * TAB_STAGGER).finished.then(() => clip.remove(), () => { });
        });

        if (!MOTION) return;

        out.forEach((tab, i) => turnTab(tab, true, i * TAB_STAGGER));
        if (out.length) tabWind(true, 0);
        if (away.length) tabWind(false, 0);
    }

    /*
     * ---- What a box asks with ----
     *
     * Each box asks its cards one way (see waysOf), and the front of the box
     * says which, in a badge where the label with its number was (the owner's
     * draft of December 2026, its variant 8): answer tiles under a word for a
     * quiz, balls over the slots they fill for Wordcraft's spelling, a
     * honeycomb for the hexagons, and a card with a question mark on 10 to
     * 14, which ask any way at all -- green to red as they climb, and on fire
     * on the last. Box 1 wore two cards, one leaning on the other, while it
     * asked with the card (until 19 December 2026, see waysOf); its quiz
     * wears the tiles box 2 had, and each badge of boxes 2 to 6 went one box
     * down with its way of asking.
     *
     * Symbols, which grow with the box, not counts: two tiles under the word
     * on box 1, whose quiz has two answers, three on box 3, which has four,
     * and four on box 5, which has six -- that one not the draft's.
     * For an afternoon of 15 December 2026 the badges counted what the box
     * asks with -- every answer, piece and stranger -- and the owner put the
     * draft's drawings back. Of the honeycomb's cells one is dark on boxes 4
     * and 7 and two on box 9, in places of their own (the draft darkened two
     * cells of box 9 at random at every load) -- the letters that are not the
     * word's, which come past stage 4 (box 4's moved with its honeycomb from
     * box 5, where it was one; on box 4 itself there are none yet).
     *
     * Made of what the shelf is made of (19 December 2026, the owner: the
     * badges were not in the style of the boxes): pieces of paper and card
     * stuck on the box, drawn round in the box's own line and casting the
     * box's hard flat shadow, in the game's own colours, taken down into the
     * dark at night as the boxes are (see badgeArt). The draft's drawings --
     * kept until that day in its colours, worked out once through the CSS
     * filter it laid over each badge -- were a game's icons: a near-black
     * outline, the shelf's own line given up for the boxes on 22 November
     * 2026 because it looked drawn for children, a thick dark underside to
     * each piece and a shine on top. Two other styles were tried beside the
     * paper the same day: printed on the cardboard in the ink of the box's
     * number, as a carton's pictograms are, and printed on a slip of paper
     * stuck on the box. No filter on a badge: a filter under a box that hops
     * is the box drawn again at every frame.
     */
    const BADGE_UNIT = 22.4 / 24;
    const QUESTION_RAMP = { 10: '#b0b886', 11: '#c2ab75', 12: '#aa8067', 13: '#915b55', 14: '#833637' };

    const u2 = (v) => Math.round(v * 100) / 100;
    const badgeSvg = (w, h, art, unit = BADGE_UNIT, from = [0, 0]) => `<svg width="${u2(w * unit)}" height="${u2(h * unit)}" viewBox="${from[0]} ${from[1]} ${u2(w)} ${h}" overflow="visible" aria-hidden="true" style="display: block;">${art}</svg>`;

    // Each box's symbol: the way it asks in, how many of its parts it shows, and which of a honeycomb's cells are
    // dark (by their order: the upper row left to right, then the lower)
    const SYMBOLS = {
        1: ['quiz', 2], 2: ['spell', 2], 3: ['quiz', 3], 4: ['hex', 3, [2]], 5: ['quiz', 4],
        6: ['spell', 3], 7: ['hex', 5, [2]], 8: ['spell', 4], 9: ['hex', 7, [2, 3]]
    };

    // The symbols as shapes in a width of their own, 24 units tall, each shape with its part: the quiz's word and
    // the answer tiles under it, spelling's balls over the slots they fill, the honeycomb's cells, the question
    // card over a second card. The draft's drawings, without their depth and their shine
    function quizShapes(k) {
        const W = k > 3 ? 44 : 33;
        const tile = (W - 1 - (k - 1) * 1.5) / k;
        const shapes = [{ part: 'word', rect: [0.5, 0.8, W - 1, 9.2, 2.6] }];
        for (let i = 0; i < k; i++) shapes.push({ part: 'tile', rect: [0.5 + i * (tile + 1.5), 13.4, tile, 8.6, 2.2] });
        return { W, shapes };
    }

    function spellShapes(k) {
        const W = k > 3 ? 44 : 33;
        const xs = k === 2 ? [11, 22] : Array.from({ length: k }, (_, i) => 5.6 + i * 10.9);
        return {
            W,
            shapes: xs.map(x => ({ part: 'ball', circle: [x, 7.2, 5.2] }))
                .concat(xs.map(x => ({ part: 'slot', rect: [x - 4.5, 18.2, 9, 4, 2] })))
        };
    }

    const HEX_ROWS = {
        3: [[16.04], [10.84, 21.24]],
        5: [[6.11, 16.5, 26.89], [11.3, 21.69]],
        7: [[10.65, 21.04, 31.43], [5.45, 15.84, 26.23, 36.63]]
    };

    function hexShapes(k, dark) {
        const at = HEX_ROWS[k].reduce((out, xs, row) => out.concat(xs.map(x => [x, row ? 16 : 7])), []);
        const corners = (x, y) => [[x, y - 6], [x + 5.2, y - 3], [x + 5.2, y + 3], [x, y + 6], [x - 5.2, y + 3], [x - 5.2, y - 3]];
        return { W: k === 7 ? 42 : 33, shapes: at.map(([x, y], i) => ({ part: dark.includes(i) ? 'dark' : 'cell', poly: corners(x, y) })) };
    }

    function questionShapes() {
        const lean = '-8 12.5 13.5';
        return {
            W: 33,
            shapes: [
                { part: 'back', rect: [11, 1, 20, 15, 2.5], turn: '8 21 8.5' },
                { part: 'front', rect: [0.7, 4.7, 23.6, 17.6, 2.5], turn: lean },
                { part: 'mark', text: '?', at: [12.5, 18.4], size: 15, turn: lean }
            ]
        };
    }

    function symbolOf(n) {
        const [way, k, dark] = SYMBOLS[n] || ['question'];
        if (way === 'quiz') return quizShapes(k);
        if (way === 'spell') return spellShapes(k);
        if (way === 'hex') return hexShapes(k, dark);
        return questionShapes();
    }

    // A shape in SVG with the attributes given, moved by (dx, dy) on the page after its own turn
    function shapeSvg(shape, attrs, dx = 0, dy = 0) {
        const moves = [dx || dy ? `translate(${dx} ${dy})` : '', shape.turn ? `rotate(${shape.turn})` : ''].filter(Boolean).join(' ');
        const t = moves ? ` transform="${moves}"` : '';

        if (shape.rect) {
            const [x, y, w, h, r] = shape.rect;
            return `<rect x="${u2(x)}" y="${u2(y)}" width="${u2(w)}" height="${u2(h)}" rx="${r}"${t} ${attrs} />`;
        }
        if (shape.circle) {
            const [cx, cy, r] = shape.circle;
            return `<circle cx="${u2(cx)}" cy="${u2(cy)}" r="${r}"${t} ${attrs} />`;
        }
        if (shape.poly) return `<polygon points="${shape.poly.map(([x, y]) => `${u2(x)},${u2(y)}`).join(' ')}"${t} ${attrs} />`;

        return `<text x="${shape.at[0]}" y="${shape.at[1]}" font-size="${shape.size}" font-weight="800" text-anchor="middle" font-family="system-ui, sans-serif"${t} ${attrs}>${shape.text}</text>`;
    }

    // A colour taken down into the room's dark at night, where every colour of the shelf is
    const atNight = (colour, tone) => (isNight ? mixHex(colour, tone.kraftLow, 0.45) : colour);

    /*
     * A symbol in paper: every piece cut out of paper and card and stuck on the box -- drawn round in the box's own
     * line, as the box is, with the box's hard flat shadow to its right, in the game's own colours: the mustard of a
     * ready tag for the quiz's word, the lamp's sage for the cells, and a quiet lilac for the balls -- the lilac of
     * the draft's balls, taken down as the rest. They were the terracotta of "don't know" for an hour, and read as
     * a mistake (the owner, 19 December 2026)
     */
    function badgeArt(sym, n, tone) {
        const line = tone.boxLine;
        const paper = atNight(mixHex(palette.boxPaper, tone.kraftLight, 0.25), tone);
        const fill = {
            word: atNight('#d8b260', tone), tile: paper, ball: atNight('#a993bd', tone), cell: atNight('#9dbab0', tone),
            dark: line, back: paper, front: atNight(QUESTION_RAMP[n] || paper, tone)
        };
        const cast = isNight ? 'rgba(0, 0, 0, 0.4)' : 'rgba(50, 30, 14, 0.3)';

        // The question mark in paper or in the line, whichever stands out more from its card
        const apart = (c) => Math.abs(toHsl(c).l - toHsl(fill.front).l);
        const mark = apart(paper) > apart(line) ? paper : line;

        const shadows = sym.shapes.filter(s => fill[s.part]).map(s => shapeSvg(s, `fill="${cast}"`, 1.2, 1)).join('');
        const pieces = sym.shapes.map(s => {
            if (s.part === 'mark') return shapeSvg(s, `fill="${mark}"`);
            if (s.part === 'slot') return shapeSvg(s, `fill="${line}"`);
            return shapeSvg(s, `fill="${fill[s.part]}" stroke="${line}" stroke-width="0.9" stroke-linejoin="round"`);
        }).join('');

        return shadows + pieces;
    }

    /*
     * The ways a box asks its cards in: 1, 3 and 5 the quiz either way round; 2, 6 and 8 spelling; 4, 7 and 9 the
     * hexagons; 10 to 14 any of them, the card and its two buttons too. Where none of them can ask a word (a set of
     * one word has no other answers), roundFor takes whatever can.
     *
     * The draft of December 2026 asked box 1 with the card and buttons, 2 and 4 with the quiz, 3, 5 and 7 with
     * spelling, 6, 8 and 9 with the hexagons and 10 to 14 with anything but the card. On 19 December 2026 the owner
     * took the card out of box 1 and kept it for 10 to 14 only, moved the ways of boxes 2 to 6 (and their badges)
     * one box down, and gave box 6 the quiz again; later the same day boxes 7 and 8 swapped their ways and badges,
     * spelling going to 8 and the hexagons to 7; and then box 6's quiz went to 5, box 5's hexagons to 4 and box 4's
     * spelling to 6, so that the quiz is on 1, 3 and 5, where its count of answers comes out even (see quizOptions).
     */
    function waysOf(box) {
        if (box === 1 || box === 3 || box === 5) return ['quiz', 'quizFlipped'];
        if (box === 2 || box === 6 || box === 8) return ['spell'];
        if (box === 4 || box === 7 || box === 9) return ['hex'];
        return ['card', 'quiz', 'quizFlipped', 'spell', 'hex'];
    }

    /*
     * The fire round the card of box 14 (19 December 2026): tongues shaped as a flame is -- a round foot, the sides
     * swelling low and drawing in high to a tip that curls away -- in smooth curves, each a red-orange flame with an
     * orange one inside it and a yellow heart low in that. Two tall ones rise behind the cards at either end and one
     * over their top, so that the card stands in the fire; a row of short ones burns along its foot, lowest in the
     * middle, where the mark is. Cut out of paper as the rest of the badges are, later the same day: drawn round in
     * the box's line, a little quieter, and without the warm glow it first had under it. The first fire, until that
     * day, was tongues of straight jagged lines in the badges' muted browns, and read as dry grass (the owner).
     */
    const FLAME_TONES = ['#cf5a2c', '#e8923a', '#f3cf6e'];

    // One tongue: its foot `W` wide round (cx, by), its tip `H` above it and `lean` to the side
    function tongue(cx, by, W, H, lean) {
        const r = (v) => v.toFixed(2);
        const h = W / 2;
        const tx = cx + lean;

        return `M${r(cx)} ${r(by)}`
            + `C${r(cx - h * 1.25)} ${r(by)} ${r(cx - h * 1.05)} ${r(by - H * 0.42)} ${r(cx - h * 0.35 + lean * 0.35)} ${r(by - H * 0.66)}`
            + `C${r(cx - h * 0.05 + lean * 0.6)} ${r(by - H * 0.8)} ${r(tx - h * 0.05)} ${r(by - H * 0.88)} ${r(tx)} ${r(by - H)}`
            + `C${r(tx + h * 0.12 - lean * 0.2)} ${r(by - H * 0.82)} ${r(cx + h * 0.75 + lean * 0.3)} ${r(by - H * 0.62)} ${r(cx + h * 0.95)} ${r(by - H * 0.36)}`
            + `C${r(cx + h * 1.15)} ${r(by - H * 0.12)} ${r(cx + h * 0.7)} ${r(by)} ${r(cx)} ${r(by)}Z`;
    }

    // Flames, each [cx, by, W, H, lean]: the tongue, a smaller one inside it and the heart, all from the same foot --
    // every flame's outer tongue first, then every middle one, then the hearts, so that flames side by side burn as
    // one fire rather than a row of candles. The outer tongues drawn round in the box's line, as the paper is
    function flames(list, tones, line) {
        return [[1, 1], [0.7, 0.66], [0.42, 0.36]]
            .map(([w, h], i) => `<path fill="${tones[i]}"${i ? '' : ` stroke="${line}" stroke-width="0.9" stroke-linejoin="round"`} d="${list.map(([cx, by, W, H, lean]) => tongue(cx, by, W * w, H * h, lean * h)).join('')}" />`)
            .join('');
    }

    // The card with a question mark of boxes 10 to 14, which ask any way at all: green on 10 to red on 14, and on
    // 14 on fire -- two tall tongues behind the cards at the ends and one over their top, and a row of short ones
    // along the card's foot (which runs from (1.5, 24.5) to (26, 21) as the card leans), lowest in the middle,
    // where the mark is
    function questionBadge(n, tone) {
        const art = badgeArt(questionShapes(), n, tone);
        if (n !== LAST) return badgeSvg(33, 24, art);

        const tones = FLAME_TONES.map(c => atNight(c, tone));
        const line = tone.boxLine;
        const behind = flames([[1, 23.5, 8.5, 24, -2.6], [30.5, 20, 8.5, 22, 3], [20, 5.5, 7, 10, 1.6], [7, 8, 6, 8, -1.2]], tones, line);
        const front = flames([[14, 26, 27, 4.5, 0], [2.6, 25.8, 7, 14, -1.8], [7.6, 25.3, 6, 9, 0.4], [12.2, 24.8, 5.4, 6, -0.6],
            [16.6, 24.2, 5.4, 6.5, 0.9], [21, 23.6, 6, 10, 1.4], [26, 22.9, 7, 15, 2.4]], tones, line);

        // The canvas wider and taller than the card, for the tongues, and the card where the others' is
        return `<span style="display: block; width: ${u2(33 * BADGE_UNIT)}px; height: ${u2(24 * BADGE_UNIT)}px;"><span style="display: block; margin: -${u2(5 * BADGE_UNIT)}px 0 0 -${u2(5 * BADGE_UNIT)}px;">${badgeSvg(43, 35, behind + art + front, BADGE_UNIT, [-5, -5])}</span></span>`;
    }

    // A box's badge, by its number and the colours of its cardboard -- drawn once for each
    const badges = new Map();

    function boxBadge(n, tone) {
        const key = `${n}|${tone.kraftMid}|${tone.boxLine}`;

        if (!badges.has(key)) {
            const sym = symbolOf(n);
            badges.set(key, SYMBOLS[n] ? badgeSvg(sym.W, 24, badgeArt(sym, n, tone)) : questionBadge(n, tone));
        }

        return badges.get(key);
    }

    function boxParts(n, info, L) {
        const p = palette;
        const ready = info.ready > 0;

        // The badge, and the box's number small in the top right corner of the front, in the figures' type
        const plate = `<span class="flashcards-badge" style="position: absolute; left: 50%; top: ${L.frontTop + L.badgeTop}px; transform: translateX(-50%); display: flex;">${boxBadge(n, boxTone(n, info))}</span>`
            + `<span class="flashcards-box-number" style="position: absolute; top: ${L.frontTop + 5}px; right: 5px; font-size: ${L.footFont}px; font-weight: 700; line-height: 1; color: ${p.stampInk};">${n}</span>`;

        const span = `<span style="display: inline-flex; align-items: center; gap: 2px; color: ${p.stampInk}; white-space: nowrap;">${CLOCK(L.footIcon, p.stampInk)}${spanText(n)}</span>`;

        const pill = countTag(n, info);

        const foot = `<span class="flashcards-box-foot" style="position: absolute; left: 0; right: 0; bottom: ${L.footBottom}px; display: flex; align-items: center; justify-content: center; gap: ${L.footGap}px; font-size: ${L.footFont}px; font-weight: 700; line-height: 1;">${span}${pill}</span>`;

        const garland = info.strung ? garlandSvg(n, L) : null;
        const lights = garland && garland.lights ? `<svg class="flashcards-box-lights" width="${L.w}" height="${L.boxH}" viewBox="0 0 ${L.w} ${L.boxH}" aria-hidden="true" style="position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none;">${garland.lights}</svg>` : '';

        return { art: boxSvg(n, info, L, garland) + lights, plate, foot };
    }

    // What each box was last drawn with, by its number -- see refreshBoxes
    const drawnBox = new Map();

    function boxInner(n, info, L) {
        const parts = boxParts(n, info, L);
        drawnBox.set(n, parts);
        return parts.art + (info.ready ? tabHtml(n, info.ready, L) : '') + parts.plate + parts.foot;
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

    // No focus ring: a box pressed and then played from the keyboard kept one
    // round it, a white frame round a box just emptied (the owner). A layer of
    // its own all the time (will-change), so that a hop does not change how it
    // is drawn -- see hopBox
    function boxHtml(n, info, L) {
        return `<button class="flashcards-box" data-box="${n}" data-press="${pressOf(n, info)}" aria-label="${labelOf(n, info)}" style="position: relative; display: block; width: ${L.w}px; height: ${L.boxH}px; padding: 0; margin: 0; border: none; outline: none; background: transparent; cursor: pointer; font-family: inherit; -webkit-tap-highlight-color: transparent; will-change: transform;">${boxInner(n, info, L)}</button>`;
    }

    /*
     * The free place at the end of either shelf, and what stands in it: the
     * desk lamp, in both themes -- switched off by day and on at night, and
     * itself the switch between the two (the owner's call, 20 November 2026,
     * in place of the plant in a pot that stood there by day). Pressed, it
     * turns the light on, which is the room going dark round it, or off.
     *
     * A button, so that the press is counted (`flashcards-lamp`, see
     * ANALYTICS.md) and the theme it switches to is written as the panel's
     * switch writes it -- page.switchTheme.
     */
    function spareHtml(L) {
        const label = isNight ? 'Turn the lamp off' : 'Turn the lamp on';
        return `<button class="flashcards-lamp flashcards-spare" aria-label="${label}" style="position: relative; display: block; width: ${L.w}px; height: ${L.boxH}px; padding: 0; margin: 0; border: none; outline: none; background: transparent; cursor: pointer; touch-action: none; -webkit-tap-highlight-color: transparent;">${deskLampSvg(L)}</button>`;
    }

    /*
     * The desk lamp: a heavy base, two brass arms, and a head turned up and
     * to the left, 50 degrees above the level, towards the table -- its light
     * goes the way the head points (see coneOf). Its geometry in the place's own pixels,
     * scaled with the shelf; where its light comes out is what lampSpot
     * reads back.
     */
    function lampGeometry(L) {
        // A little larger than the place's own scale: a heavy lamp (the owner)
        const s = L.boxH / 100 * 1.1;
        const W = L.w;
        const H = L.boxH;
        const base = { x: W * 0.64, y: H - 4 * s };
        const knee = { x: base.x + 9 * s, y: H - 46 * s };
        const pivot = { x: base.x - 15 * s, y: H - 69 * s };
        const aim = L.aim;
        const dir = { x: Math.cos(aim), y: Math.sin(aim) };
        const mouth = { x: pivot.x + dir.x * 24 * s, y: pivot.y + dir.y * 24 * s };

        return { s, base, knee, pivot, aim, dir, mouth };
    }

    /*
     * The lamp's two poses, as two turns: of its upper arm about the elbow,
     * and of its head about the joint at the end of the arm. Up, lit: the arm
     * as drawn, the head at `aim`. Off: the arm let down and the head hanging
     * towards the shelf (the owner) -- and switched on it lifts itself into
     * the other pose before the light comes, see switchLamp.
     */
    const ARM_DOWN = -34;
    const HEAD_DOWN = 104;

    function poseOf(on, L) {
        return on ? { arm: 0, head: L.aim * 180 / Math.PI } : { arm: ARM_DOWN, head: HEAD_DOWN - ARM_DOWN };
    }

    /*
     * The fold of the lamp, 0 lit as drawn and 1 folded down, and the pose at a fold. A swipe on the lamp sets it
     * (see onLampMove); null means the lamp is as the day or the night has it. The arm turns about the elbow and
     * the head about its joint, as poseOf says at 0 and at 1, and in between both turn together with the fold.
     */
    let lampFold = null;

    function lampFoldNow() {
        return lampFold === null ? (isNight ? 0 : 1) : lampFold;
    }

    // The head's own turn goes the short way round, down through the left, from its lit aim to hanging (HEAD_DOWN is
    // its angle in the room, 360 degrees less than that going the other way round)
    function poseAt(t, L) {
        const aim = L.aim * 180 / Math.PI;
        const world = aim + (HEAD_DOWN - 360 - aim) * t;
        return { arm: ARM_DOWN * t, head: world - ARM_DOWN * t };
    }

    function deskLampSvg(L) {
        const p = palette;
        const g = lampGeometry(L);
        const { s, base, knee, pivot } = g;
        const f = (v) => Math.round(v * 10) / 10;
        const pose = poseAt(lampFoldNow(), L);
        // Heavy, as the owner asked: thick arms, a broad base, a big shade --
        // in the same place, about the same size overall. The lower arm
        // starts inside the base, which is drawn over it: from the base's foot
        // its round end showed under the base (the owner)
        const arm = (a, b) => `<path d="M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}" stroke="${p.line}" stroke-width="${f(7.4 * s + 1)}" stroke-linecap="round" /><path d="M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}" stroke="${p.lampArm}" stroke-width="${f(4.6 * s + 0.4)}" stroke-linecap="round" /><path d="M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}" stroke="rgba(255, 240, 210, 0.35)" stroke-width="${f(1.2 * s)}" stroke-linecap="round" transform="translate(-0.6 -0.6)" />`;

        // The head, drawn pointing to the right of its joint and turned from
        // there
        const hx = (dx) => f(pivot.x + dx * s);
        const hy = (dy) => f(pivot.y + dy * s);

        // Lit: a glow round the head and a warm patch on the shelf under it,
        // the bulb bright in the mouth. Off: the bulb a dull glass, and the
        // lamp casts a shadow like the boxes beside it. The glow is the
        // head's, and turns with it: a lamp folded by a swipe left it
        // hanging in the air where the head had been
        const lit = isNight
            ? `<ellipse class="flashcards-lamp-glow" cx="${f(base.x)}" cy="${f(base.y + 2.6 * s)}" rx="${f(18 * s)}" ry="${f(3 * s)}" fill="rgba(255, 205, 135, 0.18)" />`
            : `<ellipse cx="${f(base.x + 2)}" cy="${f(base.y + 3 * s)}" rx="${f(17 * s)}" ry="${f(2.8 * s)}" fill="${p.boxShadow}" />`;
        const glow = isNight
            ? `<defs><radialGradient id="fc-lamp-glow"><stop offset="0" stop-color="#ffdc96" stop-opacity="0.7" /><stop offset="0.45" stop-color="#ffc56e" stop-opacity="0.22" /><stop offset="1" stop-color="#ffc56e" stop-opacity="0" /></radialGradient></defs>
            <circle class="flashcards-lamp-glow" cx="${hx(24)}" cy="${hy(0)}" r="${f(46 * s)}" fill="url(#fc-lamp-glow)" />`
            : '';

        /*
         * In layers (21 November 2026, a weak phone): what stands still -- the
         * glow, the lower arm, and over them the elbow and the base -- and
         * between them the upper arm turning about the elbow, carrying the
         * head turning about its joint. Each turning part is a box of its own
         * the size of the place, turned by CSS about its joint in the place's
         * pixels, the head's box inside the arm's -- just as the head's group
         * sat inside the arm's in one drawing, when each frame of a switch
         * turned them by their attributes and drew the lamp again, by day its
         * drop shadow with it. Now the browser turns the layers as they are,
         * see moveLamp.
         */
        const layer = (inner) => `<svg width="${L.w}" height="${L.boxH}" viewBox="0 0 ${L.w} ${L.boxH}" style="position: absolute; left: 0; top: 0; overflow: visible;">${inner}</svg>`;
        const turning = (cls, deg, at, inner) => `<span class="${cls}" style="position: absolute; left: 0; top: 0; display: block; width: ${L.w}px; height: ${L.boxH}px; transform-origin: ${f(at.x)}px ${f(at.y)}px; transform: rotate(${f(deg)}deg);">${inner}</span>`;

        const headArt = layer(`${glow}
                    <path d="M${hx(-6)} ${hy(-7.5)}L${hx(24)} ${hy(-16.5)}A${f(2.4 * s)} ${f(16.5 * s)} 0 0 1 ${hx(24)} ${hy(16.5)}L${hx(-6)} ${hy(7.5)}Z" fill="${p.lampHead}" stroke="${p.line}" stroke-width="1.3" stroke-linejoin="round" />
                    <path d="M${hx(-6)} ${hy(3)}L${hx(24)} ${hy(7)}L${hx(24)} ${hy(16.5)}L${hx(-6)} ${hy(7.5)}Z" fill="rgba(20, 30, 28, 0.18)" />
                    <path d="M${hx(3)} ${hy(-9)}L${hx(21)} ${hy(-14.4)}" stroke="rgba(255, 255, 255, 0.38)" stroke-width="${f(2.2 * s)}" stroke-linecap="round" />
                    <rect x="${hx(-9)}" y="${hy(-4)}" width="${f(5 * s)}" height="${f(8 * s)}" rx="${f(1.5 * s)}" fill="${p.lampArm}" stroke="${p.line}" stroke-width="1.1" />
                    <ellipse cx="${hx(24)}" cy="${hy(0)}" rx="${f(2.4 * s)}" ry="${f(16.5 * s)}" fill="${isNight ? '#fff3c8' : p.bulbOff}" stroke="${p.line}" stroke-width="1.2" />
`);
        const armArt = layer(arm(knee, pivot)) + turning('flashcards-lamp-head', pose.head, pivot, headArt) + layer(`
                <circle cx="${f(pivot.x)}" cy="${f(pivot.y)}" r="${f(4.6 * s)}" fill="${p.lampArm}" stroke="${p.line}" stroke-width="1.2" />
                <circle cx="${f(pivot.x)}" cy="${f(pivot.y)}" r="${f(1.6 * s)}" fill="${p.line}" opacity="0.55" />
`);

        return `<span class="flashcards-lamp-art" style="position: absolute; left: 0; top: 0; display: block; width: ${L.w}px; height: ${L.boxH}px; pointer-events: none;${isNight ? '' : ` filter: drop-shadow(${p.drop});`}">
            ${layer(lit + arm({ x: base.x, y: base.y - 6 * s }, knee))}
            ${turning('flashcards-lamp-arm', pose.arm, knee, armArt)}
            ${layer(`
            <circle cx="${f(knee.x)}" cy="${f(knee.y)}" r="${f(4.8 * s)}" fill="${p.lampArm}" stroke="${p.line}" stroke-width="1.2" />
            <circle cx="${f(knee.x)}" cy="${f(knee.y)}" r="${f(1.7 * s)}" fill="${p.line}" opacity="0.55" />
            <path d="M${f(base.x - 23 * s)} ${f(base.y + 1)}Q${f(base.x - 21 * s)} ${f(base.y - 11 * s)} ${f(base.x)} ${f(base.y - 11.5 * s)}Q${f(base.x + 21 * s)} ${f(base.y - 11 * s)} ${f(base.x + 23 * s)} ${f(base.y + 1)}Z" fill="${p.lampBase}" stroke="${p.line}" stroke-width="1.3" stroke-linejoin="round" />
            <path d="M${f(base.x - 16 * s)} ${f(base.y - 3.5 * s)}Q${f(base.x)} ${f(base.y - 10 * s)} ${f(base.x + 9 * s)} ${f(base.y - 8 * s)}" fill="none" stroke="rgba(255, 240, 215, 0.25)" stroke-width="${f(1.6 * s)}" stroke-linecap="round" />
`)}
        </span>`;
    }

    function lampParts() {
        const lamp = stageEl && stageEl.querySelector('.flashcards-lamp');
        const arm = lamp && lamp.querySelector('.flashcards-lamp-arm');
        const head = lamp && lamp.querySelector('.flashcards-lamp-head');
        return arm && head ? [arm, head] : null;
    }

    // `parts` the lamp a move began on: a move outlived by a redraw (a quick
    // second press of the lamp) put its last pose on the new lamp, which was
    // then left up by day or down at night
    function poseLamp(pose, parts = lampParts()) {
        if (!parts) return;
        parts[0].style.transform = `rotate(${pose.arm}deg)`;
        parts[1].style.transform = `rotate(${pose.head}deg)`;
    }

    // The arm and the head made layers of their own ahead of their move, so
    // that the browser has them ready by the time they set off
    function readyLamp(ready) {
        (lampParts() || []).forEach(el => { el.style.willChange = ready ? 'transform' : ''; });
    }

    /*
     * The lamp moved from one pose to the other. The arm and the head are
     * layers of their own (see deskLampSvg), and their turns are animations
     * of CSS transforms, which the browser runs off the main thread without
     * drawing anything again -- where each frame used to set their transform
     * attributes and draw the lamp anew, and on a weak phone the move came
     * in jerks (the owner, 21 November 2026). The spring of the move is
     * written out as keyframes. Done by a timer rather than by the
     * animations' own ending: a page out of sight gets no frames, and the
     * lamp must not stay half up.
     */
    function moveLamp(from, to, ms) {
        const parts = lampParts();
        if (!parts) return Promise.resolve();

        const [armEl, headEl] = parts;

        poseLamp(from, parts);
        if (!MOTION) {
            poseLamp(to, parts);
            lampShadow(true);
            return Promise.resolve();
        }

        // The head turns the short way round: down to up through pointing
        // left, not a turn and a half through pointing right
        const turn = ((to.head - from.head) % 360 + 540) % 360 - 180;
        const goal = { arm: to.arm, head: from.head + turn };

        // Out quickly, settling with a little give, as a sprung arm does
        const ease = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
        const STEPS = 16;
        const frames = (a, b) => Array.from({ length: STEPS + 1 }, (_, i) => ({
            transform: `rotate(${Math.round((a + (b - a) * ease(i / STEPS)) * 100) / 100}deg)`,
            offset: i / STEPS
        }));
        const how = { duration: ms, easing: 'linear', fill: 'forwards' };

        // By day without its drop shadow while it moves, as in a swipe (see lampShadow)
        parts.forEach(el => { el.style.willChange = 'transform'; });
        lampShadow(false);
        const moves = [armEl.animate(frames(from.arm, goal.arm), how), headEl.animate(frames(from.head, goal.head), how)];

        return new Promise(done => {
            setTimeout(() => {
                poseLamp(to, parts);
                moves.forEach(m => m.cancel());
                parts.forEach(el => { el.style.willChange = ''; });
                if (parts[0].isConnected) lampShadow(true);
                done();
            }, ms + 40);
        });
    }

    // After the browser has put on the screen what was just drawn: two frames
    // on -- or soon, if no frames are coming (a page out of sight gets none)
    function afterPaint(fn) {
        let done = false;
        const go = () => {
            if (done) return;
            done = true;
            fn();
        };

        requestAnimationFrame(() => requestAnimationFrame(go));
        setTimeout(go, 400);
    }

    /*
     * The boxes in order, left to right along each shelf and shelf after
     * shelf, the free place last -- as the boxes of the pictures are
     * numbered. They stood as a snake for an afternoon (6 5 4 on the second
     * shelf), so that the arrows of the run up the shelf (taken out on 15
     * December 2026) would never cross; the owner put them back in rows the
     * same evening.
     */
    function rowsOf(L) {
        const rows = [];
        const places = L.cols * Math.ceil((L.count + 1) / L.cols);

        for (let first = 1; first <= places; first += L.cols) {
            rows.push(Array.from({ length: L.cols }, (_, i) => first + i));
        }

        return rows;
    }

    /*
     * The cabinet: a wooden frame, a plain back, and the boxes standing on
     * shelves in rows of three.
     *
     * Each shelf is a board seen a little from above, its top in light and
     * its front edge in shade, and the boxes stand on its top rather than on
     * its edge. Under each shelf the wall is in its shadow, and the wall's two
     * ends are darker than its middle -- the inside of a cabinet.
     *
     * Deep shadows, and a back in one piece (the owner, 22 November 2026: so
     * that the cabinet looks deeper and rounder). The back was boards, a seam
     * every 52 pixels, and the shadows half as dark; the seams ran behind the
     * boxes and broke up the dark the boxes stand out against. And deep
     * shelves, their tops going a long way back and darker as they go (SINK
     * was 4), in the dark grey browns of the owner's picture, where they were
     * light warm wood.
     */
    function cabinetHtml() {
        const p = palette;
        const L = layoutOf();
        const counts = shelfCounts();
        const SINK = 14;

        /*
         * The cabinet's two sides, seen from inside (the owner, the same day,
         * after the picture): at each end of a shelf a narrow wall running
         * from the front edge back to the back, the left one catching more
         * light than the right. Its foot is cut off on the slant where the
         * shelf's top runs into it -- the shelf's back edge is SINK higher
         * than the line its front edge starts at, three pixels below the
         * row -- and the shadow under the shelf above falls on it as it does
         * on the back.
         */
        const SIDE = 12;
        const back = `calc(100% - ${SINK + 3}px)`;
        const side = (left) => `<span class="flashcards-side" aria-hidden="true" style="position: absolute; ${left ? 'left' : 'right'}: 0; top: 0; bottom: -3px; width: ${SIDE}px; pointer-events: none; background: linear-gradient(180deg, ${p.rowShade} 0, transparent ${L.rowGap + 26}px), linear-gradient(${left ? 90 : 270}deg, ${left ? p.sideLit : p.sideNear}, ${p.sideFar}); box-shadow: inset ${left ? -1 : 1}px 0 0 ${p.sideEdge}; clip-path: ${left ? `polygon(0 0, 100% 0, 100% ${back}, 0 100%)` : `polygon(0 0, 100% 0, 100% 100%, 0 ${back})`};"></span>`;

        const rows = rowsOf(L).map(row => {
            const cells = row.map(n => (n <= L.count ? boxHtml(n, counts[n], L) : spareHtml(L))).join('');

            return `<div class="flashcards-row" style="position: relative; z-index: 2; display: grid; grid-template-columns: repeat(${L.cols}, ${L.w}px); justify-content: space-between; padding: ${L.rowGap}px ${L.padX}px 0; background: linear-gradient(180deg, ${p.rowShade} 0, transparent ${L.rowGap + 26}px);">${side(true)}${side(false)}${cells}</div>
                <div class="flashcards-plank" style="position: relative; z-index: 1; margin-top: -${SINK}px; height: ${L.plank + SINK}px; box-sizing: border-box; border-bottom: 1px solid ${p.line}; background: linear-gradient(180deg, ${p.plankBack} 0, ${p.plankTop} ${SINK + 3}px, ${p.line} ${SINK + 3}px, ${p.line} ${SINK + 4}px, ${p.plankFront} ${SINK + 4}px, ${p.plankFrontLow} 100%); box-shadow: 0 3px 5px ${p.plankShade};"></div>`;
        }).join('');

        // The two ends of the wall in the shadow of the cabinet's sides
        const ends = `linear-gradient(90deg, ${p.sideShade} 0, transparent 34px, transparent calc(100% - 34px), ${p.sideShade} 100%)`;

        return `<div class="flashcards-cabinet" data-layout="${L.name}" style="position: relative; padding: 9px ${FRAME_PAD}px ${FRAME_PAD}px; border-radius: 10px; border: ${FRAME_EDGE}px solid ${p.line}; background: linear-gradient(180deg, ${p.frame}, ${p.frameLow}); box-shadow: inset 0 1.5px 0 rgba(255, 236, 205, 0.25), inset 0 -2px 0 rgba(30, 18, 8, 0.25), ${p.cabinetShadow};">
            <div class="flashcards-wall" style="position: relative; border-radius: 4px; overflow: hidden; border: ${WALL_EDGE}px solid ${p.line}; background: ${ends}, ${p.wall}; box-shadow: ${p.wallDepth};">${rows}</div>
        </div>`;
    }

    /*
     * ---- The night ----
     *
     * The dark theme is not the shelf in darker colours but the room with the
     * light off (the owner's call, 20 November 2026, after a picture of the
     * same cabinet at night): the wood and the cardboard in shadow, and lit
     * by what is in the room -- the desk lamp in the free place at the end of
     * the shelf, whose light falls on the card when one is out, and the fairy
     * lights on the boxes that have a card ready (see garlandSvg).
     *
     * The light and the shade are two layers laid over the cabinet: one that
     * darkens (multiply), deepest in the corner farthest from the lamp, and
     * one that lights (screen), warmest round the lamp. The fairy lights
     * shine through both: their glow is drawn in the boxes' own drawing.
     */
    let isNight = false;

    // Where the lamp's light comes out, in the stage's pixels: the middle of the
    // shade's mouth, half its height (`half`), and the way the shade points
    // (`angle`, radians), which is the way its light goes
    function lampSpot() {
        const spare = stageEl && stageEl.querySelector('.flashcards-spare');
        if (!spare) return null;

        const at = offsetIn(spare);
        const L = layoutOf();
        const { s, pivot, knee } = lampGeometry(L);
        const pose = poseAt(lampFoldNow(), L);

        // Where the light comes out at this fold: the head's mouth turned about the pivot by the head's turn, then
        // the whole arm turned about the elbow by the arm's turn
        const a = pose.head * Math.PI / 180;
        const headMouth = { x: pivot.x + Math.cos(a) * 24 * s, y: pivot.y + Math.sin(a) * 24 * s };
        const b = pose.arm * Math.PI / 180;
        const dx = headMouth.x - knee.x;
        const dy = headMouth.y - knee.y;
        const mouth = { x: knee.x + dx * Math.cos(b) - dy * Math.sin(b), y: knee.y + dx * Math.sin(b) + dy * Math.cos(b) };

        return { x: at.x + mouth.x, y: at.y + mouth.y, half: 16.5 * s, angle: (pose.arm + pose.head) * Math.PI / 180 };
    }

    /*
     * The two layers over the cabinet, where the lamp is now: the shade,
     * deepest in the corner farthest from the lamp, and the warm pool round
     * the lamp.
     *
     * Plain see-through colour since 15 December 2026, where the shade was
     * multiplied into the cabinet and the pool screened onto it: on an old
     * iPhone every card that flew or turned under the blended layers
     * stuttered at night, and so did the lamp folded by a swipe (the
     * owner). The colours stand for the blends they replace -- the shade's
     * 0.66 of a dark blue multiplied takes the cabinet to about 0.39 of
     * itself, which 0.61 of near black laid over it does too; the warm pool
     * on dark wood comes out the same either way.
     */
    function nightPools() {
        const cabinet = stageEl.querySelector('.flashcards-cabinet');
        const top = cabinet.offsetTop;
        const W = cabinet.offsetWidth;
        const H = cabinet.offsetHeight;
        const lamp = lampSpot() || { x: W * 0.75, y: top + H * 0.85 };
        const lx = Math.round(lamp.x / W * 100);
        const ly = Math.round((lamp.y - top) / H * 100);

        return {
            top, W, H,
            shade: `radial-gradient(ellipse 120% 95% at ${lx}% ${ly}%, rgba(2, 3, 12, 0) 18%, rgba(2, 3, 12, 0.61) 100%)`,
            pool: `radial-gradient(ellipse 46% 28% at ${lx}% ${ly}%, rgba(255, 176, 95, 0.34), rgba(255, 176, 95, 0) 100%)`
        };
    }

    function drawNight() {
        if (!stageEl) return;

        stageEl.querySelectorAll('.flashcards-night').forEach(el => el.remove());
        if (!isNight) return;

        const { top, W, H, shade, pool } = nightPools();
        const place = `position: absolute; left: 0; top: ${top}px; width: ${W}px; height: ${H}px; border-radius: 10px; pointer-events: none;`;

        $(stageEl, `<div class="flashcards-night flashcards-night-shade" style="${place} z-index: 1; background: ${shade};"></div>`);
        $(stageEl, `<div class="flashcards-night flashcards-lamplight flashcards-night-pool" style="${place} z-index: 1; background: ${pool};"></div>`);

        // The lamp's cone, over the boxes: above the shelves, which stand
        // above the two layers -- see coneOf
        const cone = coneOf();
        if (cone) $(stageEl, lightSvg(cone, 'flashcards-night flashcards-lamplight flashcards-shelf-cone', 'fc-shelf-beam', `top: ${top}px; z-index: 2;`, BEAM_STRENGTH));

        // The glow of the bulbs on the boxes, defined once for all of them
        $(stageEl, `<svg class="flashcards-night" aria-hidden="true" width="0" height="0" style="position: absolute;"><defs>${BULBS.map((c, i) => `<radialGradient id="fc-bulb-${i}"><stop offset="0" stop-color="#fff3c2" stop-opacity="1" /><stop offset="0.14" stop-color="#ffd067" stop-opacity="0.95" /><stop offset="0.32" stop-color="${c}" stop-opacity="0.62" /><stop offset="0.6" stop-color="#ff8a24" stop-opacity="0.2" /><stop offset="1" stop-color="#ff8a24" stop-opacity="0" /></radialGradient>`).join('')}<radialGradient id="fc-bloom"><stop offset="0" stop-color="#ff9a3a" stop-opacity="0.16" /><stop offset="0.5" stop-color="#ff9a3a" stop-opacity="0.06" /><stop offset="1" stop-color="#ff9a3a" stop-opacity="0" /></radialGradient><radialGradient id="fc-box-lit" cx="0.5" cy="0.15" r="0.85"><stop offset="0" stop-color="#ffa840" stop-opacity="0.36" /><stop offset="1" stop-color="#ffa840" stop-opacity="0.06" /></radialGradient><radialGradient id="fc-box-spot"><stop offset="0" stop-color="#ffbe62" stop-opacity="0.62" /><stop offset="0.45" stop-color="#ffa646" stop-opacity="0.3" /><stop offset="1" stop-color="#ff9a3a" stop-opacity="0" /></radialGradient></defs></svg>`);

        twinkle(stageEl);
    }

    /*
     * The night's light turned to where the lamp points now, in place: the
     * shade and the pool, the cone over the shelf, and over the table its
     * cone and the shade round it. For a lamp folded by a swipe, at every
     * frame of it. The draft
     * of December 2026 drew all of the night anew at every move of the
     * finger instead.
     */
    function aimLight() {
        if (!stageEl || !isNight) return;

        const { shade, pool } = nightPools();
        const shadeEl = stageEl.querySelector('.flashcards-night-shade');
        const poolEl = stageEl.querySelector('.flashcards-night-pool');
        if (shadeEl) shadeEl.style.background = shade;
        if (poolEl) poolEl.style.background = pool;

        const cone = coneOf();
        if (!cone) return;

        stageEl.querySelectorAll('.flashcards-shelf-cone, .flashcards-beam').forEach(svg => aimCone(svg, cone));

        const fall = stageEl.querySelector('.flashcards-shade');
        if (fall) aimShade(fall, cone);
    }

    function boxEl(n) {
        return stageEl ? stageEl.querySelector(`.flashcards-box[data-box="${n}"]`) : null;
    }

    /*
     * The figures and the cards of every box, drawn again in place: after a
     * card leaves or lands, and every so often while the shelf is looked at,
     * because a timer runs out without anybody pressing anything.
     *
     * Only what has changed (21 November 2026, old phones): a card moving
     * changes two boxes, and the timer most often none. All fourteen were
     * drawn anew every time -- at night some eight hundred pieces of drawing
     * with their filters, a stutter after every answer. A box whose drawing
     * or label is as it was keeps them; one whose figures alone changed gets
     * new figures only.
     */
    function refreshBoxes() {
        if (!stageEl) return;

        const L = layoutOf();
        const counts = shelfCounts();

        stageEl.querySelectorAll('.flashcards-box').forEach(box => {
            const n = +box.dataset.box;
            const info = counts[n];
            const parts = boxParts(n, info, L);
            const was = drawnBox.get(n);
            const foot = box.querySelector('.flashcards-box-foot');

            if (!was || was.art !== parts.art || was.plate !== parts.plate || !foot) {
                // The tab is not the drawing's: kept through it, turning if it was (see placeTabs)
                const clip = box.querySelector('.flashcards-tab-clip');
                box.innerHTML = parts.art + parts.plate + parts.foot;
                if (clip) box.querySelector('.flashcards-badge').before(clip);
                twinkle(box);
            } else if (was.foot !== parts.foot) {
                foot.outerHTML = parts.foot;
            }

            drawnBox.set(n, parts);
            box.dataset.press = pressOf(n, info);
            box.setAttribute('aria-label', labelOf(n, info));
        });

        placeTabs(counts);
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
     * ---- The card on the table ----
     */
    const CARD_W = 268;
    const CARD_H = 158;

    // The card lies a little askew, as a card put down by hand does
    const TILT = -1.2;
    const REST = `rotate(${TILT}deg)`;

    /*
     * An index card: cream paper drawn round in the shelf's ink, plain on
     * both sides, the back a little warmer than the front (the owner's
     * draft, December 2026: Band 3, Stripes 2). Until then a band across the
     * top in the soft colour of the card's stage named its box and held how
     * it was answered and the arrows ‹ ›, with a faint red rule under the
     * band and faint blue ones down the rest. The box is the badge's to say
     * now, the answer and the arrows the header's (see syncHeader).
     */
    function faceStyle(paper, rotate) {
        const p = palette;

        return `position: absolute; width: 100%; height: 100%; backface-visibility: hidden; -webkit-backface-visibility: hidden; ${rotate ? 'transform: rotateX(180deg);' : ''} box-sizing: border-box; border-radius: 10px; border: 1.3px solid ${p.line}; background: ${paper}; box-shadow: ${p.cardHalo}; display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 10px 14px; cursor: pointer;`;
    }

    /*
     * Turned over top over bottom, the top edge coming forward and down (the
     * owner's call, 20 November 2026): rotateX, where it used to turn side
     * over side. The back is laid upside down to begin with, so that it
     * stands the right way up once turned.
     */
    const TURNED = 'rotateX(-180deg)';
    const UNTURNED = 'rotateX(0deg)';

    const NAV_ICON = (path) => `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: block;"><path d="${path}" /></svg>`;

    const wordStyle = () => `font-size: ${WORD_SIZE}px; font-weight: 700; line-height: 1.15; color: ${palette.ink}; text-align: center; word-break: break-word;`;

    function cardHtml(item) {
        const p = palette;
        const word = wordStyle();

        return `<div class="flashcards-card" style="position: absolute; left: 0; top: 0; width: ${CARD_W}px; height: ${CARD_H}px; perspective: 1000px; transform: ${REST};">
            <div class="flashcards-flipper-inner" style="width: 100%; height: 100%; position: relative; transform-style: preserve-3d; transition: transform 0.45s cubic-bezier(0.4, 0, 0.2, 1); transform: ${state.isFlipped ? TURNED : UNTURNED};">
                <div class="card-face-front" data-press style="${faceStyle(p.tablePaper, false)}">
                    <div class="flashcards-word-text" style="${word}">${speech.speakerHtml(item.word.original, item.originalLang, p.sayIcon, SAY_LEAD)}${escapeText(item.word.original)}</div>
                </div>
                <div class="card-face-back" data-press style="${faceStyle(p.tablePaperBack, true)}">
                    <div class="flashcards-word-text" style="${word}">${speech.speakerHtml(item.word.translation, item.translationLang, p.sayIcon, SAY_LEAD)}${item.word.translation ? escapeText(item.word.translation) : '—'}</div>
                </div>
            </div>
        </div>`;
    }

    /*
     * Two buttons, the same two throughout: don't know, and know -- the
     * player says outright which it is, and turning the card over (a press
     * on it) says nothing either way (the owner's call, 20 November 2026).
     * Until then the left button was Flip, and seeing the back was the
     * mistake.
     *
     * Icons rather than words -- the owner's call, 11 November 2026: the
     * game is played by people learning a language, often in an interface
     * language that is not theirs. A cross for don't know and a tick for
     * know, each laid on a card.
     *
     * The keys ← and → answer as the two buttons do. Until 19 December 2026
     * an arrow at the outer end of each button said so; the owner took them
     * off, here and on the word's card in the catalog. The words stay, as the
     * buttons' names for a screen reader (and as their tooltips until the same
     * day, when the owner took every tooltip out of the app).
     *
     * Coloured as the buttons of the pictures, a terracotta and a sage, drawn
     * round in the shelf's ink and raised on an edge of their own colour: a
     * button in a cabinet of cardboard and wood is a thing that is pressed
     * down, and shows it.
     */
    const ICON = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

    // The card both icons stand on, cut round whatever is drawn over it
    // -- the mask, whose id has to be the icon's own, as both are on the
    // page at once
    const onCard = (gap, over) => `<svg ${ICON} width="28" height="28">`
        + `<defs><mask id="${gap}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">`
        + `<rect width="24" height="24" fill="white" />${over.replace(/<path /g, '<path stroke="black" ').replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${+w + 2.8}"`).replace(/fill="currentColor"/g, 'fill="black"')}`
        + '</mask></defs>'
        + `<g mask="url(#${gap})"><rect x="3.5" y="3" width="13" height="17.5" rx="2.6" transform="rotate(-10 10 11.75)" fill="currentColor" fill-opacity="0.5" stroke="none" /></g>`
        + `${over}</svg>`;

    const DUNNO_ICON = onCard('flashcards-dunno-gap', '<path d="M8 8l10 10M18 8L8 18" stroke-width="3" />');
    const KNOW_ICON = onCard('flashcards-know-gap', '<path d="M6.5 12.5l4 4L20.5 6" stroke-width="3" />');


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
            // A spelling's piece laid in the slots stays down, faded, until it is taken out (see spellAsk)
            if (btn.dataset.laid) return;
            btn.style.transform = '';
            btn.style.boxShadow = lifted(edge);
        };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointerleave', up);
        btn.addEventListener('pointercancel', up);
    }

    /*
     * The table: the cabinet dimmed under a wash, the card on it, and under
     * the card its two buttons or what it is asked with -- the card alone,
     * with nothing showing under it: cards come out of a box one at a time
     * (the owner). A press on the wash puts the card back in its box and
     * leaves the run, which is the way back to the shelf.
     *
     * Nothing else on it since the owner's draft of December 2026 (its Header
     * 2): the cross in the corner and the arrows ‹ › over the card went, and
     * the dots of the run went up into the header (see syncHeader).
     */

    /*
     * The header while a run is open: the set's name gives way to the run --
     * the arrows ‹ › back to a card answered before and on again (see step),
     * and between them a dot for each card, coloured once it is answered: the
     * dots of quiz-dots-group, colour only, 8 px and 13 for the card in view,
     * 4.5 apart. Answered dots and the card in view are outlined, a colour
     * alone being lost on the light theme's header. A dot takes its colour
     * as the verdict is given (pendingAnswer), not when the card has gone.
     *
     * Nine dots at most: a run is nine cards (RUN_MOST), which is what fits.
     */
    function dotHtml(i) {
        const p = palette;
        const peeked = state.rounds[i] && state.rounds[i].peeked ? { result: 0 } : null;
        const r = state.answers[i] || (pendingAnswer && pendingAnswer.i === i ? pendingAnswer : null) || peeked;
        const current = i === state.view;
        const size = current ? 13 : 8;
        const outline = r || current ? `outline: 1px solid ${p.labelInk};` : '';

        return `<span style="display: flex; flex: none; align-items: center; justify-content: center; width: 13px; height: 13px;"><span style="display: block; flex: none; box-sizing: border-box; width: ${size}px; height: ${size}px; border-radius: 50%; background: ${r ? (r.result === 1 ? p.know : p.flip) : p.labelPaper}; ${outline}"></span></span>`;
    }

    /*
     * The title as things stand: a plain rounded plate in the cabinet's
     * colour with light type (the brass label holder it was went with the
     * draft), the set's name and the chevron of the set list on the shelf,
     * the run with a run open. No wider than it was, the name cut short with
     * an ellipsis: the draft let a long name push the gear off the page.
     *
     * The arrows are as tall as the plate and wider than they look, for a
     * finger: in the draft they were 12 pixels square.
     */
    function syncHeader() {
        const title = container.querySelector('.flashcards-title');
        if (!title) return;

        const set = store.sets().find(s => s.id === state.selectedSetId);
        const p = palette;
        const run = !!state.sessionPool;

        title.setAttribute('style', `position: relative; display: flex; flex: 0 1 auto; min-width: 0; max-width: 214px; align-items: center; justify-content: center; height: 29px; box-sizing: border-box; padding: 0 ${run ? 0 : 18}px; border: 1.3px solid ${p.frameLow}; border-radius: 12px; background: ${p.frame}; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), ${p.cabinetShadow}; color: #f5ecdf; cursor: ${run ? 'default' : 'pointer'}; font-family: inherit;`);

        const arrow = (cls, label, path, by) => {
            const ok = canStep(by);
            return `<button class="${cls}" aria-label="${label}" ${ok ? '' : 'disabled'} style="display: flex; align-items: center; justify-content: center; flex: none; width: 22px; height: 100%; padding: 0; border: none; background: none; color: #f5ecdf; opacity: ${ok ? 0.9 : 0.3}; cursor: ${ok ? 'pointer' : 'default'};">${NAV_ICON(path).replace('width="13" height="13"', 'width="11" height="11"')}</button>`;
        };

        title.innerHTML = run
            ? `${arrow('flashcards-prev', 'Previous card', 'M15 5l-7 7 7 7', -1)}<span class="flashcards-progress" style="display: flex; align-items: center; justify-content: center; gap: 4.5px; margin: 0 2px;">${state.sessionPool.map((_, i) => dotHtml(i)).join('')}</span>${arrow('flashcards-next', 'Next card', 'M9 5l7 7-7 7', 1)}`
            : `<span style="min-width: 0; font-size: 12.3px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeText((set && set.title) || 'Flashcards')}</span>${CHEVRON}`;

        title.querySelectorAll('.flashcards-prev, .flashcards-next').forEach(btn => {
            btn.addEventListener('click', () => step(btn.classList.contains('flashcards-prev') ? -1 : 1));
        });
    }

    /*
     * The air between the card and what lies under it: TABLE_GAP, and more under a card asked another way, ASK_GAP --
     * the round button of an answer hangs 16 pixels off its foot, and at 13 it sat on the answers, the pieces or the
     * hexagons (the owner, 19 December 2026); 24 for an hour, which was too much (the owner)
     */
    const TABLE_GAP = 13;
    const ASK_GAP = 19;

    function overlayHtml() {
        const p = palette;

        return `<div class="flashcards-overlay" style="position: absolute; left: 0; top: 0; right: 0; bottom: 0; z-index: 3; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: ${TABLE_GAP}px; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;">
            <div class="flashcards-wash" data-press style="position: absolute; left: 0; top: 0; right: 0; bottom: 0; border-radius: 10px; background: ${p.wash}; cursor: pointer;"></div>
            <div class="flashcards-card-slot" style="position: relative; width: ${CARD_W}px; height: ${CARD_H}px; flex: none;"></div>
            <div class="flashcards-buttons-row" style="position: relative; display: flex; gap: 10px; width: ${CARD_W}px; flex: none;">
                <button class="flashcards-btn-dunno" id="btn-dunno" aria-label="Don't know" style="${BUTTON} border: 1.3px solid ${p.line}; background: ${p.flip}; ${raised(p.flipEdge)}">${DUNNO_ICON}</button>
                <button class="flashcards-btn-know" id="btn-know" aria-label="Know" style="${BUTTON} border: 1.3px solid ${p.line}; background: ${p.know}; ${raised(p.knowEdge)}">${KNOW_ICON}</button>
            </div>
            <div class="flashcards-ask" style="position: relative; display: none; flex-direction: column; align-items: center; gap: 10px; width: ${CARD_W}px; flex: none; margin-top: ${ASK_GAP - TABLE_GAP}px;"></div>
        </div>`;
    }

    const overlayEl = () => (stageEl ? stageEl.querySelector('.flashcards-overlay') : null);
    const cardEl = () => (stageEl ? stageEl.querySelector('.flashcards-card') : null);

    // The table's furniture, which comes and goes with the card on it
    const TABLE = ['.flashcards-wash', '.flashcards-shade', '.flashcards-beam', '.flashcards-buttons-row', '.flashcards-ask'];

    /*
     * The lamp pressed: the light on or off, which is the theme -- the panel's
     * switch, see page.switchTheme -- with the click of a switch, and, going
     * on, a flicker as the bulb catches.
     *
     * It is a switch with a card on the table too (the owner), under the
     * wash -- see placeTable; a press on it is a press on the wash, which
     * would put the card away, so the wash asks first whether the press
     * landed on the lamp.
     */
    let lampTurn = 0;

    function switchLamp() {
        if (busy) return;

        sfx.note(0, 2600, 1700, 0.025, 0.08, 'triangle');
        sfx.note(28, 900, 650, 0.035, 0.05);

        /*
         * A switch puts the lamp back where the day or the night has it -- before the room is drawn again in the
         * other theme, whose light is aimed where the lamp points as it is drawn: put back after it, a lamp folded
         * by a swipe while it was off lit the room from the fold it had been left at, and then rose to its own
         * pose without its light (the owner, 19 December 2026). It moves from where it was, folded or not.
         */
        const was = lampFoldNow();
        lampFold = null;

        page.switchTheme();

        if (!stageEl) return;

        // The day's lamp is drawn with its shadow on, which it would show for the frames before it moves
        lampShadow(false);

        const L = layoutOf();
        const from = poseAt(was, L);
        const to = poseOf(isNight, L);
        const token = ++lampTurn;

        // Up first, in the dark; then the light, catching once
        const RISE = 560;

        /*
         * The room first and the lamp after it (the owner, on a weak phone,
         * 21 November 2026): the whole shelf has just been drawn again in the
         * other theme, the heaviest frame there is, and a lamp set moving in
         * that same frame lost the start of its move to it, in both
         * directions. So the lamp waits in the pose it had until the new room
         * is on the screen, its layers made ready meanwhile, and only then
         * moves; at night all that comes on with it waits too, held where it
         * starts -- and the bulbs' twinkling until every string is lit.
         */
        poseLamp(from);
        readyLamp(true);

        const held = [];

        if (isNight && MOTION) {
            // The light comes on and trembles once, a little -- it does not
            // drop back towards dark (the owner). The shade outside the cone
            // with it, not before it: a card on the table had its edges and
            // its buttons dark before the lamp was on (the owner)
            stageEl.querySelectorAll('.flashcards-lamp-glow, .flashcards-lamplight, .flashcards-beam, .flashcards-shade').forEach(el => held.push(el.animate(FLICKER, { duration: 380, delay: RISE - 60, easing: 'linear', fill: 'backwards' })));
            held.push(...lightUp());
            holdTwinkle(true);
        }

        held.forEach(a => a.pause());

        afterPaint(() => {
            if (token !== lampTurn || !stageEl) return;

            held.forEach(a => a.play());
            moveLamp(from, to, isNight ? RISE : 420);

            if (isNight) setTimeout(() => {
                if (token === lampTurn && !tableUp) holdTwinkle(false);
            }, LIT_UP);
        });
    }

    /*
     * A swipe on the lamp folds it (down) and unfolds it (up): a drag of 120
     * px is the whole fold, and the light's cone turns with the head. A press
     * of under 6 px is still a press, which switches the lamp; a drag is not.
     * Silent (the owner).
     *
     * Once a frame, and only what moves: the arm and the head turned as the
     * layers they are (readyLamp), the light aimed again in place (aimLight).
     * By day the lamp's drop shadow comes off while it moves and back when it
     * stops -- a filter over a moving drawing is worked out afresh at every
     * frame. The draft of December 2026 drew the whole night again at every
     * move of the finger, and the swipe stuttered on an old iPhone (the
     * owner, 15 December 2026).
     */
    let lampDrag = null;
    let lampMoved = false;
    let lampFrame = 0;

    /*
     * The lamp's drop shadow by day, off while it moves and back once it stops -- faded in over SHADOW_IN (the
     * owner, 19 December 2026: switched off, the lamp settled and its shadow was there all at once). From a shadow
     * of no colour to its own, so the browser works out the one filter between the two for half a second, on the
     * lamp alone and with nothing moving under it. A move begun meanwhile takes the shadow off at once.
     */
    const SHADOW_IN = 500;
    let shadowFade = null;

    function lampShadow(on) {
        const art = stageEl && stageEl.querySelector('.flashcards-lamp-art');
        if (shadowFade) shadowFade.cancel();
        shadowFade = null;
        if (!art) return;

        const shadow = `drop-shadow(${palette.drop})`;
        art.style.filter = on && !isNight ? shadow : 'none';

        if (on && !isNight && MOTION) {
            const none = `drop-shadow(${palette.drop.replace(/[\d.]+\)$/, '0)')})`;
            shadowFade = art.animate([{ filter: none }, { filter: shadow }], { duration: SHADOW_IN, easing: 'ease-out' });
        }
    }

    function onLampMove(e) {
        if (!lampDrag) return;

        const dy = e.clientY - lampDrag.y;
        if (!lampDrag.moved && Math.abs(dy) < 6) return;

        if (!lampDrag.moved) {
            lampDrag.moved = true;
            lampMoved = true;
            readyLamp(true);
            lampShadow(false);
        }

        // Past the lit pose upwards too, a little: the lamp opens further than it is drawn (-0.35 of a fold)
        lampFold = Math.max(-0.35, Math.min(1, lampDrag.t + dy / 120));

        if (lampFrame) return;
        lampFrame = requestAnimationFrame(() => {
            lampFrame = 0;
            poseLamp(poseAt(lampFold, layoutOf()));
            aimLight();
        });
    }

    function onLampUp() {
        if (lampDrag && lampDrag.moved) {
            readyLamp(false);
            lampShadow(true);
        }

        lampDrag = null;
    }

    window.addEventListener('pointermove', onLampMove);
    window.addEventListener('pointerup', onLampUp);
    window.addEventListener('pointercancel', onLampUp);

    function onLamp(e) {
        const lamp = stageEl && stageEl.querySelector('.flashcards-lamp');
        if (!lamp) return false;

        const box = lamp.getBoundingClientRect();
        return e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    }

    /*
     * Where the card and what lies under it stand: in the middle of the
     * stage, by the block's real height -- a question with hexagons or with
     * the slots of a spelling is taller than a card with its two buttons (the
     * owner's draft, December 2026). Until then the table stood higher than
     * the middle wherever the middle put the buttons over the lamp; now the
     * lamp may be under them, and stays a switch wherever the wash is over it
     * (see onLamp).
     */
    // The table's height, which is the card's and what lies under it: the two
    // buttons, or what the card is asked with -- see layCard
    let cardH = CARD_H;
    let tableH = CARD_H + 13 + 46;

    // How far down the stage the card stands, for a stage this tall
    function tableTop(height) {
        return Math.max(10, Math.round((height - tableH) / 2));
    }

    // The block measured as it lies and put in the middle: at once as a card is laid, before it flies out to its
    // place, and again whenever the block grows or shrinks
    function centerTable(overlay) {
        const slot = overlay.querySelector('.flashcards-card-slot');
        if (!slot) return;

        const under = ['.flashcards-buttons-row', '.flashcards-ask']
            .map(sel => overlay.querySelector(sel))
            .filter(el => el && el.style.display !== 'none' && el.offsetHeight);
        tableH = slot.offsetHeight + under.reduce((h, el) => h + (el.classList.contains('flashcards-ask') ? ASK_GAP : TABLE_GAP) + el.offsetHeight, 0);

        overlay.style.paddingTop = `${tableTop(overlay.offsetHeight)}px`;
    }

    // The wash is the same all over in both themes (the owner, 19 December 2026). By day it had a hole round the
    // lamp until then, a mask of a radial gradient, so that the lamp stood out of it; at night no mask
    function placeTable(overlay) {
        centerTable(overlay);
    }

    /*
     * At night, the lamp's light: a cone out of the lamp's shade, straight
     * along the way the shade points, 120 degrees wide, fading as it goes
     * (the owner, 15 December 2026). The lamp points 50 degrees above the
     * level (`aim`), and a lamp folded by a swipe takes its light with it:
     * the cone goes where the shade does, and nothing else decides it.
     *
     * Until then the cone was aimed at where the card is laid, turned ten
     * degrees off that line and wider below than above, so that it came out
     * of the shade at an angle to it, and moved with the table. And it ended
     * in a line now and then: it faded along its own axis, and its far side,
     * cut straight across, at some aims lay where the light had not faded
     * yet. Now it fades with the distance from the lamp, to nothing by the
     * stage's corner farthest from it, and its far side lies well past that,
     * outside the stage.
     *
     * There whether a card is out or not (the owner): over the boxes on the
     * shelf -- see drawNight -- and, with a card out, over the table as well,
     * the same cone, so that the one lies exactly on the other when the card
     * comes.
     *
     * Over the table, two layers over everything on it -- the wash, the card,
     * the buttons (the owner) -- so that the cone shows across all three:
     *
     *   the shade   darkens what is outside the cone a little, more the
     *               farther it is from the lamp -- a little: at first it went
     *               nearly black, which was too much (the owner)
     *   the light   lightens what is inside it, warmest near the lamp
     *
     * The card is paper a shade darker at night for the light to show on
     * (tablePaper). Neither takes a press, see showTable.
     *
     * Both plain see-through colour and sharp-sided since 15 December 2026:
     * the light was screened over what was under it, its edge blurred a
     * little (feGaussianBlur), and the shade cut round the cone by a mask
     * holding a blurred copy of it -- and every card that flew or turned
     * under them stuttered at night on an old iPhone (the owner). The cone is
     * cut out of the shade by the even-odd rule instead of a mask. Each is
     * aimed again in place when the lamp folds (aimCone, aimShade), not drawn
     * anew.
     */
    // How strong the light is, the same over the shelf and over the table:
    // with a card out the cone over the shelf goes, the one over the table
    // comes, and the light is no brighter for it (the owner)
    const BEAM_STRENGTH = 0.45;

    // Half the cone's width, either side of the way the shade points: 110 degrees across (the owner, 19 December
    // 2026; 120 until then)
    const BEAM_SPREAD = 55 * Math.PI / 180;

    function coneOf() {
        const lamp = lampSpot();
        if (!lamp) return null;

        const f = (v) => Math.round(v * 10) / 10;
        const W = stageEl.offsetWidth;
        const H = stageEl.offsetHeight;
        const axis = lamp.angle;

        // Faded out by the stage's corner farthest from the lamp; the cone's far side three times as far
        const fade = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - lamp.x, y - lamp.y)));
        const reach = fade * 3;
        const ray = (turn) => [lamp.x + Math.cos(axis + turn) * reach, lamp.y + Math.sin(axis + turn) * reach];

        // Out of the whole of the mouth, its two ends square to the way it points
        const side = [-Math.sin(axis) * lamp.half, Math.cos(axis) * lamp.half];

        const points = [
            [lamp.x + side[0], lamp.y + side[1]],
            ray(BEAM_SPREAD),
            ray(0),
            ray(-BEAM_SPREAD),
            [lamp.x - side[0], lamp.y - side[1]]
        ].map(([x, y]) => `${f(x)},${f(y)}`).join(' ');

        return { lamp, fade, points, W, H };
    }

    const f1 = (v) => Math.round(v * 10) / 10;

    // The light of the cone, laid over whatever is under it, clipped to the
    // cabinet: the light falls inside it, not on the page
    function lightSvg(cone, cls, id, css, strength) {
        const k = strength || 1;
        const stop = (at, alpha) => `<stop offset="${at}" stop-color="#ffd38c" stop-opacity="${Math.round(alpha * k * 1000) / 1000}" />`;

        return `<svg class="${cls}" aria-hidden="true" width="${cone.W}" height="${cone.H}" style="position: absolute; left: 0; top: 0; overflow: hidden; border-radius: 10px; pointer-events: none; ${css || ''}">
            <defs>
                <radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f1(cone.lamp.x)}" cy="${f1(cone.lamp.y)}" r="${f1(cone.fade)}">${stop(0, 0.58)}${stop(0.2, 0.38)}${stop(0.45, 0.2)}${stop(0.72, 0.08)}${stop(1, 0)}</radialGradient>
            </defs>
            <polygon points="${cone.points}" fill="url(#${id})" />
        </svg>`;
    }

    // A light gradient or a shade one, centred on the lamp again
    function aimFall(fall, cone) {
        fall.setAttribute('cx', f1(cone.lamp.x));
        fall.setAttribute('cy', f1(cone.lamp.y));
        fall.setAttribute('r', f1(cone.fade));
    }

    function aimCone(svg, cone) {
        svg.querySelector('polygon').setAttribute('points', cone.points);
        aimFall(svg.querySelector('radialGradient'), cone);
    }

    // The whole stage, and the cone in it, which the even-odd rule leaves out
    const shadePath = (cone) => `M0 0H${cone.W}V${cone.H}H0Z M${cone.points.split(' ').join(' L')}Z`;

    function aimShade(svg, cone) {
        svg.querySelector('path').setAttribute('d', shadePath(cone));
        aimFall(svg.querySelector('radialGradient'), cone);
    }

    function beam(overlay) {
        overlay.querySelectorAll('.flashcards-beam, .flashcards-shade').forEach(el => el.remove());

        const cone = coneOf();
        if (!cone) return;

        const { lamp, fade, W, H } = cone;

        // The last things on the table, so that they lie over all the rest
        $(overlay, `<svg class="flashcards-shade" aria-hidden="true" width="${W}" height="${H}" style="position: absolute; left: 0; top: 0; overflow: hidden; border-radius: 10px; pointer-events: none;">
            <defs>
                <radialGradient id="fc-shade-fall" gradientUnits="userSpaceOnUse" cx="${f1(lamp.x)}" cy="${f1(lamp.y)}" r="${f1(fade)}"><stop offset="0" stop-color="#04050d" stop-opacity="0" /><stop offset="0.25" stop-color="#04050d" stop-opacity="0.1" /><stop offset="0.6" stop-color="#04050d" stop-opacity="0.2" /><stop offset="1" stop-color="#04050d" stop-opacity="0.3" /></radialGradient>
            </defs>
            <path d="${shadePath(cone)}" fill="url(#fc-shade-fall)" fill-rule="evenodd" />
        </svg>`);

        $(overlay, lightSvg(cone, 'flashcards-beam', 'fc-beam', '', BEAM_STRENGTH));
    }

    function ensureOverlay() {
        let overlay = overlayEl();
        if (overlay) return overlay;

        overlay = $(stageEl, overlayHtml());
        placeTable(overlay);
        if (isNight) beam(overlay);

        // Laid out unseen, and brought in by showTable
        // (The beam is only there at night)
        TABLE.forEach(sel => {
            const el = overlay.querySelector(sel);
            if (!el) return;
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
        });

        const wash = overlay.querySelector('.flashcards-wash');

        // Marked before the click is counted (the analytics listen in the
        // capture phase): `flashcards-wash|||lamp` is the lamp switched
        // through the wash, the bare class the card put away
        wash.addEventListener('pointerdown', (e) => { wash.dataset.press = onLamp(e) ? 'lamp' : ''; });
        wash.addEventListener('click', (e) => (onLamp(e) ? switchLamp() : putBack()));

        // Whatever grows or shrinks on the table later (the hexagons laid out to their room, a question taking the
        // buttons' place), the block is centred again
        if (window.ResizeObserver) {
            const again = new ResizeObserver(() => centerTable(overlay));
            ['.flashcards-card-slot', '.flashcards-buttons-row', '.flashcards-ask'].forEach(sel => again.observe(overlay.querySelector(sel)));
        }

        const dunnoBtn = overlay.querySelector('#btn-dunno');
        const knowBtn = overlay.querySelector('#btn-know');

        press(dunnoBtn, palette.flipEdge);
        press(knowBtn, palette.knowEdge);

        dunnoBtn.addEventListener('click', () => answerOutright(0));
        knowBtn.addEventListener('click', () => answerOutright(1));

        return overlay;
    }

    /*
     * ---- Four ways of asking ----
     *
     * A card of a run is asked in one of four ways, picked at random as it
     * comes out of its box among the ways its box asks in (waysOf, the
     * owner's draft of December 2026), and nothing on the table names the
     * way: what lies under the card says what to do (the owner, 26 November
     * 2026); the box's badge says it before the box is opened.
     *
     *   card   as it always was: turned over, and know or don't know said
     *          outright with the two buttons
     *   quiz   the word, and its translation among others of the set's, as in
     *          Quiz: stage + 1 of them, two to six
     *   quizFlipped  the other way round: the translation, and the word among
     *          others of the set's, by the same count (the owner, the same day)
     *   spell  the translation, and the word put back together from its
     *          pieces, as in Wordcraft: stage + 1 pieces, at least two and one
     *          per word, and past stage 4 one piece per stage that is not the
     *          word's -- spelled out on the card itself, under the translation
     *   hex    the translation, and the word's letters one to a hexagon,
     *          folded into a shape as a phrase lies in Word search 2, traced
     *          from its first letter to its last into slots on the card;
     *          past stage 4 one letter per stage that is not the word's, six
     *          at most
     *
     * Only a way the word can be asked in: quiz needs another translation in
     * the set, quizFlipped another word, spell two letters, hex two to
     * fourteen. The card always can.
     *
     * Decided once for each card and kept with the run (state.rounds), so the
     * card comes back the same way after a redraw, a reload or ‹ -- and the
     * answers, the pieces and the letters in the same places.
     *
     * In the quiz the first answer pressed is the answer. Spelling and the
     * hexagons are judged once the slots are full (the hexagons since the
     * owner's draft of December 2026, spelling since 19 December 2026):
     * pieces and letters go in and come out freely until then. A wrong
     * answer is shown as it was given and the right one is not: it is on the
     * card's back, which a press on the card turns up -- and turned up before
     * the answer is given, it makes the word a mistake (see flip, settle).
     * answer() writes it every way; a card gone back to is shown with its
     * answer, not asked again.
     */
    const QUIZ_LEAST = 2;
    const QUIZ_MOST = 6;
    const PIECES_LEAST = 2;
    const STRANGERS_FROM = 4;
    const HEX_LEAST = 2;
    const HEX_MOST = 14;
    const HEX_STRANGERS_MOST = 6;

    /*
     * Most cards in one run, one box out at a time (the owner's draft,
     * December 2026): the header has a dot for each card of the run, and
     * nine is what fits. A box with more ready opens again for the rest.
     * Until then a run was every ready card in the box, forty in a box of
     * new words.
     */
    const RUN_MOST = 9;

    // The card over a question asked another way: its band and its word and no
    // more, the room is for what lies under it
    const ASKED_CARD_H = 104;
    const SPELL_CARD_H = 146;

    // How long a right answer stays in view before the card goes. A wrong one
    // stays until the player has seen it -- see settle
    const SEEN_RIGHT = 650;

    const IS_LETTER = /[\p{L}\p{N}]/u;
    const BLANK = /^\s+$/;
    const alike = (a, b) => String(a).toLocaleLowerCase() === String(b).toLocaleLowerCase();

    function shuffled(list) {
        const out = list.slice();

        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [out[i], out[j]] = [out[j], out[i]];
        }

        return out;
    }

    const roundNow = () => state.rounds[state.view] || { mode: 'card' };

    function roundFor(item) {
        const stage = stageOf(item.word);
        const ways = [{ mode: 'card' }];

        const options = quizOptions(item, stage, 'translation');
        if (options) ways.push({ mode: 'quiz', options });

        const flipped = quizOptions(item, stage, 'original');
        if (flipped) ways.push({ mode: 'quizFlipped', options: flipped });

        const spell = spellRound(item, stage);
        if (spell) ways.push({ mode: 'spell', ...spell });

        const hex = hexRound(item, stage);
        if (hex) ways.push({ mode: 'hex', ...hex });

        // The ways the card's box asks in, which its badge shows; any other way only where none of those can ask
        // this word
        const allowed = waysOf(boxOf(stage));
        const fits = ways.filter(w => allowed.includes(w.mode));
        const pool = fits.length ? fits : ways;

        return pool[Math.floor(Math.random() * pool.length)];
    }

    // Quiz's answers: the side asked for -- the translation, or for
    // quizFlipped the word -- and others of that side out of the same set,
    // never from another, where they would be a tell rather than a choice
    function quizOptions(item, stage, side) {
        const right = item.word[side];
        if (!right) return null;

        const others = [];

        store.wordsOf(item.setId).forEach(({ word }) => {
            const t = word[side];
            if (t && !alike(t, right) && !others.some(o => alike(o, t))) others.push(t);
        });

        if (!others.length) return null;

        // Stage + 1, two to six (the owner, 19 December 2026; stage + 2 until then): 2 on box 1, 4 on 3, 6 on 5 --
        // an even count on every box the quiz asks on, which fills its two columns of tiles evenly
        const count = Math.min(Math.max(stage + 1, QUIZ_LEAST), QUIZ_MOST);
        return shuffled([right].concat(shuffled(others).slice(0, count - 1)));
    }

    // Wordcraft's cut: the line in words, each word in even slices, and the
    // slices shared out to whichever word carries the most letters per piece
    function wordsIn(text) {
        const words = [];

        speech.letters(text).forEach(ch => {
            if (BLANK.test(ch)) return words.push([]);
            if (!words.length) words.push([]);
            words[words.length - 1].push(ch);
        });

        return words.filter(word => word.length);
    }

    function shareOut(words, pieces) {
        const share = words.map(() => 1);
        const load = (at) => words[at].length / share[at];

        for (let left = pieces - words.length; left > 0; left--) {
            let best = -1;

            words.forEach((word, at) => {
                if (share[at] >= word.length) return;
                if (best < 0 || load(at) > load(best)) best = at;
            });

            if (best < 0) break;
            share[best] += 1;
        }

        return share;
    }

    function sliceWord(word, pieces) {
        const out = [];
        let from = 0;

        for (let i = 1; i <= pieces; i++) {
            const to = Math.floor((i * word.length) / pieces);
            out.push(word.slice(from, to).join(''));
            from = to;
        }

        return out;
    }

    // The other words of the set the strangers are cut from
    const othersOf = (item) => store.wordsOf(item.setId)
        .map(entry => entry.word.original)
        .filter(word => word && word !== item.word.original);

    // Pieces that are not the word's, each as long as one of its own and never
    // a copy of one -- Wordcraft's rule
    function strangerPieces(item, pieces, count) {
        const out = [];
        const others = othersOf(item);
        if (count <= 0 || !others.length) return out;

        const taken = (text) => pieces.some(p => alike(p, text)) || out.some(p => alike(p, text));

        for (let tries = 0; tries < 60 && out.length < count; tries++) {
            const words = wordsIn(others[Math.floor(Math.random() * others.length)]);
            if (!words.length) continue;

            const word = words[Math.floor(Math.random() * words.length)];
            const size = pieces[Math.floor(Math.random() * pieces.length)].length;
            const at = Math.floor(Math.random() * word.length);
            const piece = word.slice(at, at + Math.max(1, size)).join('');

            if (piece && !taken(piece)) out.push(piece);
        }

        return out;
    }

    function spellRound(item, stage) {
        const words = wordsIn(item.word.original);
        const letters = words.reduce((n, word) => n + word.length, 0);
        if (letters < PIECES_LEAST) return null;

        const count = Math.min(Math.max(stage + 1, PIECES_LEAST, words.length), letters);
        const share = shareOut(words, count);
        const pieces = words.reduce((out, word, at) => out.concat(sliceWord(word, share[at])), []);
        const strangers = strangerPieces(item, pieces, Math.max(0, stage - STRANGERS_FROM));

        return { tray: shuffled(pieces.concat(strangers)), words: words.map(word => word.length) };
    }

    /*
     * Word search 2's grid, in this game's own copy: columns of hexagons, the
     * odd ones half a cell down and one cell shorter, and a cell's six
     * neighbours one fixed step each in axial coordinates.
     */
    const rowsIn = (c, rows) => (c % 2 ? rows - 1 : rows);
    const isCell = (r, c, rows, cols) => c >= 0 && c < cols && r >= 0 && r < rowsIn(c, rows);
    const toAxial = ([r, c]) => [c, r - (c - (c & 1)) / 2];
    const fromAxial = ([q, a]) => [a + (q - (q & 1)) / 2, q];
    const STEPS = [[0, 1], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1]];

    const stepFrom = (cell, [dq, da]) => {
        const [q, a] = toAxial(cell);
        return fromAxial([q + dq, a + da]);
    };

    const nextTo = (one, two) => {
        const [q1, a1] = toAxial(one);
        const [q2, a2] = toAxial(two);
        return (Math.abs(q2 - q1) + Math.abs(a2 - a1) + Math.abs(q2 - q1 + a2 - a1)) / 2 === 1;
    };

    /*
     * The word as one snake of cells, folded rather than laid out straight:
     * it goes straight on a third of the times it can and turns otherwise,
     * where Word search 2 goes straight two times in three -- here there is
     * nothing to find the word among, and the shape is the puzzle. Started in
     * the middle of a grid a little bigger than the letters need. The
     * strangers then take free cells beside it, so the shape stays one shape.
     */
    const KEEP_ON = 1 / 3;

    function foldIn(side, length, extra) {
        const key = ([r, c]) => r * side + c;
        const path = [];
        const mine = new Set();
        let left = 500;

        function walk(cell, way) {
            if (left-- <= 0) return false;

            path.push(cell);
            mine.add(key(cell));
            if (path.length === length) return true;

            let ways = shuffled([0, 1, 2, 3, 4, 5].filter(k => k !== way));
            if (way >= 0) ways = Math.random() < KEEP_ON ? [way].concat(ways) : ways.concat([way]);

            for (const k of ways) {
                const next = stepFrom(cell, STEPS[k]);
                if (!isCell(next[0], next[1], side, side) || mine.has(key(next))) continue;
                if (walk(next, k)) return true;
                if (left <= 0) break;
            }

            path.pop();
            mine.delete(key(cell));
            return false;
        }

        const middle = Math.floor(side / 2);
        if (!walk([middle, middle], -1)) return null;

        const beside = [];

        path.forEach(cell => STEPS.forEach(s => {
            const next = stepFrom(cell, s);
            if (isCell(next[0], next[1], side, side) && !mine.has(key(next)) && !beside.some(b => key(b) === key(next))) beside.push(next);
        }));

        if (beside.length < extra) return null;

        return path.concat(shuffled(beside).slice(0, extra));
    }

    // Letters of the set's other words, never one of this word's own
    function strangerLetters(item, letters, count) {
        const out = [];
        const pool = [];

        othersOf(item).forEach(word => speech.letters(word).forEach(ch => {
            if (IS_LETTER.test(ch) && !letters.some(l => alike(l, ch))) pool.push(ch);
        }));

        for (let i = 0; i < count && pool.length; i++) out.push(pool[Math.floor(Math.random() * pool.length)]);

        return out;
    }

    function hexRound(item, stage) {
        const letters = speech.letters(item.word.original || '').filter(ch => IS_LETTER.test(ch));
        if (letters.length < HEX_LEAST || letters.length > HEX_MOST) return null;

        const strangers = strangerLetters(item, letters, Math.min(HEX_STRANGERS_MOST, Math.max(0, stage - STRANGERS_FROM)));
        const total = letters.length + strangers.length;

        for (let side = Math.max(3, Math.ceil(Math.sqrt(total)) + 1); side <= 8; side++) {
            const cells = foldIn(side, letters.length, strangers.length);

            // The word's letters first, in their order, then the strangers --
            // the order is the answer, and it is the game's to know
            if (cells) return { cells: cells.map(([r, c], k) => ({ r, c, ch: k < letters.length ? letters[k] : strangers[k - letters.length] })) };
        }

        return null;
    }

    /*
     * ---- What lies under the card ----
     *
     * In the cabinet's own stuff: labels of the paper on the boxes, drawn round
     * in its ink and raised on an edge of brass, which go down under a finger.
     * Right is the know button's sage, wrong the don't know button's
     * terracotta.
     */
    let asking = false;

    /*
     * The verdict heard: its sound first -- the chime of the stage the word
     * comes to, or the mistake's tone -- and the word said as the sound ends
     * (sfx.RING, sfx.SPOIL), so that the two do not sound over each other;
     * with the sound effects off, the word at once. The word itself, in its
     * own language, whichever side of the card was asked: after a quiz the
     * other way round, a spelling or the hexagons it is the answer, heard.
     * Seen at once: the card's dot in the header takes the colour of the
     * verdict as it is given (pendingAnswer).
     *
     * Resolves once the word has been said, which is when a card answered
     * right may go (see settle, answerOutright): the word is said over the
     * card it belongs to, not over the next one -- the first evening's word
     * ran alongside the flight, and a card from box 1, which flew home the
     * moment its button was pressed, had its word said over the next card on
     * the table (the owner, 15 December 2026). For an hour after that the
     * word came first and the sound after it; the owner put the sound back
     * in front. No word -- the line switched off, the app's sound off, no
     * voice for the language -- and nothing is waited for past the sound.
     * Never longer than SAY_WAIT: a voice still loading is not waited for
     * past that.
     *
     * The word is a line of the game's settings, on to begin with, with its
     * loudness (`flashcardsSay`, `flashcardsSayVolume`; see settingsLines),
     * and under the app's sound switch as every word said by itself is. A
     * redraw before its time (the theme switched) lays the card out afresh,
     * and the word is not said.
     */
    const sayOn = () => page.setting('flashcardsSay', true);
    const sayHow = () => Math.max(0.05, page.setting('flashcardsSayVolume', 1));
    const SAY_WAIT = 4000;

    // `correct`: whether what was answered is right, which the sound says -- it is not what is written when the
    // answer was seen first (see settle); by default the same as the result
    function verdict(result, correct = result === 1) {
        const item = held;
        const token = drawn;

        pendingAnswer = { i: state.view, result };
        syncHeader();

        // The chime of the stage the word comes to, worked out by srs.js from its history with this answer in it
        const now = Date.now();
        const stage = result === 1
            ? spacedRepetitions.getWordProgress({ ...item.word, repetitions: [...(item.word.repetitions || []), { timestamp: now, result: 1, game: 'flashcards' }] }, now).stage || 0
            : 0;

        if (correct) sfx.chime(stage);
        else sfx.lose(0);

        const ring = sfx.on() && sfx.volume() > 0 ? (correct ? sfx.RING : sfx.SPOIL) : 0;

        return new Promise(heard => {
            let over = false;
            const done = () => {
                if (over) return;
                over = true;
                heard();
            };

            setTimeout(() => {
                if (token !== drawn || held !== item) return done();
                if (!sayOn() || !speech.say(item.word.original, item.originalLang, done, false, sayHow())) return done();
                setTimeout(done, SAY_WAIT);
            }, ring);
        });
    }

    // Know or don't know, said outright with the buttons or the keys: the verdict heard, and the card on the table
    // until its word is said; nothing else is taken meanwhile (busy)
    function answerOutright(result) {
        if (busy || !held || state.answers[state.view]) return;

        const token = drawn;
        const item = held;
        busy = true;

        verdict(result).then(() => {
            if (token !== drawn || held !== item) return;
            busy = false;
            answer(result);
        });
    }

    // The game's own line in the settings behind the gear, under the sound effects (see page.settingsButton)
    function settingsLines() {
        return [{
            name: 'say_answer',
            label: 'Say the word',
            sound: true,
            on: sayOn,
            set: (value) => page.saveSetting('flashcardsSay', value),
            volume: {
                get: sayHow,
                set: (value) => page.saveSetting('flashcardsSayVolume', value)
            }
        }];
    }

    /*
     * The way's verdict, and what follows it (the owner, 19 December 2026).
     *
     * A round button comes up in the card's bottom right corner, over its
     * foot: an arrow in the colour of the answer, the hexagons' button in
     * every way now. Right: the card goes on its own once the answer has been
     * seen a moment and its word said, whichever is later -- or at once, by
     * the arrow. Wrong: it stays until the arrow is pressed (or →), and the
     * right answer is not shown: it is on the card's back, a press on the card
     * away (see flip). Until that day a wrong answer was shown beside the right
     * one, and the next press anywhere went on.
     *
     * What is written is what was answered, unless the answer was looked at
     * on the back of the card before it was given (`peeked`): then it is a
     * mistake, given as the card turns -- its sound, its word, its red arrow
     * (see flip) -- and an answer after that is only coloured, right or wrong,
     * with the arrow left red and no chime; the card goes by the arrow.
     *
     * The answer is written when the card goes, by answer() as ever, or as it
     * is put back half way (see putBack). A redraw before that (the theme
     * switched) lays the card out afresh, to be answered again.
     */
    function settle(correct, wait) {
        asking = false;

        // Answered after a look at the back: the verdict was given as the card turned (see flip), and its red arrow
        // is up. The answer is only coloured, as it was given; a wrong one is heard, a right one is not chimed
        if (roundNow().peeked) {
            if (!correct) sfx.lose(0);
            return;
        }

        const token = drawn;
        const item = held;
        const live = () => token === drawn && held === item;
        const result = correct ? 1 : 0;
        const heard = verdict(result, !!correct);

        let gone = false;
        const goOn = () => {
            if (gone || !live()) return;
            gone = true;
            answer(result);
        };

        goOnButton(correct ? palette.know : palette.flip, goOn);

        if (correct) Promise.all([heard, new Promise(seen => setTimeout(seen, dur(wait)))]).then(goOn);
    }

    /*
     * The round button with the arrow over the card's foot, on both of its faces, so that it turns over with the
     * card and is there whichever side is up (the owner, 19 December 2026: for an hour it lay over the card, and stood
     * still while the card turned under it). `cls` and `label` name it, `then` is what a press does
     */
    const ROUND_BUTTON = 'position: absolute; right: 8px; bottom: -16px; z-index: 6; width: 32px; height: 32px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; padding: 0; border-radius: 50%; box-shadow: 0 2px 4px rgba(30, 18, 8, 0.3); color: #ffffff; cursor: pointer; backface-visibility: hidden; -webkit-backface-visibility: hidden;';

    /*
     * Which side of the card is up, as far as its round buttons go: a button on the side turned away is hidden
     * outright. In a turn the leaving side's goes early (TURN_HIDE), while that side still faces the player, and the
     * coming side's shows late (TURN_SHOW), once that side faces the player: the turn eases out, and stands edge on
     * at about a third of its time, 157 ms of its 450. Changed over at the middle of the time (225 ms) for an hour,
     * the leaving button flashed over the card's head between the two in Safari (the owner, the same day).
     *
     * On mobile Safari, after a turn or two, the back's button showed through over the head of the card and the
     * face's under it (the owner, 19 December 2026): a button with a layer of its own -- its z-index, the animation
     * it grows in with -- is not hidden with the side it is on there, whatever that side's backface-visibility says.
     * It carries its own as well, and is hidden by hand besides, which every browser honours.
     */
    const TURN_HIDE = 90;
    const TURN_SHOW = 230;
    let upSide = 'front';
    let turnNo = 0;

    // null in the middle of a turn: no side is up, and no button shows
    const sideUp = (face) => !!upSide && face.classList.contains(upSide === 'back' ? 'card-face-back' : 'card-face-front');

    function showSideButtons(card) {
        card.querySelectorAll('.flashcards-go-on, .flashcards-back-current').forEach(btn => {
            btn.style.visibility = sideUp(btn.parentElement) ? '' : 'hidden';
        });
    }

    function roundButtons(card, cls, label, tone, then, grow, faces = '.card-face-front, .card-face-back') {
        card.querySelectorAll(faces).forEach(face => {
            const btn = $(face, `<button class="${cls}" aria-label="${label}" style="${ROUND_BUTTON} background: ${tone}; border: 1.3px solid ${palette.line};${sideUp(face) ? '' : ' visibility: hidden;'}">${NAV_ICON('M9 5l7 7-7 7')}</button>`);

            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                then();
            });

            if (grow && MOTION) btn.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
        });
    }

    function goOnButton(tone, then) {
        const card = cardEl();
        if (card) roundButtons(card, 'flashcards-go-on', 'Next card', tone, then, true);
    }

    /*
     * The verdict of a card whose answer was looked at before it was given (see flip): a mistake, at once -- the dot
     * red, its sound and the word a moment after the turn's own (verdict), and the red arrow, which goes on with
     * nothing answered (the owner, 19 December 2026). The arrow comes up on the side turning up, the back, and on
     * the face only once the card is turned back to it (see flip): on both at once, the face's showed as the card
     * turned away from it (the owner, the same day). `heard` false for a card laid again after it (a redraw): its
     * arrow -- on both sides, nothing is turning -- and its dot are back, and nothing is heard twice
     */
    const peekArrow = (card, faces, grow) => roundButtons(card, 'flashcards-go-on', 'Next card', palette.flip, () => answer(0), grow, faces);

    function peekedVerdict(card, heard = true) {
        const item = held;
        const token = drawn;

        pendingAnswer = { i: state.view, result: 0 };
        syncHeader();

        if (heard) setTimeout(() => { if (token === drawn && held === item) verdict(0); }, 120);
        peekArrow(card, heard ? '.card-face-back' : '.card-face-front, .card-face-back', heard);
    }

    const labelStyle = () => {
        const p = palette;
        return `border: 1.3px solid ${p.line}; background: ${p.labelPaper}; color: ${p.labelInk}; box-shadow: ${lifted(p.brass)}; font-family: inherit; font-weight: 700; cursor: pointer; transition: transform 0.08s, box-shadow 0.08s, background-color 0.15s, opacity 0.2s;`;
    };

    function paintLabel(el, tone) {
        const p = palette;
        el.style.background = tone === 'right' ? p.know : tone === 'wrong' ? p.flip : p.labelPaper;
        el.style.color = tone ? '#ffffff' : p.labelInk;
    }

    function quizAsk(ask, item, round, shown) {
        const right = round.mode === 'quizFlipped' ? item.word.original : item.word.translation;

        const list = $(ask, `<div class="flashcards-options" style="display: grid; grid-template-columns: 1fr 1fr; gap: 9px; width: 100%;"></div>`);

        round.options.forEach(text => {
            const btn = $(list, `<button class="flashcards-option" style="${labelStyle()} min-height: 40px; padding: 6px 8px; border-radius: 11px; font-size: 14.5px; line-height: 1.15; overflow-wrap: anywhere;">${escapeText(text)}</button>`);

            // Answered before: the right one is shown in green, and nothing is pressed
            if (shown !== undefined) {
                if (alike(text, right)) paintLabel(btn, 'right');
                return;
            }

            press(btn, palette.brass);

            btn.addEventListener('click', () => {
                if (!asking || busy) return;
                if (state.isFlipped) flip();

                // The right one is not shown beside a mistake: it is on the card's back
                const ok = alike(text, right);
                paintLabel(btn, ok ? 'right' : 'wrong');

                settle(ok, SEEN_RIGHT);
            });
        });
    }

    // The slots on the card itself, under the translation (the owner, the same
    // day): for an hour they stood on a strip of paper of their own under the
    // card, which was one paper too many
    function spellAsk(ask, item, round, face, shown) {
        const p = palette;
        const want = speech.letters(item.word.original).filter(ch => !BLANK.test(ch));
        const total = want.length;

        let at = 0;
        const groups = round.words.map(n => {
            const cells = [];
            for (let i = 0; i < n; i++) cells.push(at++);
            return cells;
        });

        // Every length in the line is a share of its type size (em), so the whole
        // line grows and shrinks as one -- see fitSpelled, which picks the size
        const line = $(face, `<div class="flashcards-spelled" style="display: flex; flex-wrap: wrap; justify-content: center; gap: 0.12em 0.45em; max-width: 100%; margin-top: 0.25em; flex: none; font-size: ${SLOT_MOST}px; line-height: 1;">
            ${groups.map(cells => `<span style="display: flex; gap: 0.1em;">${cells.map(k => `<span class="flashcards-slot" data-k="${k}" style="display: flex; align-items: flex-end; justify-content: center; width: 0.72em; height: 1.08em; border-bottom: 2px solid ${p.labelInk}; font-weight: 800; color: ${p.ink};"></span>`).join('')}</span>`).join('')}
        </div>`);

        // Answered before: the word as it was spelled, in the colour of the answer, and no pieces to press
        if (shown !== undefined) {
            const tone = shown === 1 ? p.know : p.flip;
            line.querySelectorAll('.flashcards-slot').forEach((slot, i) => {
                slot.textContent = want[i];
                slot.style.color = tone;
                if (shown === 1) slot.style.borderColor = p.know;
            });
            return;
        }

        const tray = $(ask, `<div class="flashcards-tray" style="display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; width: 100%;"></div>`);

        /*
         * A piece pressed goes into the slots after the last one in, and stays in the tray, down and faded -- not
         * gone and not see-through; pressed again, it comes out of the slots, the pieces after it close up, and it
         * is a piece to press again (the owner, 19 December 2026). No check on the way: the word is judged once the
         * slots are full, as the hexagons' is. Until that day the first wrong piece was the answer, and a slip of
         * the finger could not be put right.
         */
        let laid = [];

        const filled = () => laid.reduce((n, piece) => n + piece.letters.length, 0);
        const spelled = () => laid.reduce((out, piece) => out.concat(piece.letters), []);

        const showLaid = () => {
            const letters = spelled();
            line.querySelectorAll('.flashcards-slot').forEach((slot, i) => {
                slot.textContent = letters[i] !== undefined ? letters[i] : '';
            });
        };

        const fadedInk = mixHex(p.labelInk, p.labelPaper, 0.62);
        const fadedLine = mixHex(p.line, p.labelPaper, 0.6);

        const lay = (btn, on) => {
            if (on) btn.dataset.laid = '1';
            else delete btn.dataset.laid;
            btn.style.color = on ? fadedInk : p.labelInk;
            btn.style.borderColor = on ? fadedLine : p.line;
            btn.style.transform = on ? 'translateY(2px)' : '';
            btn.style.boxShadow = on ? `0 1px 0 ${fadedLine}` : lifted(p.brass);
        };

        // The word as the player spelled it, in the colour of the answer: right or wrong, never the right one
        // written in -- that is on the card's back (until 19 December 2026 a mistake showed it here)
        const judge = () => {
            const letters = spelled();
            const right = alike(letters.join(''), want.join(''));
            const tone = right ? p.know : p.flip;

            line.querySelectorAll('.flashcards-slot').forEach(slot => {
                slot.style.color = tone;
                slot.style.borderColor = tone;
            });

            settle(right, SEEN_RIGHT);
        };

        round.tray.forEach(piece => {
            const letters = speech.letters(piece);
            const btn = $(tray, `<button class="flashcards-piece" style="${labelStyle()} min-width: 38px; height: 38px; padding: 0 10px; border-radius: 10px; font-size: 17px; white-space: nowrap;">${escapeText(piece)}</button>`);

            press(btn, palette.brass);

            btn.addEventListener('click', () => {
                if (!asking || busy) return;
                if (state.isFlipped) flip();

                const at = laid.findIndex(one => one.btn === btn);

                if (at >= 0) {
                    laid.splice(at, 1);
                    lay(btn, false);
                    showLaid();
                    sfx.pop(0, 0.1, 0.06);
                    return;
                }

                // A piece longer than the slots left: it does not go in, and says so with a shake
                if (filled() + letters.length > total) {
                    if (MOTION) btn.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: 180, easing: 'ease-in-out' });
                    return;
                }

                laid.push({ btn, letters });
                lay(btn, true);
                showLaid();
                sfx.pop(0, 0.14, 0.09);

                if (filled() === total) judge();
            });
        });
    }

    /*
     * How big the hexagons are: as big as the room under the card allows, the
     * shape worked out at a radius of one and then made to fill it (the owner,
     * the same day; they were 17 whatever the shape, and small in a room that
     * had space for twice that). The room is the card's width across, and down
     * from the card to just above the lamp, which is a switch and must stay one
     * -- or to the cabinet's foot where there is no lamp. Never past HEX_R_MOST,
     * where a short word's two or three cells would be the size of the card,
     * nor under HEX_R_LEAST.
     */
    const HEX_R_MOST = 30;
    const HEX_R_LEAST = 14;
    const SQRT3 = Math.sqrt(3);

    // A cell's middle at a radius of one
    const unitAt = ({ r, c }) => [1 + 1.5 * c, SQRT3 * (r + 0.5 + (c % 2) / 2)];

    function hexRoom() {
        const overlay = overlayEl();
        const lamp = stageEl.querySelector('.flashcards-spare');
        const foot = lamp ? offsetIn(lamp).y - 6 : overlay.clientHeight - 10;

        return foot - 10 - cardH - ASK_GAP;
    }

    // A hexagon flat at top and bottom, its corners turned with a curve
    function hexPath([x, y], radius, round) {
        const corners = Array.from({ length: 6 }, (_, i) => [x + radius * Math.cos(i * Math.PI / 3), y + radius * Math.sin(i * Math.PI / 3)]);
        const toward = (from, to) => [from[0] + (to[0] - from[0]) * round / radius, from[1] + (to[1] - from[1]) * round / radius];
        const xy = (pt) => pt.map(v => +v.toFixed(2)).join(' ');

        return corners.map((corner, i) => {
            const before = toward(corner, corners[(i + 5) % 6]);
            const after = toward(corner, corners[(i + 1) % 6]);
            return `${i ? 'L' : 'M'}${xy(before)}Q${xy(corner)} ${xy(after)}`;
        }).join('') + 'Z';
    }

    function hexAsk(ask, item, round, face, shown) {
        const p = palette;
        const cells = round.cells;
        const length = speech.letters(item.word.original || '').filter(ch => IS_LETTER.test(ch)).length;
        const want = cells.slice(0, length).map(cell => cell.ch);

        // The shape at a radius of one, then the radius it is drawn at
        const units = cells.map(unitAt);
        const spanX = Math.max(...units.map(u => u[0])) - Math.min(...units.map(u => u[0])) + 2;
        const spanY = Math.max(...units.map(u => u[1])) - Math.min(...units.map(u => u[1])) + SQRT3;
        const HEX = Math.max(HEX_R_LEAST, Math.min(HEX_R_MOST, (CARD_W - 4) / spanX, (hexRoom() - 6) / spanY));

        const points = units.map(([x, y]) => [x * HEX, y * HEX]);
        const minX = Math.min(...points.map(pt => pt[0])) - HEX - 2;
        const maxX = Math.max(...points.map(pt => pt[0])) + HEX + 2;
        const minY = Math.min(...points.map(pt => pt[1])) - HEX * SQRT3 / 2 - 2;
        const maxY = Math.max(...points.map(pt => pt[1])) + HEX * SQRT3 / 2 + 4;
        const w = maxX - minX;
        const h = maxY - minY;

        // In three layers: the cells, the lines of the word traced through them (see drawLinks), the letters over both
        const tiles = cells.map((cell, k) => `<g class="flashcards-hex" data-k="${k}">
                <path d="${hexPath([points[k][0], points[k][1] + HEX * 0.09], HEX - 1.4, HEX * 0.18)}" fill="${p.brass}" />
                <path class="flashcards-hex-face" d="${hexPath(points[k], HEX - 1.4, HEX * 0.18)}" fill="${p.labelPaper}" stroke="${p.line}" stroke-width="1.3" />
            </g>`).join('');
        const letters = cells.map((cell, k) => `<text data-k="${k}" x="${points[k][0].toFixed(2)}" y="${points[k][1].toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-size="${(HEX * 0.88).toFixed(1)}" font-weight="800" fill="${p.labelInk}" style="pointer-events: none;">${escapeText(cell.ch)}</text>`).join('');

        // No text selection on a long press (mobile Safari selects the letters otherwise), nor the callout of one
        const svg = $(ask, `<svg class="flashcards-hexes" viewBox="${minX.toFixed(2)} ${minY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" style="display: block; touch-action: none; cursor: pointer; overflow: visible; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;">${tiles}<g class="flashcards-hex-links"></g>${letters}</svg>`);
        const links = svg.querySelector('.flashcards-hex-links');

        // The word as it is traced, on the card itself (as spell lays it out): one slot per letter of the word,
        // filled with the letters of the path in order
        // One group of slots per word, so the spaces of the phrase show between the groups (as in spell's line)
        let slotNo = 0;
        const groupsHtml = (item.word.original || '').split(/\s+/).filter(Boolean).map(part => {
            const n = [...part].filter(ch => IS_LETTER.test(ch)).length;
            const slots = [];
            for (let i = 0; i < n; i++) slots.push(slotNo++);
            return `<span style="display: flex; gap: 0.1em;">${slots.map(k => `<span class="flashcards-slot" data-k="${k}" style="display: flex; align-items: flex-end; justify-content: center; width: 0.72em; height: 1.08em; border-bottom: 2px solid ${p.labelInk}; font-weight: 800; color: ${p.ink};"></span>`).join('')}</span>`;
        }).join('');

        const line = $(face, `<div class="flashcards-spelled" style="display: flex; flex-wrap: wrap; justify-content: center; gap: 0.12em 0.45em; max-width: 100%; margin-top: 0.25em; flex: none; font-size: ${SLOT_MOST}px; line-height: 1;">${groupsHtml}</div>`);

        let path = [];
        let down = false;

        // The cell a press has just erased: the same press must not put it back, so the pointer has to leave it first
        let erased = null;

        // The letters typed so far fill the slots, in the order typed. No check while typing: the word is judged only
        // once every slot is full (see judge)
        const showPath = () => line.querySelectorAll('.flashcards-slot').forEach((slot, i) => {
            slot.textContent = path[i] !== undefined ? cells[path[i]].ch : '';
            slot.style.color = p.ink;
        });

        // The word judged once the slots are full: the path in the colour of the answer. A wrong one is not followed
        // by the right one -- that is on the card's back. Until 19 December 2026 a round button with a question mark
        // gave up and showed the word; the card's back does that now, and the round button is the arrow every way
        // has once answered (see settle)
        const judge = (right) => {
            cells.forEach((_, k) => paint(k, null));
            path.forEach(k => paint(k, right ? 'right' : 'wrong'));
            drawLinks(path, right ? p.know : p.flip);
            line.querySelectorAll('.flashcards-slot').forEach(slot => {
                slot.style.color = right ? p.know : p.flip;
            });

            settle(right, SEEN_RIGHT);
        };

        const paint = (k, tone) => {
            const face = svg.querySelector(`[data-k="${k}"] .flashcards-hex-face`);
            const text = svg.querySelector(`text[data-k="${k}"]`);
            face.setAttribute('fill', tone === 'right' ? p.know : tone === 'wrong' ? p.flip : tone === 'picked' ? p.brassLight : p.labelPaper);
            text.setAttribute('fill', tone === 'right' || tone === 'wrong' ? '#ffffff' : p.labelInk);
        };

        /*
         * The word's way through the shape, so that its direction can be followed: a line from the middle of each
         * cell to the next, over the cells and under the letters, in the colour of the cells it joins -- picked while
         * typing, right or wrong once judged. Drawn into its own layer between the two: the draft moved every letter
         * of the shape to the end of the drawing at every move of the finger, to keep them over the lines
         */
        const drawLinks = (order, colour) => {
            const width = (HEX * 0.42).toFixed(2);
            let art = '';
            for (let i = 0; i + 1 < order.length; i++) {
                const [x1, y1] = points[order[i]];
                const [x2, y2] = points[order[i + 1]];
                art += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" />`;
            }
            links.innerHTML = art;
        };

        // The typed cells and the lines between them, drawn as they are typed (in the picked colour)
        const repaint = () => {
            cells.forEach((_, k) => paint(k, path.includes(k) ? 'picked' : null));
            showPath();
            drawLinks(path, p.brassLight);
        };

        const cellAt = (e, reach) => {
            const box = svg.getBoundingClientRect();
            const x = minX + (e.clientX - box.left) * (w / box.width);
            const y = minY + (e.clientY - box.top) * (h / box.height);

            let best = -1;
            let bestD = reach;

            points.forEach(([px, py], k) => {
                const d = Math.hypot(px - x, py - y);
                if (d < bestD) { best = k; bestD = d; }
            });

            return best;
        };

        // A cell taken: a cell tapped again on the path cuts the word back to it; a new cell goes on the path only
        // next to the last one (any other tap is not a letter). Each letter fills its slot as it is typed, with no
        // check on the way; the slots full, the word is judged (see judge)
        const take = (k) => {
            if (k < 0) return;

            // A typed cell tapped again erases itself and the letters after it, so the letters go back in reverse order
            if (path.includes(k)) {
                erased = k;
                path = path.slice(0, path.indexOf(k));
                return repaint();
            }

            if (path.length >= length) return;
            if (path.length && !nextTo([cells[path[path.length - 1]].r, cells[path[path.length - 1]].c], [cells[k].r, cells[k].c])) return;

            path.push(k);
            repaint();
            sfx.pop(0, 0.12, 0.06);

            if (path.length === length) judge(alike(path.map(c => cells[c].ch).join(''), want.join('')));
        };

        // Answered before: the word and its way are shown in the colour of the answer, the strangers left plain, and
        // the shape takes no presses
        if (shown !== undefined) {
            const tone = shown === 1 ? p.know : p.flip;
            for (let k = 0; k < length; k++) paint(k, shown === 1 ? 'right' : 'wrong');
            drawLinks(Array.from({ length }, (_, k) => k), tone);
            line.querySelectorAll('.flashcards-slot').forEach((slot, i) => {
                slot.textContent = want[i];
                slot.style.color = tone;
            });
            svg.addEventListener('pointerdown', (e) => {
                if (!busy && cellAt(e, HEX) < 0) putBack();
            });
            return;
        }

        svg.addEventListener('pointerdown', (e) => {
            if (!asking || busy) return;

            // A press on the empty room about the cells puts the card back, as a press on the wash does
            if (cellAt(e, HEX) < 0) return putBack();
            if (state.isFlipped) flip();

            down = true;

            // Held on to, so a drag that leaves the shape still reports; a
            // pointer the browser has already let go of cannot be, and the
            // press must still count
            try {
                svg.setPointerCapture(e.pointerId);
            } catch (err) { /* see above */ }

            erased = null;
            take(cellAt(e, HEX));
        });

        svg.addEventListener('pointermove', (e) => {
            if (!down || !asking || busy) return;

            // Still on the cell just erased by this press: nothing goes back on. Any other cell, or the gap, releases it
            const k = cellAt(e, HEX * 0.7);
            if (k === erased) return;
            erased = null;
            if (k < 0 || k === path[path.length - 1]) return;

            // Dragged back onto the cell before: the last step undone
            if (k === path[path.length - 2]) {
                path.pop();
                return repaint();
            }

            if (!path.includes(k)) take(k);
        });

        const up = () => { down = false; };
        svg.addEventListener('pointerup', up);
        svg.addEventListener('pointercancel', up);
    }

    /*
     * The type on a card over its question, as big as the card has room for.
     *
     * The word starts at ASKED_WORD_MOST, larger than a turning card's 30 --
     * the owner, 15 December 2026: on the quiz's card and the hexagons' it
     * came out too small -- and comes down until the face holds it. With the
     * slots of a spelling or of the hexagons on the face too, both are fitted
     * together (the owner, 26 November 2026): the slots start at SLOT_MOST,
     * so a short word is spelled out large -- it was 22 at most, and small on
     * a card with room to spare -- and a long phrase comes down until every
     * word of it is on the card, where at a fixed size the last rows ran off
     * its foot. A step at a time off whichever of the two is the larger, so
     * neither shrinks alone while the other stays big.
     *
     * Measured in the layout's own pixels (offsets). The draft of December
     * 2026 measured the content in the screen's (rectangles) against the
     * card's height in the layout's: inside the app's zoom (see app.css) the
     * two differ, and at a phone's zoom every word was brought down further
     * than its card needed. And no word is broken to fit: while fitting, a
     * word longer than a row of the card is too big, as the height is the
     * other check -- the word is let break only if it is too long even at
     * the smallest size.
     */
    const ASKED_WORD_MOST = 40;

    /*
     * The room round what is on a card over its question (the owner, 19 December 2026: the hexagons' word and its
     * slots came up against the card's edges): 22 pixels at the sides and 16 at the head and foot of the face, and
     * nothing nearer than 20 to the foot or the head when the type is fitted. It was the turning card's padding,
     * 10 and 14, and the type fitted to 14 off the foot.
     */
    const ASKED_PAD = 'padding: 16px 22px;';
    const ASKED_EDGE = 20;
    const SLOT_MOST = 32;
    const SLOT_LEAST = 11;

    function fitAsked(face) {
        const word = face.querySelector('.flashcards-word-text');
        const line = face.querySelector('.flashcards-spelled');

        let wordSize = ASKED_WORD_MOST;
        let slotSize = SLOT_MOST;

        const apply = () => {
            word.style.fontSize = `${wordSize}px`;
            if (line) line.style.fontSize = `${slotSize}px`;
        };

        // ASKED_EDGE clear of the card's foot -- and, the face's lines being centred, of its head: the round button of
        // an answer stands half over the foot. The sides are kept by the face's own padding (ASKED_PAD)
        const foot = (el) => el.offsetTop + el.offsetHeight;
        const fits = () => Math.max(foot(word), line ? foot(line) : 0) <= face.clientHeight - ASKED_EDGE
            && word.scrollWidth <= word.clientWidth + 0.5
            && (!line || line.scrollWidth <= line.clientWidth + 0.5);

        const breaks = word.style.wordBreak;
        word.style.wordBreak = 'normal';

        apply();

        while (!fits()) {
            const canWord = wordSize > WORD_MIN;
            const canSlot = !!line && slotSize > SLOT_LEAST;
            if (!canWord && !canSlot) break;

            if (canSlot && (!canWord || slotSize >= wordSize)) slotSize -= 1;
            else wordSize -= 1;

            apply();
        }

        word.style.wordBreak = breaks;
    }

    /*
     * A card over its question, with the word asked on its face -- the
     * original over a quiz, the translation over the pieces and the hexagons
     * -- and under it what it is asked with. On its back what is asked for:
     * the translation under a quiz, the word under the rest (the owner, 19
     * December 2026: a press on any card turns it over and shows the right
     * answer). Until then it had one face and did not turn.
     */
    function layAsked(item, round, slot, ask, shown) {
        const p = palette;
        const original = round.mode === 'quiz';
        const text = original ? item.word.original : item.word.translation;
        const lang = original ? item.originalLang : item.translationLang;
        const answerText = original ? item.word.translation : item.word.original;
        const answerLang = original ? item.translationLang : item.originalLang;

        // Taller with the word to be spelled out on it as well: in spelling, and in the hexagons, whose slots the
        // draft of December 2026 laid on a card of the quiz's height, where both lines came out small
        cardH = round.mode === 'spell' || round.mode === 'hex' ? SPELL_CARD_H : ASKED_CARD_H;
        slot.style.height = `${cardH}px`;

        const card = $(slot, `<div class="flashcards-card" style="position: absolute; left: 0; top: 0; width: ${CARD_W}px; height: ${cardH}px; perspective: 1000px; transform: ${REST};">
            <div class="flashcards-flipper-inner" style="width: 100%; height: 100%; position: relative; transform-style: preserve-3d; transition: transform 0.45s cubic-bezier(0.4, 0, 0.2, 1); transform: ${state.isFlipped ? TURNED : UNTURNED};">
                <div class="card-face-front" data-press style="${faceStyle(original ? p.tablePaper : p.tablePaperBack, false)} ${ASKED_PAD}">
                    <div class="flashcards-word-text" style="${wordStyle()}">${speech.speakerHtml(text, lang, p.sayIcon, SAY_LEAD)}${text ? escapeText(text) : '—'}</div>
                </div>
                <div class="card-face-back" data-press style="${faceStyle(original ? p.tablePaperBack : p.tablePaper, true)} ${ASKED_PAD}">
                    <div class="flashcards-word-text" style="${wordStyle()}">${speech.speakerHtml(answerText, answerLang, p.sayIcon, SAY_LEAD)}${answerText ? escapeText(answerText) : '—'}</div>
                </div>
            </div>
        </div>`);

        const face = card.querySelector('.card-face-front');
        const back = card.querySelector('.card-face-back');

        // A speaker says its side in its side's language; anywhere else on the card turns it over (the round button
        // over its foot takes its own presses)
        card.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;

            const speaker = e.target.closest('.say-all');
            if (speaker) return back.contains(speaker) ? sayFrom(speaker, answerText, answerLang) : sayFrom(speaker, text, lang);

            flip();
        });

        // Answered before: the ask is only shown, as it was answered (the ask functions take `shown` for that)
        asking = shown === undefined;

        if (round.mode === 'quiz' || round.mode === 'quizFlipped') quizAsk(ask, item, round, shown);
        else if (round.mode === 'spell') spellAsk(ask, item, round, face, shown);
        else hexAsk(ask, item, round, face, shown);

        fitAsked(face);
        fitAsked(back);

        if (round.peeked && shown === undefined) peekedVerdict(card, false);

        tableH = cardH + ASK_GAP + ask.offsetHeight;

        return card;
    }

    // The card for the item, laid in the slot and wired: a press on a face
    // turns the card over, except on its speaker, which says the word in that
    // face's language. The block on the table is centred at once, as it lies
    // -- before the card flies out to it (see flyOut), which a block centred
    // a frame later moved out from under it -- and the header's dots follow
    // the card in view
    function layCard(item) {
        const overlay = ensureOverlay();
        const card = layOn(overlay, item);

        centerTable(overlay);
        syncHeader();

        return card;
    }

    function layOn(overlay, item) {
        const slot = overlay.querySelector('.flashcards-card-slot');
        const was = slot.querySelector('.flashcards-card');
        if (was) was.remove();

        upSide = state.isFlipped ? 'back' : 'front';
        turnNo += 1;

        const round = roundNow();
        const asked = round.mode !== 'card';

        // A card answered before -- back to with ‹ -- comes out with its answer on it, and cannot be answered again
        const done = state.answers[state.view];
        const shown = done ? done.result : undefined;

        overlay.querySelector('.flashcards-buttons-row').style.display = asked || done ? 'none' : 'flex';

        const ask = overlay.querySelector('.flashcards-ask');
        ask.style.display = asked ? 'flex' : 'none';
        ask.innerHTML = '';

        if (asked) {
            const askedCard = layAsked(item, round, slot, ask, shown);
            if (done) backToCurrentButton(askedCard, shown);
            return askedCard;
        }

        cardH = CARD_H;
        slot.style.height = `${cardH}px`;

        tableH = CARD_H + 13 + 46;

        const card = $(slot, cardHtml(item));

        [['.card-face-front', item.word.original, item.originalLang], ['.card-face-back', item.word.translation, item.translationLang]].forEach(([sel, text, lang]) => {
            card.querySelector(sel).addEventListener('click', (e) => {
                const speaker = e.target.closest('.say-all');
                if (speaker) return sayFrom(speaker, text, lang);

                flip();
            });
        });

        // Both faces, and both now: the back is turned away but it is laid out
        // all the same, and a size worked out only when it comes round would be
        // worked out in the middle of the turn.
        fitWord(card.querySelector('.card-face-front'));
        fitWord(card.querySelector('.card-face-back'));

        if (done) backToCurrentButton(card, shown);

        return card;
    }

    // Back to the card in hand, from an answered one: the round button of an answer, in its colour (see
    // backToCurrent, and goOnButton)
    function backToCurrentButton(card, shown) {
        roundButtons(card, 'flashcards-back-current', 'Back to the current card', shown === 1 ? palette.know : palette.flip, backToCurrent, false);
    }

    // From an answered card one step on, the way › takes it (step never goes past the card in hand)
    function backToCurrent() {
        if (busy || !held || !state.sessionPool || state.view >= state.currentIndex) return;
        step(1);
    }

    /*
     * The table's furniture in and out: the wash, the buttons or the question,
     * and at night the lamp's light over the table. `instant` for a table
     * that was up already and is only drawn again (the theme switched, the
     * voices came): faded in anew, the buttons went out and came back while
     * the lamp was switched (the owner).
     *
     * `keep` for a card flying back into its box with the next one to come
     * out after it: the wash and the light stay where they are, and only what
     * lay under the card goes (the owner's draft, December 2026) -- the table
     * no longer goes dark and light again between two cards, and at night
     * nothing the size of the stage is faded out and in under the flight.
     * The shelf stays under the wash meanwhile, its twinkling held. The last
     * card of a run, or one put back, flies home with the wash going, so that
     * the box it lands in is seen as it lands.
     */
    let lightKept = false;

    function showTable(on, instant, keep) {
        const overlay = overlayEl();
        if (!overlay) return;

        tableUp = on;
        holdTwinkle(on || keep);

        const kept = lightKept;
        lightKept = !on && !!keep;

        if (on) {
            placeTable(overlay);

            // The light over the table: drawn as the table comes up, or left as it is if it stayed between two cards
            if (isNight && !(kept && overlay.querySelector('.flashcards-beam'))) {
                beam(overlay);
                overlay.querySelectorAll('.flashcards-beam, .flashcards-shade').forEach(el => { el.style.opacity = '0'; });
            }
        }

        const fade = (el, to) => {
            if (!el) return;
            // The beam and its shade are light, and never take a press: they
            // lie over the wash and the lamp, and would swallow the presses
            // meant for them
            const light = el.classList.contains('flashcards-beam') || el.classList.contains('flashcards-shade');
            el.style.pointerEvents = to && !light ? '' : 'none';
            el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: to }], { duration: instant ? 0 : dur(220), easing: 'ease-out', fill: 'forwards' });
        };

        const STAYS = ['.flashcards-wash', '.flashcards-beam', '.flashcards-shade'];
        TABLE.forEach(sel => {
            if ((keep || kept) && STAYS.includes(sel)) return;
            fade(overlay.querySelector(sel), on ? 1 : 0);
        });

        // The cone over the shelf gives way to the one over the table, and comes back when the wash goes
        const shelfCone = stageEl.querySelector('.flashcards-shelf-cone');
        if (shelfCone && !keep && !kept) shelfCone.animate([{ opacity: getComputedStyle(shelfCone).opacity }, { opacity: on ? 0 : 1 }], { duration: instant ? 0 : dur(220), easing: 'ease-out', fill: 'forwards' });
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

    /*
     * Not known: the card counts its way down (the owner, 22 November 2026).
     * Off the table to the box it came out of, then box by box back towards
     * the one it goes to, touching each on the way -- a tick, a step lower
     * each time, and the box nods under it -- and into the last. Three boxes
     * for a mistake, the penalty in srs.js; fewer near box 1, which nothing
     * goes below. One animation for the
     * whole way, its hops written out as keyframes, so that it is the
     * browser's to run like any other flight; the ticks are timed alongside
     * it, and dropped if the shelf is drawn again meanwhile.
     */
    function countDown(card, from, dest) {
        const token = drawn;
        const at = offsetIn(card.parentNode);
        const s = layoutOf().w * 0.62 / CARD_W;
        const round = (v) => Math.round(v * 10) / 10;

        // Over a box, the card's lower edge on its opening
        const over = (n) => {
            const m = mouthOf(boxEl(n));
            return { x: m.x - (at.x + CARD_W / 2), y: m.y - (at.y + CARD_H / 2) - CARD_H * s / 2 };
        };
        const pose = (x, y, scale, deg, opacity, offset, easing) => ({
            transform: `translate(${round(x)}px, ${round(y)}px) scale(${round(scale * 1000) / 1000}) rotate(${round(deg)}deg)`,
            opacity, offset, ...(easing ? { easing } : {})
        });

        const LEG = 420;
        const HOP = 250;
        const PEAK = 20;
        const SAMPLES = 6;
        const hops = from - dest;
        const total = LEG + hops * HOP;

        const start = over(from);
        const frames = [
            { transform: REST, opacity: 1, offset: 0, easing: 'ease-in-out' },
            pose(start.x, start.y - 6, s * 1.08, 5, 1, LEG / total)
        ];

        let a = start;
        for (let k = 1; k <= hops; k++) {
            const last = k === hops;
            const b = over(from - k);
            // The last hop goes on down into the box, fading as it goes in,
            // as every flight home does (flyIn)
            const end = last ? { x: b.x, y: b.y + CARD_H * s / 2 + 8 } : b;

            for (let i = 1; i <= SAMPLES; i++) {
                const t = i / SAMPLES;
                const along = t * t * (3 - 2 * t);
                const x = a.x + (end.x - a.x) * along;
                const y = a.y + (end.y - a.y) * t - PEAK * 4 * t * (1 - t);
                const fade = last && t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1;
                frames.push(pose(x, y, last ? s * (1.08 - 0.08 * t) : s * 1.08, 5 - 7 * Math.sin(Math.PI * t), fade, (LEG + (k - 1 + t) * HOP) / total));
            }

            a = b;

            // A touch on each box on the way; the landing has its own sound
            // and nod (putAway)
            if (!last) setTimeout(() => {
                if (token !== drawn) return;
                bump(boxEl(from - k));
                const f = 1046 * Math.pow(2, -2 * (k - 1) / 12);
                sfx.note(0, f, f * 0.84, 0.08, 0.07, 'triangle');
            }, LEG + k * HOP);
        }

        return card.animate(frames, { duration: total, easing: 'linear', fill: 'forwards' });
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

    // A card landing in a box: the box gives under it a little and comes back. Down and up, not squashed as it was
    // until 19 December 2026 -- see hopBox
    function bump(box) {
        if (!box) return;
        box.animate([
            { transform: 'translateY(0)' },
            { transform: 'translateY(2.2px)', offset: 0.3 },
            { transform: 'translateY(-0.8px)', offset: 0.65 },
            { transform: 'translateY(0)' }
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
     * Choosing a box deals a run: its ready cards, shuffled, nine at most,
     * one after the other until none is left -- which is the goal the owner
     * set, every card out of one box and into another. A new run on the same page after the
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
        // answer when nothing is due, shuffled as it shuffles. Nine of them
        // at most (RUN_MOST)
        const pool = (due.length ? due : store.duePool(setId, true).filter(item => boxOf(stageOf(item.word)) === n)).slice(0, RUN_MOST);

        if (closed) {
            page.reopen();
            closed = false;
        }

        state.sessionPool = pool;
        state.currentIndex = 0;
        state.view = 0;
        state.answers = [];
        state.rounds = [];
        state.isFlipped = false;

        // When this run was dealt its words, which is what every answer in it
        // will be stamped with -- see store.recordRepetition. Kept in the
        // saved state so that closing the popup mid-run does not start a
        // second one in the records.
        state.sessionAt = Date.now();

        page.save();
        takeOut();
    }

    // The card in view up out of its box and onto the table
    function takeOut() {
        busy = true;
        const token = drawn;

        held = state.sessionPool[state.view];
        openNumber = boxOf(stageOf(held.word));
        refreshBoxes();

        if (!state.rounds[state.view]) {
            state.rounds[state.view] = roundFor(held);
            page.save();
        }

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
     * The card turned over and back, by hand rather than by a redraw: the
     * turn is half a second of animation, and rebuilding the card mid-turn
     * would start it again from wherever it had got to.
     *
     * Every card turns, and its back shows the right answer (the owner, 19
     * December 2026). The card with the two buttons answers nothing by it;
     * a card asked another way, turned before it is answered, has had its
     * answer looked at, and the word is counted wrong whatever is answered
     * after (`peeked`, kept with the run; see settle): its verdict given at
     * once, as a wrong answer's is -- the dot red, the mistake's tone a moment
     * after the turn's own sound, then the word -- and the red arrow up, which
     * goes on with nothing answered. It may still be answered: see settle.
     * Turned back, it is answered as before; and a press on what it is asked
     * with turns it back by itself.
     */
    function flip() {
        if (busy || !held) return;

        const round = roundNow();
        sfx.whoosh();
        state.isFlipped = !state.isFlipped;

        const card = cardEl();
        const inner = card && card.querySelector('.flashcards-flipper-inner');
        if (inner) inner.style.transform = state.isFlipped ? TURNED : UNTURNED;

        // The round buttons change sides about the card standing edge on: the leaving one gone early, the coming one
        // up late (see showSideButtons)
        const turn = ++turnNo;
        const side = state.isFlipped ? 'back' : 'front';
        const change = (to) => {
            if (turn !== turnNo || !card || !card.isConnected) return;
            upSide = to;
            showSideButtons(card);
        };
        setTimeout(() => change(null), TURN_HIDE);
        setTimeout(() => change(side), TURN_SHOW);

        if (round.mode !== 'card' && asking && state.isFlipped && !round.peeked) {
            round.peeked = true;
            peekedVerdict(card);
        }

        // Turned back to its face after a peek: the red arrow comes up on the face as well, as it turns up
        const face = card && card.querySelector('.card-face-front');
        if (round.peeked && !state.isFlipped && face && !face.querySelector('.flashcards-go-on') && !state.answers[state.view]) {
            peekArrow(card, '.card-face-front', false);
        }

        page.save();
    }

    /*
     * Know (1) or don't know (0) written, its verdict heard (see verdict):
     * said outright with the buttons (answerOutright), or given by the way
     * the card was asked (settle).
     *
     * A card is answered once: one gone back to with ‹ comes out with its
     * answer shown (layCard) and is not answered again, so the history of the
     * word is never rewritten here.
     *
     * The card then goes to the box of the stage it is on now,
     * which srs.js decides: up one for a right answer on time, nowhere for a
     * right answer ahead of the timer, and down by the penalty for a wrong one
     * (three stages, never below box 1). The game draws where it goes and has
     * no say in it. Then the next card of the run comes out.
     */
    function answer(result) {
        if (busy || !held) return;

        const item = held;
        const i = state.view;
        // Answered once, the answer stands: a card back to with ‹ is only looked at (see layCard)
        if (state.answers[i]) return;

        // Its verdict was heard before it came here (see verdict)
        pendingAnswer = null;

        const entry = store.recordRepetition(item, result, 'flashcards', { at: state.sessionAt, size: state.sessionPool.length });
        state.answers[i] = { result, at: entry.timestamp };
        syncHeader();

        if (i === state.currentIndex) state.currentIndex += 1;
        state.view = i + 1;
        state.isFlipped = false;

        const last = state.view >= state.sessionPool.length;

        // Closed before the flight rather than after it: the popup may be shut
        // while the card is in the air, and the run is over either way
        if (last) closeRun('done');
        else page.save();

        store.save();

        putAway(item, last ? 'done' : 'next', result === 0);
    }

    /*
     * ‹ and › (the owner's call, 20 November 2026; in the header since the
     * draft of December 2026): back to the card answered before this one, to
     * look at it again with its answer, and on again towards the first card
     * not yet answered -- never past it. The card on the table goes back into
     * its box and the other comes out of its own. Until then a card gone back
     * to could be answered the other way, its first answer taken out of the
     * word's history.
     */
    function canStep(by) {
        const to = state.view + by;
        if (!state.sessionPool || to < 0 || to > state.currentIndex) return false;
        return to === state.currentIndex || !!state.answers[to];
    }

    // A verdict given and not yet written: going to another card would lose it
    const unwritten = () => !!pendingAnswer && pendingAnswer.i === state.view && !state.answers[state.view];

    function step(by) {
        if (busy || !held || !canStep(by) || unwritten()) return;

        const item = held;
        sfx.whoosh();

        state.view += by;
        state.isFlipped = false;
        page.save();

        putAway(item, 'next');
    }

    // The card back into the box it is in now, and the run left -- see
    // overlayHtml
    function putBack() {
        if (busy || !held) return;

        const item = held;
        sfx.whoosh();

        // A verdict given and not yet written, or the answer looked at on the back before it was given: written as
        // the card goes, so that leaving does not take it back. Until 19 December 2026 a press anywhere after a
        // mistake went on, and the wash never put back a card with a verdict on it
        if (state.sessionPool && !state.answers[state.view] && (unwritten() || roundNow().peeked)) {
            store.recordRepetition(item, unwritten() ? pendingAnswer.result : 0, 'flashcards', { at: state.sessionAt, size: state.sessionPool.length });
            pendingAnswer = null;
        }

        closeRun('shelf');
        putAway(item, 'shelf');
    }

    function closeRun(why) {
        state.sessionPool = null;
        state.currentIndex = 0;
        state.view = 0;
        state.answers = [];
        state.rounds = [];
        state.isFlipped = false;
        state.sessionAt = null;

        closed = true;
        store.save();
        syncHeader();

        // `why` for the analytics: `done`, every card of the run answered;
        // `shelf`, put back half way; `set`, left for another set -- see
        // ANALYTICS.md
        return page.endSession(why);
    }

    // The card flies to the box of its stage, and what follows the landing:
    // the next card out, or the end of the run. `missed` for a card just
    // answered don't know, which counts its way down (countDown)
    function putAway(item, then, missed) {
        busy = true;
        const token = drawn;
        const from = openNumber;
        const dest = boxOf(stageOf(item.word));

        // The wash and the light stay while the card flies, if another comes out after it (see showTable)
        showTable(false, false, then === 'next');

        const box = boxEl(dest);
        const card = cardEl();
        const flight = missed && dest < from && MOTION ? countDown(card, from, dest) : flyIn(card, box);

        settled(flight).then(() => {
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

            // The run put away: its box's tab goes in if nothing is left in it, and a box that came to have cards
            // ready while it was out puts its tab out
            placeTabs();

            // A box played out: every card that was ready in it has gone
            if (then === 'done') {
                setTimeout(() => {
                    if (token !== drawn) return;
                    bump(boxEl(from));
                    sfx.caught();
                }, dur(260));
            }
        });
    }

    /*
     * ---- The screen ----
     */
    function render() {
        closeSetMenu();
        container.innerHTML = '';
        twinkling = [];
        tableUp = false;
        lightKept = false;

        // A verdict not yet written belongs to the card as it was laid; laid again, it is asked again (see settle)
        pendingAnswer = null;

        // Whatever was in the air belongs to the screen that is gone
        drawn += 1;
        busy = false;
        clearInterval(refreshTimer);

        // A run whose last card was answered and whose flight was cut short:
        // over, as answer() had already said
        if (state.sessionPool && state.currentIndex >= state.sessionPool.length) closeRun('done');

        // The card in view is the first not yet answered, or one answered
        // before it that the run still knows the answer of
        if (state.sessionPool && !(state.view <= state.currentIndex && (state.view === state.currentIndex || state.answers[state.view]))) state.view = state.currentIndex;

        held = state.sessionPool ? state.sessionPool[state.view] : null;
        openNumber = held ? boxOf(stageOf(held.word)) : null;

        const p = palette;

        const header = $(container, `<div class="flashcards-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6.8px;">
            <div class="flashcards-header-info" style="display: flex; flex: 1; align-items: center; gap: 6.8px;">
                <a class="back-btn" href="index.html" aria-label="Back" style="display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; width: 29px; height: 29px; flex: none; background: transparent; border: 1px solid ${p.chromeBorder}; border-radius: 10.2px; color: ${p.backBtn}; cursor: pointer; padding: 0; text-decoration: none;"><svg viewBox="0 0 24 24" width="18.8" height="18.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H5" /><path d="M11 6l-6 6 6 6" /></svg></a>
            </div>
            <button class="flashcards-title" aria-haspopup="listbox" aria-expanded="false"></button>
        </div>`);

        header.style.position = 'relative';

        // With a run open the title holds the run, and the list of sets stays shut: picking another set there ends
        // the run, and the draft opened it on a press between two dots
        header.querySelector('.flashcards-title').addEventListener('click', () => {
            if (!state.sessionPool) toggleSetMenu(header);
        });
        syncHeader();

        header.querySelector('.back-btn').addEventListener('click', (e) => {
            e.preventDefault();

            // Whatever is being said belongs to this screen and goes with it.
            speech.hush();
            page.home();
        });

        page.settingsButton(header, p.backBtn, p.chromeBorder, settingsLines());

        stageEl = $(container, `<div class="flashcards-stage" style="position: relative;">${cabinetHtml()}</div>`);
        drawNight();

        stageEl.addEventListener('pointerdown', (e) => {
            if (!e.target.closest('.flashcards-lamp') || busy) return;

            lampMoved = false;
            lampDrag = { y: e.clientY, t: lampFoldNow(), moved: false };
        });

        stageEl.addEventListener('click', (e) => {
            if (e.target.closest('.flashcards-lamp')) {
                // The swipe that folded the lamp is not a press on it
                if (lampMoved) {
                    lampMoved = false;
                    return;
                }
                return switchLamp();
            }

            const box = e.target.closest('.flashcards-box');
            if (!box || e.target.closest('.flashcards-overlay')) return;

            // Not left holding the focus, whose ring would stay round it
            box.blur();
            openBox(+box.dataset.box);
        });

        if (held) {
            layCard(held);
            showTable(true, true);
        }

        tabCounts = null;
        tabsOut();

        idleHops(drawn);

        // ← and → the two answers, ↑ ↓ and space turning the card: clicked
        // rather than called, so that a key is counted as the press it stands
        // for -- the turn as a press on the face in front
        bindKeys((code) => {
            // The keys are the card's own: the other ways of asking are
            // answered on the table, and a key there would answer for them --
            // but for →, which is the round button's arrow once there is one
            if (busy || !held) return;

            if (roundNow().mode !== 'card') {
                const next = stageEl.querySelector('.flashcards-go-on');
                if (code === 'ArrowRight' && next) next.click();
                return;
            }

            const target = code === 'ArrowLeft' ? '#btn-dunno'
                : code === 'ArrowRight' ? '#btn-know'
                    : (state.isFlipped ? '.card-face-back' : '.card-face-front');

            const el = stageEl.querySelector(target);
            if (el) el.click();
        });

        // The figures again every so often: a card's timer runs out while the
        // shelf is being looked at, and the box it is in becomes ready. Not
        // under the settings panel, which nobody looks past: once it goes
        refreshTimer = setInterval(() => { if (!busy && !covered) refreshBoxes(); }, 20000);

        // Drawn before the voices were known, which means the speaker beside
        // the word was drawn on trust. One redraw when the list lands settles
        // it -- unless a card is in the air, which the next card drawn settles.
        speech.onVoices(voicesKnown);

        page.save();
    }

    /*
     * The list of sets under the title, to play another without going back to
     * the catalog (the owner's call, 20 November 2026): every set by its name,
     * with how many of its words are ready out of how many, the one being
     * played ticked. Choosing another opens Flashcards on it -- a new page, as
     * from the catalog, with the active session the catalog would have
     * written; a run in the middle of being played is ended first (`set`).
     */
    const CHEVRON = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: inline-block; margin-left: 5px; vertical-align: -1px;"><path d="M6 9l6 6 6-6" /></svg>`;

    let setMenu = null;

    function closeSetMenu() {
        if (!setMenu) return;
        setMenu.menu.remove();
        document.removeEventListener('pointerdown', setMenu.away, true);
        document.removeEventListener('keydown', setMenu.key, true);
        const btn = container.querySelector('.flashcards-title');
        if (btn) btn.setAttribute('aria-expanded', 'false');
        setMenu = null;
    }

    function toggleSetMenu(header) {
        if (setMenu) return closeSetMenu();

        const p = palette;
        const btn = header.querySelector('.flashcards-title');

        const rows = store.sets().map(set => {
            const total = (set.words || []).length;
            const ready = store.duePool(set.id, false).length;
            const here = set.id === state.selectedSetId;
            const tick = here ? `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="${p.ready}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none;"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>` : '<span style="width: 13px; flex: none;"></span>';

            return `<button class="flashcards-set-option" role="option" aria-selected="${here}" data-set-id="${escapeText(set.id)}" style="display: flex; align-items: center; gap: 7px; width: 100%; padding: 7px 9px; box-sizing: border-box; border: none; border-radius: 7px; background: ${here ? p.labelPaper : 'transparent'}; color: ${p.labelInk}; font-family: inherit; font-size: 12.3px; font-weight: ${here ? 800 : 700}; text-align: left; cursor: pointer;">
                ${tick}
                <span style="flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeText(set.title || 'Untitled')}</span>
                <span style="flex: none; padding: 1.5px 6px; border-radius: 99px; border: 1px solid ${p.line}; background: ${ready ? p.ready : p.pill}; color: ${ready ? p.readyInk : p.pillInk}; font-size: 10.4px; font-weight: 700; font-variant-numeric: tabular-nums;">${ready}<span style="opacity: 0.75;">/${total}</span></span>
            </button>`;
        }).join('');

        const menu = $(header, `<div class="flashcards-set-menu" role="listbox" style="position: absolute; left: 50%; top: 34px; z-index: 50; width: 240px; max-height: 300px; overflow-y: auto; transform: translateX(-50%); padding: 5px; box-sizing: border-box; border-radius: 10px; border: 1.3px solid ${p.line}; background: ${p.menuBg}; box-shadow: 0 10px 22px rgba(30, 18, 8, 0.35);">${rows}</div>`);

        if (MOTION) menu.animate([{ opacity: 0, transform: 'translateX(-50%) translateY(-6px)' }, { opacity: 1, transform: 'translateX(-50%) translateY(0)' }], { duration: 160, easing: 'ease-out' });

        menu.addEventListener('click', (e) => {
            const option = e.target.closest('.flashcards-set-option');
            if (option) switchSet(option.dataset.setId);
        });

        // Away by a press anywhere else, or by Escape
        const away = (e) => { if (!menu.contains(e.target) && !btn.contains(e.target)) closeSetMenu(); };
        const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeSetMenu(); } };
        document.addEventListener('pointerdown', away, true);
        document.addEventListener('keydown', key, true);

        btn.setAttribute('aria-expanded', 'true');
        setMenu = { menu, away, key };
    }

    async function switchSet(id) {
        closeSetMenu();
        if (!id || id === state.selectedSetId) return;

        speech.hush();
        if (state.sessionPool) await closeRun('set');

        await storage.set('active_session', { game: 'flashcards', setId: id, startedAt: Date.now() });

        await nav.game({ id: 'flashcards' }, id, false);
    }

    function voicesKnown() {
        if (!busy) render();
    }

    flashcards.render = render;

    flashcards.setTheme = (isDark) => {
        const t = tokens.of(isDark);

        isNight = isDark;

        /*
         * Wood, cardboard and paper in the soft, warm colours of the owner's
         * pictures -- a painted storybook rather than a photograph: nothing
         * saturated, and drawn round in one dark brown ink (`line`) -- all but
         * the boxes, see boxTone -- with the shading that gives it depth -- the shadow under
         * each shelf, at the wall's two ends, inside the boxes and behind
         * them (`drop`).
         *
         * The dark theme is the same room at night (see the night above): the
         * same things in shadow, cooler and a good deal darker, for the lamp
         * and the fairy lights to light. The card on the table is lit by the
         * lamp, so it stays warm paper (`tablePaper`) with a glow round it.
         * Only the way out and the gear are the app's, in its own chrome --
         * they are the page's furniture, not the cabinet's.
         */
        const light = {
            line: '#54402f',
            frame: '#93735a', frameLow: '#7f604a', cabinetShadow: '0 8px 16px rgba(45, 28, 14, 0.3)',
            wall: '#6f5e4f', rowShade: 'rgba(40, 22, 10, 0.6)', sideShade: 'rgba(40, 22, 10, 0.45)',
            sideLit: '#6b5546', sideNear: '#614c3e', sideFar: '#4e3d32', sideEdge: 'rgba(30, 18, 10, 0.45)',
            depthShade: 'rgba(40, 22, 10, 0.5)',
            wallDepth: 'inset 0 7px 14px rgba(30, 16, 6, 0.5), inset 0 -4px 8px rgba(30, 16, 6, 0.25)',
            plankBack: '#463c35', plankTop: '#6f6258', plankFront: '#685c53', plankFrontLow: '#564b43', plankShade: 'rgba(45, 28, 14, 0.4)',
            kraft: '#d0ae86', kraftMid: '#c4a179', kraftLow: '#b4916b', kraftLight: '#e2c9a6', rim: '#d6bb98', edgeShade: 'rgba(70, 42, 18, 0.16)',
            inside: '#8c6d52', insideLow: '#5f4733', rimShade: 'rgba(45, 28, 14, 0.4)', frontCast: 'rgba(45, 28, 14, 0.28)',
            boxShadow: 'rgba(45, 28, 14, 0.36)', drop: '4px 3px 5px rgba(45, 28, 14, 0.42)', wallCast: 'rgba(30, 18, 10, 0.45)',
            cardShade: '#9c8164', cardCast: 'rgba(50, 30, 14, 0.2)', cardLine: '#7d634d',
            tablePaper: '#fcf6e4', tablePaperBack: '#f5ecd6', boxPaper: '#e9dcc0', cardHalo: '0 10px 22px rgba(45, 28, 14, 0.36), 0 2px 4px rgba(45, 28, 14, 0.2)',
            brass: '#caa57f', brassLight: '#dcbc96', labelPaper: '#f9f0dd', labelInk: '#4a3628', stampInk: '#5a4331',
            pill: '#6f5644', pillInk: '#fbf3e3', ready: '#7d9e77', readyInk: '#ffffff',
            tag: ['#f8edd4', '#ead9b6'], tagInk: '#5a4331',
            flip: '#dc9470', flipEdge: '#ae6c4d', know: '#90bd99', knowEdge: '#679773',
            wash: 'rgba(72, 50, 30, 0.42)',
            upRay: '#a8d4a2', downRay: '#eda083',
            lampArm: '#c09a6b', lampBase: '#5d4636', lampHead: '#8fb2a5', bulbOff: '#d8d2c2', menuBg: '#f3e8d2'
        };

        const dark = {
            ...light,
            line: '#241a13',
            frame: '#3a2e26', frameLow: '#2e241e', cabinetShadow: '0 0 30px rgba(255, 160, 80, 0.1), 0 8px 18px rgba(0, 0, 0, 0.55)',
            wall: '#30261f', rowShade: 'rgba(0, 0, 0, 0.72)', sideShade: 'rgba(0, 0, 0, 0.6)',
            sideLit: '#30271f', sideNear: '#2a221c', sideFar: '#1f1915', sideEdge: 'rgba(0, 0, 0, 0.5)',
            depthShade: 'rgba(0, 0, 0, 0.55)',
            wallDepth: 'inset 0 7px 14px rgba(0, 0, 0, 0.65), inset 0 -4px 8px rgba(0, 0, 0, 0.35)',
            plankBack: '#1d1915', plankTop: '#3d352f', plankFront: '#36302a', plankFrontLow: '#2a2520', plankShade: 'rgba(0, 0, 0, 0.6)',
            kraft: '#7c6650', kraftMid: '#705b47', kraftLow: '#5f4d3c', kraftLight: '#8e775e', rim: '#86705a', edgeShade: 'rgba(0, 0, 0, 0.32)',
            inside: '#463a2f', insideLow: '#251d17', rimShade: 'rgba(0, 0, 0, 0.55)', frontCast: 'rgba(0, 0, 0, 0.45)',
            boxShadow: 'rgba(0, 0, 0, 0.5)', drop: '3px 2px 3px rgba(0, 0, 0, 0.5)', wallCast: 'rgba(0, 0, 0, 0.5)',
            cardShade: '#3e3229', cardCast: 'rgba(0, 0, 0, 0.32)', cardLine: '#3a2d22',
            tablePaper: '#e6d7b8', tablePaperBack: '#ddcca9', boxPaper: '#e6d7b8', cardHalo: '0 0 26px rgba(255, 196, 120, 0.22), 0 10px 22px rgba(0, 0, 0, 0.5)',
            brass: '#957a5b', brassLight: '#a88c6b', labelPaper: '#d6c7a6', labelInk: '#2a1f16', stampInk: '#d8c6a2',
            pill: '#2e241d', pillInk: '#e8dbc2', ready: '#5d8357',
            tag: ['#a99879', '#968566'], tagInk: '#251a11',
            flip: '#c98466', flipEdge: '#94573f', know: '#7ea888', knowEdge: '#557a5e',
            wash: 'rgba(6, 8, 18, 0.55)',
            menuBg: '#e3d6ba'
        };

        palette = {
            ...(isDark ? dark : light),

            // The way out and the gear stand on the page, like dict's header
            // buttons, and are outlined the same way -- see tokens.chrome.
            // At night this game's ground is the app's, and so are they; by
            // day it is its own blue (flashcards.html), where the app's warm
            // outline and icon were faint and out of tune: the outline about
            // 1.8 against the ground, as tokens.chrome is against the app's,
            // the icon over 4
            chromeBorder: isDark ? t.chrome : '#5e7989',
            backBtn: isDark ? t.muted : '#24404f',

            // Ink on cream paper whichever the theme: the card is paper in both
            ink: '#3a2a1c',

            // The speaker beside the word is an offer rather than the thing to
            // press, so it sits quiet until it answers -- a faded brown on the
            // paper, which is light in both themes.
            sayIcon: '#a08868'
        };
    };

    // Under the settings panel's wash, or out from under it (see page.settingsButton): the twinkling held there, the
    // hops not hopping (idleHops), and the figures brought up to date as it goes
    flashcards.covered = (on) => {
        covered = on;
        holdTwinkle(tableUp || lightKept);
        if (!on && !busy) refreshBoxes();
    };

    flashcards.start = (setId, allowEarly) => {
        state.selectedSetId = setId;
        state.allowEarly = allowEarly;
    };

    flashcards.getState = () => ({
        selectedSetId: state.selectedSetId,
        currentIndex: state.currentIndex,
        view: state.view,
        answers: state.answers,

        // The way each card of the run is asked, and what it is asked with --
        // see roundFor. Kept with the run, so a card comes back the same.
        rounds: state.rounds,

        isFlipped: state.isFlipped,
        sessionPool: state.sessionPool,

        // Goes with the pool it belongs to. Left out, a run that was interrupted
        // came back nameless, and the answers after the break were recorded
        // without saying which run they were part of.
        sessionAt: state.sessionAt,

        allowEarly: state.allowEarly
    });

    flashcards.setState = (snap) => {
        if (!snap) return;
        state = { ...getEmptyState(), ...snap };
    };
}

bootGame('flashcards', flashcards);

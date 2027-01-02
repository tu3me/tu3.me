/**
 * "Snake" game. The snake collects the letters of the word in order; a wrong
 * letter or a self-collision costs a heart. The round state is persisted on
 * every step, so closing the popup mid-game loses at most the last move.
 *
 * The board is an SVG, kept from frame to frame: a frame writes only what has
 * changed since the one before -- see put in view. It was a canvas first, and for a while both renderers were kept side by side to be measured
 * against each other: canvas carries a complex scene more cheaply, but it pays
 * for resolution and SVG does not — and resolution is the thing a phone screen
 * has a great deal of. The canvas twin has been removed; what it measured is
 * in docs/FINDINGS.md.
 *
 * Four sub-modules are private to this game and follow the same init-once
 * shape as the top-level ones:
 *
 *     view    everything that draws — DOM, SVG, d-pad. Decides nothing.
 *     clock   pacing: the tick, acceleration, and every timer the game owns.
 *     board   the rules and the field. Touches no DOM and no storage.
 *     input   keyboard and d-pad presses turned into direction intents.
 *
 * What is left in snake() is the session: which word is current, what a step
 * means for the player's progress, and when the session is over.
 */
function snake(container) {
    // How many words this game takes per session — its own decision
    const POOL_LIMIT = 10;

    /*
     * What hearing the line takes off the round.
     *
     * The speaker reads the whole line out from the first frame — see
     * view.gathered — and that used to be free: the board is a row of letters
     * in no order, and what turns it into a word is knowing which word it is.
     * Except that the sound says which word it is. Told that, the hunt stops
     * being "what is this" and becomes "find the letters of a word you have
     * just been given", and those are not the same round.
     *
     * So it has a price: a tenth. Any price at all misses the only number that
     * counts as knowing the word -- srs.js reads a 1 and nothing else as
     * success, so 0.9 is a word that comes round again -- and a tenth also
     * shows in every figure made of the results rather than only in that one.
     * It was a hundredth until 21 October 2026, the smallest price there is;
     * the answers recorded before keep the 0.99 they were given.
     */
    const HEARD_COST = 0.1;

    /*
     * The star beside the dots: a run of right answers, kept in the session
     * while it is played, and in the set's achievements if it is full when the
     * session ends -- see settle.
     *
     * Counted in steps. Nought is no star at all; the first right answer
     * puts up its outline, and every one after that fills another
     * STAR_FILL_STEP of it with gold from the bottom up -- five of them to
     * fill it. Right answers past a full star change nothing. A wrong one
     * takes it back to the outline, and a crash does nothing to it: the star
     * is for knowing the words, and a crash is steering. The owner's rules
     * since 27 October 2026; before that it filled by 15% in seven, a wrong
     * answer took it to nought and a crash one step back.
     */
    const STAR_FILL_STEP = 0.2;
    const STAR_TOP = 1 + Math.ceil(1 / STAR_FILL_STEP);

    /*
     * The goblet: filled by the red hearts the snake carries when the session
     * ends, a ninth of it each, so that nine fill it -- a whole session of
     * ten words without losing one, a heart coming after every word but the
     * last -- and past nine they heap it over the brim. The black ones count
     * for nothing. The owner's rule since 3 November 2026, with "Grow more"
     * (see growMore in render): a snake that goes on into more words goes on
     * carrying its hearts. Ten for most of that day.
     *
     * Until then it was a session without a crash: every heart dealt still
     * red, each a share of the goblet -- of the hearts dealt, and never more
     * than 12 per cent, so nine at the least to fill it (the owner's call, 28
     * October 2026) -- and a black heart took it up in smoke.
     */
    const GOBLET_HEARTS = 9;

    /*
     * A swell and a settle: out to `peak`, back past where it started by a
     * fifth of the way, and home. The shape the sound switch used to answer a
     * swallowed tap with (mute-pulse, gone on 5 October 2026), and at 1.3 it
     * is that pulse exactly. Here it is the answered dot setting off its wave
     * and a prize arriving in the banner.
     */
    const beckon = (peak) => [
        { scale: 1 },
        { scale: peak, offset: 0.3 },
        { scale: 1 - (peak - 1) / 5, offset: 0.65 },
        { scale: 1 }
    ];
    const BECKON_MS = 420;

    // The playing field: board reasons about it, view draws it
    const GRID_COUNT = 12;

    /*
     * How many pieces each word of a line is laid out on the board in, by the
     * line's stage (see srs.js): the stage, but one at the least, and never
     * more than the word has letters. So a line lies a word to a piece at the
     * first two stages, and from the second each word comes apart a piece
     * further with every stage, until it is single letters scattered at
     * random, the board as it always was. The letters of a piece lie side by
     * side, each next to the one eaten before it, and the pieces lie wherever
     * chance puts them.
     *
     * The owner's formula, 29 October 2026, and the fourth that day: the
     * first counted the pieces of the whole line, stage² + stage + 3, and a
     * phrase of more words than that ran several words to a piece; the second
     * gave a word round(stage + letters^0.4 + 0.3 / words), the third
     * stage + 1. Until then every stage scattered the letters one by one.
     * Wordcraft cuts a word into stage + 1 tiles, but never fewer than two.
     */
    const piecesFor = (stage, letters) => Math.min(letters, Math.max(stage, 1));

    /*
     * The stage past which a word's letters have strangers among them on the
     * board, as many as the stage -- the owner's call, 2 November 2026: a word
     * that well known is a word that can be made harder to collect. Letters
     * out of the set's other words that the word itself does not have, so a
     * stranger is always wrong to eat and never a letter the word could have
     * used; a set with none of those gives none (see decoysFor in render).
     * Wordcraft puts strangers among its pieces the same way, from a lower
     * stage -- see DECOYS_FROM there.
     *
     * Past 9, so from stage 10 -- the owner's call the same day, after a
     * first go from stage 9 (past 8).
     */
    const DECOYS_FROM = 9;

    /*
     * A word's letters, as the person reading it would count them.
     *
     * Not word.split(''), which counts UTF-16 code units and is wrong in every
     * script but the simplest: it cuts an emoji in half into two cells that are
     * each nothing, it strips the vowel signs off a Devanagari or Thai syllable
     * and scatters them as separate letters, and an é typed as e + combining
     * acute becomes two cells, the second of which is an invisible mark the
     * player cannot see, steer into, or tell from the next one.
     *
     * Intl.Segmenter is the one thing that knows where the breaks fall in all
     * of them at once, which is what makes the game work the same in Japanese,
     * Hindi or Arabic as in English.
     *
     * Where it is missing, code points are the next best guess: right for CJK
     * and for emoji that are a single code point, still wrong for combining
     * marks. Better than halving a surrogate pair, which is what the old split
     * did everywhere.
     */
    const SEGMENTER = typeof Intl !== 'undefined' && Intl.Segmenter
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
        : null;

    // A copy of the list in an order at random: the letters of a new word
    // out of the cloud (see view.deal), the words "Grow more" deals
    function shuffled(list) {
        const out = list.slice();

        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [out[i], out[j]] = [out[j], out[i]];
        }

        return out;
    }

    function lettersOf(word) {
        if (!word) return [];

        return SEGMENTER
            ? Array.from(SEGMENTER.segment(word), part => part.segment)
            : Array.from(word);
    }

    /*
     * How a letter is shown — on the board, in the bar, and in the comparison
     * that decides whether the player ate the right one, which is why it is
     * applied once and stored rather than at each of those.
     *
     * Upper case, but only where that leaves one letter: 'ß' upper-cases to
     * 'SS' and a cell holds a single glyph. Scripts with no case of their own
     * pass through untouched.
     */
    /*
     * A letter that is blank: the boundary between two words, and the one thing
     * in a line that is not collected. Nothing is spawned for it, the snake can
     * never eat one, and the bar shows it as the space between two letters.
     *
     * It used to be a letter like any other — a filled block on the board, to be
     * steered into in its turn. What that asked of the player was to find a cell
     * with nothing written on it, in a game about reading the letters off the
     * board, and the block had to be explained twice over before it read as a
     * letter's worth of nothing rather than as a letter.
     *
     * Any blank, not the space bar alone: French writes a narrow no-break space
     * before its question mark and Japanese has an ideographic one, and a word
     * boundary is a word boundary in every script.
     */
    const BLANK = /^\s+$/;

    /*
     * A letter with a sound of its own.
     *
     * Anything carrying neither a letter nor a digit has none: a blank, and —
     * the reason this exists — a punctuation mark. Asked for «?» on its own a
     * synthesiser does not fall silent, it says "question mark", which is not
     * something the word contains; «؟», «¿», «।» and «。» go the same way in
     * whatever language the voice happens to be.
     *
     * Only on its own. Inside a word or a phrase the mark stays where it was
     * written: there it is not read out, it shapes how the rest is said, and
     * «¿Cómo aprender español?» would be the poorer without it.
     *
     * By letters and digits rather than by a list of marks, because the list
     * would have to be every script's: the danda, the ideographic full stop,
     * the Greek question mark that is a semicolon, the Armenian ones that look
     * like nothing else.
     */
    const SOUNDED = /[\p{L}\p{N}]/u;

    const worthSaying = (text) => SOUNDED.test(String(text || ''));

    /*
     * Whether a word is written right to left.
     *
     * Judged by script, because the word is the only evidence there is: nothing
     * tells this game what language it was handed, and a set may hold several.
     *
     * The letters are collected in the order they are written either way — the
     * first letter of the word is the first one to go for, in Hebrew as in
     * English. What this decides is only which end of the bar that first letter
     * sits at, and for a right-to-left word, laying it out leftwards shows the
     * word backwards to the one person who can read it.
     */
    const RTL_SCRIPT = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Samaritan}\p{Script=Mandaic}\p{Script=Adlam}]/u;

    function isRtl(text) {
        return RTL_SCRIPT.test(text);
    }

    /*
     * The typeface the letters are drawn in, taken from the page rather than
     * written out again.
     *
     * The letters on the board, the letters in the bar and the canvas that
     * measures them all have to name the same typeface, and each of the three
     * names it separately. The measuring canvas is the one that punishes a
     * short list: wherever system-ui fails to resolve, a canvas falls back to
     * its default, which is a serif — and then every letter is placed by the
     * metrics of a typeface it is not drawn in. Measured, not guessed: an
     * unresolvable family on canvas renders pixel for pixel as `serif`.
     *
     * Read from the body, so the two cannot drift apart even if the stylesheet
     * changes its mind.
     */
    const LETTER_FONT = getComputedStyle(document.body).fontFamily
        || 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

    function fontOf(px, weight) {
        return `${weight ? weight + ' ' : ''}${px}px ${LETTER_FONT}`;
    }

    /*
     * In capitals unless the player switched them off in the settings -- the
     * owner's call, 9 November 2026 -- and then as the word is read, which is
     * in small letters (see targetWord). Either way only where the case
     * leaves one letter. Both ways because the switch is turned in the
     * middle of a word, over letters already on the board and in the snake --
     * see recase.
     */
    const caps = () => page.setting('snakeCaps', true);

    function caseAs(letter, upper) {
        const turned = upper ? letter.toUpperCase() : letter.toLowerCase();

        return lettersOf(turned).length === 1 ? turned : letter;
    }

    function shownAs(letter) {
        return caseAs(letter, caps());
    }

    /*
     * The snake has no clock of its own walking it forward: it waits, and every
     * step is a press. A direction held down walks it on, faster after a
     * moment -- see clock.
     *
     * There were three speeds once, and this was the slowest of them. The other
     * two ran the snake by themselves, every 400 and every 220ms, and the middle
     * one was the start until it was found to be a poor first thirty seconds:
     * the board is unfamiliar, the letters have to be read off it, and a snake
     * that walks into a wall while all that is happening crashed for a reason
     * that had nothing to do with the game. The speeds were chosen in a panel
     * under a gear in the header, beside a list of the keys; on 26 October 2026
     * the panel went, the two running speeds with it, and the keys are what the
     * line under the board says when it is tapped -- see view.offerControls.
     *
     * The d-pad was a mode in the same list once, with a third that was a thumb
     * stick. The stick went because the d-pad beat it at the one thing either is
     * for: a snake turns four ways, a key per way says which one, and a stick
     * made the player aim at an angle to pick from four. What is left is on or
     * off, and the board itself is the switch.
     */
    let state = getEmptyState();

    // The screen about to be built is a snake grown on into more words, and
    // not a session coming back -- see growMore in render
    let growing = false;

    /**
     * Rendering. Holds the DOM references and the palette, and knows nothing
     * about the rules: mount() builds the screen and stores the callbacks,
     * every other method just paints what it is handed.
     */
    function view(host) {

        let palette = {};
        let cb = {};
        let header, hintBanner, gatheredBar, svg, scene, measure, controlsArea;
        let cellSize = 0;

        // The board's own width, in the units its viewBox is drawn in -- which
        // is what a cell is a twelfth of. Kept to find a cell on the screen.
        let boardSide = 0;

        /*
         * Which link is wearing the head's colour this frame, while the head is
         * running down the body after a crash — null the rest of the time.
         *
         * Display state and nothing else, which is why it lives here and not on
         * the board: nothing about the snake has changed while this runs. Where
         * it is, how long it is and what it is carrying are all exactly as they
         * were, and they stay that way until headToTail turns it round for real.
         * It is also why it is never persisted — a saved game that resumed
         * halfway through a flash would be a saved game with a glitch in it.
         */
        let headRun = null;

        view.headRun = (at) => { headRun = at; };

        // Whether the eyes are shut this frame — the blink, and nothing else.
        // Display state like headRun: it is never saved, and a round resumed
        // from storage opens its eyes. Written straight into the face, which
        // is all a blink changes -- see put.
        let eyesShut = false;

        view.eyesShut = (on) => {
            eyesShut = on;
            if (layers) put(layers.face, 'html', eyesOf(on));
        };

        /*
         * What the end of the session has taken off the board, display state
         * like the two above: the hearts that have flown out of the snake to
         * the goblet, by link; whether the letters of a board filled to its
         * last cell are drawn as crowns, and which of those crowns have gone
         * up to the banner -- see view.victory. Never saved: the session is
         * over by the time any of it is set.
         *
         * `won` stops the screen being the game's: once the banner says the
         * session is won, nothing that would draw the word's row of letters
         * into it again -- a voice list arriving late, say -- may do so.
         * `showing` numbers the ending, so a screen built again in the middle
         * of one leaves the rest of it undone. `medalGone`: the record's medal
         * has left the header for the banner, and the header shows the length
         * again -- see medalIn.
         */
        let flown = new Set();
        let crowned = false;
        let crownsGone = new Set();
        let won = false;
        let showing = 0;
        let medalGone = false;

        // The letters of a new word not yet on their cells, by their place on
        // the board: in the banner, or on their way out of it -- see view.deal.
        // Display state like the rest: the board has them where they are going.
        let undealt = new Set();

        // The strangers on their way off the board once their word is
        // collected, and since when -- see view.sweep
        let sweep = null;

        // The last frame drawn, so that the board can be drawn again from the
        // view when one of the above changes and the game has stopped
        // drawing it.
        let lastFrame = null;

        const redraw = () => { if (lastFrame) view.draw(lastFrame.s, lastFrame.record, lastFrame.beaten); };

        let controlMode = 0;

        // Victory takes the control panel away for the rest of the screen --
        // "Grow more" builds a new one (see view.mount). renderControls has to
        // know: the chip in the header stays live, and without this, switching
        // the d-pad on would raise the panel again over the end-of-session screen.
        let controlsRetired = false;

        /*
         * The line the board puts up when it is tapped, and how long it stays.
         *
         * Two seconds, because it costs height. The panel under the board grows
         * to hold it and the window grows with it -- in a popup that is the
         * whole window moving -- so a line that stayed would charge rent for a
         * sentence that has been read. Long enough to read eleven words, and
         * then the board is the size it was.
         */
        const CONTROL_HINT_MS = 2000;

        let hintUp = false;
        let hintTimer = null;

        function dropHint() {
            if (hintTimer) clearTimeout(hintTimer);

            hintTimer = null;
            hintUp = false;
        }

        function translationEl() {
            return hintBanner ? hintBanner.querySelector('#snake-translation') : null;
        }

        // Shrinks the translation until it fits the fixed-height banner
        function fitTranslation(el) {
            if (!el) return;
            let size = 19.2;
            el.style.fontSize = size + 'px';
            el.style.lineHeight = '1.25';
            const maxH = 42;
            while ((el.scrollHeight > maxH || el.offsetHeight > maxH) && size > 9 && el.offsetHeight > 0) {
                size -= 0.5;
                el.style.fontSize = size + 'px';
            }
        }

        /*
         * How tall a letter's line is, and how much room the bar has for lines
         * of it.
         *
         * 1.2 was enough while the letters were Latin, and cut everything else:
         * a line box that tall leaves 2.5px under the baseline at this size,
         * and a Hebrew final kaf or a sheva needs 4. Measured across a page
         * of ten scripts, the deepest letter (हूँ, a Devanagari vowel sign
         * hanging under its consonant) reaches 4.3px below the baseline and the
         * tallest (कै) 15.4px above it — past the font's own ascent of 17 — so
         * the ink wants 19.6px where the line gave 18.7. The bar clips what does
         * not fit, which is what made the tops and tails disappear.
         *
         * 1.6 leaves about a pixel of air at each end. The cap grows with it,
         * so a word that takes two lines still does so at full size rather than
         * shrinking to fit a box built for shorter letters; the banner has the
         * room, and what is over three lines shrinks as it always did.
         */
        const BOX_LINE = 1.6;
        const BAR_MAX = 47.8;

        /*
         * The size the letters start at, before anything is measured.
         *
         * Big enough that a short word fills the banner instead of sitting in
         * the middle of it as small type. Nothing is risked by asking for too
         * much: fitGathered only ever comes down from here, so a long word ends
         * up exactly where it would have anyway, and a short one keeps the size
         * it was given.
         */
        const BOX_SIZE = 26.6;

        /*
         * The speaker that reads the finished line, in front of it, the size a
         * letter of it is — the same place and the same proportion as the one on
         * a card and the one on a quiz option.
         *
         * The margin only tops up the bar's own gap. Letters here stand apart,
         * unlike the letters of a card, and that gap is already 0.25 of a box —
         * 0.357 of an icon this size. Another 0.19 brings the space after the
         * speaker to the 0.55 of itself it has everywhere else, and both numbers
         * are in em of the icon, so the sum survives every step of fitGathered.
         *
         * The end of the line rather than the right of it: the bar is turned
         * around for a word written right to left, and in front of it is then
         * the right-hand side.
         */
        /*
         * The colours a word and a line are filled with while they are being
         * said: four steps off the bubble ramp, far enough apart to be told at a
         * glance and not close enough to read as a series — the words of a line
         * are not in an order that means anything, they are simply not each
         * other. The same four cards fills its words from, for the same reason.
         *
         * A word keeps its colour whether it is said on its own or as part of
         * the line, so the fill is picked by where the word stands in the line
         * rather than by what is being said at the time.
         *
         * They are pale with dark ink on them, which is what makes them usable
         * here: the bar sits on a banner that is nearly black in one theme and
         * nearly white in the other, and a fill that carries its own ink does
         * not care which.
         */
        const WORD_FILLS = [3, 6, 9, 12];

        /*
         * The air around a box that is still hiding its letter.
         *
         * The bar is two things at once and they want opposite spacing. What is
         * still "?" is a row of slots, and a player has to be able to see at a
         * glance how many are left — six of them run together read as one blob
         * and have to be counted. What has been collected is a word, and the
         * letters of a word belong shoulder to shoulder.
         *
         * So the spacing is a property of the box rather than of the bar: half
         * on each side, which puts a full step between two slots, half a step
         * where the collected part meets the rest, and nothing at all between
         * two letters. The word closes up as it is spelled out.
         *
         * In em, so it comes down with the letters when fitGathered shrinks
         * them. The bar does get narrower as the slots close, and the fitting
         * runs again on every letter — a word can come back up a size on its way
         * to being finished, which is a reward rather than a glitch.
         */
        const SLOT_AIR = '0.125em';

        /*
         * How wide a blank is, in the letters' own size, and the only space this
         * bar has anywhere: what stands between two words.
         */
        const WORD_SPACE = 0.4;

        /*
         * The speaker and the air after it.
         *
         * A word's space, the same one that stands between two words — which is
         * what the speaker is to the line, a thing in front of it rather than
         * its first letter. It had a sliver before, written back when the bar
         * put a quarter of a letter between every pair of letters and the margin
         * only had to top that up to the gap a card gives; the bar's gap has
         * since gone and the sliver stayed behind as the whole of it.
         *
         * Divided by the scale because the margin is em of the icon's own size
         * and the space it is matching is em of a letter's.
         *
         * The scale itself is a capital's worth of ink. The drawing fills two
         * thirds of its own square — the 24-unit path runs from y=4 to y=20 —
         * and a capital stands 0.7 of the type size, so the box comes out larger
         * than a letter to put the same height of ink beside it. It was 0.7 flat
         * before: the cap height applied to the box rather than to the ink, and
         * what arrived was two thirds of a capital.
         *
         * Nothing has to be nudged downwards here, unlike on a card. The ink sits
         * dead centre of its square, and the bar centres what it holds, so the
         * speaker lines up with the letters by being the same shape of problem.
         */
        const SAY_INK = 2 / 3;
        const CAP_HEIGHT = 0.7;

        const SAY_SCALE = Math.round((CAP_HEIGHT / SAY_INK) * 1000) / 1000;
        const SAY_LEAD = `margin-top: 0; margin-inline-end: ${WORD_SPACE / SAY_SCALE}em; font-size: ${BOX_SIZE * SAY_SCALE}px; flex: none;`;

        /*
         * The empty heart at the other end of the line once it is collected
         * (see view.gathered), sized and spaced as the speaker is, by the same
         * reckoning. Its drawing is out of the speaker's set and is taller in
         * its square: from y=3 to y=21.2 of the 24.
         */
        const HEART_INK = 18.2 / 24;
        const HEART_SCALE = Math.round((CAP_HEIGHT / HEART_INK) * 1000) / 1000;
        const HEART_PATH = 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z';

        /*
         * The hearts the snake catches and carries, drawn (the owner, 2 January
         * 2027; the emoji ❤️ and 🖤 until then, which every system drew in
         * a way of its own): the heart to catch above, filled, and stroked in
         * its own colour so that it is as plump as that outline -- red while it
         * is the player's, black once it has paid for a crash. In a box `size`
         * square at x, y, as the emoji stood at that size. The links still hold
         * the two emoji as what they carry -- the round is saved with them --
         * and only the drawing of them has changed: see HEART_OF.
         */
        const heartAt = (red, size, x, y) => {
            const colour = red ? palette.heartToCatch : palette.heartSpent;
            return `<path d="${HEART_PATH}" transform="translate(${x} ${y}) scale(${size / 24})" fill="${colour}" stroke="${colour}" stroke-width="2" stroke-linejoin="round" />`;
        };

        // What a link's char says of a heart: red, black, or none
        const HEART_OF = { '❤️': true, '🖤': false };

        // And their sizes, the emoji's: on the board to be caught, on a link, in the air
        const HEART_ON_BOARD = 16.4;
        const HEART_CARRIED = 12.3;
        const HEART_FLYING = 15.6;

        const heartToCatchHtml = () => `<span class="snake-gathered-heart" aria-hidden="true" style="display: inline-flex; flex: none; margin-inline-start: ${WORD_SPACE / HEART_SCALE}em; font-size: ${BOX_SIZE * HEART_SCALE}px; color: ${palette.heartToCatch};"><svg viewBox="0 0 24 24" style="width: 1em; height: 1em; display: block;" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${HEART_PATH}" /></svg></span>`;

        function fitGathered() {
            // The gaps standing in for the blanks are measured and sized with
            // the letters: their width is in em, so a gap left at the starting
            // size while the letters shrank would grow wider than the words on
            // either side of it.
            const boxes = gatheredBar.querySelectorAll('.snake-gathered-box, .snake-gathered-space');
            if (boxes.length === 0) return;

            // The speaker comes down with them, at its own fraction of the size:
            // it is a letter's worth of icon, and a letter's worth of anything
            // has to keep being that once the letters have shrunk. The heart
            // at the other end too.
            const say = gatheredBar.querySelector('.say-all');
            const heart = gatheredBar.querySelector('.snake-gathered-heart');

            const wear = (size) => {
                boxes.forEach(b => {
                    b.style.fontSize = size + 'px';
                });
                if (say) say.style.fontSize = (size * SAY_SCALE) + 'px';
                if (heart) heart.style.fontSize = (size * HEART_SCALE) + 'px';
            };

            let size = BOX_SIZE;
            const maxH = BAR_MAX;

            wear(size);

            while ((gatheredBar.scrollHeight > maxH || gatheredBar.offsetHeight > maxH) && size > 8 && gatheredBar.offsetHeight > 0) {
                size -= 0.5;
                wear(size);
            }
        }

        // One button style for every on-screen control, d-pad and turn row alike. Both
        // panels are 3-column grids filling the whole width — this is thumb territory on
        // a phone, so the cell places the button and `place` only says which cell.
        //
        // data-untracked: a press here is a move of the snake, as raw as a key and
        // as many -- hundreds a run. The analytics leave it out, see track.js.
        function padBtn(id, glyph, place) {
            return `<button class="snake-pad-btn" id="${id}" data-untracked style="grid-area: ${place}; display: flex; align-items: center; justify-content: center; width: 100%; min-height: 0; background: ${palette.dpadBg}; border: 1px solid ${palette.dpadBorder}; border-radius: 12px; font-weight: 700; font-size: 20.5px; cursor: pointer; color: ${palette.dpadColor}; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;">${glyph}</button>`;
        }

        /*
         * Three equal columns, two equal rows, and a height the row heights are
         * taken from rather than added up to.
         *
         * The pad is what gives when the window is too short -- see mount, where
         * the page is capped -- so its own height is whatever is left rather
         * than 47.8 twice over. The cap keeps it from growing past the size it
         * was drawn at when there is room to spare.
         */
        const PAD_GRID = 'display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(2, 1fr); gap: 6.8px; width: 100%; align-self: stretch; min-height: 0; max-height: 102.4px;';

        /*
         * The arrow on a pad button, drawn rather than typed.
         *
         * A text glyph is sized in points and a button that shrinks does not
         * take its type with it: at the height this pad reaches in a short
         * window, ▲ at 20.5px is taller than the button it is in. A path in a
         * viewBox is a shape, and a shape given a height in per cent of its
         * button is the right size at every size the button has.
         *
         * One triangle turned four ways rather than four characters. They are
         * the same arrow -- that is what makes a d-pad read as one control --
         * and a rotation says so where four glyphs leave it to the typeface.
         */
        const PAD_ARROW = (turn) => `<svg viewBox="0 0 24 24" aria-hidden="true"
            style="display: block; height: 38%; width: auto; fill: currentColor; transform: rotate(${turn}deg);"><path d="M12 6.5 19.5 17.5H4.5z" /></svg>`;

        /*
         * "Put the d-pad away", drawn and not spelled.
         *
         * Drawn as a path rather than set as the × glyph: a glyph is a letter
         * as far as a font is concerned, and fonts disagree across platforms
         * about its weight and where it sits on the line -- the same reason the
         * flags on the first screen stopped being emoji.
         */
        const PAD_CLOSE = `<svg viewBox="0 0 24 24" aria-hidden="true"
            style="display: block; height: 15.3px; width: 15.3px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round;"><path d="M5 5 19 19M19 5 5 19" /></svg>`;

        // A press asks for a move, a release drops the acceleration the hold built up.
        //
        // touchstart is cancelled too: holding a button to accelerate looks exactly like
        // the long press that opens a context menu, and Android answers that gesture with
        // a short vibration. Cancelling pointerdown does not stop it — the gesture is
        // recognized from the touch stream, so the touch default is what has to go.
        function bindPad(root, id, press) {
            const btn = root.querySelector('#' + id);
            if (!btn) return;

            const handlePress = (e) => {
                if (e) e.preventDefault();
                press();
            };
            const handleRelease = (e) => {
                if (e) e.preventDefault();
                cb.onDirectionRelease();
            };

            const swallow = (e) => e.preventDefault();

            btn.addEventListener('pointerdown', handlePress);
            btn.addEventListener('pointerup', handleRelease);
            btn.addEventListener('pointerleave', handleRelease);
            btn.addEventListener('pointercancel', handleRelease);
            btn.addEventListener('touchstart', swallow, { passive: false });
            btn.addEventListener('contextmenu', swallow);
        }

        const padUp = () => controlMode !== 0 && !controlsRetired;

        /*
         * And a finger that misses. The same long press starts on whatever is
         * under the finger, and the phone vibrated in the gaps between the
         * buttons, on the empty cells beside the up arrow and on the page around
         * the pad (reported by the owner, 6 November 2026): a thumb held down
         * while playing lands there as easily as on a button.
         *
         * The panel's own buttons, the board and the header are left alone, since
         * their presses are clicks and a cancelled touchstart takes the click with
         * it. For the same reason only while the pad is up: the ending takes a
         * press anywhere.
         */
        document.addEventListener('touchstart', (e) => {
            const el = e.target;
            if (!padUp() || !(el instanceof Element)) return;

            const onPage = el === document.documentElement || el === document.body || el === host;
            const inPanel = !!controlsArea && controlsArea.contains(el) && !el.closest('button');

            if (onPage || inPanel) e.preventDefault();
        }, { passive: false });

        function renderControls() {
            const wrapper = controlsArea.querySelector('#controls-wrapper');
            const hint = controlsArea.querySelector('#control-hint');
            if (!wrapper || !hint) return;

            wrapper.innerHTML = '';

            const pad = padUp();
            const line = hintUp && !controlsRetired;

            // Set before anything returns: a hidden panel is not a reason to
            // leave the line inside it marked as showing, because the next thing
            // to open the panel would open it on a sentence whose two seconds
            // ran out long ago.
            hint.hidden = !line;

            // The panel is what is hidden, not the wrapper inside it. An empty
            // wrapper collapses to nothing, but the panel around it keeps its
            // 8.5px margins top and bottom, so a d-pad switched off still pushed
            // everything below it down by 17.1px of blank space.
            if (!pad && !line) {
                controlsArea.style.display = 'none';
                return;
            }

            controlsArea.style.display = 'flex';

            // And the wrapper is hidden on its own, because it is 68.3px tall
            // whether or not there is a d-pad in it. With only the line showing,
            // that height is the difference between a sentence and a sentence
            // standing on an empty plinth.
            wrapper.style.display = pad ? 'flex' : 'none';

            if (!pad) return;

            /*
             * Anything that is not "off" is the d-pad, rather than a mode matched
             * by its number: there is one panel left to show.
             *
             * The mark goes in the grid's own top-right cell -- the row that
             * holds the up arrow has its outer two cells free -- rather than
             * floating over a corner. It is sized to itself and pinned to the
             * cell's top right, so the thing that answers a press is the mark
             * and not the 47.8px of air a cell would otherwise hand it. The
             * padding grows the pressable part inwards, where there is nothing,
             * rather than moving the mark off the corner.
             *
             * A mark and not the word "hide", which it was. The word was the only
             * English in a panel somebody is holding to play in another language,
             * and it asked to be read at the one moment nobody is reading: the
             * snake is moving. A cross is in no language, and it is in the corner
             * where every panel this player has ever closed had one.
             */
            const dPad = $(wrapper, `<div class="snake-dpad" style="${PAD_GRID}">
                ${padBtn('dpad-up', PAD_ARROW(0), '1 / 2')}
                ${padBtn('dpad-left', PAD_ARROW(-90), '2 / 1')}
                ${padBtn('dpad-down', PAD_ARROW(180), '2 / 2')}
                ${padBtn('dpad-right', PAD_ARROW(90), '2 / 3')}
                <button class="snake-dpad-hide" id="dpad-hide" aria-label="Hide the controls" style="grid-area: 1 / 3; justify-self: end; align-self: start; display: block; padding: 0 0 3.4px 3.4px; background: none; border: none; color: ${palette.panelMuted}; cursor: pointer;">${PAD_CLOSE}</button>
            </div>`);

            bindPad(dPad, 'dpad-up', () => cb.onDirection(0, -1));
            bindPad(dPad, 'dpad-down', () => cb.onDirection(0, 1));
            bindPad(dPad, 'dpad-left', () => cb.onDirection(-1, 0));
            bindPad(dPad, 'dpad-right', () => cb.onDirection(1, 0));

            dPad.querySelector('#dpad-hide').addEventListener('click', () => cb.onHideControls());
        }

        /*
         * What a tap on the board answers with: a line saying the board can be
         * driven from the keyboard, and offering the d-pad to anyone without one.
         *
         * The offer rather than the panel itself. A d-pad is four buttons and a
         * third of the screen, and most of the people who tap the board are on a
         * keyboard already -- they tapped it to stop the snake, or to see what
         * tapping does. Handing all of them the panel taught the ones who needed
         * it and took the board away from the ones who did not.
         */
        view.offerControls = () => {
            dropHint();

            hintUp = true;
            renderControls();

            hintTimer = setTimeout(() => {
                hintTimer = null;
                hintUp = false;
                renderControls();
            }, CONTROL_HINT_MS);
        };

        view.setTheme = (p) => { palette = p; };

        // Builds the screen from scratch and remembers the callbacks
        // The way out: in the header, and at the end of a session the crown
        // did not end -- see view.victory
        const BACK_ARROW = '<svg viewBox="0 0 24 24" width="18.8" height="18.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H5" /><path d="M11 6l-6 6 6 6" /></svg>';

        view.mount = (opts) => {
            cb = opts;

            // A screen built fresh has nothing mid-blink about it, whatever the
            // last one was doing when it went away.
            headRun = null;
            flown = new Set();
            crowned = false;
            crownsGone = new Set();
            won = false;
            medalGone = false;
            undealt = new Set();
            sweep = null;
            controlsRetired = false;
            showing += 1;
            lastFrame = null;
            controlMode = opts.controlMode || 0;

            /*
             * The page is a column that may not grow past the window.
             *
             * It has to be told that, because it does not fit. The board is
             * drawn square at the width it is given, and width plus the band
             * above it plus the d-pad below comes to more than a popup is
             * allowed to be: Chrome stops at 600, and at the 400 the app now
             * opens at, 600 screen pixels are 525 of these. The page wanted 596
             * and got a scrollbar -- in a window the size of a playing card, on
             * a game played by watching the whole board at once.
             *
             * What gives is the d-pad, which is the only thing here anyone can
             * do without: the board is the game, and a board shown smaller than
             * the band above it reads as a mistake. The pad keeps its shape and
             * loses its height -- see PAD_GRID and the arrow it is drawn with,
             * which is a path and not a letter for exactly this reason.
             *
             * Written in layout pixels, which is what everything else here is in
             * and what the window is not: 100vh is screen pixels, and inside the
             * zoom that is a different unit. --app-unscale is the one that
             * converts -- see app.css, where it exists for exactly this.
             *
             * The 600 is why this is not 100vh alone, and the reason is worth
             * keeping: a popup is as tall as its contents, so 100vh there is
             * the height the page already has. Capping a page at the height it
             * has is forbidding it to grow -- press the board and the line that
             * should appear under it is given nought to stand in, press again
             * and the d-pad it offers never arrives either. The window cannot
             * grow because the page will not, and the page will not because the
             * window has not. 600 is the height a popup is allowed to reach --
             * Chrome's number, which is a fact about the platform and not about
             * this app -- so the cap is that, and a window taller than it caps
             * nothing at all.
             *
             * Nothing asks what is running this. A popup, a tab and a phone all
             * answer the same question the same way, and the answer changes by
             * itself when the handle on the left edge changes the zoom.
             */
            host.style.boxSizing = 'border-box';
            host.style.cursor = '';
            host.style.display = 'flex';
            host.style.flexDirection = 'column';
            host.style.maxHeight = 'calc(max(100vh, 600px) * var(--app-unscale))';

            /*
             * Three groups of one third each: the way out, the dots, and the
             * settings -- which page.settingsButton hangs at the end in a group
             * of its own.
             *
             * The two ends have to stay equal: ten dots are wider than a third,
             * and what keeps them in the middle of the header is the two groups
             * beside them being the same width — not the third they were handed.
             * It was a chip either side when the speed and the d-pad had their
             * own, and then a gear beside the sound for the panel the speed went
             * into; the speed is gone (see the head of this file), and the
             * d-pad is asked for from the board.
             */
            header = $(host, `<div class="snake-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6.8px;">
                <div class="snake-header-info" style="display: flex; flex: 1; align-items: center; gap: 6.8px;">
                    <a class="back-btn" href="index.html" aria-label="Back" style="display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; width: 29px; height: 29px; flex: none; background: transparent; border: 1px solid ${palette.chromeBorder}; border-radius: 10.2px; color: ${palette.backBtn}; cursor: pointer; padding: 0; text-decoration: none;">${BACK_ARROW}</a>
                    <span class="snake-length" role="img" aria-label="Length of the snake, and the longest it has been in this set" style="display: inline-flex; align-items: center; margin-left: auto; margin-right: 8.5px; line-height: 1;">
                        <span class="snake-length-medal" aria-hidden="true" style="display: block; width: ${MEDAL_IN_HEADER * MEDAL_W / MEDAL_H}px; height: ${MEDAL_IN_HEADER}px; flex: none;"></span>
                    </span>
                </div>
                <div class="snake-dots-group" style="display: flex; flex: 1; justify-content: center; align-items: center;">
                    <div class="snake-dots-row" style="display: flex; align-items: center;">
                        <div class="snake-dots" id="snake-dots" style="display: flex; align-items: center; gap: ${page.DOT_GAP}px;"></div>
                    </div>
                </div>
            </div>`);

            header.querySelector('.back-btn').addEventListener('click', (e) => {
                e.preventDefault();
                cb.onBack();
            });
            page.settingsButton(header, palette.backBtn, palette.chromeBorder, cb.settings);

            // The star at the head of the settings' third, as the medal stands
            // at the end of the way out's -- see starHtml
            const end = header.querySelector('.game-header-end');
            if (end) end.insertAdjacentHTML('afterbegin', starHtml());

            hintBanner = $(host, `<div class="snake-hint-banner" style="background: ${palette.hintBg}; border: ${palette.hintBorder}; border-radius: 12px; padding: 6.8px 12px; text-align: center; margin-bottom: 8.5px; height: 88.8px; min-height: 88.8px; max-height: 88.8px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 3.4px; overflow: hidden;">
                <div class="snake-translation-text" id="snake-translation" style="font-size: 16.4px; font-weight: 700; line-height: 1.25; color: ${palette.hintText}; text-align: center; word-break: break-word; overflow-wrap: anywhere; max-width: 100%; max-height: 35.9px; overflow: hidden;">${opts.translation}</div>
            </div>`);

            /*
             * The bar itself takes no clicks any more — each box takes its own.
             *
             * It used to take one anywhere on it and mean "show me the answer",
             * and it kept meaning that after the word was already spelled out:
             * a stray click during the heart phase called onRevealHint on a
             * round that had just been won, and the dot went from right to
             * wrong. Now only a box that still reads "?" can say that, and once
             * there are none left there is nothing to hit.
             */
            /*
             * No gap on the bar itself. What air there is belongs to the boxes
             * that are still hiding a letter, and they carry it themselves —
             * see SLOT_AIR.
             */
            gatheredBar = $(hintBanner, `<div class="snake-gathered-bar" style="display: flex; flex-wrap: wrap; justify-content: center; align-items: center; max-width: 100%; max-height: ${BAR_MAX}px; overflow: hidden; width: 100%;"></div>`);

            const side = document.body.clientWidth;

            // The grid is the same 26 lines on every frame, so it is drawn once
            // into its own group and left alone. Everything that moves lives in
            // the group after it, which is the only thing a frame touches.
            let grid = '';
            for (let i = 0; i <= GRID_COUNT; i++) {
                const at = i * (side / GRID_COUNT);
                grid += `M${at} 0V${side}M0 ${at}H${side}`;
            }

            svg = $(host, `<svg class="snake-svg" id="snake-svg" data-press viewBox="0 0 ${side} ${side}" style="background: ${palette.boardBg}; border: 1px solid ${palette.boardBorder}; border-radius: 12px; box-shadow: 0 3.4px 10.2px rgba(0,0,0,${palette.boardShadow}); display: block; touch-action: none; width: 100%; height: auto; aspect-ratio: 1; flex: none; cursor: pointer;">
                <path d="${grid}" stroke="${palette.grid}" stroke-width="1" fill="none" />
                <g class="snake-svg-scene"></g>
            </svg>`);

            scene = svg.querySelector('.snake-svg-scene');

            // The board's layers, in the order they are painted -- see put
            layers = {};
            ['heart', 'letters', 'sweep', 'joints', 'links', 'face', 'carried', 'hearts', 'spark'].forEach(name => {
                layers[name] = scene.appendChild(document.createElementNS(SVG_NS, 'g'));
            });

            // SVG can measure text only once it is in the document and laid
            // out, which is the thing this renderer is trying not to do twice
            // per glyph. A canvas measures without drawing, so one is kept here
            // for that alone — it paints nothing.
            measure = document.createElement('canvas').getContext('2d');
            fits = new Map();

            cellSize = side / GRID_COUNT;
            boardSide = side;

            /*
             * An arrow key in the line under the board, the owner's call, 5 November
             * 2026. A key because that is what the line is telling somebody to look
             * for. Drawn rather than typed: a font sets its four arrows at sizes and
             * heights of its own, which a frame around each of them would show up.
             *
             * WASD still steers and the line no longer says so: whoever is curious
             * enough tries it.
             *
             * No taller than the line it stands in, so the line keeps its height.
             */
            const ARROW_KEY = (turn, name) => `<span role="img" aria-label="${name} arrow key" style="display: inline-block; box-sizing: border-box; width: 15px; height: 15px; vertical-align: -3.5px; border: 1px solid currentColor; border-bottom-width: 2px; border-radius: 3.4px;"><svg width="13" height="12" viewBox="0 0 13 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: block; rotate: ${turn}deg;"><path d="M6.5 9.8V2.4M3.4 5.4 6.5 2.3 9.6 5.4" /></svg></span>`;

            controlsArea = $(host, `<div class="snake-controls-panel" style="display: flex; flex-direction: column; align-items: center; gap: 6.8px; margin-top: 8.5px; flex: 0 1 auto; min-height: 0; overflow: hidden;">
                <div class="snake-controls-wrapper" id="controls-wrapper" style="display: flex; justify-content: center; width: 100%; flex: 1 1 auto; min-height: 0; align-items: stretch;"></div>
                <div class="snake-control-hint" id="control-hint" style="font-size: 11.1px; font-weight: 600; line-height: 1.45; color: ${palette.panelMuted}; text-align: center;" hidden>Use keyboard ${ARROW_KEY(0, 'up')} ${ARROW_KEY(180, 'down')} ${ARROW_KEY(270, 'left')} ${ARROW_KEY(90, 'right')} or <button class="snake-dpad-link" id="dpad-link" style="padding: 0; background: none; border: none; font: inherit; color: inherit; text-decoration: underline; cursor: pointer;">virtual d-pad</button>.</div>
            </div>`);

            svg.addEventListener('click', () => cb.onBoardClick());

            controlsArea.querySelector('#dpad-link').addEventListener('click', () => cb.onShowControls());

            renderControls();
        };

        /*
         * Painted over the dots that already stand rather than drawn again.
         *
         * A right or wrong answer sends a wave along the dots to the right of
         * it — see view.wave — and the wave lives on these nodes. Drawn anew,
         * the next paint would throw it away half-way: a heart caught quickly
         * after the last letter moves the index, and that paint lands while
         * the wave is still on its way to the star. Kept, the dot that has just
         * been answered also changes colour through its transition instead of
         * all at once.
         */
        // A dot, and the dot of the word in play, grown to hold its stage. That
        // one was fifteen until 6 November 2026, with five between the dots and
        // the figure a step larger: a button stood between the star and the sound
        // that day and needed the room. It went and the sizes stayed, in every
        // game. The numbers are in page, with the other games'.
        const DOT = page.DOT;
        const DOT_NOW = page.DOT_NOW;

        // The dot the word in play is at, and whether it is still waiting for
        // its answer -- see stageInDot
        let dotNow = -1;
        let dotWaiting = true;

        /*
         * The stage of the word in play in its dot (see stageNow), and in
         * no other, while the dot is still waiting for its answer: once it
         * takes the colour of one, the figure goes -- the owner's call, 2
         * November 2026. In the page's quiet ink, on the dot's own colour --
         * see stageInk.
         */
        function stageInDot() {
            const dotsEl = header && header.querySelector('#snake-dots');
            if (!dotsEl) return;

            [...dotsEl.children].forEach((dot, idx) => {
                const here = idx === dotNow && dotWaiting && stageNow !== null;

                dot.textContent = here ? String(stageNow) : '';
                dot.style.color = palette.stageInk;
            });
        }

        view.dots = (pool, results, currentIndex, heard, early) => {
            const dotsEl = header.querySelector('#snake-dots');
            if (!dotsEl) return;

            if (dotsEl.children.length !== pool.length) {
                dotsEl.innerHTML = pool.map(() => `<div class="snake-dot" style="display: flex; align-items: center; justify-content: center; width: ${DOT}px; height: ${DOT}px; border-radius: 50%; transition: all 0.2s; flex-shrink: 0; font-size: ${page.DOT_FIGURE}px; font-weight: 800; line-height: 1; overflow: hidden; cursor: default; font-variant-numeric: tabular-nums;"></div>`).join('');
            }

            pool.forEach((_, idx) => {
                const res = results[idx];
                // (in the ring's colours, see page.RING_OK)
                let bg = palette.dotIdle;
                if (res === 'correct') bg = page.RING_OK;
                if (res === 'wrong') bg = page.RING_ERR;

                /*
                 * And the word that has been heard, before anything has been
                 * written down about it.
                 *
                 * Hearing it costs the round its 1 — see HEARD_COST — so what
                 * the round can no longer be is already settled, and the dot
                 * says so at once: a dot still sitting idle after the speaker
                 * would be the screen keeping the price to itself.
                 *
                 * The record waits all the same. What will finally be written
                 * is not known yet — the word can still be opened, and that is
                 * worth less again — so this is the dot running ahead of the
                 * log by exactly the one thing that is already certain.
                 */
                if (!res && idx === currentIndex && heard) bg = page.RING_ERR;

                const isCurrent = idx === currentIndex;
                const dot = dotsEl.children[idx];

                // An answer ahead of its timer, a ring, as page.dotHtml draws one
                const ring = !!res && !!(early || [])[idx];
                dot.style.background = ring ? 'transparent' : bg;
                dot.style.boxShadow = ring ? `inset 0 0 0 ${((isCurrent ? DOT_NOW : DOT) * 0.3).toFixed(2)}px ${bg}` : '';
                // (round the dot in play while it waits, as page.dotHtml has it)
                dot.style.outline = isCurrent && bg === palette.dotIdle ? `1px solid ${palette.backBtn}` : '';

                // Grown rather than scaled, as it was until it held a figure
                // (scale 1.15): a figure has to be its own size to be read
                const size = isCurrent ? DOT_NOW : DOT;
                dot.style.width = size + 'px';
                dot.style.height = size + 'px';

                // Waiting, it holds the stage -- see stageInDot
                if (isCurrent) dotWaiting = bg === palette.dotIdle;
            });

            dotNow = currentIndex;
            stageInDot();
        };

        /*
         * The star, at the head of the third the sound is at the end of, the
         * size of the record's medal at the end of the other third and as far
         * from the dots -- the two stand either side of them, the same size,
         * the owner's call, 2 November 2026. Until then it was fifteen pixels
         * and hung off the end of the row of dots, seven from the last.
         *
         * Not in the row of dots: there it would be one more thing to centre,
         * and the dots would stand half a star to the left of the middle of
         * the header -- and move there and back as it came and went. In the
         * third beside them it takes nothing from the row, and the sound is
         * pushed to the far end of it.
         *
         * Its edge a little finer than the drawing's own, so that at this
         * size it is the medal's edge.
         *
         * The gold is a rectangle clipped to the star and scaled up from its
         * foot. Clipped on a group around it and not on the rectangle itself:
         * a clip path is measured in the coordinates of the element it is on,
         * transform included, so on the rectangle it would shrink with the
         * fill and the gold would always look full.
         */
        /*
         * The star, with its corners rounded off.
         *
         * Drawn from the ten corners of the usual five-pointed star, each cut
         * back along both its edges and turned with a curve: the points by
         * more, the hollows between them by less, so it keeps its shape and
         * loses only the sharpness. Worked out here rather than written out as
         * a path, so that how round it is stays a number to change. Rounder
         * since 3 November 2026, when the owner asked for every star to have
         * round corners and this one's were not seen to: 2.4 and 1 until then.
         *
         * STAR_BOX is the room the rounded star takes up, which is less than
         * the polygon's — the rounding takes it off the tips — and it is what
         * the gold is measured against: fifteen per cent of the star's height,
         * not of the box it was drawn in.
         */
        const STAR_CORNERS = [[12, 2], [15.09, 8.26], [22, 9.27], [17, 14.14], [18.18, 21.02], [12, 17.77], [5.82, 21.02], [7, 14.14], [2, 9.27], [8.91, 8.26]];
        const STAR_TIP_ROUND = 3.3;
        const STAR_HOLLOW_ROUND = 1.5;

        const { STAR_PATH, STAR_BOX } = (() => {
            const toward = (from, to, by) => {
                const dx = to[0] - from[0];
                const dy = to[1] - from[1];
                const length = Math.hypot(dx, dy);
                return [from[0] + dx / length * by, from[1] + dy / length * by];
            };

            const n = STAR_CORNERS.length;
            const turns = STAR_CORNERS.map((corner, i) => {
                const by = i % 2 ? STAR_HOLLOW_ROUND : STAR_TIP_ROUND;
                return {
                    from: toward(corner, STAR_CORNERS[(i + n - 1) % n], by),
                    corner,
                    to: toward(corner, STAR_CORNERS[(i + 1) % n], by)
                };
            });

            const xy = (p) => p.map(c => +c.toFixed(2)).join(' ');
            const path = 'M' + xy(turns[0].from)
                + turns.map((t, i) => (i ? 'L' + xy(t.from) : '') + 'Q' + xy(t.corner) + ' ' + xy(t.to)).join('')
                + 'Z';

            // The straight runs end where the curves begin, so the curves
            // are all there is to measure
            const seen = [];
            turns.forEach(({ from, corner, to }) => {
                for (let k = 0; k <= 20; k++) {
                    const t = k / 20;
                    const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
                    seen.push([a * from[0] + b * corner[0] + c * to[0], a * from[1] + b * corner[1] + c * to[1]]);
                }
            });

            const xs = seen.map(p => p[0]);
            const ys = seen.map(p => p[1]);
            const round = (v) => +v.toFixed(2);
            const x = round(Math.min(...xs));
            const y = round(Math.min(...ys));

            return {
                STAR_PATH: path,
                STAR_BOX: { x, y, width: round(Math.max(...xs) - x), height: round(Math.max(...ys) - y) }
            };
        })();

        function starHtml() {
            return `<svg class="snake-star" viewBox="0 0 24 24" width="${MEDAL_IN_HEADER}" height="${MEDAL_IN_HEADER}" aria-hidden="true" style="display: block; flex: none; margin: 0 auto 0 8.5px; overflow: visible; opacity: 0;">
                <defs><clipPath id="snake-star-shape"><path d="${STAR_PATH}" /></clipPath></defs>
                <g clip-path="url(#snake-star-shape)">
                    <rect class="snake-star-fill" x="${STAR_BOX.x}" y="${STAR_BOX.y}" width="${STAR_BOX.width}" height="${STAR_BOX.height}" fill="${palette.star}" style="transform-box: fill-box; transform-origin: 50% 100%; transform: scaleY(0);" />
                </g>
                <path d="${STAR_PATH}" fill="none" stroke="${palette.starEdge}" stroke-width="1.1" stroke-linejoin="round" />
            </svg>`;
        }

        // How much of the star is gold at `level` -- see STAR_TOP
        const starShare = (level) => (level > 1 ? Math.min(1, (level - 1) * STAR_FILL_STEP) : 0);
        const starFill = (level) => `scaleY(${starShare(level)})`;

        /*
         * A dot has just been answered, and the answer runs on to the star:
         * every dot still waiting to its right lights up in the answer's own
         * colour, one after another, and the star takes the news when the
         * light gets to it. Returns when that is, so the star knows when to
         * move — see view.star.
         *
         * The waiting dots and no others, because they are the ones the run
         * still has to get through; the answered ones have said what they had
         * to say. None waiting, and the light goes straight to the star.
         *
         * No timers. The delays are the animations' own, so leaving the
         * screen in the middle of a wave leaves nothing behind it to fire.
         */
        /*
         * And the answered dot sets the wave off with a swell of its own, once
         * -- the sound switch's old pulse (see beckon), out to 1.8 where the
         * switch went to 1.3: on an eight-pixel dot, a third more is a pixel
         * and a half, and it has to read beside dots the wave takes to 1.4.
         * Alongside the wave rather than ahead of it: the wave sets off when it
         * always did, WAVE_START after the colour, which is room enough (the
         * owner's rule, 27 October 2026). On `scale`, which adds to the
         * transform the current dot already wears.
         */
        const WAVE_START = 140;
        const WAVE_STEP = 70;
        const WAVE_PULSE = 320;
        const DOT_SWELL = beckon(1.8);

        view.wave = (from, right) => {
            const dotsEl = header.querySelector('#snake-dots');
            const waiting = dotsEl ? [...dotsEl.children].slice(from + 1) : [];
            const colour = right ? page.RING_OK : page.RING_ERR;

            const answered = dotsEl && dotsEl.children[from];
            if (answered) answered.animate(DOT_SWELL, { duration: BECKON_MS, easing: 'ease-out' });

            waiting.forEach((dot, k) => dot.animate([
                { background: palette.dotIdle, transform: 'scale(1)' },
                { background: colour, transform: 'scale(1.4)' },
                { background: palette.dotIdle, transform: 'scale(1)' }
            ], { duration: WAVE_PULSE, delay: WAVE_START + k * WAVE_STEP, easing: 'ease-in-out' }));

            return WAVE_START + waiting.length * WAVE_STEP;
        };

        /*
         * The star at `now`, coming from `was`. Without a delay it is simply
         * drawn — a header built over a session already under way.
         *
         * With one it holds `was` until then (fill: backwards), and then
         * swells as the gold rises or shrinks as it drains, and settles back
         * to its own size. Swells at the top too, where nothing is left to
         * fill: the answer still got there. And shrinks at the outline, where
         * a wrong answer has nothing left to drain: that one got there too.
         * Out of sight only on the way to nought, which since 27 October 2026
         * no answer takes it to -- a screen drawn afresh starts there.
         *
         * The finished state goes in the style at once and the animation only
         * plays over it, so a screen left or drawn again half-way through
         * still has the right star.
         */
        const STAR_PULSE = 520;

        view.star = (was, now, delay) => {
            const star = header && header.querySelector('.snake-star');
            if (!star) return;

            const fill = star.querySelector('.snake-star-fill');

            star.style.opacity = now ? '1' : '0';
            fill.style.transform = starFill(now);

            if (delay === undefined || (!was && !now)) return;

            // Level with where it was, it is a right answer at the top or a
            // wrong one at the outline -- nothing else stands still.
            const up = now > was || (now === was && now >= STAR_TOP);
            const timing = { duration: STAR_PULSE, delay, easing: 'ease-out', fill: 'backwards' };
            const turn = up ? 0.4 : 0.5;

            star.animate([
                { transform: was ? 'scale(1)' : 'scale(0.4)', opacity: was ? 1 : 0 },
                { transform: up ? 'scale(1.7)' : 'scale(0.5)', opacity: now ? 1 : 0, offset: turn },
                { transform: 'scale(1)', opacity: now ? 1 : 0 }
            ], timing);

            fill.animate([
                { transform: starFill(was) },
                { transform: starFill(now), offset: turn },
                { transform: starFill(now) }
            ], timing);
        };

        /*
         * The stage of the word in play, in its dot -- the owner's call, 2
         * November 2026: the figure alone (what it is was said in a tooltip
         * until 19 December 2026, when the owner took every tooltip out).
         * The dot of the word in play is grown to hold it (see view.dots).
         * For most of that day the figure stood over the middle of the
         * banner's top edge, on a box round the banner of its own.
         */

        let stageNow = null;

        // The translation, and the stage of the word it is of when given
        view.banner = (text, stage) => {
            if (!won && stage !== undefined) {
                stageNow = stage;
                stageInDot();
            }

            if (won) return;

            const el = translationEl();
            if (el) {
                el.textContent = text;
                fitTranslation(el);
            }
        };

        // Takes the letters already segmented and cased, not the word: the bar
        // and the board have to agree on what counts as one letter, and the one
        // way to be sure of that is to be given the same list.
        // The first still-closed box of the line, remembered while the bar is
        // built. Found here rather than searched for afterwards, because what
        // makes a box closed is a decision taken in this loop and nowhere else —
        // read back off the finished bar it would have to be guessed from a
        // colour.
        let firstClosed = null;

        /*
         * Puts the hand under that box — over the page rather than inside the
         * box, and smaller than the one the catalog puts on its buttons.
         *
         * A letter box is about twelve pixels across and sits on a bar of fixed
         * height, so a hand standing in one is a hand the bar cuts off at both
         * ends. Hung on the screen instead and placed over the box.
         *
         * Cleared first, so a bar rebuilt while a hand was on it does not leave
         * one behind on a node that has stopped existing.
         */
        const HINT_HAND = 34;

        view.pointAtClosed = () => {
            pointingHand.clear();
            if (firstClosed && !won) pointingHand.at(firstClosed, { into: host, size: HINT_HAND });
        };

        view.gathered = (targetLetters, collected, showHint) => {
            if (won) return;

            // Whether the heart at the end was there already -- see below
            const hadHeart = !!gatheredBar.querySelector('.snake-gathered-heart');

            gatheredBar.innerHTML = '';
            firstClosed = null;

            // The bar runs the way the word does, so the letter to go for next
            // is where its reader expects the next letter to be.
            gatheredBar.style.direction = isRtl(targetLetters.join('')) ? 'rtl' : 'ltr';

            /*
             * The speaker is there from the first frame, with every letter still
             * a "?", and it reads the line out loud without opening any of them.
             *
             * It costs a tenth of the round — see HEARD_COST — and the
             * dot says so the moment it is pressed, while what is finally
             * written down waits for the end: opening the letters is still the
             * greater shortcut, and still costs more.
             *
             * It used to wait until the line was whole, on the grounds that half
             * a word said out loud is not the word — true of the letters as they
             * are eaten, and beside the point for this, which says all of it
             * whatever has been found so far.
             *
             * It leads the line rather than trailing it, which is where a card,
             * a question and an option all keep theirs, and it rides inside the
             * bar rather than under it: the banner is a fixed 88.8px and a third
             * row would not fit in it.
             */
            const speakerHtml = speech.speakerHtml(targetLetters.join(''), sayLang, palette.sayIcon, SAY_LEAD);

            if (speakerHtml) {
                $(gatheredBar, speakerHtml).addEventListener('click', (e) => cb.onSayAll(e.currentTarget));
            }

            for (let i = 0; i < targetLetters.length; i++) {
                const char = targetLetters[i];

                /*
                 * A blank is the space between two words and nothing else: no
                 * box, no "?" standing in for it, nothing to reveal and nothing
                 * to say. It is not collected, so it is not a secret either —
                 * the line shows where one word ends from the first frame, and
                 * every "?" left in the bar is a letter that is out there to be
                 * eaten.
                 *
                 * Sized in em, and scaled by fitGathered along with the letters:
                 * a gap that kept its size while they shrank would end up wider
                 * than the words on either side of it.
                 */
                if (BLANK.test(char)) {
                    const gap = document.createElement('div');
                    gap.className = 'snake-gathered-space';
                    gap.style.cssText = `width: ${WORD_SPACE}em; font-size: ${BOX_SIZE}px;`;
                    gatheredBar.appendChild(gap);
                    continue;
                }

                const isCollected = i < collected;

                let color = palette.letterPending;
                let displayText = '?';
                let shown = false;

                if (isCollected) {
                    color = palette.letterCollected;
                    displayText = char;
                    shown = true;
                } else if (showHint) {
                    color = palette.letterHinted;
                    displayText = char;
                    shown = true;
                }

                const box = document.createElement('div');
                box.className = 'snake-gathered-box';

                // Which letter of the line this box is, because the boxes and
                // the letters are not the same list: a blank gets a gap and no
                // box, so by the second word the two have drifted apart. The
                // marks are asked for by letter, and this is how they are found.
                box.dataset.at = i;

                // Air only while it is a slot — see SLOT_AIR. A letter that is
                // open has nothing to be told apart from: it is part of a word.
                const air = shown ? '0' : SLOT_AIR;

                box.style.cssText = `display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: ${BOX_SIZE}px; line-height: ${BOX_LINE}; margin-inline: ${air}; color: ${color}; border-radius: 0.12em; transition: color 0.2s;`;

                box.textContent = displayText;

                // An open mark is drawn and left alone — worthSaying says why —
                // so it does not offer a pointer it cannot honour. Under a "?"
                // it is a box like any other and shows the answer like any
                // other: which letter is hiding there is exactly what the player
                // does not know yet.
                if (!shown || worthSaying(char)) {
                    box.style.cursor = 'pointer';

                    // What the click means depends on how much of the word is
                    // open, and the board is what knows that — the view only
                    // says where the click landed.
                    // Which of the two this press is, for the analytics: the
                    // class is the same either way -- see data-press in track.js.
                    box.dataset.press = shown ? 'say' : 'reveal';

                    box.addEventListener('click', () => cb.onLetterClick(i));
                }

                if (!shown && !firstClosed) firstClosed = box;

                gatheredBar.appendChild(box);
            }

            /*
             * And the line collected to its last letter has an empty heart
             * after it, the speaker's opposite number at the other end: the
             * heart to catch before the next word -- the owner's call, 2
             * November 2026. Every time the line is whole, the first time
             * round and when it is gone back over after the snake ran into
             * itself. Collected, and not opened: a line shown under its "?"
             * is still out there to be eaten. It swells in as it comes, as the
             * row does after the cloud (see barIn), and only then -- the bar
             * is built again for the voices arriving, and it is not new then.
             */
            if (collected >= targetLetters.length) {
                const heart = $(gatheredBar, heartToCatchHtml());

                if (!hadHeart && !still()) {
                    heart.animate([
                        { opacity: 0, scale: 0.4 },
                        { opacity: 1, scale: 1.15, offset: 0.6 },
                        { opacity: 1, scale: 1 }
                    ], { duration: BAR_POP, easing: 'ease-out' });
                }
            }

            fitGathered();
        };

        /*
         * The mark on what is being said, and the state needed to take it off
         * again.
         *
         * Each box remembers the colour it was wearing rather than being reset
         * to none: its colour is not decoration, it says whether that letter has
         * been collected, hinted or is still out there, and a mark that cleared
         * it would be answering a different question.
         *
         * Snake's own copy, like the ones in cards and the quiz. The three ask
         * the same thing of a tap and paint it over different furniture — faces
         * of a card, an option, a row of boxes half of which are still "?".
         */
        let lit = [];

        const boxAt = (index) => gatheredBar.querySelector(`.snake-gathered-box[data-at="${index}"]`);

        function hold(el) {
            lit.push({ el, colour: el.style.color });
        }

        view.unlight = () => {
            lit.forEach(({ el, colour }) => {
                el.style.background = '';
                el.style.color = colour;
            });
            lit = [];
        };

        // What a word of the line is filled with while it is being said — see
        // WORD_FILLS. One place, because the letter is filled from it too.
        const fillOf = (place) => tokens.stages()[WORD_FILLS[place % WORD_FILLS.length]];

        /*
         * One letter, filled behind it in the colour of the word it stands in.
         *
         * Filled rather than written in a colour, which is what this did for a
         * long time. Every box on this bar already carries a colour that means
         * something — mint collected, muted still out there, the given-away ones
         * their own — so a mark made of ink had to take that colour away to say
         * anything, and on a box that was coral already it said nothing at all.
         * The fill leaves the letter where it is and puts the mark behind it,
         * which is how the word and the line have always been marked.
         *
         * The word's own colour and not one of its own. A tap says the letter
         * and then the word it stands in: one gesture going deeper, so the mark
         * widens from the one box to all of them. A second colour there would
         * have been saying the second mark is about something else.
         */
        view.sayLetter = (index, place) => {
            view.unlight();

            const el = boxAt(index);
            if (!el) return;

            const stage = fillOf(place || 0);

            hold(el);
            el.style.background = stage.fill;
            el.style.color = stage.ink;
        };

        /*
         * Whole words, filled behind their letters.
         *
         * The boxes alone are the whole fill: the letters of a word touch, so
         * their backgrounds meet and the word comes out as one block. The fill
         * used to be carried sideways past each box with a pair of shadows,
         * because a gap between the letters broke a filled word into a row of
         * separate tiles; the gap has gone and taken the reason with it.
         *
         * What still separates one filled word from the next is the blank
         * between them, which is a box of its own and is never filled.
         */
        view.sayWords = (ranges) => {
            view.unlight();

            ranges.forEach(({ from, to, place }) => {
                const stage = fillOf(place);

                for (let at = from; at <= to; at++) {
                    const el = boxAt(at);
                    if (!el) continue;

                    hold(el);
                    el.style.color = stage.ink;
                    el.style.background = stage.fill;
                }
            });
        };

        view.setControlMode = (mode) => {
            controlMode = mode;

            // The offer has been answered -- taken or declined -- so it stops
            // being made, rather than sitting under the panel it summoned for
            // the rest of its two seconds.
            dropHint();
            renderControls();
        };

        /*
         * The confetti that comes down over a finished board.
         *
         * It rains: every piece starts above the top edge, falls the height of
         * the board and a bit more, and goes out the bottom. No burst, no
         * cannon — the shape of the thing is the falling, and anything thrown
         * reads as an explosion somewhere.
         *
         * Over the board rather than the banner, because it is the place the
         * work was done and by the time this runs it is the biggest empty thing
         * on the screen: the snake has stopped and the letters are all eaten.
         *
         * Fixed rather than absolute, and hung on nothing: a piece is above the
         * board before it is over it and below the board after, and an overlay
         * inside the layout would either clip it or push something. Fixed means
         * viewport coordinates, which is exactly what getBoundingClientRect
         * hands back, and means nothing on the screen moves an inch to make room.
         *
         * Two things keep it from being a curtain: they do not all set off at
         * once, and they do not all fall at the same speed. Either one alone
         * still reads as a single sheet coming down.
         *
         * The sky takes itself down when the last piece lands. The timer after it
         * is for the cases where no piece ever lands — animations turned off at
         * the system level, a tab that was in the background the whole time — and
         * removing a node twice costs nothing.
         */
        const CONFETTI = ['🎉', '🎊', '✨', '🎆', '🎇', '⭐', '🌟', '💫', '🥳', '🏆'];

        const PIECES = 44;
        const START_WINDOW = 900;
        const FALL_LEAST = 1500;
        const FALL_SPAN = 900;

        function fireworks() {
            // In the layout's pixels, because that is what the pieces are
            // placed with and the rect is measured outside the app's zoom —
            // see appScale.
            const board = svg && appRect(svg);
            if (!board || !board.width) return;

            const sky = $(host, `<div class="snake-confetti" style="position: fixed; left: 0; top: 0; width: 0; height: 0; pointer-events: none; z-index: 5;"></div>`);

            let falling = 0;
            const landed = () => { if (--falling <= 0) sky.remove(); };

            for (let i = 0; i < PIECES; i++) {
                // Spread across the width and then nudged, so the pieces cover
                // it without coming down in a row.
                const along = (i + Math.random()) / PIECES;

                const x = board.left + board.width * along;

                // Above the top edge by more than a piece is tall, so none of
                // them is seen waiting to start.
                const y = board.top - 40;

                // Far enough past the bottom edge that the last of it is out of
                // sight rather than stopping on the line.
                const fall = board.height + 80;

                const piece = $(sky, `<span class="snake-confetti-piece" style="position: absolute; left: ${Math.round(x)}px; top: ${Math.round(y)}px; margin-left: -0.5em; font-size: ${Math.round(15 + Math.random() * 14)}px; line-height: 1; will-change: transform, opacity; --dx: ${Math.round((Math.random() - 0.5) * board.width * 0.22)}px; --fall: ${Math.round(fall)}px; --sway: ${Math.round(6 + Math.random() * 14)}px; --spin: ${Math.round((Math.random() * 2 - 1) * 360)}deg; animation: snake-rain ${Math.round(FALL_LEAST + Math.random() * FALL_SPAN)}ms linear ${Math.round(Math.random() * START_WINDOW)}ms both;">${CONFETTI[i % CONFETTI.length]}</span>`);

                falling += 1;
                piece.addEventListener('animationend', landed, { once: true });
            }

            setTimeout(() => sky.remove(), START_WINDOW + FALL_LEAST + FALL_SPAN + 500);
        }

        // The setting app.css reads for the confetti, asked here for the motion
        // that is made in script rather than in a stylesheet
        const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

        /*
         * A crash, into the wrong letter or into the snake itself: the whole
         * board starts, once -- the owner's call, 2 November 2026. The board
         * is the svg, which stays put while the scene in it is drawn again.
         *
         * It came in the same day with the snake's back end coming off when
         * it ran into itself, a trial taken out again on 3 November, and what
         * came off trembled where it fell.
         *
         * The crown's is longer (see crownIn) and one shake throughout: the two
         * widest swings go on at the same pace and only the end dies away. Whole
         * shakes run back to back came to rest at every join, which the owner saw
         * as three shakes with pauses between them (6 November 2026). Stretching
         * one is no answer: the same shake at a third of the speed is a sway. Nor
         * is easing the long one as a whole, which crowds its swings in at the
         * start and leaves the end swaying.
         */
        const SHUDDER = 360;
        const SWINGS = ['-6px, 2px', '5px, -2px', '-4px, 1px', '3px, -1px', '-1px, 0px'];
        const SWINGS_IN_A_SHAKE = SWINGS.length + 1;    // and the way back to rest

        /*
         * By transform rather than by the translate property it was made with
         * at first: an old phone's browser did not know that one (Chrome
         * before 104) and left the board standing still -- the owner's phone,
         * 8 November 2026. The board has no transform of its own for this to
         * take the place of.
         */
        view.shudder = (times = 1) => {
            if (still() || !svg) return;

            const held = Array.from({ length: (times - 1) * SWINGS_IN_A_SHAKE }, (_, k) => SWINGS[k % 2]);
            const at = (swing) => `translate(${swing})`;

            svg.animate({ transform: [at('0px, 0px'), ...held.map(at), ...SWINGS.map(at), at('0px, 0px')] }, {
                duration: SHUDDER * times,
                easing: times > 1 ? 'linear' : 'ease-out'
            });
        };

        /*
         * A heart lost to a crash: the red one flies up out
         * of its link, growing, and dissolves, and the link wears the black one
         * from the first frame (the owner's design, 6 November 2026).
         *
         * Until then the heart stayed where it lay and blinked red and black
         * until the player set off, which the owner found too easy to miss.
         *
         * Over the board rather than on it: the board clips what it draws, and
         * a heart on the top row has nowhere else to go. It starts the size the
         * link carries it (12.3 against the 15.6 of heartHtml).
         */
        const HEART_LOSS_MS = 850;

        view.heartLost = (link) => {
            if (still()) return;

            const from = cellAt(link);

            launch(heartHtml(true), from.width, [
                { x: from.x, y: from.y, scale: 0.8, easing: 'ease-out' },
                { x: from.x, y: from.y - from.width * 1.3, scale: 2.6, offset: 0.45, easing: 'ease-in' },
                { x: from.x, y: from.y - from.width * 2.2, scale: 3.8, opacity: 0 }
            ], HEART_LOSS_MS);
        };

        /*
         * The strangers put out with a word (see DECOYS_FROM) going once it
         * is collected: one after another and quickly, the nearest the head
         * first, each swelling a little and shrinking away -- the owner's
         * call, 2 November 2026; until then they went all in the one frame.
         * The board has done with them already, and this is the view drawing
         * them a moment longer: written once, by the first frame after this,
         * and left to a stylesheet animation -- see view.draw. Started as far
         * back as the time gone by then, which is next to none.
         *
         * The gap between two shortens with more of them, so that however
         * many the stage put out they are all gone in well under a second.
         */
        const SWEEP_STEP = 45;
        const SWEEP_SPAN = 540;
        const SWEEP_FADE = 240;

        view.sweep = (letters, head) => {
            if (still() || !letters.length) return;

            const away = (l) => Math.hypot(l.x - head.x, l.y - head.y);
            const step = Math.min(SWEEP_STEP, SWEEP_SPAN / Math.max(1, letters.length - 1));
            const order = [...letters].sort((a, b) => away(a) - away(b));

            sweep = {
                letters: order.map((l, k) => ({ char: l.char, x: l.x, y: l.y, after: k * step })),
                at: performance.now(),
                lasts: (order.length - 1) * step + SWEEP_FADE
            };
        };

        /*
         * The end of the session, told on the dots: a crest of gold runs along
         * them and back — for as long as the screen is up when the star came
         * out full, and SWAY_PLAIN times there and back when it did not. A
         * session that won the star goes on being celebrated; one that did
         * not is told it is over, and then left in peace.
         *
         * The same light the answers sent towards the star — see view.wave —
         * but over every dot, and with no star at the end of it to arrive at,
         * so it turns round and comes back. In the star's gold whatever the
         * star came to: what it says is that the session is over, and every
         * dot has an answer of its own colour already.
         *
         * Drawn as one repeating animation per dot rather than as waves sent
         * one after another. A wave sent off the end of the last one would
         * reach the dot next to the turn while that dot is still lit from the
         * way out, and the second animation starts from dark — the dots by the
         * ends would flicker. Here the crest is a position along the row, going
         * there and back at an even pace, and each dot is lit by how near it
         * is, so a dot by the turn simply stays lit while the crest goes past
         * and comes back. Each lights over its own colour and returns to it.
         *
         * Not with reduced motion: motion that never stops is exactly what
         * that setting is set against — see app.css.
         */
        const SWAY_STEP = 90;
        const SWAY_REACH = 1.6;
        const SWAY_FRAMES = 48;
        const SWAY_PLAIN = 5;

        function sway(times) {
            const dotsEl = header && header.querySelector('#snake-dots');
            const dots = dotsEl ? [...dotsEl.children] : [];
            if (!dots.length || still()) return;

            const span = Math.max(1, dots.length - 1);

            dots.forEach((dot, i) => {
                const own = dot.style.background;
                const frames = [];

                for (let f = 0; f <= SWAY_FRAMES; f++) {
                    const offset = f / SWAY_FRAMES;
                    const crest = span * (1 - Math.abs(1 - 2 * offset));
                    const lit = Math.max(0, 1 - Math.abs(crest - i) / SWAY_REACH);

                    frames.push({
                        offset,
                        background: `color-mix(in srgb, ${palette.star} ${Math.round(lit * 100)}%, ${own})`,
                        transform: `scale(${1 + 0.4 * lit})`
                    });
                }

                dot.animate(frames, { duration: 2 * span * SWAY_STEP, iterations: times });
            });
        }

        /*
         * The end of the session, told in the banner: "You won!" and, under
         * it, what the session achieved, arriving one after another -- the
         * crown, the record, the star, the goblet, in that order. The owner's
         * design, 27 October 2026. Before it the banner said "Victory! Snake
         * completed!" between two emoji over a Dictionary button, and a full
         * star came down to the middle of the board and stayed there, a second
         * way out; the button went, and the star goes on from the middle of
         * the board to the banner.
         *
         * When the last of them is in, what to do next. With the crown the
         * snake has nowhere left to grow: the banner beckons, and a press
         * anywhere on it is the way out, to the catalog. Without it the row
         * has a button at each end -- back to the catalog on the left, "Grow
         * more" on the right (see growMore in render) -- and the hand points
         * at the one and the other in turn, for the choice is the player's;
         * a press anywhere else does nothing then. The owner's design, 3
         * November 2026.
         *
         * Every prize has its moment over the middle of the board first, big:
         * it comes out there, shines once, and only then goes down into its
         * place in the banner. The record's medal and the star fly out of the
         * header to get there; the crown and the goblet come up in the middle
         * and are filled there, by what flies into them from the board.
         *
         * `result` is what the session settled -- see settle:
         *
         *   crown   the board filled to its last cell as a word arrived. The
         *           letters on the board turn into crowns, and the crowns fly up
         *           into the outline and fill it, a share each.
         *   record  the session beat the set's record for length, and the
         *           length in the header has been a medal since -- see
         *           view.draw. The medal is what flies.
         *   star    whether it is full, and `starLevel`, how far it came.
         *   hearts  the links of the snake that carry a red heart, and
         *   goblet  whether there are enough of them to fill it -- see
         *           GOBLET_HEARTS. They fly out of the snake into it one by
         *           one, each filling it a ninth, and past the ninth they heap
         *           it over the brim. The black hearts stay where they are.
         *
         * The crown and the record are there only when they were won; the
         * star and the goblet always, and when they are not full they come
         * as far as they got, shine not, and stand in the row see-through,
         * flickering -- the owner's call, 3 November 2026. Until then they
         * were there only when full, and a goblet that was not went up in
         * smoke over the board, after the black hearts had filled it on in
         * black.
         *
         * Every place in the row is laid out at once and hidden, so that
         * nothing already there moves when the next one arrives.
         *
         * With reduced motion nothing flies, shines or flickers: the prizes
         * are simply there.
         */

        /*
         * A prize in the banner is a badge: the shape in the medal's gold (the
         * owner's gold, 27 October 2026). Drawn on a grid of 52 by 46, which is
         * its size in the banner: the 24 grid the shape is drawn on, as tall as
         * the badge and centred across it.
         *
         * Until 6 November 2026 the shape was 1.4 times that grid, across the
         * top, over a plate with its name across the foot: FULL BOARD, FLAWLESS
         * and FULL HEALTH. The owner took the names off, and the shape took the
         * room, so that a prize stands in the row as large as it did.
         */
        const BADGE_W = 52;
        const BADGE_H = 46;
        const SHAPE_SCALE = BADGE_H / 24;
        const SHAPE_LEFT = (BADGE_W - 24 * SHAPE_SCALE) / 2;

        /*
         * The record's medal: a square of the prize gold with its corners
         * rounded, the shape it has had from the first -- the owner's call,
         * 2 November 2026, after most of a day of the foot of the tile's
         * shield instead (its ribbon without the tails, a guitar pick to look
         * at): first a pick of its own, then the tile's very shape, and
         * neither sat well. The tile in the catalog carries the same medal
         * since, on its ribbon -- see snake/icon.js. Drawn on 44 by 44, its
         * size in the banner.
         */
        const MEDAL_W = 44;
        const MEDAL_H = 44;
        const MEDAL_FACE = 'x="2.5" y="2.5" width="39" height="39" rx="11"';

        // Where its two lines stand, and how big their figures are -- three
        // figures a size down
        const MEDAL_TOP = 15;
        const MEDAL_FOOT = 30.5;
        const medalFigure = (value, two, three) => (String(value).length > 2 ? three : two);

        const PRIZE_GAP = 10.2;

        // How much of the board's width a prize takes over the middle of it.
        const BADGE_SHARE = 0.32;
        const MEDAL_SHARE = 0.36;

        // The navy the snake's eyes are filled with: the gold is pale, and the
        // page's own ink is pale too in the dark theme.
        const MEDAL_INK = '#0f2b3c';

        const PRIZE_BEAT = 500;     // "You won!" on its own, before a first prize other than the crown
        const ARRIVE = 1200;        // out of the header to the middle of the board
        const POP_IN = 520;         // or up in the middle of it
        const SHINE = 900;
        const DEPART = 650;         // down into the banner
        const FILLED_REST = 250;
        const PRIZE_TURN = 144;
        const CROWN_SHUDDERS = 3;   // the board shakes this many crashes' worth as it comes
        const CROWN_TURN = 600;     // the letters, still letters, before they turn
        const CROWN_WAIT = 600;     // and crowns, before they go up
        const CROWN_GAP = 90;
        const CROWN_FLIGHT = 700;
        /*
         * The hearts into the goblet, about twice as fast as they were at first
         * (350, 260 and 650, with 800 before the black ones) -- the owner's
         * call, 28 October 2026: nine hearts took three seconds to pour, and
         * the ending is no place to wait. A snake grown on and on carries
         * more than that, and the gap between two shortens so that however
         * many there are they are poured in HEARTS_SPAN.
         */
        const HEART_WAIT = 150;
        const HEART_GAP = 110;
        const HEART_FLIGHT = 450;
        const HEARTS_SPAN = 1600;
        const BANNER_BEAT = 1600;

        /*
         * How long the hand stays on one of the two buttons before it goes to
         * the other, and its nudge (hand-nudge in app.css) made to fit in it:
         * the two blink in turn, as a language picked twice does in the
         * catalog -- the owner's call, 9 November 2026. It was 1500, the
         * nudge's own length, from 3 November.
         */
        const CHOICE_TURN = 300;

        /*
         * How see-through a prize short of full stands in the row, from and
         * to as it flickers, and how long one flicker takes: down once and up
         * once, evenly. It went down twice in a beat of 1700, a deep dip and a
         * shallow one, and read as blinking in pairs; then once in 2400; then
         * in step with the hand, 1500 (the owner, all on 3 November 2026). The
         * hand went to 300 on 9 November and the flicker stayed: five of the
         * hand's turns, still on its beat, where one of them would be a strobe.
         */
        const DIM_LOW = 0.25;
        const DIM_HIGH = 0.6;
        const DIM_BEAT = CHOICE_TURN * 5;

        // The two buttons, one either end of the row: the same size and the
        // same coral, so that the row stands even about the prizes -- the
        // owner's call, 3 November 2026; "Grow more" on two lines to fit.
        // As wide as a badge, and a little less tall.
        const CHOICE_W = BADGE_W;
        const CHOICE_H = 44;

        /*
         * The crown and the goblet, on the 24 grid the star is drawn on, each as
         * the outline that is filled and the box the gold is measured against
         * -- the same pair the star has in STAR_PATH and STAR_BOX. The crown's
         * band is a second shape in the same path, so the gold rises through
         * both. The goblet's handles are drawn and never filled: gold rising
         * through two thin hoops reads as the cup leaking.
         *
         * And the goblet's heap: the gold over its brim, for the hearts past
         * the ninth (see GOBLET_HEARTS) -- a mound standing on the rim, risen
         * from it as the gold rises in the cup. Up to half a cell's height
         * over the brim, which keeps it inside the badge.
         */
        const CROWN = {
            path: 'M4.2 17.8 2.8 8.6 8.1 12.1 12 4.6 15.9 12.1 21.2 8.6 19.8 17.8ZM4.2 19.4H19.8V21.2H4.2Z',
            box: { x: 2.8, y: 4.6, width: 18.4, height: 16.6 }
        };

        const GOBLET = {
            path: 'M6.5 3.5H17.5V8.5A5.5 5.5 0 0 1 13.1 13.9V17.2H15.4Q16.6 17.2 16.6 18.4V20.5H7.4V18.4Q7.4 17.2 8.6 17.2H10.9V13.9A5.5 5.5 0 0 1 6.5 8.5Z',
            handles: 'M6.6 5.4H4.9Q3.2 5.4 3.4 7.3 3.7 9.6 7.3 10.6M17.4 5.4H19.1Q20.8 5.4 20.6 7.3 20.3 9.6 16.7 10.6',
            box: { x: 6.5, y: 3.5, width: 11, height: 17 },
            heap: 'M6.5 3.5C7.6 -0.6 16.4 -0.6 17.5 3.5Z'
        };

        const STAR = { path: STAR_PATH, box: STAR_BOX };

        // How far the heap has risen with `over` hearts past the ninth: half
        // of it with the first, and a tenth more with each after that
        const heapOf = (over) => (over > 0 ? Math.min(1, 0.4 + over * 0.1) : 0);

        const SHAPES = { crown: CROWN, goblet: GOBLET, star: STAR };

        /*
         * The header's star is the whole of its 24 grid, and so is a badge's --
         * so a star leaving the header starts its flight as a badge scaled to
         * put its star exactly on the one it leaves.
         */
        const STAR_FIT = { size: 24 * SHAPE_SCALE, dy: 0, total: BADGE_H };
        const MEDAL_FIT = { size: MEDAL_W, dy: 0, total: MEDAL_H };

        // The medal's gold, which every prize is filled with: pale at the
        // top, the star's own gold, deeper at the foot.
        const goldStops = () => `<stop offset="0" stop-color="#ffe7a0" /><stop offset="0.6" stop-color="${palette.star}" /><stop offset="1" stop-color="#e3a51c" />`;

        const GLINT_STOPS = '<stop offset="0" stop-color="#ffffff" stop-opacity="0" /><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.8" /><stop offset="1" stop-color="#ffffff" stop-opacity="0" />';

        const RISES = 'transform-box: fill-box; transform-origin: 50% 100%;';

        // Ids inside a drawing have to be unique on the page, and one prize is
        // drawn twice at once -- in flight, and in its place in the banner.
        let drawn = 0;

        /*
         * A badge, gold to `level` from the bottom up -- see starHtml, and why
         * the gold is a clipped rectangle -- and over it the glint a prize
         * shines with in the middle of the board. The goblet's heap risen to
         * `heap` of its height (see heapOf).
         */
        function badgeSvg(kind, level, heap) {
            const shape = SHAPES[kind];
            const id = 'snake-won-' + (++drawn);
            const { x, y, width, height } = shape.box;
            const edge = palette.starEdge;

            return `<svg viewBox="0 0 ${BADGE_W} ${BADGE_H}" width="100%" height="100%" aria-hidden="true" style="display: block; overflow: visible;">
                <defs>
                    <linearGradient id="${id}-gold" x1="0" y1="0" x2="0" y2="1">${goldStops()}</linearGradient>
                    <linearGradient id="${id}-glint" x1="0" y1="0" x2="1" y2="0">${GLINT_STOPS}</linearGradient>
                    <clipPath id="${id}-shape"><path d="${shape.path}" /></clipPath>
                </defs>
                <g transform="translate(${SHAPE_LEFT} 0) scale(${SHAPE_SCALE})">
                    <g clip-path="url(#${id}-shape)">
                        <rect class="snake-won-fill" x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${id}-gold)" style="${RISES} transform: scaleY(${level}); transition: transform 0.3s ease-out;" />
                        <rect class="snake-won-glint" data-travel="${width + 12}" x="${x - 8}" y="${y - 4}" width="6" height="${height + 8}" fill="url(#${id}-glint)" style="transform-box: fill-box; transform-origin: center; transform: skewX(-20deg); opacity: 0;" />
                    </g>
                    ${shape.heap ? `<path class="snake-won-heap" d="${shape.heap}" fill="url(#${id}-gold)" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round" style="${RISES} transform: scaleY(${heap || 0}); transition: transform 0.3s ease-out;" />` : ''}
                    <path class="snake-won-edge" d="${shape.path}" fill="none" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round" />
                    ${shape.handles ? `<path class="snake-won-edge" d="${shape.handles}" fill="none" stroke="${edge}" stroke-width="1.6" stroke-linecap="round" />` : ''}
                </g>
            </svg>`;
        }

        /*
         * The record's medal, in the prize gold: the length on top and MAX
         * under it, the way the medal on the tile in the catalog says it --
         * the owner's call, 2 November 2026; MAX was on top and the figure
         * under it until then. The same drawing in the header while the snake
         * is as long as the record, in flight, and in the banner.
         */
        function medalSvg(value) {
            const id = 'snake-won-' + (++drawn);

            return `<svg viewBox="0 0 ${MEDAL_W} ${MEDAL_H}" width="100%" height="100%" aria-hidden="true" style="display: block; overflow: visible;">
                <defs>
                    <linearGradient id="${id}-gold" x1="0" y1="0" x2="0" y2="1">${goldStops()}</linearGradient>
                    <linearGradient id="${id}-glint" x1="0" y1="0" x2="1" y2="0">${GLINT_STOPS}</linearGradient>
                    <clipPath id="${id}-face"><rect ${MEDAL_FACE} /></clipPath>
                </defs>
                <rect ${MEDAL_FACE} fill="url(#${id}-gold)" stroke="${palette.starEdge}" stroke-width="1.6" />
                <text x="22" y="${MEDAL_TOP}" text-anchor="middle" dominant-baseline="central" font-size="${medalFigure(value, 18, 14.5)}" font-weight="800" fill="${MEDAL_INK}" style="font-variant-numeric: tabular-nums;">${value}</text>
                <text x="22" y="${MEDAL_FOOT}" text-anchor="middle" dominant-baseline="central" font-size="10.5" font-weight="800" letter-spacing="0.6" fill="${MEDAL_INK}">MAX</text>
                <g clip-path="url(#${id}-face)">
                    <rect class="snake-won-glint" data-travel="${MEDAL_W + 12}" x="-6" y="-2" width="8" height="${MEDAL_H + 4}" fill="url(#${id}-glint)" style="transform-box: fill-box; transform-origin: center; transform: skewX(-20deg); opacity: 0;" />
                </g>
            </svg>`;
        }

        // A letter of a full board as a crown, and the crown that flies from
        // it: the same drawing, so the one that leaves is the one that stood.
        const crownSvg = () => `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" style="display: block; overflow: visible;"><path d="${CROWN.path}" fill="${palette.star}" stroke="${palette.starEdge}" stroke-width="1.4" stroke-linejoin="round" /></svg>`;

        const CROWN_ON_CELL = 0.72;

        function crownOn(cx, cy) {
            const scale = cellSize * CROWN_ON_CELL / 24;
            const { x, y, width, height } = CROWN.box;
            const left = cx - (x + width / 2) * scale;
            const top = cy - (y + height / 2) * scale;

            return `<path d="${CROWN.path}" transform="translate(${left} ${top}) scale(${scale})" fill="${palette.star}"
                stroke="${palette.starEdge}" stroke-width="1.4" stroke-linejoin="round" />`;
        }

        // The heart a link carries, flying: the drawing the board has of it (see heartAt).
        const heartHtml = (red) => `<span style="display: flex; align-items: center; justify-content: center; width: 100%; height: 100%;"><svg width="${HEART_FLYING}" height="${HEART_FLYING}" viewBox="0 0 ${HEART_FLYING} ${HEART_FLYING}" aria-hidden="true" style="display: block; overflow: visible;">${heartAt(red, HEART_FLYING, 0, 0)}</svg></span>`;

        /*
         * Where a fixed box with left and top at nought actually lands.
         *
         * Not always the corner of the window: until 26 October 2026 a tab
         * kept a scrollbar's width spare on both sides of the page
         * (scrollbar-gutter, since gone with the scrollbars -- see app.css),
         * and fixed was measured from inside it. Taken for the corner, the
         * star stood fifteen pixels right of the middle of the board
         * everywhere but the popup. Still measured: whatever else comes to
         * stand there, the probe sees it.
         */
        const fixedOrigin = () => {
            const probe = $(host, '<div style="position: fixed; left: 0; top: 0; width: 0; height: 0;"></div>');
            const at = appRect(probe);
            probe.remove();
            return at;
        };

        const centreOf = (el) => {
            const box = appRect(el);
            return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width, height: box.height };
        };

        // A cell of the board on the screen: its middle and its width. Inside
        // the board's one-pixel border, which the viewBox does not count.
        const cellAt = (cell) => {
            const box = appRect(svg);
            const unit = (box.width - 2) / boardSide * cellSize;
            return { x: box.left + 1 + (cell.x + 0.5) * unit, y: box.top + 1 + (cell.y + 0.5) * unit, width: unit };
        };

        /*
         * Something flying over the screen by way of `frames`: where its middle
         * is, how big it is against `size` and how far it is turned, in the
         * layout's pixels, which is what appRect measures in -- see fireworks.
         *
         * The box is fixed, with its middle on the corner of the window, and
         * every frame is a translation from there: one box for a flight across
         * the board, and nothing in the layout moved to make room. Gone when
         * it lands.
         */
        function launch(html, size, frames, duration) {
            const origin = fixedOrigin();
            const flyer = $(host, `<div class="snake-flyer" aria-hidden="true" style="position: fixed; z-index: 7; left: ${-origin.left - size / 2}px; top: ${-origin.top - size / 2}px; width: ${size}px; height: ${size}px; pointer-events: none; will-change: transform;">${html}</div>`);

            const flight = flyer.animate(frames.map(f => ({
                offset: f.offset === undefined ? null : f.offset,
                easing: f.easing || 'ease-in-out',
                opacity: f.opacity === undefined ? 1 : f.opacity,
                transform: `translate(${f.x}px, ${f.y}px) scale(${f.scale}) rotate(${f.turn || 0}deg)`
            })), { duration, fill: 'forwards' });

            return flight.finished.then(() => flyer.remove(), () => flyer.remove());
        }

        /*
         * A prize over the middle of the board, at its full size there: a
         * fixed box centred on the board, which everything after -- coming in,
         * shining, going down to the banner -- moves by transforms from where
         * it stands. Its middle is kept, because that is where the crowns and
         * the hearts are aimed.
         */
        function stage(html, width, height) {
            const board = appRect(svg);
            const origin = fixedOrigin();
            const centre = { x: board.left + board.width / 2, y: board.top + board.height / 2 };

            const el = $(host, `<div class="snake-won-stage" aria-hidden="true" style="position: fixed; z-index: 6; left: ${centre.x - origin.left - width / 2}px; top: ${centre.y - origin.top - height / 2}px; width: ${width}px; height: ${height}px; pointer-events: none; will-change: transform;">${html}</div>`);

            return { el, centre, width, height };
        }

        function badgeStage(kind, level) {
            const width = appRect(svg).width * BADGE_SHARE;
            return stage(badgeSvg(kind, level), width, width * BADGE_H / BADGE_W);
        }

        // Up out of nothing in the middle of the board: the crown and the goblet.
        function popIn(at) {
            return at.el.animate([
                { transform: 'scale(0.2)', opacity: 0, easing: 'ease-out' },
                { transform: 'scale(1.12)', opacity: 1, offset: 0.6, easing: 'ease-in-out' },
                { transform: 'scale(1)', opacity: 1 }
            ], { duration: POP_IN }).finished;
        }

        /*
         * Out of the header, from `from` to the middle of the board: the medal
         * and the star. `fit` says which part of the prize the thing in the
         * header is -- see STAR_FIT -- so the flight starts with that part
         * exactly over it.
         *
         * The star turns as it comes, by two fifths of a turn: a five-pointed
         * star looks the same every fifth of one, so a whole turn read as five
         * of them and the star seemed to spin. From minus two fifths to nought
         * rather than from nought on: two fifths is upright only nearly -- the
         * star is not quite regular, and it turns about the middle of its box
         * rather than its own centre -- and a flight ending there let go of a
         * star that jumped to where it stands unturned. The mismatch is at the
         * start, where the star is the size of a dot.
         */
        function arriveFrom(at, from, turn, fit) {
            const start = centreOf(from);
            const unit = at.height / fit.total;
            const scale = start.width / (fit.size * unit);
            const dx = start.x - at.centre.x;
            const dy = start.y + fit.dy * unit * scale - at.centre.y;

            return at.el.animate([
                { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(${-turn}deg)`, easing: 'ease-in-out' },
                { transform: 'translate(0px, 0px) scale(1.12) rotate(0deg)', offset: 0.8, easing: 'ease-out' },
                { transform: 'translate(0px, 0px) scale(1) rotate(0deg)' }
            ], { duration: ARRIVE }).finished;
        }

        /*
         * Its moment: a glow that swells and fades, a little growth with it,
         * and a glint across the gold.
         */
        function shine(at) {
            const glint = at.el.querySelector('.snake-won-glint');

            if (glint) {
                glint.animate([
                    { transform: 'translateX(0px) skewX(-20deg)', opacity: 1 },
                    { transform: `translateX(${glint.dataset.travel}px) skewX(-20deg)`, opacity: 1 }
                ], { duration: SHINE * 0.7, delay: SHINE * 0.15, easing: 'ease-in-out' });
            }

            return at.el.animate([
                { filter: 'drop-shadow(0 0 0px rgba(255, 214, 92, 0))', scale: 1 },
                { filter: 'drop-shadow(0 0 18px rgba(255, 214, 92, 0.9))', scale: 1.06, offset: 0.5 },
                { filter: 'drop-shadow(0 0 0px rgba(255, 214, 92, 0))', scale: 1 }
            ], { duration: SHINE, easing: 'ease-in-out' }).finished;
        }

        // And down into its place in the banner, where it is shown instead --
        // see arrive
        function depart(at, place, dim) {
            const to = centreOf(place);

            return at.el.animate([
                { transform: 'translate(0px, 0px) scale(1)' },
                { transform: `translate(${to.x - at.centre.x}px, ${to.y - at.centre.y}px) scale(${to.height / at.height})` }
            ], { duration: DEPART, easing: 'ease-in-out', fill: 'forwards' }).finished
                .then(() => { at.el.remove(); arrive(place, dim); }, () => at.el.remove());
        }

        // A pause in the ending, on the clock that owns every wait the game
        // makes: leaving the screen clears it, and the ending stops there.
        const wait = (ms) => new Promise(done => clock.after(ms, done));

        // A prize shown in its place, with the swell the dots set off with --
        // and `dim`, short of full, see-through and flickering (see dimmed).
        function arrive(place, dim) {
            place.style.visibility = 'visible';
            if (dim) dimmed(place);
            if (!still()) place.animate(beckon(1.3), { duration: BECKON_MS, easing: 'ease-out' });
        }

        /*
         * A star or a goblet short of full, in its place: there, so that what
         * is still to fill is seen, and see-through, flickering unevenly as a
         * light does that is not quite on -- for as long as the screen is up.
         * Standing still with reduced motion, half-way between the two.
         */
        function dimmed(place) {
            place.style.opacity = String((DIM_LOW + DIM_HIGH) / 2);
            if (still()) return;

            place.animate([
                { opacity: DIM_HIGH },
                { opacity: DIM_LOW },
                { opacity: DIM_HIGH }
            ], { duration: DIM_BEAT, iterations: Infinity, easing: 'ease-in-out' });
        }

        function fillTo(el, level) {
            const gold = el.querySelector('.snake-won-fill');
            if (gold) gold.style.transform = `scaleY(${level})`;
        }

        // The gold over the goblet's brim -- see GOBLET -- risen to `level`
        function heapTo(el, level) {
            const heap = el.querySelector('.snake-won-heap');
            if (heap) heap.style.transform = `scaleY(${level})`;
        }

        function bump(el) {
            el.animate([{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], { duration: 220, easing: 'ease-out' });
        }

        // The banner, once everything is in: the whole of it is what to press.
        function beckonBanner() {
            if (still()) return;

            hintBanner.animate([
                { scale: 1 },
                { scale: 1.04, offset: 0.12 },
                { scale: 0.99, offset: 0.26 },
                { scale: 1, offset: 0.4 },
                { scale: 1 }
            ], { duration: BANNER_BEAT, iterations: Infinity, easing: 'ease-in-out' });
        }

        /*
         * A new word, dealt onto the board out of a cloud -- the owner's call,
         * 30 October 2026. A cloud with the translation in it billows up in
         * the middle of the board and flies up to the banner, getting smaller
         * as it goes and shooting the word's letters out to their cells; at
         * the banner it melts away and leaves the translation there as the
         * banner's own text. The point is where the translation is first
         * seen: on the board, which is where the eye is, rather than above
         * it, where it changed while the eye was on the snake. Until then the
         * letters were simply there.
         *
         * The same day, before the cloud, it was the banner itself that came
         * down to the middle of the board and went back up with the letters
         * coming out of it. It covered most of the board for a second and a
         * half, which grated, and the eye went past the words in it all the
         * same (the owner). The cloud is a third of that, and it is moving
         * nearly all the time it is up.
         *
         * In the banner's colours, so that what arrives there reads as a
         * piece of it coming home; and its text is the banner's, the same
         * size and wrapped at the same width -- grown at the start and
         * brought down on the way -- so that it lands as the very text it
         * turns into, which has been waiting under it unseen.
         *
         * The banner is empty while the cloud is up, the row of "?" and its
         * speaker included, and the cloud's puffs fade as its words pass the
         * middle of the banner: over a banner of its own colour it is then
         * the words alone coming in to land. Once they have, the row comes
         * back a piece at a time -- the owner's call, the same day.
         *
         * No outline round the puffs: the owner took it off on 2 November
         * 2026. It was a hairline of the board's border colour, drawn as a
         * shadow round the whole of them so that it did not cross where they
         * overlap.
         *
         * The letters go in no order the word has, and from the middle of the
         * cloud: a letter that left first would say it is the first to be
         * eaten, which is the one thing the board asks. They come out from
         * behind it, which is what makes them shot rather than dropped.
         *
         * The cloud billows all the way, and its words keep still: the puffs
         * swell each on its own, and nothing that moves the words but the
         * flight itself -- the owner's call, 30 October 2026. For a while the
         * whole of it, words and all, started at every letter it shot, which
         * on the way up was words shaking; and for an hour after that it was
         * kept still on the way up altogether, which took the billowing away
         * with the shaking.
         *
         * `done` once every letter is down; at once with reduced motion, where
         * the letters are there from the start. The board is held until then
         * -- see `dealing` in render -- because a step taken under letters
         * still in the air is a step on a board nobody can see yet.
         */
        const CLOUD_FORM = 520;
        // The pause between the cloud being whole and its setting off: 400
        // until the owner asked for less, the same day
        const CLOUD_READ = 150;
        const CLOUD_RISE = 1000;
        const CLOUD_SHED = 200;
        const DEAL_FLY = 480;

        // The way up, eased, as the four numbers of its cubic-bezier: the
        // moment the words pass the middle of the banner is worked out from
        // them -- see easedAt
        const RISE_EASE = [0.45, 0, 0.25, 1];

        // The row of the banner coming back after the words: a piece every
        // BAR_STEP, each swelling in over BAR_POP
        const BAR_STEP = 70;
        const BAR_POP = 260;

        /*
         * The share of the way up the letters are shot over, one after
         * another: the first third, so that the last of them is down, and the
         * board is let go (see view.deal), while the cloud is still on its
         * way. It was 0.7 to begin with, and the board was held through the
         * whole of the way up and a little past it -- too long, the owner
         * said, 30 October 2026.
         */
        const DEAL_SPREAD = 0.35;

        // How much bigger than the banner's text the cloud's starts out, and
        // how much of the board's width the cloud may take while it is
        const CLOUD_GROWN = 1.5;
        const CLOUD_ROOM = 0.8;

        // The air round the text, inside the cloud's body
        const CLOUD_PAD_X = 16;
        const CLOUD_PAD_Y = 10;

        // A letter flying, drawn the way the board draws it on a cell
        const letterSvg = (char) => `<svg viewBox="0 0 ${cellSize} ${cellSize}" width="100%" height="100%" aria-hidden="true" style="display: block; overflow: visible;">${glyph(char, cellSize / 2, cellSize / 2, LETTER_PX, palette.boardLetter, 'bold')}</svg>`;

        /*
         * The cloud's shape, in a box `w` by `h` round its text: a pill the
         * size of the box, and puffs standing out of it -- along the top,
         * smaller along the bottom, and one at each end. A little different
         * every time, as a cloud is.
         */
        function puffsOf(w, h) {
            const out = [{ x: 0, y: 0, w, h }];
            const puff = (cx, cy, d) => out.push({ x: cx - d / 2, y: cy - d / 2, w: d, h: d });
            const jitter = () => (Math.random() - 0.5) * h * 0.2;

            const across = Math.max(2, Math.round(w / (h * 0.9)));

            for (let i = 0; i < across; i++) puff(w * (i + 0.5) / across + jitter(), h * 0.28, h * (0.85 + Math.random() * 0.35));
            for (let i = 1; i < across; i++) puff(w * i / across + jitter(), h * 0.8, h * (0.6 + Math.random() * 0.2));

            puff(h * 0.3, h * 0.55, h * 0.9);
            puff(w - h * 0.3, h * 0.55, h * 0.9);

            return out;
        }

        /*
         * When an animation eased by `ease` has gone `share` of its way, as a
         * share of its time. The curve runs from 0,0 to 1,1 through the two
         * points it is given; it goes one way only, so halving finds the
         * point on it at that height, and the time is how far along it is.
         */
        function easedAt(share, ease) {
            const [x1, y1, x2, y2] = ease;
            const along = (a, b, s) => 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;

            let low = 0;
            let high = 1;

            for (let i = 0; i < 30; i++) {
                const mid = (low + high) / 2;
                if (along(y1, y2, mid) < share) low = mid;
                else high = mid;
            }

            return along(x1, x2, (low + high) / 2);
        }

        // The banner's row, back a piece at a time once the words are in
        function barIn() {
            const pieces = [...gatheredBar.children];

            gatheredBar.style.visibility = '';
            pieces.forEach((piece, k) => piece.animate([
                { opacity: 0, scale: 0.4 },
                { opacity: 1, scale: 1.15, offset: 0.6 },
                { opacity: 1, scale: 1 }
            ], { duration: BAR_POP, delay: k * BAR_STEP, easing: 'ease-out', fill: 'backwards' }));
        }

        // Numbers the deals, so that only the latest has a say -- see view.deal
        let deals = 0;

        view.deal = (letters, done) => {
            const coming = letters.map((letter, at) => at).filter(at => !letters[at].isEaten);
            const text = translationEl();
            if (still() || won || !coming.length || !text) return done();

            /*
             * Still the screen it was dealt on, and still the latest deal on
             * it. The board is let go with the letters down and the cloud
             * still on its way up, and a word can be won in that time -- the
             * session with it, or the next word dealt -- which must not have
             * its banner shown, its letters let out or its board let go by a
             * cloud that belongs to the word before. That cloud goes all the
             * same (see land).
             */
            const mine = showing;
            const dealt = ++deals;
            const alive = () => mine === showing && dealt === deals;

            undealt = new Set(coming);
            redraw();

            // What the cloud turns into, waiting under where it will land, and
            // the rest of the banner gone until it has -- see barIn. Hidden
            // on the bar rather than on its pieces, because the bar is built
            // again whenever the voices arrive, and on the first word of a
            // session that can be while the cloud is up.
            text.style.opacity = '0';
            gatheredBar.style.visibility = 'hidden';

            // To the fraction of a pixel, and a hair over: offsetWidth rounds,
            // and "thank you" in a box the fraction narrower than its own
            // wrapped to "thank" with "you" cut off under it. The hair is for
            // the zoom the rect is divided back out of, which can leave it a
            // rounding short of the same thing again.
            const box = appRect(text);
            const tw = box.width + 0.25;
            const th = box.height;
            const w = tw + 2 * CLOUD_PAD_X;
            const h = th + 2 * CLOUD_PAD_Y;

            const board = appRect(svg);
            const origin = fixedOrigin();
            const centre = { x: board.left + board.width / 2, y: board.top + board.height / 2 };

            // The puffs at the ends stand out of the box by a sixth of its
            // height on each side
            const grown = Math.max(1, Math.min(CLOUD_GROWN, board.width * CLOUD_ROOM / (w + h * 0.3)));

            const cloud = $(host, `<div class="snake-deal-cloud" aria-hidden="true" style="position: fixed; z-index: 8; left: ${centre.x - origin.left - w / 2}px; top: ${centre.y - origin.top - h / 2}px; width: ${w}px; height: ${h}px; pointer-events: none; transform: scale(${grown}); will-change: transform;">
                <div class="snake-deal-body" style="position: absolute; top: 0; right: 0; bottom: 0; left: 0;">
                    <div class="snake-deal-edges" style="position: absolute; top: 0; right: 0; bottom: 0; left: 0;">
                        ${puffsOf(w, h).map(p => `<span class="snake-deal-puff" style="position: absolute; left: ${p.x}px; top: ${p.y}px; width: ${p.w}px; height: ${p.h}px; border-radius: ${Math.min(p.w, p.h) / 2}px; background: ${palette.hintBg};"></span>`).join('')}
                    </div>
                    <div class="snake-deal-text" style="position: absolute; left: ${CLOUD_PAD_X}px; top: ${CLOUD_PAD_Y}px; width: ${tw}px; height: ${th}px; overflow: hidden; font-size: ${text.style.fontSize}; font-weight: 700; line-height: 1.25; color: ${palette.hintText}; text-align: center; word-break: break-word; overflow-wrap: anywhere;"></div>
                </div>
            </div>`);

            const words = cloud.querySelector('.snake-deal-text');
            const puffs = [...cloud.querySelectorAll('.snake-deal-puff')];

            words.textContent = text.textContent;

            /*
             * Billowing up: each puff out of nothing at a moment of its own,
             * and then swelling and settling, out of step with the others, for
             * as long as the cloud is up -- four turns of a swell outlast it.
             * The swell is on `scale` and the coming in on `transform`, so the
             * one adds to the other. The puffs alone: the words are not in
             * what swells.
             */
            puffs.forEach((puff, k) => {
                puff.animate([
                    { transform: 'scale(0)', opacity: 0 },
                    { transform: 'scale(1.15)', opacity: 1, offset: 0.6 },
                    { transform: 'scale(1)', opacity: 1 }
                ], { duration: CLOUD_FORM * 0.65, delay: k ? Math.random() * CLOUD_FORM * 0.35 : 0, easing: 'ease-out', fill: 'backwards' });

                puff.animate([{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], { duration: 700 + Math.random() * 300, delay: Math.random() * 300, iterations: 4, easing: 'ease-in-out' });
            });

            const formed = words.animate([
                { opacity: 0, transform: 'scale(0.8)' },
                { opacity: 1, transform: 'scale(1)' }
            ], { duration: CLOUD_FORM / 2, delay: CLOUD_FORM / 2, easing: 'ease-out', fill: 'backwards' }).finished;

            /*
             * Landed: the words are standing exactly over the banner's own,
             * which are shown, and the row comes back. The cloud goes once its
             * edges have -- they are gone by now or nearly, and without them
             * there is nothing of it the banner is not showing already.
             */
            function land(shed) {
                const gone = () => cloud.remove();
                shed.then(gone, gone);

                if (!alive()) return;

                text.style.opacity = '';
                barIn();
            }

            /*
             * The way up starts from the cloud having formed rather than at a
             * time worked out beforehand, and the letters with it. An
             * animation starts on the first frame after it is asked for, and
             * a timer does not wait for one: on a page slow to draw that
             * frame, letters timed from the start came out of a cloud that
             * was not there yet.
             */
            formed.catch(() => null).then(() => wait(CLOUD_READ)).then(() => {
                if (!alive()) {
                    cloud.remove();
                    return null;
                }

                const to = centreOf(text);

                const rise = cloud.animate([
                    { transform: `translate(0px, 0px) scale(${grown})` },
                    { transform: `translate(${to.x - centre.x}px, ${to.y - centre.y}px) scale(1)` }
                ], { duration: CLOUD_RISE, easing: `cubic-bezier(${RISE_EASE.join(', ')})`, fill: 'forwards' });

                /*
                 * The edges go as the words pass the middle of the banner: by
                 * a delay on the same clock the way up runs on, worked out
                 * from how far up the middle is and how the way up is eased,
                 * so the two cannot drift apart the way a timer can.
                 */
                const middle = centreOf(hintBanner).y;
                const share = Math.min(1, Math.max(0, (centre.y - middle) / (centre.y - to.y)));

                const shed = cloud.querySelector('.snake-deal-edges').animate([{ opacity: 1 }, { opacity: 0 }], {
                    duration: CLOUD_SHED,
                    delay: easedAt(share, RISE_EASE) * CLOUD_RISE,
                    easing: 'ease-out',
                    fill: 'forwards'
                }).finished;

                const gap = coming.length > 1 ? CLOUD_RISE * DEAL_SPREAD / (coming.length - 1) : 0;

                // Each from where the cloud is when it is shot, somewhere on
                // its way up, and a little past its size as it lands
                const flights = shuffled(coming).map((at, k) => wait(k * gap).then(() => {
                    if (!alive()) return null;

                    const from = centreOf(cloud);
                    const cell = cellAt(letters[at]);

                    return launch(letterSvg(letters[at].char), cell.width, [
                        { x: from.x, y: from.y, scale: 0.4, easing: 'cubic-bezier(0.15, 0.7, 0.3, 1)' },
                        { x: cell.x, y: cell.y, scale: 1.2, offset: 0.82 },
                        { x: cell.x, y: cell.y, scale: 1 }
                    ], DEAL_FLY).then(() => {
                        if (!alive()) return;

                        undealt.delete(at);
                        redraw();
                    });
                }));

                // The board goes on the letters alone: the cloud has nothing
                // left to do with it once they are down
                const landed = () => land(shed);
                rise.finished.then(landed, landed);

                return Promise.all(flights);
            }).then(() => {
                if (alive()) done();
            });
        };

        /*
         * The letters laid out again -- see board.shuffle: each flies from the
         * cell it stood on to its new one, all together, so that what is seen
         * is the same letters moving and not a new word. The board is held
         * while they are, with reduced motion too.
         *
         * Not numbered with the deals: it can start while a deal's cloud is
         * still on its way up, and that cloud has the banner to bring back
         * (see land in view.deal).
         */
        const SHUFFLE_FLY = 420;

        view.shuffle = (was, letters, done) => {
            const mine = showing;
            const alive = () => mine === showing;
            const finish = () => { if (alive()) done(); };

            if (still()) {
                wait(SHUFFLE_FLY).then(finish);
                return;
            }

            const coming = letters.map((letter, at) => at);
            const left = [...was];

            undealt = new Set(coming);

            Promise.all(coming.map(at => {
                const letter = letters[at];
                const k = left.findIndex(old => old.char === letter.char);
                const from = cellAt(k < 0 ? letter : left.splice(k, 1)[0]);
                const to = cellAt(letter);

                return launch(letterSvg(letter.char), to.width, [
                    { x: from.x, y: from.y, scale: 1 },
                    { x: to.x, y: to.y, scale: 1 }
                ], SHUFFLE_FLY).then(() => {
                    if (!alive()) return;

                    undealt.delete(at);
                    redraw();
                });
            })).then(finish);
        };

        view.victory = (result) => {
            const mine = ++showing;

            // `skipped`: a press brought every prize in at once -- see finish
            let skipped = false;
            const alive = () => mine === showing && !skipped;

            won = true;
            controlsRetired = true;
            dropHint();
            if (controlsArea) controlsArea.style.display = 'none';
            pointingHand.clear();

            // How far the star and the goblet are gold as they stand in the row
            const starGold = result.star ? 1 : starShare(result.starLevel);
            const gobletGold = Math.min(1, result.hearts.length / GOBLET_HEARTS);
            const gobletHeap = heapOf(result.hearts.length - GOBLET_HEARTS);

            // The snake can still grow: the choice of the two buttons -- see
            // the head of this ending
            const choice = !result.crown;

            const prizes = [
                result.crown && { kind: 'crown', html: badgeSvg('crown', 1), width: BADGE_W, height: BADGE_H },
                result.record && { kind: 'record', html: medalSvg(result.record), width: MEDAL_W, height: MEDAL_H },
                { kind: 'star', dim: !result.star, html: badgeSvg('star', starGold), width: BADGE_W, height: BADGE_H },
                { kind: 'goblet', dim: !result.goblet, html: badgeSvg('goblet', gobletGold, gobletHeap), width: BADGE_W, height: BADGE_H }
            ].filter(Boolean);

            const button = (cls, label, inside) => `<button class="${cls}" aria-label="${label}" style="display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; flex: none; width: ${CHOICE_W}px; height: ${CHOICE_H}px; padding: 0; border: none; border-radius: 10.2px; background: ${palette.growBg}; color: ${palette.growInk}; font: inherit; font-size: 12.8px; font-weight: 800; line-height: 1.1; cursor: pointer; visibility: hidden;">${inside}</button>`;

            hintBanner.innerHTML = `<div class="snake-won-title" style="font-size: 18.4px; font-weight: 800; line-height: 1.2; color: ${palette.hintText};">You won!</div>
                <div class="snake-won-prizes" style="display: flex; justify-content: center; align-items: center; gap: ${PRIZE_GAP}px;">
                    ${choice ? button('snake-won-back', 'Back to the sets', BACK_ARROW) : ''}
                    ${prizes.map(p => `<span class="snake-won-prize" style="display: block; flex: none; width: ${p.width}px; height: ${p.height}px; visibility: hidden;">${p.html}</span>`).join('')}
                    ${choice ? button('snake-grow-more', 'More words for the same snake', 'Grow<br>more') : ''}
                </div>`;

            const places = [...hintBanner.querySelectorAll('.snake-won-prize')];
            const back = hintBanner.querySelector('.snake-won-back');
            const grow = hintBanner.querySelector('.snake-grow-more');

            /*
             * The whole screen is pressed, wherever: a press while the prizes
             * are still coming brings them all in at once (finish), and with
             * the crown the press after that is the way out -- the owner's
             * call, 29 October 2026. Until then the banner alone was the way
             * out, at any moment, and a press on it in the middle of the
             * prizes left before they were in. Without the crown the way on
             * is the two buttons, and a press anywhere else does nothing.
             *
             * Not the buttons in the header, which do what they always do:
             * the way back is a way out anyway, and the sound is not the
             * ending's to switch. Nor the two in the row, which are buttons
             * and are written down as buttons are.
             *
             * Written down by hand, as `snake-won` and what the press did --
             * see ANALYTICS.md: a press anywhere has no one element to be
             * named after, and the board's own name is a press in the game,
             * so the board stops being written down as one.
             */
            let done = false;

            svg.removeAttribute('data-press');
            host.style.cursor = 'pointer';
            hintBanner.style.userSelect = 'none';

            const press = (e) => {
                if (mine !== showing) return document.removeEventListener('click', press);
                if (e.target instanceof Element && e.target.closest('button, a')) return;
                if (done && choice) return;

                track('click', 'snake-won', '', '', done ? 'exit' : 'skip');

                if (done) return cb.onGoDictionary();
                finish();
            };
            document.addEventListener('click', press);

            const leave = (go) => () => {
                pointingHand.clear();
                go();
            };

            if (back) back.addEventListener('click', leave(cb.onGoDictionary));
            if (grow) grow.addEventListener('click', leave(cb.onGrowMore));

            /*
             * Everything is in: the banner beckons where the whole of it is
             * the way out, and the two buttons come up where they are. The
             * hand goes from the one to the other and back, a nudge on each,
             * until one of them is pressed or the screen goes.
             */
            function settled() {
                done = true;

                if (!choice) return beckonBanner();

                host.style.cursor = '';
                [back, grow].forEach(btn => arrive(btn));

                let turn = 0;
                const point = () => {
                    if (mine !== showing) return;

                    const hand = pointingHand.at(turn % 2 ? grow : back, { into: host, size: HINT_HAND });
                    if (hand) hand.style.animationDuration = `${CHOICE_TURN}ms`;
                    turn += 1;
                    wait(CHOICE_TURN).then(point);
                };
                point();
            }

            /*
             * Every prize where the ending leaves it, at once: the ones still
             * to come and the one on its way. What is in the air is taken
             * away, and the chain stops at its next step (`alive`), which
             * every step asks after each wait.
             *
             * The board as it is left: the crowns gone up, the red hearts
             * gone out of the snake; the header without the medal and the
             * star.
             */
            function finish() {
                skipped = true;

                host.querySelectorAll('.snake-flyer, .snake-won-stage').forEach(el => el.remove());

                if (result.crown && lastFrame) {
                    crowned = true;
                    lastFrame.s.lettersOnBoard.forEach((letter, k) => crownsGone.add(k));
                }
                result.hearts.forEach(link => flown.add(link));
                if (result.record) medalGone = true;
                redraw();

                const star = header && header.querySelector('.snake-star');
                if (star) star.style.visibility = 'hidden';

                prizes.forEach((prize, k) => {
                    const place = places[k];
                    if (place.style.visibility === 'visible') return;

                    place.style.visibility = 'visible';
                    if (prize.dim) dimmed(place);
                });

                settled();
            }

            async function crownIn(place) {
                if (still()) {
                    crowned = true;
                    redraw();
                    return arrive(place);
                }

                const at = badgeStage('crown', 0);

                // After the crown has taken its place from the board, which
                // this moves. The whole board starts as it comes, for three
                // times as long as a crash shakes it (the owner, 6 November 2026)
                view.shudder(CROWN_SHUDDERS);

                await popIn(at);

                const crowns = lastFrame
                    ? lastFrame.s.lettersOnBoard.map((letter, k) => ({ letter, k })).filter(c => !c.letter.isEaten)
                    : [];

                await wait(CROWN_TURN);
                if (!alive()) return;

                crowned = true;
                redraw();

                await wait(CROWN_WAIT);
                if (!alive()) return;

                // At the crown in the badge, which stands in the badge's middle
                const to = at.centre;
                let landed = 0;

                if (!crowns.length) fillTo(at.el, 1);

                await Promise.all(crowns.map((crown, k) => wait(k * CROWN_GAP).then(() => {
                    if (!alive()) return null;

                    const from = cellAt(crown.letter);
                    crownsGone.add(crown.k);
                    redraw();

                    return launch(crownSvg(), from.width, [
                        { x: from.x, y: from.y, scale: CROWN_ON_CELL },
                        { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 30, scale: 1.25, offset: 0.45 },
                        { x: to.x, y: to.y, scale: 0.9, opacity: 0.6 }
                    ], CROWN_FLIGHT).then(() => {
                        landed += 1;
                        fillTo(at.el, landed / crowns.length);
                        bump(at.el);
                    });
                })));
                if (!alive()) return;

                await wait(FILLED_REST);
                await shine(at);
                if (!alive()) return;

                await depart(at, place);
            }

            async function medalIn(place) {
                const from = header && header.querySelector('.snake-length-medal');
                if (still() || !from) return arrive(place);

                const size = appRect(svg).width * MEDAL_SHARE;
                const at = stage(medalSvg(result.record), size, size * MEDAL_H / MEDAL_W);

                const flight = arriveFrom(at, from, 0, MEDAL_FIT);

                // And the outline it was filled in, back in the header with
                // the length in it -- see showLength.
                medalGone = true;
                redraw();
                from.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' });

                await flight;
                if (!alive()) return;

                await shine(at);
                if (!alive()) return;

                await depart(at, place);
            }

            /*
             * The star waits for itself to have finished filling. The last
             * answer is what fills it, and on a device with no voice the ending
             * comes the moment that answer lands, while the gold is still
             * rising: the star would leave half full and arrive full.
             *
             * Short of full it comes all the same, as far as it is filled, and
             * goes down without shining; with no star in the header at all --
             * not a word right yet -- the outline is simply there in the row.
             */
            async function starIn(place) {
                const dim = !result.star;
                const small = header && header.querySelector('.snake-star');
                if (!small || !result.starLevel) {
                    if (small) small.style.visibility = 'hidden';
                    return arrive(place, dim);
                }

                await Promise.all(small.getAnimations({ subtree: true }).map(a => a.finished)).catch(() => { });
                if (!alive() || !small.isConnected) return;

                if (still()) {
                    small.style.visibility = 'hidden';
                    return arrive(place, dim);
                }

                const at = badgeStage('star', starGold);

                const flight = arriveFrom(at, small, PRIZE_TURN, STAR_FIT);
                small.style.visibility = 'hidden';

                await flight;
                if (!alive()) return;

                if (!dim) await shine(at);
                if (!alive()) return;

                await depart(at, place, dim);
            }

            /*
             * The red hearts out of the snake into the goblet, a ninth of it
             * each and the heap over the brim past the ninth -- see
             * GOBLET_HEARTS. Shines when it is full, and goes down to the row
             * either way; with no red heart to pour, the empty cup is simply
             * there in the row.
             */
            async function gobletIn(place) {
                const dim = !result.goblet;
                if (still() || !result.hearts.length) return arrive(place, dim);

                const at = badgeStage('goblet', 0);
                await popIn(at);

                const body = lastFrame ? lastFrame.s.snakeBody : [];

                // Into the cup, which stands above the badge's middle.
                const to = { x: at.centre.x, y: at.centre.y - at.height * 0.14 };

                const fly = (link) => {
                    if (!alive() || !body[link]) return null;

                    const from = cellAt(body[link]);
                    flown.add(link);
                    redraw();

                    return launch(heartHtml(true), from.width, [
                        { x: from.x, y: from.y, scale: 0.8 },
                        { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 30, scale: 1.4, offset: 0.45 },
                        { x: to.x, y: to.y, scale: 0.8, opacity: 0.7 }
                    ], HEART_FLIGHT);
                };

                const gap = Math.min(HEART_GAP, HEARTS_SPAN / Math.max(1, result.hearts.length - 1));
                let poured = 0;

                await wait(HEART_WAIT);
                await Promise.all(result.hearts.map((link, k) => wait(k * gap)
                    .then(() => fly(link))
                    .then(() => {
                        poured += 1;
                        fillTo(at.el, Math.min(1, poured / GOBLET_HEARTS));
                        heapTo(at.el, heapOf(poured - GOBLET_HEARTS));
                        bump(at.el);
                    })));
                if (!alive()) return;

                await wait(FILLED_REST);
                if (!dim) await shine(at);
                if (!alive()) return;

                await depart(at, place, dim);
            }

            const steps = { crown: crownIn, record: medalIn, star: starIn, goblet: gobletIn };

            /*
             * One prize straight after the one before it has landed in the
             * banner -- the owner's call, 28 October 2026. There was a rest of
             * 300 between them, which with four prizes was a second of the
             * ending spent on nothing.
             *
             * The crown has no beat before it: the board shakes as it comes, and
             * half a second between the last cell filling and the shake read as a
             * pause (the owner, 6 November 2026). The rain sets off at the same
             * moment -- see fireworks below -- and comes down through the shake.
             */
            let chain = wait(still() || result.crown ? 0 : PRIZE_BEAT);

            prizes.forEach((prize, k) => {
                chain = chain.then(() => {
                    if (!alive()) return null;

                    return steps[prize.kind](places[k]);
                });
            });

            chain.then(() => {
                if (alive()) settled();
            });

            // Last, so the burst is measured against the board as it now stands
            // and lands on a screen that has finished changing.
            fireworks();
            sway(result.star ? Infinity : SWAY_PLAIN);
        };

        // Markup is being assembled as text, so anything coming from a word has
        // to be neutered first. A word is whatever the player typed.
        function esc(text) {
            return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        // Where a glyph's baseline goes so that its ink is centred on the cell
        // rather than its em box: the ink of a comma sits at the bottom of the
        // box, so a glyph centred by its box is not centred by eye.
        function inkOffset(char, font) {
            measure.font = font;
            const m = measure.measureText(char);
            return (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 || 0;
        }

        // A letter out on the board, and the same letter flying in -- see
        // view.deal
        const LETTER_PX = 25.6;

        /*
         * The size a letter is drawn at in its cell and how far its baseline
         * drops from the middle of the cell. Measured once for each letter,
         * size and weight rather than on every frame: two measurements a
         * letter, every letter on the board and on the snake, was most of what
         * a frame cost in script. Forgotten at mount, with the canvas that
         * measured them.
         */
        let fits = new Map();

        function fitOf(char, px, weight, room) {
            const key = `${char}\n${px}\n${weight}\n${room || ''}`;
            let fit = fits.get(key);

            if (!fit) {
                const size = fitSize(char, px, weight, room || cellSize - 2);
                const shown = fontOf(size, weight);

                fit = { size, drop: inkOffset(char, shown) };
                fits.set(key, fit);
            }

            return fit;
        }

        function glyph(char, cx, cy, px, fill, weight) {
            const fit = fitOf(char, px, weight);

            return `<text x="${cx}" y="${cy + fit.drop}" fill="${fill}"
                font-family="${LETTER_FONT}" font-size="${fit.size}" font-weight="${weight || 'normal'}"
                text-anchor="middle">${esc(char)}</text>`;
        }

        /*
         * The length and the record, in the corner of the header, as the
         * record's medal from the first frame -- the owner's call, 29 October
         * 2026.
         *
         * Short of the record it is the medal's outline, empty, with the two
         * numbers in it: the length on top and the record under it. The
         * outline is the star's (see starHtml), which is drawn the same way
         * before the answers fill it. As long as the record -- matching it
         * counts, see store.noteRecord -- it fills with the gold and is the
         * medal the ending flies: the length on top and MAX under it, since
         * 2 November 2026 (MAX was on top and the figure under it). A
         * crash that starts the round over empties it again, and growing back
         * to the record fills it again.
         *
         * It filled with the medal turning up out of nothing, and swells each
         * time the number on it goes up; not on the first frame of a screen,
         * where a session coming back as long as its record has nothing to
         * turn. At the end the gold leaves for the banner and the outline
         * stays -- see medalIn.
         *
         * Until then the corner was two lines of small print, the length with
         * a square for a link and "MAX" with the record under it, which turned
         * into the medal only once the session beat the record (27 October
         * 2026), and stayed one to the end of it.
         */
        // The size of the buttons either side of the header, the way back and
        // the sound: the owner's call, 29 October 2026 (it was 26)
        const MEDAL_IN_HEADER = 29;
        const MEDAL_TURNS = [
            { scale: 0.3, opacity: 0 },
            { scale: 1.3, opacity: 1, offset: 0.55 },
            { scale: 0.92, offset: 0.8 },
            { scale: 1 }
        ];

        /*
         * The medal, empty: the edge alone, and the two numbers in the
         * header's own ink. Three figures a size down, as on the medal.
         *
         * The record under the length nearly as large as the length: at 12.5
         * of the 44 it was eight pixels in the header and hard to read (the
         * owner, 29 October 2026). What tells the two apart is the weight and
         * the ink, a little lighter for the record.
         */
        function lengthSvg(now, most) {
            return `<svg viewBox="0 0 ${MEDAL_W} ${MEDAL_H}" width="100%" height="100%" aria-hidden="true" style="display: block; overflow: visible; font-variant-numeric: tabular-nums;">
                <rect ${MEDAL_FACE} fill="none" stroke="${palette.starEdge}" stroke-width="2" />
                <text x="22" y="${MEDAL_TOP}" text-anchor="middle" dominant-baseline="central" font-size="${medalFigure(most, 18, 14.5)}" font-weight="800" fill="${palette.backBtn}">${now}</text>
                <text x="22" y="${MEDAL_FOOT}" text-anchor="middle" dominant-baseline="central" font-size="${medalFigure(most, 16, 13)}" font-weight="700" fill="${palette.backBtn}" opacity="0.85">${most}</text>
            </svg>`;
        }

        function showLength(now, most, full, seen) {
            const medal = header.querySelector('.snake-length-medal');
            if (!medal) return;

            const look = full ? `${most}` : `${now}/${most}`;
            if (medal.dataset.look === look) return;

            const filling = full && !/^\d+$/.test(medal.dataset.look || '');

            medal.dataset.look = look;
            medal.innerHTML = full ? medalSvg(most) : lengthSvg(now, most);
            header.querySelector('.snake-length').setAttribute('aria-label', `Length ${now}, record ${most}`);

            if (!full || !seen || still()) return;

            medal.animate(filling ? MEDAL_TURNS : beckon(1.3), { duration: filling ? 560 : BECKON_MS, easing: 'ease-out' });
        }

        /*
         * Brings a letter down to the size its cell can hold.
         *
         * A Latin letter never needs this, which is why the board could ignore it
         * until now. A Devanagari cluster and an Arabic letter in its initial
         * form both draw wider than a cell at the nominal size, and a letter
         * spilling into the cells beside it is a letter the player cannot tell
         * apart from its neighbours — the one thing this board is for.
         *
         * Measured by ink rather than by advance. The advance is where the next
         * letter would start; a Devanagari vowel sign hangs to the left of it
         * and a matra past its right, so the advance calls a cluster a fit while
         * what is actually drawn is already in the cell next door.
         *
         * Shrinking rather than clipping: a Thai syllable with its tone mark cut
         * off is a different syllable.
         *
         * By height as well as width, and down to LEAST_PX rather than to 10,
         * since 9 November 2026: a Tamil, Malayalam or Kannada syllable -- a
         * consonant with its vowel signs either side, போ, ಹೋ, ത്തേ -- is two
         * to three letters wide, and at 10px still wider than a cell; a
         * Devanagari or Telugu cluster with a sign above and a consonant
         * below, है, ప్ర, and a Vietnamese capital under two marks, Ệ, are
         * taller than one (the owner found Tamil spilling over in Word
         * search; measured then over the forty-nine languages of the starter
         * sets). `room` is the cell less a pixel either side, or what a link
         * of the snake leaves -- see the body's letters.
         */
        const LEAST_PX = 6;

        // The larger of the letter's ink across and down, at `px`
        function inkOf(char, px, weight) {
            measure.font = fontOf(px, weight);
            const m = measure.measureText(char);

            return Math.max(m.actualBoundingBoxLeft + m.actualBoundingBoxRight, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
        }

        // Measured again at the size it came down to, and brought down again
        // if need be: a font is not drawn to scale, and a letter shrunk in
        // proportion came out a few percent wider than its room
        function fitSize(char, nominal, weight, room) {
            let size = nominal;

            for (let k = 0; k < 3; k++) {
                const ink = inkOf(char, size, weight);
                if (!ink || ink <= room) return size;

                size = Math.floor((size * room / ink) * 10) / 10;
                if (size <= LEAST_PX) return LEAST_PX;
            }

            return size;
        }

        /*
         * The board is drawn into elements kept from frame to frame, and a
         * frame writes only what differs from the frame before it.
         *
         * It used to be written out whole as markup on every frame, and the
         * browser built every element of it again: every link, and every
         * letter, each a piece of text to be shaped anew. All of that for a
         * blink of the eyes, and the whole snake once more for every link the
         * flash ran along after a crash. A step of the snake moves its links
         * and shifts their colours, and nothing else on the board changes. The
         * owner asked for a game that leaves room on a weak phone, for the
         * sounds still to come (3 November 2026).
         *
         * Each kind of thing has a layer of its own, in the order they are
         * painted -- see view.mount. The links, their joints and the letters
         * they carry are an element per link, given their places and colours
         * attribute by attribute. The rest -- the heart, the letters on the
         * board, the strangers going, the spark -- change
         * seldom and are written as markup, when it differs. The face is one
         * group that goes where the head goes; its eyes are written only when
         * they open or shut -- see view.eyesShut.
         */
        const SVG_NS = 'http://www.w3.org/2000/svg';

        let layers = null;

        // What every element of the board was given last -- see put
        let given = new WeakMap();

        // An attribute of an element, or its markup ('html') or its text
        // ('text'), written only when it differs from what it was given last
        function put(el, name, value) {
            let was = given.get(el);
            if (!was) given.set(el, was = {});
            if (was[name] === value) return;

            was[name] = value;

            if (name === 'html') el.innerHTML = value;
            else if (name === 'text') el.textContent = value;
            else el.setAttribute(name, value);
        }

        // The first `count` elements of a layer, made or taken away to that
        // many: one for each link of the snake, or each pair of them
        function kids(layer, tag, count) {
            while (layer.childElementCount < count) layer.appendChild(document.createElementNS(SVG_NS, tag));
            while (layer.childElementCount > count) layer.lastElementChild.remove();

            return layer.children;
        }

        // How far a link is drawn in from the edges of its cell
        const SEG_INSET = 2.6;

        /*
         * The face, and it is the app's own: the two rings of the mark in
         * the header, the left one larger, which is what gives it the
         * puzzled look — see logoSvg in catalog.js.
         *
         * The numbers are that drawing's, divided by the width of the
         * card it sits on, so the face keeps its proportions on a head of
         * any size.
         *
         * The offsets centre the pair by its edges, not by its centres.
         * Two eyes of different sizes with their middles the same
         * distance out have their ink further out on the big side, and
         * the face ends up leaning that way — a snake looking slightly
         * left of where it is going. Placed so the outer edge of each eye
         * is the same distance from the middle of the head, at -0.388 and
         * +0.388, the pair sits in the middle and the big eye simply
         * reaches closer to it.
         *
         * Turned to face where the snake is going. The pair is laid out
         * along x across the middle of the head, which is the snake
         * heading down the screen; every other heading is that picture
         * rotated. atan2(-dx, dy) is the angle that does it — zero for
         * down, 180 for up, ±90 for the sides.
         *
         * Filled inside the white ring, which is the mark's other look —
         * the one the logo in the header takes when it is pressed. An open
         * ring on a coral square reads as a hole in the head; a dark
         * centre reads as a pupil, and a pupil is what makes the thing
         * look back at you.
         *
         * The fill is the dark theme's ground, the same value the logo's
         * pupil takes, and fixed in both themes for the same reason the
         * game colours are. Black was tried and is a hole punched in the
         * head; this is the navy the app is built on, and it reads as a
         * dark that belongs here.
         *
         * Shut is a line where the ring was, the length of its diameter and
         * the thickness of its stroke: the same eye with the lid down. A
         * closed eye drawn any other way stops being the same eye.
         */
        const EYES = [
            { off: -0.164, r: 0.173, width: 0.101 },
            { off: 0.250, r: 0.107, width: 0.062 }
        ];

        function eyesOf(shut) {
            const size = cellSize - SEG_INSET * 2;

            return EYES.map(eye => {
                const x = eye.off * size;
                const r = eye.r * size;
                const width = eye.width * size;

                return shut
                    ? `<path d="M${x - r} 0H${x + r}" stroke="#ffffff"
                        stroke-width="${width}" stroke-linecap="round" fill="none" />`
                    : `<circle cx="${x}" cy="0" r="${r}" fill="#0f2b3c"
                        stroke="#ffffff" stroke-width="${width}" />`;
            }).join('');
        }

        view.draw = (s, record, beaten) => {
            const seen = !!lastFrame;
            lastFrame = { s, record, beaten };

            /*
             * How long the snake is, in links, at the dots' left, and the
             * longest it has been in this set -- the number on the game's tile
             * in the catalog, the one the player came in to beat. Both in the
             * record's medal, see showLength.
             *
             * The length is the measure the set keeps a record of -- see
             * noteLength -- and a record of something the player was never
             * shown would be a number arriving from nowhere.
             *
             * The record is never shown below the length. The two are written
             * by the same call, so a snake that is setting a record grows both
             * numbers in the same frame rather than one after the other; and
             * where nothing is held yet -- a set's first game, or a run over
             * every set, which keeps no records -- the record on show is the
             * length itself, which is true of this run at least. The gold is
             * only for a record that is this session's (`beaten`), as long as
             * the snake is as long as it.
             *
             * Written here because every frame comes through here, and only
             * when it differs, so a frame that changes nothing touches nothing.
             * Compared against the element rather than remembered, because the
             * header can be built again under a running game.
             */
            const now = s.snakeBody.length;
            const most = Math.max(record || 0, now);

            showLength(now, most, beaten && now === most && !medalGone, seen);

            put(layers.heart, 'html', s.phase === 'HEART' && s.heartPos
                ? heartAt(true, HEART_ON_BOARD, (s.heartPos.x + 0.5) * cellSize - HEART_ON_BOARD / 2, (s.heartPos.y + 0.5) * cellSize - HEART_ON_BOARD / 2)
                : '');

            // Every letter out there is one to be read and gone for. The blanks
            // are not among them — see BLANK. On a board filled to the last
            // cell they are crowns at the end, and then not there at all as
            // the crowns go up to the banner — see view.victory. A new word's
            // are not there until they have flown in — see view.deal.
            //
            // Written as one piece, and only when one of them has come or
            // gone: a letter stands still until it is eaten.
            let letters = '';

            s.lettersOnBoard.forEach((l, at) => {
                if (l.isEaten || crownsGone.has(at) || undealt.has(at)) return;

                const cx = (l.x + 0.5) * cellSize;
                const cy = (l.y + 0.5) * cellSize;

                letters += crowned ? crownOn(cx, cy) : glyph(l.char, cx, cy, LETTER_PX, palette.boardLetter, 'bold');
            });

            put(layers.letters, 'html', letters);

            // The strangers of the word just collected, going one after
            // another -- see view.sweep. Written once for the sweep and left
            // to the stylesheet's animation, which the frames after it do not
            // touch.
            const swept = sweep ? performance.now() - sweep.at : 0;
            if (sweep && swept >= sweep.lasts) sweep = null;

            if (sweep && !sweep.drawn) {
                sweep.drawn = sweep.letters.map(l => {
                    const drawn = glyph(l.char, (l.x + 0.5) * cellSize, (l.y + 0.5) * cellSize, LETTER_PX, palette.boardLetter, 'bold');
                    return `<g style="transform-box: fill-box; transform-origin: center; animation: snake-sweep ${SWEEP_FADE}ms ease-in ${Math.round(l.after - swept)}ms both;">${drawn}</g>`;
                }).join('');
            }

            put(layers.sweep, 'html', sweep ? sweep.drawn : '');

            // The head has its own colour; the body runs along a hue ramp and goes deeper
            // wherever a letter is being carried
            const segmentColor = (idx) => {
                if (idx === 0) return palette.head;

                const bodyLength = s.snakeBody.length - 1;
                const ratio = bodyLength > 1 ? (idx - 1) / (bodyLength - 1) : 0;
                const h = palette.bodyHueStart + ratio * (palette.bodyHueEnd - palette.bodyHueStart);

                const carries = s.snakeBody[idx].char;
                const sat = carries ? palette.bodySatChar : palette.bodySatPlain;
                const light = carries ? palette.bodyLightChar : palette.bodyLightPlain;

                return `hsl(${h}, ${sat}%, ${light}%)`;
            };

            /*
             * What a link wears this frame, which is not always what its place in
             * the snake says.
             *
             * While the head is running down the body after a crash, three things
             * are true at once: everything the flash has passed already wears the
             * colour it will have once the snake is turned round, the one link it
             * is on wears the head's colour, and everything ahead of it still
             * wears what it wore before the crash.
             *
             * The colour after the turn is the colour of the slot at the other
             * end, because that is the slot that will be standing on this cell:
             * headToTail swaps the coordinates and leaves the slots where they
             * are, so the cell the flash has just left will be lit by slot
             * total-1-idx — its hue, and its saturation, which depends on whether
             * that slot is carrying a letter.
             *
             * The last link is the exception that needs no code: total-1-idx is 0
             * there, and slot 0 is the head, so the flash arrives at the tail and
             * simply stays. The snake has a head again, at the other end.
             */
            const total = s.snakeBody.length;

            const colourAt = (idx) => {
                if (headRun === null || idx > headRun) return segmentColor(idx);
                if (idx === headRun) return palette.head;

                return segmentColor(total - 1 - idx);
            };

            // Joints between consecutive segments, drawn under them. A tightly coiled snake
            // is otherwise one blob: a neighbouring cell looks the same whether it is the
            // next segment or another coil lying alongside, and the path cannot be read.
            // The segments are inset far enough that only a real joint bridges the gap.
            // Pairs split by the wrap around the board edge are hidden — on screen those
            // two cells are on opposite sides and there is nothing to bridge. Hidden
            // rather than taken out, so that every pair keeps its element.
            const jointReach = SEG_INSET + 1;   // 1px into each segment, so no seam shows
            const jointWidth = cellSize * 0.42;

            const joints = kids(layers.joints, 'rect', Math.max(0, total - 1));

            for (let i = 0; i < total - 1; i++) {
                const joint = joints[i];
                const a = s.snakeBody[i];
                const b = s.snakeBody[i + 1];

                if (Math.abs(b.x - a.x) + Math.abs(b.y - a.y) !== 1) {
                    put(joint, 'display', 'none');
                    continue;
                }

                put(joint, 'display', 'inline');
                put(joint, 'fill', colourAt(i + 1));

                if (a.y === b.y) {
                    const edge = Math.max(a.x, b.x) * cellSize;
                    put(joint, 'x', edge - jointReach);
                    put(joint, 'y', (a.y + 0.5) * cellSize - jointWidth / 2);
                    put(joint, 'width', jointReach * 2);
                    put(joint, 'height', jointWidth);
                } else {
                    const edge = Math.max(a.y, b.y) * cellSize;
                    put(joint, 'x', (a.x + 0.5) * cellSize - jointWidth / 2);
                    put(joint, 'y', edge - jointReach);
                    put(joint, 'width', jointWidth);
                    put(joint, 'height', jointReach * 2);
                }
            }

            const links = kids(layers.links, 'rect', total);
            const carried = kids(layers.carried, 'text', total);
            const hearts = kids(layers.hearts, 'path', total);

            s.snakeBody.forEach((part, idx) => {
                const link = links[idx];
                const letter = carried[idx];
                const heart = hearts[idx];

                put(link, 'display', 'inline');
                put(link, 'x', part.x * cellSize + SEG_INSET);
                put(link, 'y', part.y * cellSize + SEG_INSET);
                put(link, 'width', cellSize - SEG_INSET * 2);
                put(link, 'height', cellSize - SEG_INSET * 2);
                put(link, 'rx', idx === 0 ? 6 : 4);
                put(link, 'fill', colourAt(idx));

                // A heart that has flown to the goblet leaves the link it
                // was carried on, and the link stays -- see view.victory.
                if (!part.char || flown.has(idx)) {
                    put(letter, 'display', 'none');
                    put(heart, 'display', 'none');
                    return;
                }

                // A heart is drawn, in the middle of the link, and a letter is written -- see heartAt
                const red = HEART_OF[part.char];
                if (red !== undefined) {
                    const size = Math.min(HEART_CARRIED, cellSize - SEG_INSET * 2 - 2);
                    const colour = red ? palette.heartToCatch : palette.heartSpent;

                    put(letter, 'display', 'none');
                    put(heart, 'display', 'inline');
                    put(heart, 'd', HEART_PATH);
                    put(heart, 'transform', `translate(${(part.x + 0.5) * cellSize - size / 2} ${(part.y + 0.5) * cellSize - size / 2}) scale(${size / 24})`);
                    put(heart, 'fill', colour);
                    put(heart, 'stroke', colour);
                    put(heart, 'stroke-width', '2');
                    put(heart, 'stroke-linejoin', 'round');
                    return;
                }

                put(heart, 'display', 'none');

                // In the link rather than the cell: the link is inset
                const fit = fitOf(part.char, 12.3, 'bold', cellSize - SEG_INSET * 2 - 2);

                put(letter, 'display', 'inline');
                put(letter, 'x', (part.x + 0.5) * cellSize);
                put(letter, 'y', (part.y + 0.5) * cellSize + fit.drop);
                put(letter, 'fill', '#ffffff');
                put(letter, 'font-family', LETTER_FONT);
                put(letter, 'font-size', fit.size);
                put(letter, 'font-weight', 'bold');
                put(letter, 'text-anchor', 'middle');
                put(letter, 'text', part.char);
            });

            // Only while there is a head to put them on: during the run
            // down the body the head has gone out, and a face on a link
            // that is only borrowing the colour would be a second snake.
            // Turned to face where the snake is going -- see EYES.
            const head = s.snakeBody[0];
            const faced = !!head && headRun === null;

            put(layers.face, 'display', faced ? 'inline' : 'none');

            if (faced) {
                const turn = Math.atan2(-s.dir.x, s.dir.y) * 180 / Math.PI;

                put(layers.face, 'transform', `translate(${(head.x + 0.5) * cellSize} ${(head.y + 0.5) * cellSize}) rotate(${turn})`);
                put(layers.face, 'html', eyesOf(eyesShut));
            }

            // The spark sits on the edge the head ran into: half a cell along the heading,
            // which is exactly the border between the head and whatever it hit. Drawn with
            // strokes rather than a glyph — an emoji star arrives in its own colours and
            // cannot be made red.
            let spark = '';

            if (s.crashPhase === 1 && head) {
                const cx = (head.x + 0.5 + s.dir.x * 0.5) * cellSize;
                const cy = (head.y + 0.5 + s.dir.y * 0.5) * cellSize;
                const reach = cellSize * 0.3;

                let d = '';
                for (let i = 0; i < 4; i++) {
                    const angle = (Math.PI / 4) * i;
                    const len = i % 2 === 0 ? reach : reach * 0.55; // long cross, short diagonals
                    const dx = Math.cos(angle) * len;
                    const dy = Math.sin(angle) * len;
                    d += `M${cx - dx} ${cy - dy}L${cx + dx} ${cy + dy}`;
                }

                spark = `<path d="${d}" stroke="#ff1744" stroke-width="3" stroke-linecap="round" fill="none" />`;
            }

            put(layers.spark, 'html', spark);
        };
    }

    /**
     * Pacing. Owns every timer the game creates, so cleanup() is guaranteed to
     * leave nothing running — including the crash-animation delays, which used
     * to be bare setTimeouts that survived leaving the screen.
     *
     * "Halted" means paused (waiting for the first key) or blocked by the board
     * (frozen during a crash); the board supplies that check at attach time.
     */
    function clock() {
        const FAST_SPEED = 100;

        let isAccelerating = false;
        let paused = true;
        let tickTimer = null;
        let accelTimer = null;
        let delayed = [];

        let onTick = () => { };
        let blocked = () => false;

        function halted() {
            return paused || blocked();
        }

        function tick() {
            if (halted()) return;
            onTick();
            if (tickTimer !== null && !halted()) clock.schedule();
        }

        clock.attach = (opts) => {
            onTick = opts.onTick;
            blocked = opts.blocked;
            isAccelerating = false;
            paused = true;
            tickTimer = null;
            accelTimer = null;
            delayed = [];
        };

        clock.isPaused = () => paused;

        clock.pause = () => {
            paused = true;
            if (tickTimer) clearTimeout(tickTimer);
        };

        clock.resume = () => {
            paused = false;
        };

        clock.schedule = () => {
            if (tickTimer) clearTimeout(tickTimer);
            tickTimer = null;
            if (halted()) return;

            // No clock walks the snake -- every step comes from a press, and
            // only a button held down walks it on by itself.
            if (!isAccelerating) return;

            tickTimer = setTimeout(tick, FAST_SPEED);
        };

        clock.forceStep = () => {
            if (halted()) return;
            if (tickTimer) clearTimeout(tickTimer);
            onTick();
            if (!halted()) clock.schedule();
        };

        clock.setAcceleration = (accel) => {
            if (isAccelerating === accel) return;
            isAccelerating = accel;
            // Rescheduled even with no timer running: a held button is the only
            // thing that ever starts the clock.
            if (!halted()) clock.schedule();
        };

        // Holding a direction speeds the snake up after a short delay
        clock.startAccelTimeout = () => {
            if (accelTimer) clearTimeout(accelTimer);
            accelTimer = setTimeout(() => clock.setAcceleration(true), 300);
        };

        clock.cancelAccel = () => {
            if (accelTimer) clearTimeout(accelTimer);
        };

        // Tracked setTimeout — cleared by stop(), unlike a bare one
        clock.after = (ms, fn) => {
            const id = setTimeout(() => {
                delayed = delayed.filter(x => x !== id);
                fn();
            }, ms);
            delayed.push(id);
        };

        clock.stop = (keepDelayed) => {
            // Paused as well, so nothing can schedule the clock back to life afterwards
            paused = true;
            if (tickTimer) clearTimeout(tickTimer);
            if (accelTimer) clearTimeout(accelTimer);

            // The waits are what sayProgress is holding the rest of the word in,
            // so the end of a session keeps them: the board has stopped, but the
            // word it just finished has not been said yet. Leaving the screen
            // drops them as it always did — see cleanup.
            if (keepDelayed) return;

            delayed.forEach(clearTimeout);
            delayed = [];
        };
    }

    /**
     * The rules and the field. No DOM, no storage, no timers — the only part
     * of the game that can be reasoned about (and tested) on its own.
     *
     * step() reports what happened and lets the session decide what it means:
     *   'moved' | 'letter' | 'wordDone' | 'heart' | 'crashHeart' | 'crashRestart'
     */
    function board() {
        let snakeBody = [];
        let dir = { x: 0, y: -1 };
        let inputQueue = [];
        let nextLetterIndex = 0;
        let lettersOnBoard = [];
        let phase = 'WORD';
        let heartPos = null;
        let isFrozen = false;
        let losingHeartIdx = -1;
        let inputCooldown = false;
        let crashPhase = 0;

        // Crashes paid for since a letter was last eaten or the word or the round
        // last began -- see board.shuffle
        let crashes = 0;

        // The strangers put out with the word's letters -- see DECOYS_FROM --
        // told by the session, which knows the set they come out of
        let decoys = [];
        board.setDecoys = (list) => { decoys = list; };

        // The word as a list of letters, segmented and cased once. Every rule
        // that counts letters counts these; the word itself the board has no
        // further use for.
        let targetLetters = [];

        // And those letters cut into the pieces the board lays them out in,
        // each piece the indices of its letters -- see piecesOf.
        let targetPieces = [];

        const clone = (v) => JSON.parse(JSON.stringify(v));
        const randomCell = () => ({
            x: Math.floor(Math.random() * GRID_COUNT),
            y: Math.floor(Math.random() * GRID_COUNT)
        });

        function placeSnake() {
            const rx = Math.floor(Math.random() * (GRID_COUNT - 4)) + 2;
            const ry = Math.floor(Math.random() * (GRID_COUNT - 4)) + 2;
            snakeBody = [{ x: rx, y: ry, char: '' }];
        }

        /*
         * Moves the pointer off a blank and onto the next letter that is
         * actually on the board.
         *
         * The two halves of one rule: spawnLetters places nothing for a blank,
         * so nothing on the board can ever match one, and the pointer has to
         * walk over it by itself. Without this a phrase stops dead at its first
         * space, waiting to be handed a letter that was never put out.
         */
        function skipBlanks() {
            while (nextLetterIndex < targetLetters.length && BLANK.test(targetLetters[nextLetterIndex])) {
                nextLetterIndex++;
            }
        }

        /*
         * The line's letters cut into pieces at this stage, each a run of
         * indices into `letters`, the blanks left out: every word on its own,
         * into as many pieces as piecesFor gives it, sliced as evenly as it
         * divides.
         */
        function piecesOf(letters, stage) {
            const words = [];
            let word = [];

            letters.forEach((char, idx) => {
                if (!BLANK.test(char)) return void word.push(idx);

                if (word.length) words.push(word);
                word = [];
            });
            if (word.length) words.push(word);

            return words.flatMap(w => {
                const count = piecesFor(stage, w.length);
                const pieces = [];
                let from = 0;

                for (let i = 1; i <= count; i++) {
                    const to = Math.floor((i * w.length) / count);

                    pieces.push(w.slice(from, to));
                    from = to;
                }

                return pieces;
            });
        }

        // The word to play, its letters and its pieces at this stage
        function readWord(word, stage) {
            targetLetters = lettersOf(word).map(shownAs);
            targetPieces = piecesOf(targetLetters, stage);
        }

        // One of the cells at random, out of those that meet the wishes, the
        // first wish before the next; a wish nothing meets is let go
        function pick(cells, ...wishes) {
            const kept = wishes.reduce((left, wish) => {
                const meet = left.filter(wish);
                return meet.length ? meet : left;
            }, cells);

            return kept[Math.floor(Math.random() * kept.length)];
        }

        // The free cells as near `cell` as any -- near on the board as drawn,
        // not through the wrap at its edges, which the snake goes through and
        // the eye does not
        function nearestFree(free, cell) {
            const away = (pos) => Math.abs(pos.x - cell.x) + Math.abs(pos.y - cell.y);
            const least = Math.min(...free.map(away));

            return free.filter(pos => away(pos) === least);
        }

        /*
         * The word's letters, each on a free cell, and whether that left the
         * board without one: the crown, which ends the session -- see
         * crownSession.
         *
         * A piece at a time (see piecesOf), its letters one after another in
         * the order they are eaten: the first on a free cell at random, and
         * each after it on a free cell beside the one before, on any of its
         * four sides, at random, and beside no other letter of its own piece
         * (see loose). So a piece may read along or back, up or
         * down, and turn as it goes, and the snake takes it from whichever
         * side it starts -- the owner's call, 29 October 2026, the day pieces
         * came in: the first of them went only the way the line reads (see
         * isRtl) or down, because "ADO" in a row read like nothing where it
         * stood for the "ODA" of "TODAY". The next letter is never where the
         * snake came into the last one from, so it is never a turn back the
         * snake cannot make. Where the board leaves no cell beside the last
         * free, the next letter goes as near it as there is room for.
         *
         * And a piece keeps a cell clear all round from the others, diagonals
         * included, where the board has room for it. The letters are drawn
         * bare, with no tile behind them, and pieces that touch read as one
         * heap: on the first board tried all three ran into one another. So a
         * piece is laid whole or not at all, and tried LAY_TRIES ways before
         * it goes down the best way the board allows.
         *
         * With a piece to every letter -- a word of n letters from stage n --
         * there is nothing to keep together or apart, and that is the old
         * board exactly: every letter on a free cell at random.
         *
         * Drawn from the cells that are free rather than tried at random until
         * one is. It made no difference while the snake was short; a snake
         * that fills most of the board left five hundred tries short of a free
         * cell, and the letter went down on the snake. With the crown the
         * board is meant to fill: when there are no more free cells than
         * letters, the letters take every one of them, and those that do not
         * fit are not put out at all.
         */
        // A cell the snake is on
        const taken = (x, y) => snakeBody.some(s => s.x === x && s.y === y);

        function spawnLetters(strangers) {
            lettersOnBoard = [];

            const free = [];
            for (let y = 0; y < GRID_COUNT; y++) {
                for (let x = 0; x < GRID_COUNT; x++) {
                    if (!taken(x, y)) free.push({ x, y });
                }
            }

            // The letters still to be eaten, which is all of them unless the
            // word is being laid out again part of the way through -- see
            // board.shuffle
            const pieces = targetPieces.map(piece => piece.filter(k => k >= nextLetterIndex)).filter(piece => piece.length);

            const apart = pieces.some(piece => piece.length > 1);

            // Laid one way only, up to one board in thirty had pieces touching
            // with the snake a single cell long, and one in five with it forty
            // long. Twenty ways, none in five hundred, and one in ten at most
            // with the snake forty long and a phrase of eight words in nineteen
            // pieces: past that it is room that runs out, not ways to try
            const LAY_TRIES = 20;

            // Which piece each letter laid so far is in, by its cell
            const laid = new Map();
            const key = (pos) => pos.x + ',' + pos.y;

            pieces.forEach((piece, at) => {
                // No letter of another piece in the eight cells round this one
                const clear = (pos) => {
                    if (!apart) return true;

                    for (let dy = -1; dy <= 1; dy++) {
                        for (let dx = -1; dx <= 1; dx++) {
                            const there = laid.get(key({ x: pos.x + dx, y: pos.y + dy }));
                            if (there !== undefined && there !== at) return false;
                        }
                    }
                    return true;
                };

                // A cell on one of the four sides of the last, on the board as
                // drawn and not through the wrap (see nearestFree)
                const beside = (cell, last) => Math.abs(cell.x - last.x) + Math.abs(cell.y - last.y) === 1;

                // Beside no letter of the piece but the last: a whole word to
                // a piece coiled into itself, every "congratulations" but one
                // in twenty-five, and read two ways where it touched itself;
                // one in fifty closed round its last letter, and the snake
                // eating it had nowhere to go but into its own body
                const loose = (cell, path) => path.slice(0, -1).every(pos => !beside(cell, pos));

                /*
                 * A cell for each of the piece's letters, in order. `strict`
                 * lays it a letter beside the last, loose and clear of the
                 * others all the way, or not at all (null); otherwise it goes
                 * the best way the board allows.
                 */
                const walk = (strict) => {
                    const path = [];

                    for (let k = 0; k < piece.length; k++) {
                        const open = free.filter(cell => !path.includes(cell));
                        if (!open.length) break;

                        const last = path[k - 1];
                        const next = last ? open.filter(cell => beside(cell, last)) : open;

                        const unwound = (cell) => loose(cell, path);

                        if (strict) {
                            const fit = next.filter(cell => clear(cell) && unwound(cell));
                            if (!fit.length) return null;

                            path.push(pick(fit));
                        } else {
                            path.push(last ? pick(next.length ? next : nearestFree(open, last), clear, unwound) : pick(open, clear));
                        }
                    }

                    return path;
                };

                let path = null;
                for (let tries = 0; apart && !path && tries < LAY_TRIES; tries++) path = walk(true);

                (path || walk(false)).forEach((pos, k) => {
                    free.splice(free.indexOf(pos), 1);
                    laid.set(key(pos), at);

                    lettersOnBoard.push({
                        char: targetLetters[piece[k]],
                        index: piece[k],
                        x: pos.x,
                        y: pos.y,
                        isEaten: false
                    });
                });
            });

            // The crown is a board the word's own letters fill -- the
            // strangers below only take what is left over
            const full = free.length === 0;

            /*
             * And the strangers, for a word well known -- see DECOYS_FROM:
             * each on a free cell clear of every letter laid, diagonals and
             * all, as a piece is kept clear of the others, so that none of
             * them reads as the end of a piece. Where the board has no such
             * cell, on any free one; where it has none at all, not put out.
             */
            strangers.forEach(char => {
                if (!free.length) return;

                const near = (pos) => [...laid.keys()].some(cell => {
                    const [x, y] = cell.split(',').map(Number);
                    return Math.abs(x - pos.x) <= 1 && Math.abs(y - pos.y) <= 1;
                });
                const pos = pick(free, cell => !near(cell));

                free.splice(free.indexOf(pos), 1);
                laid.set(key(pos), -1);

                lettersOnBoard.push({ char, index: -1, x: pos.x, y: pos.y, isEaten: false, decoy: true });
            });

            return full;
        }

        /*
         * Whether the letter to eat next can be walked to from this end of the
         * snake, over cells nothing stands on, with the board as it is now.
         * Going through the wrap at the edges, as the snake does. The body is
         * taken as it lies, though its tail moves off as it walks: this can
         * only say no too often.
         */
        function wayFrom(end) {
            const want = targetLetters[nextLetterIndex];
            const cell = (x, y) => x + y * GRID_COUNT;
            const letters = new Map(lettersOnBoard.filter(l => !l.isEaten).map(l => [cell(l.x, l.y), l.char]));
            const seen = new Set(snakeBody.map(s => cell(s.x, s.y)));
            const open = [end];

            while (open.length) {
                const { x, y } = open.pop();

                for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
                    const nx = (x + dx + GRID_COUNT) % GRID_COUNT;
                    const ny = (y + dy + GRID_COUNT) % GRID_COUNT;
                    const at = cell(nx, ny);

                    if (seen.has(at)) continue;
                    seen.add(at);

                    const char = letters.get(at);
                    if (char === want) return true;
                    if (char === undefined) open.push({ x: nx, y: ny });
                }
            }

            return false;
        }

        /*
         * The word's letters laid out so as not to shut the snake in, which is the
         * way every layout goes down: a new word, a round started over, the first
         * of a session and the shuffle (the owner's call, 6 November 2026). Until
         * then only the shuffle asked, and a new word could land in front of both
         * ends at once, on a board of twelve by twelve, with the player paying a
         * heart for what the layout had done.
         *
         * Laid at random as any layout is -- see spawnLetters -- and tried again
         * until the head can reach the next letter, or failing that the tail, which
         * the head can be sent to by a crash. A snake coiled shut round both ends
         * keeps the first that did best, for no layout will help it.
         *
         * A word that fills the board goes down at once: there is nowhere for it
         * to shut anything in, and the crown is about to end the session.
         */
        const WAY_TRIES = 20;

        function layLetters(strangers = decoys) {
            const head = snakeBody[0];
            const tail = snakeBody[snakeBody.length - 1];
            let best = null;
            let bestWay = -1;

            for (let tries = 0; tries < WAY_TRIES && bestWay < 2; tries++) {
                if (spawnLetters(strangers)) return true;

                const way = wayFrom(head) ? 2 : wayFrom(tail) ? 1 : 0;

                if (way > bestWay) {
                    best = lettersOnBoard;
                    bestWay = way;
                }
            }

            lettersOnBoard = best;
            return false;
        }

        function spawnHeart() {
            const lettered = (pos) => lettersOnBoard.some(l => !l.isEaten && l.x === pos.x && l.y === pos.y);

            let attempts = 0;
            while (attempts < 500) {
                attempts++;
                const pos = randomCell();
                if (!taken(pos.x, pos.y) && !lettered(pos)) {
                    heartPos = pos;
                    break;
                }
            }
        }

        // Every segment follows the one in front of it, head lands on (x, y)
        function advance(x, y) {
            for (let i = snakeBody.length - 1; i > 0; i--) {
                snakeBody[i].x = snakeBody[i - 1].x;
                snakeBody[i].y = snakeBody[i - 1].y;
            }
            snakeBody[0].x = x;
            snakeBody[0].y = y;
        }

        // Same move, but the old tail cell stays behind as a new segment
        function grow(x, y, char) {
            const oldTailPos = { x: snakeBody[snakeBody.length - 1].x, y: snakeBody[snakeBody.length - 1].y };
            advance(x, y);
            snakeBody.push({ x: oldTailPos.x, y: oldTailPos.y, char });
        }

        /*
         * Whether the head would land on the body as it stands after this
         * step, not before it.
         *
         * The tail leaves its cell in the same step the head arrives, so a
         * head following its own tail nose to tail has somewhere to go. Checked
         * against the body before the move, that cell still held the tail and
         * the step counted as a crash — the snake could never close the
         * one-cell gap behind itself. The tail only stays where it is when the
         * snake grows on this step, and then its cell is still taken.
         */
        function hits(x, y, grows) {
            const after = grows ? snakeBody : snakeBody.slice(0, -1);
            return after.some(s => s.x === x && s.y === y);
        }

        // Rolls the move back and freezes; a collected heart pays for the mistake
        function crash(prev) {
            const heartIdx = prev.findIndex(s => s.char === '❤️');
            snakeBody = prev;

            crashPhase = 1;
            isFrozen = true;

            if (heartIdx !== -1) {
                snakeBody[heartIdx].char = '🖤';
                losingHeartIdx = heartIdx;
                crashes++;
                return 'crashHeart';
            }

            losingHeartIdx = -1;
            return 'crashRestart';
        }

        board.load = (saved, word, stage) => {
            readWord(word, stage);

            if (saved.savedSnake && saved.savedSnake.length > 0) {
                snakeBody = clone(saved.savedSnake);
                dir = clone(saved.savedDir || { x: 0, y: -1 });
                inputQueue = clone(saved.savedInputQueue || []);
                nextLetterIndex = saved.savedNextLetterIndex;
                lettersOnBoard = clone(saved.savedLettersOnBoard || []);
                phase = saved.savedPhase;
                heartPos = saved.savedHeartPos ? clone(saved.savedHeartPos) : null;
                isFrozen = saved.savedIsFrozen;
                losingHeartIdx = saved.savedLosingHeartIdx;
                crashes = saved.savedCrashes;
                inputCooldown = false;
                crashPhase = saved.savedCrashPhase;
                return false;
            }

            placeSnake();
            dir = { x: 0, y: -1 };
            inputQueue = [];
            nextLetterIndex = 0;
            skipBlanks();
            lettersOnBoard = [];
            phase = 'WORD';
            heartPos = null;
            isFrozen = false;
            losingHeartIdx = -1;
            inputCooldown = false;
            crashPhase = 0;
            return true; // fresh round — the caller spawns the letters
        };

        // Writes the round into the game state, which is what gets persisted
        board.persistTo = (saved) => {
            saved.savedSnake = clone(snakeBody);
            saved.savedDir = clone(dir);
            saved.savedInputQueue = clone(inputQueue);
            saved.savedNextLetterIndex = nextLetterIndex;
            saved.savedLettersOnBoard = clone(lettersOnBoard);
            saved.savedPhase = phase;
            saved.savedHeartPos = heartPos ? clone(heartPos) : null;
            saved.savedIsFrozen = isFrozen;
            saved.savedLosingHeartIdx = losingHeartIdx;
            saved.savedCrashPhase = crashPhase;
            saved.savedCrashes = crashes;
        };

        board.snapshot = () => ({
            snakeBody, lettersOnBoard, phase, heartPos,
            isFrozen, losingHeartIdx, crashPhase, dir
        });

        board.phase = () => phase;
        board.isFrozen = () => isFrozen;
        board.crashPhase = () => crashPhase;
        board.progress = () => nextLetterIndex;
        board.layLetters = layLetters;

        board.acceptsInput = () => !inputCooldown && !(isFrozen && crashPhase === 1);
        board.releaseInput = () => { inputCooldown = false; };

        board.letters = () => targetLetters;

        // True when the word filled the board -- see spawnLetters.
        board.setWord = (word, stage) => {
            readWord(word, stage);
            nextLetterIndex = 0;
            skipBlanks();
            phase = 'WORD';
            heartPos = null;
            crashes = 0;
            return layLetters();
        };

        // The word's letters, all eaten, go, and the strangers put out with
        // it (see decoys). Answers the strangers, which the view sees off --
        // see view.sweep.
        board.clearWord = () => {
            const going = lettersOnBoard.filter(l => !l.isEaten);
            lettersOnBoard = [];
            return going;
        };

        // And the heart after it, put out while the strangers are still on
        // the board, so not on a cell one of them is still being seen off
        // from.
        board.beginHeartPhase = () => {
            phase = 'HEART';
            spawnHeart();
            return board.clearWord();
        };

        board.restartRound = () => {
            placeSnake();
            dir = { x: 0, y: -1 };
            inputQueue = [];
            nextLetterIndex = 0;
            skipBlanks();
            phase = 'WORD';
            heartPos = null;
            isFrozen = false;
            losingHeartIdx = -1;
            inputCooldown = false;
            crashPhase = 0;
            crashes = 0;
            layLetters();
        };

        // Second stage of a crash: the snake turns around, head where the tail was
        board.headToTail = () => {
            if (!isFrozen || crashPhase !== 1) return false;

            crashPhase = 2;

            const newCoords = [];
            for (let i = snakeBody.length - 1; i >= 0; i--) {
                newCoords.push({ x: snakeBody[i].x, y: snakeBody[i].y });
            }
            for (let i = 0; i < snakeBody.length; i++) {
                snakeBody[i].x = newCoords[i].x;
                snakeBody[i].y = newCoords[i].y;
            }

            inputCooldown = true;
            return true;
        };

        /*
         * The way out of a dead end: the letters still on the board laid out again
         * at every crash that follows a crash with no letter eaten between the two
         * -- the owner's design, 6 November 2026. Both ends of the snake can come to
         * stand in front of the wrong letter, and then a crash only hands the player
         * from the one to the other.
         *
         * It was a button that day, for a heart, before it was this, and then the
         * shuffle set the count back, so that only every other crash shuffled, until
         * the owner put that right the same day. There is no price of its own now:
         * each crash has cost its heart. A crash with no heart to spend starts the
         * round over, which lays the letters out anyway. In the heart's round there
         * are no letters to lay, and the next word starts the count afresh.
         *
         * Laid out like any word, and what has been eaten is not laid again.
         *
         * Answers the letters as they stood, for the view to fly from.
         */
        const CRASHES_TO_SHUFFLE = 2;

        board.shuffleDue = () => phase === 'WORD' && crashes >= CRASHES_TO_SHUFFLE;

        board.shuffle = () => {
            const was = lettersOnBoard.filter(l => !l.isEaten);
            const strangers = was.filter(l => l.decoy).map(l => l.char);

            inputQueue = [];

            layLetters(strangers);

            return was;
        };

        // false — the press is refused; otherwise says whether it thawed the board
        board.tryUnfreeze = (reqDirX, reqDirY) => {
            if (!isFrozen) return 'notFrozen';

            if (crashPhase === 1) return false;

            if (crashPhase === 2) {
                if (reqDirX === undefined || reqDirY === undefined) return false;

                // Turning straight back into its own neck is not a way out
                if (snakeBody.length > 1) {
                    const neck = snakeBody[1];
                    if (snakeBody[0].x + reqDirX === neck.x && snakeBody[0].y + reqDirY === neck.y) {
                        return false;
                    }
                }

                dir = { x: reqDirX, y: reqDirY };
                inputQueue = [];
                crashPhase = 0;
            }

            isFrozen = false;
            losingHeartIdx = -1;
            return 'unfroze';
        };

        // What a new direction is measured against: the last queued turn, or the current heading
        board.refDir = () => ({ ...(inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : dir) });

        board.enqueueDir = (dx, dy) => {
            const refDir = board.refDir();
            if (snakeBody.length > 1 || inputQueue.length > 0) {
                if (refDir.x === -dx && refDir.y === -dy) {
                    return false;
                }
            }
            inputQueue.push({ x: dx, y: dy });
            return true;
        };

        /*
         * Whether the last crash was into the wrong letter, as opposed to into
         * the snake's own body.
         *
         * The two are the same event to everything downstream — a crash is a
         * crash — and they are not the same mistake. Running into yourself is
         * being bad at snake; taking the wrong letter is not knowing the word,
         * which is the only one worth offering help for.
         */
        let wrongLetter = false;

        board.crashedOnLetter = () => wrongLetter;

        board.step = () => {
            wrongLetter = false;

            if (inputQueue.length > 0) {
                dir = inputQueue.shift();
            }

            const headX = (snakeBody[0].x + dir.x + GRID_COUNT) % GRID_COUNT;
            const headY = (snakeBody[0].y + dir.y + GRID_COUNT) % GRID_COUNT;
            const prev = snakeBody.map(s => ({ ...s }));

            if (phase === 'HEART') {
                const onHeart = !!heartPos && headX === heartPos.x && headY === heartPos.y;
                if (hits(headX, headY, onHeart)) return crash(prev);

                if (onHeart) {
                    grow(headX, headY, '❤️');
                    return 'heart';
                }

                advance(headX, headY);
                return 'moved';
            }

            const touched = lettersOnBoard.find(l => !l.isEaten && l.x === headX && l.y === headY);

            if (hits(headX, headY, !!touched)) return crash(prev);

            if (touched) {
                if (touched.char !== targetLetters[nextLetterIndex]) {
                    wrongLetter = true;
                    return crash(prev);
                }

                touched.isEaten = true;
                crashes = 0;
                nextLetterIndex++;
                skipBlanks();
                grow(headX, headY, touched.char);

                return nextLetterIndex === targetLetters.length ? 'wordDone' : 'letter';
            }

            advance(headX, headY);
            return 'moved';
        };
    }

    /**
     * Keyboard input. Produces direction intents and nothing else — it does not
     * know whether the game is frozen, paused or finished.
     */
    function input() {
        const DIRECTIONS = {
            ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
            ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
            ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
            ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 }
        };
        const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

        let keyDown = null;
        let keyUp = null;

        input.attach = (opts) => {
            input.detach();

            keyDown = (e) => {
                // Space stops the board. Its default is worse than nothing here:
                // on a page whose last press was a chip in the header, the key
                // that pauses would press that chip again instead.
                if (e.code === 'Space') {
                    e.preventDefault();
                    opts.onPause();
                    return;
                }

                const reqDir = DIRECTIONS[e.code];
                if (!reqDir) return;
                // Arrows would scroll the popup otherwise
                if (ARROWS.includes(e.code)) e.preventDefault();
                opts.onDirection(reqDir, !e.repeat);
            };

            keyUp = (e) => {
                if (DIRECTIONS[e.code]) opts.onRelease();
            };

            window.addEventListener('keydown', keyDown);
            window.addEventListener('keyup', keyUp);
        };

        input.detach = () => {
            if (keyDown) window.removeEventListener('keydown', keyDown);
            if (keyUp) window.removeEventListener('keyup', keyUp);
            keyDown = null;
            keyUp = null;
        };
    }

    function getEmptyState() {
        return {
            selectedSetId: null, currentIndex: 0, sessionResults: [], sessionEarly: [], sessionPool: null, sessionAt: null, allowEarly: false,
            hadErrorThisRound: false, showHint: false, heardThisRound: false, usedReveal: false, controlMode: 0, starLevel: 0, recordAt: null, savedSnake: null,
            savedDir: null, savedInputQueue: null, savedNextLetterIndex: 0, savedLettersOnBoard: null,
            savedPhase: 'WORD', savedHeartPos: null, savedIsFrozen: false, savedLosingHeartIdx: -1,
            savedCrashPhase: 0, savedCrashes: 0,
            played: [], starWon: false, gobletWon: false
        };
    }


    // Leaving the screen: anything mid-sentence goes with the screen it
    // belonged to, and so do the waits holding the rest of what it was saying.
    // Winning is not leaving — showVictory stops the same machinery by hand,
    // without the silence.
    function cleanup() {
        clock.stop();
        forgetTaps();
        dropMark();

        // The narration goes with the screen — see `narration`. hush() below
        // cancels the voice it may be waiting on, and a cancelled voice reports
        // back the same way a finished one does.
        narration += 1;

        speech.hush();
        input.detach();
    }

    /*
     * The way back to the catalog, by Back or from the end of the run: the
     * dots along the top gathered into a heap first, which the catalog takes
     * over and flies into the ring of the day (page.gather; the owner, 2
     * January 2027). Once only.
     */
    let gathering = false;

    async function gatherAnd(then) {
        if (gathering) return;
        gathering = true;

        const dots = document.getElementById('snake-dots');
        if (dots) await page.gatherRun([...dots.children], 'snake', state);
        then();
    }

    /*
     * Reads the board out loud as it is collected: every letter as it is eaten,
     * the word it finishes when a space or the end arrives, and the whole line
     * once the last letter is in.
     *
     * Three levels because the target can be three things. A single word is
     * said once, at the end — the word boundary and the end of the line are the
     * same moment, and saying it twice would be a stutter. A phrase says each
     * word as it lands and then the whole of it, which is the only way to hear
     * what the parts add up to.
     *
     * A word of one letter is not spelled out before it is said. The letter and
     * the word are the same sound, and hearing it twice in a row does not teach
     * anything it did not teach the first time.
     *
     * Blanks and punctuation are not announced: neither has a sound of its own,
     * and "space" and "question mark" are not what a reader hears when they read
     * across one. A mark inside the word it was written in is another matter —
     * see worthSaying.
     *
     * One thing at a time, each starting a breath after the one before it has
     * stopped. The waits used to run from the moment a letter started instead,
     * and 420ms is less than a letter takes to say — so the word did not follow
     * the letter, it landed on top of it and cut it off. Waiting on the voice
     * rather than on a guess is also the only way to keep the gap the same on a
     * device that reads slowly.
     *
     * The waits go through clock.after, which the clock clears when the screen
     * is left. A bare setTimeout would keep its word and say it into whatever
     * page the player opened next.
     */
    // The language the board is being read in. Kept here because sayProgress
    // works off the board alone: the board knows its letters, not whose word
    // they spell. Set wherever the target word is.
    let sayLang = null;

    /*
     * A word asked for by hand, rather than said by the board as the snake eats.
     *
     * Here for the language and for the answer. The language is this game's,
     * held in one place instead of at every call; the answer says whether
     * anything is going to be heard, which the caller needs -- a mark it has put
     * up has to come down, and the turn has to be handed on, when nothing is.
     *
     * `asked` for the speaker, the one sound the switch in the header leaves
     * alone; a tap on a letter or a word stays under it, as does the board's
     * own narration in sayInTurn -- see speech.say.
     */
    function sayAloud(text, whenDone, asked) {
        return speech.say(text, sayLang, whenDone, asked);
    }

    /*
     * The words of the line, in order, as ranges of letters, each with the place
     * that decides its fill.
     *
     * Asked of speech.words rather than read off the blanks, so that the board
     * and the cards agree on where a word ends -- at spaces and punctuation
     * since 9 November 2026, when the Split words setting went (see
     * speech.words). A line written without spaces, as Japanese is, is one
     * word: one colour across the whole of it, and a double tap anywhere in
     * it reading the lot.
     *
     * In letters rather than in characters, because everything else here counts
     * the way a reader does: й is two code units and न्न is three, and the board
     * spawns one glyph for each of them.
     *
     * What falls between the words — the spaces, the commas, the question mark —
     * belongs to no range and so takes no colour, which is what a card does with
     * the same marks. They are still out there to be eaten; they are simply not
     * a word.
     */
    function lineWords(letters) {
        const out = [];
        let at = 0;

        speech.words(letters.join('')).forEach(part => {
            const size = speech.letters(part.text).length;

            if (part.isWord) out.push({ from: at, to: at + size - 1, place: out.length });

            at += size;
        });

        return out;
    }

    /*
     * Tapping the finished line, counted rather than read off the event's own
     * click count — phones do not agree about that one, and a second tap is a
     * zoom gesture to some of them.
     *
     * Counted per word and not per box: a fingertip is wider than a letter, so
     * the second tap of a double tap lands on the letter next door as often as
     * not, and in a script without spaces that is most of the time.
     *
     * Snake's own copy, like the ones in cards and in the quiz. The three screens
     * ask the same question of a tap and answer it over different things — three
     * faces of a card, an option, a row of boxes half of which are still "?" —
     * and one version shared between them is how one of them stops being able to
     * change.
     */
    const TAP_GAP = 500;

    /*
     * The voice waits to see what the finger meant; a quarter of a second is the
     * gap between the two taps of a double tap. Without it a letter starts being
     * said the instant it is touched and is cut off by its word a moment later,
     * and every double tap comes out as a stutter.
     */
    const SAY_DELAY = 250;

    let taps = 0;
    let tappedWord = -1;
    let tapTimer = null;
    let sayTimer = null;

    /*
     * Which mark is up, counted rather than named.
     *
     * The voice that finishes has to take its own mark down and nobody else's:
     * by the time it stops, a later tap may have put a different one up, and
     * that tap's own voice is what will clear it.
     */
    let marks = 0;

    /*
     * Never sooner than a short spell after the mark went up. There are two ways
     * to be told the sound is over at once rather than in a second — no voice
     * for the language, or the sound switched off — and either would put the
     * colour on the bar and take it off again in one blink.
     */
    const MARK_LEAST = 450;

    function light(paint) {
        paint();
        marks += 1;
        return marks;
    }

    function until(mark) {
        const born = Date.now();

        return () => {
            if (mark !== marks) return;

            const left = MARK_LEAST - (Date.now() - born);
            if (left <= 0) return view.unlight();

            setTimeout(() => { if (mark === marks) view.unlight(); }, left);
        };
    }

    function forgetTaps() {
        clearTimeout(tapTimer);

        // A word still waiting its quarter second belongs to the line that was
        // tapped. Leave the screen fast enough and it would be said into
        // whatever page was opened next.
        clearTimeout(sayTimer);

        taps = 0;
        tappedWord = -1;
    }

    /*
     * The mark comes down now rather than when the voice reports back.
     *
     * A separate thing from forgetting the gesture, and deliberately not part of
     * it: the gesture is over half a second after the last tap, while the mark
     * belongs to the voice and stays up as long as it is talking — which on a
     * long line is several seconds. Tying the two together took the colour off
     * mid-sentence, every time.
     *
     * The count moving is what tells any wait still out there that the mark it
     * was holding is not the one that is up.
     */
    function dropMark() {
        marks += 1;
        view.unlight();
    }

    // Said and marked at once, for a tap that cannot be deepened by another.
    function sayNow(text, paint, asked) {
        clearTimeout(sayTimer);

        const done = until(light(paint));
        const said = sayAloud(text, done, asked);

        if (!said) done();

        /*
         * And whether a sound happened at all, which is what the speaker
         * charges the round on — see hearWord.
         *
         * say() answers false where there is no voice, and a round charged for
         * silence is a round charged for nothing. The switch in the header no
         * longer silences the speaker: switched off, it is heard and charged
         * like any other press.
         */
        return said;
    }

    /*
     * The mark lands with the finger; the voice waits to see what the finger
     * meant.
     *
     * Only the voice waits. A tap answered by nothing at all for a quarter of a
     * second is a tap that missed, as far as the person tapping can tell — and
     * the mark goes up before it is known whether this device even has a voice
     * for the language.
     */
    function sayLater(text, paint) {
        clearTimeout(sayTimer);

        const mark = light(paint);

        sayTimer = setTimeout(() => {
            const done = until(mark);
            if (!sayAloud(text, done)) done();
        }, SAY_DELAY);
    }

    // The one word a letter stands in, carrying the place it holds in the line:
    // that is what its fill is chosen by, so a word looks the same said alone as
    // it does said inside the line. Nothing, for a letter that is between words.
    const wordAt = (letters, at) => lineWords(letters).find(w => at >= w.from && at <= w.to);

    /*
     * The breath between one thing the board says and the next, counted from
     * where the last one stopped.
     *
     * Short enough to hear the two as one thought — the letter and the word it
     * finished — and long enough that they are two sounds rather than a slur.
     */
    const NARRATION_GAP = 350;

    /*
     * Which screen the narration belongs to, and which letter of it.
     *
     * A chain of waits outlives the moment it was started in, and there are
     * three ways for it to become wrong. The player eats the next letter, and
     * what the board was still saying about the last one is out of date. The
     * player catches the heart, and the line being read is no longer the line on
     * the bar. Or the player leaves, and hush() cancels the voice — which
     * reports back exactly the way finishing does, so the chain wakes up on a
     * screen that is gone and says its word into whatever page was opened next.
     *
     * All three are the same question — is this still the narration that is
     * running — and a number answers it without any caller knowing about the
     * others.
     */
    let narration = 0;

    /*
     * `whenDone` is called once the last of the queue has stopped, and not at all
     * if a later narration takes over — the caller is being told that this one
     * finished, which a narration that was interrupted did not.
     */
    function sayInTurn(queue, whenDone) {
        const mine = narration;

        const next = () => {
            if (mine !== narration) return;

            const said = queue.shift();
            if (!said) return whenDone && whenDone();

            // Marked before it is spoken and for as long as it is spoken, which
            // is what a tap does — see sayLater. The bar is the only place the
            // board can point at, and a letter said with nothing lit is a sound
            // with no source.
            const done = until(light(said.paint));

            const after = () => {
                done();
                clock.after(NARRATION_GAP, next);
            };

            // Nothing was heard — no voice for this, or the sound is off — so
            // there is nothing to wait behind and the rest follows at once. The
            // mark still stands its minimum: see MARK_LEAST.
            if (!speech.say(said.text, sayLang, after, false, said.volume)) after();
        };

        next();
    }

    function sayProgress(whenDone) {
        // Whatever the board was still saying about the letter before this one
        // has been overtaken by events.
        narration += 1;

        const letters = board.letters();
        const done = board.progress();

        // What was just eaten is the last letter before the pointer that is not
        // a blank. The pointer steps over the blanks itself — nothing is spawned
        // for them — so at a word boundary it stands a place further on than the
        // letter that was actually swallowed.
        let index = done - 1;
        while (index >= 0 && BLANK.test(letters[index])) index--;

        if (index < 0) return;

        const atEnd = done === letters.length;
        const phrase = letters.join('');

        // Where the words of this line end — see lineWords. A word closes when
        // its last letter is the one that has just been swallowed.
        const words = lineWords(letters);
        const isPhrase = words.length > 1;

        const spoken = words.find(w => index >= w.from && index <= w.to);
        const closed = !!spoken && index === spoken.to;
        const word = spoken ? letters.slice(spoken.from, spoken.to + 1).join('').toLowerCase() : '';

        // The word is this one letter, so the letter is the word and saying both
        // would be saying it twice.
        const alone = closed && spoken.from === index;

        const queue = [];

        // A letter is said as the board shows it — upper case is how a letter is
        // named. A word is said in the case it was written in: a run of capitals
        // is read out letter by letter by some engines, which is the right sound
        // for one letter and the wrong one for seven.
        //
        // Each carries what to light while it is being said, and they are the
        // same marks a tap puts up: the letter filled behind it, the word filled
        // behind all of its letters, the line filled a colour to a word. A
        // letter in no word at all is lit in the first of those colours — it is
        // a mark between words, and there is no word of its own to borrow from.
        //
        // Each of the three can be switched off in the settings -- the owner's
        // call, 9 November 2026 -- see saysOn. A line of one word says its
        // word at the end, as the line: switched on as either.
        if (!alone && saysAt('Letter') && worthSaying(letters[index])) {
            queue.push({ text: letters[index], volume: saysHow('Letter'), paint: () => view.sayLetter(index, spoken ? spoken.place : 0) });
        }

        if (closed && isPhrase && saysAt('Word') && worthSaying(word)) {
            queue.push({ text: word, volume: saysHow('Word'), paint: () => view.sayWords([spoken]) });
        }

        // A line of one word as loud as the louder of the two it is said as
        const lineAt = isPhrase ? (saysAt('Phrase') ? saysHow('Phrase') : 0)
            : Math.max(saysAt('Word') ? saysHow('Word') : 0, saysAt('Phrase') ? saysHow('Phrase') : 0);

        if (atEnd && lineAt && worthSaying(phrase)) {
            queue.push({ text: phrase.toLowerCase(), volume: lineAt, paint: () => view.sayWords(words) });
        }

        sayInTurn(queue, whenDone);
    }

    /*
     * The snake's own settings, under the sound effects in the panel behind
     * the gear -- see page.settingsButton. The owner's, 9 November 2026: the
     * three things the board says by itself, each on its own, and the
     * capitals. Kept in the settings record, not in the run: a choice of how
     * to play, which a new run keeps.
     */
    const saysOn = (what) => page.setting('snakeSay' + what, true);

    // And how loud, 0.05 to 1, from the slider each of the three is (the
    // owner's call, 9 November 2026): never silent, quiet is the switch's job
    const saysHow = (what) => Math.max(0.05, page.setting('snakeSay' + what + 'Volume', 1));
    const saysAt = (what) => saysOn(what);

    function settingsLines() {
        const says = (name, what, label) => ({
            name, label,
            sound: true,
            on: () => saysOn(what),
            set: (value) => page.saveSetting('snakeSay' + what, value),
            volume: {
                get: () => saysHow(what),
                set: (value) => page.saveSetting('snakeSay' + what + 'Volume', value)
            }
        });

        return [
            says('say_letter', 'Letter', 'Say each letter'),
            says('say_word', 'Word', 'Say each word'),
            says('say_phrase', 'Phrase', 'Say the phrase'),
            {
                name: 'caps',
                label: 'Capital letters',
                on: caps,
                set: (value) => {
                    page.saveSetting('snakeCaps', value);
                    recase();
                }
            }
        ];
    }

    // Whether the board is in play and can be drawn again from the state: not
    // after the session's end, which render would take for a session to leave
    const playing = () => !!state.sessionPool && state.currentIndex < state.sessionPool.length;

    /*
     * The board drawn again where it stands, in the case just chosen: every
     * letter on it and in the snake turned, and the word read again in it.
     * Through the state the board is saved in, and render, which is how a
     * session comes back from a closed popup -- the one way the board is
     * built from what it was.
     */
    function recase() {
        if (!playing()) return;

        board.persistTo(state);

        const turn = (parts) => (parts || []).forEach(part => {
            if (part && typeof part.char === 'string') part.char = shownAs(part.char);
        });

        turn(state.savedSnake);
        turn(state.savedLettersOnBoard);

        render();
        page.save();
    }

    function render() {
        cleanup();

        container.innerHTML = '';

        if (!state.sessionPool) {
            const pool = store.duePool(state.selectedSetId, state.allowEarly, POOL_LIMIT);

            state.sessionPool = pool;
            state.sessionResults = new Array(pool.length).fill(null);
            state.sessionEarly = new Array(pool.length).fill(false);
            state.currentIndex = 0;

            // When this run was dealt its words, which is what every answer in it
            // will be stamped with -- see store.recordRepetition. Kept in the
            // saved state so that closing the popup mid-run does not start a
            // second one in the records.
            state.sessionAt = Date.now();

            // And no record of its own yet -- see noteLength.
            state.recordAt = null;
        }

        let pool = state.sessionPool;

        if (pool.length === 0 || state.currentIndex >= pool.length) {
            state.sessionPool = null;
            state.savedSnake = null;
            state.allowEarly = false;
            store.save();
            page.finish();
            return;
        }

        let currentItem = pool[state.currentIndex];
        let targetWord = currentItem.word.original.toLowerCase();
        sayLang = currentItem.originalLang;

        // Where the word stands on the ladder, which is what the board lays its
        // letters out by -- see piecesFor
        const stageOf = (item) => spacedRepetitions.getWordStats(item.word).stage || 0;

        /*
         * The strangers for a word -- see DECOYS_FROM: past that stage, as
         * many as the stage, drawn at random out of the letters of the set's
         * other words that this word does not have; the same letter twice
         * where the set has fewer than that. Letters only: a mark is nothing
         * to mistake for one.
         */
        function decoysFor(item) {
            const stage = stageOf(item);
            if (stage <= DECOYS_FROM) return [];

            const lettersIn = (text) => lettersOf(text.toLowerCase()).map(shownAs);
            const own = new Set(lettersIn(item.word.original));

            const strangers = [...new Set(store.wordsOf(item.setId)
                .filter(entry => entry.word.original !== item.word.original)
                .flatMap(entry => lettersIn(entry.word.original)))]
                .filter(char => /\p{L}/u.test(char) && !own.has(char));

            if (!strangers.length) return [];

            return Array.from({ length: stage }, () => strangers[Math.floor(Math.random() * strangers.length)]);
        }

        view.mount({
            translation: currentItem.word.translation,
            controlMode: state.controlMode,
            settings: settingsLines(),

            onBack: () => {
                cleanup();
                gatherAnd(() => page.home());
            },

            /*
             * A click on one box of the bar.
             *
             * Still hidden — the box reads "?" — and it is the old "show me the
             * answer", which costs the round. That is the one thing a tap can
             * cost, and it is the only thing that opens a box.
             *
             * Open, and the tap says what is under the finger: the letter, and
             * on a second tap the word it stands in — but only a word that is
             * open to its last letter, collected or shown.
             *
             * A word with boxes still reading "?" is not said at all. Half of it
             * is on the bar and the rest is a guess, and reading it out would be
             * the app supplying the missing letters itself, in the one voice the
             * player has for this language. The letter is answered either way,
             * however often it is tapped: it is there, it is open, and it is the
             * thing being pointed at.
             *
             * There was a third depth — the whole line, on a third tap — and it
             * is gone. The line belongs to the speaker at the head of the bar,
             * and the speaker costs a tenth of the round now (see hearWord);
             * a tap on any collected letter was handing the same sound out for
             * nothing, which made the price something you paid only if you had
             * not found the way round it.
             *
             * Each tap acts at once rather than waiting to see whether another
             * is coming; only the voice waits, in sayLater. A tap answered late
             * reads as a tap that missed.
             */
            onLetterClick: (index) => {
                const letters = board.letters();
                const isShown = (at) => state.showHint || at < board.progress();

                if (!isShown(index)) {
                    forgetTaps();
                    revealHint();
                    return;
                }

                // A blank or a mark says nothing on its own — see worthSaying
                if (!worthSaying(letters[index])) return;

                // The word this letter stands in — see lineWords. A letter
                // that is in none of them is a mark between words, and there is
                // nothing to say about it that worthSaying has not said already.
                const spoken = wordAt(letters, index);
                if (!spoken) return;

                const from = spoken.from;
                const to = spoken.to;

                // A letter is said as the board shows it, upper case, which is
                // how a letter is named; a word in the case it was written in,
                // because a run of capitals is read out letter by letter by some
                // engines. The same two rules sayProgress reads the board by.
                const letter = letters[index];
                const word = letters.slice(from, to + 1).join('').toLowerCase();

                if (from !== tappedWord) {
                    taps = 0;
                    tappedWord = from;
                }

                taps = Math.min(2, taps + 1);

                clearTimeout(tapTimer);
                tapTimer = setTimeout(forgetTaps, TAP_GAP);

                // Open to its last letter, which answers for all of them: the
                // letters are collected in order, and a word given away is given
                // away whole.
                if (taps === 2 && isShown(to) && worthSaying(word)) {
                    return sayLater(word, () => view.sayWords([spoken]));
                }

                sayLater(letter, () => view.sayLetter(index, spoken.place));
            },

            /*
             * The speaker says the line whatever has been tapped, and ends the
             * gesture: a letter still waiting its quarter second would otherwise
             * be said over the top of it.
             *
             * Nothing here touches showHint or hadErrorThisRound. Listening is
             * not a mistake and opens nothing: the marks it paints are over
             * boxes that go on reading "?" until they are found, and the word
             * stays as hidden as it was. What it does cost is a tenth of the
             * round, which is hearWord's business — see the speaker in
             * view.gathered.
             */
            onSayAll: (speaker) => {
                forgetTaps();

                const letters = board.letters();
                const said = sayNow(letters.join('').toLowerCase(), () => view.sayWords(lineWords(letters)), speaker);

                if (said) hearWord();
            },

            // A tap on the board stops the snake -- a panel that arrives while
            // the board is running arrives too late to be used -- and then says
            // what the board can be driven with. Only when there is nothing on
            // screen already: with the d-pad up, the tap is a pause and the
            // answer to "how do I drive this" is in front of the player.
            onBoardClick: () => {
                halt();
                if (!state.controlMode) view.offerControls();
            },

            onShowControls: () => setControls(1),
            onHideControls: () => setControls(0),

            onDirection: (dx, dy) => handleInput({ x: dx, y: dy }, true),

            onDirectionRelease: () => {
                clock.cancelAccel();
                clock.setAcceleration(false);
            },

            onGoDictionary: () => gatherAnd(() => {
                state.sessionPool = null;
                state.savedSnake = null;
                page.home();
            }),

            onGrowMore: () => growMore()
        });

        function refreshDots() {
            view.dots(pool, state.sessionResults, state.currentIndex, state.heardThisRound, state.sessionEarly);
        }

        /*
         * The star hears about a dot the moment the dot takes its colour, and
         * from the same thing the dot is coloured by: green moves it up a
         * step, red takes it back to the outline. So a word that was heard
         * counts as wrong here too, and at the speaker rather than when the
         * round ends — that is when its dot goes red. Called once per round:
         * by scoreRound, or by hearWord before any verdict, never both.
         *
         * A wrong answer with no star up sends nothing. The wave is the answer
         * on its way to the star, and there is no star to reach and nothing
         * for it to change: a red light running off to an empty place only
         * says something happened that did not.
         *
         * Crashes are not told: the star is for the words (see STAR_TOP).
         * Held below the top as it is read, for a session saved while the
         * star took seven steps to fill and kept one of the two it has lost.
         */
        function starAnswered(right) {
            const was = Math.min(STAR_TOP, state.starLevel);
            if (!right && !was) return;

            state.starLevel = right ? Math.min(STAR_TOP, was + 1) : 1;

            // A star put in the achievements is a new one once it is filled
            // again -- see settle
            if (state.starLevel < STAR_TOP) state.starWon = false;

            view.star(was, state.starLevel, view.wave(state.currentIndex, right));
        }

    /*
     * The hand that says a "?" can be pressed, for someone who has not worked
     * that out for themselves.
     *
     * It answers the wrong letter and nothing else. Taking the wrong one is not
     * knowing which letter comes next, and the box is the way out of exactly
     * that, so the offer is made the moment the mistake is: there is no reason
     * to let somebody flounder twice to earn it.
     *
     * And it is withdrawn by the right letter. Someone who has just collected
     * one is not lost any more — they are playing — and a hand still hanging
     * there would be advice about a difficulty that has passed. If they lose the
     * thread again the next wrong letter puts it back.
     *
     * And never again once a word has been opened this way. That is the whole
     * of what the hand knows, and somebody who has done it once knows it too —
     * going on pointing at the boxes afterwards is repeating an instruction to
     * a person already following it.
     *
     * Only in the first game ever played. The board asks for the same thing
     * every round, so an offer that came back on the tenth game would be a
     * permanent feature of the screen rather than an explanation, and anybody
     * who has played twice has either found the box or decided against it.
     *
     * Answered "ever" by the words rather than by a flag: a repetition carries
     * the game that wrote it at the head of its run mark, so a snake repetition
     * anywhere is a snake game already played. Asked once, when the session is
     * built — every word this session finishes writes one of those, and the
     * question is about the games before this one.
     */
    let missedLetter = false;

    const firstSnakeGame = !store.sets().some(set =>
        (set.words || []).some(w => (w.repetitions || []).some(r => store.gameOf(r) === 'snake')));

    /*
     * Called on everything that could change the answer, and it takes the hand
     * down as readily as it puts one up.
     *
     * Clearing is not something the screen does for us any more. The hand used
     * to live inside the box it pointed at and went with every rebuild of the
     * bar; now it lies over the page, and a hand nobody removes is a hand that
     * stays through the next word, the next round and the end of the game.
     */
    function offerReveal() {
        if (!firstSnakeGame || !missedLetter || state.usedReveal) return pointingHand.clear();

        view.pointAtClosed();
    }

        function refreshGathered() {
            // The boxes that were tapped are gone with the redraw, and a tap on
            // one of them counts towards nothing on the boxes that replace them.
            // The mark goes with them: the nodes it was painted on are about to
            // stop existing, and whatever was said over them is over too.
            forgetTaps();
            dropMark();
            view.gathered(board.letters(), board.progress(), state.showHint);
            offerReveal();
        }

        /*
         * How much of the word the player had before they asked to be shown
         * the rest of it, as a share of the whole.
         *
         * Counted in letters and not in boxes: the spaces are boxes on the bar
         * and are neither remembered nor forgotten -- nothing is spawned for
         * them and nothing is gone for. A word of two letters and a space is
         * out of two.
         *
         * Two decimals, and truncated rather than rounded. Two is already more
         * precision than a share of a dozen letters can carry, and truncating
         * is what keeps a word that was opened from ever recording a 1 --
         * which is the one number that means it was not.
         */
        function recalledShare() {
            const letters = board.letters();
            const held = letters.slice(0, board.progress());

            const total = letters.filter(ch => !BLANK.test(ch)).length;
            const known = held.filter(ch => !BLANK.test(ch)).length;

            return total ? Math.floor(known / total * 100) / 100 : 0;
        }

        /*
         * The verdict on a round, written once and not again.
         *
         * Both endings come through here -- the word spelled out, or the word
         * opened -- and a second call for the same word does nothing at all.
         *
         * It has to be said once, because a word can be finished more than
         * once. The repetition goes in when the last letter lands, but the word
         * is only left behind when the heart is caught, and a crash in between
         * starts the same word again with the round still clean. Every lap
         * through that wrote another repetition: three of them inside two
         * minutes carried one word several stages up a ladder whose rungs are
         * days. The dot meanwhile was overwritten in place and went on saying
         * one word, one answer -- so the screen and the shelf disagreed about
         * the same round, and the shelf is the one still there tomorrow.
         *
         * "Written already" is asked of the dot rather than of a flag of its
         * own. The dot is set by both endings, the next word gets a slot of its
         * own, and it is part of the saved state -- so it answers the question
         * through a reload, which a new flag would have had to be taught to do.
         */
        function scoreRound(result) {
            if (state.sessionResults[state.currentIndex]) return;

            /*
             * What the line cost to hear comes off here and not at the speaker,
             * because at the speaker there is nothing to take it off yet: the
             * round can still end as a word spelled out or a word opened, and
             * only one number is ever written.
             *
             * Taken off in hundredths and put back rather than subtracted
             * outright: 0.3 - 0.1 is 0.19999999999999998 in binary floating
             * point, and a repetition is kept for good. Nothing is lost on the
             * way through, because both numbers have two decimals at most —
             * recalledShare truncates to them.
             *
             * Never below nothing. A share is already as low as an answer goes,
             * and -0.1 is not a worse answer than 0 — it is not an answer.
             */
            const paid = state.heardThisRound ? HEARD_COST : 0;
            const final = Math.max(0, Math.round((result - paid) * 100)) / 100;

            store.recordRepetition(currentItem, final, 'snake', { at: state.sessionAt, size: state.sessionPool.length });

            /*
             * And the dot is read off the number rather than told apart from it.
             *
             * Green is the one number that means the word was spelled out and
             * nothing was asked for to spell it. A word collected after hearing
             * it records 0.9, which is a verdict its caller believed was a
             * clean one — asked to name the dot itself, the end of the word
             * would have painted it green over a record that says otherwise.
             */
            state.sessionResults[state.currentIndex] = final === 1 ? 'correct' : 'wrong';

            // And whether it came ahead of the word's timer, a ring among the dots -- see page.wasEarly
            if (!state.sessionEarly) state.sessionEarly = [];
            state.sessionEarly[state.currentIndex] = page.wasEarly(currentItem.word);

            // A heard word told the star at the speaker — see starAnswered
            if (!state.heardThisRound) starAnswered(final === 1);

            store.save();
        }

        /*
         * The line asked for out loud, which is the speaker and nothing else.
         *
         * Charged once. The price is for having been told the word, and being
         * told it twice is the same thing known once — so it is a mark on the
         * round rather than a tally. Kept on the session, like the reveal, so
         * that closing the popup mid-word is not a refund.
         *
         * The dot goes red now; what is written down waits for the end of the
         * round, and scoreRound takes the cost off whatever that end turns out
         * to be. After a verdict there is nothing left to charge — the number
         * is in the log and scoreRound will not write a second one — and the
         * dot is already saying what the round came to.
         */
        function hearWord() {
            if (state.heardThisRound) return;

            state.heardThisRound = true;

            // The dot goes red now, unless a verdict has made it so already
            if (!state.sessionResults[state.currentIndex]) starAnswered(false);

            refreshDots();
            page.save();
        }

        // Showing the answer, which is only ever asked for by clicking a letter
        // that is still hidden
        function revealHint() {
            if (state.showHint) return;

            state.showHint = true;
            state.hadErrorThisRound = true;

            // Asked to see it: a mistake, heard as one
            sfx.lose();

            // The one thing the hand was there to say has now been done, and it
            // was done by the player. Kept on the session rather than in a
            // variable so that closing the popup mid-game and coming back does
            // not make it something to be taught again.
            state.usedReveal = true;

            /*
             * The round is decided here, and not when the word is finally
             * spelled out.
             *
             * Everything after this is the player copying letters off a bar
             * that already shows them. Written at the end instead, the verdict
             * lived only in the dot — open the word, walk out of the game, and
             * dict showed a word nothing had ever happened to. The dot said one
             * thing and the shelf said another, and the shelf is the one that
             * is still there tomorrow.
             *
             * The share is measured before the bar is redrawn below: a moment
             * later it shows the whole word, and by the end of the round every
             * box of it is filled in either way.
             *
             * Saved straight away because the verdict now exists: without it,
             * closing the popup between the reveal and the end of the round
             * would lose it and the word would come back marked clean.
             */
            scoreRound(recalledShare());

            refreshGathered();
            refreshDots();
            page.save();
        }

        // Drawn with the set's record beside it, for the header -- see
        // view.draw. Read at every paint rather than kept, because the growth
        // that sets a new one is noted just before the paint that shows it.
        function paint() {
            view.draw(board.snapshot(), store.recordOf(state.selectedSetId, 'snake', 'maxLength'), recordBeaten());
        }

        // The letters laid out again -- see board.shuffle -- and the board held
        // while they fly.
        function shuffleLetters() {
            const was = board.shuffle();

            dealing = true;
            view.shuffle(was, board.snapshot().lettersOnBoard, () => {
                dealing = false;
                clock.schedule();
            });

            board.persistTo(state);
            paint();
            page.save();
        }

        /*
         * Whether the set's record for length is this session's: its own entry
         * is in the log (recordAt -- see noteLength). That is from the first
         * growth past the record the set held, or, in a set's first session,
         * which has none to pass, from its first growth: a first record is a
         * record.
         *
         * It used to ask for an older entry as well, so that a first session
         * had nothing to beat. Its record was written all the same, but no
         * medal came up in the header or at the end, and that read as the
         * record not being kept at all (reported by the owner, 27 October
         * 2026).
         */
        function recordBeaten() {
            if (!state.recordAt) return false;

            return store.achievementsOf(state.selectedSetId, 'snake')
                .some(entry => 'maxLength' in entry && entry.at === state.recordAt);
        }

        // The strangers for the word -- a round started over puts them out
        // again with its letters
        board.setDecoys(decoysFor(currentItem));

        const fresh = board.load(state, targetWord, stageOf(currentItem));
        if (fresh) board.layLetters();

        /*
         * A snake grown on into more words -- see growMore: the board is the
         * one the last session ended on, the snake and all, and the first of
         * the new words is put out round it as any new word is. Which can
         * take the last free cell, and that is the crown -- see the end of
         * render.
         */
        const grown = growing && !fresh;
        growing = false;

        const crowning = grown && board.setWord(targetWord, stageOf(currentItem));

        refreshDots();
        view.star(0, state.starLevel);

        // The board that was just built, written into the state the snapshot is
        // taken from. Every later board change persists itself from the tick
        // that made it; this is the one arrangement no tick produced, and
        // without it a session saved before the first press has a word but no
        // letters -- and letters drawn again on the way back are letters
        // somewhere else.
        board.persistTo(state);

        /*
         * A new word's letters on their way out of the cloud -- see
         * view.deal -- and the board held while they are: a press is not
         * taken, and a direction held down stops and walks on once they are
         * down.
         *
         * A new word only, the first of the session and each after a heart.
         * A round started over after a crash keeps a word whose translation
         * has been read, and puts its letters down at once; a session coming
         * back from storage has its letters where they were.
         */
        let dealing = false;

        function deal() {
            dealing = true;

            view.deal(board.snapshot().lettersOnBoard, () => {
                dealing = false;
                clock.schedule();
            });
        }

        clock.attach({ onTick: onTick, blocked: () => board.isFrozen() || dealing });
        input.attach({
            onDirection: (reqDir, isNewPress) => handleInput(reqDir, isNewPress),
            onPause: () => halt(),
            onRelease: () => {
                clock.cancelAccel();
                clock.setAcceleration(false);
            }
        });

        /*
         * Stopping the board, and the two ways of asking for it: the space bar
         * and a tap on the board itself.
         *
         * Only stopping. Starting again is what a direction does — that rule
         * was here before either of these and is what makes a pause safe to
         * ask for: whatever wakes the snake also says which way it goes, so it
         * never wakes into a heading the player has forgotten.
         *
         * The position is written down because a pause is where a session is
         * most likely to be left: the popup is closed with the board standing
         * still far more often than mid-run.
         */
        function halt() {
            clock.pause();
            board.persistTo(state);
        }

        /*
         * The d-pad, shown and hidden.
         *
         * Asked for by name at both ends -- the underlined words in the line the
         * board offers, and "hide" in the panel's own corner -- rather than
         * flipped by whatever pressed last. A toggle was right while the board
         * was the only way in and the panel was what it produced; now the thing
         * that shows it and the thing that hides it are different words in
         * different places, and each knows which it is.
         *
         * Anything that is not 0 is the panel: a session saved while the thumb
         * stick still existed carries a 2.
         */
        function setControls(mode) {
            state.controlMode = mode;
            view.setControlMode(state.controlMode);
            page.save();
        }

        // Thaws the board and starts the clock on the first press of a round
        function unfreezeAndResume(reqDirX, reqDirY) {
            const result = board.tryUnfreeze(reqDirX, reqDirY);
            if (result === false) return false;

            if (result === 'unfroze') {
                board.persistTo(state);
                paint();
            }

            if (clock.isPaused()) {
                clock.resume();
                view.banner(currentItem.word.translation, stageOf(currentItem));
                clock.schedule();
                board.persistTo(state);
            }
            return true;
        }

        function stepNow() {
            clock.setAcceleration(false);
            clock.startAccelTimeout();
            clock.forceStep();
        }

        function handleInput(reqDir, isNewPress) {
            if (!reqDir || dealing) return;
            if (!board.acceptsInput()) return;

            const wasFrozenOrPaused = (board.isFrozen() || clock.isPaused());
            const wasPhase2 = (board.isFrozen() && board.crashPhase() === 2);

            if (wasFrozenOrPaused) {
                if (unfreezeAndResume(reqDir.x, reqDir.y)) {
                    if (wasPhase2) {
                        stepNow();
                    } else if (board.enqueueDir(reqDir.x, reqDir.y)) {
                        stepNow();
                    } else if (clock.isPaused()) {
                        clock.schedule();
                    }
                }
                return;
            }

            if (isNewPress && board.enqueueDir(reqDir.x, reqDir.y)) {
                stepNow();
            }
        }

        /*
         * The crash, told as a picture: the head goes out, and a flash of its
         * colour runs down the body to the tail.
         *
         * What actually happens to a crashed snake is that it is turned round —
         * headToTail swaps the coordinates end for end, and every link changes
         * colour where it stands. Done in one frame that is a jump: the same
         * cells, suddenly a different snake, and the player has to work out what
         * they are looking at. Run link by link it is a single readable event —
         * the head leaves the wall it hit, travels the length of its own body,
         * and stops at the far end, which is where the head now is.
         *
         * Nothing moves. Every cell is exactly where it was, and only the colours
         * change — see colourAt. The whole turn is a re-colouring, and this is
         * what makes that legible instead of surprising.
         *
         * Fast on purpose. This is a beat between the crash and playing again,
         * not a cutscene, and it takes the same HEAD_RUN_MS on a snake of any
         * length: the flash runs faster along a longer one. It went at 45ms a
         * link until 3 November 2026, and a long snake kept the player waiting
         * for seconds; then 800 for any length, a second the same day, and two
         * since 6 November 2026 (the owner's calls).
         *
         * Driven by clock.after rather than by the game's own ticks, which is the
         * only way it works at all: there is no free-running clock, and the
         * board is repainted only when the player presses something. Woken
         * when the flash is due at its next link, but no oftener than a frame:
         * along a long snake it passes several links a frame, and each frame
         * writes only the links whose colour it changed -- see put.
         */
        const HEAD_RUN_MS = 2000;
        const HEAD_RUN_FRAME = 16;

        /*
         * The whole of a crash on the path that has nothing to turn round — the
         * spark on the edge the head ran into, and then the round starts over.
         *
         * It was 500, and the note beside it said "a beat long enough to see
         * the spark and no more". No more turned out to be not enough: a crash
         * happens where the head is, and the head is where the eye is not — it
         * is on the letter being aimed at, or on the word above the board, and
         * half a second was over before the eye arrived.
         *
         * Only this path. The other one ends with the snake being turned round,
         * and the flash that runs down the body is itself the beat that says a
         * crash happened.
         */
        const CRASH_RESTART_MS = 1000;

        function runHeadToTail(whenDone) {
            const total = board.snapshot().snakeBody.length;

            // A snake of one link is all head. There is nothing for the flash to
            // run along and nothing that turning it round would change.
            if (total < 2) return clock.after(HEAD_RUN_MS, whenDone);

            // The links behind the head, each holding the flash for an equal
            // share of the run
            const behind = total - 1;
            const began = performance.now();
            let shown = 0;

            const step = () => {
                const gone = performance.now() - began;

                if (gone >= HEAD_RUN_MS) {
                    // Cleared without painting: the frame that follows is the one
                    // headToTail draws, and it is the same picture this leaves —
                    // so there is nothing to see in between, and nothing to flicker.
                    view.headRun(null);
                    return whenDone();
                }

                const at = Math.min(behind, 1 + Math.floor(gone / HEAD_RUN_MS * behind));

                if (at !== shown) {
                    shown = at;
                    view.headRun(at);
                    paint();
                }

                const next = began + at * HEAD_RUN_MS / behind;
                clock.after(Math.max(HEAD_RUN_FRAME, next - performance.now()), step);
            };

            clock.after(HEAD_RUN_FRAME, step);
        }

        /*
         * The blink. It runs for as long as the screen does — standing still,
         * moving, crashed, waiting to be set off again.
         *
         * On its own timer rather than on the tick, and that is what makes
         * "always" possible at all: the board is repainted by a step -- a
         * press, or a button held down -- and by nothing whatever while it
         * waits. clock.after covers both, and it is tracked, so leaving the
         * screen takes the blink with it.
         *
         * The board is not painted for it: the eyes are the one thing a blink
         * changes, and they are written by themselves -- see view.eyesShut.
         * It painted the whole board twice a blink until 3 November 2026.
         *
         * The gap is uneven on purpose. Blinking on a metronome is the one way
         * to make something look less alive than not blinking at all.
         *
         * Numbered, because the loop outlives the state it was started in, and
         * a second one started over the top of it would shut and open the same
         * eyes twice over.
         */
        const BLINK_SHUT_MS = 130;
        const BLINK_GAP_MS = 2400;

        let idleBlink = 0;

        function blinkEyes() {
            const mine = ++idleBlink;
            const gap = () => BLINK_GAP_MS + Math.random() * 2000;

            const open = () => {
                if (mine !== idleBlink) return;

                view.eyesShut(false);

                clock.after(gap(), shut);
            };

            const shut = () => {
                if (mine !== idleBlink) return;

                view.eyesShut(true);

                clock.after(BLINK_SHUT_MS, open);
            };

            clock.after(gap(), shut);
        }

        /*
         * Restarts the round after the crash animation has played out.
         *
         * Saved at once on both paths: until the crash is over the session
         * saved is one frozen in the middle of it -- see the end of render,
         * which finishes a crash a session comes back in.
         */
        function afterCrash(event) {
            // Under the ninth red heart, the goblet put in the achievements
            // is a new one once it is filled again -- see settle
            if (event === 'crashRestart' || redHearts().length < GOBLET_HEARTS) state.gobletWon = false;

            if (event === 'crashHeart') {
                if (!board.headToTail()) return;
                paint();
                board.persistTo(state);
                page.save();
                clock.after(500, () => board.releaseInput());

                // After the turn and not at the blow: the way the new layout looks
                // for starts from the head, and the head has just moved to the
                // other end -- see layLetters.
                if (board.shuffleDue()) shuffleLetters();

                // The line is untouched on this path — the snake is turned round
                // and the letters it had stay collected — so nothing redraws the
                // bar and the offer has to be made by hand.
                offerReveal();
                return;
            }

            clock.pause();
            clock.cancelAccel();

            board.restartRound();
            view.banner(currentItem.word.translation, stageOf(currentItem));

            // After restartRound, so the bar it reads is the one with everything
            // closed again and the hand goes under the first letter.
            refreshGathered();

            board.persistTo(state);
            paint();
            page.save();
        }

        function moveToNextWord() {
            /*
             * Whatever the board was still reading goes with the word that is
             * leaving.
             *
             * The line is read out as the last letter lands, and the heart is
             * one move away: catch it quickly and the reading is still going
             * when the next word arrives. It did not stop — it could not know
             * the bar had been rebuilt under it — so the old line went on being
             * said over the new one, marking the new boxes letter by letter and
             * word by word as it went.
             *
             * Both halves of it stop here: the number retires the chain of waits
             * behind it, hush() the sound already in the air.
             */
            narration += 1;
            speech.hush();

            currentItem = pool[state.currentIndex];
            targetWord = currentItem.word.original.toLowerCase();
            sayLang = currentItem.originalLang;
            state.hadErrorThisRound = false;
            state.showHint = false;
            state.heardThisRound = false;

            board.setDecoys(decoysFor(currentItem));
            if (board.setWord(targetWord, stageOf(currentItem))) return crownSession();

            view.banner(currentItem.word.translation, stageOf(currentItem));
            refreshGathered();
            board.persistTo(state);
            page.save();
            deal();
        }

        /*
         * The end of a session, in two halves, because they want different
         * moments.
         *
         * The board stops the instant the last letter lands — a snake that went
         * on walking while the line was being read out would walk into a wall
         * and lose a round that had already been won.
         *
         * Stopped by hand rather than through cleanup(), which silences the
         * screen it is leaving. Nothing is being left here — the ending is told
         * on the same page, and the last word of the session is still being read
         * out at that moment: sayProgress says the letter as it lands and holds
         * the word and the line behind a wait. cleanup() cancelled the one and
         * cleared the other, so the last word of every session was the one word
         * that went by in silence.
         *
         * The session is closed here too rather than with the ending: leaving the
         * page while the ending is being told has to leave a finished session
         * behind, not one the "Continue" banner will offer to resume onto a
         * board with nothing left on it.
         */
        function stopPlaying() {
            clock.stop(true);
            input.detach();

            clock.setAcceleration(false);
            paint();
            page.endSession();
        }

        /*
         * And the ending begins at once, while the last line is still being
         * read out -- the owner's call, 28 October 2026: the win and what it
         * won are what the player is waiting for, and the voice goes on
         * reading under them.
         *
         * It waited for the line until then. The ending is told in the banner,
         * over the bar, so starting it took away the boxes the narration was
         * marking; a mark asked for a box that is gone finds none and does
         * nothing (see view.sayLetter), and the line is still heard to its end.
         * The wait was however long the voice took, a couple of seconds on a
         * phrase. The crown never waited: it ends a session as a word arrives,
         * and that word is never spelled.
         */
        function showVictory(result) {
            sfx.fanfare(300);
            view.victory(result);
        }

        /*
         * What the session achieved, settled the moment it is over and written
         * into the set's achievements -- see store.achieve -- before any of it
         * is shown: the ending takes seconds to tell, and a popup closed in the
         * middle of it must not take the prizes with it. Answers what the
         * banner is to show.
         *
         * Four, and their names and numbers are the owner's (27 October 2026):
         *
         *   maxLength  the record for length. Written as it grows, not here --
         *              see noteLength; what is read here is whether this session
         *              beat the set's record (recordBeaten), and what it came to.
         *   star       a full star: `star` is how many of the session's words
         *              were answered without a mistake.
         *   goblet     nine red hearts on the snake at the least -- see
         *              GOBLET_HEARTS: `goblet` is how many it carries. One is
         *              dealt after every word but the last, a crash with a heart
         *              to spend turns one black, and a crash with none starts
         *              the round over with a snake of one link, the hearts it
         *              carried gone with it.
         *   crown      the board filled to its last cell as a word arrived --
         *              see crownSession: `crown` is how long the snake was.
         *
         * A star or a goblet goes in once for every time it is filled, and not
         * again at the end of each session it stays full through: a snake
         * grown on into more words (see growMore) carries both, and a star full
         * since the session before is not a second star. `starWon` and
         * `gobletWon` say it is in already; the star going back to its outline
         * clears the one (see starAnswered), a heart lost below the ninth the
         * other (see afterCrash).
         *
         * A run over every set achieves the same and writes nothing: there is no
         * set by its id. Nor has it a record to beat.
         */
        function settle(crown) {
            const body = board.snapshot().snakeBody;
            const hearts = redHearts();

            const star = state.starLevel >= STAR_TOP;
            const goblet = hearts.length >= GOBLET_HEARTS;

            const setId = state.selectedSetId;

            const record = recordBeaten() ? store.recordOf(setId, 'snake', 'maxLength') : 0;

            if (crown) store.achieve(setId, 'snake', 'crown', body.length);
            if (star && !state.starWon) store.achieve(setId, 'snake', 'star', state.sessionResults.filter(r => r === 'correct').length);
            if (goblet && !state.gobletWon) store.achieve(setId, 'snake', 'goblet', hearts.length);

            state.starWon = star;
            state.gobletWon = goblet;

            return { crown, record, star, starLevel: state.starLevel, hearts, goblet };
        }

        // The links of the snake that carry a red heart
        function redHearts() {
            return board.snapshot().snakeBody.map((part, at) => (part.char === '❤️' ? at : -1)).filter(at => at >= 0);
        }

        /*
         * The crown: a word arrived and took the last free cell on the board
         * -- the snake is so long that what is left of the board is no more
         * than the word's letters. There is nowhere to go, and the session is
         * won there and then, with the word it was given still unplayed: no
         * answer is written for it, and it is due as it was.
         *
         * Ended the way the last word ends one -- see stopPlaying -- and moved
         * past the end of the pool, so a screen drawn again finds a finished
         * session and goes back to the catalog rather than dealing this word
         * once more.
         */
        function crownSession() {
            const result = settle(true);

            state.currentIndex = pool.length;
            state.savedSnake = null;
            refreshDots();

            stopPlaying();
            showVictory(result);
        }

        /*
         * "Grow more", at the end of a session the crown did not end -- see
         * view.victory: the same snake goes on into more words, on the same
         * screen, so that a set of a few short words still comes to the crown
         * in the end, to a player who presses it after every session. The
         * owner's design, 3 November 2026.
         *
         * A session of its own -- its words, its dots, its moment in the
         * records and in the analytics (`run_start`) -- that carries on what
         * the snake has: its body where it lies, the hearts on it, the star,
         * the record it is raising. The first of the words comes out of the
         * cloud as soon as the screen is up, with no heart caught before it:
         * a heart comes between two words, as in any session.
         *
         * As many words as could still fill the star and the goblet, ten at
         * the most -- see wordsToGrow -- and ten where both are full: what is
         * left to grow for then is the crown. Fewer where the set has fewer.
         */
        function growMore() {
            const played = state.played.concat(pool.map(wordKey));
            const next = morePool(wordsToGrow(), played);

            // The set emptied under the screen -- from another device, say:
            // nothing left to grow on, and the session is over already
            if (!next.length) return gatherAnd(() => page.home());

            board.persistTo(state);
            state.savedInputQueue = [];

            state.sessionPool = next;
            state.sessionResults = new Array(next.length).fill(null);
            state.sessionEarly = new Array(next.length).fill(false);
            state.currentIndex = 0;
            state.sessionAt = Date.now();
            state.played = played;
            state.hadErrorThisRound = false;
            state.showHint = false;
            state.heardThisRound = false;

            growing = true;
            page.reopen();
            render();
            page.save();
        }

        /*
         * How many words could still fill the star and the goblet: a right
         * answer for every step left of the star (see STAR_TOP), and a word
         * for every red heart short of the ninth, and one more -- the heart
         * comes after a word, and none after the last. Whichever is more,
         * up to a session's worth.
         */
        function wordsToGrow() {
            const star = STAR_TOP - Math.min(STAR_TOP, state.starLevel);
            const red = redHearts().length;
            const goblet = red < GOBLET_HEARTS ? GOBLET_HEARTS - red + 1 : 0;

            return Math.min(POOL_LIMIT, Math.max(star, goblet) || POOL_LIMIT);
        }

        /*
         * The words for it, out of the set the session was played in: first
         * those that are due, then those still waiting on their timers, and
         * last those already played since the session that began it
         * (`played`, by wordKey) -- the owner's order. At random within each,
         * as duePool deals them.
         */
        const wordKey = (item) => item.setId + '\n' + item.word.original;

        function morePool(count, played) {
            const seen = new Set(played);
            const rank = (item) => (seen.has(wordKey(item)) ? 2 : spacedRepetitions.isWordDue(item.word) ? 0 : 1);

            return shuffled(store.wordsOf(state.selectedSetId))
                .sort((a, b) => rank(a) - rank(b))
                .slice(0, count);
        }

        /*
         * The longest the snake has been in this set, kept in the set's
         * achievements as `maxLength` -- see store.noteRecord: one entry for a
         * session that beats the record, raised as the snake grows, and the
         * entries of the sessions before it left as they are. Which entry is
         * this session's is the moment it carries, kept in the session as
         * `recordAt` and saved with it, so a session closed and resumed goes
         * on raising the same one.
         *
         * Taken whenever it grows, which is the only time it can set one: the
         * snake never gets longer any other way, and the one thing that makes
         * it shorter is the crash that starts it over. Every growth is followed
         * by a save the game makes regardless -- the letter, the word, the
         * heart -- so nothing here has to save.
         */
        function noteLength() {
            const at = store.noteRecord(state.selectedSetId, 'snake', 'maxLength', board.snapshot().snakeBody.length, state.recordAt);
            if (at) state.recordAt = at;
        }

        // One tick of the game: the board says what happened, the session
        // decides what it means for the player's progress.
        function onTick() {
            if (board.isFrozen() || clock.isPaused()) {
                // Nothing to step: a tick arriving now only repaints.
                paint();
                board.persistTo(state);
                return;
            }

            const wasHeartPhase = board.phase() === 'HEART';
            const event = board.step();

            // A link more on every one of these -- see noteLength.
            if (event === 'letter' || event === 'wordDone' || event === 'heart') noteLength();

            /*
             * The crash only writes the flag down; the offer itself waits for
             * afterCrash.
             *
             * A crash with no heart to spend starts the round over, and until it
             * does the bar still shows the letters that had been collected. Offer
             * here and the hand goes up under whichever box was next, then jumps
             * to the first one a second later when the round resets — in the
             * first game, which is the only game this runs in, every crash is
             * that kind.
             *
             * A letter collected is answered on the spot: nothing is about to
             * change under it, and the hand should be gone by the time the player
             * looks up from the board.
             */
            if (board.crashedOnLetter()) {
                missedLetter = true;
            } else if (event === 'letter' || event === 'wordDone') {
                missedLetter = false;
                offerReveal();
            }

            // The board starts at every crash -- see view.shudder -- with a
            // knock, and a wrong letter eaten is a mistake heard as one
            if (event === 'crashHeart' || event === 'crashRestart') {
                view.shudder();
                sfx.thud();
                if (board.crashedOnLetter()) sfx.lose(120);
            }

            if (event === 'crashHeart') {
                board.persistTo(state);
                paint();

                const body = board.snapshot();
                view.heartLost(body.snakeBody[body.losingHeartIdx]);

                runHeadToTail(() => afterCrash(event));
                return;
            }

            // Nothing to turn round: the round starts over once the spark has
            // been up long enough to be found by an eye that was elsewhere.
            if (event === 'crashRestart') {
                board.persistTo(state);
                paint();
                clock.after(CRASH_RESTART_MS, () => afterCrash(event));
                return;
            }

            if (wasHeartPhase) {
                if (event === 'heart') {
                    sfx.caught();

                    state.currentIndex++;
                    state.savedSnake = null;
                    refreshDots();
                    store.save();

                    if (state.currentIndex >= pool.length) {
                        const result = settle(false);
                        stopPlaying();
                        showVictory(result);
                    } else {
                        moveToNextWord();
                    }
                } else {
                    board.persistTo(state);
                }
                paint();
                return;
            }

            // A letter eaten pops like a cell picked in Word search, a step
            // higher with every letter of the line
            if (event === 'letter' || event === 'wordDone') sfx.bubble(board.progress() - 1);

            if (event === 'letter') {
                // Redrawn first, and then narrated. A redraw throws the boxes
                // away, and a mark goes with the box it was painted on — so a
                // narration that marked before this ran was marking nodes that
                // were about to be replaced.
                refreshGathered();
                sayProgress();
                board.persistTo(state);
                paint();
                page.save();
                return;
            }

            if (event === 'wordDone') {
                // Redrawn before it is narrated — same reason as above.
                refreshGathered();

                const lastOfSession = state.currentIndex >= pool.length - 1;

                if (!lastOfSession) sayProgress();

                board.persistTo(state);

                /*
                 * A whole word, spelled out without ever asking to see it.
                 *
                 * The other kind of round was written down the moment the
                 * player asked -- see revealHint, which also explains why the
                 * result there is a fraction and not a 0. Nothing is left for
                 * this end to say about a round that went that way: it was
                 * scored, dot and all, before the first of these letters was
                 * collected.
                 *
                 * Whole here means the letters, not the dot. A line that was
                 * heard first is still a line the player spelled out, and it
                 * still comes through here -- scoreRound is where the hearing
                 * is paid for, and it comes to 0.9 and a red dot.
                 */
                const clean = !state.hadErrorThisRound;

                if (clean) scoreRound(1);

                // Spelled clean: the chime of the stage the word has come to
                if (clean) sfx.chime(stageOf(currentItem), 90);

                /*
                 * And the dot says so now, with the last letter, rather than
                 * when the heart is caught.
                 *
                 * The heart is the fee for the next word, not part of
                 * answering this one -- the word was spelled out a move ago
                 * and the repetition is already in the log. The dots were
                 * redrawn only where the index moves, which is at the heart,
                 * so a word could be finished and still look unanswered for
                 * as long as it took to go and get one.
                 */
                refreshDots();

                // The last word of the session ends it; otherwise the player has
                // to catch a heart before the next word appears.
                if (lastOfSession) {
                    state.currentIndex++;
                    state.savedSnake = null;
                    refreshDots();

                    // The strangers go as they go after any word -- see
                    // view.sweep -- with the board still drawn under the ending
                    view.sweep(board.clearWord(), board.snapshot().snakeBody[0]);

                    // The board stops now and the ending comes at once, the
                    // line read out under it — see stopPlaying and showVictory.
                    // What it achieved is settled first, and saved by the end
                    // of the session.
                    const result = settle(false);
                    stopPlaying();
                    sayProgress();
                    showVictory(result);
                    return;
                }

                // The banner keeps the translation through the heart round.
                // It used to be replaced by a single big heart, which said
                // nothing the board was not already saying — there is a heart on
                // it to be caught — and took away the one thing worth reading at
                // that moment: the word just spelled out, next to what it means.
                view.sweep(board.beginHeartPhase(), board.snapshot().snakeBody[0]);
                board.persistTo(state);
                paint();
                page.save();
                return;
            }

            board.persistTo(state);
            paint();
            page.save();
        }

        refreshGathered();

        /*
         * Drawn before the voices were known, which means the speaker at the
         * head of the bar was drawn on trust — an empty voice list reads as "yes"
         * rather than as "no", because a speaker missing from the first word of
         * a session is worse than one that promises a little too much.
         *
         * One redraw when the list lands settles it, and a redraw of the bar
         * rather than of the screen: a screen is a board with a snake somewhere
         * on it, and this is a row of boxes.
         *
         * It began to matter when the speaker stopped waiting for the line to be
         * finished. While it only appeared at the end of a round the list had
         * long since arrived, and the guess was never the one on screen.
         */
        speech.onVoices(refreshGathered);

        view.banner(currentItem.word.translation, stageOf(currentItem));
        if (fresh || (grown && !crowning)) deal();
        paint();
        board.persistTo(state);

        /*
         * A session that comes back in the middle of a crash: frozen in its
         * first moment, the spark on, with the rest of it -- the turn round,
         * or the round started over -- on a timer of the screen that was
         * left, and gone with it. Nothing finished it, and the first moment
         * takes no presses (see board.acceptsInput), so the game stood frozen
         * for good: the popup closed in the second after a crash, and opened
         * again (found 2 November 2026). It is finished here the way it would
         * have been: turned round if it cost a heart, the heart it cost black
         * in the body, and started over if there was none to spend.
         *
         * At the end, after everything the crash calls on has been set up.
         */
        if (board.isFrozen() && board.crashPhase() === 1) {
            afterCrash(board.snapshot().losingHeartIdx >= 0 ? 'crashHeart' : 'crashRestart');
        }

        // And the crown, where the first word a snake grew on into took the
        // last free cell -- see `grown` above. At the end for the same reason.
        if (crowning) crownSession();

        // Started once, here, and it runs until the screen goes.
        blinkEyes();
    }

    snake.render = render;

    // The other theme, the board drawn again in it where it stands -- see
    // recase -- and only the palette after the session's end
    snake.retheme = (isDark) => {
        snake.setTheme(isDark);
        if (!playing()) return;

        board.persistTo(state);
        render();
        page.save();
    };

    snake.setTheme = (isDark) => {
        const t = tokens.of(isDark);

        view.setTheme({
            backBtn: t.muted,
            dotIdle: t.border,

            // The way out and the sound stand on the page, like dict's header
            // buttons, and are outlined the same — see tokens.chrome.
            chromeBorder: t.chrome,

            // The quiet ink of the line under the board and of the cross that
            // puts the d-pad away.
            panelMuted: t.muted,
            // The stage in the dot of the word in play (see stageInDot): the
            // page's quiet ink, as on the way out beside it, on the waiting
            // dot's own colour. It was the page's full ink, and shone out of
            // the header brighter than anything in it (the owner, 3 November
            // 2026).
            stageInk: t.muted,
            /*
             * The star's gold, which is a colour of its own and in no token:
             * nothing else in the app is a prize. One gold in both themes,
             * like the coral and the mint. Its outline is the same gold on the
             * navy, and deeper on the cream, where that gold comes to 1.6
             * against the page and an empty star would be an outline you had
             * to know was there.
             */
            star: '#f5bf3a',
            starEdge: isDark ? '#f5bf3a' : '#b7860f',
            // Darker than `soft` in the light theme, where soft is a hair off the
            // page ground and the banner all but vanishes into it. The dark
            // theme keeps soft, which already stands clear of its ground.
            hintBg: isDark ? t.soft : t.border,
            hintBorder: '1px solid ' + t.border,
            // Ink rather than mint: this is the word to read, and mint on the
            // light theme's white panel is 2.1:1.
            hintText: t.ink,
            boardBg: isDark ? page.ground() : t.surface,
            boardBorder: t.border,
            boardShadow: '0',
            /*
             * The d-pad and the header chips stand straight on the page, with no
             * card under them, so they have to be the thing that lifts.
             *
             * On the dark theme `soft` does that — it is the ground raised a
             * step. On the light theme it cannot: every light neutral is within
             * a tenth of every other, so a soft-filled button on the page was
             * 1.06 against it, which is a button you find by knowing where it is.
             * White gives it the 1.32 a card gets, and the border does the rest.
             */
            dpadBg: isDark ? t.soft : t.surface,
            dpadBorder: t.border,
            dpadColor: t.ink,
            // The speaker at the end of a finished line is an offer rather
            // than the thing to press, so it sits in muted like the ones in
            // cards and quiz.
            sayIcon: t.muted,

            letterPending: t.muted,
            /*
             * A collected letter turns mint — the colour progress and a right
             * answer are painted in everywhere else in the app, and collecting a
             * letter is exactly that.
             *
             * The deep mint on the light theme, and it is the same statement in
             * a readable voice. Mint is mid-light by design: on the dark banner
             * it is 5.8 against its ground, on the light one 1.4, which is a
             * letter you have to go looking for. progressFill exists for exactly
             * this and is the same hue.
             */
            letterCollected: isDark ? t.progress : t.progressFill,
            letterHinted: t.muted,
            grid: t.soft,
            // The letters keep the mint that progress and a right answer are
            // painted in — the deep one on the light theme, where the board is
            // white and the light mint comes to 2.1 against it. The head takes
            // the coral of the button you press: the thing you steer told apart
            // from the thing you steer at, and far enough from the body's blues
            // and violets to stay legible against every segment behind it.
            boardLetter: isDark ? t.progress : t.progressFill,
            // The empty heart after a line collected (see view.gathered): the
            // red of the heart on the board, the same on both themes
            heartToCatch: '#e5364b',
            // And a heart spent on a crash, black on its link, the same on both themes too
            heartSpent: '#1d1f24',
            head: t.accent,
            // The two buttons at the end of a session -- back, and "Grow
            // more": buttons to press, in the coral every such button is in
            growBg: t.accent,
            growInk: t.onAccent,
            /*
             * The body, along its length.
             *
             * It used to cross a hundred degrees of hue at high saturation —
             * cyan to violet — and what that bought was a snake so loud it
             * competed with the letters it was there to collect. The point of
             * the ramp is to say which end is which and to keep a coiled snake
             * readable where it lies alongside itself; a rainbow is more than
             * that costs.
             *
             * Thirty degrees now, teal drifting to blue, and the work is done by
             * lightness instead: the body goes from light at the neck to dark at
             * the tail on the dark theme, the other way on the light one, so on
             * either the far end is the end that fades into its ground. Two
             * neighbours still differ in two ways at once, which is what makes a
             * coil legible; they simply no longer differ in kind.
             *
             * A segment carrying a letter is deeper and more saturated than a
             * plain one, and that gap is kept — it is the one place the body has
             * anything to say, and the white letter on it needs the contrast.
             */
            bodyHueStart: isDark ? 186 : 200,
            bodyHueEnd: isDark ? 214 : 228,
            bodySatChar: isDark ? 66 : 72,
            bodySatPlain: isDark ? 40 : 46,
            bodyLightChar: isDark ? 50 : 45,
            bodyLightPlain: isDark ? 38 : 60
        });
    };

    // The third argument is the previous session, handed over even on a fresh
    // start so a game can carry its own settings across. Progress never rides along.
    snake.start = (setId, allowEarly, previous) => {
        state.selectedSetId = setId;
        state.allowEarly = allowEarly;

        // Whether the d-pad is up is a setting, not progress: a new session keeps it
        if (previous && previous.controlMode !== undefined) state.controlMode = previous.controlMode;
    };

    snake.getState = () => ({
        selectedSetId: state.selectedSetId,
        currentIndex: state.currentIndex,
        sessionResults: state.sessionResults,
        // Which of them came ahead of their timers, rings among the dots
        sessionEarly: state.sessionEarly,
        sessionPool: state.sessionPool,

        // Goes with the pool it belongs to. Left out, a run that was interrupted
        // came back nameless, and the answers after the break were recorded
        // without saying which run they were part of.
        sessionAt: state.sessionAt,

        allowEarly: state.allowEarly,
        controlMode: state.controlMode,
        hadErrorThisRound: state.hadErrorThisRound,
        showHint: state.showHint,

        // Paid for this word and no other, like the two above it: a session
        // that comes back from a reload comes back owing what it owed.
        heardThisRound: state.heardThisRound,

        usedReveal: state.usedReveal,

        // The star is the session's and goes with it — see STAR_TOP. Kept
        // here so that a popup closed and opened again is the same session
        // with the same star, and not one that has forgotten its run.
        starLevel: state.starLevel,

        // The session's own entry in the record for length -- see
        // noteLength. A session that comes back without it would start a
        // second entry for the same record.
        recordAt: state.recordAt,

        // What a snake grown on carries over from the sessions before -- see
        // growMore and settle: the words played since the one that began it,
        // and whether the star and the goblet are in the achievements already
        played: state.played,
        starWon: state.starWon,
        gobletWon: state.gobletWon,

        savedSnake: state.savedSnake,
        savedDir: state.savedDir,
        savedInputQueue: state.savedInputQueue,
        savedNextLetterIndex: state.savedNextLetterIndex,
        savedLettersOnBoard: state.savedLettersOnBoard,
        savedPhase: state.savedPhase,
        savedHeartPos: state.savedHeartPos,
        savedIsFrozen: state.savedIsFrozen,
        savedLosingHeartIdx: state.savedLosingHeartIdx,
        savedCrashPhase: state.savedCrashPhase,
        savedCrashes: state.savedCrashes
    });

    snake.setState = (snap) => {
        if (!snap) return;
        state = { ...getEmptyState(), ...snap };
    };

    // Sub-modules are initialized once, like the top-level ones
    view(container);
    clock();
    board();
    input();
}

bootGame('snake', snake);

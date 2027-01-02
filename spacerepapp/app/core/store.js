/**
 * The word sets: the single owner of the domain data.
 * Reads are synchronous and hand out live references — rendering, bubbles
 * and the snake game loop cannot await a promise on every access, and the
 * rule "the same word in two sets keeps independent histories" relies on
 * object identity inside `sets`. Writes go through storage.
 *
 * The in-memory copy is rebuilt on every page load. That is the point: it is
 * the working copy of one page, never the place anything is kept.
 */
function store() {
    let sets = [];

    /*
     * Writes onto the set which language each of its two sides is in:
     * `originalLang` and `translationLang`.
     *
     * On the set and not on each word, which is the whole of the model now. A
     * set is a pair of languages and a list of pairs of words, which is what
     * anybody writing one means by it; the alternative -- a language per word --
     * could hold a set in eight languages at once, and the price was that every
     * screen, every game and every form had to ask each word separately what it
     * was, for an answer that was the same on all of them.
     *
     * The answer is worked out from the whole column at once, because that is
     * where the evidence is. Most words are ordinary letters that any of a dozen
     * languages could have written; the column is named by the one word in it
     * that happens to carry a local letter, and reading all of them is the only
     * way to meet that letter at all.
     *
     * A column that really does hold several languages is now answered with the
     * commonest of them rather than word by word. It is a set somebody typed
     * wrong, and one language is a better answer to that than a set which is
     * quietly half one thing and half another.
     *
     * A word that already names its language is left alone. The detector is a
     * guess and the field may hold something better than a guess — what makeSets
     * wrote down, or what a person chose in the form — and a guess has no
     * business overwriting it on every edit. Only the words that have no answer
     * get one, and the column they are read against is the whole column, the
     * already-named words included: they are the evidence.
     *
     * `preferred` is the languages each side is likely to be in, a list under the
     * name of its field -- see speech.languageOfAll. What the other side prefers is
     * still this person's language, so it is what this side falls back on.
     */
    function label(set, preferred) {
        const words = set.words || [];
        const likely = preferred || {};

        [['originalLang', 'original', 'translationLang'], ['translationLang', 'translation', 'originalLang']].forEach(([field, side, other]) => {
            if (set[field]) return;

            const guess = speech.languageOfAll(words.map(w => w[side]), likely[field], likely[other]);

            // Nothing recognised — digits, an empty column — leaves the field
            // absent rather than putting a null in the saved data.
            const found = guess.lang || commonest(guess.perText);
            if (found) set[field] = found;
        });

        return set;
    }

    async function load() {
        const savedSets = await storage.get('word_sets');
        if (savedSets) sets = savedSets;

        views = (await storage.get('set_views')) || {};

        const kept = await storage.get('inventory');
        inventory = Array.isArray(kept) ? kept : [];
    }

    function save() {
        return storage.set('word_sets', sets);
    }

    /*
     * The language most of a mixed column is in.
     *
     * Only reached when the detector refused to name the column outright, which
     * means it saw more than one language in it. Ties go to whichever was met
     * first, and that is as good an answer as any: the question has no right
     * answer by then, only a least surprising one.
     */
    function commonest(perText) {
        if (!perText) return null;

        const count = new Map();
        let best = null;

        perText.forEach(tag => {
            if (!tag) return;

            const n = (count.get(tag) || 0) + 1;
            count.set(tag, n);

            if (!best || n > count.get(best)) best = tag;
        });

        return best;
    }

    store.label = label;

    /*
     * The sets anybody is shown: every set but the archived ones.
     *
     * Deleting a set archives it rather than taking it out of the list -- see
     * archive below -- so the list holds sets that are gone as far as anybody
     * looking is concerned. This is the one place that says so. Every reader
     * of sets goes through here, the games' pools included, and an archived
     * set that slipped past one of them would be deleted words turning up in
     * a game.
     *
     * The two sets of the piggy bank are left out the same way (9 December
     * 2026): the tray bank the words come from (`traybank`), put on the server by
     * the owner for each player, and the tray they are moved into (`tray`) -- see
     * calendar.js. Nobody is shown either as a set and nothing plays them;
     * the calendar card draws them. They travel with the sets, which is why
     * they are sets.
     */
    const live = () => sets.filter(s => !s.archived && !s.traybank && !s.tray);

    // Live references into `sets` — the games build their own session pools from these
    function wordsOf(setId) {
        const set = live().find(s => s.id === setId);
        if (!set) return [];

        // The set's two languages travel with every word taken out of it. A
        // game is handed a flat list and has no set to look up, and this is the
        // one thing on a word that is not on the word.
        return set.words.map(w => ({
            setId: set.id,
            originalLang: set.originalLang,
            translationLang: set.translationLang,
            word: w
        }));
    }

    /*
     * Fisher-Yates, on a copy of the list rather than in place.
     *
     * Every index gets an equal chance at every place, which the one-liner
     * people reach for — sort() with a random comparator — does not: a sort is
     * entitled to assume its comparator is consistent, and given one that is
     * not, what comes out depends on which sort the engine happens to use.
     */
    function shuffled(list) {
        const out = list.slice();

        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const keep = out[i];
            out[i] = out[j];
            out[j] = keep;
        }

        return out;
    }

    /*
     * The one word-selection rule, shared by every game: whatever is due, or —
     * when the player chose to play early and nothing is due — everything.
     *
     * Shuffled, and shuffled before the limit rather than after it. Two things
     * come of that, and both are wanted. A session asks its words in a different
     * order every time, so what is being learned is the word rather than the
     * place it sits in the row. And when more is due than fits in one session,
     * it is a different handful each time: taken in order, the first ten due
     * words were the whole of every session until they were answered, and the
     * eleventh waited however long that took.
     *
     * The catalog calls this to count what is due and never looks at the order;
     * a shuffle it throws away costs nothing on a list this size.
     *
     * The same whatever the set's view says: the view is how a set looks and
     * nothing more (the owner, 2 January 2027; until then a set with the spaced
     * repetition system switched off in it had every word due, and was played
     * whatever its timers said).
     */
    function duePool(setId, allowEarly, limit) {
        const items = wordsOf(setId);
        const due = items.filter(i => spacedRepetitions.isWordDue(i.word));
        const pool = shuffled((allowEarly && due.length === 0) ? items : due);
        return limit ? pool.slice(0, limit) : pool;
    }

    /*
     * A set joins the list, with the moment it did written on it.
     *
     * Written here because this is the one door a new set comes through -- a
     * form just saved, a shelf just built out of a language just named -- and a
     * second place to write it is a place to forget it the day a third kind of
     * set appears.
     *
     * What reads the date is the order of the catalog, where a set just made has
     * to stand above sets with months of answers in them. Nothing else on a set
     * says when it arrived: the order the store keeps them in says it only
     * against other sets nobody has played, which put a set typed a minute ago
     * underneath every set its reader had ever opened.
     *
     * Sets made before the field carry no date, and none can be invented for
     * them -- when they were made was never written down anywhere. Absent reads
     * as "not known", which leaves them ordered by their answers alone, exactly
     * as they are ordered now.
     *
     * `byHand` for a set a person wrote, which is a change they made and is
     * dated as one; a set the app built for a language is not -- see touch.
     */
    function addSet(set, byHand) {
        set.createdAt = Date.now();
        if (byHand) touch(set);
        sets.unshift(set);
    }

    /*
     * When a person last changed a set, written on it as `changedAt`: the date
     * synchronisation compares -- see sync.js and docs/BACKEND.md.
     *
     * Every change a person makes to a set comes through here: an answer, a
     * record, a set written by hand, an edit, an archive and a return from it
     * -- and, from 26 to 29 October 2026, a game pinned to its row or taken off
     * it (see docs/ARCHITECTURE.md, "Список — не полка").
     * One place, because a change that forgot to write the date is a change
     * that never leaves the device -- nothing else tells sync it happened.
     *
     * Only a person's changes. A set the app made by itself -- the starter set,
     * the ones built out of the table when a language is chosen -- carries no
     * date at all, and that is what lets it lose to any copy somebody has
     * played. Dated, the untouched copy a new language builds on this device
     * would be newer than the one with a month of answers that the same
     * language built on another, and would replace it.
     *
     * Absent reads as "never changed", which is also true of every set saved
     * before the field existed -- see docs/BACKEND.md on why that needs no
     * translation in migrate.js.
     */
    function touch(set) {
        if (set) set.changedAt = Date.now();
    }

    /*
     * How a set is shown on this device: one set can be a course and the next
     * a list to read through -- the owner's calls, 4 November 2026. The menu
     * that writes it is the eye on the set's card in the catalog.
     *
     * Beside the sets and not on them, under a key of its own, because it does
     * not travel: what reads well in a popup is not what reads well on a phone.
     * `word_sets` goes to the server whole, so a field on a set goes everywhere
     * the set does -- it was one for a day, and each device kept changing what
     * the others had chosen. Not dated either, for the same reason: changing
     * how a set looks is no change to the set, and the date is what would have
     * sent it, over the answers another device has -- see touch.
     *
     * Read with the sets, by the catalog and by the games alike, since duePool
     * needs it (see `srs`). Not in localStorage, which is for what has to be
     * known before the first frame, and nothing here is drawn before the sets
     * are read.
     *
     * Only what differs from the default is written, and what is not there reads
     * as the default, so a set nobody has touched looks the way it always did --
     * and the record is also what the analytics read, as it stands, for what is
     * set on a device: see `views` in track.js, and docs/ANALYTICS.md. By id, and
     * a set that goes keeps its entry: it may come back -- see restore.
     *
     * Every switch here is a look and nothing more (the owner, 2 January 2027):
     * what the app does with the words -- which are due, which answer came
     * early, where the sign of a hidden game would rather hide -- is the same
     * whatever the view, and so is the count of the words ready in the set's
     * head, which is no card's. `srs` off takes the timers, the marks and the
     * hop off the cards, and that is all it does; until that day it made every
     * word of the set due as well (see duePool), and took the count away.
     * The answers go on being written exactly as they were, with their moment
     * and result, and srs.js reads them by the same rules -- switched back on,
     * the set is what it would have been had the switch never been touched. The
     * marks and the hop keep their own switches meanwhile, for the same reason.
     *
     * `missed` is off unless the set's menu says otherwise (the owner, 26
     * November 2026; on until then): the small dots of the repetitions that
     * were missed are there for whoever looks for them, and a row of them on
     * every bubble was more than most wanted to see. A view that turned them
     * off before keeps `missed: false`, which now says what the default does
     * and goes the next time the view changes -- see setView.
     *
     * So are the translation and the marks of the answers, `regular` and
     * `early` (the owner, 27 December 2026; on until then): a set shows its
     * words alone, as the catalog's mockup does, and the card of a word has
     * the translation on its back and every mark under it whatever the view.
     * The same goes for a view that turned them off before.
     *
     * `dashes` off takes the dashed line off the words whose timers run (the
     * owner, 2 January 2027) -- see edge in hunt.js -- and off their big cards
     * with it. That is all: the sign of a hidden game still takes them last.
     *
     * `ripen` off stills the glint that goes over the words whose timers run
     * (the owner, 2 January 2027) -- see .bubble-sheen in app.css.
     */
    const VIEW_DEFAULTS = {
        original: true,
        originalSize: 13.3,
        translation: false,
        translationSize: 13.3,
        srs: true,
        missed: false,
        regular: false,
        early: false,
        bounce: true,
        dashes: true,
        ripen: true
    };

    let views = {};

    const viewOf = (set) => ({ ...VIEW_DEFAULTS, ...views[set.id] });

    function setView(set, changes) {
        const view = { ...views[set.id], ...changes };

        Object.keys(view).forEach(key => {
            if (view[key] === VIEW_DEFAULTS[key]) delete view[key];
        });

        if (Object.keys(view).length) views[set.id] = view;
        else delete views[set.id];

        return storage.set('set_views', views);
    }

    /*
     * Deleting a set, which keeps it.
     *
     * Marked and left in the list, on this device and on the server: a
     * deletion is then a change like any other, carried by sending the set
     * whole. Taken out instead, the set would come back from the next device
     * that still had it, and saying that it went would need a record of its
     * own.
     *
     * It also leaves the way back open -- restore, which is what choosing a
     * language again does for the sets built for it, history and all.
     */
    function archive(setId) {
        const set = sets.find(s => s.id === setId);
        if (!set) return;

        set.archived = true;
        touch(set);
    }

    function restore(setId) {
        const set = sets.find(s => s.id === setId);
        if (!set || !set.archived) return;

        delete set.archived;
        touch(set);
    }

    /*
     * A set as another device last saved it, put in place of the one here:
     * synchronisation replaces whole sets and never merges them -- see sync.js.
     *
     * In the same place in the list, because the order of the list is the last
     * tie-breaker of the catalog's order; a set nobody has seen here yet goes
     * to the end.
     */
    function put(set) {
        const at = sets.findIndex(s => s.id === set.id);

        if (at === -1) sets.push(set);
        else sets[at] = set;
    }

    /*
     * The pool item carries setId + original, so the live word object is resolved in its own
     * set only — the same word placed in two sets keeps independent histories.
     *
     * `result` is a number from 0 to 1 and only 1 is a success — srs.js reads
     * it as `result === 1` and nothing else. Flashcards and quiz have nothing
     * to say between the two and write one or the other; snake writes the share
     * of the word the player had before asking to be shown it, which is a
     * mistake like any other and is a different mistake from having none of
     * it. Nothing downstream ranks the fractions yet; they are recorded
     * because they are what happened.
     */
    /*
     * Which run of which game an answer belongs to, written onto the answer as
     * one string: "flashcards|1791234567890|10" -- the game, the moment that run
     * was dealt its words, and how many words it was dealt.
     *
     * The moment is both the time and the name: two runs cannot start in the
     * same millisecond, so the number tells them apart as well as any id would.
     *
     * One field and not three, which is what it says written out: `"game":` and
     * `"session":` and `"sessionSize":` on every record, against `"run":` once.
     * Nothing else saved here grows without end -- a set is typed once, a
     * setting is written once -- and these are the one thing kept for good, one
     * per word per run for as long as the app is used. Thirty-odd characters of
     * key names on each of them is the whole reason, and the parts are a game
     * id and two numbers, so a separator can be a character none of them holds.
     *
     * Order is fixed and the game comes first, because it is the one part
     * anything reads today -- see gameOf, which is a split and not a parse.
     *
     * On every repetition rather than in a log of its own. These records are the
     * only thing this app keeps for good; a log beside them would be a second
     * account of the same events, free to drift from the first and to be left
     * half-written when a popup closes. Here the fact arrives with the answer or
     * not at all.
     *
     * The other two parts answer the questions nothing can answer today: how
     * many runs there have been, which were played to the end -- count the
     * distinct words carrying one mark and hold that against the size written in
     * it -- and how long a run took, from the first of its answers to the last.
     * Nothing reads them one by one yet. They are recorded because they are
     * cheap to record now and impossible to recover later. The mark whole is
     * read as the name of a run: the card of the day finds the answers of the
     * last one by it, to draw in what the last game added (calendar.js,
     * 1 January 2027).
     *
     * Distinct words, not records: it is one answer per word per run, but that
     * is three guards in three games rather than something the shape forbids.
     */
    const RUN_SEP = '|';

    const runMark = (game, session) =>
        (session ? [game, session.at, session.size] : [game]).join(RUN_SEP);

    /*
     * The game that wrote an answer, which is the only part of the mark that is
     * read anywhere.
     *
     * Here rather than at the one place that asks, because what it knows is the
     * shape of the mark, and the shape belongs to this file -- the day a fourth
     * part is appended, nothing outside has to hear about it.
     *
     * A record with no mark answers with nothing: 0.1.2 wrote no game at all,
     * and an answer from before 0.2.4 keeps its game in a field nothing reads any
     * more -- see migrate.js.
     */
    const gameOf = (rep) => String((rep && rep.run) || '').split(RUN_SEP)[0];

    function recordRepetition(poolItem, result, game, session) {
        const entry = { timestamp: Date.now(), result: result, run: runMark(game, session) };

        const set = sets.find(s => s.id === poolItem.setId);
        const liveWord = set ? set.words.find(w => w.original === poolItem.word.original) : null;
        if (liveWord) {
            if (!liveWord.repetitions) liveWord.repetitions = [];
            liveWord.repetitions.push(entry);
            touch(set);
        }

        // Keep the session pool copy in sync (it is a separate object after a page reload)
        if (poolItem.word !== liveWord) {
            if (!poolItem.word.repetitions) poolItem.word.repetitions = [];
            poolItem.word.repetitions.push(entry);
        }

        // Handed back, for a game that may take it back -- see forgetRepetition
        return entry;
    }

    /*
     * An answer taken back, found by its moment: Flashcards lets the player go
     * back to a card of the run and answer it the other way (the owner's call,
     * 20 November 2026), and the answer given first is then not what happened
     * -- the second is. Taken out of the word's history rather than left with
     * a correction after it, because srs.js reads every answer as an answer:
     * left in, the first would still cost the word its stage.
     *
     * Only ever the answer just given in the same run, by the game that gave
     * it. Dated like any change a person makes, so that it travels -- see
     * touch.
     */
    function forgetRepetition(poolItem, timestamp) {
        const set = sets.find(s => s.id === poolItem.setId);
        const liveWord = set ? set.words.find(w => w.original === poolItem.word.original) : null;

        [liveWord, poolItem.word].forEach(word => {
            const reps = word && word.repetitions;
            const at = reps ? reps.findIndex(r => r.timestamp === timestamp) : -1;
            if (at !== -1) reps.splice(at, 1);
        });

        if (liveWord) touch(set);
    }

    /*
     * What a game has achieved in a set, as a log: one entry for each thing
     * achieved, in the order it happened, added to and never rewritten.
     *
     * On the set, under `achievements`, keyed by game, and each entry is one
     * name with its measure and the moment: { snake: [ { maxLength: 34, at },
     * { star: 7, at }, { goblet: 9, at }, { crown: 131, at } ] }. The name is
     * the game's own word for the achievement and the number is what it came
     * to -- see the game for what each one counts. Decided by the owner on
     * 27 October 2026, in place of { snake: { length: { best, at } } }, which
     * kept the best and nothing else; migrate.js carries that shape over.
     *
     * Old entries stay as they were (the owner's rule): a later run that does
     * better adds an entry of its own, so the log is every record there has
     * been, and the record is the largest in it. It grows with the runs that
     * achieve something, a few entries at most for a run of ten words that
     * writes ten answers, which is why a log is affordable where a set already
     * keeps every answer it was ever given.
     *
     * On the set because achievements are a set's own -- the same game played
     * on another set is another log -- and because a set's lifetime is the
     * right one for them: deleted with the set, untouched when its words are
     * edited, since the form changes a set in place. It travels with the set:
     * devices replace whole sets and never merge them, so there is no rule here
     * for two copies of a log -- see docs/BACKEND.md, where the one that would
     * be needed is written down.
     *
     * Absent until the first entry, which reads as "nothing achieved yet" and is
     * exactly that. No set by the id, no entry. The caller saves -- these are
     * always called just before a save the game makes anyway.
     */
    function logOf(set, game) {
        if (!set.achievements) set.achievements = {};
        if (!set.achievements[game]) set.achievements[game] = [];

        return set.achievements[game];
    }

    // The log as it stands, for reading: empty where there is none.
    function achievementsOf(setId, game) {
        const set = sets.find(s => s.id === setId);
        const log = set && set.achievements && set.achievements[game];

        return Array.isArray(log) ? log : [];
    }

    // One thing achieved, added at the end.
    function achieve(setId, game, name, value) {
        const set = sets.find(s => s.id === setId);
        if (!set) return false;

        logOf(set, game).push({ [name]: value, at: Date.now() });
        touch(set);
        return true;
    }

    // The largest a measure has come to in the log -- the record -- and 0
    // where there is none.
    function recordOf(setId, game, name) {
        return achievementsOf(setId, game).reduce((most, entry) => Math.max(most, entry[name] || 0), 0);
    }

    /*
     * A measure that may be setting a record while the run is still going --
     * the snake's length, which is taken at every growth.
     *
     * One entry per run that reaches the record, not one per growth: the
     * first growth to the record adds it, and the ones past it raise the same
     * entry -- `mine`, the moment it was last written, which the run keeps and
     * hands back. Every other entry is an older record and is left alone.
     * Written as it grows rather than at the end, so that a run that is never
     * finished keeps the record it set.
     *
     * Reaching it is enough, the owner's call of 29 October 2026: a run as
     * long as the record and no longer has an entry of its own at the record's
     * value, and takes the record's medal home. Until then it had to pass it.
     *
     * Told apart by that moment, and not by having been written since the run
     * was dealt, which was the first way of telling: the moments in a log come
     * from the clock of every device that has played the set, and a run dealt
     * here can begin earlier, by this device's clock, than a record set on
     * another and sent over since. Found that way, the older record was the
     * one raised: a test that dealt its run a minute back did exactly that.
     *
     * Answers the moment the run's entry carries now, or null where this is
     * no record.
     */
    function noteRecord(setId, game, name, value, mine) {
        const set = sets.find(s => s.id === setId);
        if (!set || value < recordOf(setId, game, name)) return null;

        const log = logOf(set, game);
        const entry = mine ? log.find(e => name in e && e.at === mine) : null;

        // Back at its own record after a fall: nothing to write, nor a date to
        // send to the other devices
        if (entry && entry[name] >= value) return mine;

        const at = Date.now();

        if (entry) {
            entry[name] = value;
            entry.at = at;
        } else {
            log.push({ [name]: value, at });
        }

        touch(set);
        return at;
    }

    /*
     * What the player has been given and has spent of what the app gives (9
     * December 2026), an entry `{ at, type }` each: a free generation of a set
     * by the model got with a gift of the calendar (`genGift`, with `day`, the
     * day it was the gift of, as calendar.js counts days), and one spent
     * (`genSpent`) -- see calendar.gensLeft. The piggy bank is not here: it
     * is a set -- see calendar.js. Later the coins, themes, badges and skins
     * of the owner's plan go here too.
     *
     * A journal that is only added to, and not a counter. Two devices of a
     * profile spending between two syncs each add an entry, and the union
     * has both; two counters would have one of them win and the other's
     * spending vanish. An entry is known by its type and its moment, as an
     * answer is by its timestamp and a record by its `at`: two of one type in
     * one millisecond are not something a person does. The union is made by
     * those two, here and on the server alike -- see server/api/sync.php.
     * Nothing is dated as a whole: the union needs no date to be right.
     *
     * Kept under a key of its own beside the sets, and of the profile, not of
     * the device: "Clear data" takes it, and joining a profile takes that
     * profile's -- see sync.join.
     */
    let inventory = [];

    const saveInventory = () => storage.set('inventory', inventory);

    function add(entry) {
        inventory.push(Object.assign({ at: Date.now() }, entry));

        return saveInventory();
    }

    // A generation spent.
    const spend = () => add({ type: 'genSpent' });

    // A generation given by a gift of the calendar, named by the gift's day.
    const takeGift = (day) => add({ type: 'genGift', day: day });

    // A freeze given by a gift of the calendar, named the same way; it is spent by the calendar itself, on a day missed,
    // which is read off the days and written nowhere -- see calendar.js.
    const takeFreeze = (day) => add({ type: 'freezeGift', day: day });

    // The calendar itself, given by the first ring of the day ever closed and taken by a press -- see calendar.js.
    const takeCalendar = () => add({ type: 'calendar' });

    const entryKey = (entry) => `${entry.type}|${entry.at}`;

    // The entries another device has, put beside ours. Answers whether any
    // were new here.
    function mergeInventory(list) {
        const have = new Set(inventory.map(entryKey));
        const fresh = (Array.isArray(list) ? list : []).filter(e => e && typeof e.type === 'string' && Number.isInteger(e.at) && !have.has(entryKey(e)));

        if (!fresh.length) return false;

        inventory = inventory.concat(fresh).sort((a, b) => (a.at || 0) - (b.at || 0));
        saveInventory();

        return true;
    }

    store.inventory = () => inventory;
    store.spend = spend;
    store.takeGift = takeGift;
    store.takeFreeze = takeFreeze;
    store.takeCalendar = takeCalendar;
    store.mergeInventory = mergeInventory;
    store.replaceInventory = (list) => {
        inventory = Array.isArray(list) ? list.slice() : [];
        return saveInventory();
    };

    store.load = load;
    store.save = save;
    store.achievementsOf = achievementsOf;
    store.achieve = achieve;
    store.recordOf = recordOf;
    store.noteRecord = noteRecord;
    store.sets = live;
    // The archived ones too, for the one reader that has to see them: the
    // copy of the list another device keeps -- see sync.js.
    store.allSets = () => sets;
    store.wordsOf = wordsOf;
    store.duePool = duePool;
    store.addSet = addSet;
    store.touch = touch;
    store.viewOf = viewOf;
    store.setView = setView;
    store.archive = archive;
    store.restore = restore;
    store.put = put;
    // Everything at once, for a device taking on another one's sets whole.
    store.replaceAll = (list) => { sets = list.slice(); };
    store.gameOf = gameOf;
    store.recordRepetition = recordRepetition;
    store.forgetRepetition = forgetRepetition;
}

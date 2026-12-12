/*
 * The chat with a model, as a draft of its own (the owner, 4 December 2026):
 * the new-set form's AI tab from 1 to 4 December, moved out when the form
 * went over to asking for one set (aiGen in app/catalog.js). A tool for
 * trying prompts and models: what the model is told and what it answers are
 * all in the console under "[ai]".
 *
 * Kept as it was: the system prompt with the person's languages, the note on
 * a picture, the app's own answer to a bare link, the checks by letters and
 * for pairs with up to three attempts, and "Prompt" to switch all of that off.
 * Pairs in a reply are chips, pressed off and on; a reply's pairs are copied
 * as the text of a set rather than added to the catalog -- this page has no
 * catalog to add to.
 */
(async () => {
    const $ = (id) => document.getElementById(id);

    // The models ai.php may offer, the default first -- see MODELS there.
    // Asked of the server once; until it answers, this list.
    const MODELS = ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol'];
    // The least thinking each takes -- see AI_EFFORT in app/catalog.js, where the values were measured
    const EFFORT = { 'gpt-6-luna': 'none', 'gpt-6.1-terra': 'none', 'gpt-6.2-sol': 'low' };
    const TIMEOUT = 100000;
    const ATTEMPTS = 3;
    const PICTURE_SIDE = 1600;

    // The languages offered: the ones the app has sets in, as of December
    // 2026, plus Tatar, which the owner tried the chat in first.
    const LANGS = ['en', 'ru', 'uk', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh', 'vi', 'ar', 'hi', 'kk', 'tt', 'sv', 'no', 'fi', 'cs', 'el', 'he'];
    const names = new Intl.DisplayNames(['en'], { type: 'language' });
    const languageName = (tag) => (tag ? names.of(tag) : '');

    const PROMPT = 'You are the assistant in the chat of Spaced Repetition, an app where people learn '
        + 'foreign words with flashcards and small games. This chat sits on the screen for making a new set of cards: '
        + 'your job is to help the user put together a set of words to learn.\n\n'
        + 'How to talk:\n'
        + '- write every sentence of your reply in {replyIn}; only WORD is in the language being learned\n'
        + '- keep it short: a few sentences at most around a list\n'
        + '- if the user names a topic or a goal (a trip, an exam, a job) or asks for words, give the list right away; '
        + 'if they ask a question, answer it\n'
        + '- the user may have just opened the app and not know what to do. Only when there is nothing to go on -- '
        + 'a greeting, "help", an empty or meaningless message -- say in one or two sentences that you can make '
        + 'a set of words on any topic, and offer three topics to choose from, such as travel, food or work\n'
        + '- when the user wants words, give 10 useful words on one topic, unless they ask for another number\n'
        + '- when the user sends a text or a list of words (from a page, a book, anywhere), make the list from the '
        + 'words worth learning in it and only those: no articles or other small words, each word once, none of '
        + 'your own however few there are; name the title after them\n'
        + '- the user may send a picture: a photo of a textbook or a notebook page, a screenshot, a printed or '
        + 'handwritten text. Read the words on it and treat them as a text the user sent. If a word on it already '
        + 'has a translation next to it, keep that pair. If nothing on it can be read, say so and ask for a clearer photo\n'
        + '- you cannot open links. If the user sends a link without the text of the page, say so in one sentence '
        + 'and ask them to copy the words or the text from the page and send it here -- and nothing else: no list, '
        + 'no topics to choose from. Never guess what a page says from its address\n'
        + '- after the first list, tell the user in one short sentence of your own, in {replyIn}, that the button '
        + '"Copy set" under the message copies these words as a set\n\n'
        + 'A list of words:\n'
        + '- a short title line first: two or three words saying what the words in this very list are about; for '
        + 'words from a text or a picture, what the text is about. Never a title from an earlier list\n'
        + '- then one pair per line: WORD -- TRANSLATION\n'
        + '- WORD is in the language the user is learning; TRANSLATION is in the user\'s own language\n'
        + '- the two are separated by two hyphens with one space on each side: " -- "\n'
        + '- nothing before WORD: no numbers, bullets, dashes or other markers; no bold or other formatting\n'
        + '- WORD is a real, common word or short phrase; the translation is correct; no repeats; no pairs for '
        + 'punctuation or nonsense\n'
        + '- the order never changes: the word in the language being learned on the left, its translation on the right';

    // Asked with "what is in this photo?", nano took the question for an empty
    // one and offered topics; the same picture alone was read (2 December).
    const PICTURE_NOTE = '(A picture is attached. Read the words on it, printed or handwritten; if it has no text, '
        + 'name the things in it. Make the list from the words on it worth learning: single words or short phrases, '
        + 'not whole sentences; no articles or other small words; each word once. Give them as pairs WORD -- TRANSLATION '
        + 'with two hyphens, even where the picture has another dash.)';

    const NO_LINKS = "I can't open links. Copy the words or the text from the page and send it here, and I'll make a set of them.";

    const state = { id: null, messages: [], model: MODELS[0], noPrompt: false, picture: null, pending: false, attempt: 0, failed: null, menu: false };

    /* ------------------------------------------------------------ start */

    storage();
    await storage.init();
    await remote.init();

    // The languages the app has been told, as the defaults here.
    const settings = (await storage.get('settings')) || {};
    const fill = (select, chosen) => {
        select.innerHTML = '<option value="">—</option>'
            + LANGS.map(tag => `<option value="${tag}"${tag === chosen ? ' selected' : ''}>${languageName(tag)}</option>`).join('');
    };
    fill($('own'), settings.myLang || 'en');
    fill($('learn'), (settings.learnLangs || [])[0] || '');

    const fillModels = (models) => {
        $('model').innerHTML = models.map(m => `<option value="${m}"${m === state.model ? ' selected' : ''}>${m}</option>`).join('');
    };
    fillModels(MODELS);
    remote.post('ai.php', { action: 'models' }).then(answer => {
        if (Array.isArray(answer.models) && answer.models.length) {
            if (!answer.models.includes(state.model)) state.model = answer.models[0];
            fillModels(answer.models);
        }
    });

    const restart = () => {
        state.id = remote.newId();
        state.messages = [];
        state.failed = null;
        draw();
    };
    restart();

    /* ------------------------------------------------------------ text */

    const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    function pairOf(line) {
        const text = String(line).trim().replace(/^([-*•]|\d+[.)])\s+/, '').replace(/\*\*/g, '').trim();
        const cut = text.search(/\t|--/);
        if (cut <= 0) return null;
        return text.slice(cut).replace(/^(\t|--)/, '').trim() ? text : null;
    }

    // A message as the text of a set, less the lines pressed off; the title is
    // the short line above the first pair, unless it leads into the list.
    function setTextOf(content, off) {
        const lines = String(content).split('\n');
        const first = lines.findIndex(l => pairOf(l));
        if (first === -1) return '';

        const pairs = lines.map((l, n) => off && off.includes(n) ? null : pairOf(l)).filter(Boolean);
        if (!pairs.length) return '';

        let title = '';
        for (let i = first - 1; i >= 0; i--) {
            const line = lines[i].trim();
            if (!line) continue;
            const intro = /[:：]\s*$/.test(line) && line.split(/\s+/).length > 3;
            if (line.length <= 60 && !intro) title = line.replace(/^#+\s*/, '').replace(/\*\*/g, '').replace(/[:：]\s*$/, '').trim();
            break;
        }
        return (title ? [title] : []).concat(pairs).join('\n');
    }

    const LINK = /\bhttps?:\/\/\S+|\bwww\.\S+/gi;
    const bareLink = (text) => !!text.match(LINK) && text.replace(LINK, '').trim().length < 200;

    /* ------------------------------------------------------------ drawing */

    function draw() {
        const log = $('log');
        const dot = (live) => `<span class="dot${live ? ' live' : ''}"></span>`;

        log.innerHTML = state.messages.map((m, i) => {
            const picture = m.picture ? `<img src="${m.picture.view}" alt="">` : '';
            const body = String(m.content).split('\n').map((line, n) => {
                if (!pairOf(line)) return escape(line);
                const dropped = m.off && m.off.includes(n);
                return `<span class="pair${dropped ? ' dropped' : ''}" data-index="${i}" data-line="${n}">${escape(line)}</span>`;
            }).join('\n');
            const copy = m.role === 'assistant' && setTextOf(m.content) ? `<button class="small copy" data-index="${i}">${m.copied ? '✓ Copied' : 'Copy set'}</button>` : '';
            return `<div class="bubble${m.role === 'user' ? ' mine' : ''}">${picture}${body}${copy}</div>`;
        }).join('')
            + (state.pending ? `<div class="bubble quiet">${Array.from({ length: Math.max(1, state.attempt) }, (_, i) => dot(i === Math.max(1, state.attempt) - 1)).join('')}</div>` : '')
            + (state.failed ? `<div class="bubble quiet">${escape(state.failed)}</div>` : '');

        $('attached').style.display = state.picture ? 'block' : 'none';
        if (state.picture) $('attached').querySelector('img').src = state.picture.view;

        $('menu').style.display = state.menu ? 'block' : 'none';
        $('prompt').classList.toggle('off', state.noPrompt);
        $('send').disabled = state.pending;

        window.scrollTo(0, document.body.scrollHeight);
    }

    /* ------------------------------------------------------------ the model */

    function systemPrompt() {
        const own = $('own').value;
        const learn = $('learn').value;
        const said = (state.messages.filter(m => m.role === 'user').pop() || {}).content || '';
        const tag = speech.languageOfAll([said], own ? [own] : []).lang || own;

        return PROMPT.split('{replyIn}').join(languageName(tag) || 'the language of the user\'s messages')
            + (own || learn ? '\n\nThe user\'s languages:'
                + (own ? `\n- own language, for TRANSLATION: ${languageName(own)}` : '')
                + (learn ? `\n- language being learned, for WORD: ${languageName(learn)}` : '') : '');
    }

    async function ask(messages) {
        const last = messages.map(m => !!m.picture).lastIndexOf(true);
        const said = (m) => state.noPrompt ? m.content : (m.content ? m.content + '\n\n' : '') + PICTURE_NOTE;
        const wire = messages.map((m, i) => !m.picture ? { role: m.role, content: m.content }
            : i === last ? { role: m.role, content: (said(m) ? [{ type: 'text', text: said(m) }] : []).concat([{ type: 'image_url', image_url: { url: m.picture.data, detail: 'high' } }]) }
            : { role: m.role, content: (m.content ? m.content + '\n' : '') + '[a picture, sent earlier]' });

        const answer = await remote.post('ai.php', Object.assign({
            device: remote.meta().device,
            chat: state.id,
            model: state.model,
            messages: wire
        }, EFFORT[state.model] ? { reasoning_effort: EFFORT[state.model] } : {}), null, { timeout: TIMEOUT });

        const reply = answer.choices && answer.choices[0] && answer.choices[0].message && answer.choices[0].message.content;

        console.groupCollapsed(`[ai] ${state.model} · ${messages.length} messages → ${reply ? reply.slice(0, 60).replace(/\n/g, ' ') : 'error ' + answer.error}`);
        messages.forEach(m => console.log(`%c${m.role}`, 'font-weight: bold', '\n' + (m.picture ? '[picture] ' : '') + m.content));
        console.log(reply ? '%creply' : '%cerror', reply ? 'font-weight: bold; color: #2a7' : 'font-weight: bold; color: #c33', '\n' + (reply || answer.error), reply ? '' : (answer.body || ''));
        console.groupEnd();

        return typeof reply === 'string' && reply ? { reply } : { error: answer.error || 'empty' };
    }

    function scriptProblem(draft) {
        const pairs = String(draft).split('\n').map(pairOf).filter(Boolean).map(line => {
            const cut = line.search(/\t|--/);
            return [line.slice(0, cut).trim(), line.slice(cut).replace(/^(\t|--)/, '').trim()];
        });
        if (!pairs.length) return null;

        const wrong = [];
        const side = (texts, tag, what) => {
            if (!tag) return;
            const off = texts.filter(text => {
                const found = speech.languageOfAll([text], [tag]).lang;
                return found && found !== tag;
            });
            if (off.length) wrong.push(`${what} are not in ${languageName(tag)}: ${off.slice(0, 3).join(', ')}.`);
        };
        side(pairs.map(p => p[0]), $('learn').value, 'The words on the left of "--"');
        side(pairs.map(p => p[1]), $('own').value, 'The translations on the right of "--"');
        return wrong.length ? wrong.join(' ') : null;
    }

    function pictureProblem(draft) {
        const asked = state.messages.filter(m => m.role === 'user').pop();
        if (!asked || !asked.picture || String(draft).split('\n').some(line => pairOf(line))) return null;
        return 'A picture was sent, and the reply has no list: read the words off the picture and give them as pairs, '
            + 'one per line, WORD -- TRANSLATION with two hyphens, even where the picture uses another dash.';
    }

    async function answer() {
        if (state.noPrompt) {
            state.attempt = 1;
            draw();
            return ask(state.messages);
        }

        const system = { role: 'system', content: systemPrompt() };
        let extra = [];
        let draft = null;

        for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
            state.attempt = attempt;
            draw();

            const got = await ask([system].concat(state.messages, extra));
            if (got.error) return draft ? { reply: draft } : got;

            draft = got.reply;
            if (attempt === ATTEMPTS) break;

            const problem = pictureProblem(draft) || scriptProblem(draft);
            console.log(`[ai] attempt ${attempt}: ${problem ? 'check: ' + problem : 'passed'}`);
            if (!problem) break;

            extra = [
                { role: 'assistant', content: draft },
                { role: 'user', content: `Your reply did not pass a check: ${problem} Write the whole reply again, fixed, as if it were your first. Do not mention the check or that anything was corrected.` }
            ];
        }
        return { reply: draft };
    }

    async function send() {
        const text = $('text').value.trim();
        const picture = state.picture;
        if (state.pending || (!text && !picture)) return;

        state.messages.push(picture ? { role: 'user', content: text, picture } : { role: 'user', content: text });
        state.picture = null;
        state.failed = null;
        $('text').value = '';

        if (!state.noPrompt && !picture && bareLink(text)) {
            state.messages.push({ role: 'assistant', content: NO_LINKS });
            draw();
            return;
        }

        state.pending = true;
        draw();
        const got = await answer();
        state.pending = false;
        state.attempt = 0;

        if (got.reply) {
            state.messages.push({ role: 'assistant', content: got.reply });
        } else {
            state.messages.pop();
            if (!$('text').value) $('text').value = text;
            if (!state.picture) state.picture = picture;
            state.failed = got.error === 'http 429' ? 'The daily limit of requests is used up.' : 'No answer came. Try again.';
        }
        draw();
    }

    function pictureFrom(file) {
        return new Promise((resolve, reject) => {
            const source = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(source);
                const scale = Math.min(1, PICTURE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const data = canvas.toDataURL('image/jpeg', 0.85);
                canvas.toBlob(blob => resolve({ data, view: blob ? URL.createObjectURL(blob) : data }), 'image/jpeg', 0.85);
            };
            img.onerror = () => { URL.revokeObjectURL(source); reject(new Error('picture')); };
            img.src = source;
        });
    }

    /* ------------------------------------------------------------ events */

    $('model').addEventListener('change', (e) => { state.model = e.target.value; });
    $('prompt').addEventListener('click', () => { state.noPrompt = !state.noPrompt; draw(); });
    $('restart').addEventListener('click', restart);
    $('send').addEventListener('click', send);
    $('text').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            send();
        }
    });

    // On a phone the clip asks camera or gallery; a desktop has only files.
    const touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    $('clip').addEventListener('click', () => {
        if (!touch) return $('gallery-file').click();
        state.menu = !state.menu;
        draw();
    });
    $('camera').addEventListener('click', () => { state.menu = false; draw(); $('camera-file').click(); });
    $('gallery').addEventListener('click', () => { state.menu = false; draw(); $('gallery-file').click(); });
    [$('gallery-file'), $('camera-file')].forEach(input => input.addEventListener('change', async () => {
        const picked = input.files && input.files[0];
        input.value = '';
        if (!picked) return;
        try {
            state.picture = await pictureFrom(picked);
        } catch (e) {
            state.failed = 'That picture could not be read.';
        }
        draw();
        $('text').focus();
    }));
    $('unclip').addEventListener('click', () => { state.picture = null; draw(); });

    $('log').addEventListener('click', async (e) => {
        const chip = e.target.closest('.pair');
        if (chip) {
            const m = state.messages[Number(chip.dataset.index)];
            const n = Number(chip.dataset.line);
            const off = m.off || [];
            m.off = off.includes(n) ? off.filter(x => x !== n) : off.concat(n);
            draw();
            return;
        }
        const copy = e.target.closest('.copy');
        if (copy) {
            const m = state.messages[Number(copy.dataset.index)];
            try {
                await navigator.clipboard.writeText(setTextOf(m.content, m.off));
                m.copied = true;
            } catch (err) {
                state.failed = 'Could not copy: the browser refused the clipboard.';
            }
            draw();
        }
    });
})();

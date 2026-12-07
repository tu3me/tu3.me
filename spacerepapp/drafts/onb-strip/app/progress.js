/*
 * Mock only: the player's progress drawn where the onboarding strip stands.
 * Picked by ?v=N on the page's own address; the numbers are made up.
 */
function progressMock(v, look) {
    if (v >= 16) return pixelMock(v, look);
    if (v >= 11) return goalMock(v, look);
    if (v >= 6) return motivationMock(v, look);

    const ramp = look.ramp || tokens.stages();
    // Words per stage, 0 (new) .. 14 (learned).
    const per = [18, 9, 7, 6, 5, 4, 3, 3, 2, 2, 1, 1, 1, 0, 0];
    const total = per.reduce((a, b) => a + b, 0);
    const learned = per.slice(8).reduce((a, b) => a + b, 0);
    const title = (t) => `<h2 style="margin: 0; padding-left: 3.6px; font-size: 30.5px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em; color: ${look.heading};">${t}</h2>`;
    const sub = (t) => `<div style="margin: 5.1px 0 0 3.6px; font-size: 13.5px; line-height: 1.35; color: ${look.body};">${t}</div>`;
    const note = (t, extra) => `<span style="font-size: 11.3px; font-weight: 600; color: ${look.body}; ${extra || ''}">${t}</span>`;

    if (v === 2) {
        const segs = per.map((n, i) => n ? `<span style="flex: ${n}; background: ${ramp[i].fill}; min-width: 3px;"></span>` : '').join('');

        return `${title('Ваш прогресс')}${sub(`${total} слов в наборах, ${learned} уже выучено`)}
            <div style="margin: 12px 3.6px 0; display: flex; gap: 2px; height: 16px; border-radius: 8px; overflow: hidden;">${segs}</div>
            <div style="margin: 5px 3.6px 0; display: flex; justify-content: space-between;">${note('Новые')}${note('Выучены')}</div>`;
    }

    if (v === 3) {
        const R = 34, C = 2 * Math.PI * R, share = learned / total;

        return `<div style="display: flex; align-items: center; gap: 16px; padding-left: 3.6px;">
            <svg width="84" height="84" viewBox="0 0 84 84" style="flex: none;">
                <circle cx="42" cy="42" r="${R}" fill="none" stroke="${look.softColor}" stroke-opacity=".22" stroke-width="9" />
                <circle cx="42" cy="42" r="${R}" fill="none" stroke="${look.ok}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(C * share).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 42 42)" />
                <text x="42" y="48" text-anchor="middle" font-size="19" font-weight="800" fill="${look.heading}">${Math.round(share * 100)}%</text>
            </svg>
            <div>
                <h2 style="margin: 0; font-size: 24px; font-weight: 800; line-height: 1.12; letter-spacing: -0.02em; color: ${look.heading};">Выучено ${learned} из ${total}</h2>
                <div style="margin-top: 4px; font-size: 13.5px; line-height: 1.35; color: ${look.body};">Сегодня повторено 14 слов</div>
            </div>
        </div>`;
    }

    // v === 4: the week.
    const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], hits = [12, 20, 9, 31, 14, 0, 0], today = 4, top = 31;
    const bars = days.map((d, i) => {
        const h = hits[i] ? Math.max(6, hits[i] / top * 46) : 4;
        const fill = i === today ? look.accent || '#ef6f5a' : hits[i] ? look.ok : look.softColor;

        return `<div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px;">
            <div style="height: 46px; display: flex; align-items: flex-end;"><span style="display: block; width: 22px; height: ${h}px; border-radius: 6px; background: ${fill}; opacity: ${hits[i] || i === today ? 1 : 0.25};"></span></div>
            ${note(d, i === today ? `color: ${look.heading};` : '')}
        </div>`;
    }).join('');

    return `${title('5 дней подряд')}${sub('На этой неделе 86 повторений')}
        <div style="display: flex; margin: 10px 3.6px 0;">${bars}</div>`;
}

/*
 * Variant 5: the three cards above in one strip, turned the way the onboarding
 * strip turns -- arrows under the pointer, a swipe, pips -- with that strip's
 * own markup and classes (onb-nav, onb-step, onb-turn in app.css).
 */
function progressCarousel(strip, look) {
    const cards = [2, 3, 4];
    const STEP = (back) => `<svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display: block;"><path d="${back ? 'M6.6 1.6 1.6 7.5 6.6 13.4' : 'M2.4 1.6 7.4 7.5 2.4 13.4'}" /></svg>`;
    const step = (back, off) => `<button class="onb-step" data-back="${back ? 1 : 0}" style="display: inline-flex; align-items: center; justify-content: center; width: 20.5px; height: 20.5px; flex: none; padding: 0; background: transparent; border: none; color: ${look.softColor}; cursor: pointer;${off ? ' visibility: hidden;' : ''}">${STEP(back)}</button>`;
    const pips = (here) => `<span style="display: inline-flex; align-items: center; gap: 4.3px; padding: 0 1.7px; pointer-events: none;">${cards.map((_, i) => `<span style="display: block; width: 4.4px; height: 4.4px; border-radius: 50%; background: ${look.softColor}; opacity: ${i === here ? 1 : 0.3};"></span>`).join('')}</span>`;
    let place = 0;

    function paint(from) {
        const enter = from ? ` --onb-from: ${from > 0 ? 10 : -10}px; animation: onb-turn 180ms ease-out;` : '';

        strip.innerHTML = `<div style="min-height: 98px;"><div style="${enter}">${progressMock(cards[place], look)}</div></div>
            <div class="onb-nav" style="display: flex; align-items: center; justify-content: center; margin-top: 3.4px;">${step(true, place === 0)}${pips(place)}${step(false, place === cards.length - 1)}</div>`;

        strip.querySelectorAll('.onb-step').forEach(btn => btn.addEventListener('click', () => go(btn.dataset.back === '1' ? -1 : 1)));
    }

    function go(dir) {
        const next = Math.min(Math.max(place + dir, 0), cards.length - 1);

        if (next === place) return;

        place = next;
        paint(dir);
    }

    let from = null;

    strip.style.touchAction = 'pan-y';
    strip.addEventListener('pointerdown', (e) => { if (e.button <= 0) from = { x: e.clientX, y: e.clientY }; });
    strip.addEventListener('pointerup', (e) => {
        if (!from) return;

        const dx = e.clientX - from.x, dy = e.clientY - from.y;

        from = null;

        if (Math.abs(dx) < 40 || Math.abs(dx) < 2 * Math.abs(dy)) return;

        go(dx < 0 ? 1 : -1);
    });
    strip.addEventListener('pointercancel', () => { from = null; });

    paint(0);
}

/*
 * Variants 6..10: not the player's progress but a reason to come back --
 * a streak, today's goal, achievements, a level, a challenge. Made-up numbers.
 */
function motivationMock(v, look) {
    const GOLD = '#f6b73c', CORAL = '#ef6f5a';
    const title = (t, size) => `<h2 style="margin: 0; padding-left: 3.6px; font-size: ${size || 30.5}px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em; color: ${look.heading};">${t}</h2>`;
    const sub = (t) => `<div style="margin: 5.1px 0 0 3.6px; font-size: 13.5px; line-height: 1.35; color: ${look.body};">${t}</div>`;
    const note = (t, extra) => `<span style="font-size: 11.3px; font-weight: 600; color: ${look.body}; ${extra || ''}">${t}</span>`;
    const track = (share, fill, h) => `<div style="height: ${h || 10}px; border-radius: 99px; background: ${look.softColor}38; overflow: hidden;"><div style="width: ${share * 100}%; height: 100%; border-radius: 99px; background: ${fill};"></div></div>`;
    const flame = (s, fill) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" style="display: inline-block; vertical-align: -3px;" aria-hidden="true"><path d="M12.6 2.2c.5 3-1 4.6-2.6 6.4C8.3 10.500 7 12.200 7 14.800 7 18.100 9.200 21 12.200 21s5.300-2.300 5.300-5.500c0-2-.9-3.400-1.900-4.700-.3 1.200-1 2-1.900 2.300.6-3.900-.3-8.200-1.100-10.900z" fill="${fill}"/></svg>`;
    const check = '<svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="#2a1d00" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.800 5.300 9.500 10.500 3.600"/></svg>';

    if (v === 6) {
        const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
        const dots = days.map((d, i) => {
            const done = i < 6;
            const dot = done
                ? `<span style="width: 28px; height: 28px; border-radius: 50%; background: ${GOLD}; display: grid; place-items: center;">${check}</span>`
                : `<span style="box-sizing: border-box; width: 28px; height: 28px; border-radius: 50%; border: 2px dashed ${CORAL};"></span>`;

            return `<div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px;">${dot}${note(d, i === 6 ? `color: ${look.heading};` : '')}</div>`;
        }).join('');

        return `${title(`${flame(28, GOLD)} 6 дней подряд`)}${sub('Позанимайтесь сегодня — серия дойдёт до 7')}
            <div style="display: flex; margin: 10px 3.6px 0;">${dots}</div>`;
    }

    if (v === 7) {
        return `${title('Ещё 6 слов')}${sub('и цель на сегодня выполнена, серия растёт')}
            <div style="margin: 12px 3.6px 0;">${stageBar(look, 12)}</div>
            <div style="margin: 5px 3.6px 0; display: flex; justify-content: space-between;">${note('14 из 20 слов')}${note(`${flame(11, GOLD)} серия 6 дней`, `color: ${GOLD};`)}</div>`;
    }

    if (v === 8) {
        const medal = (fill, glyph, off) => `<span style="width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: ${off ? look.softColor + '33' : fill}; color: ${off ? look.softColor : '#1b1300'}; font-size: 19px; ${off ? 'border: 2px dashed ' + look.softColor + '88; box-sizing: border-box;' : 'box-shadow: 0 2px 0 #0004;'}">${glyph}</span>`;

        return `<div style="display: flex; align-items: baseline; justify-content: space-between; padding-left: 3.6px;">${title('Достижения', 26)}${note('3 из 12')}</div>
            <div style="display: flex; gap: 12px; margin: 10px 3.6px 0;">${medal(GOLD, '★')}${medal(look.ok, '✓')}${medal('#6cb4ee', '♞')}${medal('', '🔒', true)}</div>
            <div style="margin: 9px 3.6px 0; display: flex; align-items: center; gap: 8px;"><div style="flex: 1;">${track(6 / 7, GOLD, 8)}</div>${note('до «Неделя без пропусков» 1 день')}</div>`;
    }

    if (v === 9) {
        return `<div style="display: flex; align-items: center; gap: 14px; padding-left: 3.6px;">
            <span style="flex: none; width: 58px; height: 58px; border-radius: 50%; background: ${look.ok}; color: #04281b; display: grid; place-items: center; font-size: 30px; font-weight: 800; box-shadow: 0 0 0 4px ${look.ok}33;">4</span>
            <div style="flex: 1; min-width: 0;">${title('Знаток', 26).replace('padding-left: 3.6px;', '')}<div style="margin-top: 2px; font-size: 13.5px; color: ${look.body};">Уровень 4 · 60 из 100 XP</div></div>
        </div>
        <div style="margin: 11px 3.6px 0;">${stageBar(look, 10)}</div>
        <div style="margin: 5px 3.6px 0;">${note('Ещё 40 XP — пройдите набор до конца')}</div>`;
    }

    // v === 10: the week's challenge.
    const pills = Array.from({ length: 10 }, (_, i) => `<span style="flex: 1; height: 14px; border-radius: 5px; background: ${i < 6 ? look.ok : look.softColor + '38'};"></span>`).join('');

    return `${title('Цель недели')}${sub('Выучить 10 слов — осталось 4, два дня в запасе')}
        <div style="display: flex; align-items: center; gap: 4px; margin: 11px 3.6px 0;">${pills}<span style="margin-left: 6px; font-size: 22px; line-height: 1; filter: ${6 >= 10 ? 'none' : 'grayscale(1) opacity(.55)'};">🏆</span></div>
        <div style="margin: 5px 3.6px 0; display: flex; justify-content: space-between;">${note('6 из 10')}${note('награда — значок «Неделя»')}</div>`;
}

/*
 * The mock's own data, whatever the browser holds: called right after store()
 * has made store.sets, it makes every variant show the same one set. A page
 * opened from disk has an empty database of its own (and a fresh database
 * means the first-run screen, not a catalog), so nothing here may depend on it.
 *
 * Variants 7 and 9 show the set mid-study: its words are given repetitions
 * that lead to the stages below, so they wear stage colours. Copies only;
 * nothing is saved.
 */
function seedStudy() {
    const v = +new URLSearchParams(location.search).get('v');
    const studying = v === 7 || v === 9 || v >= 12;
    const STAGES = [11, 8, 6, 5, 4, 3, 2, 2, 0, 0];
    const WORDS = [['apple', 'яблоко'], ['river', 'река'], ['window', 'окно'], ['bread', 'хлеб'], ['cat', 'кот'], ['dog', 'собака'], ['sun', 'солнце'], ['moon', 'луна'], ['book', 'книга'], ['tree', 'дерево']];

    // A success on a stage s lands on s + 1 and waits INTERVALS[s + 1]:
    // laid back from a minute ago so that no word is due or early.
    function repetitions(stage) {
        if (!studying || !stage) return [];

        const wait = spacedRepetitions.intervals();
        const stamps = [Date.now() - 60000];

        for (let s = stage; s > 2; s--) stamps.unshift(stamps[0] - wait[s] - 1000);
        stamps.unshift(stamps[0] - wait[2] - 1000);

        return stamps.slice(0, stage - 1).map(timestamp => ({ timestamp, result: 1, game: 'flashcards' }));
    }

    const demo = {
        id: 'mock-pictures',
        title: 'слова с картинки',
        words: WORDS.map(([original, translation], i) => ({ original, translation, repetitions: repetitions(STAGES[i]) })),
        originalLang: 'be',
        translationLang: 'ru',
        createdAt: 1796453526633,
        changedAt: 1796463289807
    };

    // Variant 13: the words earned go to a set of their own
    const bonus = {
        id: 'mock-bonus',
        title: 'Бонусные слова',
        words: [{ original: 'cloud', translation: 'облако', repetitions: [] }, { original: 'stone', translation: 'камень', repetitions: [] }],
        originalLang: 'be',
        translationLang: 'ru',
        createdAt: 1796453000000,
        changedAt: 1796453000000
    };

    store.sets = () => (v === 13 ? [demo, bonus] : [demo]);
}

/*
 * The set's own colours as a bar: one segment per word, in its stage colour
 * (stage 0 is the empty track), as the words above it are drawn.
 */
function stageBar(look, h) {
    const ramp = look.ramp || tokens.stages();
    const STAGES = [11, 8, 6, 5, 4, 3, 2, 2, 0, 0];

    return `<div style="display: flex; gap: 2px; height: ${h}px;">${STAGES.map(s => `<span style="flex: 1; border-radius: 4px; background: ${s ? ramp[s].fill : look.softColor + '38'};"></span>`).join('')}</div>`;
}

/*
 * Variants 11..15: the owner's model. A day's goal is nine different words
 * right (early ones count), each nine earns a new word into a set of its own;
 * days in a row make a series -- 3 first, then 4, 5 ... 99 -- whose badge is
 * grey until the series is done. A missed day shows in the series, which can
 * still be finished but opens no longer one. All badges are collected in the
 * header, left of the gear.
 */
const SERIES_COLOURS = { 3: ['#f6b73c', '#ffd983'], 4: ['#4fd1a5', '#a8f0d6'], 5: ['#6cb4ee', '#bcdcfa'], 6: ['#b79cf0', '#ddcffa'], 7: ['#ef6f5a', '#f8b4a8'] };

// A shield with the series length; grey and hollow until earned
function badge(n, size, earned) {
    const [dark, light] = earned ? SERIES_COLOURS[n] || SERIES_COLOURS[3] : ['#5d7a8a', '#2b4d60'];

    return `<svg width="${size}" height="${size * 1.12}" viewBox="0 0 50 56" style="display: block; flex: none;" aria-label="серия ${n} дней">
        <path d="M25 2 47 10v18c0 13-9 21-22 26C12 49 3 41 3 28V10z" fill="${earned ? dark : '#1d3f52'}" stroke="${earned ? light : dark}" stroke-width="3" stroke-linejoin="round" ${earned ? '' : 'stroke-dasharray="6 4"'}/>
        <text x="25" y="35" text-anchor="middle" font-size="${n > 9 ? 19 : 23}" font-weight="800" fill="${earned ? '#14222b' : dark}">${n}</text>
    </svg>`;
}

// state: 1 done, 0 ahead, 'today', 'miss'
function seriesDots(states, look, size) {
    const mark = (path, ink) => `<svg width="${size * 0.5}" height="${size * 0.5}" viewBox="0 0 12 12" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;

    return states.map((s) => {
        const face = s === 1 ? `background: #f6b73c;`
            : s === 'today' ? `border: 2px solid #ef6f5a;`
                : s === 'miss' ? `background: #ef6f5a33; border: 2px solid #ef6f5a88;`
                    : `border: 2px dashed ${look.softColor}77;`;
        const sign = s === 1 ? mark('M2 6.5 4.8 9 10 3.5', '#2a1d00') : s === 'miss' ? mark('M3 3l6 6M9 3 3 9', '#ff9d8c') : '';

        return `<span style="box-sizing: border-box; width: ${size}px; height: ${size}px; flex: none; border-radius: 50%; display: grid; place-items: center; ${face}">${sign}</span>`;
    }).join('');
}

function nineCells(done, look, h) {
    return `<div style="display: flex; gap: 3px;">${Array.from({ length: 9 }, (_, i) => `<span style="flex: 1; height: ${h}px; border-radius: 4px; background: ${i < done ? look.ok : look.softColor + '38'};"></span>`).join('')}</div>`;
}

function goalMock(v, look) {
    const title = (t, size) => `<h2 style="margin: 0; font-size: ${size || 30.5}px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em; color: ${look.heading};">${t}</h2>`;
    const sub = (t, extra) => `<div style="margin-top: 4px; font-size: 13.5px; line-height: 1.35; color: ${look.body}; ${extra || ''}">${t}</div>`;
    const note = (t, extra) => `<span style="font-size: 11.3px; font-weight: 600; color: ${look.body}; ${extra || ''}">${t}</span>`;
    const box = (html) => `<div style="padding: 0 3.6px;">${html}</div>`;
    const seriesRow = (states, n, caption, earned) => `<div style="display: flex; align-items: center; gap: 8px; margin-top: 12px;">
            ${seriesDots(states, look, 24)}<span style="flex: 1;"></span>${note(caption, 'text-align: right;')}${badge(n, 30, earned)}
        </div>`;

    if (v === 11) {
        return box(`${title('Цель на сегодня')}${sub('Повторите без ошибок 9 разных слов — получите новое')}
            <div style="margin-top: 11px;">${nineCells(0, look, 14)}</div>
            ${seriesRow(['today', 0, 0], 3, 'серия 3 дня:<br>начните сегодня')}`);
    }

    if (v === 12) {
        const R = 32, C = 2 * Math.PI * R;
        const arcs = Array.from({ length: 9 }, (_, i) => `<circle cx="40" cy="40" r="${R}" fill="none" stroke="${i < 6 ? look.ok : look.softColor + '38'}" stroke-width="9" stroke-dasharray="${(C / 9 - 4).toFixed(1)} ${C.toFixed(1)}" transform="rotate(${-90 + i * 40 + 3} 40 40)"/>`).join('');

        return box(`<div style="display: flex; align-items: center; gap: 14px;">
            <svg width="80" height="80" viewBox="0 0 80 80" style="flex: none;">${arcs}<text x="40" y="47" text-anchor="middle" font-size="21" font-weight="800" fill="${look.heading}">6/9</text></svg>
            <div style="flex: 1; min-width: 0;">${title('Ещё 3 слова', 25)}${sub('и новое слово ваше')}
                <div style="display: flex; align-items: center; gap: 5px; margin-top: 8px;">${seriesDots([1, 'today', 0], look, 20)}</div>
            </div>
            <div style="display: flex; flex-direction: column; align-items: center; gap: 3px;">${badge(3, 38, false)}${note('2-й день')}</div>
        </div>`);
    }

    if (v === 13) {
        const word = (t) => `<span style="padding: 3px 9px; border-radius: 99px; background: #f6b73c; color: #2a1d00; font-size: 12px; font-weight: 800;">+ ${t}</span>`;

        return box(`${title('+2 новых слова')}
            <div style="display: flex; gap: 6px; margin-top: 8px;">${word('cloud')}${word('stone')}</div>
            <div style="margin-top: 10px;">${nineCells(2, look, 10)}</div>
            <div style="margin-top: 4px; display: flex; justify-content: space-between;">${note('третья девятка: 2 из 9')}${note('цель дня выполнена', `color: ${look.ok};`)}</div>
            ${seriesRow([1, 1, 1], 3, 'значок ваш! открыта<br>серия 4 дня', true)}`);
    }

    if (v === 14) {
        return box(`${title('Серия 5 дней')}${sub('Вторник пропущен. Пройдите серию до конца, но 6-дневная откроется только за серию без пропусков')}
            <div style="margin-top: 11px; display: flex; align-items: center; gap: 12px;">
                <div style="display: flex; gap: 10px;">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт'].map((d, i) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px;">${seriesDots([[1, 'miss', 1, 'today', 0][i]], look, 30)}${note(d, i === 3 ? `color: ${look.heading};` : '')}</div>`).join('')}</div>
                <span style="flex: 1;"></span>${badge(5, 40, false)}
            </div>
            <div style="margin-top: 9px;">${nineCells(4, look, 8)}</div>
            <div style="margin-top: 4px;">${note('сегодня 4 из 9')}</div>`);
    }

    // v === 15: the collection open under the header.
    const cell = (n) => `<div style="display: flex; flex-direction: column; align-items: center; gap: 4px;">${badge(n, 40, n <= 5)}${note(n === 6 ? 'идёт' : n <= 5 ? 'есть' : '', n === 6 ? `color: ${look.heading};` : '')}</div>`;

    return `<div style="margin-top: 4px; padding: 12px 12px 10px; border-radius: 18px; background: #1a4154; border: 1px solid #2a5568;">
            <div style="display: flex; justify-content: space-between; align-items: baseline;">${title('Мои значки', 20)}${note('3 из 97')}</div>
            <div style="display: grid; grid-template-columns: repeat(5, 1fr); row-gap: 8px; margin-top: 10px;">${[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(cell).join('')}</div>
            <div style="margin-top: 8px; display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                ${note('Моя серия')}
                <div style="display: flex; gap: 5px;">${[3, 4, 5, 6].map(n => `<span style="padding: 3px 10px; border-radius: 99px; font-size: 12px; font-weight: 800; ${n === 6 ? 'background: #ef6f5a; color: #fff;' : `border: 1px solid #2a5568; color: ${look.body};`}">${n}</span>`).join('')}</div>
            </div>
        </div>`;
}

/* The collection's button in the header, left of the gear */
function badgeButton(v) {
    const top = v === 15 ? 5 : v === 14 ? 4 : 0;
    const count = v === 15 ? 3 : v === 14 ? 2 : v === 13 ? 1 : 0;

    return `<button type="button" title="Мои значки" style="position: relative; display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; margin-right: 2px; padding: 0; border: none; border-radius: 50%; cursor: pointer; background: ${v === 15 ? '#1a4154' : 'transparent'};">
        ${v >= 16 ? `<span style="display: flex; flex-direction: column; gap: 1.5px;">${['###', '#.#', 'Y##'].map(r => squares(r, 5.5, 1.5)).join('')}</span>` : badge(v === 13 ? 3 : top || 3, 22, count > 0)}
        ${count > 1 ? `<span style="position: absolute; right: 0; bottom: 2px; min-width: 14px; height: 14px; border-radius: 7px; background: #ef6f5a; color: #fff; font-size: 9.5px; font-weight: 800; line-height: 14px;">${count}</span>` : ''}
    </button>`;
}

/*
 * Variants 16..18: a series turns into a row of squares, a day each: lit when
 * the goal was done, dark when skipped. Rows of one length stack into a
 * picture, drawn by skipping on purpose. The picture below is the owner's
 * sample, 11 series of 9 days; Y is a gold square, a day with two nines done
 * (the owner, 7 December 2026).
 */
const ART = ['.#######.', '##..#..##', '##.Y#.Y##', '#########', '###...###', '.#######.', '..#####..', '#########', '#########', '..##.##..', '..##.##..'];
const PIXEL = { '#': '#e8eef6', Y: '#f2b807', '.': '#1d2a44' };

function squares(row, size, gap) {
    return `<div style="display: flex; gap: ${gap}px;">${row.split('').map((c) => {
        const face = c === 't' ? 'box-sizing: border-box; border: 2px solid #ef6f5a;' : c === '_' ? 'box-sizing: border-box; border: 1px dashed #3d5a7a;' : `background: ${PIXEL[c]};`;

        return `<span style="width: ${size}px; height: ${size}px; border-radius: ${Math.max(2, size / 6)}px; flex: none; ${face}"></span>`;
    }).join('')}</div>`;
}

const canvas = (rows, size, gap) => `<div style="display: inline-flex; flex-direction: column; gap: ${gap}px; padding: 10px; border-radius: 12px; background: #121c31; border: 1px solid #2a3a58;">${rows.map((r) => squares(r, size, gap)).join('')}</div>`;

function pixelMock(v, look) {
    const title = (t, size) => `<h2 style="margin: 0; font-size: ${size || 30.5}px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em; color: ${look.heading};">${t}</h2>`;
    const sub = (t) => `<div style="margin-top: 4px; font-size: 13.5px; line-height: 1.35; color: ${look.body};">${t}</div>`;
    const note = (t, extra) => `<span style="font-size: 11.3px; font-weight: 600; color: ${look.body}; ${extra || ''}">${t}</span>`;

    if (v === 16) {
        // Four series done, the fifth running: five days behind, today, three ahead
        const current = ART[4].slice(0, 5) + 't___';

        return `<div style="padding: 0 3.6px; display: flex; gap: 14px; align-items: flex-start;">
            ${canvas([...ART.slice(0, 4), current, ...Array(6).fill('_________')], 9, 2)}
            <div style="flex: 1; min-width: 0;">${title('Серия 5 из 11', 24)}${sub('Сегодня 6-й день из 9')}
                <div style="margin-top: 12px; font-size: 13.5px; font-weight: 700; color: ${look.heading};">6 из 9 слов</div>
                <div style="margin-top: 5px;">${nineCells(6, look, 10)}</div>
                <div style="margin-top: 9px;">${['# 9 слов', 'Y 18 слов', '. пропуск'].map(t => `<span style="display: inline-flex; align-items: center; gap: 4px; margin-right: 10px;"><span style="box-shadow: 0 0 0 1px #3d5a7a; border-radius: 2px;">${squares(t[0], 9, 0)}</span>${note(t.slice(2))}</span>`).join('')}</div>
            </div>
        </div>`;
    }

    if (v === 17) {
        return `<div style="padding: 0 3.6px; text-align: center;">
            ${title('Картина готова!', 27)}
            <div style="margin-top: 10px;">${canvas(ART, 15, 3)}</div>
            <div style="margin-top: 6px;">${note('11 серий по 9 дней · 99 дней')}</div>
        </div>`;
    }

    // v === 18: the collection, every finished series a row of its own length
    const rows = [['3 дня', ['###', '#.#', 'Y##']], ['4 дня', ['####', '#..#']], ['5 дней', ['##Y##']], ['9 дней', ART.slice(0, 4)]];

    return `<div style="margin-top: 4px; padding: 12px; border-radius: 18px; background: #1a4154; border: 1px solid #2a5568;">
            <div style="display: flex; justify-content: space-between; align-items: baseline;">${title('Мои серии', 20)}${note('10 рядов')}</div>
            <div style="display: flex; flex-wrap: wrap; align-items: flex-start; gap: 10px 14px; margin-top: 10px;">${rows.map(([name, r]) => `<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 4px;">${canvas(r, 11, 2)}${note(name)}</div>`).join('')}</div>
        </div>`;
}

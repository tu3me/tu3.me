/*
 * Mock only: the player's progress drawn where the onboarding strip stands.
 * Picked by ?v=N on the page's own address; the numbers are made up.
 */
function progressMock(v, look) {
    if (v >= 26) return compactMock(v, look);
    if (v >= 20) return calendarMock(v, look);
    if (v === 19) return squareMock(look);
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

/*
 * Variant 19: variant 12 in squares. The day is one pixel of the picture, seen
 * close: a 3 x 3 square, a cell per word of the nine. Nine fill it white, and
 * it is the day's square in the series' row; the second nine paints it gold,
 * cell by cell.
 */
function daySquare(white, gold, size, gap) {
    return `<div style="flex: none; display: grid; grid-template-columns: repeat(3, ${size}px); gap: ${gap}px;">${Array.from({ length: 9 }, (_, i) =>
        `<span style="height: ${size}px; border-radius: ${Math.max(2, size / 6)}px; background: ${i < gold ? PIXEL.Y : i < white ? PIXEL['#'] : PIXEL['.']};"></span>`).join('')}</div>`;
}

function squareMock(look) {
    const note = (t, extra) => `<span style="font-size: 11.3px; font-weight: 600; color: ${look.body}; ${extra || ''}">${t}</span>`;
    const step = (face, text) => `<div style="display: flex; align-items: center; gap: 6px;">${face}${note(text)}</div>`;

    return `<div style="padding: 0 3.6px;">
        <div style="display: flex; align-items: center; gap: 14px;">
            <div style="padding: 7px; border-radius: 12px; background: #121c31; border: 1px solid #2a3a58;">${daySquare(6, 0, 20, 3)}</div>
            <div style="flex: 1; min-width: 0;">
                <h2 style="margin: 0; font-size: 25px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em; color: ${look.heading};">Ещё 3 слова</h2>
                <div style="margin-top: 4px; font-size: 13.5px; color: ${look.body};">и новое слово ваше</div>
                <div style="display: flex; align-items: center; gap: 8px; margin-top: 10px;">${squares('#t_', 18, 3)}${note('серия 3 дня, 2-й')}</div>
            </div>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 11px;">
            ${step(daySquare(6, 0, 5, 1), 'идёт')}
            ${step(squares('#', 17, 0), '9 слов — день')}
            ${step(daySquare(9, 4, 5, 1), 'красим')}
            ${step(squares('Y', 17, 0), '18 слов')}
        </div>
    </div>`;
}

/*
 * Variants 20..24 (calendar.html): the owner's second model, 8 December 2026.
 * A month calendar, current and previous, a square a day: plan not done, done,
 * exceeded. The plan is nine words right; it can be done several times a day.
 * Each time puts a new word in the piggy bank -- or brings back one a missed
 * day struck out. Nine words and the bank can go to the catalog as a set.
 * Gifts come for the total of done days; the streak is shown as a record.
 */
const DAY_FACE = { '#': '#4fd1a5', g: '#f2b807', x: '#ef6f5a99' };

// A character a day: # done, g exceeded, x missed, . before the first day or ahead, t today
const HISTORY = {
    steady: ['........##x##g#x###g##x#g#####', '##g##g#t.......................'],
    gaps: ['........##x##g#x###g##x#g#####', '##g##xxt.......................'],
    gift: ['....######x##g#x###g##x#g#####', '##g##g#t.......................'],
    full: ['........##x##g#x###g##x#g#####', '##g##ggt.......................']
};

const GIFTS = [3, 7, 14, 30, 50, 100];

function stats(days) {
    const all = days[0] + days[1].slice(0, days[1].indexOf('t'));
    const done = all.split('').filter(c => c === '#' || c === 'g').length;
    const record = Math.max(...all.split(/[x.]/).map(s => s.length));

    return { done, record, next: GIFTS.find(g => g > done) };
}

function month(name, offset, days, look, cell, today) {
    const week = ['п', 'в', 'с', 'ч', 'п', 'с', 'в'].map(d => `<span style="font-size: 8.5px; font-weight: 700; text-align: center; color: ${look.softColor}99;">${d}</span>`).join('');
    const squares = days.split('').map((c, i) => {
        const face = c === 't' ? `box-sizing: border-box; border: 2px solid #eef6f7; background: ${today || look.softColor + '22'};` : `background: ${DAY_FACE[c] || look.softColor + '22'};`;

        return `<span title="${i + 1}" style="height: ${cell}px; border-radius: ${cell / 4}px; ${face}"></span>`;
    }).join('');

    return `<div>
        <div style="margin-bottom: 4px; font-size: 11.3px; font-weight: 700; color: ${look.body};">${name}</div>
        <div style="display: grid; grid-template-columns: repeat(7, ${cell}px); gap: 3px;">${week}${'<span></span>'.repeat(offset)}${squares}</div>
    </div>`;
}

// 1 November 2026 is a Sunday, 1 December a Tuesday
const months = (days, look, cell, today) => `<div style="display: flex; justify-content: space-between;">${month('Ноябрь', 6, days[0], look, cell, today)}${month('Декабрь', 1, days[1], look, cell, today)}</div>`;

const BANK = [['cloud', 'облако'], ['stone', 'камень'], ['bridge', 'мост'], ['candle', 'свеча'], ['forest', 'лес'], ['key', 'ключ'], ['ladder', 'лестница'], ['honey', 'мёд'], ['island', 'остров'], ['mirror', 'зеркало'], ['anchor', 'якорь']];

// Small bubbles with the word alone; a press turns one to its translation and
// back. Both lie in one cell, one of them unseen, so a bubble is the width of the
// longer from the start and nothing around it moves when it turns
// Variants 30, 32 and 34: long words and expressions, to see how the bank holds them
const LONG_BANK = [['responsibility', 'ответственность'], ['to look forward to', 'с нетерпением ждать'], ['environment', 'окружающая среда'], ['to take for granted', 'принимать как должное'], ['accomplishment', 'достижение']];

function bankWords(count, struck, look, list = BANK) {
    return `<div style="display: flex; flex-wrap: wrap; gap: 4px;">${list.slice(0, count).map(([w, tr_], i) => {
        const off = i >= count - struck;

        return `<button type="button" class="bank-word bubble-uneven" style="display: inline-grid; justify-items: center; --bubble: ${off ? '#2b5062' : '#eef1f3'}; color: ${off ? look.softColor : '#26343c'}; padding: 3px 8px; border: none; background: transparent; font-family: inherit; font-size: 11.5px; font-weight: 800; line-height: 1.2; cursor: pointer; ${off ? 'text-decoration: line-through; text-decoration-color: #ef6f5a; text-decoration-thickness: 2px;' : ''}"><span style="grid-area: 1 / 1;">${w}</span><span style="grid-area: 1 / 1; visibility: hidden;">${tr_}</span></button>`;
    }).join('')}</div>`;
}

document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.bank-word');

    if (b) [...b.children].forEach(face => { face.style.visibility = face.style.visibility ? '' : 'hidden'; });
});

function calendarMock(v, look) {
    const head = (t, right) => `<div style="display: flex; justify-content: space-between; align-items: baseline; gap: 8px;"><h2 style="margin: 0; font-size: 19px; font-weight: 800; letter-spacing: -0.02em; color: ${look.heading};">${t}</h2>${right || ''}</div>`;
    const note = (t, extra) => `<span style="font-size: 11.3px; font-weight: 600; color: ${look.body}; ${extra || ''}">${t}</span>`;
    const card = (html) => `<div style="margin-top: 9px; padding: 10px 11px; border-radius: 16px; background: #1a4154; border: 1px solid #2a5568;">${html}</div>`;
    const task = (n, label) => `<div style="margin-top: 10px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">${note(label, `color: ${look.heading};`)}${note(`${n} из 9 слов`)}</div>
            ${nineCells(n, look, 9)}
        </div>`;
    const legend = `<div style="display: flex; gap: 12px; margin-top: 7px;">${[['x', 'не выполнен'], ['#', 'выполнен'], ['g', 'перевыполнен']].map(([c, t]) => `<span style="display: inline-flex; align-items: center; gap: 4px;"><span style="width: 9px; height: 9px; border-radius: 2px; background: ${DAY_FACE[c]};"></span>${note(t)}</span>`).join('')}</div>`;
    const totals = (s) => `<div style="display: flex; justify-content: space-between; margin-top: 8px;">${note(`Всего дней: <b style="color: ${look.heading};">${s.done}</b> · рекорд подряд: <b style="color: ${look.heading};">${s.record}</b>`)}${note(`🎁 через ${s.next - s.done}`, 'color: #f2b807;')}</div>`;
    const wrap = (html) => `<div style="padding: 0 3.6px;">${html}</div>`;

    if (v === 20) {
        const s = stats(HISTORY.steady);

        return wrap(`${months(HISTORY.steady, look, 18)}${legend}${totals(s)}${task(4, 'Задание на сегодня')}
            ${card(`${head('Копилка', note('5 из 9 до набора'))}<div style="margin-top: 8px;">${bankWords(5, 0, look)}</div>`)}`);
    }

    if (v === 21) {
        // The task first and large, the calendar small under it
        const s = stats(HISTORY.steady);

        return wrap(`<h2 style="margin: 0; font-size: 30.5px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em; color: ${look.heading};">Ещё 5 слов</h2>
            <div style="margin-top: 4px; font-size: 13.5px; color: ${look.body};">и новое слово упадёт в копилку</div>
            <div style="margin-top: 10px;">${nineCells(4, look, 14)}</div>
            <div style="margin-top: 10px;">${bankWords(5, 0, look)}</div>
            ${card(`${months(HISTORY.steady, look, 15)}${totals(s)}`)}`);
    }

    if (v === 22) {
        // Two days missed: two words struck, one task each brings them back
        const s = stats(HISTORY.gaps);

        return wrap(`${months(HISTORY.gaps, look, 18)}${totals(s)}
            ${card(`${head('Копилка', note('5 слов · 2 зачёркнуты', 'color: #ff9d8c;'))}<div style="margin-top: 8px;">${bankWords(7, 2, look)}</div>
                <div style="margin-top: 8px;">${note('Каждое выполненное задание возвращает одно слово. Сегодня можно сделать два и вернуть оба.')}</div>`)}
            ${task(6, 'Задание 1 из 2: вернуть «key»')}`);
    }

    if (v === 23) {
        // The bank is ready: nine words and more
        const s = stats(HISTORY.full);

        return wrap(`${months(HISTORY.full, look, 18, '#f2b807')}${totals(s)}
            ${card(`${head('Копилка', note('11 слов', `color: ${look.ok};`))}<div style="margin-top: 8px;">${bankWords(11, 0, look)}</div>
                <button type="button" style="width: 100%; margin-top: 10px; padding: 9px; border: none; border-radius: 12px; background: #ef6f5a; color: #fff; font-family: inherit; font-size: 14px; font-weight: 800; line-height: 1.2; cursor: pointer;">Добавить набор в каталог</button>`)}
            ${task(3, 'Третье задание за сегодня')}`);
    }

    if (v === 25) {
        // The calendar small at the left, where variant 16 keeps its picture
        const s = stats(HISTORY.steady);
        const mini = (name, offset, days) => `<div>
                <div style="margin-bottom: 3px; font-size: 9.5px; font-weight: 700; line-height: 1; color: ${look.body};">${name}</div>
                <div style="display: grid; grid-template-columns: repeat(7, 10px); gap: 2px;">${'<span></span>'.repeat(offset)}${days.split('').map(c => `<span style="height: 10px; border-radius: 2.5px; ${c === 't' ? 'box-sizing: border-box; border: 1.5px solid #eef6f7;' : `background: ${DAY_FACE[c] || '#1d2a44'};`}"></span>`).join('')}</div>
            </div>`;

        return wrap(`<div style="display: flex; gap: 14px; align-items: flex-start;">
                <div style="flex: none; display: flex; flex-direction: column; gap: 7px; padding: 9px; border-radius: 12px; background: #121c31; border: 1px solid #2a3a58;">${mini('Ноябрь', 6, HISTORY.steady[0])}${mini('Декабрь', 1, HISTORY.steady[1])}</div>
                <div style="flex: 1; min-width: 0;">
                    <h2 style="margin: 0; font-size: 25px; font-weight: 800; line-height: 1.12; letter-spacing: -0.025em; color: ${look.heading};">Ещё 5 слов</h2>
                    <div style="margin-top: 4px; font-size: 13.5px; color: ${look.body};">и новое слово в копилке</div>
                    <div style="margin-top: 10px;">${nineCells(4, look, 11)}</div>
                    <div style="margin-top: 10px;">${note(`Всего дней: <b style="color: ${look.heading};">${s.done}</b><br>Рекорд подряд: <b style="color: ${look.heading};">${s.record}</b>`, 'display: block; line-height: 1.6;')}</div>
                    <div style="margin-top: 6px;">${note(`🎁 подарок через ${s.next - s.done} дня`, 'color: #f2b807;')}</div>
                </div>
            </div>
            ${card(`${head('Копилка', note('5 из 9 до набора'))}<div style="margin-top: 8px;">${bankWords(5, 0, look)}</div>`)}`);
    }

    // v === 24: the gift for the total of done days
    const s = stats(HISTORY.gift);
    const gift = (icon, t) => `<button type="button" style="flex: 1; padding: 10px 4px; border: 1px solid #2a5568; border-radius: 12px; background: #123245; color: ${look.heading}; font-family: inherit; font-size: 11.5px; font-weight: 700; line-height: 1.25; cursor: pointer;"><span style="display: block; font-size: 22px; margin-bottom: 4px;">${icon}</span>${t}</button>`;

    return wrap(`${card(`${head('🎁 30 дней выполнено!')}<div style="margin-top: 4px;">${note('Выберите подарок')}</div>
            <div style="display: flex; gap: 7px; margin-top: 9px;">${gift('🎨', 'Тема<br>оформления')}${gift('🎮', 'Новая<br>игра')}${gift('✨', 'Свой набор<br>от ИИ')}</div>`)}
        <div style="margin-top: 10px;">${months(HISTORY.gift, look, 18)}</div>
        ${totals(s)}`);
}

/*
 * The words of variants 30..34 in the app's interface languages. The months'
 * names come from Intl. The bank's words are data and are not translated.
 */
const CAL_TEXT = {
    en: { more: '5 words to go', total: 'total', record: 'record', streak: 'streak', totalDays: 'days in total', inARow: 'days in a row', gift: 'gift', newWord: 'new word', reps: 'reviews' },
    ru: { more: 'Ещё 5 слов', total: 'всего', record: 'рекорд', streak: 'серия', totalDays: 'всего дней', inARow: 'дня подряд', gift: 'подарок', newWord: 'новое слово', reps: 'повторений' },
    uk: { more: 'Ще 5 слів', total: 'усього', record: 'рекорд', streak: 'серія', totalDays: 'усього днів', inARow: 'дні поспіль', gift: 'подарунок', newWord: 'нове слово', reps: 'повторень' },
    es: { more: 'Faltan 5 palabras', total: 'total', record: 'récord', streak: 'racha', totalDays: 'días en total', inARow: 'días seguidos', gift: 'regalo', newWord: 'palabra nueva', reps: 'repasos' },
    fr: { more: 'Encore 5 mots', total: 'total', record: 'record', streak: 'série', totalDays: 'jours au total', inARow: 'jours d’affilée', gift: 'cadeau', newWord: 'nouveau mot', reps: 'révisions' },
    de: { more: 'Noch 5 Wörter', total: 'gesamt', record: 'Rekord', streak: 'Serie', totalDays: 'Tage gesamt', inARow: 'Tage in Folge', gift: 'Geschenk', newWord: 'neues Wort', reps: 'Wiederholungen' },
    it: { more: 'Ancora 5 parole', total: 'totale', record: 'record', streak: 'serie', totalDays: 'giorni in totale', inARow: 'giorni di fila', gift: 'regalo', newWord: 'parola nuova', reps: 'ripassi' },
    pt: { more: 'Faltam 5 palavras', total: 'total', record: 'recorde', streak: 'série', totalDays: 'dias no total', inARow: 'dias seguidos', gift: 'presente', newWord: 'palavra nova', reps: 'revisões' },
    nl: { more: 'Nog 5 woorden', total: 'totaal', record: 'record', streak: 'reeks', totalDays: 'dagen totaal', inARow: 'dagen op rij', gift: 'cadeau', newWord: 'nieuw woord', reps: 'herhalingen' },
    pl: { more: 'Jeszcze 5 słów', total: 'razem', record: 'rekord', streak: 'seria', totalDays: 'dni razem', inARow: 'dni z rzędu', gift: 'prezent', newWord: 'nowe słowo', reps: 'powtórek' },
    tr: { more: '5 kelime kaldı', total: 'toplam', record: 'rekor', streak: 'seri', totalDays: 'toplam gün', inARow: 'gün üst üste', gift: 'hediye', newWord: 'yeni kelime', reps: 'tekrar' },
    ja: { more: 'あと5語', total: '合計', record: '最高', streak: '連続', totalDays: '合計日数', inARow: '日連続', gift: 'プレゼント', newWord: '新しい単語', reps: '回の復習' },
    ko: { more: '5단어 남음', total: '합계', record: '최고', streak: '연속', totalDays: '총 일수', inARow: '일 연속', gift: '선물', newWord: '새 단어', reps: '회 복습' },
    zh: { more: '还差 5 个词', total: '总计', record: '纪录', streak: '连续', totalDays: '总天数', inARow: '天连续', gift: '礼物', newWord: '新单词', reps: '次复习' },
    vi: { more: 'Còn 5 từ nữa', total: 'tổng', record: 'kỷ lục', streak: 'chuỗi', totalDays: 'tổng số ngày', inARow: 'ngày liên tiếp', gift: 'quà', newWord: 'từ mới', reps: 'lượt ôn' },
};

const calText = () => CAL_TEXT[tr.now] || CAL_TEXT.en;

function monthName(month) {
    const name = new Intl.DateTimeFormat(tr.now, { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2026, month, 15));

    return name.charAt(0).toLocaleUpperCase(tr.now) + name.slice(1);
}

/*
 * Variants 26..28: the same, kept low so that the first set stays on screen.
 */
function compactMock(v, look) {
    const s = stats(HISTORY.steady);
    const days = HISTORY.steady[0] + HISTORY.steady[1];
    const note = (t, extra) => `<span style="font-size: 11px; font-weight: 600; color: ${look.body}; ${extra || ''}">${t}</span>`;
    const face = (c) => c === 't' ? 'box-sizing: border-box; border: 1.5px solid #eef6f7;' : `background: ${DAY_FACE[c] || '#1d3f52'};`;
    const title = (t, size) => `<h2 style="margin: 0; font-size: ${size}px; font-weight: 800; line-height: 1.15; letter-spacing: -0.02em; color: ${look.heading}; white-space: nowrap;">${t}</h2>`;
    const small = (n) => bankWords(n, 0, look).replace(/font-size: 11.5px/g, 'font-size: 10.5px').replace(/padding: 3px 8px/g, 'padding: 2px 6px').replace('flex-wrap: wrap', 'flex-wrap: nowrap');
    const wrap = (html) => `<div style="padding: 0 3.6px;">${html}</div>`;
    const bankRow = `<div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 9px;">${small(5)}${note('5/9', 'flex: none;')}</div>`;

    // Weeks as columns, Monday on top, November running into December
    const heat = (cell) => `<div style="flex: none;">
            <div style="display: flex; justify-content: space-between; width: ${cell * 10 + 18}px; margin-bottom: 3px; line-height: 1;">${note('Ноябрь', 'font-size: 9.5px;')}${note('Декабрь', 'font-size: 9.5px; margin-right: ' + (cell * 2) + 'px;')}</div>
            <div style="display: grid; grid-auto-flow: column; grid-template-rows: repeat(7, ${cell}px); grid-auto-columns: ${cell}px; gap: 2px;">${'<span></span>'.repeat(6)}${days.split('').map(c => `<span style="border-radius: 2.5px; ${face(c)}"></span>`).join('')}</div>
        </div>`;

    if (v === 26) {
        // Two small months side by side, the task beside them, the bank one line
        const month_ = (name, offset, d) => `<div><div style="margin-bottom: 3px; line-height: 1;">${note(name, 'font-size: 9.5px;')}</div>
                <div style="display: grid; grid-template-columns: repeat(7, 8px); gap: 2px;">${'<span></span>'.repeat(offset)}${d.split('').map(c => `<span style="height: 8px; border-radius: 2px; ${face(c)}"></span>`).join('')}</div></div>`;

        return wrap(`<div style="display: flex; gap: 12px; align-items: center;">
                <div style="flex: none; display: flex; gap: 8px;">${month_('Ноябрь', 6, HISTORY.steady[0])}${month_('Декабрь', 1, HISTORY.steady[1])}</div>
                <div style="flex: 1; min-width: 0;">${title('Ещё 5 слов', 18)}
                    <div style="margin-top: 7px;">${nineCells(4, look, 8)}</div>
                    <div style="margin-top: 6px; display: flex; justify-content: space-between;">${note(`дней ${s.done} · рекорд ${s.record}`)}${note(`🎁 ${s.next - s.done}`, 'color: #f2b807;')}</div>
                </div>
            </div>${bankRow}`);
    }

    if (v === 27) {
        return wrap(`<div style="display: flex; gap: 14px; align-items: center;">
                ${heat(10)}
                <div style="flex: 1; min-width: 0;">${title('Ещё 5 слов', 21)}
                    <div style="margin-top: 8px;">${nineCells(4, look, 9)}</div>
                    <div style="margin-top: 8px;">${note(`всего ${s.done} · рекорд ${s.record}`)}</div>
                    <div style="margin-top: 3px;">${note(`🎁 подарок через ${s.next - s.done} дня`, 'color: #f2b807;')}</div>
                </div>
            </div>${bankRow}`);
    }

    if (v === 29) {
        // Both months in one grid, 1 December right after 30 November; their
        // names turned, at the side: five rows of the ten each
        const label = (name) => `<span style="height: 48px; writing-mode: vertical-rl; transform: rotate(180deg); text-align: center; font-size: 9px; font-weight: 700; line-height: 10px; color: ${look.body};">${name}</span>`;

        return wrap(`<div style="display: flex; gap: 12px; align-items: stretch;">
                <div style="flex: none; display: flex; gap: 4px;">
                    <div style="display: flex; flex-direction: column; gap: 2px;">${label('Ноябрь')}${label('Декабрь')}</div>
                    <div style="display: grid; grid-template-columns: repeat(7, 8px); grid-auto-rows: 8px; gap: 2px; align-content: start;">${'<span></span>'.repeat(6)}${days.split('').map(c => `<span style="border-radius: 2px; ${face(c)}"></span>`).join('')}</div>
                </div>
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between;">
                    <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 6px;">${title('Ещё 5 слов', 19)}${note(`🎁 через ${s.next - s.done}`, 'color: #f2b807;')}</div>
                    ${nineCells(4, look, 8)}
                    <div style="display: flex; justify-content: space-between;">${note(`всего дней ${s.done} · рекорд ${s.record}`)}${note('копилка 5/9')}</div>
                    ${small(5).replace('flex-wrap: nowrap', 'flex-wrap: wrap')}
                </div>
            </div>`);
    }

    if (v >= 30) {
        // 31..34: variant 30 with the figures and the gift's mark redrawn
        // Left: the long run -- dates, the record, the gift on the day it is
        // due if every day from today is done. Right: today and the bank.
        // A history of its own, with a gap in December, so that the streak
        // and the record are not the same number
        // Pages of nine weeks: two years of them drawn as pictures, then the
        // two current months, then a page ahead. The current page starts on
        // Monday 2 November 2026
        const november = '#g##x####x##g#x###g##x#g#####';
        const december = '##x##g#t.......................';
        const art = artPages(v - 30);
        const current = november + december + '...';
        const all = art.join('') + current + '.'.repeat(63);
        const past = art.join('') + current.slice(0, current.indexOf('t'));
        const s = { done: past.replace(/[^#g]/g, '').length, record: Math.max(...past.split(/[x.]/).map(run => run.length)) };
        const streak = past.split(/[x.]/).pop().length;
        const stat = (n, t, colour, go) => `<span data-cal="${go}" style="text-align: center; line-height: 1;"><b style="display: block; font-size: 13px; line-height: 1.05; color: ${colour};">${n}</b><span style="display: block; font-size: 9px; font-weight: 700; line-height: 1; color: ${look.body};">${t}</span></span>`;
        // 30, 32 and 34: the answers beside the title, a bank three rows tall
        const rich = v === 30 || v === 32 || v === 34 || v >= 35;
        // 35..39: variant 30 with today's progress drawn some other way than a bar
        const like30 = v === 30 || v >= 35;
        const ROW = 13;
        // 42 and 44: smaller squares, and the figures right under them across the
        // whole width -- raised from the foot of the block, where they stood a
        // while in 44 and left a gap under the calendar
        const small = v === 42 || v === 44;
        // The heading breaks into a second line where a language needs it
        // (Portuguese ran past the edge)
        const heading = (t, size) => title(t, size).replace('white-space: nowrap;', 'text-wrap: balance; min-width: 0;');
        // A month's name keeps to what is on screen of the month's weeks
        const label = (name, row, rows) => `<span style="position: absolute; left: 0; top: calc(var(--pitch, 13px) * ${row}); width: 10px; height: calc(var(--pitch, 13px) * ${rows} - var(--gap, 2px));"><span style="position: sticky; top: 7px; display: block; width: 10px; height: calc(var(--pitch, 13px) * ${Math.min(4, rows)} - var(--gap, 2px)); overflow: hidden; writing-mode: vertical-rl; transform: rotate(180deg); text-align: center; font-size: ${name.length > 9 ? 7.5 : name.length > 7 ? 8 : 9}px; font-weight: 700; line-height: 10px; color: ${look.body};">${name}</span></span>`;
        const START = Date.UTC(2026, 10, 2) - art.length * 63 * 86400000;
        const day = (i) => new Date(START + i * 86400000);
        const gift = all.indexOf('t') + 4;
        const cells = all.split('').map((c, i) => {
            const ink = c === '#' || c === 'g' ? '#06281c' : c === 'x' ? '#fff' : look.body;

            if (i === gift) return `<span title="${calText().gift}" style="display: grid; place-items: center; font-size: 10px; line-height: 1;">${like30 ? '🎁' : giftMark(v)}</span>`;

            return `<span style="${i % 7 ? '' : 'scroll-snap-align: start; '}border-radius: 2.5px; display: grid; place-items: center; font-size: ${small ? 6.3 : 7.5}px; font-weight: 700; line-height: 1; color: ${ink}; ${face(c)}"><span class="cal-date">${day(i).getUTCDate()}</span></span>`;
        }).join('');
        // A month has the weeks from the one with its first day to the next's
        const weeks = all.length / 7;
        const months = [];

        for (let row = 0; row < weeks; row++) {
            const at = day(row * 7 + 6);
            const key = at.getUTCFullYear() * 12 + at.getUTCMonth();

            if (!months.length || months[months.length - 1].key !== key) months.push({ key, at, row, rows: 0 });
            months[months.length - 1].rows++;
        }

        const named = ({ at }) => (at.getUTCFullYear() === 2026 ? monthName(at.getUTCMonth())
            : `${new Intl.DateTimeFormat(tr.now, { month: 'short', timeZone: 'UTC' }).format(at).replace('.', '')} ’${String(at.getUTCFullYear()).slice(2)}`);
        const labels = months.map(m => label(named(m), m.row, m.rows)).join('');
        const bubble = (extra, inner, cls) => `<span class="${cls || ''}" style="box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; height: 21px; ${extra}">${inner}</span>`;
        const empty = bubble('width: 44px; border: 1.5px dashed #4a7186; border-radius: 6px;', '');
        const bonus = `<span class="bubble-uneven" title="${calText().newWord}" style="--bubble: #f2b807; flex: none; display: inline-flex; align-items: center; gap: 2px; height: 22px; padding: 0 9px; font-size: 13px; font-weight: 900; color: #3a2800; filter: drop-shadow(0 0 5px #f2b80799);">?<span style="font-size: 10px; color: #fff;">✦</span></span>`;

        return wrap(`<div style="display: flex; gap: ${v === 42 ? 8 : 12}px; align-items: stretch;">
                <div style="flex: none; ${v === 42 ? 'margin-left: -3.6px;' : 'position: relative; left: -3.6px;'}">
                    <div class="cal-scroll" data-week="${small ? 9 : 11}" data-open="${art.length * 9}" style="height: calc(var(--pitch, 13px) * 9 - var(--gap, 2px)); overflow-y: scroll; scrollbar-width: none; overscroll-behavior: contain; scroll-snap-type: y mandatory;">
                        <div style="position: relative; display: flex; gap: 3px;">
                            <div style="position: relative; width: 10px;">${labels}</div>
                            <div style="display: grid; grid-template-columns: repeat(7, ${small ? 10 : 12}px); grid-auto-rows: var(--week, 11px); gap: var(--gap, 2px) 2px; align-content: start;">${cells}</div>
                        </div>
                    </div>
                    ${like30 ? `<div style="margin: ${small ? '6px 0 0 0' : '6px 0 0 13px'}; display: flex; justify-content: space-between; gap: 6px;">${stat(s.done, calText().total, '#4fd1a5', 'prev')}${stat(s.record, calText().record, '#f2b807', 'play')}${stat(streak, calText().streak, '#ef6f5a', 'next')}</div>` : figures(v, s.done, s.record, streak, look)}
                </div>
                <div style="flex: 1; min-width: 0; display: flex; flex-direction: column;${v === 42 ? ' position: relative; left: 3.5px;' : ''}${v === 43 ? ' margin-left: -3.6px;' : ''}">
                    ${v >= 35 ? todayHead(v, look, heading, note) : `
                    <!-- As tall as with a heading of one line: a second line takes up the gap over the bar -->
                    <div style="display: flex; flex-direction: column; height: ${rich ? 76 : 'auto'}${rich ? 'px' : ''};">
                    ${rich ? `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px;">${heading(calText().more, 21)}<span title="6 ${calText().reps}" style="display: inline-flex; gap: 8px; white-space: nowrap;">${note('✓ 4', 'color: #4fd1a5;')}${note('✕ 2', 'color: #ef6f5a;')}</span></div>` : heading(calText().more, 21)}
                    <div style="flex: 0 1 10px;"></div>
                    <div style="display: flex; align-items: center; gap: 6px;"><div style="flex: 1;">${nineCells(4, look, 10)}</div>${bonus}</div>
                    </div>
`}
                    <div class="${rich ? 'bank-scroll' : ''}${v === 41 ? ' bank-framed' : ''}${v === 42 ? ' bank-dashed' : ''}${v === 43 || v === 44 ? ' bank-outset' : ''}${v === 44 ? ' bank-raised' : ''}" style="display: flex; flex-wrap: wrap; gap: 5px 4px; margin-top: ${v >= 35 ? 10 : rich ? 0 : 18}px;${rich ? ` align-content: flex-start; height: ${v === 41 ? 62 : v === 42 ? 64 : 73}px; overflow-y: scroll; scrollbar-width: none; overscroll-behavior: contain; scroll-snap-type: y mandatory;` : ''}">${bankWords(5, 0, look, rich ? LONG_BANK : BANK).replace(/^<div[^>]*>|<\/div>$/g, '').replace(/font-size: 11.5px/g, `font-size: ${v === 41 ? 9.5 : v === 42 ? 10.3 : 11}px`)}${(v === 41 ? empty.replace('width: 44px', 'width: 36px') : empty).repeat(4)}</div>
                </div>
            </div>`);
    }

    // v === 28: one block, the bank beside the calendar too
    return wrap(`<div style="display: flex; gap: 12px; align-items: stretch;">
            ${heat(10)}
            <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between;">
                <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 6px;">${title('4 из 9', 18)}${note(`${s.done} дн. · 🎁 ${s.next - s.done}`)}</div>
                ${nineCells(4, look, 8)}
                <div style="display: flex; flex-wrap: wrap; gap: 3px;">${small(5).replace('flex-wrap: nowrap', 'flex-wrap: wrap')}</div>
            </div>
        </div>`);
}

// Small drawn marks, all in a 12 x 12 box
function mark12(name, fill, size) {
    const path = {
        gift: `<path d="M1.5 5h9v5.500a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1z" fill="${fill}"/><rect x=".8" y="3" width="10.400" height="2.600" rx=".7" fill="${fill}"/><path d="M6 3v8.500" stroke="#0f2b3c" stroke-width="1.300"/><path d="M6 3C4 3 2.800 2.200 3.200 1.200 3.800 0 5.600 1 6 3c.4-2 2.200-3 2.800-1.800C9.200 2.200 8 3 6 3z" fill="none" stroke="${fill}" stroke-width="1.100"/>`,
        star: `<path d="M6 .6 7.600 4.100l3.800.4-2.900 2.500.8 3.800L6 8.900 2.700 10.800l.8-3.800L.6 4.500l3.800-.4z" fill="${fill}"/>`,
        flag: `<path d="M2.200 11.500V1" stroke="${fill}" stroke-width="1.500" stroke-linecap="round"/><path d="M2.900 1.300h7.600L8.600 3.900l1.900 2.600H2.900z" fill="${fill}"/>`,
        gem: `<path d="M3 1.500h6L11.300 4.600 6 11 .7 4.600z" fill="${fill}"/><path d="M.7 4.600h10.600M3.800 4.600 6 11l2.200-6.400L6.900 1.500M3.800 4.600 5.100 1.500" stroke="#0f2b3c" stroke-width=".7" fill="none"/>`,
        flame: `<path d="M6.300.8c.3 1.600-.5 2.400-1.400 3.300C4 5 3 6 3 7.700 3 9.700 4.400 11.300 6.100 11.300s3-1.300 3-3.200c0-1.100-.5-1.900-1-2.600-.2.700-.6 1.100-1.100 1.200.4-2.200-.1-4.500-.7-5.900z" fill="${fill}"/>`,
        cup: `<path d="M3 1h6v3.500a3 3 0 0 1-6 0zM5.300 7.300h1.400V9H8.500v2h-5V9h1.8z" fill="${fill}"/><path d="M3 2H1.200c0 2 .8 3 2.200 3.200M9 2h1.800c0 2-.8 3-2.2 3.200" stroke="${fill}" stroke-width="1" fill="none"/>`
    }[name];

    return `<svg width="${size}" height="${size}" viewBox="0 0 12 12" style="display: inline-block; flex: none; vertical-align: -1px;" aria-hidden="true">${path}</svg>`;
}

const giftMark = (v) => mark12({ 31: 'gift', 32: 'star', 33: 'flag', 34: 'gem' }[v], v === 34 ? '#b79cf0' : '#f2b807', 11);

// The three figures under the calendar, a way each
function figures(v, total, record, streak, look) {
    const ink = look.heading, soft = look.body;
    const box = (html, extra) => `<div style="margin: 7px 0 0 13px; ${extra}">${html}</div>`;

    if (v === 31) {
        // One line, a mark instead of a word
        const item = (icon, n, t, go) => `<span data-cal="${go}" title="${t}" style="display: inline-flex; align-items: center; gap: 3px; font-size: 12px; font-weight: 800; color: ${ink};">${icon}${n}</span>`;

        return box(`${item(mark12('flame', '#ef6f5a', 12), streak, calText().streak, 'next')}${item(mark12('cup', '#f2b807', 12), record, calText().record, 'play')}${item('<span style="width: 9px; height: 9px; border-radius: 2px; background: #4fd1a5;"></span>', total, calText().totalDays, 'prev')}`, 'display: flex; justify-content: space-between;');
    }

    if (v === 32) {
        // Three chips
        const chip = (n, t, colour, go) => `<span data-cal="${go}" style="flex: 1; padding: 3px 0 4px; border-radius: 7px; background: #1a4154; text-align: center; line-height: 1.1;"><b style="display: block; font-size: 12.5px; line-height: 1.05; color: ${colour};">${n}</b><span style="display: block; font-size: 8px; font-weight: 700; line-height: 1; color: ${soft};">${t}</span></span>`;

        return box(`${chip(streak, calText().streak, '#ef6f5a', 'next')}${chip(record, calText().record, '#f2b807', 'play')}${chip(total, calText().total, '#4fd1a5', 'prev')}`, 'display: flex; gap: 3px;');
    }

    if (v === 33) {
        // A short table: word on the left, number on the right
        const row = (t, n, go) => `<div data-cal="${go}" style="display: flex; align-items: baseline; gap: 4px; font-size: 10.5px; font-weight: 600; line-height: 1.45; color: ${soft};"><span>${t}</span><span style="flex: 1; border-bottom: 1px dotted #3d6175;"></span><b style="color: ${ink};">${n}</b></div>`;

        return box(`${row(calText().streak, streak, 'next')}${row(calText().record, record, 'play')}${row(calText().totalDays, total, 'prev')}`, '');
    }

    // 34: the streak large, the other two small under it
    return box(`<div data-cal="next" style="display: flex; align-items: center; gap: 4px; line-height: 1.1;">${mark12('flame', '#ef6f5a', 17)}<b style="font-size: 18px; color: ${ink};">${streak}</b><span style="font-size: 10.5px; font-weight: 600; color: ${soft};">${calText().inARow}</span></div>
        <div style="margin-top: 2px; font-size: 9.5px; font-weight: 600; color: ${soft};"><span data-cal="play">${calText().record} ${record}</span> · <span data-cal="prev">${calText().total} ${total}</span></div>`, '');
}

/*
 * Small grey triangles at the top and the foot of a box that scrolls with no
 * bar, each shown while there is something that way. Over what the box holds
 * and taking no room from it; a press goes through them. At the right edge,
 * and in the calendar in the column of the months' names, on a patch of the
 * ground so that a name passes under. The box is wrapped, so call before its
 * scroll is set.
 */
function scrollHint(box) {
    const wrap = document.createElement('div');

    wrap.className = 'scroll-hint';
    // The box's own margin would stand inside the wrapper, and an arrow in it
    wrap.style.marginTop = box.style.marginTop;
    box.style.marginTop = '0';
    box.before(wrap);
    wrap.append(box);

    const left = box.classList.contains('cal-scroll');
    const arrow = (cls, path) => {
        wrap.insertAdjacentHTML('beforeend', `<svg class="scroll-arrow ${cls}" width="10" height="7" viewBox="0 0 10 7" aria-hidden="true"><path d="${path}"/></svg>`);

        const at = wrap.lastElementChild;

        if (left) at.style.background = getComputedStyle(document.documentElement).backgroundColor;

        return at;
    };

    if (left) wrap.classList.add('is-left');

    const up = arrow('is-up', 'M5 1.5 8.5 5.5h-7z');
    const down = arrow('is-down', 'M1.5 1.5h7L5 5.5z');
    const update = () => {
        up.classList.toggle('is-on', box.scrollTop > 1);
        down.classList.toggle('is-on', box.scrollTop < box.scrollHeight - box.clientHeight - 1);
    };

    box.addEventListener('scroll', update);

    return update;
}

/*
 * The scrolling calendar opens on the two current months, and is dragged by a
 * mouse as it is by a finger. The strip is put in as markup, so it is watched
 * for rather than called.
 */
new MutationObserver(() => {
    // The bank opens on its end: the words last earned and the places left
    document.querySelectorAll('.bank-scroll:not([data-ready])').forEach((bank) => {
        if (!bank.clientHeight) return;

        bank.dataset.ready = '1';

        const update = scrollHint(bank);

        bank.scrollTop = bank.scrollHeight;
        update();
    });

    document.querySelectorAll('.cal-scroll:not([data-ready])').forEach((box) => {
        if (!box.clientHeight) return;

        box.dataset.ready = '1';
        box.style.cursor = 'grab';
        box.style.userSelect = 'none';

        const update = scrollHint(box);

        // A week and the gap under it in whole pixels of the screen. The app is
        // zoomed, and 13 of its pixels are some 22.3 of the screen's: each page
        // then started at another fraction of one, and was drawn a pixel or two
        // lower than its neighbours as the record played them
        const zoom = box.currentCSSZoom || 1;
        const dpr = window.devicePixelRatio || 1;
        const whole = (px) => Math.max(1, Math.round(px * zoom * dpr)) / dpr / zoom + 0.001;
        const week = whole(Number(box.dataset.week) || 11);
        const gap = whole(2);

        box.style.setProperty('--week', `${week}px`);
        box.style.setProperty('--gap', `${gap}px`);
        box.style.setProperty('--pitch', `${week + gap}px`);

        box.scrollTop = box.firstElementChild.lastElementChild.children[box.dataset.open * 7].offsetTop;
        update();

        // The dates show while the calendar moves (and under the pointer, see
        // app.css). Not for the move that has just set it where it opens
        let resting = 0;
        let last = box.scrollTop;

        // A jump by the pager shows no dates: the picture is what is looked at
        box.jumpRow = (row) => {
            box.scrollTop = box.firstElementChild.lastElementChild.children[row * 7].offsetTop;
            last = box.scrollTop;
        };
        box.jump = (page) => box.jumpRow(page * 9);

        box.addEventListener('scroll', () => {
            if (Math.abs(box.scrollTop - last) < 1) return;

            last = box.scrollTop;
            box.classList.add('is-scrolling');
            clearTimeout(resting);
            resting = setTimeout(() => box.classList.remove('is-scrolling'), 900);
        });

        // A mouse drags the weeks along with it; let go, they come to rest on a
        // row. The resting is off meanwhile, or it would pull under the hand
        let from = null;

        box.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'mouse') return;

            // Or the browser starts selecting the dates and takes the pointer
            e.preventDefault();
            from = { y: e.clientY, top: box.scrollTop };
            box.setPointerCapture(e.pointerId);
            box.style.scrollSnapType = 'none';
        });
        box.addEventListener('pointermove', (e) => {
            if (from) box.scrollTop = from.top + from.y - e.clientY;
        });

        const drop = () => {
            if (!from) return;

            from = null;
            box.scrollTop = Math.round(box.scrollTop / (week + gap)) * (week + gap);
            box.style.scrollSnapType = 'y mandatory';
        };

        box.addEventListener('pointerup', drop);
        box.addEventListener('pointercancel', drop);
    });
}).observe(document.documentElement, { childList: true, subtree: true });

/*
 * Variants 35..39: today's four words of nine without a bar -- the app has
 * enough of those. The bonus word is what is being earned, so it takes part.
 */
function todayHead(v, look, title, note) {
    const GOLD = '#f2b807', done = 4, all = 9;
    const text = calText().more;
    const stats = `<span style="display: inline-flex; gap: 8px; white-space: nowrap;">${note('✓ 4', 'color: #4fd1a5;')}${note('✕ 2', 'color: #ef6f5a;')}</span>`;
    const bonus = (w, h, size) => `<span class="bubble-uneven" style="--bubble: ${GOLD}; flex: none; display: inline-flex; align-items: center; justify-content: center; width: ${w}px; height: ${h}px; font-size: ${size}px; font-weight: 900; color: #3a2800;">?</span>`;
    const top = (big) => `<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px;">${big}${stats}</div>`;
    const beside = (picture) => `<div style="display: flex; align-items: center; gap: 12px; height: 64px;">${picture}<div style="min-width: 0;">${title(text, 21)}<div style="margin-top: 3px; line-height: 1;">${stats}</div></div></div>`;

    if (v === 35) {
        // A ring of nine arcs closing round the bonus word
        const R = 27, C = 2 * Math.PI * R, arc = C / all;
        const arcs = Array.from({ length: all }, (_, i) => `<circle cx="32" cy="32" r="${R}" fill="none" stroke="${i < done ? '#4fd1a5' : '#2f5669'}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(arc - 9).toFixed(1)} ${C.toFixed(1)}" transform="rotate(${-90 + i * 360 / all + 6} 32 32)"/>`).join('');

        return beside(`<span style="position: relative; flex: none; width: 64px; height: 64px; display: grid; place-items: center;"><svg width="64" height="64" viewBox="0 0 64 64" style="position: absolute; inset: 0;">${arcs}</svg><span style="position: relative;">${bonus(34, 27, 17)}</span></span>`);
    }

    if (v >= 40) {
        // 35's nine segments laid along the outline of the card itself, the
        // card at the right and the words at its left. A path of 90 units from
        // the top's middle: a segment and its gap are ten of them. Each is a
        // stroke of its own, lit whole or not at all -- one dashed stroke for
        // the lit ones left a dot of colour at the start of the next
        const outline = 'M25 3.5H38.5a8 8 0 0 1 8 8v17a8 8 0 0 1-8 8H11.5a8 8 0 0 1-8-8v-17a8 8 0 0 1 8-8Z';
        const segments = Array.from({ length: all }, (_, i) => `<path d="${outline}" pathLength="90" fill="none" stroke="${i < done ? '#4fd1a5' : '#2f5669'}" stroke-width="6" stroke-dasharray="8 82" stroke-dashoffset="${-(1 + i * 10)}"/>`).join('');

        // The answers under the card, not under the words: the words may take two
        // lines, and the whole is as tall as 35's ring either way, so that the
        // bank stands where it does there and in 30
        return `<div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; ${v === 42 ? '' : 'height: 64px;'}">
            <div style="min-width: 0;">${title(text, 21)}</div>
            <div style="flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px;${v === 43 ? ' align-self: flex-start;' : ''}">
                <span title="${calText().newWord}" style="position: relative; width: 50px; height: 40px; display: grid; place-items: center;">
                    <svg width="50" height="40" viewBox="0 0 50 40" style="position: absolute; inset: 0;">${segments}</svg>
                    ${bonus(25, 19, 13)}
                </span>
                <span style="line-height: 1;">${stats}</span>
            </div>
        </div>`;
    }

    if (v === 36) {
        // The bonus word fills like a glass; the ninth answer tops it up
        const level = 100 - done / all * 100;

        return beside(`<span class="bubble-uneven" style="--bubble: #1d4457; flex: none; width: 66px; height: 52px; display: grid; place-items: center;">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position: absolute; inset: 2px; width: calc(100% - 4px); height: calc(100% - 4px); border-radius: 5px;"><path d="M0 ${level}q12.5-8 25 0t25 0 25 0 25 0V100H0z" fill="${GOLD}"/></svg>
            <span style="position: relative; font-size: 24px; font-weight: 900; color: #fff; text-shadow: 0 1px 3px #0008;">?</span>
        </span>`);
    }

    if (v === 37) {
        // The bonus word itself, a letter opened by each word answered
        const word = 'butterfly', open = [0, 3, 5, 7];
        const letters = word.split('').map((c, i) => `<span class="bubble-uneven" style="--bubble: ${open.includes(i) ? GOLD : '#2b5062'}; flex: 1; display: grid; place-items: center; height: 27px; font-size: 14px; font-weight: 900; color: ${open.includes(i) ? '#3a2800' : '#7fa0b1'};">${open.includes(i) ? c : '?'}</span>`).join('');

        return `${top(title(text, 21))}<div style="display: flex; gap: 3px; margin-top: 11px;">${letters}</div>`;
    }

    if (v === 38) {
        // No picture at all: the heading is coloured in as far as the day is done
        const fill = `<h2 style="margin: 0; font-size: 28px; font-weight: 800; line-height: 1.15; letter-spacing: -0.025em; text-wrap: balance; background: linear-gradient(90deg, #4fd1a5 ${done / all * 100}%, #3f687c ${done / all * 100}%); -webkit-background-clip: text; background-clip: text; color: transparent;">${text}</h2>`;

        return `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 40px;">${fill}${bonus(34, 30, 17)}</div><div style="margin-top: 4px;">${stats}</div>`;
    }

    // 39: stones across to the bonus word, the logo's card hopping along them
    const at = Array.from({ length: all }, (_, i) => [8 + i * 22, i % 2 ? 12 : 27]);
    const stones = at.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="7.5" ry="5" fill="${i < done ? '#4fd1a5' : '#2f5669'}"/>`).join('');
    const [x, y] = at[done - 1];
    const card = `<g transform="translate(${x} ${y - 11}) rotate(-8)"><rect x="-9" y="-7" width="18" height="14" rx="4" fill="#ef6f5a"/><circle cx="-3.5" cy="0" r="3.2" fill="#fff"/><circle cx="4" cy="0" r="2.6" fill="#fff"/><circle cx="-3" cy="0" r="1.5" fill="#12232e"/><circle cx="4.4" cy="0" r="1.2" fill="#12232e"/></g>`;

    return `${top(title(text, 21))}<div style="display: flex; align-items: center; gap: 4px; margin-top: 6px;"><svg viewBox="-2 -8 196 42" style="flex: 1; min-width: 0; height: auto; overflow: visible;">${stones}${card}</svg>${bonus(28, 25, 15)}</div>`;
}

/*
 * The figures under the calendar move it nine weeks at once and with no
 * scrolling, from where it stands: the total back, the streak ahead. The record plays every page from
 * the first to the current one, 200 ms each; any of the three stops it.
 */
document.addEventListener('click', (e) => {
    const key = e.target.closest && e.target.closest('[data-cal]');

    if (!key) return;

    const box = key.closest('.onb-strip').querySelector('.cal-scroll');
    const playing = box.playing;

    clearInterval(box.playing);
    box.playing = 0;

    if (key.dataset.cal === 'play') {
        if (playing) return;

        const end = box.dataset.open / 9;
        let page = 0;

        box.jump(page);
        box.playing = setInterval(() => {
            box.jump(++page);

            if (page >= end) {
                clearInterval(box.playing);
                box.playing = 0;
            }
        }, 200);

        return;
    }

    // Nine weeks from wherever the calendar stands, whatever page that is
    const cells = box.firstElementChild.lastElementChild.children;
    const weeks = cells.length / 7;
    let row = 0;

    for (let r = 1; r <= weeks - 9; r++) {
        if (Math.abs(cells[r * 7].offsetTop - box.scrollTop) < Math.abs(cells[row * 7].offsetTop - box.scrollTop)) row = r;
    }

    box.jumpRow(Math.max(0, Math.min(weeks - 9, row + (key.dataset.cal === 'prev' ? -9 : 9))));
});

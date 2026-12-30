(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const html = document.documentElement;
  const home = !!$('demo');
  const root = home && html.lang === 'en';
  function browserCode(value) {
    const parts = String(value).toLowerCase().split('-');
    if (parts[0] !== 'zh') return parts[0];
    if (parts.includes('hant') || parts.some(p => ['tw','hk','mo'].includes(p))) return '';
    return parts.length === 1 || parts.includes('hans') || parts.some(p => ['cn','sg'].includes(p))
      ? 'zh-Hans' : '';
  }
  const locale = (navigator.languages || [navigator.language])
    .map(browserCode).find(s => Object.hasOwn(messages, s));
  const code = root && !location.hash && locale ? locale : html.lang;
  const t = messages[code];
  const route = code === 'en' ? '/' : '/' + code + '/';
  const examples = route + 'examples/';
  const english = code === 'en' && home;
  const clean = 'https://merikation-ai.onrender.com' + (home ? route : examples) + (english ? '#en' : '');
  const lang = $('language');
  if (root) window.addEventListener('hashchange', () => {
    const next = !location.hash && locale ? locale : 'en';
    if (next !== code) location.reload();
  });
  // The default path follows the browser. Explicit language paths never change automatically.
  if (html.lang !== code) {
    html.lang = code;
    html.dir = ['fa','ar'].includes(code) ? 'rtl' : 'ltr';
    lang.value = code;
    lang.setAttribute('aria-label', t.language);
    document.title = t.seo + ' | MERIKATION AI';
    const card = 'https://merikation-ai.onrender.com/cards/compare-' + code + '.jpg';
    const alt = t.cardAlt;
    for (const [field, value] of Object.entries({
      description: t.intro, 'og:title': document.title, 'og:description': t.intro,
      'og:locale': t.locale, 'og:url': clean, 'og:image': card, 'og:image:alt': alt,
      'twitter:image': card, 'twitter:image:alt': alt
    })) {
      document.querySelector('meta[name="' + field + '"],meta[property="' + field + '"]').content = value;
    }
    document.querySelectorAll('[data-text]').forEach(el => {el.textContent = t[el.dataset.text]});
    $('review').href = '/review/#' + code;
    $('guidedTrial').href = '/pilot/#' + code;
    $('library').href = examples;
    document.querySelectorAll('[data-hub]').forEach(a => { a.href = '/start/#' + code + '&task=home' });
    $('workReplies').href = route + 'replies/';
    document.querySelectorAll('[data-launch]:not([data-launch="data"])').forEach(a => {
      a.href = '/start/#' + code + '&task=' + a.dataset.launch;
    });
    document.querySelector('[data-launch=data]').hash = 'lang=' + code + '&tool=data-card';
    document.querySelector('.languages').setAttribute('aria-label', t.language);
    document.querySelectorAll('[data-chat]').forEach(a => {
      const example = a.dataset.chat;
      if (['zh-Hans','hi'].includes(code) && example) {
        a.href = example === 'course' ? route + '#demo' : examples + '#' + example;
      } else {
        a.hash = 'lang=' + code + (example ? '&example=' + example : '');
      }
    });
  }
  lang.onchange = () => {
    const target = lang.value === 'en' ? '/' : '/' + lang.value + '/';
    location.href = target + (home ? ($('challenge').open ? '#challenge' : lang.value === 'en' ? '#en' : '') : 'examples/' +
      (['#week','#reply','#code'].includes(location.hash) ? location.hash : ''));
  };
  function copier(button, state, value, done) {
    button.hidden = false;
    button.onclick = async () => {
      state.textContent = '';
      try { await navigator.clipboard.writeText(value); state.textContent = done }
      catch { state.textContent = value }
    };
  }
  copier($('copy'), $('state'), clean, t.copied);
  if (typeof navigator.share === 'function') {
    $('share').hidden = false;
    $('share').onclick = async () => {
      $('state').textContent = '';
      const section = !home && ['#week','#reply','#code'].includes(location.hash) ? location.hash : '';
      const url = home && $('challenge').open
        ? 'https://merikation-ai.onrender.com' + route + '#challenge' : clean + section;
      try { await navigator.share({title:document.title, url}) }
      catch (error) { if (error.name !== 'AbortError') $('state').textContent = url }
    };
  }
  if (!home) {
    const steps = t.days.map((line,i) => (i+1).toLocaleString(code) + '. ' + line);
    copier($('copy-reply'), $('state-reply'), t.replyText, t.done);
    copier($('copy-week'), $('state-week'), [t.weekTitle, t.lead, ...steps].join('\n'), t.done);
    for (const id of ['week','reply','code']) {
      copier($('link-' + id), $('state-' + id), clean + '#' + id, t.copied);
    }
    // The seven activities are translations of the same exercise. No account or timestamp.
    const key = 'merikation.speaking.checks.v1';
    const keep = $('rememberDays');
    const days = [...document.querySelectorAll('#week li input')];
    function showCount() {
      const n = days.filter(el => el.checked).length;
      $('meter').value = n;
      const count = document.createElement('bdi');
      count.dir = 'ltr';
      count.textContent = n.toLocaleString(code) + ' / ' + days.length.toLocaleString(code);
      $('total').replaceChildren(t.completed + ' · ', count);
    }
    function restore(bits) {
      keep.checked = typeof bits === 'string' && /^[01]{7}$/.test(bits);
      days.forEach((el,i) => { el.checked = keep.checked && bits[i] === '1' });
      showCount();
    }
    function save() {
      const removing = !keep.checked;
      try {
        if (removing) localStorage.removeItem(key);
        else localStorage.setItem(key, days.map(el => el.checked ? '1' : '0').join(''));
        $('storageStatus').textContent = '';
      } catch {
        $('storageStatus').textContent = removing ? t.deletion : t.unavailable;
        if (removing) keep.checked = true;
        else if (!hadSaved) keep.checked = false;
        return;
      }
      hadSaved = !removing;
    }
    $('progress').hidden = false;
    try { restore(localStorage.getItem(key)) } catch { restore(null) }
    let hadSaved = keep.checked;
    window.addEventListener('pageshow', event => {
      if (!event.persisted) return;
      // A different tab may have deleted progress while this page was frozen.
      try {
        const bits = localStorage.getItem(key);
        if (bits !== null || hadSaved) restore(bits);
        hadSaved = keep.checked;
      } catch {
        if (hadSaved) restore(null);
        hadSaved = false;
        $('storageStatus').textContent = t.unavailable;
      }
    });
    keep.onchange = save;
    days.forEach(el => {
      el.hidden = false;
      el.onchange = () => { showCount(); if (keep.checked) save() };
    });
    window.addEventListener('storage', e => {
      if (e.key !== key && e.key !== null) return;
      if (e.newValue || keep.checked) restore(e.newValue);
      hadSaved = keep.checked;
    });
    return;
  }
  const priority = $('demoPriority');
  for (const option of priority.options) {
    if (option.value !== '-1') option.textContent += ' ×2';
  }
  function preview() {
    const weight = Number(priority.value);
    const scores = [[5,3],[3,5],[3,4]];
    const totals = [0,1].map(side => scores.reduce((sum,row,i) =>
      sum + row[side] * (i === weight ? 2 : 1), 0));
    const winner = Number(totals[1] > totals[0]);
    const rows = [winner, 1-winner].map(i => {
      const row = document.createElement('span');
      row.style.setProperty('--color', i ? 'var(--mint)' : 'var(--lilac)');
      const pair = document.createElement('span');
      pair.className = 'pair';
      pair.append(i ? t.recorded : t.live);
      const points = document.createElement('b');
      points.textContent = totals[i].toLocaleString(code);
      pair.append(points);
      const track = document.createElement('span');
      track.className = 'track';
      track.setAttribute('aria-hidden','true');
      const bar = document.createElement('i');
      bar.style.width = (totals[i] * 100 / (weight < 0 ? 15 : 20)) + '%';
      track.append(bar);
      row.append(pair, track);
      return row;
    });
    $('demoResult').replaceChildren(...rows);
    $('hint').hidden = weight !== 0 || $('challenge').open;
    $('hint').textContent = t.flipped;
    $('answer').textContent = weight < 0 ? '' : weight === 0 ? t.correct : t.retry;
    document.querySelectorAll('[data-choice]').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.choice) === weight));
    });
    document.querySelectorAll('[data-local]').forEach(a => {
      a.href = '/start/#' + code + (weight < 0 ? '' : '&priority=' + weight);
    });
  }
  priority.onchange = preview;
  const challenge = $('challenge');
  for (const cell of challenge.querySelectorAll('td')) {
    cell.textContent = Number(cell.textContent).toLocaleString(code);
  }
  challenge.hidden = false;
  challenge.ontoggle = preview;
  // Share the fixed puzzle without the visitor's choice, scores, referrer or query string.
  copier($('copyChallenge'), $('quizState'), 'https://merikation-ai.onrender.com' + route + '#challenge', t.copied);
  challenge.querySelectorAll('[data-choice]').forEach(button => {
    button.onclick = () => { priority.value = button.dataset.choice; preview() };
  });
  function openChallenge() {
    if (location.hash !== '#challenge') return;
    challenge.open = true;
    challenge.scrollIntoView({block:'start'});
  }
  window.addEventListener('hashchange', openChallenge);
  openChallenge();
  preview();
})();

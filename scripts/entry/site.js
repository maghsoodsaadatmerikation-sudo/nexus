(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const html = document.documentElement;
  const home = !!$('demo');
  const root = home && html.lang === 'en';
  const locale = (navigator.languages || [navigator.language])
    .map(s => s.toLowerCase().split('-')[0]).find(s => Object.hasOwn(messages, s));
  const code = root && !location.hash && locale ? locale : html.lang;
  const t = messages[code];
  const route = code === 'en' ? '/' : '/' + code + '/';
  const examples = route + 'examples/';
  const english = code === 'en' && home;
  const clean = 'https://merikation-ai.onrender.com' + (home ? route : examples) + (english ? '#en' : '');
  const lang = $('language');
  if (root) window.addEventListener('hashchange', e => {
    if ([new URL(e.oldURL).hash, location.hash].includes('#en')) location.reload();
  });
  // The default path follows the browser. Explicit language paths never change automatically.
  if (html.lang !== code) {
    html.lang = code;
    html.dir = ['fa','ar'].includes(code) ? 'rtl' : 'ltr';
    lang.value = code;
    lang.setAttribute('aria-label', t.language);
    document.title = t.seo + ' | MERIKATION AI';
    document.querySelectorAll('[data-text]').forEach(el => {el.textContent = t[el.dataset.text]});
    $('review').href = '/review/#' + code;
    $('library').href = examples;
    document.querySelectorAll('[data-chat]').forEach(a => {
      a.hash = 'lang=' + code + (a.dataset.chat ? '&example=' + a.dataset.chat : '');
    });
  }
  lang.onchange = () => {
    const target = lang.value === 'en' ? '/' : '/' + lang.value + '/';
    location.href = target + (home ? (lang.value === 'en' ? '#en' : '') : 'examples/' +
      (['#week','#reply'].includes(location.hash) ? location.hash : ''));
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
      try { await navigator.share({title:document.title, url:clean}) }
      catch (error) { if (error.name !== 'AbortError') $('state').textContent = clean }
    };
  }
  if (!home) {
    const steps = t.days.map((line,i) => (i+1).toLocaleString(code) + '. ' + line);
    copier($('copy-reply'), $('state-reply'), t.replyText, t.done);
    copier($('copy-week'), $('state-week'), [t.weekTitle, t.lead, ...steps].join('\n'), t.done);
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
    $('hint').textContent = weight === 0 ? t.flipped : t.hint;
    document.querySelectorAll('[data-local]').forEach(a => {
      a.href = '/start/#' + code + (weight < 0 ? '' : '&priority=' + weight);
    });
  }
  priority.onchange = preview;
  preview();
})();

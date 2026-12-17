(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const scene = $('purpose'), tone = $('tone'), output = $('target'), editor = $('reply');
  const copy = $('copyText'), note = $('message'), reset = $('restore');
  const language = document.documentElement.lang;
  const drafts = new Map();
  let active, original, version = 0;
  function refresh() {
    version++;
    note.textContent = '';
    copy.disabled = !editor.value.trim();
    reset.disabled = editor.value === original;
    if (reset.disabled) drafts.delete(active);
    else drafts.set(active, editor.value);
  }
  function show() {
    const code = output.value;
    active = [code, scene.value, tone.value].join('-');
    original = messages[code][scene.value][tone.value];
    editor.lang = code;
    editor.dir = ['fa','ar'].includes(code) ? 'rtl' : 'ltr';
    editor.value = drafts.get(active) ?? original;
    refresh();
  }
  function restore() {
    editor.value = original;
    refresh();
    editor.focus();
  }
  for (const control of [scene,tone,output]) control.onchange = show;
  editor.oninput = refresh;
  reset.onclick = restore;
  copy.onclick = async () => {
    const at = ++version;
    note.textContent = '';
    try {
      await navigator.clipboard.writeText(editor.value);
      if (at === version) note.textContent = copy.dataset.done;
    } catch {
      if (at !== version) return;
      editor.focus();
      editor.select();
      note.textContent = copy.dataset.manual;
    }
  };
  // Only a published page address can leave through the share control.
  const link = $('link'), url = document.querySelector('link[rel="canonical"]').href;
  link.onclick = async () => {
    const at = ++version;
    note.textContent = '';
    try {
      await navigator.clipboard.writeText(url);
      if (at === version) note.textContent = link.dataset.done;
    } catch {
      if (at === version) note.textContent = url;
    }
  };
  $('language').onchange = e => {
    const code = e.target.value;
    e.target.value = language;
    location.assign((code === 'en' ? '/' : '/' + code + '/') + 'replies/');
  };
  show();
  $('builder').hidden = false;
  $('language').hidden = false;
})();

'use strict';
const $ = id => document.getElementById(id);
const themeKey = 'designforge.panel.theme';
const theme = $('theme');
const main = document.querySelector('main');
let entries = [], page = 0, busy = false;

function say(message, error) {
  $('status').classList.toggle('error', Boolean(error));
  $('status').textContent = message;
}

// CEP can disable local storage. The selector still works for the current session.
try {
  const saved = localStorage.getItem(themeKey);
  if (['forge', 'light', 'classic'].includes(saved)) theme.value = saved;
} catch (_) {}
document.documentElement.dataset.theme = theme.value;
theme.onchange = () => {
  document.documentElement.dataset.theme = theme.value;
  try { localStorage.setItem(themeKey, theme.value); }
  catch (_) { say('Theme applied for this session. Illustrator could not save the preference.'); }
};

function call(cmd, arg, done) {
  if (busy) return;
  const expr = 'dsfPanel7(' + JSON.stringify(cmd) + ',' + JSON.stringify(encodeURIComponent(arg || '')) + ')';
  busy = true;
  const focused = document.activeElement;
  main.inert = true;
  main.setAttribute('aria-busy', 'true');
  say(cmd === 'list' ? '' : 'Working in Illustrator…');

  let finished = false;
  function unlock() {
    finished = true;
    busy = false;
    main.inert = false;
    main.removeAttribute('aria-busy');
    if (focused && focused.isConnected && focused !== document.body) focused.focus({preventScroll:true});
  }
  // A proof or banner waits for the designer to confirm the Illustrator dialog.
  const timer = (cmd === 'proofpress' || cmd === 'banner') ? null : setTimeout(() => {
    unlock();
    say('Still waiting. Check Illustrator for a dialog before retrying.', true);
  }, 120000);
  try {
    window.__adobe_cep__.evalScript(expr, result => {
      if (finished) return;
      clearTimeout(timer);
      unlock();
      if (!result || /^(Error:|EvalScript error|undefined)/i.test(result)) {
        say(result || 'Illustrator did not respond.', true);
        return;
      }
      done(result);
    });
  } catch (error) {
    clearTimeout(timer);
    unlock();
    say(String(error), true);
  }
}

function render() {
  const grid = $('grid'), q = $('q').value.trim().toLowerCase();
  grid.textContent = '';
  const results = entries.filter(a => (a[0] + ' ' + a[1] + ' ' + a[2].split(/[\\/]/).pop()).toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(results.length / 12));
  page = Math.min(pages - 1, Math.max(0, page));
  $('count').textContent = results.length + ' items · ' + (page + 1) + ' of ' + pages;
  document.querySelector('.pager').hidden = pages === 1;
  $('prev').disabled = !page;
  $('next').disabled = page + 1 === pages;
  if (!results.length) {
    const el = document.createElement('div');
    el.id = 'empty';
    el.textContent = entries.length ? 'No matches. Try a different name.' : 'Index a library in Studio, then click Refresh.';
    grid.appendChild(el);
  }
  for (const a of results.slice(page * 12, page * 12 + 12)) {
    const b = document.createElement('button'), im = document.createElement('img');
    b.title = a[1] + ' · ' + a[0] + ' · ' + a[2];
    b.setAttribute('aria-label', 'Apply ' + a[1] + ' (' + a[0] + ')');
    im.alt = '';
    im.onerror = () => {
      const fallback = document.createElement('span');
      fallback.className = 'tile';
      fallback.textContent = a[0];
      im.replaceWith(fallback);
    };
    const path = a[3].replace(/\\/g, '/');
    im.src = (path.startsWith('//') ? 'file:' : 'file:///') + encodeURI(path).replace(/#/g, '%23').replace(/\?/g, '%3F');
    b.append(im, document.createTextNode(a[1]));
    b.onclick = () => call('use', a.slice(0, 3).join('\t'), say);
    grid.appendChild(b);
  }
  grid.scrollTop = 0;
}

function load() {
  call('list', '', result => {
    const seen = new Set();
    entries = result.split('\n').slice(1).map(r => r.split('\t')).filter(a => {
      if (a.length !== 4 || a[0] === 'Symbols') return false;
      const key = a.slice(0, 3).join('\t');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    render();
    say('');
  });
}

function illustratorScript(cmd) {
  try {
    const location = window.__adobe_cep__.getSystemPath('extension');
    if (!location) throw Error('Cannot locate the DeSignForge panel.');
    call(cmd, location, say);
  } catch (error) { say(String(error), true); }
}
$('proofpress').onclick = () => illustratorScript('proofpress');
$('banner').onclick = () => illustratorScript('banner');
$('hardware').onclick = () => call('hardware', '', say);
$('refresh').onclick = load;
$('q').oninput = () => { page = 0; render(); };
$('prev').onclick = () => { page--; render(); };
$('next').onclick = () => { page++; render(); };
$('library').open = window.innerHeight >= 390;
load();

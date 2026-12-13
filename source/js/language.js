'use strict';
// Preference and save data are independent. Changing languages never reloads a level.
const LANGUAGE_KEY = 'eh4_paper_language';
function preferredLanguage() {
  try { return localStorage.getItem(LANGUAGE_KEY) === 'zh' ? 'zh' : 'en'; }
  catch { return 'en'; }
}
LANG = preferredLanguage();

function languageButton() {
  const en = LANG === 'en';
  return `<div class="language">
    <button type="button" class="language-toggle" data-act="language" aria-controls="language-options" aria-expanded="false" aria-label="${en ? 'Language, English' : '语言，中文 / Language'}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M2.5 12h19M4.6 6.4Q12 10 19.4 6.4M4.6 17.6Q12 14 19.4 17.6"/>
      </svg>
      ${en ? 'English' : '语言 / Language'}<i aria-hidden="true"></i>
    </button>
    <div id="language-options" hidden>
      <button type="button" data-lang="en" lang="en" aria-pressed="${en}">English</button>
      <button type="button" data-lang="zh" lang="zh-CN" aria-pressed="${!en}">简体中文</button>
    </div>
  </div>`;
}

function changeLanguage(lang) {
  if (lang === LANG || !['en','zh'].includes(lang)) return;
  LANG = lang;
  try { localStorage.setItem(LANGUAGE_KEY, LANG); } catch { /* Session only. */ }
  // Old floating callouts have already been formatted, so retire those on pause.
  if (G.S) G.S.texts.length = 0;
  document.getElementById('banner').textContent = '';
  applyStaticText();
  Render.refreshLanguage();
  UI.refreshLanguage();
}

function setLanguageList(open) {
  const list = document.getElementById('language-options');
  if (!list) return;
  list.hidden = !open;
  list.previousElementSibling.setAttribute('aria-expanded', String(open));
}
document.addEventListener('click', event => {
  const target = event.target.closest('.language button');
  if (target?.dataset.act === 'language') {
    SFX.init(); SFX.click();
    setLanguageList(target.getAttribute('aria-expanded') === 'false');
    return;
  }
  setLanguageList(false);
  if (!target?.dataset.lang) return;
  SFX.click();
  changeLanguage(target.dataset.lang);
  if (event.detail === 0) document.querySelector('.language-toggle')?.focus({preventScroll:true});
});
document.addEventListener('focusin', e => {
  if (!e.target.closest('.language')) setLanguageList(false);
});
document.addEventListener('keydown', e => {
  const wrap = e.target.closest?.('.language');
  if (!wrap || e.altKey || e.ctrlKey || e.metaKey) return;
  const toggle = wrap.querySelector('.language-toggle');
  const list = wrap.querySelector('#language-options');
  if (e.key === 'Enter' || e.key === ' ') {
    // Let buttons receive native activation, without also starting or resuming play.
    e.stopPropagation();
    if (e.repeat) e.preventDefault();
    return;
  }
  if (e.key === 'Escape' && !list.hidden) {
    setLanguageList(false);
    toggle.focus();
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    setLanguageList(true);
    const items = [...list.children], i = items.indexOf(e.target);
    items[i < 0 ? (e.key === 'ArrowDown' ? 0 : items.length-1)
      : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  } else return;
  e.stopPropagation();
  e.preventDefault();
}, true);

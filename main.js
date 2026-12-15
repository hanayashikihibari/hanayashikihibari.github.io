import {catalogURL, readCatalog} from './catalog.js';

const $ = id => document.getElementById(id);
const navLinks = [...$('navigation').querySelectorAll('a')];
const sections = navLinks.map(link => document.querySelector(link.hash));
const bar = $('topbar');
function refreshNav() {
  const top = window.scrollY;
  bar.classList.toggle('scrolled', top > 15);
  let current = 0;
  sections.forEach((section,i) => {
    if (section.getBoundingClientRect().top <= bar.offsetHeight + 72) current = i;
  });
  const bottom = document.documentElement.scrollHeight - window.innerHeight - top;
  if (bottom < 3) {
    const selected = sections.findIndex(section => '#' + section.id === location.hash);
    current = selected >= 1 && sections[selected].getBoundingClientRect().top >= bar.offsetHeight - 5 ? selected : sections.length-1;
  }
  navLinks.forEach((a,i) => {
    if (i === current) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
function setMenu(open) {
  bar.classList.toggle('open', open);
  $('menu').setAttribute('aria-expanded', String(open));
  $('menu').setAttribute('aria-label', open ? '收起导航' : '展开导航');
  $('menu').querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
}
$('menu').addEventListener('click', () => {
  const open = !bar.classList.contains('open');
  setMenu(open);
  if (open) navLinks[0].focus({preventScroll:true});
});
document.addEventListener('click', e => {
  if (bar.classList.contains('open') && !e.target.closest('#menu')) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && bar.classList.contains('open')) { setMenu(false); $('menu').focus(); }
});
bar.addEventListener('focusout', event => {
  if (event.relatedTarget && !bar.contains(event.relatedTarget)) setMenu(false);
});
window.addEventListener('scroll',refreshNav,{passive:true});
window.addEventListener('hashchange',refreshNav);
window.addEventListener('resize',() => {if(innerWidth > 760) setMenu(false); refreshNav()});
window.addEventListener('load',refreshNav);
refreshNav();

function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').title = dark ? '切换到浅色模式' : '切换到深色模式';
  $('theme').setAttribute('aria-label',$('theme').title);
  $('theme').querySelector('use').setAttribute('href',dark ? '#i-sun' : '#i-moon');
  document.querySelector('[name=theme-color]').setAttribute('content',dark ? '#2b202a' : '#fff6fa');
}
applyTheme(document.documentElement.dataset.theme === 'dark');
$('theme').addEventListener('click',() => {
  applyTheme(document.documentElement.dataset.theme !== 'dark');
  try {localStorage.setItem('hibari-theme',document.documentElement.dataset.theme)} catch {}
});

let noticeTimer;
function notify(message) {
  clearTimeout(noticeTimer);
  $('notice').textContent = message;
  $('notice').hidden = false;
  noticeTimer = setTimeout(() => $('notice').hidden = true, 2400);
}
let copyTimer;
$('copy-mail').addEventListener('click', async () => {
  const address = $('mail-address');
  const button = $('copy-mail');
  let done = false;
  try {
    await navigator.clipboard.writeText(address.textContent);
    done = true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try {done = document.execCommand('copy')} catch {}
    if (done) selection.removeAllRanges();
  }
  if (done) {
    clearTimeout(copyTimer);
    button.classList.add('done');
    copyTimer = setTimeout(() => button.classList.remove('done'), 2400);
  }
  notify(done ? '邮箱地址已复制' : '邮箱地址已选中，请手动复制');
});
const song = $('song'), music = $('music');
song.volume=.58;
function updatePlayback() {
  music.setAttribute('aria-pressed',String(!song.paused));
  music.title = song.paused ? '播放背景音乐《晴风》' : '暂停背景音乐《晴风》';
  music.setAttribute('aria-label', music.title);
}
song.addEventListener('play',updatePlayback);
song.addEventListener('pause',updatePlayback);
music.addEventListener('click',async () => {
  if (!song.paused) {song.pause(); return}
  try { await song.play() }
  catch {song.pause(); updatePlayback(); notify('音乐暂时无法播放，请稍后再试。')}
});
updatePlayback();

function el(tag, css, value) {
  const node = document.createElement(tag);
  if (css) node.className = css;
  if (value) node.textContent = value;
  return node;
}
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use = document.createElementNS(svg.namespaceURI,'use');
  svg.setAttribute('class','icon');
  svg.setAttribute('aria-hidden','true');
  use.setAttribute('href','#i-'+name);
  svg.append(use);
  return svg;
}
function empty(symbol,title,note) {
  const box = el('div','empty');
  box.append(icon(symbol),el('h3','',title),el('p','',note));
  return box;
}
function versionHeader(name,release) {
  const header = el('header');
  if (name) header.append(el('h3','',name));
  if (release) {
    const time = el('time','',release.date.replaceAll('-','.'));
    time.dateTime = release.date;
    header.append(el('span','version',release.version),time);
  }
  return header;
}
function files(release) {
  const links = el('div','links');
  for (const item of release.downloads) {
    const link = el('a');
    link.href = item.url;
    if (new URL(item.url).origin === location.origin) link.download = '';
    else {link.rel = 'noopener noreferrer'; link.target = '_blank'}
    link.append(icon('download'),item.label);
    links.append(link);
  }
  return links;
}
function changes(release) {
  const list = el('ul','changes');
  for (const text of release.changes) list.append(el('li','',text));
  return list;
}
function renderProject(project) {
  const box = el('article','project');
  const [latest,...past] = project.releases;
  box.append(versionHeader(project.name,latest));
  if (project.summary) box.append(el('p','',project.summary));
  if (latest?.downloads.length) box.append(files(latest));
  else box.append(el('p','',latest ? '此版本暂未提供下载。' : '首个版本准备中。'));
  if (past.length) {
    const history = el('details');
    history.append(el('summary','','历史版本（'+past.length+'）'));
    for (const release of past) {
      const row = el('div','historyRelease');
      row.append(versionHeader(null,release),changes(release));
      if (release.downloads.length) row.append(files(release));
      history.append(row);
    }
    box.append(history);
  }
  return box;
}
function renderRecord(release) {
  const row = el('article','record');
  row.append(versionHeader(release.name,release),changes(release));
  if (release.downloads.length) row.append(files(release));
  return row;
}
const projectsEl = $('project-list'), updatesEl = $('release-list');
async function refreshCatalog() {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(),12000);
  for (const container of [projectsEl,updatesEl]) {
    container.setAttribute('aria-busy','true');
    container.replaceChildren(el('p','status','正在读取…'));
  }
  try {
    const response = await fetch(catalogURL,{cache:'no-cache',signal:abort.signal});
    if (!response.ok) throw Error('HTTP '+response.status);
    const {projects,timeline} = readCatalog(await response.json(),document.baseURI);
    if (projects.length) projectsEl.replaceChildren(...projects.map(renderProject));
    else projectsEl.replaceChildren(empty('folder','项目还在准备中','第一个作品发布后，就可以在这里下载啦。'));
    if (timeline.length) updatesEl.replaceChildren(...timeline.map(renderRecord));
    else updatesEl.replaceChildren(empty('history','还没有更新记录','每个版本的新功能和修复都会记在这里。'));
  } catch {
    for (const container of [projectsEl,updatesEl]) {
      const retry = el('button','retry','重新加载');
      retry.addEventListener('click',refreshCatalog);
      const message = empty('history','暂时无法读取数据','请检查网络连接，或稍后再试。');
      message.append(retry);
      container.replaceChildren(message);
    }
  } finally {
    clearTimeout(timeout);
    for (const container of [projectsEl,updatesEl]) container.removeAttribute('aria-busy');
    refreshNav();
  }
}
// A directly shared section link can land before the fetched list has a height.
const entryHash = location.hash;
const intent = new AbortController();
let userMoved = false;
for (const type of ['wheel','touchstart','pointerdown','keydown']) {
  window.addEventListener(type, () => {userMoved = true}, {once:true, passive:true, signal:intent.signal});
}
refreshCatalog().then(async () => {
  if (document.readyState !== 'complete') await new Promise(done => window.addEventListener('load', done, {once:true}));
  intent.abort();
  if (userMoved || location.hash !== entryHash || !['#projects','#updates'].includes(entryHash)) return;
  $(entryHash.slice(1)).scrollIntoView({behavior:'instant'});
  refreshNav();
});

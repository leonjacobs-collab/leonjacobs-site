// English and Afrikaans. The story's text sits in the page in pairs (.en / .af); this file holds the words that scripts write.
const Lang = (() => {
  const root = document.documentElement, KEY = 'jacobs-lang', fns = [];
  const words = {
    snd1: ['Sound on', 'Klank aan'], snd0: ['Sound off', 'Klank af'], snd2: ['No sound here', 'Geen klank hier nie'], menu: ['Chapters', 'Hoofstukke'], close: ['Close', 'Maak toe'],
    load: ['Drawing the maps', 'Die kaarte word geteken'], cue: ['Scroll to begin', 'Rol af om te begin']
  };
  const map = { 'English Channel': 'Engelse Kanaal', 'North Sea': 'Noordsee', 'Dunkirk': 'Duinkerke', 'The Wielingen': 'Die Wielingen', 'Cape of Good Hope': 'Kaap die Goeie Hoop', 'Brazil': 'Brasilië', 'Table Bay': 'Tafelbaai', 'Beaufort West': 'Beaufort-Wes', 'The Great Karoo': 'Die Groot Karoo', 'Orange River': 'Oranjerivier' };
  let now = 'en'; try { now = localStorage.getItem(KEY) || (/^af/i.test(navigator.language) ? 'af' : 'en'); } catch { }
  if (now !== 'af') now = 'en';
  const af = () => now === 'af';
  function apply() {
    root.lang = root.dataset.lang = now;
    for (const i of document.querySelectorAll('img[data-altaf]')) { i.dataset.alten ??= i.alt; i.alt = af() ? i.dataset.altaf : i.dataset.alten; }
    const b = document.getElementById('lang'); b.lang = af() ? 'en' : 'af'; b.setAttribute('aria-label', af() ? 'Read in English' : 'Lees in Afrikaans'); b.querySelector('.w').textContent = af() ? 'English' : 'Afrikaans'; b.querySelector('.n').textContent = af() ? 'EN' : 'AF';
    fns.forEach(f => f());
  }
  document.getElementById('lang').onclick = () => { now = af() ? 'en' : 'af'; try { localStorage.setItem(KEY, now); } catch { } apply(); };
  apply();
  return { af, t: k => words[k][af() ? 1 : 0], place: n => af() && map[n] || n, on: f => fns.push(f) };
})();

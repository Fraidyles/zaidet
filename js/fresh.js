// Сайт обновили, а вкладка открыта с прошлой недели: страница замечает это сама и перечитывается, когда человек ничем не занят
import { version } from './net.js';
const TRY = 'zaidet-ver', AT = 'zaidet-y';
export function fresh({ calm }) {
  let was = document.querySelector('meta[name="ver"]')?.content || '', last = 0, busy = false;
  const look = async force => {
    if (document.hidden || busy || (!force && Date.now() - last < 6e4)) return; busy = true; last = Date.now();
    try { const v = await version(); if (!v) return; if (!was) { was = v; return; }
      if (v === was || !calm() || sessionStorage.getItem(TRY) === v) return; // та же версия, занят или уже пробовали и не помогло
      sessionStorage.setItem(TRY, v); sessionStorage.setItem(AT, JSON.stringify([location.hash, scrollY])); location.reload();
    } catch {} finally { busy = false; }
  };
  look(true); document.addEventListener('visibilitychange', () => look(true)); addEventListener('focus', () => look()); addEventListener('hashchange', () => look()); setInterval(look, 3e5);
}
// вернуть на то же место после такого обновления: страница дорастает до прежней высоты не сразу, поэтому пробуем пару секунд
export function back() {
  try { const [h, y] = JSON.parse(sessionStorage.getItem(AT)) || []; sessionStorage.removeItem(AT); if (h !== location.hash || !y) return; let n = 0;
    const t = setInterval(() => { if (h !== location.hash || ++n > 25) return clearInterval(t); if (document.documentElement.scrollHeight - innerHeight >= y) { scrollTo(0, y); clearInterval(t); } }, 100);
  } catch {}
}

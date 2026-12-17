// Rode via javascript_tool numa página de resultados de pessoas do LinkedIn (já renderizada).
// Acumula em localStorage.__all = { "<pagina>": [ {h,name,head,loc,cur}, ... ] } e devolve a contagem.
// Pausa humanizada: ~dobro do ritmo original (2,5 s). Média 5 s, desvio padrão 0,75 s (normal, Box-Muller),
// limitada a 2,5–7,5 s, e em ~1 de cada 8 páginas uma pausa extra de 6–12,5 s, como quem parou para ler.
const g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
let wait = Math.min(7500, Math.max(2500, 5000 + 750 * g()));
if (Math.random() < 0.125) wait += 6000 + Math.random() * 6500;
await new Promise(r => setTimeout(r, wait));
const ex = () => {
  const out = [];
  document.querySelectorAll('main [role=listitem]').forEach(li => {
    const t = li.innerText;
    if (!/•\s*\d/.test(t)) return; // só cards de pessoa (têm o grau de conexão)
    const a = li.querySelector('a[href*="/in/"]');
    if (!a) return;
    const L = t.split('\n').map(s => s.trim()).filter(Boolean);
    const i2 = L.findIndex((s, i) => i > 0 && /Brasil|Brazil|, [A-Z]/.test(s) && s.length < 80 && !/^Atual/.test(s));
    out.push({
      h: a.href.split('?')[0],
      name: L[0].replace(/\s*•.*/, ''),
      head: L.slice(1, i2).filter(s => !/^(•|\d+º|3º e \+)/.test(s)).join(' '),
      loc: i2 > 0 ? L[i2] : '',
      cur: (t.match(/Atual: (.*)/) || [])[1] || ''
    });
  });
  return out;
};
const p = +new URL(location.href).searchParams.get('page') || 1;
const s = JSON.parse(localStorage.getItem('__all') || '{}');
s[p] = ex();
localStorage.setItem('__all', JSON.stringify(s));
s[p].length;

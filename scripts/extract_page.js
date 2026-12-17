// Rode via javascript_tool em TODA página do LinkedIn que a varredura abrir (resultado de busca de pessoas ou perfil),
// depois que ela carregar. Devolve { lidos, novos, total, hoje, restam } numa busca, { texto, hoje, restam } num perfil,
// ou { parar } quando não pode seguir.
// - Segunda trava (a primeira é o scripts/limite.mjs, no disco): no máximo 50 páginas por dia neste navegador;
//   cada abertura de busca ou de perfil conta uma. Passou do limite, o script não lê nada (localStorage.__prospect_dia).
// - Para na hora se o LinkedIn pedir verificação ou login, ou avisar de limite de uso.
// - Busca: guarda cada pessoa uma vez, pelo link, em localStorage.__prospect = { "<link>": {n,h,c,l,u,pg,q} },
//   já no formato "all" do JSON da skill (q = a busca em que a pessoa apareceu primeiro).
// Pausa humanizada antes de ler: média 5 s, desvio padrão 0,75 s (normal, Box-Muller), limitada a 2,5–7,5 s,
// e em ~1 de cada 8 páginas uma pausa extra de 6–12,5 s, como quem parou para ler.
const LIMITE = 50;
const hoje = new Date().toLocaleDateString('sv');
const dia = JSON.parse(localStorage.getItem('__prospect_dia') || '{}');
const usadas = dia.data === hoje ? dia.paginas : 0;
const alerta =
  /checkpoint|authwall|^\/login|^\/uas\//.test(location.pathname) ||
  /verifica[çc][ãa]o de seguran[çc]a|security (check|verification)|limite de uso comercial|commercial use limit|reached the (monthly|weekly) limit/i
    .test(document.body.innerText.slice(0, 5000));
let resultado;
if (alerta) {
  resultado = { parar: 'O LinkedIn pediu verificação ou login, ou avisou de limite de uso. Pare a varredura por hoje.' };
} else if (usadas >= LIMITE) {
  resultado = { parar: `Limite de ${LIMITE} páginas por dia atingido. Continue amanhã.` };
} else {
  const g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  let wait = Math.min(7500, Math.max(2500, 5000 + 750 * g()));
  if (Math.random() < 0.125) wait += 6000 + Math.random() * 6500;
  await new Promise(r => setTimeout(r, wait));
  localStorage.setItem('__prospect_dia', JSON.stringify({ data: hoje, paginas: usadas + 1 }));
  const conta = { hoje: usadas + 1, restam: LIMITE - usadas - 1 };
  if (location.pathname.startsWith('/in/')) {
    resultado = { texto: (document.querySelector('main') || document.body).innerText.slice(0, 1800), ...conta };
  } else {
    const url = new URL(location.href);
    const pg = +url.searchParams.get('page') || 1;
    const q = url.searchParams.get('keywords') || '';
    const lidos = [];
    document.querySelectorAll('main [role=listitem]').forEach(li => {
      const t = li.innerText;
      if (!/•\s*\d/.test(t)) return; // só cards de pessoa (têm o grau de conexão)
      const a = li.querySelector('a[href*="/in/"]');
      if (!a) return;
      const L = t.split('\n').map(s => s.trim()).filter(Boolean);
      const i2 = L.findIndex((s, i) => i > 0 && /Brasil|Brazil|, [A-Z]/.test(s) && s.length < 80 && !/^Atual/.test(s));
      lidos.push({
        n: L[0].replace(/\s*•.*/, ''),
        h: L.slice(1, i2).filter(s => !/^(•|\d+º|3º e \+)/.test(s)).join(' '),
        c: (t.match(/Atual: (.*)/) || [])[1] || '',
        l: i2 > 0 ? L[i2] : '',
        u: a.href.split('?')[0],
        pg,
        q
      });
    });
    const s = JSON.parse(localStorage.getItem('__prospect') || '{}');
    let novos = 0;
    for (const p of lidos) if (!s[p.u]) { s[p.u] = p; novos++; }
    localStorage.setItem('__prospect', JSON.stringify(s));
    resultado = { lidos: lidos.length, novos, total: Object.keys(s).length, ...conta };
  }
}
resultado;

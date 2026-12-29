// Funções comuns das rotas da M8 Numerologia Fortuna.
const PAGINA = 'https://cougar-five.vercel.app/numerologia/';
const txt = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
function erro(msg) { const e = new Error(msg); e.cliente = true; return e; }
function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
}
function corpo(req) { const b = req.body; if (typeof b === 'string') { try { return JSON.parse(b); } catch (e) { return {}; } } return b || {}; }
// data do formulário: AAAA-MM-DD (input date) ou DD/MM/AAAA. Devolve DD/MM/AAAA ou ''.
function data(v) {
  const s = txt(v, 10); let d, m, a;
  let x = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (x) [a, m, d] = [x[1], x[2], x[3]];
  x = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); if (x) [d, m, a] = [x[1], x[2], x[3]];
  if (!a) return '';
  const dt = new Date(Date.UTC(+a, +m - 1, +d));
  if (dt.getUTCDate() !== +d || +a < 1900 || +a > 2026) return '';
  return d + '/' + m + '/' + a;
}
function nomeOk(n) { return n.split(' ').filter(w => /[A-Za-zÀ-ÿ]/.test(w)).length >= 2; }
async function planilha(dados) {
  const url = process.env.NUM_SCRIPT_URL;
  if (!url) throw new Error('sem NUM_SCRIPT_URL');
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ segredo: process.env.NUM_SEGREDO || '', ...dados }), redirect: 'follow' });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.ok) throw new Error('planilha: ' + (d.erro || r.status));
  return d;
}
module.exports = { PAGINA, txt, erro, cors, corpo, data, nomeOk, planilha };

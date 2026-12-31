// Checkout Cougar Parfum: cria o pagamento no Mercado Pago (Checkout Pro).
// Os preços vêm sempre do index.html (tabela do site); o navegador só manda Nº e quantidade.
// Chave: variável de ambiente MP_ACCESS_TOKEN na Vercel. Nunca colocar a chave neste arquivo.
const fs = require('fs');
const path = require('path');
const { cotar } = require('./_melhorenvio');

const SITE = 'https://cougarparfum.grupom8br.com.br';
const CARD = { designer: 118.7, nicho: 165.5 };
const KITS = [{ n: 5, pix: 699, label: 'Kit 5 Nicho + 1 Designer' }, { n: 3, pix: 429, label: 'Kit 3 Nicho + 1 Designer' }];
const MIX = { n: 5, mix: 1, label: 'Kit Misto: 5 perfumes + 1 Designer de brinde' };
const FRETE = 20, FRETE_GRATIS_QTD = 3;
const AVISO_URL = 'https://cougar-five.vercel.app/api/aviso';

const r2 = v => Math.round(v * 100) / 100;
const pad = n => String(n).padStart(2, '0');
const isPremium = p => p.price > 120;            // nicho ou Designer Premium (preço)
const isNicho = p => isPremium(p) && !p.prem;    // só nicho conta nos kits Nicho
const cardPrice = p => (isPremium(p) ? CARD.nicho : CARD.designer);

function catalogo(html) {
  const out = {};
  for (const l of html.split('\n')) {
    const m = l.match(/^\s*\{num:(\d+),\s*id:'(n\d+)'/);
    if (!m) continue;
    const num = k => { const x = l.match(new RegExp('[,{]' + k + ':([\\d.]+)')); return x ? +x[1] : 0; };
    const ins = l.match(/insp:'([^']*)'/) || l.match(/insp:"([^"]*)"/);
    out[m[2]] = { num: +m[1], id: m[2], insp: ins ? ins[1] : '', price: num('price'), prem: num('prem'), stock: num('stock'), sold: num('sold'), macer: num('macer') };
  }
  return out;
}

// Mesma regra de kit do site (kitCalc / cardTotal no index.html).
function calcular(cart, cat, modo) {
  const units = [];
  for (const id of Object.keys(cart)) for (let i = 0; i < cart[id]; i++) units.push(cat[id]);
  const full = units.reduce((s, p) => s + p.price, 0);
  const nicho = units.filter(isNicho).length;
  let best = { kit: null, pix: full, gift: null };
  for (const k of KITS) {
    if (nicho < k.n) continue;
    let used = 0, gift = null, rest = 0;
    units.slice().sort((a, b) => b.price - a.price).forEach(p => {
      if (isNicho(p) && used < k.n) { used++; return; }
      if (!isPremium(p) && !gift) { gift = p; return; }
      rest += p.price;
    });
    best = { kit: k, pix: k.pix + rest, gift };
    break;
  }
  if (units.length >= 5) {
    const des = units.filter(p => !isPremium(p));
    const g = units.length >= 6 && des.length ? des[0] : null;
    const m = { kit: MIX, pix: full - (g ? g.price : 0), gift: g };
    if (!best.kit || m.pix < best.pix) best = m;
  }
  let card = units.reduce((s, p) => s + cardPrice(p), 0);
  if (best.kit && best.gift) card -= cardPrice(best.gift);
  return { total: r2(modo === 'cartao' ? card : best.pix), kit: best.kit, gift: best.gift, n: units.length };
}

function erro(msg) { const e = new Error(msg); e.cliente = true; return e; }
const txt = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

function regiao(cep) { return /^88[01]\d{5}$/.test(cep); }

function montar(body, cat, freteME) {
  const modo = body.modo === 'cartao' ? 'cartao' : 'pix';
  const cart = {};
  const itens = body.itens && typeof body.itens === 'object' && !Array.isArray(body.itens) ? body.itens : {};
  for (const id of Object.keys(itens)) {
    const q = itens[id];
    const p = Object.prototype.hasOwnProperty.call(cat, id) ? cat[id] : null;
    if (!p || !Number.isInteger(q) || q < 1 || q > 50) throw erro('Tem um item inválido na sacola. Atualize a página e tente de novo.');
    if (p.sold || p.macer || p.stock < q) throw erro('O Nº ' + pad(p.num) + ' não tem essa quantidade à pronta entrega. Fale com a gente no WhatsApp.');
    cart[id] = q;
  }
  if (!Object.keys(cart).length) throw erro('Sua sacola está vazia.');
  const ret = body.retirada === true;
  const cep = ret ? '' : txt(body.cep, 9).replace(/\D/g, '');
  if (!ret && !/^\d{8}$/.test(cep)) throw erro('CEP inválido.');
  const local = ret || regiao(cep);
  if (!local && !freteME) throw erro('Escolha uma opção de frete e tente de novo.');
  const e = body.entrega || {};
  const end = { nome: txt(e.nome, 80), rua: txt(e.rua, 120), num: txt(e.num, 15), comp: txt(e.comp, 60), bairro: txt(e.bairro, 60), cid: txt(e.cid, 60), uf: txt(e.uf, 2), cpf: txt(e.cpf, 14).replace(/\D/g, ''), email: txt(e.email, 120) };
  if (ret && !end.nome) throw erro('Preencha seu nome.');
  if (!ret && (!end.nome || !end.rua || !end.num || !end.bairro || !end.cid)) throw erro('Preencha os dados de entrega.');
  if (!local && (end.cpf.length !== 11 || !/^\S+@\S+\.\S+$/.test(end.email))) throw erro('Para envio pelos Correios, preencha CPF e e-mail.');

  const c = calcular(cart, cat, modo);
  const frete = ret ? 0 : local ? (c.n >= FRETE_GRATIS_QTD ? 0 : FRETE) : freteME.valor;
  const lista = Object.keys(cart).map(id => cart[id] + 'x Nº ' + pad(cat[id].num)).join(', ');
  const ref = 'COUGAR-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const items = [{
    id: ref, title: txt('Cougar Parfum: ' + lista, 250), quantity: 1, currency_id: 'BRL', unit_price: c.total,
    description: txt((c.kit ? c.kit.label + '. ' : '') + (ret ? 'Retirada / entrega combinada: ' + end.nome : 'Entrega: ' + end.nome + ', ' + end.rua + ', ' + end.num + (end.comp ? ' ' + end.comp : '') + ', ' + end.bairro + ', ' + end.cid + ', CEP ' + cep), 250)
  }];
  if (frete) items.push({ id: 'frete', title: local ? 'Entrega por motoboy (Grande Florianópolis)' : txt('Frete ' + freteME.nome + (freteME.prazo ? ' (até ' + freteME.prazo + ' dias úteis)' : ''), 250), quantity: 1, currency_id: 'BRL', unit_price: frete });
  const fora = modo === 'pix' ? ['credit_card', 'debit_card', 'prepaid_card', 'ticket', 'atm'] : ['bank_transfer', 'ticket', 'atm'];
  return {
    ref, total: r2(c.total + frete),
    pref: {
      items, external_reference: ref, statement_descriptor: 'COUGARPARFUM',
      notification_url: AVISO_URL,
      payer: end.email ? { name: end.nome, email: end.email } : { name: end.nome },
      payment_methods: { excluded_payment_types: fora.map(id => ({ id })), installments: modo === 'cartao' ? 3 : 1 },
      back_urls: { success: SITE + '/?pagamento=ok', pending: SITE + '/?pagamento=pendente', failure: SITE + '/?pagamento=falhou' },
      auto_return: 'approved',
      metadata: { itens: JSON.stringify(cart), nomes: txt(Object.keys(cart).map(id => 'Nº ' + pad(cat[id].num) + ' ' + cat[id].insp).join('; '), 400), total_frete: frete, pedido: lista, kit: c.kit ? c.kit.label : '', modo, cep, frete: ret ? 'retirada' : local ? 'motoboy' : freteME.nome, frete_id: local ? '' : freteME.id, ...end }
    }
  };
}

module.exports = async (req, res) => {
  const _o = String(req.headers.origin || ''); res.setHeader('Access-Control-Allow-Origin', /^https:\/\/(www\.)?cougarparfum\.grupom8br\.com\.br$|^https:\/\/grupom8br-glitch\.github\.io$/.test(_o) ? _o : SITE);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return res.status(503).json({ erro: 'Pagamento indisponível agora. Envie o pedido pelo WhatsApp.' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const cat = catalogo(fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8'));
    const cep = String(body.cep || '').replace(/\D/g, '');
    let freteME = null;
    if (body.retirada !== true && /^\d{8}$/.test(cep) && !regiao(cep)) {
      const itens = body.itens && typeof body.itens === 'object' ? body.itens : {};
      const n = Object.keys(itens).reduce((s, k) => s + (Number.isInteger(itens[k]) ? itens[k] : 0), 0);
      if (n < 1 || n > 30) throw erro('Sua sacola está vazia.');
      let lista;
      try { lista = await cotar(cep, n); } catch (e) { throw erro('Não consegui calcular o frete agora. Envie o pedido pelo WhatsApp.'); }
      freteME = lista.find(o => o.id === String((body.frete || {}).id)) || null;
      if (!freteME) throw erro('O valor do frete mudou. Calcule o frete de novo e tente outra vez.');
    }
    const { ref, total, pref } = montar(body, cat, freteME);
    const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'X-Idempotency-Key': ref },
      body: JSON.stringify(pref)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.init_point) { console.error('mercadopago', r.status, d.message || ''); throw new Error('mp'); }
    return res.status(200).json({ url: d.init_point, ref, total });
  } catch (e) {
    if (e.cliente || e instanceof SyntaxError) return res.status(400).json({ erro: e.cliente ? e.message : 'Pedido inválido.' });
    return res.status(502).json({ erro: 'Não consegui abrir o pagamento agora. Envie o pedido pelo WhatsApp.' });
  }
};
module.exports._teste = { catalogo, calcular, montar };
module.exports.catalogo = catalogo;

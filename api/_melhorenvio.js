// Cotação de frete pelo Melhor Envio. Token: variável de ambiente MELHOR_ENVIO_TOKEN na Vercel (permissão shipping-calculate).
// Arquivo começando com _ não vira rota na Vercel.
const ORIGEM = '88101270';              // São José/SC, de onde os pacotes saem
const CAIXA = { width: 11, height: 6, length: 16, weight: 0.3 }; // cada perfume embalado (~270 g + folga)

async function cotar(cep, n) {
  const token = process.env.MELHOR_ENVIO_TOKEN;
  if (!token) { const e = new Error('sem token'); e.semToken = true; throw e; }
  const ua = 'Cougar Parfum' + (process.env.ME_CONTATO ? ' (' + process.env.ME_CONTATO + ')' : '');
  const r = await fetch('https://melhorenvio.com.br/api/v2/me/shipment/calculate', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': ua },
    body: JSON.stringify({ from: { postal_code: ORIGEM }, to: { postal_code: cep },
      products: [{ id: 'perfume', ...CAIXA, insurance_value: 0, quantity: n }],
      options: { receipt: false, own_hand: false } })
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(d)) { console.error('melhorenvio', r.status, JSON.stringify(d).slice(0, 200)); throw new Error('cotação'); }
  // Só Correios (decisão do Marcelo em 27/12/2026: PAC e SEDEX, nada de transportadora desconhecida).
  return d.filter(s => !s.error && s.price && s.company && /correios/i.test(s.company.name))
    .map(s => ({ id: String(s.id), nome: (s.company && s.company.name && s.name.indexOf(s.company.name) !== 0 ? s.company.name + ' ' : '') + s.name,
      valor: Math.round(parseFloat(s.custom_price || s.price) * 100) / 100, prazo: +(s.custom_delivery_time || s.delivery_time) || null }))
    .sort((a, b) => a.valor - b.valor);
}
// No máximo 2 opções: a mais barata e a mais rápida (se for outra).
function escolher(lista) {
  if (!lista.length) return [];
  const barata = lista[0];
  const rapida = lista.slice().sort((a, b) => (a.prazo || 99) - (b.prazo || 99) || a.valor - b.valor)[0];
  return rapida.id === barata.id ? [barata] : [barata, rapida];
}
module.exports = { cotar, escolher };

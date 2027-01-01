// M8 Numerologia Fortuna: cria o pagamento no Mercado Pago (Checkout Pro). Preço definido aqui, nunca no navegador.
// Chave: NUM_MP_TOKEN (se existir) ou MP_ACCESS_TOKEN, nas variáveis da Vercel. Nunca neste arquivo.
const { PAGINA, txt, erro, cors, corpo, data, nomeOk, planilha } = require('./_num/comum');
const BUMP = 27;
// preço da virada até 04/01/2027 23h59 de Brasília; depois R$ 150 (a página mostra pela mesma regra)
const precoAgora = () => Date.now() < Date.parse('2027-01-05T00:00:00-03:00') ? 49.85 : 150;
const AVISO = 'https://cougar-five.vercel.app/api/num-aviso';
module.exports = async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  const token = process.env.NUM_MP_TOKEN || process.env.MP_ACCESS_TOKEN;
  if (!token) return res.status(503).json({ erro: 'Pagamento indisponível agora. Tente de novo em alguns minutos.' });
  try {
    const PRECO = precoAgora();
    const b = corpo(req);
    const nome = txt(b.nome, 100), nasc = data(b.nasc), email = txt(b.email, 120).toLowerCase(), zap = txt(b.zap, 20).replace(/\D/g, '');
    if (!nomeOk(nome)) throw erro('Digite seu nome completo de registro.');
    if (!nasc) throw erro('Confira a sua data de nascimento.');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw erro('Digite um e-mail válido: é nele que o mapa chega.');
    const nuso = txt(b.nuso, 80);
    const casal = b.casal === true;
    const pnome = casal ? txt(b.pnome, 100) : '', pnasc = casal ? data(b.pnasc) : '', pnuso = casal ? txt(b.pnuso, 80) : '';
    if (casal && (!nomeOk(pnome) || !pnasc)) throw erro('Para o Mapa do Casal, preencha o nome completo e a data de nascimento da outra pessoa.');
    // só cobra se a entrega estiver funcionando: a planilha (que envia o PDF) precisa responder
    try { await planilha({ acao: 'existe', ref: 'teste-entrega' }); }
    catch (e) { console.error('num-pagar entrega', e.message); return res.status(503).json({ erro: 'As vendas abrem em instantes. Tente de novo daqui a pouco.' }); }
    const ref = 'M8NUM-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const items = [{ id: 'mapa2027', title: 'Mapa Pessoal + Ano 2027 · M8 Numerologia Fortuna', description: 'PDF enviado por e-mail', quantity: 1, currency_id: 'BRL', unit_price: PRECO, category_id: 'services' }];
    if (casal) items.push({ id: 'casal', title: 'Mapa do Casal · M8 Numerologia Fortuna', quantity: 1, currency_id: 'BRL', unit_price: BUMP, category_id: 'services' });
    const pref = {
      items, external_reference: ref, statement_descriptor: 'M8NUMEROLOGIA', notification_url: AVISO,
      payer: { name: nome, email },
      payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }], installments: 3 },
      back_urls: { success: PAGINA + '?pagamento=ok', pending: PAGINA + '?pagamento=pendente', failure: PAGINA + '?pagamento=falhou' },
      auto_return: 'approved',
      metadata: { produto: 'numerologia', nome, nasc, email, zap, casal: casal ? 'sim' : 'nao', pnome, pnasc, nuso, pnuso }
    };
    const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'X-Idempotency-Key': ref }, body: JSON.stringify(pref)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.init_point) { console.error('num-pagar mp', r.status, d.message || ''); throw new Error('mp'); }
    return res.status(200).json({ url: d.init_point, ref, total: +(PRECO + (casal ? BUMP : 0)).toFixed(2) });
  } catch (e) {
    if (e.cliente) return res.status(400).json({ erro: e.message });
    return res.status(502).json({ erro: 'Não consegui abrir o pagamento agora. Tente de novo em alguns minutos.' });
  }
};

// Diagnóstico temporário (protegido por chave; não devolve dados pessoais).
const { montarHTML, gerarPDF } = require('./_num/mapa');
module.exports = async (req, res) => {
  const h = require('crypto').createHash('sha256').update(String(req.headers['x-chave'] || '')).digest('hex');
  if (h !== 'd83ecccb8164b0ca43e8d4077995543bbf52a462871651c5a9023237a29fa93b') return res.status(404).end();
  const o = {};
  try {
    const r = await fetch('https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&limit=10', { headers: { Authorization: 'Bearer ' + (process.env.NUM_MP_TOKEN || process.env.MP_ACCESS_TOKEN) } });
    const d = await r.json();
    o.pag = (d.results || []).filter(p => String(p.external_reference || '').startsWith('M8NUM-')).map(p => ({ id: p.id, st: p.status, ref: p.external_reference, v: p.transaction_amount, em: p.date_approved, prod: (p.metadata || {}).produto, url: p.notification_url }));
  } catch (e) { o.mp = e.message; }
  const t = Date.now();
  try { const m = montarHTML({ nome: 'Maria Teste Lima', nasc: '01/01/1970' }); o.pdf = (await gerarPDF(m.html)).length; } catch (e) { o.erroPdf = String(e.message).slice(0, 600); }
  o.ms = Date.now() - t;
  res.status(200).json(o);
};

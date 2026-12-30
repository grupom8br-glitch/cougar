// M8 Numerologia Fortuna: aviso do Mercado Pago. Confere o pagamento na API do MP, gera o PDF do mapa
// e manda para a planilha (Apps Script em NUM_SCRIPT_URL), que grava a venda e envia o PDF ao cliente por e-mail.
// A planilha responde se a venda é nova, para não enviar duas vezes.
const { montarHTML, gerarPDF } = require('./_num/mapa');
const { planilha, cors } = require('./_num/comum');
module.exports = async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const q = req.query || {};
  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const tipo = q.type || q.topic || b.type || b.topic || '';
  const id = String(q['data.id'] || (b.data && b.data.id) || (tipo === 'payment' ? q.id : '') || '').replace(/\D/g, '');
  if (tipo !== 'payment' || !id) return res.status(200).json({ ok: true, ignorado: true });
  const token = process.env.NUM_MP_TOKEN || process.env.MP_ACCESS_TOKEN;
  try {
    const pr = await fetch('https://api.mercadopago.com/v1/payments/' + id, { headers: { Authorization: 'Bearer ' + token } });
    const p = await pr.json().catch(() => ({}));
    if (!pr.ok) return res.status(502).json({ erro: 'pagamento não encontrado' });
    if (p.status !== 'approved') return res.status(200).json({ ok: true, status: p.status });
    const md = p.metadata || {};
    if (md.produto !== 'numerologia' || !String(p.external_reference || '').startsWith('M8NUM-')) return res.status(200).json({ ok: true, ignorado: 'outro produto' });
    const venda = {
      acao: 'venda', ref: p.external_reference, pagamento_id: id, valor: p.transaction_amount,
      modo: p.payment_type_id === 'bank_transfer' ? 'PIX' : 'Cartão ' + (p.installments || 1) + 'x', aprovado_em: p.date_approved,
      nome: md.nome || '', nasc: md.nasc || '', email: md.email || (p.payer && p.payer.email) || '', zap: md.zap || '',
      casal: md.casal === 'sim', pnome: md.pnome || '', pnasc: md.pnasc || '', nuso: md.nuso || '', pnuso: md.pnuso || ''
    };
    const ja = await planilha({ acao: 'existe', ref: venda.ref });
    if (ja.existe) return res.status(200).json({ ok: true, ja: true });
    const r = montarHTML({ nome: venda.nome, nasc: venda.nasc, casal: venda.casal, pnome: venda.pnome, pnasc: venda.pnasc, nuso: venda.nuso, pnuso: venda.pnuso });
    venda.destino = r.calc.des.reduzido; venda.ano = r.calc.ap; venda.paginas = r.paginas;
    venda.pdf = (await gerarPDF(r.html)).toString('base64');
    venda.arquivo = 'Mapa M8 Numerologia Fortuna - ' + venda.nome.replace(/[^\wÀ-ÿ ]/g, '').trim() + '.pdf';
    const d = await planilha(venda);
    return res.status(200).json({ ok: true, novo: !!d.novo });
  } catch (e) {
    console.error('num-aviso', e && e.message);
    return res.status(500).json({ erro: 'falha' }); // o Mercado Pago tenta de novo depois
  }
};

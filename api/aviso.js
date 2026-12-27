// Aviso de pagamento do Mercado Pago (webhook). O Mercado Pago chama esta rota a cada mudança de pagamento.
// 1. Confere o pagamento direto na API do Mercado Pago (aviso falso não passa).
// 2. Se aprovado, manda o pedido para a planilha de vendas (Apps Script em PEDIDOS_URL, com PEDIDOS_SEGREDO),
//    que grava a linha e manda e-mail. A planilha responde se o pedido é novo, para não contar duas vezes.
// 3. Se for novo e existir GITHUB_TOKEN, baixa o estoque no index.html (e esconde o perfume que zerar).
const SITE_REPO = 'grupom8br-glitch/cougar';

async function json(r) { return r.json().catch(() => ({})); }

async function baixarEstoque(itens) {
  const gh = process.env.GITHUB_TOKEN;
  if (!gh || !itens || !Object.keys(itens).length) return 'sem baixa automática';
  const api = 'https://api.github.com/repos/' + SITE_REPO + '/contents/index.html';
  const h = { Authorization: 'Bearer ' + gh, Accept: 'application/vnd.github+json', 'User-Agent': 'cougar-site' };
  for (let tent = 0; tent < 3; tent++) {
    const f = await json(await fetch(api, { headers: h }));
    if (!f.content) return 'erro ao ler o site';
    let html = Buffer.from(f.content, 'base64').toString('utf8');
    const feitos = [];
    for (const id of Object.keys(itens)) {
      const q = parseInt(itens[id], 10) || 0;
      html = html.replace(new RegExp("(\\{num:(\\d+),\\s*id:'" + id + "'[^}]*?stock:)(\\d+)([^}]*\\})"), (all, a, num, st, b) => {
        const novo = Math.max(0, +st - q);
        let fim = b;
        if (novo === 0 && !/sold:1/.test(b)) fim = b.replace(/\}$/, ',sold:1}');
        feitos.push('Nº ' + num + ': ' + st + ' → ' + novo);
        return a + novo + fim;
      });
    }
    if (!feitos.length) return 'nenhum item encontrado';
    const put = await fetch(api, { method: 'PUT', headers: h, body: JSON.stringify({
      message: 'Venda pelo site: estoque ' + feitos.join(', '), content: Buffer.from(html, 'utf8').toString('base64'), sha: f.sha }) });
    if (put.ok) return feitos.join(', ');
    if (put.status !== 409) return 'erro ao gravar o estoque (' + put.status + ')';
  }
  return 'conflito ao gravar o estoque';
}

module.exports = async (req, res) => {
  const q = req.query || {};
  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const tipo = q.type || q.topic || b.type || b.topic || '';
  const id = String(q['data.id'] || (b.data && b.data.id) || (tipo === 'payment' ? q.id : '') || '').replace(/\D/g, '');
  if (tipo !== 'payment' || !id) return res.status(200).json({ ok: true, ignorado: true });
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return res.status(500).json({ erro: 'sem token' });
  try {
    const pr = await fetch('https://api.mercadopago.com/v1/payments/' + id, { headers: { Authorization: 'Bearer ' + token } });
    const p = await json(pr);
    if (!pr.ok) return res.status(502).json({ erro: 'pagamento não encontrado' });
    if (p.status !== 'approved') return res.status(200).json({ ok: true, status: p.status });
    const md = p.metadata || {};
    let itens = {};
    try { itens = JSON.parse(md.itens || '{}'); } catch (e) {}
    const pedido = {
      segredo: process.env.PEDIDOS_SEGREDO || '', ref: p.external_reference || ('MP-' + id), pagamento_id: id,
      valor: p.transaction_amount, modo: p.payment_type_id === 'bank_transfer' ? 'PIX' : 'Cartão ' + (p.installments || 1) + 'x',
      aprovado_em: p.date_approved, nomes: md.nomes || md.pedido || '', pedido: md.pedido || '', kit: md.kit || '',
      frete: md.frete || '', valor_frete: md.total_frete || 0, nome: md.nome || '', cpf: md.cpf || '', email: md.email || (p.payer && p.payer.email) || '',
      endereco: [md.rua, md.num, md.comp, md.bairro, md.cid].filter(Boolean).join(', '), cep: md.cep || ''
    };
    let novo = true, planilha = 'sem planilha';
    if (process.env.PEDIDOS_URL) {
      const r = await fetch(process.env.PEDIDOS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pedido), redirect: 'follow' });
      const d = await json(r);
      if (!r.ok || !d.ok) return res.status(502).json({ erro: 'planilha não respondeu' }); // o Mercado Pago tenta de novo depois
      novo = !!d.novo; planilha = novo ? 'gravado' : 'já estava gravado';
    }
    const estoque = novo ? await baixarEstoque(itens) : 'já baixado antes';
    return res.status(200).json({ ok: true, planilha, estoque });
  } catch (e) {
    console.error('aviso', e && e.message);
    return res.status(500).json({ erro: 'falha' });
  }
};

// M8 Numerologia Fortuna: guarda o contato de quem fez o cálculo grátis (planilha via Apps Script).
const { txt, cors, corpo, data, nomeOk, planilha } = require('./_num/comum');
const { calcular } = require('./_num/mapa');
module.exports = async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  const b = corpo(req);
  const nome = txt(b.nome, 100), nasc = data(b.nasc), email = txt(b.email, 120).toLowerCase(), zap = txt(b.zap, 20).replace(/\D/g, '');
  if (!nomeOk(nome) || !nasc || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ erro: 'dados inválidos' });
  try {
    const c = calcular(nome, nasc);
    await planilha({ acao: 'lead', nome, nasc, email, zap, destino: c.des.reduzido, ano: c.ap, origem: txt(b.origem, 80) });
    return res.status(200).json({ ok: true });
  } catch (e) { console.error('num-lead', e.message); return res.status(200).json({ ok: false }); }
};

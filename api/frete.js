// Endpoint de frete: POST {cep, n} → {opcoes:[{id,nome,valor,prazo}]}
const { cotar, escolher } = require('./_melhorenvio');
const SITE = 'https://cougarparfum.grupom8br.com.br';
module.exports = async (req, res) => {
  const _o = String(req.headers.origin || ''); res.setHeader('Access-Control-Allow-Origin', /^https:\/\/(www\.)?cougarparfum\.grupom8br\.com\.br$|^https:\/\/grupom8br-glitch\.github\.io$/.test(_o) ? _o : SITE);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const cep = String(b.cep || '').replace(/\D/g, ''), n = +b.n;
    if (!/^\d{8}$/.test(cep) || !Number.isInteger(n) || n < 1 || n > 30) return res.status(400).json({ erro: 'CEP ou quantidade inválidos.' });
    return res.status(200).json({ opcoes: escolher(await cotar(cep, n)) });
  } catch (e) {
    return res.status(e.semToken ? 503 : 502).json({ erro: 'Cotação indisponível agora.' });
  }
};

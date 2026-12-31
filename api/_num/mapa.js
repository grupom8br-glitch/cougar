// M8 Numerologia Fortuna: calcula o mapa (escola brasileira, Cheiro adaptada) e monta o HTML A4 do PDF.
// Os textos são fixos (textos.json, aprovados pelo Marcelo). Mesmas regras da calculadora.py da skill.
const T = require('./textos.json');
const CSS = require('./estilo.js') + require('./tema.js');
const guia = require('./guia.js');

// ---------------------------------------------------------------- cálculo
const CHEIRO = {};
[['AIJQY', 1], ['BKR', 2], ['CGLS', 3], ['DMT', 4], ['EHNX', 5], ['UVW', 6], ['OZ', 7], ['FP', 8]].forEach(([l, v]) => [...l].forEach(c => { CHEIRO[c] = v; }));
const BR = { ...CHEIRO, X: 6 };
const ACENTO = { '\u0301': ['+', 2], '\u0303': ['+', 3], '\u0302': ['+', 7], '\u0300': ['*', 2], '\u0308': ['*', 2] };
const VOGAIS = new Set([...'AEIOUY']);

function reduzir(n, mestres = true) {
  const trilha = [n];
  while (n > 9 && !(mestres && (n === 11 || n === 22))) { n = String(n).split('').reduce((a, b) => a + +b, 0); trilha.push(n); }
  return { reduzido: n, trilha };
}
const raiz = n => reduzir(n, false).reduzido;

function letras(nome) {
  const out = [];
  let acento = false, novo = true;
  for (const ch of nome.normalize('NFC').toUpperCase()) {
    if (/\s/.test(ch)) { novo = true; continue; }
    if (ch === 'Ç') { out.push({ ch, novo, v: 6, vogal: false }); novo = false; continue; }
    const d = ch.normalize('NFD'), base = d[0];
    if (!(base in BR)) continue;
    let v = BR[base];
    for (const m of d.slice(1)) if (ACENTO[m]) { acento = true; const [op, k] = ACENTO[m]; v = op === '+' ? v + k : v * k; }
    out.push({ ch, novo, v, vogal: VOGAIS.has(base) }); novo = false;
  }
  return { out, acento };
}

function calcular(nome, nasc, ano = 2027) {
  const [d, m, a] = nasc.split('/').map(Number);
  const { out, acento } = letras(nome);
  const soma = f => out.filter(f).reduce((s, l) => s + l.v, 0);
  const campo = f => { const b = soma(f); return { bruto: b, ...reduzir(b) }; };
  // impressão reduz sempre até 1-9 (compêndio da escola)
  const ib = soma(l => !l.vogal), imp = { bruto: ib, ...reduzir(ib, false) };
  const mot = campo(l => l.vogal), exp = campo(() => true);
  const dig = String(d).padStart(2, '0') + String(m).padStart(2, '0') + String(a);
  const db = dig.split('').reduce((s, c) => s + +c, 0);
  const des = { bruto: db, ...reduzir(db) };
  const mb = exp.reduzido + des.reduzido;
  const mis = { bruto: mb, ...reduzir(mb) };
  const ad = String(d).padStart(2, '0') + String(m).padStart(2, '0') + String(ano);
  const ab = ad.split('').reduce((s, c) => s + +c, 0);
  const ap = raiz(ab);
  const meses = Array.from({ length: 12 }, (_, i) => raiz(ap + i + 1));
  return { letras: out, mot, imp, exp, des, mis, ap, apBruto: ab, apDig: ad, meses, acento, d, m, a, ano };
}

// Dias de poder: dia pessoal (mês pessoal + dia, reduzido) igual à raiz da Missão; dia útil mais perto do meio do mês.
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function diasDePoder(c) {
  const alvo = raiz(c.mis.reduzido), out = [], fer = guia.feriados(c.ano);
  for (let mes = 1; mes <= 12; mes++) {
    const ult = new Date(Date.UTC(c.ano, mes, 0)).getUTCDate();
    let melhor = null;
    for (let dia = 1; dia <= ult; dia++) {
      const w = new Date(Date.UTC(c.ano, mes - 1, dia)).getUTCDay();
      if (w === 0 || w === 6 || fer.has(dia + '/' + mes) || raiz(c.meses[mes - 1] + dia) !== alvo) continue;
      if (!melhor || Math.abs(dia - 15) < Math.abs(melhor.dia - 15)) melhor = { dia, w };
    }
    if (!melhor) for (let dia = 1; dia <= ult; dia++) if (raiz(c.meses[mes - 1] + dia) === alvo) { melhor = { dia, w: new Date(Date.UTC(c.ano, mes - 1, dia)).getUTCDay() }; break; }
    out.push(String(melhor.dia).padStart(2, '0') + '/' + String(mes).padStart(2, '0') + ' · ' + SEMANA[melhor.w]);
  }
  return out;
}

// ---------------------------------------------------------------- texto
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MIN = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'di', 'du']);
function nomeBonito(n) {
  return n.trim().replace(/\s+/g, ' ').toLowerCase().split(' ')
    .map((w, i) => (i && MIN.has(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
const tr = c => c.trilha.join(' › ');
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const FAMILIAS = [[1, 5, 7], [2, 4, 8], [3, 6, 9]];
const familia = n => FAMILIAS.find(f => f.includes(raiz(n)));
const mestre = n => (n === 11 || n === 22) ? ' · número mestre' : '';
const fmtData = c => String(c.d).padStart(2, '0') + '/' + String(c.m).padStart(2, '0') + '/' + c.a;
const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];

const valorTexto = s => [...String(s).toUpperCase()].reduce((t, ch) => t + (/\d/.test(ch) ? +ch : ch === 'Ç' ? 6 : (BR[ch] || 0)), 0);

function montarHTML(dados) {
  const nomeReg = nomeBonito(dados.nome);
  const pn = nomeReg.split(' ')[0];
  const c = calcular(dados.nome, dados.nasc);
  const sub = s => esc(s).replace(/\{nome\}/g, esc(pn)).replace(/&lt;b&gt;/g, '<b>').replace(/&lt;\/b&gt;/g, '</b>');
  const hoje = new Date(Date.now() - 3 * 3600e3);
  const emitido = hoje.getUTCDate() + ' de ' + MESES[hoje.getUTCMonth()].toLowerCase() + ' de ' + hoje.getUTCFullYear();
  const P = [];
  let n = 0;
  const sum = [];
  const nomeUso = nomeBonito(dados.nuso || '');
  const temUso = nomeUso && /[A-Za-zÀ-ÿ]/.test(nomeUso) && nomeUso.toLowerCase() !== nomeReg.toLowerCase();
  const G = guia({ c, T, esc, raiz, valorTexto, lista, tr, uso: temUso ? { nome: nomeUso, calc: calcular(nomeUso, dados.nasc) } : null });
  const gp = (titulo, html, cls = '') => page(html, 'g ' + cls, false, titulo);
  const parte = t => sum.push([t]);
  const page = (body, cls = '', semRodape, titulo) => { n++; if (titulo) sum.push([titulo, n]); P.push(`<section class="pg ${cls}">${body}${semRodape ? '' : `<div class="foot"><span>M8 Numerologia Fortuna · ${esc(nomeReg)}</span><span>${n}</span></div>`}</section>`); };
  const D = T.DESTINO[c.des.reduzido], MO = T.MOTIVACAO[c.mot.reduzido], IM = T.IMPRESSAO[c.imp.reduzido],
    EX = T.EXPRESSAO[c.exp.reduzido], MI = T.MISSAO[c.mis.reduzido], AN = T.ANO[c.ap];

  // capa
  page(`<div class="cv"><div class="cv-top">ACADEMIA GRUPO M8</div><div class="cv-brand">M8 Numerologia Fortuna</div>
<div class="cv-num">${c.des.reduzido}</div><div class="cv-type">Mapa Pessoal + Ano ${c.ano}</div>
<div class="cv-name">${esc(nomeReg)}</div><div class="cv-date">Emitido em ${emitido}</div></div>`, 'cover', true);
  // carta
  page(`<div class="eyebrow">Uma carta para você</div><h1>${esc(pn)},</h1><div class="letter">
<p>O que você tem nas mãos foi calculado só para você. Cada número destas páginas saiu do seu nome de registro, letra por letra, e da sua data de nascimento, dígito por dígito. A conta de cada um está à mostra, para você conferir.</p>
<p>A numerologia não diz o que vai acontecer. Ela funciona como um espelho: mostra tendências, talentos e pontos de atenção, para que você decida com mais consciência. Use este mapa assim, como uma conversa franca sobre quem você é e sobre o ano que começa.</p>
<p>Antes de chegar ao seu ${c.ano}, vale entender a base: o seu número de Destino ${c.des.reduzido}, que já apareceu no seu resultado gratuito, e os outros quatro números que completam o seu retrato.</p>
<p>Leia com calma. Volte a ele no começo de cada mês.</p></div>
<div class="sign">Equipe M8 Numerologia Fortuna<small>M8 Numerologia Fortuna · Academia Grupo M8</small></div>`);
  page('%%SUMARIO%%', 'g');
  // método
  page(`<div class="eyebrow">Como este mapa foi feito</div><h2>Método, regras e transparência</h2>
<div class="cols2"><div><h3>Escola usada</h3><p>Escola brasileira de numerologia, com a tabela de Cheiro adaptada (valores de 1 a 8, X = 6, Ç = 6). Todos os números deste mapa foram calculados só dentro dela, sem misturar sistemas.</p>
<h3>Nome</h3><p>Nome completo de registro, como foi informado no pedido: <b>${esc(nomeReg)}</b>.</p></div>
<div><h3>Convenções</h3><ul class="dots"><li>Y conta como vogal.</li><li>Acentos somam valor (agudo +2, til +3, circunflexo +7). ${c.acento ? 'Seu nome tem acento, e ele entrou na conta.' : 'Seu nome não tem acentos.'}</li><li>Destino = soma de todos os dígitos da data de nascimento.</li><li>Números mestres 11 e 22 são mantidos; o 33 é reduzido.</li><li>Impressão, ano, mês e dia pessoal reduzem sempre até um algarismo; o ano vira em 1º de janeiro.</li></ul></div></div>
<div class="note">Numerologia é uma ferramenta de autoconhecimento e reflexão, ligada a uma tradição simbólica. Ela não é ciência, não garante resultado e não substitui orientação médica, psicológica, jurídica ou financeira. A linguagem deste mapa é sempre a de tendência: “nesta tradição, o número indica…”.</div>`);
  // resumo
  parte('Quem é você');
  const cards = [['Destino', c.des.reduzido, 'data de nascimento', tr(c.des), 'O caminho que você veio percorrer'],
    ['Motivação', c.mot.reduzido, 'vogais do nome', tr(c.mot), 'O que move você por dentro'],
    ['Impressão', c.imp.reduzido, 'consoantes do nome', tr(c.imp), 'Como os outros veem você'],
    ['Expressão', c.exp.reduzido, 'todas as letras', tr(c.exp), 'Seu talento e seu jeito de agir'],
    ['Missão', c.mis.reduzido, 'expressão + destino', `${c.exp.reduzido} + ${c.des.reduzido} = ${tr(c.mis)}`, 'O que você constrói com tudo isso']];
  const todos = [c.des.reduzido, c.mot.reduzido, c.imp.reduzido, c.exp.reduzido, c.mis.reduzido, c.ap];
  const nomes = ['Destino', 'Motivação', 'Impressão', 'Expressão', 'Missão', `Ano ${c.ano}`];
  const cont = {}; todos.forEach((v, i) => { (cont[v] = cont[v] || []).push(nomes[i]); });
  const rep = Object.keys(cont).filter(k => cont[k].length > 1).sort((a, b) => cont[b].length - cont[a].length)[0];
  const lead = rep
    ? `Repare numa coisa: o ${rep} aparece ${cont[rep].length} vezes no seu mapa (${lista(cont[rep])}). Nesta tradição, quando um número se repete, o tema dele ganha força. Guarde isso: ele volta mais adiante.`
    : 'Repare numa coisa: os seus números são todos diferentes. Nesta tradição, isso indica um perfil versátil, com recursos variados para lidar com fases diferentes da vida.';
  page('<div class="eyebrow">Quem você é</div><h2>Seus cinco números principais</h2><div class="grid5">' +
    cards.map(([a, b, cc, d, e]) => `<div class="nc"><div class="nc-l">${a}</div><div class="nc-n">${b}</div><div class="nc-d">${e}</div><div class="nc-c">${cc}: ${d}</div></div>`).join('') +
    `<div class="nc dark"><div class="nc-l">Ano Pessoal ${c.ano}</div><div class="nc-n">${c.ap}</div><div class="nc-d">O tema do seu próximo ano</div><div class="nc-c">${c.apDig.split('').join('+')} = ${c.apBruto} › ${c.ap}</div></div></div><p class="lead">${lead}</p>`, '', false, 'Seus cinco números principais');
  gp('A conta, letra por letra', G.conta());
  // páginas de número
  const numpage = (eyebrow, E, num, conta) => page(`<div class="eyebrow">${eyebrow}</div><div class="nhead"><div class="bign">${num}</div><div><h2>${sub(E.titulo)}</h2><div class="conta">${conta}</div></div></div>
<div class="body">${E.textos.map(x => `<p>${sub(x)}</p>`).join('')}</div>
<div class="tri"><div><h4>Força</h4><p>${sub(E.forca)}</p></div><div><h4>Ponto de atenção</h4><p>${sub(E.atencao)}</p></div><div><h4>Na prática</h4><p>${sub(E.pratica)}</p></div></div>
<div class="pq">${sub(E.frase)}</div>`, '', false, `${eyebrow.split(' ·')[0]} ${num}`);
  numpage('Destino · o caminho', D, c.des.reduzido, `${fmtData(c)} › ${tr(c.des)}${mestre(c.des.reduzido)}`);
  numpage('Motivação · o que move você', MO, c.mot.reduzido, `vogais do nome › ${tr(c.mot)}${mestre(c.mot.reduzido)}`);
  numpage('Impressão · como veem você', IM, c.imp.reduzido, `consoantes do nome › ${tr(c.imp)}${mestre(c.imp.reduzido)}`);
  numpage('Expressão · seu talento natural', EX, c.exp.reduzido, `todas as letras › ${tr(c.exp)}${mestre(c.exp.reduzido)}`);
  numpage('Missão · o que você constrói', MI, c.mis.reduzido, `expressão ${c.exp.reduzido} + destino ${c.des.reduzido} = ${tr(c.mis)}${mestre(c.mis.reduzido)}`);
  gp('Triângulo da vida', G.triangulo());
  if (temUso) { gp('O nome que você usa hoje', G.uso1()); gp('Triângulo e uso do nome de hoje', G.uso2()); }
  parte('Sua vida prática');
  gp('Trabalho e profissões', G.trabalho());
  // dinheiro
  page(`<div class="eyebrow">Dinheiro</div><h2>Você e o dinheiro</h2>
<p class="lead">Nesta tradição, a relação com o dinheiro aparece no encontro entre Destino, Expressão e Missão. No seu mapa: ${c.des.reduzido}, ${c.exp.reduzido} e ${c.mis.reduzido}.</p>
<div class="cols2"><div><h3>Onde você tende a ganhar</h3><ul class="dots">
<li><b>Pelo Destino ${c.des.reduzido}.</b> ${sub(D.dinheiro_ganha)}</li><li><b>Pela Expressão ${c.exp.reduzido}.</b> ${sub(EX.ganha)}</li><li><b>Pela Missão ${c.mis.reduzido}.</b> ${sub(MI.ganha)}</li></ul></div>
<div><h3>Onde você tende a perder</h3><ul class="dots">
<li><b>Pelo Destino ${c.des.reduzido}.</b> ${sub(D.dinheiro_perde)}</li><li><b>Pela Expressão ${c.exp.reduzido}.</b> ${sub(EX.perde)}</li><li><b>Pela Missão ${c.mis.reduzido}.</b> ${sub(MI.perde)}</li></ul></div></div>
<div class="quote">“Conhecer o seu padrão é o primeiro passo para mudar a forma como o dinheiro entra e sai da sua vida.”</div>
<div class="note">Esta é uma leitura simbólica de tendências. Ela não é recomendação de investimento nem garantia de ganho.</div>`, '', false, 'Você e o dinheiro');
  // amor
  const harm = [...new Set([...familia(c.des.reduzido), ...familia(c.exp.reduzido)])].sort((a, b) => a - b);
  page(`<div class="eyebrow">Relações</div><h2>Amor e relações</h2>
<div class="body"><p><b>Pelo seu Destino ${c.des.reduzido}:</b> ${sub(D.amor)}</p><p><b>Pela sua Motivação ${c.mot.reduzido}:</b> ${sub(MO.amor)}</p>
<p>Nas relações, o seu ponto de atenção principal costuma ser o mesmo do seu Destino: ${sub(D.atencao).replace(/^./, x => x.toLowerCase())} Quando isso aparece, vale parar, respirar e conversar antes de decidir.</p></div>
<div class="harm"><h3>Números que costumam conversar bem com os seus</h3><p>Nesta tradição, os números se agrupam em famílias harmônicas: <b>1–5–7</b>, <b>2–4–8</b> e <b>3–6–9</b>. Pelo seu Destino e pela sua Expressão, pessoas com Destino <b>${lista(harm.map(String))}</b> tendem a dialogar naturalmente com você.</p></div>
<div class="note">Afinidade numerológica é tema de conversa, não veredito. Nenhum número decide se uma relação dá certo.</div>`, '', false, 'Amor e relações');
  gp('Compatibilidade com cada número', G.compat());
  gp('Ciclos da vida', G.ciclos());
  parte(`O seu ${c.ano}`);
  // ano
  const casa = [c.exp.reduzido, c.des.reduzido].map(raiz).includes(c.ap)
    ? `<p>E aqui está um detalhe especial: <b>o ${c.ap} também está na base do seu mapa</b>. Em ${c.ano}, o tema do ano conversa diretamente com quem você é. É como jogar em casa.</p>` : '';
  page(`<div class="divider-tag">Seu ${c.ano}</div>
<div class="nhead"><div class="bign">${c.ap}</div><div><h2>${sub(AN.titulo.replace('2027', String(c.ano)))}</h2><div class="conta">${c.apDig.split('').join('+')} = ${c.apBruto} › ${c.ap}</div></div></div>
<div class="body">${AN.textos.map(x => `<p>${sub(x)}</p>`).join('')}${casa}</div>
<h3>Três oportunidades do seu ${c.ano}</h3><div class="opps">${AN.oportunidades.map((o, i) => `<div><span>${i + 1}</span><p>${sub(o)}</p></div>`).join('')}</div>`, '', false, 'O tema do ano');
  // mês a mês
  [0, 1, 2, 3].forEach(q => gp(q ? '' : 'Mês a mês', G.meses(q)));
  gp('Calendário completo', G.calendario());
  gp('O tema de cada dia', G.dia());
  // dias de poder
  const dias = diasDePoder(c), alvo = raiz(c.mis.reduzido);
  page(`<div class="eyebrow">Calendário</div><h2>Seus dias de poder em ${c.ano}</h2>
<p class="lead">Dias úteis em que o seu dia pessoal soma ${alvo}, o número ${c.mis.reduzido === alvo ? 'da sua Missão' : `que vem da sua Missão ${c.mis.reduzido}`}. Nesta tradição, são bons dias para decidir, negociar, assinar e lançar.</p>
<div class="qgrid">${[0, 1, 2, 3].map(q => `<div><h4>${q + 1}º trimestre</h4>${dias.slice(q * 3, q * 3 + 3).map(d => `<div class="day">${d}</div>`).join('')}</div>`).join('')}</div>
<div class="note">Convenção usada: dia pessoal = mês pessoal + dia do mês, reduzido. Foi escolhido um dia por mês, de segunda a sexta, perto do meio do mês. É uma crença da escola, não uma garantia de que “tudo dará certo” nessas datas.</div>`, '', false, 'Seus dias de poder');
  gp('A melhor data para cada objetivo', G.objetivos());
  gp('Os próximos dez anos', G.dez());
  // casal
  if (dados.casal && dados.pnome && dados.pnasc) {
    const nomeP = nomeBonito(dados.pnome), pp = nomeP.split(' ')[0];
    const q = calcular(dados.pnome, dados.pnasc);
    const a1 = c.des.reduzido, a2 = q.des.reduzido;
    const rel = a1 === a2 ? 'igual' : familia(a1) === familia(a2) ? 'familia' : 'diferente';
    const [rt, rx] = T.CASAL_REL[rel];
    const anoCasal = raiz(c.ap + q.ap);
    parte('Mapa do Casal');
    page(`<div class="divider-tag">Mapa do Casal</div><h2>${esc(pn)} e ${esc(pp)}</h2>
<table class="cmp"><tr><th></th><th>${esc(pn)}</th><th>${esc(pp)}</th></tr>
<tr><td>Destino</td><td>${a1}</td><td>${a2}</td></tr><tr><td>Motivação</td><td>${c.mot.reduzido}</td><td>${q.mot.reduzido}</td></tr>
<tr><td>Expressão</td><td>${c.exp.reduzido}</td><td>${q.exp.reduzido}</td></tr><tr><td>Ano ${c.ano}</td><td>${c.ap}</td><td>${q.ap}</td></tr></table>
<h3>${esc(rt)}</h3><div class="body"><p>${sub(rx)}</p>
<p><b>${esc(pn)}</b> (Destino ${a1}) ${sub(T.COMO_AMA[a1])}</p><p><b>${esc(pp)}</b> (Destino ${a2}) ${sub(T.COMO_AMA[a2])}</p></div>
<div class="note">Calculado pela mesma escola, com o nome de registro e a data informados: ${esc(nomeP)}, ${fmtData(q)}. Afinidade numerológica é tema de conversa, não veredito sobre a relação.</div>`, '', false, 'Vocês dois');
    // nomes que cada um usa hoje (só entra se pelo menos um for diferente do registro)
    const usoP = nomeBonito(dados.pnuso || '');
    const temP = usoP && /[A-Za-zÀ-ÿ]/.test(usoP) && usoP.toLowerCase() !== nomeP.toLowerCase();
    if (temUso || temP) {
      const h1 = temUso ? { n: nomeUso, c: calcular(nomeUso, dados.nasc) } : { n: nomeReg, c };
      const h2 = temP ? { n: usoP, c: calcular(usoP, dados.pnasc) } : { n: nomeP, c: q };
      const e1 = raiz(h1.c.exp.reduzido), e2 = raiz(h2.c.exp.reduzido);
      const lin = (t, k) => `<tr><td><b>${t}</b></td><td>${h1.c[k].reduzido}</td><td>${h2.c[k].reduzido}</td></tr>`;
      const ler = [['Por dentro', 'mot', T.MOTIVACAO], ['Por fora', 'imp', T.IMPRESSAO], ['Na ação', 'exp', T.EXPRESSAO]].map(([t, k, X]) => { const v = h2.c[k].reduzido; return `<div class="mrow"><div class="mn">${v}</div><div><h4>${t}</h4><p><b>Realça:</b> ${sub(X[v].forca)}</p><p><b>Atenção:</b> ${sub(X[v].atencao)}</p></div></div>`; }).join('');
      gp('Os nomes que vocês usam hoje', `<div class="divider-tag">Mapa do Casal</div><h2>Os nomes que vocês usam hoje</h2><p>O nome de registro é a base. O nome usado para assinar e se apresentar mostra o tom do dia a dia.</p>
<table class="tb"><tr><th></th><th>${esc(h1.n)}${temUso ? '' : ' (registro)'}</th><th>${esc(h2.n)}${temP ? '' : ' (registro)'}</th></tr>${lin('Motivação', 'mot')}${lin('Impressão', 'imp')}${lin('Expressão', 'exp')}</table>
<h3>${temP ? `O que o nome ${esc(usoP)} mostra` : `O que o nome de ${esc(pp)} mostra`}</h3>${ler}
<div class="box push"><p><b>Os dois nomes juntos:</b> ${e1 === e2 ? `as Expressões têm a mesma raiz (${e1}). No dia a dia, vocês tendem a agir de um jeito parecido. Combinem quem cuida do quê.` : familia(e1) === familia(e2) ? `as Expressões ${h1.c.exp.reduzido} e ${h2.c.exp.reduzido} são da mesma família harmônica. No dia a dia, o jeito de agir tende a conversar bem.` : `as Expressões ${h1.c.exp.reduzido} e ${h2.c.exp.reduzido} são de famílias diferentes. No dia a dia, cada um resolve do seu jeito, e um completa o outro quando há conversa.`}</p></div>`);
    }
    page(`<div class="divider-tag">Mapa do Casal</div><div class="nhead"><div class="bign">${anoCasal}</div><div><h2>O ${c.ano} de vocês dois</h2><div class="conta">ano de ${esc(pn)} (${c.ap}) + ano de ${esc(pp)} (${q.ap}) › ${anoCasal}</div></div></div>
<div class="body"><p>${sub(T.CASAL_ANO[anoCasal])}</p><p>Nesta tradição, somar os anos pessoais mostra o clima que a relação tende a viver no ano: o tema do casal é <b>${esc(T.TEMA_ANO[anoCasal])}</b>. Cada um continua vivendo o próprio ano, e vale conversar sobre o que cada um precisa: ${esc(pn)} vive um ano de ${esc(T.TEMA_ANO[c.ap].split(',')[0])}, ${esc(pp)} um ano de ${esc(T.TEMA_ANO[q.ap].split(',')[0])}.</p></div>
<h3>Três combinados para o casal</h3><div class="acts">${T.DICA_CASAL.map((x, i) => `<div><span>${i + 1}</span><p>${sub(x)}</p></div>`).join('')}</div>`);
  }
  // guia prático
  const { princ, apoio, harm: harmG, pede } = G.grupos;
  parte('Guia prático');
  [['O ranking dos seus números', G.ranking], ['Números a evitar', G.evitar], ['Como somar qualquer número', G.somar], ['Número da casa', G.casa], ['Casas que combinam', G.casas], ['Apartamento por andar e final', G.apto], ['Placa de carro', G.placa], ['Telefone', G.telefone], ['Preços, contas e senhas', G.precos], ['Dúvidas comuns', G.duvidas], ['Folha de cálculo', G.folha]].forEach(([t, f]) => gp(t, f(), t === 'Números a evitar' ? 'cmp2' : ''));
  // cartão-resumo
  page(`<div class="card-sum"><div class="cs-top">M8 Numerologia Fortuna · Cartão-resumo</div>
<div class="cs-name">${esc(nomeReg)}</div><div class="cs-date">${fmtData(c)}</div>
<div class="cs-grid"><div><b>${c.des.reduzido}</b>Destino</div><div><b>${c.mot.reduzido}</b>Motivação</div><div><b>${c.imp.reduzido}</b>Impressão</div><div><b>${c.exp.reduzido}</b>Expressão</div><div><b>${c.mis.reduzido}</b>Missão</div><div><b>${c.ap}</b>Ano ${c.ano}</div></div>
<div class="cs-line"><span>Números principais</span>${princ.join(' · ')}</div>
${temUso ? `<div class="cs-line"><span>Hoje: ${esc(nomeUso)}</span>${G.usoNums}</div>` : ''}<div class="cs-line"><span>Apoio</span>${apoio.join(' · ') || '–'}</div><div class="cs-line"><span>Harmônicos</span>${harmG.join(' · ') || '–'}</div>${pede.length ? `<div class="cs-line"><span>Evitar</span>${pede.join(' · ')}</div>` : ''}
<div class="cs-line"><span>Evitar para começar algo</span>9 · 7</div>
<div class="cs-line"><span>Tema de ${c.ano}</span>${esc(T.TEMA_ANO[c.ap])}</div>
<div class="cs-line"><span>Frase do ano</span>${esc(T.FRASE_ANO[c.ap])}</div>
<div class="cs-foot">Fotografe ou deixe na tela de bloqueio.</div></div>`, 'center', false, 'Cartão-resumo');
  // fechamento
  const [jt] = T.MES[c.meses[0]];
  page(`<div class="eyebrow">Para começar já</div><h2>Três ações para janeiro</h2>
<div class="acts"><div><span>1</span><p><b>Escolha uma prioridade para o ano.</b> Janeiro é o seu mês pessoal ${c.meses[0]}, de ${esc(jt)}. Use essa energia para decidir qual frente da sua vida recebe o seu melhor em ${c.ano}.</p></div>
<div><span>2</span><p><b>Marque os seus dias de poder na agenda.</b> ${lista(dias.slice(0, 3).map(d => d.split(' ')[0]))} abrem o ano. Reserve essas datas para as decisões e conversas mais importantes do trimestre.</p></div>
<div><span>3</span><p><b>Dê o primeiro passo da primeira oportunidade.</b> ${sub(AN.oportunidades[0])}</p></div></div>
<div class="invite"><h3>Seu mês, todo mês</h3><p>Este mapa mostra o seu ano. Se quiser acompanhar mês a mês, com a energia do mês e os seus dias de poder calculados para você, responda o e-mail que trouxe este mapa e entre na lista do <b>Mês Pessoal</b>.</p></div>
<div class="sign small2">Com carinho,<br>Equipe M8 Numerologia Fortuna</div>`, '', false, 'Três ações para janeiro');
  const linhas = sum.filter(x => x[0]).map(x => x[1] ? `<tr><td>${x[0]}</td><td>${x[1]}</td></tr>` : `<tr class="s"><td colspan="2">${x[0]}</td></tr>`);
  const corte = linhas.findIndex(x => x.includes(`O seu ${c.ano}`));
  const sumario = `<div class="eyebrow">Sumário</div><h2>O que você vai encontrar</h2><div class="cols2 toc"><table>${linhas.slice(0, corte).join('')}</table><table>${linhas.slice(corte).join('')}</table></div>`;
  return { html: `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${P.join('').replace('%%SUMARIO%%', () => sumario)}</body></html>`, paginas: n, calc: c };
}

async function gerarPDF(html) {
  // import(): os dois pacotes são ES Modules e o require() falha na Vercel
  const cm = await import('@sparticuz/chromium'); const chromium = cm.default || cm;
  const pm = await import('puppeteer-core'); const puppeteer = pm.default || pm;
  const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
  try {
    const pg = await browser.newPage();
    await pg.setContent(html, { waitUntil: 'load' });
    await pg.evaluateHandle('document.fonts.ready');
    return Buffer.from(await pg.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }));
  } finally { await browser.close(); }
}

module.exports = { calcular, montarHTML, gerarPDF, diasDePoder, raiz };

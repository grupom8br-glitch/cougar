// M8 Numerologia Fortuna: calcula o mapa (escola brasileira, Cheiro adaptada) e monta o HTML A4 do PDF.
// Os textos são fixos (textos.json, aprovados pelo Marcelo). Mesmas regras da calculadora.py da skill.
const T = require('./textos.json');
const CSS = require('./estilo.js');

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
  let acento = false;
  for (const ch of nome.toUpperCase()) {
    if (ch === 'Ç') { out.push({ v: 6, vogal: false }); continue; }
    const d = ch.normalize('NFD'), base = d[0];
    if (!(base in BR)) continue;
    let v = BR[base];
    for (const m of d.slice(1)) if (ACENTO[m]) { acento = true; const [op, k] = ACENTO[m]; v = op === '+' ? v + k : v * k; }
    out.push({ v, vogal: VOGAIS.has(base) });
  }
  return { out, acento };
}

function calcular(nome, nasc, ano = 2027) {
  const [d, m, a] = nasc.split('/').map(Number);
  const { out, acento } = letras(nome);
  const soma = f => out.filter(f).reduce((s, l) => s + l.v, 0);
  const campo = f => { const b = soma(f); return { bruto: b, ...reduzir(b) }; };
  const mot = campo(l => l.vogal), imp = campo(l => !l.vogal), exp = campo(() => true);
  const dig = String(d).padStart(2, '0') + String(m).padStart(2, '0') + String(a);
  const db = dig.split('').reduce((s, c) => s + +c, 0);
  const des = { bruto: db, ...reduzir(db) };
  const mb = exp.reduzido + des.reduzido;
  const mis = { bruto: mb, ...reduzir(mb) };
  const ad = String(d).padStart(2, '0') + String(m).padStart(2, '0') + String(ano);
  const ab = ad.split('').reduce((s, c) => s + +c, 0);
  const ap = raiz(ab);
  const meses = Array.from({ length: 12 }, (_, i) => raiz(ap + i + 1));
  return { mot, imp, exp, des, mis, ap, apBruto: ab, apDig: ad, meses, acento, d, m, a, ano };
}

// Dias de poder: dia pessoal (mês pessoal + dia, reduzido) igual à raiz da Missão; dia útil mais perto do meio do mês.
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function diasDePoder(c) {
  const alvo = raiz(c.mis.reduzido), out = [];
  for (let mes = 1; mes <= 12; mes++) {
    const ult = new Date(Date.UTC(c.ano, mes, 0)).getUTCDate();
    let melhor = null;
    for (let dia = 1; dia <= ult; dia++) {
      const w = new Date(Date.UTC(c.ano, mes - 1, dia)).getUTCDay();
      if (w === 0 || w === 6 || raiz(c.meses[mes - 1] + dia) !== alvo) continue;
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

function montarHTML(dados) {
  const nomeReg = nomeBonito(dados.nome);
  const pn = nomeReg.split(' ')[0];
  const c = calcular(dados.nome, dados.nasc);
  const sub = s => esc(s).replace(/\{nome\}/g, esc(pn)).replace(/&lt;b&gt;/g, '<b>').replace(/&lt;\/b&gt;/g, '</b>');
  const hoje = new Date(Date.now() - 3 * 3600e3);
  const emitido = hoje.getUTCDate() + ' de ' + MESES[hoje.getUTCMonth()].toLowerCase() + ' de ' + hoje.getUTCFullYear();
  const P = [];
  let n = 0;
  const page = (body, cls = '', semRodape) => { n++; P.push(`<section class="pg ${cls}">${body}${semRodape ? '' : `<div class="foot"><span>M8 Numerologia Fortuna · ${esc(nomeReg)}</span><span>${n}</span></div>`}</section>`); };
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
<div class="sign">Marcelo F Barbosa<small>M8 Numerologia Fortuna · Academia Grupo M8</small></div>`);
  // método
  page(`<div class="eyebrow">Como este mapa foi feito</div><h2>Método, regras e transparência</h2>
<div class="cols2"><div><h3>Escola usada</h3><p>Escola brasileira de numerologia, com a tabela de Cheiro adaptada (valores de 1 a 8, X = 6, Ç = 6). Todos os números deste mapa foram calculados só dentro dela, sem misturar sistemas.</p>
<h3>Nome</h3><p>Nome completo de registro, como foi informado no pedido: <b>${esc(nomeReg)}</b>.</p></div>
<div><h3>Convenções</h3><ul class="dots"><li>Y conta como vogal.</li><li>Acentos somam valor (agudo +2, til +3, circunflexo +7). ${c.acento ? 'Seu nome tem acento, e ele entrou na conta.' : 'Seu nome não tem acentos.'}</li><li>Destino = soma de todos os dígitos da data de nascimento.</li><li>Números mestres 11 e 22 são mantidos; o 33 é reduzido.</li><li>Ano, mês e dia pessoal reduzem sempre e viram em 1º de janeiro.</li></ul></div></div>
<div class="note">Numerologia é uma ferramenta de autoconhecimento e reflexão, ligada a uma tradição simbólica. Ela não é ciência, não garante resultado e não substitui orientação médica, psicológica, jurídica ou financeira. A linguagem deste mapa é sempre a de tendência: “nesta tradição, o número indica…”.</div>`);
  // resumo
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
  page('<div class="eyebrow">Parte um · Quem você é</div><h2>Seus cinco números principais</h2><div class="grid5">' +
    cards.map(([a, b, cc, d, e]) => `<div class="nc"><div class="nc-l">${a}</div><div class="nc-n">${b}</div><div class="nc-d">${e}</div><div class="nc-c">${cc}: ${d}</div></div>`).join('') +
    `<div class="nc dark"><div class="nc-l">Ano Pessoal ${c.ano}</div><div class="nc-n">${c.ap}</div><div class="nc-d">O tema do seu próximo ano</div><div class="nc-c">${c.apDig.split('').join('+')} = ${c.apBruto} › ${c.ap}</div></div></div><p class="lead">${lead}</p>`);
  // páginas de número
  const numpage = (eyebrow, E, num, conta) => page(`<div class="eyebrow">${eyebrow}</div><div class="nhead"><div class="bign">${num}</div><div><h2>${sub(E.titulo)}</h2><div class="conta">${conta}</div></div></div>
<div class="body">${E.textos.map(x => `<p>${sub(x)}</p>`).join('')}</div>
<div class="tri"><div><h4>Força</h4><p>${sub(E.forca)}</p></div><div><h4>Ponto de atenção</h4><p>${sub(E.atencao)}</p></div><div><h4>Na prática</h4><p>${sub(E.pratica)}</p></div></div>
<div class="pq">${sub(E.frase)}</div>`);
  numpage('Destino · o caminho', D, c.des.reduzido, `${fmtData(c)} › ${tr(c.des)}${mestre(c.des.reduzido)}`);
  numpage('Motivação · o que move você', MO, c.mot.reduzido, `vogais do nome › ${tr(c.mot)}${mestre(c.mot.reduzido)}`);
  numpage('Impressão · como veem você', IM, c.imp.reduzido, `consoantes do nome › ${tr(c.imp)}${mestre(c.imp.reduzido)}`);
  numpage('Expressão · seu talento natural', EX, c.exp.reduzido, `todas as letras › ${tr(c.exp)}${mestre(c.exp.reduzido)}`);
  numpage('Missão · o que você constrói', MI, c.mis.reduzido, `expressão ${c.exp.reduzido} + destino ${c.des.reduzido} = ${tr(c.mis)}${mestre(c.mis.reduzido)}`);
  // dinheiro
  page(`<div class="eyebrow">Parte um · Dinheiro</div><h2>Você e o dinheiro</h2>
<p class="lead">Nesta tradição, a relação com o dinheiro aparece no encontro entre Destino, Expressão e Missão. No seu mapa: ${c.des.reduzido}, ${c.exp.reduzido} e ${c.mis.reduzido}.</p>
<div class="cols2"><div><h3>Onde você tende a ganhar</h3><ul class="dots">
<li><b>Pelo Destino ${c.des.reduzido}.</b> ${sub(D.dinheiro_ganha)}</li><li><b>Pela Expressão ${c.exp.reduzido}.</b> ${sub(EX.ganha)}</li><li><b>Pela Missão ${c.mis.reduzido}.</b> ${sub(MI.ganha)}</li></ul></div>
<div><h3>Onde você tende a perder</h3><ul class="dots">
<li><b>Pelo Destino ${c.des.reduzido}.</b> ${sub(D.dinheiro_perde)}</li><li><b>Pela Expressão ${c.exp.reduzido}.</b> ${sub(EX.perde)}</li><li><b>Pela Missão ${c.mis.reduzido}.</b> ${sub(MI.perde)}</li></ul></div></div>
<div class="quote">“Conhecer o seu padrão é o primeiro passo para mudar a forma como o dinheiro entra e sai da sua vida.”</div>
<div class="note">Esta é uma leitura simbólica de tendências. Ela não é recomendação de investimento nem garantia de ganho.</div>`);
  // amor
  const harm = [...new Set([...familia(c.des.reduzido), ...familia(c.exp.reduzido)])].sort((a, b) => a - b);
  page(`<div class="eyebrow">Parte um · Relações</div><h2>Amor e relações</h2>
<div class="body"><p><b>Pelo seu Destino ${c.des.reduzido}:</b> ${sub(D.amor)}</p><p><b>Pela sua Motivação ${c.mot.reduzido}:</b> ${sub(MO.amor)}</p>
<p>Nas relações, o seu ponto de atenção principal costuma ser o mesmo do seu Destino: ${sub(D.atencao).replace(/^./, x => x.toLowerCase())} Quando isso aparece, vale parar, respirar e conversar antes de decidir.</p></div>
<div class="harm"><h3>Números que costumam conversar bem com os seus</h3><p>Nesta tradição, os números se agrupam em famílias harmônicas: <b>1–5–7</b>, <b>2–4–8</b> e <b>3–6–9</b>. Pelo seu Destino e pela sua Expressão, pessoas com Destino <b>${lista(harm.map(String))}</b> tendem a dialogar naturalmente com você.</p></div>
<div class="note">Afinidade numerológica é tema de conversa, não veredito. Nenhum número decide se uma relação dá certo.</div>`);
  // ano
  const casa = [c.exp.reduzido, c.des.reduzido].map(raiz).includes(c.ap)
    ? `<p>E aqui está um detalhe especial: <b>o ${c.ap} também está na base do seu mapa</b>. Em ${c.ano}, o tema do ano conversa diretamente com quem você é. É como jogar em casa.</p>` : '';
  page(`<div class="divider-tag">Parte dois</div>
<div class="nhead"><div class="bign">${c.ap}</div><div><h2>${sub(AN.titulo.replace('2027', String(c.ano)))}</h2><div class="conta">${c.apDig.split('').join('+')} = ${c.apBruto} › ${c.ap}</div></div></div>
<div class="body">${AN.textos.map(x => `<p>${sub(x)}</p>`).join('')}${casa}</div>
<h3>Três oportunidades do seu ${c.ano}</h3><div class="opps">${AN.oportunidades.map((o, i) => `<div><span>${i + 1}</span><p>${sub(o)}</p></div>`).join('')}</div>`);
  // mês a mês
  const rows = r => r.map(i => { const v = c.meses[i]; const [tema, cons] = T.MES[v]; return `<div class="mrow"><div class="mn">${v}</div><div><h4>${MESES[i]} · ${esc(tema)}</h4><p>${sub(cons)}</p></div></div>`; }).join('');
  page(`<div class="eyebrow">Parte dois · ${c.ano} mês a mês</div><h2>Janeiro a junho</h2><p class="small">Mês pessoal = ano pessoal (${c.ap}) + número do mês, reduzido.</p>` + rows([0, 1, 2, 3, 4, 5]));
  page(`<div class="eyebrow">Parte dois · ${c.ano} mês a mês</div><h2>Julho a dezembro</h2><p class="small">Repare: o segundo semestre repete a sequência do começo do ano, agora com mais bagagem.</p>` + rows([6, 7, 8, 9, 10, 11]));
  // dias de poder
  const dias = diasDePoder(c), alvo = raiz(c.mis.reduzido);
  page(`<div class="eyebrow">Parte dois · Calendário</div><h2>Seus dias de poder em ${c.ano}</h2>
<p class="lead">Dias úteis em que o seu dia pessoal soma ${alvo}, o número ${c.mis.reduzido === alvo ? 'da sua Missão' : `que vem da sua Missão ${c.mis.reduzido}`}. Nesta tradição, são bons dias para decidir, negociar, assinar e lançar.</p>
<div class="qgrid">${[0, 1, 2, 3].map(q => `<div><h4>${q + 1}º trimestre</h4>${dias.slice(q * 3, q * 3 + 3).map(d => `<div class="day">${d}</div>`).join('')}</div>`).join('')}</div>
<div class="note">Convenção usada: dia pessoal = mês pessoal + dia do mês, reduzido. Foi escolhido um dia por mês, de segunda a sexta, perto do meio do mês. É uma crença da escola, não uma garantia de que “tudo dará certo” nessas datas.</div>`);
  // casal
  if (dados.casal && dados.pnome && dados.pnasc) {
    const nomeP = nomeBonito(dados.pnome), pp = nomeP.split(' ')[0];
    const q = calcular(dados.pnome, dados.pnasc);
    const a1 = c.des.reduzido, a2 = q.des.reduzido;
    const rel = a1 === a2 ? 'igual' : familia(a1) === familia(a2) ? 'familia' : 'diferente';
    const [rt, rx] = T.CASAL_REL[rel];
    const anoCasal = raiz(c.ap + q.ap);
    page(`<div class="divider-tag">Mapa do Casal</div><h2>${esc(pn)} e ${esc(pp)}</h2>
<table class="cmp"><tr><th></th><th>${esc(pn)}</th><th>${esc(pp)}</th></tr>
<tr><td>Destino</td><td>${a1}</td><td>${a2}</td></tr><tr><td>Motivação</td><td>${c.mot.reduzido}</td><td>${q.mot.reduzido}</td></tr>
<tr><td>Expressão</td><td>${c.exp.reduzido}</td><td>${q.exp.reduzido}</td></tr><tr><td>Ano ${c.ano}</td><td>${c.ap}</td><td>${q.ap}</td></tr></table>
<h3>${esc(rt)}</h3><div class="body"><p>${sub(rx)}</p>
<p><b>${esc(pn)}</b> (Destino ${a1}) ${sub(T.COMO_AMA[a1])}</p><p><b>${esc(pp)}</b> (Destino ${a2}) ${sub(T.COMO_AMA[a2])}</p></div>
<div class="note">Calculado pela mesma escola, com o nome de registro e a data informados: ${esc(nomeP)}, ${fmtData(q)}. Afinidade numerológica é tema de conversa, não veredito sobre a relação.</div>`);
    page(`<div class="divider-tag">Mapa do Casal</div><div class="nhead"><div class="bign">${anoCasal}</div><div><h2>O ${c.ano} de vocês dois</h2><div class="conta">ano de ${esc(pn)} (${c.ap}) + ano de ${esc(pp)} (${q.ap}) › ${anoCasal}</div></div></div>
<div class="body"><p>${sub(T.CASAL_ANO[anoCasal])}</p><p>Nesta tradição, somar os anos pessoais mostra o clima que a relação tende a viver no ano: o tema do casal é <b>${esc(T.TEMA_ANO[anoCasal])}</b>. Cada um continua vivendo o próprio ano, e vale conversar sobre o que cada um precisa: ${esc(pn)} vive um ano de ${esc(T.TEMA_ANO[c.ap].split(',')[0])}, ${esc(pp)} um ano de ${esc(T.TEMA_ANO[q.ap].split(',')[0])}.</p></div>
<h3>Três combinados para o casal</h3><div class="acts">${T.DICA_CASAL.map((x, i) => `<div><span>${i + 1}</span><p>${sub(x)}</p></div>`).join('')}</div>`);
  }
  // bônus
  const base = [c.des.reduzido, c.exp.reduzido, c.mis.reduzido].map(raiz);
  const princ = [...new Set(base)];
  const apoio = [...new Set([c.mot.reduzido, c.imp.reduzido].map(raiz))].filter(x => !princ.includes(x));
  const usados = new Set([...princ, ...apoio]);
  const falt = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(x => !usados.has(x)).slice(0, 3);
  page(`<div class="divider-tag">Bônus</div><h2>Seus números de uso prático</h2>
<div class="cols3"><div class="b1"><h4>Principais</h4><div class="chips">${princ.map(x => `<span>${x}</span>`).join('')}</div><p>Vêm do seu Destino, da sua Expressão e da sua Missão. Primeira escolha quando houver opções equivalentes.</p></div>
<div class="b2"><h4>De apoio</h4><div class="chips">${(apoio.length ? apoio : princ.slice(0, 1)).map(x => `<span>${x}</span>`).join('')}</div><p>Vêm da sua Motivação e da sua Impressão. Bons para reforçar o que os principais começam.</p></div>
<div class="b3"><h4>A desenvolver</h4><div class="chips">${falt.map(x => `<span>${x}</span>`).join('')}</div><p>Números que não aparecem na base do seu mapa. Pedem mais atenção quando usados como primeira escolha.</p></div></div>
<h3>Onde aplicar</h3><ul class="dots two">
<li><b>Número da casa ou da loja:</b> some os dígitos e reduza (ex.: 228 › 2+2+8 = 12 › 3).</li><li><b>Telefone:</b> some só os últimos 8 dígitos e reduza.</li>
<li><b>Placa:</b> some os números; as letras seguem a tabela da escola.</li><li><b>Data de assinatura ou lançamento:</b> prefira os seus dias de poder e os meses pessoais ${lista(princ.map(String))}.</li>
<li><b>Preço:</b> entre dois preços equivalentes, escolha o que reduz a um dos seus números principais.</li><li><b>Senha simbólica:</b> use os números como inspiração, nunca como a sua senha real.</li></ul>
<h3>Números para não usar como primeira escolha</h3><ul class="dots">${falt.map(x => `<li><b>${x}</b>: menos indicado ${esc(T.EVITAR[x])}. Mas é um bom número para ${esc(T.USO[x])}.</li>`).join('')}</ul>
<p class="small" style="margin-top:1mm">Nenhum número é ruim: é preferência simbólica da escola, não garantia de resultado.</p>`, 'bonus');
  // cartão-resumo
  page(`<div class="card-sum"><div class="cs-top">M8 Numerologia Fortuna · Cartão-resumo</div>
<div class="cs-name">${esc(nomeReg)}</div><div class="cs-date">${fmtData(c)}</div>
<div class="cs-grid"><div><b>${c.des.reduzido}</b>Destino</div><div><b>${c.mot.reduzido}</b>Motivação</div><div><b>${c.imp.reduzido}</b>Impressão</div><div><b>${c.exp.reduzido}</b>Expressão</div><div><b>${c.mis.reduzido}</b>Missão</div><div><b>${c.ap}</b>Ano ${c.ano}</div></div>
<div class="cs-line"><span>Números principais</span>${princ.join(' · ')}</div>
<div class="cs-line"><span>Tema de ${c.ano}</span>${esc(T.TEMA_ANO[c.ap])}</div>
<div class="cs-line"><span>Frase do ano</span>${esc(T.FRASE_ANO[c.ap])}</div>
<div class="cs-foot">Fotografe ou deixe na tela de bloqueio.</div></div>`, 'center');
  // fechamento
  const [jt] = T.MES[c.meses[0]];
  page(`<div class="eyebrow">Para começar já</div><h2>Três ações para janeiro</h2>
<div class="acts"><div><span>1</span><p><b>Escolha uma prioridade para o ano.</b> Janeiro é o seu mês pessoal ${c.meses[0]}, de ${esc(jt)}. Use essa energia para decidir qual frente da sua vida recebe o seu melhor em ${c.ano}.</p></div>
<div><span>2</span><p><b>Marque os seus dias de poder na agenda.</b> ${lista(dias.slice(0, 3).map(d => d.split(' ')[0]))} abrem o ano. Reserve essas datas para as decisões e conversas mais importantes do trimestre.</p></div>
<div><span>3</span><p><b>Dê o primeiro passo da primeira oportunidade.</b> ${sub(AN.oportunidades[0])}</p></div></div>
<div class="invite"><h3>Seu mês, todo mês</h3><p>Este mapa mostra o seu ano. Se quiser acompanhar mês a mês, com a energia do mês e os seus dias de poder calculados para você, responda o e-mail que trouxe este mapa e entre na lista do <b>Mês Pessoal</b>.</p></div>
<div class="sign small2">Com carinho,<br>Marcelo F Barbosa</div>`);
  return { html: `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>${CSS}.bonus ul.dots li{padding-bottom:1.4mm;font-size:11.5pt;line-height:1.45}.bonus h3{margin:4mm 0 2mm}</style></head><body>${P.join('')}</body></html>`, paginas: n, calc: c };
}

async function gerarPDF(html) {
  const cm = require('@sparticuz/chromium'); const chromium = cm.default || cm;
  const puppeteer = require('puppeteer-core');
  const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
  try {
    const pg = await browser.newPage();
    await pg.setContent(html, { waitUntil: 'load' });
    await pg.evaluateHandle('document.fonts.ready');
    return Buffer.from(await pg.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }));
  } finally { await browser.close(); }
}

module.exports = { calcular, montarHTML, gerarPDF, diasDePoder, raiz };

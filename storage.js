/* ==========================================================================
   storage.js — persistência 100% local (localStorage) e exportação
   Sem login, sem rede, sem sincronização. Tudo permanece neste navegador.
   ========================================================================== */

window.DIARIO_ARMAZENAMENTO = (function () {
  'use strict';

  // Identificadores internos sem acento. As chaves antigas (diario-nd.*) são
  // migradas automaticamente na abertura para não perder registros já salvos.
  const CHAVE_REGISTROS = 'diario-ahsd.registros.v1';
  const CHAVE_TEMA = 'diario-ahsd.tema.v1';
  const CHAVE_REGISTROS_ANTIGA = 'diario-nd.registros.v1';
  const CHAVE_TEMA_ANTIGA = 'diario-nd.tema.v1';

  function migrarChave(antiga, nova) {
    try {
      const valorAntigo = localStorage.getItem(antiga);
      if (valorAntigo === null) return;
      if (localStorage.getItem(nova) === null) localStorage.setItem(nova, valorAntigo);
      localStorage.removeItem(antiga);
    } catch (_) { /* sem armazenamento disponível, segue em memória */ }
  }

  migrarChave(CHAVE_REGISTROS_ANTIGA, CHAVE_REGISTROS);
  migrarChave(CHAVE_TEMA_ANTIGA, CHAVE_TEMA);

  const { TIPOS, SENTIMENTOS, MENTES } = window.DIARIO_CONTEUDO;
  const IDsValidos = new Set(TIPOS.map(t => t.id));
  const SentimentosValidos = new Set(SENTIMENTOS);
  const MentesValidas = new Set(MENTES);

  // Registros de versões anteriores usavam "climas"; preserva os equivalentes diretos
  const MIGRACAO_CLIMAS = {
    'mente acelerada': 'acelerada',
    'hiperfoco': 'hiperfoco',
    'exausta': 'exausta'
  };

  const dataFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  const dataCurtaFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const horaFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // ---------- Leitura e escrita seguras ----------
  function lerBruto() {
    try {
      const bruto = localStorage.getItem(CHAVE_REGISTROS);
      if (!bruto) return [];
      const dados = JSON.parse(bruto);
      return Array.isArray(dados) ? dados : [];
    } catch (_) {
      return [];
    }
  }

  function gravarBruto(lista) {
    try {
      localStorage.setItem(CHAVE_REGISTROS, JSON.stringify(lista));
      return true;
    } catch (_) {
      return false;
    }
  }

  function filtrarValidos(valores, validos) {
    return Array.isArray(valores)
      ? [...new Set(valores.filter(v => validos.has(v)))]
      : [];
  }

  // Normaliza um registro vindo do armazenamento, descartando campos inválidos
  function normalizar(item) {
    if (!item || typeof item !== 'object') return null;
    const data = new Date(item.createdAt);
    if (Number.isNaN(data.getTime())) return null;

    const mentes = filtrarValidos(item.mentes, MentesValidas);
    if (!mentes.length && Array.isArray(item.climas)) {
      for (const antigo of item.climas) {
        const equivalente = MIGRACAO_CLIMAS[antigo];
        if (equivalente && !mentes.includes(equivalente)) mentes.push(equivalente);
      }
    }

    return {
      id: typeof item.id === 'string' && item.id ? item.id : gerarId(),
      createdAt: data.toISOString(),
      type: IDsValidos.has(item.type) ? item.type : '',
      sentimentos: filtrarValidos(item.sentimentos, SentimentosValidos),
      mentes,
      text: typeof item.text === 'string' ? item.text : '',
      anchorQuestion: typeof item.anchorQuestion === 'string' ? item.anchorQuestion : null
    };
  }

  function gerarId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'r-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function listar() {
    return lerBruto()
      .map(normalizar)
      .filter(Boolean)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // Salva um novo registro; retorna o registro criado ou null se os campos
  // obrigatórios estiverem incompletos ou o navegador bloquear o armazenamento.
  function guardar(campos) {
    const texto = typeof campos.text === 'string' ? campos.text.trim() : '';
    const sentimentos = filtrarValidos(campos.sentimentos, SentimentosValidos);
    const mentes = filtrarValidos(campos.mentes, MentesValidas);
    if (!texto || !IDsValidos.has(campos.type) || !sentimentos.length || !mentes.length) return null;

    const dataEscolhida = typeof campos.createdAt === 'string' ? Date.parse(campos.createdAt) : NaN;
    const registro = {
      id: gerarId(),
      createdAt: new Date(Number.isNaN(dataEscolhida) ? Date.now() : dataEscolhida).toISOString(),
      type: campos.type,
      sentimentos,
      mentes,
      text: campos.text, // preserva quebras de linha e espaços da escrita livre
      anchorQuestion: campos.anchorQuestion || null
    };

    const atual = lerBruto().map(normalizar).filter(Boolean);
    atual.push(registro);
    return gravarBruto(atual) ? registro : null;
  }

  function apagar(id) {
    const restantes = lerBruto().map(normalizar).filter(item => item && item.id !== id);
    return gravarBruto(restantes);
  }

  // Atualiza texto e classificação de um registro já salvo, preservando
  // id, data e pergunta-âncora. Retorna null se inválido ou não encontrado.
  function atualizar(id, campos) {
    const texto = typeof campos.text === 'string' ? campos.text.trim() : '';
    const type = IDsValidos.has(campos.type) ? campos.type : '';
    const sentimentos = filtrarValidos(campos.sentimentos, SentimentosValidos);
    const mentes = filtrarValidos(campos.mentes, MentesValidas);
    if (!texto || !type || !sentimentos.length || !mentes.length) return null;

    const lista = lerBruto().map(normalizar).filter(Boolean);
    const indice = lista.findIndex(item => item.id === id);
    if (indice < 0) return null;

    const dataEscolhida = typeof campos.createdAt === 'string' ? Date.parse(campos.createdAt) : NaN;
    const atualizado = {
      ...lista[indice],
      text: campos.text,
      type,
      sentimentos,
      mentes,
      createdAt: Number.isNaN(dataEscolhida) ? lista[indice].createdAt : new Date(dataEscolhida).toISOString()
    };
    lista[indice] = atualizado;
    return gravarBruto(lista) ? atualizado : null;
  }

  // Conta ocorrências de um campo simples ("type") ou de cada item de um campo lista
  function contar(campo, lista = false) {
    const contagem = new Map();
    for (const registro of listar()) {
      const valores = lista ? (registro[campo] || []) : [registro[campo]];
      for (const valor of valores) {
        if (!valor) continue;
        contagem.set(valor, (contagem.get(valor) || 0) + 1);
      }
    }
    return contagem;
  }

  // ---------- Preferência de tema (apenas aparência, sem conteúdo) ----------
  function lerTema() {
    try { return localStorage.getItem(CHAVE_TEMA); } catch (_) { return null; }
  }
  function salvarTema(valor) {
    try { localStorage.setItem(CHAVE_TEMA, valor); } catch (_) { /* sem armazenamento, segue em memória */ }
  }

  // ---------- Formatação de datas ----------
  function formatarData(iso) { return dataFmt.format(new Date(iso)); }
  function formatarDataCurta(iso) { return dataCurtaFmt.format(new Date(iso)); }
  function formatarHora(iso) { return horaFmt.format(new Date(iso)); }
  function rotuloTipo(id) {
    const tipo = TIPOS.find(t => t.id === id);
    return tipo ? tipo.rotulo : '';
  }

  // ---------- Exportação local ----------
  function baixarArquivo(nome, conteudo, tipoMime) {
    const blob = new Blob([conteudo], { type: tipoMime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Libera a URL após o navegador iniciar o download
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function nomeArquivo(extensao) {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    return `diario-ahsd-${ano}-${mes}-${dia}.${extensao}`;
  }

  function exportarMd() {
    const registros = listar().slice().reverse();
    const linhas = [
      '# Diário AHSD — Superdotação & Autoconhecimento',
      '',
      `Exportado em ${formatarDataCurta(new Date().toISOString())} às ${formatarHora(new Date().toISOString())}`,
      '',
      '---',
      ''
    ];

    for (const r of registros) {
      const tipo = rotuloTipo(r.type);
      const cabecalho = `${formatarData(r.createdAt)} · ${formatarHora(r.createdAt)}`;
      linhas.push(`## ${cabecalho}${tipo ? ' — ' + tipo : ''}`, '');
      if (r.anchorQuestion) {
        linhas.push(`> ${r.anchorQuestion}`, '');
      }
      linhas.push(r.text, '');
      if (r.sentimentos.length) linhas.push(`Como estou me sentindo: ${r.sentimentos.join(', ')}`, '');
      if (r.mentes.length) linhas.push(`Estou com a mente: ${r.mentes.join(', ')}`, '');
      linhas.push('---', '');
    }

    baixarArquivo(nomeArquivo('md'), linhas.join('\n'), 'text/markdown;charset=utf-8');
    return registros.length;
  }

  /* ---------- PDF simples, gerado localmente sem dependências ----------
     Usa PDF 1.4 com Helvetica/Helvetica-Bold e WinAnsiEncoding, que cobre
     os acentos do português. Nenhum dado sai do navegador. */
  const LARGURA_PAGINA = 595.28; // A4 em pontos
  const ALTURA_PAGINA = 841.89;
  const MARGEM = 56;
  const ENTRELINHA = 15;
  const LARGURA_TEXTO = LARGURA_PAGINA - 2 * MARGEM;

  // Largura aproximada de cada caractere em Helvetica (fator do tamanho da fonte)
  function larguraCaractere(ch, tamanho) {
    let fator = 0.55;
    if ('ilIjtf.,:;!|\'()[] '.includes(ch)) fator = 0.31;
    else if ('mwMW@%'.includes(ch)) fator = 0.90;
    else if (ch >= 'A' && ch <= 'Z') fator = 0.70;
    return tamanho * fator;
  }

  function larguraTexto(texto, tamanho) {
    return Array.from(texto).reduce((soma, ch) => soma + larguraCaractere(ch, tamanho), 0);
  }

  // Palavras maiores que a largura da página são divididas para não ultrapassar a margem
  function dividirPalavraLonga(palavra, tamanho, limite) {
    const partes = [];
    let parte = '';
    let largura = 0;
    for (const ch of palavra) {
      const larguraCh = larguraCaractere(ch, tamanho);
      if (parte && largura + larguraCh > limite) {
        partes.push(parte);
        parte = ch;
        largura = larguraCh;
      } else {
        parte += ch;
        largura += larguraCh;
      }
    }
    if (parte) partes.push(parte);
    return partes;
  }

  function quebrarLinhas(texto, tamanho) {
    const limite = LARGURA_TEXTO - 6;
    const espaco = larguraCaractere(' ', tamanho);
    const linhas = [];
    for (const paragrafo of String(texto).split(/\r?\n/)) {
      const palavras = paragrafo.trim().split(/\s+/).filter(Boolean);
      if (!palavras.length) {
        linhas.push('');
        continue;
      }
      let linha = '';
      let largura = 0;
      function fecharLinha() {
        if (linha) { linhas.push(linha); linha = ''; largura = 0; }
      }
      for (const palavraOriginal of palavras) {
        const partes = larguraTexto(palavraOriginal, tamanho) > limite
          ? dividirPalavraLonga(palavraOriginal, tamanho, limite)
          : [palavraOriginal];
        for (const palavra of partes) {
          const larguraPalavra = larguraTexto(palavra, tamanho);
          if (linha && largura + espaco + larguraPalavra > limite) fecharLinha();
          if (linha) {
            linha += ' ' + palavra;
            largura += espaco + larguraPalavra;
          } else {
            linha = palavra;
            largura = larguraPalavra;
          }
        }
      }
      fecharLinha();
    }
    return linhas;
  }

  // Pontuação tipográfica no código de bytes do WinAnsiEncoding
  const WINANSI = {
    '—': 0x97, '–': 0x96, '“': 0x93, '”': 0x94, '‘': 0x91, '’': 0x92,
    '…': 0x85, '•': 0x95, '€': 0x80, '™': 0x99, '\u00a0': 0x20
  };

  function codificarTextoPdf(texto) {
    let saida = '';
    for (const ch of String(texto)) {
      let byte = WINANSI[ch];
      if (byte === undefined) {
        const codigo = ch.codePointAt(0);
        byte = codigo >= 0x20 && codigo <= 0xFF ? codigo : 0x3F; // '?'
      }
      if (byte === 0x5C || byte === 0x28 || byte === 0x29) saida += '\\';
      saida += String.fromCharCode(byte);
    }
    return saida;
  }

  // Converte **negrito**, *itálico* e __sublinhado__ em trechos com fonte própria.
  // F1 normal, F2 negrito, F3 itálico, F4 negrito e itálico.
  function segmentosInline(texto, negrito = false, italico = false) {
    const partes = [];
    const padrao = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*)/g;
    let posicao = 0;
    let correspondencia;
    while ((correspondencia = padrao.exec(texto)) !== null) {
      if (correspondencia.index > posicao) {
        partes.push({ texto: texto.slice(posicao, correspondencia.index), negrito, italico });
      }
      const trecho = correspondencia[0];
      if (trecho.startsWith('**')) partes.push(...segmentosInline(trecho.slice(2, -2), true, italico));
      else if (trecho.startsWith('__')) partes.push(...segmentosInline(trecho.slice(2, -2), negrito, italico));
      else partes.push(...segmentosInline(trecho.slice(1, -1), negrito, true));
      posicao = padrao.lastIndex;
    }
    if (posicao < texto.length) partes.push({ texto: texto.slice(posicao), negrito, italico });
    return partes;
  }

  function fonteDe(segmento) {
    if (segmento.negrito) return segmento.italico ? 'F4' : 'F2';
    return segmento.italico ? 'F3' : 'F1';
  }

  function larguraPedaco(texto, tamanho, fonte) {
    const ajuste = fonte === 'F2' || fonte === 'F4' ? 1.07 : 1;
    return larguraTexto(texto, tamanho) * ajuste;
  }

  // Quebra os trechos em linhas, mantendo a fonte de cada palavra
  function quebrarFormatado(segmentos, tamanho, limite) {
    const espaco = larguraCaractere(' ', tamanho);
    const linhas = [];
    let atual = [];
    let larguraAtual = 0;
    let espacoPendente = false;

    function mesclar(pedacos) {
      const juntos = [];
      for (const p of pedacos) {
        const anterior = juntos[juntos.length - 1];
        if (anterior && anterior.fonte === p.fonte) anterior.texto += p.texto;
        else juntos.push({ ...p });
      }
      return juntos;
    }
    function fechar() {
      if (atual.length) linhas.push(mesclar(atual));
      atual = [];
      larguraAtual = 0;
    }

    for (const segmento of segmentos) {
      const fonte = fonteDe(segmento);
      for (const token of segmento.texto.split(/(\s+)/)) {
        if (!token) continue;
        if (/^\s+$/.test(token)) { espacoPendente = true; continue; }
        const partes = larguraPedaco(token, tamanho, fonte) > limite
          ? dividirPalavraLonga(token, tamanho, limite)
          : [token];
        partes.forEach((parte, indice) => {
          const largura = larguraPedaco(parte, tamanho, fonte);
          const usarEspaco = indice === 0 && espacoPendente && atual.length > 0;
          if (atual.length && larguraAtual + (usarEspaco ? espaco : 0) + largura > limite) fechar();
          if (usarEspaco && atual.length) {
            atual.push({ texto: ' ', fonte });
            larguraAtual += espaco;
          }
          atual.push({ texto: parte, fonte });
          larguraAtual += largura;
        });
        espacoPendente = false;
      }
    }
    fechar();
    return linhas;
  }

  function construirPdf(registros) {
    const paginas = [[]];
    let y = ALTURA_PAGINA - MARGEM;

    function novaPagina() {
      paginas.push([]);
      y = ALTURA_PAGINA - MARGEM;
    }

    function escreverLinha(linha, fonte, tamanho, cor) {
      if (y - ENTRELINHA < MARGEM) novaPagina();
      y -= ENTRELINHA;
      paginas[paginas.length - 1].push(
        `${cor} rg BT /${fonte} ${tamanho} Tf 1 0 0 1 ${MARGEM} ${y.toFixed(2)} Tm ` +
        `(${codificarTextoPdf(linha)}) Tj ET`
      );
    }

    function escrever(texto, opcoes) {
      const { fonte = 'F1', tamanho = 11, cor = '0 0 0' } = opcoes || {};
      for (const linha of quebrarLinhas(texto, tamanho)) {
        escreverLinha(linha, fonte, tamanho, cor);
      }
    }

    function escreverLinhaFormatada(pedacos, tamanho, cor, recuo, marcador) {
      if (y - ENTRELINHA < MARGEM) novaPagina();
      y -= ENTRELINHA;
      const comandos = paginas[paginas.length - 1];
      if (marcador) {
        comandos.push(`${cor} rg BT /F1 ${tamanho} Tf 1 0 0 1 ${MARGEM} ${y.toFixed(2)} Tm (${codificarTextoPdf(marcador)}) Tj ET`);
      }
      let x = MARGEM + recuo;
      for (const pedaco of pedacos) {
        comandos.push(
          `${cor} rg BT /${pedaco.fonte} ${tamanho} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm ` +
          `(${codificarTextoPdf(pedaco.texto)}) Tj ET`
        );
        x += larguraPedaco(pedaco.texto, tamanho, pedaco.fonte);
      }
    }

    // Corpo do registro com a mesma formatação do diário: títulos, citações, listas, negrito e itálico
    function escreverCorpo(texto) {
      const cinza = '0.30 0.42 0.53';
      for (const linha of String(texto || '').replace(/\r\n?/g, '\n').split('\n')) {
        const titulo = linha.match(/^#{1,6}\s+(.*)$/);
        const citacao = linha.match(/^\s*>\s?(.*)$/);
        const item = linha.match(/^\s*[-•]\s+(.*)$/);
        let conteudo = linha;
        let negrito = false;
        let italico = false;
        let tamanho = 11;
        let cor = '0 0 0';
        let recuo = 0;
        let marcador = null;
        if (titulo) { conteudo = titulo[1]; negrito = true; tamanho = 12; }
        else if (citacao) { conteudo = citacao[1]; italico = true; cor = cinza; }
        else if (item) { conteudo = item[1]; recuo = 14; marcador = '\u2022'; }

        if (!conteudo.trim()) {
          if (y - ENTRELINHA < MARGEM) novaPagina();
          y -= ENTRELINHA;
          continue;
        }
        const segmentos = segmentosInline(conteudo, negrito, italico);
        const linhas = quebrarFormatado(segmentos, tamanho, LARGURA_TEXTO - recuo - 6);
        linhas.forEach((pedacos, indice) => {
          escreverLinhaFormatada(pedacos, tamanho, cor, recuo, indice === 0 ? marcador : null);
        });
      }
    }

    function separador() {
      if (y - 24 < MARGEM) novaPagina();
      y -= 12;
      paginas[paginas.length - 1].push(
        `0.76 0.85 0.93 RG 0.6 w ${MARGEM} ${y.toFixed(2)} m ` +
        `${(LARGURA_PAGINA - MARGEM).toFixed(2)} ${y.toFixed(2)} l S`
      );
      y -= 12;
    }

    const azul = '0.06 0.21 0.38';
    const suave = '0.30 0.42 0.53';

    escrever('Diário AHSD — Superdotação & Autoconhecimento', { fonte: 'F2', tamanho: 15, cor: azul });
    escrever(`Exportado em ${formatarDataCurta(new Date().toISOString())} às ${formatarHora(new Date().toISOString())}`,
      { tamanho: 9, cor: suave });
    escrever('');
    separador();

    for (const r of registros) {
      const tipo = rotuloTipo(r.type);
      const cabecalho = `${formatarData(r.createdAt)} · ${formatarHora(r.createdAt)}`;
      escrever(`${cabecalho}${tipo ? ' — ' + tipo : ''}`, { fonte: 'F2', tamanho: 12, cor: azul });
      if (r.anchorQuestion) escrever('> ' + r.anchorQuestion, { tamanho: 10, cor: suave });
      escreverCorpo(r.text);
      if (r.sentimentos.length) {
        escrever(`Como estou me sentindo: ${r.sentimentos.join(', ')}`, { tamanho: 9.5, cor: suave });
      }
      if (r.mentes.length) {
        escrever(`Estou com a mente: ${r.mentes.join(', ')}`, { tamanho: 9.5, cor: suave });
      }
      separador();
    }

    // Monta os objetos do PDF com offsets exatos para a tabela xref
    const objetos = [];
    const adicionar = conteudo => { objetos.push(conteudo); return objetos.length; };
    const idNormal = adicionar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const idNegrito = adicionar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const idItalico = adicionar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>');
    const idNegritoItalico = adicionar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique /Encoding /WinAnsiEncoding >>');

    const idsPaginas = [];
    for (const comandos of paginas) {
      const stream = comandos.join('\n') + '\n';
      const idConteudo = adicionar(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
      idsPaginas.push(adicionar(
        `<< /Type /Page /Parent 0 0 R /MediaBox [0 0 ${LARGURA_PAGINA.toFixed(2)} ${ALTURA_PAGINA.toFixed(2)}] ` +
        `/Resources << /Font << /F1 ${idNormal} 0 R /F2 ${idNegrito} 0 R /F3 ${idItalico} 0 R /F4 ${idNegritoItalico} 0 R >> >> ` +
        `/Contents ${idConteudo} 0 R >>`
      ));
    }
    const idArvore = adicionar(
      `<< /Type /Pages /Kids [${idsPaginas.map(id => id + ' 0 R').join(' ')}] /Count ${idsPaginas.length} >>`
    );
    for (const id of idsPaginas) {
      objetos[id - 1] = objetos[id - 1].replace('/Parent 0 0 R', `/Parent ${idArvore} 0 R`);
    }
    const idCatalogo = adicionar(`<< /Type /Catalog /Pages ${idArvore} 0 R >>`);

    let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const offsets = [0];
    for (let i = 0; i < objetos.length; i++) {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${objetos[i]}\nendobj\n`;
    }
    const inicioXref = pdf.length;
    pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objetos.length; i++) {
      pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += `trailer\n<< /Size ${objetos.length + 1} /Root ${idCatalogo} 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;

    // Cada caractere do PDF tem código <= 255, então 1 caractere = 1 byte
    return Uint8Array.from(pdf, ch => ch.charCodeAt(0));
  }

  function exportarPdf() {
    const registros = listar().slice().reverse(); // ordem cronológica
    baixarArquivo(nomeArquivo('pdf'), construirPdf(registros), 'application/pdf');
    return registros.length;
  }

  return {
    listar, guardar, apagar, atualizar, contar,
    lerTema, salvarTema,
    formatarData, formatarDataCurta, formatarHora, rotuloTipo,
    exportarMd, exportarPdf, construirPdf
  };
})();

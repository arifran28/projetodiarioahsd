/* ==========================================================================
   app.js — interface e interações do Diário AHSD
   Quatro abas (Escrever, Espelho, Biblioteca, Sobre). Sem pop-ups, sem
   notificações, sem tarefas, metas, prazos ou sequências. O texto do usuário
   nunca é interpretado como HTML: a formatação digitada é convertida em nós
   DOM seguros (strong/em/u e blocos) ou inserida como nós de texto.
   ========================================================================== */

(function () {
  'use strict';

  const {
    VERSAO_APP, TIPOS, SENTIMENTOS, MENTES, TEMAS_LEITURAS,
    PERGUNTAS_ANCORA, LEITURAS
  } = window.DIARIO_CONTEUDO;
  const armazenamento = window.DIARIO_ARMAZENAMENTO;

  const $ = id => document.getElementById(id);

  // ---------- Estado apenas de interface (não persistido) ----------
  const estado = {
    aba: 'escrever',
    tipo: '',
    sentimentos: new Set(),
    mentes: new Set(),
    anca: null,
    ultimaAnca: null,
    filtroMente: '',
    filtroSentimento: '',
    temaLeitura: '',
    limiteVisiveis: 8,
    apagarPendente: null,
    edicao: null
  };

  // ---------- Utilitários de DOM ----------
  function el(tag, classe, texto) {
    const no = document.createElement(tag);
    if (classe) no.className = classe;
    if (texto !== undefined) no.textContent = texto;
    return no;
  }

  // Converte **negrito**, *itálico* e __sublinhado__ em nós DOM, sem innerHTML
  function textoFormatado(destino, texto) {
    const padrao = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*)/g;
    let posicao = 0;
    let correspondencia;
    while ((correspondencia = padrao.exec(texto)) !== null) {
      if (correspondencia.index > posicao) {
        destino.appendChild(document.createTextNode(texto.slice(posicao, correspondencia.index)));
      }
      const trecho = correspondencia[0];
      let no;
      let interno;
      if (trecho.startsWith('**')) {
        no = document.createElement('strong');
        interno = trecho.slice(2, -2);
      } else if (trecho.startsWith('__')) {
        no = document.createElement('u');
        interno = trecho.slice(2, -2);
      } else {
        no = document.createElement('em');
        interno = trecho.slice(1, -1);
      }
      textoFormatado(no, interno);
      destino.appendChild(no);
      posicao = padrao.lastIndex;
    }
    if (posicao < texto.length) {
      destino.appendChild(document.createTextNode(texto.slice(posicao)));
    }
  }

  // Renderiza um registro salvo respeitando títulos, citações e listas
  // digitados com os símbolos de formatação. Tudo é criado com nós DOM seguros.
  function anexarTextoFormatado(destino, texto) {
    const linhas = String(texto || '').replace(/\r\n?/g, '\n').split('\n');
    const ehTitulo = linha => /^#{1,6}\s+/.test(linha.trim());
    const ehCitacao = linha => /^\s*>/.test(linha);
    const ehItemLista = linha => /^\s*[-•]\s+/.test(linha);
    const ehEspecial = linha => ehTitulo(linha) || ehCitacao(linha) || ehItemLista(linha);

    function bloco(tag, classe, trechos) {
      const no = el(tag, classe);
      trechos.forEach((trecho, indice) => {
        if (indice > 0) no.appendChild(document.createElement('br'));
        textoFormatado(no, trecho);
      });
      destino.appendChild(no);
      return no;
    }

    let indice = 0;
    while (indice < linhas.length) {
      const linha = linhas[indice];
      if (!linha.trim()) { indice++; continue; }

      if (ehTitulo(linha)) {
        bloco('h3', 'registro__titulo-formatado', [linha.trim().replace(/^#{1,6}\s+/, '')]);
        indice++;
        continue;
      }

      if (ehCitacao(linha)) {
        const trechos = [];
        while (indice < linhas.length && ehCitacao(linhas[indice])) {
          trechos.push(linhas[indice].replace(/^\s*>\s?/, ''));
          indice++;
        }
        bloco('blockquote', 'registro__citacao', trechos);
        continue;
      }

      if (ehItemLista(linha)) {
        const lista = el('ul', 'registro__lista');
        while (indice < linhas.length && ehItemLista(linhas[indice])) {
          const item = el('li');
          textoFormatado(item, linhas[indice].replace(/^\s*[-•]\s+/, ''));
          lista.appendChild(item);
          indice++;
        }
        destino.appendChild(lista);
        continue;
      }

      const trechos = [];
      while (indice < linhas.length && linhas[indice].trim() && !ehEspecial(linhas[indice])) {
        trechos.push(linhas[indice]);
        indice++;
      }
      bloco('p', '', trechos);
    }
  }

  // Editor em tempo real: a prévia formatada fica sob o textarea (cujo texto
  // é transparente), preservando linha a linha o que está sendo digitado.
  function anexarTextoEditor(destino, texto) {
    const linhas = String(texto || '').replace(/\r\n?/g, '\n').split('\n');
    linhas.forEach((linha, indice) => {
      if (indice > 0) destino.appendChild(document.createElement('br'));
      if (!linha.trim()) return;
      const titulo = linha.trim().match(/^#{1,6}\s+(.*)$/);
      const citacao = linha.match(/^\s*>\s?(.*)$/);
      const item = linha.match(/^\s*[-•]\s+(.*)$/);
      let no;
      if (titulo) {
        no = el('span', 'editor-titulo');
        textoFormatado(no, titulo[1]);
      } else if (item) {
        no = el('span', 'editor-item');
        no.appendChild(document.createTextNode('• '));
        textoFormatado(no, item[1]);
      } else if (citacao && /^\s*>/.test(linha)) {
        no = el('span', 'editor-citacao');
        textoFormatado(no, citacao[1]);
      } else {
        no = el('span', '');
        textoFormatado(no, linha);
      }
      destino.appendChild(no);
    });
  }

  function inicializarEditorFormatado(wrap) {
    if (!wrap) return null;
    const previa = wrap.querySelector('.editor-previa');
    const area = wrap.querySelector('textarea');
    if (!previa || !area) return null;
    previa.setAttribute('aria-hidden', 'true');
    function renderizar() {
      previa.replaceChildren();
      anexarTextoEditor(previa, area.value);
      previa.scrollTop = area.scrollTop;
    }
    area.addEventListener('input', renderizar);
    area.addEventListener('scroll', () => { previa.scrollTop = area.scrollTop; });
    renderizar();
    return renderizar;
  }

  function criarChip(rotulo, pressionado, aoClicar, classeExtra) {
    const botao = el('button', 'chip' + (classeExtra ? ' ' + classeExtra : ''), rotulo);
    botao.type = 'button';
    botao.setAttribute('aria-pressed', String(pressionado));
    botao.addEventListener('click', aoClicar);
    return botao;
  }

  // ---------- Tema claro / escuro ----------
  function aplicarTema(tema) {
    document.documentElement.dataset.tema = tema;
    const escuro = tema === 'escuro';
    $('alternar-tema').querySelector('.botao-tema__icone').textContent = escuro ? '☀' : '☾';
    $('alternar-tema').querySelector('.botao-tema__rotulo').textContent = escuro ? 'Modo claro' : 'Modo escuro';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', escuro ? '#0e1b2a' : '#a9cff0');
  }

  function inicializarTema() {
    const salvo = armazenamento.lerTema();
    const preferido = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'escuro' : 'claro';
    aplicarTema(salvo === 'claro' || salvo === 'escuro' ? salvo : preferido);

    $('alternar-tema').addEventListener('click', () => {
      const proximo = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
      aplicarTema(proximo);
      armazenamento.salvarTema(proximo);
    });
  }

  // ---------- Navegação de quatro abas ----------
  function ativarAba(nome) {
    // Sai da confirmação de exclusão ao mudar de aba, para não deixar um
    // "Confirmar apagar" pendente quando a pessoa voltar ao Espelho.
    if (estado.apagarPendente || estado.edicao) {
      estado.apagarPendente = null;
      estado.edicao = null;
      renderizarRegistros();
    }
    estado.aba = nome;
    for (const aba of document.querySelectorAll('.aba')) {
      const ativa = aba.dataset.aba === nome;
      aba.setAttribute('aria-selected', String(ativa));
      aba.tabIndex = ativa ? 0 : -1;
      $('painel-' + aba.dataset.aba).hidden = !ativa;
    }
    // Cada abertura de aba começa no topo, sem animação e sem depender de scroll suave
    window.scrollTo(0, 0);
    if (nome === 'espelho') renderizarEspelho();
  }

  function inicializarAbas() {
    const abas = Array.from(document.querySelectorAll('.aba'));
    abas.forEach((aba, indice) => {
      aba.addEventListener('click', () => ativarAba(aba.dataset.aba));
      aba.addEventListener('keydown', evento => {
        let alvo = null;
        if (evento.key === 'ArrowRight') alvo = abas[(indice + 1) % abas.length];
        if (evento.key === 'ArrowLeft') alvo = abas[(indice - 1 + abas.length) % abas.length];
        if (evento.key === 'Home') alvo = abas[0];
        if (evento.key === 'End') alvo = abas[abas.length - 1];
        if (alvo) {
          evento.preventDefault();
          ativarAba(alvo.dataset.aba);
          alvo.focus();
        }
      });
    });
  }

  // ---------- A. Escrever ----------
  function renderizarSelecoesEscrever() {
    const linhaTipos = $('tipos-registro');
    linhaTipos.replaceChildren();
    for (const tipo of TIPOS) {
      linhaTipos.appendChild(criarChip(tipo.rotulo, estado.tipo === tipo.id, () => {
        // Um clique seleciona; clicar de novo desmarca.
        estado.tipo = estado.tipo === tipo.id ? '' : tipo.id;
        renderizarSelecoesEscrever();
        atualizarBotaoGuardar();
      }));
    }

    const linhaSentimentos = $('sentimentos');
    linhaSentimentos.replaceChildren();
    for (const sentimento of SENTIMENTOS) {
      linhaSentimentos.appendChild(criarChip(sentimento, estado.sentimentos.has(sentimento), () => {
        if (estado.sentimentos.has(sentimento)) estado.sentimentos.delete(sentimento);
        else estado.sentimentos.add(sentimento);
        renderizarSelecoesEscrever();
        atualizarBotaoGuardar();
      }));
    }

    const linhaMentes = $('mentes');
    linhaMentes.replaceChildren();
    for (const mente of MENTES) {
      linhaMentes.appendChild(criarChip(mente, estado.mentes.has(mente), () => {
        if (estado.mentes.has(mente)) estado.mentes.delete(mente);
        else estado.mentes.add(mente);
        renderizarSelecoesEscrever();
        atualizarBotaoGuardar();
      }));
    }
  }

  function sortearAnca() {
    const disponiveis = PERGUNTAS_ANCORA.filter(p => p !== estado.ultimaAnca);
    const escolhida = disponiveis[Math.floor(Math.random() * disponiveis.length)];
    estado.ultimaAnca = escolhida;
    estado.anca = escolhida;
    $('anca-texto').textContent = escolhida;
    $('anca-bloco').hidden = false;
  }

  function dispensarAnca() {
    estado.anca = null;
    $('anca-bloco').hidden = true;
  }

  function motivoBloqueioGuardar() {
    if (!$('texto-livre').value.trim()) return 'Escreva algo antes de guardar.';
    if (!estado.tipo) return 'Escolha um tipo de registro para guardar.';
    if (estado.sentimentos.size === 0) return 'Escolha pelo menos um sentimento para guardar.';
    if (estado.mentes.size === 0) return 'Escolha pelo menos um estado da mente para guardar.';
    return '';
  }

  function atualizarBotaoGuardar() {
    $('guardar-registro').disabled = Boolean(motivoBloqueioGuardar());
  }

  function guardarRegistro() {
    const bloqueio = motivoBloqueioGuardar();
    if (bloqueio) {
      $('status-salvamento').textContent = bloqueio;
      return;
    }

    const criado = armazenamento.guardar({
      text: $('texto-livre').value,
      type: estado.tipo,
      sentimentos: Array.from(estado.sentimentos),
      mentes: Array.from(estado.mentes),
      anchorQuestion: estado.anca,
      createdAt: dataDoRegistro()
    });

    if (!criado) {
      $('status-salvamento').textContent = 'Não foi possível guardar neste navegador.';
      return;
    }

    // Limpa a folha sem perguntas nem confirmações (e atualiza a prévia)
    $('texto-livre').value = '';
    $('texto-livre').dispatchEvent(new Event('input', { bubbles: true }));
    seletorEscrever.definir(dataLocalParaCampo(new Date()));
    estado.tipo = '';
    estado.sentimentos.clear();
    estado.mentes.clear();
    dispensarAnca();
    renderizarSelecoesEscrever();
    atualizarBotaoGuardar();
    $('status-salvamento').textContent = 'Guardado às ' + armazenamento.formatarHora(criado.createdAt) + '.';

    // Mantém Espelho em dia com o novo registro
    renderizarEspelho();
  }

  // Data no formato AAAA-MM-DD, no fuso local (usada pelo campo de data)
  function dataLocalParaCampo(data) {
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${data.getFullYear()}-${mes}-${dia}`;
  }

  // Mantém a hora do registro original quando só a data muda
  function dataComHoraDoRegistro(valor, isoOriginal) {
    const original = new Date(isoOriginal);
    if (!valor || valor === dataLocalParaCampo(original)) return isoOriginal;
    const [ano, mes, dia] = valor.split('-').map(Number);
    return new Date(ano, mes - 1, dia, original.getHours(), original.getMinutes(), original.getSeconds()).toISOString();
  }

  // Soma dias ou meses a uma data AAAA-MM-DD (o mês mantém o dia quando possível)
  function partesDaData(valor) {
    const [ano, mes, dia] = valor.split('-').map(Number);
    return { ano, mes, dia };
  }

  const ALTURA_ITEM_ROLETA = 44;
  const ANO_MINIMO_ROLETA = 1900;
  const ANO_MAXIMO_ROLETA = 2100;
  const MESES_ROLETA = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
  ];

  // Uma coluna da roleta: rola até um item, que fica centralizado e selecionado
  function criarColunaRoleta(rotulo, aoEscolher) {
    const coluna = el('div', 'roleta__coluna');
    coluna.setAttribute('role', 'listbox');
    coluna.setAttribute('aria-label', rotulo);
    coluna.tabIndex = 0;
    let quantidade = 0;
    let indice = 0;

    function marcar() {
      Array.from(coluna.children).forEach((item, i) => {
        item.setAttribute('aria-selected', String(i === indice));
      });
    }

    function posicionar(novoIndice) {
      indice = Math.max(0, Math.min(quantidade - 1, novoIndice));
      coluna.scrollTop = indice * ALTURA_ITEM_ROLETA;
      // Repete depois de anexar ao documento, quando a rolagem já pode ser aplicada
      requestAnimationFrame(() => { coluna.scrollTop = indice * ALTURA_ITEM_ROLETA; });
      marcar();
    }

    function escolher(novoIndice, suave) {
      const alvo = Math.max(0, Math.min(quantidade - 1, novoIndice));
      if (alvo === indice && suave) return;
      posicionar(alvo);
      if (aoEscolher) aoEscolher(indice);
    }

    function renderizar(rotulos, indiceInicial) {
      quantidade = rotulos.length;
      coluna.replaceChildren();
      rotulos.forEach((rotuloItem, i) => {
        const item = el('div', 'roleta__item', rotuloItem);
        item.setAttribute('role', 'option');
        item.addEventListener('click', () => escolher(i, false));
        coluna.appendChild(item);
      });
      posicionar(indiceInicial);
    }

    coluna.addEventListener('scroll', () => {
      const novo = Math.max(0, Math.min(quantidade - 1, Math.round(coluna.scrollTop / ALTURA_ITEM_ROLETA)));
      if (novo !== indice && quantidade) {
        indice = novo;
        marcar();
        if (aoEscolher) aoEscolher(indice);
      }
    });
    coluna.addEventListener('keydown', evento => {
      if (evento.key === 'ArrowDown') { evento.preventDefault(); escolher(indice + 1, false); }
      else if (evento.key === 'ArrowUp') { evento.preventDefault(); escolher(indice - 1, false); }
    });

    return {
      elemento: coluna,
      renderizar,
      posicionar,
      quantidade: () => quantidade
    };
  }

  function formatarDataCurta(valor) {
    const { ano, mes, dia } = partesDaData(valor);
    return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
  }

  // Caixa com a data; ao clicar, abre a roleta compacta (dia, mês e ano)
  function criarSeletorData(valorInicial, aoMudar) {
    const partes = partesDaData(valorInicial);
    let ano = partes.ano;
    let mes = partes.mes;
    let dia = partes.dia;
    const area = el('div', 'seletor-data');
    const caixa = el('button', 'seletor-data__caixa');
    caixa.type = 'button';
    caixa.setAttribute('aria-expanded', 'false');
    const painel = el('div', 'seletor-data__painel');
    painel.hidden = true;
    const roleta = el('div', 'roleta');

    function valorAtual() {
      return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    }
    function diasDoMes() {
      return new Date(ano, mes, 0).getDate();
    }
    function atualizarCaixa() {
      caixa.textContent = formatarDataCurta(valorAtual());
    }
    function emitir() {
      atualizarCaixa();
      if (aoMudar) aoMudar(valorAtual());
    }
    function ajustarDias() {
      const total = diasDoMes();
      if (dia > total) dia = total;
      const rotulos = Array.from({ length: total }, (_, i) => String(i + 1));
      if (colDia.quantidade() !== total) colDia.renderizar(rotulos, dia - 1);
      else colDia.posicionar(dia - 1);
    }

    const colDia = criarColunaRoleta('Dia', indice => { dia = indice + 1; emitir(); });
    const colMes = criarColunaRoleta('Mês', indice => { mes = indice + 1; ajustarDias(); emitir(); });
    const colAno = criarColunaRoleta('Ano', indice => { ano = ANO_MINIMO_ROLETA + indice; ajustarDias(); emitir(); });

    colMes.renderizar(MESES_ROLETA, mes - 1);
    const anos = Array.from({ length: ANO_MAXIMO_ROLETA - ANO_MINIMO_ROLETA + 1 }, (_, i) => String(ANO_MINIMO_ROLETA + i));
    colAno.renderizar(anos, ano - ANO_MINIMO_ROLETA);
    colDia.renderizar(Array.from({ length: diasDoMes() }, (_, i) => String(i + 1)), dia - 1);

    roleta.appendChild(colDia.elemento);
    roleta.appendChild(colMes.elemento);
    roleta.appendChild(colAno.elemento);

    const acoes = el('div', 'seletor-data__acoes');
    const botaoHoje = el('button', 'botao-discreto seletor-data__botao', 'Hoje');
    botaoHoje.type = 'button';
    botaoHoje.addEventListener('click', () => definir(dataLocalParaCampo(new Date()), true));
    const botaoPronto = el('button', 'botao-principal seletor-data__botao', 'Pronto');
    botaoPronto.type = 'button';
    botaoPronto.addEventListener('click', fechar);
    acoes.appendChild(botaoHoje);
    acoes.appendChild(botaoPronto);

    painel.appendChild(roleta);
    painel.appendChild(acoes);
    area.appendChild(caixa);
    area.appendChild(painel);

    function abrir() {
      painel.hidden = false;
      caixa.setAttribute('aria-expanded', 'true');
      ajustarDias();
      colMes.posicionar(mes - 1);
      colAno.posicionar(ano - ANO_MINIMO_ROLETA);
      document.addEventListener('pointerdown', aoClicarFora);
      document.addEventListener('keydown', aoTeclar);
    }
    function fechar() {
      painel.hidden = true;
      caixa.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', aoClicarFora);
      document.removeEventListener('keydown', aoTeclar);
    }
    function aoClicarFora(evento) {
      if (!area.contains(evento.target)) fechar();
    }
    function aoTeclar(evento) {
      if (evento.key === 'Escape') fechar();
    }
    caixa.addEventListener('click', () => (painel.hidden ? abrir() : fechar()));

    function definir(novo, emitirMudanca) {
      const p = partesDaData(novo);
      ano = p.ano;
      mes = p.mes;
      dia = p.dia;
      colMes.posicionar(mes - 1);
      colAno.posicionar(ano - ANO_MINIMO_ROLETA);
      ajustarDias();
      if (emitirMudanca) emitir();
      else atualizarCaixa();
    }

    atualizarCaixa();
    return {
      elemento: area,
      valor: valorAtual,
      definir: novo => definir(novo, false)
    };
  }

  let seletorEscrever = null;

  // Data escolhida com a hora atual; sem escolha, vale o momento de agora
  function dataDoRegistro() {
    return dataComHoraDoRegistro(seletorEscrever ? seletorEscrever.valor() : '', new Date().toISOString());
  }

  function inicializarEscrever() {
    seletorEscrever = criarSeletorData(dataLocalParaCampo(new Date()));
    $('seletor-data-registro').replaceWith(seletorEscrever.elemento);
    seletorEscrever.elemento.id = 'seletor-data-registro';

    renderizarSelecoesEscrever();
    atualizarBotaoGuardar();

    inicializarEditorFormatado(document.querySelector('.editor-formatado--folha'));
    $('texto-livre').addEventListener('input', atualizarBotaoGuardar);
    $('me-de-pergunta').addEventListener('click', sortearAnca);
    $('anca-outra').addEventListener('click', sortearAnca);
    $('anca-dispensar').addEventListener('click', dispensarAnca);
    $('guardar-registro').addEventListener('click', guardarRegistro);
  }

  // ---------- B. Espelho ----------
  function renderizarResumo() {
    const contagemTipos = armazenamento.contar('type');
    const lista = $('distribuicao-tipos');
    lista.replaceChildren();

    for (const tipo of TIPOS) {
      const item = el('li');
      item.appendChild(document.createTextNode(tipo.rotulo));
      item.appendChild(el('span', 'distribuicao__numero', String(contagemTipos.get(tipo.id) || 0)));
      lista.appendChild(item);
    }
  }

  // Lista ordenada de recorrências para um campo; clique aplica o filtro correspondente
  function renderizarRecorrencias(contagem, destino, filtroAlvo) {
    destino.replaceChildren();
    const pares = Array.from(contagem.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
    if (!pares.length) {
      destino.appendChild(el('span', 'nota-discreta', 'Nada registrado ainda.'));
      return;
    }

    for (const [valor, total] of pares) {
      const ativo = estado[filtroAlvo] === valor;
      destino.appendChild(criarChip(valor + ' · ' + total, ativo, () => {
        estado[filtroAlvo] = ativo ? '' : valor;
        estado.limiteVisiveis = 8;
        atualizarFiltrosEspelho();
        renderizarRegistros();
      }, 'chip--contagem'));
    }
  }

  function preencherSelect(select, rotuloTodos, valores, selecionado) {
    select.replaceChildren();
    const opcaoTodos = el('option', '', rotuloTodos);
    opcaoTodos.value = '';
    select.appendChild(opcaoTodos);
    for (const valor of valores) {
      const opcao = el('option', '', valor);
      opcao.value = valor;
      select.appendChild(opcao);
    }
    select.value = valores.includes(selecionado) ? selecionado : '';
  }

  function atualizarFiltrosEspelho() {
    const mentesPresentes = Array.from(armazenamento.contar('mentes', true).keys())
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const sentimentosPresentes = Array.from(armazenamento.contar('sentimentos', true).keys())
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));

    preencherSelect($('filtro-mente'), 'Todas as mentes', mentesPresentes, estado.filtroMente);
    preencherSelect($('filtro-sentimento'), 'Todos os sentimentos', sentimentosPresentes, estado.filtroSentimento);
    estado.filtroMente = $('filtro-mente').value;
    estado.filtroSentimento = $('filtro-sentimento').value;
    $('limpar-filtros').hidden = !estado.filtroMente && !estado.filtroSentimento;

    renderizarRecorrencias(armazenamento.contar('mentes', true), $('recorrencia-mentes'), 'filtroMente');
    renderizarRecorrencias(armazenamento.contar('sentimentos', true), $('recorrencia-sentimentos'), 'filtroSentimento');
  }

  function iniciarEdicaoRegistro(registro) {
    estado.apagarPendente = null;
    estado.edicao = {
      id: registro.id,
      data: dataLocalParaCampo(new Date(registro.createdAt)),
      texto: registro.text,
      tipo: registro.type,
      sentimentos: new Set(registro.sentimentos),
      mentes: new Set(registro.mentes)
    };
    renderizarRegistros();
    const campo = Array.from(document.querySelectorAll('[data-editar-texto]'))
      .find(no => no.dataset.editarTexto === registro.id);
    if (campo) {
      campo.focus();
      campo.setSelectionRange(campo.value.length, campo.value.length);
    }
  }

  function criarCartaoRegistro(registro) {
    const cartao = el('article', 'registro');
    const meta = el('div', 'registro__meta');
    meta.appendChild(el('span', 'registro__data',
      armazenamento.formatarData(registro.createdAt) + ' · ' + armazenamento.formatarHora(registro.createdAt)));
    const tipo = armazenamento.rotuloTipo(registro.type);
    if (tipo) meta.appendChild(el('span', 'registro__tipo', tipo));
    cartao.appendChild(meta);

    if (registro.anchorQuestion) {
      cartao.appendChild(el('blockquote', 'registro__anca', registro.anchorQuestion));
    }

    const editando = Boolean(estado.edicao && estado.edicao.id === registro.id);
    if (editando) {
      const edicao = el('div', 'registro__edicao');
      edicao.appendChild(el('p', 'grupo__rotulo', 'Data do registro'));
      const seletorData = criarSeletorData(estado.edicao.data, valor => { estado.edicao.data = valor; });
      edicao.appendChild(seletorData.elemento);
      const campo = el('textarea', 'registro__editar-texto editor-texto');
      campo.value = estado.edicao.texto;
      campo.rows = 7;
      campo.spellcheck = true;
      campo.dataset.editarTexto = registro.id;
      campo.setAttribute('aria-label', 'Editar texto do registro');
      campo.addEventListener('input', () => { estado.edicao.texto = campo.value; });
      const wrapEditor = el('div', 'editor-formatado editor-formatado--edicao');
      wrapEditor.appendChild(el('div', 'editor-previa'));
      wrapEditor.appendChild(campo);
      edicao.appendChild(el('p', 'dica-formatacao', 'Para formatar, use **negrito**, *itálico* ou - lista.'));
      edicao.appendChild(wrapEditor);
      inicializarEditorFormatado(wrapEditor);

      function criarGrupoEdicao(rotulo, opcoes, estaSelecionado, aoAlternar) {
        const grupo = el('div', 'registro__grupo-edicao');
        grupo.appendChild(el('p', 'grupo__rotulo', rotulo));
        const linha = el('div', 'chip-linha');
        const botoes = [];
        for (const opcao of opcoes) {
          const botao = criarChip(opcao.rotulo, estaSelecionado(opcao), () => {
            aoAlternar(opcao);
            for (const item of botoes) {
              item.botao.setAttribute('aria-pressed', String(estaSelecionado(item.opcao)));
            }
          });
          botoes.push({ botao, opcao });
          linha.appendChild(botao);
        }
        grupo.appendChild(linha);
        return grupo;
      }

      edicao.appendChild(criarGrupoEdicao(
        'Tipo de registro',
        TIPOS.map(t => ({ valor: t.id, rotulo: t.rotulo })),
        opcao => estado.edicao.tipo === opcao.valor,
        opcao => { estado.edicao.tipo = estado.edicao.tipo === opcao.valor ? '' : opcao.valor; }
      ));
      edicao.appendChild(criarGrupoEdicao(
        'Como estou me sentindo',
        SENTIMENTOS.map(valor => ({ valor, rotulo: valor })),
        opcao => estado.edicao.sentimentos.has(opcao.valor),
        opcao => {
          if (estado.edicao.sentimentos.has(opcao.valor)) estado.edicao.sentimentos.delete(opcao.valor);
          else estado.edicao.sentimentos.add(opcao.valor);
        }
      ));
      edicao.appendChild(criarGrupoEdicao(
        'Estou com a mente',
        MENTES.map(valor => ({ valor, rotulo: valor })),
        opcao => estado.edicao.mentes.has(opcao.valor),
        opcao => {
          if (estado.edicao.mentes.has(opcao.valor)) estado.edicao.mentes.delete(opcao.valor);
          else estado.edicao.mentes.add(opcao.valor);
        }
      ));

      const status = el('p', 'registro__status');
      status.setAttribute('role', 'status');
      const acoes = el('div', 'registro__edicao-acoes');
      const salvar = el('button', 'botao-principal', 'Salvar alterações');
      salvar.type = 'button';
      salvar.addEventListener('click', () => {
        const atualizado = armazenamento.atualizar(registro.id, {
          text: campo.value,
          type: estado.edicao.tipo,
          sentimentos: Array.from(estado.edicao.sentimentos),
          mentes: Array.from(estado.edicao.mentes),
          createdAt: dataComHoraDoRegistro(estado.edicao.data, registro.createdAt)
        });
        if (!atualizado) {
          status.textContent = 'Não foi possível salvar. Mantenha texto, tipo, sentimento e mente preenchidos.';
          return;
        }
        estado.edicao = null;
        estado.apagarPendente = null;
        renderizarEspelho();
      });
      const cancelarEdicao = el('button', 'botao-discreto', 'Cancelar edição');
      cancelarEdicao.type = 'button';
      cancelarEdicao.addEventListener('click', () => {
        estado.edicao = null;
        renderizarRegistros();
      });
      acoes.appendChild(salvar);
      acoes.appendChild(cancelarEdicao);
      edicao.appendChild(acoes);
      edicao.appendChild(status);
      cartao.appendChild(edicao);
      return cartao;
    }

    const corpo = el('div', 'registro__texto registro__texto-formatado');
    anexarTextoFormatado(corpo, registro.text);
    cartao.appendChild(corpo);

    if (registro.mentes.length || registro.sentimentos.length) {
      const etiquetas = el('div', 'registro__etiquetas');
      for (const mente of registro.mentes) etiquetas.appendChild(el('span', 'etiqueta etiqueta--mente', mente));
      for (const sentimento of registro.sentimentos) {
        etiquetas.appendChild(el('span', 'etiqueta etiqueta--sentimento', sentimento));
      }
      cartao.appendChild(etiquetas);
    }

    // Edição e exclusão inline em cada registro salvo; apagar pede confirmação
    const rodape = el('div', 'registro__rodape');
    const acoes = el('div', 'registro__acoes');
    const pendente = estado.apagarPendente === registro.id;

    if (pendente) {
      rodape.appendChild(el('span', 'registro__confirmacao', 'Apagar este registro?'));
    } else {
      const editar = el('button', 'link-discreto registro__acao registro__editar', 'Editar');
      editar.type = 'button';
      editar.addEventListener('click', () => iniciarEdicaoRegistro(registro));
      acoes.appendChild(editar);
    }

    const apagar = el('button', 'link-discreto registro__acao registro__apagar',
      pendente ? 'Confirmar apagar' : 'Apagar');
    apagar.type = 'button';
    apagar.addEventListener('click', () => {
      if (estado.apagarPendente === registro.id) {
        if (armazenamento.apagar(registro.id)) {
          estado.apagarPendente = null;
          estado.edicao = null;
          renderizarEspelho();
        }
      } else {
        estado.apagarPendente = registro.id;
        renderizarRegistros();
      }
    });
    acoes.appendChild(apagar);

    if (pendente) {
      const cancelar = el('button', 'link-discreto registro__acao registro__apagar', 'Cancelar');
      cancelar.type = 'button';
      cancelar.addEventListener('click', () => {
        estado.apagarPendente = null;
        renderizarRegistros();
      });
      acoes.appendChild(cancelar);
    }
    rodape.appendChild(acoes);
    cartao.appendChild(rodape);
    return cartao;
  }

  function renderizarRegistros() {
    const lista = $('lista-registros');
    lista.replaceChildren();

    const todos = armazenamento.listar();
    const filtrados = todos.filter(r =>
      (!estado.filtroMente || r.mentes.includes(estado.filtroMente)) &&
      (!estado.filtroSentimento || r.sentimentos.includes(estado.filtroSentimento))
    );

    const filtroAtivo = Boolean(estado.filtroMente || estado.filtroSentimento);
    if (filtroAtivo) {
      $('contagem-filtrada').textContent = filtrados.length === 0
        ? 'Nenhum registro com esse filtro.'
        : filtrados.length + (filtrados.length === 1 ? ' registro encontrado' : ' registros encontrados') +
          ' de ' + todos.length + '.';
    } else {
      $('contagem-filtrada').textContent = todos.length === 1
        ? '1 registro' : todos.length + ' registros';
    }

    const visiveis = filtrados.slice(0, estado.limiteVisiveis);
    for (const registro of visiveis) lista.appendChild(criarCartaoRegistro(registro));

    $('mostrar-mais').hidden = filtrados.length <= visiveis.length;
  }

  function renderizarEspelho() {
    const registros = armazenamento.listar();
    $('espelho-vazio').hidden = registros.length > 0;
    $('espelho-conteudo').hidden = registros.length === 0;
    if (!registros.length) return;

    renderizarResumo();
    atualizarFiltrosEspelho();
    renderizarRegistros();
  }

  function inicializarEspelho() {
    const aoMudarFiltro = campo => evento => {
      estado[campo] = evento.target.value;
      estado.limiteVisiveis = 8;
      atualizarFiltrosEspelho();
      renderizarRegistros();
    };

    $('filtro-mente').addEventListener('change', aoMudarFiltro('filtroMente'));
    $('filtro-sentimento').addEventListener('change', aoMudarFiltro('filtroSentimento'));

    $('limpar-filtros').addEventListener('click', () => {
      estado.filtroMente = '';
      estado.filtroSentimento = '';
      estado.limiteVisiveis = 8;
      renderizarEspelho();
    });

    $('mostrar-mais').addEventListener('click', () => {
      estado.limiteVisiveis += 8;
      renderizarRegistros();
    });

    $('exportar-md').addEventListener('click', () => {
      const total = armazenamento.exportarMd();
      $('status-exportacao').textContent = 'Cópia .md baixada (' + total + (total === 1 ? ' registro' : ' registros') + ').';
    });

    $('exportar-pdf').addEventListener('click', () => {
      const total = armazenamento.exportarPdf();
      $('status-exportacao').textContent = 'Cópia .pdf baixada (' + total + (total === 1 ? ' registro' : ' registros') + ').';
    });
  }

  // ---------- C. Biblioteca ----------
  function criarCartaoLeitura(leitura) {
    const detalhes = el('details', 'leitura');
    const resumo = el('summary');
    const esquerda = el('div');
    esquerda.appendChild(el('span', 'leitura__titulo', leitura.titulo));
    esquerda.appendChild(el('span', 'leitura__resumo', leitura.subtitulo));
    resumo.appendChild(esquerda);

    const direita = el('div', 'leitura__lado');
    direita.appendChild(el('span', '', '~' + leitura.minutos + ' min'));
    direita.appendChild(el('span', 'leitura__sinal'));
    resumo.appendChild(direita);
    detalhes.appendChild(resumo);

    const corpo = el('div', 'leitura__corpo');
    for (const paragrafo of leitura.paragrafos) {
      const p = el('p');
      textoFormatado(p, paragrafo);
      corpo.appendChild(p);
    }

    // Referências opcionais (links externos), renderizadas sem innerHTML.
    if (Array.isArray(leitura.referencias) && leitura.referencias.length) {
      const blocoRef = el('div', 'leitura__referencias');
      blocoRef.appendChild(el('p', 'leitura__referencias-titulo', 'Referências:'));
      const listaRef = el('ul', 'leitura__referencias-lista');
      for (const ref of leitura.referencias) {
        if (!ref || !ref.url) continue;
        const item = el('li');
        const link = document.createElement('a');
        link.className = 'leitura__referencia-link';
        link.textContent = ref.rotulo || ref.url;
        link.href = ref.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        item.appendChild(link);
        listaRef.appendChild(item);
      }
      if (listaRef.childNodes.length) {
        blocoRef.appendChild(listaRef);
        corpo.appendChild(blocoRef);
      }
    }

    detalhes.appendChild(corpo);
    return detalhes;
  }

  function renderizarTemasLeituras() {
    const linha = $('temas-leituras');
    linha.replaceChildren();
    for (const tema of TEMAS_LEITURAS) {
      linha.appendChild(criarChip(tema, estado.temaLeitura === tema, () => {
        estado.temaLeitura = estado.temaLeitura === tema ? '' : tema;
        renderizarTemasLeituras();
        renderizarLeituras();
      }));
    }
  }

  function renderizarLeituras() {
    const lista = $('lista-leituras');
    lista.replaceChildren();

    for (const leitura of LEITURAS) {
      if (!estado.temaLeitura || leitura.temas.includes(estado.temaLeitura)) {
        lista.appendChild(criarCartaoLeitura(leitura));
      }
    }
  }

  function inicializarBiblioteca() {
    renderizarTemasLeituras();
    renderizarLeituras();
  }

  // ---------- D. Sobre ----------
  async function copiarTexto(texto) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texto);
        return true;
      }
    } catch (_) { /* tenta a alternativa abaixo */ }

    try {
      const campo = el('textarea', 'oculto');
      campo.value = texto;
      document.body.appendChild(campo);
      campo.select();
      const copiado = document.execCommand('copy');
      campo.remove();
      return copiado;
    } catch (_) {
      return false;
    }
  }

  function inicializarSobre() {
    $('copiar-email').addEventListener('click', async () => {
      const ok = await copiarTexto($('email-contato').textContent.trim());
      $('status-email').textContent = ok ? 'E-mail copiado.' : 'Não foi possível copiar; selecione e copie o e-mail acima.';
    });
  }

  // ---------- Verificação de nova versão na origem ----------
  // A cada abertura (ou retorno à aba), consulta versao.json direto na origem.
  // Se houver versão mais recente, mostra um aviso inline na primeira página.
  let ultimaVerificacao = 0;

  function versaoEhMaior(remota, local) {
    const a = String(remota).split('.').map(parte => parseInt(parte, 10));
    const b = String(local).split('.').map(parte => parseInt(parte, 10));
    if (a.some(Number.isNaN) || b.some(Number.isNaN)) return String(remota) !== String(local);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] || 0;
      const y = b[i] || 0;
      if (x !== y) return x > y;
    }
    return false;
  }

  async function verificarAtualizacao() {
    const agora = Date.now();
    if (agora - ultimaVerificacao < 60000) return; // evita consultas repetidas em segundos
    ultimaVerificacao = agora;
    try {
      const resposta = await fetch('./versao.json', { cache: 'no-store' });
      if (!resposta.ok) return;
      const dados = await resposta.json();
      if (dados && typeof dados.versao === 'string' && versaoEhMaior(dados.versao, VERSAO_APP)) {
        $('aviso-atualizacao').hidden = false;
      }
    } catch (_) {
      // Sem conexão ou origem indisponível: nenhum aviso é mostrado.
    }
  }

  async function aplicarAtualizacao() {
    const botao = $('botao-atualizar');
    botao.disabled = true;
    botao.textContent = 'Atualizando…';
    try {
      if ('serviceWorker' in navigator) {
        const registro = await navigator.serviceWorker.getRegistration();
        if (registro) {
          const controladorAnterior = navigator.serviceWorker.controller;
          const novoControlador = new Promise(resolve => {
            navigator.serviceWorker.addEventListener('controllerchange', () => {
              if (navigator.serviceWorker.controller !== controladorAnterior) resolve();
            }, { once: true });
          });
          // Força a busca de um novo sw.js; o cache muda de nome e substitui os arquivos
          await registro.update();
          // Aguarda o novo worker assumir (skipWaiting + clients.claim), no máximo 2 s
          await Promise.race([novoControlador, new Promise(resolve => setTimeout(resolve, 2000))]);
        }
      }
    } catch (_) {
      // Mesmo sem service worker, recarrega a página para buscar a versão atualizada.
    }
    window.location.reload();
  }

  function inicializarAtualizacao() {
    $('botao-atualizar').addEventListener('click', aplicarAtualizacao);
    verificarAtualizacao();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') verificarAtualizacao();
    });
  }

  // ---------- PWA: service worker silencioso, apenas para funcionar offline ----------
  function registrarServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const origemSegura = location.protocol === 'https:' ||
      location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!origemSegura) return;
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Sem notificações nem avisos: o aplicativo segue funcionando normalmente.
    });
  }

  // ---------- Primeira abertura (boas-vindas) ----------
  const CHAVE_BOAS_VINDAS = 'diario-ahsd.boasvindas.v1';
  const CHAVE_BOAS_VINDAS_ANTIGA = 'diario-nd.boasvindas.v1';

  function boasVindasJaVistas() {
    try {
      if (localStorage.getItem(CHAVE_BOAS_VINDAS) === '1') return true;
      // Migra a marca da apresentação feita em versões anteriores
      if (localStorage.getItem(CHAVE_BOAS_VINDAS_ANTIGA) === '1') {
        localStorage.setItem(CHAVE_BOAS_VINDAS, '1');
        localStorage.removeItem(CHAVE_BOAS_VINDAS_ANTIGA);
        return true;
      }
      return false;
    } catch (_) { return false; }
  }

  function marcarBoasVindasVistas() {
    try { localStorage.setItem(CHAVE_BOAS_VINDAS, '1'); } catch (_) { /* segue sem persistir */ }
  }

  function inicializarBoasVindas() {
    // Aplica o tema já na primeira abertura (o toggle fica oculto, mas as cores
    // respeitam a preferência do sistema e a escolha salva).
    inicializarTema();

    const secao = $('boas-vindas');
    if (!secao) { iniciarAplicativo(); return; }
    if (boasVindasJaVistas()) {
      secao.hidden = true;
      iniciarAplicativo();
      return;
    }

    const cenas = Array.from(secao.querySelectorAll('.boas-vindas__cena[data-cena]'));
    const btnPrev = $('cena-anterior');
    const btnNext = $('cena-proxima');
    const btnPular = $('cena-pular');
    const pontos = $('cena-pontos');
    const dica = $('cena-dica');
    let indice = 0;

    pontos.replaceChildren();
    cenas.forEach((_, i) => {
      const p = el('span', 'cena__ponto');
      p.dataset.ponto = String(i);
      pontos.appendChild(p);
    });

    function renderizarCena() {
      cenas.forEach((cena, i) => { cena.hidden = i !== indice; });
      pontos.querySelectorAll('.cena__ponto').forEach((p, i) => {
        p.classList.toggle('ativo', i === indice);
      });
      btnPrev.hidden = indice === 0;
      const ultima = indice === cenas.length - 1;
      btnNext.textContent = ultima ? '✓' : '→';
      btnNext.setAttribute('aria-label', ultima ? 'Começar a usar o diário' : 'Próxima cena');
      dica.textContent = ultima ? 'Tudo pronto para começar' : 'Toque na seta para continuar';
    }

    function concluir() {
      document.removeEventListener('keydown', aoTeclar);
      marcarBoasVindasVistas();
      secao.hidden = true;
      document.body.classList.remove('boas-vindas-ativa');
      window.scrollTo(0, 0);
      iniciarAplicativo();
    }

    // No documento, para que as setas do teclado funcionem já na abertura,
    // antes de qualquer clique (foco ainda está no corpo da página).
    function aoTeclar(evento) {
      if (evento.key === 'ArrowRight') { evento.preventDefault(); btnNext.click(); }
      if (evento.key === 'ArrowLeft') { evento.preventDefault(); if (indice > 0) btnPrev.click(); }
    }

    btnPrev.addEventListener('click', () => {
      if (indice > 0) { indice -= 1; renderizarCena(); }
    });
    btnNext.addEventListener('click', () => {
      if (indice < cenas.length - 1) { indice += 1; renderizarCena(); }
      else { concluir(); }
    });
    btnPular.addEventListener('click', concluir);

    document.addEventListener('keydown', aoTeclar);
    document.body.classList.add('boas-vindas-ativa');
    secao.hidden = false;
    renderizarCena();
  }

  function iniciarAplicativo() {
    inicializarAbas();
    inicializarEscrever();
    inicializarEspelho();
    inicializarBiblioteca();
    inicializarSobre();
    renderizarEspelho();
    registrarServiceWorker();
    inicializarAtualizacao();
    inicializarInstalacao();
  }

  // ---------- Instalação do app (botão some depois de instalado) ----------
  let eventoInstalacao = null;

  function estaInstalado() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function inicializarInstalacao() {
    const bloco = $('instalar-app');
    const botao = $('botao-instalar');
    const ocultar = () => {
      eventoInstalacao = null;
      bloco.hidden = true;
    };
    if (estaInstalado()) return ocultar();

    window.addEventListener('beforeinstallprompt', evento => {
      evento.preventDefault();
      eventoInstalacao = evento;
      bloco.hidden = false;
    });
    window.addEventListener('appinstalled', ocultar);

    botao.addEventListener('click', async () => {
      if (!eventoInstalacao) return;
      eventoInstalacao.prompt();
      const escolha = await eventoInstalacao.userChoice;
      ocultar();
    });
  }

  // ---------- Inicialização ----------
  inicializarBoasVindas();
})();

/* ==========================================================================
   content.js — conteúdo fixo do diário
   Tipos, sentimentos, estados da mente, perguntas-âncora e micro-leituras sobre AH/SD.
   Nenhum dado pessoal; tudo é texto estático de apoio à escrita.
   ========================================================================== */

window.DIARIO_CONTEUDO = (function () {
  'use strict';

  // Versão do código carregado neste navegador.
  // Ao publicar uma nova versão, atualizar junto com versao.json e VERSAO em sw.js.
  const VERSAO_APP = '1.10.18';

  // Seleção única, obrigatória para guardar na aba Escrever
  const TIPOS = [
    { id: 'registro', rotulo: 'registro' },
    { id: 'descoberta', rotulo: 'descoberta' },
    { id: 'sentimento', rotulo: 'sentimento' },
    { id: 'ideia', rotulo: 'ideia' },
    { id: 'questionamento', rotulo: 'questionamento' },
    { id: 'dúvida', rotulo: 'dúvida' },
    { id: 'opinião', rotulo: 'opinião' }
  ];

  // "Como estou me sentindo": seleção múltipla, obrigatória para guardar
  const SENTIMENTOS = [
    'triste', 'alegre', 'animado(a)', 'contente', 'cansado(a)',
    'estressado(a)', 'entediado', 'deprimido(a)', 'desanimado(a)'
  ];

  // "Estou com a mente": seleção múltipla, obrigatória para guardar
  const MENTES = [
    'acelerada', 'hiperfoco', 'lenta', 'exausta', 'sobrecarga', 'calma'
  ];

  // Sorteadas uma a uma pelo botão "Me dê uma pergunta"
  const PERGUNTAS_ANCORA = [
    'O que hoje pareceu óbvio para mim e confuso para os outros?',
    'Que parte de mim eu diminui hoje para caber em algum lugar?',
    'Que detalhe ninguém notou e ficou girando comigo?',
    'Em que momento eu precisei traduzir o que pensava para soar mais simples?',
    'O que deixou a mente acelerada — e o que, se algo, ajudou a desacelerar?',
    'Quando foi a última vez que algo despertou curiosidade de verdade?',
    'Que ritmo me pareceu bom hoje, mesmo sendo diferente do de ao redor?',
    'O que eu senti com mais intensidade do que a situação "pedia"?',
    'Que pergunta não coube na conversa de hoje?',
    'Onde eu me senti deslocada, e o que havia ali que eu reconhecia em mim?',
    'Que ideia apareceu e passou por não haver espaço para segurá-la?',
    'O que me deu alívio hoje sem eu precisar justificar?',
    'Se eu não precisasse parecer fácil, o que teria dito ou feito?',
    'O que ficou sem palavras hoje?'
  ];

  // Temas usados para escolher as leituras na Biblioteca
  const TEMAS_LEITURAS = [
    'curiosidades', 'comportamento', 'sintomas', 'diagnóstico', 'definição', 'dicas'
  ];

  // Micro-leituras (2 a 4 minutos), agrupadas por tema na Biblioteca.
  // O texto usa **negrito** simples, convertido em nós DOM pelo renderizador (sem HTML bruto).
  // "referencias" contém links externos opcionais, renderizados com segurança (sem innerHTML).
  const LEITURAS = [
    {
      id: 'assincronia',
      titulo: 'Assincronia',
      subtitulo: 'Pensar rápido e sentir intenso em ritmos diferentes',
      minutos: 3,
      temas: ['definição', 'sintomas', 'dicas'],
      paragrafos: [
        'A palavra assincronia descreve um descompasso entre ritmos internos: a velocidade do raciocínio, a maturação emocional, a resposta do corpo e o ritmo que o ambiente espera. O conceito tem origem na "dissincronia", descrita por Jean-Charles Terrassier a partir do desenvolvimento infantil, e foi adotado pelo Columbus Group (1991), que o colocou no centro de sua definição de superdotação. Hoje nomeia uma experiência comum em pessoas com altas habilidades/superdotação (AH/SD), sem transformá-la em defeito.',
        'Na prática, pode ser compreender uma ideia complexa em poucos minutos e levar dias para elaborar o que essa ideia mexeu por dentro. Ou formular uma resposta instantaneamente e travar diante da fala, porque a boca não acompanha o encadeamento. Ou ainda reagir com uma intensidade que surpreende quem está por perto, quando para a própria pessoa a reação parece proporcionada ao que foi percebido.',
        'O desconforto costuma aumentar quando o entorno interpreta a desigualdade de ritmos como falta de maturidade, excesso de dramatismo ou "complicação desnecessária". A pessoa, então, passa a fazer um trabalho invisível de ajuste: desacelerar o pensamento para não apressar os outros, conter a emoção para não parecer intensa demais, esperar que o corpo alcance uma conclusão que a mente já tomou.',
        'Reconhecer a assincronia não exige corrigir nenhum dos dois lados. Ajuda apenas a separar duas perguntas que costumam se misturar: "o que eu pensei" e "o que eu já consegui sentir, digerir e expressar". Nem sempre elas acontecem no mesmo instante — e isso não significa que uma delas esteja errada.',
        'Alguns gestos simples de acolhimento: dar tempo entre a descoberta e a decisão, nomear o descompasso em vez de tentar disfarçá-lo, e permitir que o corpo tenha um ritmo próprio mesmo quando a mente já foi adiante. A intensidade não precisa ser abreviada para ser legítima.'
      ],
      referencias: [
        { rotulo: 'Deuzebra – Motor de Rolls-Royce em chassi de Fusca', url: 'https://deuzebra.substack.com/p/motor-de-rolls-royce-em-chassi-de' },
        { rotulo: 'Patricia Neumann – O que é AH/SD', url: 'https://patricianeumann.com.br/o-que-e-ahsd-altas-habilidades-superdotacao/' }
      ]
    },
    {
      id: 'pensamento-em-rede',
      titulo: 'Pensamento em rede vs. ruminação',
      subtitulo: 'Quando a mente conecta tudo — e quando ela se repete',
      minutos: 3,
      temas: ['comportamento', 'curiosidades', 'dicas'],
      paragrafos: [
        'Pensar em rede é saltar de uma ideia a outra por associação, analogia ou contraste: um assunto puxa outro, que puxa um terceiro, e de repente existe um mapa que faz sentido completo para quem o construiu, embora pareça um salto para quem ouve. Há mobilidade, curiosidade e produção de novidade. "Pensamento em rede" é uma metáfora descritiva, não um termo técnico da psicologia.',
        'A ruminação, conceito bem estudado, tem outra forma: o pensamento volta ao mesmo ponto, de maneira repetitiva e passiva, sobre problemas, causas e consequências, sem acrescentar informação nem abrir caminho. Onde a rede pergunta "e se...?", a ruminação costuma insistir "e se eu tiver errado, e se isso significar...?". A pesquisa distingue ainda a reflexão, que é voluntária e voltada a resolver problemas, da ruminação em círculo (brooding), que se associa a pior saúde mental. A diferença não está na velocidade, mas no movimento: uma segue adiante; a outra gira em círculo.',
        'Isso importa porque a rapidez mental pode ser confundida com ansiedade, e a ansiedade pode ser confundida com excesso de imaginação. Uma mente acelerada pode estar apenas trabalhando com muitas conexões ao mesmo tempo; quando há ameaça, urgência ou autocrítica sustentada nesse mesmo circuito, a abertura vira aperto.',
        'Uma forma discreta de distinguir as duas é observar o que acontece depois de escrever alguns parágrafos. Se o texto desdobra, surpreende ou leva a uma pergunta nova, havia rede. Se ele repete a mesma frase com palavras diferentes e termina em cobrança, provavelmente era ruminação pedindo contenção, não mais análise.',
        'Nenhum dos dois estados precisa ser combatido à força. Dar um limite de tempo para a repetição, mudar de estímulo, ou simplesmente deixar a ideia anotada sem exigir conclusão costuma devolver algum espaço. A rede não precisa de freio o tempo todo; só de um lugar onde possa pousar sem virar cobrança. Se a ruminação for frequente e intensa, vale conversar com um profissional de saúde mental.'
      ],
      referencias: [
        { rotulo: 'Redalyc – Rumination, worry and negative problem orientation', url: 'https://www.redalyc.org/journal/5605/560562732006/html/' },
        { rotulo: 'PMC – Cognitive Control and Ruminative Responses to Stress', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4986642/' },
        { rotulo: 'Springer – Repetitive Negative Thinking and CBT outcomes', url: 'https://link.springer.com/article/10.1007/s10608-024-10478-w' }
      ]
    },
    {
      id: 'superexcitabilidades',
      titulo: 'Superexcitabilidades',
      subtitulo: 'As cinco intensidades de Dabrowski',
      minutos: 4,
      temas: ['definição', 'curiosidades', 'diagnóstico', 'dicas'],
      paragrafos: [
        'O psiquiatra e psicólogo polonês Kazimierz Dabrowski descreveu cinco formas de reação ampliada a estímulos, que chamou de superexcitabilidades. Elas não são um diagnóstico, nem um requisito para existir AH/SD: são maneiras pelas quais o sistema nervoso pode responder ao mundo com mais amplitude. Podem aparecer isoladas ou combinadas. A teoria é influente, mas a pesquisa a respeito é mista e recebe críticas.',
        'Sensorial: a resposta dos sentidos é fina e demorada a filtrar — luz, ruído, cheiro, textura ou temperatura chegam com nitidez e podem cansar sem aviso. Intelectual: perguntas se encadeiam, a imprecisão incomoda, e certos temas prendem a atenção por horas. Emocional: os sentimentos têm profundidade e duração maiores; a empatia e a memória afetiva também.',
        'Imaginativa: a mente cria imagens, cenários e possibilidades vívidas, com facilidade para antecipar futuros ou habitar mundos internos. Psicomotora: há energia e impulso para agir, falar, mover-se ou expressar, que podem se tornar inquietação quando não encontram saída.',
        'A palavra "superexcitabilidade" pode soar como excesso a ser reduzido. Na maioria das vezes, o que pesa não é a sensibilidade em si, mas a quantidade de estímulo e a expectativa de funcionar como se ela não existisse. Tentar apagar a intensidade costuma exigir mais energia do que regulá-la.',
        'Regular é ajustar o entorno e o ritmo: menos ruído, pausas sem tela, permissão para mergulhar num assunto, espaço para expressar o que foi sentido antes de precisar explicar. A mesma intensidade que hoje cansa costuma ser também a que permite perceber nuances, fazer conexões e sentir a vida com densidade.',
        'Vale notar qual das cinco aparece com mais força em você. Nomeá-las pode aliviar a sensação de "ser demais".'
      ],
      referencias: [
        { rotulo: "Tolan – Dabrowski's Over-excitabilities", url: 'https://zenodo.org/records/8151911' }
      ]
    },
    {
      id: 'masking',
      titulo: 'Masking e ressaca social',
      subtitulo: 'O custo silencioso de parecer simples',
      minutos: 3,
      temas: ['comportamento', 'sintomas', 'dicas'],
      paragrafos: [
        'Masking (camuflagem) é o ajuste — consciente ou automático — feito para parecer mais simples, mais previsível ou mais confortável para os outros. O termo vem sobretudo da pesquisa sobre autismo e neurodivergência. Pode significar diminuir a velocidade da fala, suavizar uma opinião, esconder um interesse intenso, ensaiar uma reação ou traduzir uma explicação em termos "normais".',
        'Em pequenas doses, esse ajuste é uma habilidade social como outra qualquer. O peso aparece quando ele deixa de ser pontual e passa a operar o tempo todo, inclusive em lugares onde seria seguro ser inteira. Estudos sobre camuflagem prolongada a associam a exaustão emocional, menor bem-estar e conflito de identidade. Aí a pessoa sai de uma conversa com a sensação de ter trabalhado, mesmo sem ter resolvido nada.',
        '"Ressaca social" é uma expressão popular, não um termo clínico, para o cansaço desproporcional depois de interações — inclusive agradáveis. Não é antipatia, nem falta de afeto, nem falha de sociabilidade: pode ser o custo de monitorar simultaneamente o que se sente, o que se pensa e a imagem que se está transmitindo. Pode vir com silêncio súbito, irritação com barulho, dificuldade de falar ou vontade de ficar sozinha sem saber explicar por quê.',
        'Como o esforço é invisível, é comum que ele também não seja reconhecido por quem esteve presente. Isso pode reforçar a ideia de que "foi só conversar" e que o cansaço seria exagero. Registrar o que aconteceu internamente pode ajudar a devolver credibilidade à própria experiência.',
        'Algumas perguntas úteis, sem obrigação de resposta: em que momento eu encolhi algo hoje? O que eu teria dito se não estivesse traduzindo? Onde eu pude ficar inteira, mesmo que por poucos minutos? Notar esses pontos não muda o mundo de uma vez, mas devolve contato com o próprio ritmo.'
      ],
      referencias: [
        { rotulo: 'Camouflaging em adultos duplamente excepcionais (Elsevier)', url: 'https://www.sciencedirect.com/science/article/pii/S3050656525000642' }
      ]
    },
    {
      id: 'impostor-tedio',
      titulo: 'Síndrome do impostor e subestimulação',
      subtitulo: 'Duas formas de se sentir fora de lugar',
      minutos: 3,
      temas: ['sintomas', 'diagnóstico', 'dicas'],
      paragrafos: [
        'O fenômeno do impostor (termo de Clance e Imes, 1978), popularmente chamado de "síndrome do impostor", não é um diagnóstico oficial. Em adultos com AH/SD, nem sempre vem de insegurança geral. Muitas vezes pode aparecer em quem cresceu sem ser devidamente desafiado, e por isso nunca teve a chance de calibrar a própria capacidade: tudo parecia fácil, então atribui-se o resultado à sorte, ao tempo livre ou a um erro de avaliação alheia. A dúvida persiste mesmo diante de evidências repetidas. Essa relação é uma hipótese compatível com relatos clínicos, mas não está estabelecida por pesquisa.',
        'A subestimulação (falta de desafio adequado) é outro desconforto frequente, e costuma ser mal lida como desinteresse, preguiça ou falta de persistência. Não é ausência de motivação: pode ser fome de complexidade. Quando o ritmo é lento, a tarefa é repetitiva ou a conversa não sai da superfície, a atenção se retrai ou se dispersa justamente porque há energia disponível sem onde ser usada.',
        'As duas experiências podem se parecer na superfície — ambas levam a encolher, a se desconectar ou a duvidar de si —, mas apontam para lugares diferentes. No fenômeno do impostor, a dúvida incide sobre o próprio valor e competência. Na subestimulação, o incômodo incide sobre o ambiente e o que ele oferece de densidade.',
        'Diferenciar uma da outra evita soluções que não cabem: tentar "provar que se é capaz" não resolve fome de estímulo, e buscar mais complexidade não resolve, sozinho, a sensação de ser uma fraude. Às vezes as duas se alternam: depois de um período sem desafio, surge a dúvida sobre se o que se fazia era mesmo difícil.',
        'Escrever sobre esses episódios sem tentar corrigi-los já cria alguma distância. Notar "isto é dúvida sobre mim" ou "isto é falta de espaço para a minha intensidade" devolve precisão a um desconforto que, sem nome, costuma se transformar em autocrítica.'
      ],
      referencias: [
        { rotulo: 'Clance & Imes (1978) – The Imposter Phenomenon in High Achieving Women', url: 'https://paulcooijmans.com/psychology/imposter_phenomenon.html' }
      ]
    }
  ];

  return { VERSAO_APP, TIPOS, SENTIMENTOS, MENTES, TEMAS_LEITURAS, PERGUNTAS_ANCORA, LEITURAS };
})();

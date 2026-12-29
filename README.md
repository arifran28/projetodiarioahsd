# Núcleo AH/SD — Diário & Regulação

Diário neuroafirmativo e cofre de hiperfocos para pessoas com Altas Habilidades / Superdotação (AH/SD). É um aplicativo web instalável (PWA) que funciona no computador e no celular, sem conta e sem servidor.

## Privacidade

Todos os dados ficam **somente no seu dispositivo**, no armazenamento local do navegador (`localStorage`). Nada é enviado para a internet. Para não perder registros, faça backups regularmente pela aba **Ajustes**.

## Como abrir

O app é HTML, CSS e JavaScript puros, sem instalação de dependências.

1. Baixe ou clone esta pasta.
2. Sirva a pasta por um servidor local. Por exemplo, com Python:

   ```bash
   cd "Núcleo AHSD"
   python3 -m http.server 8080
   ```

   Depois acesse `http://localhost:8080` no navegador.

Usar um servidor local é recomendado porque o modo offline (service worker) e a instalação como app só funcionam em `http://localhost` ou em `https://`. Abrir o `index.html` direto do disco também funciona para uso básico, mas com algumas limitações.

### Instalar no celular ou computador

Quando o navegador oferecer, clique em **📲 Instalar** no topo do app. Depois de instalado, o app abre em tela própria e continua acessível sem internet.

## Funcionalidades

### 👋 Introdução
Ao abrir o app, uma introdução em passo a passo apresenta cada área antes da página inicial: uma explicação por tela, com os botões **Próximo** e **Voltar** e indicadores de progresso. Na última tela, marque **"Não mostrar esta introdução novamente"** (se quiser) e clique em **Começar**.

### 🧠 Check-in
- Registro de **data e hora** (padrão: agora), para registrar algo que aconteceu em outro momento.
- Sliders de energia mental, carga sensorial, bateria social e custo de masking.
- Superexcitabilidades (intelectual, imaginativa, emocional, sensorial e psicomotora) de 0 a 3.
- Estado predominante, diário livre e sugestões de reflexão.
- **Filtro** por texto e por **data**.
- Cada registro pode ser **editado** (✏️) ou **excluído** (🗑️).

### ✨ Hiperfocos (cofre de ideias)
- Captura de ideias com status (Em ebulição, Fogo baixo, Pausado sem culpa, Concluído), tags e próximo micropasso.
- **Filtros** por status e por data.
- Cada ideia pode ser **editada** (✏️) ou **excluída** (🗑️), e o status pode ser trocado direto na lista.

### 🧩 Desbloqueio de perfeccionismo
Um roteiro curto para destravar uma tarefa:
1. O que está pesando mais agora?
2. Qual critério faz a tarefa precisar ser perfeita?
3. Qual é o dano real se sair imperfeita e qual é o dano de ficar travada?
4. (Opcional) Qual é a ação de 2 minutos agora?

Ao enviar, o desbloqueio vai para o cofre de hiperfocos e o timer é ajustado para 5 minutos.

### ⏱️ Timer Gentil (aba Desbloqueio)
- Blocos de foco de **5, 15 ou 25 minutos** (ou o tempo que você digitar pelos presets).
- **Lembrete de pausa:** a cada intervalo de foco escolhido (15, 20, 25, 30, 45 ou 60 min), um popup avisa que é hora de descansar. Você pode **fazer a pausa** ou **adiar 5 minutos**.
- **Pausa obrigatória:** dura 5, 10 ou 15 minutos (o mínimo é 5). Não há botão para encerrar antes do tempo.
- **Registro do timer:** cada sessão guarda início, tempo de foco, tempo de pausa, número de pausas e se foi concluída ou interrompida. O contador "Pausas hoje" aparece no próprio timer.
- **Recuperação:** se o app for fechado no meio de um bloco, a sessão é restaurada ao reabrir, pausada, com o botão "Continuar".
- O timer não emite som. O aviso aparece apenas na tela.

### 📊 Padrões
- **Energia × Carga sensorial** dos últimos 30 registros.
- **Tempo de foco × pausa** dos últimos 30 dias com registro, em barras empilhadas.
- Perfil médio das superexcitabilidades e observações automáticas.
- Os gráficos se ajustam à largura da tela.

### ⚙️ Ajustes
- **Paleta visual:** escuro calmo, claro suave, sépia ou baixo estímulo.
- **Tamanho do texto:** padrão ou ampliado.
- **Reduzir animações.**
- **Exportar relatório em PDF** (para terapia): abre a caixa de impressão do navegador, onde você escolhe "Salvar como PDF".
- **Exportar relatório em Markdown (.md)**.
- **Backup completo em JSON** e **restauração** a partir de um backup.
- **Apagar todos os dados locais** (pede confirmação).

## Navegação

O menu fica fixo na parte inferior da tela, sempre visível. Em celulares, ele se adapta ao tamanho da tela.

## Backup e migração

Use **Ajustes → Fazer Backup Completo (.json)** para salvar tudo: registros, ideias, sessões do timer e configurações. Para restaurar em outro aparelho ou navegador, use **Restaurar Backup (.json)**.

Atenção: os dados ficam no navegador. Limpar os dados do navegador, usar outro navegador ou outro aparelho **não** traz os registros automaticamente. Faça backup antes de trocar de dispositivo.

## Estrutura do projeto

| Arquivo | Função |
|---|---|
| `index.html` | Estrutura das abas, formulários, popup de lembrete e menu inferior |
| `app.js` | Toda a lógica: dados, check-in, cofre, timer, gráficos, backup e PDF |
| `styles.css` | Temas, layout, menu inferior e ajustes para celular |
| `sw.js` | Service worker: cache para uso offline (estratégia *network-first*) |
| `manifest.json` | Metadados para instalação como app |
| `icon.svg` | Ícone do app |

### Estrutura de dados (localStorage)

A chave `nucleo_ahsd_v1` guarda o estado completo:

```json
{
  "settings": { "theme", "fontSize", "reducedMotion", "reminderMin", "breakMin" },
  "entries": [ /* check-ins */ ],
  "ideas": [ /* hiperfocos e desbloqueios */ ],
  "focusSessions": [ /* sessões do timer */ ]
}
```

Durante uma sessão do timer em andamento, uma cópia de recuperação fica na chave `nucleo_ahsd_timer`. Ela é removida quando a sessão é salva.

## Versão e atualizações

- A versão atual aparece no rodapé do app (ex.: `versão 1.1.0 (2026-12-29)`).
- Quando uma nova versão é publicada, o app mostra um aviso no topo com o botão **Atualizar**. Você pode fechar com **Depois**; o aviso volta na próxima verificação (a cada 30 minutos ou ao voltar para o app).

### Como publicar uma nova versão

A versão precisa ser alterada em **dois** lugares, com o mesmo número:

1. `app.js`: constantes `APP_VERSION` e `APP_DATE` no início do arquivo.
2. `version.json`: campos `version` e `date`.

Os dois devem ser iguais. Se só um for alterado, o aviso de atualização aparece para quem tem a versão antiga, ou não aparece quando deveria.

## Limitações conhecidas

- Os lembretes só aparecem com o app aberto. Não há notificações do sistema.
- Com a tela bloqueada ou a aba em segundo plano, o navegador pode atrasar a exibição do popup, mas o tempo continua sendo contado corretamente pelo relógio do sistema.
- A impressão do PDF depende do navegador. Em alguns celulares (especialmente iPhone), a caixa de impressão pode não abrir.
- O armazenamento é local: sem backup, dados podem ser perdidos ao limpar o navegador.

## Aviso

Este aplicativo é uma ferramenta de autorregulação e registro pessoal. Ele **não substitui** acompanhamento psicológico, psiquiátrico ou médico. Se você está passando por sofrimento intenso, procure um profissional de saúde.

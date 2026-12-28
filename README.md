# Diário AHSD — Superdotação & Autoconhecimento

Aplicativo web (PWA) de escrita livre e autoconhecimento para pessoas adultas com AH/SD.
Sem tarefas, metas, checklists, prazos, sequências, notificações ou gamificação.

## Como abrir

Por ser um PWA (service worker + manifest), sirva a pasta por HTTP em vez de abrir o `index.html` diretamente:

```bash
cd "Diário AHSD"
python3 -m http.server 8000
# acesse http://localhost:8000
```

Na primeira abertura, uma página curta apresenta como o diário funciona; avance pela seta à direita
(ou toque em "Ir direto ao diário"). Ela não volta a aparecer depois de concluída.

No celular, as quatro seções ficam na barra inferior fixa; em telas maiores, a navegação
passa para a barra superior.

Para instalar no celular: abra no navegador e use "Adicionar à tela inicial" / "Instalar aplicativo".
Depois da primeira abertura, o aplicativo funciona offline.

## Estrutura

| Arquivo | Função |
| --- | --- |
| `index.html` | Estrutura das quatro abas: Escrever, Espelho, Biblioteca, Sobre |
| `styles.css` | Tema azul claro com títulos azul escuro, modo escuro, layout mobile-first |
| `content.js` | Tipos, sentimentos, estados da mente, perguntas-âncora e as 5 micro-leituras por tema |
| `storage.js` | Persistência em `localStorage`, contagens e exportação `.md` / `.pdf` |
| `app.js` | Interface, filtros e interações |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA offline e ícones |
| `versao.json` | Versão publicada na origem, usada para detectar atualizações |

## Atualizações

Ao abrir o aplicativo (ou voltar a ele), `app.js` consulta `versao.json` diretamente na origem, sem usar cache.
Se a versão publicada for mais recente que a carregada, aparece na aba **Escrever** o aviso inline
**"Nova versão disponível"** com o botão **Atualizar**, que atualiza o service worker e recarrega o app.
Sem conexão, nada é exibido.

Para publicar uma nova versão, atualize os três valores de versão juntos:
`versao.json` (`versao`), `VERSAO_APP` em `content.js` e `VERSAO` em `sw.js`.
Trocar `VERSAO` em `sw.js` troca o nome do cache, garantindo que os arquivos novos substituam os antigos.

## Apoie este projeto 💛

Este diário é um espaço seguro para guardar ideias e se conhecer melhor. Ele vai sempre ser gratuito.

Ele está te ajudando e sendo útil? Considere doar qualquer valor para me incentivar a mantê-lo e a criar mais conteúdo sobre AH/SD.

Se não puder doar, não tem problema. Continue usando e compartilhe com quem possa precisar. Obrigada por estar aqui!

- **Chave Pix (e-mail):** `projetodiarioahsd@gmail.com`
- **Contato:** `projetodiarioahsd@gmail.com`

## Privacidade

Tudo fica apenas no `localStorage` deste navegador: não há login, backend, analytics nem requisições externas.
Use **Espelho → Exportar meu diário** para baixar uma cópia local em `.md` ou `.pdf`.
Limpar os dados do site no navegador apaga os registros, portanto faça backup quando desejar.

O conteúdo da Biblioteca é informativo (psicoeducação) e não substitui avaliação profissional.

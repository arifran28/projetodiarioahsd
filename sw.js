/* ==========================================================================
   sw.js — service worker apenas para abrir o diário offline
   Sem push, sem notificações, sem sincronização em segundo plano.
   ========================================================================== */

// Ao publicar uma nova versão, atualizar VERSAO, versao.json e VERSAO_APP em content.js.
// Trocar o nome do cache faz o novo service worker baixar todos os arquivos e apagar o antigo.
const VERSAO = '1.10.18';
const CACHE = 'diario-ahsd-' + VERSAO;

const CAMINHO_VERSAO = new URL('./versao.json', self.location).pathname;

const ARQUIVOS = [
  './',
  './index.html',
  './styles.css',
  './content.js',
  './storage.js',
  './app.js',
  './versao.json',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', evento => {
  evento.waitUntil(
    caches.open(CACHE)
      // cache: 'reload' ignora o cache HTTP: garante arquivos frescos da origem
      .then(cache => Promise.all(ARQUIVOS.map(caminho =>
        cache.add(new Request(caminho, { cache: 'reload' }))
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(
        chaves.filter(chave => chave !== CACHE).map(chave => caches.delete(chave))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', evento => {
  const requisicao = evento.request;
  if (requisicao.method !== 'GET') return;
  if (new URL(requisicao.url).origin !== self.location.origin) return;

  // versao.json é sempre consultado direto na origem, nunca serve de cache
  if (new URL(requisicao.url).pathname === CAMINHO_VERSAO) {
    evento.respondWith(fetch(requisicao, { cache: 'no-store' }));
    return;
  }

  // Navegação: tenta a rede, cai no cache quando offline
  if (requisicao.mode === 'navigate') {
    evento.respondWith(
      fetch(requisicao)
        .then(resposta => {
          const copia = resposta.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copia));
          return resposta;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Arquivos do aplicativo: cache imediato, atualização silenciosa em segundo plano
  evento.respondWith(
    caches.match(requisicao).then(emCache => {
      const atualizacao = fetch(requisicao, { cache: 'no-cache' })
        .then(resposta => {
          if (resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE).then(cache => cache.put(requisicao, copia));
          }
          return resposta;
        })
        .catch(() => emCache);
      return emCache || atualizacao;
    })
  );
});

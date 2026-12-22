// Service worker da Bússola Fundiária: guarda o app no aparelho para uso sem internet.
// O endereço github.io é compartilhado com outros apps (ex.: Pré-cadastro Territorial),
// por isso só são apagados caches com o prefixo da Bússola.
var PREFIXO = "bussola-fundiaria-";
var CACHE_NAME = PREFIXO + "v3";
var CORE_ASSETS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-512-maskable.png", "./apple-touch-icon.png"];

self.addEventListener("install", function(event){
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then(function(cache){
    return cache.addAll(CORE_ASSETS.map(function(u){ return new Request(u, {cache:"reload"}); }));
  }));
});

self.addEventListener("activate", function(event){
  event.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k.indexOf(PREFIXO) === 0 && k !== CACHE_NAME; })
      .map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

// Rede primeiro (versão mais nova), com limite de espera; sem sinal, usa a cópia guardada.
self.addEventListener("fetch", function(event){
  var req = event.request;
  if(req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(CACHE_NAME).then(function(cache){
    return cache.match(req, {ignoreSearch:true}).then(function(guardado){
      if(!guardado && req.mode === "navigate") return cache.match("./");
      return guardado;
    }).then(function(guardado){
      var rede = fetch(req).then(function(resp){
        if(resp.ok) cache.put(req, resp.clone());
        return resp;
      });
      if(!guardado) return rede;
      event.waitUntil(rede.catch(function(){}));
      return Promise.race([
        rede.then(function(resp){ return resp.ok ? resp : guardado; }, function(){ return guardado; }),
        new Promise(function(ok){ setTimeout(function(){ ok(guardado); }, 3000); })
      ]);
    });
  }));
});

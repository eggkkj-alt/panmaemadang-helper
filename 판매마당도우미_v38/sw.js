var C='phd-v38';
var CORE=['./','index.html','content.json','notices.json','top.json','photos.json','manifest.webmanifest?v=38','icon-192.png?v=38','icon-512.png?v=38','apple-touch-icon.png?v=38','icon-maskable-512.png?v=38','version.json','chatbot.js','img/ca-reset.jpg','img/chrome-reset.jpg','img/edge-default-browser.jpg','img/edge-reset-1-menu.jpg','img/edge-reset-2-confirm.jpg','img/edge-reset-3-done.jpg','img/ict-1-login.jpg','img/ict-2-login-select.jpg','img/ict-3-1-menu-device-register.jpg','img/ict-3-2-menu-info-change.jpg','img/ict-4-1-tab-device-check.jpg','img/ict-4-2-tab-security-key.jpg','img/ict-5-1-final-test.jpg','img/ict-6-error-popup.jpg','img/scan-setup-2.jpg','img/scan-setup-3.jpg'];
/* 설치할 때 핵심 파일을 미리 저장해 두어, 처음 접속한 직후에 인터넷이 끊겨도 열리게 해요 */
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return Promise.all(CORE.map(function(u){return fetch(new Request(u,{cache:'reload'})).then(function(r){if(r&&r.ok)return c.put(new Request(u),r)}).catch(function(){})}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==C}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
/* 항상 최신 파일을 먼저 받고, 인터넷이 안 될 때만 저장본을 보여 줍니다. 주소 뒤의 ?a=, ?q= 는 같은 화면으로 봐요. POST는 건드리지 않아요 */
self.addEventListener('fetch',function(e){var r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  var nav=r.mode==='navigate';
  e.respondWith(fetch(r).then(function(res){if(res&&res.ok){var cp=res.clone();caches.open(C).then(function(c){c.put(nav?new Request(new URL('index.html',self.registration.scope).href):r,cp)})}return res})
    .catch(function(){return caches.open(C).then(function(c){return nav?(c.match('index.html',{ignoreSearch:true}).then(function(m){return m||c.match('./',{ignoreSearch:true})})):c.match(r,{ignoreSearch:true})}).then(function(m){return m||new Response('',{status:504})})}))});

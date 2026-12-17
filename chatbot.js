/* 판매마당 오류 해결 도우미 챗봇 (chatbot.js)
 * - 먼저 기존 키워드 검색으로 판매마당 도우미(content.json)의 안내를 찾아 말풍선으로 보여 줘요.
 * - v38 하이브리드: 키워드로 못 찾았을 때만 /.netlify/functions/chat 을 불러 AI(Gemini)가 정리된 안내 안에서만 골라 답해요.
 *   API 키는 서버(Netlify 환경변수 GEMINI_API_KEY)에만 있고 이 파일에는 없어요. 끄려면 script 태그에 data-ai="off".
 * - 고객 정보(가입번호·전화번호 등)는 받지 않아요(입력 차단). 키워드로 못 찾은 질문만 AI 서버로 보내요(통계는 안내 번호·버튼 이름만).
 * - 통계 이름은 모두 'chat-' 으로 시작해요(v38 추가: chat-ai · chat-ai-hit · chat-ai-zero · chat-ai-fail · chat-open · chat-ask · chat-hit · chat-zero · chat-blocked · chat-open-ID · chat-solved-ID · chat-unsolved-ID · chat-call-… · chat-report · chat-other).
 *   도우미의 기존 이벤트(visit-* · open-* · solved-* · unsolved-* · call-* · search-*)는 챗봇이 보내지 않아서, 도우미의 방문수·클릭·미해결 숫자는 챗봇과 상관없이 그대로예요.
 * - 붙이는 법: 페이지에 <script src="chatbot.js" data-content="content.json" data-gc="https://....goatcounter.com/count" defer></script> 한 줄
 * - 끄는 법: 위 한 줄을 지우면 사라져요.
 * 검색·동의어·오타 보정·운영시간 코드는 판매마당 도우미 v36의 것을 그대로 사용(같은 답이 나오게).
 */
(function(){
'use strict';
if(window.__phdChat)return;window.__phdChat=1;
var ME=document.currentScript||(function(){var s=document.getElementsByTagName('script');return s[s.length-1]})();
var CFG={content:(ME&&ME.getAttribute('data-content'))||'content.json',gc:(ME&&ME.getAttribute('data-gc'))||'',home:(ME&&ME.getAttribute('data-home'))||'',title:(ME&&ME.getAttribute('data-title'))||'오류 해결 도우미',photos:(ME&&ME.getAttribute('data-photos'))||'',base:(ME&&ME.getAttribute('data-base'))||'',ai:(ME&&ME.getAttribute('data-ai'))||'/.netlify/functions/chat'};
var E=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
function isWeb(){return /^https?:$/.test(location.protocol)}
/* ===== 판매마당 도우미 v36 검색 코드 (그대로) ===== */
var TAGRE=/<!--|-->|<\/?[a-z!][^>]*>|ENCRYPTED|CLIPDATA/i;
   function cleanTag(s){return String(s||'').replace(/<!--[\s\S]*?-->/g,' ').replace(/<!--[\s\S]*$/,' ').replace(/<\/?[a-z!][^>]*>/gi,' ').replace(/[\w-]*ENCRYPTED[\w-]*/gi,' ').replace(/[\w-]*CLIPDATA[\w-]*/gi,' ').replace(/-->|<|>/g,' ').replace(/\s+/g,' ')}
   function sqTerm(q){return cleanTag(q).trim().slice(0,50)}
 
var ERR=[],FAQ=[],CT={},ALIAS=[],IDX=[],IDMAP={},SYNID=[],ALIASID=[],VOCAB={},VOCABL=[],LINKS=[],PH={};
function norm(s){return String(s||'').toLowerCase().replace(/[\s\u00a0·\-_/()\[\]{}.,:;!?'"~→>]/g,'')}
 function toks(q){return String(q||'').toLowerCase().split(/[\s\u00a0,·\/]+/).filter(Boolean).map(function(t){return t.replace(/^(\d{1,3})(번째|번|오류|에러|코드)$/,'$1').replace(/^(오류|에러|코드)(\d{1,3})$/,'$2')})}
 var JOSA=/(이|가|은|는|을|를|도|만|요|에서|으로|에|로)$/;
 /* 말로 쓴 검색어 → 안내 연결 (안내 번호/질문은 바뀌어도 id로 연결돼요) */
 var SYN=[
  [/(스캐너|신분증|스캔너).*(안돼|안되|안됨|안잡|안읽|인식|연결|못(해|쓰|읽|잡|함)|작동|반응|고장|에러|오류|실패)|(안돼|안되|안됨|인식|연결|못(해|쓰|읽|잡|함)|작동|반응|고장|에러|오류|실패).*(스캐너|신분증스캔)/,["e-188", "e-120", "f-01", "f-21", "f-03", "f-16"]],
  [/^(?!.*(이미지|사진|미리보기|결과)).*스캔.*(안뜨|안떠|안보|안열|안나|하얗|하얀|빈화면|먹통|화면)/,["f-06", "f-19", "f-21"]],
  [/스캔.*(오류|에러|안돼|안되|안됨|실패)/,["f-15", "f-17", "f-21", "f-20"]],
  [/로그인.*(문자|sms|인증|안와|안오|안옴|못받)|(문자|sms|인증번호).*(안와|안오|안옴|못받|안받)/,["f-23", "f-12"]],
  [/로그인.*(안돼|안되|안됨|못(해|쓰|함)|불가|실패|오류|에러)/,["f-09", "f-24", "f-10", "f-08", "f-23"]],
  [/^(문자|인증문자|인증번호|인증)$/,["f-23", "f-12"]],
  [/(비밀번호|비번|패스워드)/,["f-09", "f-08"]],
  [/(잠김|잠겼|잠금|잠긴)/,["f-24", "f-10"]],
  [/(폐쇄|계정.*(없|삭제))/,["f-10"]],
  [/(휴대폰|전화|핸드폰).*(번호).*(변경|바꾸|바꿔)|인증.*번호.*(변경|바꾸)/,["f-12"]],
  [/(서류|전송).*(못받|안왔|안갔|확인|도착)|(대리점|거래처).*(못받|안왔)/,["f-05"]],
  [/모바일.*(신분증|id)|잘못된검증|1201/,["f-07"]],
  [/(결제|카드|현금|여신)/,["f-26"]],
  [/알뜰|kp코드/,["f-11"]],
  [/(pc|피씨|컴퓨터|날짜).*시간|시간.*(안맞|틀|유효)/,["e-191_192"]],
  [/백신|runscan/,["f-17"]],
  [/액티브|activex|kait/,["f-15", "f-18"]],
  [/장애진단|진단프로그램/,["f-16"]],
  /* v35 구어체·증상 */
  [/^(?!.*(스캔창|스캔화면|일반서식|문서|로그인|세일즈|문자|인증)).*(먹통|인식불가|인식안|인식이안|인식못|빨간불|빨간색불|불이빨|빨간등|안읽혀|안읽힘|안읽어|안잡혀|안잡힘)/,["e-110","e-116","e-120","e-130"]],
  [/^(안됨|안돼|안되요|안돼요|안되네|안되네요|안됩니다|먹통|고장|고장남|고장났어요)$/,["e-110","e-116","e-120","e-130"]],
  [/^(신규|새로설치|처음설치)$/,["f-28","e-188"]]
 ];

 function synBoost(q){var nq=norm(q),b={};if(nq.length<2)return b;SYNID.forEach(function(r){if(r[0].test(nq))r[1].forEach(function(id,i){var v=46-i*3;if(!b[id]||b[id]<v)b[id]=v})});return b}
 function aliasBoost(q){var nq=norm(q),b={};if(nq.length<2)return b;var T=toks(q).map(norm);ALIASID.forEach(function(a){var hit=a.say.some(function(p){return p.ex?T.indexOf(p.t)>=0:nq.indexOf(p.t)>=0});if(hit)a.to.forEach(function(id,i){var v=52-i*3;if(!b[id]||b[id]<v)b[id]=v})});return b}

 /* ---------- 오타 보정 (한글 자모 단위) ---------- */
 function jamo(s){var o=[];for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);if(c>=44032&&c<=55203){var x=c-44032;o.push(Math.floor(x/588));o.push(19+Math.floor((x%588)/28));var t=x%28;if(t)o.push(40+t)}else o.push(1000+c)}return o}
 function lev(a,b,mx){var n=a.length,m=b.length;if(Math.abs(n-m)>mx)return mx+1;var p=[],i,j;for(j=0;j<=m;j++)p[j]=j;for(i=1;i<=n;i++){var cur=[i],lo=i;for(j=1;j<=m;j++){var v=Math.min(p[j]+1,cur[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));cur[j]=v;if(v<lo)lo=v}if(lo>mx)return mx+1;p=cur}return p[m]}
 function buildVocab(){VOCAB={};IDX.forEach(function(it){var t=it.title+' '+it.body,w=t.match(/[가-힣]{2,}/g)||[];w.forEach(function(x){VOCAB[x]=(VOCAB[x]||0)+1;var st=x.replace(JOSA,'');if(st.length>=2&&st!==x)VOCAB[st]=(VOCAB[st]||0)+1})});VOCABL=Object.keys(VOCAB).map(function(w){return {w:w,j:jamo(w)}})}
 function known(t){var nt=norm(t),st=nt.replace(JOSA,'');for(var i=0;i<IDX.length;i++){var a=IDX[i].all;if(a.indexOf(nt)>=0||(st.length>=2&&a.indexOf(st)>=0))return true}return false}
 function correctQ(q){var T=String(q||'').split(/[\s\u00a0,·\/]+/).filter(Boolean),pairs=[],out=T.map(function(t){
     if(!/^[가-힣]{2,}$/.test(t)||known(t))return t;
     var base=t.replace(JOSA,''),tail=t.slice(base.length);if(base.length<2)base=t,tail='';
     var jb=jamo(base),mx=jb.length<=4?1:2,best=null,bd=9,bf=0;
     VOCABL.forEach(function(v){if(v.j[0]!==jb[0])return;var d=lev(jb,v.j,mx);if(d<=mx&&(d<bd||(d===bd&&VOCAB[v.w]>bf))){bd=d;best=v.w;bf=VOCAB[v.w]}});
     if(best&&best!==base){pairs.push([t,best+tail]);return best+tail}return t});
   return {changed:pairs.length>0,q:out.join(' '),pairs:pairs}}

 function normPhrase(p){var ex=false;p=String(p||'').trim();if(p.charAt(0)==='='){ex=true;p=p.slice(1)}p=norm(p);return {t:p,ex:ex}}
 function buildIndex(){IDX=[];IDMAP={};
   ERR.forEach(function(e,i){var steps=stripTok(e.steps).join(' ');IDX.push({k:'e',i:i,id:e.id,code:e.code,title:e.title,body:steps,all:norm(e.code+' '+e.title+' '+steps+' 오류 신분증 스캐너 코드')});IDMAP[e.id]='e'+i});
   FAQ.forEach(function(f,i){IDX.push({k:'f',i:i,id:f.id,code:'',title:f.q,body:stripTok(f.a.split('\n')).join('\n'),all:norm(f.cat+' '+f.q+' '+stripTok(f.a.split('\n')).join(' '))});IDMAP[f.id]='f'+i});
   SYNID=SYN.map(function(r){return [r[0],r[1].map(function(x){return IDMAP[x]}).filter(Boolean)]});
   ALIASID=ALIAS.map(function(a){return {say:(a.say||[]).map(normPhrase).filter(function(p){return p.t.length>=2}),to:(a.to||[]).map(function(x){return IDMAP[x]}).filter(Boolean)}}).filter(function(a){return a.say.length&&a.to.length});
   buildVocab()}
 var KNOWN={},KNOWNINIT=false;try{var kj=localStorage.getItem('phd_known');if(kj){KNOWN=JSON.parse(kj)||{};KNOWNINIT=true}}catch(x){}
 function trackNew(){var ids=ERR.map(function(e){return e.id}).concat(FAQ.map(function(f){return f.id})),seed=!KNOWNINIT,t=todayKST(),ch=false;
   ids.forEach(function(id){if(!(id in KNOWN)){KNOWN[id]=seed?'0':t;ch=true}});
   if(ch||seed){try{localStorage.setItem('phd_known',JSON.stringify(KNOWN))}catch(x){}KNOWNINIT=true}}
 function addedOf(o){if(!o)return '';if(o.added)return o.added;var d=KNOWN[o.id];return(d&&d!=='0')?d:''}
 function applyContent(D){ERR=D.err;FAQ=D.faq;CT=D.contacts;ALIAS=D.alias||[];LINKS=D.links||[];if(D.hot&&D.hot.length)HOT=D.hot;CMETA={rev:+D.rev||0,asof:D.asof||''};var ps=D.schedule?parseSchedule(D.schedule):null;if(ps)SCH=ps;if(!SCH)SCH=parseSchedule({open:'10:00',close:'19:00',lunchStart:'12:00',lunchEnd:'13:00',holidays:[]});var fh=document.getElementById('ftHours');if(fh)fh.textContent=schedTxt();buildIndex();trackNew();if(CMETA.asof)setAsof(CMETA.asof);var vr=document.getElementById('ver');if(vr)vr.textContent='판매마당 도우미 v'+APP_VER+(CMETA.rev?' · 안내 자료 '+CMETA.rev+'판':'')}
 function score(it,q){
   var T=toks(q);if(!T.length)return 0;var nq=norm(q),s=0,miss=0;
   T.forEach(function(t){var nt=norm(t);if(!nt)return;
     if(/^\d{2,3}$/.test(nt)){ /* 숫자만 → 오류 코드 먼저 */
       if(it.k==='e'&&it.code.split('/').indexOf(nt)>=0)s+=100;else if(it.k==='e'&&it.code.indexOf(nt)>=0)s+=30;
       else if(new RegExp('(^|[^0-9])'+nt+'([^0-9]|$)').test(it.title+' '+it.body))s+=12;else miss++;return}
     var nti=norm(it.title),cand=[nt],st=nt.replace(JOSA,''),got=0;if(st.length>=2&&st!==nt)cand.push(st);
     cand.forEach(function(c){if(got)return;if(nti.indexOf(c)>=0)got=12;else if(it.all.indexOf(c)>=0)got=5});
     if(got)s+=got;else miss++});
   if(nq.length>=6&&norm(it.title).indexOf(nq)>=0)s+=40;
   if(T.length>=1&&miss===T.length)return 0;
   /* 긴 문장: 단어 일부만 맞아도 비슷한 순서로 */
   return s-miss*2}
 function searchRaw(q){var out=[],B=synBoost(q),A=aliasBoost(q);IDX.forEach(function(it){var k=it.k+it.i,s=score(it,q),b=Math.max(B[k]||0,A[k]||0);if(b>s)s=b;if(s>0)out.push({it:it,s:s})});out.sort(function(a,b){return b.s-a.s});return out.slice(0,12)}
 function search(q){var R=searchRaw(q),c=correctQ(q);
   if(c.changed&&(!R.length||R[0].s<30)){var R2=searchRaw(c.q);if(R2.length&&(!R.length||R2[0].s>R[0].s)){R2.note=c.pairs;R2.q2=c.q;return R2}}
   R.q2=q;return R}
 function hl(t,q){var T=toks(q).filter(function(x){return x.length>=1}),s=E(t);T.forEach(function(w){var re=new RegExp('('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');s=s.replace(re,'<mark>$1</mark>')});return s}
 
var TOKRE=/^\[\[\s*([ef]-[\w]+)\s*\|\s*([^\]]+?)\s*\]\]$/;
 function linkOf(s){var m=TOKRE.exec(String(s).trim());return m?{id:m[1],label:m[2]}:null}
 
function stripTok(lines){return lines.filter(function(x){return !TOKRE.test(String(x).trim())})}
 
/* ===== 운영시간(도우미와 같은 계산) ===== */
var SCH;
 function hm(t){var m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(t||''));return m?(+m[1])*60+(+m[2]):-1}
 function parseSchedule(x){try{
   if(!x||typeof x!=='object')return null;
   var o=hm(x.open),c=hm(x.close);if(o<0||c<0||o>=c)return null;
   var ls=-1,le=-1;if(x.lunchStart||x.lunchEnd){ls=hm(x.lunchStart);le=hm(x.lunchEnd);if(ls<0||le<0||ls>=le||ls<o||le>c)return null}
   var hol={},list=[];(Array.isArray(x.holidays)?x.holidays:[]).slice(0,400).forEach(function(h){if(h&&typeof h.d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(h.d)){hol[h.d]=1;list.push({d:h.d,n:typeof h.n==='string'?h.n.slice(0,30):''})}});
   return {open:String(x.open),close:String(x.close),o:o,c:c,ls:ls,le:le,lunchStart:ls>=0?String(x.lunchStart):'',lunchEnd:le>=0?String(x.lunchEnd):'',hol:hol,list:list}}catch(e){return null}}
 function schedTxt(){return '평일 '+SCH.open+'~'+SCH.close+(SCH.ls>=0?' (점심 '+SCH.lunchStart+'~'+SCH.lunchEnd+' 제외, 빨간 날 휴무)':' (빨간 날 휴무)')}
 function hoursOf(k,c){return (k==='remote'||k==='help')?schedTxt():c.hours}
 function kstNow(){var k=new Date(Date.now()+324e5);return {y:k.getUTCFullYear(),m:k.getUTCMonth()+1,d:k.getUTCDate(),min:k.getUTCHours()*60+k.getUTCMinutes()}}
 function dkey(dt){var m=dt.getUTCMonth()+1,d=dt.getUTCDate();return dt.getUTCFullYear()+'-'+(m<10?'0':'')+m+'-'+(d<10?'0':'')+d}
 function isWork(dt){var w=dt.getUTCDay();return !(w===0||w===6||SCH.hol[dkey(dt)])}
 function csStatus(){var n=kstNow(),t=new Date(Date.UTC(n.y,n.m-1,n.d)),wk=isWork(t);
   if(wk&&SCH.ls>=0&&n.min>=SCH.ls&&n.min<SCH.le)return {open:false,why:'lunch'};
   if(wk&&n.min>=SCH.o&&n.min<SCH.c)return {open:true};
   if(wk&&n.min<SCH.o)return {open:false,why:'before'};
   var nx=t,c=0;do{nx=new Date(nx.getTime()+864e5);c++}while(!isWork(nx)&&c<400);
   return {open:false,why:wk?'after':'off',next:nx}}
 function dayLabel(dt){return (dt.getUTCMonth()+1)+'월 '+dt.getUTCDate()+'일('+['일','월','화','수','목','금','토'][dt.getUTCDay()]+')'}
 function offBox(){var st=csStatus();if(st.open)return '';
   if(st.why==='lunch')return '<div class="card notice" style="margin:10px 0 0"><b>지금은 점심시간이에요</b><br><span style="font-size:.92em">원격지원·전화 상담은 점심시간('+SCH.lunchStart+'~'+SCH.lunchEnd+')에 쉬어요. '+SCH.lunchEnd+'부터 다시 운영해요. 운영시간에 다시 연락 부탁드립니다.</span></div>';
   var t=st.why==='off'?'오늘은 쉬는 날이에요':'지금은 운영시간이 아니에요',
       n=st.why==='before'?'오늘 '+SCH.open+'부터 운영해요.':'다음 운영일은 '+dayLabel(st.next)+' '+SCH.open+'이에요.';
   return '<div class="card notice" style="margin:10px 0 0"><b>'+t+'</b><br><span style="font-size:.92em">원격지원·전화 상담은 평일 '+SCH.open+'~'+SCH.close+(SCH.ls>=0?'(점심시간 '+SCH.lunchStart+'~'+SCH.lunchEnd+' 제외)':'')+'에 운영하고, 빨간 날은 쉬어요. '+n+' 운영시간에 다시 연락 부탁드립니다.</span></div>'}
 
/* ===== 챗봇 ===== */
var STORE=null;
function applyContent(D){ERR=D.err||[];FAQ=D.faq||[];CT=D.contacts||{};ALIAS=D.alias||[];LINKS=D.links||[];
 var ps=D.schedule?parseSchedule(D.schedule):null;SCH=ps||parseSchedule({open:'10:00',close:'19:00',lunchStart:'12:00',lunchEnd:'13:00',holidays:[]});buildIndex()}
function objOf(it){return it.k==='e'?ERR[it.i]:FAQ[it.i]}
/* 개인정보 차단: 숫자 6자리 이상(공백·하이픈 허용)·전화번호/가입번호 모양·이메일 */
function hasPII(s){var t=String(s||'');
 if(/\d[\d\s\-.*]{5,}\d/.test(t)&&t.replace(/\D/g,'').length>=6)return '숫자';
 if(/01[016789][\s\-.]?\d{3,4}[\s\-.]?\d{4}/.test(t))return '전화번호';
 if(/[\w.\-]+@[\w\-]+\.[\w.\-]+/.test(t))return '이메일';
 return ''}
/* 통계: 안내 번호·버튼 이름만 보냄(질문 문장은 보내지 않음). 질문은 '검색 결과 있음/없음'만 센다 */
var SENT={};
function stat(name){if(!isWeb()||!CFG.gc)return;if(SENT[name])return;SENT[name]=1;
 try{if(window.goatcounter&&typeof window.goatcounter.count==='function'){window.goatcounter.count({path:name,title:name,event:true});return}}catch(x){}
 try{var i=new Image();i.src=CFG.gc+'?p='+encodeURIComponent(name)+'&t='+encodeURIComponent(name)+'&e=true&rnd='+Math.random().toString(36).slice(2)}catch(x){}}
/* ---- 화면 ---- */
var ROOT,PANEL,LOG,INP,SEND,BTN,OPENED=false,BUSY=false,LAST=null,ASKN=0;
var CSS="#phdc-btn{position:fixed;right:18px;bottom:18px;z-index:2147483000;display:flex;align-items:center;gap:8px;height:52px;padding:0 18px 0 14px;border:0;border-radius:26px;background:#E6007E;color:#fff;font:700 15px/1 'Microsoft 고딕Neo','Microsoft GothicNeo','Malgun Gothic','맑은 고딕',sans-serif;box-shadow:0 6px 20px rgba(230,0,126,.35);cursor:pointer}#phdc-btn:focus-visible,#phdc-panel button:focus-visible,#phdc-panel input:focus-visible{outline:3px solid #fff;box-shadow:0 0 0 5px #B80064}"
+"#phdc-btn .ic{position:relative;flex:none;width:22px;height:18px;border-radius:6px;background:#fff}#phdc-btn .ic:after{content:'';position:absolute;left:5px;bottom:-5px;border:5px solid transparent;border-top-color:#fff;border-bottom:0;border-left-width:2px}#phdc-btn .ic:before{content:'';position:absolute;left:5px;top:7px;width:12px;height:2px;border-radius:2px;background:#E6007E;box-shadow:0 -4px 0 #E6007E,0 4px 0 #E6007E}"
+"#phdc-panel{position:fixed;right:18px;bottom:82px;z-index:2147483000;width:380px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 110px);display:none;flex-direction:column;background:#fff;border:1px solid #E2E2E6;border-radius:18px;box-shadow:0 14px 40px rgba(36,36,36,.22);overflow:hidden;font:14px/1.55 'Microsoft 고딕Neo','Microsoft GothicNeo','Malgun Gothic','맑은 고딕',sans-serif;color:#242424}"
+"#phdc-panel.on{display:flex}#phdc-panel *{box-sizing:border-box}"
+"#phdc-h{flex:none;display:flex;align-items:center;gap:8px;padding:12px 14px;background:linear-gradient(120deg,#1c224c,#6d35dd);color:#fff}#phdc-h b{flex:1;font-size:15px}#phdc-h button{border:0;background:rgba(255,255,255,.18);color:#fff;border-radius:9px;min-width:34px;height:34px;font-size:15px;cursor:pointer}"
+"#phdc-notice{flex:none;padding:7px 14px;background:#FFF6EC;border-bottom:1px solid #E4B985;color:#73400F;font-size:12px}"
+"#phdc-log{flex:1;overflow-y:auto;padding:12px 12px 6px;background:#F7F7F8}"
+".phdc-m{max-width:92%;margin:0 0 10px;padding:10px 12px;border-radius:14px;overflow-wrap:anywhere;word-break:keep-all}.phdc-m.u{margin-left:auto;background:#B80064;color:#fff;border-bottom-right-radius:4px;white-space:pre-wrap}.phdc-m.b{background:#fff;border:1px solid #E2E2E6;border-bottom-left-radius:4px}"
+".phdc-m b.t{display:block;margin:0 0 6px;color:#B80064;font-size:14px}.phdc-m ol{margin:6px 0 4px;padding-left:1.25em}.phdc-m li{margin:4px 0}.phdc-m .sub{margin:6px 0;padding:6px 9px;background:#F5F5F7;border-radius:9px;font-size:13px;color:#44444A}.phdc-m .key{margin:4px 0 8px;padding:8px 10px;background:#FFF0F7;border:1px solid #EFC3D9;border-left:4px solid #E6007E;border-radius:9px;font-weight:700}"
+".phdc-m .ph{margin:8px 0 2px}.phdc-m .ph img{display:block;width:100%;height:auto;border:1px solid #E2E2E6;border-radius:9px}.phdc-m .ph small{display:block;margin:3px 1px 8px;color:#66666D;font-size:12px}"
+".phdc-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}.phdc-chips button,.phdc-m .cand button{min-height:40px;border:1px solid #CFCFD4;background:#fff;color:#44444A;border-radius:20px;padding:7px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;text-align:left}.phdc-chips button.pri{background:#B80064;border-color:#B80064;color:#fff}.phdc-chips button.ok{border-color:#1D6F4C;color:#1D6F4C}.phdc-chips button:active,.phdc-m .cand button:active{background:#FFF0F7}"
+".phdc-m .cand{display:flex;flex-direction:column;gap:6px;margin:8px 0 0}.phdc-m .cand button{width:100%;border-radius:12px}.phdc-m .cand .c{display:inline-block;min-width:44px;text-align:center;margin-right:7px;padding:1px 7px;border-radius:7px;background:#B80064;color:#fff;font-size:12px}.phdc-m .cand .c.f{background:#F1F1F3;color:#4A4A50}"
+".phdc-m .call{margin:8px 0 0;padding:10px;border:1px solid #E2E2E6;border-radius:12px;background:#FAFAFB}.phdc-m .call a{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:7px;min-height:44px;border-radius:10px;background:#B80064;color:#fff;font-weight:800;text-decoration:none}.phdc-m .call small{display:block;color:#66666D;font-size:12px}"
+".phdc-m .ld{color:#66666D}.phdc-m .ld:after{content:'';display:inline-block;width:1.2em;text-align:left;animation:phdcd 1.2s steps(4,end) infinite}@keyframes phdcd{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}"
 +"#phdc-warn{flex:none;display:none;padding:6px 12px;background:#FDECEC;color:#B42318;font-size:12px;border-top:1px solid #F4C7C3}#phdc-warn.on{display:block}"
+"#phdc-f{flex:none;display:flex;gap:8px;padding:10px 12px;border-top:1px solid #E2E2E6;background:#fff}#phdc-f input{flex:1;min-width:0;height:44px;border:1px solid #CFCFD4;border-radius:12px;padding:0 12px;font:inherit;font-size:14px;color:#242424}#phdc-f button{flex:none;min-width:64px;height:44px;border:0;border-radius:12px;background:#B80064;color:#fff;font:inherit;font-weight:800;cursor:pointer}#phdc-f button:disabled{background:#CFCFD4}"
+"#phdc-foot{flex:none;padding:0 14px 8px;background:#fff;color:#8a8a93;font-size:11px;text-align:center}"
+"@media(max-width:480px){#phdc-panel{right:8px;left:8px;width:auto;max-width:none;bottom:76px;height:calc(100vh - 100px)}#phdc-btn{right:12px;bottom:12px}}"
+"@media(prefers-reduced-motion:no-preference){.phdc-m{animation:phdcf .16s ease}@keyframes phdcf{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}}";
function css(){var s=document.createElement('style');s.id='phdc-css';s.textContent=CSS;document.head.appendChild(s)}
function mk(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
function scroll(){LOG.scrollTop=LOG.scrollHeight}
function addU(t){var m=mk('div','phdc-m u');m.textContent=t;LOG.appendChild(m);scroll()}
function addB(html){var m=mk('div','phdc-m b',html);LOG.appendChild(m);scroll();return m}
function chips(arr,wrap){return '<div class="phdc-chips">'+arr.map(function(a){return '<button type="button" '+(a[2]?'class="'+a[2]+'" ':'')+'data-a="'+E(a[0])+'">'+E(a[1])+'</button>'}).join('')+'</div>'}
function idOf(it){return it.id}
function titleOf(it){return it.k==='e'?(it.code+'번 오류 · '+it.title):it.title}
/* 답변 본문(안내 단계를 그대로 말풍선으로) */
function stepsToHtml(lines){var out='',n=0,ol=false;
 var close=function(){if(ol){out+='</ol>';ol=false}};
 lines.forEach(function(s){s=String(s).trim();if(!s||TOKRE.test(s))return;
  if(/^💡\s*핵심\s*:/.test(s)){close();out+='<div class="key">'+E(s)+'</div>';return}
  var ph=/^(먼저 해보기|계속 안 될 때|필요한 경우)\s*:\s*(.*)$/.exec(s);
  if(ph){close();out+='<div class="sub"><b>'+E(ph[1])+'</b>'+(ph[2]?' · '+E(ph[2]):'')+'</div>';return}
  if(/^(경로|조치|참고)\s*:/.test(s)){close();out+='<div class="sub">'+E(s.replace(/→/g,' → '))+'</div>';return}
  var m=/^\d+[.)]\s*(.*)$/.exec(s);
  if(m){if(!ol){out+='<ol>';ol=true}out+='<li>'+E(m[1])+'</li>';return}
  if(/^\d+단계\s*·/.test(s)){close();out+='<b class="t" style="margin-top:8px">'+E(s)+'</b>';return}
  close();out+='<div style="margin:5px 0">'+E(s)+'</div>'});
 close();return out}
function bodyOf(it){var o=objOf(it);var lines=it.k==='e'?o.steps.slice():String(o.a).split('\n');return stepsToHtml(lines)}
function relLinks(it){var o=objOf(it),src=it.k==='e'?o.steps:String(o.a).split('\n'),out=[];
 src.forEach(function(s){var lk=linkOf(s);if(lk&&IDMAP[lk.id]&&out.length<3)out.push([lk.id,lk.label])});return out}
function photosHtml(id){var L=PH[id];if(!L||!L.length)return '';var base=CFG.base||'';
 return L.slice(0,4).map(function(p){var s=String((p&&p.src)||'');if(!/^img\/[\w\-.\/가-힣]+$/.test(s))return '';return '<div class="ph"><img src="'+E(base+s)+'" alt="'+E(p.cap||'안내 사진')+'" loading="lazy" onerror="this.parentNode.style.display=\'none\'"><small>'+E(p.cap||'')+'</small></div>'}).join('')}
function callHtml(contact){var keys=(contact&&contact!=='help'&&contact!=='remote'&&CT[contact])?[contact,'remote']:['remote','help'],h='',st=csStatus();
 var note=st.open?'':'<div class="sub">지금은 '+(st.why==='lunch'?'점심시간':'운영시간 밖')+'이에요. 원격지원·전화 상담은 '+E(schedTxt())+'에 운영해요.</div>';
 keys.forEach(function(k){var c=CT[k];if(!c)return;h+='<div class="call"><b>'+E(c.name)+'</b><small>'+E(c.for)+(hoursOf(k,c)?' · 운영 '+E(hoursOf(k,c)):'')+'</small><a href="tel:'+E(String(c.tel).replace(/-/g,''))+'" data-call="'+E(k)+'">전화 걸기 '+E(c.tel)+'</a></div>'});
 return note+h}
/* 시작 */
function hello(){addB('안녕하세요. <b class="t" style="display:inline">'+E(CFG.title)+'</b>예요.<br>화면에 나온 <b>오류 번호나 문구</b>, 또는 <b>어떤 일이 안 되는지</b>를 적어 주세요. 정리된 안내를 찾아 단계별로 알려 드려요.'
 +'<div class="sub">※ <b>판매마당 도우미에 정리된 안내</b>로 답해요. 바로 못 찾으면 AI가 정리된 안내 안에서 찾아 드려요. 고객 이름·가입번호·전화번호는 적지 말아 주세요.</div>'
 +chips([['q:120','120 오류'],['q:최종테스트','스캐너 최종테스트'],['q:로그인 문자가 안 와요','로그인 문자가 안 와요'],['q:스캔 창이 안 보여요','스캔 창이 안 보여요'],['q:W2X','W2X 읽기 실패']]))}
/* 질문 처리 */
function ask(q){q=cleanTag(q).trim().slice(0,120);if(!q||BUSY)return;
 var pii=hasPII(q);if(pii){addU('(입력 내용은 보이지 않게 가렸어요)');addB('<b class="t">개인정보는 적지 말아 주세요</b>'+(pii==='숫자'?'숫자가 길게 이어지는 내용':E(pii)+' 모양의 내용')+'은 받지 않아요. <b>오류 번호(예: 120)나 화면에 나온 문구</b>만 적어 주세요.');stat('chat-blocked');return}
 addU(q);ASKN++;stat('chat-ask');
 var R=search(q),top=R.slice(0,3);
 if(!top.length){stat('chat-zero');LAST=null;if(aiOn()){aiAsk(q);return}noHit();return}
 stat('chat-hit');
 if(R.q2&&R.q2!==q&&R.note&&R.note.length)addB('‘'+E(R.note[0][0])+'’ → ‘'+E(R.note[0][1])+'’(으)로 바꿔서 찾았어요.');
 var best=top[0],second=top[1];
 /* 1위가 뚜렷하거나(이중 점수 차) 숫자 오류번호로 정확히 찾으면 바로 답, 아니면 후보 선택 */
 if(!second||best.s>=second.s+15||best.s>=100||top.length===1){answer(best.it.id);return}
 var h='<b class="t">이 중에 찾으시는 안내가 있나요?</b><div class="cand">'+top.map(function(r){var it=r.it;return '<button type="button" data-a="open:'+E(it.id)+'"><span class="c'+(it.k==='f'?' f':'')+'">'+E(it.k==='e'?it.code:FAQ[it.i].cat)+'</span>'+E(it.title.replace(/\n/g,' '))+'</button>'}).join('')+'</div>'
  +chips([['n:other','여기에 없어요']]);addB(h)}
function noHit(){addB('<b class="t">찾지 못했어요</b>정리된 안내에서 찾지 못했어요. 이렇게 다시 적어 보세요.<ul style="margin:6px 0 0;padding-left:1.2em"><li>화면에 나온 <b>오류 번호</b>(예: 130)</li><li>오류 <b>문구 일부</b>(예: W2X 파일을 읽어들이는데)</li><li>안 되는 <b>것</b>(예: 스캐너, 로그인, 일반서식 스캔)</li></ul>'
  +chips([['c:ask','문의 연락처 보기','pri'],['n:report','이 질문을 알려 주기']]));}
/* ===== v38 AI 답변(하이브리드) — 키워드로 못 찾았을 때만 호출 ===== */
function aiOn(){return isWeb()&&!!window.fetch&&!!CFG.ai&&CFG.ai!=='off'}
function itemOf(id){var r=null;IDX.forEach(function(x){if(x.id===id)r=x});return r}
function idle(){BUSY=false;if(SEND)SEND.disabled=!!hasPII(INP&&INP.value)}
function aiAsk(q){BUSY=true;if(SEND)SEND.disabled=true;stat('chat-ai');
 var ld=addB('<span class="ld" role="status">잠시만요, 안내를 찾고 있어요</span>');
 var ctl=window.AbortController?new AbortController():null,tm=setTimeout(function(){if(ctl)ctl.abort()},15000);
 var fail=function(){clearTimeout(tm);if(ld.parentNode)ld.parentNode.removeChild(ld);idle();stat('chat-ai-fail');noHit()};
 var opt={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:q})};if(ctl)opt.signal=ctl.signal;
 fetch(CFG.ai,opt).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){
  var ans=String((j&&j.answer)||'').replace(/\*\*/g,'').trim().slice(0,1500);if(!ans){fail();return}
  clearTimeout(tm);if(ld.parentNode)ld.parentNode.removeChild(ld);idle();aiShow(j,ans)}).catch(fail)}
function aiShow(j,ans){var refs=(Array.isArray(j.refs)?j.refs:[]).filter(function(id,i,a){return typeof id==='string'&&IDMAP[id]&&a.indexOf(id)===i}).slice(0,3),found=!!j.found&&refs.length>0;
 stat(found?'chat-ai-hit':'chat-ai-zero');
 var btn=refs.map(function(id){var it=itemOf(id),t=it?titleOf(it).replace(/\n/g,' '):id;if(t.length>26)t=t.slice(0,26)+'…';return ['open:'+id,t]});
 btn.push(['c:ask','문의 연락처 보기',found?'':'pri']);
 addB('<b class="t">'+(found?'이렇게 해 보세요':'정리된 안내에서 찾지 못했어요')+'</b>'+stepsToHtml(ans.split('\n'))
  +(found?'<div class="sub">AI가 도우미 안내를 바탕으로 정리했어요. 아래 버튼에서 안내 원문을 확인해 주세요.</div>':'')+chips(btn))}
function answer(id){var k=IDMAP[id];if(!k){return}var it=null;IDX.forEach(function(x){if(x.id===id)it=x});if(!it)return;LAST=it;
 var o=objOf(it);stat('chat-open-'+id);
 var eta=(o.eta||o.say)?'<div class="sub">'+(o.eta?'예상 시간 '+E(o.eta)+(o.need?' · 필요: '+E(o.need):''):'')+'</div>':'';
 var rel=relLinks(it);
 var h='<b class="t">'+E(titleOf(it))+'</b>'+bodyOf(it)+photosHtml(id)+eta
  +chips([['ok:'+id,'해결됐어요','ok'],['no:'+id,'해봤는데 안 돼요','pri']].concat(rel.map(function(r){return ['open:'+r[0],r[1].replace(/\s*보기$/,'')]})));
 addB(h)}
function onAct(a){var p=a.split(':'),k=p[0],v=a.slice(k.length+1);
 if(k==='q'){ask(v);return}
 if(k==='open'){var it=null;IDX.forEach(function(x){if(x.id===v)it=x});if(it){addU(titleOf(it));answer(v)}return}
 if(k==='ok'){stat('chat-solved-'+v);addB('해결되셨다니 다행이에요. 다른 오류도 적어 주세요.');return}
 if(k==='no'){stat('chat-unsolved-'+v);var it2=null;IDX.forEach(function(x){if(x.id===v)it2=x});var o=it2?objOf(it2):null;
  addB('<b class="t">안내대로 해도 안 되셨군요</b>연락하시기 전에 아래 3가지만 먼저 확인해 주세요.<ul style="margin:6px 0 0;padding-left:1.2em"><li>PC 앞에서 전화해 주세요.</li><li>화면에 나온 <b>오류 번호나 문구</b>를 그대로 말씀해 주세요.</li><li>스캐너 문제라면 <b>전원선과 USB 연결</b>을 확인해 주세요.</li></ul>'+callHtml(o&&o.contact));return}
 if(k==='c'){addB('<b class="t">문의 연락처</b>'+callHtml(''));return}
 if(k==='n'){if(v==='report'){stat('chat-report');addB('전달되었습니다. 다음 업데이트에 참고할게요! (질문 문장은 저장하지 않고, “찾지 못한 질문이 있었다”는 횟수만 기록돼요. 자세한 내용은 판매마당 도우미 하단의 ‘찾는 오류가 없나요?’에 문구만 남겨 주세요.)');return}
  if(v==='other'){stat('chat-other');addB('찾으시는 안내가 없군요. <b>오류 번호나 화면 문구</b>로 다시 적어 보시거나, 아래에서 문의처를 확인해 주세요.'+chips([['c:ask','문의 연락처 보기','pri']]));return}}}
/* 구성 */
function build(){css();
 BTN=mk('button',null,'<span class="ic" aria-hidden="true"></span><span>'+E(CFG.title)+'</span>');BTN.id='phdc-btn';BTN.type='button';BTN.setAttribute('aria-expanded','false');BTN.setAttribute('aria-controls','phdc-panel');
 PANEL=mk('section',null,'');PANEL.id='phdc-panel';PANEL.setAttribute('role','dialog');PANEL.setAttribute('aria-label',CFG.title);
 PANEL.innerHTML='<div id="phdc-h"><b>'+E(CFG.title)+'</b><button type="button" id="phdc-new" aria-label="새로 시작" title="새로 시작">↺</button><button type="button" id="phdc-x" aria-label="닫기">✕</button></div>'
  +'<div id="phdc-notice">고객 이름·가입번호·전화번호는 적지 마세요. 오류 번호나 화면 문구만 적어 주세요.</div><div id="phdc-log" aria-live="polite"></div><div id="phdc-warn"></div>'
  +'<form id="phdc-f" autocomplete="off"><input type="text" id="phdc-i" maxlength="120" placeholder="오류 번호·문구를 적어 주세요" aria-label="질문 입력" enterkeyhint="send"><button type="submit" id="phdc-s">보내기</button></form>'
  +'<div id="phdc-foot">정리된 안내를 찾아 보여 드려요 · AI도 정리된 안내 안에서만 답해요</div>';
 document.body.appendChild(BTN);document.body.appendChild(PANEL);
 LOG=PANEL.querySelector('#phdc-log');INP=PANEL.querySelector('#phdc-i');SEND=PANEL.querySelector('#phdc-s');var WARN=PANEL.querySelector('#phdc-warn');
 function toggle(on){OPENED=on===undefined?!OPENED:on;PANEL.classList.toggle('on',OPENED);BTN.setAttribute('aria-expanded',OPENED?'true':'false');if(OPENED){if(!LOG.children.length)hello();stat('chat-open');setTimeout(function(){INP.focus()},50)}}
 BTN.addEventListener('click',function(){toggle()});PANEL.querySelector('#phdc-x').addEventListener('click',function(){toggle(false);BTN.focus()});
 PANEL.querySelector('#phdc-new').addEventListener('click',function(){LOG.innerHTML='';LAST=null;hello();INP.value='';WARN.className='';INP.focus()});
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&OPENED){toggle(false);BTN.focus()}});
 PANEL.querySelector('#phdc-f').addEventListener('submit',function(e){e.preventDefault();var v=INP.value;INP.value='';WARN.className='';ask(v)});
 INP.addEventListener('input',function(){var t=INP.value,p=hasPII(t);if(p){WARN.textContent='주의: '+(p==='숫자'?'숫자가 길게 이어지는 내용':p+' 모양의 내용')+'이 보여요. 개인정보는 적지 말아 주세요.';WARN.className='on';SEND.disabled=true}else{WARN.className='';SEND.disabled=false}});
 LOG.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-a]');if(b){onAct(b.getAttribute('data-a'));return}var a=e.target.closest&&e.target.closest('a[data-call]');if(a){stat('chat-call-'+String(a.getAttribute('data-call')).replace(/[^\w]/g,''))}});
 window.phdChat={open:function(){toggle(true)},close:function(){toggle(false)},ask:function(q){toggle(true);ask(q)}}}
function init(){
 if(!isWeb()&&location.protocol!=='file:')return;
 var u=CFG.content;
 var done=function(D){var ok=D&&Array.isArray(D.err)&&Array.isArray(D.faq)&&D.contacts;if(!ok)return;applyContent(D);build();
  if(CFG.photos||true){fetch((CFG.base||'')+'photos.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){if(j&&j.photos)PH=j.photos}).catch(function(){})}};
 if(!window.fetch){return}
 fetch((CFG.base||'')+u,{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(done).catch(function(){})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

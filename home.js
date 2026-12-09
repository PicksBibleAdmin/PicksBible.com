/* PicksBible home page: renders the design-canvas layouts (desktop / tablet / phone) with live data.
   Layout files: home-desktop.html, home-tablet.html, home-phone.html  (exported from the canvas, styling unchanged)
   Uses globals from app.js: D, wat, esc, lgName, sortByLeague, tipOdd, affHtml, affFor, getVIP, getET, getBO, showVipDay, pbDateW, store, urlSport */
(function(){
var root=document.querySelector("[data-home-root]");
if(!root)return;
function start(X){
var D=X.D,wat=X.wat,esc=X.esc,lgName=X.lgName,sortByLeague=X.sortByLeague,tipOdd=X.tipOdd,affHtml=X.affHtml,affFor=X.affFor,getVIP=X.getVIP,getET=X.getET,getBO=X.getBO,showVipDay=X.showVipDay,pbDateW=X.pbDateW,store=X.store,urlSport=X.urlSport;
document.body.classList.add("home-v3");
var MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
var WD=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
var STEP={desktop:324,tablet:312,phone:288}, VIS={desktop:4,tablet:2,phone:1};
var pal=[["#0b4a7d","#1d6fb0"],["#8b1e2d","#b8374a"],["#15803d","#22c55e"],["#b91c1c","#ef4444"],["#6f86e8","#8da4f3"],["#6d28d9","#a78bfa"],["#c2410c","#fb923c"]];
function hue(n){var x=0;n=String(n||"");for(var k=0;k<n.length;k++)x+=n.charCodeAt(k);return pal[x%pal.length]}
function ini(n){return String(n||"").replace(/[^A-Za-z]/g,"").slice(0,2).toUpperCase()||"?"}
function bp(){var w=window.innerWidth;return w>=1100?"desktop":w>=700?"tablet":"phone"}
var sport="football";try{sport=urlSport()||store("pb.sport")||"football"}catch(e){}
if(sport!=="basketball")sport="football";
var day="today", idx=0, shells={}, cur="";
function ymdFor(){return wat({yesterday:-1,today:0,tomorrow:1}[day])}
function dayName(d){var k=d||day;return k==="yesterday"?"Yesterday":k==="tomorrow"?"Tomorrow":"Today"}
function longDate(ymd){try{return pbDateW(ymd)}catch(e){var p=ymd.split("-");return WD[new Date(+p[0],+p[1]-1,+p[2]).getDay()]+" "+(+p[2])+" "+MON[+p[1]-1]+" "+p[0]}}

/* ---------- template engine for the canvas files (sc-for / sc-if / {{holes}}) ---------- */
function ev(expr,scope){try{return new Function("s","with(s){return ("+expr+")}")(scope)}catch(e){return ""}}
var holeRe=/\{\{([\s\S]*?)\}\}/g;
function sub(str,scope){return str.replace(holeRe,function(m,e){var v=ev(e,scope);return v==null?"":String(v)})}
function expand(node,scope,out){
  if(node.nodeType===3){out.push(document.createTextNode(sub(node.nodeValue,scope)));return}
  if(node.nodeType!==1)return;
  var tag=node.tagName.toLowerCase();
  if(tag==="sc-for"){
    var lm=/\{\{([\s\S]*?)\}\}/.exec(node.getAttribute("list")||""),list=lm?ev(lm[1],scope):[],as=node.getAttribute("as")||"item";
    (list||[]).forEach(function(it,i){var s2=Object.create(scope);s2[as]=it;s2.index=i;Array.prototype.forEach.call(node.childNodes,function(c){expand(c,s2,out)})});return}
  if(tag==="sc-if"){
    var vm=/\{\{([\s\S]*?)\}\}/.exec(node.getAttribute("value")||""),v=vm?ev(vm[1],scope):true;
    if(!v)return;Array.prototype.forEach.call(node.childNodes,function(c){expand(c,scope,out)});return}
  var el=(node.namespaceURI&&node.namespaceURI!=="http://www.w3.org/1999/xhtml")?document.createElementNS(node.namespaceURI,node.localName):document.createElement(tag),htmlAttr=null;
  Array.prototype.forEach.call(node.attributes,function(a){
    if(/^on/i.test(a.name)||a.name==="hint-placeholder-count"||a.name==="hint-placeholder-val")return;
    if(a.name==="data-html"){htmlAttr=sub(a.value,scope);return}
    el.setAttribute(a.name,sub(a.value,scope))});
  if(htmlAttr!==null)el.innerHTML=htmlAttr;
  else{var kids=[];Array.prototype.forEach.call(node.childNodes,function(c){expand(c,scope,kids)});kids.forEach(function(k){el.appendChild(k)})}
  out.push(el)}

/* ---------- data -> canvas values ---------- */
function vipTickets(){
  var t=wat(0).split("-"),Y=+t[0],M=+t[1]-1,today=wat(0),all=[];
  [[Y,M],[M?Y:Y-1,M?M-1:11]].forEach(function(p){getVIP(p[0],p[1],"bronze").forEach(function(x){if(x.ymd<=today&&(x.st==="won"||x.st==="lost"||x.st==="locked"))all.push(x)})});
  all.sort(function(a,b){return a.ymd<b.ymd?1:-1});
  return all.slice(0,15).map(function(x){
    var p=x.ymd.split("-"),dt=new Date(+p[0],+p[1]-1,+p[2]),od=parseFloat(x.odds),won=x.st==="won";
    return {ymd:x.ymd,date:(+p[2])+" "+MON[+p[1]-1].slice(0,3),weekday:WD[dt.getDay()],odds:x.odds||"-",won:won,lost:x.st==="lost",
      ret:won&&od?"+"+(od-1).toFixed(2)+"u":x.st==="lost"?"-1.00u":"-",retColor:won?"#16a34a":x.st==="lost"?"#dc2626":"#9a9aa0"}});
}
function matchList(){
  var list=(D[sport]&&D[sport][day])||[];
  var sure=list.filter(function(m){return m.sure});
  return sortByLeague(sure.length?sure:list.slice(0,12));
}
function rowsVals(){
  var out=[],last=null,bb=sport==="basketball";
  matchList().forEach(function(m){
    var k=lgName(m.lg);
    if(k!==last){last=k;out.push({isGroup:true,isMatch:false,group:String(k).toUpperCase()})}
    var o=m.o||[],hh=hue(m.h),aa=hue(m.a),to=tipOdd(m),bet="";
    try{if(affFor("table",m.ax).length)bet=affHtml("table",m.ax)}catch(e){}
    var ou=bb?(m.ts?String(m.ts)+(m.tl?" "+m.tl:""):"-"):(m.ou?(m.ou==="Over"?"Over 2.5":"Under 2.5"):"-");
    out.push({isGroup:false,isMatch:true,time:m.t,home:m.h,away:m.a,hI:ini(m.h),aI:ini(m.a),hBg:hh[0],hBd:hh[1],aBg:aa[0],aBd:aa[1],
      o1:o[0]||"-",ox:bb?"-":(o[1]||"-"),o2:bb?(o[1]||"-"):(o[2]||"-"),tip:String(m.pk||m.tip||"-"),tipOdd:to||"",
      conf:m.conf?String(m.conf).replace("%","")+"%":"-",btts:m.gg||"-",cs:bb?"-":(m.cs||"-"),ou:ou,bet:bet});
  });
  return out;
}
function oddsFor(sp,h,a){var l=(D[sp]&&D[sp][day])||[];for(var i=0;i<l.length;i++)if(l[i].h===h&&l[i].a===a)return l[i];return null}
function cardItems(kind){
  var items=[];
  if(kind==="banker"){["football","basketball"].forEach(function(sp){var v=getET(sp,ymdFor());if(v)items.push({sp:sp,h:v.h,a:v.a,t:v.t,lg:v.lg,st:v.st,sc:v.act||v.score||"",pick:"",by:v.by,hc:v.hc,ac:v.ac,mk:v.mk})})}
  else{(getBO(sport,ymdFor())||[]).slice(0,6).forEach(function(r){items.push({sp:sport,h:r.h,a:r.a,t:r.t,lg:r.lg,st:r.st,sc:r.sc||"",pick:String(r.pick||""),hc:r.hc,ac:r.ac})})}
  return items.map(function(x){
    var m=oddsFor(x.sp,x.h,x.a)||{},o=m.o||[],pk=String(x.pick||m.pk||m.tip||"").trim();
    x.o=o;x.pk=pk;x.tipLabel=pk||String(m.tip||"");x.conf=m.conf?String(m.conf).replace("%",""):"";return x});
}
/* ---------- card markup (identical to the canvas cards) ---------- */
function crest(n,c,px,fs,bd){var h=hue(n);return '<div style="width:'+px+'px;height:'+px+'px;flex:none;border-radius:999px;background:'+h[0]+';box-shadow:inset 0 0 0 '+bd+'px '+h[1]+';display:flex;align-items:center;justify-content:center;font:700 '+fs+"px 'HelvNow',sans-serif\">"+ini(n)+'</div>'}
function statusOf(x){return x.st==="won"?"WON":x.st==="lost"?"LOST":""}
function boxes(x,big){
  var bb=x.sp==="basketball",labels=bb?["1","2"]:["1","X","2"],h=big?46:42,w=big?"":"width:50px;",out="";
  labels.forEach(function(l,i){
    var v=x.o[i]||"-",hit=x.pk===l||(l==="1"&&/^home/i.test(x.pk))||(l==="2"&&/^away/i.test(x.pk));
    out+=big?'<div style="height:46px;border-radius:10px;background:'+(hit?"rgba(34,197,94,.12)":"#1a1a1c")+';box-shadow:inset 0 0 0 '+(hit?"1.5px #22c55e":"1px rgba(255,255,255,.022)")+';display:flex;align-items:center;justify-content:space-between;padding:0 12px"><span style="font:500 13px \'HelvNow\',sans-serif;color:#9a9aa0">'+l+'</span><span style="font:700 15px \'HelvNow\',sans-serif;color:'+(hit?"#22c55e":"#f5f5f7")+'">'+esc(v)+'</span></div>'
      :'<div style="width:50px;height:42px;border-radius:9px;background:'+(hit?"rgba(34,197,94,.14)":"#0f0f10")+';'+(hit?"box-shadow:inset 0 0 0 1.5px #22c55e;color:#22c55e":"color:#f5f5f7")+';display:flex;align-items:center;justify-content:center;font:700 14px \'HelvNow\',sans-serif">'+esc(v)+'</div>'});
  return out;
}
function bigCard(x){
  var st=statusOf(x),mid=x.sc&&x.st?esc(x.sc):esc(x.t),bb=x.sp==="basketball";
  var dot=st?"#7a7a80":"#8da4f3",lab=st?"FT":"TODAY";
  var b4;
  if(st)b4=st==="WON"?'<div style="height:46px;border-radius:10px;background:#22c55e;color:#052e16;display:flex;align-items:center;justify-content:center;gap:6px;font:700 14px \'HelvNow\',sans-serif"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#052e16" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>WON</div>':'<div style="height:46px;border-radius:10px;background:rgba(239,68,68,.16);box-shadow:inset 0 0 0 1px #ef4444;color:#f87171;display:flex;align-items:center;justify-content:center;font:700 14px \'HelvNow\',sans-serif">LOST</div>';
  else b4='<div style="height:46px;border-radius:10px;background:#1a1a1c;box-shadow:inset 0 0 0 1px rgba(255,255,255,.022);display:flex;align-items:center;justify-content:center;font:500 14px \'HelvNow\',sans-serif;color:#9a9aa0">'+(x.conf?"+"+esc(x.conf):esc(x.tipLabel||"TIP"))+'</div>';
  var bx=boxes(x,true);if(bb)bx+='<div style="height:46px;border-radius:10px;background:#1a1a1c;box-shadow:inset 0 0 0 1px rgba(255,255,255,.022);display:flex;align-items:center;justify-content:center;font:500 14px \'HelvNow\',sans-serif;color:#cfcfd4">'+esc(x.tipLabel||"TIP")+'</div>';
  return '<div style="min-width:0;background:linear-gradient(180deg,#1b1b1d,#121214);border-radius:16px;box-shadow:inset 0 0 0 1px #2a2a2c;padding:14px;display:flex;flex-direction:column;gap:12px">'+
   '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><div style="font:500 12px \'HelvNow\',sans-serif;color:#9a9aa0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(x.lg||"")+'</div><div style="display:flex;align-items:center;gap:6px;font:700 12px \'HelvNow\',sans-serif;letter-spacing:.04em;color:#f5f5f7;white-space:nowrap"><span style="width:8px;height:8px;border-radius:999px;background:'+dot+';box-shadow:0 0 8px '+dot+'"></span>'+lab+'</div></div>'+
   '<div style="display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px"><div style="display:flex;align-items:center;gap:8px;min-width:0">'+crest(x.h,x.hc,34,12,2)+'<div style="font:700 15px \'HelvNow\',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(x.h)+'</div></div>'+
   '<div style="font:700 24px \'HelvNow\',sans-serif;letter-spacing:.02em;text-align:center">'+mid+'</div>'+
   '<div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;min-width:0"><div style="font:700 15px \'HelvNow\',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right">'+esc(x.a)+'</div>'+crest(x.a,x.ac,34,12,2)+'</div></div>'+
   '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">'+bx+b4+'</div></div>';
}
function compactCard(x){
  var st=statusOf(x),foot=(st?"Full time"+(x.sc?" &middot; "+esc(x.sc):""):dayName()+", "+esc(x.t))+" &middot; "+esc(x.lg||"");
  var chip=st?'<span style="background:'+(st==="WON"?"rgba(34,197,94,.16);color:#4ade80":"rgba(239,68,68,.16);color:#f87171")+';border-radius:0;margin:-7px 0;padding:11px 14px;font:700 11px \'HelvNow\',sans-serif">'+st+'</span>':'<span style="background:#25283a;color:#b4c4f8;border-radius:0;margin:-7px 0;padding:11px 14px;font:700 11px \'HelvNow\',sans-serif">'+(x.conf?"+"+esc(x.conf):esc(x.tipLabel||"TIP"))+'</span>';
  return '<div style="background:#1c1c1e;border-radius:12px;overflow:hidden"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px"><div style="display:flex;flex-direction:column;gap:9px;min-width:0;flex:1">'+
   '<div style="display:flex;align-items:center;gap:9px;min-width:0">'+crest(x.h,x.hc,22,8,1.5)+'<div style="font:600 14px \'HelvNow\',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(x.h)+'</div></div>'+
   '<div style="display:flex;align-items:center;gap:9px;min-width:0">'+crest(x.a,x.ac,22,8,1.5)+'<div style="font:600 14px \'HelvNow\',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(x.a)+'</div></div></div>'+
   '<div style="display:flex;gap:6px;flex:none">'+boxes(x,false)+'</div></div>'+
   '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:#161618;padding:7px 0 7px 12px;font:500 12px \'HelvNow\',sans-serif;color:'+(st==="WON"?"#f59e0b":"#9a9aa0")+'"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+foot+'</span>'+chip+'</div></div>';
}
function fillMounts(host,size){
  ["banker","bets"].forEach(function(k){
    var m=host.querySelector('[data-mount="'+k+'"]');if(!m)return;
    var items=cardItems(k);
    m.innerHTML=items.length?items.map(size==="phone"?compactCard:bigCard).join(""):'<div style="grid-column:1/-1;padding:22px 4px;color:#9a9aa0;font:500 14px \'HelvNow\',sans-serif">'+(k==="banker"?"No banker bet selected for this day yet.":"No bets posted for this day yet.")+'</div>';
    if(k==="banker"){
      var chip=m.parentElement&&m.parentElement.querySelector("span");
      var hdr=m.previousElementSibling;if(hdr){Array.prototype.forEach.call(hdr.querySelectorAll("span"),function(s){if(/PICKS?/i.test(s.textContent))s.textContent=items.length+(size==="phone"?" picks":" PICKS")})}
    }
  });
}
/* ---------- text that depends on the selected day / sport ---------- */
var ACTIVE="color:#fff;background:#25283a;box-shadow:inset 0 0 0 1.5px #8fa8f5",IDLE="color:#c7c7cc;background:transparent;box-shadow:inset 0 0 0 1px #3a3a3d";
function patchTexts(host,size){
  var ymd=ymdFor(),ld=longDate(ymd);
  Array.prototype.forEach.call(host.querySelectorAll("span,div"),function(n){
    if(n.children.length)return;var t=n.textContent;
    if(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) \d{1,2}(st|nd|rd|th) \w+ \d{4}$/.test(t))n.textContent=ld;
    else if(/^(Today|Yesterday|Tomorrow)$/.test(t)&&n.tagName==="DIV"&&n.closest("[data-mount]")==null&&n.parentElement&&n.parentElement.children.length===2)n.textContent=dayName();
  });
  Array.prototype.forEach.call(host.querySelectorAll("div"),function(n){
    if(n.children.length&&n.querySelector("span")&&/^Sure\s/i.test(n.textContent.trim())&&n.children.length===1&&n.firstElementChild.tagName==="SPAN")n.firstElementChild.textContent=(sport==="football"?"football":"basketball")+" predictions";
  });
  /* sport tabs (Football / Basketball links in the headers and the date row) */
  Array.prototype.forEach.call(host.querySelectorAll("a"),function(a){
    var t=a.textContent.trim();
    if(t==="Football"||t==="Basketball"){var on=(t==="Football")===(sport==="football");
      var s=a.getAttribute("style")||"";
      if(/#25283a|transparent/.test(s)&&/inset 0 0 0 1/.test(s)){a.setAttribute("style",s.replace(/color:#[0-9a-f]{3,6};background:[^;]+;box-shadow:[^;"]+/i,on?ACTIVE:IDLE))}
      a.setAttribute("data-sport",t.toLowerCase())}
    if(t==="Yesterday"||t==="Today"||t==="Tomorrow"){a.setAttribute("data-day",t.toLowerCase());
      var on2=t.toLowerCase()===day,s2=a.getAttribute("style")||"";
      a.setAttribute("style",s2.replace(/background:[^;]+;color:[^;]+;box-shadow:inset 0 0 0 1\.5px #8fa8f5|background:rgba\(255,255,255,\.035\);color:#c7c7cc;box-shadow:inset 0 0 0 1px rgba\(255,255,255,\.18\)/,on2?"background:#25283a;color:#fff;box-shadow:inset 0 0 0 1.5px #8fa8f5":"background:rgba(255,255,255,.035);color:#c7c7cc;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)"))}
  });
}
function wire(host,size){
  host.addEventListener("click",function(e){
    var a=e.target.closest&&e.target.closest("a[data-sport],a[data-day]");
    if(a){e.preventDefault();if(a.dataset.sport){sport=a.dataset.sport;try{store("pb.sport",sport)}catch(_){}}if(a.dataset.day)day=a.dataset.day;idx=0;render();return}
    var t=e.target.closest&&e.target.closest("[data-ymd]");
    if(t){var y=t.getAttribute("data-ymd"),V=getVIP(+y.slice(0,4),+y.slice(5,7)-1,"bronze").filter(function(v){return v.ymd===y})[0];if(V&&V.legs){try{showVipDay("Gold",V)}catch(_){}}}
    var b=e.target.closest&&e.target.closest("button");
    if(b){var l=b.getAttribute("aria-label")||"";var n=vipTickets().length,mx=Math.max(0,n-VIS[size]);
      if(l==="Newer dates"){idx=Math.max(0,idx-2);render()}else if(l==="Older dates"){idx=Math.min(mx,idx+2);render()}}
  });
}
var LINKS={"home":"/","predictions":"predictions.html","football":"football-predictions.html","basketball":"basketball-predictions.html","expert tips":"expert-tips.html","bet forum":"https://t.me/picksbiblefreetips","blog":"blog.html","vip":"premium.html","join vip":"premium.html","about us":"about.html","contact us":"contact.html","login":"account.html#login","sign up":"account.html#signup","faq":"legal.html#faq","results":"results.html","vip results":"results.html","premium":"premium.html","terms":"legal.html","privacy":"legal.html#privacy","telegram":"https://t.me/picksbiblefreetips","google":"account.html#signup"};
function fixLinks(host){
  Array.prototype.forEach.call(host.querySelectorAll("footer div"),function(g){var k=g.children;if(k.length===5&&k[0].querySelector("svg")&&/(46|50)px/.test(k[0].getAttribute("style")||"")&&!g.__s){g.__s=1;var U=["https://t.me/picksbiblefreetips","https://youtube.com/","https://instagram.com/","https://x.com/","https://facebook.com/"];Array.prototype.forEach.call(k,function(c,i){c.style.cursor="pointer";c.addEventListener("click",function(){window.open(U[i],"_blank","noopener")})})}});
  Array.prototype.forEach.call(host.querySelectorAll("a"),function(a){
    if(a.getAttribute("href")!=="#"||a.dataset.sport||a.dataset.day)return;
    var t=a.textContent.replace(/[^A-Za-z ]/g," ").replace(/\s+/g," ").trim().toLowerCase();
    for(var k in LINKS){if(t===k||t.indexOf(k)===0){a.setAttribute("href",LINKS[k]);if(/^https/.test(LINKS[k])){a.target="_blank";a.rel="noopener noreferrer"}break}}});
  Array.prototype.forEach.call(host.querySelectorAll("svg path"),function(p){var d=p.getAttribute("d")||"";
    if(/^M(4 7h16|1 9h16|3 9h16)/.test(d)){var b=p.closest("div");if(b){b.style.cursor="pointer";b.addEventListener("click",function(){var t=document.querySelector(".menu-toggle");if(t)t.click()})}}});
  Array.prototype.forEach.call(host.querySelectorAll("div"),function(d){if(!d.children.length&&d.textContent.trim()==="More"){var b=d.parentElement;if(b&&!b.dataset.m){b.dataset.m=1;b.style.cursor="pointer";b.addEventListener("click",function(){var t=document.querySelector(".menu-toggle");if(t)t.click()})}}});
}
/* ---------- render ---------- */
function render(){
  var size=bp();
  function go(html){
    var tpl=document.createElement("div");tpl.innerHTML=html;
    var n=vipTickets().length,mx=Math.max(0,n-VIS[size]);if(idx>mx)idx=mx;
    var vals={tickets:vipTickets(),tx:-idx*STEP[size],prevOp:idx<=0?.35:1,nextOp:idx>=mx?.35:1,prev:"",next:"",loggedIn:false,loggedOut:true,rows:rowsVals()};
    var kids=[];Array.prototype.forEach.call(tpl.childNodes,function(c){expand(c,vals,kids)});
    var host=document.createElement("div");kids.forEach(function(k){host.appendChild(k)});
    fillMounts(host,size);patchTexts(host,size);
    var sy=window.scrollY;
    root.innerHTML="";root.appendChild(host);cur=size;
    if(!root.__w){root.__w=1;wire(root,size)}
    /* sidebar / header links that open the existing drawer */
    Array.prototype.forEach.call(root.querySelectorAll("[aria-label='Menu']"),function(b){b.addEventListener("click",function(){var t=document.querySelector(".menu-toggle");if(t)t.click()})});
    fixLinks(host);
    var seo=document.querySelector("[data-seo]"),ft=host.querySelector("footer");if(seo&&ft)ft.parentNode.insertBefore(seo,ft);
    window.scrollTo(0,sy);
    if(!render.done){render.done=1;document.dispatchEvent(new Event("pb:homeready"))}
  }
  if(shells[size])return go(shells[size]);
  fetch("home-"+size+".html?v=18").then(function(r){return r.text()}).then(function(h){shells[size]=h;go(h)}).catch(function(){document.dispatchEvent(new Event("pb:homeready"))});
}
var rt;window.addEventListener("resize",function(){clearTimeout(rt);rt=setTimeout(function(){if(bp()!==cur)render()},150)});
window.__pbHomeRender=render;render();
}
if(window.PBX)start(window.PBX);else document.addEventListener("pb:ready",function(){start(window.PBX)});
})();

/* ---- kick-off times in the visitor's own time zone. Stored times are Nigeria time (WAT = UTC+1). "+1 / -1" marks a different calendar day. ---- */
var TZPREF="local";try{TZPREF=localStorage.getItem("pb.tz")||"local"}catch(e){}
var RTZ="Africa/Lagos";try{RTZ=Intl.DateTimeFormat().resolvedOptions().timeZone||"Africa/Lagos"}catch(e){}
var VTZ=TZPREF==="wat"?"Africa/Lagos":RTZ, LTF=null;
try{LTF=new Intl.DateTimeFormat("en-GB",{timeZone:VTZ,hour:"2-digit",minute:"2-digit",hour12:false,year:"numeric",month:"2-digit",day:"2-digit"})}catch(e){LTF=null}
function lt(k){k=String(k||"");var raw=k.slice(11,16);if(!LTF||VTZ==="Africa/Lagos"||k.length<16)return raw;
  var y=+k.slice(0,4),mo=+k.slice(5,7),d=+k.slice(8,10),h=+k.slice(11,13),mi=+k.slice(14,16),inst=new Date(Date.UTC(y,mo-1,d,h-1,mi));if(isNaN(inst.getTime()))return raw;
  var p={};LTF.formatToParts(inst).forEach(function(x){p[x.type]=x.value});var t=(p.hour==="24"?"00":p.hour)+":"+p.minute;
  var diff=Math.round((Date.UTC(+p.year,+p.month-1,+p.day)-Date.UTC(y,mo-1,d))/864e5);return diff>0?t+"\u207A\u00B9":diff<0?t+"\u207B\u00B9":t}
function tzLabel(){try{var o=new Intl.DateTimeFormat("en-US",{timeZone:RTZ,timeZoneName:"shortOffset"}).formatToParts(new Date()).filter(function(x){return x.type==="timeZoneName"})[0];return o?o.value:"your time zone"}catch(e){return "your time zone"}}

(function(){
/* ======================================================================
   LIVE DATA: one public document in Firestore (public/live), written by the admin
   panel on every save. The site shows ONLY what is in it (= items switched to Live).
   One read per page view keeps the free quota safe.
   ====================================================================== */
var LIVE_URL="https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/public/live?key=AIzaSyBBnSFHx_z1YWwOXz6sdKOSzelTIuvusa8";
/* public documents come through our cached /api/fs (about one database read a minute for everyone); direct read only if that fails */
function fsGet(name,direct){return fetch("/api/fs?d="+name).then(function(r){if(r.ok)return r;throw 0}).catch(function(){return fetch(direct)})}
function fsVal(v){
  if(!v)return null;
  if("stringValue" in v)return v.stringValue;
  if("integerValue" in v)return Number(v.integerValue);
  if("doubleValue" in v)return v.doubleValue;
  if("booleanValue" in v)return v.booleanValue;
  if("timestampValue" in v)return v.timestampValue;
  if("mapValue" in v)return fsMap(v.mapValue.fields||{});
  if("arrayValue" in v)return (v.arrayValue.values||[]).map(fsVal);
  return null;
}
function fsMap(f){var o={};Object.keys(f).forEach(function(k){o[k]=fsVal(f[k])});return o}
function wat(dOffset){ /* yyyy-mm-dd in Nigerian time, shifted by dOffset days */
  var p=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Lagos",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  var t=new Date(p+"T12:00:00Z");t.setUTCDate(t.getUTCDate()+(dOffset||0));return t.toISOString().slice(0,10);
}
/* flag emoji from a 2-letter code; England, Scotland, Wales and Northern Ireland have their own flags (not the letters EN/SC/WA/NI, which are other countries) */
var UK_TAGS={EN:"gbeng",SC:"gbsct",WA:"gbwls",NI:"gbnir"}, UK_NAMES={"england":"EN","scotland":"SC","wales":"WA","northern ireland":"NI"};
function emojiFlag(code){
  code=String(code||"").toUpperCase();
  if(UK_TAGS[code])return "\uD83C\uDFF4"+UK_TAGS[code].split("").map(function(x){return String.fromCodePoint(0xE0000+x.charCodeAt(0))}).join("")+String.fromCodePoint(0xE007F);
  if(code.length!==2)return "";
  return code.split("").map(function(x){return String.fromCodePoint(127397+x.charCodeAt(0))}).join("");
}
function flagOf(country){
  var nm=String(country||"").trim(), c=UK_NAMES[nm.toLowerCase()]||(window.PB.countryFlags||{})[nm];
  if(!c){   /* not in the short list: use the master league list (every country there has a code) */
    var M=window.PB_LEAGUES||{};
    ["football","basketball"].forEach(function(sp){if(c)return;(M[sp]||[]).forEach(function(g){if(!c&&String(g.c).toLowerCase()===nm.toLowerCase()&&g.code)c=g.code})});
  }
  if(!c||c.length!==2)return /\(|^international$|^world$/i.test(nm)?"\uD83C\uDF0D":"";   /* Europe (UEFA), Africa (CAF), International ... = globe */
  return emojiFlag(c);
}
function lgKey(P,sport,comp,country){
  var nrm=function(x){return String(x||"").toLowerCase().replace(/[^a-z0-9]/g,"")};
  var cn=nrm(country), n=nrm(comp);
  if(cn&&n.indexOf(cn)===0&&n.length>cn.length)n=n.slice(cn.length);   /* "Austria Bundesliga" -> "bundesliga" */
  for(var k in P.leagues){var l=P.leagues[k];if(l.sport===sport&&nrm(l.name)===n&&(!cn||nrm(l.country)===cn))return k}
  /* a league with a country is NEVER matched to another country's league of the same name (Austria vs Germany Bundesliga) */
  var key="db_"+sport+"_"+(cn?cn+"_":"")+n;
  if(!P.leagues[key]){
    var nm=String(comp||"Other"), c0=String(country||"");
    if(c0&&nm.toLowerCase().indexOf(c0.toLowerCase())===0&&nm.length>c0.length)nm=nm.slice(c0.length).replace(/^[\s:\-\u00b7]+/,"");
    P.leagues[key]={name:nm,sport:sport,flag:flagOf(country),country:country||"Other"};
  }
  return key;
}
function applyLive(P,live){
  P.__ids={};
  var days={}; days[wat(-1)]="yesterday"; days[wat(0)]="today"; days[wat(1)]="tomorrow";
  P.football={yesterday:[],today:[],tomorrow:[]};
  P.basketball={yesterday:[],today:[],tomorrow:[]};
  P.propsByDate={};
  var d=new Date(wat(0)+"T12:00:00Z");
  P.site.today=d.getUTCDate()+" "+["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()]+" "+d.getUTCFullYear();
  var fixtures=(live&&live.fixtures)||[], props=(live&&live.props)||[];
  fixtures.sort(function(a,b){return String(a.kickoff).localeCompare(String(b.kickoff))});
  P.byDate={football:{},basketball:{}};
  P.home={etl:{football:{},basketball:{}},et:{football:{},basketball:{}},bo:{football:{},basketball:{}},vip:{bronze:{}}};
  (live&&live.vip||[]).forEach(function(x){if(x&&x.ymd&&x.tier==="bronze")P.home.vip.bronze[x.ymd]={odds:x.odds||"",st:x.st||"",legs:x.legs||null,lk:x.lk||null}});
  fixtures.forEach(function(f){addFx(P,f,days)});
  props.sort(function(a,b){return String(a.kickoff).localeCompare(String(b.kickoff))});
  props.forEach(function(p){addProp(P,p)});
}
/* ---------- AFFILIATE PARTNER BUTTONS: one master list (admin tab "8. Partners") shown in four places ----------
   Each place has a fixed number of slots [desktop, phone], so buttons never overflow. Partners are matched to the visitor's country,
   ordered by priority, and only partners with a logo and an https link are ever shown. */
var AFF_URL="https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/public/aff?key=AIzaSyBBnSFHx_z1YWwOXz6sdKOSzelTIuvusa8";
var AFF={list:[],cc:""}; window.PB_AFF=AFF; var AFFCAP={bets:[3,2],table:[2,2],props:[3,2],banker:[4,3]};
function affBlob(d){try{var m=/^data:([^;]+);base64,(.*)$/.exec(d);if(!m)return"";var b=atob(m[2]),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return URL.createObjectURL(new Blob([a],{type:m[1]}))}catch(e){return""}}
function loadAff(done){
  var fin=false,n=2;
  function one(){if(--n===0)end()}
  function end(){if(fin)return;fin=true;clearTimeout(t);done()}
  var t=setTimeout(end,1200);
  try{fsGet("aff",AFF_URL).then(function(r){return r.ok?r.json():{}}).then(function(j){try{var d=j&&j.fields?fsMap(j.fields):null;AFF.list=((d&&d.partners)||[]).filter(function(p){return p&&p.on!==false&&p.logo&&/^https:\/\//i.test(p.url||"")});AFF.list.forEach(function(p){p.src=affBlob(p.logo);p.logo=""})}catch(e){}one()}).catch(one)}catch(e){one()}
  try{var q=new URLSearchParams(location.search).get("affcc"),sc="";try{sc=localStorage.getItem("pb.cc")||""}catch(_){}
    if(q){AFF.cc=q.toUpperCase().slice(0,2);one()}
    else if(/^[A-Z]{2}$/.test(sc)){AFF.cc=sc;one();fetch("/api/geo").then(function(r){return r.ok?r.json():{}}).then(function(j){var c=String((j&&j.c)||"").toUpperCase();if(/^[A-Z]{2}$/.test(c))try{localStorage.setItem("pb.cc",c)}catch(_){}}).catch(function(){})}
    else fetch("/api/geo").then(function(r){return r.ok?r.json():{}}).then(function(j){AFF.cc=String((j&&j.c)||"").toUpperCase();if(/^[A-Z]{2}$/.test(AFF.cc))try{localStorage.setItem("pb.cc",AFF.cc)}catch(_){}one()}).catch(one)}catch(e){one()}
}
/* ax = the match's own override: "" (use the dashboard), "none", or "id1,id2" */
function affFor(pl,ax){
  var ids=ax?(ax==="none"?[]:String(ax).split(",")):null;
  var L=(AFF.list||[]).filter(function(p){
    if(!p.src)return false;
    var c=p.cc||[]; if(c.length&&!(AFF.cc&&c.indexOf(AFF.cc)>=0))return false;
    return ids?ids.indexOf(p.id)>=0:!!(p.pl&&p.pl[pl]);
  });
  L.sort(function(a,b){return (a.pri||99)-(b.pri||99)});
  return L.slice(0,AFFCAP[pl][window.matchMedia("(max-width:700px)").matches?1:0]);
}
function affEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function affHtml(pl,ax,cap){
  var L=affFor(pl,ax); if(!L.length)return "";
  return '<span class="affwrap">'+(cap?'<span class="affcap">'+affEsc(cap)+'</span>':'')+'<span class="affg">'+L.map(function(p){
    return '<a class="ax" href="'+affEsc(p.url)+'" target="_blank" rel="sponsored nofollow noopener" data-pl="'+pl+'" data-pn="'+affEsc(p.name)+'" aria-label="Bet with '+affEsc(p.name)+' (18+, opens their site)" title="Bet with '+affEsc(p.name)+'"><span class="lg" style="background:'+affEsc(p.bg||"#fff")+'"><img src="'+affEsc(p.src)+'" alt="" width="30" height="30" loading="lazy"></span><b>Bet</b></a>';
  }).join("")+'</span></span>';
}
/* a logo that fails to load turns into the partner's letters in its own colour, so a button never shows a broken image */
document.addEventListener("error",function(e){var i=e.target;if(i&&i.tagName==="IMG"&&i.closest&&i.closest(".ax")){var a=i.closest(".ax"),t=document.createElement("i");t.textContent=String(a.dataset.pn||"?").slice(0,2).toUpperCase();i.replaceWith(t)}},true);
function addProp(P,p){
  var k=String(p.kickoff||"").slice(0,10); if(!k)return;
  var team=p.team||"", other=team===p.home?p.away:p.home;
  (P.propsByDate[k]=P.propsByDate[k]||[]).push({k:p.market,player:p.player||"",team:team,opp:team?("vs "+other):(p.home+" v "+p.away),m:(p.home||"")+" v "+(p.away||""),fx:p.fixtureId||"",line:p.line||"",pick:p.side||"",odds:p.odds||"",st:p.st||"pending",a:(p.stat==null||p.stat==="")?"":String(p.stat),ft:String(p.ft||""),x:!!p.xt,c:p.conf==null?"":String(p.conf).replace("%","")});
}
/* Banker Bet market: the analyst picks a market, types the odds for every option and marks which one is ours.
   Returns {m:market, l:[option labels], o:[odds], i:index of our selection or -1}, or null when no market was chosen. */
var BB_OPTS={"1X2":["1","X","2"],"Double Chance":["1X","X2","12"],"BTTS":["Yes","No"],"Over/Under goals":["Over","Under"],"Home Over/Under":["Over","Under"],"Away Over/Under":["Over","Under"],"Handicap":["1","2"],"Moneyline":["1","2"],"Spread":["1","2"],"Total points":["Over","Under"],"Player Prop":["Over","Under"]};
function etBM(f){
  var e=f&&f.et; if(!e||!e.mk||!BB_OPTS[e.mk])return null;
  var base=BB_OPTS[e.mk], line=String(e.line||"").trim(), n=parseFloat(line), l=base.slice();
  if(line&&(e.mk==="Over/Under goals"||e.mk==="Total points"||e.mk==="Player Prop"))l=base.map(function(x){return x+" "+line});
  if(line&&(e.mk==="Home Over/Under"||e.mk==="Away Over/Under")){var tm=e.mk==="Home Over/Under"?f.home:f.away;l=base.map(function(x){return tm+" "+x+" "+line})}
  if((e.mk==="Spread"||e.mk==="Handicap")&&line&&!isNaN(n)){var sg=function(v){return (v>0?"+":"")+v};l=["1 "+sg(n),"2 "+sg(-n)]}
  var x=(f.sport==="basketball"?f.bb:f.fb)||{}, auto=e.mk==="1X2"?[x.o1,x.oX,x.o2]:e.mk==="Moneyline"?[x.o1,x.o2]:[];
  var o=base.map(function(_,i){return String(e["o"+i]||auto[i]||"").trim()});
  var i=parseInt(e.ours,10); if(isNaN(i)||i<0||i>=base.length)i=-1;
  /* "Our selection" not chosen in the admin: read it from the table tip (1 / 2 / X / Over ...) so the pick still shows its market and line */
  if(i<0&&e.mk!=="Player Prop"){var tk=String(x.tip||"").trim().split(/\s+/)[0].toUpperCase();if(tk)for(var j=0;j<base.length;j++)if(base[j].toUpperCase()===tk){i=j;break}}
  var pp=e.mk==="Player Prop"?(String(e.player||"").trim()+" "+String(e.stat||"").trim()).trim():"";
  return {m:e.mk,l:l,o:o,i:i,pp:pp,sel:(i>=0?(e.mk==="Player Prop"?(String(e.player||"").trim()+" "+l[i]+" "+String(e.stat||"").trim()).trim():l[i]):"")};
}
/* one fixture -> every list it belongs to (tables, expert tips, bets of the day). Used for the live document and for archived days. */
function addFx(P,f,days){
  if(f&&f.id){P.__ids=P.__ids||{};if(P.__ids[f.id])return;P.__ids[f.id]=1} /* the same match is never added twice (live document + archive day) */
  {
    var hd=String(f.kickoff||"").slice(0,10), sp=f.sport==="basketball"?"basketball":"football";
    var cname=(function(){var c=String(f.country||""),k=String(f.competition||"");if(!c)return k;if(k.toLowerCase().indexOf(c.toLowerCase())===0)k=k.slice(c.length).replace(/^[\s:\-\u00b7]+/,"");return c+": "+k})();
    if(f.et&&f.et.on&&hd)(P.home.etl[sp][hd]=P.home.etl[sp][hd]||[]).push({h:f.home,a:f.away,lg:cname,t:lt(f.kickoff),by:"Admin",st:f.et.st||"",sp:sp});
    var bm=(f.et&&f.et.on)?etBM(f):null;
    if(f.et&&f.et.on&&hd)P.home.et[sp][hd]={bm:bm,h:f.home,a:f.away,lg:cname,t:lt(f.kickoff),by:"Admin",st:f.et.st||(f.et.mk==="Player Prop"?"":((sp==="basketball"?(f.bb&&f.bb.st):(f.fb&&f.fb.st))==="won"||(sp==="basketball"?(f.bb&&f.bb.st):(f.fb&&f.fb.st))==="lost"?(sp==="basketball"?f.bb.st:f.fb.st):"")),ax:String(f.affx||""),reasoning:f.et.reasoning||"",cm:f.et.comment||"",act:f.et.act||"",mk:f.et.mk||"",aff:f.et.aff||"",hl:f.et.hl||"",al:f.et.al||"",hc:f.hc||"",ac:f.ac||"",sp:sp,tip:(f.et.pick||(bm&&bm.i>=0?bm.l[bm.i]:"")||(sp==="basketball"?(f.bb&&f.bb.tip):(f.fb&&f.fb.tip))||""),conf:String(f.et.conf||(sp==="basketball"?(f.bb&&f.bb.conf):(f.fb&&f.fb.conf))||"").replace("%",""),score:(sp==="basketball"?(f.bb&&f.bb.score):(f.fb&&f.fb.score))||"",odd:String(f.et.odd||"").trim()||(bm&&bm.i>=0?String(bm.o[bm.i]||""):"")||(function(){var x=sp==="basketball"?(f.bb||{}):(f.fb||{}),t=String(f.et.pick||x.tip||"");return t==="1"?x.o1:t==="2"?x.o2:t==="X"?x.oX:t==="1X"?x.dcOdds:""})()||""};
    if(f.bo&&f.bo.on&&hd){var bl=P.home.bo[sp][hd]=P.home.bo[sp][hd]||[];bl.push({ax:String(f.affx||""),lg:cname,t:(f.bo.st==="won"||f.bo.st==="lost")?"FT":lt(f.kickoff),h:f.home,a:f.away,pick:f.bo.pick||"",st:f.bo.st||"pending",sc:f.bo.score||""})}
    if(!((f.fb&&f.fb.live)||(f.bb&&f.bb.live)))return;
    if(f.sport==="basketball"){
      var bd=String(f.kickoff||"").slice(0,10), bday=days[bd]; if(!bd)return;
      var b=f.bb||{}, bt=(b.tip||"")+(b.tip&&String(b.spread||"").trim()?" "+String(b.spread).trim():"");   /* tip + handicap shown together, e.g. "1 -6.5" or "2 +10.5" */
      var bm={ax:String(f.affx||""),lg:lgKey(P,"basketball",f.competition,f.country),t:lt(f.kickoff),k:f.kickoff,h:f.home,a:f.away,
        o:[b.o1||"",b.o2||""],mls:(b.tip==="1"||b.tip==="2")?b.tip:"",pk:bt,tip:bt||"-",to:b.tipOdds||"",conf:b.conf||"",spread:b.spread||"",ts:b.totalSide||"",tl:b.totalLine||"",sure:!!b.sure,xp:!!f.xp,xt:f.xt||[],st:b.st||"pending",score:b.score||""};
      (P.byDate.basketball[bd]=P.byDate.basketball[bd]||[]).push(bm);
      if(bday){var bl=P.basketball[bday];bm.featured=bl.length<6;bl.push(bm)}
      return;
    }
    if(f.sport!=="football")return;
    var date=String(f.kickoff||"").slice(0,10), day=days[date]; if(!date)return;
    var v=f.fb||{};
    var m={ax:String(f.affx||""),lg:lgKey(P,"football",f.competition,f.country),t:lt(f.kickoff),k:f.kickoff,h:f.home,a:f.away,
      o:[v.o1||"",v.oX||"",v.o2||""],pk:v.tip||"",tip:v.tip||"-",gg:v.btts||"",ou:v.ou||"",conf:v.conf||"",to:v.tipOdds||"",dc:v.dc||"",dco:v.dcOdds||"",cs:v.cs||"",sure:!!v.sure,xp:!!f.xp,xt:f.xt||[],
      st:v.st||"pending",score:v.score||""};
    (P.byDate.football[date]=P.byDate.football[date]||[]).push(m);   /* any date: used by the calendar picker */
    if(day){var list=P.football[day];m.featured=list.length<6;list.push(m)}
  }
}
function loadLive(done){
  var finished=false;
  function fin(live){ if(finished)return; finished=true; try{applyLive(window.PB,live)}catch(e){try{console.error(e)}catch(_){}} done(); }
  var timer=setTimeout(function(){fin(null)},6000);
  try{
    fsGet("live&f=plain",LIVE_URL).then(function(r){return r.ok?r.json():{}}).then(function(j){clearTimeout(timer);fin(j&&j.p?j.p:(j&&j.fields?fsMap(j.fields):null))}).catch(function(){clearTimeout(timer);fin(null)});
  }catch(e){clearTimeout(timer);fin(null)}
}

/* ---- past days (up to 30 days back): one small document per day, read only when a visitor picks that date ---- */
var DAY_BASE="https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/public/day-";
var DAYST={};
function dayHas(ymd){
  var P=window.PB, e=["football","basketball"];
  return e.some(function(sp){return P.byDate&&P.byDate[sp]&&P.byDate[sp][ymd]&&P.byDate[sp][ymd].length})||
         e.some(function(sp){var l=P.home&&P.home.etl&&P.home.etl[sp]&&P.home.etl[sp][ymd];return l&&l.length});
}
function loadDay(ymd,cb){
  var done=false;function fin(){if(done)return;done=true;cb()}
  var timer=setTimeout(fin,6000);
  try{
    fsGet("day-"+ymd,DAY_BASE+ymd+"?key="+LIVE_URL.split("key=")[1]).then(function(r){return r.ok?r.json():{}}).then(function(j){
      clearTimeout(timer);
      try{var d=j&&j.fields?fsMap(j.fields):null;((d&&d.fixtures)||[]).forEach(function(f){addFx(window.PB,f,{})});((d&&d.props)||[]).forEach(function(p){addProp(window.PB,p)})}catch(e){try{console.error(e)}catch(_){}}
      fin();
    }).catch(function(){clearTimeout(timer);fin()});
  }catch(e){clearTimeout(timer);fin()}
}
/* "ready" = the date's data is here; "wait" = it is being fetched (redraw is called when it arrives) */
function dayGate(ymd,redraw){
  /* older days: ALWAYS fetch the day archive (a few Bets-of-the-day matches already in the live document must not stop the rest loading) */
  if(ymd>=wat(-1)||ymd<"2024-01-01")return "ready";
  var st=DAYST[ymd]; if(st==="done")return "ready"; if(st==="loading")return "wait";
  DAYST[ymd]="loading"; loadDay(ymd,function(){DAYST[ymd]="done";redraw()});
  return "wait";
}

function main(){
"use strict";
var D = window.PB, S = D.site;
var $ = function(s,r){return (r||document).querySelector(s)};
var $$ = function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function store(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
var DAYS=["yesterday","today","tomorrow"];
/* ---------- team / nation images ----------
   Nations: flag picture picked automatically from the team name (flagcdn.com). Clubs: a logo link typed in the admin (https only).
   No picture available: neutral ball icon. Never letters / initials. */
var NATIONS={"afghanistan":"af","albania":"al","algeria":"dz","andorra":"ad","angola":"ao","argentina":"ar","armenia":"am","australia":"au","austria":"at","azerbaijan":"az","bahrain":"bh","bangladesh":"bd","belarus":"by","belgium":"be","belize":"bz","benin":"bj","bolivia":"bo","bosnia and herzegovina":"ba","bosnia & herzegovina":"ba","botswana":"bw","brazil":"br","bulgaria":"bg","burkina faso":"bf","burundi":"bi","cambodia":"kh","cameroon":"cm","canada":"ca","cape verde":"cv","cabo verde":"cv","central african republic":"cf","chad":"td","chile":"cl","china":"cn","china pr":"cn","colombia":"co","comoros":"km","congo":"cg","dr congo":"cd","congo dr":"cd","costa rica":"cr","croatia":"hr","cuba":"cu","cyprus":"cy","czech republic":"cz","czechia":"cz","denmark":"dk","dominican republic":"do","ecuador":"ec","egypt":"eg","el salvador":"sv","england":"gb-eng","equatorial guinea":"gq","eritrea":"er","estonia":"ee","eswatini":"sz","ethiopia":"et","faroe islands":"fo","fiji":"fj","finland":"fi","france":"fr","gabon":"ga","gambia":"gm","georgia":"ge","germany":"de","ghana":"gh","gibraltar":"gi","greece":"gr","grenada":"gd","guatemala":"gt","guinea":"gn","guinea-bissau":"gw","guyana":"gy","haiti":"ht","honduras":"hn","hong kong":"hk","hungary":"hu","iceland":"is","india":"in","indonesia":"id","iran":"ir","iraq":"iq","ireland":"ie","republic of ireland":"ie","israel":"il","italy":"it","ivory coast":"ci","cote d'ivoire":"ci","côte d'ivoire":"ci","jamaica":"jm","japan":"jp","jordan":"jo","kazakhstan":"kz","kenya":"ke","kosovo":"xk","kuwait":"kw","kyrgyzstan":"kg","laos":"la","latvia":"lv","lebanon":"lb","lesotho":"ls","liberia":"lr","libya":"ly","liechtenstein":"li","lithuania":"lt","luxembourg":"lu","madagascar":"mg","malawi":"mw","malaysia":"my","maldives":"mv","mali":"ml","malta":"mt","mauritania":"mr","mauritius":"mu","mexico":"mx","moldova":"md","mongolia":"mn","montenegro":"me","morocco":"ma","mozambique":"mz","myanmar":"mm","namibia":"na","nepal":"np","netherlands":"nl","new zealand":"nz","nicaragua":"ni","niger":"ne","nigeria":"ng","north macedonia":"mk","northern ireland":"gb-nir","norway":"no","oman":"om","pakistan":"pk","palestine":"ps","panama":"pa","papua new guinea":"pg","paraguay":"py","peru":"pe","philippines":"ph","poland":"pl","portugal":"pt","puerto rico":"pr","qatar":"qa","romania":"ro","russia":"ru","rwanda":"rw","san marino":"sm","saudi arabia":"sa","scotland":"gb-sct","senegal":"sn","serbia":"rs","sierra leone":"sl","singapore":"sg","slovakia":"sk","slovenia":"si","somalia":"so","south africa":"za","south korea":"kr","korea republic":"kr","south sudan":"ss","spain":"es","sri lanka":"lk","sudan":"sd","suriname":"sr","sweden":"se","switzerland":"ch","syria":"sy","tajikistan":"tj","tanzania":"tz","thailand":"th","togo":"tg","trinidad and tobago":"tt","tunisia":"tn","turkey":"tr","türkiye":"tr","turkmenistan":"tm","uganda":"ug","ukraine":"ua","united arab emirates":"ae","uae":"ae","uruguay":"uy","usa":"us","united states":"us","uzbekistan":"uz","venezuela":"ve","vietnam":"vn","wales":"gb-wls","yemen":"ye","zambia":"zm","zimbabwe":"zw"};
function natCode(name){var k=String(name||"").toLowerCase().replace(/\s+(w|women|u-?\d\d)$/i,"").trim();return NATIONS[k]||""}
var TEAM_COLORS={"sporting cp":"#00843D","sporting":"#00843D","benfica":"#E30613","porto":"#003A8F","fc porto":"#003A8F","braga":"#D61F26","manchester city":"#6CABDD","man city":"#6CABDD","manchester united":"#DA291C","man united":"#DA291C","arsenal":"#EF0107","chelsea":"#034694","liverpool":"#C8102E","tottenham":"#132257","tottenham hotspur":"#132257","newcastle":"#241F20","newcastle united":"#241F20","aston villa":"#670E36","west ham":"#7A263A","west ham united":"#7A263A","everton":"#003399","leeds":"#FFCD00","leeds united":"#FFCD00","brighton":"#0057B8","brentford":"#E30613","fulham":"#222222","crystal palace":"#1B458F","wolves":"#FDB913","wolverhampton":"#FDB913","bournemouth":"#DA291C","nottingham forest":"#DD0000","burnley":"#6C1D45","sunderland":"#EB172B","ipswich":"#0E4C92","real madrid":"#7D5BA6","barcelona":"#A50044","atletico madrid":"#CB3524","sevilla":"#D6001C","valencia":"#EE7203","villarreal":"#FDE100","real sociedad":"#0067B1","athletic bilbao":"#EE2523","athletic club":"#EE2523","real betis":"#0BB363","girona":"#CD2534","bayern munich":"#DC052D","bayern":"#DC052D","borussia dortmund":"#FDE100","dortmund":"#FDE100","bayer leverkusen":"#E32221","leverkusen":"#E32221","rb leipzig":"#DD0741","eintracht frankfurt":"#E1000F","stuttgart":"#E32219","wolfsburg":"#65B32E","juventus":"#222222","inter":"#0068A8","inter milan":"#0068A8","ac milan":"#FB090B","milan":"#FB090B","napoli":"#12A0D7","roma":"#8E1F2F","lazio":"#87D8F7","atalanta":"#1E71B8","fiorentina":"#5B2C83","psg":"#004170","paris saint-germain":"#004170","paris saint germain":"#004170","marseille":"#2FAEE0","lyon":"#1F3A93","monaco":"#E51B22","lille":"#E01E13","nice":"#CC0000","ajax":"#D2122E","psv":"#E4002B","psv eindhoven":"#E4002B","feyenoord":"#E4032D","celtic":"#16A34A","rangers":"#1B458F","salzburg":"#E30613","rb salzburg":"#E30613","sturm graz":"#222222","rapid wien":"#00843D","austria vienna":"#7D3C98","grazer ak":"#E30613","lask":"#222222","galatasaray":"#FDB913","fenerbahce":"#FFED00","besiktas":"#222222","olympiacos":"#E30613","panathinaikos":"#16A34A","club brugge":"#2563EB","anderlecht":"#6D28D9","shamrock rovers":"#16A34A","bohemians":"#B91C1C","enyimba":"#2563EB","kano pillars":"#F59E0B","rivers united":"#2563EB","remo stars":"#2563EB","plateau united":"#16A34A","lagos fc":"#4B5563","lakers":"#552583","los angeles lakers":"#552583","warriors":"#1D428A","golden state warriors":"#1D428A","celtics":"#007A33","boston celtics":"#007A33","bulls":"#CE1141","chicago bulls":"#CE1141","knicks":"#F58426","new york knicks":"#F58426","heat":"#98002E","miami heat":"#98002E","bucks":"#00471B","milwaukee bucks":"#00471B","nuggets":"#0E2240","denver nuggets":"#0E2240","suns":"#E56020","phoenix suns":"#E56020","mavericks":"#00538C","dallas mavericks":"#00538C","spurs":"#8A8D8F","san antonio spurs":"#8A8D8F","thunder":"#007AC1","oklahoma city thunder":"#007AC1","76ers":"#006BB6","philadelphia 76ers":"#006BB6","nets":"#222222","brooklyn nets":"#222222","clippers":"#C8102E","la clippers":"#C8102E","rockets":"#CE1141","houston rockets":"#CE1141","timberwolves":"#236192","minnesota timberwolves":"#236192","grizzlies":"#5D76A9","memphis grizzlies":"#5D76A9","cavaliers":"#860038","cleveland cavaliers":"#860038","pacers":"#FDBB30","indiana pacers":"#FDBB30","hawks":"#C8102E","atlanta hawks":"#C8102E","raptors":"#CE1141","toronto raptors":"#CE1141","kings":"#5A2D81","sacramento kings":"#5A2D81","magic":"#0077C0","orlando magic":"#0077C0","pelicans":"#0C2340","new orleans pelicans":"#0C2340","jazz":"#4B2E83","utah jazz":"#4B2E83","hornets":"#00788C","charlotte hornets":"#00788C","wizards":"#E31837","washington wizards":"#E31837","pistons":"#C8102E","detroit pistons":"#C8102E","blazers":"#E03A3E","portland trail blazers":"#E03A3E","trail blazers":"#E03A3E","real madrid baloncesto":"#7D5BA6"};
function crestColor(name,color){
  var c=String(color||"").trim(); if(c&&c.charAt(0)!=="#"&&/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c))c="#"+c;
  if(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c))return c;
  return TEAM_COLORS[String(name||"").toLowerCase().replace(/\s+(w|women|u-?\d\d)$/i,"").trim()]||"";
}
function crestInk(hex){var h=hex.replace("#","");if(h.length===3)h=h.replace(/(.)/g,"$1$1");var r=parseInt(h.substr(0,2),16),g=parseInt(h.substr(2,2),16),b=parseInt(h.substr(4,2),16);return (r*299+g*587+b*114)/1000>170?"#111":"#fff"}
function crestInitials(name){var w=String(name||"").replace(/[^A-Za-z0-9 ]/g," ").trim().split(/\s+/).filter(Boolean);if(!w.length)return "?";return (w.length>1?w[0].charAt(0)+w[1].charAt(0):w[0].slice(0,2)).toUpperCase()}
function teamCrest(name,logo,sp,color){
  var ball=sp==="basketball"?"&#127936;":"&#9917;", code=natCode(name), src="", cls="crest img";
  if(logo&&/^https:\/\//i.test(logo)){src=logo;cls+=" logo"}
  else if(code){src="https://flagcdn.com/w160/"+code+".png"}
  var col=crestColor(name,color);
  var fb=col?'<div class="crest" style="background:'+col+';color:'+crestInk(col)+'" aria-hidden="true">'+esc(crestInitials(name))+'</div>':'<div class="crest ball" aria-hidden="true">'+ball+'</div>';
  if(!src)return fb;
  return '<div class="'+cls+'" style="overflow:hidden" data-fb="'+esc(fb)+'"><img style="width:100%;height:100%;object-fit:'+(logo&&/^https:\/\//i.test(logo)?'contain':'cover')+';display:block" src="'+esc(src)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.outerHTML=this.parentNode.getAttribute(\'data-fb\')"></div>';
}

var DAYLABEL={yesterday:"Yesterday",today:"Today",tomorrow:"Tomorrow"};
/* "2026-10-25" -> "25th October 2026" (used in table banners instead of Yesterday / Today / Tomorrow) */
function pbDate(ymd){var p=String(ymd||"").split("-");if(p.length!==3)return "";var d=+p[2],M=["January","February","March","April","May","June","July","August","September","October","November","December"],sf=(d%10===1&&d!==11)?"st":(d%10===2&&d!==12)?"nd":(d%10===3&&d!==13)?"rd":"th";return d+sf+" "+M[+p[1]-1]+" "+p[0]}

/* "Tuesday 24th November": the day name used in the home page box titles */
function pbDateW(ymd){var p=String(ymd||"").split("-");if(p.length!==3)return "";var w=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][new Date(+p[0],+p[1]-1,+p[2]).getDay()];return w+" "+pbDate(ymd)}

/* ---------- header menus ---------- */
var drawer=$("#drawer"), more=$("#more");
$$("[data-open=drawer]").forEach(function(b){b.addEventListener("click",function(){drawer.hidden=false;$(".close",drawer).focus()})});
if(drawer){drawer.addEventListener("click",function(e){if(e.target===drawer||e.target.closest(".close"))drawer.hidden=true})}
$$("[data-open=more]").forEach(function(b){b.addEventListener("click",function(e){e.stopPropagation();more.hidden=!more.hidden;b.setAttribute("aria-expanded",String(!more.hidden))})});
document.addEventListener("click",function(e){if(more&&!more.hidden&&!more.contains(e.target))more.hidden=true});
document.addEventListener("keydown",function(e){if(e.key==="Escape"){if(drawer)drawer.hidden=true;if(more)more.hidden=true}});
if(!S.previewNotice){$$(".preview").forEach(function(p){p.remove()})}

/* ---------- collapsible "Today's Predictions" SEO league strip ---------- */
(function(){
  var toggle=$("#leaguesToggle"), nav=$("#leaguesNav");
  if(!toggle||!nav)return;
  toggle.addEventListener("click",function(){
    var open=toggle.getAttribute("aria-expanded")==="true";
    toggle.setAttribute("aria-expanded",String(!open));
    nav.hidden=open;
  });
})();

/* ---------- select-a-league data + accordion renderer: shared by the homepage
   directory AND every local "All Leagues" filter, so both work identically ---------- */
function isoFlag(code){
  return emojiFlag(code)||"🏳️";
}
function slug(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")}

/* the full master league list (leagues.js, the same one the admin uses) joins the picker, so every league is searchable by name */
(function(){
  var M=window.PB_LEAGUES; if(!M)return;
  var have={};Object.keys(D.leagues).forEach(function(k){var l=D.leagues[k];have[l.sport+"|"+String(l.country||"").toLowerCase()+"|"+String(l.name).toLowerCase().replace(/[^a-z0-9]/g,"")]=1});
  ["football","basketball"].forEach(function(sp){
    (M[sp]||[]).forEach(function(g){
      (g.l||[]).forEach(function(name){
        var key=sp+"|"+String(g.c).toLowerCase()+"|"+String(name).toLowerCase().replace(/[^a-z0-9]/g,""); if(have[key])return; have[key]=1;
        D.leagues["pl_"+sp+"_"+slug(g.c)+"_"+slug(name)]={name:name,sport:sp,flag:isoFlag(g.code),country:g.c};
      });
    });
  });
})();
var LG_COUNTRIES=(function(){
  var countries={};
  Object.keys(D.leagues).forEach(function(code){
    var l=D.leagues[code], c=l.country||"Other";
    (countries[c]=countries[c]||[]).push({code:code,name:l.name,sport:l.sport,flag:l.flag});
  });
  var extra=D.countryFlags||{};
  Object.keys(extra).forEach(function(name){
    if(countries[name])return;
    var iso=extra[name], flag=isoFlag(iso), base=slug(name);
    countries[name]=[
      {code:base+"-d1", name:name+" Premier Division", sport:"football", flag:flag},
      {code:base+"-cup", name:name+" Cup", sport:"football", flag:flag}
    ];
  });
  return countries;
})();
var LG_COUNTRY_NAMES=Object.keys(LG_COUNTRIES).sort(function(a,b){return a.localeCompare(b)});
function lgCountryFlag(c){var l=LG_COUNTRIES[c][0];return l?l.flag:"🏳️"}
var LG_TOP=["ucl","epl","laliga","bund","seriea","ligue1","nba"].filter(function(k){return D.leagues[k]});

function lgGroupHtml(key,label,flagHtml,leagues,isTop){
  var rows=leagues.map(function(l){
    return '<button type="button" class="lgleague" data-code="'+l.code+'" data-sport="'+l.sport+'"><span>'+esc(l.name)+'</span><span class="ct">'+(l.sport==="football"?"⚽":"🏀")+'</span></button>';
  }).join("");
  return '<div class="lggroup'+(isTop?" lgtop":"")+'">'+
    '<button type="button" class="lgitem lgcountry" data-key="'+esc(key)+'" aria-expanded="false">'+
      '<span class="flag">'+flagHtml+'</span><span class="lgname">'+esc(label)+'</span><span class="toggle">+</span>'+
    '</button>'+
    '<div class="lgsub" hidden>'+rows+'</div>'+
  '</div>';
}

/* renders the full accordion into `body`; opts.sport narrows it to one sport (used by the
   local per-table filter); opts.onPick(code,sport) fires instead of navigating when set;
   opts.extra prepends a leading row (e.g. "All Leagues") */
function renderLeagueAccordion(body,opts){
  opts=opts||{};
  var sportFilter=opts.sport;
  var top=LG_TOP.filter(function(k){return !sportFilter||D.leagues[k].sport===sportFilter});
  var html=opts.extra||"";
  if(top.length)html+=lgGroupHtml("__top__","Top League","⭐",top.map(function(k){return {code:k,name:D.leagues[k].name,sport:D.leagues[k].sport}}),true);
  LG_COUNTRY_NAMES.forEach(function(c){
    var list=LG_COUNTRIES[c];
    if(sportFilter)list=list.filter(function(l){return l.sport===sportFilter});
    if(!list.length)return;
    html+=lgGroupHtml(c,c,lgCountryFlag(c),list,false);
  });
  body.innerHTML='<div class="lgsearch"><input type="search" class="lgq" placeholder="Search country or league (e.g. Switzerland)" aria-label="Search leagues" autocomplete="off"></div><div class="lgresults" hidden></div><div class="lglist">'+html+'</div>';
  var qIn=$(".lgq",body), resBox=$(".lgresults",body), listBox=$(".lglist",body);
  function pickLeague(b){
    if(opts.onPick){opts.onPick(b.dataset.code,b.dataset.sport);return}
    location.href=(b.dataset.sport==="football"?"football-predictions.html#":"basketball-predictions.html#")+b.dataset.code;
  }
  qIn.addEventListener("click",function(e){e.stopPropagation()});
  qIn.addEventListener("input",function(){
    var q=qIn.value.trim().toLowerCase();
    if(!q){resBox.hidden=true;listBox.hidden=false;return}
    var hits=[];
    var seen={};
    LG_COUNTRY_NAMES.forEach(function(c){
      LG_COUNTRIES[c].forEach(function(l){
        seen[l.code]=1;
        if(sportFilter&&l.sport!==sportFilter)return;
        if(c.toLowerCase().indexOf(q)>-1||l.name.toLowerCase().indexOf(q)>-1)hits.push({c:c,l:l});
      });
    });
    Object.keys(D.leagues).forEach(function(k){   /* leagues added by live matches after the page loaded */
      if(seen[k])return;var l=D.leagues[k],c=l.country||"Other";
      if(sportFilter&&l.sport!==sportFilter)return;
      if(c.toLowerCase().indexOf(q)>-1||String(l.name).toLowerCase().indexOf(q)>-1)hits.push({c:c,l:{code:k,name:l.name,sport:l.sport,flag:l.flag||""}});
    });
    listBox.hidden=true;resBox.hidden=false;
    resBox.innerHTML=hits.length?hits.slice(0,60).map(function(h){
      return '<button type="button" class="lgleague lgres" data-code="'+h.l.code+'" data-sport="'+h.l.sport+'"><span class="flag">'+h.l.flag+'</span><span class="lgrt"><b>'+esc(h.l.name)+'</b><small>'+esc(h.c)+'</small></span><span class="ct">'+(h.l.sport==="football"?"⚽":"🏀")+'</span></button>';
    }).join(""):'<p class="lgnone">No league found for "'+esc(qIn.value.trim())+'".</p>';
    $$(".lgleague",resBox).forEach(function(b){b.addEventListener("click",function(){pickLeague(b)})});
  });
  $$(".lgcountry",body).forEach(function(b){
    b.addEventListener("click",function(){
      var sub=b.nextElementSibling, open=b.getAttribute("aria-expanded")==="true";
      b.setAttribute("aria-expanded",String(!open));
      b.querySelector(".toggle").textContent=open?"+":"−";
      sub.hidden=open;
    });
  });
  $$(".lgleague",listBox).forEach(function(b){b.addEventListener("click",function(){pickLeague(b)})});
  if(opts.onPickAll){var allBtn=$("[data-all]",body);if(allBtn)allBtn.addEventListener("click",function(){opts.onPickAll()})}
}

/* ---------- select a league: full A-Z country directory, on every page's top strip.
   Two buttons share this wiring: the main one (all sports) and a basketball-only one,
   so basketball isn't buried under football in the combined directory. ---------- */
function wireHeaderLeaguePanel(btnId,panelId,bodyId,sportFilter){
  var openBtn=$("#"+btnId), panel=$("#"+panelId), body=$("#"+bodyId);
  if(!openBtn||!panel)return;
  var built=false;
  function openPanel(){panel.hidden=false;openBtn.setAttribute("aria-expanded","true");if(!built){renderLeagueAccordion(body,{sport:sportFilter});built=true}}
  function closePanel(){panel.hidden=true;openBtn.setAttribute("aria-expanded","false")}
  function togglePanel(){if(panel.hidden)openPanel();else closePanel()}
  openBtn.addEventListener("click",function(e){e.stopPropagation();togglePanel()});
  document.addEventListener("click",function(e){if(!panel.hidden&&!panel.contains(e.target)&&e.target!==openBtn)closePanel()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!panel.hidden)closePanel()});
}
wireHeaderLeaguePanel("lgOpenBtn","lgPanel","lgModalBody");
wireHeaderLeaguePanel("lgOpenBtnBB","lgPanelBB","lgModalBodyBB","basketball");

/* ---------- helpers ---------- */
function lgName(id){
  var l=D.leagues[id]; if(!l)return id;
  var c=l.country, nm=String(l.name);
  if(!c||c==="Other")return nm;
  if(nm.toLowerCase().indexOf(String(c).toLowerCase()+":")===0)return nm;
  return c+": "+nm;
}
function flagByLabel(lbl){var c=String(lbl||"").split(":")[0].trim(),k,f="";for(k in D.leagues){var l=D.leagues[k];if(l.country===c&&l.flag){f=l.flag;break}}return f||flagOf(c)||""}
function lgFlag(id){return (D.leagues[id]||{}).flag||""}
function tipBadge(m){return '<span class="tip '+(m.st==="won"?"won":m.st==="lost"?"lost":m.st==="postponed"?"pp":"")+'" title="'+esc(m.st)+'">'+esc(m.tip)+'</span>'}
function ring(p){return '<span class="ring" style="--p:'+(+p)+'"><b>'+(+p).toFixed(1)+'%</b></span>'}
function groupRows(list,cols,rowFn){
  var out="",last=null;
  list.forEach(function(m){
    if(m.lg!==last){out+='<tr class="lg"><td class="lgc" colspan="'+cols+'"><span class="flag">'+lgFlag(m.lg)+'</span>'+esc(lgName(m.lg))+'</td></tr>';last=m.lg}
    out+=rowFn(m);
  });
  return out;
}
/* A-Z by league name as shown in the table (Bundesliga before La Liga), then kick-off time within a league.
   No cap on rows: every match in the list is rendered. */
function sortByLeague(list){
  return list.slice().sort(function(a,b){
    var c=lgName(a.lg).localeCompare(lgName(b.lg),undefined,{sensitivity:"base"});
    if(c)return c;
    if(a.lg!==b.lg)return a.lg<b.lg?-1:1;
    return String(a.k||a.t).localeCompare(String(b.k||b.t));
  });
}
function firstIdx(list,lg){for(var i=0;i<list.length;i++)if(list[i].lg===lg)return i;return 0}
/* small "full time" box: shown only when there is a real final result to show */
function ftBox(txt,lab){txt=String(txt==null?"":txt).trim();return txt?'<span class="ftb" title="Final result"><i>'+esc(lab||"")+'</i><b>'+esc(txt)+'</b></span>':""}
function etFT(v){if(v&&(v.st==="dnp"||v.st==="injured"))return ftBox(v.st==="dnp"?"DNP":"INJ","");if(!v||(v.st!=="won"&&v.st!=="lost"))return"";var prop=v.mk==="Player Prop";return ftBox(v.act||(prop?"":v.score),prop?"Final":"FT")}
function scoreLine(m){return m.score?'<span class="sc">'+esc(m.score)+'</span>':'<span class="sc" style="color:var(--muted)">-:-</span>'}

/* ---------- full prediction tables ---------- */
function oddCell(m,i,k){var v=m.o&&m.o[i]?m.o[i]:"-";return '<td class="od" data-l="'+k+'"><span class="odd'+(m.pk===k?" pk":"")+'">'+esc(v)+'</span></td>'}
function tipOdd(m){
  var t=String(m.pk||m.tip||""); if(!t||t==="-")return "";
  if(m.to)return String(m.to);
  var bb=m.o&&m.o.length===2; if(bb&&/\s/.test(t))return "";   /* a handicap tip has no automatic price */
  var i=bb?{"1":0,"2":1}[t]:{"1":0,"X":1,"2":2}[t];
  if(i!==undefined&&m.o[i])return String(m.o[i]);
  if(m.dc===t&&m.dco)return String(m.dco);
  return "";
}
function pkBadge(m){var c=m.st==="won"?"won":m.st==="lost"?"lost":m.st==="postponed"?"pp":"",o=tipOdd(m),t=esc(m.pk||m.tip||"-");
  return '<span class="tip'+(o?' tp2':'')+' '+c+'" title="'+esc(m.st)+'">'+(o?'<b>'+t+'</b><i>'+esc(o)+'</i>':t)+'</span>'}
function dcCell(m){return m.dc?'<td class="kv" data-l="Double Chance"><span class="xp"><b>'+esc(m.dc)+'</b>'+(m.dco?'<i>('+esc(m.dco)+')</i>':'')+'</span></td>':'<td class="kv na" data-l="Double Chance">-</td>'}
function confCell(m){var n=parseFloat(String(m.conf).replace("%","")),lv=isNaN(n)?"":n<45?" lo":n<=55?" mid":" hi";return m.conf?'<td class="kv" data-l="Confidence"><span class="conf'+lv+'">'+esc(String(m.conf).replace("%",""))+'%</span></td>':'<td class="kv na" data-l="Confidence">-</td>'}
function confSpan(m){var n=parseFloat(String(m.conf).replace("%","")),lv=isNaN(n)?"":n<45?" lo":n<=55?" mid":" hi";return m.conf?'<div class="tcf"><span class="conf'+lv+'">'+esc(String(m.conf).replace("%",""))+'%</span></div>':''}
function extraPick(label,odds,name){return '<td class="kv'+(label?'':' na')+'" data-l="'+esc(name||"")+'">'+(label?'<span class="xp"><b>'+esc(label)+'</b>'+(odds?'<i>('+esc(odds)+')</i>':'')+'</span>':'-')+'</td>'}
var PHONE=window.matchMedia("(max-width:700px)"), REDRAW=[];
if(PHONE.addEventListener)PHONE.addEventListener("change",function(){REDRAW.forEach(function(f){f()})});
/* phone layout: same data, same A-Z league order, but league = header bar, one pinned Match column (time + two team lines + score boxes), extras swipe sideways */
function scoreBox(v,lose){return '<span class="s"><i class="bx'+(v?' f':'')+(lose?' l':'')+'">'+(v?esc(v):'')+'</i></span>'}
function mMatch(m){var p=String(m.score||"").split(/[-:]/), h=p[0]&&p[0].trim(), a=p[1]&&p[1].trim();
  return '<td class="m"><div><span class="t">'+esc(m.t)+'</span><b>'+esc(m.h)+'</b>'+scoreBox(h)+'<b>'+esc(m.a)+'</b>'+scoreBox(a)+'</div></td>'}
function mConf(m){var n=parseFloat(String(m.conf).replace("%","")),lv=isNaN(n)?"":n<45?" lo":n<=55?" mid":" hi";return m.conf?'<td><span class="conf'+lv+'">'+esc(String(m.conf).replace("%",""))+'%</span></td>':'<td class="x na">-</td>'}
function mOdd(m,i){return '<td class="o">'+esc(m.o&&m.o[i]?m.o[i]:"-")+'</td>'}
function mX(label,odds){return label?'<td class="x">'+esc(label)+(odds?'<small>('+esc(odds)+')</small>':'')+'</td>':'<td class="x na">-</td>'}
/* ---------- prediction tables: traditional table, flat (no sideways scroll), same on every screen ---------- */
function dMatch(m,aff){var p=String(m.score||'').split(/[-:]/),h=p[0]&&p[0].trim(),a=p[1]&&p[1].trim(),hl=h&&a&&+h<+a,al=h&&a&&+a<+h;return '<td class="l dm"><div class="dmi"><span class="t">'+esc(m.t)+'</span><span class="tn"><b>'+esc(m.h)+'</b>'+scoreBox(h,hl)+'</span><span class="tn"><b>'+esc(m.a)+'</b>'+scoreBox(a,al)+'</span>'+(aff?'<span class="affm">'+aff+'</span>':'')+'</div></td>'}
function lgBar(name,labels,flag,ex){return '<tr class="lgb"><td class="n">'+(flag?'<span class="fl">'+flag+'</span>':'')+esc(name)+'</td>'+(ex?'<td class="affh">Bet</td>':'')+labels.map(function(l){return '<td>'+esc(l)+'</td>'}).join("")+'</tr>'}
function footballTable(list){
  if(!list.length)return '<div class="empty">No football \u26bd predictions for this day yet.</div>';
  var ph=PHONE.matches, lbl=ph?["1","X","2","Tip / Conf","O/U 2.5","BTTS","CS"]:["1","X","2","Tip","Conf","O/U 2.5","BTTS","CS"], lastL=null;
  var AF=list.some(function(m){return affFor("table",m.ax).length>0});
  return '<div class="tscroll bwwrap"><table class="pt bw lgbars'+(AF?' haff':'')+(ph?' ph':'')+'"><tbody>'+
    sortByLeague(list).map(function(m){
      var bar="",k=lgName(m.lg); if(k!==lastL){lastL=k;bar=lgBar(k,lbl,lgFlag(m.lg),AF&&!ph)}
      return bar+'<tr>'+dMatch(m,AF&&ph?affHtml("table",m.ax):"")+(AF&&!ph?'<td class="affc">'+affHtml("table",m.ax)+'</td>':'')+oddCell(m,0,"1")+oddCell(m,1,"X")+oddCell(m,2,"2")+'<td class="kv" data-l="Tip">'+pkBadge(m)+(ph?confSpan(m):'')+'</td>'+(ph?'':confCell(m))+
        extraPick(m.ou?(m.ou==="Over"?"Over 2.5":"Under 2.5"):"","","Over/Under 2.5")+extraPick(m.gg,"","BTTS")+
        '<td class="cs kv'+(m.cs?'':' na')+'" data-l="CS Tip">'+esc(m.cs||"-")+'</td></tr>';
    }).join("")+'</tbody></table></div>';
}
function bbOdd(m,i,k){var v=m.o&&m.o[i]?m.o[i]:"-";return '<td class="od"><span class="odd'+(m.pk===k?" pk":"")+'">'+esc(v)+'</span></td>'}
function basketballTable(list){
  if(!list.length)return '<div class="empty">No basketball \ud83c\udfc0 predictions for this day yet.</div>';
  var ph=PHONE.matches, lbl=ph?["1","2","Tip / Conf","Point Total"]:["1","2","Tip","Conf","Point Total"], lastL=null;
  var AF=list.some(function(m){return affFor("table",m.ax).length>0});
  return '<div class="tscroll bwwrap"><table class="pt bw bk lgbars'+(AF?' haff':'')+(ph?' ph':'')+'"><tbody>'+
    sortByLeague(list).map(function(m){
      var bar="",k=lgName(m.lg); if(k!==lastL){lastL=k;bar=lgBar(k,lbl,lgFlag(m.lg),AF&&!ph)}
      var tot=m.ts?'<span class="xp"><b>'+esc(m.ts)+(m.tl?' '+esc(m.tl):'')+'</b></span>':'-';
      return bar+'<tr>'+dMatch(m,AF&&ph?affHtml("table",m.ax):"")+(AF&&!ph?'<td class="affc">'+affHtml("table",m.ax)+'</td>':'')+bbOdd(m,0,"1")+bbOdd(m,1,"2")+'<td>'+pkBadge(m)+(ph?confSpan(m):'')+'</td>'+(ph?'':confCell(m))+'<td>'+tot+'</td></tr>';
    }).join("")+'</tbody></table></div>';
}
function compactTable(list,sport){
  if(!list.length)return '<div class="empty">Picks for this day are coming soon.</div>';
  return '<div class="tscroll"><table class="pt compact"><thead><tr><th>Time</th><th>Match</th><th>Tips</th></tr></thead><tbody>'+
    groupRows(sortByLeague(list),3,function(m){return '<tr><td>'+esc(m.t)+'</td><td class="m"><b>'+esc(m.h)+'</b>'+scoreLine(m)+'<b>'+esc(m.a)+'</b></td><td>'+tipBadge(m)+'</td></tr>'})+
    '</tbody></table></div>';
}

/* featured: football left, basketball right, one shared day switch */
$$("[data-featured]").forEach(function(el){
  var day="today";
  function draw(){
    $$(".tabs button",el).forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.day===day))});
    $("[data-slot=fb]",el).innerHTML=compactTable(D.football[day].filter(function(m){return m.featured}),"football");
    $("[data-slot=bb]",el).innerHTML=compactTable(D.basketball[day].filter(function(m){return m.featured}),"basketball");
  }
  $$(".tabs button",el).forEach(function(b){b.addEventListener("click",function(){day=b.dataset.day;draw()})});
  draw();
});

/* keep the chosen date (and sport) in the address bar so a refresh or shared link returns to the same view */
function urlDay(){var v=new URLSearchParams(location.search).get("date");if(!/^\d{4}-\d{2}-\d{2}$/.test(v||""))return null;if(v<"2024-01-01"||v>wat(30))return null;return v}
function urlSport(){var v=new URLSearchParams(location.search).get("sp");return v==="basketball"||v==="football"?v:null}
function putUrl(ymd,sp){try{var u=new URL(location.href);if(ymd&&ymd!==wat(0))u.searchParams.set("date",ymd);else u.searchParams.delete("date");if(sp)u.searchParams.set("sp",sp);history.replaceState(null,"",u.pathname+u.search+u.hash)}catch(e){}}
function applyUrlDay(st){var v=urlDay();if(!v)return;if(v===wat(-1))st.day="yesterday";else if(v===wat(0))st.day="today";else if(v===wat(1))st.day="tomorrow";else{var p=v.split("-");st.custom=new Date(+p[0],+p[1]-1,+p[2])}}

/* Market filter tables: with a market selected the table shows ONLY that tip (same single-tip table as the Expert Tips pages).
   "All" keeps the original full table. */
var MKR={
  "1x2":{h:["1","X","2","Tip"],row:function(m){return oddCell(m,0,"1")+oddCell(m,1,"X")+oddCell(m,2,"2")+'<td class="kv">'+pkBadge(m)+'</td>'}},
  "btts":{h:["BTTS Tip"],row:function(m){return extraPick(m.gg,"","BTTS")}},
  "over":{h:["Over 2.5"],row:function(m){return extraPick("Over 2.5","","O/U")}},
  "under":{h:["Under 2.5"],row:function(m){return extraPick("Under 2.5","","O/U")}},
  "dc":{h:["Double Chance"],row:function(m){return /^(1X|X2|12)$/.test(String(m.pk||m.tip||""))?'<td class="kv">'+pkBadge(m)+'</td>':extraPick(m.dc,m.dco,"Double Chance")}},
  "cs":{h:["Correct Score"],row:function(m){return '<td class="cs kv">'+esc(m.cs)+'</td>'}},
  "ml":{h:["1","2","Tip"],row:function(m){
    var i=+m.pk-1,c=Object.assign({},m,{pk:m.pk}),sc=String(m.score||"").match(/(\d+)\s*[-:]\s*(\d+)/),st="pending";
    if(sc){var A=+sc[1],B=+sc[2];if(A!==B)st=((A>B)===(i===0))?"won":"lost"}
    var t=Object.assign({},m,{pk:i===0?m.h:m.a,tip:i===0?m.h:m.a,to:(m.o&&m.o[i])||"",st:st});
    return oddCell(c,0,"1")+oddCell(c,1,"2")+'<td class="kv">'+pkBadge(t)+'</td>'}},
  "spread":{h:["Spread Pick"],row:function(m){return '<td class="kv">'+pkBadge(m)+'</td>'}},
  "ou":{h:["Point Total"],row:function(m){return '<td class="kv"><span class="xp"><b>'+esc(m.ts+(m.tl?" "+m.tl:""))+'</b></span></td>'}}
};
function mkTable(list,mk){
  var C=MKR[mk],last=null;
  return '<div class="tscroll bwwrap"><table class="pt bw lgbars cat"><tbody>'+sortByLeague(list).map(function(m){
    var bar="",k=lgName(m.lg);if(k!==last){last=k;bar=lgBar(k,C.h,lgFlag(m.lg))}
    return bar+'<tr>'+dMatch(m)+C.row(m)+'</tr>'}).join("")+'</tbody></table></div>';
}
/* big table with sport toggle, day switch, calendar date picker and league accordion filter */
$$("[data-bigtable]").forEach(function(el){
  var fixed=el.dataset.sport||"";
  var sport=fixed||store("pb.sport")||"football";
  var day=el.dataset.day||"today";
  var hash=(location.hash||"").slice(1);
  var league=D.leagues[hash]?hash:"";
  if(league&&!fixed)sport=D.leagues[league].sport;
  if(!fixed&&urlSport())sport=urlSport();
  /* a league can be a real league code, or a country placeholder from the picker (no fixtures yet under that exact code) -> then match by country */
  function lgInfo(code){if(D.leagues[code])return D.leagues[code];for(var c in LG_COUNTRIES)for(var i=0;i<LG_COUNTRIES[c].length;i++)if(LG_COUNTRIES[c][i].code===code)return {name:LG_COUNTRIES[c][i].name,country:c,sport:LG_COUNTRIES[c][i].sport,ph:true};return null}
  function lgMatch(m){if(!league)return true;if(D.leagues[league])return m.lg===league;var i=lgInfo(league);return !!i&&(D.leagues[m.lg]||{}).country===i.country}
  var title=$("[data-slot=title]",el);
  var customDate=null; /* a Date the calendar picked that isn't yesterday/today/tomorrow */
  (function(){var st={day:day,custom:null};applyUrlDay(st);day=st.day;customDate=st.custom})();
  var propsWrap=el.nextElementSibling;
  if(!propsWrap||!propsWrap.hasAttribute("data-props-wrap"))propsWrap=null;

  var expert=el.hasAttribute("data-expert");
  /* market tabs (All, 1X2, BTTS ...) filter this table in place; ?m=btts etc. also works as a link */
  var mkBar=document.querySelector(".xtabs[data-mkbar]"), mk=(new URLSearchParams(location.search).get("m")||"");
  var MKN={"1x2":"1X2","btts":"BTTS","over":"Over 2.5","under":"Under 2.5","dc":"Double Chance","cs":"Correct Score","ml":"Moneyline","spread":"Spread","ou":"Over/Under"};
  function mkOk(m){
    if(!mk||!mkBar)return true;
    var p=String(m.pk||m.tip||"");
    switch(mk){
      case "1x2":return p==="1"||p==="X"||p==="2";
      case "btts":return !!m.gg;
      case "over":return m.ou==="Over";
      case "under":return m.ou==="Under";
      case "dc":return p==="1X"||p==="X2"||p==="12"||!!m.dc;
      case "cs":return !!m.cs;
      case "ml":return p==="1"||p==="2";
      case "spread":return !!m.spread;
      case "ou":return !!m.ts;
    }
    return true;
  }
  function mkFilter(l){return l.filter(mkOk)}
  function tableFor(l){return mk&&MKR[mk]&&!expert?mkTable(l,mk):(sport==="football"?footballTable(l):basketballTable(l))}
  function mkEmpty(){return '<p class="note center" style="padding:28px 10px">No '+esc(MKN[mk]||"")+' tips for this day yet. Try another date or tap All.</p>'}
  function mkSync(){if(!mkBar)return;$$("a[data-mk]",mkBar).forEach(function(a){if((a.dataset.mk||"")===mk)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
    var a=mkBar.querySelector("[aria-current]");if(!mk){mkBar.scrollLeft=0;return}if(a&&mkBar.scrollWidth>mkBar.clientWidth)mkBar.scrollLeft=Math.max(0,a.offsetLeft-16)}
  /* Yesterday / Today / Tomorrow / Weekend / All predictions pages have no fixed sport: they get the same filter bar, built here.
     First button = the other sport (switches in place), then that sport's market filters. */
  var mkDyn=!fixed&&!expert&&!mkBar;
  var MKS={football:[["","All"],["1x2","1X2"],["btts","BTTS"],["over","Over 2.5"],["under","Under 2.5"],["dc","Double Chance"],["cs","Correct Score"]],basketball:[["","All"],["ml","Moneyline"],["spread","Spread"],["ou","Over/Under"],["props","Player Props"]]};
  function mkBuild(){
    if(!mkDyn)return;
    if(!mkBar){var mn=el.closest("main")||document.body;mkBar=document.createElement("nav");mkBar.className="xtabs";mkBar.setAttribute("aria-label","Markets");mn.insertBefore(mkBar,mn.firstChild);
      mkBar.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a");if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();
        if(a.hasAttribute("data-swap")){sport=a.dataset.swap;league="";lgBuilt=false;store("pb.sport",sport);draw();return}
        mkPick(a.dataset.mk||"")})}
    if(mkBar.dataset.mkbar===sport)return;
    if(mkBar.dataset.mkbar){mk="";try{var u=new URL(location.href);u.searchParams.delete("m");history.replaceState(null,"",u.pathname+u.search+u.hash)}catch(x){}}
    mkBar.dataset.mkbar=sport;
    var other=sport==="football"?"basketball":"football";
    mkBar.setAttribute("aria-label",(sport==="football"?"Football":"Basketball")+" markets");
    mkBar.innerHTML='<a href="#" data-swap="'+other+'">'+(other==="football"?"Football":"Basketball")+'</a>'+MKS[sport].map(function(x){return '<a href="#" data-mk="'+x[0]+'">'+x[1]+'</a>'}).join("");
  }
  function mkPick(v){
    mk=v;
    try{var u=new URL(location.href);if(mk)u.searchParams.set("m",mk);else u.searchParams.delete("m");history.replaceState(null,"",u.pathname+u.search+u.hash)}catch(x){}
    if(mk==="props"){mkSync();var pw=document.querySelector("[data-props-wrap]");if(pw){pw.hidden=false;pw.scrollIntoView({behavior:"smooth",block:"start"})}return}
    draw();
  }
  if(mkDyn)mkBuild();
  if(mkBar&&!mkDyn){
    if(mk==="props"&&mkBar.dataset.mkbar!=="basketball")mk="";
    $$("a[data-mk]",mkBar).forEach(function(a){a.addEventListener("click",function(e){
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();
      mkPick(a.dataset.mk||"");
    })});
  }   /* Expert Tips page: same switcher / day tabs / date picker, expert-tip rows */
  function draw(){
    mkBuild();mkSync();
    window.__pbSport=sport;document.dispatchEvent(new CustomEvent("pb:sport",{detail:sport}));
    window.__pbDay=customDate?ymdOf(customDate):wat({yesterday:-1,today:0,tomorrow:1}[day]);document.dispatchEvent(new CustomEvent("pb:day",{detail:window.__pbDay}));
    putUrl(window.__pbDay,sport);
    $$(".toggle button[data-sport]",el).forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.sport===sport))});
    $$(".tabs button",el).forEach(function(b){b.setAttribute("aria-pressed",String(!customDate&&b.dataset.day===day))});
    var lgBtn=$("[data-lgopen]",el);
    if(lgBtn)lgBtn.innerHTML="🌍 "+(league?esc((lgInfo(league)||{name:"League"}).name):"All Leagues")+" ▾";
    if(!propsWrap||!propsWrap.isConnected)propsWrap=document.querySelector("[data-props-wrap]");if(propsWrap)propsWrap.hidden=(sport!=="basketball");
    if(title)title.textContent=expert?(sport==="football"?"⚽ Football":"🏀 Basketball")+" Banker Bet of the Day":(sport==="football"?"⚽ All Football":"🏀 All Basketball")+" Predictions & Tips \u2014 "+pbDate(customDate?ymdOf(customDate):wat({yesterday:-1,today:0,tomorrow:1}[day]));
    /* the shared date picker (same control as VIP Results): only holds a value while a custom date is chosen */
    var bc=$("[data-bcal]",el);
    if(bc)bc.value=customDate?(customDate.getFullYear()+"-"+("0"+(customDate.getMonth()+1)).slice(-2)+"-"+("0"+customDate.getDate()).slice(-2)):"";
    if(customDate&&dayGate(ymdOf(customDate),draw)!=="ready"){
      $("[data-slot=table]",el).innerHTML='<p class="note center" style="padding:28px 10px">Loading that day…</p>';
      return;
    }
    if(customDate){
      var ymd=customDate.getFullYear()+"-"+("0"+(customDate.getMonth()+1)).slice(-2)+"-"+("0"+customDate.getDate()).slice(-2);
      var cl=mkFilter(((D.byDate&&D.byDate[sport]&&D.byDate[sport][ymd])||[]).filter(lgMatch).filter(function(m){return !expert||m.xp}));
      if(mk&&!cl.length){$("[data-slot=table]",el).innerHTML=mkEmpty();return}
      if(cl.length){$("[data-slot=table]",el).innerHTML=tableFor(cl);return}
      $("[data-slot=table]",el).innerHTML=expert?'<p class="note center" style="padding:28px 10px">No Banker Bet of the Day selected for this day yet. Try another date.</p>':'<p class="note center" style="padding:28px 10px">No published predictions for this date yet. Try Yesterday, Today or Tomorrow above, or pick another date.</p>';
      return;
    }
    var list=mkFilter(D[sport][day].filter(lgMatch).filter(function(m){return !expert||m.xp}));
    mkSync();
    if(mk&&!list.length){$("[data-slot=table]",el).innerHTML=mkEmpty();return}
    if(expert&&!list.length){$("[data-slot=table]",el).innerHTML='<p class="note center" style="padding:28px 10px">No Banker Bet of the Day selected for this day yet. Try another date.</p>';return}
    $("[data-slot=table]",el).innerHTML=tableFor(list);
  }
  REDRAW.push(draw);

  $$("[data-goto]",el).forEach(function(b){b.addEventListener("click",function(){store("pb.sport",b.dataset.goto.indexOf("basketball")===0?"basketball":"football");location.href=b.dataset.goto})});
  $$(".toggle button[data-sport]",el).forEach(function(b){b.addEventListener("click",function(){sport=b.dataset.sport;league="";lgBuilt=false;store("pb.sport",sport);draw()})});
  $$(".tabs button",el).forEach(function(b){b.addEventListener("click",function(){day=b.dataset.day;customDate=null;draw()})});
  /* the Football / Basketball tab of a sport page switches this table in place and keeps the chosen day (see the tail of this file) */
  if(fixed)document.addEventListener("pb:fixedsport",function(e){var sp=e.detail&&e.detail.sport;if(sp!=="football"&&sp!=="basketball"||sp===sport)return;fixed=sport=sp;el.dataset.sport=sp;league="";lgBuilt=false;store("pb.sport",sp);draw()});

  /* league accordion (same seamless country > league picker as the homepage,
     but picking a league filters this table instead of navigating away) */
  var lgOpenBtn=$("[data-lgopen]",el), lgPanel=$("[data-lgpanel]",el), lgBody=$("[data-lgpanelbody]",el), lgBuilt=false;
  if(lgOpenBtn&&lgPanel){
    function lgOpen(){
      lgPanel.hidden=false;lgOpenBtn.setAttribute("aria-expanded","true");
      if(!lgBuilt){
        renderLeagueAccordion(lgBody,{
          sport:fixed||sport,
          extra:'<div class="lggroup"><button type="button" class="lgitem" data-all><span class="flag">🌍</span><span class="lgname">All Leagues</span></button></div>',
          onPick:function(code,sp){league=code;if(!fixed){sport=sp;store("pb.sport",sport)}lgClose();draw()},
          onPickAll:function(){league="";lgClose();draw()}
        });
        lgBuilt=true;
      }
    }
    function lgClose(){lgPanel.hidden=true;lgOpenBtn.setAttribute("aria-expanded","false")}
    lgOpenBtn.addEventListener("click",function(e){e.stopPropagation();lgPanel.hidden?lgOpen():lgClose()});
    document.addEventListener("click",function(e){if(!lgPanel.hidden&&!lgPanel.contains(e.target)&&e.target!==lgOpenBtn)lgClose()});
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!lgPanel.hidden)lgClose()});
  }

  /* date picker: the same control as VIP Results on the home page. Pick any date, not just yesterday/today/tomorrow */
  var bcal=$("[data-bcal]",el);
  if(bcal){bcal.min="2024-01-01";bcal.max=wat(30)}
  if(bcal)bcal.addEventListener("change",function(){
    if(!bcal.value){customDate=null;draw();return}
    var v=bcal.value, p=v.split("-");
    if(v===wat(-1)){day="yesterday";customDate=null}
    else if(v===wat(0)){day="today";customDate=null}
    else if(v===wat(1)){day="tomorrow";customDate=null}
    else customDate=new Date(+p[0],+p[1]-1,+p[2]);
    draw();
  });

  draw();
});


/* ---------- HOME PAGE: hero filters, Expert Tip, Bets of the Day, VIP, Sure Predictions (20 max) ----------
   Expert Tip, Bets of the Day and VIP Results come from the admin page ("5. Home boxes" tab) through the public snapshot. */
function ymdOf(d){return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}
function getET(sport,ymd){
  var H=D.home||{}, v=H.et&&H.et[sport]&&H.et[sport][ymd]; if(!v)return null;
  return v;
}
function getBO(sport,ymd){
  var H=D.home||{}, l=H.bo&&H.bo[sport]&&H.bo[sport][ymd]; return l||[];
}
function getVIP(year,month,tier){ /* month is 0-11; one entry per calendar day */
  var n=new Date(year,month+1,0).getDate(), today=wat(0), out=[], V=((D.home&&D.home.vip)||{}).bronze||{};
  for(var d=1;d<=n;d++){
    var ymd=year+"-"+("0"+(month+1)).slice(-2)+"-"+("0"+d).slice(-2), x=V[ymd];
    if(x&&(x.st==="won"||x.st==="lost")){out.push({ymd:ymd,d:d,odds:x.odds||"",st:x.st,legs:(x.legs&&x.legs.length)?x.legs:null});continue}
    if(x&&x.lk&&x.lk.length){out.push({ymd:ymd,d:d,odds:x.odds||"",st:"locked",legs:x.lk});continue}   /* published but not settled yet: padlock, matches visible, picks hidden */
    out.push({ymd:ymd,d:d,odds:(x&&x.odds)||"",st:ymd>today?"soon":"none"});
  }
  return out;
}

/* VIP day detail: opens only for settled days (the admin publishes the picks to the public site only after the result upload settles the package) */
function showVipDay(label,x){
  if(!document.getElementById("pbVipCss")){var st=document.createElement("style");st.id="pbVipCss";st.textContent=
    ".vcol.has{cursor:pointer}.vcol.has:hover{border-color:var(--cyan);background:#22d3ee14}"+
    "#pbVipDay{position:fixed;inset:0;z-index:9000;background:rgba(5,3,20,.8);display:flex;align-items:center;justify-content:center;padding:14px}"+
    "#pbVipDay .vd{position:relative;width:min(560px,100%);max-height:90vh;overflow:auto;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:16px;padding:22px 18px}"+
    "#pbVipDay .vx{position:absolute;right:12px;top:8px;background:none;border:0;color:var(--muted);font-size:28px;cursor:pointer;line-height:1}"+
    "#pbVipDay h3{margin:0 0 4px;font-size:20px}#pbVipDay .vr{display:inline-block;padding:3px 12px;border-radius:99px;font-weight:700;font-size:13px;margin-bottom:10px}"+
    "#pbVipDay .vr.lock{background:#f9a01b;color:#2a1a00}#pbVipDay .vlk{display:inline-flex;align-items:center;gap:5px;font-weight:700;color:#f9a01b}#pbVipDay .vcta{display:block;margin-top:14px;text-align:center;padding:12px 16px;border-radius:12px;background:linear-gradient(180deg,#fcc04a,#f9a01b);color:#2a1a00;font-weight:800;text-decoration:none}"+
    "#pbVipDay .vr.won{background:var(--won);color:#fff}#pbVipDay .vr.lost{background:#555a7a;color:#fff}"+
    "#pbVipDay table{width:100%;border-collapse:collapse;font-size:14px}#pbVipDay td,#pbVipDay th{padding:9px 5px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}#pbVipDay th{color:var(--muted);font-size:12px;text-transform:uppercase}"+
    "#pbVipDay .vt{margin-top:12px;font-size:17px;font-weight:700}#pbVipDay small{color:var(--muted)}";document.head.appendChild(st)}
  var old=document.getElementById("pbVipDay");if(old)old.remove();
  var d=new Date(x.ymd+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  var el=document.createElement("div");el.id="pbVipDay";
  el.innerHTML='<div class="vd" role="dialog" aria-modal="true" aria-label="'+label+' VIP picks"><button class="vx" type="button" aria-label="Close">&times;</button>'+
    '<h3>'+label+' VIP picks</h3><div class="vsub">'+esc(d)+'</div><div style="margin:8px 0"><span class="vr '+x.st+'">'+(x.st==="locked"?(x.legs.some(function(l){return l.res})?"&#128274; "+x.legs.filter(function(l){return !l.res}).length+" of "+x.legs.length+" picks still locked":"&#128274; Picks locked"):x.st==="won"?"&#10003; Won":"Lost")+'</span></div>'+
    (x.st==="locked"?'<table><thead><tr><th>Match</th><th>Pick</th></tr></thead><tbody>'+x.legs.map(function(l){return '<tr><td>'+esc(l.home)+' v '+esc(l.away)+'<br><small>'+esc(l.comp||"")+(l.ko?" &middot; "+esc(lt(l.ko)):"")+'</small></td><td>'+(l.res==="won"||l.res==="lost"?'<b>'+esc(l.sel||"")+'</b> '+esc(l.market?"("+l.market+") ":"")+(l.res==="won"?'<span style="color:var(--won)">&#10003; Won</span>':'<span style="color:var(--lost)">&#10005; Lost</span>'):'<span class="vlk">&#128274; Locked</span>')+'</td></tr>'}).join("")+'</tbody></table><div class="vt">Total odds: '+esc(x.odds)+'</div><a class="vcta" href="premium.html">Unlock premium football and basketball predictions</a></div>':
    '<table><thead><tr><th>Match</th><th>Market</th><th>Pick</th><th>FT</th></tr></thead><tbody>'+x.legs.map(function(l){
      if(l.pend)return '<tr><td>'+esc(l.home)+' v '+esc(l.away)+'<br><small>'+esc(l.comp||"")+(l.ko?" &middot; "+esc(lt(l.ko)):"")+'</small></td><td colspan="3"><span class="vlk">&#128274; Locked</span></td></tr>';
      return '<tr><td>'+esc(l.home)+' v '+esc(l.away)+'<br><small>'+esc(l.comp||"")+(l.ko?" &middot; "+esc(lt(l.ko)):"")+'</small></td><td>'+esc(l.market)+'</td><td><b>'+esc(l.sel)+'</b> '+(l.res==="won"?'<span style="color:var(--won)">&#10003;</span>':l.res==="lost"?'<span style="color:var(--lost)">&#10005;</span>':(l.res==="push"||l.vr)?'<small>('+(l.vr==="dnp"?"did not play, void":l.vr==="injured"?"injured, void":"void")+')</small>':'')+'</td><td>'+(ftBox(l.ft,"")||'<small>&ndash;</small>')+'</td></tr>'}).join("")+
    '</tbody></table><div class="vt">Total odds: '+esc(x.odds)+'</div></div>');
  document.body.appendChild(el);
  function close(){el.remove();document.removeEventListener("keydown",esc_)}
  function esc_(e){if(e.key==="Escape")close()}
  el.addEventListener("click",function(e){if(e.target===el||e.target.classList.contains("vx"))close()});
  document.addEventListener("keydown",esc_);
  try{if(window.gtag)gtag("event","view_vip_day",{tier:label,day:x.ymd,locked:x.st==="locked"?1:0})}catch(_){}
}

/* VIP results bar (one column per day, scrollable): used by the home page and by any other page that carries [data-vipbox] */
function makeVIP(vipbox,getSel){
  var MON=["January","February","March","April","May","June","July","August","September","October","November","December"], Y, M;
  (function(){var t=wat(0).split("-");Y=+t[0];M=+t[1]-1})();
  var tier="bronze";   /* the Gold package; stored under the key "bronze" in the published data */
  function draw(){
    var sel=getSel(), today=wat(0), data=getVIP(Y,M,tier), won=0,lost=0;
    var wrap=$("[data-vipdays]",vipbox);
    wrap.innerHTML=data.map(function(x){
      if(x.st==="won")won++; if(x.st==="lost")lost++;
      var mark=x.st==="locked"?'<span class="vmark lock" aria-label="Picks locked. Tap to see the matches"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M17 9V7a5 5 0 00-10 0v2H5v12h14V9h-2zm-8-2a3 3 0 016 0v2H9V7zm4 10.7V19h-2v-1.3a2 2 0 112 0z"/></svg></span>':x.st==="won"?'<span class="vmark won" aria-label="Won">&#10003;</span>':x.st==="lost"?'<span class="vmark lost" aria-label="Lost">&#10005;</span>':'<span class="vmark none" aria-label="No result yet">&ndash;</span>';
      var dow=new Date(Y,M,x.d).toLocaleDateString("en-GB",{weekday:"short"});
      return '<div class="vcol'+(x.legs?" has":"")+(x.ymd===sel?" sel":"")+(x.ymd===today?" today":"")+'" data-ymd="'+x.ymd+'"'+(x.legs?' role="button" tabindex="0" title="See the picks for this day" aria-label="See the picks for '+x.d+' '+MON[M]+'"':'')+'><span class="vdow">'+dow+'</span><b class="vday">'+x.d+'</b><span class="vodds">'+(x.odds?esc(x.odds):'&ndash;')+'</span><span class="voddsl">odds</span>'+mark+'</div>';
    }).join("");
    $("[data-vipmonth]",vipbox).textContent=MON[M]+" "+Y;
    $("[data-vipstat]",vipbox).innerHTML='';
    var target=$(".vcol.sel",wrap)||$(".vcol.today",wrap);
    if(target)wrap.scrollLeft=Math.max(0,target.offsetLeft-wrap.clientWidth/2+target.offsetWidth/2);
  }
  function openDay(el){
    var col=el.closest(".vcol.has"); if(!col)return;
    var x=getVIP(Y,M,tier).filter(function(v){return v.ymd===col.dataset.ymd})[0]; if(!x||!x.legs)return;
    showVipDay("Gold",x);
  }
  $("[data-vipdays]",vipbox).addEventListener("click",function(e){openDay(e.target)});
  $("[data-vipdays]",vipbox).addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();openDay(e.target)}});
  return {draw:draw,cal:$("[data-vipcal]",vipbox),
    to:function(d){Y=d.getFullYear();M=d.getMonth()},
    toYmd:function(y){var p=y.split("-");Y=+p[0];M=+p[1]-1}};
}

$$("[data-home]").forEach(function(hero){
  var sport=urlSport()||"football", day="today", customDate=null;
  (function(){var st={day:day,custom:null};applyUrlDay(st);day=st.day;customDate=st.custom})();
  var sure=$("[data-sure]"), botd=$("[data-botd]"), propsWrap=$("[data-props-wrap]"), et=$("[data-experttip]"), vipbox=$("[data-vipbox]"), vipboxes=$$("[data-vipbox]");
  var MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
  function selYmd(){return customDate?ymdOf(customDate):wat({yesterday:-1,today:0,tomorrow:1}[day])}
  function setSport(sp){sport=sp;store("pb.sport",sp);if(etMode!=="both")etMode=sp;drawAll()}

  function etHalf(sp,keep){
    var v=getET(sp,selYmd());
    var head='<div class="ethalf"><h3>'+(sp==="football"?"&#9917; Football":"&#127936; Basketball")+'</h3>';
    if(!v)return head+'<div class="empty">No matches available.</div></div>';
    return head+
      '<div class="vb-lg"><span class="fl">'+flagByLabel(v.lg)+'</span>'+esc(v.lg)+'</div><div class="vb-main"><div class="vb-t">'+teamCrest(v.h,v.hl,v.sp,v.hc)+'<div class="vb-team">'+esc(v.h)+'</div></div><div class="vb-mid"><strong>'+esc(v.t)+'</strong><span class="vs">VS</span></div><div class="vb-t">'+teamCrest(v.a,v.al,v.sp,v.ac)+'<div class="vb-team">'+esc(v.a)+'</div></div></div>'+
      '<div class="ftrow ftslot">'+etFT(v)+'</div>'+
      (affFor("banker",v.ax).length?'<div class="affslot">'+affHtml("banker",v.ax,"Bet this pick on")+'</div>':keep?'<div class="affslot"></div>':'')+
      '<a class="etlock'+(v.st==="won"?" won":v.st==="lost"?" lost":"")+'" href="expert-tips.html?s='+sp+'&d='+selYmd()+'" aria-label="Open the reasoning for this Banker Bet of the Day"><span class="lockico" aria-hidden="true">'+(v.st==="won"?"&#10003;":"&#128274;")+'</span><span class="locktxt">View Banker Bet</span></a>'+
      '<div class="vb-by"><span>BANKER BET OF THE DAY BY: <b>'+esc(v.by)+'</b></span><span>'+(sp==="football"?"&#9917; Football":"&#127936; Basketball")+'</span></div>'+
      '</div>';
  }
  var etMode="both";
  function drawET(){
    var phone=window.matchMedia("(max-width:700px)").matches;
    var m=etMode; if(phone&&m==="both")m=sport;
    $$("[data-et]",et).forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.et===m))});
    var body=$("[data-etbody]",et);
    body.className="etbody "+(m==="both"?"split":"full");
    var ky=selYmd(),keep=m==="both"&&["football","basketball"].some(function(x){var q=getET(x,ky);return q&&affFor("banker",q.ax).length>0});
    body.innerHTML=m==="both"?etHalf("football",keep)+etHalf("basketball",keep):etHalf(m);
  }
  $$("[data-et]",et).forEach(function(b){b.addEventListener("click",function(){etMode=b.dataset.et;if(etMode!=="both"){sport=etMode;store("pb.sport",sport)}drawAll()})});
  window.addEventListener("resize",drawET);

  function drawBO(){
    $$("[data-bsport]",botd).forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.bsport===sport))});
    var rows=getBO(sport,selYmd()).slice(0,5);
    $("[data-botdlist]",botd).innerHTML=rows.length?rows.map(function(r){
      var pk=esc(r.pick), st=r.st==="won"?"won":r.st==="lost"?"lost":"";
      return '<div class="bdrow'+(affFor("bets",r.ax).length?' hasaff':'')+'"><div class="bdt">'+esc(r.t)+'</div><div class="bdc"><div class="bdlg"><span class="fl">'+flagByLabel(r.lg)+'</span>'+esc(r.lg)+'</div><div class="bdm"><b>'+esc(r.h)+'</b><i>'+(r.sc?esc(r.sc):'VS')+'</i><b>'+esc(r.a)+'</b></div></div>'+affHtml("bets",r.ax,"Bet on")+'<div class="bdpk"><small>'+(st==="won"?"WON":st==="lost"?"LOST":"TIP")+'</small><span class="bdpick '+st+'">'+pk+'</span></div></div>';
    }).join(""):'<div class="empty">No matches available.</div>';
  }
  $$("[data-bsport]",botd).forEach(function(b){b.addEventListener("click",function(){setSport(b.dataset.bsport)})});

  /* ---- VIP results: one column per day of the month, scrollable ---- */
  var vips=vipboxes.map(function(b){return makeVIP(b,selYmd)});
  var vip={draw:function(){vips.forEach(function(v){v.draw()})},to:function(d){vips.forEach(function(v){v.to(d)})},toYmd:function(y){vips.forEach(function(v){v.toYmd(y)})}};
  function drawVIP(){vip.draw()}
  var vcal={set value(x){vips.forEach(function(v){if(v.cal)v.cal.value=x})},get value(){return vips[0]&&vips[0].cal?vips[0].cal.value:""}};
  vips.forEach(function(v){if(v.cal)v.cal.addEventListener("change",function(){if(!v.cal.value)return;var val=v.cal.value,p=val.split("-");customDate=new Date(+p[0],+p[1]-1,+p[2]);var c=$("[data-hcal]",hero);if(c)c.value=val;vcal.value=val;vip.to(customDate);drawAll()})});

  function drawSure(){
    var list,title,ymd=selYmd();
    if(customDate||day==="tomorrow"||day==="yesterday"||true){
      if(customDate){
        if(dayGate(ymd,drawAll)!=="ready"){$("[data-slot=table]",sure).innerHTML='<p class="note center" style="padding:28px 10px">Loading that day…</p>';return}
        list=(D.byDate&&D.byDate[sport]&&D.byDate[sport][ymd])||[];
        title=customDate.toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"});
        if(!list.length&&D[sport]){var rel=wat(-1)===ymd?"yesterday":wat(0)===ymd?"today":wat(1)===ymd?"tomorrow":null;if(rel)list=D[sport][rel]}
      }else{list=D[sport][day]||[];title=DAYLABEL[day]}
    }
    var t=$("[data-slot=title]",sure);
    t.textContent="Sure "+(sport==="football"?"⚽ Football":"🏀 Basketball")+" Predictions \u2014 "+(pbDateW(ymd)||title);
    var all=$("[data-sureall]",sure.parentNode)||$("[data-sureall]");if(all)all.href=sport==="football"?"football-predictions.html":"basketball-predictions.html";
    var short=list.filter(function(m){return m.sure}).slice(0,20);
    $("[data-slot=table]",sure).innerHTML=short.length?(sport==="football"?footballTable(short):basketballTable(short)):'<p class="note center" style="padding:28px 10px">No sure predictions posted for this day yet.</p>';
    /* Best Player Props are basketball-only: show them on the home page only while Basketball is selected */
    if(!propsWrap||!propsWrap.isConnected)propsWrap=document.querySelector("[data-props-wrap]");if(propsWrap)propsWrap.hidden=(sport!=="basketball");
  }
  function syncHero(){
    $$("[data-ssport]",sure).forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.ssport===sport))});
    $$("[data-hday]",hero).forEach(function(b){b.setAttribute("aria-pressed",String(!customDate&&b.dataset.hday===day))});
  }
  function titleDates(){$$(".etbar h2").forEach(function(h){if(!h.dataset.base)h.dataset.base=h.textContent.replace(/\s+\u2014.*$/,"");if(/^(Banker Bet of the Day|Bets of the Day)$/.test(h.dataset.base))h.textContent=h.dataset.base+" \u2014 "+pbDateW(selYmd())})}
  function drawAll(){titleDates();putUrl(selYmd(),sport);syncHero();drawET();drawBO();drawVIP();drawSure();window.__pbSport=sport;document.dispatchEvent(new CustomEvent("pb:sport",{detail:sport}));window.__pbDay=selYmd();document.dispatchEvent(new CustomEvent("pb:day",{detail:window.__pbDay}))}
  $$("[data-ssport]",sure).forEach(function(b){b.addEventListener("click",function(){setSport(b.dataset.ssport)})});
  $$("[data-hday]",hero).forEach(function(b){b.addEventListener("click",function(){
    day=b.dataset.hday;customDate=null;var c=$("[data-hcal]",hero);if(c)c.value="";if(vcal)vcal.value="";
    vip.toYmd(selYmd());drawAll()})});
  var cal=$("[data-hcal]",hero);
  if(cal){cal.min="2024-01-01";cal.max=wat(30)}
  if(cal)cal.addEventListener("change",function(){
    if(!cal.value){customDate=null}else{var p=cal.value.split("-");customDate=new Date(+p[0],+p[1]-1,+p[2]);vip.to(customDate);if(vcal)vcal.value=cal.value}
    drawAll()});
  if(customDate){var cv=ymdOf(customDate);if(cal)cal.value=cv;vcal.value=cv;vip.to(customDate)}else{vip.toYmd(selYmd())}
  drawAll();REDRAW.push(drawAll);
});


if(!$("[data-home]")){
  var sel=wat(0), vs=$$("[data-vipbox]").map(function(vb){return makeVIP(vb,function(){return sel})});
  vs.forEach(function(v){v.draw()});
  vs.forEach(function(v){if(v.cal)v.cal.addEventListener("change",function(){if(!v.cal.value)return;sel=v.cal.value;vs.forEach(function(w){if(w.cal)w.cal.value=sel;w.toYmd(sel);w.draw()})})});
}

/* affiliate buttons under the analyst reasoning: one "Label | https://link" per line, written in the admin page */
function affPills(txt){
  var out=String(txt||"").split(/\n+/).map(function(l){
    var p=l.split("|"),u=(p.length>1?p.slice(1).join("|"):p[0]).trim(),n=(p.length>1?p[0]:"").trim();
    if(!/^https:\/\//i.test(u))return "";
    if(!n){try{n=new URL(u).hostname.replace(/^www\./,"")}catch(_){n="Bet now"}}
    return '<a class="affpill" href="'+esc(u)+'" target="_blank" rel="sponsored nofollow noopener" title="'+esc(n)+'">Bet now</a>';
  }).filter(Boolean);
  return out.length?'<div class="affrow">'+out.join("")+'<small>18+ &middot; Gamble responsibly</small></div>':"";
}
/* ---------- MATCH ANALYSIS page (the reasoning behind an Expert Tip, written in the admin page) ---------- */
$$("[data-analysis]").forEach(function(el){
  if(!new URLSearchParams(location.search).get("s"))return;
  $$("[data-tipslist],[data-hub]").forEach(function(x){x.hidden=true});
  $$(".xtabs").forEach(function(x){x.parentNode.removeChild(x)});
  var q=new URLSearchParams(location.search), sp=q.get("s")==="basketball"?"basketball":"football", ymd=q.get("d")||wat(0);
  var v=getET(sp,ymd);
  if(!v){el.innerHTML='<div class="panel"><h2>Reasoning not available</h2><p>There is no published Banker Bet of the Day for this date yet.</p><a class="btn" href="/">Back to home</a></div>';return}
  var paras=String(v.reasoning||"").split(/\n+/).map(function(t){return t.trim()}).filter(Boolean);
  var cn=parseFloat(v.conf), clv=isNaN(cn)?"":cn<45?"Low":cn<=55?"Medium":"High", ccl=isNaN(cn)?"":cn<45?"lo":cn<=55?"mid":"hi";
  var done=v.st==="won"||v.st==="lost", ft=done&&v.score?esc(v.score):"";
  var bm=v.bm, hasBM=bm&&bm.i>=0, selTxt=hasBM?bm.m+" - "+(bm.sel||bm.l[bm.i]):(v.tip||"");
  var dateTxt=new Date(ymd+"T12:00:00Z").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
  var shortDate=new Date(ymd+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
  var title=v.h+" vs "+v.a+" Prediction, Betting Tips, Stats and Odds";
  try{document.title=title+" | "+shortDate+" | PicksBible"}catch(_){}
  var oddsHtml="";
  if(bm){oddsHtml=(bm.pp?'<p class="note" style="margin:0 0 8px"><b>'+esc(bm.pp)+'</b></p>':"")+'<div class="bbo n'+bm.l.length+'">'+bm.l.map(function(lb,i){return '<div class="bbt'+(i===bm.i?" ours":"")+'"><small>'+esc(lb)+'</small><b>'+(bm.o[i]?esc(bm.o[i]):"-")+'</b></div>'}).join("")+'</div>'}
  else if(v.odd){oddsHtml='<div class="bbo n1"><div class="bbt ours"><small>'+esc(v.tip)+'</small><b>'+esc(v.odd)+'</b></div></div>'}
  else oddsHtml='';
  el.innerHTML=
   '<div class="bbhero"><div class="crumbs"><a href="/">Home</a> &rsaquo; <a href="/">Banker Bet of the Day</a> &rsaquo; '+esc(v.h)+' vs '+esc(v.a)+'</div>'+
   '<p class="bbcomp">'+esc(v.lg)+' <i>&bull;</i> '+esc(dateTxt)+'</p>'+
   '<div class="bbteams"><div class="bbteam">'+teamCrest(v.h,v.hl,v.sp,v.hc)+'<b>'+esc(v.h)+'</b></div>'+
   '<div class="bbvs"><strong>VS</strong><span>'+(ft?'FT '+ft:esc(v.t))+'</span>'+(etFT(v)?'<div class="ftrow">'+etFT(v)+'</div>':'')+'</div>'+
   '<div class="bbteam">'+teamCrest(v.a,v.al,v.sp,v.ac)+'<b>'+esc(v.a)+'</b></div></div>'+
   '<h1>'+esc(title)+' | '+esc(shortDate)+'</h1>'+
   '<p class="bbintro">'+esc(v.h)+' welcome '+esc(v.a)+' in the '+esc(v.lg)+' on '+esc(dateTxt)+', with our prediction model identifying '+(selTxt?'<b>'+esc(selTxt)+'</b>':'our selection')+' as the best betting opportunity for this fixture.</p></div>'+
   '<section class="bbbox"><div class="bbbar"><span>Banker Bet of the Day</span>'+((v.st==="dnp"||v.st==="injured")?'<em class="bbres pend">Pending &middot; '+(v.st==="dnp"?"Did not play":"Injured")+'</em>':done?'<em class="bbres '+v.st+'">'+(v.st==="won"?"&#10003; Won":"Lost")+'</em>':'<em class="bbres pend">Pending</em>')+'</div>'+
   '<div class="bbin"><div class="bbl"><span class="bbk">Our Best Bet</span><h2>'+(hasBM?'<span class="mk">'+esc(bm.m)+'</span><span class="dash"> - </span><span class="sl">'+esc(bm.sel||bm.l[bm.i])+'</span>':(selTxt?'<span class="sl">'+esc(selTxt)+'</span>':'<span class="na">Coming soon</span>'))+'</h2>'+
   (paras.length?paras.map(function(t){return '<p>'+esc(t)+'</p>'}).join(""):'')+
   (affFor("banker",v.ax).length?"":affPills(v.aff))+
   '<p class="note by">Banker Bet by <b>'+esc(v.by)+'</b> &middot; '+(sp==="football"?"&#9917; Football":"&#127936; Basketball")+'</p>'+
   (String(v.cm||"").trim()?'<div class="bbcm"><b>Post-match commentary</b>'+String(v.cm).split(/\n+/).map(function(t){return t.trim()}).filter(Boolean).map(function(t){return '<p>'+esc(t)+'</p>'}).join("")+'</div>':'')+'</div>'+
   '<div class="bbr">'+(oddsHtml?'<div class="bbcard"><span class="bbk">Market Odds</span>'+oddsHtml+(affFor("banker",v.ax).length?'<div class="bbaff">'+affHtml("banker",v.ax,"Bet this pick on")+'</div>':'')+'</div>':'')+
   (clv?'<div class="bbcard"><span class="bbk">Rating</span><div class="bbrate"><b class="'+ccl+'">'+clv+'</b><span>'+esc(String(Math.round(cn)))+'% confidence</span></div><i class="etmeter"><u class="'+ccl+'" style="width:'+Math.max(4,Math.min(100,cn))+'%"></u></i></div>':'')+'</div></div></section>'+
   '<p class="note center" style="margin-top:14px">'+(sp==="football"?"Football":"Basketball")+' predictions are based on statistical analysis and are not guaranteed. Please bet responsibly.</p>';
  bbTracker(el,sp);
});
/* Banker Bet record card (last 5 results + All time / Last 7 days / Last 30 days). Reads ONE small cached document; the pill always starts on All time and is never remembered. */
function bbTracker(host,sp){
  var bbr=host.querySelector(".bbr");if(!bbr)return;
  fsGet("bankerstats&f=plain","https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/public/bankerstats?key="+LIVE_URL.split("key=")[1]).then(function(r){return r.ok?r.json():{}}).then(function(j){
    var o=j&&j.p?j.p:(j&&j.fields?fsVal({mapValue:{fields:j.fields}}):null),m=o&&o[sp];if(!m)return;
    var L=Object.keys(m).filter(function(k){return m[k]==="won"||m[k]==="lost"}).sort().map(function(k){return {d:k,w:m[k]==="won"}});
    if(!L.length)return;
    var box=document.createElement("div");box.className="bbcard bbtk";bbr.appendChild(box);
    var rng="all",pills=[["all","All time"],["7","Last 7 days"],["30","Last 30 days"]];
    function pick(){if(rng==="all")return L;var lo=wat(rng==="7"?-6:-29);return L.filter(function(x){return x.d>=lo})}
    function draw(){
      var p=pick(),w=p.filter(function(x){return x.w}).length,n=p.length,acc=n?(Math.round(w/n*1000)/10)+"%":"-";
      box.innerHTML='<span class="bbk">PicksBible Expert</span>'+
        '<div class="bbtkh"><i class="bbtkav" aria-hidden="true">P</i><div><b>PicksBible Admin</b><small>'+(sp==="football"?"Football":"Basketball")+' Analysis</small></div></div>'+
        '<div class="bbtks"><div><b>'+n+'</b><small>Analyses</small></div><div><b>'+w+'</b><small>Wins</small></div><div><b>'+acc+'</b><small>Accuracy</small></div></div>'+
        '<span class="bbtkl">Recent Form</span><div class="bbtkf">'+L.slice(-5).map(function(x){return '<i class="'+(x.w?"w":"l")+'" title="'+esc(x.d)+'">'+(x.w?"W":"L")+'</i>'}).join("")+'</div>'+
        '<div class="bbtkp" role="group" aria-label="Period">'+pills.map(function(q){return '<button type="button" data-r="'+q[0]+'" aria-pressed="'+(rng===q[0])+'">'+q[1]+'</button>'}).join("")+'</div>';
      $$("[data-r]",box).forEach(function(b){b.addEventListener("click",function(){rng=b.dataset.r;draw()})});
    }
    draw();
    window.addEventListener("pageshow",function(e){if(e.persisted){rng="all";draw()}});
  }).catch(function(){});
}

/* ---------- Expert Tips category pages (best 1X2 today, best NBA ATS picks today, ...): our own selections, filtered from the day's table ---------- */
$$("[data-cat]").forEach(function(el){
  var sp=el.dataset.cat.split(":"), sport=sp[0], cat=sp[1];
  var q=new URLSearchParams(location.search), d0=q.get("day");
  var day=(d0==="yesterday"||d0==="tomorrow")?d0:"today";
  var picked=function(m,k){return m.xt&&m.xt.indexOf(k)>=0};
  var isTip=function(m,re){var t=String(m.pk||m.tip||"");return re.test(t)};
  var CATS={
    "1x2":{h:["1","X","2","Tip"],ok:function(m){return picked(m,"1x2")&&isTip(m,/^[1X2]$/)},row:function(m){return oddCell(m,0,"1")+oddCell(m,1,"X")+oddCell(m,2,"2")+'<td class="kv">'+pkBadge(m)+'</td>'}},
    "btts":{h:["BTTS Tip"],ok:function(m){return picked(m,"btts")&&!!m.gg},row:function(m){return extraPick(m.gg,"","BTTS")}},
    "ou25":{h:["Over/Under 2.5"],ok:function(m){return picked(m,"ou25")&&!!m.ou},row:function(m){return extraPick(ouLabel2(m),"","O/U")}},
    "dc":{h:["Double Chance"],ok:function(m){return picked(m,"dc")&&isTip(m,/^(1X|X2|12)$/)},row:function(m){return '<td class="kv">'+pkBadge(m)+'</td>'}},
    "cs":{h:["Correct Score"],ok:function(m){return picked(m,"cs")&&!!m.cs},row:function(m){return '<td class="cs kv">'+esc(m.cs)+'</td>'}},
    "ml":{h:["1","2","Tip"],ok:function(m){return picked(m,"ml")&&(m.mls==="1"||m.mls==="2")},row:function(m){
      var i=+m.mls-1,c=Object.assign({},m,{pk:m.mls}),sc=String(m.score||"").match(/(\d+)\s*[-:]\s*(\d+)/),st="pending";
      if(sc){var A=+sc[1],B=+sc[2];if(A!==B)st=((A>B)===(i===0))?"won":"lost"}
      var t=Object.assign({},m,{pk:i===0?m.h:m.a,tip:i===0?m.h:m.a,to:m.o[i]||"",st:st});
      return oddCell(c,0,"1")+oddCell(c,1,"2")+'<td class="kv">'+pkBadge(t)+'</td>'}},
    "ats":{h:["Spread Pick"],ok:function(m){return picked(m,"ats")&&isTip(m,/\s/)},row:function(m){return '<td class="kv">'+pkBadge(m)+'</td>'}},
    "totals":{h:["Point Total"],ok:function(m){return picked(m,"totals")&&!!m.ts},row:function(m){return '<td class="kv"><span class="xp"><b>'+esc(m.ts+(m.tl?" "+m.tl:""))+'</b></span></td>'}}
  };
  function ouLabel2(m){return m.ou?(m.ou==="Over"?"Over 2.5":"Under 2.5"):""}
  var C=CATS[cat];
  var customDate=null;
  (function(){var v=urlDay();if(!v)return;if(v===wat(-1))day="yesterday";else if(v===wat(0))day="today";else if(v===wat(1))day="tomorrow";else{var pp=v.split("-");customDate=new Date(+pp[0],+pp[1]-1,+pp[2])}})();
  function draw(){
    var ymd0=customDate?ymdOf(customDate):wat({yesterday:-1,today:0,tomorrow:1}[day]);
    window.__pbDay=ymd0;document.dispatchEvent(new CustomEvent("pb:day",{detail:window.__pbDay}));
    $$(".tabs button",el).forEach(function(b){b.setAttribute("aria-pressed",String(!customDate&&b.dataset.day===day))});
    var bc=$("[data-bcal]",el);if(bc)bc.value=customDate?ymd0:"";
    var ttl=$("[data-slot=title]",el);if(ttl){if(!ttl.dataset.base)ttl.dataset.base=ttl.textContent.replace(/\s*\u2014.*$/,"").replace(/\s*Today\s*$/i,"");ttl.textContent=ttl.dataset.base+" \u2014 "+pbDate(window.__pbDay)}
    var box=$("[data-slot=table]",el);
    if(customDate&&dayGate(ymd0,draw)!=="ready"){if(C)box.innerHTML='<p class="note center" style="padding:28px 10px">Loading that day\u2026</p>';return}
    if(!C){return}
    var list=(customDate?((D.byDate&&D.byDate[sport]&&D.byDate[sport][ymd0])||[]):((D[sport]&&D[sport][day])||[])).filter(C.ok);
    if(!list.length){box.innerHTML='<p class="note center" style="padding:28px 10px">Our hand-picked selections for this day are not posted yet. Check back soon or try another day.</p>';return}
    var last=null;
    box.innerHTML='<div class="tscroll bwwrap"><table class="pt bw lgbars cat"><tbody>'+sortByLeague(list).map(function(m){
      var bar="",k=lgName(m.lg);if(k!==last){last=k;bar=lgBar(k,C.h,lgFlag(m.lg))}
      return bar+'<tr>'+dMatch(m)+C.row(m)+'</tr>'}).join("")+'</tbody></table></div>';
  }
  $$(".tabs button",el).forEach(function(b){b.addEventListener("click",function(){day=b.dataset.day;customDate=null;draw()})});
  /* date picker: pick any date, not just yesterday/today/tomorrow */
  var bcal=$("[data-bcal]",el);
  if(bcal){bcal.min="2024-01-01";bcal.max=wat(30);bcal.addEventListener("change",function(){
    if(!bcal.value){customDate=null;draw();return}
    var v=bcal.value,p=v.split("-");
    if(v===wat(-1)){day="yesterday";customDate=null}else if(v===wat(0)){day="today";customDate=null}else if(v===wat(1)){day="tomorrow";customDate=null}
    else customDate=new Date(+p[0],+p[1]-1,+p[2]);
    draw();
  })}
  REDRAW.push(draw);draw();
});


/* ---------- best player props of the day (basketball) with prop-type dropdown; follows the day shown in the table above ---------- */
$$("[data-props]").forEach(function(el){
  var sec=el.closest(".props-section"), sel=sec&&$("[data-propsel]",sec);
  var markets=D.propMarkets||[], day=window.__pbDay||wat(0);
  function mk(k){for(var i=0;i<markets.length;i++)if(markets[i].k===k)return markets[i];return {k:k,name:k,kind:"player"}}
  function card(p){
    var m=mk(p.k), team=m.kind==="team";
    var vd=p.st==="dnp"||p.st==="injured";
    return '<div class="propcard'+(p.st==="won"?" won":p.st==="lost"?" lost":vd?" void":"")+(affFor("props","").length?" hasaff":"")+'">'+
      '<div class="propav">🏀</div>'+
      '<div class="propinfo"><b>'+esc(team?p.team:p.player)+'</b><span>'+esc(team?"":p.team+" ")+esc(p.opp||"")+'</span></div>'+affHtml("props","")+
      '<div class="propmkt">'+esc(m.name)+'</div>'+
      '<div class="proppick"><span class="pick">'+esc(team?(m.short||"Pick"):p.pick+" "+p.line)+'</span><span class="o">'+(p.odds?'@ '+esc(p.odds):'')+'</span>'+((p.st==="won"||p.st==="lost")?ftBox(p.a,"Final"):vd?'<span class="vtag">'+(p.st==="dnp"?"Did not play":"Injured")+' &middot; void</span>':'')+ftBox(p.ft,"FT")+'</div>'+(p.st==="won"?'<span class="bigmark won" aria-label="Won">&#10003;</span>':p.st==="lost"?'<span class="bigmark lost" aria-label="Did not land"></span>':'')+
    '</div>';
  }
  var expertOnly=el.hasAttribute("data-expert");   /* Best NBA Player Props page: only the props the analyst ticked, strongest first */
  function listFor(k){var l=((D.propsByDate||{})[day]||[]).filter(function(p){return p.k===k&&(!expertOnly||p.x)});if(expertOnly)l.sort(function(a,b){return (+b.c||0)-(+a.c||0)});return l}
  function draw(k){
    var list=listFor(k);
    if(!list.length){el.innerHTML='<div class="empty">No '+esc(mk(k).name)+' props posted yet.</div>';return}
    var groups=[],idx={};
    list.forEach(function(p){var key=p.fx||p.m;if(!(key in idx)){idx[key]=groups.length;groups.push({t:p.m,items:[]})}groups[idx[key]].items.push(p)});
    el.innerHTML=groups.map(function(g){return '<div class="propmatch"><div class="pm-title">'+esc(g.t)+'</div>'+g.items.map(card).join("")+'</div>'}).join("");
  }
  var cur=store("pb.propmkt");
  var ptl=sec&&$(".bar > span",sec);
  function pick(){
    if(ptl){if(!ptl.dataset.base)ptl.dataset.base=ptl.textContent.replace(/\s*\u2014.*$/,"");ptl.textContent=ptl.dataset.base+" \u2014 "+pbDateW(day)}
    if(!markets.some(function(m){return m.k===cur}))cur=markets[0]&&markets[0].k;
    if(!listFor(cur).length){for(var i=0;i<markets.length;i++)if(listFor(markets[i].k).length){cur=markets[i].k;break}}   /* open on a prop type that actually has props */
    if(sel)sel.value=cur;
    draw(cur);
  }
  if(sel){
    sel.innerHTML=markets.map(function(m){return '<option value="'+esc(m.k)+'">'+esc(m.name)+'</option>'}).join("");
    sel.addEventListener("change",function(){cur=sel.value;store("pb.propmkt",cur);draw(cur)});
  }
  document.addEventListener("pb:day",function(e){day=e.detail;pick()});
  pick();
});

/* ---------- VIP results strip ---------- */
$$("[data-vip]").forEach(function(el){
  var V=((D.home&&D.home.vip)||{}).gold||{}, MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var rows=Object.keys(V).filter(function(k){return V[k]&&(V[k].st==="won"||V[k].st==="lost")}).sort().reverse().slice(0,15);
  var sec=el.closest("section.sec");
  if(!rows.length){if(sec)sec.hidden=true;return}
  el.innerHTML=rows.map(function(k){var x=V[k],won=x.st==="won";return '<div><b>'+esc(String(+k.slice(8,10)))+'</b>'+esc(MN[+k.slice(5,7)-1])+'<span class="o">'+esc(x.odds||"-")+'</span>odds<span class="dot'+(won?"":" l")+'" aria-label="'+(won?"Won":"Lost")+'">'+(won?"✓":"✕")+'</span></div>'}).join("");
});

/* ---------- stats ---------- */
$$("[data-stats]").forEach(function(el){
  /* real numbers only: counted from today's published matches */
  function cnt(){var n=0,lg={};["football","basketball"].forEach(function(sp){((D[sp]&&D[sp].today)||[]).forEach(function(m){n++;if(m.lg)lg[m.lg]=1})});return {n:n,l:Object.keys(lg).length}}
  var c=cnt();
  var S=[{v:String(c.n),l:"Games today",c:"#22d3ee"},{v:String(c.l),l:"Leagues today",c:"#ef4444"},{v:"2",l:"Sports covered",c:"#f5b301"},{v:"100%",l:"Results published",c:"#22c55e"}];
  el.innerHTML=S.map(function(s){return '<div><b>'+esc(s.v)+'</b><span style="color:'+esc(s.c)+'">'+esc(s.l)+'</span></div>'}).join("");
  document.addEventListener("pb:sport",function(){var c=cnt();var b=el.querySelectorAll("b");if(b.length>1){b[0].textContent=c.n;b[1].textContent=c.l}});
});

/* ---------- tips meaning toggle ---------- */
$$("[data-meaning]").forEach(function(el){
  /* follows the sport the visitor picked on the page (football / basketball); the pills inside the box still work by hand */
  var sport=window.__pbSport||store("pb.sport")||"football";
  function draw(){
    $$(".toggle button",el).forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.sport===sport))});
    $$("[data-pane]",el).forEach(function(p){p.hidden=p.dataset.pane!==sport});
  }
  $$(".toggle button",el).forEach(function(b){b.addEventListener("click",function(){sport=b.dataset.sport;draw()})});
  document.addEventListener("pb:sport",function(e){sport=e.detail==="basketball"?"basketball":"football";draw()});
  draw();
});

/* ---------- blog cards ---------- */
function art(c){return '<div class="art" style="background:radial-gradient(circle at 80% 20%,'+c[0]+'88,transparent 55%),radial-gradient(circle at 10% 90%,'+c[1]+'aa,transparent 60%),repeating-linear-gradient(135deg,#ffffff07 0 2px,transparent 2px 14px),#0f0b2a"></div>'}
function catLabel(cat){return esc(cat)+(cat==="Football"?" ⚽":cat==="Basketball"?" 🏀":"")}
/* posts written in the admin blog editor come from public/blog-index; the ones in data.js stay as they were */
var BLOG_DYN=[];
function postCardDyn(p){
  var ar=p.cover?'<div class="art" style="background:#0f0b2a url('+esc(p.cover)+') center/cover no-repeat"></div>':art(["#22d3ee","#6d28d9"]);
  return '<a class="card" href="/blog/'+esc(p.slug)+'">'+ar+'<div class="txt"><span class="cat">'+catLabel(p.cat||"News")+'</span><h3>'+esc(p.title)+'</h3><p>'+esc(p.excerpt||"")+'</p><span class="rm">Read more →</span></div></a>';
}
function renderNews(){
  $$("[data-news]").forEach(function(el){
    var n=+el.dataset.news||3;
    var dyn=BLOG_DYN.map(postCardDyn);
    var st=D.posts.map(function(p){return '<a class="card" href="blog.html#'+esc(p.id)+'">'+art(p.art)+'<div class="txt"><span class="cat">'+catLabel(p.cat)+'</span><h3>'+esc(p.title)+'</h3><p>'+esc(p.excerpt)+'</p><span class="rm">Read more →</span></div></a>'});
    el.innerHTML=dyn.concat(st).slice(0,n).join("");
  });
}
renderNews();
if($$("[data-news]").length){
  fsGet("blog-index","https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/public/blog-index?key="+LIVE_URL.split("key=")[1]).then(function(r){return r.ok?r.json():{}}).then(function(j){
    var m=j&&j.fields?fsMap(j.fields):null,a=[];try{a=m&&m.json?JSON.parse(m.json):[]}catch(e){}
    var now=Date.now();BLOG_DYN=a.filter(function(x){return x&&x.slug&&Date.parse(x.publishAt||0)<=now});
    if(BLOG_DYN.length)renderNews();
  }).catch(function(){});
}
$$("[data-posts]").forEach(function(el){
  el.innerHTML=D.posts.map(function(p){return '<article class="post panel" id="'+esc(p.id)+'"><span class="cat">'+catLabel(p.cat)+'</span><h2>'+esc(p.title)+'</h2><div class="post-meta">'+esc(p.date)+' · PicksBible Desk</div><p style="margin-top:12px"><strong>'+esc(p.excerpt)+'</strong></p>'+p.body.map(function(b){return '<p>'+esc(b)+'</p>'}).join("")+'</article>'}).join("");
});

/* ---------- top picks of the day: three cards, all styled exactly like the
   first (team crest, vs, odds row, pick, tipster) ----------
   each has a "View Reasoning" button that opens the tipster's write-up in
   place on the page, instead of sending you anywhere else. ---------- */
$$("[data-toppicks]").forEach(function(el){
  function initials(n){return esc(n.split(" ").map(function(w){return w[0]}).join("").slice(0,3))}
  function crestDiv(name,color){return '<div class="crest" style="background:'+esc(color)+'">'+initials(name)+'</div>'}
  /* three copies of the exact same card markup — only the words differ */
  el.innerHTML=D.topPicks.map(function(x,i){
    return '<div class="vb standalone">'+
      '<div class="vb-main"><div>'+crestDiv(x.left.name,x.left.color)+'<div class="vb-team">'+esc(x.left.name)+'</div></div>'+
        '<div class="vb-mid"><strong>'+esc(x.t)+'</strong>vs<br>'+esc(x.sub)+'</div>'+
        '<div>'+crestDiv(x.right.name,x.right.color)+'<div class="vb-team">'+esc(x.right.name)+'</div></div></div>'+
      '<div class="odds">'+x.odds.map(function(o){return '<span>'+esc(o[0])+' &nbsp;'+esc(o[1])+'</span>'}).join("")+'<span class="pick">'+esc(x.pick)+' @ '+esc(x.pickOdds)+'</span></div>'+
      '<div class="vb-by"><span>BANKER BETS BY: <b>'+esc(x.tipster)+'</b></span><span>'+esc(x.tag)+'</span></div>'+
      '<div class="vb-foot"><button type="button" class="btn ghost" data-reasontoggle="'+i+'" aria-expanded="false">View Reasoning</button>'+
      '<p class="pc-reason" data-reason="'+i+'" hidden style="margin-top:10px;text-align:left">'+esc(x.reason)+'</p></div>'+
    '</div>';
  }).join("");
  $$("[data-reasontoggle]",el).forEach(function(b){
    b.addEventListener("click",function(){
      var p=$('[data-reason="'+b.dataset.reasontoggle+'"]',el);
      var open=b.getAttribute("aria-expanded")==="true";
      b.setAttribute("aria-expanded",String(!open));
      b.textContent=open?"View Reasoning":"Hide Reasoning";
      p.hidden=open;
    });
  });
});

/* ---------- results page ---------- */
$$("[data-results]").forEach(function(el){
  var sport=el.dataset.results;
  var list=D[sport].yesterday;
  var won=list.filter(function(m){return m.st==="won"}).length;
  $("[data-slot=sum]",el).textContent=won+" of "+list.length+" "+sport+" tips won on "+pbDate(wat(-1));
  function dr(){$("[data-slot=table]",el).innerHTML=sport==="football"?footballTable(list):basketballTable(list)}
  dr();REDRAW.push(dr);
});

/* ---------- plans ---------- */
var TIER_ICON={free:"🎯",gold:"🥇"};
var DURS=D.durs||{14:{label:"2 weeks",usd:10,ngn:10000},30:{label:"30 days",usd:20,ngn:20000}};
/* Africa (outside Nigeria) sees USD only. Local-currency toggle for the rest is approximate: edit the rates here. */
var AFR_ALL={};("Algeria,Angola,Benin,Botswana,Burkina Faso,Burundi,Cameroon,Cape Verde,Central African Republic,Chad,Comoros,Congo,DR Congo,Cote d'Ivoire,Ivory Coast,Djibouti,Egypt,Equatorial Guinea,Eritrea,Eswatini,Ethiopia,Gabon,Gambia,Ghana,Guinea,Guinea-Bissau,Kenya,Lesotho,Liberia,Libya,Madagascar,Malawi,Mali,Mauritania,Mauritius,Morocco,Mozambique,Namibia,Niger,Rwanda,Senegal,Seychelles,Sierra Leone,Somalia,South Africa,South Sudan,Sudan,Tanzania,Togo,Tunisia,Uganda,Zambia,Zimbabwe").split(",").forEach(function(n){AFR_ALL[n]=1});
var LOCAL_CUR={"United Kingdom":["GBP","£",0.79],"Ireland":["EUR","€",0.93],"Germany":["EUR","€",0.93],"France":["EUR","€",0.93],"Spain":["EUR","€",0.93],"Italy":["EUR","€",0.93],"Netherlands":["EUR","€",0.93],"Portugal":["EUR","€",0.93],"Belgium":["EUR","€",0.93],"Canada":["CAD","CA$",1.38],"Australia":["AUD","A$",1.55],"India":["INR","₹",84]};
function detectCountry(){try{var tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"",l=navigator.language||"";if(tz==="Africa/Lagos"||/-NG$/i.test(l))return "Nigeria"}catch(e){}return ""}
function isAF(){try{var tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"";return /^Africa\//.test(tz)}catch(e){return false}}
function pbCountry(){return store("premCountry")||detectCountry()||"United States"}
function isNG(){return pbCountry()==="Nigeria"}
function pbDur(){var d=+store("premDur");return DURS[d]?d:14}
function pbLocal(country){return {code:"NGN",sym:"₦"}}   /* USD is the default for every visitor; NGN is the only other choice */
function pbUseLocal(country){return store("premCur")==="local"}
function pbCur(country){return pbUseLocal(country)?pbLocal(country).code:"USD"}
function pbPrice(country,dur,useLocal){
  var d=DURS[dur]||DURS[14];
  return useLocal?"₦"+d.ngn.toLocaleString("en-US"):"$"+d.usd;
}
function pbCurToggle(country){
  var loc=pbLocal(country);
  if(!loc)return '<span class="cur-note">Price in USD. Check your local rate.</span>';
  var on=pbUseLocal(country);
  return '<span class="curtg" role="group" aria-label="Currency"><button type="button" data-cur="usd" aria-pressed="'+!on+'">USD</button><button type="button" data-cur="local" aria-pressed="'+on+'">'+loc.code+'</button></span>';
}
function pbDurSelect(attr,dur){return '<select class="dur-sel" '+attr+' aria-label="Duration">'+Object.keys(DURS).map(function(k){return '<option value="'+k+'"'+(+k===dur?' selected':'')+'>'+esc(DURS[k].label)+'</option>'}).join("")+'</select>'}
$$("[data-plans]").forEach(function(el){
  /* v3 pricing: three glass cards on desktop (Free / 2 weeks / 30 days), tabbed plan view + bottom buy bar on phones */
  var tab=null;
  var EMB={free:'<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="eg0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8e8ee"/><stop offset="1" stop-color="#8a8a92"/></linearGradient></defs><circle cx="32" cy="32" r="30" fill="url(#eg0)"/><path d="M32 14l5 11 12 1.5-9 8 2.6 12L32 40.5 21.4 46.5 24 34.5l-9-8L27 25z" fill="#1c1c1e" opacity=".75"/></svg>',
    14:'<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="eg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9c8ff"/><stop offset="1" stop-color="#5a74e0"/></linearGradient></defs><circle cx="32" cy="32" r="30" fill="url(#eg1)"/><path d="M14 44l4-20 10 11 4-15 4 15 10-11 4 20z" fill="#0f1430" opacity=".8"/></svg>',
    30:'<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="eg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe29a"/><stop offset="1" stop-color="#f08a12"/></linearGradient></defs><circle cx="32" cy="32" r="30" fill="url(#eg2)"/><path d="M14 44l4-20 10 11 4-15 4 15 10-11 4 20z" fill="#3a2200" opacity=".85"/></svg>'};
  function perks(list){return list.map(function(k){var no=k.charAt(0)==="!";return '<li class="'+(no?'no':'')+'"><b>'+(no?'&#10005;':'&#10003;')+'</b><span>'+esc(no?k.slice(1):k)+'</span></li>'}).join("")}
  function drawPlans(){
    var country=pbCountry(),loc=pbUseLocal(country);
    var free=D.plans.filter(function(p){return p.tier==="free"})[0]||{name:"Free",perks:[]};
    var gold=D.plans.filter(function(p){return p.tier!=="free"})[0]||{name:"PicksBible Gold",perks:[]};
    var keys=Object.keys(DURS);
    var lowK=keys[0],hiK=keys[keys.length-1];
    if(tab===null){tab=String(lowK)}   /* always opens on the shortest plan (2 weeks, $10) */
    var pr=function(k){return pbPrice(country,+k,loc)};
    var cur=pbCurToggle(country);
    /* desktop cards */
    var gd=DURS[tab]||DURS[lowK];
    var durBtns='<label class="pp-dsel"><span>Duration</span><select data-dursel aria-label="Duration">'+keys.map(function(k){return '<option value="'+k+'"'+(String(k)===String(tab)?' selected':'')+'>'+esc(DURS[k].label)+'</option>'}).join("")+'</select></label>';
    var cards='<div class="pp-card pp-hot pp-one"><span class="pp-shine" aria-hidden="true"></span><span class="pp-badge">Most popular</span><div class="pp-emb">'+EMB[30]+'</div><h3>'+esc(gold.name)+'</h3><p class="pp-sub">Win with Premium Football and Basketball Predictions</p>'+durBtns+'<div class="pp-price"><b>'+esc(pr(tab))+'</b><span>/ '+esc(gd.label)+'</span></div><a class="pp-btn hot" href="checkout.html?plan='+esc(gold.tier||"gold")+'&dur='+tab+'" data-pdur="'+tab+'">Choose this plan</a><ul class="pp-list">'+perks(gold.perks)+'</ul></div>';
    /* phone view */
    var isFree=false,dd=isFree?null:DURS[tab];
    var tabs='<div class="pm-tabs" role="tablist">'+[lowK,hiK].map(function(k){return '<button type="button" role="tab" data-tab="'+k+'"'+(tab===k?' class="on"':'')+'>'+esc(DURS[k].label)+'</button>'}).join("")+'</div>';
    var hero='<div class="pm-hero"><div class="pm-emb">'+EMB[isFree?"free":tab]+'</div><div class="pm-most">'+(tab===hiK&&keys.length>1?'Most people buy':isFree?'Start here':'Quick start')+'</div></div>';
    var tiles='<div class="pm-tiles"><div><span>VIP tips</span><b>'+(isFree?'0':'2-6')+'<i>/day</i></b></div><div><span>Duration</span><b>'+(isFree?'Free':esc(dd.label))+'</b></div></div>';
    var box='<div class="pm-perks"><h4>'+(isFree?'What you get':'VIP privileges')+'</h4><ul class="pp-list">'+perks(isFree?free.perks:gold.perks)+'</ul></div>';
    var bar=isFree?'<div class="pm-bar"><a class="pp-btn hot" href="predictions.html">Get free picks</a></div>':
      '<div class="pm-bar"><div class="pm-opts">'+[lowK,hiK].map(function(k){return '<button type="button" data-opt="'+k+'"'+(tab===k?' class="on"':'')+'>'+(k===hiK&&keys.length>1?'<u>Best value</u>':'')+'<span>'+esc(DURS[k].label)+'</span><b>'+esc(pr(k))+'</b></button>'}).join("")+'</div><div class="pm-row"><span>'+cur+'</span><a class="pp-btn hot" href="checkout.html?plan='+esc(gold.tier||"gold")+'&dur='+tab+'">Buy</a></div></div>';
    el.className="pp sec";
    el.innerHTML='<div class="pp-top"><div class="pp-cur">'+cur+'</div></div><div class="pp-desk">'+cards+'</div><div class="pp-mob">'+tabs+hero+tiles+box+'</div>'+bar;
    document.body.classList.add("pp-on");
    $$("[data-tab]",el).forEach(function(b){b.addEventListener("click",function(){tab=b.dataset.tab;if(tab!=="free")store("premDur",tab);drawPlans()})});
    $$("[data-dursel]",el).forEach(function(s){s.addEventListener("change",function(){tab=s.value;store("premDur",tab);drawPlans()})});
    $$("[data-opt]",el).forEach(function(b){b.addEventListener("click",function(){tab=b.dataset.opt;store("premDur",tab);drawPlans()})});
    $$("[data-cur]",el).forEach(function(b){b.addEventListener("click",function(){store("premCur",b.dataset.cur);drawPlans()})});
  }
  drawPlans(); window.PB_DRAWPLANS=drawPlans;
});

/* ---------- premium: choose your country -> continue reveals plans ---------- */
(function(){
  var sel=$("#premCountry"), btn=$("#premContinue"), grid=$("[data-plans]");
  if(!sel||!btn||!grid)return;
  var names={};
  Object.keys(D.leagues).forEach(function(c){var l=D.leagues[c];if(l.country)names[l.country]=1});
  Object.keys(D.countryFlags||{}).forEach(function(n){names[n]=1});
  var list=Object.keys(names).sort(function(a,b){return a.localeCompare(b)});
  sel.insertAdjacentHTML("beforeend",list.map(function(n){return '<option value="'+esc(n)+'">'+esc(n)+'</option>'}).join(""));
  var stored=store("premCountry");
  if(stored&&names[stored])sel.value=stored;else if(detectCountry()&&names[detectCountry()])sel.value=detectCountry();
  if(window.PB_DRAWPLANS)window.PB_DRAWPLANS();grid.hidden=false; /* plans show straight away, priced for the detected visitor */
  sel.addEventListener("change",function(){if(sel.value){store("premCountry",sel.value);if(window.PB_DRAWPLANS)window.PB_DRAWPLANS();grid.hidden=false}});
  btn.addEventListener("click",function(){
    if(!sel.value){sel.focus();return}
    store("premCountry",sel.value);
    if(window.PB_DRAWPLANS)window.PB_DRAWPLANS();
    grid.hidden=false;
    grid.scrollIntoView({behavior:"smooth",block:"start"});
  });
})();

/* ---------- contact details ---------- */
$$("[data-copy]").forEach(function(b){b.addEventListener("click",function(){
  var code=b.parentNode.querySelector("code"),t=code.textContent;
  function done(){b.textContent="Copied"}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,function(){sel(code)})}else sel(code);
  function sel(n){var r=document.createRange();r.selectNodeContents(n);var s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent="Selected, press copy"}
})});

/* ---------- forms (contact) ---------- */
var PREVIEW=!!window.PB_PREVIEW;
$$("form[data-local]").forEach(function(f){
  f.addEventListener("submit",function(e){
    var bad=null;
    $$("[required]",f).forEach(function(i){var er=i.parentNode.querySelector(".err");if(er)er.remove();if(!i.value.trim()){bad=bad||i;var m=document.createElement("span");m.className="err";m.textContent="Fill in this field.";i.parentNode.appendChild(m)}else if(i.type==="email"&&!/^\S+@\S+\.\S+$/.test(i.value)){bad=bad||i;var m2=document.createElement("span");m2.className="err";m2.textContent="Enter a valid email address.";i.parentNode.appendChild(m2)}});
    if(bad){e.preventDefault();bad.focus();return}
    e.preventDefault();
    var ok=$(".ok",f.parentNode), S=(window.PB&&PB.site)||{}, fd={};
    $$("input,textarea,select",f).forEach(function(x){if(x.name&&x.name!=="form-name")fd[x.name]=x.value.trim()});
    function done(msg,good){ok.hidden=false;ok.textContent=msg;ok.style.color=good?"":"#f87171"}
    var mail=function(){var body="Name: "+(fd.name||"")+"\nEmail: "+(fd.email||"")+"\n\n"+(fd.message||"");location.href="mailto:"+(S.email||"")+"?subject="+encodeURIComponent("PicksBible: "+(fd.topic||"Contact"))+"&body="+encodeURIComponent(body);done("Your email app should open with the message ready. Press send there. If nothing opens, email us at "+(S.email||"our support address")+".",true)};
    if(!S.formEndpoint){mail();return}
    var btn=$("button[type=submit]",f);if(btn){btn.disabled=true;btn.textContent="Sending..."}
    fetch(S.formEndpoint,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(fd)})
      .then(function(r){if(!r.ok)throw 0;f.reset();done("Thank you. Your message has been sent. We reply within 24 hours.",true)})
      .catch(function(){done("We could not send that just now. Please email "+(S.email||"us")+" directly.",false)})
      .then(function(){if(btn){btn.disabled=false;btn.textContent="Send message"}});
  });
  $$("input,textarea",f).forEach(function(i){i.addEventListener("input",function(){var er=i.parentNode.querySelector(".err");if(er)er.remove()})});
});
/* ---------- checkout page ---------- */
$$("[data-checkout]").forEach(function(root){
  var q=new URLSearchParams(location.search), plan=null, SS=(window.PB&&PB.site)||{};
  D.plans.forEach(function(p){if(p.tier===q.get("plan")&&p.tier!=="free")plan=p});
  if(!plan){location.replace("premium.html");return}
  var dur=+q.get("dur")||pbDur(); if(!DURS[dur])dur=14; store("premDur",dur);
  var $q=function(s){return root.querySelector(s)}, cs=$q("[data-ck=country]");
  var names={Nigeria:1,"United States":1};
  Object.keys(D.leagues).forEach(function(c){var l=D.leagues[c];if(l.country)names[l.country]=1});
  Object.keys(D.countryFlags||{}).forEach(function(n){names[n]=1});
  cs.innerHTML=Object.keys(names).sort(function(x,y){return x.localeCompare(y)}).map(function(n){return '<option>'+esc(n)+'</option>'}).join("");
  var start=store("premCountry");cs.value=(start&&names[start])?start:(detectCountry()==="Nigeria"?"Nigeria":"United States");
  var METHODS={stripe:{i:"S",n:"Stripe",s:"Visa, Mastercard, Apple Pay, Google Pay"},bank:{i:"&#127974;",n:"Bank Transfer",s:"Pay from your bank app"},card:{i:"&#128179;",n:"Paystack",s:"Card, bank and USSD via Paystack"},usdt:{i:"&#8366;",n:"USDT (TRC20)",s:"Crypto transfer on the TRON network"},momo:{i:"&#128241;",n:"Mobile Money",s:"Pay from your mobile wallet"},mpesa:{i:"&#128241;",n:"Mobile Money",s:"Quickest and most convenient"}};
  var LIVE=(D.pay&&D.pay.live)||{usdt:true};
  function isLive(k){if(k==="mpesa")return LIVE.mpesa!==false;if(k==="stripe"){var sc=((D.pay&&D.pay.stripe)||{})[plan.tier]||{};return !!LIVE.stripe&&!!sc[dur]}return !!LIVE[k]}
  var method=null, curOrder="", lastOrder={key:"",oid:""};
  /* order number: PB- plus 6 characters (no 0/O/1/I so it is easy to read out on WhatsApp) */
  function newOrderId(){var a="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",r="",b;try{b=crypto.getRandomValues(new Uint8Array(6))}catch(e){b=[];for(var i=0;i<6;i++)b.push(Math.floor(Math.random()*256))}for(var j=0;j<6;j++)r+=a[b[j]%a.length];return "PB-"+r}
  function ng(){return cs.value==="Nigeria"}
  function methodsFor(){if(ng())return ["card","stripe","bank","usdt"];var af=!!AFR_ALL[cs.value];return af?["mpesa","card","stripe","usdt"]:["card","stripe","usdt","mpesa"]}   /* M-Pesa first for every visitor in Africa, last for everyone else */
  function total(){return pbPrice(cs.value,dur,pbUseLocal(cs.value))}
  function usdAmt(){return "$"+DURS[dur].usd}
  function orderText(name,email,wa){return (curOrder?"Order ID: "+curOrder+"\n":"")+"Name: "+(name||"-")+"\nEmail: "+(email||"-")+(wa?"\nWhatsApp: "+wa:"")+"\nCountry: "+cs.value+"\nPlan: "+plan.name+" ("+DURS[dur].label+", "+total()+")\nPayment method: "+METHODS[method].n}
  function waLink(text){return "https://api.whatsapp.com/send/?phone="+String(SS.whatsapp).replace(/[^0-9]/g,"")+"&text="+encodeURIComponent(text)}
  function draw(){
    var ms=methodsFor();
    if(ms.indexOf(method)<0||!isLive(method))method=null;
    if(!method){for(var mi=0;mi<ms.length;mi++)if(isLive(ms[mi])){method=ms[mi];break}}
    $q("[data-ck-chip]").textContent=(TIER_ICON[plan.tier]||"")+" "+plan.name;
    $q("[data-ck-plan]").textContent=plan.name; $q("[data-ck-c]").textContent=cs.value; $q("[data-ck-total]").textContent=total();
    var ds=$q("[data-ck-dur]");ds.innerHTML=Object.keys(DURS).map(function(k){return '<option value="'+k+'"'+(+k===dur?' selected':'')+'>'+esc(DURS[k].label)+'</option>'}).join("");ds.onchange=function(){dur=+ds.value;store("premDur",dur);draw()};
    var cur=$q("[data-ck-cur]");cur.innerHTML=pbCurToggle(cs.value);$$("[data-cur]",cur).forEach(function(b){b.addEventListener("click",function(){store("premCur",b.dataset.cur);draw()})});
    $q("[data-ck-pay]").textContent=method?METHODS[method].n:"Not selected";
    $q("[data-ck-info]").innerHTML="<b>"+esc(cs.value)+"</b>Preferred currency: "+pbCur(cs.value);
    $q("[data-ck-psub]").textContent="Payment options available for "+cs.value+".";
    $q("[data-ck-methods]").innerHTML=ms.map(function(k){var m=METHODS[k],on=isLive(k);return '<button type="button" class="ck-m'+(on?'':' off')+'" data-m="'+k+'" aria-pressed="'+(method===k)+'"'+(on?'':' disabled aria-disabled="true"')+'>'+(k==="mpesa"&&on&&AFR_ALL[cs.value]?'<em class="ck-rec">Recommended</em>':'')+'<i aria-hidden="true">'+m.i+'</i><span>'+m.n+'<small>'+(on?(k==="bank"?"Nigeria only. ":"")+m.s:(k==="stripe"?"Available on the 2-week plan for now":"Temporarily unavailable"))+'</small></span></button>'}).join("");
    $$("[data-m]:not([disabled])",root).forEach(function(b){b.addEventListener("click",function(){method=b.dataset.m;var bx=$q("[data-ck-pay-box]");if(bx){bx.hidden=true;bx.innerHTML=""}draw()})});
    $q(".ck-sum").className="ckcard ck-sum tier-"+plan.tier;
  }
  /* shown after the payment page opens in a new tab (card, Whop, mobile money): the next step is always the receipt on WhatsApp */
  function showReceiptStep(link,order){
    var box=$q("[data-ck-pay-box]");box.hidden=false;
    box.innerHTML='<h2>Complete your payment</h2><p class="ck-sub">Your payment page opened in a new tab. Finish paying there, then come back here.</p>'+(link?'<p class="ck-sub"><a href="'+esc(link)+'" target="_blank" rel="noopener">Payment page did not open? Open it here</a></p>':'')+'<button class="btn wide" type="button" data-ck-paid>I have paid, send receipt on WhatsApp</button>';
    $q("[data-ck-paid]").addEventListener("click",function(){location.href=waLink("Hi PicksBible, I have made my payment for "+plan.name+" and here is my receipt.\n"+order)});
    box.scrollIntoView({behavior:"smooth",block:"center"});
  }
  /* mobile money: the order is created first (number shown), then the customer chats with us on WhatsApp for the payment details */
  function showOrderStep(oid,order){
    var box=$q("[data-ck-pay-box]");box.hidden=false;
    box.innerHTML='<h2>Your order is created</h2><p class="ck-sub">Order ID</p><div class="ck-oid">'+esc(oid)+'</div><ol class="ck-steps"><li>Tap the button below to chat with us on WhatsApp.</li><li>We send you the mobile money payment details.</li><li>Pay, send your receipt, and we attend to you from there.</li></ol><a class="btn wide" href="'+esc(waLink("Hi PicksBible, I have created an order and I want to pay with Mobile Money. Please send me the payment details.\n"+order))+'">Chat on WhatsApp with my Order ID</a>';
    box.scrollIntoView({behavior:"smooth",block:"center"});
  }
  cs.addEventListener("change",function(){store("premCountry",cs.value);var bx=$q("[data-ck-pay-box]");if(bx){bx.hidden=true;bx.innerHTML=""}draw()});
  $q("[data-ck-go]").addEventListener("click",function(){
    var err=$q("[data-ck-err]"), name=$q("[data-ck=name]").value.trim(), email=$q("[data-ck=email]").value.trim(), wa=$q("[data-ck=wa]").value.trim();
    function bad(t){err.textContent=t;err.hidden=false}
    if(!name)return bad("Please enter your full name.");
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return bad("Please enter a valid email address.");
    if(!method)return bad("Please choose a payment method.");
    err.hidden=true;
    /* every attempt is recorded the moment Continue is pressed (admin sees it under Customers > Email list; method, duration and amount are in the interest field) */
    try{var fl=name.split(/\s+/),em=email.toLowerCase();fetch("https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/leads?documentId="+encodeURIComponent("co_"+em)+"&key="+LIVE_URL.split("key=")[1],{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({fields:{email:{stringValue:em},firstName:{stringValue:fl[0]||""},lastName:{stringValue:fl.slice(1).join(" ")},whatsapp:{stringValue:wa},plan:{stringValue:String(plan.tier||"")},interest:{stringValue:METHODS[method].n+" | "+DURS[dur].label+" | "+total()},source:{stringValue:"checkout"},page:{stringValue:"checkout.html"},createdAt:{stringValue:new Date().toISOString()}}})}).catch(function(){})}catch(_){}
    /* every order gets a number and is saved in the backend (Customers > Orders): name, email, phone if given, order number, plan, method, amount */
    var okey=[plan.tier,dur,method,cs.value,email.toLowerCase()].join("|"),oid=(lastOrder.key===okey&&lastOrder.oid)||newOrderId();lastOrder={key:okey,oid:oid};curOrder=oid;
    try{var ofl=name.split(/\s+/);fetch("https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/leads?documentId="+encodeURIComponent("ord_"+oid)+"&key="+LIVE_URL.split("key=")[1],{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({fields:{email:{stringValue:email.toLowerCase()},firstName:{stringValue:ofl[0]||""},lastName:{stringValue:ofl.slice(1).join(" ")},whatsapp:{stringValue:wa},plan:{stringValue:String(plan.tier||"")},interest:{stringValue:METHODS[method].n+" | "+DURS[dur].label+" | "+total()+" | "+cs.value+" | Order "+oid},source:{stringValue:"order"},page:{stringValue:"checkout.html"},createdAt:{stringValue:new Date().toISOString()}}})}).catch(function(){})}catch(_){}
    if(typeof gtag==="function")gtag("event","checkout_continue",{method:method,plan:plan.tier||"",duration:DURS[dur].label,country:cs.value});
    var cfg=D.pay||{}, order=orderText(name,email,wa);
    var common="plan="+encodeURIComponent(plan.tier)+"&dur="+dur+"&n="+encodeURIComponent(name)+"&e="+encodeURIComponent(email)+"&w="+encodeURIComponent(wa)+"&c="+encodeURIComponent(cs.value)+"&a="+encodeURIComponent(total());
    if(method==="mpesa"){showOrderStep(oid,order);return}   /* money is collected by a vendor, so there is no single account to show: the chat gives the details */
    if(method==="usdt"){location.href="usdt-payment.html?"+common;return}
    if(method==="bank"){location.href="bank-payment.html?"+common;return}
    var link="";
    if(method==="card"){var ps=(cfg.paystack&&cfg.paystack[plan.tier])||{};link=((ng()?ps.ng:ps.intl)||{})[dur]||""}
    if(method==="stripe"){var sp2=(cfg.stripe&&cfg.stripe[plan.tier])||{};link=sp2[dur]||""}
    if(link){var w=window.open(link,"_blank");if(!w){location.href=link;return}showReceiptStep(link,order);return}
    location.href=waLink("Hi PicksBible, I want to join "+plan.name+" ("+DURS[dur].label+", "+total()+") with "+METHODS[method].n+". Please send me the payment details.\n"+order);
  });
  draw();
});
/* ---------- one date button everywhere: "Select a date" + the chosen date ---------- */
(function(){
  var MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  function fmt(ymd){var p=String(ymd||"").split("-");if(p.length!==3)return "";var d=new Date(Date.UTC(+p[0],+p[1]-1,+p[2],12));return DOW[d.getUTCDay()]+", "+d.getUTCDate()+" "+MON[d.getUTCMonth()]}
  var btns=$$("label.hcal");
  btns.forEach(function(l){
    var inp=$("input",l); if(!inp)return;
    l.classList.add("datebtn"); l.removeAttribute("title");
    l.innerHTML='<span class="ic" aria-hidden="true"><svg class="cal17" viewBox="0 0 34 34" width="22" height="22" aria-hidden="true"><rect x="3" y="6" width="28" height="25" rx="5" fill="#fff"/><path d="M3 11a5 5 0 015-5h18a5 5 0 015 5v3H3z" fill="#ef4444"/><rect x="9" y="2" width="3" height="7" rx="1.5" fill="#cbd5e1"/><rect x="22" y="2" width="3" height="7" rx="1.5" fill="#cbd5e1"/><text x="17" y="27" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="13" fill="#1f2937">17</text></svg></span><span class="dtx"><small>Select a date</small><b data-dlbl></b></span><span class="ch" aria-hidden="true">&#9662;</span>';
    l.appendChild(inp);
    l.addEventListener("click",function(e){if(e.target===inp&&inp.showPicker){try{inp.showPicker()}catch(_){}}});
  });
  function refresh(){btns.forEach(function(l){var inp=$("input",l),b=$("[data-dlbl]",l);if(!inp||!b)return;var v=inp.value||window.__pbDay||wat(0);var t=fmt(v);if(b.textContent!==t)b.textContent=t})}
  refresh(); setInterval(refresh,350);
  document.addEventListener("change",function(){setTimeout(refresh,0)});
  document.addEventListener("click",function(){setTimeout(refresh,60)});
})();

}
var _bn=2;function _bg(){if(--_bn===0)main()}
loadLive(_bg);loadAff(_bg);

/* ---------- Google Analytics 4 (switched on by site.ga in data.js) + the three events that matter ---------- */
(function(){
  var id=window.PB&&PB.site&&PB.site.ga; if(!id||!/^G-[A-Z0-9]+$/i.test(id))return;
  if(!window.__gaLoaded){window.__gaLoaded=true; window.dataLayer=window.dataLayer||[]; window.gtag=function(){dataLayer.push(arguments)};
  var sc=document.createElement("script"); sc.async=true; sc.src="https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(id); document.head.appendChild(sc);
  gtag("js",new Date()); gtag("config",id,{anonymize_ip:true});}
  var q=new URLSearchParams(location.search);
  if(/usdt-payment\.html$/.test(location.pathname))gtag("event","view_usdt_payment",{plan:q.get("plan")||""});
})();

/* ---------- affiliate click tracking: every "Bet now" / sponsored link click is sent to GA4 as "affiliate_click" (partner = the bookmaker's site, placement = where on PicksBible) ---------- */
document.addEventListener("click",function(e){
  try{
    if(typeof gtag!=="function")return;
    var a=e.target.closest&&e.target.closest("a.affpill,a.ax,a[rel~='sponsored']"); if(!a||!a.href)return;
    var host=""; try{host=new URL(a.href).hostname.replace(/^www\./,"")}catch(_){}
    if(!host||host===location.hostname)return;
    var place=a.closest("[data-experttip]")?"banker_home":/expert-tips\.html$/.test(location.pathname)?"banker_page":a.closest(".bbhero,.bbr")?"banker_page":"site";
    if(a.dataset.pl){place="partner_"+a.dataset.pl;host=a.dataset.pn||host}
    gtag("event","affiliate_click",{partner:host,placement:place,page:location.pathname});
  }catch(_){}
},true);

/* ---------- GA event listener that works even if GA hasn't loaded yet ---------- */
document.addEventListener("click",function(e){
  if(typeof gtag!=="function")return;
  var t=e.target.closest&&e.target.closest("[data-ck-go],[data-up-wa],[data-plan-pick],a[href*='checkout.html']");if(!t)return;
  var q=new URLSearchParams(location.search), plan=q.get("plan")||t.getAttribute("data-plan-pick")||"";
  if(t.hasAttribute("data-ck-go"))gtag("event","continue_to_payment",{plan:plan});
  else if(t.hasAttribute("data-up-wa"))gtag("event","whatsapp_proof_click",{plan:plan});
  else gtag("event","choose_plan",{plan:plan});
},true);

/* ---------- flag emoji -> flag pictures (Windows desktop cannot draw emoji flags) ---------- */
(function(){
  var RE=/(?:\uD83C[\uDDE6-\uDDFF]){2}|\uD83C\uDFF4(?:\uDB40[\uDC61-\uDC7A])+\uDB40\uDC7F/g;
  function code(m){
    if(m.charCodeAt(1)===0xDFF4){var t="";for(var i=2;i<m.length-2;i+=2)t+=String.fromCharCode(m.charCodeAt(i+1)-0xDC00);return t.slice(0,2)+"-"+t.slice(2)}
    return String.fromCharCode(97+m.charCodeAt(1)-0xDDE6)+String.fromCharCode(97+m.charCodeAt(3)-0xDDE6);
  }
  function conv(root){
    var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),list=[],n;
    while((n=w.nextNode())){var p=n.parentNode&&n.parentNode.nodeName;if(p==="SCRIPT"||p==="STYLE"||p==="TEXTAREA"||p==="OPTION"||p==="TITLE")continue;RE.lastIndex=0;if(RE.test(n.nodeValue))list.push(n)}
    list.forEach(function(n){
      var txt=n.nodeValue,frag=document.createDocumentFragment(),last=0,m;RE.lastIndex=0;
      while((m=RE.exec(txt))){
        if(m.index>last)frag.appendChild(document.createTextNode(txt.slice(last,m.index)));
        var c=code(m[0]),img=document.createElement("img");
        img.className="flg";img.alt=c.slice(0,2).toUpperCase();img.width=20;img.height=14;img.loading="lazy";img.decoding="async";
        img.src="https://flagcdn.com/w40/"+c+".png";img.srcset="https://flagcdn.com/w80/"+c+".png 2x";
        img.onerror=function(){var s=document.createElement("span");s.textContent=this.alt;s.className="flg-t";if(this.parentNode)this.parentNode.replaceChild(s,this)};
        frag.appendChild(img);last=m.index+m[0].length;
      }
      if(last<txt.length)frag.appendChild(document.createTextNode(txt.slice(last)));
      n.parentNode.replaceChild(frag,n);
    });
  }
  var queued=false;
  function run(){queued=false;conv(document.body)}
  function q(){if(!queued){queued=true;(window.requestAnimationFrame||setTimeout)(run)}}
  function start(){run();new MutationObserver(q).observe(document.body,{childList:true,subtree:true,characterData:true})}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();

})();

/* ---------- floating "Chat Us" (every page, collapsible) ---------- */
(function(){
  if(document.querySelector(".chatus"))return;
  var WA="https://wa.me/2349129823308";
  var WAI='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.2 13.9c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.2.1.8-.1 1.4z"/></svg>';
  var open=true; try{open=localStorage.getItem("pb.chatClosed")!=="1"}catch(e){}
  var c=document.createElement("div");c.className="chatus";
  c.innerHTML='<a class="cu-main" href="'+WA+'" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp">'+WAI+'<b>Chat Us</b></a><button class="cu-x" type="button" aria-label="Hide chat button">&times;</button>';
  document.body.appendChild(c);
  function paint(){c.classList.toggle("min",!open);c.querySelector(".cu-x").innerHTML=open?"&times;":"";c.querySelector(".cu-x").setAttribute("aria-label",open?"Hide chat button":"Show chat button")}
  c.querySelector(".cu-x").addEventListener("click",function(){open=!open;try{localStorage.setItem("pb.chatClosed",open?"0":"1")}catch(e){}paint()});
  c.querySelector(".cu-main").addEventListener("click",function(e){if(!open){e.preventDefault();open=true;try{localStorage.setItem("pb.chatClosed","0")}catch(x){}paint()}});
  paint();
  var tg=null;
  /* stack above the cookie banner and the Telegram bar */
  function layout(){
    var cb=document.getElementById("cookieBanner"),h=0;
    if(cb&&!cb.classList.contains("hidden")&&cb.offsetHeight)h=cb.offsetHeight;
    if(tg)tg.style.bottom=h+"px";
    var th=tg?tg.offsetHeight+h:h;
    c.style.bottom=(th+14)+"px";
  }
  layout();window.addEventListener("resize",layout);setInterval(layout,700);
})();


/* ---------- note under tables: which time zone the kick-off times are in (hidden when the visitor is already on Nigeria time) ---------- */
(function(){
  var lagosNow=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Lagos",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date()),
      myNow=(function(){try{return new Intl.DateTimeFormat("en-GB",{timeZone:RTZ,hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date())}catch(e){return lagosNow}})();
  if(lagosNow===myNow)return;
  var local=TZPREF!=="wat";
  var html='<p class="tznote">'+(local?'Kick-off times are shown in your time zone ('+String(tzLabel()).replace(/[<>&"]/g,"")+'). <a href="#" data-tzsw="wat">Show Nigeria time</a>':'Kick-off times are shown in Nigeria time (WAT). <a href="#" data-tzsw="local">Show my time</a>')+'</p>';
  Array.prototype.forEach.call(document.querySelectorAll("[data-slot=table]"),function(el){if(!el.previousElementSibling||!el.previousElementSibling.classList.contains("tznote"))el.insertAdjacentHTML("beforebegin",html)});
  document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-tzsw]");if(!a)return;e.preventDefault();try{localStorage.setItem("pb.tz",a.dataset.tzsw)}catch(x){}location.reload()});
})();

/* ---------- light / dark: automatic by the visitor's local time (day 06:00-18:00 = light, night = dark),
   with a clearly labelled button to switch. A manual choice holds until the next day/night change. ---------- */
(function(){
  var root=document.documentElement, b=document.createElement("button");b.type="button";b.className="themebtn";
  function isDay(){var h=new Date().getHours();return h>=6&&h<18}
  function nextSwitch(){var d=new Date(),t=new Date(d);t.setMinutes(0,0,0);
    if(d.getHours()<6)t.setHours(6);else if(d.getHours()<18)t.setHours(18);else{t.setDate(t.getDate()+1);t.setHours(6)}
    return t.getTime()}
  function wantLight(){var l=isDay();try{var c=localStorage.getItem("pb.theme"),u=+localStorage.getItem("pb.themeUntil")||0;if((c==="light"||c==="dark")&&Date.now()<u)l=c==="light"}catch(_){}return l}
  function apply(l){if(l)root.setAttribute("data-theme","light");else root.removeAttribute("data-theme");paint()}
  function paint(){var l=root.getAttribute("data-theme")==="light";
    b.innerHTML='<span class="ti">'+(l?"☾":"☀")+'</span><span class="tl">'+(l?"Dark":"Light")+'<span class="tm"> mode</span></span>';
    b.setAttribute("aria-label",l?"Switch to dark mode":"Switch to light mode");b.title=l?"Switch to dark mode":"Switch to light mode"}
  b.onclick=function(){var l=root.getAttribute("data-theme")!=="light";apply(l);try{localStorage.setItem("pb.theme",l?"light":"dark");localStorage.setItem("pb.themeUntil",String(nextSwitch()))}catch(_){}};
  apply(wantLight());
  setInterval(function(){var l=wantLight();if((root.getAttribute("data-theme")==="light")!==l)apply(l)},60000);
  /* wide screens: a labelled pill in the header. Phones and tablets: a floating pill bottom-left, so the header stays uncrowded */
  var mq=window.matchMedia?window.matchMedia("(max-width:1100px)"):null;
  function place(){var ab=document.querySelector(".authbtns"),small=mq&&mq.matches;
    if(small){if(b.parentNode!==document.body){b.classList.add("float");document.body.appendChild(b)}lift()}
    else if(ab&&b.parentNode!==ab){b.classList.remove("float");b.style.bottom="";ab.insertBefore(b,ab.firstChild)}}
  function lift(){if(!b.classList.contains("float"))return;var cb=document.getElementById("cookieBanner"),v=cb&&!cb.classList.contains("hidden")&&cb.offsetHeight>0;b.style.bottom=(v?cb.offsetHeight+12:16)+"px"}
  place();setInterval(lift,700);
  if(mq){if(mq.addEventListener)mq.addEventListener("change",place);else if(mq.addListener)mq.addListener(place)}
  var ab0=document.querySelector(".authbtns");if(ab0&&window.MutationObserver)new MutationObserver(place).observe(ab0,{childList:true});
})();

/* ===== preloader: hide the black logo screen once the page has loaded (CSS hides it by itself after 4s as a fallback) ===== */
(function(){
  var t0=Date.now(),r=document.documentElement;
  function done(){var w=Math.max(0,450-(Date.now()-t0));setTimeout(function(){r.classList.add("pl-done")},w)}
  if(document.readyState==="complete")done();else window.addEventListener("load",done);
})();

/* ---------- 2026-12-14: touch tablets open the menus on first tap; expert-tip tabs scroll the current one into view ---------- */
(function(){
  var coarse=false;try{coarse=window.matchMedia("(hover:none)").matches}catch(e){}
  var dds=[].slice.call(document.querySelectorAll(".desk-nav .dd"));
  if(coarse)dds.forEach(function(d){
    var t=d.querySelector(".ddt");if(!t)return;
    t.addEventListener("click",function(e){if(!d.classList.contains("open")){e.preventDefault();dds.forEach(function(o){o.classList.remove("open")});d.classList.add("open")}});
  });
  document.addEventListener("click",function(e){dds.forEach(function(d){if(!d.contains(e.target))d.classList.remove("open")})});
  [].forEach.call(document.querySelectorAll(".xtabs"),function(x){var a=x.querySelector("[aria-current]");if(a&&x.scrollWidth>x.clientWidth)x.scrollLeft=Math.max(0,a.offsetLeft-16)});
})();
(function(){var x=[].slice.call(document.querySelectorAll("[data-xsp]"));if(!x.length)return;function s(sp){x.forEach(function(e){e.hidden=e.getAttribute("data-xsp")!==sp})}s((window.__pbSport==="basketball")?"basketball":"football");document.addEventListener("pb:sport",function(e){s(e.detail==="basketball"?"basketball":"football")})})();
(function(){try{[].forEach.call(document.querySelectorAll(".fl[data-fc]"),function(e){if(!e.textContent)e.textContent=flagOf(e.getAttribute("data-fc"))})}catch(x){}})();

/* 2 / 5 odds pages: the calendar opens that day's slip */
/* 2 / 5 odds pages: Yesterday / Today / Tomorrow and the calendar swap the slip in place (no full page reload) */
(function(){try{var root=document.querySelector("[data-slipview]");if(!root)return;var busy=0;
function go(url,push){var n=++busy;root.style.opacity=".45";root.style.pointerEvents="none";
fetch(url,{credentials:"same-origin"}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(t){if(n!==busy)return;var d=new DOMParser().parseFromString(t,"text/html"),nv=d.querySelector("[data-slipview]");if(!nv)throw 0;
root.innerHTML=nv.innerHTML;try{window.__pbOdds&&window.__pbOdds()}catch(e){}var h=document.querySelector("h1"),nh=d.querySelector("h1");if(h&&nh){h.textContent=nh.textContent;var p1=h.nextElementSibling,p2=nh.nextElementSibling;if(p1&&p2&&p1.tagName==="P"&&p2.tagName==="P")p1.textContent=p2.textContent}
if(d.title)document.title=d.title;if(push)history.pushState({slip:1},"",url);root.style.opacity="";root.style.pointerEvents="";try{window.dispatchEvent(new Event("resize"))}catch(e){}
}).catch(function(){location.href=url})}
document.addEventListener("click",function(e){if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;var a=e.target.closest&&e.target.closest("[data-slipview] .sp-days a[href]");if(!a)return;if(a.getAttribute("aria-current"))return e.preventDefault();e.preventDefault();go(a.href,true)});
document.addEventListener("change",function(e){var i=e.target;if(!i||!i.matches||!i.matches("[data-slipcal]")||!i.value)return;go(location.pathname+(i.value===i.dataset.today?"":"?d="+i.value),true)});
window.addEventListener("popstate",function(){go(location.href,false)});
}catch(e){}})();
/* 2 / 5 odds pages (browser only, the served page text is not touched): with no slip posted yet, two photo boxes send the visitor to football or basketball predictions;
   with a slip posted, one link leads on to the other odds page (2 odds -> 5 odds, 5 odds -> 2 odds). Runs again after the slip is swapped in place. */
(function(){try{var m=location.pathname.match(/\/(2|5)-odds-predictions-today/);if(!m)return;var other=m[1]==="2"?"5":"2";
function run(){var root=document.querySelector("[data-slipview]");if(!root||root.querySelector(".pb-eb,.pb-xl"))return;
var card=root.querySelector("p.sp-card");
if(card&&/odds selection incoming/i.test(card.textContent)){var b=document.createElement("div");b.className="pb-eb";
b.innerHTML='<a class="pb-eb-a pb-eb-f" href="/football-predictions.html"><span class="pb-eb-t">Football</span><b>Football<br>Predictions</b><i>Get tips &rarr;</i></a><a class="pb-eb-a pb-eb-b" href="/basketball-predictions.html"><span class="pb-eb-t">Basketball</span><b>Basketball<br>Predictions</b><i>Get picks &rarr;</i></a>';
card.parentNode.insertBefore(b,card.nextSibling);return}
var tw=root.querySelector(".sp-tw");if(!tw)return;var end=tw;while(end.nextElementSibling&&end.nextElementSibling.hasAttribute&&end.nextElementSibling.hasAttribute("data-slipcta"))end=end.nextElementSibling;
var d=(location.search.match(/[?&]d=(\d{4}-\d{2}-\d{2})/)||[])[1],a=document.createElement("a");a.className="pb-xl";a.href="/"+other+"-odds-predictions-today"+(d?"?d="+d:"");
a.innerHTML="<span>"+other+" Odds Predictions</span><i>See "+other+" odds &rarr;</i>";end.parentNode.insertBefore(a,end.nextSibling)}
window.__pbOdds=run;run()}catch(e){}})();
/* Football / Basketball tab on the sport pages: swaps the table in place, keeps the day the visitor picked, updates the heading and address.
   Other sport / market links to another page still open that page, but carry the chosen day with them. */
(function(){try{
  var SP=/(^|\/)(football|basketball)-predictions\.html$/;
  function today(){return new Date(Date.now()+36e5).toISOString().slice(0,10)}
  function soft(u,push){
    var m=u.pathname.match(SP),sp=m&&m[2];if(!sp)return false;
    var box=document.querySelector("[data-bigtable][data-sport]");if(!box||!window.fetch)return false;
    document.dispatchEvent(new CustomEvent("pb:fixedsport",{detail:{sport:sp}}));
    if(box.dataset.sport!==sp)return false;
    if(push)try{history.pushState({pbsp:sp},"",u.pathname+u.search+u.hash)}catch(x){}
    fetch(u.pathname,{credentials:"same-origin"}).then(function(r){return r.text()}).then(function(t){
      var doc=new DOMParser().parseFromString(t,"text/html"),h=doc.querySelector("h1"),mh=document.querySelector("h1");
      if(h&&mh)mh.textContent=h.textContent;
      if(doc.title)document.title=doc.title;
      var nb=doc.querySelector(".xtabs"),ob=document.querySelector(".xtabs");
      if(nb&&ob&&!ob.hasAttribute("data-mkbar"))ob.innerHTML=nb.innerHTML;
    }).catch(function(){});
    return true;
  }
  document.addEventListener("click",function(e){
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;
    var a=e.target.closest&&e.target.closest(".xtabs a[href]");if(!a||a.hasAttribute("data-swap")||a.hasAttribute("data-mk"))return;
    var h=a.getAttribute("href");if(!h||h.charAt(0)==="#")return;
    var u=new URL(h,location.href);if(u.origin!==location.origin)return;
    var d=window.__pbDay;if(/^\d{4}-\d{2}-\d{2}$/.test(d||"")&&d!==today())u.searchParams.set("date",d);
    if(SP.test(u.pathname)&&SP.test(location.pathname)){e.preventDefault();if(!soft(u,true))location.href=u.pathname+u.search+u.hash;return}
    if(u.searchParams.get("date")){e.preventDefault();location.href=u.pathname+u.search+u.hash}
  });
  window.addEventListener("popstate",function(){var u=new URL(location.href);if(SP.test(u.pathname)&&document.querySelector("[data-bigtable][data-sport]")){if(!soft(u,false))location.reload()}});
}catch(e){}})();

/* ANY link to the Football or Basketball page (menu, breadcrumbs, buttons) keeps the day the visitor is looking at, instead of dropping back to today.
   On a "predictions tomorrow" page the link goes to the matching tomorrow page. */
(function(){try{
  var SPL=/(^|\/)(football|basketball)-predictions\.html$/,HUB=/(^|\/)(football|basketball)-predictions-(tomorrow)\/?$/;
  function ymd(n){return new Date(Date.now()+36e5+n*864e5).toISOString().slice(0,10)}
  document.addEventListener("click",function(e){
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;
    var a=e.target.closest&&e.target.closest("a[href]");if(!a||a.target==="_blank")return;
    var u;try{u=new URL(a.getAttribute("href"),location.href)}catch(x){return}
    if(u.origin!==location.origin)return;
    var m=u.pathname.match(SPL);if(!m)return;
    var hub=location.pathname.match(HUB);
    if(hub){e.preventDefault();location.href="/"+m[2]+"-predictions-tomorrow";return}
    var d=window.__pbDay;if(!/^\d{4}-\d{2}-\d{2}$/.test(d||"")||d===ymd(0)||u.searchParams.get("date"))return;
    e.preventDefault();u.searchParams.set("date",d);location.href=u.pathname+u.search+u.hash;
  });
}catch(e){}})();

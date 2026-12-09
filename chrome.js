/* Shared canvas header + footer for every inner page */
(function(){
if(document.querySelector("[data-home-root]"))return;
var path=(location.pathname.split("/").pop()||"index.html");
if(/^(admin)/.test(path))return;
var LINKS={"home":"/","predictions":"predictions.html","football":"football-predictions.html","basketball":"basketball-predictions.html","all predictions":"predictions.html","expert tips":"expert-tips.html","bet forum":"https://t.me/picksbibleforum","free tips channel":"https://t.me/picksbiblefreetips","blog":"blog.html","news":"blog.html","vip":"premium.html","picksbible vip":"premium.html","picksbible gold":"premium.html","plans":"premium.html","how to subscribe":"premium.html#how","advertise":"contact.html","join vip":"premium.html","about us":"about.html","about picksbible":"about.html","how tips work":"about.html","contact us":"contact.html","help center":"legal.html#faq","login":"account.html","sign up":"account.html","faq":"legal.html#faq","results":"results.html","vip results":"results.html","terms":"legal.html#terms","privacy":"legal.html#privacy","responsible gambling":"https://www.begambleaware.org","football blog":"blog.html","basketball blog":"blog.html"};
var SOC={"✈":"https://t.me/picksbiblefreetips","▶":"https://youtube.com/","◎":"https://instagram.com/","x":"https://x.com/","f":"https://facebook.com/"};
function bp(){var w=window.innerWidth;return w<700?"phone":w<1100?"tablet":"desktop"}
function ext(u){return /^https/.test(u)}
function wire(host){
  Array.prototype.forEach.call(host.querySelectorAll("a"),function(a){
    if(a.getAttribute("href")!=="#")return;
    var t=a.textContent.replace(/[^A-Za-z ]/g," ").replace(/\s+/g," ").trim().toLowerCase();
    if(t==="more"||/^more/.test(t)){a.addEventListener("click",function(e){e.preventDefault();var m=document.querySelector(".menu-toggle");if(m)m.click()});return}
    if(LINKS[t]){a.setAttribute("href",LINKS[t])}
    else for(var k in LINKS){if(t.indexOf(k)===0){a.setAttribute("href",LINKS[k]);break}}
    if(ext(a.getAttribute("href"))){a.target="_blank";a.rel="noopener noreferrer"}
  });
  /* footer text rows are plain divs: make link-like rows clickable */
  Array.prototype.forEach.call(host.querySelectorAll("footer div"),function(d){
    if(d.children.length)return;var t=d.textContent.replace(/[^A-Za-z✈▶◎ ]/g," ").replace(/\s+/g," ").trim();var lk=t.toLowerCase();
    var u=LINKS[lk]||(d.style.width&&SOC[d.textContent.trim().toLowerCase()]);
    if(!u&&SOC[d.textContent.trim()])u=SOC[d.textContent.trim()];
    if(!u||d.__l)return;d.__l=1;d.style.cursor="pointer";
    d.addEventListener("click",function(){if(ext(u))window.open(u,"_blank","noopener");else location.href=u});
  });
  Array.prototype.forEach.call(host.querySelectorAll("svg path"),function(p){var dd=p.getAttribute("d")||"";
    if(/^M(4 7h16|1 9h16|3 9h16)/.test(dd)){var b=p.closest("div");if(b&&!b.__m){b.__m=1;b.style.cursor="pointer";b.addEventListener("click",function(){var m=document.querySelector(".menu-toggle");if(m)m.click()})}}});
  Array.prototype.forEach.call(host.querySelectorAll("footer div"),function(g){var k=g.children;if(k.length===5&&k[0].querySelector("svg")&&/(46|50)px/.test(k[0].getAttribute("style")||"")&&!g.__s){g.__s=1;var U=["https://t.me/picksbiblefreetips","https://youtube.com/","https://instagram.com/","https://x.com/","https://facebook.com/"];Array.prototype.forEach.call(k,function(c,i){c.style.cursor="pointer";c.addEventListener("click",function(){window.open(U[i],"_blank","noopener")})})}});
  /* active nav item */
  var nav=host.querySelector("nav");
  if(nav){Array.prototype.forEach.call(nav.querySelectorAll("a"),function(a){
    var h=(a.getAttribute("href")||"").split("#")[0].replace(/^\//,"")||"index.html";var on=h===path||(h==="index.html"&&path==="");
    if(on){a.style.background="#2a2a2c";a.style.color="#fff";a.style.borderRadius="11px"}else{a.style.background="none";a.style.color="#9a9aa0"}})}
}
var cache={},cur=null;
function apply(html,size){
  var tpl=document.createElement("div");tpl.innerHTML=html;
  var h=tpl.querySelector("[data-ch=h]"),f=tpl.querySelector("[data-ch=f]");
  Array.prototype.forEach.call(document.querySelectorAll("[data-ch]"),function(n){n.parentNode.removeChild(n)});
  document.body.classList.add("pb-chrome");document.body.setAttribute("data-chs",size);
  document.body.insertBefore(h,document.body.firstChild);
  var olds=document.querySelectorAll("footer:not([data-ch])"),old=olds[olds.length-1];
  if(old)old.parentNode.insertBefore(f,old);else{var s=document.querySelector("body > script");document.body.insertBefore(f,s)}
  if(size==="phone")f.style.paddingBottom="96px";
  wire(h);wire(f);cur=size;
}
function go(){
  var size=bp();if(size===cur)return;
  if(cache[size])return apply(cache[size],size);
  fetch("chrome-"+size+".html?v=3").then(function(r){return r.text()}).then(function(t){cache[size]=t;apply(t,size)});
}
var st=document.createElement("style");
st.textContent="body.pb-chrome>header.top,body.pb-chrome header.top:not([data-ch]),body.pb-chrome footer:not([data-ch]),body.pb-chrome .sbar{display:none!important}body.pb-chrome[data-chs=phone]{padding-top:56px}body.pb-chrome>[data-ch=f]{margin:0}@media(min-width:1100px){body.pb-chrome>[data-ch]{zoom:.9}}";
document.head.appendChild(st);
go();
var rt;window.addEventListener("resize",function(){clearTimeout(rt);rt=setTimeout(go,150)});
})();

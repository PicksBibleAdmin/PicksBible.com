/* PicksBible ad placements and phone / tablet / desktop home layout.
   Standard ad sizes used everywhere:
     300x250  desktop right column (top) | tablet inline | phone: under the Sure Predictions table
     300x600  desktop right column, sticky
     728x90   desktop and tablet catfish (bottom of the screen) | tablet inline unit
     320x100  phone: first ad, under the Banker bet of the day
     320x50   phone catfish (bottom of the screen)
   A closed catfish stays hidden for 60 minutes. The catfish is currently switched OFF (CATFISH_ON near the bottom of this file).
   TO RUN AN ADVERTISER fill the slot below, for example
     c: { img: "img/ads/brand-300x250.png", href: "https://advertiser.example/?ref=picksbible", alt: "Brand name" }
   A slot left empty shows an "Advertise Here!" placeholder with a Book this slot link.
     c 300x250 | d 300x600 | f 728x90 (tablet inline) | m 320x100 | catfish 728x90 | cm 320x50 */
(function () {
  "use strict";
  /* TELEGRAM LINK for the "Join Telegram" banner. Paste your channel link between the quotes (leave empty to use the one in data.js). */
  var TELEGRAM_URL = "https://t.me/picksbiblefreetips";

  var AD = {
    c: { img: "", href: "", alt: "" },
    d: { img: "", href: "", alt: "" },
    f: { img: "", href: "", alt: "" },
    m: { img: "", href: "", alt: "" },
    catfish: { img: "", href: "", alt: "" },
    cm: { img: "", href: "", alt: "" }
  };
  var BOOK = "contact.html";
  var SIZE = { c: [300, 250], d: [300, 600], f: [728, 90], m: [320, 100], catfish: [728, 90], cm: [320, 50] };

  if (document.getElementById("pbAdsCss")) return;
  var doc = document, body = doc.body;
  var HUBS = ["over-2-5-goals-predictions-today", "under-2-5-goals-predictions-today", "btts-predictions-today", "correct-score-predictions-today", "double-chance-predictions-today", "sure-predictions-today", "football-predictions-tomorrow", "basketball-predictions-tomorrow", "nba-predictions-today", "wnba-predictions-today", "basketball-spread-predictions-today", "basketball-over-under-predictions-today", "nba-player-props-today", "2-odds-predictions-today", "3-odds-predictions-today", "5-odds-predictions-today", "10-odds-predictions-today"];
  var path = location.pathname.replace(/^\/+|\/+$/g, "").replace(/\.html$/, "");
  var home = doc.querySelector("main > .wrap"), flat = doc.querySelector("main.wrap");
  var main = home || flat, kind = "";
  if (home && home.querySelector("[data-experttip]")) kind = "home";
  else if (flat && flat.querySelector("[data-bigtable]")) kind = "pred";
  else if (flat && flat.querySelector("[data-cat]")) kind = "cat";
  else if (flat && flat.classList.contains("sp") && HUBS.indexOf(path) >= 0) kind = "hub";
  /* pages without a known layout get only the bottom banner */

  /* ---------- styles ---------- */
  var css = doc.createElement("style");
  css.id = "pbAdsCss";
  css.textContent =
    ".pbad{display:block;margin:0 auto;max-width:100%}" +
    /* no empty ad slots anywhere: a slot with no advertiser (and no partner banner filled in) is not shown at all */
    ".pb-22s{display:flex!important;align-items:center;gap:16px;height:84px;padding:6px 16px;border-radius:12px;background:#0b1220;color:#fff;text-decoration:none;overflow:hidden}.pb-22t{flex:1;min-width:0;font:700 17px/1.25 var(--body,sans-serif)}.pb-22b{flex:none;background:#f9a01b;color:#2a1a00;border-radius:999px;padding:10px 18px;font:800 14px var(--body,sans-serif)}" +
    ".pb-sk{display:flex!important;position:relative;overflow:hidden;text-decoration:none;text-align:left;color:#fff;background:#0f212e;border-radius:10px;box-sizing:border-box}" +
    ".pb-sk-i{position:relative;flex:none;overflow:hidden;background:#0f212e}.pb-sk .pb-sk-p{position:absolute;left:0;top:0;margin:0!important;display:block;width:100%!important;height:100%!important;max-width:none;object-fit:cover!important;object-position:center!important;border-radius:0!important}.pb-sk .pb-sk-l{position:absolute;left:10px;top:9px;width:88px!important;height:auto!important;max-width:none;border-radius:0!important;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6))}" +
    ".pb-sk-b{display:flex;flex-direction:column;gap:5px;min-width:0}.pb-sk-h1{font:900 22px/1.08 var(--display,Impact,sans-serif);text-transform:uppercase;letter-spacing:.015em;color:#fff}.pb-sk-h2{font:600 13px/1.35 var(--body,sans-serif);color:#b1bad3}" +
    ".pb-sk-c{flex:none;background:#1475e1;color:#fff;border-radius:9px;padding:12px 20px;font:800 14px/1 var(--body,sans-serif);letter-spacing:.02em;line-height:1.15;text-align:center;box-shadow:0 3px 0 #0d57a8}.pb-sk:hover .pb-sk-c{background:#2f8bf5}" +
    ".pb-sk-n{position:absolute;right:10px;bottom:9px;font:600 10px/1 var(--body,sans-serif);color:#7f8ea8}" +
    ".pb-sk-v{flex-direction:column}.pb-sk-v .pb-sk-i{width:100%;height:150px}.pb-sk-v .pb-sk-b{padding:14px 16px 0}.pb-sk-v .pb-sk-c{margin:12px 16px 32px;padding:9px 14px;font-size:13px}" +
    ".pb-sk-h{flex-direction:row;align-items:stretch;min-height:98px}.pb-sk-h .pb-sk-i{width:176px}.pb-sk.pb-sk-h .pb-sk-l{width:70px!important;left:9px;top:8px}.pb-sk-h .pb-sk-b{flex:1;justify-content:center;padding:8px 16px 16px}.pb-sk-h .pb-sk-h1{font-size:20px}.pb-sk-h .pb-sk-c{align-self:center;margin:0 18px 14px 0;width:160px;box-sizing:border-box;padding:8px 10px;font-size:12.5px}" +
    "@media(max-width:560px){.pb-sk-h{min-height:92px}.pb-sk-h .pb-sk-i{width:92px}.pb-sk.pb-sk-h .pb-sk-l{width:52px!important;left:7px;top:7px}.pb-sk-h .pb-sk-b{padding:8px 10px 15px}.pb-sk-h .pb-sk-h1{font-size:15px}.pb-sk-h .pb-sk-h2{display:none}.pb-sk-h .pb-sk-c{padding:7px 6px;font-size:11px;margin:0 10px 14px 0;width:108px}}" +
    ".pbad[data-vacant]:not([data-pa]),.pb-inl:has(.pbad[data-vacant]:not([data-pa])),.adwide,.ads,section[aria-label=\"Advertising\"]{display:none!important}" +
    ".pbad-lbl{display:block;text-align:center;font:600 10px/1 var(--body,sans-serif);letter-spacing:.14em;color:var(--muted,#94A3B8);text-transform:uppercase;margin:0 0 6px}" +
    ".pbad a.pbad-l{display:block;line-height:0;border-radius:8px;overflow:hidden}" +
    ".pbad img{display:block;width:100%;height:auto;border-radius:8px}" +
    ".pbad-ph{box-sizing:border-box;width:100%;border:2px dashed #475569;border-radius:8px;background:#020617;color:var(--cyan,#3B82F6);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;font:700 18px var(--display,sans-serif);letter-spacing:.04em;padding:10px}" +
    ".pbad-ph small{display:block;font:500 11px var(--body,sans-serif);color:var(--muted,#94A3B8);letter-spacing:0}" +
    ".pbad-ph a{font:700 12px var(--body,sans-serif);color:#fff;background:var(--purple,#552583);border-radius:999px;padding:6px 14px;text-decoration:none;letter-spacing:.02em}" +
    "html[data-theme=\"light\"] .pbad-ph{background:var(--panel,#F3F5F9);color:#2563EB}" +
    /* our own promos that fill an ad slot until a sponsor buys it: VIP access (top inline slot) and Join Telegram (catfish) */
    ".pbad.pbad-house .pbad-lbl{display:none}" +
    "div.pbq{box-sizing:border-box;width:100%;border-radius:12px;overflow:hidden;color:#fff;font-family:var(--body,sans-serif);text-align:left;position:relative;isolation:isolate}" +
    "div.pbq a.pbq-b{display:inline-flex;align-items:center;justify-content:center;gap:7px;font:800 15px/1 var(--body,sans-serif);border-radius:8px;padding:12px 18px;text-decoration:none;white-space:nowrap;flex:none;background:#fff;color:#3B1A66}" +
    "div.pbq a.pbq-b:hover{background:#EDE4FA}div.pbq a.pbq-g{background:#2563EB;color:#fff}div.pbq a.pbq-g:hover{background:#3b82f6}" +
    "div.pbq a.pbq-b svg{width:16px;height:16px;flex:none}" +
    ".pbq-v{background:linear-gradient(160deg,#6B35A8 0,#552583 45%,#2E1356 100%)}" +
    ".pbq-t2{background:linear-gradient(160deg,#162033 0,#1B2A4A 40%,#3D1E66 100%)}" +
    "div.pbq:before{content:\"\";position:absolute;inset:0;z-index:-1;background:repeating-linear-gradient(135deg,rgba(255,255,255,.05) 0 2px,transparent 2px 14px)}" +
    ".pbq-rot{position:relative;width:100%}.pbq-rot div.pbq{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .6s ease,visibility .6s}.pbq-rot div.pbq.on{opacity:1;visibility:visible}" +
    ".pbq-rot.r-c{aspect-ratio:300/250}.pbq-rot.r-m{aspect-ratio:320/100}" +
    ".pbq-ar{position:absolute;z-index:3;top:50%;transform:translateY(-50%);width:22px;height:22px;border-radius:50%;border:0;padding:0;background:rgba(255,255,255,.85);color:#2E1356;font:700 18px/1 var(--body,sans-serif);display:grid;place-items:center;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.35)}" +
    ".pbq-ar:hover{background:#fff}.pbq-prev{left:2px}.pbq-next{right:2px}.r-m .pbq-ar{width:20px;height:20px;font-size:14px}.r-m .pbq-prev{left:3px}.r-m .pbq-next{right:3px}" +
    ".pbq-dots{position:absolute;z-index:3;left:50%;bottom:9px;transform:translateX(-50%);display:flex;gap:5px}.r-m .pbq-dots{bottom:4px}.r-c .pbq-dots{top:20px;bottom:auto;left:auto;right:30px;transform:none}" +
    ".pbq-dots{pointer-events:none}.pbq-dots i{display:block;width:7px;height:7px;border-radius:99px;background:rgba(255,255,255,.45);cursor:pointer;transition:width .25s,background .25s}.pbq-dots i.on{width:22px;background:#fff}.r-m .pbq-dots i{width:5px;height:5px}.r-m .pbq-dots i.on{width:16px}" +
    ".pbq-k{font:800 11px/1 var(--body,sans-serif);letter-spacing:.14em;text-transform:uppercase;color:#D9C6F5}" +
    ".pbq-t{font:700 22px/1.2 var(--body,sans-serif);color:#fff}" +
    ".pbq-t em{font:italic 400 1.22em/1 Georgia,\"Times New Roman\",serif;letter-spacing:.01em;padding:0 .04em;background-repeat:no-repeat;background-position:0 100%;background-size:100% .1em}" +
    ".pbq-t em.e1{color:#7CF2A8;text-shadow:0 0 14px rgba(124,242,168,.45);background-image:linear-gradient(90deg,#7CF2A8,rgba(124,242,168,0))}" +
    ".pbq-t em.e2{color:#FF9AD5;text-shadow:0 0 14px rgba(255,154,213,.45);background-image:linear-gradient(90deg,#FF9AD5,rgba(255,154,213,0))}" +
    ".pbq-s{font:500 13px/1.35 var(--body,sans-serif);color:#E5D8F8}" +
    ".pbq-c{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:9px;padding:14px 22px 14px}" +
    ".pbq-v.pbq-c .pbq-t{font-size:22px;line-height:1.2}.pbq-t2.pbq-c .pbq-t{font-size:21px;line-height:1.22}" +
    "div.pbq.pbq-c a.pbq-b{width:100%;box-sizing:border-box;padding:12px 16px;font-size:16px;margin-top:0}" +
    ".pbq-w{display:flex;align-items:center;gap:8px;padding:10px 22px}.pbq-w .pbq-tx{flex:1;min-width:0}" +
    ".pbq-w .pbq-t{font-size:12.5px;line-height:1.25;font-weight:600}.pbq-w .pbq-t em{font-size:1.1em}div.pbq.pbq-w a.pbq-b{padding:10px 14px;font-size:14px}" +
    ".pbq-cf{display:flex;align-items:center;gap:14px;padding:8px 18px;aspect-ratio:728/90}.pbq-cf .pbq-tx{flex:1;min-width:0}" +
    ".pbq-cf .pbq-t{font-size:clamp(12.5px,1.9vw,17px);line-height:1.2}.pbq-cf .pbq-s{font-size:clamp(10px,1.4vw,12.5px);margin-top:3px;color:#CBD5E1}" +
    ".pbq-cf.pbq-mini{aspect-ratio:320/50;padding:4px 10px;gap:8px}.pbq-cf.pbq-mini .pbq-t{font-size:12px;line-height:1.15}div.pbq.pbq-mini a.pbq-b{padding:8px 12px;font-size:13px}" +
    /* home date strip: full width, 7 days */
    "@media(min-width:768px){" +
    ".hdates[data-d7]{max-width:none;width:100%;box-sizing:border-box}" +
    ".hdates[data-d7]>button[data-hday]{display:none}" +
    ".hdates[data-d7]>button.pb-d7{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:9px 4px;line-height:1.15}" +
    ".hdates[data-d7]>button.pb-d7 small{font:600 10.5px var(--body,sans-serif);letter-spacing:.1em;text-transform:uppercase;opacity:.75}" +
    ".hdates[data-d7]>button.pb-d7 b{font:700 15px var(--body,sans-serif);white-space:nowrap}" +
    ".hdates[data-d7]>button.pb-d7[aria-pressed=\"true\"] small{opacity:1}" +
    "}" +
    /* layout: desktop rail */
    ".pb-cols{display:block}.pb-rail,.pb-inl{display:none}" +
    ".pb-props-in{margin:0!important}.pb-props-in .bar.dark{background:transparent!important;border:0!important;padding:10px 0 6px!important;justify-content:flex-end}.pb-props-in .bar.dark>span{display:none}.pb-props-in .propsel{width:100%}.pb-props-in>.box{padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important}" +
    ".pb-main .wrap{max-width:none;padding-inline:0}" +
    "@media(min-width:1100px){" +
    ".pb-pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start;margin:0 0 22px}" +
    ".pb-pair>.sec{margin:0;min-width:0;display:flex;flex-direction:column}.pb-pair>.sec .etbody{align-content:stretch}" +
    ".pb-pair .etbody{flex:1}.pb-pair .botdbox{flex:1;display:flex;flex-direction:column}.pb-pair .botdbox .bdrow{flex:1 1 auto}.pb-pair .bdrow.pb-hide{display:none!important}" +
    ".pb-pair .etboth{display:none}" +
    ".pb-pair .etbar{padding:10px 12px;gap:8px}.pb-pair .etbar h2{font-size:15px}.pb-pair .ettabs button{padding:6px 11px;font-size:12px}" +
    ".pb-pair .etbody.full .vb-main{padding:16px 14px 8px!important}.pb-pair .etbody.full .etlock,.pb-pair .etbody.full .affslot{margin-inline:14px!important}" +
    ".pb-pair .etbody.full .crest{width:62px;height:62px;font-size:22px}" +
    ".pb-pair .bdrow{grid-template-columns:minmax(0,1fr) 84px!important;gap:4px 10px!important;padding:6px 12px!important}" +
    ".pb-pair .bdrow .bdt{grid-column:2;grid-row:1;justify-self:end;padding:3px 10px;font-size:14px;width:auto}" +
    ".pb-pair .bdrow .bdc{grid-column:1;grid-row:1/3}.pb-pair .bdrow .bdpk{grid-column:2;grid-row:2}" +
    ".pb-pair .bdlg{justify-content:flex-start;margin-bottom:2px}" +
    ".pb-pair .pb-tight .bdrow{padding:4px 12px!important;gap:2px 10px!important}.pb-pair .pb-tight .ax{height:28px}.pb-pair .pb-tight .ax .lg{width:22px;height:22px}.pb-pair .pb-tight .bdrow .bdt{padding:2px 9px}" +
    ".pb-pair .pb-tighter .bdrow{padding:2px 10px!important}.pb-pair .pb-tighter .bdlg{display:none}.pb-pair .pb-tighter .ax{height:24px}.pb-pair .pb-tighter .bdm{font-size:13px}" +
    ".pb-pair .bdrow .affwrap,.pb-pair .bdrow.hasaff .affwrap{grid-column:1/-1;grid-row:3;justify-self:start}" +
    ".pb-pair .bdrow.hasaff{grid-template-columns:minmax(0,1fr) 84px!important}" +
    ".pb-cols{display:grid;grid-template-columns:minmax(0,1fr) 300px;column-gap:24px;align-items:start}" +
    ".pb-main{min-width:0}" +
    ".pb-rail{display:flex;flex-direction:column;gap:28px;padding-top:0;align-self:stretch}.pb-rail .pbad{position:relative}.pb-rail .pbad-lbl{position:absolute;top:-17px;left:0;right:0;margin:0}" +
    ".pb-rail .pb-d{position:sticky;top:84px}" +
        "}" +
    /* layout: tablet */
    "@media(min-width:768px) and (max-width:1099.98px){" +
    ".pb-inl{display:flex;flex-direction:column;align-items:center;gap:18px;margin:6px 0 22px}" +
    ".pb-inl .pbad{width:100%!important;max-width:none;height:auto!important}.pb-inl .pbad img{width:100%;height:auto;max-height:110px;object-fit:contain;display:block}" +
    /* thin strips, not tall boxes */
    ".pb-inl .pbq-rot,.pb-inl .pbq,.pb-inl .pbad-ph{aspect-ratio:auto!important;height:84px!important;min-height:0!important;max-height:84px!important;width:100%;padding-block:0!important;display:flex;align-items:center;flex-direction:row;justify-content:space-between;gap:14px;overflow:hidden}" +
    ".pb-inl .pbq-rot{display:block}.pb-inl .pbq{padding-inline:18px}.pb-inl .pbq-t{margin:0;font-size:16px}.pb-inl .pbad-ph small{margin:0}" +
        "}" +
    /* catfish: 320x50 on phones, 728x90 on tablet and desktop */
    ".pb-cf{display:block;position:fixed;left:0;right:0;bottom:0;z-index:9000;background:rgba(2,6,23,.97);border-top:1px solid #1E293B;padding:5px 0 calc(5px + env(safe-area-inset-bottom,0px));text-align:center}" +
    ".pb-cf[hidden]{display:none}" +
    "body.pb-cfon .tgbar{bottom:var(--cf-h,0px)!important}" +
    "body.pb-cfon .chatus{bottom:calc(var(--cf-h,0px) + var(--pb-tgh,0px) + 14px)!important}" +
    "body.pb-cfon .themebtn.float{bottom:calc(var(--cf-h,0px) + 16px)!important}" +
    "body.pb-cfon .chatus,body.pb-cfon .tgbar,body.pb-cfon .themebtn.float{transition:none!important}" +
    "body.pb-cfon{padding-bottom:var(--cf-h,60px)}" +
    ".pb-cfi{position:relative;display:inline-block;max-width:100%}" +
    ".pb-cf .pbad{position:relative;margin:0}.pb-cf .pbad-lbl{display:none}" +
    ".pb-cf .cf-w{display:none}.pb-cf .cf-m{display:block;width:min(320px,calc(100vw - 8px))}" +
    ".pb-cf .cf-m .pbad-ph{aspect-ratio:320/50;padding:2px;font-size:13px;flex-direction:row;gap:8px}" +
    ".pb-cf .pb-x{position:absolute;right:2px;top:-31px;width:26px;height:26px;border-radius:50%;border:1px solid #475569;background:#0F172A;color:#fff;font:400 18px/1 var(--body,sans-serif);cursor:pointer;padding:0;z-index:2}" +
    "html[data-theme=\"light\"] .pb-cf{background:rgba(243,245,249,.98);border-color:#CBD5E1}" +
    "html[data-theme=\"light\"] .pb-cf .pb-x{background:#fff;color:#0f172a;border-color:#94a3b8}" +
    "@media(min-width:768px){" +
    ".pb-cf{padding:6px 0 calc(6px + env(safe-area-inset-bottom,0px))}" +
    ".pb-cf .cf-m{display:none}.pb-cf .cf-w{display:block;width:min(728px,calc(100vw - 56px))}" +
    ".pb-cf .cf-w .pbad-ph{aspect-ratio:728/90;padding:4px;font-size:clamp(11px,2.2vw,18px);flex-direction:row;gap:12px}" +
    ".pb-cf .pb-x{right:-34px;top:50%;transform:translateY(-50%);width:28px;height:28px}" +
    "}";
  /* catfish promo = the Telegram bar layout copied from the reference phone screenshot, in our brand colours.
     Everything is sized from one unit u (1u = 1/411 of the screen width, kept between 0.74px and 1.3px) so the proportions are identical on every phone and in split screen:
     card 57u high with 8u side margin | title 10.4u bold | subtitle 8.6u | button 114u x 40u | divider + x cell 37u on the right. */
  css.textContent += ".pb-cf.pb-cfh{--u:clamp(.74px,calc(100vw / 411),1.3px);background:transparent;border-top:0;padding:0 calc(8*var(--u)) calc(4*var(--u) + env(safe-area-inset-bottom,0px));pointer-events:none}" +
    ".pb-cf.pb-cfh .pb-cfi{pointer-events:auto;display:block;width:100%;max-width:calc(420*var(--u));margin:0 auto}" +
    ".pb-cf.pb-cfh .cf-w{display:none!important}.pb-cf.pb-cfh .cf-m{display:block!important;width:100%!important}" +
    ".pb-cf.pb-cfh .pbad,.pb-cf.pb-cfh .pbad-ph{margin:0;padding:0;border:0;background:none}" +
    "div.pbq.pbq-cfb{display:flex;align-items:center;gap:calc(8*var(--u));box-sizing:border-box;width:100%;height:calc(57*var(--u));padding:0 calc(37*var(--u)) 0 calc(12*var(--u));border-radius:calc(11*var(--u));border:1px solid #8B5CC4;background:linear-gradient(135deg,#3B1A66 0,#552583 100%);box-shadow:0 4px 16px rgba(30,10,60,.4);overflow:hidden}" +
    "div.pbq.pbq-cfb:before{display:none}" +
    ".pbq-cfb .pbq-tx{flex:1 1 0;min-width:0}" +
    ".pbq-cfb .pbq-t{font:800 calc(11.2*var(--u))/1.25 var(--body,sans-serif);color:#fff;white-space:nowrap;overflow:visible;margin:0}" +
    ".pbq-cfb .pbq-s{font:500 calc(9.2*var(--u))/1.3 var(--body,sans-serif);color:#C9D2EA;margin:calc(3*var(--u)) 0 0;white-space:nowrap;overflow:visible}" +
    "div.pbq.pbq-cfb a.pbq-b{flex:none;gap:calc(5*var(--u));width:calc(114*var(--u));height:calc(40*var(--u));padding:0;box-sizing:border-box;border-radius:calc(9*var(--u));background:#2563EB;color:#fff;font:800 calc(10.2*var(--u))/1 var(--body,sans-serif);box-shadow:none}" +
    "div.pbq.pbq-cfb a.pbq-b:hover{background:#3b82f6}div.pbq.pbq-cfb a.pbq-b svg{width:calc(12*var(--u));height:calc(12*var(--u))}" +
    ".pb-cf.pb-cfh .pb-x,html .pb-cf.pb-cfh .pb-x,html[data-theme=\"light\"] .pb-cf.pb-cfh .pb-x{position:absolute;right:0;top:0;bottom:0;transform:none;width:calc(37*var(--u));height:100%;border:0;border-radius:0 calc(11*var(--u)) calc(11*var(--u)) 0;background:transparent;color:#E6EBF8;font:300 calc(20*var(--u))/1 var(--body,sans-serif);padding:0}" +
    ".pb-cf.pb-cfh .pb-x:before{content:\"\";position:absolute;left:0;top:14%;bottom:14%;width:1px;background:rgba(255,255,255,.22)}" +
    "html[data-theme=\"light\"] .pb-cf.pb-cfh{background:transparent}";
  doc.head.appendChild(css);

  /* ---------- slot builder ---------- */
  /* what fills a slot while no sponsor has bought it: VIP access in the top inline slot, Join Telegram in the catfish.
     The moment you put a sponsor image in AD (above), the sponsor replaces these. */
  var SLOGAN = '<em class="e1">Enjoy</em> consistent winning, say <em class="e2">goodbye</em> to hours and hours of match analysis.';
  var PLANE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.5 3.5 2.6 10.8c-1 .4-1 1.2-.2 1.4l4.8 1.5 1.9 5.8c.2.6.5.7 1 .3l2.7-2.2 5 3.7c.9.5 1.5.2 1.8-.9L22.9 4.8c.3-1.3-.5-1.8-1.4-1.3zM9 13.6l8.8-5.6c.4-.3.8-.1.5.2l-7.3 6.6-.3 3.1L9 13.6z"/></svg>';
  var CTRL = '<div class="pbq-dots" aria-hidden="true"><i data-ri="0"></i><i data-ri="1"></i></div>';
  function house(key, extra) {
    var tg = TELEGRAM_URL, L = ' target="_blank" rel="noopener"';
    if (key === "catfish") return '<div class="pbq pbq-cfb"><div class="pbq-tx"><div class="pbq-t">Get PicksBible predictions on Telegram</div><div class="pbq-s">Booking codes &amp; picks, VIP updates &amp; results.</div></div><a class="pbq-b pbq-g" href="' + tg + '"' + L + '>' + PLANE + 'Join Telegram &rarr;</a></div>';
    if (key === "cm") return '<div class="pbq pbq-cfb"><div class="pbq-tx"><div class="pbq-t">Get PicksBible predictions on Telegram</div><div class="pbq-s">Booking codes &amp; picks, VIP updates &amp; results.</div></div><a class="pbq-b pbq-g" href="' + tg + '"' + L + '>' + PLANE + 'Join Telegram &rarr;</a></div>';
    if (/pb-late/.test(extra || "")) return "";
    if (key === "c") return '<div class="pbq-rot r-c" data-rot>' +
      '<div class="pbq pbq-v pbq-c" data-s="vip"><div class="pbq-k">PicksBible Premium</div><div class="pbq-t">' + SLOGAN + '</div><div class="pbq-s">2.00 to 5.00 packages published every day.</div><a class="pbq-b" href="premium.html">Access VIP &rarr;</a></div>' +
      '<div class="pbq pbq-t2 pbq-c" data-s="tg"><div class="pbq-k">Telegram</div><div class="pbq-t pbq-tg">Booking codes, free winning picks and results every day</div><a class="pbq-b pbq-g" href="' + tg + '"' + L + '>' + PLANE + 'Join channel</a></div>' + CTRL + '</div>';
    if (key === "m") return '<div class="pbq-rot r-m" data-rot>' +
      '<div class="pbq pbq-v pbq-w" data-s="vip"><div class="pbq-tx"><div class="pbq-t">' + SLOGAN + '</div></div><a class="pbq-b" href="premium.html">Access VIP</a></div>' +
      '<div class="pbq pbq-t2 pbq-w" data-s="tg"><div class="pbq-tx"><div class="pbq-t">Booking codes, free winning picks and results every day</div></div><a class="pbq-b pbq-g" href="' + tg + '"' + L + '>Join channel</a></div>' + CTRL + '</div>';
    return "";
  }
  /* the top promo alternates between the VIP ad and the Telegram ad (arrows and dots also work); each visit starts with the other one */
  (function () {
    var n = 0; try { n = (parseInt(localStorage.getItem("pb.rot") || "0", 10) || 0) ^ 1; localStorage.setItem("pb.rot", String(n)); } catch (_) {}
    var tm = 0;
    function paint() {
      var rs = doc.querySelectorAll("[data-rot]");
      for (var i = 0; i < rs.length; i++) {
        var sl = rs[i].querySelectorAll("div.pbq"), dt = rs[i].querySelectorAll(".pbq-dots i"), k = ((n % sl.length) + sl.length) % sl.length;
        for (var j = 0; j < sl.length; j++) sl[j].classList.toggle("on", j === k);
        for (j = 0; j < dt.length; j++) dt[j].classList.toggle("on", j === k);
      }
    }
    function start() { clearInterval(tm); tm = setInterval(function () { if (doc.hidden) return; n++; paint(); }, 6000); }
    doc.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-rd],[data-ri]") : null; if (!t) return;
      e.preventDefault();
      if (t.hasAttribute("data-rd")) n += parseInt(t.getAttribute("data-rd"), 10); else n = parseInt(t.getAttribute("data-ri"), 10);
      paint(); start();
    });
    start();
    setInterval(paint, 700); /* picks up promos added after load */
    paint();
  })();
  function slot(key, extra) {
    var cfg = AD[key], s = SIZE[key], w = s[0], h = s[1], inner, isHouse = false;
    if (cfg.img) {
      inner = '<a class="pbad-l" href="' + cfg.href + '" target="_blank" rel="sponsored noopener"><img src="' + cfg.img + '" alt="' + (cfg.alt || "Advertisement") + '" width="' + w + '" height="' + h + '" loading="lazy"></a>';
    } else if ((inner = house(key, extra))) {
      isHouse = true;
    } else {
      inner = '<div class="pbad-ph" style="aspect-ratio:' + w + "/" + h + '">Advertise Here!<small>' + w + " &times; " + h + '</small>' + (h >= 90 ? '<a href="' + BOOK + '">Book this slot</a>' : "") + "</div>";
    }
    var d = doc.createElement("div");
    d.className = "pbad " + (extra || "") + (isHouse ? " pbad-house" : "");
    d.style.width = w + "px";
    d.setAttribute("data-ad", key);
    if (!isHouse && !cfg.img) d.setAttribute("data-vacant", "1");
    d.innerHTML = '<span class="pbad-lbl">Advertisement</span>' + inner;
    return d;
  }


  /* ---------- VIP Tracker strip (replaces the in-feed banner, same thin height) ----------
     Reads the same published Gold results as the VIP Results strip (window.PB.home.vip.bronze).
     Each settled day is 1 unit staked at the listed odds: a win returns (odds - 1) units, a loss costs 1 unit.
     Return % = units won or lost divided by units staked. */
  /* Premium and WhatsApp call to action docked at the very bottom of the VIP results card */
  function vipCta(doc) {
    var cta = doc.createElement("div"); cta.className = "pb-vcta";
    cta.innerHTML = '<div class="pb-vcta-t"><span class="pb-vcta-s">Every VIP result is published above.</span></div>'
      + '<div class="pb-vcta-b"><a class="g" href="premium.html">Get Premium 2 to 6 odds</a>'
      + '<a class="wa" href="https://api.whatsapp.com/send/?phone=2349129823308&text=' + encodeURIComponent("Hi") + '" target="_blank" rel="noopener nofollow"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.2 13.9c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.2.1.8-.1 1.4z"/></svg><span>Chat with us</span></a></div>';
    return cta;
  }
  function startTracker(box) {
    var MONS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var G = "#22c55e", R = "#ef4444", N = "#94A3B8";
    var pick = "month", lastSig = "", ptsData = null, sparkMeta = null;
    var tcss = doc.createElement("style");
    tcss.textContent =
      ".pbt{margin:14px 0 22px;border-radius:var(--r,10px);overflow:hidden;border:1px solid #1E293B;background:linear-gradient(100deg,#2a1647 0,#0F172A 34%,#0F172A 100%);color:#F8FAFC;position:relative}" +
      ".pbt[hidden]{display:none}" +
      ".pb-sep{height:1px;margin:0 16px;background:linear-gradient(90deg,transparent,#f59e0b88,transparent)}" +
      ".pbt.pbt-in{margin:0;border:0;border-radius:0;background:linear-gradient(100deg,#2a164777 0,transparent 40%)}" +
      ".pbt.pbt-in:before{display:none}" +
      ".pbt.pbt-in[hidden]+*,.pb-sep[hidden]{display:none}" +
      ".pbt:before{content:\"\";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c,#22c55e)}" +
      ".pbt{container-type:inline-size;container-name:pbt}" +
      ".pbt .t-row{display:block;padding:0}" +
      ".pbt .t-top{display:flex;flex-direction:column;gap:8px;padding:12px 14px 10px 18px}" +
      ".pbt .t-id{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;min-width:0;padding:0}" +
      ".pbt .t-top .t-id h2{font-size:14px}" +
      ".pbt .t-spark{flex:none;min-width:0;height:54px;position:relative;margin:0;cursor:crosshair}" +
      ".pbt .t-stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));border-top:1px solid #1E293B}" +
      ".pbt .t-c{display:grid;gap:4px;align-content:center;min-width:0;padding:10px 10px 11px;border-left:1px solid #1E293B;grid-column:span 2}" +
      ".pbt .t-c:nth-child(1),.pbt .t-c:nth-child(2){grid-column:span 3}" +
      ".pbt .t-c:nth-child(1),.pbt .t-c:nth-child(3){border-left:0}" +
      ".pbt .t-c:nth-child(n+3){border-top:1px solid #1E293B}" +
      ".pbt .t-c i{font:600 clamp(8.5px,2.6cqi,10px) var(--body,sans-serif);letter-spacing:.07em;text-transform:uppercase;color:#94A3B8;font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".pbt .t-c b{font:700 clamp(17px,6cqi,24px)/1 var(--display,sans-serif);font-variant-numeric:tabular-nums;white-space:nowrap;min-width:0}" +
      ".pbt .t-c b small{font:600 11px var(--body,sans-serif);color:#94A3B8;margin-left:2px}" +
      ".pbt .t-c.hero{background:linear-gradient(180deg,transparent,color-mix(in srgb,var(--c) 12%,transparent));border-left-color:transparent}" +
      ".pbt .t-c.hero b{font-size:clamp(19px,7cqi,28px);color:var(--c)}" +
      ".pbt .t-info{position:absolute;right:8px;top:8px;font:600 11px var(--body,sans-serif);color:#64748b;cursor:help;border:1px solid #334155;border-radius:50%;width:16px;height:16px;display:flex;align-items:center;justify-content:center;z-index:2}" +
      "@container pbt (min-width:560px){.pbt .t-top{flex-direction:row;align-items:center;gap:18px;padding:12px 34px 12px 18px}.pbt .t-id{flex:0 1 auto}.pbt .t-spark{flex:1 1 90px;height:60px}.pbt .t-stats{grid-template-columns:1.45fr 1.2fr 1fr 1fr 1fr}.pbt .t-c,.pbt .t-c:nth-child(1),.pbt .t-c:nth-child(2){grid-column:auto;border-top:0;padding:12px 14px 13px;border-left:1px solid #1E293B}.pbt .t-c:nth-child(1){border-left:0}.pbt .t-c i{font-size:clamp(9px,1.45cqi,10.5px);letter-spacing:.09em}.pbt .t-c b{font-size:clamp(18px,3.2cqi,25px)}.pbt .t-c.hero b{font-size:clamp(20px,3.8cqi,30px)}}" +
      "@container pbt (max-width:400px){.pbt .t-top{padding:11px 12px 9px 16px}.pbt .t-top .t-id h2{font-size:13px}.pbt .t-tabs button{padding:5px 9px;font-size:11px}.pbt .t-info{display:none}}" +
      ".pbt .t-id h2{margin:0;font:700 15px/1 var(--display,sans-serif);letter-spacing:.06em;text-transform:uppercase;color:#fff;display:flex;align-items:center;gap:7px;white-space:nowrap}" +
      ".pbt .t-id h2 em{font:800 10px var(--body,sans-serif);font-style:normal;letter-spacing:.08em;color:#1a0f05;background:linear-gradient(135deg,#ffe08a,#e3a13a);border-radius:999px;padding:3px 9px;box-shadow:0 0 10px #f59e0b44}" +
      ".pbt .t-id h2 b{font:inherit;background:linear-gradient(180deg,#ffe08a,#f9a01b 55%,#c98a00);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}" +
      ".pbt .t-tabs{display:inline-flex;background:#0b1326;border:1px solid #243049;border-radius:999px;padding:2px}" +
      ".pbt .t-tabs button{appearance:none;border:0;background:transparent;color:#94A3B8;font:700 11.5px var(--body,sans-serif);padding:5px 11px;border-radius:999px;cursor:pointer;letter-spacing:.02em;white-space:nowrap}" +
      ".pbt .t-tabs button[aria-pressed=\"true\"]{background:var(--c);color:#04130a}" +
      ".pbt .t-spark svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}" +
      ".pbt .t-ln{stroke-dasharray:1;stroke-dashoffset:1;animation:pbtd 1s ease-out forwards}@keyframes pbtd{to{stroke-dashoffset:0}}" +
      ".pbt .t-dot{position:absolute;width:9px;height:9px;border-radius:50%;transform:translate(-50%,-50%);background:var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 30%,transparent),0 0 12px var(--c)}" +
      ".pbt .t-tip{position:absolute;pointer-events:none;transform:translate(-50%,-100%);background:#020617;border:1px solid var(--c);border-radius:8px;padding:5px 9px;font:600 11px/1.35 var(--body,sans-serif);color:#F8FAFC;white-space:nowrap;z-index:3;opacity:0;transition:opacity .12s}.pbt .t-tip b{font-weight:700;color:var(--c)}.pbt .t-spark:hover .t-tip,.pbt .t-spark.on .t-tip{opacity:1}.pbt .t-hv{position:absolute;width:9px;height:9px;border-radius:50%;transform:translate(-50%,-50%);background:#fff;border:2px solid var(--c);pointer-events:none;opacity:0}.pbt .t-spark:hover .t-hv,.pbt .t-spark.on .t-hv{opacity:1}.pbt .t-empty{font:500 12px var(--body,sans-serif);color:#94A3B8;display:flex;align-items:center;height:100%}" +
      "@media(prefers-reduced-motion:reduce){.pbt *{animation:none!important}.pbt .t-ln{stroke-dashoffset:0}}";
    doc.head.appendChild(tcss);

    function watToday() { return new Date(Date.now() + 3600000).toISOString().slice(0, 10); }
    function addDays(ymd, n) { var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
    function fx(n) { return Number(n).toFixed(2); }
    function sgn(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + fx(Math.abs(n)); }
    function col(n) { return n > 0 ? G : n < 0 ? R : N; }
    function pct(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(1) + "%"; }

    function days() {
      var V = (window.PB && window.PB.home && window.PB.home.vip && window.PB.home.vip.bronze) || {}, out = [];
      Object.keys(V).sort().forEach(function (y) {
        var x = V[y], o = parseFloat(x && x.odds);
        if (x && (x.st === "won" || x.st === "lost") && o > 1) out.push({ y: y, won: x.st === "won", odds: o, u: x.st === "won" ? o - 1 : -1 });
      });
      return out;
    }
    function summarize(list) {
      var w = 0, l = 0, u = 0;
      list.forEach(function (d) { if (d.won) w++; else l++; u += d.u; });
      var n = w + l;
      return { n: n, w: w, l: l, u: u, rate: n ? w / n * 100 : 0, roi: n ? u / n * 100 : 0 };
    }

    function render() {
      var all = days(), today = watToday();
      if (!all.length) { box.hidden = true; if (box.pbSep) box.pbSep.hidden = true; return; }
      if (box.pbSep) box.pbSep.hidden = false;
      var t = today.split("-"), mStart = t[0] + "-" + t[1] + "-01";
      var dow = (new Date(today + "T12:00:00Z").getUTCDay() + 6) % 7, wStart = addDays(today, -dow), r30 = addDays(today, -29);
      var P = {
        week: { n: "Week", full: "this week (Monday to today)", list: all.filter(function (d) { return d.y >= wStart; }) },
        month: { n: "Month", full: MONS[+t[1] - 1] + " " + t[0], list: all.filter(function (d) { return d.y >= mStart; }) },
        d30: { n: "30 days", full: "the last 30 days", list: all.filter(function (d) { return d.y >= r30; }) }
      };
      var cur = P[pick], S = summarize(cur.list), c = S.n ? col(S.u) : N;
      try { var cs = box.ownerDocument.querySelector(".pb-vcta-s"); if (cs) { var MS = summarize(P.month.list); cs.textContent = MS.n ? MS.w + " of " + MS.n + " VIP slips won this month. Every result is published above." : "Every VIP result is published above."; } } catch (_) {}
      box.style.setProperty("--c", c);

      var tabs = ["week", "month", "d30"].map(function (k) { return '<button type="button" data-k="' + k + '" aria-pressed="' + (k === pick) + '">' + P[k].n + "</button>"; }).join("");

      var spark;
      if (cur.list.length) {
        var cum = [0], run = 0; cur.list.forEach(function (d) { run += d.u; cum.push(run); }); ptsData = { list: cur.list, cum: cum };
        var mn = Math.min.apply(null, cum.concat(0)), mx = Math.max.apply(null, cum.concat(0)); if (mx === mn) { mx += 1; mn -= 1; }
        var pad = (mx - mn) * 0.15; mn -= pad; mx += pad;
        var W = 200, H = 56, X = function (i) { return i / (cum.length - 1) * W; }, Y = function (v) { return H - (v - mn) / (mx - mn) * H; };
        var line = "M" + cum.map(function (v, i) { return X(i).toFixed(1) + "," + Y(v).toFixed(1); }).join(" L"), area = line + " L" + W + "," + H + " L0," + H + " Z";
        spark = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="Units won or lost, ' + cur.full + '"><defs><linearGradient id="pbtG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".4"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient></defs>' +
          '<line x1="0" x2="' + W + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" stroke="#334155" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>' +
          '<path d="' + area + '" fill="url(#pbtG)"/><path class="t-ln" pathLength="1" d="' + line + '" fill="none" stroke="' + c + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>' +
          '<span class="t-dot" style="left:100%;top:' + (Y(cum[cum.length - 1]) / H * 100).toFixed(1) + '%"></span><span class="t-hv"></span><span class="t-tip"></span>';
        sparkMeta = { mn: mn, mx: mx };
      } else spark = '<div class="t-empty">No settled bets yet</div>';

      var st = 0, sw = null; for (var i = all.length - 1; i >= 0; i--) { if (sw === null) sw = all[i].won; if (all[i].won === sw) st++; else break; }
      var streak = st > 1 ? (sw ? " 🔥" + st : "") : "";
      var arrow = S.n ? (S.u > 0 ? "▲ " : S.u < 0 ? "▼ " : "") : "";

      box.innerHTML = '<span class="t-info" title="1 unit is staked on each daily Gold package at the listed odds. A win returns the odds minus 1 in units, a loss costs 1 unit. Return % is units won or lost divided by units staked. Past results do not guarantee future results. 18+ only.">i</span>' +
        '<div class="t-row"><div class="t-top"><div class="t-id"><h2>📈 <span><b>VIP</b> Tracker</span> <em>GOLD</em></h2><div class="t-tabs" role="group" aria-label="Period">' + tabs + "</div></div>" +
        '<div class="t-spark">' + spark + "</div></div><div class=\"t-stats\">" +
        '<div class="t-c hero"><i>Return</i><b>' + (S.n ? arrow + pct(S.roi) : "—") + "</b></div>" +
        '<div class="t-c"><i>Profit / loss</i><b style="color:' + c + '">' + (S.n ? sgn(S.u) : "—") + "<small>u</small></b></div>" +
        '<div class="t-c"><i>Settled bets</i><b>' + S.n + "</b></div>" +
        '<div class="t-c"><i>Won / Lost</i><b><span style="color:' + G + '">' + S.w + '</span><small>/</small><span style="color:' + (S.l ? R : N) + '">' + S.l + "</span></b></div>" +
        '<div class="t-c"><i>Win rate</i><b>' + (S.n ? Math.round(S.rate) + "%" : "—") + '<small>' + streak + "</small></b></div></div></div>";
      box.hidden = false;
    }

    function hover(e) {
      var sp = e.target.closest && e.target.closest(".t-spark"); if (!sp || !ptsData || !sparkMeta) return;
      var r = sp.getBoundingClientRect(), x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left, n = ptsData.cum.length;
      var i = Math.max(0, Math.min(n - 1, Math.round(x / r.width * (n - 1))));
      var v = ptsData.cum[i], top = (1 - (v - sparkMeta.mn) / (sparkMeta.mx - sparkMeta.mn)) * 100, left = i / (n - 1) * 100;
      var hv = sp.querySelector(".t-hv"), tip = sp.querySelector(".t-tip"); if (!hv || !tip) return;
      hv.style.left = left + "%"; hv.style.top = top + "%";
      var d = i ? ptsData.list[i - 1] : null, dt = d ? new Date(d.y + "T12:00:00Z").toUTCString().slice(5, 11) : "Start";
      tip.innerHTML = d ? dt + " · " + (d.won ? "Won" : "Lost") + " @ " + d.odds.toFixed(2) + "<br><b>" + sgn(v) + "u</b> running" : "Start · <b>0.00u</b>";
      tip.style.left = Math.max(60, Math.min(r.width - 60, left / 100 * r.width)) + "px"; tip.style.top = (top / 100 * r.height - 10) + "px";
    }
    box.addEventListener("mousemove", hover);
    box.addEventListener("touchmove", hover, { passive: true });
    box.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".t-tabs button"); if (!b) return;
      pick = b.getAttribute("data-k"); lastSig = ""; render();
    });
    function tick() {
      var V = (window.PB && window.PB.home && window.PB.home.vip && window.PB.home.vip.bronze) || {};
      var sig = Object.keys(V).map(function (k) { return k + (V[k] && V[k].st) + (V[k] && V[k].odds); }).join("|") + watToday() + pick;
      if (sig !== lastSig) { lastSig = sig; try { render(); } catch (err) { box.hidden = true; } }
    }
    tick(); setInterval(tick, 4000);
  }

  /* ---------- home page date strip: full width, last 7 days, plus the date picker and VIP button ---------- */
  function dateStrip() {
    var strip = doc.querySelector(".hero .hdates"); if (!strip || strip.getAttribute("data-d7")) return;
    var cal = strip.querySelector("[data-hcal]"), todayBtn = strip.querySelector('[data-hday="today"]');
    if (!cal || !todayBtn) return;
    strip.setAttribute("data-d7", "1");
    var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], SHM = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var t0 = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
    var anchor = cal.closest(".hcal") || cal, chips = [];
    for (var n = 6; n >= -1; n--) {
      (function (n) {
        var d = new Date(t0 + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n);
        var y = d.toISOString().slice(0, 10), b = doc.createElement("button");
        b.type = "button"; b.className = "pb-d7"; b.setAttribute("data-d7", y); b.setAttribute("aria-pressed", "false");
        b.innerHTML = "<small>" + (n === 0 ? "Today" : n === -1 ? "Tomorrow" : DOW[d.getUTCDay()]) + "</small><b>" + d.getUTCDate() + " " + SHM[d.getUTCMonth()] + "</b>";
        b.title = DOW[d.getUTCDay()] + " " + d.getUTCDate() + " " + SHM[d.getUTCMonth()];
        b.addEventListener("click", function () {
          if (n === 0) { todayBtn.click(); return; }
          if (n === -1) { var tb = strip.querySelector('[data-hday="tomorrow"]'); if (tb) { tb.click(); return; } }
          cal.value = y; cal.dispatchEvent(new Event("change", { bubbles: true }));
        });
        strip.insertBefore(b, anchor); chips.push(b);
      })(n);
    }
    function paint(ymd) { chips.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-d7") === ymd)); }); }
    doc.addEventListener("pb:day", function (e) { paint(e.detail); });
    paint(window.__pbDay || t0);
  }

  
  /* line the top of the first ad box up with the top of the first content block */
  function alignRail() {
    var c = doc.querySelector(".pb-cols"); if (!c) return;
    var l = c.querySelector(".pb-main"), r = c.querySelector(".pb-rail"); if (!l || !r) return;
    var f = l.firstElementChild; if (!f) return;
    var off = Math.round(f.getBoundingClientRect().top - c.getBoundingClientRect().top);
    var v = Math.max(0, off) + "px"; if (r.style.paddingTop !== v) r.style.paddingTop = v;
    /* when the content is too short for the tall 300x600, leave only the 300x250 so no empty gap opens up under the content */
    var c1 = r.querySelector(".pb-c"), dd = r.querySelector(".pb-d");
    if (c1 && dd) { var need = c1.offsetHeight + 28 + (dd.getAttribute("data-pa") ? 310 : SIZE.d[1]) + 20, showD = l.offsetHeight >= need - 40; var dv = showD ? "" : "none"; if (dd.style.display !== dv) dd.style.display = dv; }

  }
  var aq = 0;
  function queueAlign() { if (aq) return; aq = requestAnimationFrame(function () { aq = 0; alignRail(); }); }
  window.addEventListener("load", queueAlign); window.addEventListener("resize", queueAlign);
  window.addEventListener("orientationchange", queueAlign);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", queueAlign);
  doc.addEventListener("pb:day", function () { setTimeout(queueAlign, 50); setTimeout(queueAlign, 600); });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(queueAlign);
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(queueAlign);
    var wire = function () { var c = doc.querySelector(".pb-cols"); if (!c) return; ro.observe(c); var m = c.querySelector(".pb-main"); if (m) { ro.observe(m); if (m.firstElementChild) ro.observe(m.firstElementChild); } };
    setTimeout(wire, 100); setTimeout(wire, 1500);
  }
  setInterval(alignRail, 1000); /* safety net: cheap, only writes when the value changed */
  setTimeout(alignRail, 100);
/* ---------- page structure ---------- */
  var built = false;
  function build() {
    if (built) return; built = true;
    var cols = doc.createElement("div"); cols.className = "pb-cols";
    var left = doc.createElement("div"); left.className = "pb-main";
    var rail = doc.createElement("aside"); rail.className = "pb-rail"; rail.setAttribute("aria-label", "Advertising");
    var inl = doc.createElement("div"); inl.className = "pb-inl"; inl.appendChild(slot("c")); inl.appendChild(slot("f"));
    /* tablet / desktop view on a phone: ad 1 sits above the table (home: above Bets of the Day, other pages: under the VIP banner), ad 2 under the table */
    var inl1 = doc.createElement("div"); inl1.className = "pb-inl pb-inl1"; inl1.appendChild(slot("m"));
    var inl2 = doc.createElement("div"); inl2.className = "pb-inl pb-inl2"; inl2.appendChild(slot("f"));
    function mount(anchor) { anchor.parentNode.insertBefore(cols, anchor); cols.appendChild(left); cols.appendChild(rail); }

    if (kind === "home") {
      var first = main.querySelector("[data-experttip]"), botd = main.querySelector("[data-botd]"), sure = main.querySelector("[data-sure]");
      if (!(first && botd && sure)) return;
      /* removed on desktop and tablet: the 728x90 in-feed banner and the two "Advertise Here" boxes under the predictions */
      var secs = main.querySelectorAll("section.sec");
      for (var i = 0; i < secs.length; i++) if (secs[i].querySelector(".adwide")) { secs[i].parentNode.removeChild(secs[i]); break; }
      var tail = main.parentNode.querySelectorAll(".ads");
      for (var j = 0; j < tail.length; j++) { var as = tail[j].closest("section"); if (as && as.parentNode) as.parentNode.removeChild(as); }
      var vipbox = main.querySelector("[data-vipbox]");
      mount(vipbox || first);
      /* Banker bet and Bets of the day side by side, the VIP tick boxes and tracker underneath */
      var pair = doc.createElement("div"); pair.className = "pb-pair";
      left.appendChild(pair); pair.appendChild(first); pair.appendChild(botd);
      if (vipbox) left.appendChild(vipbox);
      var trk = doc.createElement("section"); trk.className = "sec pbt"; trk.setAttribute("aria-label", "VIP tracker"); trk.hidden = true;
      /* one card: the tracker is docked inside the VIP results card, under a thin gold divider */
      var vcard = vipbox && vipbox.querySelector(".vipbox");
      if (vcard) { var sp = doc.createElement("div"); sp.className = "pb-sep"; trk.pbSep = sp; vcard.appendChild(sp); vcard.appendChild(trk); trk.className += " pbt-in"; }
      else left.appendChild(trk);
      if (vcard) vcard.appendChild(vipCta(doc));
      startTracker(trk);
      pair.insertBefore(inl1, botd); left.appendChild(sure); left.appendChild(inl2);
      /* on a wide screen the banker half shows ONE sport at a time: the visitor's own pick (saved sport), football by default */
      function single() {
        if (!window.matchMedia("(min-width:1100px)").matches) return true;
        var bd = first.querySelector("[data-etbody]"); if (!bd) return false;
        if (bd.classList.contains("full")) return true;
        var sp = "football"; try { if (localStorage.getItem("pb.sport") === "basketball") sp = "basketball"; } catch (_) {}
        var btn = first.querySelector('[data-et="' + sp + '"]'); if (btn) btn.click();
        return bd.classList.contains("full");
      }
      /* Bets of the day: up to 3 bets, always inside the height the banker bet needs (the banker is never stretched).
         Rows tighten first; a row is only hidden if three cannot fit. */
      function fitPair() {
        var list = botd.querySelector("[data-botdlist]"); if (!list) return;
        var rows = list.querySelectorAll(".bdrow"), k, wide = window.matchMedia("(min-width:1100px)").matches;
        first.style.height = ""; botd.style.height = ""; botd.classList.remove("pb-tight", "pb-tighter");
        for (k = 0; k < rows.length; k++) rows[k].classList.toggle("pb-hide", wide && k >= 3);
        if (!wide) return;
        var H = first.offsetHeight; if (!H) return;
        var steps = ["pb-tight", "pb-tighter"], si = 0, n = Math.min(rows.length, 3);
        while (botd.offsetHeight > H + 1) {
          if (si < steps.length) { botd.classList.add(steps[si++]); continue; }
          if (n > 1) { rows[--n].classList.add("pb-hide"); continue; }
          break;
        }
        botd.style.height = H + "px";
      }
      var fq = 0; function qfit() { if (fq) return; fq = requestAnimationFrame(function () { fq = 0; fitPair(); }); }
      if (window.ResizeObserver) new ResizeObserver(qfit).observe(first);
      var bl = botd.querySelector("[data-botdlist]"); if (bl && window.MutationObserver) new MutationObserver(qfit).observe(bl, { childList: true });
      window.addEventListener("resize", qfit); window.addEventListener("load", qfit); setInterval(qfit, 1500); qfit();
      var tries = 0, iv = setInterval(function () { tries++; if (single() || tries > 80) clearInterval(iv); }, 250);
      window.addEventListener("resize", function () { setTimeout(single, 80); });
      var props = main.querySelector("[data-props-wrap]"); if (props) left.appendChild(props);
    } else if (kind === "pred") {
      var big = main.querySelector("[data-bigtable]"); if (!big) return;
      mount(big);
      cols.parentNode.insertBefore(inl1, cols);
      left.appendChild(big); left.appendChild(inl2);
      var pw = main.querySelector("[data-props-wrap]"); if (pw) left.appendChild(pw);
    } else if (kind === "cat") {
      var cat = main.querySelector("[data-cat]"); if (!cat) return;
      /* Best NBA Player Props page: the player props take the place of the (empty) table inside the card, so there is no gap beside the ads */
      var pprops = main.querySelector("[data-props-wrap]"), ptbl = cat.querySelector("[data-slot=table]");
      if (pprops && ptbl && cat.getAttribute("data-cat") === "basketball:props") { ptbl.parentNode.insertBefore(pprops, ptbl); ptbl.hidden = true; pprops.classList.add("pb-props-in"); }
      var after = []; for (var nx = cat.nextElementSibling; nx; nx = nx.nextElementSibling) after.push(nx);
      mount(cat);
      cols.parentNode.insertBefore(inl1, cols);
      left.appendChild(cat); left.appendChild(inl2);
      after.forEach(function (e) { if (e !== pprops) left.appendChild(e); }); /* the table that follows (player props etc.) belongs next to the ads, not under them */
    } else if (kind === "hub") {
      var kids = Array.prototype.slice.call(main.children);
      var h2 = main.querySelector("h2");
      main.appendChild(cols); cols.appendChild(left); cols.appendChild(rail);
      var hs2 = hubSpots();
      kids.forEach(function (k) {
        if (k === hs2.before) left.appendChild(inl1);
        if (!hs2.after && k === hs2.beforeH2) left.appendChild(inl2);
        left.appendChild(k);
        if (hs2.after && k === hs2.after) left.appendChild(inl2);
      });
      if (!inl1.parentNode) left.appendChild(inl1);
      if (!inl2.parentNode) left.appendChild(inl2);
    }
    rail.appendChild(slot("c", "pb-c"));
    var dwrap = doc.createElement("div"); dwrap.className = "pb-d"; dwrap.appendChild(slot("d"));
    rail.appendChild(dwrap);
  }
  /* ---------- phones (under 768px), home page: gold league + date card, banker bet, 320x100 ad, bets of the day,
     VIP promo card with tick boxes and tracker, sure predictions, one 300x250 ad ---------- */
  /* ---------- top card on every screen size: "Sure predictions platform" with a league picker (search + top leagues first) and a date button.
     The old headline and intro text stay in the page code and in what search engines read; they are only hidden from view. ---------- */
  var hbuilt = false;
  function buildHero() {
    if (hbuilt || kind !== "home") return;
    var hero = doc.querySelector(".hero[data-home]"), hw = hero && hero.querySelector(".wrap");
    var sure = main.querySelector("[data-sure]");
    if (!(hero && hw && sure)) return;
    hbuilt = true; body.classList.add("pbh");
    var hcss = doc.createElement("style"); hcss.id = "pbhCss";
    hcss.textContent =
      "body.pbh .hero .wrap>h1,body.pbh .hero .wrap>p{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}" +
      "body.pbh .hero{padding-top:14px!important;padding-bottom:12px!important}" +
      ".pbp-hero{position:relative;background:#f5b400;border:2px solid #1a1200;border-radius:14px;padding:14px;box-shadow:0 6px 16px rgba(26,18,0,.28);color:#1a1200}" +
      ".pbp-hero small{display:block;font:700 11px var(--body,sans-serif);letter-spacing:.14em;text-transform:uppercase;color:#3a1766;margin-bottom:3px}" +
      ".pbp-hero h2{margin:0 0 12px;font:700 25px/1.1 var(--display,sans-serif);color:#1a1200;letter-spacing:.01em}" +
      ".pbp-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;position:relative}" +
      ".pbp-lg{position:relative;min-width:0}" +
      ".pbp-lgb{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;border:0;border-radius:10px;padding:0 13px;background:#1a1200;color:#fff;font:700 15px var(--body,sans-serif);cursor:pointer;text-align:left}" +
      ".pbp-lgb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}" +
      ".pbp-lgb svg,.pbp-date svg{flex:none;color:#f5b400}" +
      ".pbp-lgp{position:absolute;z-index:60;top:calc(100% + 6px);left:0;width:calc(200% + 10px);max-width:calc(100vw - 28px);background:#fff;color:#0f172a;border:2px solid #1a1200;border-radius:12px;box-shadow:0 14px 34px rgba(0,0,0,.4);overflow:hidden}" +
      ".pbp-lgp[hidden]{display:none}" +
      ".pbp-srch{display:flex;align-items:center;gap:8px;margin:10px;padding:0 14px;min-height:44px;border:2px solid #1a1200;border-radius:999px;background:#f1f5f9}" +
      ".pbp-srch svg{flex:none;color:#1a1200}" +
      ".pbp-srch input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:600 15px var(--body,sans-serif);color:#0f172a;padding:10px 0}" +
      ".pbp-lgl{max-height:min(52vh,420px);overflow-y:auto;padding:0 6px 8px;-webkit-overflow-scrolling:touch}" +
      ".pbp-lgl h3{margin:10px 8px 4px;font:800 11px var(--body,sans-serif);letter-spacing:.12em;text-transform:uppercase;color:#552583}" +
      ".pbp-lgl button{width:100%;display:flex;align-items:center;gap:9px;border:0;background:transparent;color:#0f172a;text-align:left;padding:10px 8px;border-radius:8px;font:600 14.5px var(--body,sans-serif);cursor:pointer}" +
      ".pbp-lgl button:hover,.pbp-lgl button[aria-selected=\"true\"]{background:#fff4cc}" +
      ".pbp-lgl button em{margin-left:auto;font:700 11px var(--body,sans-serif);font-style:normal;background:#1a1200;color:#f5b400;border-radius:999px;padding:2px 8px}" +
      ".pbp-lgl .fl{flex:none;width:22px;text-align:center}" +
      ".pbp-lgl p{margin:14px 10px;color:#475569;font:600 14px var(--body,sans-serif)}" +
      "html[data-theme=\"dark\"] .pbp-lgp{background:#0f172a;color:#f8fafc}html[data-theme=\"dark\"] .pbp-lgl button{color:#f8fafc}html[data-theme=\"dark\"] .pbp-srch{background:#1e293b}html[data-theme=\"dark\"] .pbp-srch input{color:#f8fafc}html[data-theme=\"dark\"] .pbp-lgl h3{color:#ffd24a}html[data-theme=\"dark\"] .pbp-lgl button:hover,html[data-theme=\"dark\"] .pbp-lgl button[aria-selected=\"true\"]{background:#33270a}" +
      ".pbp-date{position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;padding:0 13px;border-radius:10px;background:#1a1200;color:#fff;font:700 15px var(--body,sans-serif);overflow:hidden}" +
      ".pbp-date input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}" +
      ".pbp-date input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;cursor:pointer}" +
      ".pbp-chips{display:flex;gap:8px;margin-top:10px}" +
      ".pbp-chips button{flex:1;appearance:none;-webkit-appearance:none;border:2px solid #1a1200;background:transparent;color:#1a1200;border-radius:999px;padding:8px 0;font:700 13px var(--body,sans-serif);cursor:pointer}" +
      ".pbp-chips button[aria-pressed=\"true\"]{background:#1a1200;color:#f5b400}" +
      ".pbp-none{margin:0 0 14px;padding:16px;border-radius:10px;background:#fff4cc;color:#1a1200;font:700 14.5px var(--body,sans-serif);text-align:center}.pbp-none[hidden]{display:none}" +
      "@media(min-width:768px){" +
      ".pbp-hero{display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding:12px 16px}" +
      ".pbp-hero .pbp-t{flex:1 1 220px}.pbp-hero h2{margin:0;font-size:26px}" +
      ".pbp-row{display:flex;gap:10px}.pbp-row>*{width:250px}.pbp-lgp{width:420px}" +
      ".pbp-chips{margin:0}.pbp-chips button{flex:none;padding:8px 16px}" +
      "}";
    doc.head.appendChild(hcss);
    /* the gold "Sure predictions platform" card is switched off: the page keeps its own Yesterday / Today / Tomorrow / calendar / VIP buttons */
    return;

    var strip = hw.querySelector(".hdates"), cal = hero.querySelector("[data-hcal]");
    var card = doc.createElement("div"); card.className = "pbp-hero";
    card.innerHTML = '<div class="pbp-t"><small>PicksBible</small><h2>Sure predictions platform</h2></div>' +
      '<div class="pbp-row"><div class="pbp-lg"><button type="button" class="pbp-lgb" aria-haspopup="listbox" aria-expanded="false"><span data-lgl>Select league</span><svg viewBox="0 0 14 9" width="14" height="9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M1 1l6 6 6-6"/></svg></button>' +
      '<div class="pbp-lgp" hidden><label class="pbp-srch"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" placeholder="Search leagues" aria-label="Search leagues" autocomplete="off"></label><div class="pbp-lgl" role="listbox"></div></div></div>' +
      '<label class="pbp-date"><span data-pd></span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg><input type="date" aria-label="Pick a date" min="2024-01-01"></label></div>' +
      '<div class="pbp-chips"><button type="button" data-d="yesterday">Yesterday</button><button type="button" data-d="today">Today</button><button type="button" data-d="tomorrow">Tomorrow</button></div>';
    hw.insertBefore(card, strip || null);
    var din = card.querySelector('input[type="date"]'), pd = card.querySelector("[data-pd]");
    function wat(n) { var d = new Date(Date.now() + 3600000); d.setUTCDate(d.getUTCDate() + (n || 0)); return d.toISOString().slice(0, 10); }
    function paintDay(y) {
      var p = String(y).split("-"); pd.textContent = p.length === 3 ? p[2] + "-" + p[1] + "-" + p[0] : "";
      din.value = y;
      var map = { yesterday: wat(-1), today: wat(0), tomorrow: wat(1) };
      [].forEach.call(card.querySelectorAll(".pbp-chips button"), function (b) { b.setAttribute("aria-pressed", String(map[b.getAttribute("data-d")] === y)); });
    }
    [].forEach.call(card.querySelectorAll(".pbp-chips button"), function (b) {
      b.addEventListener("click", function () { var t = strip && strip.querySelector('[data-hday="' + b.getAttribute("data-d") + '"]'); if (t) t.click(); });
    });
    function openCal() { try { if (din.showPicker) din.showPicker(); } catch (_) {} }
    din.addEventListener("click", openCal);
    card.querySelector(".pbp-date").addEventListener("click", function (e) { if (e.target !== din) openCal(); });
    din.addEventListener("change", function () { if (!cal) return; cal.value = din.value; cal.dispatchEvent(new Event("change", { bubbles: true })); });
    doc.addEventListener("pb:day", function (e) { paintDay(e.detail); });
    paintDay(window.__pbDay || wat(0));

    /* ----- league picker: every league on the site, top leagues first, then A to Z; search pill on top.
       Picking a league opens our all-predictions page for that sport, already filtered to that league. ----- */
    var btn = card.querySelector(".pbp-lgb"), panel = card.querySelector(".pbp-lgp"), list = card.querySelector(".pbp-lgl"), q = card.querySelector(".pbp-srch input");
    function norm(t) { return String(t || "").replace(/^[^\p{L}\p{N}]+/u, "").replace(/\s+/g, " ").trim().toLowerCase(); }
    function sportNow() { return window.__pbSport === "basketball" ? "basketball" : "football"; }
    function labelOf(l) {
      var c = l.country, nm = String(l.name);
      if (!c || c === "Other") return nm;
      if (nm.toLowerCase().indexOf(String(c).toLowerCase() + ":") === 0) return nm;
      return c + ": " + nm;
    }
    /* matches published for the day the page is showing, counted per league code */
    function counts(sp) {
      var P = window.PB || {}, y = window.__pbDay || wat(0), arr = [], out = {};
      var key = y === wat(-1) ? "yesterday" : y === wat(0) ? "today" : y === wat(1) ? "tomorrow" : "";
      if (key) arr = (P[sp] && P[sp][key]) || []; else arr = (P.byDate && P.byDate[sp] && P.byDate[sp][y]) || [];
      arr.forEach(function (m) { if (m && m.lg) out[m.lg] = (out[m.lg] || 0) + 1; });
      return out;
    }
    function allLeagues() {
      var sp = sportNow(), L = (window.PB && window.PB.leagues) || {}, cnt = counts(sp), seen = {}, out = [], k;
      for (k in L) { if (L[k].sport !== sp) continue; var lb = labelOf(L[k]), n = norm(lb); if (seen[n]) { if (cnt[k] && !cnt[seen[n].code]) { seen[n].code = k; seen[n].n2 = cnt[k]; } continue; } var it = { code: k, label: lb, n: n, flag: L[k].flag || "", c: L[k].country, nm: L[k].name, n2: cnt[k] || 0 }; seen[n] = it; out.push(it); }
      return out;
    }
    function topList(all) {
      var sp = sportNow(), T = ((window.PB_LEAGUES || {}).top || {})[sp] || [], res = [], used = {};
      T.forEach(function (p) {
        var w1 = norm(p[0] + ": " + p[1]);
        var hit = all.filter(function (x) { return x.n === w1 || (norm(x.c) === norm(p[0]) && norm(x.nm) === norm(p[1])); })[0];
        if (!hit) hit = all.filter(function (x) { return norm(x.nm) === norm(p[1]); })[0];
        if (hit && !used[hit.n]) { used[hit.n] = 1; res.push(hit); }
      });
      var playing = all.filter(function (x) { return x.n2 && !used[x.n]; }).sort(function (a, b) { return b.n2 - a.n2 || a.label.localeCompare(b.label); });
      playing.forEach(function (x) { used[x.n] = 1; res.push(x); });
      return res;
    }
    function esc2(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function row(x) { return '<button type="button" role="option" data-c="' + esc2(x.code) + '"><span class="fl">' + (x.flag || "") + "</span>" + esc2(x.label) + (x.n2 ? "<em>" + x.n2 + "</em>" : "") + "</button>"; }
    function renderList() {
      var all = allLeagues().sort(function (a, b) { return a.label.localeCompare(b.label, undefined, { sensitivity: "base" }); }), term = norm(q.value), h = "";
      if (term) {
        var m = all.filter(function (x) { return x.n.indexOf(term) >= 0; }).slice(0, 120);
        h = m.length ? m.map(row).join("") : "<p>No league matches &ldquo;" + esc2(q.value.trim()) + "&rdquo;.</p>";
      } else {
        var top = topList(all), inTop = {}; top.forEach(function (x) { inTop[x.n] = 1; });
        h = '<button type="button" role="option" data-c="*"><span class="fl">&#127760;</span>All ' + sportNow() + " predictions</button>";
        h += "<h3>Top leagues</h3>" + top.map(row).join("") + "<h3>All leagues A to Z</h3>";
        var last = "";
        all.forEach(function (x) { if (inTop[x.n]) return; var ch = norm(x.label).charAt(0).toUpperCase(); if (ch !== last) { last = ch; h += "<h3>" + esc2(ch) + "</h3>"; } h += row(x); });
      }
      list.innerHTML = h;
    }
    function openP() { panel.hidden = false; btn.setAttribute("aria-expanded", "true"); q.value = ""; renderList(); list.scrollTop = 0; setTimeout(function () { try { q.focus(); } catch (_) {} }, 30); }
    function closeP() { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    btn.addEventListener("click", function (e) { e.stopPropagation(); if (panel.hidden) openP(); else closeP(); });
    q.addEventListener("input", renderList);
    panel.addEventListener("click", function (e) { e.stopPropagation(); });
    doc.addEventListener("click", function () { if (!panel.hidden) closeP(); });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { closeP(); btn.focus(); } });
    list.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button[data-c]"); if (!b) return;
      var code = b.getAttribute("data-c"), y = window.__pbDay;
      var url = "predictions.html?sp=" + sportNow() + (y && y !== wat(0) ? "&date=" + y : "") + (code && code !== "*" ? "#" + code : "");
      try { localStorage.setItem("pb.sport", sportNow()); } catch (_) {}
      closeP(); location.href = url;
    });
  }

  /* generated pages (hub kind): where the two ads go. Ad 1 sits right above the table, ad 2 right under it (and its note lines).
     With no table yet (e.g. a 2/5 odds slip that is "incoming") ad 1 sits under the intro and ad 2 before the first heading. */
  function hubSpots() {
    var wrap = null, k, kids = main.children;
    for (k = 0; k < kids.length; k++) if (kids[k].tagName === "DIV" && kids[k].querySelector("table")) { wrap = kids[k]; break; }
    if (wrap) { var tw = wrap, pv = wrap.previousElementSibling; if (pv && pv.classList.contains("sp-bar")) wrap = pv; var end = tw; while (end.nextElementSibling && (end.nextElementSibling.tagName === "P" || end.nextElementSibling.hasAttribute("data-slipcta"))) end = end.nextElementSibling;
      if (end.parentElement && end.parentElement.hasAttribute("data-slipview")) end = end.parentElement; /* the ad sits after the swappable slip view, never inside it */ return { before: wrap, after: end }; }
    var h2 = main.querySelector("h2"), p1 = main.querySelector("h1 + p");
    return { before: p1 ? p1.nextElementSibling || h2 : h2, after: null, beforeH2: h2 };
  }
  var pbuilt = false;
  function buildPhoneInner() {
    if (pbuilt) return; pbuilt = true;
    var st = doc.createElement("style"); st.textContent = "@media(max-width:767.98px){.pbp-ad{margin:12px 0 18px;text-align:center}.pbp-ad .pbad{margin:0 auto}}"; doc.head.appendChild(st);
    function mk(k, x) { var e = doc.createElement("div"); e.className = "pbp-ad"; e.setAttribute("aria-label", "Advertisement"); e.appendChild(slot(k, x)); return e; }
    var anchor = null;
    if (kind === "pred") anchor = main.querySelector("[data-bigtable]");
    else if (kind === "cat") anchor = main.querySelector("[data-cat]");
    else { var h = main.querySelector("h2"); anchor = h || main.firstElementChild; }
    if (!anchor) return;
    var a1 = mk("m"), a2 = mk("c", "pb-late");
    if (kind === "hub") {
      var hs = hubSpots();
      if (hs.after) { hs.before.parentNode.insertBefore(a1, hs.before); hs.after.parentNode.insertBefore(a2, hs.after.nextSibling); }
      else { var h2x = hs.beforeH2 || anchor; h2x.parentNode.insertBefore(a1, hs.before || h2x); h2x.parentNode.insertBefore(a2, h2x); }
    } else { anchor.parentNode.insertBefore(a1, anchor); anchor.parentNode.insertBefore(a2, anchor.nextSibling); }
  }
  function buildPhone() {
    if (pbuilt || built) return;
    if (kind === "pred" || kind === "cat" || kind === "hub") { buildPhoneInner(); return; }
    if (kind !== "home") return;
    var hero = doc.querySelector(".hero[data-home]"), hw = hero && hero.querySelector(".wrap");
    var first = main.querySelector("[data-experttip]"), botd = main.querySelector("[data-botd]"), sure = main.querySelector("[data-sure]"), vipbox = main.querySelector("[data-vipbox]");
    if (!(hero && hw && first && botd && sure)) return;
    pbuilt = true; body.classList.add("pbp");
    var pcss = doc.createElement("style"); pcss.id = "pbpCss";
    pcss.textContent = "@media(max-width:767.98px){" +
      "section.pbp-ad{margin:0 0 20px;text-align:center}.pbp-ad .pbad{margin:0 auto}" +
      ".pbp-vipx{background:#05070d;border-radius:16px;padding:18px 12px 12px;margin:0 0 22px}" +
      ".pbp-vipx h2{margin:0 0 8px;text-align:center;font:700 24px/1.15 var(--display,sans-serif);color:#fff;text-transform:uppercase;letter-spacing:.02em}" +
      ".pbp-vipx h2 b{color:#f5b400}" +
      ".pbp-vipx p{margin:0 auto 14px;max-width:30em;text-align:center;color:#e2e8f0;font:500 14.5px/1.45 var(--body,sans-serif)}" +
      ".pbp-cta{display:block;width:max-content;max-width:100%;margin:0 auto 16px;background:#e11d2e;color:#fff!important;font:800 17px var(--body,sans-serif);padding:14px 34px;border-radius:999px;text-decoration:none;box-shadow:0 0 0 3px #e11d2e33}" +
      ".pbp-vipx>section[data-vipbox]{margin:0}" +
      "}";
    doc.head.appendChild(pcss);

    /* 2. first ad (where the old in-feed box was): 320x100, under the banker bet */
    var secs = main.querySelectorAll("section.sec"), adw = null, i;
    for (i = 0; i < secs.length; i++) if (secs[i].querySelector(".adwide")) { adw = secs[i]; break; }
    var ad1 = doc.createElement("section"); ad1.className = "sec pbp-ad"; ad1.setAttribute("aria-label", "Advertisement"); ad1.appendChild(slot("m"));
    if (adw) adw.parentNode.replaceChild(ad1, adw); else first.parentNode.insertBefore(ad1, first.nextSibling);

    /* 4. VIP promo card (black surround, description, red button) holding the tick boxes and the tracker, under Bets of the day */
    var vx = doc.createElement("section"); vx.className = "pbp-vipx"; vx.setAttribute("aria-label", "VIP Gold package");
    vx.innerHTML = '<h2>Get today&rsquo;s <b>Gold VIP</b> package</h2><p>Enjoy consistent winning without doing endless research and analysis. 2.00 to 5.00 Gold packages published every day.</p><a class="pbp-cta" href="premium.html">Access Gold VIP</a>';
    sure.parentNode.insertBefore(vx, sure);
    if (vipbox) {
      vx.appendChild(vipbox);
      var vcard = vipbox.querySelector(".vipbox");
      var trk = doc.createElement("section"); trk.className = "sec pbt pbt-in"; trk.setAttribute("aria-label", "VIP tracker"); trk.hidden = true;
      if (vcard) { var sp = doc.createElement("div"); sp.className = "pb-sep"; trk.pbSep = sp; vcard.appendChild(sp); vcard.appendChild(trk); startTracker(trk); if (!doc.querySelector("[data-slipcta]")) vcard.appendChild(vipCta(doc)); /* the 2 / 5 odds pages carry the same actions under their table */ }
    }

    /* 5/6. the two "Advertise Here" boxes under the page become ONE 300x250 slot right under the Sure Predictions table */
    var tail = main.parentNode.querySelectorAll(".ads");
    for (i = 0; i < tail.length; i++) { var as = tail[i].closest("section"); if (as && as.parentNode) as.parentNode.removeChild(as); }
    var ad2 = doc.createElement("section"); ad2.className = "sec pbp-ad"; ad2.setAttribute("aria-label", "Advertisement"); ad2.appendChild(slot("c", "pb-late"));
    sure.parentNode.insertBefore(ad2, sure.nextSibling);
  }

  var mqW = window.matchMedia("(min-width:768px)");
  function route() { if (!kind) return; buildHero(); if (mqW.matches) { if (!pbuilt) build(); } else buildPhone(); }
  route();
  /* every other page that carries the regular VIP results card gets the same tracker and the Premium / WhatsApp call to action docked inside it */
  function dockVip() {
    [].forEach.call(doc.querySelectorAll(".vipbox"), function (vcard) {
      if (vcard.querySelector(".pb-vcta") || vcard.querySelector(".pbt")) return;
      var sp = doc.createElement("div"); sp.className = "pb-sep";
      var trk = doc.createElement("section"); trk.className = "sec pbt pbt-in"; trk.setAttribute("aria-label", "VIP tracker"); trk.hidden = true; trk.pbSep = sp;
      vcard.appendChild(sp); vcard.appendChild(trk); startTracker(trk); if (!doc.querySelector("[data-slipcta]")) vcard.appendChild(vipCta(doc)); /* the 2 / 5 odds pages carry the same actions under their table */
    });
    try { queueAlign(); } catch (_) {}
  }
  dockVip();
  if (mqW.addEventListener) mqW.addEventListener("change", route); else mqW.addListener(route);


  /* ---------- the Stake banner: fills the ONE vacant ad space (right-hand slot on desktop and tablet, under the table on phones).
     The link is OUR Stake tracking link from the Partners tab in admin (a partner named "Stake"). The banner is built from text
     and colours (no image), so the words below can be changed here. ---------- */
  /* Stake promotions: football views show the JAQKpot poker promo, basketball views show the NBA Halftime Refund. The words and pictures are Stake's own
     (pictures in img/ad-stake-*.jpg and img/ad-stake-logo.png: replace a file to change it). Check both promos are still running before you keep them here. */
  var SK = {
    football: { img: "img/ad-stake-football.jpg", alt: "Stake JAQKpot poker", h1: "Win up to $1,000,000", h2: "Spin to win! JAQKpot! is a brand-new format on Stake Poker.", cta: "How do I start?", ends: "12/31/2027" },
    basketball: { img: "img/ad-stake-basketball.jpg", alt: "Stake NBA Halftime Refund", h1: "NBA Halftime Refund", h2: "Lead by 16+ at half time? Get your money back.", cta: "Bet your favorite NBA teams", ends: "6/30/2027" }
  };
  var SK_NOTE = "18+ T&amp;Cs apply";   /* each promo's "ends" date is shown with it: update it here when Stake changes the promo */
  function skSport() {
    if (window.__pbSport === "basketball" || window.__pbSport === "football") return window.__pbSport;
    var u = location.pathname + location.search;
    return /basketball|nba|wnba|[?&](s|sp)=basketball/i.test(u) ? "basketball" : "football";
  }
  function skHtml(sp) {
    var v = SK[sp] || SK.football;
    return '<span class="pb-sk-i"><img class="pb-sk-p" src="' + v.img + '" alt="' + v.alt + '" width="686" height="362" loading="lazy"><img class="pb-sk-l" src="img/ad-stake-logo.png" alt="Stake" width="140" height="71"></span>'
      + '<span class="pb-sk-b"><span class="pb-sk-h1">' + v.h1 + '</span><span class="pb-sk-h2">' + v.h2 + '</span></span><span class="pb-sk-c">' + v.cta + '</span><span class="pb-sk-n">Ends on ' + v.ends + ' &middot; ' + SK_NOTE + '</span>';
  }
  function skSync() {
    var sp = skSport(), els = doc.querySelectorAll(".pb-sk");
    for (var i = 0; i < els.length; i++) if (els[i].getAttribute("data-sk") !== sp) { els[i].setAttribute("data-sk", sp); els[i].innerHTML = skHtml(sp); els[i].setAttribute("aria-label", "Stake: " + SK[sp].h1 + ". 18+ T&Cs apply"); }
  }
  doc.addEventListener("pb:sport", skSync);
  function ad22Partner() {
    var A = window.PB_AFF; if (!A || !A.list) return null;
    return A.list.filter(function (p) { var c = p.cc || []; return /\bstake\b/i.test(p.name || "") && /^https:\/\//i.test(p.url || "") && (!c.length || (A.cc && c.indexOf(A.cc) >= 0)); })[0] || null;
  }
  /* every slot with no advertiser: the top-most slot shows the PicksBible Premium / Telegram promo (6s switching),
     every slot under a table shows 22Bet. If 22Bet is not available to this visitor (no partner link for the country), the
     slot shows the Premium / Telegram promo instead, so no slot is ever left empty. */
  var fbAt = Date.now();
  function fillPartners() {
    var p = ad22Partner();
    var slots = doc.querySelectorAll(".pbad[data-vacant]:not([data-pa])");
    if (!slots.length) return;
    var A = window.PB_AFF, loaded = !!(A && A.list && A.list.length), wait = Date.now() - fbAt < 6000;
    if (!p && !loaded && wait) return;
    for (var i = 0; i < slots.length; i++) {
      var s = slots[i], key = s.getAttribute("data-ad"), ph = s.querySelector(".pbad-ph"); if (!ph) continue;
      if (!p) {
        /* no Stake link for this visitor: the promo shows ONCE per ad column. A second vacant slot beside it is hidden, not repeated */
        var box = s.closest(".pb-rail,.pb-inl");
        if (box && box.querySelector(".pbad-house")) { s.style.display = "none"; s.setAttribute("data-pa", "none"); continue; }
        var wide = key === "f" || key === "m" || !!s.closest(".pb-inl,.pbp-ad");
        var hh = house(wide ? "m" : "c"); if (!hh) continue;
        var tmp = doc.createElement("div"); tmp.innerHTML = hh;
        ph.replaceWith(tmp.firstChild); s.setAttribute("data-pa", "promo"); s.classList.add("pbad-house"); s.style.minHeight = ""; continue;
      }
      var a = doc.createElement("a"); a.className = "pbad-l pb-sk " + (key === "d" || key === "c" ? "pb-sk-v" : "pb-sk-h"); a.href = p.url; a.target = "_blank"; a.rel = "sponsored nofollow noopener"; a.setAttribute("data-pl", "ad"); a.setAttribute("data-pn", p.name);
      a.setAttribute("data-sk", ""); ph.replaceWith(a); s.setAttribute("data-pa", p.id); s.style.minHeight = ""; skSync(); continue;
    }
  }
  setInterval(function () { fillPartners(); skSync(); }, 800);
  fillPartners();

  /* ---------- catfish: fixed to the bottom of the screen; once closed it stays away for 60 minutes ---------- */
  var HOLD = 6 * 60 * 60 * 1000; /* the Join Telegram bar shows once, then stays away for 6 hours (also after it is closed) */
  var shownHere = false;
  function seenAt() { var v = 0; try { v = parseInt(localStorage.getItem("pb.cfSeen") || "0", 10) || 0; } catch (_) {} return v; }
  function allowOnce() { if (shownHere) return true; if (Date.now() - seenAt() < HOLD) return false; shownHere = true; try { localStorage.setItem("pb.cfSeen", String(Date.now())); } catch (_) {} return true; }
  /* CATFISH SWITCH: true = the bottom banner shows (currently "Join Telegram" until a sponsor buys it); false = hidden everywhere. */
  var CATFISH_ON = true;
  function hiddenUntil() { var v = 0; try { v = parseInt(localStorage.getItem("pb.cfUntil") || "0", 10) || 0; } catch (_) {} return v; }
  var closed = Date.now() < hiddenUntil();
  var cf = doc.createElement("div"); cf.className = "pb-cf"; cf.hidden = true; cf.setAttribute("aria-label", "Advertisement");
  var cfi = doc.createElement("div"); cfi.className = "pb-cfi";
  var cfW = slot("catfish", "cf-w"), cfM = slot("cm", "cf-m");
  cfW.style.width = ""; cfM.style.width = ""; /* widths come from CSS so they scale with the screen */
  var x = doc.createElement("button"); x.type = "button"; x.className = "pb-x"; x.setAttribute("aria-label", "Close advertisement"); x.innerHTML = "&times;";
  if (cfW.querySelector && cfW.querySelector(".pbq-cfb")) cf.classList.add("pb-cfh");
  cfi.appendChild(cfW); cfi.appendChild(cfM); cfi.appendChild(x); cf.appendChild(cfi); body.appendChild(cf);
  x.addEventListener("click", function () { closed = true; try { localStorage.setItem("pb.cfUntil", String(Date.now() + HOLD)); } catch (_) {} sync(); });

  /* the cookie notice sits on top; show the catfish once it is dismissed. Chat, Telegram and theme buttons sit above the catfish. */
  function sync() {
    var cb = doc.getElementById("cookieBanner"), cookieUp = cb && !cb.classList.contains("hidden") && cb.offsetHeight > 0;
    if (closed && Date.now() >= hiddenUntil()) closed = false;
    var lead = doc.getElementById("pbLead"), leadUp = lead && !lead.hidden;
    var on = CATFISH_ON && !closed && !cookieUp && !leadUp && allowOnce();
    cf.hidden = !on;
    body.classList.toggle("pb-cfon", on);
    var h = on ? cf.offsetHeight : 0;
    doc.documentElement.style.setProperty("--cf-h", h + "px");
    var tg = doc.querySelector(".tgbar");
    var tgH = tg && tg.offsetHeight ? tg.offsetHeight + 8 : 0;
    /* positions come from CSS (pb-cfon rules), so the site's own 700ms layout timer cannot fight them */
    var rs = doc.documentElement.style;
    if (rs.getPropertyValue("--pb-tgh") !== tgH + "px") rs.setProperty("--pb-tgh", tgH + "px");
  }
  sync(); window.addEventListener("resize", sync); setInterval(sync, 700);
})();

/* ---------- theme button: a compact sun / moon switch that always lives in the header (all screen sizes).
   The site's own pill button is hidden; this one presses it, so day/night memory keeps working. ---------- */
(function () {
  var doc = document, root = doc.documentElement;
  var css = doc.createElement("style");
  css.textContent =
    ".themebtn{display:none!important}" +
    ".pb-sm{display:inline-flex;align-items:center;gap:2px;height:34px;padding:3px;margin:0;border-radius:999px;border:2px solid #3B82F6;background:#0F172A;flex:none;cursor:pointer;font:inherit}" +
    ".pb-sm i{font-style:normal;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;font-size:16px;line-height:1;opacity:.45;font-family:'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif}" +
    ".pb-sm i.on{opacity:1;background:#3B82F6;box-shadow:0 0 0 2px #fff}" +
    "html[data-theme=\"light\"] .pb-sm{background:#fff;border-color:#2563EB}" +
    "html[data-theme=\"light\"] .pb-sm i.on{background:#FDE68A;box-shadow:0 0 0 2px #2563EB}" +
    /* phone and tablet: one small icon (the current mode), next to the bell and My Account */
    "@media(max-width:1100px){.pb-sm{height:32px;width:32px;padding:0;justify-content:center;gap:0}.pb-sm i:not(.on){display:none}.pb-sm i.on{width:26px;height:26px;font-size:17px;background:transparent;box-shadow:none}html[data-theme=\"light\"] .pb-sm i.on{background:transparent;box-shadow:none}}" +
    "@media(max-width:400px){.top .authbtns{gap:4px}.top .authbtns a{padding:6px 8px!important;font-size:12px!important}.top .brand span{font-size:15px!important}.pb-sm{height:30px;width:30px}}";
  doc.head.appendChild(css);
  var b = doc.createElement("button"); b.type = "button"; b.className = "pb-sm"; b.setAttribute("aria-label", "Switch between light and dark mode");
  b.addEventListener("click", function () { var o = doc.querySelector(".themebtn"); if (o) o.click(); setTimeout(paint, 30); });
  var last = "";
  function paint() {
    var light = root.getAttribute("data-theme") === "light", k = light ? "L" : "D";
    if (k === last) return; last = k;
    b.title = light ? "Switch to dark mode" : "Switch to light mode";
    b.innerHTML = '<i class="' + (light ? "on" : "") + '">☀️</i><i class="' + (light ? "" : "on") + '">🌙</i>';
  }
  function home() {
    var ab = doc.querySelector(".authbtns");
    if (ab && b.parentNode !== ab) ab.insertBefore(b, ab.firstChild);
    paint();
  }
  home(); setInterval(home, 500);
  if (window.MutationObserver) new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
})();

/* ---------- remove the yellow "Site undergoing updates" bar wherever it comes from ---------- */
(function () {
  var re = /site undergoing updates/i, busy = false;
  function sweep() {
    if (busy || !document.body) return; busy = true;
    try {
      var all = document.body.querySelectorAll("div,p,section,header,aside,span,strong,b");
      for (var i = 0; i < all.length; i++) {
        var e = all[i], t = e.textContent || "";
        if (t.length < 300 && re.test(t) && !(e.querySelector && e.querySelector("div,p,section,header,aside") && false)) {
          var top = e;
          while (top.parentNode && top.parentNode !== document.body && (top.parentNode.textContent || "").length < 300 && re.test(top.parentNode.textContent)) top = top.parentNode;
          if (top.parentNode) top.parentNode.removeChild(top);
          break;
        }
      }
    } catch (_) {}
    busy = false;
  }
  var css = document.createElement("style"); css.textContent = "[data-pb-notice]{display:none!important}"; document.head.appendChild(css);
  sweep(); setInterval(sweep, 700);
  if (window.MutationObserver) new MutationObserver(sweep).observe(document.documentElement, { childList: true, subtree: true });
})();

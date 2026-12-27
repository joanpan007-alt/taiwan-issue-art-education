#!/usr/bin/env node
// Generate static per-item + section SEO pages into docs/ from data/ JSON.
// Usage: node scripts/gen_static.js [dataDir=./data] [docsDir=./docs]
// Does NOT touch docs/index.html (the SPA), docs/.nojekyll, docs/README-部署.md.
const fs=require('fs'), path=require('path');
const dataDir=process.argv[2]||'data';
const docsDir=process.argv[3]||'docs';
const BASE='https://joanpan007-alt.github.io/taiwan-issue-art-education';
const ROOT='https://joanpan007-alt.github.io/';            // 網域根首頁（網站名稱／小圖示由根首頁決定）
const SITE='台灣議題本位藝術與教育平台';
const LICENSE_URL='https://creativecommons.org/licenses/by-sa/4.0/';
const trunc=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s;};
// JSON-LD：把 < 轉義，避免內容中的 </script> 破壞頁面
function ld(o){return '<script type="application/ld+json">'+JSON.stringify(o).replace(/</g,'\\u003c')+'</script>';}
const WEBSITE={"@type":"WebSite","name":SITE,"alternateName":["Taiwan Issue-Based Art and Education Platform","台灣議題藝術平台","台灣議題藝術實踐","台灣議題藝術","Issue-based Art and Education in Taiwan","Taiwan Issue-based Art"],"url":ROOT};
function crumbs(items){return {"@type":"BreadcrumbList","itemListElement":items.map((it,i)=>({"@type":"ListItem","position":i+1,"name":it[0],"item":it[1]}))};}
// favicon（root-absolute 路徑，任何深度的頁面都正確；檔案放在 docs/ 根層，生成器不會清掉）
const FAVICONS='<link rel="icon" href="/taiwan-issue-art-education/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/taiwan-issue-art-education/favicon.svg"><link rel="apple-touch-icon" href="/taiwan-issue-art-education/apple-touch-icon.png">';
function load(name,alt){for(const n of [name,alt].filter(Boolean)){const p=path.join(dataDir,n);if(fs.existsSync(p))return JSON.parse(fs.readFileSync(p,'utf8'));}throw new Error('missing data file: '+name);}
const UI=(()=>{try{return load('ui_dict.json');}catch(e){return {};}})();
const cases=load('cases.json'), ce=load('case_en.json'), terms=load('terms.json'), te=load('terms_en.json'), methods=load('methods.json'), S=load('sources.json','s.json');
// ---- 平台更新日（真實的內容變動日）：以內容指紋判斷，內容真的變了才更新日期 ----
// 狀態檔 data/lastmod.json 由每日同步一併提交；第一次建立時所有項目的日期＝建立當天。
// 指紋不含 editNote（內部欄位、公開版不顯示），所以編註變動不會改日期。
const crypto=require('crypto');
const TPE=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
const LM_FILE=path.join(dataDir,'lastmod.json');
let LM_OLD={items:{}};try{LM_OLD=JSON.parse(fs.readFileSync(LM_FILE,'utf8'));if(!LM_OLD.items)LM_OLD={items:{}};}catch(e){}
const hashOf=o=>crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0,16);
const noEdit=o=>{if(!o||typeof o!=='object')return o;const r=Object.assign({},o);delete r.editNote;return r;};
const LM={}, LM_NEW={};
function track(kind,id,obj){const k=kind+':'+id,h=hashOf(obj),old=LM_OLD.items[k];const d=(old&&old.h===h)?old.d:TPE;LM_NEW[k]={h:h,d:d};LM[k]=d;}
cases.forEach(c=>track('case',c.id,[noEdit(c),noEdit(ce[c.id])]));
terms.forEach(t=>track('term',t.id,[t,te[t.id]]));
methods.forEach(x=>track('method',x.id,x));
const maxLM=kind=>Object.keys(LM).filter(k=>!kind||k.indexOf(kind+':')===0).map(k=>LM[k]).sort().pop()||TPE;
function lmFor(u){const r=u.slice(BASE.length);let x;if((x=r.match(/^\/(case|term|method|issue)\/([^.]+)\.html$/)))return LM[x[1]+':'+x[2]]||TPE;if(r==='/issues.html')return maxLM('issue');if(r==='/cases.html')return maxLM('case');if(r==='/glossary.html')return maxLM('term');if(r==='/methods.html')return maxLM('method');return maxLM();}
const caseById=Object.fromEntries(cases.map(c=>[c.id,c]));
const termById=Object.fromEntries(terms.map(t=>[t.id,t]));
// ---- 議題專頁：由案例的「社會議題」欄位分組（15 個議題，每頁有獨立內容）----
const ISSUE_SLUG={'地方記憶':'local-memory','環境':'environment','都市發展':'urban-development','海洋':'ocean','勞動與人權':'labor-human-rights','原住民族文化':'indigenous-cultures','教育':'education','身分與歷史記憶':'identity-historical-memory','威權歷史與轉型正義':'transitional-justice','移民':'migration','社宅與居住':'social-housing','災害與創傷':'disaster-trauma','客家文化':'hakka-culture','生命與成長':'life-growth','性別':'gender',
 /* 2026-12-27 議題新增與改名：改名者沿用原網址，舊名稱保留對應 */
 '民俗與信仰':'folk-belief','生命歷程與世代':'life-growth','眷村與戰地記憶':'identity-historical-memory'};
const UIX=(()=>{try{const u=JSON.parse(fs.readFileSync(path.join(dataDir,'ui_dict.json'),'utf8'));return u.D||u;}catch(e){return {};}})();
const issueMap={};
cases.forEach(c=>arr(c.issue).forEach(i=>{if(i)(issueMap[i]=issueMap[i]||[]).push(c.id);}));
const issueList=Object.keys(issueMap).sort((a,b)=>issueMap[b].length-issueMap[a].length).map((zh,i)=>({zh,slug:ISSUE_SLUG[zh]||('issue-'+(i+1)),en:UIX[zh]||'',ids:issueMap[zh]}));
const issueByZh=Object.fromEntries(issueList.map(x=>[x.zh,x]));
issueList.forEach(x=>track('issue',x.slug,[x.zh,x.ids.map(id=>(LM_NEW['case:'+id]||{}).h)]));
// ---- 雙向內部連結：案例↔名詞↔方法（皆由既有資料推導，不新增資料）----
const methodById=Object.fromEntries(methods.map(m=>[m.id,m]));
const caseTerms={}, caseMethods={};
terms.forEach(t=>(t.cases||[]).forEach(id=>{(caseTerms[id]=caseTerms[id]||[]).push(t.id);}));
methods.forEach(m=>(m.cases||[]).forEach(id=>{(caseMethods[id]=caseMethods[id]||[]).push(m.id);}));
const inter=(a,b)=>{const B=new Set(b||[]);return (a||[]).filter(x=>B.has(x)).length;};
// 名詞↔方法：兩者共同出現的案例數 ≥ 2 才連結（至多 6 個，依共同案例數排序）
function related(list,srcCases,getCases,minN,max){return list.map(x=>[x,inter(srcCases,getCases(x))]).filter(r=>r[1]>=minN).sort((a,b)=>b[1]-a[1]).slice(0,max).map(r=>r[0]);}
const termMethods=Object.fromEntries(terms.map(t=>[t.id,related(methods,t.cases,m=>m.cases,2,6).map(m=>m.id)]));
const methodTerms=Object.fromEntries(methods.map(m=>[m.id,related(terms,m.cases,t=>t.cases,2,8).map(t=>t.id)]));
const issueTerms={}, issueMethods={}, termIssues={}, methodIssues={};
issueList.forEach(x=>{issueTerms[x.slug]=related(terms,x.ids,t=>t.cases,2,12).map(t=>t.id);issueMethods[x.slug]=related(methods,x.ids,m=>m.cases,2,8).map(m=>m.id);});
terms.forEach(t=>{termIssues[t.id]=related(issueList,t.cases,x=>x.ids,3,5).map(x=>x.slug);});
methods.forEach(m=>{methodIssues[m.id]=related(issueList,m.cases,x=>x.ids,3,5).map(x=>x.slug);});
const issueBySlug=Object.fromEntries(issueList.map(x=>[x.slug,x]));
const issueLink=slug=>'<a href="'+BASE+'/issue/'+slug+'.html">'+esc(issueBySlug[slug].zh)+'</a>';
const mName=id=>((methodById[id]||{}).zh||{}).n||id;
const GRP={A:'藝術實踐的類型',B:'創作與研究方法',C:'議題與社會背景',D:'資料與計畫用語'};

function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function paras(s){return String(s||'').split(/\n\n+/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br>')+'</p>').join('\n');}
function arr(a){return Array.isArray(a)?a:(a?String(a).split(/[、,，]/).map(x=>x.trim()).filter(Boolean):[]);}
function firstSentence(s){return String(s||'').replace(/\n+/g,' ').split(/[。！？]/)[0].slice(0,140);}

const FONTS='<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@600;800&family=Noto+Sans+TC:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">';
const CSS=`:root{--bg:#FFFFFF;--fg:#14201E;--muted:#52625D;--line:#E3E7E5;--accent:#0F766E;--accent-text:#0B5F59;--on-accent:#FFFFFF;--accent-soft:#E6F4F2;--band-teal:#0B5F59;--band-teal-soft:#D3EBE7;--hl:#FF7A1A;--hl-text:#B7390A;--hl-soft:#FFEEDD;--ok:#0B5F59;--ok-soft:#D5EDE9;--warn:#9A3412;--warn-soft:#FFE6D0;--serif:"Noto Serif TC","Songti TC","PMingLiU",serif;--sans:"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif;--mono:"IBM Plex Mono",ui-monospace,Menlo,monospace}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.8 var(--sans)}
a{color:var(--accent-text)}
.topband{background:var(--band-teal);color:var(--on-accent)}
.topband .in{max-width:860px;margin:0 auto;padding:14px 20px;display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 16px}
.topband .site{font:800 18px/1.2 var(--serif);color:#fff;text-decoration:none}
.topband nav{display:flex;flex-wrap:wrap;gap:14px;font-size:14px;margin-left:auto}
.topband nav a{color:var(--band-teal-soft);text-decoration:none}.topband nav a:hover{color:#fff}
.proto{background:var(--hl-soft);color:var(--hl-text);font-size:13px;border-bottom:1px solid #f0d3b8}
.proto .in{max-width:860px;margin:0 auto;padding:8px 20px}
.wrap{max-width:760px;margin:0 auto;padding:28px 20px 72px}
.crumb{font:500 12px/1.6 var(--mono);color:var(--muted);letter-spacing:.02em;margin-bottom:10px}
.crumb a{color:var(--accent-text);text-decoration:none}
h1{font:800 30px/1.35 var(--serif);margin:.1em 0}
.sub{color:var(--muted);margin:.2em 0 18px}
.meta{display:flex;flex-wrap:wrap;gap:6px 12px;font:500 13px/1.6 var(--mono);color:var(--muted);margin:0 0 16px}
.facts{display:grid;grid-template-columns:max-content 1fr;gap:6px 18px;margin:0 0 20px;padding:14px 16px;border:1px solid var(--line);border-radius:10px;background:var(--accent-soft)}
.facts dt{font:500 13px/1.7 var(--mono);color:var(--muted)}.facts dd{margin:0;line-height:1.7}
@media(max-width:560px){.facts{grid-template-columns:1fr;gap:0}.facts dd{margin-bottom:8px}}
.chip{display:inline-block;background:var(--accent-soft);color:var(--accent-text);border-radius:999px;padding:2px 11px;font-size:13px;margin:0 2px 4px 0}
.badge{display:inline-block;font-size:12px;padding:2px 10px;border-radius:999px;font-weight:700}
.v{background:var(--ok-soft);color:var(--ok)}.p{background:var(--warn-soft);color:var(--warn)}
h2{font:700 19px/1.4 var(--serif);color:var(--accent-text);margin:30px 0 8px;border-top:2px solid var(--accent-soft);padding-top:20px}
p{margin:.6em 0}ul,ol{padding-left:1.3em}li{margin:.35em 0}
.src a{word-break:break-all}
.en{color:#3c4a47;background:#f7faf9;border:1px solid var(--line);border-radius:10px;padding:2px 16px 14px;margin-top:24px}.en h2{border-top:none;padding-top:14px;color:var(--muted)}.en h3{font:700 15px/1.4 var(--sans);color:var(--muted);margin:16px 0 4px}
.rel a,.cases a{display:inline-block;margin:0 10px 6px 0}
.list{list-style:none;padding:0}.list li{margin:0;padding:12px 0;border-bottom:1px solid var(--line)}
.list .t{font-weight:700;font-size:17px;text-decoration:none}.list .d{color:var(--muted);font-size:14px;margin-top:2px}
.cite{background:var(--accent-soft);border-radius:10px;padding:2px 16px 8px;margin-top:26px}.cite h2{border-top:none;padding-top:14px;margin-top:0}.cite p{word-break:break-all;font-size:14px}.btn{display:inline-block;background:var(--accent);color:var(--on-accent);padding:9px 18px;border-radius:9px;text-decoration:none;margin-top:12px;font-weight:500}
footer{margin-top:44px;border-top:1px solid var(--line);padding-top:16px;font-size:13px;color:var(--muted)}`;

// 標題附英文名：中文名已含該英文、或合計過長（>34 字）時省略，避免標題被搜尋結果截斷
const withEn=(zh,e)=>{if(!e)return '';const a=String(zh).toLowerCase(),b=String(e).toLowerCase();if(a.indexOf(b)>=0)return '';return (zh.length+e.length>34)?'':'（'+e+'）';};
const OG_IMG=BASE+'/og-image.png';
const ogExtra=(title,desc,url,loc,alt)=>`<meta property="og:url" content="${esc(url)}"><meta property="og:locale" content="${loc}"><meta property="og:image" content="${OG_IMG}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(alt)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${OG_IMG}">`;
const MONTH_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
function cite(zhTitle,enTitle,url,date){const m=String(date||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return '';const y=+m[1],mo=+m[2],dd=+m[3];
 const zh=SITE+'（'+y+'年'+mo+'月'+dd+'日更新）。'+zhTitle+'。'+url;
 const en='Taiwan Issue-based Art and Education Platform. ('+y+', '+MONTH_EN[mo-1]+' '+dd+'). '+(enTitle||zhTitle)+'. '+url;
 return '<section class="cite"><h2>建議引用方式</h2><p>'+esc(zh)+'</p><p lang="en">'+esc(en)+'</p><p class="sub">日期為本頁在平台上的最近更新日；請依所用格式自行加註檢索日期。內容授權見頁尾。</p></section>';}
function shell(title,desc,canonical,bodyHtml,jsonld){
return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${FAVICONS}
<link rel="alternate" type="text/plain" href="${BASE}/llms-full.txt" title="全部內容（純文字）">
${jsonld?ld(jsonld):''}
<title>${esc(title)}｜台灣議題本位藝術與教育平台</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="article"><meta property="og:site_name" content="台灣議題本位藝術與教育平台">${ogExtra(title,desc,canonical,'zh_TW','台灣議題本位藝術與教育平台')}
${FONTS}<style>${CSS}</style></head><body>
<header class="topband"><div class="in"><a class="site" href="${BASE}/">台灣議題本位藝術與教育平台</a>
<nav><a href="${BASE}/cases.html">案例資料庫</a><a href="${BASE}/issues.html">議題</a><a href="${BASE}/glossary.html">名詞解釋</a><a href="${BASE}/methods.html">教學方法</a><a href="${BASE}/#home">完整互動版</a><a href="${BASE}/en/" hreflang="en" lang="en">English</a></nav></div></header>
<div class="proto"><div class="in">原型版本：案例由 AI 從公開網頁初步整理、經人工審核，簡介為改寫而非原文；資料以線上平台為準。</div></div>
<div class="wrap">${bodyHtml}
<footer>線上平台為唯一真實來源；本頁為其靜態版本，供瀏覽與搜尋。<a href="https://joanpan007-alt.github.io/">台灣議題本位藝術與教育平台入口</a></footer>
</div></body></html>`;
}
function casePage(c){
 const e=ce[c.id]||{};
 const J=a=>arr(a).join('、');
 const yearIso=/^\d{4}$/.test(String(c.year||''))?String(c.year):(/^\d{4}[–-]\d{4}$/.test(String(c.year||''))?String(c.year).replace(/[–-]/,'/'):null);
 const facts=[['編號',c.id.toUpperCase()],['創作者／團體',c.creator],['地點',[c.city,c.place].filter(Boolean).join('・')],['年份',c.year],['社會議題',J(c.issue)],['藝術形式',J(c.form)],['實踐方式',J(c.practice)],['對象',J(c.audience)||'來源未提及'],['查證狀態',c.status],['平台更新日',LM['case:'+c.id]]]
  .filter(r=>r[1]).map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('');
 const tr=a=>arr(a).map(x=>UI[x]||x);
 const enStatus=c.status==='已查證'?'Verified':'Pending verification';
 const enFacts=[['Case ID',c.id.toUpperCase()],['Creator / team',e.creator],['Location',[tr(c.city).join(', '),e.place].filter(Boolean).join(' — ')],['Year',e.year],['Social issue',tr(c.issue).join(', ')],['Art form',tr(c.form).join(', ')],['Practice type',tr(c.practice).join(', ')],['Audience',tr(c.audience).join(', ')||'Not stated in the sources'],['Verification status',enStatus],['Last updated on the platform',LM['case:'+c.id]]]
  .filter(r=>r[1]).map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('');
 const pv=(n,v)=>v?{"@type":"PropertyValue","name":n,"value":v}:null;
 const st=c.status==='已查證'?`<span class="badge v">已查證</span>`:`<span class="badge p">待查證</span>`;
 const tech=(c.techniques||[]).map(t=>`<li>${esc(t.t)}</li>`).join('\n');
 const src=(c.sources||[]).map(s=>`<li><a href="${esc(s[1])}" rel="nofollow">${esc(s[0])}</a>${s[2]?'（官方）':''}</li>`).join('\n');
 const enTech=(c.techniques||[]).filter(t=>t.te).map(t=>`<li>${esc(t.te)}</li>`).join('\n');
 const enMeta=[e.creator,[e.place,e.year].filter(Boolean).join(', ')].filter(Boolean).join(' — ');
 const enBlock=e.summary?`<div class="en" lang="en"><h2>English</h2><p><strong>${esc(e.name||'')}</strong></p><dl class="facts">${enFacts}</dl><h3>Summary</h3>${paras(e.summary)}${e.selfDesc?`<h3>What the sources say</h3>${paras(e.selfDesc)}`:''}${e.pedagogicalInsight?`<h3>Takeaways for teaching</h3>${paras(e.pedagogicalInsight)}`:''}${enTech?`<h3>Techniques</h3><ul>${enTech}</ul>`:''}${e.why?`<h3>Verification note</h3>${paras(e.why)}`:''}</div>`:'';
 const jsonld={"@context":"https://schema.org","@graph":[
  {"@type":"CreativeWork","name":c.name,"alternateName":e.name||undefined,"description":firstSentence(c.summary)||c.name,"url":BASE+'/case/'+c.id+'.html',"inLanguage":"zh-Hant","isAccessibleForFree":true,"license":LICENSE_URL,
   "keywords":[...arr(c.issue),...arr(c.form),...arr(c.practice),...arr(c.audience)].join(', ')||undefined,
   "identifier":c.id.toUpperCase(),
   "dateModified":LM['case:'+c.id],
   "spatialCoverage":(c.city||c.place)?{"@type":"Place","name":c.place||c.city,"address":{"@type":"PostalAddress","addressRegion":c.city||undefined,"addressCountry":"TW"}}:undefined,
   "temporalCoverage":yearIso||undefined,
   "about":arr(c.issue).map(x=>({"@type":"DefinedTerm","name":x,"alternateName":UI[x]||undefined})),
   "genre":arr(c.form).length?arr(c.form):undefined,
   "audience":arr(c.audience).map(x=>({"@type":"Audience","audienceType":x})),
   "creativeWorkStatus":c.status||undefined,
   "additionalProperty":[pv('創作者／團體 / Creator',c.creator),pv('年份（原文）/ Year (as written)',c.year),pv('實踐方式 / Practice type',J(c.practice)+(tr(c.practice).join(', ')?'（'+tr(c.practice).join(', ')+'）':'')),pv('查證狀態 / Verification status',c.status+'（'+enStatus+'）')].filter(Boolean),
   "isPartOf":WEBSITE,
   "citation":(c.sources||[]).map(s=>({"@type":"CreativeWork","name":trunc(s[0],120),"url":s[1]}))},
  crumbs([['首頁',BASE+'/'],['案例資料庫',BASE+'/cases.html'],[c.name,BASE+'/case/'+c.id+'.html']])]};
 const relI=arr(c.issue).filter(i=>issueByZh[i]).map(i=>issueLink(issueByZh[i].slug)).join('');
 const relT=(caseTerms[c.id]||[]).filter(id=>termById[id]).map(id=>`<a href="${BASE}/term/${esc(id)}.html">${esc(termById[id].zh)}</a>`).join('');
 const relM=(caseMethods[c.id]||[]).filter(id=>methodById[id]).map(id=>`<a href="${BASE}/method/${esc(id)}.html">${esc(mName(id))}</a>`).join('');
 const body=`
<div class="crumb"><a href="${BASE}/cases.html">案例資料庫</a> ／ ${esc(c.id.toUpperCase())}</div>
<h1>${esc(c.name)}</h1>
<p class="sub">${st}</p>
<dl class="facts">${facts}</dl>
<h2>計畫簡介</h2>${paras(c.summary)}
${c.selfDesc?`<h2>來源怎麼說</h2>${paras(c.selfDesc)}`:''}
${c.pedagogicalInsight?`<h2>教育借鏡</h2>${paras(c.pedagogicalInsight)}`:''}
${tech?`<h2>操作手法</h2><ul>${tech}</ul>`:''}
${c.statusWhy?`<h2>查證說明</h2>${paras(c.statusWhy)}`:''}
${src?`<h2>資料來源</h2><ol class="src">${src}</ol>`:''}
${relI?`<h2>相關議題</h2><div class="rel">${relI}</div>`:''}
${relT?`<h2>相關名詞</h2><div class="rel">${relT}</div>`:''}
${relM?`<h2>相關教學方法</h2><div class="rel">${relM}</div>`:''}
${enBlock}
${cite(c.name,e.name,BASE+'/case/'+c.id+'.html',LM['case:'+c.id])}
<a class="btn" href="${BASE}/#case-${esc(c.id)}">在完整互動版開啟 →</a>`;
 return shell(c.name, firstSentence(c.summary)||c.name, BASE+'/case/'+c.id+'.html', body, jsonld);
}
function termPage(t){
 const en=te[t.id]||{};
 const long=Array.isArray(t.long)?t.long.map(p=>`<p>${esc(p)}</p>`).join('\n'):paras(t.long);
 const src=(t.src||[]).map(k=>S[k]).filter(Boolean).map(s=>`<li><a href="${esc(s[1])}" rel="nofollow">${esc(s[0])}</a>${s[2]?'（官方）':''}</li>`).join('\n');
 const rel=(t.rel||[]).map(id=>termById[id]?`<a href="${BASE}/term/${esc(id)}.html">${esc(termById[id].zh)}</a>`:'').filter(Boolean).join('');
 const cs=(t.cases||[]).map(id=>caseById[id]?`<a href="${BASE}/case/${esc(id)}.html">${esc(caseById[id].name)}</a>`:'').filter(Boolean).join('');
 const relIt=(termIssues[t.id]||[]).map(issueLink).join('');
 const relMt=(termMethods[t.id]||[]).map(id=>`<a href="${BASE}/method/${esc(id)}.html">${esc(mName(id))}</a>`).join('');
 const enLong=Array.isArray(en.long)?en.long.map(p=>`<p>${esc(p)}</p>`).join('\n'):(en.long?paras(en.long):'');
 const body=`
<div class="crumb"><a href="${BASE}/glossary.html">名詞解釋</a>${t.g&&GRP[t.g]?' ／ '+esc(GRP[t.g]):''}</div>
<h1>${esc(t.zh)}${t.en?` <span class="sub" style="font:400 18px/1 var(--sans);color:var(--muted)">${esc(t.en)}</span>`:''}</h1>
<p class="sub">平台更新日：${LM['term:'+t.id]}</p>
${t.short?`<p class="sub">${esc(t.short)}</p>`:''}
<h2>說明</h2>${long||'<p>—</p>'}
${src?`<h2>學理來源</h2><ol class="src">${src}</ol>`:''}
${rel?`<h2>相關名詞</h2><div class="rel">${rel}</div>`:''}
${relIt?`<h2>相關議題</h2><div class="rel">${relIt}</div>`:''}
${relMt?`<h2>相關教學方法</h2><div class="rel">${relMt}</div>`:''}
${cs?`<h2>相關案例（${(t.cases||[]).length}）</h2><div class="cases">${cs}</div>`:''}
${en.short||enLong?`<div class="en" lang="en"><h2>Definition (English)</h2>${en.short?`<p class="sub">${esc(en.short)}</p>`:''}${enLong}</div>`:''}
${cite(t.zh,t.en,BASE+'/term/'+t.id+'.html',LM['term:'+t.id])}
<a class="btn" href="${BASE}/#term-${esc(t.id)}">在完整互動版開啟 →</a>`;
 const jsonld={"@context":"https://schema.org","@graph":[
  {"@type":"DefinedTerm","name":t.zh,"alternateName":t.en||undefined,"description":t.short||t.zh,"url":BASE+'/term/'+t.id+'.html',"dateModified":LM['term:'+t.id],"inLanguage":"zh-Hant","license":LICENSE_URL,
   "inDefinedTermSet":{"@type":"DefinedTermSet","name":"名詞解釋","url":BASE+'/glossary.html'},"isPartOf":WEBSITE},
  crumbs([['首頁',BASE+'/'],['名詞解釋',BASE+'/glossary.html'],[t.zh,BASE+'/term/'+t.id+'.html']])]};
 const tTitle=t.zh+withEn(t.zh,t.en)+'：定義'+((t.cases||[]).some(id=>caseById[id])?'與台灣案例':'');
 return shell(tTitle, t.short||t.zh, BASE+'/term/'+t.id+'.html', body, jsonld);
}
function methodPage(m){
 const zh=m.zh||{}, en=m.en||{};
 const how=(zh.how||[]).map(h=>`<li>${esc(h)}</li>`).join('');
 const enHow=(en.how||[]).map(h=>`<li>${esc(h)}</li>`).join('');
 const cs=(m.cases||[]).map(id=>caseById[id]?`<a href="${BASE}/case/${esc(id)}.html">${esc(caseById[id].name)}</a>`:'').filter(Boolean).join('');
 const relIm=(methodIssues[m.id]||[]).map(issueLink).join('');
 const relTm=(methodTerms[m.id]||[]).filter(id=>termById[id]).map(id=>`<a href="${BASE}/term/${esc(id)}.html">${esc(termById[id].zh)}</a>`).join('');
 const body=`
<div class="crumb"><a href="${BASE}/methods.html">教學方法</a> ／ 方法</div>
<h1>${esc(zh.n||m.id)}</h1>
<p class="sub">平台更新日：${LM['method:'+m.id]}</p>
${zh.def?`<p class="sub">${esc(zh.def)}</p>`:''}
${how?`<h2>怎麼帶</h2><ol>${how}</ol>`:''}
${zh.fit?`<h2>適用</h2><p>${esc(zh.fit)}</p>`:''}
${relIm?`<h2>相關議題</h2><div class="rel">${relIm}</div>`:''}
${relTm?`<h2>相關名詞</h2><div class="rel">${relTm}</div>`:''}
${cs?`<h2>使用此方法的案例（${(m.cases||[]).length}）</h2><div class="cases">${cs}</div>`:''}
${en.n?`<div class="en" lang="en"><h2>Method (English)</h2><p><strong>${esc(en.n)}</strong></p>${en.def?`<p>${esc(en.def)}</p>`:''}${enHow?`<ol>${enHow}</ol>`:''}${en.fit?`<p>${esc(en.fit)}</p>`:''}</div>`:''}
${cite(zh.n||m.id,en.n,BASE+'/method/'+m.id+'.html',LM['method:'+m.id])}
<a class="btn" href="${BASE}/#methods">在完整互動版開啟 →</a>`;
 const jsonld={"@context":"https://schema.org","@graph":[
  {"@type":"HowTo","name":zh.n||m.id,"alternateName":en.n||undefined,"description":zh.def||zh.n||m.id,"url":BASE+'/method/'+m.id+'.html',"dateModified":LM['method:'+m.id],"inLanguage":"zh-Hant","license":LICENSE_URL,
   "step":(zh.how||[]).map((h,i)=>({"@type":"HowToStep","position":i+1,"text":h})),"isPartOf":WEBSITE},
  crumbs([['首頁',BASE+'/'],['教學方法',BASE+'/methods.html'],[zh.n||m.id,BASE+'/method/'+m.id+'.html']])]};
 const mTitle=(zh.n||m.id)+withEn(zh.n||m.id,en.n)+((zh.n||'').indexOf('：')>=0?' — ':'：')+((zh.how||[]).length?'帶領方式':'教學方法')+((m.cases||[]).some(id=>caseById[id])?'與台灣案例':'');
 return shell(mTitle, firstSentence(zh.def)||zh.n||m.id, BASE+'/method/'+m.id+'.html', body, jsonld);
}
function indexLd(name,url,items){
 return {"@context":"https://schema.org","@graph":[
  {"@type":"CollectionPage","name":name,"url":url,"inLanguage":"zh-Hant","isPartOf":WEBSITE,
   "mainEntity":{"@type":"ItemList","numberOfItems":items.length,"itemListElement":items.map((it,i)=>({"@type":"ListItem","position":i+1,"name":it[0],"url":it[1]}))}},
  crumbs([['首頁',BASE+'/'],[name,url]])]};
}
function casesIndex(){
 const items=cases.map(c=>`<li><a class="t" href="${BASE}/case/${esc(c.id)}.html">${esc(c.name)}</a> <span class="d">${esc(c.city||'')}${c.year?'・'+esc(c.year):''}</span><div class="d">${esc(firstSentence(c.summary))}</div></li>`).join('\n');
 return shell('案例資料庫','台灣議題藝術實踐案例一覽：收錄各地以社會議題為本的社區藝術、社會參與式藝術、公共藝術與藝術教育案例（Issue-based art in Taiwan）。',BASE+'/cases.html',
  `<div class="crumb"><a href="${BASE}/">首頁</a></div><h1>案例資料庫</h1><p class="sub">共 ${cases.length} 筆案例</p><p>這裡整理台灣各地的議題藝術實踐：從地方記憶、環境、移民到原住民族文化，每個案例都附來源與查證狀態，並連到相關的藝術教育方法與名詞。</p><ul class="list">${items}</ul>`,
  indexLd('案例資料庫',BASE+'/cases.html',cases.map(c=>[c.name,BASE+'/case/'+c.id+'.html'])));
}
const topN=(ids,get,n)=>{const m={};ids.forEach(id=>arr(get(caseById[id])).forEach(v=>{if(v)m[v]=(m[v]||0)+1;}));return Object.entries(m).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).slice(0,n);};
const fmtTop=l=>l.map(r=>r[0]+'（'+r[1]+'）').join('、');
function issuePage(x){
 const n=x.ids.length, vn=x.ids.filter(id=>caseById[id].status==='已查證').length;
 const cities=topN(x.ids,c=>c.city,6), forms=topN(x.ids,c=>c.form,5), pract=topN(x.ids,c=>c.practice,5), aud=topN(x.ids,c=>c.audience,4);
 const cityAll=new Set(x.ids.map(id=>caseById[id].city).filter(Boolean)).size;
 const also=topN(x.ids,c=>c.issue,6).filter(r=>r[0]!==x.zh).slice(0,4);
 const intro='<p>本平台目前收錄 '+n+' 筆以「'+esc(x.zh)+'」為社會議題的台灣議題藝術實踐案例（其中 '+vn+' 筆已查證），分布於 '+cityAll+' 個縣市'+(cities.length?'，案例最多的是'+esc(fmtTop(cities.slice(0,4))):'')+'。</p>'
  +(forms.length?'<p>這個議題下常見的藝術形式有'+esc(fmtTop(forms))+'；'+(pract.length?'常見的實踐方式有'+esc(fmtTop(pract))+'。':'')+'</p>':'')
  +(aud.length?'<p>案例的參與對象以'+esc(fmtTop(aud))+'為主。</p>':'')
  +(also.length?'<p>這些案例也常同時涉及'+also.map(r=>{const o=issueByZh[r[0]];return o?'<a href="'+BASE+'/issue/'+o.slug+'.html">'+esc(r[0])+'</a>':esc(r[0]);}).join('、')+'等議題。</p>':'')
  +'<p class="sub">以上統計皆由平台收錄的案例資料自動彙整，僅反映本平台的收錄範圍，不代表台灣該議題的完整全貌。</p>';
 const list=x.ids.map(id=>caseById[id]).map(c=>'<li><a class="t" href="'+BASE+'/case/'+esc(c.id)+'.html">'+esc(c.name)+'</a> <span class="d">'+esc(c.city||'')+(c.year?'・'+esc(c.year):'')+'</span><div class="d">'+esc(firstSentence(c.summary))+'</div></li>').join('\n');
 const tl=(issueTerms[x.slug]||[]).filter(id=>termById[id]).map(id=>'<a href="'+BASE+'/term/'+esc(id)+'.html">'+esc(termById[id].zh)+'</a>').join('');
 const ml=(issueMethods[x.slug]||[]).map(id=>'<a href="'+BASE+'/method/'+esc(id)+'.html">'+esc(mName(id))+'</a>').join('');
 const url=BASE+'/issue/'+x.slug+'.html';
 const enTop=l=>l.map(r=>(UIX[r[0]]||r[0])+' ('+r[1]+')').join(', ');
 const en='<div class="en" lang="en"><h2>English</h2><p><strong>'+esc(x.en||x.zh)+'</strong> — '+n+' documented cases of issue-based art practice in Taiwan ('+vn+' verified), across '+cityAll+' cities/counties.'+(cities.length?' Most cases: '+esc(cities.slice(0,4).map(r=>(UIX[r[0]]||r[0])+' ('+r[1]+')').join(', '))+'.':'')+(forms.length?' Common art forms: '+esc(enTop(forms))+'.':'')+(pract.length?' Common practice types: '+esc(enTop(pract))+'.':'')+'</p><p>Statistics are compiled from the cases documented on this platform and do not represent the full picture of the issue in Taiwan.</p></div>';
 const body='\n<div class="crumb"><a href="'+BASE+'/issues.html">議題</a></div>\n<h1>'+esc(x.zh)+'：台灣議題藝術實踐案例'+(x.en?' <span class="sub" style="font:400 18px/1 var(--sans);color:var(--muted)">'+esc(x.en)+'</span>':'')+'</h1>\n<p class="sub">平台更新日：'+LM['issue:'+x.slug]+'</p>\n'+intro
  +'<h2>相關案例（'+n+'）</h2><ul class="list">'+list+'</ul>'
  +(tl?'<h2>相關名詞</h2><div class="rel">'+tl+'</div>':'')+(ml?'<h2>相關教學方法</h2><div class="rel">'+ml+'</div>':'')+en
  +cite(x.zh+'：台灣議題藝術實踐案例',x.en?x.en+': issue-based art cases in Taiwan':'',url,LM['issue:'+x.slug])+'<a class="btn" href="'+BASE+'/#directory">在完整互動版瀏覽案例 →</a>';
 const jsonld={"@context":"https://schema.org","@graph":[
  {"@type":"CollectionPage","name":x.zh+'：台灣議題藝術實踐案例',"alternateName":x.en?(x.en+': issue-based art cases in Taiwan'):undefined,"url":url,"dateModified":LM['issue:'+x.slug],"inLanguage":"zh-Hant","license":LICENSE_URL,"isPartOf":WEBSITE,"about":{"@type":"DefinedTerm","name":x.zh,"alternateName":x.en||undefined},
   "mainEntity":{"@type":"ItemList","numberOfItems":n,"itemListElement":x.ids.map((id,i)=>({"@type":"ListItem","position":i+1,"name":caseById[id].name,"url":BASE+'/case/'+id+'.html'}))}},
  crumbs([['首頁',BASE+'/'],['議題',BASE+'/issues.html'],[x.zh,url]])]};
 return shell(x.zh+'：台灣議題藝術實踐案例（'+n+' 筆）','台灣以「'+x.zh+'」為議題的藝術實踐案例 '+n+' 筆，含相關名詞與教學方法'+(x.en?'（'+x.en+' — issue-based art in Taiwan）':'')+'。',url,body,jsonld);
}
function issuesIndex(){
 const items=issueList.map(x=>'<li><a class="t" href="'+BASE+'/issue/'+x.slug+'.html">'+esc(x.zh)+'</a> <span class="d">'+x.ids.length+' 筆案例'+(x.en?'・'+esc(x.en):'')+'</span></li>').join('\n');
 return shell('社會議題','以社會議題進入台灣議題藝術實踐案例：地方記憶、環境、都市發展、海洋、原住民族文化、轉型正義等 '+issueList.length+' 個議題（Social issues in issue-based art in Taiwan）。',BASE+'/issues.html',
  '<div class="crumb"><a href="'+BASE+'/">首頁</a></div><h1>社會議題</h1><p class="sub">共 '+issueList.length+' 個議題</p><p>從你關心的社會議題出發，找到台灣各地相關的藝術實踐案例、名詞與教學方法。一個案例可能同時屬於多個議題。</p><ul class="list">'+items+'</ul>',
  indexLd('社會議題',BASE+'/issues.html',issueList.map(x=>[x.zh,BASE+'/issue/'+x.slug+'.html'])));
}
function glossaryIndex(){
 let html='';
 for(const g of ['A','B','C','D']){const inG=terms.filter(t=>t.g===g);if(!inG.length)continue;
  html+=`<h2>${esc(GRP[g]||g)}</h2><ul class="list">`+inG.map(t=>`<li><a class="t" href="${BASE}/term/${esc(t.id)}.html">${esc(t.zh)}</a>${t.en?` <span class="d">${esc(t.en)}</span>`:''}<div class="d">${esc(t.short||'')}</div></li>`).join('')+'</ul>';}
 const ung=terms.filter(t=>!['A','B','C','D'].includes(t.g));
 if(ung.length)html+='<h2>其他</h2><ul class="list">'+ung.map(t=>`<li><a class="t" href="${BASE}/term/${esc(t.id)}.html">${esc(t.zh)}</a><div class="d">${esc(t.short||'')}</div></li>`).join('')+'</ul>';
 return shell('名詞解釋','台灣議題藝術與藝術實踐的詞彙與概念：藝術實踐類型、創作與研究方法、議題與社會背景、藝術教育相關用語（Glossary of issue-based art）。',BASE+'/glossary.html',
  `<div class="crumb"><a href="${BASE}/">首頁</a></div><h1>名詞解釋</h1><p class="sub">共 ${terms.length} 條名詞</p>${html}`,
  indexLd('名詞解釋',BASE+'/glossary.html',terms.map(t=>[t.zh,BASE+'/term/'+t.id+'.html'])));
}
function methodsIndex(){
 const items=methods.map(m=>`<li><a class="t" href="${BASE}/method/${esc(m.id)}.html">${esc((m.zh||{}).n||m.id)}</a><div class="d">${esc((m.zh||{}).def||'')}</div></li>`).join('\n');
 return shell('教學方法','從台灣議題藝術案例萃取、可遷移的藝術教育與帶領方法，供教師與藝術實踐者參考（Art education methods from Taiwan）。',BASE+'/methods.html',
  `<div class="crumb"><a href="${BASE}/">首頁</a></div><h1>教學方法</h1><p class="sub">共 ${methods.length} 種方法</p><ul class="list">${items}</ul>`,
  indexLd('教學方法',BASE+'/methods.html',methods.map(m=>[(m.zh||{}).n||m.id,BASE+'/method/'+m.id+'.html'])));
}

// clean old generated static (do NOT touch index.html/.nojekyll/README)
for(const d of ['case','term','method','issue']) fs.rmSync(path.join(docsDir,d),{recursive:true,force:true});
for(const f of ['cases.html','glossary.html','methods.html','issues.html','sitemap.xml']) fs.rmSync(path.join(docsDir,f),{force:true});
fs.mkdirSync(path.join(docsDir,'case'),{recursive:true});
fs.mkdirSync(path.join(docsDir,'term'),{recursive:true});
fs.mkdirSync(path.join(docsDir,'method'),{recursive:true});
fs.mkdirSync(path.join(docsDir,'issue'),{recursive:true});
const urls=[BASE+'/'];
for(const c of cases){fs.writeFileSync(path.join(docsDir,'case',c.id+'.html'),casePage(c));urls.push(BASE+'/case/'+c.id+'.html');}
for(const t of terms){fs.writeFileSync(path.join(docsDir,'term',t.id+'.html'),termPage(t));urls.push(BASE+'/term/'+t.id+'.html');}
for(const m of methods){fs.writeFileSync(path.join(docsDir,'method',m.id+'.html'),methodPage(m));urls.push(BASE+'/method/'+m.id+'.html');}
for(const x of issueList){fs.writeFileSync(path.join(docsDir,'issue',x.slug+'.html'),issuePage(x));urls.push(BASE+'/issue/'+x.slug+'.html');}
fs.writeFileSync(path.join(docsDir,'issues.html'),issuesIndex());urls.push(BASE+'/issues.html');
fs.writeFileSync(path.join(docsDir,'cases.html'),casesIndex());urls.push(BASE+'/cases.html');
fs.writeFileSync(path.join(docsDir,'glossary.html'),glossaryIndex());urls.push(BASE+'/glossary.html');
fs.writeFileSync(path.join(docsDir,'methods.html'),methodsIndex());urls.push(BASE+'/methods.html');

// ---- English landing page /en/ ----
function enShell(title,desc,canonical,body){
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${FAVICONS}
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canonical)}">
<link rel="alternate" hreflang="zh-Hant" href="${BASE}/"><link rel="alternate" hreflang="en" href="${esc(canonical)}"><link rel="alternate" hreflang="x-default" href="${BASE}/">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Issue-based Art and Education in Taiwan">${ogExtra(title,desc,canonical,'en','Issue-based Art and Education in Taiwan')}
${ld({"@context":"https://schema.org","@graph":[{"@type":"CollectionPage","name":title,"url":canonical,"inLanguage":"en","isPartOf":WEBSITE}]})}
${FONTS}<style>${CSS}</style></head><body>
<header class="topband"><div class="in"><a class="site" href="${BASE}/en/">Issue-based Art and Education in Taiwan</a>
<nav><a href="${BASE}/cases.html" hreflang="zh-Hant" lang="zh-Hant">中文</a><a href="${BASE}/">Interactive site</a></nav></div></header>
<main class="wrap">${body}
<footer>Content written by this project is licensed CC BY-SA 4.0; the original reports cited by each case belong to their publishers. <a href="https://joanpan007-alt.github.io/">Taiwan Issue-Based Art and Education Platform</a></footer></main></body></html>`;}
function enIndex(){
 const cs=cases.filter(c=>(ce[c.id]||{}).name).map(c=>`<li><a class="t" href="${BASE}/case/${esc(c.id)}.html">${esc(ce[c.id].name)}</a> <span class="d">${esc([ce[c.id].place,ce[c.id].year].filter(Boolean).join(', '))}</span><div class="d">${esc(firstSentence(ce[c.id].summary||''))}</div></li>`).join('\n');
 const ts=terms.filter(t=>t.en).map(t=>`<li><a class="t" href="${BASE}/term/${esc(t.id)}.html">${esc(t.en)}</a> <span class="d">${esc(t.zh)}</span></li>`).join('\n');
 const ms=methods.filter(m=>(m.en||{}).n).map(m=>`<li><a class="t" href="${BASE}/method/${esc(m.id)}.html">${esc(m.en.n)}</a></li>`).join('\n');
 return enShell('Issue-based Art and Education in Taiwan | Taiwan Issue-based Art Cases','A database of Taiwanese issue-based art practice and art education: community art, socially engaged art, public art and teaching methods, organised by social issue. Each case lists sources and verification status.',BASE+'/en/',
 `<h1>Issue-based Art and Education in Taiwan</h1><p>A database of Taiwanese issue-based art practice and art education cases, with a glossary and teaching methods. Summaries are rewritten by AI from public reports and reviewed by a person; every case links to its sources. Most case pages are in Traditional Chinese with an English section.</p><h2>Cases</h2><ul class="list">${cs}</ul><h2>Glossary</h2><ul class="list">${ts}</ul><h2>Teaching methods</h2><ul class="list">${ms}</ul>`);
}
fs.rmSync(path.join(docsDir,'en'),{recursive:true,force:true});
fs.mkdirSync(path.join(docsDir,'en'),{recursive:true});
fs.writeFileSync(path.join(docsDir,'en','index.html'),enIndex());urls.push(BASE+'/en/');
fs.writeFileSync(path.join(docsDir,'robots.txt'),'User-agent: *\nAllow: /\n\nSitemap: '+BASE+'/sitemap.xml\n');
// ---- 給 AI 讀的純文字版：llms.txt（索引）、llms-full.txt（中文全文）、llms-full-en.txt（English full text）----
// 刻意不輸出內部欄位：editNote、story、ibaeContext、ibaeOrigin（公開版不放編輯備註）。
// 中英文拆成兩檔：合在一起約 100 萬位元組，超過多數 AI 一次能讀的量。
const joinZ=a=>arr(a).join('、');
const pl=v=>Array.isArray(v)?v.join('\n\n'):String(v||'');
function txtCase(c,lang){
 const e=ce[c.id]||{}, L=[];
 if(lang==='zh'){
  L.push(`## ${c.id.toUpperCase()} ${c.name}`,`- 網址：${BASE}/case/${c.id}.html`,`- 查證狀態：${c.status||''}`,
   `- 地點與年份：${[c.city,c.place].filter(Boolean).join('・')}${c.year?'（'+c.year+'）':''}`);
  if(c.creator)L.push(`- 團隊／主辦：${c.creator}`);
  L.push(`- 議題：${joinZ(c.issue)}`,`- 藝術形式：${joinZ(c.form)}`,`- 實踐方式：${joinZ(c.practice)}`,`- 對象：${joinZ(c.audience)}`,'');
  L.push('### 計畫簡介',pl(c.summary),'');
  if(c.selfDesc)L.push('### 來源怎麼說',pl(c.selfDesc),'');
  if(c.pedagogicalInsight)L.push('### 教育借鏡',pl(c.pedagogicalInsight),'');
  if((c.techniques||[]).length)L.push('### 操作手法',...c.techniques.map(t=>'- '+t.t),'');
  if(c.statusWhy)L.push('### 查證說明',pl(c.statusWhy),'');
  if((c.sources||[]).length)L.push('### 資料來源',...c.sources.map(s=>`- ${s[0]}${s[2]?'（官方）':''}：${s[1]}`),'');
 }else if(e.summary){
  L.push(`## ${c.id.toUpperCase()} ${e.name||c.name}`,`- URL: ${BASE}/case/${c.id}.html`,`- Status: ${c.status==='已查證'?'Verified':'Pending verification'}`,
   `- Place and year: ${[e.place,e.year].filter(Boolean).join(', ')}`);
  if(e.creator)L.push(`- Team / organiser: ${e.creator}`);
  L.push('','### Summary',pl(e.summary),'');
  if(e.selfDesc)L.push('### What the sources say',pl(e.selfDesc),'');
  if(e.pedagogicalInsight)L.push('### Takeaways for teaching',pl(e.pedagogicalInsight),'');
  const et=(c.techniques||[]).filter(t=>t.te);if(et.length)L.push('### Techniques',...et.map(t=>'- '+t.te),'');
  if(e.why)L.push('### Verification note',pl(e.why),'');
  if((c.sources||[]).length)L.push('### Sources (original titles and links)',...c.sources.map(s=>`- ${trunc(s[0],160)}: ${s[1]}`),'');
 }
 return L.join('\n');
}
function txtTerm(t,lang){
 const en=te[t.id]||{}, L=[];
 if(lang==='zh'){
  const src=(t.src||[]).map(k=>S[k]).filter(Boolean).map(s=>`- ${s[0]}：${s[1]}`);
  L.push(`## 名詞：${t.zh}${t.en?'（'+t.en+'）':''}`,`- 網址：${BASE}/term/${t.id}.html`);
  if(t.g&&GRP[t.g])L.push(`- 分類：${GRP[t.g]}`);
  if((t.rel||[]).length)L.push(`- 相關名詞：${t.rel.map(id=>termById[id]?termById[id].zh:'').filter(Boolean).join('、')}`);
  if((t.cases||[]).length)L.push(`- 相關案例：${t.cases.map(id=>id.toUpperCase()).join('、')}`);
  L.push('',t.short||'','',pl(t.long),'');
  if(src.length)L.push('### 學理來源',...src,'');
 }else if(en.short||en.long){
  L.push(`## Term: ${t.en||t.zh} (${t.zh})`,`- URL: ${BASE}/term/${t.id}.html`);
  if((t.cases||[]).length)L.push(`- Related cases: ${t.cases.map(id=>id.toUpperCase()).join(', ')}`);
  L.push('',en.short||'','',pl(en.long),'');
 }
 return L.join('\n');
}
function txtMethod(m,lang){
 const zh=m.zh||{}, en=m.en||{}, L=[];
 if(lang==='zh'){
  L.push(`## 教學方法：${zh.n||m.id}`,`- 網址：${BASE}/method/${m.id}.html`);
  if((m.cases||[]).length)L.push(`- 使用此方法的案例：${m.cases.map(id=>id.toUpperCase()).join('、')}`);
  L.push('',zh.def||'','');
  if((zh.how||[]).length)L.push('### 怎麼帶',...zh.how.map((h,i)=>`${i+1}. ${h}`),'');
  if(zh.fit)L.push('### 適用',zh.fit,'');
 }else if(en.n){
  L.push(`## Teaching method: ${en.n}`,`- URL: ${BASE}/method/${m.id}.html`);
  if((m.cases||[]).length)L.push(`- Cases using this method: ${m.cases.map(id=>id.toUpperCase()).join(', ')}`);
  L.push('',en.def||'','');
  if((en.how||[]).length)L.push('### How to run it',...en.how.map((h,i)=>`${i+1}. ${h}`),'');
  if(en.fit)L.push('### Fits',en.fit,'');
 }
 return L.join('\n');
}
const TODAY=new Date().toISOString().slice(0,10);
const COUNTS=`${cases.length} 筆案例、${terms.length} 條名詞、${methods.length} 種教學方法`;
const HEAD_ZH=`# ${SITE}\n\n> 以議題為入口，收錄台灣社區藝術、社會參與式藝術、公共藝術與藝術教育的實踐案例資料庫，含案例、名詞解釋與教學方法。\n\n`;
const NOTES_ZH=[
 '- 案例簡介由 AI 自公開報導初步整理、經人工審核，為改寫而非原文照錄；每則案例均附原始來源網址。',
 '- 每個案例標有查證狀態（已查證／待查證）；「待查證」代表新收錄、尚待擴充查證，或目前只有單一來源。資料以線上平台為準。',
 '- 語言：繁體中文為主；英文版另見 llms-full-en.txt。',
 `- 授權：本計畫自行撰寫的內容採 CC BY-SA 4.0（${LICENSE_URL}），再利用須標示來源；各案例所引用的原始報導與官方頁面，著作權屬各該媒體或作者，不在此授權範圍內。`,
 `- 網站首頁：${ROOT}　平台入口：${BASE}/　更新日期：${TODAY}`].join('\n');
const HEAD_EN=`# Issue-based Art and Education in Taiwan (English full text)\n\n> A database of Taiwanese practice cases in community art, socially engaged art, public art and arts education, organised by social issue, with a glossary and teaching methods.\n\n`;
const NOTES_EN=[
 '- Case summaries were first compiled by AI from public web reports and then reviewed by a person. They are rewritten, not copied from the original reports, and every case links to its sources.',
 '- Each case has a verification status. "Pending verification" means newly added and awaiting expansion, or currently supported by a single source. The live platform is the source of truth.',
 '- This is the English version. The full Traditional Chinese text is in llms-full.txt.',
 `- Licence: the project's own writing is CC BY-SA 4.0 (${LICENSE_URL}); attribution required. The original reports and official pages the cases cite belong to their publishers and are not covered by this licence.`,
 `- Site: ${ROOT}  Platform: ${BASE}/  Updated: ${TODAY}`].join('\n');
const sec=(h,items)=>`\n---\n\n# ${h}\n\n`+items.join('\n---\n\n');
fs.writeFileSync(path.join(docsDir,'llms-full.txt'),
 HEAD_ZH+NOTES_ZH+`\n- 內容統計：${COUNTS}\n`
 +sec(`案例（${cases.length}）`,cases.map(c=>txtCase(c,'zh')))
 +sec(`名詞解釋（${terms.length}）`,terms.map(t=>txtTerm(t,'zh')))
 +sec(`教學方法（${methods.length}）`,methods.map(m=>txtMethod(m,'zh')))+'\n');
fs.writeFileSync(path.join(docsDir,'llms-full-en.txt'),
 HEAD_EN+NOTES_EN+`\n- Contents: ${cases.length} cases, ${terms.length} terms, ${methods.length} teaching methods\n`
 +sec(`Cases (${cases.length})`,cases.map(c=>txtCase(c,'en')).filter(Boolean))
 +sec(`Glossary (${terms.length})`,terms.map(t=>txtTerm(t,'en')).filter(Boolean))
 +sec(`Teaching methods (${methods.length})`,methods.map(m=>txtMethod(m,'en')).filter(Boolean))+'\n');
fs.writeFileSync(path.join(docsDir,'llms.txt'),
 HEAD_ZH+NOTES_ZH+`\n\n## 全部內容（純文字，一次讀完）\n\n- [中文全文](${BASE}/llms-full.txt)：${COUNTS}，約 ${Math.round(fs.statSync(path.join(docsDir,'llms-full.txt')).size/1024)} KB\n- [English full text](${BASE}/llms-full-en.txt)：same content in English\n\n## 索引頁\n\n- [案例資料庫](${BASE}/cases.html)\n- [名詞解釋](${BASE}/glossary.html)\n- [教學方法](${BASE}/methods.html)\n- [網站地圖](${BASE}/sitemap.xml)\n\n## 案例\n\n`
 +cases.map(c=>`- [${c.name}](${BASE}/case/${c.id}.html)：${[c.city,c.year].filter(Boolean).join('・')}`).join('\n')
 +`\n\n## 社會議題\n\n`+issueList.map(x=>`- [${x.zh}](${BASE}/issue/${x.slug}.html)：${x.ids.length} 筆案例`).join('\n')
 +`\n\n## 名詞解釋\n\n`+terms.map(t=>`- [${t.zh}](${BASE}/term/${t.id}.html)：${trunc(t.short||'',60)}`).join('\n')
 +`\n\n## 教學方法\n\n`+methods.map(m=>`- [${(m.zh||{}).n||m.id}](${BASE}/method/${m.id}.html)`).join('\n')+'\n');
const now=TODAY;
fs.writeFileSync(path.join(docsDir,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>`  <url><loc>${u}</loc><lastmod>${lmFor(u)}</lastmod></url>`).join('\n')+'\n</urlset>\n');

// ---- 首頁（SPA）的 SEO 強化：對 docs/index.html 做「可重複執行」的注入 ----
// 每日同步會先用線上平台覆蓋 docs/index.html，再執行本腳本，所以這裡必須是冪等的（用標記區塊，重跑先清掉舊區塊）。
// 只加 <head> 資料與 #app 內的靜態後備內容；JS 載入後 route() 會以 innerHTML 取代 #app，互動版外觀不變。
(function injectHome(){
 const f=path.join(docsDir,'index.html'); if(!fs.existsSync(f))return;
 let h=fs.readFileSync(f,'utf8');
 const T_ZH='台灣議題本位藝術與教育平台｜台灣議題藝術實踐案例資料庫';
 const T_EN='Taiwan Issue-Based Art and Education Platform | Taiwan Issue-based Art Cases';
 const D_ZH='台灣議題藝術實踐案例資料庫：收錄台灣各地以社會議題為本的社區藝術、社會參與式藝術、公共藝術與藝術教育案例，並整理名詞與藝術教育教學方法。每案附來源與查證狀態。';
 const strip=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b);if(i>-1&&j>i)h=h.slice(0,i)+h.slice(j+b.length);};
 strip('<!--seo-head-start-->','<!--seo-head-end-->');
 strip('<!--seo-main-start-->','<!--seo-main-end-->');
 if(!/<\/head>/.test(h)||!/<main id="app" tabindex="-1">\s*<\/main>/.test(h)){console.log('inject home: structure not found, skipped');return;}
 h=h.replace(/<title>[^<]*<\/title>/g,'').replace(/<meta name="description" content="[^"]*">/g,'');
 const ldHome={"@context":"https://schema.org","@graph":[
  {"@type":"WebSite","name":SITE,"alternateName":["Taiwan Issue-Based Art and Education Platform","台灣議題藝術平台","台灣議題藝術實踐","台灣議題藝術","Issue-based Art and Education in Taiwan","Taiwan Issue-based Art"],"url":BASE+'/',"inLanguage":["zh-Hant","en"]},
  {"@type":"Dataset","name":SITE+'（案例、名詞與教學方法資料集）',"description":D_ZH+'平台自行撰寫的內容採 CC BY-SA 4.0；各案例引用的原始報導著作權屬原媒體，不在此授權內。',"url":BASE+'/',"inLanguage":["zh-Hant","en"],"isAccessibleForFree":true,"license":LICENSE_URL,"dateModified":maxLM(),
   "creator":{"@type":"Organization","name":SITE,"url":BASE+'/'},
   "keywords":["台灣議題藝術","藝術實踐","藝術教育","社區藝術","社會參與式藝術","Issue-based art","Taiwan art education"],
   "distribution":[{"@type":"DataDownload","encodingFormat":"application/json","name":"案例資料 cases.json","contentUrl":"https://raw.githubusercontent.com/joanpan007-alt/taiwan-issue-art-education/main/data/cases.json"},{"@type":"DataDownload","encodingFormat":"text/plain","name":"全文（中文）","contentUrl":BASE+'/llms-full.txt'},{"@type":"DataDownload","encodingFormat":"text/plain","name":"Full text (English)","contentUrl":BASE+'/llms-full-en.txt'}]}]};
 const head='<!--seo-head-start-->'
  +'<title>'+esc(T_ZH)+'</title><meta name="description" content="'+esc(D_ZH)+'"><link rel="canonical" href="'+BASE+'/">'
  +'<link rel="alternate" hreflang="zh-Hant" href="'+BASE+'/"><link rel="alternate" hreflang="en" href="'+BASE+'/en/"><link rel="alternate" hreflang="x-default" href="'+BASE+'/">'
  +'<meta property="og:title" content="'+esc(T_ZH)+'"><meta property="og:description" content="'+esc(D_ZH)+'"><meta property="og:type" content="website"><meta property="og:site_name" content="'+esc(SITE)+'"><meta property="og:url" content="'+BASE+'/">'+ogExtra(T_ZH,D_ZH,BASE+'/','zh_TW',SITE).replace(/<meta property="og:url"[^>]*>/,'')
  +ld(ldHome)+'<!--seo-head-end-->';
 h=h.replace('</head>',()=>head+'</head>');
 // JS 會在每次渲染把 document.title 改回短站名；改成與 <head> 一致的較完整標題，讓執行 JS 的爬蟲也看到
 const oldT='document.title=lang==="en"?"Taiwan Issue-Based Art and Education Platform":"台灣議題本位藝術與教育平台"';
 if(h.includes(oldT))h=h.replace(oldT,()=>'document.title=lang==="en"?"'+T_EN+'":"'+T_ZH+'"');
 const li=(u,t,d)=>'<li><a href="'+u+'">'+esc(t)+'</a>'+(d?' <span>'+esc(d)+'</span>':'')+'</li>';
 const main='<!--seo-main-start--><h1>'+esc(SITE)+'</h1>'
  +'<p>台灣議題藝術實踐案例資料庫：以社會議題為入口，收錄台灣各地的社區藝術、社會參與式藝術、公共藝術與藝術教育案例，並整理相關名詞與藝術教育的教學方法。目前共 '+cases.length+' 筆案例、'+terms.length+' 條名詞、'+methods.length+' 種教學方法。案例簡介由 AI 自公開報導整理、經人工審核，每案附原始來源與查證狀態（已查證／待查證）。</p>'
  +'<p>平台最近更新日：'+maxLM()+'（平台上最近一次有內容變動的日期；每個案例頁另標各自的平台更新日）。內容授權：平台自行撰寫的內容採 <a href="'+LICENSE_URL+'">CC BY-SA 4.0</a>；案例引用的原始報導不在此授權範圍。</p>'
  +'<h2>入口</h2><ul>'
  +li('https://joanpan007-alt.github.io/','台灣議題本位藝術與教育平台入口｜Taiwan Issue-Based Art and Education Platform')
  +li(BASE+'/cases.html','案例資料庫（全部案例列表）')+li(BASE+'/issues.html','社會議題（'+issueList.length+' 個議題專頁）')+li(BASE+'/glossary.html','名詞解釋')+li(BASE+'/methods.html','教學方法')
  +li(BASE+'/en/','English: Issue-based Art and Education in Taiwan')+li(BASE+'/llms.txt','llms.txt（給 AI 的資源索引）')+li(BASE+'/llms-full.txt','全文純文字（中文）')+li(BASE+'/llms-full-en.txt','Full text (English)')+li(BASE+'/sitemap.xml','網站地圖')
  +li('https://github.com/joanpan007-alt/taiwan-issue-art-education','GitHub：結構化資料（JSON）')+'</ul>'
  +'<h2>社會議題（'+issueList.length+'）</h2><ul>'+issueList.map(x=>li(BASE+'/issue/'+x.slug+'.html',x.zh,x.ids.length+' 筆案例')).join('')+'</ul>'
  +'<h2>案例（'+cases.length+'）</h2><ul>'+cases.map(c=>li(BASE+'/case/'+c.id+'.html',c.name,[c.city,c.year].filter(Boolean).join('・'))).join('')+'</ul>'
  +'<h2>名詞解釋（'+terms.length+'）</h2><ul>'+terms.map(t=>li(BASE+'/term/'+t.id+'.html',t.zh,t.en||'')).join('')+'</ul>'
  +'<h2>教學方法（'+methods.length+'）</h2><ul>'+methods.map(m=>li(BASE+'/method/'+m.id+'.html',(m.zh||{}).n||m.id,'')).join('')+'</ul><!--seo-main-end-->';
 h=h.replace(/<main id="app" tabindex="-1">\s*<\/main>/,()=>'<main id="app" tabindex="-1">'+main+'</main>');
 fs.writeFileSync(f,h);console.log('inject home: ok');
})();
fs.writeFileSync(LM_FILE,'{"version":1,"note":"內容指紋與平台更新日；由 scripts/gen_static.js 維護，勿手動修改。指紋不含 editNote。","updated":"'+TPE+'","items":{\n'+Object.keys(LM_NEW).sort().map(k=>JSON.stringify(k)+':'+JSON.stringify(LM_NEW[k])).join(',\n')+'\n}}\n');
console.log('gen_static: cases',cases.length,'terms',terms.length,'methods',methods.length,'| total urls',urls.length,'-> '+docsDir);

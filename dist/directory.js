'use strict';
const markets={'1':'深圳主板','2':'上海主板','3':'香港','6':'深圳创业板',US:'美国 SEC'};
const marketUrls={'1':'https://zh.wikipedia.org/wiki/深圳证券交易所主板上市公司列表','2':'https://zh.wikipedia.org/wiki/上海证券交易所主板上市公司列表','3':'https://zh.wikipedia.org/wiki/香港交易所上市公司列表','6':'https://zh.wikipedia.org/wiki/深圳证券交易所创业板上市公司列表',US:'https://www.sec.gov/files/company_tickers.json'};
const venue=r=>r[0].startsWith('US')?'US':r[2];
const stockCode=r=>venue(r)==='US'?r[2]+' · CIK '+r[0].slice(2):r[0];
const stockId=new Map(LISTINGS.map(r=>[r[0],r]));
const indexed=LISTINGS.map(r=>[r,norm(r[1]+' '+r[0]+' '+r[3]+' '+stockCode(r))]);
function findStocks(t,market=''){
 const key=norm(t),result=[],exact=[];
 for(const [row,query] of indexed){
  if(market&&venue(row)!==market)continue;
  if(!key){result.push(row);continue}
  if(!query.includes(key))continue;
  if([row[0],row[1],row[3],row[0].slice(2),...stockCode(row).split(' ')].map(norm).includes(key))exact.push(row);else result.push(row)
 }
 return exact.concat(result)
}
function stockTile(row){
 return '<button class="panel tile" data-stock="'+row[0]+'"><strong>'+esc(row[1])+'</strong><small>'+markets[venue(row)]+' · '+esc(stockCode(row))+'</small></button>'
}
function dropdown(attrs,choices,selected){
 return '<select '+attrs+'>'+Object.entries(choices).map(([k,v])=>'<option value="'+k+'" '+(k===selected?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'
}
function sectionSearch(placeholder,term){
 return '<form id="secondary"><input id="subq" type="search" aria-label="'+placeholder+'" placeholder="'+placeholder+'" maxlength="75" value="'+esc(term)+'"><button>筛选</button></form>'
}
function paging(n,p,size){
 return '<div class="row pagination"><button data-pg="'+(p-1)+'" '+(p<=0?'disabled':'')+'>上一页</button> <span>第 '+(p+1)+' / '+Math.max(1,Math.ceil(n/size))+' 页</span> <button data-pg="'+(p+1)+'" '+((p+1)*size>=n?'disabled':'')+'>下一页</button></div>'
}
function grid(which,t='',filter='',p=0){
 const isStock=which==='companies', label=isStock?'公司目录':'新闻线索';
 const rows=isStock?findStocks(t,filter):findLeads(t).filter(g=>!filter||(filter==='other'?g.topics.length===0:g.topics.includes(filter)));
 const size=isStock?32:18;const start=p*size;
 const options=isStock?{'':'所有来源',...markets}:{'':'所有类别',...categories,other:'主题待分'};
 const state=INBOX.feeds.map(([n,a,b])=>n+' '+(a===null?'暂不可用':b+' / '+a+' 条匹配')).join(' · ');
 const info=isStock?'按证券代码或 SEC 注册编号检索，含历史名称、退市和跨市场记录。目录收录不代表存在争议。':'标题经自动筛选和去重，可能同名或误判。下列线索不参与评分，不等于已核实事件。';
 const status=isStock?'<details><summary>目录来源及说明</summary><p>'+Object.entries(markets).map(([k,v])=>ext(marketUrls[k],v)).join(' · ')+'</p><small>2026-12-29 的部分目录快照。沪深港名称和代码摘取自中文维基百科对应列表，已清理格式并补充简体检索，贡献者及历史见原条目。'+ext('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')+'。美国公司数据来自 SEC。</small></details>':'<div class="small">'+(INBOX.updated?'最近'+(INBOX.feeds[0]?.[0]==='JSON'?'导入':'抓取')+' · '+esc(INBOX.updated.replace('T',' ').replace('Z',' UTC'))+' · '+esc(state):'还没有抓取记录')+'</div>';
 page.innerHTML='<section class="panel"><div class="bar"><h2>'+label+' · '+rows.length.toLocaleString()+'</h2>'+dropdown('id="filter" aria-label="选择范围"',options,filter)+'</div><p>'+info+'</p>'+status+sectionSearch(isStock?'公司名称、代码或注册编号':'新闻标题、来源或档案名称',t)+'</section><div class="'+(isStock?'directory':'panel terms')+'">'+(rows.slice(start,start+size).map(isStock?stockTile:leadCard).join('')||'<p>没有匹配的记录。</p>')+'</div>'+paging(rows.length,p,size);
 const redraw=(next=0)=>grid(which,$('#subq').value.trim(),$('#filter').value,next);
 $('#secondary').onsubmit=e=>{e.preventDefault();redraw()};
 $('#filter').onchange=()=>redraw();
 page.querySelectorAll('[data-pg]').forEach(b=>b.onclick=()=>{grid(which,t,filter,Number(b.dataset.pg));window.scrollTo(0,0)})
}
function leadCard(g){
 const tags=g.topics.map(k=>'<span class="type">'+categories[k]+'</span>').join('')||'<span class="type">主题待分</span>';
 const sources=g.urls.map(u=>ext(u,new URL(u).hostname)).join(' · ');
 return '<article class="event"><div class="tags"><small>'+esc(g.date)+'</small>'+tags+'</div><h3>'+esc(g.title)+'</h3><div class="sources">'+sources+'</div>'+(g.mentions.length?'<div class="names"><small>标题匹配</small>'+g.mentions.filter(id=>ids.includes(id)).map(id=>goBtn(id)).join('')+'</div>':'')+'</article>'
}
function findLeads(t){
 if(!t)return INBOX.groups;
 const key=norm(t),matches=findIds(t);
 return INBOX.groups.filter(g=>norm(g.title+' '+g.urls.join(' ')).includes(key)||g.mentions.some(id=>matches.includes(id)))
}
function stockPage(id){
 const r=stockId.get(id);if(!r)return grid('companies');
 const market=venue(r),sec=market==='US';
 const alias=sec?r[1].replace(/\b(inc|corp|holdings?|ltd|plc|co|company|corporation)\b.*/i,'').trim():r[1];
 const possible=ids.filter(i=>[E[i][0],E[i][1]].map(norm).includes(norm(alias))||sec&&r[2].split(' ').some(x=>E[i][3]?.split(' ').includes(x)));
 const url=sec?'https://www.sec.gov/edgar/browse/?CIK='+r[0].slice(2):marketUrls[market];
 const label=alias.replace(/[\s-]+(?:SW|W|S|B)$/i,'').trim();
 const tokens=[r[1],label,r[3]].map(norm).filter(k=>k.length>=(/[\u3400-\u9fff]/.test(k)?2:4));
 const leads=INBOX.groups.filter(g=>tokens.some(k=>norm(g.title).includes(k)));
 page.innerHTML='<div class="panel"><div class="bar"><h1>'+esc(r[1])+'</h1><span class="type">目录记录 · 未评分</span></div><p>'+markets[market]+' · '+esc(stockCode(r))+' '+esc(r[3])+'</p>'+ext(url,'查看目录来源')+'<div class="note">此条目只提供名称与代码。不能按同名、上市或投资关系认定主体涉及争议。</div>'+(possible.length?'<div class="names terms">可能相关的独立档案 '+possible.map(i=>goBtn(i)).join('')+'</div>':'')+'</div>'+newsBlock(alias.length>2?alias:r[1]);
 if(leads.length)page.insertAdjacentHTML('beforeend','<section class="panel terms"><h2>本地标题匹配 · '+leads.length+'</h2><p class="small">名称匹配可能有误，不参与评分。</p>'+leads.slice(0,8).map(leadCard).join('')+'</section>');
}
function extras(t){
 const rows=findStocks(t),leads=findLeads(t);
 const list=(rows.length?'<section class="terms"><div class="bar"><h2>公司目录 · '+rows.length+'</h2><button class="textbtn" id="showStocks">查看匹配目录</button></div><div class="directory">'+rows.slice(0,4).map(stockTile).join('')+'</div></section>':'');
 const feed=leads.length?'<section class="panel terms"><div class="bar"><h2>新闻线索 · '+leads.length+'</h2><button class="textbtn" id="showLeads">查看全部匹配</button></div><p class="small">未经核实，不参与评分。</p>'+leads.slice(0,3).map(leadCard).join('')+'</section>':'';
 const mount=$('#extra');if(!mount)return;mount.innerHTML=list+feed;
 if($('#showStocks'))$('#showStocks').onclick=()=>navigate('companies',t);
 if($('#showLeads'))$('#showLeads').onclick=()=>navigate('leads',t);
}
$('#companies').onclick=()=>navigate('companies','');
$('#leads').onclick=()=>navigate('leads','');
document.addEventListener('click',e=>{const el=e.target.closest('[data-stock]');if(el)navigate('stock',el.dataset.stock)});
$('#foot').textContent='Trace · '+LISTINGS.length.toLocaleString()+' 条目录记录 · '+ids.length+' 个档案主体 · '+eventsDB.length+' 起事件 · '+L.length+' 条关系 · '+INBOX.groups.length+' 组新闻线索 · 未经人工复核';
route();

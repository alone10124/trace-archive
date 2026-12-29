'use strict';
const $=s=>document.querySelector(s), page=$('#page'), q=$('#q'), hints=$('#suggest');
const {entities:E,events:eventsDB,links:L,sources:S}=DB;
const categories={A:'共产主义思想',B:'中国共产党及相关人物',C:'主权、地区与相关政策',D:'华人及亚裔群体',E:'中国文化',F:'中国历史',G:'国家象征'};
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s·.&_-]/g,'');
const ids=Object.keys(E), people=r=>r[2].split(' '), direct=id=>eventsDB.filter(r=>people(r).includes(id));
const relations=id=>L.filter(l=>l.slice(0,2).includes(id)).map(([a,b,...rest])=>[a===id?b:a,...rest]);
const ext=(url,label)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
const src=k=>ext(S[k][1],S[k][0]);
function metrics(id){
 const rows=direct(id),publishers=new Set(rows.flatMap(r=>r[6].split(' ').map(k=>S[k][0].split('·')[0])));
 const scores=rows.map(r=>r[7]).filter(Number.isFinite);
 return [rows.length,relations(id).length,publishers.size?(publishers.size/(1+publishers.size)).toFixed(2):'—',scores.length?Math.max(...scores).toFixed(2):'—']
}
const goBtn=(id,txt=E[id][0])=>'<button class="textbtn" data-id="'+id+'">'+esc(txt)+'</button>';
const findIds=t=>ids.filter(id=>[E[id][0],E[id][1],E[id][3]||''].some(n=>norm(n).includes(norm(t))));
const findEvents=t=>eventsDB.filter(r=>norm([r[0],categories[r[1]],r[3],r[4],r[5]].join(' ')).includes(norm(t)));
function eventCard(r,related=false){
 const [date,cat,,name,desc,status,refs,score]=r;
 return '<article class="event"><div class="tags"><small>'+date+'</small><span class="type">'+cat+' · '+categories[cat]+'</span><span class="tag">'+status+'</span></div><h3>'+name+'</h3><div class="names">'+people(r).map(id=>goBtn(id)).join(' ')+'</div><p>'+desc+'</p><div class="sources"><small>来源</small>'+refs.split(' ').map(src).join('')+'</div>'+(related?'<div class="note">仅供查看关联方背景，不计入当前档案。</div>':Number.isFinite(score)?'<div class="note">规则参考分 '+score.toFixed(2)+' · 地图或地区标注争议且品牌已致歉。未人工复核。</div>':'')+'</article>'
}
function graph(id,ls){
 if(!ls.length)return '<p class="empty">暂未收录公开关系。</p>';
 const pos={1:[[188,184]],2:[[66,168],[310,168]],3:[[67,48],[309,48],[188,200]],4:[[66,43],[310,43],[66,193],[310,193]]}[ls.length];
 const x=188,y=ls.length===1?54:ls.length===2?60:114;
 let lines='',nodes='';
 ls.forEach(([other,type,yr],i)=>{
 const [a,b]=pos[i],cut=type.includes('终止'),color=cut?'#995421':'#306b67';
 lines+='<path d="M'+x+' '+y+' L'+a+' '+b+'" fill="none" stroke="'+(cut?'#cf9061':'#8abdb1')+'" stroke-width="2" '+(cut?'stroke-dasharray="5 4"':'')+'/>';
 nodes+='<g class="node" role="button" tabindex="0" aria-label="查看'+E[other][0]+'" data-id="'+other+'" transform="translate('+a+' '+b+')"><rect x="-63" y="-30" width="126" height="60" rx="12" fill="#fff" stroke="'+(cut?'#dfbda1':'#a2cfc4')+'"/><text y="-4" font-size="16" font-weight="600" fill="#1b393a">'+(E[other][0].length>7?E[other][0].slice(0,6)+'…':E[other][0])+'</text><text y="17" font-size="14" fill="'+color+'">'+type+'</text></g>';
 });
 return '<svg class="graph" viewBox="0 0 376 240" text-anchor="middle" aria-label="公开合作与回应关系图">'+lines+nodes+'<g transform="translate('+x+' '+y+')"><rect x="-63" y="-25" width="126" height="50" rx="12" fill="#164440"/><text y="6" font-size="17" font-weight="600" fill="#fff">'+E[id][0]+'</text></g></svg>'
}
function side(id){
 const ls=relations(id);
 return '<aside class="panel"><div class="bar"><h2>公开关系图</h2><small>仅显示直接关系</small></div>'+graph(id,ls)+ls.map(([other,type,yr,detail,key])=>'<div class="relation"><div class="bar">'+goBtn(other)+'<small>'+yr+' · '+type+'</small></div><div class="small">'+detail+' · '+src(key)+'</div></div>').join('')+'</aside>'
}
function newsBlock(term){
 return '<section class="panel" id="news"><div class="bar"><h2>近期新闻线索</h2><button class="primary" id="loadNews" data-term="'+esc(term)+'">查近期新闻</button></div><p class="small">点击后将查询词发送给 GDELT，搜索近 90 天的涉华报道。线索不参与评分。</p><div id="newsResults" aria-live="polite"></div></section>'
}
function profile(id,tab='direct'){
 const [cn,en,type]=E[id],ls=relations(id),rows=direct(id);
 const mentions=INBOX.groups.filter(g=>g.mentions.includes(id));
 const linked=eventsDB.filter(r=>!rows.includes(r)&&ls.some(([b])=>people(r).includes(b)));
 const stats=metrics(id),tabs=[['direct','直接事件',rows.length],['related','关联方事件',linked.length],['topics','七类分布','']];
 const info='<div class="note">关联方事件仅用于了解背景。联名、代言或同事关系不能证明双方持相同立场，合作时间也可能早于争议。</div>';
 let body=tab==='topics'?Object.entries(categories).map(([k,v])=>'<div class="bar relation"><span>'+k+' · '+v+'</span><small>'+rows.filter(r=>r[1]===k).length+' 起</small></div>').join(''):(tab==='related'?info:'')+((tab==='related'?linked:rows).map(r=>eventCard(r,tab==='related')).join('')||'<div class="empty">暂无此类记录。资料缺失不等于零分。</div>');
 page.innerHTML='<section class="panel top"><div class="title"><div class="avatar">'+esc(en.slice(0,2).toUpperCase())+'</div><div><div class="row"><h1>'+cn+'</h1><span class="type">'+type+'</span></div><small>'+esc(en)+'</small></div></div><div class="score">'+['直接事件','公开关系','报道覆盖','严重度参考'].map((n,i)=>'<div class="metric">'+(i>1?'<button class="help" data-method>'+n+'</button>':'<small>'+n+'</small>')+'<b>'+stats[i]+'</b></div>').join('')+'</div></section><div class="layout"><div><section class="panel"><div class="tabs">'+tabs.map(([k,n,v])=>'<button class="'+(k===tab?'active':'')+'" aria-pressed="'+(k===tab)+'" data-tab="'+k+'" data-for="'+id+'">'+n+' '+v+'</button>').join('')+'</div>'+body+'</section>'+(mentions.length?'<section class="panel terms"><div class="bar"><h2>标题提及 · '+mentions.length+'</h2><button class="textbtn" id="moreMentions">更多线索</button></div><p class="small">未经核实，不参与评分。</p>'+mentions.slice(0,2).map(leadCard).join('')+'</section>':'')+newsBlock(id==='hm'?'H&M':id==='nba'?'NBA':en)+'</div>'+side(id)+'</div>';
 if($('#moreMentions'))$('#moreMentions').onclick=()=>navigate('leads',cn);
}
function directory(term='',kind='',cat=''){
 let matches=term?findIds(term):ids, rows=term?findEvents(term):eventsDB;
 if(term)rows=eventsDB.filter(r=>rows.includes(r)||people(r).some(x=>matches.includes(x)));
 if(cat)rows=rows.filter(r=>r[1]===cat);
 if(kind)rows=rows.filter(r=>people(r).some(x=>E[x][2]===kind));
 matches=matches.filter(id=>(!kind||E[id][2]===kind)&&(!cat||rows.some(r=>people(r).includes(id))));
 const select=(key,opts,value)=>'<select aria-label="'+opts['']+'" id="'+key+'">'+Object.entries(opts).map(([v,n])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+n+'</option>').join('')+'</select>';
 page.innerHTML='<div class="bar"><h2>'+(term?'检索「'+esc(term)+'」':'全部档案')+'</h2><div class="row">'+select('kind',{'':'所有主体',品牌:'品牌',人物:'人物',机构:'机构'},kind)+select('cat',{'':'所有类别',...categories},cat)+'</div></div><div class="directory">'+matches.map(id=>'<button class="tile panel" data-id="'+id+'"><strong>'+E[id][0]+'</strong><small>'+esc(E[id][1])+'</small><small>'+direct(id).length+' 起事件 · '+relations(id).length+' 条关系</small></button>').join('')+'</div>'+((!rows.length&&!matches.length)?'<p>事件档案中暂无匹配记录。暂不评分。</p>':'')+(term?'<div id="extra"></div>'+newsBlock(term):'')+(rows.length?'<div class="panel terms"><h2>事件索引 · '+rows.length+'</h2>'+rows.map(r=>eventCard(r)).join('')+'</div>':'');
 if(term)extras(term);
 $('#kind').onchange=$('#cat').onchange=()=>directory(term,$('#kind').value,$('#cat').value)
}
function route(){
 hints.hidden=true;
 const args=new URLSearchParams(location.hash.slice(1)),id=args.get('id'),t=(args.get('q')||'').slice(0,75);
 q.value=t;
 if(args.has('stock')||args.has('companies')||args.has('leads')){
   if(args.has('stock'))stockPage(args.get('stock'));
   else {const key=args.has('companies')?'companies':'leads';grid(key,args.get(key).slice(0,75))}
   window.scrollTo(0,0);return
 }
 if(id==='all'||t)directory(t);else profile(ids.includes(id)?id:'nike');
 window.scrollTo(0,0)
}
function navigate(key,value){const h='#'+new URLSearchParams({[key]:value});if(h===location.hash)route();else location.hash=h}
function submit(){
 const t=q.value.trim();hints.hidden=true;
 if(!norm(t))return navigate('id','all');
 const idsFound=findIds(t),exact=idsFound.find(x=>E[x].slice(0,2).some(n=>norm(n)===norm(t)));
 const stocks=findStocks(t);
 if(exact||idsFound.length===1&&t.length>1)navigate('id',exact||idsFound[0]);
 else if(!idsFound.length&&stocks.length===1&&!findEvents(t).length)navigate('stock',stocks[0][0]);
 else navigate('q',t)
}
q.oninput=()=>{
 const t=q.value.trim();hints.hidden=!norm(t);
 if(hints.hidden)return;
 const popular=findIds(t).slice(0,4);
 hints.innerHTML=popular.map(id=>goBtn(id,E[id][0]+' · '+E[id][1])).join('')+findStocks(t).slice(0,5-popular.length).map(r=>'<button data-stock="'+r[0]+'">'+esc(r[1])+' · '+esc(stockCode(r))+'</button>').join('')+'<button data-search>搜索「'+esc(t)+'」的全部记录</button>';
};
$('form').onsubmit=e=>{e.preventDefault();submit()};
$('#all').onclick=()=>navigate('id','all');
$('#about').onclick=()=>$('#modal').showModal();$('#close').onclick=()=>$('#modal').close();
document.addEventListener('click',e=>{
 const node=e.target.closest('[data-id]');
 if(node){navigate('id',node.dataset.id);return}
 if(!e.target.closest('.searchBox'))hints.hidden=true;
 if(e.target.hasAttribute('data-tab'))profile(e.target.dataset.for,e.target.dataset.tab);
 if(e.target.hasAttribute('data-method'))$('#modal').showModal();
 if(e.target.hasAttribute('data-search'))navigate('q',q.value.trim());
 if(e.target.id==='loadNews')news(e.target);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hints.hidden=true;if(e.target.matches('.node')&&['Enter',' '].includes(e.key)){e.preventDefault();navigate('id',e.target.dataset.id)}});
$('#method').innerHTML='<h3>报道覆盖 · 0–1</h3><p>按直接事件来源的发布机构去重，数量为 n，覆盖值为 n ÷ (n + 1)。同一通讯社的转载合并计算。它仅反映本库收录量，与立场或行为严重程度无关。</p><h3>严重度参考 · 0–1</h3><p>取直接事件规则参考分的最大值。当前只为已收录的部分品牌地图或地区标注致歉案例提供示例参考分，赋 0.25。该数值是演示规则，不能据此认定动机。政治表态、报道热度及关联关系均不直接计分。</p><p>预留档位为 0（核实误传）、0.50（明确贬损）、0.75（严重群体侮辱）、1（鼓吹严重歧视或暴力）。首版没有人工复核，不自动判定这些档位。「—」表示依据不足。</p><h3>收录范围</h3><p>事件日期为相关报道或声明日期。分类 C 包含涉疆供应链、香港事件等地区议题，不表示当事人支持分裂。关联事件只追溯一层，同一事件只展示一次。</p><p>这是公开资料样本，未经人工复核。可点击每条出处查看原文，部分媒体可能需要订阅。</p>';
$('#foot').textContent='Trace  /  资料样本　·　'+ids.length+' 个主体　·　'+eventsDB.length+' 起事件　·　'+L.length+' 条公开关系　·　未经人工复核';
window.addEventListener('hashchange',route);

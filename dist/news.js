'use strict';
const newsCache=new Map();
function parseNews(payload){
 const found=[],seen=new Set();
 for(const article of (payload.articles||[])){
  try{
   const url=new URL(article.url),title=String(article.title||'').trim(),key=norm(title);
   if(!['http:','https:'].includes(url.protocol)||!key||seen.has(key)||seen.has(url.host+url.pathname))continue;
   seen.add(key);seen.add(url.host+url.pathname);
   found.push({title,url:url.href,host:url.hostname,date:String(article.seendate||'').slice(0,8).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')});
  }catch{}
 }
 return found;
}
async function news(btn){
 const box=$('#newsResults'),term=btn.dataset.term.replace(/[^\p{L}\p{N} &.·'-]/gu,' ').trim();
 const backup=ext('https://news.google.com/search?'+new URLSearchParams({q:term+' 中国 争议',hl:'zh-CN',gl:'US',ceid:'US:zh-Hans'}),'在 Google 新闻继续检索');
 if(!term){box.textContent='请输入品牌或公众人物名称。';return}
 const params=new URLSearchParams({query:'"'+term+'" (China OR Chinese OR Xinjiang OR Taiwan OR "Hong Kong")',mode:'artlist',format:'json',timespan:'90d',maxrecords:'25',sort:'datedesc'});
 btn.disabled=true;box.textContent='正在检索公开报道…';
 try{
  let cache=newsCache.get(term);
  if(!cache||Date.now()-cache.at>900000){
   const res=await fetch('https://api.gdeltproject.org/api/v2/doc/doc?'+params,{signal:AbortSignal.timeout(12000),credentials:'omit',referrerPolicy:'no-referrer'});
   if(!res.ok)throw Error('request');
   const payload=await res.json();if(!Array.isArray(payload.articles))throw Error('format');
   cache={at:Date.now(),results:parseNews(payload)};newsCache.set(term,cache);
  }
  const list=cache.results;
  box.innerHTML='<div class="note">查询词「'+esc(term)+'」 · '+list.length+' 条候选报道 · '+new Date(cache.at).toLocaleTimeString('zh-CN')+' 查询。关键词匹配可能包含同名或无关内容。</div>'+list.map(r=>'<div class="newsitem">'+ext(r.url,r.title)+'<small>'+esc(r.host)+' · '+esc(r.date)+'</small></div>').join('')+'<p>'+backup+'</p>';
 }catch{box.innerHTML='<p>暂时无法连接新闻服务，可能遇到限流或网络限制。本地档案仍可使用。</p>'+backup}
 finally{btn.disabled=false}
}

const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const cache={},callbacks={};
const doc={querySelector(k){return cache[k]??={value:"",innerHTML:"",dataset:{},querySelectorAll(){return []},insertAdjacentHTML(pos,html){this.innerHTML+=html}}},addEventListener(n,f){(callbacks[n]??=[]).push(f)}};
const ctx=vm.createContext({document:doc,window:{scrollTo(){},addEventListener(){}},location:{hash:''},console,URL,URLSearchParams,assert,AbortSignal});
const parts=[...fs.readFileSync('dist/index.html','utf8').matchAll(/<script src="(.*?)"><\/script>/g)];
const embedded=process.argv[2]?[...fs.readFileSync(process.argv[2],'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)]:null;
if(embedded)assert.equal(embedded.length,parts.length);
for(const [i,[,name]] of parts.entries())vm.runInContext(embedded?embedded[i][1]:fs.readFileSync('dist/'+name,'utf8'),ctx,{filename:name});
const suite=fs.readFileSync(__filename,'utf8').split('//__C'+'HECKS__')[1];
vm.runInContext('(async()=>{'+suite.split('*/')[0]+'})()',ctx).catch(e=>{console.error(e);process.exitCode=1});
/*
//__CHECKS__
assert(page.innerHTML.includes('耐克'));
assert(LISTINGS.length>=10000);assert.equal(stockId.size,LISTINGS.length);
for(const r of LISTINGS){assert(markets[venue(r)]);assert(/^(?:SH|SZ|US|HK)\d+$/.test(r[0]));assert(!r[1].includes('<'))}
for(const r of eventsDB){assert(categories[r[1]]);for(const k of r[6].split(' '))assert(new URL(S[k][1]).protocol==='https:');for(const k of people(r))assert(E[k]);}
for(const [a,b,t,y,d,k] of L)assert(E[a]&&E[b]&&S[k]);
for(const id of ids)for(const tab of ['direct','related','topics']){
 profile(id,tab);assert(page.innerHTML.includes(E[id][0]));assert(!page.innerHTML.includes('undefined'));
}
for(const kind of ['','人物','品牌','机构'])for(const k of ['',...Object.keys(categories)])directory('',kind,k);
for (const g of INBOX.groups){for (const link of g.urls)assert(['https:','http:'].includes(new URL(link).protocol));assert(g.topics.every(x=>categories[x]));assert(g.mentions.every(x=>ids.includes(x)))}
for(const hash of ['#id=all','#id=morey','#stock=US320193','#companies=','#leads=','#q=Taiwan','#q=%3Cimg%3E']){location.hash=hash;route();assert(!page.innerHTML.includes('<img>'));assert(!page.innerHTML.includes('undefined'))}
assert.equal(findIds('Nike')[0],'nike');assert.equal(findIds('莫雷')[0],'morey');
assert.equal(findStocks('茅台')[0][0],'SH600519');assert.equal(findStocks('AAPL')[0][0],'US320193');
assert.equal(metrics('wang')[3],'—');assert.equal(metrics('gap')[3],'0.25');assert.equal(metrics('yang')[0],0);
q.value='苹果';q.oninput();assert(hints.innerHTML.includes('apple'));submit();assert(location.hash.includes('id=apple'));
q.value='600519';submit();assert(location.hash.includes('stock=SH600519'));
const payload={articles:[{title:'Test <img>',url:'https://a.com/a'},{title:'Test <img>',url:'https://b.com/c'},{title:'unsafe',url:'javascript:bad'}]};
assert.equal(parseNews(payload).length,1);
globalThis.fetch=async()=>({ok:true,json:async()=>payload});
const button={dataset:{term:'Nike'}};await news(button);assert($('#newsResults').innerHTML.includes('&lt;img&gt;'));assert.equal(button.disabled,false);
globalThis.fetch=async()=>{throw Error('offline')};button.dataset.term='Dior';await news(button);assert($('#newsResults').innerHTML.includes('Google'));
console.log('Passed:',ids.length,'profiles', eventsDB.length,'events',LISTINGS.length,'listings',INBOX.groups.length,'candidate groups');
*/


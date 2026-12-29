"""Trace public headlines. Only candidate metadata is persisted, never scores."""
from pathlib import Path
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import urlencode, urlsplit, urlunsplit, parse_qsl
from urllib.request import Request, urlopen
from difflib import SequenceMatcher
from collections import defaultdict
import json, re, argparse, time, html, os, sys, unicodedata
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parent
OUT=ROOT/'dist'/'inbox.js'
API='https://api.gdeltproject.org/api/v2/doc/doc'
FEEDS={'Guardian':'https://www.theguardian.com/world/china/rss','BBC':'https://feeds.bbci.co.uk/news/world/asia/rss.xml'}
QUERIES=[
 '(China OR Chinese OR Taiwan OR Xinjiang OR "Hong Kong") (boycott OR backlash OR apologizes OR apologises OR outrage OR offensive) (company OR brand OR advertisement OR sponsor OR celebrity OR actor)',
 '("anti-Chinese" OR "anti-Asian" OR "Chinese community") (discrimination OR racism OR slur OR backlash OR apology)',
 '(China OR Taiwan OR Tibet OR "Hong Kong") (map OR sovereignty OR flag OR territory OR culture) (controversy OR backlash OR boycott OR apology OR banned)'
]
RULES={
 'A':r'communism|marxism|共产主义|马克思主义',
 'B':r'communist party|xi jinping|mao zedong|\bCCP\b|中共|共产党|习近平|毛泽东',
 'D':r'anti[- ](?:chinese|asian)|discriminat|racis[mt]|stereotyp|slur|slanted.eye|歧视|排华|亚裔|仇华|种族',
 'G':r'\bflag\b|anthem|national emblem|国旗|国徽|国歌',
 'F':r'massacre|world war|war history|korean war|nanjing|南京大屠杀|二战|历史|朝鲜战争',
 'E':r'appropriat|chopstick|cultural|tradition|传统|筷子|文化|马面裙',
 'C':r'taiwan|tibet|xinjiang|hong kong|macau|macao|south china sea|sovereign|\bmap\b|台湾|西藏|新疆|香港|澳门|南海|主权|地图|内蒙古'}
CN=re.compile(r'\bchin(?:a|ese)\b|beijing|taiwan|hong kong|tibet|xinjiang|macau|macao|中国|华人|华裔|辱华|台湾|香港|澳门|西藏|新疆|亚裔|排华|仇华',re.I)
ISSUE=re.compile(r'controvers|discriminat|racis[mt]|anti.chinese|anti.asian|boycott|backlash|apologi|outrage|slur|offensive|criticis|criticiz|uproar|appropriat|anger|retract|insult|道歉|抵制|歧视|排华|辱华|争议|反弹|抗议|冒犯|抨击|批评',re.I)
def now():return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
def compact(s):return re.sub(r'[\W_]+','',unicodedata.normalize('NFKC',s).casefold())
def clean_url(s):
    try:
        u=urlsplit(s.strip())
        if u.scheme not in ('https','http') or not u.hostname or u.username or u.password or len(s)>2000 or re.search(r'[\s<>\\]',s):return ''
        q=urlencode([(k,v) for k,v in parse_qsl(u.query,keep_blank_values=True) if not k.lower().startswith(('utm_','fbclid','gclid'))])
        return urlunsplit((u.scheme,u.netloc.lower(),u.path,q,''))
    except (ValueError,TypeError,AttributeError): return ''
def date_of(s):
    for f in [lambda:datetime.strptime(s[:8],'%Y%m%d'),lambda:datetime.strptime(s[:10],'%Y-%m-%d'),lambda:parsedate_to_datetime(s)]:
        try:return f().date().isoformat()
        except (ValueError,TypeError,IndexError,OverflowError):pass
    return ''
def readjs(path):return json.loads(path.read_text(encoding='utf8').split('=',1)[1].strip().rstrip(';'))
def index():
    names=defaultdict(set)
    for key,v in readjs(ROOT/'dist/archive.js')['entities'].items():
        for name in (v[:2]+(v[3].split() if len(v)>3 else [])):
            if len(name)>=2 and name not in ('HM','DG','DAL','MAR','MDT','AAPL','NKE','GAP'): names[name.casefold()].add(key)
    return [(re.compile((r'(?<!\w)'+re.escape(s)+r'(?!\w)') if s.isascii() else re.escape(s),re.I),next(iter(ids))) for s,ids in names.items() if len(ids)==1]
def article(raw,aliases):
    if not isinstance(raw,dict):return
    t=html.unescape(str(raw.get('title',''))).strip()
    t=re.sub(r'\s+',' ',t)[:320]
    u=clean_url(raw.get('url',''))
    d=date_of(str(raw.get('seendate') or raw.get('date','')))
    if not u or not d or not CN.search(t) or not ISSUE.search(t):return
    cats=[k for k,v in RULES.items() if re.search(v,t,re.I)]
    return dict(date=d,title=t,url=u,topics=cats,mentions=sorted({k for pat,k in aliases if pat.search(t)}))
def merge(rows):
    # Discard exact link duplicates. Keep distinct citations for near-identical headlines.
    links=set(); groups=[]; by_title={}; recent=[]
    for r in sorted(rows,key=lambda x:(x['date'],x['url']),reverse=True):
        if r['url'] in links:continue
        links.add(r['url'])
        key=compact(r['title'])
        if not key:continue
        g=by_title.get(key)
        if not g and len(key)>23:
            for k,item in recent[-45:]:
                if item['date']!=r['date'] or item['mentions']!=r['mentions'] or abs(len(key)-len(k))>8:continue
                if SequenceMatcher(None,k,key,autojunk=False).ratio()>=.94:
                    g=item;break
        if g is not None:
            if len(g['urls'])<10:g['urls'].append(r['url'])
            continue
        g={k:v for k,v in r.items() if k!='url'}
        g['urls']=[r['url']];groups.append(g);by_title[key]=g;recent.append((key,g))
    return groups[:5000]
def get(url):
    req=Request(url,headers={'User-Agent':'TraceArchive/1.0 (+https://github.com/'+os.environ.get('GITHUB_REPOSITORY','')+')','Accept':'application/json, text/xml, application/rss+xml, */*'})
    with urlopen(req,timeout=20) as resp:
        data=resp.read(4000001)
        if len(data)>4000000:raise ValueError('response too large')
        return data
def rss(data):
    if b'<!ENTITY' in data.upper() or b'<!DOCTYPE' in data.upper():raise ValueError('DTD')
    tree=ET.fromstring(data)
    if not tree.findall('.//channel'):raise ValueError('not RSS')
    return [dict(title=x.findtext('title',''),url=x.findtext('link',''),date=x.findtext('pubDate','')) for x in tree.findall('.//item')]
def gdelt(data):
    obj=json.loads(data)
    if not isinstance(obj,dict) or not isinstance(obj.get('articles'),list):raise ValueError('invalid GDELT output')
    return obj['articles']
def collect(backfill=False):
    for name,url in FEEDS.items():yield name,url,rss
    for i,q in enumerate(QUERIES):
        if i:time.sleep(7)
        yield 'GDELT '+str(i+1),API+'?'+urlencode(dict(query=q,mode='artlist',format='json',timespan='90d' if backfill else '3d',maxrecords=250,sort='datedesc')),gdelt
def update(old,feeds,fetch=get):
    aliases=index()
    records=[];attempts=[]
    for label,url,parse in feeds:
        try:
            rows=parse(fetch(url))
            good=[x for row in rows if (x:=article(row,aliases))]
            records.extend(good);attempts.append([label,len(rows),len(good)])
        except Exception as e:
            print(label,type(e).__name__,file=sys.stderr);attempts.append([label,None,None])
    if not any(r[1] is not None for r in attempts):raise RuntimeError('No reachable feeds. Existing snapshot untouched.')
    for g in old.get('groups',[]):
        for u in g['urls']:
            records.append({k:v for k,v in g.items() if k!='urls'}|{'url':u})
    return {'updated':now(),'feeds':attempts,'groups':merge(records)}
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--backfill',action='store_true')
    p.add_argument('--import-json',type=Path,help='local GDELT JSON with articles')
    args=p.parse_args()
    old=readjs(OUT)
    if args.import_json:result=update(old,[('JSON',args.import_json,gdelt)],lambda path:path.read_bytes())
    else:result=update(old,collect(args.backfill or not old['updated'] or old['feeds'][0][0]=='JSON'))
    tmp=OUT.with_suffix('.tmp')
    data=json.dumps(result,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c').replace('>',r'\u003e')
    tmp.write_text('const INBOX = '+data+';\n',encoding='utf8')
    tmp.replace(OUT)
    print(result['feeds'],len(result['groups']),'headline groups')
if __name__=='__main__':main()

import json, unittest
import collect as c
from bundle import bundle
class Pipeline(unittest.TestCase):
    def setUp(self):
        self.raw={'title':'Nike faces China backlash over Taiwan map','url':'https://example.org/a?utm_source=x','seendate':'20261220T122000Z'}
        self.entry=c.article(self.raw,c.index())
    def test_filter(self):
        self.assertEqual(self.entry['mentions'],['nike'])
        self.assertEqual(self.entry['topics'],['C'])
        self.assertEqual(self.entry['url'],'https://example.org/a')
        self.assertIsNone(c.article(self.raw|{'title':'Nike revenue in China'},c.index()))
        self.assertIsNone(c.article(self.raw|{'url':'javascript:run()'},c.index()))
        self.assertIsNone(c.article(self.raw|{'seendate':'not-a-date'},c.index()))
        self.assertIn('D',c.article(self.raw|{'title':'中国消费者批评某广告涉嫌歧视华人'},c.index())['topics'])
    def test_merge(self):
        rows=[self.entry,self.entry,self.entry|{'url':'https://example.org/b'}]
        groups=c.merge(rows)
        self.assertEqual(len(groups),1)
        self.assertEqual(len(groups[0]['urls']),2)
        self.assertNotIn('score',groups[0])
    def test_retry(self):
        data=json.dumps({'articles':[self.raw]})
        mixed=[('test','url',c.gdelt),('invalid','url',c.rss)]
        initial=c.update({},mixed,lambda _:data.encode())
        self.assertEqual(initial['groups'],c.update(initial,mixed,lambda _:data.encode())['groups'])
        self.assertIsNone(initial['feeds'][1][1])
        with self.assertRaises(RuntimeError):c.update(initial,mixed,lambda _:b'error')
        self.assertEqual(len(initial['groups']),1)
    def test_rss(self):
        items=c.rss(b'<rss><channel><item><title>China boycott</title><link>https://example.org/index</link><pubDate>Mon, 28 Dec 2026 08:00:00 GMT</pubDate></item></channel></rss>')
        self.assertEqual(c.article(items[0],[])['date'],'2026-12-28')
        with self.assertRaises(ValueError):c.rss(b'<!DOCTYPE rss><rss/>')
    def test_portable(self):
        h=bundle()
        self.assertIn('涉华争议档案',h)
        self.assertNotIn('<script src=',h)
        self.assertEqual(h.count('<script>'),6)
if __name__=='__main__':unittest.main()

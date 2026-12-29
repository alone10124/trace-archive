"""Build the portable HTML locally. No network calls."""
from pathlib import Path
import re,sys
def bundle():
    root=Path(__file__).resolve().parent/'dist'
    data=(root/'index.html').read_text(encoding='utf8')
    data=data.replace('<link rel="stylesheet" href="style.css">','<style>'+(root/'style.css').read_text(encoding='utf8')+'</style>')
    def embed(m):
        text=(root/m[1]).read_text(encoding='utf8')
        if '</script' in text.lower():raise ValueError('unsafe inline script content')
        return '<script>'+text+'</script>'
    return re.sub(r'<script src="([a-z]+\.js)"></script>',embed,data)
if __name__=='__main__':
    out=Path(sys.argv[1] if len(sys.argv)>1 else 'Trace-Offline.html')
    out.write_text(bundle(),encoding='utf8')
    print(out.resolve())

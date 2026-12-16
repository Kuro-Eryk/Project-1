import pathlib
import re

root = pathlib.Path(__file__).parent
dist = root / 'dist'
html = (dist / 'index.html').read_text()
js = next((dist / 'assets').glob('*.js')).read_text().replace('</script', '<\\/script')
css = next((dist / 'assets').glob('*.css')).read_text()
html = re.sub(r'<script type="module"[^>]*></script>', '', html)
html = re.sub(r'<link rel="stylesheet"[^>]*>', '', html)
shim = """<script>
try { localStorage.getItem('__t'); } catch (e) {
  var mem = {};
  Object.defineProperty(window, 'localStorage', { value: {
    getItem: function(k){ return k in mem ? mem[k] : null; },
    setItem: function(k,v){ mem[k]=String(v); },
    removeItem: function(k){ delete mem[k]; }
  }});
}
</script>"""
html = html.replace('<script>', shim + '\n    <script>', 1)
html = html.replace('</head>', f'<style>{css}</style></head>')
html = html.replace('</body>', f'<script type="module">{js}</script></body>')
out = root.parent / 'your_files' / 'spider-web' / 'spider-web-xem-thu.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html)
print(out, len(html.encode()))

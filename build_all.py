"""Build everything:  python build_all.py
Outputs go to the dist/ folder:
  dist/Pallavi School Learning Platform.html  - offline demo (data stays in one browser)
  dist/Pallavi School Online.html             - online version (data in Supabase)
  dist/index.html                             - copy of the online version, ready for Netlify
  dist/Cipher Academy.html                    - the two games with the Maths/Science hub
  dist/Cipher City Prime Agents.html, dist/Cipher Science Lab.html - the games on their own
"""
import base64, json, os, re, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
G = os.path.join(ROOT, 'games'); P = os.path.join(ROOT, 'platform'); D = os.path.join(ROOT, 'dist')
os.makedirs(D, exist_ok=True)
rd = lambda *a: open(os.path.join(*a), encoding='utf-8').read()
def wr(path, text): open(path, 'w', encoding='utf-8').write(text)

MATHS, SCIENCE = 'Cipher City Prime Agents.html', 'Cipher Science Lab.html'

# 1. Maths game: insert the Chapter 1 stage system (mw_*.js) into its place
t = rd(G, MATHS)
S = "/* =========================================================\n   CIPHER ACADEMY 2.0 — STAGES"
E = "LEVELS.forEach((l,i)=>{l.ex=EXMAP[l.id]||'B';l._i=i});"
i, j = t.index(S), t.index(E)
t = t[:i] + ''.join(rd(G, x) + '\n' for x in ['mw_core.js', 'mw_ch1.js', 'mw_ch1_levels.js']) + t[j:]
games = {MATHS: t, SCIENCE: rd(G, SCIENCE)}

# 2. Both games: insert the graphics toolkit (gfx.js) at the end of the main script
gfx = rd(G, 'gfx.js')
for name, html in games.items():
    html = re.sub(r'\n*/\*GFX-START\*/.*?/\*GFX-END\*/\n*', '\n', html, flags=re.S)
    spans = [(m.start(1), m.end(1)) for m in re.finditer(r'<script>(.*?)</script>', html, re.S)]
    a, b = max(spans, key=lambda x: x[1] - x[0])
    games[name] = html[:b].rstrip('\n') + '\n' + gfx.strip('\n') + '\n' + html[b:].lstrip('\n')
    wr(os.path.join(D, name), games[name])

def game_blocks():
    out = ''
    for k, name in [('gm-maths', MATHS), ('gm-science', SCIENCE)]:
        out += f'<script type="text/plain" id="{k}">' + base64.b64encode(games[name].encode('utf-8')).decode() + '</script>\n'
    return out
blk = game_blocks()

# 3. Cipher Academy hub (games only)
wr(os.path.join(D, 'Cipher Academy.html'), rd(G, 'hub.html').replace('<!--GAMES-->', blk))

# 4. School platform, offline demo version
h = rd(P, 'app.html')
cat = 'const CATALOG=' + rd(G, 'catalog.json') + ';'
FILES = ['brand.js', 'code_content.js', 'robo.js', 'core.js', 'student.js', 'staff.js', 'library.js', 'updates.js', 'parent.js', 'school.js', 'site.js', 'control.js']
app = '\n'.join(rd(P, f) for f in FILES) + '\nboot();\n'
h = h.replace('<script>/*CATALOG*/</script>', '<script>' + cat + '</script>').replace('<script>/*APP*/</script>', '<script>' + app + '</script>')
wr(os.path.join(D, 'Pallavi School Learning Platform.html'), h.replace('<!--GAMES-->', blk))

# 5. School platform, online version (same app + Supabase connection from config.json)
c = json.loads(rd(ROOT, 'config.json'))
CFG = {'url': c['supabase_url'], 'key': c['supabase_publishable_key'], 'domain': c['login_domain'], 'crest': c.get('crest', 'IIS')}
UID_OLD = "const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);"
UID_NEW = "const uid=()=>(crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)));"
assert UID_OLD in app
oapp = app.replace(UID_OLD, UID_NEW).replace('\nboot();\n', '\n' + rd(P, 'online.js') + '\nboot();\n')
SB = '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js"></script>'
on = (h.replace('<script>' + cat + '</script>', '<script>window.CA_CFG=' + json.dumps(CFG) + '</script>' + SB + '<script>' + cat + '</script>', 1)
       .replace('<script>' + app + '</script>', '<script>' + oapp + '</script>').replace('<!--GAMES-->', blk))
assert 'CA_CFG' in on and 'onlineStart' in on
wr(os.path.join(D, 'Pallavi School Online.html'), on)
shutil.copyfile(os.path.join(D, 'Pallavi School Online.html'), os.path.join(D, 'index.html'))
# Live Server and similar tools add a script before the first </body>, so only the real one may exist (write <\/body> inside JavaScript)
for f in os.listdir(D):
    if f.endswith('.html'): assert rd(D, f).count('</body>') == 1, f + ': write <\\/body> instead of </body> inside JavaScript'
print('Built into dist/:')
for f in sorted(os.listdir(D)): print('  ', f, f'{os.path.getsize(os.path.join(D, f)) // 1024} KB')

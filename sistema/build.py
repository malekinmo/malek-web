# Arma public/index.html a partir de la app (idx.html) y el catálogo del worker.
import os,sys
aqui=os.path.dirname(os.path.abspath(__file__))
src=open(sys.argv[1] if len(sys.argv)>1 else os.path.join(aqui,'..','idx.html')).read()
shim=open(os.path.join(aqui,'shared','shim.js')).read()
head='''<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><link rel="icon" href="data:,"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px/1.4 system-ui,-apple-system,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>'''
i=src.index('<script>')
html=head+src[:i]+'<script>'+shim+'</script>'+src[i:]+'</body></html>'
os.makedirs(os.path.join(aqui,'public'),exist_ok=True)
open(os.path.join(aqui,'public','index.html'),'w').write(html)
cat=open(os.path.join(aqui,'shared','catalogo.js')).read()
open(os.path.join(aqui,'worker','catalogo.js'),'w').write('/* generado por build.py desde shared/catalogo.js */\n'+cat+'\nexport { PANEL_G, PANEL_T, PANEL_ALQ };\n')
print('ok',len(html))

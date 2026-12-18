/* v36 · Búsquedas: ficha compacta. Para llevar a idx.html:
   1) bqEstilos() va antes de drawerBusqueda.
   2) El bloque "opciones" reemplaza al anterior dentro de drawerBusqueda (desde "// opciones" hasta antes de historialEd).
   3) "Qué busca" pasa de div a details plegado con resumen y suma el campo alquilerM2. */
/* v36 · ficha de búsqueda compacta: tabla de opciones desplegables, filtros y visitas coordinadas */
function bqEstilos(){
  if(document.getElementById('bq-css'))return;
  const s=document.createElement('style');s.id='bq-css';
  s.textContent=`
.bq-filtros{flex:none;display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 4px}
.bq-filtros button{font:inherit;font-size:12.5px;font-weight:600;border:1px solid var(--line);background:var(--surface);color:var(--ink-2);border-radius:99px;padding:4px 11px;cursor:pointer}
.bq-filtros button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--surface)}
.bq-tabla{flex:none;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--surface)}
.bq-cab,.bq-fila{display:grid;grid-template-columns:26px 56px minmax(0,1fr) 104px 62px 150px 150px;gap:10px;align-items:center;padding:8px 12px}
.bq-cab{border-bottom:1px solid var(--line);font-size:10.5px;text-transform:uppercase;letter-spacing:.1em;font-weight:700}
.bq-op{border-bottom:1px solid var(--line)}.bq-op:last-child{border-bottom:0}
.bq-fila{cursor:pointer;list-style:none}.bq-fila::-webkit-details-marker{display:none}
.bq-fila:hover{background:var(--sunk)}
.bq-op[open]>.bq-fila{background:var(--accent-soft)}
.bq-fila.nuevo{box-shadow:inset 3px 0 0 var(--accent)}
.bq-fila.cerr{opacity:.6}
.bq-fila img,.bq-sinfoto{width:56px;height:42px;object-fit:cover;border-radius:6px;background:var(--sunk);display:block}
.bq-n{font-weight:700;color:var(--ink-3);font-size:12.5px;text-align:center}
.bq-tit{display:flex;flex-direction:column;min-width:0}
.bq-tit b,.bq-tit span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bq-usd{font-weight:700;font-size:13.5px;white-space:nowrap}
.bq-est,.bq-vis{display:flex;gap:4px;align-items:center;flex-wrap:wrap}
.bq-vis .pill,.bq-est .pill{white-space:normal;line-height:1.3;padding:3px 9px}
.bq-com{font-size:13px}
.bq-det{padding:12px 14px 16px 50px;display:grid;gap:12px;background:var(--accent-soft)}
.bq-resp{display:grid;gap:4px;padding:10px 12px;border-radius:10px;background:var(--surface)}
@media(max-width:760px){
 .bq-cab{display:none}
 .bq-fila{grid-template-columns:22px 48px minmax(0,1fr) auto;row-gap:4px}
 .bq-fila img,.bq-sinfoto{width:48px;height:36px}
 .bq-m2{display:none}
 .bq-est,.bq-vis{grid-column:3/-1}
 .bq-det{padding-left:14px}
}`;
  document.head.appendChild(s);
}

/* bloque de opciones dentro de drawerBusqueda */
  // opciones: tabla compacta; cada fila se despliega para editar (v36)
  bqEstilos();
  const setOp=(oid,cambios)=>{const cur=bqDe(get('oportunidades',o.id));bqGuardar(o.id,{opciones:cur.opciones.map(x=>String(x.id)===String(oid)?{...x,...cambios}:x)});};
  const fil=drawer.bqFiltro||'todas';
  const cuenta={todas:0,visita:0,coordinadas:0,gusta:0,visitadas:0,descarto:0};
  const pasaF=(x)=>{const r=b.respuestas[String(x.id)]||{};
    return {todas:r.estado!=='descarto',visita:r.estado==='visita',coordinadas:!!x.visitaFecha&&!x.visitada,gusta:r.estado==='gusta'||r.estado==='visita',visitadas:!!x.visitada,descarto:r.estado==='descarto'};};
  ops.forEach(x=>{const p=pasaF(x);for(const k in cuenta)if(p[k])cuenta[k]++;});
  const FILTROS=[['todas','Activas'],['visita','Quiere visitar'],['coordinadas','Visitas coordinadas'],['gusta','Le gustan'],['visitadas','Visitadas'],['descarto','Descartadas']];
  const fmtD=f=>{const m=String(f||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+'/'+m[2]:'';};
  // favoritas en el orden del cliente: "quiere visitar" también le gusta y va primero
  const estDe=x=>(b.respuestas[String(x.id)]||{}).estado;
  const favs=ops.filter(x=>estDe(x)==='gusta'||estDe(x)==='visita').map(x=>String(x.id));
  const grupo=id=>(b.respuestas[id]||{}).estado==='visita'?0:1;
  const rk=(b.ranking||[]).map(String);favs.sort((p,q)=>{const a1=rk.indexOf(p),b1=rk.indexOf(q);return grupo(p)-grupo(q)||(a1<0?1e3:a1)-(b1<0?1e3:b1);});
  const fv=x=>x.visitaFecha?x.visitaFecha+(x.visitaHora?' '+x.visitaHora:''):'';
  const rentaDe=x=>{const alq=Number(x.alquilerEstimado)||(Number(c.alquilerM2)&&Number(x.m2Tot)?Number(c.alquilerM2)*Number(x.m2Tot):0);return alq&&typeof x.usd==='number'?(alq*12/x.usd*100).toFixed(1).replace('.',',')+'%':'';};
  const orden=ops.map((x,i)=>[x,i]);if(fil==='gusta')orden.sort((p,q)=>favs.indexOf(String(p[0].id))-favs.indexOf(String(q[0].id)));
  const filas=orden.filter(([x])=>pasaF(x)[fil]).map(([x,i])=>{const id=String(x.id),r=b.respuestas[id]||{},nuevo=r.ts&&r.ts>visto;
    const foto=x.fotos&&x.fotos.urls&&x.fotos.urls[0]?x.fotos.urls[0]:x.fotos&&x.fotos.path&&x.fotos.ids&&x.fotos.ids[0]?`https://imgar.zonapropcdn.com/avisos/${x.fotos.path}/360x266/${x.fotos.ids[0]}.jpg`:'';
    const cerr=['reservada','vendida','quitada'].includes(x.estadoAviso);
    const conf=x.visitaFecha&&r.confirmaFecha===fv(x)?r.confirmaVisita:null;
    const visita=x.visitada?pill('green','Visitada '+fmtD(x.fechaVisita)):x.visitaFecha?pill(conf==='si'?'green':conf==='cambiar'?'amber':'blue','Visita '+fmtD(x.visitaFecha)+(x.visitaHora?' '+x.visitaHora:'')+(conf==='si'?' ✓':conf==='cambiar'?' · cambio':'')):null;
    const resumen=h('summary',{class:'bq-fila'+(nuevo?' nuevo':'')+(cerr?' cerr':'')},
      h('span',{class:'bq-n'},String(i+1)),
      foto?h('img',{src:foto,alt:'',loading:'lazy',referrerpolicy:'no-referrer'}):h('span',{class:'bq-sinfoto'}),
      h('span',{class:'bq-tit'},h('b',null,x.titulo||'Sin título'),h('span',{class:'small muted'},[x.zona,x.portal,rentaDe(x)?'renta '+rentaDe(x):''].filter(Boolean).join(' · '))),
      h('span',{class:'bq-usd'},x.usd!=null&&x.usd!==''?'USD '+Number(x.usd).toLocaleString('es-AR'):'—'),
      h('span',{class:'bq-m2 small'},x.m2Tot?x.m2Tot+' m²':'—'),
      h('span',{class:'bq-est'},r.estado==='gusta'?pill('blue','Le gusta · #'+(favs.indexOf(id)+1)):r.estado==='visita'?pill(BQ_EST_CLS.visita,BQ_EST.visita+' · #'+(favs.indexOf(id)+1)):r.estado?pill(BQ_EST_CLS[r.estado],BQ_EST[r.estado]):h('span',{class:'small muted'},'Sin marcar'),
        r.pedidoVisita&&!x.visitaFecha?pill('amber','Pidió visita'):null,
        r.comentarioPre||r.comentarioPost?h('span',{class:'bq-com',title:'Tiene comentario'},'💬'):null,
        r.puntaje?h('span',{class:'small'},' '+r.puntaje+'★'):null),
      h('span',{class:'bq-vis'},visita,cerr?pill('',BQ_AVISO[x.estadoAviso]):null,nuevo?pill('red','Nuevo'):null));
    const resp=[];
    if(r.motivos&&r.motivos.length)resp.push(h('div',{class:'small'},h('b',null,'Motivos: '),r.motivos.join(', ')));
    if(r.comentarioPre)resp.push(h('div',{class:'small'},h('b',null,'Comentó: '),'“'+r.comentarioPre+'”'));
    if(r.puntaje)resp.push(h('div',{class:'small'},h('b',null,'Visita: '),'★'.repeat(r.puntaje)+'☆'.repeat(5-r.puntaje)+(r.sigue===true?' · sigue en carrera':r.sigue===false?' · la deja':'')));
    if(r.comentarioPost)resp.push(h('div',{class:'small'},h('b',null,'Después de la visita: '),'“'+r.comentarioPost+'”'));
    if(r.pedidoVisita)resp.push(h('div',{class:'small'},h('b',null,'Cuándo puede visitar: '),r.pedidoVisita));
    if(conf==='si')resp.push(h('div',{class:'small'},h('b',null,'Confirmó la visita '),fmtD(x.visitaFecha)+(x.visitaHora?' '+x.visitaHora:'')));
    if(conf==='cambiar')resp.push(h('div',{class:'small'},h('b',null,'Pide cambiar la visita'),r.cambioVisita?': '+r.cambioVisita:''));
    const cuerpo=h('div',{class:'bq-det'},
      resp.length?h('div',{class:'bq-resp'},...resp):null,
      h('div',{class:'fields'},
        F('Aviso',selectOf('bq-av-'+id,BQ_AVISO,x.estadoAviso||'activa',v=>{setOp(id,{estadoAviso:v});renderDrawer(true);})),
        F('Visita coordinada (la ve el cliente)',h('div',{class:'row',style:'gap:6px'},
          h('input',{type:'date',id:'bq-vd-'+id,value:x.visitaFecha||'',onchange:e=>{setOp(id,{visitaFecha:e.target.value||null});renderDrawer(true);}}),
          h('input',{type:'time',id:'bq-vh-'+id,value:x.visitaHora||'',style:'max-width:120px',onchange:e=>setOp(id,{visitaHora:e.target.value||null})}))),
        F('Visitada',h('div',{class:'row',style:'gap:8px;align-items:center;justify-content:flex-start;min-height:40px'},
          h('input',{type:'checkbox',id:'bq-vi-'+id,style:'width:18px;height:18px;flex:none',checked:!!x.visitada,onchange:e=>{setOp(id,{visitada:e.target.checked,fechaVisita:e.target.checked?(x.fechaVisita||x.visitaFecha||today()):null});renderDrawer(true);}}),
          x.visitada?h('input',{type:'date',id:'bq-vf-'+id,value:x.fechaVisita||'',onchange:e=>setOp(id,{fechaVisita:e.target.value||null})}):null)),
        F('Alquiler estimado (USD/mes)',h('input',{type:'number',id:'bq-al-'+id,min:0,value:x.alquilerEstimado??'',placeholder:c.alquilerM2&&x.m2Tot?'Ref. '+Math.round(c.alquilerM2*x.m2Tot):'Para calcular la renta',onchange:e=>{setOp(id,{alquilerEstimado:e.target.value===''?null:Number(e.target.value)});renderDrawer(true);}})),
        F('Mi comentario para el cliente',h('textarea',{id:'bq-cj-'+id,rows:2,placeholder:'Lo que te parece de esta opción. Lo ve el cliente.',onchange:e=>setOp(id,{comentarioJaco:e.target.value.trim()})},x.comentarioJaco||''),'full'),
        F('Nota privada (no la ve el cliente)',h('textarea',{id:'bq-np-'+id,rows:2,onchange:e=>setOp(id,{notaPrivada:e.target.value})},x.notaPrivada||''),'full')),
      h('div',{class:'row',style:'gap:8px;justify-content:space-between;flex-wrap:wrap'},
        x.url?h('a',{class:'small',href:x.url,target:'_blank',rel:'noopener'},'Ver aviso original'):h('span',{class:'small muted'},'Sin link al aviso'),
        h('div',{class:'row',style:'gap:6px'},
          i>0?h('button',{class:'btn sm ghost','aria-label':'Subir',onclick:()=>{const cur=bqDe(get('oportunidades',o.id)).opciones.slice();const [m]=cur.splice(i,1);cur.splice(i-1,0,m);bqGuardar(o.id,{opciones:cur});renderDrawer(true);}},'↑'):null,
          drawer.bqQuitar===id
            ?h('span',{class:'row',style:'gap:6px'},h('button',{class:'btn sm danger',onclick:()=>{const cur=bqDe(get('oportunidades',o.id));bqGuardar(o.id,{opciones:cur.opciones.filter(y=>String(y.id)!==id)});drawer.bqQuitar=null;renderDrawer(true);}},'Sí, quitar'),h('button',{class:'btn sm ghost',onclick:()=>{drawer.bqQuitar=null;renderDrawer(true);}},'No'))
            :h('button',{class:'btn sm ghost',onclick:()=>{drawer.bqQuitar=id;renderDrawer(true);}},'Quitar'))));
    return h('details',{class:'bq-op'},resumen,cuerpo);});
  body.push(h('div',{class:'box-head'},h('h3',null,'Opciones · '+ops.length),
    h('div',{class:'row',style:'gap:6px'},
      h('a',{class:'btn sm ghost',href:'/sumar.html',target:'_blank',rel:'noopener'},'Sumar desde un portal'),
      h('button',{class:'btn sm',onclick:()=>openModalCargarOpciones(o.id)},svg(ICON.plus),'Cargar opciones'))));
  if(ops.length)body.push(h('div',{class:'bq-filtros',role:'group','aria-label':'Filtrar opciones'},...FILTROS.map(([k,l])=>h('button',{'aria-pressed':fil===k,onclick:()=>{drawer.bqFiltro=k;renderDrawer(true);}},l+' · '+cuenta[k]))));
  if(filas.length)body.push(h('div',{class:'bq-tabla'},
    h('div',{class:'bq-cab small muted'},h('span',null,'#'),h('span',null,''),h('span',null,'Opción'),h('span',null,'Precio'),h('span',null,'m²'),h('span',null,'Cliente'),h('span',null,'Visita')),...filas));
  else body.push(h('div',{class:'muted small'},ops.length?'No hay opciones en este filtro.':'Sin opciones. Tocá "Sumar desde un portal" o "Cargar opciones".'));

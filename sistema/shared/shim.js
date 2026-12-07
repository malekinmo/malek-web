/* Sistema Malek en Cloudflare: reemplaza la base de Claude por la API propia (/api/db).
   Misma forma que antes: collection(c).doc(id).set/update/delete, where/orderBy/limit, get, onSnapshot.
   onSnapshot se mantiene al día consultando cambios cada 20 s, al volver a la pestaña y después de cada guardado. */
(function(){
  const POLL=20000;
  let caido=false;
  function aviso(txt){let b=document.getElementById('cf-aviso');
    if(!txt){if(b)b.remove();return;}
    if(!b){b=document.createElement('div');b.id='cf-aviso';b.setAttribute('role','status');
      b.style.cssText='position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;background:#0A0A0A;color:#F5F2EC;padding:10px 16px;border-radius:12px;font:14px/1.3 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);display:flex;gap:12px;align-items:center';
      document.body.appendChild(b);}
    b.replaceChildren(document.createTextNode(txt));
    const r=document.createElement('button');r.textContent='Recargar';r.style.cssText='background:#0097D9;color:#fff;border:0;border-radius:8px;padding:6px 10px;font:inherit;cursor:pointer';r.onclick=()=>location.reload();b.appendChild(r);}
  async function api(ruta,body){
    let r;
    try{r=await fetch('/api/'+ruta,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body)});}
    catch(e){if(!caido){caido=true;aviso('Sin conexión. Lo último que cargaste puede no estar guardado.');}throw Object.assign(new Error('red'),{code:'red'});}
    if(r.status===401||r.status===403||r.redirected||!(r.headers.get('content-type')||'').includes('json')){aviso('Se venció la sesión.');throw Object.assign(new Error('sesion'),{code:'sesion'});}
    const j=await r.json();
    if(caido){caido=false;aviso(null);}
    if(!j.ok)throw Object.assign(new Error(j.message||j.error||j.code||'error'),{code:j.code||j.error});
    return j;}

  const esObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const combinar=(a,b)=>{const o={...a};for(const [k,v] of Object.entries(b))o[k]=esObj(v)&&esObj(a[k])?combinar(a[k],v):v;return o;};
  const snap=(arr)=>({docs:arr.map(([id,d])=>({id,exists:true,data:()=>d})),size:arr.length,empty:!arr.length,forEach(f){this.docs.forEach(f);}});

  /* escuchas activas */
  const L=new Set();let timer=null,enCurso=false,otraVez=false;
  function armar(q){const o={col:q.col};if(q.where.length)o.where=q.where;if(q.orderBy)o.orderBy=q.orderBy;if(q.limit)o.limit=q.limit;return o;}
  function ordenar(l,arr){const q=l.q;
    if(q.orderBy){const [f,dir]=q.orderBy;const s=dir==='desc'?-1:1;
      arr.sort((a,b)=>{const x=a[1][f],y=b[1][f];return (x==null?'':x)<(y==null?'':y)?-s:(x==null?'':x)>(y==null?'':y)?s:0;});}
    return q.limit?arr.slice(0,q.limit):arr;}
  function emitir(l){l.cb(snap(ordenar(l,[...l.cache.entries()])));}
  async function sondear(){
    if(enCurso){otraVez=true;return;}enCurso=true;
    try{
      const ls=[...L];if(!ls.length)return;
      const qs=ls.map(l=>{const o=armar(l.q);if(l.stamp&&!l.q.where.length)o.since=l.stamp;return o;});
      const {results}=await api('db/batch',{queries:qs});
      results.forEach((r,i)=>{const l=ls[i];if(!L.has(l))return;
        const inc=!!qs[i].since;let cambio=!inc||r.docs.length>0;
        if(!inc)l.cache=new Map(r.docs.map(d=>[d.id,d.data]));
        else r.docs.forEach(d=>{if(d.data===null)l.cache.delete(d.id);else l.cache.set(d.id,d.data);});
        if(r.stamp)l.stamp=r.stamp;
        if(!inc&&l.prev===JSON.stringify([...l.cache.entries()]))cambio=false;
        if(!inc)l.prev=JSON.stringify([...l.cache.entries()]);
        if(cambio)emitir(l);});
    }catch(e){ls_err(e);}
    finally{enCurso=false;if(otraVez){otraVez=false;setTimeout(sondear,300);}}}
  function ls_err(e){[...L].forEach(l=>{if(l.err&&!l.yaErr){l.yaErr=true;try{l.err(e);}catch(x){}}});}
  function programar(ms){clearTimeout(programar.t);programar.t=setTimeout(sondear,ms);}
  function ciclo(){clearInterval(timer);timer=setInterval(()=>{if(!document.hidden)sondear();},POLL);}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)programar(200);});
  window.addEventListener('focus',()=>programar(200));

  /* guardado local inmediato en las escuchas de la misma colección */
  function local(col,id,data,modo){L.forEach(l=>{if(l.q.col!==col||l.q.where.length)return;
    if(modo==='delete')l.cache.delete(id);else if(modo==='set')l.cache.set(id,data);else{const c=l.cache.get(id);if(c)l.cache.set(id,combinar(c,data));}});
    programar(900);}

  function Query(col,where,orderBy,limit){this.q={col,where:where||[],orderBy:orderBy||null,limit:limit||null};}
  Query.prototype.where=function(f,op,v){return new Query(this.q.col,[...this.q.where,[f,op,v]],this.q.orderBy,this.q.limit);};
  Query.prototype.orderBy=function(f,dir){return new Query(this.q.col,this.q.where,[f,dir||'asc'],this.q.limit);};
  Query.prototype.limit=function(n){return new Query(this.q.col,this.q.where,this.q.orderBy,n);};
  Query.prototype.get=async function(){const r=await api('db/query',armar(this.q));return snap(r.docs.map(d=>[d.id,d.data]));};
  Query.prototype.onSnapshot=function(cb,err){const l={q:this.q,cb,err,cache:new Map(),stamp:null};L.add(l);programar(50);if(!timer)ciclo();return ()=>{L.delete(l);};};
  Query.prototype.doc=function(id){const col=this.q.col;return {
    id,
    async get(){const r=await api('db/get',{col,id});return r.doc?{id,exists:true,data:()=>r.doc.data}:{id,exists:false,data:()=>undefined};},
    async set(data){local(col,id,data,'set');await api('db/set',{col,id,data});},
    async update(data){local(col,id,data,'update');await api('db/update',{col,id,data});},
    async delete(){local(col,id,null,'delete');await api('db/delete',{col,id});}};};
  const db={collection:c=>new Query(c),doc:p=>{const i=p.lastIndexOf('/');return new Query(p.slice(0,i)).doc(p.slice(i+1));}};
  const mcp={async callTool(server,tool,input){const j=await api('mcp',{server,tool,input});return {payload:j.payload};}};
  window.claude={use:async n=>n==='db'?db:n==='mcp'?mcp:null};
  window.__SISTEMA_WEB__=true;
})();

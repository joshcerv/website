// Bind a Cloudflare D1 database as DB. Preserve signatures in signing order.
const origin = 'https://joshcerv.com';
const headers = {'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
export default {
  async fetch(req,{DB}){
    const path=new URL(req.url).pathname;
    if(path!=='/' && path!=='/visit')return reply([],404);
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{
      ...headers,'Access-Control-Allow-Headers':'X-Logbook-ID',
      'Access-Control-Allow-Methods':'GET, POST','Access-Control-Max-Age':'3600'
    }});
    if(!['POST','GET'].includes(req.method))return reply([],405);
    const write=req.method==='POST';
    const sql=q=>DB.prepare(q);
    const addr=req.headers.get('CF-Connecting-IP')||'unknown';
    const bytes=new TextEncoder().encode(addr);
    const key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.');
    const id=req.headers.get('X-Logbook-ID');
    const browser=id && /^[a-f0-9-]{36}$/.test(id) ? 'browser:'+id : key;
    if(path==='/visit'){
      if(!write || req.headers.get('Origin')!==origin)return reply([],403);
      const ticket=crypto.randomUUID();
      // One transaction prevents concurrent reloads from advancing the sequence twice.
      const result=await DB.batch([
        sql('DELETE FROM hourly_visits WHERE expires<=unixepoch()'),
        sql('DELETE FROM visits WHERE created<=unixepoch()-86400'),
        sql('INSERT INTO visits(ticket) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM hourly_visits WHERE identity=?)').bind(ticket,browser),
        sql('INSERT INTO hourly_visits(identity,visitor,expires) SELECT ?,id,created+3600 FROM visits WHERE ticket=?').bind(browser,ticket),
        sql('SELECT h.visitor AS value,v.ticket,h.expires-unixepoch() AS seconds FROM hourly_visits h LEFT JOIN visits v ON v.id=h.visitor WHERE h.identity=?').bind(browser)
      ]);
      return reply(result.at(-1).results[0]);
    }
    let name,ticket;
    if(write){
      if(req.headers.get('Origin')!==origin)return reply([],403);
      if(Number(req.headers.get('Content-Length'))>40)return reply([],400);
      const match=/^([A-Z][A-Z.][A-Z]):([a-f0-9-]{36})$/.exec(await req.text());
      if(!match)return reply([],400);
      name=match[1];
      ticket=match[2];
    }
    const batch=[
      sql('CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY, name TEXT NOT NULL, visitor INTEGER)'),
      sql('CREATE TABLE IF NOT EXISTS cooldown(k TEXT PRIMARY KEY, expires INTEGER NOT NULL)')
    ];
    if(write)batch.push(
      sql('DELETE FROM cooldown WHERE expires<=unixepoch()'),
      sql('INSERT INTO entries(name,visitor) SELECT ?,id FROM visits WHERE ticket=? AND NOT EXISTS(SELECT 1 FROM cooldown WHERE k IN (?,?))').bind(name,ticket,key,browser),
      // Only a successful insert starts a timer. Retries never extend it.
      sql('INSERT INTO cooldown(k,expires) SELECT k,unixepoch()+3600 FROM (SELECT ? AS k UNION SELECT ?) WHERE EXISTS(SELECT 1 FROM visits WHERE ticket=?) AND NOT EXISTS(SELECT 1 FROM cooldown WHERE k IN (?,?))').bind(key,browser,ticket,key,browser),
      sql('DELETE FROM visits WHERE ticket=? AND id IN (SELECT visitor FROM entries)').bind(ticket)
    );
    batch.push(sql('SELECT MAX(expires)-unixepoch() AS seconds FROM cooldown WHERE k IN (?,?)').bind(key,browser));
    const detailed=new URL(req.url).searchParams.get('details')==='1';
    const history=detailed && new URL(req.url).searchParams.get('history')==='1';
    const query=history ? 'SELECT name, visitor FROM entries ORDER BY id ASC'
      : detailed ? 'SELECT name, visitor FROM entries ORDER BY id DESC LIMIT 5'
      : 'SELECT name FROM entries ORDER BY id DESC LIMIT 5';
    batch.push(sql(query));
    const result=await DB.batch(batch);
    const seconds=Math.max(0,result.at(-2).results[0]?.seconds??0);
    const blocked=write&&!result[3].meta.changes;
    const rows=result.at(-1).results;
    return Response.json(blocked?[]:detailed?rows:rows.map(r=>r.name),{
      status:blocked?(seconds?429:409):200,
      headers:{...headers,'Access-Control-Expose-Headers':'X-Cooldown','X-Cooldown':String(seconds)}
    });
  }
};

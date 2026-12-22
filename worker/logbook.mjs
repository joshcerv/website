// Bind a Cloudflare D1 database as DB. Only the latest five signatures are retained.
const origin = 'https://joshcerv.com';
const headers = {'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
export default {
  async fetch(req,{DB}){
    if(new URL(req.url).pathname!=='/')return reply([],404);
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{
      ...headers,'Access-Control-Allow-Headers':'X-Logbook-ID',
      'Access-Control-Allow-Methods':'GET, POST','Access-Control-Max-Age':'3600'
    }});
    if(!['POST','GET'].includes(req.method))return reply([],405);
    const write=req.method==='POST';
    let name,key,visitor=null;
    if(write){
      if(req.headers.get('Origin')!==origin)return reply([],403);
      if(Number(req.headers.get('Content-Length'))>20)return reply([],400);
      const match=/^([A-Z][A-Z.][A-Z])(?::([0-9]{1,16}))?$/.exec(await req.text());
      if(!match)return reply([],400);
      name=match[1];
      // The public counter is a display value, never an authenticated ID.
      if(match[2]){
        visitor=Number(match[2]);
        if(!Number.isSafeInteger(visitor))return reply([],400);
      }
    }
    const addr=req.headers.get('CF-Connecting-IP')||'unknown';
    const bytes=new TextEncoder().encode(addr);
    key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.');
    const id=req.headers.get('X-Logbook-ID');
    const browser=id && /^[a-f0-9-]{36}$/.test(id) ? 'browser:'+id : key;
    const sql=q=>DB.prepare(q);
    const batch=[
      sql('CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY, name TEXT NOT NULL, visitor INTEGER)'),
      sql('CREATE TABLE IF NOT EXISTS cooldown(k TEXT PRIMARY KEY, expires INTEGER NOT NULL)')
    ];
    if(write)batch.push(
      sql('DELETE FROM cooldown WHERE expires<=unixepoch()'),
      sql('INSERT INTO entries(name,visitor) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM cooldown WHERE k IN (?,?))').bind(name,visitor,key,browser),
      // Only a successful insert starts a timer. Retries never extend it.
      sql('INSERT INTO cooldown(k,expires) SELECT k,unixepoch()+3600 FROM (SELECT ? AS k UNION SELECT ?) WHERE NOT EXISTS(SELECT 1 FROM cooldown WHERE k IN (?,?))').bind(key,browser,key,browser),
      sql('DELETE FROM entries WHERE id NOT IN (SELECT id FROM entries ORDER BY id DESC LIMIT 5)')
    );
    batch.push(sql('SELECT MAX(expires)-unixepoch() AS seconds FROM cooldown WHERE k IN (?,?)').bind(key,browser));
    const detailed=new URL(req.url).searchParams.get('details')==='1';
    batch.push(sql(detailed?'SELECT name, visitor FROM entries ORDER BY id DESC LIMIT 5':'SELECT name FROM entries ORDER BY id DESC LIMIT 5'));
    const result=await DB.batch(batch);
    const seconds=Math.max(0,result.at(-2).results[0]?.seconds??0);
    const blocked=write&&!result[3].meta.changes;
    const rows=result.at(-1).results;
    return Response.json(blocked?[]:detailed?rows:rows.map(r=>r.name),{
      status:blocked?429:200,
      headers:{...headers,'Access-Control-Expose-Headers':'X-Cooldown','X-Cooldown':String(seconds)}
    });
  }
};

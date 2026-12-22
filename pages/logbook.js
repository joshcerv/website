PAGES.logbook = {};
const book = (() => {
  const api = 'https://logbook.hidden-bird-98e6.workers.dev/?details=1&history=1';
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const letters = ['A','A','A'];
  const entryRow = 9;
  const initialsRow = entryRow + 2;
  const cols = [19,20,21];
  const cyan = '#75fbfd', red = '#ea3323';
  let active = 0, message = '', busy = false, version = 0;
  let entries=[];
  let offset=0, newest=false;
  const sortLink={
    row:18,startCol:17,endCol:19,padTop:1,padBottom:1,
    label:'Reverse signature order',
    action(){
      newest=!newest;
      offset=0;
      renderGrid();
    }
  };
  function move(delta){
    const next=Math.max(0,Math.min(entries.length-5,offset+delta));
    if(next!==offset){offset=next;renderGrid();}
  }
  function ordinal(n){
    const suffix=n%100>=11 && n%100<=13 ? 'TH' : ['TH','ST','ND','RD'][n%10] || 'TH';
    return n+suffix;
  }
  function arrow(x,y,up,color){
    gridCtx.fillStyle=color;
    for(let i=0;i<4;i++)gridCtx.fillRect(x+i,y+(up?3-i:i),8-2*i,1);
  }
  let wheel=0,last=0;
  window.addEventListener('wheel',e=>{
    if(currentPage!=='logbook'||e.ctrlKey||!e.deltaY)return;
    e.preventDefault();
    if(e.timeStamp-last>180 || wheel*e.deltaY<0)wheel=0;
    last=e.timeStamp;
    wheel+=e.deltaMode?Math.sign(e.deltaY)*48:e.deltaY;
    if(Math.abs(wheel)>=48){move(Math.sign(wheel));wheel%=48;}
  },{passive:false});
  let finger=null;
  window.addEventListener('touchstart',e=>{
    finger=currentPage==='logbook' && e.touches.length===1 ? e.touches[0].clientY : null;
  },{passive:true});
  window.addEventListener('touchmove',e=>{
    if(currentPage!=='logbook'||finger===null||e.touches.length!==1)return;
    e.preventDefault();
    const step=tileH/18;
    const delta=Math.trunc((finger-e.touches[0].clientY)/step);
    finger-=delta*step;
    move(delta);
  },{passive:false});
  let visitor = null;
  let ticket = null;
  let visitExpires = 0;
  const grid = Array.from({length:36}, () => Array(28).fill(' '));
  function put(row, text, column = Math.floor((28-text.length)/2)){
    grid[row].splice(column, text.length, ...text);
  }
  put(0,'  !!!   JOSHCERV.COM   !!!  ');
  put(1,'LOGBOOK');
  put(6,'ENTER YOUR INITIALS !',4);
  put(entryRow,'VISITOR',4);
  put(entryRow,'NAME',18);

  put(20,'VISITOR',7);
  put(20,'NAME',19);
  put(35,'BACK',1);
  const down={holdScroll:true,row:32,startCol:13,endCol:14,label:'Scroll down one entry',action:()=>move(1)};
  const links = [
    down,
    sortLink,
    {row:35,startCol:1,endCol:4,to:'home',label:'Back',padTop:2},
    {row:35,startCol:23,endCol:26,action:save,label:'Save',padTop:2}
  ];
  for (const [i,col] of cols.entries()){
    links.push({row:initialsRow,startCol:col,endCol:col,
      label:'Change initial '+(i+1),action:()=>change(i,1)});
  }
  Object.assign(PAGES.logbook, {
    grid:grid.map(row=>'['+row.join('][')+']'),
    rowColor:{0:red,6:red,[entryRow]:cyan,18:red,20:cyan},links
  });
  function change(i,d){
    if (busy) return;
    active=i;
    const choices = i===1 ? alphabet + "." : alphabet;
    letters[i]=choices[(choices.indexOf(letters[i])+d+choices.length)%choices.length];
    message='';
    renderGrid();
  }
  document.addEventListener('keydown', e=>{
    if(currentPage!=='logbook'||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||busy)return;
    const jumps={PageDown:5,PageUp:-5,Home:-entries.length,End:entries.length};
    if(Object.hasOwn(jumps,e.key)){e.preventDefault();move(jumps[e.key]);return;}
    if(e.key==='ArrowUp'||e.key==='ArrowDown')change(active,e.key==='ArrowUp'?1:-1);
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')active=(active+(e.key==='ArrowLeft'?2:1))%3;
    else if(/^[a-z.]$/i.test(e.key)){
      if(e.key==='.' && active!==1)return;
      letters[active]=e.key.toUpperCase();
      active=(active+1)%3;
      message='';
    }else if(e.key==='Enter'&&!e.repeat)save();
    else return;
    e.preventDefault();
    renderGrid();
  });
  let deadline=0;
  const cooldownKey='joshcerv.logbook.visits.until';
  let browserId;
  try {
    deadline=Number(localStorage.getItem(cooldownKey)) || 0;
    browserId=localStorage.getItem('joshcerv.logbook.id') || crypto.randomUUID();
    localStorage.setItem('joshcerv.logbook.id',browserId);
  } catch {}
  function visitHeaders(){
    return browserId?{'X-Logbook-ID':browserId}:{};
  }
  function restoreTimer(){
    try { deadline=Math.max(deadline,Number(localStorage.getItem(cooldownKey)) || 0); } catch {}
    syncTimer();
  }
  window.addEventListener('storage',e=>{if(e.key===cooldownKey)restoreTimer();});
  window.addEventListener('pageshow',restoreTimer);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)restoreTimer();});
  function remaining(){
    return Math.max(0,Math.ceil((deadline-Date.now())/1000));
  }
  let timer;
  function syncTimer(){
    clearTimeout(timer);
    if(currentPage!=='logbook')return;
    renderGrid();
    const ms=deadline-Date.now();
    if(ms>0)timer=setTimeout(syncTimer,(ms-1)%1000+1);
    else if(deadline){deadline=0;renderGrid();}
  }
  async function request(initials){
    const started=Date.now();
    const response=await fetch(api,{method:initials?'POST':'GET',body:initials ? initials+':'+ticket : undefined,
      headers:visitHeaders(),
      cache:'no-store',signal:AbortSignal.timeout(8000)});
    const seconds=Number(response.headers.get('X-Cooldown') ?? (initials && response.ok ? 3600 : 0));
    if(seconds>0 && started+seconds*1000>deadline){
      deadline=started+seconds*1000;
      try {localStorage.setItem(cooldownKey,String(deadline));} catch {}
      syncTimer();
    }
    if(response.status===409)ticket=null;
    if(!response.ok)throw Error(response.status===429?'cooldown':'TRY AGAIN');
    const rows=await response.json();
    if(!Array.isArray(rows))throw Error();
    return rows.map(entry=>{
      const name=typeof entry==='string'?entry:entry?.name;
      if(typeof name!=='string'||!/^[A-Z.]{3}$/.test(name))throw Error();
      return {name,visitor:Number.isSafeInteger(entry.visitor)?entry.visitor:null};
    });
  }
  async function refresh(){
    const token=++version;
    try{
      const data=await request();
      if(token===version){entries=data;offset=Math.min(offset,Math.max(0,entries.length-5));renderGrid();}
    }catch{ /* Keep the last successful list on transient network errors. */ }
  }
  async function save(){
    if(busy||remaining()>0)return;
    busy=true;
    message='SAVING';
    renderGrid();
    try{
      await firstVisit;
      if(!ticket || Date.now()>=visitExpires){
        if(!await fetchVisitorCount() || !ticket)throw Error('TRY AGAIN');
      }
      entries=await request(letters.join(''));
      newest=true;offset=0;
      ticket=null;
      version++;
      message='';
    }catch(e){message=e.message==='cooldown'?'':'TRY AGAIN';}
    finally{busy=false;renderGrid();}
  }
  function visit(){
    if(currentPage==='logbook'&&!busy){
      active=0;letters.fill('A');message='';
      queueMicrotask(syncTimer);
      offset=0;newest=false;
      refresh();
    }
  }
  function text(str,x,y,color){
    for(const ch of str){
      const tile=getTile(ch,color);
      if(tile)gridCtx.drawImage(tile,x,y);
      x+=8;
    }
  }
  function paint(){
    if(currentPage!=='logbook')return;
    const digits = visitor===null ? '---' : String(visitor);
    text(digits,Math.max(0,11-digits.length)*8,initialsRow*8,cyan);
    cols.forEach((col,i)=>{
      const x=col*8;
      const selected = i===active && !busy;
      text(letters[i],x,initialsRow*8,selected && blinkOn ? LINK_YELLOW : cyan);
    });
    const label=offset?'HISTORY':newest?'LAST 5':'FIRST 5';
    text(label,80,144,red);
    arrow(144,146,!newest,(touchPress?.link||hoveredLink)===sortLink?LINK_YELLOW:GRID_COLOR);
    const more=offset+5<entries.length;
    const button=linkNodes[links.indexOf(down)];
    if(button)button.hidden=!more;
    if(more)arrow(108,258,false,(touchPress?.link||hoveredLink)===down?LINK_YELLOW:GRID_COLOR);
    for(let i=0;i<5;i++){
      const rank=newest ? entries.length-offset-i : offset+i+1;
      const entry=entries[rank-1];
      if(!entry)break;
      const y=(22+2*i)*8;
      text(ordinal(rank).padStart(6),0,y,cyan);
      text(String(entry.visitor ?? '---').padStart(7),56,y,cyan);
      text(entry.name,160,y,cyan);
    }
    text(message,112-message.length*4,136,cyan);
    const left=Math.min(3599,remaining());
    const control=document.querySelector('#links [aria-label="Save"]');
    if(control)control.hidden=left>0||busy;
    if(left>0){
      const pair=n=>String(n).padStart(2,'0');
      text(pair(Math.floor(left/60))+'.'+pair(left%60),176,280,GRID_COLOR);
    }else if(!busy){
      text('SAVE',192,280,GRID_COLOR);
      // Leave one blank tile on the right plus the original one-pixel inset.
      const pixels=gridCtx.getImageData(192,280,32,8);
      let right=-1,bottom=-1;
      for(let i=0;i<256;i++)if(pixels.data[i*4+3]){
        right=Math.max(right,i%32);bottom=Math.max(bottom,i>>5);
      }
      if(right>=0){
        gridCtx.clearRect(192,280,32,8);
        gridCtx.putImageData(pixels,214-right,286-bottom);
      }
    }
  }
  return {visit,paint,visitHeaders,setVisitor(n,token,seconds=3600){
    visitor=n;ticket=token;visitExpires=Date.now()+seconds*1000;
  }};
})();

const http=require('http'),fs=require('fs'),crypto=require('crypto');
const DICT=new Set(require('an-array-of-english-words'));
const ADMIN=process.env.ADMIN_PASSWORD||'';
const FILE=process.env.DATA_FILE||'data.json';
let db={rooms:{},history:[]};
try{db=JSON.parse(fs.readFileSync(FILE))}catch(e){if(e.code!=='ENOENT')throw e}
const save=()=>fs.writeFileSync(FILE,JSON.stringify(db));
const DIST={A:[9,1],B:[2,3],C:[2,3],D:[4,2],E:[12,1],F:[2,4],G:[3,2],H:[2,4],I:[9,1],J:[1,8],K:[1,5],L:[4,1],M:[2,3],N:[6,1],O:[8,1],P:[2,3],Q:[1,10],R:[6,1],S:[4,1],T:[6,1],U:[4,1],V:[2,4],W:[2,4],X:[1,8],Y:[2,4],Z:[1,10],'?':[2,0]};
const val=l=>DIST[l][1];
const PREM={};
// one quadrant, mirrored across the board
for(const[k,s]of Object.entries({T:'0,0 0,7 7,0',D:'1,1 2,2 3,3 4,4 7,7',t:'1,5 5,1 5,5',d:'0,3 3,0 2,6 6,2 3,7 7,3 6,6'}))
 for(const p of s.split(' ')){const[r,c]=p.split(',').map(Number);for(const y of[r,14-r])for(const x of[c,14-c])PREM[y*15+x]=k}
const rand=()=>crypto.randomBytes(6).toString('hex');
const draw=(g,p)=>{while(p.rack.length<7&&g.bag.length)p.rack.push(g.bag.splice(crypto.randomInt(g.bag.length),1)[0])};
function score(board,tiles){
 if(!Array.isArray(tiles)||!tiles.length||tiles.length>7)throw'Place some tiles first';
 const neu={},b=board.slice();
 for(const t of tiles){if(!Number.isInteger(t.i)||t.i<0||t.i>224||b[t.i])throw'Bad square';
  if(!/^[A-Z]$/.test(t.l))throw'Bad letter';b[t.i]=neu[t.i]={l:t.l,blank:!!t.blank}}
 const ids=tiles.map(t=>t.i),row=ids.every(i=>(i/15|0)===(ids[0]/15|0)),col=ids.every(i=>i%15===ids[0]%15);
 if(!row&&!col)throw'Tiles must be in one row or column';
 const first=board.every(x=>!x);
 if(first&&(!neu[112]||tiles.length<2))throw'The first word must cover the centre with 2+ letters';
 const at=(r,c)=>r>=0&&r<15&&c>=0&&c<15&&b[r*15+c];
 const word=(i,dr,dc)=>{let r=i/15|0,c=i%15;while(at(r-dr,c-dc)){r-=dr;c-=dc}const w=[];while(at(r,c)){w.push(r*15+c);r+=dr;c+=dc}return w};
 const main=row?[0,1]:[1,0];
 const line=word(ids[0],...main);
 const dirs=tiles.length===1?[[0,1],[1,0]]:[main];
 if(tiles.length>1&&!ids.every(i=>line.includes(i)))throw'Your tiles leave a gap';
 const found=new Map;
 for(const d of dirs){const w=word(ids[0],...d);if(w.length>1)found.set(w.join(),w)}
 if(tiles.length>1)for(const i of ids){const w=word(i,main[1],main[0]);if(w.length>1)found.set(w.join(),w)}
 const words=[...found.values()];
 if(!words.length)throw'Make a word of 2+ letters';
 if(!first&&!words.some(w=>w.some(i=>!neu[i])))throw'Connect to a word on the board';
 let total=tiles.length===7?50:0;const names=[];
 for(const w of words){let s=0,m=1,str='';
  for(const i of w){const t=b[i];str+=t.l;let v=t.blank?0:val(t.l);
   if(neu[i]){const p=PREM[i];if(p==='d')v*=2;if(p==='t')v*=3;if(p==='D')m*=2;if(p==='T')m*=3}s+=v}
  if(!DICT.has(str.toLowerCase()))throw str+' is not in the dictionary';
  total+=s*m;names.push(str)}
 return{board:b,total,names};
}
function finish(g,out){
 if(g.status!=='playing')return;
 let bonus=0;for(const p of g.players){const v=p.rack.reduce((a,l)=>a+val(l),0);p.score-=v;bonus+=v}
 if(out)out.score+=bonus;
 g.status='done';const top=Math.max(...g.players.map(p=>p.score));
 db.history.push({code:g.code,date:Date.now(),minutes:Math.round((Date.now()-g.started)/60000),turns:g.turns,words:g.words,published:false,
  players:g.players.map(p=>({name:p.name,score:p.score,win:p.score===top}))});
}
function next(g,scored){
 g.zero=scored?0:g.zero+1;g.turns++;
 if(g.zero>=Math.max(6,g.players.length*2))return finish(g);
 g.turn=(g.turn+1)%g.players.length;g.deadline=Date.now()+g.secs*1000;
}
const streams=new Set;
const view=(g,token)=>({code:g.code,status:g.status,board:g.board,turn:g.turn,deadline:g.deadline,now:Date.now(),bag:g.bag.length,size:g.size,log:g.words.slice(-6),
 me:g.players.findIndex(p=>p.token===token),rack:g.players.find(p=>p.token===token)?.rack||[],
 players:g.players.map(p=>({name:p.name,score:p.score,online:[...streams].some(s=>s.token===p.token)}))});
const push=g=>{for(const s of streams)if(s.code===g.code)s.res.write(`data:${JSON.stringify(view(g,s.token))}\n\n`)};
function board(days){
 const t={};for(const h of db.history)if(!days||Date.now()-h.date<days*864e5)for(const p of h.players){
  const r=t[p.name]||={name:p.name,total:0,games:0,wins:0};r.total+=p.score;r.games++;r.wins+=p.win?1:0}
 return Object.values(t).sort((a,b)=>b.wins-a.wins||b.total-a.total).slice(0,10);
}
function act(a){
 const name=String(a.name||'').trim().slice(0,20);
 if(a.type==='create'){
  if(!name)throw'Enter your name';
  const code=rand().slice(0,6).toUpperCase(),token=rand()+rand();
  const bag=[];for(const[l,[n]]of Object.entries(DIST))for(let i=0;i<n;i++)bag.push(l);
  db.rooms[code]={code,status:'waiting',size:a.size==4?4:2,public:!!a.public,secs:Math.min(600,Math.max(30,+a.secs||120)),board:Array(225).fill(null),bag,players:[{name,token,rack:[],score:0}],turn:0,turns:0,zero:0,words:[],created:Date.now()};
  return{code,token};
 }
 const g=db.rooms[String(a.code||'').toUpperCase()];if(!g)throw'Room not found';
 if(a.type==='join'){
  if(g.status!=='waiting')throw'This match has already started';
  if(!name)throw'Enter your name';
  if(g.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw'That name is taken in this room';
  const token=rand()+rand();g.players.push({name,token,rack:[],score:0});
  if(g.players.length===g.size){g.status='playing';g.started=Date.now();g.deadline=Date.now()+g.secs*1000;g.players.forEach(p=>draw(g,p))}
  push(g);return{code:g.code,token};
 }
 const me=g.players.findIndex(p=>p.token===a.token),p=g.players[me];
 if(!p||g.status!=='playing')throw'You cannot move in this room';
 if(g.paused)throw'The administrator paused this match';
 if(me!==g.turn)throw'It is not your turn';
 if(a.type==='play'){
  const rack=p.rack.slice();
  for(const t of a.tiles||[]){const k=rack.indexOf(t.blank?'?':t.l);if(k<0)throw'Tile not in your rack';rack.splice(k,1)}
  const r=score(g.board,a.tiles);g.board=r.board;p.rack=rack;p.score+=r.total;draw(g,p);
  g.words.push(`${p.name}: ${r.names.join(', ')} (+${r.total})`);
  if(!p.rack.length){g.turns++;finish(g,p)}else next(g,r.total>0);
 }else if(a.type==='exchange'){
  if(g.bag.length<7)throw'Exchanging needs 7 tiles in the bag';
  const out=[];for(const l of a.letters||[]){const k=p.rack.indexOf(l);if(k<0)throw'Tile not in your rack';out.push(...p.rack.splice(k,1))}
  if(!out.length)throw'Select tiles to exchange';
  draw(g,p);g.bag.push(...out);next(g);
 }else if(a.type==='pass')next(g);else throw'Unknown action';
 push(g);return{ok:1};
}
function admin(a){
 const g=db.rooms[a.code];
 if(g&&a.type==='end'){if(g.status==='playing')finish(g);else delete db.rooms[a.code];push(g)}
 if(g&&a.type==='pause'&&g.status==='playing'){if(g.paused){g.deadline=Date.now()+g.paused;delete g.paused}else g.paused=Math.max(1000,g.deadline-Date.now());push(g)}
 if(g&&a.type==='remove'){const p=g.players.find(p=>p.name===a.name);
  if(p){if(g.status==='playing')finish(g);g.players=g.players.filter(x=>x!==p);for(const s of streams)if(s.token===p.token){s.res.end();streams.delete(s)}push(g)}}
 if(a.type==='publish'){const h=db.history.find(h=>h.code===a.code);if(h)h.published=true}
 return{rooms:Object.values(db.rooms).map(g=>({...view(g),public:g.public,paused:!!g.paused})),history:db.history.slice(-50).reverse()};
}
setInterval(()=>{for(const g of Object.values(db.rooms))if(g.status==='playing'&&!g.paused&&Date.now()>g.deadline){next(g);push(g);save()}},1000);
let fails=0;setInterval(()=>fails=0,60000);
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x'),json=(c,o)=>{res.writeHead(c,{'Content-Type':'application/json'});res.end(JSON.stringify(o))};
 if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});return res.end(fs.readFileSync(__dirname+'/public/index.html'))}
 if(u.pathname==='/home')return json(200,{online:new Set([...streams].map(s=>s.token)).size,
  rooms:Object.values(db.rooms).filter(g=>g.public&&g.status==='waiting').map(g=>({code:g.code,host:g.players[0]?.name,n:g.players.length,size:g.size})),
  winners:db.history.filter(h=>h.published).slice(-5).reverse(),boards:{Daily:board(1),Weekly:board(7),'All time':board()}});
 if(u.pathname==='/events'){
  const g=db.rooms[u.searchParams.get('code')],token=u.searchParams.get('token');
  if(!g||!g.players.some(p=>p.token===token))return json(404,{error:'Room not found'});
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});
  const s={res,token,code:g.code};streams.add(s);req.on('close',()=>{streams.delete(s);push(g)});return push(g);
 }
 if(req.method!=='POST')return json(404,{});
 let body='';req.on('data',d=>{body+=d;if(body.length>5000)req.destroy()});
 req.on('end',()=>{try{const a=JSON.parse(body);let out;
  if(u.pathname==='/admin'){if(fails>10||!ADMIN||a.password!==ADMIN){fails++;throw'Wrong password, or too many attempts'}out=admin(a)}else out=act(a);
  save();json(200,out)}catch(e){json(400,{error:typeof e==='string'?e:'Bad request'})}});
}).listen(process.env.PORT||3000);

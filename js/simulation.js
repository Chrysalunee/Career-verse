// Persistent simulation systems shared by the 2D menu and 3D world.
export const NPCS = [
 {id:'maya',name:'Maya',role:'People & Culture',mood:68,topic:'komunikasi dan budaya kerja'},
 {id:'arka',name:'Arka',role:'Senior Colleague',mood:74,topic:'strategi menyelesaikan proyek'},
 {id:'nara',name:'Nara',role:'Career Mentor',mood:82,topic:'arah karier dan pengembangan skill'}
];
export function ensureSimulationState(s){
 s.character ||= {name:'Alya',pronouns:'she',style:'creative',goal:'Membangun karier bermakna'};
 s.life ||= {health:78,happiness:65,knowledge:20,discipline:35,day:1,homeLevel:1};
 s.npcRelations ||= Object.fromEntries(NPCS.map(n=>[n.id,25]));
 s.dailyLog ||= [];
 s.wallet ||= {income:0,expenses:0};
 s.worldLocation ||= 'home';
 s.skills ||= [];
 return s;
}
export function createCharacter(s,character){
 ensureSimulationState(s); s.character={...s.character,...character}; s.character.created=true;
 s.dailyLog.push({day:s.day,kind:'milestone',text:'Karakter dibuat: '+s.character.name});
 return s;
}
export function dailyActivity(s,activity){
 ensureSimulationState(s);
 const actions={
 study:{energy:-12,happiness:2,knowledge:8,discipline:3,cost:0,label:'Belajar mandiri'},
 exercise:{energy:-18,health:8,happiness:7,discipline:5,cost:0,label:'Olahraga'},
 socialize:{energy:-8,happiness:10,health:1,cost:25000,label:'Bersosialisasi'},
 hobby:{energy:-10,happiness:9,health:1,cost:15000,label:'Menjalani hobi'},
 rest:{energy:20,health:3,happiness:4,cost:0,label:'Istirahat'}
 };
 const a=actions[activity]; if(!a)return {ok:false,message:'Aktivitas tidak dikenal.'};
 if(s.money<a.cost)return {ok:false,message:'Saldo tidak cukup.'};
 s.money-=a.cost;s.life.health=Math.max(0,Math.min(100,s.life.health+(a.health||0)));
 s.life.happiness=Math.max(0,Math.min(100,s.life.happiness+(a.happiness||0)));
 s.life.knowledge=Math.min(100,s.life.knowledge+(a.knowledge||0));
 s.life.discipline=Math.min(100,s.life.discipline+(a.discipline||0));
 s.energy=Math.max(0,Math.min(100,s.energy+a.energy));
 s.life.day=(s.life.day||1)+1;s.day=(s.day||1)+1;
 s.dailyLog.unshift({day:s.day,kind:'activity',text:a.label});
 s.dailyLog=s.dailyLog.slice(0,30);
 return {ok:true,message:a.label+' selesai. Progres kehidupan diperbarui.'};
}
export function talkToNpc(s,id,choice='talk'){
 ensureSimulationState(s);const npc=NPCS.find(n=>n.id===id);if(!npc)return {ok:false,message:'Karakter tidak ditemukan.'};
 const gain=choice==='help'?7:choice==='learn'?5:3;
 s.npcRelations[id]=Math.min(100,(s.npcRelations[id]||0)+gain);
 s.life.happiness=Math.min(100,s.life.happiness+2);
 s.dailyLog.unshift({day:s.day,kind:'social',text:'Berinteraksi dengan '+npc.name});
 return {ok:true,message:npc.name+': '+(choice==='help'?'Terima kasih sudah membantu tim.':choice==='learn'?'Mari kita bahas cara mengembangkan kemampuanmu.':'Senang bisa ngobrol. Jaga komunikasi dan saling dukung!')};
}
export function buyLifeItem(s,item){
 ensureSimulationState(s);const items={meal:{cost:45000,health:5,happiness:3,label:'Makanan bergizi'},book:{cost:85000,knowledge:10,label:'Buku pengembangan diri'},decor:{cost:150000,happiness:8,label:'Dekorasi rumah'}};
 const x=items[item];if(!x||s.money<x.cost)return {ok:false,message:'Saldo tidak cukup atau barang tidak tersedia.'};
 s.money-=x.cost;for(const k of ['health','happiness','knowledge'])if(x[k])s.life[k]=Math.min(100,s.life[k]+x[k]);
 s.dailyLog.unshift({day:s.day,kind:'purchase',text:'Membeli '+x.label});
 return {ok:true,message:x.label+' berhasil dibeli.'};
}
export function lifeProgress(s){
 ensureSimulationState(s);const l=s.life;
 return Math.round((l.health+l.happiness+l.knowledge+l.discipline)/4);
}

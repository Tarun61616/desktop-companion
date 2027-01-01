// Data-driven companions, care progression, inventory, sprite discovery and animation.
const POKEMON = [
  { id:'totodile', name:'Totodile', type:'Water', fallback:'gatorlet', movement:'energetic', scale:1, speed:1.15, animations:['idle','walk','run','jump','watergun','sleep','happy','sad','bite','interaction'], paths:{ idle:'idle', walk:'walk', run:'run', jump:'jump', watergun:'watergun', sleep:'sleep', happy:'happy', sad:'sad', bite:'bite', interaction:'interaction' } },
  { id:'gastly', name:'Gastly', type:'Ghost', fallback:'wispy', movement:'float', scale:1, speed:.72, animations:['idle','float','drift','sleep','disappear','reappear','happy','interaction'], paths:{ idle:'idle', float:'float', drift:'drift', sleep:'sleep', disappear:'disappear', reappear:'reappear', happy:'happy', interaction:'interaction' } },
  { id:'mew', name:'Mew', type:'Psychic', fallback:'whisk', movement:'playful-float', scale:.95, speed:.9, animations:['idle','float','play','follow','hover','sleep','happy','sad','interaction'], paths:{ idle:'idle', float:'float', play:'play', follow:'follow', hover:'hover', sleep:'sleep', happy:'happy', sad:'sad', interaction:'interaction' } },
];
const DEX_IDS={totodile:158,gastly:92,mew:151};
const SPRITE_URLS={
  animated:id=>`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${DEX_IDS[id]}.gif`,
  classic:id=>`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${DEX_IDS[id]}.png`,
  '2.5d':id=>`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${DEX_IDS[id]}.png`,
};
const INITIAL_ITEMS = [
  { id:'berry', name:'Oran Berry', description:'A sweet snack that eases hunger.', category:'Food', icon:'🫐', quantity:5, effect:{hunger:24,happiness:2} },
  { id:'puff', name:'Poffin', description:'A little treat that brightens the day.', category:'Food', icon:'🍓', quantity:3, effect:{hunger:16,happiness:8} },
  { id:'ball', name:'Bouncy Ball', description:'A quick game for a playful friend.', category:'Toy', icon:'🔴', quantity:2, effect:{happiness:12,energy:-6,xp:4} },
  { id:'star', name:'Shiny Star', description:'A small keepsake for your bag.', category:'Collectible', icon:'⭐', quantity:1, effect:{} },
  { id:'ribbon', name:'Soft Ribbon', description:'A keepsake accessory waiting for your artwork.', category:'Accessory', icon:'🎀', quantity:1, effect:{} },
  { id:'flower', name:'Window Flower', description:'A little desk decoration.', category:'Decoration', icon:'🌼', quantity:1, effect:{} },
];
// How fast needs change. Sleeping pets use up half as much; time away is gentler, capped and never drops a need below `awayFloor`.
const NEEDS = { hungerPerHour:6, happinessPerHour:4, awayHungerPerHour:1.2, awayHappinessPerHour:1, floor:10, awayFloor:25, awayMaxHours:8, energyPerMinuteAsleep:2, minNapMinutes:10 };
const MINUTE = 60000;
const PetSystem = {
  data:null, timers:new Map(),
  defaults() { return { version:1, lastTick:Date.now(), selected:'totodile', pets:Object.fromEntries(POKEMON.map(p=>[p.id,this.newPet()])), inventory:INITIAL_ITEMS.map(x=>({...x})), settings:{quality:'balanced',speed:1,scale:1,sound:false,login:false,alwaysOnTop:true,spriteStyle:'animated',needs:true,sleep:true}, activity:[] }; },
  newPet(){return {hunger:72,happiness:72,energy:82,experience:0,level:1,friendship:0,lastInteraction:Date.now(),sleeping:false};},
  // Loads characters made in the Create tab and makes sure every pet has its own stats.
  syncCustom(){if(typeof CustomPets!=='undefined')CustomPets.sync();if(this.data)for(const p of POKEMON)this.data.pets[p.id]||=this.newPet();},
  adopt(latest){if(!this.valid(latest))return;this.data=latest;this.syncCustom();},
  init() {
    const saved=Store.get('pokemon-save',null), base=this.defaults();
    this.data=this.valid(saved)?{...base,...saved,pets:{...base.pets,...saved.pets},settings:{...base.settings,...saved.settings},inventory:Array.isArray(saved.inventory)?saved.inventory:base.inventory}:base;
    // Saves from before the shared clock fall back to the last interaction.
    if(this.valid(saved)&&!saved.lastTick) this.data.lastTick=Math.max(...Object.values(this.data.pets).map(x=>x.lastInteraction||Date.now()));
    this.syncCustom();if(!POKEMON.some(p=>p.id===this.data.selected))this.data.selected=POKEMON[0].id;
    this.advance(); this.save(); this.bind(); this.render(); this.startBehaviour();
  },
  valid(x) { return !!x && x.version===1 && x.pets && typeof x.pets==='object' && Array.isArray(x.inventory); },
  save(){Store.set('pokemon-save',this.data);window.dispatchEvent(new Event('pokemon-save'));},
  current(){return POKEMON.find(x=>x.id===this.data.selected)||POKEMON[0];},
  stats(id=this.data.selected){return this.data.pets[id];},
  log(text){this.data.activity.unshift({text,at:Date.now()});this.data.activity=this.data.activity.slice(0,8);},
  select(id){if(!POKEMON.some(p=>p.id===id))return;this.data.selected=id;this.save();this.render();window.dispatchEvent(new Event('pokemon-selection'));},
  // Players can switch either part of care off in Settings; older saves have neither key and count as on.
  needsOn(){return this.data.settings.needs!==false;},
  sleepOn(){return this.data.settings.sleep!==false;},
  wakeAll(){for(const p of POKEMON){const s=this.stats(p.id);if(!s.sleeping)continue;s.sleeping=false;if(p.id===this.data.selected)this.animate('idle');}},
  care(action){if(action==='sleep'&&!this.sleepOn())return;const s=this.stats(), name=this.current().name; s.lastInteraction=Date.now();s.sleeping=false;
    if(action==='feed'){const food=this.data.inventory.find(i=>i.category==='Food'&&i.quantity>0);if(!food){Companion.say('Your bag is out of snacks.',2500);return;}food.quantity--;s.hunger=Math.min(100,s.hunger+(food.effect.hunger||15));s.happiness=Math.min(100,s.happiness+(food.effect.happiness||3));this.log(`${name} enjoyed ${food.name}.`);this.animate('happy');Companion.say(`${name} enjoyed a ${food.name}!`);}
    else if(action==='play'){s.happiness=Math.min(100,s.happiness+10);if(this.sleepOn())s.energy=Math.max(0,s.energy-6);s.experience+=5;this.log(`Played with ${name}.`);this.animate('play');Companion.say(`${name} had fun playing!`);}
    else if(action==='pet'){s.happiness=Math.min(100,s.happiness+4);s.friendship++;this.log(`Spent a quiet moment with ${name}.`);this.animate('interaction');Companion.say(`${name} leans into your hand.`);}
    else if(action==='sleep'){s.sleeping=!s.sleeping;s.sleepSince=Date.now();this.log(s.sleeping?`${name} settled down for a nap.`:`${name} woke up.`);this.animate(s.sleeping?'sleep':'reappear');}
    if(s.experience>=s.level*25){s.experience-=s.level*25;s.level++;this.log(`${name} reached level ${s.level}!`);Companion.say(`${name} grew to level ${s.level}!`,3500);}
    this.save();this.render();
  },
  useItem(id){const item=this.data.inventory.find(x=>x.id===id);if(!item||item.quantity<1)return;if(item.category==='Food'){const s=this.stats();item.quantity--;s.hunger=Math.min(100,s.hunger+(item.effect.hunger||15));s.happiness=Math.min(100,s.happiness+(item.effect.happiness||3));s.lastInteraction=Date.now();s.sleeping=false;this.log(`${this.current().name} enjoyed ${item.name}.`);this.animate('happy');Companion.say(`${this.current().name} enjoyed a ${item.name}!`);this.save();this.render();return;}if(item.category==='Toy'){this.care('play');item.quantity=Math.max(0,item.quantity-1);this.save();this.render();return;}Companion.say(`${item.name} is a keepsake for now.`,2500);},
  bind(){document.querySelectorAll('[data-care]').forEach(b=>b.addEventListener('click',()=>this.care(b.dataset.care)));document.querySelectorAll('[data-sprite-style]').forEach(b=>b.addEventListener('click',()=>this.setSpriteStyle(b.dataset.spriteStyle)));window.addEventListener('storage',e=>{if(e.key==='dc:pokemon-save'||e.key==='dc:custom-pets'){this.adopt(Store.get('pokemon-save'));this.render();}});['settingPin','settingLogin','settingQuality','settingSpeed','settingScale','settingSound','settingNeeds','settingSleep'].forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener('change',()=>this.settingChanged(id));});},
  setSpriteStyle(style){if(!['animated','classic','2.5d','custom'].includes(style))return;this.data.settings.spriteStyle=style;this.save();document.querySelectorAll('[data-sprite-style]').forEach(b=>b.classList.toggle('selected',b.dataset.spriteStyle===style));window.dispatchEvent(new CustomEvent('pokemon-appearance',{detail:style}));},
  settingChanged(id){const s=this.data.settings; s.quality=document.getElementById('settingQuality').value;s.speed=Number(document.getElementById('settingSpeed').value);s.scale=Number(document.getElementById('settingScale').value);s.sound=document.getElementById('settingSound').checked;s.login=document.getElementById('settingLogin').checked;s.alwaysOnTop=document.getElementById('settingPin').checked;s.needs=document.getElementById('settingNeeds').checked;s.sleep=document.getElementById('settingSleep').checked;if(!s.sleep)this.wakeAll();this.save();windowControls.setAlwaysOnTop(s.alwaysOnTop);windowControls.setLoginItem(s.login);this.render();window.dispatchEvent(new Event('pokemon-settings'));},
  render(){const p=this.current(),s=this.stats();if(!document.getElementById('homeStats'))return;const stats=[['Hunger',Math.round(s.hunger)],['Happiness',Math.round(s.happiness)],['Energy',Math.round(s.energy)],['Friendship',Math.min(100,s.friendship*5)]];
    document.getElementById('homeGreeting').textContent=`${p.name} · Level ${s.level}`;
    document.getElementById('homeStats').innerHTML=stats.map(([n,v])=>`<div class="stat"><div><span>${n}</span><b>${n==='Friendship'?s.friendship:v+'%'}</b></div><div class="meter"><i style="width:${v}%"></i></div></div>`).join('')+`<p class="muted small">${s.experience}/${s.level*25} XP to next level</p><h4>Recent activity</h4><ul class="activity">${(this.data.activity.slice(0,4).map(x=>`<li>${escapeHTML(x.text)}</li>`).join(''))||'<li>Ready for a first hello.</li>'}</ul>`;
    const cards=POKEMON.map(x=>{const q=this.data.pets[x.id];return `<button class="collection-card ${x.id===p.id?'selected':''}" data-select="${x.id}">${x.custom?`<span class="collection-art">${Character.svg(x.custom)}</span>`:'<span class="collection-emoji">✦</span>'}<b>${escapeHTML(x.name)}</b><small>Lv. ${q.level} · ${x.movement.replace('custom-','').replace('-',' ')}</small><span class="muted small">${x.custom?'Made by you':'Sprite folder ready'}</span></button>`;}).join('');
    document.getElementById('collectionGrid').innerHTML=cards;document.querySelectorAll('[data-select]').forEach(b=>b.addEventListener('click',()=>this.select(b.dataset.select)));
    document.getElementById('inventoryList').innerHTML=this.data.inventory.map(i=>`<div class="inventory-item"><span class="item-icon">${i.icon}</span><div><b>${i.name}</b><small>${i.description} · ×${i.quantity}</small></div><button data-use="${i.id}" ${i.quantity<1?'disabled':''}>Use</button></div>`).join('');document.querySelectorAll('[data-use]').forEach(b=>b.addEventListener('click',()=>this.useItem(b.dataset.use)));
    const a=this.data.settings;document.getElementById('settingPin').checked=a.alwaysOnTop;document.getElementById('settingLogin').checked=a.login;document.getElementById('settingQuality').value=a.quality;document.getElementById('settingSpeed').value=a.speed;document.getElementById('settingScale').value=a.scale;document.getElementById('settingSound').checked=a.sound;document.getElementById('settingNeeds').checked=this.needsOn();document.getElementById('settingSleep').checked=this.sleepOn();const nap=document.querySelector('[data-care="sleep"]');nap.disabled=!this.sleepOn();nap.title=this.sleepOn()?'':'Sleep is turned off in Settings';document.querySelectorAll('[data-sprite-style]').forEach(b=>b.classList.toggle('selected',b.dataset.spriteStyle===(a.spriteStyle||'animated')));
  },
  stateForAnimation:'idle', animate(state){this.stateForAnimation=state;window.dispatchEvent(new CustomEvent('pokemon-animation',{detail:state}));},
  // Brings every pet up to date. The floating pet and the dashboard both call this, so the time already
  // counted is saved in `lastTick`; whichever window is second finds nothing left to apply.
  advance(now=Date.now()){
    const minutes=(now-this.data.lastTick)/MINUTE;
    if(!(minutes>=0)){this.data.lastTick=now;return false;} // clock moved back
    if(minutes<.9)return false;
    this.data.lastTick=now;
    const away=minutes>5, counted=away?Math.min(minutes,NEEDS.awayMaxHours*60):minutes, floor=away?NEEDS.awayFloor:NEEDS.floor;
    const lower=(value,perHour)=>value>floor?Math.max(floor,value-perHour*counted/60):value;
    if(!this.sleepOn())this.wakeAll();
    for(const p of POKEMON){const s=this.stats(p.id), rate=!this.needsOn()?0:s.sleeping?.5:1;
      s.hunger=lower(s.hunger,rate*(away?NEEDS.awayHungerPerHour:NEEDS.hungerPerHour));
      s.happiness=lower(s.happiness,rate*(away?NEEDS.awayHappinessPerHour:NEEDS.happinessPerHour));
      if(s.sleeping){
        s.energy=Math.min(100,s.energy+NEEDS.energyPerMinuteAsleep*minutes);
        // Fully rested pets get up by themselves, but a nap started at full energy still lasts a little while.
        if(s.energy>=100&&now-(s.sleepSince||0)>=NEEDS.minNapMinutes*MINUTE){s.sleeping=false;this.log(`${p.name} woke up feeling rested.`);if(p.id===this.data.selected)this.animate('idle');}
      }else if(!away&&this.sleepOn()&&s.energy<30&&Math.random()<.12){s.sleeping=true;s.sleepSince=now;if(p.id===this.data.selected)this.animate('sleep');}
    }
    return true;
  },
  tick(now=Date.now()){this.adopt(Store.get('pokemon-save',null));if(this.advance(now))this.save();this.render();},
  startBehaviour(){this.behaviourTimer=setInterval(()=>this.tick(),MINUTE);},
  assetConfig(id){return POKEMON.find(p=>p.id===id);}
};
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

// Renderer-side loader supports animated GIFs, single PNGs and numbered frame sequences.
const AssetEngine={
  frame:0, timer:null, animation:'idle', sequences:new Map(), candidates(id,state){const c=PetSystem.assetConfig(id);const folders=[...new Set([c.paths[state]||state,c.paths.idle||'idle'])];const files=folders.flatMap(folder=>{const root=`assets/pokemon/${id}/${folder}/`;return [`${root}animation.gif`,`${root}sprite.gif`,`${root}sprite.png`,`${root}0001.png`,`${root}1.png`];});const style=PetSystem.data.settings.spriteStyle||'animated';const chosen=style==='custom'?null:(SPRITE_URLS[style]||SPRITE_URLS.animated)(id);return style==='custom'?[...files,SPRITE_URLS.animated(id)]:[chosen,...files];},
  async load(id,state='idle'){const img=document.getElementById('assetSprite');if(!img)return false;this.animation=state;if(!PetSystem.assetConfig(id)||PetSystem.assetConfig(id).custom)return false;const candidates=this.candidates(id,state);const pathFor=(src)=>src.startsWith('assets/')?src.slice(0,src.lastIndexOf('/')+1):'';for(const src of candidates){if(img.getAttribute('src')===src){img.classList.remove('hidden');return true;}const ok=await new Promise(resolve=>{const probe=new Image();probe.onload=()=>{img.src=src;resolve(true);};probe.onerror=()=>resolve(false);probe.src=src;});if(ok){clearInterval(this.timer);img.classList.remove('hidden');if(src.endsWith('.png'))this.loadFrames(pathFor(src),src);return true;}}img.classList.add('hidden');return false;},
  async loadFrames(root,first){const urls=[first];for(let i=2;i<=60;i++){const src=`${root}${String(i).padStart(4,'0')}.png`;const ok=await new Promise(resolve=>{const probe=new Image();probe.onload=()=>resolve(true);probe.onerror=()=>resolve(false);probe.src=src;});if(!ok)break;urls.push(src);}if(urls.length<2)return;this.sequences.set(root,urls);let n=0;this.timer=setInterval(()=>{const img=document.getElementById('assetSprite');if(!img||this.animation!==PetSystem.stateForAnimation)return;img.src=urls[n++%urls.length];},PetSystem.assetConfig(PetSystem.current().id).fps?1000/PetSystem.assetConfig(PetSystem.current().id).fps:140);}
};

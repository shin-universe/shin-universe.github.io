/* Shin Universe guide bot: scripted engine + chat UI. Needs guide-data.js first. */
(function(){
const S=window.SHIN;const{GOALS,MIX,SHIKI,TYPES,JIN,UA,TIER,LINES,STATS,CATS,THEMES,TPL,FLAGS,FAQ}=S;
const AT=[...TYPES,JIN];/* 0-7 wheel, 8 Jin */
const PCT=[100,80,60,40,20];
const mast=(u,j)=>u===8?(j===8?100:80):j===8?0:PCT[Math.min(Math.abs(u-j),8-Math.abs(u-j))];
const uaById=Object.fromEntries(UA.map(a=>[a.id,a]));
const rnd=a=>a[Math.random()*a.length|0];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const CX=["","Simple","Medium","Complex","Very complex"];
const DISC_FULL="**Remember:** I'm only a scripted bot, not JP. I can't make a finished Shiki-Genkai for you, only give you a direction and ideas. JP gives the final blessing, may ask for changes, and in the worst case it might not work the way you imagined. You have to be okay with that risk.";
let discShown=0;const disc=()=>discShown++?"_Just a direction. JP has the final word._":DISC_FULL;

/* ---------- text helpers ---------- */
const norm=s=>(" "+String(s).toLowerCase().replace(/[ä]/g,"a").replace(/[ö]/g,"o").replace(/[ü]/g,"u").replace(/ß/g,"ss").replace(/[ōō]/g,"o").replace(/ū/g,"u").replace(/[’`´]/g,"'").replace(/[^a-z0-9%'&\- ]+/g," ").replace(/-/g," ").replace(/\s+/g," ").trim()+" ");
const lev=(a,b)=>{if(Math.abs(a.length-b.length)>2)return 9;const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]};
const has=(n,re)=>re.test(n);
const tName=i=>AT[i].n;
const an=w=>/^[AEIOU]/.test(w)?"An":"A";
const list=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];

/* ---------- entity index ---------- */
const AMB=new Set(["in","en","ten","ken","ko","kou","sin","kar","ka","shu","sai","zen","rio"]);
const IDX=[];/* [alias, kind, id] */
AT.forEach((t,i)=>t.al.forEach(a=>IDX.push([a,"type",i])));
UA.forEach(a=>a.al.forEach(x=>IDX.push([norm(x).trim(),"ua",a.id])));
STATS.forEach(s=>s.al.forEach(x=>IDX.push([x,"stat",s.id])));
THEMES.forEach(t=>t.al.forEach(x=>IDX.push([x,"theme",t.id])));
const CTXW=/\b(genkai|genkais|ability|abilities|universal|basic|basics|learn|learning|learned|prereq\w*|require\w*|unlock\w*|scroll|technique|techniques|vs|versus|compare|difference|before|after|need|needs|hard|easy|long)\b/;

function entities(raw){
  const n=norm(raw),toks=n.trim().split(" "),out=[];const seen=new Set();
  const push=(k,id,pos)=>{const key=k+":"+id;if(!seen.has(key)){seen.add(key);out.push({k,id,pos})}};
  const words=raw.replace(/[^\p{L}\p{N}\s'-]/gu," ").split(/\s+/).filter(Boolean);
  const capAt=w=>words.some((x,i)=>i>0&&x.toLowerCase()===w&&/^[A-ZŌŪ]/.test(x));
  const quoted=w=>new RegExp(`["'“”]${w}["'“”]`,"i").test(raw);
  for(const[a,k,id]of IDX){
    if(a.includes(" ")){const p=n.indexOf(" "+a+" ");if(p>=0)push(k,id,p);continue}
    const p=n.indexOf(" "+a+" ");if(p<0)continue;
    if(k==="ua"&&AMB.has(a)){
      let ok=capAt(a)||quoted(a)||toks.length<=2;
      if(!ok&&a!=="in")ok=toks.length<=4||CTXW.test(n);
      if(!ok&&a==="in")ok=/ (what is|whats|what's|explain|learn|learning|about|the|with|vs|versus|and|than|to|or) in( ability| genkai)? $/.test(n)||/ in (ability|genkai) /.test(n)||/^ in (vs|or|and) /.test(n);
      if(!ok)continue;
    }
    if(k==="type"&&a==="gin"&&!/ gin /.test(n))continue;
    push(k,id,p);
  }
  /* fuzzy: typos in longer words */
  for(const w of toks){if(w.length<5)continue;if(IDX.some(([a])=>a===w))continue;
    let best=null,bd=9;for(const[a,k,id]of IDX){if(a.includes(" ")||a.length<5||k==="theme")continue;const d=lev(w,a);const lim=a.length>=8?2:1;if(d<=lim&&d<bd){bd=d;best=[k,id]}}
    if(best)push(best[0],best[1],n.indexOf(w))}
  out.sort((a,b)=>a.pos-b.pos);return out;
}
const pick=(es,k)=>es.filter(e=>e.k===k).map(e=>e.id);

/* ---------- intents ---------- */
const I={
 hi:/^ (hi|hey|hello|yo|hallo|moin|sup|whats up|good (morning|evening|day)|servus|hola)( there| guide| bot| claude)?[ !.]*$/,
 thx:/\b(thanks|thank you|thx|ty|danke|cheers|appreciate)\b/,
 build:/\b(build|make|create|design|craft|invent|come up with|generate|brainstorm|help me with|help me make|help me build|start)\b.*\b(genkai|shiki|ability|power|kit|technique set|character ability)\b|\b(genkai|ability) (builder|workshop|maker|creator)\b|\bworkshop\b|\bbuild a genkai\b|\bmake a genkai\b/,
 check:/\b(can i|could i|can my|could my|is it possible|possible|would (it|this|that|my)|does (it|this|that) work|work\??$|allowed|op|overpowered|too strong|broken|balanced|fair|check (my|this|an?)|rate (my|this)|what do you think|is this ok|is that ok)\b/,
 cmp:/\b(vs|versus|difference|differences|different|differ|compare|comparison|compared|between|or|better|same)\b/,
 mast:/%|\b(percent|percentage|mastery|how good|how well|good at|bad at|neighbou?rs?|next to|opposite|wheel|secondary)\b/,
 ex:/\b(examples?|e g|for instance|show me|ideas?|inspiration|like what|such as|sample)\b/,
 simple:/\b(simple|simpler|simply|easy words|eli5|basically|dumb|in short|tldr|tl dr|short version|quick)\b/,
 deep:/\b(more detail|details|detailed|deeper|elaborate|in depth|full|explain more|tell me more|more about|longer)\b/,
 syn:/\b(synerg\w*|combo|combos|combine|combining|combination|pair|works? (well )?with|goes with|together|mix|mixing)\b/,
 pre:/\b(need|needs|require|required|requires|requirement|requirements|prereq\w*|before|unlock|unlocks|order|path|first|chain|lead to|leads to)\b/,
 time:/\b(how long|time to learn|takes|hard to learn|difficult|difficulty|easiest|hardest|how hard|how easy|fastest)\b/,
 weak:/\b(weak|weakness|weaknesses|downside|downsides|limit|limits|cons|struggle|problem with)\b/,
 should:/\b(should i|worth|who needs|do i need|useful|recommend|which should|what should i learn|good for me|best for me)\b/,
 all:/\b(list|all|every|overview|which (types|abilities)|what (types|abilities) (are there|exist))\b/,
 mytype:/\b(my type is|i am an?|i'?m an?|im an?|i have|my main type|i play an?|i got)\b/,
 cats:/\b(categor\w*|attack utility|kit|good ability set|what should .* (have|cover)|cover|roles?|balanced kit|movement ability|quality of life|qol)\b/,
 control:/\b(\d+)\s*(simple|easy|medium|mid|complex|complicated|hard|very complex|very complicated)\b/,
 random:/\b(random|surprise me|anything|whatever|you choose|you pick|dont know|don't know|not sure|no idea)\b/,
 more:/^ (more|another|next|again|more please|one more|go on|continue) $/,
 yes:/^ (yes|yeah|yep|ok|okay|sure|go|do it|ja|klar) $/,
 types:/\b(types?|shin types?)\b/,
 uaWord:/\b(scroll|genkais|universal|basic abilities|basics|universals|universal abilities|base abilities|foundation|foundations)\b/,
 heal:/\b(heal|healing|regenerat\w*|recover|medic|doctor)\b/
};

/* ---------- chat context ---------- */
const C={last:null,myType:null,ws:null,shown:{}};
const markShown=(key,arr,k=3)=>{const s=C.shown[key]||(C.shown[key]=new Set());let pool=arr.map((x,i)=>i).filter(i=>!s.has(i));if(pool.length<k){s.clear();pool=arr.map((x,i)=>i)}const sel=shuffle(pool).slice(0,k);sel.forEach(i=>s.add(i));return sel.map(i=>arr[i])};

/* ---------- answer builders ---------- */
const R=(text,chips=[],link=null)=>({text:text.replace(/\n{3,}/g,"\n\n").trim(),chips,link});
const typeLink=i=>["type-"+AT[i].id,AT[i].n];
const neigh=i=>i===8?[]:[(i+7)%8,(i+1)%8];
const opp=i=>i===8?null:(i+4)%8;

function wheelLine(i){if(i===8)return"**Jin:** 80% in all eight types, no type at 100%. Normal users can't learn Jin.";const[a,b]=neigh(i);const s2=[(i+6)%8,(i+2)%8].map(tName),s3=[(i+5)%8,(i+3)%8].map(tName);return`**On the wheel:** ${tName(i)} 100% · ${tName(a)} and ${tName(b)} 80% · ${s2.join(" and ")} 60% · ${s3.join(" and ")} 40% · ${tName(opp(i))} 20% (opposite).`}
function typeOverview(i){C.last={k:"type",id:i};const t=AT[i];
 return R(`**${t.n}**\n${t.one}\n\n${t.simple}${i===8?"":"\n\n"+wheelLine(i)}`,[["Explain in detail",`explain ${t.n} in detail`],["Examples",`${t.n} examples`],["Am I locked into one style?",`${t.n} am i forced to one playstyle`],["Can I mix types?","can i mix types"],["Build a Shiki-Genkai as "+t.n,()=>wsStart(null,i)]],typeLink(i))}
function typeDeep(i){C.last={k:"type",id:i};const t=AT[i];
 return R(`**${t.n} in detail**\n${t.deep}\n\n**Strong at:** ${t.good}\n**Weak at:** ${t.weak}\n\n**Genkai that fit:** ${t.ua.map(id=>uaById[id].n).join(", ")}.`,[["Examples",`${t.n} examples`],["Synergies",`${t.n} synergies`],["Explain it simpler",`${t.n} simple`]],typeLink(i))}
function typeSimple(i){C.last={k:"type",id:i};const t=AT[i];return R(`**${t.n}, simply put:**\n${t.simple}`,[["More detail",`explain ${t.n} in detail`],["Examples",`${t.n} examples`]])}
function typeEx(i){C.last={k:"type",id:i};const t=AT[i];const ex=markShown("tex"+i,t.ex,3);
 return R(`**${t.n} examples:**\n${ex.map(e=>"• "+e).join("\n")}\n\nThese are just examples. Your own version depends on your Shiki-Genkai.`,[["More examples",`${t.n} examples`],["Build my own",()=>wsStart(null,i)],["Synergies",`${t.n} synergies`]],typeLink(i))}
const PAIR={"0-1":"**Body + gear:** harden your body and your weapon at the same time. A natural melee combo.","1-2":"**Objects + shapes:** reinforce a shape you made from Shin, or shape Shin around a real object to upgrade it.","2-3":"**Fast shape, real object:** shape something quickly with Transformation, make it real with Materialization when it has to hold.","3-4":"**Real objects with properties:** create a real blade or net, then give it your theme's property: burning, sticky, freezing.","4-5":"**The classic:** turn your Shin into your theme with Transmutation, then send it out at full strength with Emission.","5-6":"**Send and steer:** send Shin out, then steer it, or leave marks that let you control things later.","6-7":"**Amplify and steer:** boost energy with Catalyzation, then control where it goes with Manipulation. Catalyzation users do this constantly.","0-7":"**Amplified body:** amplify your own body's energy, so punches and speed go far beyond what your muscles could do."};
const pairTxt=(a,b)=>PAIR[Math.min(a,b)+"-"+Math.max(a,b)]||(a===0&&b===7||a===7&&b===0?PAIR["0-7"]:null);
function typeSyn(i){C.last={k:"type",id:i};const t=AT[i];
 if(i===8)return R(`**Jin synergies:** a Jin user can combine **any** types, all at 80%. The best Jin builds use a theme that naturally touches many types, like paper (Materialization, Reinforcement, Transformation, Emission) or sound (Catalyzation, Manipulation, Emission).\n\nThe trap: a narrow theme like "fire only" uses two or three types, and a specialist would just do it better at 100%.`,[["Jin examples","jin examples"],["Build a Jin Shiki-Genkai",()=>wsStart(null,8)]]);
 const[a,b]=neigh(i);
 return R(`**${t.n} synergies** (your neighbours at 80%):\n• **+ ${tName(a)}:** ${pairTxt(i,a)}\n• **+ ${tName(b)}:** ${pairTxt(i,b)}\n\n**Also possible at 60%:** ${tName((i+6)%8)} and ${tName((i+2)%8)}, noticeably weaker but still useful for small tricks.\n**Genkai that combo well:** ${t.ua.slice(0,4).map(id=>uaById[id].n).join(", ")}.`,[["Compare with "+tName(a),`${t.n} vs ${tName(a)}`],["Compare with "+tName(b),`${t.n} vs ${tName(b)}`],["Build a Shiki-Genkai",()=>wsStart(null,i)]],typeLink(i))}
function typeWeak(i){C.last={k:"type",id:i};const t=AT[i];return R(`**${t.n}: limits**\n${t.weak}\n\n${wheelLine(i)}\n\nWeak spots aren't the end: smart techniques, Genkai and teammates cover a lot.`,[["Synergies",`${t.n} synergies`]])}
function mastTable(u){C.last={k:"type",id:u};const rows=AT.map((t,j)=>[t.n,mast(u,j)]).filter(r=>u===8||r[0]!=="Jin").sort((a,b)=>b[1]-a[1]);
 return R(`**As a${/^[AEIOU]/.test(AT[u].n)?"n":""} ${AT[u].n} user:**\n${rows.map(r=>`• ${r[0]}: **${r[1]}%**`).join("\n")}${u===8?"":"\n• Jin: can't be learned by normal types"}\n\nThe % is **mastery**, how well and how far you can use that type, not a damage number.`,[["Examples",`${AT[u].n} examples`],["Build my Shiki-Genkai",()=>wsStart(null,u)]])}
const CMPX={"2-3":"**Transformation** makes your Shin **imitate** a thing: shape and function, but it's still Shin. **Materialization** creates a **real, physical** object out of Shin.\n\nA Shin-shaped ladder (Transformation) vs. a real ladder made from Shin (Materialization).","2-4":"**Transformation** copies a thing's **shape and job** (a car, a key). **Transmutation** copies a thing's **properties** (heat, stickiness, cold).\n\nShin shaped like a sword = Transformation. Shin that burns like fire = Transmutation.","3-4":"**Materialization** creates **real objects**. **Transmutation** gives Shin **properties**.\n\nA real chain from Shin = Materialization. Shin that's sticky like glue = Transmutation. Together: a real chain that burns.","0-1":"**Vitalization** works on **your own body** (in and close around it). **Reinforcement** works on **objects that already exist**: what you hold, wear and touch.\n\nHarder fists = Vitalization. A harder bat = Reinforcement (with Shu).","6-7":"**Manipulation** **controls** existing things. **Catalyzation** **amplifies** energy, and can even **create** energy.\n\nMoving a flame = Manipulation. Turning that flame into an inferno = Catalyzation. Catalyzation users often use Manipulation on the side, not necessarily the other way round.","4-5":"**Transmutation** decides **what your Shin is like** (fire, ice, elastic). **Emission** decides **where it goes**: out of your body, at full strength over distance and time.\n\nTogether they're the classic ranged combo: a fireball that never shrinks.","3-5":"**Materialization** makes **real objects**. **Emission** sends **raw Shin** out that stays strong and can keep working without you.\n\nA real thrown knife you created = Materialization. A Shin shot or a Shin trap = Emission.","0-4":"They're **opposites** on the wheel. **Vitalization** works inside and around your own body. **Transmutation** gives Shin properties of something else. A Vitalization user has only 20% Transmutation, and the other way round.","5-6":"**Emission** sends raw Shin out and lets it keep working. **Manipulation** controls things that already exist. Together: send something out, then steer it.","1-5":"They're **opposites**. **Reinforcement** strengthens objects you hold and touch. **Emission** sends Shin away from you. A Reinforcement user has only 20% Emission.","3-7":"They're **opposites**. **Materialization** makes real objects. **Catalyzation** amplifies and creates energy. One builds matter, the other boosts energy.","2-6":"They're **opposites**. **Transformation** shapes Shin into imitations. **Manipulation** controls what already exists and can't create anything."};
function cmpTypes(a,b){C.last={k:"type",id:a};
 if(a===8||b===8){const o=a===8?b:a;return R(`**Jin vs ${tName(o)}**\nA ${tName(o)} specialist has **100%** in ${tName(o)} and 80% in its two neighbours. A **Jin** user has **80% in everything**, ${tName(o)} included.\n\nIn pure ${tName(o)}, the specialist wins. Jin wins when the Shiki-Genkai really uses many types.`,[["What is Jin?","what is jin"],[tName(o)+" examples",`${tName(o)} examples`]])}
 const key=Math.min(a,b)+"-"+Math.max(a,b);const d=Math.min(Math.abs(a-b),8-Math.abs(a-b));
 const body=CMPX[key]||`**${tName(a)}:** ${AT[a].one}\n**${tName(b)}:** ${AT[b].one}`;
 return R(`**${tName(a)} vs ${tName(b)}**\n${body}\n\n**On the wheel:** ${d===0?"same type":d+" step"+(d>1?"s":"")+" apart"}. ${an(tName(a))} ${tName(a)} user has **${mast(a,b)}%** ${tName(b)}, and ${an(tName(b)).toLowerCase()} ${tName(b)} user has **${mast(b,a)}%** ${tName(a)}.`,[[tName(a)+" examples",`${tName(a)} examples`],[tName(b)+" examples",`${tName(b)} examples`]])}
function allTypes(){return R(`**The 9 Shin types.** Eight sit on a wheel, Jin sits in the middle:\n${AT.map((t,i)=>`• **${t.n}:** ${t.one}`).join("\n")}\n\n**The wheel rule:** your own type 100%, both neighbours 80%, then 60%, 40%, and the opposite type 20%. Order: Vitalization → Reinforcement → Transformation → Materialization → Transmutation → Emission → Manipulation → Catalyzation → back to Vitalization.`,[["Most confused: Transformation vs Materialization","transformation vs materialization"],["Which type fits me?","which type fits me"],["What is Jin?","what is jin"]],["types","Shin Types"])}

/* Genkai */
const chainOf=id=>{const out=[];const go=x=>{uaById[x].pre.forEach(go);if(!out.includes(x))out.push(x)};go(id);return out};
const unlocks=id=>UA.filter(a=>a.pre.includes(id)).map(a=>a.n);
const uaLabel=a=>`${a.n} ${a.k}`;
function uaOverview(id){C.last={k:"ua",id};const a=uaById[id];const ch=chainOf(id);const un=unlocks(id);
 return R(`**${uaLabel(a)}** · ${TIER[a.tier]} to learn\n${a.txt}\n\n**Example:** ${a.ex}\n**Who needs it:** ${a.who}\n**Requirements:** ${a.pre.length?preTxt(a):"none, you can start any time"}${un.length?"\n**Unlocks:** "+un.join(", "):""}${a.time?"\n**Learning time:** "+a.time:""}`,[["Compare: "+uaCmpChip(id).replace(/\b\w/g,c=>c.toUpperCase()).replace(" Vs "," vs "),uaCmpChip(id)],["All Genkai","list Genkai"],["What should I learn?","which Genkai should i learn"]].filter(Boolean),["abilities","Genkai"])}
function uaCmpChip(id){const m={zen:"zen vs in",in:"in vs zin",zin:"in vs zin",ten:"ten vs ken",ken:"ten vs ken",ryo:"ryo vs ko",ko:"ko vs kar",kar:"kar vs ken",en:"en vs enji",enji:"enji vs engetsu",engetsu:"enji vs engetsu",gyo:"gyo vs zokosu",zokosu:"gyo vs zokosu",shu:"shu vs koku",koku:"shu vs koku",sai:"sai vs shin-quan",shinquan:"shin-quan vs ten",axiom:"axiom vs engetsu"};return m[id]||"ten vs ken"}
function uaShort(id){C.last={k:"ua",id};const a=uaById[id];return R(`**${uaLabel(a)}, simply put:** ${a.short}`,[["More detail",`what is ${a.n}`],["Requirements",`what do i need for ${a.n}`]])}
const preTxt=a=>a.pre.map(p=>{const c=chainOf(p);return c.length>1?`**${uaById[p].n}** (${c.slice(0,-1).map(x=>uaById[x].n).join(" → ")} → ${uaById[p].n})`:`**${uaById[p].n}**`}).join(" and ");
function uaPre(id){C.last={k:"ua",id};const a=uaById[id];const un=unlocks(id);
 return R(a.pre.length?`**To learn ${a.n}** you first need ${preTxt(a)}.\n**Difficulty:** ${TIER[a.tier]}.\n${LINES[a.line]}.${a.id==="ken"?"\nKen needs **both** Ten and Kar, and Kar needs Kō, which needs Ryō. That's why so few have it.":""}${a.id==="engetsu"?"\nEngetsu is the hardest ability of all, and En and Enji are already hard.":""}${un.length?"\n**It unlocks:** "+un.join(", ")+".":""}`:`**${a.n}** has **no requirements**, difficulty: **${TIER[a.tier].toLowerCase()}**${a.line==="black"?": it's one of the black abilities you can learn any time. How long it takes depends on how high it sits on the scroll":""}.${un.length?"\n**It unlocks:** "+un.join(", ")+".":""}${a.time?"\n**Learning time:** "+a.time+".":""}`,[["What is "+a.n+"?",`what is ${a.n}`],["The whole scroll","list Genkai"]],["abilities","Genkai"])}
function uaCmp(x,y){C.last={k:"ua",id:x};const a=uaById[x],b=uaById[y];const ord=a.rank<b.rank?[a,b]:[b,a];
 const CM={"zen-in":"**In is Zen, but much stronger.** Zen makes people overlook you, but you can still be noticed, and Gyō users still see a faint aura. In hides your Shin flow and aura completely: to Shin users you look like a normal human.","in-zin":"**In hides you. Zin hides your attacks.** With In nobody sees your Shin. With Zin your fireball, blade or trap becomes see-through or fully invisible. Zin needs Zen and In first.","ten-ken":"**Ken is Ten pushed to the extreme.** Ten is a thin defensive layer: you still get hurt, just far less. Ken makes that layer brutally strong. Ten is easy to medium, Ken needs Ten **and** Kar and is very hard.","ryo-ko":"**Ryō** moves a little Shin to slightly boost a body part. **Kō** pours a **large amount** into one body part for real attack power, at a much higher Shin cost. You need Ryō for Kō.","ko-kar":"**Kō** puts a lot of Shin into **one** body part. **Kar** makes your whole Shin flow **boil**: higher density, stronger Ten, more strength, speed and resistance. Kar needs Kō.","kar-ken":"**Kar** boosts everything: strength, speed, resistance, Ten. **Ken** is pure defense: a brutally strong Ten. Ken needs Kar and Ten.","en-enji":"**En** is a small radius where you feel every movement. **Enji** is a much bigger, **stationary** area that also extends your Shiki-Genkai into it. Enji needs En.","enji-engetsu":"**Enji** extends your Shiki-Genkai into a stationary area. **Engetsu** unfolds it **completely**, in its greatest bloom: the strongest trump card there is. Enji can counter Engetsu: inside your Enji radius, their Engetsu has no effect, but your radius is much smaller.","gyo-zokosu":"**Gyō** is for your **eyes**: sharper sight and seeing Shin. **Zokosu** boosts **every other sense**: hearing, smell, taste, touch.","shu-koku":"**Shu** puts your **Shin** into an object for as long as you use it, like making a sword burn. **Koku** leaves a **part of your Shiki-Genkai** inside something, so others can use it without you.","sai-shinquan":"**Sai** borrows Shin you don't have and makes you pay later, sometimes forever. **Shin-Quan** spends your Shin to **heal** your body. One is an emergency loan, the other emergency repair.","shinquan-ten":"**Ten** prevents damage. **Shin-Quan** repairs damage after it happened. Ten is cheap and easy, Shin-Quan is very expensive and very hard.","axiom-engetsu":"Both sit at the very top of the scroll. **Axiom** bends **one rule** of one of your abilities for a while. **Engetsu** unfolds your whole Shiki-Genkai. Axiom has no requirements but takes years. Engetsu needs En and Enji."};
 const k1=x+"-"+y,k2=y+"-"+x;const body=CM[k1]||CM[k2]||`**${a.n}:** ${a.short}\n**${b.n}:** ${b.short}`;
 return R(`**${a.n} vs ${b.n}**\n${body}\n\n**Difficulty:** ${ord[0].n} is ${TIER[ord[0].tier].toLowerCase()}, ${ord[1].n} is ${TIER[ord[1].tier].toLowerCase()}.`,[["What is "+a.n+"?",`what is ${a.n}`],["What is "+b.n+"?",`what is ${b.n}`]],["abilities","Genkai"])}
function uaAll(){const g=[["red","Ryō → Kō → Kar, and Ryō → Ten; Ken needs Ten + Kar"],["lightblue","Zen → In → Zin"],["blue","En → Enji → Engetsu"]];
 return R(`**Genkai** are the shared Shin abilities **every** Shin fighter can learn, like Ten, Zin or Enji. Don't mix them up with your **Shiki-Genkai**, your one personal ability.\n\n**The Genkai scroll:** the higher on the scroll, the harder to learn. Lines show what you need first. Most Shin fighters **don't** learn all of them: they focus on what their Shiki-Genkai really needs.\n\n**Lines (must learn in order):**\n${g.map(x=>"• "+x[1]).join("\n")}\n\n**Black (learn any time, harder the higher they sit):** Gyō (easiest) → Zokosu → Shu → Sai → Koku → Shin-Quan → Axiom (hardest)\n\n**Easiest overall:** Ryō, Zen, Gyō. **Hardest:** Engetsu, then Axiom.`,[["What should I learn?","which Genkai should i learn"],["What is Engetsu?","what is engetsu"],["Easiest first","easiest Genkai"]],["abilities","Genkai"])}
function uaEasy(hard){const s=UA.slice().sort((a,b)=>hard?b.rank-a.rank:a.rank-b.rank).slice(0,5);return R(`**${hard?"Hardest":"Easiest"} Genkai:**\n${s.map(a=>`• **${a.n}**: ${TIER[a.tier]}${a.pre.length?" (needs "+a.pre.map(p=>uaById[p].n).join(" + ")+")":""}`).join("\n")}${hard?"\n\nAxiom takes about a year with a trainer, maybe 2 to 4. Engetsu is the hardest of all: only about 20 of 300+ NPCs in JP's old campaign had one.":"\n\nGyō can be learned in about a week with hard focus. Ryō is the first real step: the moment you feel your Shin."}`,[["Show the whole scroll","list Genkai"]],["abilities","Genkai"])}
const NEEDS=[[/\b(defen[cs]e|defensive|tank|tanky|survive|protect|protection|armor|hits? hurt)\b/,["ten","kar","ken","shinquan"],"defense"],[/\b(melee|close combat|punch|punches|fist|fists|kick|brawler|martial|close range)\b/,["ryo","ko","ten","kar"],"melee"],[/\b(stealth|sneak|sneaky|hide|hidden|invisible|assassin|spy|infiltrat\w*|unnoticed)\b/,["zen","in","zin"],"stealth"],[/\b(sense|senses|scout|scouting|detect|perception|track|tracking|see shin|notice)\b/,["gyo","zokosu","en"],"perception"],[/\b(weapon|sword|blade|object|objects|gear|item|items|bat|knife)\b/,["shu","ko","ten"],"weapons and objects"],[/\b(heal|healing|regenerat\w*|recover)\b/,["shinquan"],"healing"],[/\b(ranged|range|projectile|shoot|shooting|trap|traps)\b/,["gyo","zin","koku"],"ranged and traps"],[/\b(support|team|teammate|ally|allies|friend)\b/,["koku","shinquan","en"],"supporting your team"],[/\b(zone|area|domain|field|battlefield)\b/,["en","enji","engetsu"],"area control"],[/\b(emergency|desperate|last resort|out of shin|empty)\b/,["sai"],"emergencies"]];
function uaRecommend(n,es){const tys=pick(es,"type");let out=[];
 for(const[re,ids,lab]of NEEDS)if(re.test(n))out.push([lab,ids]);
 const u=tys.length?tys[0]:C.myType;
 let t=`**Which Genkai to learn.** Most fighters only learn what their Shiki-Genkai really needs.\n`;
 if(out.length)t+=out.map(([lab,ids])=>`• **For ${lab}:** ${ids.map(id=>uaById[id].n).join(", ")}`).join("\n")+"\n";
 if(u!=null)t+=`• **For ${tName(u)}:** ${AT[u].ua.map(id=>uaById[id].n).join(", ")}\n`;
 if(!out.length&&u==null)t+=`• **Almost everyone:** Ryō (first step), Gyō (see Shin), Ten (don't die)\n• **No defense in your ability?** Ten, later Kar and Ken\n• **Melee fighter?** Kō and Kar\n• **Weapons or objects?** Shu\n• **Stealth?** Zen → In → Zin\n• **Scouting?** Gyō, Zokosu, En\n`;
 t+=`\nTell me your type or your playstyle and I'll narrow it down.`;
 return R(t,[["I'm a melee fighter","what Genkai for melee"],["I want stealth","Genkai for stealth"],["Show the scroll","list Genkai"]],["abilities","Genkai"])}

/* stats */
const stById=Object.fromEntries(STATS.map(s=>[s.id,s]));
function statAns(id){C.last={k:"stat",id};const s=stById[id];return R(`**${s.n}**\n${s.txt}\n\n**Example:** ${s.ex}`,[["The 3 Shin stats","what are reservoir output and control"],...STATS.filter(x=>x.id!==id).map(x=>[x.n,`what is ${x.n}`])],["rules","The Rules"])}
function statsAll(){return R(`**Your three Shin stats:**\n• **Reservoir:** multiplier on how much Shin you **gain** when you grow (×8.0: 10 becomes 80).\n• **Output:** multiplier on how much Shin you can **put into one ability** at most (×3.0: 1000 becomes 3000, if you want).\n• **Control:** how good your control is, how **fast you learn**, and how **many and how complex** your techniques can be.\n\nReservoir is how big your tank is, Output is how hard you can hit the gas, and Control is how well you can drive.`,STATS.map(x=>[x.n,`what is ${x.n}`]),["rules","The Rules"])}
function controlBudget(n){const m=[...n.matchAll(/(\d+)\s*(very complex|very complicated|very hard|simple|easy|medium|mid|complex|complicated|hard)/g)];if(!m.length)return null;
 const W={simple:1,easy:1,medium:3,mid:3,complex:5,complicated:5,hard:5,"very complex":8,"very complicated":8,"very hard":8};let pts=0;const parts=[];for(const x of m){const c=+x[1],w=W[x[2]];pts+=c*w;parts.push(`${c} ${x[2]}`)}
 const v=pts<=12?"That's in the range of a **normal Shin fighter**.":pts<=20?"That's **above average**: you'd need good Control.":pts<=34?"That needs **very high Control**, like a really strong user.":"That's **more than even a very strong user** would usually hold.";
 return R(`**Rough Control check** for ${list(parts)}:\n≈ **${pts} points** (simple 1, medium 3, complex 5, very complex 8).\n${v}\n\n**Orientation from JP:** a normal user could have about 1 really complicated technique, **or** 8 simple ones, **or** 1 simple + 2 medium + 1 somewhat complicated. A very strong user could have about 7 medium, **or** 30 simple, **or** 4 very complicated ones.\n\nThis point scale is **unofficial**: it's just my way of comparing. JP decides what your character can hold.`,[["What makes a technique complex?","what makes a technique complex"],["What is Control?","what is control"]])}
function complexAns(){return R(`**What makes a technique complex?** Every extra effect, condition or behaviour costs Control.\n\n• **Simple:** one clear effect. Throw a shard of glass. Harden your fist.\n• **Medium:** two effects, or one effect with a twist. Glass shards that also stick where they land.\n• **Complex:** several effects, chaining, areas, conditions. Shards that stick, then explode one after another on your command.\n\nThe classic example: dropping a bolt of lightning is fairly simple. A bolt that then **chains** from enemy to enemy **and** shocks them is much harder.\n\n**Output** is a different thing: it decides how **strong** a technique can get, not how complex.`,[["Control check","i want 3 simple 2 medium 1 complex"],["What is Output?","what is output"]])}
function catsAns(){return R(`**Roles a technique can have:**\n${CATS.map(c=>`• **${c[1]}** ${c[2]}: ${c[3]}`).join("\n")}\n\n**Not every Shiki-Genkai needs all of these.** You weight it yourself: one character puts 90% into attack with a single utility trick, another is all about movement, another is a pure support. These categories are just a way to think about it. If your Shiki-Genkai has no defense, Genkai like **Ten** (later Kar and Ken) fill the gap. Healing gets complicated fast, and that's where **Control** kicks in.`,[["Build a Shiki-Genkai","build a genkai"],["What is Control?","what is control"]])}

/* themes */
const thById=Object.fromEntries(THEMES.map(t=>[t.id,t]));
const fitArr=t=>t.fit.split(" ").map(Number);
const STARS=["Awkward","Possible","Good","Natural"];
function bestTypes(t){const f=fitArr(t);return f.map((v,i)=>[i,v]).sort((a,b)=>b[1]-a[1]||(a[0]===8?1:-1))}
function themeAns(id){const t=thById[id];C.last={k:"theme",id};const b=bestTypes(t).filter(x=>x[1]>=2).slice(0,4);const ideas=markShown("th"+id,t.ideas,3);
 return R(`**${t.n} as a Shiki-Genkai**\n${t.d}\n\n**Types that fit best:** ${b.map(([i,v])=>`${tName(i)} (${STARS[v].toLowerCase()})`).join(", ")}\n\n**Some techniques:**\n${ideas.map(x=>`• ${x[3]} _(${CX[x[1]]}, ${tName(x[2])})_`).join("\n")}`,[["Build a "+t.n+" Shiki-Genkai",()=>wsStart(id,null)],["More ideas",`${t.n} genkai ideas`]])}
const USE=["You'd wrap **{t}** in and around your own body: your body itself becomes the weapon.","You'd use **{t}** to strengthen things that already exist: weapons, gear, the environment.","You'd shape your Shin into **imitations** of {t}-related things: tools, weapons, vehicles.","You'd create **real** {t}-related objects out of Shin.","Your Shin itself takes on the **properties** of {t}.","You'd send **{t}**-flavoured Shin out, at full strength over distance, and leave it behind as traps or marks.","You'd **control** existing {t} around you. You can't create it yourself, so you need some nearby or bring your own.","You'd **amplify** existing {t} energy, or even create it, then often steer it with Manipulation.","You'd mix many types at 80%: {t} needs to be versatile enough to use them."];

/* ---------- type goals ---------- */
const findGoal=n=>{for(const k in GOALS)if(GOALS[k].re.test(n))return k;return null};
function goalType(g,i){C.last={k:"type",id:i};C.lastFn={g};const G=GOALS[g];return R(`**${tName(i)} and ${G.n}:**\n${G.t[i]}\n\n${g==="heal"?"Healing is complicated for every type. The Genkai **Shin-Quan** lets anyone who learns it heal their own body.\n\n":""}Remember: mixing in other types costs **Control**, and weaker types give weaker results.`,[["Am I locked into melee?",`${tName(i)} am i forced to be melee`],["How mixing works","can i mix types"],["Other types and "+G.n,`which types are good at ${G.n}`]],typeLink(i))}
function goalAll(g){const G=GOALS[g];const ord=[...AT.keys()].filter(i=>i!==8);return R(`**${G.n.charAt(0).toUpperCase()+G.n.slice(1)} with every type.** Many types can get there, just in different ways:\n${ord.map(i=>`• **${tName(i)}:** ${G.t[i].replace(/\*\*/g,"").split(/(?<=\.)\s/)[0]}`).join("\n")}\n• **Jin:** ${G.t[8].replace(/\*\*/g,"")}${g==="heal"?"\n\nAnd for everyone: the Genkai **Shin-Quan** heals your own body.":""}`,[["How mixing works","can i mix types"],["Which type fits me?","which type fits me"]])}
function rolesType(i){C.last={k:"type",id:i};const t=AT[i];const pick=["range","melee","def","move","bind"];
 return R(`**No, you're not locked into one playstyle as ${t.n}.** Your type decides **how** you do things, not **what** you're allowed to do:\n${pick.map(g=>`• **${GOALS[g].n.charAt(0).toUpperCase()+GOALS[g].n.slice(1)}:** ${GOALS[g].t[i].replace(/\*\*/g,"")}`).join("\n")}\n\nOn top of that, the **Genkai** (like Ten, Gyō or Zen) work for everyone, and your **Shiki-Genkai** shapes everything. Mixing in other types is possible, it just costs Control, and weaker types give weaker results.`,[["How mixing works","can i mix types"],[t.n+" examples",`${t.n} examples`],["Build a Shiki-Genkai",()=>wsStart(null,i)]],typeLink(i))}

/* ---------- Shiki-Genkai explanations ---------- */
function shikiAns(n,tys){C.last={k:"shiki"};const ch=[["Simple version","explain shiki genkai simply"],["Natural or forced?","can i force a shiki genkai"],["Examples","shiki genkai examples"],["Build a Shiki-Genkai","build a genkai"]];
 if(/ genkai /.test(n.replace(/ shiki genkai /g," "))&&I.cmp.test(n))return R(SHIKI.vsg,ch,["abilities","Genkai"]);
 if(/\b(force|forced|forcing|train|training|steer|want a specific|choose|chose|pick|decide|select|can i have|can i get a|specific)\b/.test(n))return R(SHIKI.forced,ch,["rules","The Rules"]);
 if(/\b(natural|naturally|by itself|on its own|automatic|automatically|born with|happen)\b/.test(n))return R(SHIKI.natural,ch);
 if(/\b(soul|connected|connection|personal|personali[sz]ed|tied|linked|why)\b/.test(n))return R(SHIKI.soul,ch);
 if(/\b(how do i get|how to get|get my|find|discover|where does|come from|how does .* (work|form)|how do you get)\b/.test(n))return R(SHIKI.how,ch,["rules","The Rules"]);
 if(I.ex.test(n)){const ex=markShown("shex",SHIKI.ex,4);return R(`**How a life can shape a Shiki-Genkai** (examples):\n${ex.map(([who,th])=>`• Someone who ${who} → **${th}**`).join("\n")}\n\nThese are just examples of how the soul adapts, not rules. Two people with similar lives can still end up with different themes.`,[["More examples","shiki genkai examples"],["Can I force one?","can i force a shiki genkai"],["Build a Shiki-Genkai","build a genkai"]])}
 if(I.simple.test(n))return R(SHIKI.simple,[["In detail","what is a shiki genkai in detail"],["Examples","shiki genkai examples"]]);
 if(tys.length||/\btypes?\b/.test(n))return R(`**Shiki-Genkai vs type:** your Shiki-Genkai decides **what** your power is about, your type decides **how** you use it.\n\nTake **plants**: a Manipulation user controls existing plants, a Materialization user creates real wood and seeds, a Catalyzation user makes plants grow explosively, a Vitalization user grows bark-like skin. Same theme, completely different fighters.`,ch,["types","Shin Types"]);
 if(/\b(technique|techniques|abilities|moves|attacks|how many)\b/.test(n))return R(`**Theme vs techniques:** your Shiki-Genkai is the theme. Your **techniques** are what you actually do with it: one might attack, another might help you move or hide. You don't need every kind; you weight it how it fits your character. How many techniques you can hold and how complex they can be depends on your **Control**.`,[["What is Control?","what is control"],["Build a Shiki-Genkai","build a genkai"]]);
 return R(SHIKI.deep+"\n\n**Natural or forced:** often it forms by itself from your life, but you can also force it. One player's character shocked himself for half a year in-game until lightning became his Shiki-Genkai. Either way, you build it **with JP**.",ch,["shin","Shin"])}

/* ---------- helping unsure players ---------- */
const UNSURE=/^ (idk|i dont know|i don'?t know|dont know|dunno|no idea|not sure|no clue|idc|i dont care|anything|whatever|you choose|you pick|you decide|help|help me|nothing|none|nah|hmm+|um+|uh+|\?*) $/;
const LIFE=[["plants",/\b(forest|forests|nature|garden|gardens|gardening|plants?|outdoors|hiking|farm|farmer|trees?|flowers?)\b/,"a life close to nature"],["ink",/\b(books?|read|reading|reader|library|writer|writing|write|poet|poems?|student|study|studying|painter|artist|art|drawing|draw|graffiti)\b/,"words, books or art"],["lightning",/\b(electric\w*|cables?|power plant|wires?|electronics)\b/,"electricity"],["metal",/\b(mechanic|workshop|cars?|engines?|metal|smith|blacksmith|welder|welding|construction|factory)\b/,"metal and machines"],["music",/\b(guitar|music|musician|sings?|singer|singing|band|dj|piano|drums?|dance|dancer|dancing|rapper|rap)\b/,"music and rhythm"],["shadow",/\b(night|nights|night shift|dark|darkness|thief|steals?|stealing|alone|lonely|hides?|hiding)\b/,"the dark and the night"],["heat",/\b(cooks?|cooking|chef|kitchen|bakes?|baker|bakery|grill)\b/,"a hot kitchen"],["cards",/\b(gambl\w*|casino|cards|poker|bets?|betting|dice|risk|risky)\b/,"risk and gambling"],["wind",/\b(runs?|runner|running|parkour|rooftops?|athlete|sports?|bikes?|biker|skater|skateboard|climb\w*)\b/,"speed and open air"],["thread",/\b(sews?|sewing|tailor|clothes|fashion|knit\w*|stitch\w*)\b/,"thread and fabric"],["water",/\b(sea|ocean|swims?|swimmer|swimming|fisher\w*|fishing|boats?|sailor|beach|rain|river|harbou?r|docks?)\b/,"a life by the water"],["keys",/\b(locks?|keys?|burglar|locksmith|break in|doors?|safes?)\b/,"locks and keys"],["blood",/\b(doctor|nurse|medic|hospital|surgeon|butcher|injur\w*|fights? a lot)\b/,"blood and wounds"],["data",/\b(hacker|hacking|computers?|coding|code|programmer|gamer|gaming|games|streamer|internet|tech|phone)\b/,"technology"],["beast",/\b(boxer|boxing|fighter|martial arts?|gym|bodybuilder|street fights?|animals?|dogs?|wolf|wolves|hunting|hunter|wild)\b/,"instinct, fighting and animals"],["mirror",/\b(photograph\w*|camera|mirrors?|actor|acting|liar|lies|lying|con artist|scam\w*|disguise)\b/,"appearances and deception"],["weapons",/\b(soldier|military|guns?|weapons?|army|mercenary|knife|knives|swords?|bodyguard)\b/,"weapons"],["birds",/\b(birds?|pigeons?|crows?|ravens?|feathers?|sky|pilot|flying)\b/,"birds and the sky"],["smoke",/\b(smok\w*|firefighter|fog|foggy|steam|vape)\b/,"smoke and fog"],["sand",/\b(desert|sand|dust|dusty)\b/,"sand and dust"],["glass",/\b(glass|windows?|glassblower|bottles?)\b/,"glass"],["poison",/\b(chemist\w*|lab|laborator\w*|poison\w*|drugs?|pharmac\w*|snakes?)\b/,"chemicals and poison"],["bones",/\b(bones?|graves?|graveyard|undertaker|funeral|death|skulls?|morgue)\b/,"death and bones"],["earth",/\b(builder|architect|stones?|mason|mountains?|caves?|miner|mining|quarry)\b/,"stone and earth"],["ice",/\b(winter|snow|snowy|cold|freezing|north|arctic|ice)\b/,"cold"],["fire",/\b(fire|fires|campfire|burns?|burned|arson|candles?|forge)\b/,"fire"],["sound",/\b(loud|noise|shout\w*|scream\w*|radio|speakers?|concerts?)\b/,"sound"],["chains",/\b(prison|prisoner|jail|chains?|chained|slave|trapped|captive)\b/,"being bound or binding others"],["light",/\b(neon|lights?|sun|sunny|lamps?|stage)\b/,"light"]];
function askLife(){C.ws.step="life";return R(`No problem. A Shiki-Genkai grows out of **your character's life**, so let's start there.\n\nTell me in a sentence: **what does your character do all day, love, or grow up around?** For example: "works night shifts at a garage" or "grew up by the sea and loves fishing".`,[["Works night shifts","works night shifts in a garage"],["Grew up by the sea","grew up by the sea"],["Plays guitar every day","plays guitar every day"],["Lives in a library","reads books all day in a library"],["Just surprise me","random"]])}
function lifeThemes(q){const n=norm(q);const hits=LIFE.filter(([id,re])=>re.test(n));const es=pick(entities(q),"theme");const ids=[...new Set([...es,...hits.map(h=>h[0])])].slice(0,3);
 if(!ids.length){const r=shuffle(THEMES.filter(t=>t.gen!==false)).slice(0,3);return R(`I couldn't read a clear theme out of that, so here are three directions to try. Or tell me a bit more about your character.`,[...r.map(t=>[t.n,t.n]),["Tell you more",()=>askLife()]])}
 return R(`From that, these could grow **naturally**:\n${ids.map(id=>{const h=LIFE.find(x=>x[0]===id);return`• **${thById[id].n}**${h?`, from ${h[2]}`:""}`}).join("\n")}\n\nThat's how the soul adapts: your Shiki-Genkai comes from your life. You could also **force** a different one by building your life around it, like the player who shocked himself for half a year in-game to get lightning. Pick one:`,[...ids.map(id=>[thById[id].n,thById[id].n]),["Something else",()=>askLife()]])}
function techSamples(){const W=C.ws;const th=W&&W.theme;let ex;
 if(th)ex=shuffle(th.ideas).slice(0,3).map(x=>x[3]);else ex=["I throw glass shards that stick where they land and explode when I snap my fingers.","I coat my fists in frost that slows anyone I hit.","I leave a shadow mark on a door that tells me when someone walks through."];
 return R(`No worries. A technique is one concrete thing your Shiki-Genkai does: **what** happens, **how** (shoot it, create it, control it, use your body) and maybe **a condition**.\n\nTap one of these to see how a check works, or write your own:`,[...ex.map(e=>[e.length>60?e.slice(0,57)+"...":e,()=>{C.ws&&(C.ws.step=C.ws.type!=null?"done":"theme");return checkTech(e)}]),["Cancel","cancel"]])}

/* ---------- Genkai workshop ---------- */
const FOCUS={"Balanced":{atk:30,def:20,mov:20,util:20,qol:10},"Mostly attack":{atk:70,def:10,mov:10,util:10},"Tank / defense":{def:60,atk:25,util:15},"Mobility":{mov:55,atk:30,util:15},"Utility / tricks":{util:60,atk:20,mov:10,qol:10},"Support":{util:40,heal:25,def:25,qol:10},"Pure attack":{atk:100}};
const CATW=[["atk",/\b(attack|attacks|atk|offen[sc]e|offensive|damage|dmg|kill)\b/],["def",/\b(defen[sc]e|defensive|def|tank|block|protect\w*)\b/],["mov",/\b(movement|mobility|move|moving|speed|mov)\b/],["util",/\b(utility|util|tricks?|traps?|control)\b/],["qol",/\b(qol|quality of life|quality|comfort|everyday)\b/],["heal",/\b(heal|healing|heals|support heal)\b/]];
function parseFocus(n){for(const k in FOCUS)if(norm(k)===n)return{...FOCUS[k]};
 const w={};const re=/(\d{1,3})\s*%?\s*([a-z ]{2,22}?)(?=\s*\d|\s*$| and | , )/g;let m;const txt=n.replace(/[,]/g," ");
 for(const part of txt.split(/\b(?=\d)/)){const num=part.match(/^(\d{1,3})/);if(!num)continue;for(const[c,r]of CATW)if(r.test(" "+part+" ")){w[c]=(w[c]||0)+ +num[1];break}}
 if(!Object.keys(w).length){for(const[c,r]of CATW)if(r.test(n))w[c]=50;if(/\bmostly\b|\bonly\b|\bpure\b/.test(n)){const k=Object.keys(w)[0];if(k)w[k]=90}}
 return Object.keys(w).length?w:null}
const focusTxt=f=>Object.entries(f).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`${CATS.find(x=>x[0]===c)[1]} ${Math.round(v/Object.values(f).reduce((a,b)=>a+b,0)*100)}%`).join(" · ");
function wsAskFocus(){C.ws.step="focus";return R(`**Step 3: what should your Shiki-Genkai focus on?**\nNot every Shiki-Genkai needs attack, defense, movement, utility **and** quality of life. You decide the weighting: maybe 90% attack and one small utility trick, maybe all about mobility. Pick a direction, or type your own split, like **"60 attack 30 movement 10 utility"**.`,[...Object.keys(FOCUS).map(k=>[k,k]),["Skip",()=>{C.ws.focus={...FOCUS.Balanced};return wsResult()}]])}
function wsStart(themeId,type){C.ws={step:"theme",theme:themeId?thById[themeId]:null,custom:null,type:type??null,focus:null};
 if(C.ws.theme&&C.ws.type!=null)return wsAskFocus();
 if(C.ws.theme)return wsAskType();
 const sm=shuffle(THEMES.filter(t=>t.gen!==false)).slice(0,4);
 return R(`**Shiki-Genkai workshop.** Let's build a direction together.\n\n**Step 1:** what's your **core theme**? One word or a short idea: paper, chains, sound, rust, cards... Remember, the theme isn't one attack, it's what all your techniques grow out of, and it should fit your character.${type!=null?`\n(Your type: **${tName(type)}**.)`:""}`,[...sm.map(t=>[t.n,t.n]),["Random theme","random"],["Cancel","cancel"]])}
function wsAskType(){C.ws.step="type";const tn=C.ws.theme?C.ws.theme.n:C.ws.custom;
 return R(`**Theme: ${tn}.** ${C.ws.theme?C.ws.theme.d:"Not in my library, so I'll work with general rules. Very specific ideas are something to talk through with JP."}\n\n**Step 2:** what's your **type**?`,[...AT.map(t=>[t.n,t.n]),["Not sure, suggest one","suggest"]])}
function wsSuggest(){const th=C.ws.theme;let txt;
 if(th){const b=bestTypes(th).slice(0,3);txt=`**Types that fit ${th.n} best:**\n${b.map(([i,v])=>`• **${tName(i)}** (${STARS[v].toLowerCase()}): ${USE[i].replace(/\{t\}/g,th.n.toLowerCase())}`).join("\n")}\n\nYour type usually comes from your character, not just the theme. Pick one to continue.`}
 else txt=`For "${C.ws.custom}" ask yourself:\n• Is it **your body**? Vitalization.\n• Is it about **objects you hold**? Reinforcement.\n• Do you **shape** it into things? Transformation. **Create** it for real? Materialization.\n• Is it a **property** (hot, sticky, sharp)? Transmutation.\n• Do you **throw or leave** it? Emission.\n• Do you **control** it where it already exists? Manipulation.\n• Do you **amplify** an energy? Catalyzation.\n\nPick one to continue.`;
 return R(txt,AT.map(t=>[t.n,t.n]))}
function ideaLine(x,u,tn){const m=mast(u,x[2]);const typ=x[2]===u?"":` · uses ${tName(x[2])}, you ${m}%`;return`• ${x[3].replace(/\{t\}/g,tn).replace(/\{T\}/g,tn.charAt(0).toUpperCase()+tn.slice(1))} _(${CX[x[1]]}${typ}${m<=40?" · weak for you":""})_`}
function genIdeas(u,count,seenKey){const th=C.ws.theme,tn=(th?th.n:C.ws.custom).toLowerCase();let pool=[];
 if(th)pool=th.ideas.map(x=>({cat:x[0],x}));
 const gen=!th||th.gen!==false;
 if(gen){const baseTypes=u===8?bestTypes(th||{fit:"2 2 2 2 2 2 2 2 2"}).slice(0,3).map(x=>x[0]).filter(i=>i!==8):[u,...neigh(u)];
  baseTypes.forEach(bt=>{for(const c of["atk","def","mov","util","qol"]){const tp=TPL[bt][c];pool.push({cat:c,x:[c,tp[0],bt,tp[1]],gen:true})}})}
 pool.push({cat:"heal",x:["heal",3,u===8?0:u,"Use {t} to close wounds or ease pain. Healing gets complicated fast: Control decides how far this can go."],gen:true});
 const f=C.ws.focus||FOCUS.Balanced;const tot=Object.values(f).reduce((a,b)=>a+b,0);
 let alloc=Object.entries(f).map(([c,v])=>[c,v/tot*count]).sort((a,b)=>b[1]-a[1]);
 let slots=alloc.map(([c,v])=>[c,Math.floor(v)]);let left=count-slots.reduce((a,b)=>a+b[1],0);
 alloc.map(([c,v],i)=>[i,v-Math.floor(v)]).sort((a,b)=>b[1]-a[1]).forEach(([i])=>{if(left>0){slots[i][1]++;left--}});
 slots.forEach(sl=>{if(sl[1]===0&&f[sl[0]]>=8)sl[1]=1});
 const sc=o=>mast(u,o.x[2])+(o.gen?(th?-35:0):0)+Math.random()*25;
 const used=C.shown[seenKey]||(C.shown[seenKey]=new Set());
 const out=[];
 for(const[c,k]of slots){if(!k)continue;let cand=pool.filter(o=>o.cat===c&&!out.includes(o));cand.forEach(o=>o.s=sc(o)-(used.has(o.x[3])?200:0));cand.sort((a,b)=>b.s-a.s);cand.slice(0,k).forEach(o=>{out.push(o);used.add(o.x[3])})}
 const order=["atk","def","mov","util","qol","heal"];out.sort((a,b)=>order.indexOf(a.cat)-order.indexOf(b.cat));
 return out.map(o=>`**${CATS.find(c=>c[0]===o.cat)[1]}** ${ideaLine(o.x,u,tn).slice(2)}`)}
function wsResult(){const w=C.ws;w.step="done";const u=w.type,th=w.theme,tn=th?th.n:w.custom;C.myType=u;
 const fit=th?fitArr(th)[u]:2;const t=AT[u];
 const nb=u===8?"all eight types at 80%":`${neigh(u).map(tName).join(" and ")} (80%)`;
 const ideas=genIdeas(u,6,"ws");if(!w.focus)w.focus={...FOCUS.Balanced};
 const recs=new Set(t.ua.slice(0,3));if(th&&!th.ideas.some(x=>x[0]==="def"))recs.add("ten");if(u===1)recs.add("shu");
 const cxTip=u===8?"As a Jin user you can mix freely, but every mix still costs Control.":"";
 return R(`**${tn} × ${t.n}** · fit: **${STARS[fit]}**\n${USE[u].replace(/\{t\}/g,tn.toLowerCase())}${fit<=1?`\n\nHonestly: ${tn} and ${t.n} don't click naturally. It's possible, but you'll lean on weaker types. ${th?"Better fits: "+bestTypes(th).filter(x=>x[1]>=2).slice(0,3).map(x=>tName(x[0])).join(", ")+".":""}`:""}\n\n**Your helpers:** ${nb}.\n\n**Your focus:** ${focusTxt(w.focus||FOCUS.Balanced)}\n**Technique ideas** (examples to inspire you, not a finished kit):\n${ideas.join("\n")}\n\nYou don't need every category. Weight it however fits your character, and swap out anything you don't like.\n\n**Genkai worth learning:** ${[...recs].map(id=>uaById[id].n).join(", ")}.\n**Control:** a normal fighter might take one complex idea from here, or several simple ones. ${cxTip}\n\n${disc()}`,[["More ideas","more ideas"],["Change focus",()=>wsAskFocus()],["Check my own technique","check a technique"],["Try another type",()=>{C.ws.step="type";return wsAskType()}],["New theme",()=>wsStart(null,null)]])}
function wsMore(){const w=C.ws;if(!w||w.type==null)return null;const tn=w.theme?w.theme.n:w.custom;return R(`**More ${tn} × ${tName(w.type)} ideas** (focus: ${focusTxt(w.focus||FOCUS.Balanced)}):\n${genIdeas(w.type,5,"ws").join("\n")}\n\nJust inspiration. Keep what fits, drop the rest.`,[["Even more","more ideas"],["Change focus",()=>wsAskFocus()],["Check my own technique","check a technique"],["New theme",()=>wsStart(null,null)]])}
function customTheme(q){let s=norm(q).trim().replace(/\b(my|theme|genkai|shiki|is|it'?s|its|i want|i'd like|i would like|maybe|something like|something with|about|a|an|the|to be|with|like|power|ability)\b/g," ").replace(/\s+/g," ").trim();if(!s)return null;s=s.split(" ").slice(0,3).join(" ");return s.charAt(0).toUpperCase()+s.slice(1)}

/* ---------- technique check ---------- */
const TYPEV=[[0,/\b(my body|myself|my own|faster|speed|my skin|my arms?|my legs?|my fists?|punch|punches|kick|run|running|jump|reflex|reflexes|stronger body|my blood|my muscles|harden my)\b/],[1,/\b(reinforc\w*|strengthen|sharpen|harden (the|a|my) (sword|blade|weapon|object|shield|bat|chain|rope)|my (sword|weapon|blade|bat|knife|shield|gun)|weapon|object|objects)\b/],[2,/\b(shape|shaped|take the shape|turn my shin into an? |into the shape|transform into an?|form of an?|looks like an?)\b/],[3,/\b(create|creates|creating|summon|summons|conjure|forge|construct|spawn|materiali\w*|make an? (real|wall|blade|chain|object)|wall of)\b/],[4,/\b(fire|flames?|ice|frost|lightning|electric\w*|poison\w*|acid|burning|turn(s)? (my shin )?into (fire|ice|lightning|poison|acid|electricity)|properties|elastic|sticky|stick|sticks|burning|freezing|frozen|poisonous|toxic|electrified|coat(ed|s)? (it|my shin) in)\b/],[5,/\b(shoot|shoots|fire (a|an|at)|throw|throws|projectile|beam|blast|send|sends|launch|ranged|trap|traps|mark|marks|leave|left behind|delayed|bomb|mine|from a distance|far away)\b/],[6,/\b(control|controls|controlling|manipulat\w*|bend|lift|pull|push|steer|puppet|take over|move (the|existing|objects|water|shadows))\b/],[7,/\b(amplif\w*|boost|boosts|increase|multipl\w*|charge|overload|explode|explosion|energy|turn up|intensif\w*)\b/]];
const EXTRA=/\b(chain|chains|chaining|stun|stuns|stunned|shock|shocks|slow|slows|paraly\w*|bind|binds|every|all enemies|multiple|several|area|aoe|homing|follows|bounce|bounces|explode|explodes|heal|heals|invisible|permanent|spreads|duplicate|copies|clone|clones|then|also|and then|after that|plus|while|at the same time)\b/g;
const COND=/\b(only (if|when|after|while|on)|after (i|they)|requires?|costs?|as long as|once per|cooldown|charge time|condition|conditions|if i|when i touch|after touching)\b/;
function checkTech(q){const n=norm(q);const flags=FLAGS.filter(f=>f.re.test(n));
 const tys=TYPEV.filter(([i,re])=>re.test(n)).map(x=>x[0]);
 const extras=(n.match(EXTRA)||[]).length;const conds=COND.test(n);
 let lvl=1+Math.min(3,Math.floor(extras/1.5));if(tys.length>=3)lvl=Math.min(4,lvl+1);
 const u=C.ws&&C.ws.type!=null?C.ws.type:C.myType;
 const helps=[];if(/\binvisible|unseen|hidden attack/.test(n))helps.push("zin");if(/\b(area|zone|field|around me|radius)\b/.test(n))helps.push("enji");if(/\b(sword|weapon|blade|object|bat|knife|gear)\b/.test(n))helps.push("shu");if(I.heal.test(n))helps.push("shinquan");if(/\b(punch|kick|fist|melee|hit)\b/.test(n))helps.push("ko","ten");if(/\b(give|ally|friend|teammate|someone else)\b/.test(n))helps.push("koku");if(/\b(sense|feel|detect|track)\b/.test(n))helps.push("en");
 let t="**Technique check**\n";
 if(flags.length){t+=flags.map(f=>`⚠ **Red flag: ${f.n}.** ${f.why}\n**How it could work:** ${f.fix}`).join("\n\n")+"\n\n"}
 const light=flags.length&&!extras&&!tys.length;
 if(!light){ t+=`**Complexity:** about **${CX[lvl]}**${extras?` (${extras} extra effect${extras>1?"s":""} or steps)`:""}. ${lvl>=3?"For a normal fighter this would eat most of their Control.":lvl===2?"Doable, but it takes a real slot of your Control.":"Cheap on Control."}\n`;
 if(tys.length){t+=`**Types it uses:** ${[...new Set(tys)].map(i=>tName(i)+(u!=null?` (you ${mast(u,i)}%)`:"")).join(", ")}.${u!=null&&tys.some(i=>mast(u,i)<=40)?" Parts of this are weak for your type, so it would be noticeably less effective.":""}\n`}
 else t+=`**Types:** I can't tell which type this uses. Say how it works: do you shoot it, create it, control it, put it on your body?\n`;
 if(conds)t+=`**Good sign:** it has a condition or cost. Conditions make strong effects fair, and often let them be stronger.\n`;
 else if(lvl>=3||flags.length)t+=`**Tip:** add a **condition or cost** (only after touching the target, only once per fight, costs a lot of Shin). That makes strong effects much more likely to work.\n`;
 t+=`**Power:** how hard it hits depends on how much Shin you put in. **Output** sets your maximum.\n`;
 if(helps.length)t+=`**Genkai that help:** ${[...new Set(helps)].map(id=>uaById[id].n).join(", ")}.\n`;
 }
 if(!flags.length&&!tys.length&&!extras){return R(`I can't rate that yet: I don't see **what** the technique does or **how** (shoot, create, control, body...). Try one more sentence, or look at some examples.`,[["Show examples",()=>techSamples()],["Check another","check a technique"]])}
 const verdict=flags.length?"Unlikely as described. With limits like the ones above, maybe.":lvl>=4?"Possible in theory, but very demanding. Expect JP to ask for limits.":"Looks workable as a direction.";
 t+=`\n**Verdict:** ${verdict}\n\n${disc()}`;
 return R(t,[["Check another","check a technique"],["What makes it complex?","what makes a technique complex"],["Build a Shiki-Genkai",()=>wsStart(null,u)]])}

/* ---------- FAQ fallback ---------- */
function faqScore(n){let best=null,bs=0;for(const f of FAQ){let s=0;for(const k of f[0]){const kk=" "+k+" ";if(n.includes(kk))s+=k.includes(" ")?3:(k.length<=3?1:2)}if(s>bs){bs=s;best=f}}return bs>=2?best:(bs>=1&&n.trim().split(" ").length<=4?best:null)}
const FB_OPEN=["Hmm, I didn't quite get that.","Not sure I follow.","That one's outside what I know.","I couldn't match that to anything yet."];
function guesses(q){const n=norm(q);const out=[];const es=entities(q);
 es.slice(0,2).forEach(e=>{if(e.k==="type")out.push(["What is "+tName(e.id)+"?",`what is ${tName(e.id)}`]);if(e.k==="ua")out.push(["What is "+uaById[e.id].n+"?",`what is ${uaById[e.id].n}`]);if(e.k==="theme")out.push([thById[e.id].n+" as a Shiki-Genkai",`${thById[e.id].n} genkai`])});
 const sc=FAQ.map(f=>[f,f[0].reduce((a,k)=>a+(n.includes(" "+k+" ")?1:0)+(k.length>4&&n.split(" ").some(w=>w.length>4&&lev(w,k)<=1)?1:0),0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,2);
 sc.forEach(([f])=>out.push([f[0][0].charAt(0).toUpperCase()+f[0][0].slice(1)+"?",f[0][0]]));
 return out.slice(0,3)}
function fallback(q){const g=q?guesses(q):[];
 return R(`${rnd(FB_OPEN)} ${g.length?"Did you mean one of these?":"Try asking it a bit differently, or pick a topic:"}\n\nFor anything about the current story or your own character, JP is the one to ask on Discord.`,g.length?[...g,["Topics","topics"]]:[["Shin types","list all types"],["Genkai","list genkai"],["Build a Shiki-Genkai","build a genkai"],["How do I join?","how do i join"]])}
function topics(){return R(`**What do you want to know?**`,[["Shin types","list all types"],["Genkai","list genkai"],["Reservoir, Output, Control","what are reservoir output and control"],["Build a Shiki-Genkai","build a genkai"],["Check a technique","check a technique"],["Can I mix types?","can i mix types"],["The world","what is the world like"],["Rules","how do rolls work"],["Joining","how do i join"]])}

/* ---------- router ---------- */
function core(q){
 const n=norm(q);const es=entities(q);const tys=pick(es,"type"),uas=pick(es,"ua"),sts=pick(es,"stat"),ths=pick(es,"theme");
 if(/^ (cancel|stop|exit|quit|nevermind|never mind|reset) $/.test(n)){C.ws=null;return R("Okay, workshop closed. Ask me anything.",[["Topics","topics"]])}
 if(/^ (topics|menu|help|start over|options) $/.test(n))return topics();
 /* workshop flow */
 const W=C.ws;
 if(W&&W.step==="check"){if(UNSURE.test(n)||(n.trim().split(" ").length<4&&!FLAGS.some(f=>f.re.test(n))&&!TYPEV.some(([i,re])=>re.test(n))))return techSamples();W.step=W.type!=null?"done":"theme";if(!/^ (cancel|no) $/.test(n))return checkTech(q)}
 if(/^ check (a|my|an) (technique|ability|idea) $/.test(n)){if(!C.ws)C.ws={step:"check",theme:null,custom:null,type:C.myType};else C.ws.step="check";return R(`**Describe your technique** in a sentence or two: what it does, how it works, any conditions. Example: "I throw glass shards that stick where they land and explode when I snap my fingers."`,[["Cancel","cancel"]])}
 if(W&&W.step==="life"){if(/^ (random|surprise me|just surprise me) $/.test(n)){W.theme=rnd(THEMES.filter(t=>t.gen!==false));return W.type!=null?(W.focus?wsResult():wsAskFocus()):wsAskType()}if(UNSURE.test(n)){const r=shuffle(THEMES.filter(t=>t.gen!==false)).slice(0,4);return R("All good. Here are a few themes to start from. You can always change it later with JP.",r.map(t=>[t.n,t.n]))}W.step="theme";const ths2=pick(entities(q),"theme");if(ths2.length&&n.trim().split(" ").length<=3){W.theme=thById[ths2[0]];return W.type!=null?(W.focus?wsResult():wsAskFocus()):wsAskType()}return lifeThemes(q)}
 if(W&&W.step==="theme"&&UNSURE.test(n))return askLife();
 if(W&&W.step==="theme"){
  if(/^ (random|surprise me|random theme) $/.test(n)){W.theme=rnd(THEMES.filter(t=>t.gen!==false));return W.type!=null?(W.focus?wsResult():wsAskFocus()):wsAskType()}
  const fl=FLAGS.filter(f=>f.re.test(n));
  if(ths.length){W.theme=thById[ths[0]];if(tys.length&&W.type==null)W.type=tys[0];return W.type!=null?(W.focus?wsResult():wsAskFocus()):wsAskType()}
  if(!I.build.test(n)&&n.trim().split(" ").length<=6&&!/\?/.test(q)&&!/^ (what|how|why|can|is|are|does|do|who|when|where|list|show|tell|explain|which) /.test(n)&&!/ (genkais?|types?|abilities|rules|join) $/.test(n)){const ct=customTheme(q);if(ct){W.custom=ct;W.theme=null;if(fl.length){const r=wsAskType();r.text=`⚠ **${fl[0].n}** is a red flag: ${fl[0].why} ${fl[0].fix}\n\n`+r.text;return r}return W.type!=null?(W.focus?wsResult():wsAskFocus()):wsAskType()}}
 }
 if(W&&W.step==="type"){
  if(/\bsuggest|not sure|dont know|don't know|no idea|which\b/.test(n)||UNSURE.test(n)){if(UNSURE.test(n)&&W.unsure){W.type=W.theme?bestTypes(W.theme).filter(x=>x[0]!==8)[0][0]:0;const r=W.focus?wsResult():wsAskFocus();r.text=`Okay, let's try **${tName(W.type)}** for now. You can switch any time.\n\n`+r.text;return r}W.unsure=1;return wsSuggest()}
  if(tys.length&&(n.trim().split(" ").length<=4||I.mytype.test(n))&&!I.cmp.test(n)&&!/^ (what|how|why|can|is|wait) /.test(n)){W.type=tys[0];return W.focus?wsResult():wsAskFocus()}
 }
 if(W&&W.step==="focus"&&UNSURE.test(n)){W.focus={...FOCUS.Balanced};const r=wsResult();r.text="No problem, I went with a **balanced** mix. You can change the focus any time.\n\n"+r.text;return r}
 if(W&&W.step==="focus"){const f=parseFocus(n);if(f){W.focus=f;return wsResult()}if(!/\?/.test(q)&&n.trim().split(" ").length<=8)return R(`I didn't catch the split. Try something like **"70 attack 20 defense 10 utility"**, or pick one:`,Object.keys(FOCUS).map(k=>[k,k]))}
 if(W&&W.step==="done"&&(I.more.test(n)||/^ (more ideas|more|even more|other ideas|different ideas) $/.test(n)))return wsMore();
 if(/^ (build|workshop|create|make one|build one) $/.test(n))return wsStart(null,C.myType);
 if(/^ (random|surprise me|random theme) $/.test(n)){C.ws={step:"theme",theme:rnd(THEMES.filter(t=>t.gen!==false)),custom:null,type:C.myType,focus:null};return C.myType!=null?wsAskFocus():wsAskType()}
 /* Shiki-Genkai knowledge */
 if((/ shiki /.test(n)||/ (personal|own) (ability|power|genkai) /.test(n)||/ shikigenkai /.test(n))&&!(I.build.test(n)&&!/\b(how|can|what)\b/.test(n))&&!ths.length&&!FLAGS.some(f=>f.re.test(n))){const r=shikiAns(n,tys);if(r)return r}
 /* small talk */
 if(I.hi.test(n))return R("Hey. Ask me anything about Shin, the types, the Genkai, or let's build a Shiki-Genkai together.",[["Topics","topics"],["Build a Shiki-Genkai","build a genkai"]]);
 if(I.thx.test(n)&&n.trim().split(" ").length<=5)return R(rnd(["Anytime.","Glad it helped.","Sure thing."])+" Anything else?",[["Topics","topics"]]);
 if(/^ (ok|okay|k|kk|cool|nice|great|awesome|lol|haha|hahaha|lmao|damn|wow|sick|crazy|interesting|got it|i see|alright|bet|fair|true) [!.]*$/.test(n))return R(rnd(["Right?","Nice.","Got it.","Fair."])+" Want to dig into something else?",[["Build a Shiki-Genkai","build a genkai"],["Can I mix types?","can i mix types"],["Topics","topics"]]);
 if(/\b(how are you|how r u|hows it going|how's it going|whats up|what's up|wassup)\b/.test(n))return R("All good here, just waiting for someone to ask about Shin. What do you want to know?",[["Topics","topics"]]);
 if(/\b(who are you|what are you|are you (a )?(bot|ai|human|real|jp)|who made you|who built you)\b/.test(n))return R("I'm the guide of this site. I know the system: types, Genkai, Shiki-Genkai, stats, rules. I'm not JP, though, so I can't approve anything for your character. For that you talk to him.",[["Topics","topics"],["Build a Shiki-Genkai","build a genkai"]]);
 if(/\b(best|strongest|most op|overpowered|broken) (type|shin type)\b|\bwhich type is (the )?(best|strongest)\b/.test(n))return R("There's **no best type**. A smart user with a \"weak\" type beats a careless user with a strong one, and your **Shiki-Genkai** matters more than the type. Every type has a home field and a weak spot on the opposite side of the wheel. Pick the one that fits how your character solves problems.",[["Which type fits me?","which type fits me"],["All types","list all types"]]);
 if(/\b(best|strongest|most op|overpowered) (genkai|ability|shiki)\b/.test(n))return R("There's no single best one. A Shiki-Genkai is strong when its techniques fit together and its user understands its rules deeply. **Smart beats strong.** For the shared Genkai: **Engetsu** is the biggest trump card, but almost nobody reaches it.",[["What is Engetsu?","what is engetsu"],["Build a Shiki-Genkai","build a genkai"]]);
 if(/\b(can you|could you) (talk|speak|chat) (normal|normally|like a human)|\b(you('?re| are) (dumb|stupid|bad|useless))\b/.test(n))return R("I'll try. I'm best with concrete questions about Shin, like \"Can a Vitalization user fight at range?\" or \"Build me a sound Shiki-Genkai\". If I miss something, JP gets to see what people ask, so I keep getting better.",[["Topics","topics"]]);
 /* control budget */
 if(I.control.test(n)){const r=controlBudget(n);if(r)return r}
 if(/\b(what makes|how complex|complexity|too complex|how complicated)\b/.test(n))return complexAns();
 /* red flags / idea check */
 const fl=FLAGS.filter(f=>f.re.test(n));
 if(fl.length||(I.check.test(n)&&/\b(genkai|ability|technique|power|shin|attack|move)\b/.test(n)&&n.trim().split(" ").length>5))return checkTech(q);
 if(/ genkai /.test(n)&&/ shiki /.test(n)&&I.cmp.test(n))return R(S.FAQ.find(f=>f[0][0]==="genkai vs shiki")[1],[["All Genkai","list genkai"],["Build a Shiki-Genkai","build a genkai"]],["abilities","Genkai"]);
 /* "my genkai is X" */
 {const m=n.match(/\bmy (genkai|shiki genkai|theme|ability|power) (is|would be|will be|should be) (.+?) $/);if(m&&!tys.length&&!uas.length){if(ths.length)return wsStart(ths[0],C.myType);const ct=customTheme(m[3]);if(ct){C.ws={step:"type",theme:null,custom:ct,type:C.myType};return C.myType!=null?wsAskFocus():wsAskType()}}}
 /* build */
 if(I.build.test(n)&&!uas.length)return wsStart(ths[0]||null,tys.length?tys[0]:null);
 /* my type */
 if(tys.length===1&&I.mytype.test(n)&&!I.cmp.test(n)){C.myType=tys[0];return mastTable(tys[0])}
 /* stats */
 if(sts.length>=2||/\b(reservoir|output) (and|&) (output|control)\b/.test(n)||/\bshin stats\b/.test(n))return statsAll();
 if(sts.length===1&&!tys.length&&!uas.length)return statAns(sts[0]);
 /* Genkai */
 if(uas.length>=2&&(I.cmp.test(n)||uas.length===2))return uaCmp(uas[0],uas[1]);
 const gk=/ genkais? /.test(n)&&!/ shiki /.test(n)&&!I.build.test(n)&&!/\bmy (genkai|theme)\b/.test(n);
 if(I.uaWord.test(n)||gk||(/\babilities\b/.test(n)&&!tys.length&&!uas.length&&!ths.length)){
  if(I.time.test(n))return uaEasy(/hardest|hard/.test(n)&&!/easiest/.test(n));
  if(I.should.test(n)||NEEDS.some(x=>x[0].test(n))||tys.length)return uaRecommend(n,es);
  if(!uas.length)return uaAll()}
 if(uas.length===1&&tys.length===1){const a=uaById[uas[0]],i=tys[0];const inList=AT[i].ua.includes(a.id);C.last={k:"ua",id:a.id};
  const yes=a.id==="shu"&&i===1?"**Yes.** A Reinforcement user needs **Shu** to put Shin into a weapon or object at all, so almost every Reinforcement user learns it.":inList?`**${a.n} fits ${tName(i)} well.** ${a.short}`:`**${a.n} isn't a core pick for ${tName(i)}**, but it can still be useful depending on your Shiki-Genkai. ${a.short}`;
  return R(`${yes}\n\n**Who needs it:** ${a.who}\n**Good picks for ${tName(i)}:** ${AT[i].ua.map(id=>uaById[id].n).join(", ")}.`,[["What is "+a.n+"?",`what is ${a.n}`],[tName(i)+" in detail",`explain ${tName(i)} in detail`]],["abilities","Genkai"])}
 if(uas.length===1&&/ (is|are) .+ (a |an )?genkais? $/.test(n)){const r=uaOverview(uas[0]);r.text="**Yes, "+uaById[uas[0]].n+" is a Genkai**, one of the shared Shin abilities everyone can learn.\n\n"+r.text;return r}
 if(uas.length===1){const id=uas[0];if(I.pre.test(n)&&!/\bwhat is\b/.test(n))return uaPre(id);if(I.time.test(n)||/\bwhy\b/.test(n))return uaPre(id);if(I.simple.test(n))return uaShort(id);return uaOverview(id)}
 if(I.heal.test(n)&&!tys.length&&!ths.length&&!I.types.test(n)&&!(C.last&&C.last.k==="type"))return R(`**Healing** in Shin mostly runs through the Genkai **Shin-Quan**: heal your own body with Shin. It's very expensive and very hard to learn, but strong: cuts, bruises, broken bones, even a severed limb if the wound hasn't stayed open too long.\n\nHealing as part of a Shiki-Genkai is possible, but it gets complicated fast: that's where **Control** kicks in.`,[["What is Shin-Quan?","what is shin-quan"],["What is Control?","what is control"]],["abilities","Genkai"]);
 /* type understanding: mixing, roles, goals */
 if(/\b(mix|mixing|combine|combining|use other types?|other types|more than one type|several types|multiple types|two types|second type|locked|only use my type)\b/.test(n)&&!uas.length&&!(tys.length===1&&I.syn.test(n)&&!/mix|other types/.test(n)))return R(MIX,[["Synergies of my type",C.myType!=null?`${tName(C.myType)} synergies`:"vitalization synergies"],["What makes a technique complex?","what makes a technique complex"],["Type percentages","how do the types work"]],["types","Shin Types"]);
 if(tys.length===1&&/\bmy type\b/.test(n))C.myType=tys[0];
 {const g0=findGoal(n);if(g0&&!tys.length&&/\b(every|all|each|which|any)\b/.test(n)&&(I.types.test(n)||/\btype\b/.test(n)))return goalAll(g0)}
 {const u=tys.length===1?tys[0]:(C.last&&C.last.k==="type"&&!tys.length&&!uas.length&&!ths.length?C.last.id:(C.myType!=null&&!tys.length&&!uas.length&&!ths.length?C.myType:null));
  if(u!=null&&/\b(forced|force|only|have to|must|stuck|limited|locked|just|restricted|bound)\b/.test(n)&&/\b(melee|close|body|fist|fists|fight|playstyle|style|role|ranged|support)\b/.test(n))return rolesType(u);
  if(/\b(i don'?t understand|dont understand|don'?t get|confused|confusing|what does .* mean|help me understand|understand)\b/.test(n)&&u!=null)return typeDeep(u);
  const g=findGoal(n);
  if(g&&!uas.length&&!ths.length&&!I.build.test(n)){
   if(u!=null&&(/\b(can|could|able|possible|how|do|does|good|use|what about|and)\b/.test(n)||tys.length||n.trim().split(" ").length<=3))return goalType(g,u);
   if(!tys.length&&/\b(which|what|every|all|types?|who)\b/.test(n)&&I.types.test(n))return goalAll(g);
   if(!tys.length&&C.myType!=null&&/\b(can i|could i|how (do|can) i)\b/.test(n))return goalType(g,C.myType);
   if(!tys.length&&/\b(can|how)\b/.test(n)&&I.types.test(n))return goalAll(g)}}
 /* types */
 if(tys.length>=2&&(I.cmp.test(n)||tys.length===2)&&!I.mast.test(n))return cmpTypes(tys[0],tys[1]);
 if(tys.length>=2&&I.mast.test(n)){const[u,x]=tys;C.last={k:"type",id:u};return R(`${an(tName(u))} **${tName(u)}** user has **${mast(u,x)}%** mastery in **${tName(x)}**${x===8?" (normal types can't learn Jin at all)":""}. ${mast(u,x)>=80?"That's strong: a perfect secondary type.":mast(u,x)>=60?"Usable for smaller tricks.":"That's weak: possible, but only a fraction of a specialist."}\n\n${wheelLine(u)}`,[["Full table for "+tName(u),`i am a ${tName(u)}`]])}
 if(ths.length&&I.types.test(n)&&/\b(which|what|best|fit|fits|good)\b/.test(n)){const t=thById[ths[0]];const b=bestTypes(t).slice(0,4);return R(`**Best types for ${t.n}:**\n${b.map(([i,v])=>`• **${tName(i)}** (${STARS[v].toLowerCase()}): ${USE[i].replace(/\{t\}/g,t.n.toLowerCase())}`).join("\n")}\n\nYour type should also fit your character.`,[["Build a "+t.n+" Shiki-Genkai",()=>wsStart(t.id,null)]])}
 if(/\b(which|what) type (fits|suits|should|is good|is best|for me)\b|\bwhich type\b|\bwhat type should\b/.test(n))return R(`**Which type fits you?** Think about how your character solves problems:\n• Fights with **their own body**? Vitalization.\n• Always has **a weapon or tool**? Reinforcement.\n• **Improvises** with shapes and tools? Transformation.\n• **Prepares** and builds things? Materialization.\n• Has an **element or property** at their core? Transmutation.\n• Keeps **distance**, sets traps? Emission.\n• Uses **the environment**? Manipulation.\n• Likes **explosive power**? Catalyzation.\n• Wants **everything** and has a very versatile theme? Jin, but it's never 100% anywhere.\n\nJP decides with you in the end.`,[["Build a Shiki-Genkai","build a genkai"],["All types","list all types"]]);
 if(tys.length===1){const i=tys[0];
  if(I.mast.test(n))return mastTable(i);
  if(C.myType!=null&&C.myType!==i&&/\b(for me|me|my|can i|could i|i still|am i)\b/.test(n)&&/\b(weak|strong|good|bad|use|still|why|how well|percent|%)\b/.test(n)){const u=C.myType,m=mast(u,i);C.last={k:"type",id:i};return R(`As **${an(tName(u)).toLowerCase()} ${tName(u)}** user you have **${m}%** ${tName(i)}${i===opp(u)?", because it sits **opposite** your type on the wheel":m===80?", because it's your **neighbour** on the wheel":""}.\n\n${m>=80?"That's strong: a perfect secondary type.":m>=60?"Usable for smaller tricks, noticeably weaker than a specialist.":"**Yes, you can still use it**, just weaker: a technique that leans on it works only at a fraction of a specialist's level, and mixing it in costs Control. Small supporting parts are fine; making it the core of your Shiki-Genkai isn't a good idea."}`,[["My full table",`i am a ${tName(u)}`],["How mixing works","can i mix types"]])}
  if(/\bwhy\b/.test(n)&&!I.cmp.test(n))return typeDeep(i);
  if(I.ex.test(n))return typeEx(i);
  if(I.syn.test(n))return typeSyn(i);
  if(I.weak.test(n))return typeWeak(i);
  if(I.deep.test(n)||/\b(good|worth|strong|op|bad)\b/.test(n))return typeDeep(i);
  if(I.simple.test(n))return typeSimple(i);
  if(I.should.test(n)&&/\b(ability|abilities|universal|genkai|genkais|learn)\b/.test(n))return uaRecommend(n,es);
  if(ths.length)return(()=>{const t=thById[ths[0]];const f=fitArr(t)[i];const id2=t.ideas.filter(x=>mast(i,x[2])>=80).slice(0,4);return R(`**${t.n} × ${tName(i)}** · fit: **${STARS[f]}**\n${USE[i].replace(/\{t\}/g,t.n.toLowerCase())}${id2.length?"\n\n**Fitting techniques:**\n"+id2.map(x=>ideaLine(x,i,t.n.toLowerCase())).join("\n"):""}`,[["Full workshop for this",()=>wsStart(t.id,i)],["Best types for "+t.n,`which type fits ${t.n}`]])})();
  return typeOverview(i)}
 if(I.all.test(n)&&I.types.test(n))return allTypes();
 if(/^ (types|shin types|the types|type wheel|wheel) $/.test(n)||/\bhow (do|does) (the )?types? work\b/.test(n))return allTypes();
 if(I.cats.test(n)&&!ths.length)return catsAns();
 if(/\b(complex|complicated)\b.*\btechnique|\btechnique.*\b(complex|complicated)\b/.test(n))return complexAns();
 /* themes */
 if(ths.length&&(I.ex.test(n)||/\b(genkai|theme|user|ability|power|element|idea)\b/.test(n)||n.trim().split(" ").length<=3))return themeAns(ths[0]);
 /* follow-ups using context */
 if(C.last&&!es.length){const L=C.last;
  if(L.k==="type"){if(I.ex.test(n)||I.more.test(n))return typeEx(L.id);if(I.syn.test(n))return typeSyn(L.id);if(I.simple.test(n))return typeSimple(L.id);if(I.deep.test(n)||/\bwhy\b/.test(n))return typeDeep(L.id);if(I.weak.test(n))return typeWeak(L.id)}
  if(L.k==="ua"){if(I.pre.test(n))return uaPre(L.id);if(I.simple.test(n))return uaShort(L.id);if(I.ex.test(n)||I.deep.test(n))return uaOverview(L.id)}
  if(L.k==="theme"&&(I.ex.test(n)||I.more.test(n)))return themeAns(L.id);
  if(L.k==="shiki"){const r=shikiAns(" shiki "+n,[]);if(r&&(I.ex.test(n)||I.simple.test(n)||I.deep.test(n)||/\b(force|soul|natural|how)\b/.test(n)))return r}
  if(L.k==="stat"&&(I.ex.test(n)||I.deep.test(n)))return statAns(L.id)}
 if(/\bjin\b/.test(n))return typeOverview(8);
 const f=faqScore(n);if(f)return R(f[1],[["Topics","topics"],["Build a Shiki-Genkai","build a genkai"]],f[2]?[f[2],f[3]]:null);
 if(I.types.test(n))return allTypes();
 return fallback(q);
}

/* ---------- conversation memory ---------- */
const HIST=[];
const nameOf=e=>e.k==="type"?AT[e.id].n:e.k==="ua"?uaById[e.id].n:e.k==="stat"?stById[e.id].n:e.k==="theme"?thById[e.id].n:null;
const FOLLOW=/\b(it|its|it's|that|this|those|these|they|them|their|why|how|so|then|also|too|strong|good|weak|hard|easy|example|examples|compare|difference|different|vs|versus|work|works|more|else|explain|mean|use|learn|need|better|worse|op|cost|costs)\b/;
function respond(q){
 const n=norm(q);const W=C.ws;const raw=W&&["theme","life","check","focus","type"].includes(W.step);
 let q2=q;const es=entities(q);const words=n.trim().split(" ").length;const prevFn=C.lastFn;C.lastFn=null;
 if(!raw&&prevFn&&prevFn.g&&es.length===1&&es[0].k==="type"&&words<=5&&/^ (and|what about|how about|same for|also|for)\b|^ \w+ $/.test(n)){const r=goalType(prevFn.g,es[0].id);HIST.push({k:"type",id:es[0].id});return r}
 if(!raw){
  const last=C.last&&["type","ua","stat","theme"].includes(C.last.k)?C.last:null;
  /* "so what's the difference" -> last two of the same kind */
  if(!es.length&&I.cmp.test(n)&&/\b(difference|different|compare|vs|versus|better)\b/.test(n)&&HIST.length>=2){const a=HIST[HIST.length-1],b=HIST.slice(0,-1).reverse().find(x=>x.k===a.k&&x.id!==a.id);if(b)q2=`${nameOf(b)} vs ${nameOf(a)}`}
  /* pronoun / short follow-up -> add last topic */
  else if(!es.length&&last&&words<=12&&(FOLLOW.test(n)||words<=3)&&!I.hi.test(n)&&!/^ (topics|menu|help|cancel|reset|ok|okay|cool|nice|lol|thanks|thank you|build|random) $/.test(n)&&!/\b(join|apply|schedule|when do|session|discord|age)\b/.test(n)&&!/^ (check|build|make|create|list|show|topics|menu|start|cancel|reset|random|suggest|more ideas|more|tell me about|what are)\b/.test(n))q2=q+" "+nameOf(last);
  /* "compare it with X" -> X + last */
  else if(es.length===1&&last&&es[0].k===last.k&&es[0].id!==last.id&&/\b(compare|vs|versus|difference|than|better|it|that)\b/.test(n))q2=`${nameOf(last)} vs ${nameOf(es[0])}`;
 }
 const r=core(q2);
 if(C.last&&["type","ua","stat","theme"].includes(C.last.k)){const t=HIST[HIST.length-1];if(!t||t.k!==C.last.k||t.id!==C.last.id){HIST.push({...C.last});if(HIST.length>6)HIST.shift()}}
 return r}

/* ---------- UI ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const md=s=>esc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/(^|[\s(])_(.+?)_(?=[\s).,]|$)/g,"$1<i>$2</i>").replace(/\n/g,"<br>");
const RM=matchMedia("(prefers-reduced-motion:reduce)").matches;
const GL="アイウエオカキクケコサシスセソタチツテト神式型01#%&*<>";
let busy=false,typing=null;
let anchor=null;
function scrollDown(){const m=$("#msgs");if(anchor&&anchor.isConnected&&anchor.offsetHeight>m.clientHeight-60){m.scrollTop=anchor.offsetTop-10;return}m.scrollTop=m.scrollHeight}
function clearChips(){document.querySelectorAll("#msgs .chips2").forEach(e=>e.remove())}
function typeOut(el,html,done){el.innerHTML=html;if(RM){done();return}
 const nodes=[];const walk=x=>{for(const c of x.childNodes){if(c.nodeType===3){nodes.push([c,c.textContent]);c.textContent=""}else walk(c)}};walk(el);
 const total=nodes.reduce((a,b)=>a+b[1].length,0);const dur=Math.min(1400,280+total*6);const t0=performance.now();let cur=document.createElement("span");cur.className="gl";
 const fin=()=>{nodes.forEach(([c,t])=>c.textContent=t);cur.remove();typing=null;el.classList.remove("typing");done()};
 typing=fin;el.classList.add("typing");
 const step=now=>{if(typing!==fin)return;const k=Math.floor(Math.min(1,(now-t0)/dur)*total);let left=k,active=null;
  for(const[c,t]of nodes){if(left>=t.length){c.textContent=t;left-=t.length}else{c.textContent=t.slice(0,left);if(!active)active=c;left=0}}
  if(active){let g="";for(let i=0;i<3;i++)g+=GL[Math.random()*GL.length|0];cur.textContent=g;active.after(cur)}
  scrollDown();if(k<total)requestAnimationFrame(step);else fin()};
 requestAnimationFrame(step)}
function addUser(t){anchor=null;const d=document.createElement("div");d.className="m u";d.textContent=t;$("#msgs").appendChild(d);scrollDown()}
function addBot(r){const row=document.createElement("div");row.className="crow";row.innerHTML=`<span class="av">案</span>`;const d=document.createElement("div");d.className="m b";row.appendChild(d);$("#msgs").appendChild(row);anchor=row;
 d.addEventListener("click",()=>{if(typing)typing()});
 typeOut(d,md(r.text),()=>{
  if(r.link){const a=document.createElement("a");a.className="ml";a.href="#"+r.link[0];a.innerHTML=`<span>READ MORE</span> ${esc(r.link[1])} →`;a.addEventListener("click",()=>{if(innerWidth<600)$("#chat").classList.remove("on")});d.appendChild(a)}
  if(r.chips&&r.chips.length){const c=document.createElement("div");c.className="chips2";r.chips.slice(0,6).forEach(([l,act])=>{const b=document.createElement("button");b.type="button";b.textContent=l;b.addEventListener("click",()=>{if(typeof act==="function"){if(busy)return;clearChips();addUser(l);reply(()=>act())}else ask(act,l)});c.appendChild(b)});$("#msgs").appendChild(c)}
  scrollDown();busy=false;if(pend){const[pq,pl]=pend;pend=null;ask(pq,pl)}})}
function reply(fn){busy=true;const row=document.createElement("div");row.className="crow wait";row.innerHTML=`<span class="av">案</span><div class="m b dots"><i></i><i></i><i></i></div>`;$("#msgs").appendChild(row);scrollDown();
 setTimeout(()=>{row.remove();let r;try{r=fn()}catch(e){console.error(e);r=fallback("")}addBot(r)},RM?0:260+Math.random()*220)}
let pend=null;
function ask(q,label){q=String(q).trim();if(!q)return;if(typing)typing();if(busy){pend=[q,label];$("#cin").value="";return}clearChips();addUser(label||q);$("#cin").value="";reply(()=>respond(q))}
window.ShinGuide={respond,ask,_C:C};
function init(){if(!$("#chat"))return;
 const PH=["What is Emission?","Zen vs In?","What do I need for Ken?","Build a Shiki-Genkai","What is Output?","Can I stop time?","Paper as a Shiki-Genkai?","I'm a Manipulation user"];let pi=0;setInterval(()=>{const i=$("#cin");if(i&&!i.value&&document.activeElement!==i){pi=(pi+1)%PH.length;i.placeholder=PH[pi]}},3200);
 $("#cf").addEventListener("submit",e=>{e.preventDefault();ask($("#cin").value)});
 $("#fab").addEventListener("click",()=>{$("#chat").classList.toggle("on");if($("#chat").classList.contains("on")){if(!$("#msgs").children.length)greet();setTimeout(()=>$("#cin").focus(),50)}});
 $("#cclose").addEventListener("click",()=>$("#chat").classList.remove("on"));
 const tb=$("#ctopics");if(tb)tb.addEventListener("click",()=>{if(busy)return;clearChips();reply(topics)});
 const rs=$("#creset");if(rs)rs.addEventListener("click",()=>{$("#msgs").innerHTML="";C.ws=null;C.last=null;greet()});
}
function greet(){addBot(R("**案内 · Guide online.**\nAsk me anything about Shin: the types, the Genkai, your stats, the rules, or let's **build a Shiki-Genkai** together.",[["Shin types","list all types"],["Genkai","list Genkai"],["Build a Shiki-Genkai","build a genkai"],["How do I join?","how do i join"]]))}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();

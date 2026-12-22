// ---- text to map, and map to text ----
const WORDS={because:['Premise','Supports'],evidence:['Evidence','Supports'],but:['Counterargument','Contradicts'],however:['Counterargument','Qualifies'],reply:['Resolution','Resolves'],from:['Claim','Leads to'],question:['Question','Relates to'],claim:['Claim','Leads to'],conclusion:['Conclusion','Leads to']};
const SAMPLE='Conclusion: Allow AI feedback on first drafts\n  because: It is available while students are still writing\n    evidence: Add a source or an example here\n  but: Students may accept changes they do not understand\n    reply: Ask them to explain one change they kept';
function parseText(text){
 const ns=[],es=[],stack=[];
 for(const raw of text.replace(/\t/g,'    ').split(/\r?\n/)){
  if(!raw.trim())continue;const depth=raw.match(/^ */)[0].length;let line=raw.trim().replace(/^([-*•–]|\d+[.)])\s+/,''),type=null,rel=null;
  const m=line.match(/^([a-z]+)\s*(:|\s)\s*(.*)$/i),word=m?.[1].toLowerCase();
  // "because" works with or without a colon; other words need one so ordinary sentences stay intact
  if(m&&Object.hasOwn(WORDS,word)&&(m[2]===':'||word==='because')){[type,rel]=WORDS[word];line=m[3].trim()}
  while(stack.length&&stack.at(-1).depth>=depth)stack.pop();const parent=stack.at(-1);
  const n={id:'t'+(ns.length+1),type:type||(parent?'Premise':'Claim'),text:line?line[0].toUpperCase()+line.slice(1):'',w:232};ns.push(n);stack.push({depth,id:n.id});
  if(parent)es.push({id:'l'+ns.length,from:n.id,to:parent.id,type:rel||'Supports',label:''})
 }
 const items=ns.map(n=>({id:n.id,...geom({...n,x:0,y:0})})),pos=new Map(fallbackPositions(items,es,'LR').map(p=>[p.id,p]));
 ns.forEach(n=>{noteHeights.delete(n.id);Object.assign(n,{x:pos.get(n.id).x,y:pos.get(n.id).y})});
 const top=ns.find(n=>n.type==='Conclusion')||ns[0];return{title:(top?.text||'Untitled argument').slice(0,60),nodes:ns,edges:es,groups:[],items:items.map(r=>({...r,...pos.get(r.id),type:ns.find(n=>n.id===r.id).type}))}
}
function outlineLines(){
 const lines=[],seen=new Set(),byId=new Map(nodes.map(n=>[n.id,n]));
 const word=(n,e)=>e.type==='Resolves'?'Reply':e.type==='Contradicts'?'But':e.type==='Qualifies'?'However':n.type==='Evidence'?'Evidence':n.type==='Question'?'Question':['support','limit'].includes(REL_INFO[e.type]?.[0])?'Because':'From';
 const visit=(id,depth,e)=>{const n=byId.get(id),text=(n.text||(n.answer?'________':'…')).replace(/\s*\n\s*/g,' ');lines.push({depth,word:e?word(n,e):n.type,text:text+(seen.has(id)?' (see above)':'')});if(seen.has(id))return;seen.add(id);
  for(const k of edges.filter(k=>k.to===id).sort((a,b)=>byId.get(a.from).y-byId.get(b.from).y))visit(k.from,depth+1,k)};
 const roots=[...nodes].sort((a,b)=>(b.type==='Conclusion')-(a.type==='Conclusion')||b.x-a.x);
 for(const n of roots)if(!seen.has(n.id)&&!edges.some(e=>e.from===n.id))visit(n.id,0);
 for(const n of roots)if(!seen.has(n.id))visit(n.id,0);return lines
}
function outlineText(){return outlineLines().map(l=>'  '.repeat(l.depth)+l.word+': '+l.text).join('\n')}
function outlineSheet(){const box=uiText('section','');box.append(uiText('h2','In words'));for(const l of outlineLines()){const p=uiText('p','');p.style.marginLeft=l.depth*7+'mm';p.append(uiText('b',l.word+': '),l.text);box.append(p)}return box}
async function copyOutline(){finishEdit();if(!nodes.length){status('Add a note first.');return}const text=outlineText();try{await navigator.clipboard.writeText(text);notifyChange('Copied as text · paste it into Word or an email',[])}catch{openText(text);$('textInput').select();$('textMsg').textContent='Press Ctrl+C to copy this text.'}}
let textTimer=0;
function previewText(){const d=parseText($('textInput').value),ok=d.nodes.length>0;$('textPreview').replaceChildren(...(ok?[graphMini(d.items,d.edges)]:[]));$('textMsg').textContent=ok?d.nodes.length+(d.nodes.length===1?' note':' notes'):'Start with your conclusion.';$('textMake').disabled=$('textBeside').disabled=!ok}
function openText(text){finishEdit();if($('gallery').open)$('gallery').close();$('textInput').value=typeof text==='string'?text:SAMPLE;$('textBeside').hidden=!nodes.length;$('textMake').textContent=nodes.length?'Replace my map':'Make the map';previewText();$('textDialog').showModal();$('textInput').focus();$('textInput').select()}
$('textInput').oninput=()=>{clearTimeout(textTimer);textTimer=setTimeout(previewText,120)};
$('textInput').onkeydown=e=>{const t=e.target,at=t.selectionStart,start=t.value.lastIndexOf('\n',at-1)+1;
 if(e.key==='Tab'){e.preventDefault();if(e.shiftKey){const n=Math.min(2,t.value.slice(start).match(/^ */)[0].length);if(n)t.setRangeText('',start,start+n,'preserve')}else t.setRangeText('  ',start,start,'preserve');t.oninput()}
 else if(e.key==='Enter'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();t.setRangeText('\n'+t.value.slice(start,at).match(/^ */)[0],at,t.selectionEnd,'end');t.oninput()}};
$('textMake').onclick=()=>{const d=valid(parseText($('textInput').value));$('textDialog').close();loadMap(d)};
$('textBeside').onclick=()=>{const d=valid(parseText($('textInput').value));$('textDialog').close();appendArgument(d)};
$('galleryText').onclick=()=>openText();$('startText').onclick=()=>openText();$('startStructure').onclick=()=>openGallery();$('startClaim').onclick=()=>{const p=center();add({x:p.x-94,y:p.y-38},'Claim')};
for(const type of ['pointerdown','dblclick'])$('empty').addEventListener(type,e=>e.stopPropagation());

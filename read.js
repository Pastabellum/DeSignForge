function proofData(doc){
 const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
 const field=id=>clean(doc.querySelector('[id$="'+id+'"]')?.textContent);
 const id=field('lblOrderInvoiceNumber').replace(/^#/,'');
 const company=field('lblOrderCompanyName');
 if(!id||!company)throw Error('Open a CoreBridge order or estimate product.');
 const designer=clean(doc.querySelector('select[id^="ddlDesigners_"] option:checked')?.textContent);
 const data={id,company,product:field('lblProductIndex'),title:field('lblProductDescription').replace(/^\d+(?:\.\d+)?["″]\s*h\s*[x×]\s*\d+(?:\.\d+)?["″]\s*w\s+/i,''),sales:field('lblSalesperson'),designer:/^(open|none)$/i.test(designer)?'':designer,qty:clean(doc.querySelector('#lblQuantity')?.textContent)};
 const rawTitle=field('lblProductDescription');
 const coro=/\b(?:coro(?:plast|pl[ae]st|plastic)?|corrugated\s+(?:plastic|polypropylene))\b/i;
 function tagged(s){
  const m=s.match(/(?:^|[\s(-])(\d+(?:\.\d+)?)\s*(?:["″”]|in\.?)?\s*([wh])\s*[×x]\s*(\d+(?:\.\d+)?)\s*(?:["″”]|in\.?)?\s*([wh])(?=$|[\s),-])/i);
  if(!m||m[2].toLowerCase()===m[4].toLowerCase()||+m[1]<=0||+m[3]<=0)return {};
  return m[2].toLowerCase()==='w'?{width:+m[1],height:+m[3]}:{width:+m[3],height:+m[1]};
 }
 const face=s=>{
  const one=/\b(?:1|one|single)[ -]*(?:sides?|sided|faces?|faced)\b|^1$|^single$|\bs\s*\/\s*s\b/i.test(s);
  const two=/\b(?:2|two|double)[ -]*(?:sides?|sided|faces?|faced)\b|^2$|^double$|\bd\s*\/\s*s\b/i.test(s);
  return one===two?0:two?2:1;
 };
 function inches(s){
  let m=clean(s).replace(/[“”″]/g,'"').replace(/[’′]/g,"'").match(/^(?:(\d+)\s*(?:'|ft)\s*)?(?:(\d+(?:\.\d+)?)\s+)?(\d+(?:\.\d+)?)(?:\/(\d+))?\s*(?:"|in\.?|inches)?$/i);
  if(!m||m[2]&&!m[4]||m[4]==='0')return 0;
  return 12*Number(m[1]||0)+Number(m[2]||0)+Number(m[3])/Number(m[4]||1);
 }
 let mixed=false,estimated=false;
 const vinyl=[];
 const named=[],parts=[],warnings=[],categories={material:new Set(),graphics:new Set(),finish:new Set()};
 function rows(box){
  if(!box?.cloneNode)return [];
  const part=box.cloneNode(true);
  part.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));
  part.querySelectorAll('div, p, li').forEach(b=>b.append('\n'));
  return part.textContent.split(/[\r\n]+/).map(clean).filter(Boolean);
 }
 function bannerSpecs(table,name,doubleSided){
  const weight=name.match(/\b(\d+(?:\.\d+)?)\s*(?:oz|ounces?)\b/i);
  const type=name.match(/\b(mesh|fabric|blockout|canvas|polyester)\b/i);
  const stock=[weight&&Number(weight[1])+'oz',type&&type[1][0].toUpperCase()+type[1].slice(1).toLowerCase(),'Banner'];
  categories.material.add(stock.filter(Boolean).join(' '));
  if(!weight&&!type)warnings.push('Check banner material');
  categories.graphics.add('Full Color Print');

  // CoreBridge lists selected modifiers in the cell after Part Information.
  // The description, hidden catalog help and free-form notes are not modifiers.
  const cell=table.querySelector('.tcModInfo')?.closest('td')?.nextElementSibling;
  if(!cell||cell.classList.contains('opevPartTableCell'))return;
  const options={hem:[],grommet:[]};
  let section;
  for(let row of rows(cell)){
   row=row.replace(/^-\s*/,'');
   const heading=row.match(/^(?:(no|without|omit)\s+)?(hemming|hems?|grommets?)\b(?:\s+options?)?\s*[:-]?\s*/i);
   if(heading){
    section=heading[2].toLowerCase().startsWith('hem')?'hem':'grommet';
    row=heading[1]||row.slice(heading[0].length);
   }else if(/\boptions?\s*:?$/i.test(row))section=null;
   if(section&&row)options[section].push(row);
  }
  const selected=values=>{
   const s=values.join(' ');
   return /[a-z1-9]/i.test(s)&&!/\b(?:no|none|without|omit|off|false|not required|not selected|n\/a)\b|^(?:qty|quantity)\s*:\s*0\b/i.test(s)?s:'';
  };
  if(!doubleSided&&selected(options.hem))categories.finish.add('Hemmed edges');
  const g=selected(options.grommet);
  if(!g)return;
  if(/\bcorners? only\b/i.test(g)){categories.finish.add('Corner Grommets');return;}
  // Prefer explicit spacing over size, count or edge inset. Only a selected
  // grommet option without a specified pitch receives the shop default.
  const spacing=g.match(/(?:spacing|spaced|every|distance between grommets?|@)\s*(?:\([^)]*\)|in inches)?\s*[:=–-]?\s*(\d+(?:\.\d+)?)\s*(ft|feet|['′])?/i)
    ||g.match(/(\d+(?:\.\d+)?)\s*(ft|feet|['′])?\s*(?:["”″]|inches|in\.?)?\s*(?:spacing|spaced|apart|on center|o\.?c\.?)\b/i)
    ||g.match(/^(\d+(?:\.\d+)?)\s*(ft|feet|['′])?(?:["”″]|inches|in\.?)?$/i)
    ||g.match(/(?:^|,)\s*(\d+(?:\.\d+)?)\s*(?:["”″]|inches)\s*(?=,|$)/i);
  const pitch=spacing?Number(spacing[1])*(spacing[2]?12:1):24;
  if(!pitch||!Number.isFinite(pitch)||(!spacing&&/\b(?:custom|special|spacing|every)\b/i.test(g)&&!/\b(?:standard|default)\b/i.test(g))){
   warnings.push('Check grommet spacing');
   return;
  }
  categories.finish.add(pitch+'" Spaced Grommets');
 }
 for(const table of doc.querySelectorAll('table.OPEVPartTable')){
  const name=clean(table.querySelector('.partName')?.textContent).replace(/^Part [\d.]+:\s*/i,'');
  named.push({...tagged(name),sides:face(name)});
  const notes=Array.from(table.querySelectorAll('td.opevPartTableCell'));
  if(notes.slice(1).some(c=>/\b(?:different (?:design|artwork)|other design|multiple designs|mixed designs|different on each side)\b/i.test(clean(c.textContent))))mixed=true;
  // Read only whitelisted specifications in Part Text. Never copy free-form notes.
  const spec=notes[0]?.cloneNode?.(true);
  const extra={};
  if(spec){
   spec.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));
   for(const line of spec.textContent.split(/[\r\n]+/)){
    const m=clean(line).match(/^(width|height|style|sides|faces|acrylic insert|color\/finish sheen|general shape)\s*:\s*(.+)$/i);
    if(!m)continue;
    const key=m[1].toLowerCase(),val=m[2];
    if(key==='width'||key==='height'){
     const n=inches(val);
     if(n>0&&Number.isFinite(n)){named.push({[key]:n});extra[key]=n;}
    }else if(['style','sides','faces'].includes(key)){
     const n=face(val);
     if(n){named.push({sides:n});extra.sides=n;}
    }else if(key==='acrylic insert'&&/^(white|clear|black|frosted)(?: \(\d+\))?$/i.test(val)){
     categories.material.add(val+' acrylic insert');
    }else if(key==='color/finish sheen'&&/^(gloss|matte|satin|semi-gloss)$/i.test(val)){
     categories.finish.add(val+' finish');
    }else if(key==='general shape'&&/^(round|circle|circular)$/i.test(val)){
     if(!warnings.includes('Area uses rectangular bounds'))warnings.push('Area uses rectangular bounds');
    }
   }
  }
  if(extra.width&&extra.height)data.partsize='yes';
  const p={};
  for(const label of table.querySelectorAll('.tcModInfo span, .tcModInfo b, .tcModInfo strong')){
   const pair=clean(label.textContent).match(/^(?:finished |part )?(width|height|sides?|faces?|print sides)\s*:?\s*(.*)$/i);
   if(!pair)continue;
   const key=/width|height/i.test(pair[1])?pair[1].toLowerCase():'sides';
   let val=pair[2],node=label.nextSibling;
   while(!val&&node&&node.nodeName!=='BR'){val=clean(node.textContent);node=node.nextSibling}
   const n=key==='sides'?face(val):inches(val);
   if(n>0&&Number.isFinite(n))p[key]=n;
  }
  for(const box of table.querySelectorAll('.tcModInfo')){
   for(const row of rows(box)){
    const m=clean(row).match(/^(?:finished |part )?(width|height|sides?|faces?|print sides)\s*:\s*(.+)$/i);
    if(!m)continue;
    const key=/width|height/i.test(m[1])?m[1].toLowerCase():'sides';
    const n=key==='sides'?face(m[2]):inches(m[2]);
    if(n>0&&Number.isFinite(n))p[key]=n;
   }
  }
  const acm=/\b(?:ACM|ACP|alumin(?:um|ium) composite)\b/i.test(name);
  const banner=/\bbanners?\b/i.test(name)&&!/\b(?:stand|hardware|tape|frame|pole)s?\b/i.test(name);
  p.base=banner||acm||coro.test(name)||/\bpan face\b/i.test(name);
  p.overlay=!p.base&&/\b(?:overlay|laminate|vinyl print)\b/i.test(name);
  const vinylPrint=/\bvinyl\b/i.test(name)&&/\bprint(?:ed|ing)?\b/i.test(name)&&!/\blaminate\b/i.test(name);
  const cutFilm=!vinylPrint&&!/\b(?:laminate|overlay laminate)\b/i.test(name)&&
   /\bvinyl\b/i.test(name)&&/\bcut(?:ting)?\b/i.test(name);
  const series=name.match(/\boracal[\s-]*(\d{3,5}[a-z]{0,3})\b/i);
  const film=series?'ORACAL '+series[1].toUpperCase():'';
  const instructions=notes.map(c=>clean(c.textContent)).join(' ');
  if(/\b(?:size|dimensions?)\s+(?:is |are )?(?:an? )?estimat(?:e|ed)\b/i.test(instructions))estimated=true;
  if(banner){
   bannerSpecs(table,name,[p.sides,extra.sides,face(name),face(rawTitle)].includes(2));
   parts.push(p);
   continue;
  }
  if(vinylPrint||cutFilm){
   p.overlay=true;
   // Emit fixed phrases only. Never export the note or the door size.
   const positive=instructions.split(/[.;!\n]/).filter(line=>!/\b(?:no|not|without|omit|skip|instead of)\b/i.test(line)).join(' ');
   const contour=/\bcontour[ -]?cut(?:ting)?\b/i.test(positive);
   const white=/\bwhite\s+cut[ -]vinyl\b/i.test(positive);
   const type=/\bcal[ea]nd[ea]red\b/i.test(name)?'calendered ':/\bcast\b/i.test(name)?'cast ':'';
   vinyl.push({brand:film,type,contour,white,cutFilm,single:/\bsingle[ -]+colou?rs?\b/i.test(name)});
  }
  parts.push(p);
  let m;
  if((m=name.match(/^Aluminum Composite\s*-\s*([\d.]+)\s*mm/i))) categories.material.add(m[1]+' mm aluminum composite');
  else if(acm){
   const mm=name.match(/\b(\d+(?:\.\d+)?)\s*mm\b/i);
   categories.material.add((mm?mm[1]+' mm ':'')+(/\bpan face\b/i.test(name)?'ACM pan face':'Aluminum composite'));
   if(!mm)warnings.push('Check ACM thickness');
  }
  else if(vinylPrint||cutFilm){}
  else if((m=name.match(/laminate.*\b(gloss|matte|satin)\b/i)))categories.finish.add(m[1]+' laminate');
  else if(coro.test(name)){
   const mm=name.match(/\b(\d+(?:\.\d+)?)\s*mm\b/i);
   categories.material.add((mm?mm[1]+' mm ':'')+'Coroplast');
  } else if(!/^Vended Products?\b/i.test(name)||!extra.width||!extra.height||!extra.sides)warnings.push('Review part '+parts.length);
  if(/\bdirect (?:uv )?print(?:ed|ing)?\b/i.test(name))categories.graphics.add('Direct print');
 }
 const titleInfo={...tagged(rawTitle),sides:face(rawTitle)};
 // Film stock can vary. Strip the vendor and associated series from the
 // customer-facing title, retaining the rest of the product description.
 if((vinyl.length||/\bvinyl\b/i.test(rawTitle))&&/\barlon/i.test(rawTitle)){
  data.title=clean(data.title.replace(/\barlon(?:[\s-]*(?:dpf[\s-]*)?\d{3,5}[a-z]{0,3}\b(?!["”″]))?\b/gi,'')
    .replace(/\(\s*\)/g,'').replace(/\s+-\s+-\s+/g,' - ').replace(/^[\s-]+|[\s-]+$/g,''))||'Vinyl';
 }
 if(mixed){data.mixed='yes';warnings.push('Check design quantities in Part Notes');}
 if(!categories.material.size&&coro.test(rawTitle))categories.material.add('Coroplast');
 const standalone=!categories.material.size&&!parts.some(p=>p.base);
 for(const v of vinyl){
  if(standalone)categories.material.add((v.brand?v.brand+' ':'')+v.type+'vinyl');
  if(v.cutFilm){
   const graphic=v.single?'Single-color cut vinyl':'Cut vinyl';
   categories.graphics.add((!standalone&&v.brand?v.brand+' ':'')+graphic);
   continue;
  }
  categories.graphics.add((!standalone&&v.brand?v.brand+' ':'')+(v.contour?'Print & contour cut':'Printed vinyl').replace(/^P/,!standalone&&v.brand?'p':'P'));
  if(v.white)categories.graphics.add('white cut vinyl');
 }
 if(estimated)warnings.unshift('Estimated size. Verify before approval');
 // Only disregard oversize production layers when independent finished sizes agree.
 const {width:w,height:h}=titleInfo;
 const larger=parts.filter(p=>p.overlay&&p.width>=w&&p.height>=h&&(p.width>w||p.height>h));
 const supported=w&&h&&larger.length&&parts.some(p=>p.base&&p.width===w&&p.height===h)
   &&parts.every(p=>(p.width===w&&p.height===h)||larger.includes(p))
   &&named.every(p=>(!p.width||p.width===w)&&(!p.height||p.height===h));
 if(supported){
  data.sizefrom='title + substrate';
  warnings.unshift('Overlay '+[...new Set(larger.map(p=>p.width+' x '+p.height))].join(', ')+' in. Verify wrap');
 }
 for(const key of ['width','height','sides']){
  if(supported&&key!=='sides'){data[key]=titleInfo[key];continue;}
  const values=new Set([...parts,...named,titleInfo].map(p=>p[key]).filter(Boolean));
  if(values.size===1)data[key]=[...values][0];
  if(values.size>1){data['conflict'+key]='yes';warnings.push('Conflicting '+key+' ('+[...values].join(', ')+')');}
 }
 if(data.width&&data.height&&!parts.some(p=>p.width&&p.height)){
  data.sizefrom=data.partsize?'Part Text':named.some(p=>p.width&&p.height)?(titleInfo.width?'title and part name':'part name'):'title';
 }
 delete data.partsize;
 for(const key in categories)data[key]=[...categories[key]].join(' + ');
 if(!/^\d+$/.test(data.qty)) {data.qty='';warnings.push('Check product quantity');}
 data.review=warnings.join('. ');
 return 'PP1|'+Object.entries(data).map(([k,v])=>k+'='+encodeURIComponent(v)).join('|');
}

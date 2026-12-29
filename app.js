'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const el = (tag, cls, txt) => { const e=document.createElement(tag); if(cls)e.className=cls; if(txt!==undefined)e.textContent=String(txt); return e; };
  const money = n => 'R '+Number(n||0).toLocaleString('af-ZA',{minimumFractionDigits:2,maximumFractionDigits:2});
  const round = n=>Math.round((Number(n||0)+Number.EPSILON)*100)/100;
  const ym = new Date().toISOString().slice(0,7); // User may select any month manually.
  let month = ym;
  const months=['Januarie','Februarie','Maart','April','Mei','Junie','Julie','Augustus','September','Oktober','November','Desember'];
  const monthText = m=>{const [y,n]=m.split('-').map(Number);return `${months[n-1]} ${y}`};
  const nextMonth=(m,delta)=>{const [y,n]=m.split('-').map(Number);return new Date(Date.UTC(y,n-1+delta,1)).toISOString().slice(0,7)};
  const id=()=>crypto.randomUUID ? crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2);
  const storage='my-maandbegroting-2-v1';
  const blank=()=>({items:[],pots:[],savings:{},reviews:[],actuals:[]});
  function normalize(data){
    if(!data||typeof data!=='object')throw Error('Ongeldige rugsteunlêer');
    if(data.format==='my-maandbegroting')return {...blank(),items:Array.isArray(data.items)?data.items:[],pots:Array.isArray(data.pots)?data.pots:Array.isArray(data.moneyPots)?data.moneyPots:Array.isArray(data.potjies)?data.potjies:[],savings:data.savings&&typeof data.savings==='object'&&!Array.isArray(data.savings)?data.savings:{}};
    if(data.format==='my-maandbegroting-2')return {...blank(),...data};
    if(Array.isArray(data.items))return {...blank(),items:data.items};
    throw Error('Die JSON is nie ’n ondersteunde begrotingsrugsteun nie.');
  }
  let data=blank();
  try{const saved=localStorage.getItem(storage);data=saved?normalize(JSON.parse(saved)):normalize(window.__INITIAL_BUDGET__||blank())}catch(e){console.error(e);data=normalize(window.__INITIAL_BUDGET__||blank())}
  const save=()=>{try{localStorage.setItem(storage,JSON.stringify(data))}catch(e){alert('Kon nie op die toestel stoor nie: '+e.message)}};
  const inherited=(obj,init,m)=>{const key=Object.keys(obj||{}).filter(k=>k<=m).sort().pop();return key==null?Number(init||0):Number(obj[key]||0)};
  const amountAt=(item,m)=>inherited(item.amounts,item.baseAmount,m);
  const itemVisible=(item,m)=>item.startMonth<=m&&(!item.endMonth||m<=item.endMonth)&&!(item.excludedMonths||[]).includes(m);
  const checked=(item,m)=>!!(item.completedMonths||[]).includes(m);
  const mark=(item,m,on)=>{item.completedMonths=(item.completedMonths||[]).filter(x=>x!==m);if(on)item.completedMonths.push(m)};
  const standardize= s=>String(s||'').toLocaleLowerCase('af-ZA').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  function cleanReviews(){data.reviews=data.reviews||[];data.actuals=data.actuals||[];data.pots=data.pots||[];data.savings=data.savings||{}}
  cleanReviews();
  function itemOptions(kind){return data.items.filter(i=>i.kind===kind).map(i=>({id:i.id,name:i.name}))}
  const byId=id=>data.items.find(x=>x.id===id);
  function switchTab(name){document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));document.querySelectorAll('.view').forEach(v=>v.classList.toggle('hidden',v.id!==`view-${name}`));render()}
  document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
  $('#prev').onclick=()=>{month=nextMonth(month,-1);render()};$('#next').onclick=()=>{month=nextMonth(month,1);render()};
  function top(){ $('#monthTitle').textContent=monthText(month);$('#pendingCount').textContent=data.reviews.filter(x=>x.status==='review').length||'' }
  function fieldRow(item){
    const row=el('div','item'+(checked(item,month)?' done':''));
    const input=el('input','check');input.type='checkbox';input.checked=checked(item,month);input.title='Betaal/ontvang hierdie maand';input.setAttribute('aria-label',`Merk ${item.name} as afgehandel`);input.onchange=()=>{mark(item,month,input.checked);save();render()};row.append(input);
    const label=el('div','itemname',item.name);label.append(el('small','',(item.dueDay?`Dag ${item.dueDay}`:'Geen vaste datum')+(item.endMonth?` · Eenmalig tot ${monthText(item.endMonth)}`:'')));row.append(label);
    row.append(el('span','amount',money(amountAt(item,month))));
    const controls=el('span');const up=el('button','mini','↑');up.title='Skuif op';up.onclick=()=>moveBudgetItem(item,-1);const down=el('button','mini','↓');down.title='Skuif af';down.onclick=()=>moveBudgetItem(item,1);const edit=el('button','mini','✎');edit.title='Wysig vir hierdie maand';edit.onclick=()=>editEntity('budget',item);const hide=el('button','mini','◌');hide.title='Slaan net hierdie maand oor';hide.onclick=()=>{item.excludedMonths=[...new Set([...(item.excludedMonths||[]),month])];save();render()};const del=el('button','mini','×');del.title='Verwyder permanent';del.onclick=()=>{if(confirm(`Verwyder '${item.name}' permanent?`)){data.items=data.items.filter(x=>x.id!==item.id);save();render()}};controls.append(up,down,edit,hide,del);row.append(controls);return row;
  }
  function moveBudgetItem(item,direction){
    const same=data.items.filter(i=>i.kind===item.kind&&itemVisible(i,month));
    const i=same.findIndex(x=>x.id===item.id),target=same[i+direction];if(!target)return;
    const old=data.items.indexOf(item),dest=data.items.indexOf(target);
    data.items.splice(old,1);data.items.splice(dest,0,item);save();render();
  }
  function restoreRow(name,fn){const btn=el('button','subtle',`↺ ${name}`);btn.onclick=fn;return btn}
  function renderBudget(){
    const income=data.items.filter(x=>x.kind==='income'&&itemVisible(x,month));const expenses=data.items.filter(x=>x.kind==='expense'&&itemVisible(x,month));
    const inc=round(income.reduce((s,i)=>s+amountAt(i,month),0)),out=round(expenses.reduce((s,i)=>s+amountAt(i,month),0));
    $('#incomeTotal').textContent=money(inc);$('#expenseTotal').textContent=money(out);$('#surplusTotal').textContent=money(inc-out);$('#incomeN').textContent=income.length;$('#expenseN').textContent=expenses.length;
    $('#incomeItems').replaceChildren(...income.map(fieldRow));$('#expenseItems').replaceChildren(...expenses.map(fieldRow));
    const hidden=data.items.filter(i=>i.startMonth<=month&&(i.excludedMonths||[]).includes(month));
    const box=$('#hiddenBudget');box.replaceChildren();if(hidden.length){box.append(el('strong','','Hierdie maand weggelaat: '));hidden.forEach(i=>box.append(restoreRow(i.name,()=>{i.excludedMonths=i.excludedMonths.filter(m=>m!==month);save();render()})))}

  }
  function savingsMonth(m){const stored=data.savings[m]||{};return Object.values(stored).reduce((s,x)=>s+Number(x||0),0)}
  function renderSavings(){const total=Object.keys(data.savings).filter(k=>k<=month).reduce((s,m)=>s+savingsMonth(m),0);$('#savingTotal').textContent=money(total);$('#savingMonth').textContent=money(savingsMonth(month));
    const candidates=data.items.filter(i=>i.kind==='expense'&&standardize(i.name).startsWith('spaar')&&itemVisible(i,month));const box=$('#savingsItems');box.replaceChildren();
    if(!candidates.length)box.append(el('p','empty','Voeg ’n uitgawe met die naam Spaar by om dit in hierdie register te bevestig.'));
    candidates.forEach(i=>{const r=el('div','savingsrow');const t=el('div');t.append(el('strong','',i.name),el('small','',`Begroot: ${money(amountAt(i,month))}`));r.append(t);r.append(el('span','amount',money((data.savings[month]||{})[i.id]||0)));const l=el('label');const inp=el('input','check');inp.type='checkbox';inp.checked=(data.savings[month]||{})[i.id]!=null;inp.onchange=()=>{data.savings[month]=data.savings[month]||{};if(inp.checked)data.savings[month][i.id]=amountAt(i,month);else delete data.savings[month][i.id];save();render()};l.append(inp,document.createTextNode('Bevestig gespaar'));r.append(l);box.append(r)});
  }
  const potVisible=p=>p.startMonth<=month&&!(p.excludedMonths||[]).includes(month);
  const potLineVisible=l=>l.startMonth<=month&&!(l.excludedMonths||[]).includes(month);
  const potBase=p=>inherited(p.monthlyAmounts,p.initialAmount,month);
  const lineAmt=l=>inherited(l.amounts,l.initialAmount,month);
  const lineLabel=l=>(Object.keys(l.labels||{}).filter(k=>k<=month).sort().pop()||'')?l.labels[Object.keys(l.labels).filter(k=>k<=month).sort().pop()]:l.initialLabel;
  const lineOperation=l=>(Object.keys(l.operations||{}).filter(k=>k<=month).sort().pop()||'')?l.operations[Object.keys(l.operations).filter(k=>k<=month).sort().pop()]:l.initialOperation;
  function renderPots(){const grid=$('#potsGrid');grid.replaceChildren();const pots=data.pots.filter(potVisible);if(!pots.length)grid.append(el('p','empty','Nog geen geldpotjies nie. Klik Nuwe potjie om te begin.'));
  const hiddenPotBox=$('#hiddenPots');hiddenPotBox.replaceChildren();const hiddenPots=data.pots.filter(p=>p.startMonth<=month&&(p.excludedMonths||[]).includes(month));if(hiddenPots.length){hiddenPotBox.append(el('strong','','Potjies hierdie maand weggelaat: '));for(const p of hiddenPots)hiddenPotBox.append(restoreRow(p.name,()=>{p.excludedMonths=p.excludedMonths.filter(m=>m!==month);save();render()}))}
  pots.forEach(p=>{
    let running=potBase(p);const lines=p.lines.filter(potLineVisible);for(const l of lines)running=round(running+(lineOperation(l)==='plus'?1:-1)*lineAmt(l));
    const card=el('article','potcard');const head=el('div','pothead');head.append(el('h3','',p.name));const c=el('span');const off=el('button','mini','◌');off.title='Slaan potjie net hierdie maand oor';off.onclick=()=>{p.excludedMonths=[...new Set([...(p.excludedMonths||[]),month])];save();render()};const del=el('button','mini','×');del.title='Verwyder potjie';del.onclick=()=>{if(confirm(`Verwyder ${p.name} en al sy inskrywings uit alle maande?`)){data.pots=data.pots.filter(x=>x.id!==p.id);save();render()}};c.append(off,del);head.append(c);card.append(head);
    const figures=el('div','potfig');const first=el('div');first.append(el('span','','Beginbedrag'));const v=el('input');v.type='number';v.min=0;v.step='.01';v.value=potBase(p);v.title='Beginbedrag van hierdie maand';v.onchange=()=>{if(!Number.isFinite(+v.value)||+v.value<0)return alert('Ongeldige bedrag');p.monthlyAmounts=p.monthlyAmounts||{};p.monthlyAmounts[month]=round(+v.value);save();render()};first.append(v);figures.append(first);const second=el('div');second.append(el('span','','Oorblywende bedrag'),el('strong','',money(running)));figures.append(second);card.append(figures);
    let subtotal=potBase(p);for(const l of lines){const op=lineOperation(l);subtotal=round(subtotal+(op==='plus'?1:-1)*lineAmt(l));const done=(l.completedMonths||[]).includes(month);const row=el('div','potentry'+(done?' completed':''));const ck=el('input','check');ck.type='checkbox';ck.checked=done;ck.title='Hierdie inskrywing het plaasgevind';ck.setAttribute('aria-label',`Merk ${lineLabel(l)} as gedoen`);ck.onchange=()=>{mark(l,month,ck.checked);save();render()};row.append(ck);const name=el('div','entryname',`${op==='plus'?'+':'−'} ${lineLabel(l)}`);if(done)name.append(el('small','','✓ Gedaan'));row.append(name);row.append(el('span','amount',`${op==='plus'?'+':'−'}${money(lineAmt(l))}`));const tools=el('span','tools');const edit=el('button','mini','✎');edit.title='Wysig';edit.onclick=()=>editEntity('line',l,p.id);const skip=el('button','mini','◌');skip.title='Slaan net hierdie maand oor';skip.onclick=()=>{l.excludedMonths=[...new Set([...(l.excludedMonths||[]),month])];save();render()};const del=el('button','mini','×');del.title='Verwyder inskrywing';del.onclick=()=>{if(confirm(`Verwyder ${lineLabel(l)} permanent?`)){p.lines=p.lines.filter(x=>x.id!==l.id);save();render()}};tools.append(edit,skip,del);row.append(tools);card.append(row)}
    const hiddenLines=p.lines.filter(l=>l.startMonth<=month&&(l.excludedMonths||[]).includes(month));
    if(hiddenLines.length){const hidden=el('div','potrestore');hidden.append(el('small','','Net hierdie maand weggelaat: '));for(const l of hiddenLines)hidden.append(restoreRow(lineLabel(l),()=>{l.excludedMonths=l.excludedMonths.filter(m=>m!==month);save();render()}));card.append(hidden)}
    const actions=el('div','potactions');for(const [op,caption] of [['minus','− Trek af'],['plus','+ Voeg by']]){const btn=el('button','',caption);btn.onclick=()=>editEntity('line',{initialOperation:op},p.id);actions.append(btn)}card.append(actions);grid.append(card)
  });}
  const editor=$('#editor');let editing=null;
  function editEntity(entity,obj={},potId){editing={entity,ref:obj,potId};const f=$('#editorForm');f.reset();f.elements.entity.value=entity;f.elements.id.value=obj.id||'';const isLine=entity==='line',isPot=entity==='pot';$('#editorTitle').textContent=isPot?(obj.id?'Wysig potjie':'Nuwe geldpotjie'):isLine?(obj.id?'Wysig inskrywing':'Nuwe inskrywing'):(obj.id?'Wysig begrotingsitem':'Nuwe begrotingsitem');$('#typeWrap').style.display=isPot?'none':'';$('#dueWrap').style.display=(isLine||isPot)?'none':'';$('#oneTimeWrap').style.display=(isLine||isPot||obj.kind==='income')?'none':'';f.elements.oneTime.checked=!!(obj.endMonth&&obj.endMonth===month);f.elements.name.value=isLine?(obj.id?lineLabel(obj):''):(obj.name||'');f.elements.kind.innerHTML=isLine?'<option value="minus">Trek af</option><option value="plus">Voeg by</option>':'<option value="expense">Uitgawe</option><option value="income">Inkomste</option>';
    f.elements.kind.value=isLine?obj.id?lineOperation(obj):obj.initialOperation||'minus':obj.kind||'expense';f.elements.amount.value=obj.id?(isLine?lineAmt(obj):isPot?potBase(obj):amountAt(obj,month)):isPot?'1000':'';f.elements.day.value=obj.dueDay||'';editor.showModal();}
  $('#cancelEdit').onclick=()=>editor.close();$('#editorForm').onsubmit=e=>{e.preventDefault();const f=e.target,name=f.elements.name.value.trim(),amt=round(+f.elements.amount.value),kind=f.elements.kind.value,day=f.elements.day.value?+f.elements.day.value:null;if(!name||!Number.isFinite(amt)||amt<0){alert('Vul ’n geldige naam en bedrag in.');return}const {entity,ref,potId}=editing;
    if(entity==='budget'){if(ref.id){ref.name=name;ref.dueDay=day;ref.amounts=ref.amounts||{};ref.amounts[month]=amt;if(kind==='expense'&&f.elements.oneTime.checked)ref.endMonth=month;else if(ref.endMonth===month)delete ref.endMonth;}else data.items.push({id:id(),kind,name,category:kind==='income'?'Inkomste':'Uitgawes',dueDay:day,startMonth:month,endMonth:kind==='expense'&&f.elements.oneTime.checked?month:null,baseAmount:amt,amounts:{[month]:amt},excludedMonths:[],completedMonths:[]});}
    else if(entity==='pot'){if(ref.id){ref.name=name;ref.monthlyAmounts=ref.monthlyAmounts||{};ref.monthlyAmounts[month]=amt}else data.pots.push({id:id(),name,startMonth:month,initialAmount:amt,monthlyAmounts:{[month]:amt},excludedMonths:[],lines:[]});}
    else if(entity==='line'){const pot=data.pots.find(x=>x.id===potId);if(!pot)return;if(ref.id){ref.labels=ref.labels||{};ref.labels[month]=name;ref.amounts=ref.amounts||{};ref.amounts[month]=amt;ref.operations=ref.operations||{};ref.operations[month]=kind;}else pot.lines.push({id:id(),startMonth:month,initialLabel:name,labels:{[month]:name},initialOperation:kind,operations:{[month]:kind},initialAmount:amt,amounts:{[month]:amt},excludedMonths:[],completedMonths:[]})}
    editor.close();save();render();};
  $('#newIncome').onclick=()=>editEntity('budget',{kind:'income'});$('#newExpense').onclick=()=>editEntity('budget',{kind:'expense'});$('#newPot').onclick=()=>editEntity('pot');
  $('#export').onclick=()=>{const payload={format:'my-maandbegroting-2',version:2,exportedAt:new Date().toISOString(),...data};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='My_Maandbegroting_2_rugsteun_'+month+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000)};
  $('#restore').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const obj=normalize(JSON.parse(await file.text()));if(!confirm('Herstel die rugsteun? Dit vervang die huidige data wat op hierdie toestel gestoor is.'))return;data=obj;cleanReviews();save();render();alert('Rugsteun herstel.')}catch(err){alert('Kan nie rugsteun lees nie: '+err.message)}finally{e.target.value=''}};
  // PDF parsing: text-based statements only. Coordinates determine debit/credit column, not keyword guesses.
  async function readPdf(file){
    if(!window.pdfjsLib)throw Error('Die PDF-leser kon nie laai nie. Maak hierdie app met ’n internetverbinding op ’n HTTPS-webwerf oop.');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
    if(pdf.numPages>100)throw Error('Die PDF bevat te veel bladsye.');
    const result=[];
    for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
      const page=await pdf.getPage(pageNo);const content=await page.getTextContent();
      const entries=content.items.filter(t=>t.str&&t.str.trim()).map(t=>({text:t.str.trim(),x:t.transform[4],y:t.transform[5]}));
      const lines=[];for(const item of entries){let row=lines.find(r=>Math.abs(r.y-item.y)<2.2);if(!row){row={y:item.y,parts:[]};lines.push(row)}row.parts.push(item)}
      lines.sort((a,b)=>b.y-a.y);for(const r of lines)r.parts.sort((a,b)=>a.x-b.x);
      const hdr=lines.find(r=>r.parts.some(p=>/debiete\s*\(r\)/i.test(p.text))&&r.parts.some(p=>/krediete\s*\(r\)/i.test(p.text)));
      let debitX=hdr?.parts.find(p=>/debiete\s*\(r\)/i.test(p.text))?.x??null;
      let creditX=hdr?.parts.find(p=>/krediete\s*\(r\)/i.test(p.text))?.x??null;
      let balanceX=hdr?.parts.find(p=>/saldo\s*\(r\)/i.test(p.text))?.x??null;
      if(debitX===null||creditX===null){
        const headers=lines.flatMap(r=>r.parts).filter(p=>/^(Debiete|Krediete|Saldo)/i.test(p.text));
        debitX??=headers.find(p=>/debiete/i.test(p.text))?.x??null;
        creditX??=headers.find(p=>/krediete/i.test(p.text))?.x??null;
        balanceX??=headers.find(p=>/saldo/i.test(p.text))?.x??null;
      }
      const moneyRE=/^-?\d{1,3}(?:[, ]\d{3})*(?:\.\d{2})$|^-?\d+\.\d{2}$/;
      for(const row of lines){
        const datePart=row.parts.find(p=>/\b\d{2}\/\d{2}\/\d{4}\b/.test(p.text));if(!datePart)continue;
        const match=datePart.text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);if(!match)continue;
        const date=`${match[3]}-${match[2]}-${match[1]}`;
        const cut=debitX!=null?debitX-15:(creditX!=null?creditX-60:Math.max(...row.parts.map(p=>p.x))*0.6);
        const text=row.parts.filter(p=>p.x>datePart.x&&p.x<cut).map(p=>p.text).join(' ').replace(/^\d{2}\/\d{2}\/\d{4}\s*/,'').trim();
        if(!text||/beginsaldo|saldo oorgedra|saldo oorgabring|bankkoste vir/i.test(text))continue;
        let amounts=row.parts.filter(p=>moneyRE.test(p.text.replace(/\s/g,''))&&p.x>datePart.x+15).map(p=>({v:parseFloat(p.text.replace(/[, ]/g,'')),x:p.x}));
        if(!amounts.length)continue;
        if(balanceX!=null)amounts=amounts.filter(p=>p.x<balanceX-3);
        else if(amounts.length>=2)amounts=amounts.slice(0,-1); // Last number is typically running balance.
        if(!amounts.length)continue;
        // Distinguish the columns from page headers; if unavailable, leave review marked uncertain.
        const choices=amounts.map(a=>({ ...a,kind: debitX!=null&&creditX!=null ? (Math.abs(a.x-debitX)<Math.abs(a.x-creditX)?'expense':'income'):'uncertain'}));
        let found=choices.find(c=>c.kind==='expense'||c.kind==='income');
        if(!found)found=choices[0];
        if(!found||found.v===0||found.v>1000000000)continue;
        result.push({date,name:text,amount:round(found.v),kind:found.kind,needsVerification:found.kind==='uncertain',sourcePage:pageNo});
      }
    }
    return result;
  }
  function suggestedCategory(t){const s=standardize(t.name);if(/martie spaar dpt|martie skulddelg/.test(s))return 'debt';if(/spaar\s*[-–]|salaris bus|eie rek|internal transfer|oorplasing/.test(s))return 'transfer';if(/omkeer|refund|terugbetaling|reversal/.test(s))return 'refund';return 'normal'}
  function matchItem(t){const label=standardize(t.name),items=itemOptions(t.kind);if(/martie spaar dpt|martie skulddelg/.test(label))return items.find(i=>/skuldberader/i.test(i.name))?.id||'';
    const token=label.split(' ').filter(s=>s.length>=4&&!/4314|xxxx|funds|debit|credit/.test(s));const matches=items.map(i=>{const itemToken=standardize(i.name).split(' ').filter(s=>s.length>=4);let score=0;for(const w of itemToken)if(token.includes(w))score++;return{...i,score}}).filter(x=>x.score>=1).sort((a,b)=>b.score-a.score);return matches[0]?.id||''}
  function identifyReversals(rows){for(const x of rows){if(x.kind!=='income')continue;const same=rows.find(y=>y.kind==='expense'&&Math.abs(y.amount-x.amount)<.01&&Math.abs(new Date(y.date)-new Date(x.date))<7*86400000);if(same){x.classification='refund';same.classification='refund'}}}
  $('#pdfInput').onchange=async e=>{const file=e.target.files[0];if(!file)return;const status=$('#pdfStatus');status.textContent=`Lees ${file.name} ...`;try{
    if(file.size>18*1024*1024)throw Error('Lêer groter as 18 MB.');if(file.type!=='application/pdf'&&!/\.pdf$/i.test(file.name))throw Error('Kies ’n PDF.');
    const parsed=await readPdf(file);if(!parsed.length)throw Error('Geen herkenbare teks-transaksies gevind nie. Hierdie kan ’n geskende of nie-Nedbank-PDF wees; geen inskrywings is bygevoeg nie.');
    const newRows=parsed.map(t=>({...t,id:id(),source:file.name,status:'review',classification:suggestedCategory(t),itemId:matchItem(t)}));identifyReversals(newRows);
    const existing=new Set(data.reviews.map(t=>[t.date,t.name,t.amount,t.kind].join('|')));let added=0;for(const t of newRows){const fp=[t.date,t.name,t.amount,t.kind].join('|');if(existing.has(fp))continue;existing.add(fp);data.reviews.push(t);added++}
    save();render();status.textContent=`${parsed.length} transaksies herken; ${added} nuwe voorstel(le). Gaan elke transaksie na voordat jy dit aanvaar.`;
  }catch(err){status.textContent=`Kon nie PDF ontleed nie: ${err.message}`}finally{e.target.value=''}};
  function renderReviews(){const body=$('#reviewsBody');body.replaceChildren();const rows=data.reviews.filter(t=>t.date.slice(0,7)===month).sort((a,b)=>a.date.localeCompare(b.date));$('#reviewCount').textContent=`(${rows.length})`;
    $('#reviewEmpty').classList.toggle('hidden',rows.length>0);
    for(const t of rows){const tr=el('tr');const desc=el('td');desc.append(el('strong','',t.date),el('small','',t.name));if(t.needsVerification)desc.append(el('small','debit','Kolom onseker: kontroleer die soort'));tr.append(desc);
      const amount=el('td',t.kind==='income'?'credit':'debit',money(t.amount));tr.append(amount);
      const kindTd=el('td');const choice=el('select');for(const [v,s] of [['expense','Uitgawe'],['income','Inkomste'],['transfer','Eie oorplasing'],['refund','Terugbetaling'],['ignore','Ignoreer']]){const o=el('option','',s);o.value=v;choice.append(o)}choice.value=t.classification==='transfer'?'transfer':t.classification==='refund'?'refund':t.classification==='ignore'?'ignore':t.kind==='uncertain'?'expense':t.kind;choice.onchange=()=>{t.kind=choice.value==='income'?'income':choice.value==='expense'?'expense':t.kind==='income'?'income':'expense';t.classification=['transfer','refund','ignore'].includes(choice.value)?choice.value:'normal';t.itemId='';save();render()};kindTd.append(choice);tr.append(kindTd);
      const link=el('td');const select=el('select');let opt=el('option','','Nie gekoppel nie');opt.value='';select.append(opt);for(const i of itemOptions(t.kind==='income'?'income':'expense')){opt=el('option','',i.name);opt.value=i.id;select.append(opt)}select.value=t.itemId||'';select.onchange=()=>{t.itemId=select.value;save()};link.append(select);tr.append(link);
      const actions=el('td');actions.append(el('span','review-status '+t.status,t.status==='accepted'?'✓ Aanvaar':t.status==='ignored'?'Uitgesluit':'Hersien'));
      const buttons=el('div','review-actions');const accept=el('button','',t.status==='accepted'?'Herroep':'Aanvaar');accept.onclick=()=>{t.status=t.status==='accepted'?'review':'accepted';save();render()};const ignored=el('button','subtle',t.status==='ignored'?'Herstel':'Slaan oor');ignored.onclick=()=>{t.status=t.status==='ignored'?'review':'ignored';save();render()};buttons.append(accept,ignored);if(t.status==='accepted'){const budget=el('button','subtle','→ Volgende maand');budget.title='Stel vir volgende maand se begroting voor';budget.onclick=()=>proposeNext(t);buttons.append(budget)}actions.append(buttons);tr.append(actions);body.append(tr);
    }
    const accepted=data.reviews.filter(t=>t.date.slice(0,7)===month&&t.status==='accepted'&&t.classification==='normal');const inc=accepted.filter(t=>t.kind==='income').reduce((s,t)=>s+t.amount,0),out=accepted.filter(t=>t.kind==='expense').reduce((s,t)=>s+t.amount,0);$('#actualIncome').textContent=money(inc);$('#actualExpenses').textContent=money(out);$('#actualNet').textContent=money(inc-out);
    const list=$('#actualList');list.replaceChildren();if(!accepted.length)list.append(el('p','empty','Geen bevestigde transaksies vir hierdie maand nie.'));
    accepted.forEach(t=>{const r=el('div','actualitem');const cell=el('div');cell.append(el('strong','',t.name),el('small','',`${t.date} · ${byId(t.itemId)?.name||'Geen begrotingskoppeling'}`));r.append(cell,el('strong',t.kind==='income'?'credit':'debit',money(t.amount)));list.append(r)});
  }
  function proposeNext(t){const m=nextMonth(t.date.slice(0,7),1),item=byId(t.itemId);if(!confirm(`Stel ${money(t.amount)} vir ${monthText(m)} voor?\n\n${item?`Dit sal die begrote bedrag vir '${item.name}' in daardie maand verander.`:`Dit sal 'n NUWE begrotingsitem '${t.name}' vanaf daardie maand skep.`}\n\nDit verander niks voordat jy OK kies nie.`))return;
    if(item){item.amounts=item.amounts||{};item.amounts[m]=t.amount;}else{data.items.push({id:id(),kind:t.kind,name:t.name,category:t.kind==='income'?'Inkomste':'Uitgawes',dueDay:Number(t.date.slice(-2)),startMonth:m,baseAmount:t.amount,amounts:{[m]:t.amount},excludedMonths:[],completedMonths:[]})}
    save();alert(`Voorstel vir ${monthText(m)} toegepas. Jy kan die bedrag enige tyd wysig.`);render();
  }
  $('#clearReviews').onclick=()=>{if(confirm(`Verwyder al die bankstaatvoorstelle? Jou begroting en potjies bly onveranderd.`)){data.reviews=[];save();render();$('#pdfStatus').textContent='Voorstelle verwyder.'}};
  function render(){top();renderBudget();renderSavings();renderPots();renderReviews()};render();
})();

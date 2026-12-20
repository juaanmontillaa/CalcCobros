(function () {
  'use strict';
  const C = window.CobrosCore;
  const STORAGE_KEY = 'calculadora_cobros_pagos_v1'; // Conserva los datos de la versión anterior.
  const THEME_KEY = 'calculadora_theme_v1';
  const $ = id => document.getElementById(id);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const setText = (id,value) => { $(id).textContent=value; };
  const now = new Date();
  let currentTab = 'Movements', currentFilter = 'all', calMode = 'all', statsMode = 'done';
  let calYear=now.getFullYear(),calMonth=now.getMonth(),statsYear=calYear,statsMonth=calMonth;
  let selectedDate=C.todayISO(), selectedType='income', editingId=null, lastFocus=null, openedSheet=null;
  let confirmAction=null, toastTimer=null, storageBlocked=false, migrated=false;
  let lastDay=C.todayISO();
  let state=loadState();
  const money=C.money;

  function warning(message) {
    setText('storageWarning',message);
    $('storageWarning').classList.remove('hidden');
  }
  function loadState() {
    try {
      const raw=localStorage.getItem(STORAGE_KEY);
      if (!raw) return C.emptyState();
      const parsed=JSON.parse(raw);
      const clean=C.normalizeState(parsed);
      migrated=parsed.version!==2;
      return clean;
    } catch (error) {
      storageBlocked=true;
      warning('No se han podido leer los datos guardados. Se muestran datos vacíos sin sobrescribir los anteriores. Puedes importar una copia válida.');
      return C.emptyState();
    }
  }
  function saveState() {
    if (storageBlocked) {
      warning('Guardado desactivado para proteger los datos anteriores. Exporta una copia de los cambios o importa una copia válida.');
      return false;
    }
    try {
      localStorage.setItem(STORAGE_KEY,JSON.stringify(state));
      $('storageWarning').classList.add('hidden');
      return true;
    } catch(error) {
      warning('No se han podido guardar los cambios en el dispositivo. Exporta una copia JSON antes de salir.');
      return false;
    }
  }
  function toast(message) {
    setText('toast',message);
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800);
  }
  function element(tag,className,text) {
    const el=document.createElement(tag);
    if (className) el.className=className;
    if (text!==undefined) el.textContent=text;
    return el;
  }
  function button(className,text,onClick,label) {
    const el=element('button',className,text);
    el.type='button';
    if (label) el.setAttribute('aria-label',label);
    el.addEventListener('click',onClick);
    return el;
  }
  function signed(id,value,plus=true) {
    const el=$(id);
    el.textContent=money(value,plus);
    el.classList.toggle('positive',value>=0);
    el.classList.toggle('negative',value<0);
  }
  function empty(target,message) { target.append(element('div','empty-state',message)); }
  function choose(buttons,chosen) {
    for(const b of buttons) {
      const active=b===chosen;
      b.classList.toggle('active',active);
      b.setAttribute('aria-pressed',String(active));
    }
  }

  function renderSummary() {
    const s=C.calculate(state);
    signed('finalBalance',s.estimated);
    signed('realBalance',s.actual);
    setText('totalIncome',money(s.all.income,true));
    setText('totalExpense',money(-s.all.expense));
    setText('pendingIncome',money(s.pending.income,true));
    setText('pendingExpense',money(-s.pending.expense));
    setText('weeklyExpense',money(s.weekly));
    setText('monthlyExpense',money(s.monthly));
    setText('currentMonthName',new Date().toLocaleDateString('es-ES',{month:'long'}));
  }
  function renderList() {
    const search=$('searchInput').value.trim().toLocaleLowerCase('es');
    const status=$('statusFilter').value;
    const items=state.items.filter(x=>{
      return (currentFilter==='all'||x.type===currentFilter) &&
        (status==='all'||(status==='inactive'?!x.active:x.active&&x.status===status)) &&
        (!search||(x.name+' '+x.category).toLocaleLowerCase('es').includes(search));
    }).sort((a,b)=>b.date.localeCompare(a.date));
    const list=$('itemsList'); list.replaceChildren();
    setText('visibleCountLabel',items.length+' '+(items.length===1?'elemento':'elementos'));
    if(!items.length) { empty(list,search||status!=='all'||currentFilter!=='all'?'No hay movimientos que coincidan.':'Aún no hay movimientos. Pulsa + para añadir uno.'); return; }
    for(const item of items) {
      const row=element('div','item-row'+(item.active?'':' inactive'));
      const check=button('check-btn '+(item.active?'checked '+item.type:''),item.active?'✓':'',()=>{
        item.active=!item.active;commit();
      },(item.active?'Excluir del cálculo: ':'Incluir en el cálculo: ')+item.name);
      check.setAttribute('aria-pressed',String(item.active));
      const body=button('item-body item-edit','',()=>openMovement(item),'Editar '+item.name);
      body.append(element('span','item-name',item.name));
      const meta=element('div','item-meta');
      meta.append(element('span','item-type-pill '+item.type,item.type==='income'?'Cobro':'Pago'),element('span','item-date',C.shortDate(item.date)));
      if(item.seriesId) meta.append(element('span','repeat-mark','↻'));
      body.append(meta,element('span','item-category',item.category));
      const right=element('div','item-right');
      right.append(button('row-amount '+(item.type==='income'?'green-text':'red-text'),money(C.cents(item.amount)*(item.type==='income'?1:-1),true),()=>openMovement(item),'Editar importe de '+item.name));
      const statusBtn=button('status-pill '+(item.status==='done'?'done':'pending'),item.status==='done'?'Realizado':'Pendiente',()=>toggleStatus(item),'Cambiar estado de '+item.name);
      statusBtn.setAttribute('aria-pressed',String(item.status==='done'));
      right.append(statusBtn);
      row.append(check,body,right);list.append(row);
    }
  }
  function toggleStatus(item) {
    if(item.status==='pending'&&item.date>C.todayISO()) {
      confirm('¿Marcar como realizado hoy?','La fecha prevista es futura. Se cambiará a hoy y pasará a realizado.',()=>{
        item.date=C.todayISO();item.status='done';commit();toast('Movimiento realizado');
      },'Sí, realizado hoy',false);
    } else {
      item.status=item.status==='done'?'pending':'done';
      commit();
      toast(item.status==='done'?'Movimiento realizado':'Movimiento pendiente');
    }
  }
  function monthMove(y,m,delta) {
    const d=new Date(y,m+delta,1);
    return [d.getFullYear(),d.getMonth()];
  }
  function renderCalendar() {
    setText('calMonthTitle',C.monthLabel(calYear,calMonth));
    const monthItems=C.monthlyItems(state.items,calYear,calMonth,calMode);
    const monthTotals=C.totals(monthItems);
    setText('calMonthExpense',money(-monthTotals.expense));
    setText('calMonthIncome',money(monthTotals.income,true));
    signed('calMonthNet',monthTotals.net);
    const dayMap=new Map();
    for(const item of monthItems) {
      if(!dayMap.has(item.date)) dayMap.set(item.date,[]);
      dayMap.get(item.date).push(item);
    }
    const first=(new Date(calYear,calMonth,1).getDay()+6)%7;
    const days=new Date(calYear,calMonth+1,0).getDate();
    const grid=$('calGrid');grid.replaceChildren();
    for(let i=0;i<first;i++)grid.append(element('div','cal-day empty'));
    for(let day=1;day<=days;day++) {
      const iso=C.toISO(calYear,calMonth,day);
      const totals=C.totals(dayMap.get(iso)||[]);
      const classes='cal-day'+(iso===C.todayISO()?' today':'')+(iso===selectedDate?' selected':'');
      const cell=button(classes,'',()=>{selectedDate=iso;renderCalendar();},C.shortDate(iso)+', cobros '+money(totals.income)+', pagos '+money(totals.expense));
      cell.setAttribute('aria-pressed',String(iso===selectedDate));
      cell.append(element('span','cal-day-num',day));
      const compact=(c,sign)=> {
        const value=c/100;
        return sign+(value>=1000?(value/1000).toLocaleString('es-ES',{maximumFractionDigits:1})+'k':value.toLocaleString('es-ES',{maximumFractionDigits:2}))+'€';
      };
      if(totals.expense) cell.append(element('span','cal-day-badge red-text',compact(totals.expense,'−')));
      if(totals.income) cell.append(element('span','cal-day-badge green-text',compact(totals.income,'+')));
      grid.append(cell);
    }
    setText('calSelectedDayLabel',C.shortDate(selectedDate));
    const daily=dayMap.get(selectedDate)||[], dayTotals=C.totals(daily);
    setText('dayExpenseTotal',money(-dayTotals.expense));
    setText('dayIncomeTotal',money(dayTotals.income,true));
    const dayList=$('calDayList');dayList.replaceChildren();
    if(!daily.length) empty(dayList,'Sin movimientos este día.');
    for(const x of daily) {
      const row=button('cal-movement-row day-edit','',()=>openMovement(x),'Editar '+x.name);
      const left=element('div','week-info');
      left.append(element('span','cal-movement-name',x.name),element('span','week-range',x.status==='done'?'Realizado':'Pendiente'));
      row.append(left,element('span','cal-movement-amt '+(x.type==='income'?'green-text':'red-text'),money(C.cents(x.amount)*(x.type==='income'?1:-1),true)));dayList.append(row);
    }
    const weekList=$('calWeeksList');weekList.replaceChildren();
    let start=1,w=1;
    while(start<=days) {
      const end=Math.min(days,start+6-(w===1?first:0));
      const total=C.totals(monthItems.filter(x=>Number(x.date.slice(-2))>=start&&Number(x.date.slice(-2))<=end));
      const row=element('div','week-row'), left=element('div','week-info'), right=element('div','week-amounts');
      left.append(element('span','week-title','Semana '+w),element('span','week-range',start+' – '+end+' '+new Date(calYear,calMonth,1).toLocaleString('es-ES',{month:'short'})));
      right.append(element('span','red-text',money(-total.expense)),element('span','green-text',money(total.income,true)));
      row.append(left,right);weekList.append(row);
      start=end+1;w++;
    }
  }
  function renderStats() {
    setText('statsMonthTitle',C.monthLabel(statsYear,statsMonth));
    const items=C.monthlyItems(state.items,statsYear,statsMonth,statsMode);
    const totals=C.totals(items);
    signed('statsNet',totals.net);
    setText('statsIncome',money(totals.income,true));setText('statsExpense',money(-totals.expense));
    const max=Math.max(totals.income,totals.expense,1);
    $('statsIncomeBar').style.width=100*totals.income/max+'%';
    $('statsExpenseBar').style.width=100*totals.expense/max+'%';
    const list=$('categoryList');list.replaceChildren();
    const groups=new Map();
    for(const x of items.filter(x=>x.type==='expense')) groups.set(x.category,(groups.get(x.category)||0)+C.cents(x.amount));
    const categories=[...groups].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
    if(!categories.length)empty(list,'No hay gastos para este periodo.');
    for(const [name,amount] of categories) {
      const row=element('div','category-row'), heading=element('div','compare-row'), track=element('div','bar-track');
      heading.append(element('span','',name),element('strong','',money(amount)));
      const bar=element('div','bar blue-bar');bar.style.width=100*amount/totals.expense+'%';track.append(bar);
      row.append(heading,track,element('span','category-percent',(100*amount/totals.expense).toLocaleString('es-ES',{maximumFractionDigits:1})+' %'));list.append(row);
    }
    const trend=$('trendList');trend.replaceChildren();
    const points=[];
    for(let delta=-5;delta<=0;delta++) {
      const [y,m]=monthMove(statsYear,statsMonth,delta);
      points.push({label:new Date(y,m,1).toLocaleString('es-ES',{month:'short',year:'2-digit'}),net:C.totals(C.monthlyItems(state.items,y,m,statsMode)).net});
    }
    const maxNet=Math.max(1,...points.map(x=>Math.abs(x.net)));
    for(const p of points) {
      const row=element('div','trend-row');row.append(element('span','trend-label',p.label));
      const track=element('div','trend-track'),bar=element('div','trend-bar '+(p.net<0?'negative-bar':'positive-bar'));
      bar.style.width=(50*Math.abs(p.net)/maxNet)+'%';track.append(bar);
      row.append(track,element('strong',p.net<0?'red-text':'green-text',money(p.net,true)));trend.append(row);
    }
  }
  function renderRecurrences() {
    const list=$('recurrenceList');list.replaceChildren();
    if(!state.rules.length)empty(list,'No hay movimientos recurrentes.');
    for(const rule of state.rules) {
      const row=element('div','week-row'), info=element('div','week-info');
      info.append(element('span','week-title',rule.name),element('span','week-range',C.REPEATS[rule.frequency]+' · '+money(C.cents(rule.amount))+' · Próxima generación: '+C.shortDate(C.recurrenceDate(rule,rule.nextIndex))));
      row.append(info,button('small-btn red-text','Detener',()=>confirm('¿Detener repetición?','No se generarán nuevas ocurrencias. Los movimientos ya creados se conservarán.',()=>{
        state.rules=state.rules.filter(x=>x.id!==rule.id);commit();toast('Repetición detenida');openSettings();
      },'Detener')));list.append(row);
    }
  }
  function commit() {
    C.generateRecurring(state);
    const ok=saveState();
    renderSummary();renderList();renderCalendar();renderStats();renderRecurrences();
    return ok;
  }
  function switchTab(tab,scroll=true) {
    currentTab=tab;
    for(const name of ['Movements','Calendar','Stats']) {
      $('view'+name).classList.toggle('hidden',name!==tab);
      $('tab'+name).classList.toggle('active',name===tab);
      if(name===tab)$('tab'+name).setAttribute('aria-current','page');else $('tab'+name).removeAttribute('aria-current');
    }
    if(tab==='Calendar')renderCalendar();
    if(tab==='Stats')renderStats();
    if(scroll)window.scrollTo(0,0);
  }

  function openDialog(id) {
    if(!openedSheet)lastFocus=document.activeElement;
    if(openedSheet&&openedSheet!==$(id)) {openedSheet.classList.remove('open');openedSheet.hidden=true;}
    openedSheet=$(id);openedSheet.hidden=false;
    // Flush layout before animation, including Safari.
    void openedSheet.offsetHeight;
    openedSheet.classList.add('open');$('sheetBackdrop').classList.add('open');
    document.body.classList.add('modal-open');
    const close=openedSheet.querySelector('[data-close]');
    if(close)close.focus({preventScroll:true});
  }
  function closeDialog() {
    if(openedSheet) {openedSheet.classList.remove('open');openedSheet.hidden=true;openedSheet=null;}
    $('sheetBackdrop').classList.remove('open');document.body.classList.remove('modal-open');
    if(lastFocus&&document.contains(lastFocus))lastFocus.focus({preventScroll:true});
    lastFocus=null;confirmAction=null;
  }
  function selectType(type) {
    selectedType=type;
    for(const b of $$('[data-type]')) {
      const active=b.dataset.type===type;
      b.classList.toggle('active',active);b.classList.toggle('income',active&&type==='income');b.classList.toggle('expense',active&&type==='expense');b.setAttribute('aria-pressed',String(active));
    }
  }
  function openMovement(item=null) {
    editingId=item?item.id:null;
    setText('sheetTitle',item?'Editar movimiento':'Nuevo movimiento');
    setText('saveMovementBtn',item?'Guardar cambios':'Añadir movimiento');
    $('newConcept').value=item?item.name:'';
    $('newAmount').value=item?item.amount:'';
    $('newDate').value=item?item.date:currentTab==='Calendar'?selectedDate:C.todayISO();
    $('newCategory').value=item?item.category:C.CATEGORIES[0];
    $('newStatus').value=item?item.status:'pending';
    $('newRepeat').value='none';
    $('recurrenceField').classList.toggle('hidden',!!item);
    $('recurrenceNote').classList.add('hidden');$('deleteMovementBtn').classList.toggle('hidden',!item);$('formError').classList.add('hidden');
    selectType(item?item.type:'income');openDialog('sheet');
  }
  function openSettings() {renderRecurrences();openDialog('settingsSheet');}
  function confirm(title,message,action,label='Confirmar',danger=true) {
    setText('confirmTitle',title);setText('confirmMessage',message);setText('confirmBtn',label);
    $('confirmBtn').classList.toggle('danger-btn',danger);confirmAction=action;openDialog('confirmSheet');
  }
  function formError(message) {setText('formError',message);$('formError').classList.remove('hidden');}
  $('movementForm').addEventListener('submit',e=>{
    e.preventDefault();
    const name=$('newConcept').value.trim(),amount=Number($('newAmount').value),date=$('newDate').value,status=$('newStatus').value,category=$('newCategory').value,frequency=$('newRepeat').value;
    if(!name||!C.validAmount(amount)||amount<0.01||!C.parseDate(date)) {formError('Introduce un concepto, una fecha válida y un importe mayor que cero.');return;}
    if(status==='done'&&date>C.todayISO()) {formError('Una fecha futura debe estar pendiente. Cambia la fecha para marcarla como realizada.');return;}
    const fields={name,type:selectedType,amount:C.euro(C.cents(amount)),date,status,category:C.CATEGORIES.includes(category)?category:C.CATEGORIES[0]};
    if(editingId) {
      const item=state.items.find(x=>x.id===editingId);
      if(item)Object.assign(item,fields);
    } else {
      const ruleId=frequency!=='none'?C.uid():null;
      state.items.unshift({id:ruleId?ruleId+':0':C.uid(),...fields,active:true,seriesId:ruleId});
      if(ruleId)state.rules.push({id:ruleId,name,type:selectedType,amount:fields.amount,category:fields.category,startDate:date,frequency,nextIndex:1});
    }
    if(currentTab==='Calendar') {
      const d=C.parseDate(date);calYear=d.getFullYear();calMonth=d.getMonth();selectedDate=date;
    }
    closeDialog();const ok=commit();toast(ok?(editingId?'Cambios guardados':'Movimiento añadido'):'Cambios en memoria; exporta una copia.');
  });
  $('deleteMovementBtn').addEventListener('click',()=>{
    const item=state.items.find(x=>x.id===editingId);if(!item)return;
    confirm('¿Eliminar movimiento?','Se eliminará '+item.name+'. Si pertenece a una repetición, las siguientes ocurrencias seguirán generándose.',()=>{
      state.items=state.items.filter(x=>x.id!==item.id);commit();toast('Movimiento eliminado');
    },'Eliminar');
  });
  $('confirmBtn').addEventListener('click',()=>{const action=confirmAction;closeDialog();if(action)action();});
  $('resetBtn').addEventListener('click',()=>confirm('¿Reiniciar todos los datos?','Se borrarán todos los movimientos, las repeticiones y el saldo inicial. Exporta una copia antes si quieres recuperarlos.',()=>{
    state=C.emptyState();storageBlocked=false;$('initialBalanceInput').value=0;commit();toast('Datos reiniciados');
  },'Borrar todo'));

  $('exportBtn').addEventListener('click',()=>{
    const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=element('a','');
    link.href=url;link.download='cobros-y-pagos-'+C.todayISO()+'.json';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);toast('Copia preparada');
  });
  $('importBtn').addEventListener('click',()=>$('importFile').click());
  $('importFile').addEventListener('change',async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try {
      if(file.size>20*1024*1024)throw new Error('La copia es demasiado grande.');
      const text=await file.text();const next=C.normalizeState(JSON.parse(text));
      confirm('¿Restaurar copia?','Se sustituirán todos los datos actuales por los de la copia ('+next.items.length+' movimientos). Exporta antes los actuales si quieres conservarlos.',()=>{
        state=next;storageBlocked=false;$('initialBalanceInput').value=state.initialBalance;const ok=commit();toast(ok?'Copia restaurada':'Copia cargada en memoria; exporta una copia.');
      },'Restaurar copia',false);
    } catch(error) {toast('No se pudo importar: copia no válida.');}
  });

  // Navegación, formularios y persistencia.
  for(const category of C.CATEGORIES) {
    const option=element('option','',category);option.value=category;$('newCategory').append(option);
  }
  $('openSheetBtn').addEventListener('click',()=>openMovement());
  $('settingsBtn').addEventListener('click',openSettings);
  $('sheetBackdrop').addEventListener('click',closeDialog);
  $$('[data-close]').forEach(x=>x.addEventListener('click',closeDialog));
  document.addEventListener('keydown',e=>{
    if(!openedSheet)return;
    if(e.key==='Escape'){e.preventDefault();closeDialog();return;}
    if(e.key==='Tab') {
      const focusable=[...openedSheet.querySelectorAll('button,input,select,summary,[tabindex="0"]')].filter(el=>!el.disabled&&!el.hidden&&el.getClientRects().length);
      if(!focusable.length)return;
      const first=focusable[0],last=focusable[focusable.length-1];
      if(e.shiftKey&&(document.activeElement===first||!openedSheet.contains(document.activeElement))) {e.preventDefault();last.focus();}
      else if(!e.shiftKey&&(document.activeElement===last||!openedSheet.contains(document.activeElement))) {e.preventDefault();first.focus();}
    }
  });
  $$('[data-type]').forEach(x=>x.addEventListener('click',()=>selectType(x.dataset.type)));
  $('newRepeat').addEventListener('change',()=>$('recurrenceNote').classList.toggle('hidden',$('newRepeat').value==='none'));
  $$('[data-tab]').forEach(x=>x.addEventListener('click',()=>switchTab(x.dataset.tab)));
  $$('[data-filter]').forEach(x=>x.addEventListener('click',()=>{choose($$('[data-filter]'),x);currentFilter=x.dataset.filter;renderList();}));
  $$('[data-cal-mode]').forEach(x=>x.addEventListener('click',()=>{choose($$('[data-cal-mode]'),x);calMode=x.dataset.calMode;renderCalendar();}));
  $$('[data-stats-mode]').forEach(x=>x.addEventListener('click',()=>{choose($$('[data-stats-mode]'),x);statsMode=x.dataset.statsMode;renderStats();}));
  $('searchInput').addEventListener('input',renderList);$('statusFilter').addEventListener('change',renderList);
  $('calPrevBtn').addEventListener('click',()=>moveCalendar(-1));$('calNextBtn').addEventListener('click',()=>moveCalendar(1));
  function moveCalendar(delta) {[calYear,calMonth]=monthMove(calYear,calMonth,delta);selectedDate=C.toISO(calYear,calMonth,1);renderCalendar();}
  $('calTodayBtn').addEventListener('click',()=>{const d=new Date();calYear=d.getFullYear();calMonth=d.getMonth();selectedDate=C.todayISO();renderCalendar();});
  $('statsPrev').addEventListener('click',()=>{[statsYear,statsMonth]=monthMove(statsYear,statsMonth,-1);renderStats();});
  $('statsNext').addEventListener('click',()=>{[statsYear,statsMonth]=monthMove(statsYear,statsMonth,1);renderStats();});
  $('initialBalanceInput').value=state.initialBalance;
  $('initialBalanceInput').addEventListener('input',()=>{
    const val=Number($('initialBalanceInput').value);
    if(!C.validAmount(val,true))return;
    state.initialBalance=C.euro(C.cents(val));saveState();renderSummary();
  });
  $('initialBalanceInput').addEventListener('change',()=>{
    const val=Number($('initialBalanceInput').value);
    if(!C.validAmount(val,true))toast('Importe no válido');
    $('initialBalanceInput').value=state.initialBalance;renderSummary();
  });
  function theme(value) {
    document.documentElement.dataset.theme=value;
    $('themeToggle').setAttribute('aria-label',value==='dark'?'Activar modo claro':'Activar modo oscuro');
  }
  let savedTheme=null;try{savedTheme=localStorage.getItem(THEME_KEY);}catch(error){}
  theme(savedTheme==='dark'||savedTheme==='light'?savedTheme:window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  $('themeToggle').addEventListener('click',()=>{
    const next=document.documentElement.dataset.theme==='dark'?'light':'dark';theme(next);
    try{localStorage.setItem(THEME_KEY,next);}catch(error){}
  });
  const generated=C.generateRecurring(state);
  if(migrated||generated)saveState();
  renderSummary();renderList();renderCalendar();renderStats();renderRecurrences();switchTab('Movements',false);
  if(migrated)toast('Datos anteriores conservados como pendientes.');
  function refreshDate() {
    if(document.visibilityState==='hidden')return;
    if(C.todayISO()!==lastDay) {
      lastDay=C.todayISO();commit();
    }
  }
  document.addEventListener('visibilitychange',refreshDate);window.addEventListener('focus',refreshDate);
  setInterval(refreshDate,60000);
  // Ajusta la hoja al área visible cuando aparece el teclado de Safari.
  if(window.visualViewport) {
    const viewport=window.visualViewport;
    const resizeSheet=()=>{
      if(Math.abs(viewport.scale-1)>.05)return;
      const offset=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop);
      document.documentElement.style.setProperty('--keyboard-offset',offset+'px');
      document.documentElement.style.setProperty('--sheet-viewport',viewport.height+'px');
    };
    viewport.addEventListener('resize',resizeSheet);viewport.addEventListener('scroll',resizeSheet);resizeSheet();
  }
  if('serviceWorker' in navigator&&location.protocol!=='file:') {
    window.addEventListener('load',()=>{
      navigator.serviceWorker.register('./sw.js').then(reg=>{
        reg.update().catch(()=>{});
        return navigator.serviceWorker.ready;
      }).then(()=>setText('offlineStatus','✓ Uso sin conexión preparado'))
        .catch(error=>{setText('offlineStatus','No se ha podido preparar el modo sin conexión.');console.warn('Service Worker:',error);});
    });
  } else setText('offlineStatus','El modo sin conexión requiere abrir la aplicación por HTTPS.');
})();

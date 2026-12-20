/* Funciones puras: fechas locales, importes exactos en céntimos y recurrencias. */
(function (root) {
  'use strict';
  const CATEGORIES = ['Sin categoría','Alimentación','Transporte','Ocio','Compras','Hogar','Salud','Estudios','Suscripciones','Regalos','Trabajo','Otros'];
  const REPEATS = { weekly: 'Semanal', monthly: 'Mensual', yearly: 'Anual' };
  const MAX_AMOUNT = 999999999;
  const toISO = (y, m, d) => String(y).padStart(4,'0') + '-' + String(m + 1).padStart(2,'0') + '-' + String(d).padStart(2,'0');
  function todayISO(now = new Date()) { return toISO(now.getFullYear(), now.getMonth(), now.getDate()); }
  function parseDate(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y,m,d] = iso.split('-').map(Number);
    if (y < 1000 || y > 9998) return null;
    const date = new Date(y,m-1,d,12);
    return todayISO(date) === iso ? date : null;
  }
  const shortDate = iso => { const d = parseDate(iso); return d ? d.toLocaleDateString('es-ES',{day:'numeric', month:'short',year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'}) : ''; };
  function offsetDays(iso,days) { const d = parseDate(iso); d.setDate(d.getDate()+days); return todayISO(d); }
  const monthLabel = (y,m) => new Date(y,m,1).toLocaleDateString('es-ES',{month:'long',year:'numeric'});
  const monthKey = (y,m) => toISO(y,m,1).slice(0,7);
  const cents = value => Math.round(Number(value)*100);
  const euro = value => value/100;
  const money = (value, plus = false) => (value < 0 ? '−' : plus && value > 0 ? '+' : '') + (Math.abs(value)/100).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2}) + ' €';
  function validAmount(value, allowNegative = false) {
    return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= MAX_AMOUNT && (allowNegative || value >= 0);
  }
  function emptyState() { return { version:2, initialBalance:0, items:[], rules:[] }; }
  function uid() { return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); }
  function normalizeState(raw, today = todayISO()) {
    if (!raw || typeof raw !== 'object' || !validAmount(raw.initialBalance,true) || !Array.isArray(raw.items) || raw.items.length > 20000 || (raw.version != null && ![1,2].includes(raw.version))) throw new Error('Formato de copia no válido.');
    const ids = new Set();
    function normalizeCommon(x) {
      if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id || x.id.length > 256 || typeof x.name !== 'string' || !x.name.trim() || x.name.length > 500 || !['income','expense'].includes(x.type) || !validAmount(x.amount)) throw new Error('Hay un movimiento o regla no válido.');
      return {id:x.id,name:x.name.trim(),type:x.type,amount:euro(cents(x.amount)),category:CATEGORIES.includes(x.category)?x.category:CATEGORIES[0]};
    }
    const items = raw.items.map(x => {
      const common = normalizeCommon(x);
      if (ids.has(common.id)) throw new Error('Hay identificadores duplicados.');
      ids.add(common.id);
      const date = x.date || today;
      if (!parseDate(date)) throw new Error('Hay una fecha no válida.');
      if (x.status != null && !['pending','done'].includes(x.status)) throw new Error('Hay un estado no válido.');
      return {...common,date,active:x.active !== false,status:x.status === 'done' && date <= today ? 'done' : 'pending',seriesId:typeof x.seriesId === 'string' ? x.seriesId : null};
    });
    const rules = [];
    if (raw.rules != null && (!Array.isArray(raw.rules) || raw.rules.length > 500)) throw new Error('Reglas recurrentes no válidas.');
    for (const x of raw.rules || []) {
      const common = normalizeCommon(x);
      if (ids.has(common.id) || !parseDate(x.startDate) || !Object.prototype.hasOwnProperty.call(REPEATS,x.frequency) || !Number.isInteger(x.nextIndex) || x.nextIndex < 1 || x.nextIndex > 10000) throw new Error('Hay una regla recurrente no válida.');
      ids.add(common.id);
      rules.push({...common,startDate:x.startDate,frequency:x.frequency,nextIndex:x.nextIndex});
    }
    return {version:2,initialBalance:euro(cents(raw.initialBalance)),items,rules};
  }
  function recurrenceDate(rule, index) {
    const start = parseDate(rule.startDate);
    if (rule.frequency === 'weekly') return offsetDays(rule.startDate,index*7);
    const m = start.getMonth() + (rule.frequency === 'monthly' ? index : index*12);
    const first = new Date(start.getFullYear(),m,1,12);
    const last = new Date(first.getFullYear(),first.getMonth()+1,0,12).getDate();
    return toISO(first.getFullYear(),first.getMonth(),Math.min(start.getDate(),last));
  }
  // Cada regla conserva su siguiente índice, incluso si se elimina una ocurrencia.
  // Genera las fechas vencidas y, como máximo, una fecha futura por regla.
  function generateRecurring(state, today = todayISO()) {
    let count = 0;
    for (const rule of state.rules) {
      let last = recurrenceDate(rule,rule.nextIndex-1);
      while (last <= today && rule.nextIndex <= 10000 && state.items.length < 20000) {
        const date = recurrenceDate(rule,rule.nextIndex);
        if (!parseDate(date)) break;
        const id = rule.id + ':' + rule.nextIndex;
        if (!state.items.some(x=>x.id===id)) {
          state.items.push({id,name:rule.name,type:rule.type,amount:rule.amount,category:rule.category,date,active:true,status:'pending',seriesId:rule.id});
          count++;
        }
        rule.nextIndex++;
        last = date;
      }
    }
    return count;
  }
  function totals(items) {
    let income=0,expense=0;
    for (const x of items) {
      if (!x.active) continue;
      if (x.type === 'income') income += cents(x.amount);
      else expense += cents(x.amount);
    }
    return {income,expense,net:income-expense};
  }
  function calculate(state,today=todayISO()) {
    const active = state.items.filter(x=>x.active);
    const realized = active.filter(x=>x.status==='done' && x.date<=today);
    const pending = active.filter(x=>x.status!=='done' || x.date>today);
    const startWeek=offsetDays(today,-6);
    return {
      all:totals(active),real:totals(realized),pending:totals(pending),
      estimated:cents(state.initialBalance)+totals(active).net,
      actual:cents(state.initialBalance)+totals(realized).net,
      weekly:totals(realized.filter(x=>x.date>=startWeek)).expense,
      monthly:totals(realized.filter(x=>x.date.slice(0,7)===today.slice(0,7))).expense
    };
  }
  function monthlyItems(items,y,m,mode,today=todayISO()) {
    return items.filter(x=>x.active && x.date.slice(0,7)===monthKey(y,m) && (mode==='all'||(x.status==='done'&&x.date<=today)));
  }
  const api = {CATEGORIES,REPEATS,MAX_AMOUNT,todayISO,toISO,parseDate,shortDate,offsetDays,monthLabel,monthKey,cents,euro,money,validAmount,emptyState,uid,normalizeState,recurrenceDate,generateRecurring,totals,calculate,monthlyItems};
  if (typeof module !== 'undefined' && module.exports) module.exports=api;
  else root.CobrosCore=api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

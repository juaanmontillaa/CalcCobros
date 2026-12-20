(function () {
  const STORAGE_KEY = 'calculadora_cobros_pagos_v1';
  const THEME_KEY = 'calculadora_theme_v1';

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const DEFAULT_INITIAL_BALANCE = 13;
  const DEFAULT_ITEMS = [
    { id: '1', name: 'Blabla Jairo', type: 'income', amount: 12, active: true, date: getTodayISO() },
    { id: '2', name: 'Decimo', type: 'expense', amount: 20, active: true, date: getTodayISO() },
    { id: '3', name: 'Jaleo', type: 'income', amount: 40, active: true, date: getTodayISO() },
    { id: '4', name: 'abuela', type: 'income', amount: 50, active: true, date: getTodayISO() },
    { id: '5', name: 'cena palomar', type: 'expense', amount: 20, active: true, date: getTodayISO() },
    { id: '6', name: 'nochebuena', type: 'expense', amount: 20, active: true, date: getTodayISO() },
    { id: '7', name: 'nochevieja', type: 'expense', amount: 20, active: true, date: getTodayISO() },
    { id: '8', name: 'reyes', type: 'income', amount: 70, active: true, date: getTodayISO() },
    { id: '9', name: 'costal', type: 'expense', amount: 52, active: true, date: getTodayISO() },
    { id: '10', name: 'pokemon', type: 'expense', amount: 60, active: true, date: getTodayISO() }
  ];

  let state = loadState();
  let currentFilter = 'all';
  let selectedNewType = 'income';
  let toastTimer = null;

  const MIN_CAL_YEAR = 2026;
  const MIN_CAL_MONTH = 11; // Diciembre (0-indexado)
  let calYear = 2026;
  let calMonth = 11;
  let selectedDateISO = getTodayISO();

  const viewMovements = document.getElementById('viewMovements');
  const viewCalendar = document.getElementById('viewCalendar');
  const tabMovements = document.getElementById('tabMovements');
  const tabCalendar = document.getElementById('tabCalendar');

  const calPrevBtn = document.getElementById('calPrevBtn');
  const calNextBtn = document.getElementById('calNextBtn');
  const calMonthTitle = document.getElementById('calMonthTitle');
  const calMonthExpense = document.getElementById('calMonthExpense');
  const calMonthIncome = document.getElementById('calMonthIncome');
  const calMonthNet = document.getElementById('calMonthNet');
  const calGrid = document.getElementById('calGrid');
  const calSelectedDayLabel = document.getElementById('calSelectedDayLabel');
  const dayExpenseTotal = document.getElementById('dayExpenseTotal');
  const dayIncomeTotal = document.getElementById('dayIncomeTotal');
  const calDayList = document.getElementById('calDayList');
  const calWeeksList = document.getElementById('calWeeksList');

  const initialBalanceInput = document.getElementById('initialBalanceInput');
  const totalIncomeEl = document.getElementById('totalIncome');
  const totalExpenseEl = document.getElementById('totalExpense');
  const finalBalanceEl = document.getElementById('finalBalance');
  const weeklyExpenseEl = document.getElementById('weeklyExpense');
  const monthlyExpenseEl = document.getElementById('monthlyExpense');
  const currentMonthNameEl = document.getElementById('currentMonthName');
  const itemsListEl = document.getElementById('itemsList');
  const visibleCountLabel = document.getElementById('visibleCountLabel');
  const resetBtn = document.getElementById('resetBtn');
  const themeToggleBtn = document.getElementById('themeToggle');
  const segBtns = document.querySelectorAll('.seg-btn');
  const toastEl = document.getElementById('toast');

  const openSheetBtn = document.getElementById('openSheetBtn');
  const sheetBackdrop = document.getElementById('sheetBackdrop');
  const sheet = document.getElementById('sheet');
  const resetSheet = document.getElementById('resetSheet');
  const confirmResetBtn = document.getElementById('confirmResetBtn');
  const cancelResetBtn = document.getElementById('cancelResetBtn');

  const addForm = document.getElementById('addForm');
  const newConceptInput = document.getElementById('newConcept');
  const newAmountInput = document.getElementById('newAmount');
  const newDateInput = document.getElementById('newDate');
  const typeChoices = document.querySelectorAll('.type-choice');

  function formatCurrency(value, showPlus = false) {
    const formatted = Math.abs(value).toLocaleString('es-ES', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    if (value < 0) return `-${formatted} €`;
    if (value > 0 && showPlus) return `+${formatted} €`;
    return `${formatted} €`;
  }

  function formatShortDate(iso) {
    if (!iso) return '';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.initialBalance === 'number' && Array.isArray(parsed.items)) {
          const today = getTodayISO();
          parsed.items = parsed.items.map((item) => ({
            ...item,
            date: item.date || today
          }));
          return parsed;
        }
      }
    } catch (err) {}
    return {
      initialBalance: DEFAULT_INITIAL_BALANCE,
      items: DEFAULT_ITEMS.map((item) => ({ ...item }))
    };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {}
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  }

  themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
  });

  function openAddSheet() {
    newDateInput.value = !viewCalendar.classList.contains('hidden') ? selectedDateISO : getTodayISO();
    sheetBackdrop.classList.add('open');
    sheet.classList.add('open');
    setTimeout(() => newConceptInput.focus(), 250);
  }

  function openResetSheet() {
    sheetBackdrop.classList.add('open');
    resetSheet.classList.add('open');
  }

  function closeAllSheets() {
    sheetBackdrop.classList.remove('open');
    sheet.classList.remove('open');
    resetSheet.classList.remove('open');
    newConceptInput.blur();
    newAmountInput.blur();
  }

  openSheetBtn.addEventListener('click', openAddSheet);
  resetBtn.addEventListener('click', openResetSheet);
  cancelResetBtn.addEventListener('click', closeAllSheets);
  sheetBackdrop.addEventListener('click', closeAllSheets);

  confirmResetBtn.addEventListener('click', () => {
    state = {
      initialBalance: 0,
      items: []
    };
    initialBalanceInput.value = 0;
    saveState();
    updateSummary();
    renderList();
    renderCalendar();
    closeAllSheets();
    showToast('Todo borrado (Saldo inicial: 0 €)');
  });

  typeChoices.forEach((btn) => {
    btn.addEventListener('click', () => {
      typeChoices.forEach((b) => b.classList.remove('active', 'income', 'expense'));
      selectedNewType = btn.dataset.type;
      btn.classList.add('active', selectedNewType);
    });
  });

  function updateSummary() {
    let totalIncome = 0;
    let totalExpense = 0;
    let weeklyExpense = 0;
    let monthlyExpense = 0;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(todayStart);
    sevenDaysAgo.setDate(todayStart.getDate() - 6);

    const monthLabel = now.toLocaleDateString('es-ES', { month: 'long' });
    currentMonthNameEl.textContent = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);

    state.items.forEach((item) => {
      if (!item.active) return;
      const amt = Number(item.amount) || 0;
      if (item.type === 'income') {
        totalIncome += amt;
      } else {
        totalExpense += amt;
        if (item.date) {
          const [y, m, d] = item.date.split('-').map(Number);
          const itemDate = new Date(y, m - 1, d);
          if (itemDate >= sevenDaysAgo && itemDate <= todayStart) {
            weeklyExpense += amt;
          }
          if (y === now.getFullYear() && m - 1 === now.getMonth()) {
            monthlyExpense += amt;
          }
        }
      }
    });

    const finalBalance = (Number(state.initialBalance) || 0) + totalIncome - totalExpense;

    totalIncomeEl.textContent = formatCurrency(totalIncome, true);
    totalExpenseEl.textContent = totalExpense === 0 ? '0,00 €' : formatCurrency(-totalExpense);
    weeklyExpenseEl.textContent = formatCurrency(weeklyExpense);
    monthlyExpenseEl.textContent = formatCurrency(monthlyExpense);
    finalBalanceEl.textContent = formatCurrency(finalBalance, true);
    finalBalanceEl.className = `hero-balance ${finalBalance >= 0 ? 'positive' : 'negative'}`;

    if (!viewCalendar.classList.contains('hidden')) {
      renderCalendar();
    }
  }

  function switchTab(tab) {
    if (tab === 'calendar') {
      viewMovements.classList.add('hidden');
      viewCalendar.classList.remove('hidden');
      tabMovements.classList.remove('active');
      tabCalendar.classList.add('active');
      renderCalendar();
    } else {
      viewCalendar.classList.add('hidden');
      viewMovements.classList.remove('hidden');
      tabCalendar.classList.remove('active');
      tabMovements.classList.add('active');
    }
  }

  tabMovements.addEventListener('click', () => switchTab('movements'));
  tabCalendar.addEventListener('click', () => switchTab('calendar'));

  function toISO(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function formatCompactNeg(val) {
    const rounded = Math.round(val * 100) / 100;
    const num = Number.isInteger(rounded) ? rounded : rounded.toFixed(1);
    return `-${num}€`;
  }

  function renderCalendar() {
    const monthDate = new Date(calYear, calMonth, 1);
    const label = monthDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    calMonthTitle.textContent = label.charAt(0).toUpperCase() + label.slice(1);

    calPrevBtn.disabled = calYear === MIN_CAL_YEAR && calMonth === MIN_CAL_MONTH;

    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const firstDayIdx = (monthDate.getDay() + 6) % 7;
    const todayISO = getTodayISO();

    const dayMap = {};
    let monthIncome = 0;
    let monthExpense = 0;

    state.items.forEach((item) => {
      if (!item.active || !item.date) return;
      const [y, m, d] = item.date.split('-').map(Number);
      if (y === calYear && m - 1 === calMonth) {
        const amt = Number(item.amount) || 0;
        if (!dayMap[item.date]) dayMap[item.date] = { income: 0, expense: 0, items: [] };
        dayMap[item.date].items.push(item);
        if (item.type === 'income') {
          dayMap[item.date].income += amt;
          monthIncome += amt;
        } else {
          dayMap[item.date].expense += amt;
          monthExpense += amt;
        }
      }
    });

    const monthNet = monthIncome - monthExpense;
    calMonthExpense.textContent = monthExpense === 0 ? '0,00 €' : formatCurrency(-monthExpense);
    calMonthIncome.textContent = formatCurrency(monthIncome, true);
    calMonthNet.textContent = formatCurrency(monthNet, true);
    calMonthNet.style.color = monthNet > 0 ? 'var(--green)' : monthNet < 0 ? 'var(--red)' : 'var(--text)';

    calGrid.innerHTML = '';
    for (let i = 0; i < firstDayIdx; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-day empty';
      calGrid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = toISO(calYear, calMonth, day);
      const info = dayMap[iso];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-day';
      if (iso === todayISO) btn.classList.add('today');
      if (iso === selectedDateISO) btn.classList.add('selected');

      const num = document.createElement('span');
      num.className = 'cal-day-num';
      num.textContent = day;
      btn.appendChild(num);

      if (info) {
        if (info.expense > 0) {
          const badge = document.createElement('span');
          badge.className = 'cal-day-badge';
          badge.textContent = formatCompactNeg(info.expense);
          btn.appendChild(badge);
        } else if (info.income > 0) {
          const dot = document.createElement('span');
          dot.className = 'cal-day-dot';
          btn.appendChild(dot);
        }
      }

      btn.addEventListener('click', () => {
        selectedDateISO = iso;
        renderCalendar();
      });

      calGrid.appendChild(btn);
    }

    renderDayDetail(selectedDateISO, dayMap);

    calWeeksList.innerHTML = '';
    const shortMonth = monthDate.toLocaleDateString('es-ES', { month: 'short' });
    let currentStart = 1;
    let weekNum = 1;

    while (currentStart <= daysInMonth) {
      const offset = weekNum === 1 ? firstDayIdx : 0;
      const daysInThisWeek = 7 - offset;
      const currentEnd = Math.min(daysInMonth, currentStart + daysInThisWeek - 1);

      let wIncome = 0;
      let wExpense = 0;
      for (let d = currentStart; d <= currentEnd; d++) {
        const info = dayMap[toISO(calYear, calMonth, d)];
        if (info) {
          wIncome += info.income;
          wExpense += info.expense;
        }
      }

      const row = document.createElement('div');
      row.className = 'week-row';
      row.innerHTML = `
        <div class="week-info">
          <span class="week-title">Semana ${weekNum}</span>
          <span class="week-range">${currentStart} – ${currentEnd} ${shortMonth}</span>
        </div>
        <div class="week-amounts">
          <span style="color:var(--red)">${wExpense === 0 ? '0,00 €' : formatCurrency(-wExpense)}</span>
          <span style="color:var(--green)">${formatCurrency(wIncome, true)}</span>
        </div>
      `;
      calWeeksList.appendChild(row);

      currentStart = currentEnd + 1;
      weekNum++;
    }
  }

  function renderDayDetail(iso, dayMap) {
    calSelectedDayLabel.textContent = formatShortDate(iso);
    const info = dayMap[iso] || { income: 0, expense: 0, items: [] };
    dayExpenseTotal.textContent = info.expense === 0 ? '0,00 €' : formatCurrency(-info.expense);
    dayIncomeTotal.textContent = formatCurrency(info.income, true);

    calDayList.innerHTML = '';
    if (info.items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Sin movimientos registrados este día.';
      calDayList.appendChild(empty);
      return;
    }

    info.items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'cal-movement-row';
      const isInc = item.type === 'income';
      const amtText = isInc ? formatCurrency(item.amount, true) : formatCurrency(-item.amount);
      row.innerHTML = `
        <span class="cal-movement-name">${item.name}</span>
        <span class="cal-movement-amt" style="color:${isInc ? 'var(--green)' : 'var(--red)'}">${amtText}</span>
      `;
      calDayList.appendChild(row);
    });
  }

  calPrevBtn.addEventListener('click', () => {
    if (calYear === MIN_CAL_YEAR && calMonth === MIN_CAL_MONTH) return;
    calMonth--;
    if (calMonth < 0) {
      calMonth = 11;
      calYear--;
    }
    selectedDateISO = toISO(calYear, calMonth, 1);
    renderCalendar();
  });

  calNextBtn.addEventListener('click', () => {
    calMonth++;
    if (calMonth > 11) {
      calMonth = 0;
      calYear++;
    }
    selectedDateISO = toISO(calYear, calMonth, 1);
    renderCalendar();
  });

  function renderList() {
    const filtered = state.items.filter((item) => {
      if (currentFilter === 'income') return item.type === 'income';
      if (currentFilter === 'expense') return item.type === 'expense';
      return true;
    });

    visibleCountLabel.textContent = `${filtered.length} ${filtered.length === 1 ? 'elemento' : 'elementos'}`;
    itemsListEl.innerHTML = '';

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No hay movimientos en esta vista.';
      itemsListEl.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const row = document.createElement('div');
      row.className = `item-row${item.active ? '' : ' inactive'}`;

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = `check-btn ${item.active ? `checked ${item.type}` : ''}`;
      checkBtn.ariaLabel = item.active ? 'Desactivar' : 'Activar';
      checkBtn.innerHTML = item.active
        ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
        : '';
      checkBtn.addEventListener('click', () => {
        item.active = !item.active;
        saveState();
        updateSummary();
        renderList();
      });

      const body = document.createElement('div');
      body.className = 'item-body';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'item-name-input';
      nameInput.value = item.name;
      nameInput.addEventListener('input', () => {
        item.name = nameInput.value;
        saveState();
      });

      const meta = document.createElement('div');
      meta.className = 'item-meta';

      const typePill = document.createElement('button');
      typePill.type = 'button';
      typePill.className = `item-type-pill ${item.type}`;
      typePill.textContent = item.type === 'income' ? 'Cobro' : 'Pago';
      typePill.addEventListener('click', () => {
        item.type = item.type === 'income' ? 'expense' : 'income';
        saveState();
        updateSummary();
        renderList();
      });

      const dateSpan = document.createElement('span');
      dateSpan.className = 'item-date';
      dateSpan.textContent = formatShortDate(item.date);

      meta.append(typePill, dateSpan);
      body.append(nameInput, meta);

      const amountWrap = document.createElement('div');
      amountWrap.className = 'item-amount-wrap';

      const sign = document.createElement('span');
      sign.className = `item-amount-sign ${item.type}`;
      sign.textContent = item.type === 'income' ? '+' : '−';

      const amountInput = document.createElement('input');
      amountInput.type = 'number';
      amountInput.step = '0.01';
      amountInput.min = '0';
      amountInput.inputMode = 'decimal';
      amountInput.className = `item-amount-input ${item.type}`;
      amountInput.value = item.amount;
      amountInput.addEventListener('input', () => {
        const val = parseFloat(amountInput.value);
        item.amount = Number.isNaN(val) ? 0 : Math.abs(val);
        saveState();
        updateSummary();
      });

      const euro = document.createElement('span');
      euro.className = 'item-euro';
      euro.textContent = '€';

      amountWrap.append(sign, amountInput, euro);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'delete-btn';
      delBtn.ariaLabel = `Eliminar ${item.name}`;
      delBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>';
      delBtn.addEventListener('click', () => {
        state.items = state.items.filter((i) => i.id !== item.id);
        saveState();
        updateSummary();
        renderList();
        showToast('Eliminado');
      });

      row.append(checkBtn, body, amountWrap, delBtn);
      itemsListEl.appendChild(row);
    });
  }

  initialBalanceInput.value = state.initialBalance;
  initialBalanceInput.addEventListener('input', () => {
    const val = parseFloat(initialBalanceInput.value);
    state.initialBalance = Number.isNaN(val) ? 0 : val;
    saveState();
    updateSummary();
  });

  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = newConceptInput.value.trim();
    const amount = parseFloat(newAmountInput.value);
    const date = newDateInput.value || getTodayISO();
    if (!name || Number.isNaN(amount)) return;

    state.items.unshift({
      id: Date.now().toString() + Math.random().toString(16).slice(2, 6),
      name,
      type: selectedNewType,
      amount: Math.abs(amount),
      active: true,
      date
    });

    newConceptInput.value = '';
    newAmountInput.value = '';
    closeAllSheets();
    saveState();
    updateSummary();
    renderList();
    showToast('Añadido');
  });

  segBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      segBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderList();
    });
  });

  initTheme();
  updateSummary();
  renderList();
  renderCalendar();
})();
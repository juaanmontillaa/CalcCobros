(function () {
  const STORAGE_KEY = 'calculadora_cobros_pagos_v1';
  const THEME_KEY = 'calculadora_theme_v1';

  const DEFAULT_INITIAL_BALANCE = 13;
  const DEFAULT_ITEMS = [
    { id: '1', name: 'Blabla Jairo', type: 'income', amount: 12, active: true },
    { id: '2', name: 'Decimo', type: 'expense', amount: 20, active: true },
    { id: '3', name: 'Jaleo', type: 'income', amount: 40, active: true },
    { id: '4', name: 'abuela', type: 'income', amount: 50, active: true },
    { id: '5', name: 'cena palomar', type: 'expense', amount: 20, active: true },
    { id: '6', name: 'nochebuena', type: 'expense', amount: 20, active: true },
    { id: '7', name: 'nochevieja', type: 'expense', amount: 20, active: true },
    { id: '8', name: 'reyes', type: 'income', amount: 70, active: true },
    { id: '9', name: 'costal', type: 'expense', amount: 52, active: true },
    { id: '10', name: 'pokemon', type: 'expense', amount: 60, active: true }
  ];

  let state = loadState();
  let currentFilter = 'all';
  let selectedNewType = 'income';
  let toastTimer = null;

  const initialBalanceInput = document.getElementById('initialBalanceInput');
  const totalIncomeEl = document.getElementById('totalIncome');
  const totalExpenseEl = document.getElementById('totalExpense');
  const finalBalanceEl = document.getElementById('finalBalance');
  const itemsListEl = document.getElementById('itemsList');
  const visibleCountLabel = document.getElementById('visibleCountLabel');
  const resetBtn = document.getElementById('resetBtn');
  const themeToggleBtn = document.getElementById('themeToggle');
  const segBtns = document.querySelectorAll('.seg-btn');
  const toastEl = document.getElementById('toast');

  const openSheetBtn = document.getElementById('openSheetBtn');
  const sheetBackdrop = document.getElementById('sheetBackdrop');
  const sheet = document.getElementById('sheet');
  const addForm = document.getElementById('addForm');
  const newConceptInput = document.getElementById('newConcept');
  const newAmountInput = document.getElementById('newAmount');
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

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.initialBalance === 'number' && Array.isArray(parsed.items)) {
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

  function openSheet() {
    sheetBackdrop.classList.add('open');
    sheet.classList.add('open');
    setTimeout(() => newConceptInput.focus(), 250);
  }

  function closeSheet() {
    sheetBackdrop.classList.remove('open');
    sheet.classList.remove('open');
    newConceptInput.blur();
    newAmountInput.blur();
  }

  openSheetBtn.addEventListener('click', openSheet);
  sheetBackdrop.addEventListener('click', closeSheet);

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

    state.items.forEach((item) => {
      if (!item.active) return;
      const amt = Number(item.amount) || 0;
      if (item.type === 'income') totalIncome += amt;
      else totalExpense += amt;
    });

    const finalBalance = (Number(state.initialBalance) || 0) + totalIncome - totalExpense;

    totalIncomeEl.textContent = formatCurrency(totalIncome, true);
    totalExpenseEl.textContent = totalExpense === 0 ? '0,00 €' : formatCurrency(-totalExpense);
    finalBalanceEl.textContent = formatCurrency(finalBalance, true);
    finalBalanceEl.className = `hero-balance ${finalBalance >= 0 ? 'positive' : 'negative'}`;
  }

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

      body.append(nameInput, typePill);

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
    if (!name || Number.isNaN(amount)) return;

    state.items.unshift({
      id: Date.now().toString() + Math.random().toString(16).slice(2, 6),
      name,
      type: selectedNewType,
      amount: Math.abs(amount),
      active: true
    });

    newConceptInput.value = '';
    newAmountInput.value = '';
    closeSheet();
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

  // Reinicio destructivo con confirmación
  resetBtn.addEventListener('click', () => {
    const seguro = confirm('¿Seguro que quieres borrar todos los movimientos y poner el saldo inicial a 0 €? Esta acción no se puede deshacer.');
    if (!seguro) return;

    state = {
      initialBalance: 0,
      items: []
    };
    initialBalanceInput.value = 0;
    saveState();
    updateSummary();
    renderList();
    showToast('Todo borrado (Saldo inicial: 0 €)');
  });

  initTheme();
  updateSummary();
  renderList();
})();
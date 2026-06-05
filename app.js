/* ============================================
   ExpenseFlow — Application Logic
   ============================================ */

(function () {
  'use strict';

  // ─── Constants ───────────────────────────────
  const STORAGE_KEYS = {
    expenses: 'expenseflow_expenses',
    budgets: 'expenseflow_budgets',
  };

  const CATEGORY_META = {
    'Food & Dining':      { emoji: '🍕', color: '#d97706' },
    'Transportation':     { emoji: '🚗', color: '#14b8a6' },
    'Shopping':           { emoji: '🛍️', color: '#0d9488' },
    'Entertainment':      { emoji: '🎬', color: '#f59e0b' },
    'Health':             { emoji: '💊', color: '#34d399' },
    'Bills & Utilities':  { emoji: '💡', color: '#b45309' },
    'Education':          { emoji: '📚', color: '#2dd4bf' },
    'Travel':             { emoji: '✈️', color: '#14b8a6' },
    'Personal':           { emoji: '👤', color: '#fb7185' },
    'Other':              { emoji: '📦', color: '#94a3b8' },
  };

  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  // ─── State ───────────────────────────────────
  let expenses = [];
  let budgets = {};
  let currentView = 'dashboard';
  let analyticsPeriod = 'week';
  let confirmCallback = null;

  // ─── Helpers ─────────────────────────────────
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  }

  function formatCurrency(amount) {
    return '₦' + Number(amount).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  function formatDateShort(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  }

  function todayStr() {
    return new Date().toISOString().split('T')[0];
  }

  function getMonthKey(dateStr) {
    return dateStr.slice(0, 7); // "YYYY-MM"
  }

  function isToday(dateStr) {
    return dateStr === todayStr();
  }

  function isThisMonth(dateStr) {
    return   getMonthKey(dateStr) === getMonthKey(todayStr());
  }

  const PROFILE_KEY = 'expenseflow_profile';

  function getProfile() {
    try {
      const data = localStorage.getItem(PROFILE_KEY);
      return data ? JSON.parse(data) : { name: 'Raphael' };
    } catch {
      return { name: 'Raphael' };
    }
  }

  function saveProfile(profile) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  }

  function getGreeting() {
    const h = new Date().getHours();
    const profile = getProfile();
    const name = profile.name || 'Raphael';
    if (h < 12) return `Good morning ${name}! ☀️`;
    if (h < 17) return `Good afternoon ${name}! 🌤️`;
    return `Good evening ${name}! 🌙`;
  }

  // ─── Storage ─────────────────────────────────
  function loadData() {
    try {
      const expData = localStorage.getItem(STORAGE_KEYS.expenses);
      expenses = expData ? JSON.parse(expData) : [];
    } catch {
      expenses = [];
    }
    try {
      const budData = localStorage.getItem(STORAGE_KEYS.budgets);
      budgets = budData ? JSON.parse(budData) : {};
    } catch {
      budgets = {};
    }
  }

  function saveExpenses() {
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
  }

  function saveBudgets() {
    localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(budgets));
  }

  // ─── Toast ───────────────────────────────────
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = { success: '✅', error: '❌', info: 'ℹ️' };
    toast.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  // ─── Modal Helpers ───────────────────────────
  function openModal(id) {
    document.getElementById(id).classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    document.body.style.overflow = '';
  }

  function showConfirm(title, message, callback) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    confirmCallback = callback;
    openModal('modal-confirm');
  }

  // ─── Navigation ──────────────────────────────
  function switchView(view) {
    currentView = view;

    // Update nav buttons
    document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });

    // Update views
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById(`view-${view}`);
    if (target) target.classList.add('active');

    // Close mobile sidebar
    document.getElementById('sidebar').classList.remove('open');
    const overlay = document.querySelector('.sidebar-overlay');
    if (overlay) overlay.classList.remove('active');

    // Refresh view data
    refreshCurrentView();
  }

  function refreshCurrentView() {
    switch (currentView) {
      case 'dashboard': renderDashboard(); break;
      case 'expenses': renderExpenseList(); break;
      case 'analytics': renderAnalytics(); break;
      case 'budgets': renderBudgets(); break;
    }
  }

  // ─── DASHBOARD ───────────────────────────────
  function renderDashboard() {
    // Greeting
    document.getElementById('dashboard-greeting').textContent =
      getGreeting() + " Here's your financial overview.";

    // Summary cards
    const total = expenses.reduce((s, e) => s + e.amount, 0);
    const monthExpenses = expenses.filter(e => isThisMonth(e.date));
    const monthTotal = monthExpenses.reduce((s, e) => s + e.amount, 0);
    const todayExpenses = expenses.filter(e => isToday(e.date));
    const todayTotal = todayExpenses.reduce((s, e) => s + e.amount, 0);

    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dayOfMonth = now.getDate();
    const dailyAvg = dayOfMonth > 0 ? monthTotal / dayOfMonth : 0;

    document.getElementById('total-spent').textContent = formatCurrency(total);
    document.getElementById('total-count').textContent = `${expenses.length} expense${expenses.length !== 1 ? 's' : ''}`;
    document.getElementById('month-spent').textContent = formatCurrency(monthTotal);
    document.getElementById('month-count').textContent = `${monthExpenses.length} expense${monthExpenses.length !== 1 ? 's' : ''}`;
    document.getElementById('today-spent').textContent = formatCurrency(todayTotal);
    document.getElementById('today-count').textContent = `${todayExpenses.length} expense${todayExpenses.length !== 1 ? 's' : ''}`;
    document.getElementById('daily-avg').textContent = formatCurrency(dailyAvg);

    // Category doughnut
    renderCategoryDoughnut(monthExpenses, monthTotal);

    // Recent expenses
    renderRecentExpenses();
  }

  function renderCategoryDoughnut(filteredExpenses, total) {
    const canvas = document.getElementById('category-doughnut');
    const ctx = canvas.getContext('2d');
    const legendEl = document.getElementById('category-legend');

    // HiDPI
    const dpr = window.devicePixelRatio || 1;
    const size = 220;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, size, size);

    document.getElementById('doughnut-total').textContent = formatCurrency(total);

    // Aggregate by category
    const catTotals = {};
    filteredExpenses.forEach(e => {
      catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
    });

    const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

    if (entries.length === 0) {
      // Draw empty ring
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 80, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 28;
      ctx.stroke();
      legendEl.innerHTML = '<p style="color:var(--text-muted);font-size:0.82rem;grid-column:1/-1;text-align:center;">No data this month</p>';
      return;
    }

    const cx = size / 2;
    const cy = size / 2;
    const radius = 80;
    const lineWidth = 28;
    let startAngle = -Math.PI / 2;

    entries.forEach(([cat, amount]) => {
      const fraction = amount / total;
      const sweep = fraction * Math.PI * 2;
      const meta = CATEGORY_META[cat] || CATEGORY_META['Other'];

      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, startAngle + sweep);
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();

      startAngle += sweep + 0.03; // small gap
    });

    // Legend
    legendEl.innerHTML = entries.map(([cat, amount]) => {
      const meta = CATEGORY_META[cat] || CATEGORY_META['Other'];
      const pct = ((amount / total) * 100).toFixed(1);
      return `
        <div class="legend-item">
          <span class="legend-dot" style="background:${meta.color}"></span>
          <span>${meta.emoji} ${cat}</span>
          <span class="legend-value">${pct}%</span>
        </div>`;
    }).join('');
  }

  function renderRecentExpenses() {
    const container = document.getElementById('recent-expenses');
    const recent = [...expenses]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
      .slice(0, 8);

    if (recent.length === 0) {
      container.innerHTML = `
        <div class="empty-state small">
          <div class="empty-icon">📊</div>
          <p>No expenses yet. Add your first one!</p>
        </div>`;
      return;
    }

    container.innerHTML = recent.map(e => {
      const meta = CATEGORY_META[e.category] || CATEGORY_META['Other'];
      return `
        <div class="recent-item">
          <div class="recent-cat-icon" style="background:${meta.color}15">${meta.emoji}</div>
          <div class="recent-info">
            <div class="recent-desc">${escapeHtml(e.description)}</div>
            <div class="recent-meta">${e.category} · ${formatDateShort(e.date)}</div>
          </div>
          <span class="recent-amount">-${formatCurrency(e.amount)}</span>
        </div>`;
    }).join('');
  }

  // ─── EXPENSE LIST ────────────────────────────
  function renderExpenseList() {
    const container = document.getElementById('expense-list');
    const emptyState = document.getElementById('expenses-empty');
    let filtered = getFilteredExpenses();

    // Populate category filter options
    populateCategoryFilter();

    if (filtered.length === 0) {
      container.innerHTML = '';
      container.appendChild(createEmptyState());
      return;
    }

    container.innerHTML = filtered.map(e => {
      const meta = CATEGORY_META[e.category] || CATEGORY_META['Other'];
      return `
        <div class="expense-item" data-id="${e.id}">
          <div class="expense-cat-badge" style="background:${meta.color}15">
            ${meta.emoji}
          </div>
          <div class="expense-details">
            <div class="expense-desc">${escapeHtml(e.description)}</div>
            <div class="expense-meta-row">
              <span>${e.category}</span>
              <span class="dot"></span>
              <span>${formatDate(e.date)}</span>
              ${e.notes ? `<span class="dot"></span><span>${escapeHtml(e.notes.substring(0, 40))}${e.notes.length > 40 ? '…' : ''}</span>` : ''}
            </div>
          </div>
          <div class="expense-amount-col">
            <div class="expense-amount">-${formatCurrency(e.amount)}</div>
          </div>
          <div class="expense-actions">
            <button class="btn-icon" onclick="ExpenseFlow.editExpense('${e.id}')" title="Edit" aria-label="Edit expense">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="btn-icon danger" onclick="ExpenseFlow.deleteExpense('${e.id}')" title="Delete" aria-label="Delete expense">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>`;
    }).join('');
  }

  function getFilteredExpenses() {
    let filtered = [...expenses];

    const search = document.getElementById('filter-search').value.toLowerCase().trim();
    const category = document.getElementById('filter-category').value;
    const dateFrom = document.getElementById('filter-date-from').value;
    const dateTo = document.getElementById('filter-date-to').value;
    const sort = document.getElementById('filter-sort').value;

    if (search) {
      filtered = filtered.filter(e =>
        e.description.toLowerCase().includes(search) ||
        e.category.toLowerCase().includes(search) ||
        (e.notes && e.notes.toLowerCase().includes(search))
      );
    }

    if (category && category !== 'all') {
      filtered = filtered.filter(e => e.category === category);
    }

    if (dateFrom) {
      filtered = filtered.filter(e => e.date >= dateFrom);
    }

    if (dateTo) {
      filtered = filtered.filter(e => e.date <= dateTo);
    }

    switch (sort) {
      case 'date-desc': filtered.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt); break;
      case 'date-asc': filtered.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt); break;
      case 'amount-desc': filtered.sort((a, b) => b.amount - a.amount); break;
      case 'amount-asc': filtered.sort((a, b) => a.amount - b.amount); break;
    }

    return filtered;
  }

  function populateCategoryFilter() {
    const select = document.getElementById('filter-category');
    const current = select.value;
    const cats = [...new Set(expenses.map(e => e.category))].sort();

    select.innerHTML = '<option value="all">All Categories</option>';
    cats.forEach(cat => {
      const meta = CATEGORY_META[cat] || CATEGORY_META['Other'];
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = `${meta.emoji} ${cat}`;
      select.appendChild(opt);
    });
    select.value = current || 'all';
  }

  function createEmptyState() {
    const div = document.createElement('div');
    div.className = 'empty-state';
    div.id = 'expenses-empty';
    div.innerHTML = `
      <div class="empty-icon">💸</div>
      <h3>No expenses found</h3>
      <p>Start tracking your spending by adding your first expense.</p>`;
    return div;
  }

  // ─── EXPENSE CRUD ────────────────────────────
  function openAddExpense() {
    document.getElementById('expense-form').reset();
    document.getElementById('expense-id').value = '';
    document.getElementById('expense-date').value = todayStr();
    document.getElementById('modal-expense-title').textContent = 'Add Expense';
    document.getElementById('btn-save-expense').textContent = 'Save Expense';
    openModal('modal-expense');
    document.getElementById('expense-description').focus();
  }

  function openEditExpense(id) {
    const exp = expenses.find(e => e.id === id);
    if (!exp) return;

    document.getElementById('expense-id').value = exp.id;
    document.getElementById('expense-description').value = exp.description;
    document.getElementById('expense-amount').value = exp.amount;
    document.getElementById('expense-category').value = exp.category;
    document.getElementById('expense-date').value = exp.date;
    document.getElementById('expense-notes').value = exp.notes || '';
    document.getElementById('modal-expense-title').textContent = 'Edit Expense';
    document.getElementById('btn-save-expense').textContent = 'Update Expense';
    openModal('modal-expense');
  }

  function saveExpense(e) {
    e.preventDefault();

    const id = document.getElementById('expense-id').value;
    const description = document.getElementById('expense-description').value.trim();
    const amount = parseFloat(document.getElementById('expense-amount').value);
    const category = document.getElementById('expense-category').value;
    const date = document.getElementById('expense-date').value;
    const notes = document.getElementById('expense-notes').value.trim();

    if (!description || !amount || !category || !date) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }

    if (id) {
      // Edit
      const idx = expenses.findIndex(e => e.id === id);
      if (idx !== -1) {
        expenses[idx] = { ...expenses[idx], description, amount, category, date, notes };
        showToast('Expense updated successfully!');
      }
    } else {
      // Add
      expenses.push({
        id: generateId(),
        description,
        amount,
        category,
        date,
        notes,
        createdAt: Date.now(),
      });
      showToast('Expense added successfully!');
    }

    saveExpenses();
    closeModal('modal-expense');
    refreshCurrentView();
  }

  function deleteExpense(id) {
    const exp = expenses.find(e => e.id === id);
    if (!exp) return;

    showConfirm(
      'Delete Expense',
      `Are you sure you want to delete "${exp.description}" (${formatCurrency(exp.amount)})? This action cannot be undone.`,
      () => {
        expenses = expenses.filter(e => e.id !== id);
        saveExpenses();
        refreshCurrentView();
        showToast('Expense deleted.', 'info');
      }
    );
  }

  // ─── ANALYTICS ───────────────────────────────
  function renderAnalytics() {
    renderSpendingChart();
    renderCategoryBars();
    renderTopExpenses();
  }

  function renderSpendingChart() {
    const canvas = document.getElementById('spending-bar-chart');
    const ctx = canvas.getContext('2d');

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(rect.width, 400);
    const h = 300;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    let labels = [];
    let values = [];
    const now = new Date();

    if (analyticsPeriod === 'week') {
      // Last 7 days
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const ds = d.toISOString().split('T')[0];
        labels.push(DAYS[d.getDay()]);
        const dayTotal = expenses
          .filter(e => e.date === ds)
          .reduce((s, e) => s + e.amount, 0);
        values.push(dayTotal);
      }
    } else if (analyticsPeriod === 'month') {
      // Last 4 weeks
      for (let i = 3; i >= 0; i--) {
        const weekEnd = new Date(now);
        weekEnd.setDate(weekEnd.getDate() - i * 7);
        const weekStart = new Date(weekEnd);
        weekStart.setDate(weekStart.getDate() - 6);
        const startStr = weekStart.toISOString().split('T')[0];
        const endStr = weekEnd.toISOString().split('T')[0];
        labels.push(`${MONTHS[weekStart.getMonth()]} ${weekStart.getDate()}`);
        const weekTotal = expenses
          .filter(e => e.date >= startStr && e.date <= endStr)
          .reduce((s, e) => s + e.amount, 0);
        values.push(weekTotal);
      }
    } else {
      // Last 12 months
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        labels.push(MONTHS[d.getMonth()]);
        const monthTotal = expenses
          .filter(e => getMonthKey(e.date) === mk)
          .reduce((s, e) => s + e.amount, 0);
        values.push(monthTotal);
      }
    }

    const maxVal = Math.max(...values, 1);
    const padding = { top: 30, right: 20, bottom: 40, left: 60 };
    const chartW = w - padding.left - padding.right;
    const chartH = h - padding.top - padding.bottom;
    const barWidth = Math.min(chartW / labels.length * 0.55, 40);
    const gap = chartW / labels.length;

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(w - padding.right, y);
      ctx.stroke();

      // Y-axis labels
      const val = maxVal - (maxVal / 4) * i;
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('₦' + Math.round(val), padding.left - 10, y + 4);
    }

    // Bars
    values.forEach((val, i) => {
      const x = padding.left + gap * i + (gap - barWidth) / 2;
      const barH = (val / maxVal) * chartH;
      const y = padding.top + chartH - barH;

      // Bar gradient
      const grad = ctx.createLinearGradient(x, y, x, padding.top + chartH);
      grad.addColorStop(0, '#14b8a6');
      grad.addColorStop(1, '#d97706');

      // Rounded bar
      const r = Math.min(barWidth / 2, 6);
      ctx.beginPath();
      if (barH > r * 2) {
        ctx.moveTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.arcTo(x + barWidth, y, x + barWidth, y + r, r);
        ctx.lineTo(x + barWidth, padding.top + chartH);
        ctx.lineTo(x, padding.top + chartH);
      } else if (barH > 0) {
        ctx.rect(x, y, barWidth, barH);
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Glow shadow
      ctx.shadowColor = 'rgba(20, 184, 166, 0.3)';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;

      // X-axis label
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(labels[i], x + barWidth / 2, h - padding.bottom + 20);

      // Value on top
      if (val > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '600 10px Inter, sans-serif';
        ctx.fillText('₦' + Math.round(val), x + barWidth / 2, y - 8);
      }
    });
  }

  function renderCategoryBars() {
    const container = document.getElementById('analytics-category-bars');

    // Get filtered expenses by period
    const filtered = getExpensesByPeriod();
    const catTotals = {};
    filtered.forEach(e => {
      catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
    });

    const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    const max = entries.length > 0 ? entries[0][1] : 1;

    if (entries.length === 0) {
      container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:40px;">No data for this period.</p>';
      return;
    }

    container.innerHTML = entries.map(([cat, amount]) => {
      const meta = CATEGORY_META[cat] || CATEGORY_META['Other'];
      const pct = (amount / max) * 100;
      return `
        <div class="cat-bar-row">
          <div class="cat-bar-header">
            <span class="cat-bar-name">${meta.emoji} ${cat}</span>
            <span class="cat-bar-value">${formatCurrency(amount)}</span>
          </div>
          <div class="cat-bar-track">
            <div class="cat-bar-fill" style="width:${pct}%;background:${meta.color}"></div>
          </div>
        </div>`;
    }).join('');

    // Animate bars in
    requestAnimationFrame(() => {
      container.querySelectorAll('.cat-bar-fill').forEach(bar => {
        const w = bar.style.width;
        bar.style.width = '0%';
        requestAnimationFrame(() => { bar.style.width = w; });
      });
    });
  }

  function renderTopExpenses() {
    const container = document.getElementById('top-expenses');
    const filtered = getExpensesByPeriod();
    const top = [...filtered].sort((a, b) => b.amount - a.amount).slice(0, 8);

    if (top.length === 0) {
      container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:40px;">No expenses for this period.</p>';
      return;
    }

    container.innerHTML = top.map((e, i) => {
      const rankClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
      return `
        <div class="top-expense-item">
          <span class="top-rank ${rankClass}">${i + 1}</span>
          <div class="top-info">
            <div class="top-desc">${escapeHtml(e.description)}</div>
            <div class="top-cat">${e.category} · ${formatDateShort(e.date)}</div>
          </div>
          <span class="top-amount">-${formatCurrency(e.amount)}</span>
        </div>`;
    }).join('');
  }

  function getExpensesByPeriod() {
    const now = new Date();
    let cutoff;

    if (analyticsPeriod === 'week') {
      cutoff = new Date(now);
      cutoff.setDate(cutoff.getDate() - 7);
    } else if (analyticsPeriod === 'month') {
      cutoff = new Date(now);
      cutoff.setMonth(cutoff.getMonth() - 1);
    } else {
      cutoff = new Date(now);
      cutoff.setFullYear(cutoff.getFullYear() - 1);
    }

    const cutoffStr = cutoff.toISOString().split('T')[0];
    return expenses.filter(e => e.date >= cutoffStr);
  }

  // ─── BUDGETS ─────────────────────────────────
  function renderBudgets() {
    const container = document.getElementById('budgets-grid');
    const cats = Object.keys(budgets);

    if (cats.length === 0) {
      container.innerHTML = `
        <div class="empty-state" id="budgets-empty">
          <div class="empty-icon">🎯</div>
          <h3>No budgets set</h3>
          <p>Set monthly budgets for your categories to stay on track.</p>
        </div>`;
      return;
    }

    const monthExpenses = expenses.filter(e => isThisMonth(e.date));

    container.innerHTML = cats.map(cat => {
      const limit = budgets[cat];
      const spent = monthExpenses
        .filter(e => e.category === cat)
        .reduce((s, e) => s + e.amount, 0);
      const pct = Math.min((spent / limit) * 100, 100);
      const remaining = limit - spent;
      const meta = CATEGORY_META[cat] || CATEGORY_META['Other'];

      let fillClass = '';
      if (pct >= 90) fillClass = 'danger';
      else if (pct >= 70) fillClass = 'warning';

      return `
        <div class="card budget-card">
          <div class="budget-header">
            <div class="budget-cat">
              <span class="budget-emoji">${meta.emoji}</span>
              <span class="budget-cat-name">${cat}</span>
            </div>
            <button class="budget-delete" onclick="ExpenseFlow.deleteBudget('${cat}')" title="Remove budget" aria-label="Remove budget for ${cat}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <div class="budget-amounts">
            <span class="budget-spent">${formatCurrency(spent)}</span>
            <span class="budget-limit">of ${formatCurrency(limit)}</span>
          </div>
          <div class="budget-progress-track">
            <div class="budget-progress-fill ${fillClass}" style="width:${pct}%"></div>
          </div>
          <span class="budget-remaining ${remaining < 0 ? 'over' : ''}">
            ${remaining >= 0 ? formatCurrency(remaining) + ' remaining' : formatCurrency(Math.abs(remaining)) + ' over budget!'}
          </span>
        </div>`;
    }).join('');

    // Animate progress bars
    requestAnimationFrame(() => {
      container.querySelectorAll('.budget-progress-fill').forEach(bar => {
        const w = bar.style.width;
        bar.style.width = '0%';
        requestAnimationFrame(() => { bar.style.width = w; });
      });
    });
  }

  function saveBudget(e) {
    e.preventDefault();
    const category = document.getElementById('budget-category').value;
    const amount = parseFloat(document.getElementById('budget-amount').value);

    if (!category || !amount) {
      showToast('Please fill in all fields.', 'error');
      return;
    }

    budgets[category] = amount;
    saveBudgets();
    closeModal('modal-budget');
    document.getElementById('budget-form').reset();
    renderBudgets();
    showToast(`Budget set for ${category}!`);
  }

  function deleteBudget(cat) {
    showConfirm(
      'Remove Budget',
      `Remove the monthly budget for "${cat}"?`,
      () => {
        delete budgets[cat];
        saveBudgets();
        renderBudgets();
        showToast('Budget removed.', 'info');
      }
    );
  }

  // ─── Utility ─────────────────────────────────
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ─── PROFILE ────────────────────────────────
  function renderProfile() {
    const profile = getProfile();
    const name = profile.name || 'Raphael';
    document.getElementById('profile-name').textContent = name;
    document.getElementById('profile-avatar').textContent = name.charAt(0).toUpperCase();
  }

  function openEditProfile() {
    const profile = getProfile();
    document.getElementById('profile-name-input').value = profile.name || 'Raphael';
    openModal('modal-profile');
    document.getElementById('profile-name-input').focus();
  }

  function saveProfileHandler(e) {
    e.preventDefault();
    const name = document.getElementById('profile-name-input').value.trim();
    if (!name) {
      showToast('Please enter your name.', 'error');
      return;
    }
    saveProfile({ name });
    renderProfile();
    closeModal('modal-profile');
    const greeting = getGreeting();
    document.getElementById('dashboard-greeting').textContent = greeting + " Here's your financial overview.";
    showToast('Profile updated!');
  }

  function clearAllData() {
    showConfirm(
      'Clear All Data',
      'This will permanently delete all your expenses and budgets. This cannot be undone. Are you sure?',
      () => {
        expenses = [];
        budgets = {};
        saveExpenses();
        saveBudgets();
        refreshCurrentView();
        showToast('All data cleared.', 'info');
      }
    );
  }

  // ─── Event Bindings ──────────────────────────
  function bindEvents() {
    // Navigation
    document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Mobile menu
    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
      toggleSidebarOverlay(true);
    });

    // Mobile add
    document.getElementById('mobile-add-btn').addEventListener('click', openAddExpense);

    // Add expense buttons
    document.getElementById('btn-add-expense-dashboard').addEventListener('click', openAddExpense);
    document.getElementById('btn-add-expense-list').addEventListener('click', openAddExpense);

    // Expense form
    document.getElementById('expense-form').addEventListener('submit', saveExpense);
    document.getElementById('modal-expense-close').addEventListener('click', () => closeModal('modal-expense'));
    document.getElementById('btn-cancel-expense').addEventListener('click', () => closeModal('modal-expense'));

    // Budget
    document.getElementById('btn-add-budget').addEventListener('click', () => {
      document.getElementById('budget-form').reset();
      openModal('modal-budget');
    });
    document.getElementById('budget-form').addEventListener('submit', saveBudget);
    document.getElementById('modal-budget-close').addEventListener('click', () => closeModal('modal-budget'));
    document.getElementById('btn-cancel-budget').addEventListener('click', () => closeModal('modal-budget'));

    // Confirm modal
    document.getElementById('modal-confirm-close').addEventListener('click', () => closeModal('modal-confirm'));
    document.getElementById('btn-confirm-cancel').addEventListener('click', () => closeModal('modal-confirm'));
    document.getElementById('btn-confirm-ok').addEventListener('click', () => {
      closeModal('modal-confirm');
      if (confirmCallback) {
        confirmCallback();
        confirmCallback = null;
      }
    });

    // Close modals on overlay click
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', e => {
        if (e.target === overlay) {
          overlay.classList.remove('active');
          document.body.style.overflow = '';
        }
      });
    });

    // Filters (debounced)
    const filterInputs = ['filter-search', 'filter-category', 'filter-date-from', 'filter-date-to', 'filter-sort'];
    filterInputs.forEach(id => {
      document.getElementById(id).addEventListener('input', debounce(renderExpenseList, 200));
      document.getElementById(id).addEventListener('change', renderExpenseList);
    });

    // Analytics period
    document.querySelectorAll('.period-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        analyticsPeriod = btn.dataset.period;
        renderAnalytics();
      });
    });

    // Clear data
    document.getElementById('btn-clear-data').addEventListener('click', clearAllData);

    // Profile
    document.getElementById('btn-edit-profile').addEventListener('click', openEditProfile);
    document.getElementById('profile-form').addEventListener('submit', saveProfileHandler);
    document.getElementById('modal-profile-close').addEventListener('click', () => closeModal('modal-profile'));
    document.getElementById('btn-cancel-profile').addEventListener('click', () => closeModal('modal-profile'));

    // Keyboard shortcut: Escape to close modals
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(m => {
          m.classList.remove('active');
          document.body.style.overflow = '';
        });
      }
    });

    // Resize handler for charts
    window.addEventListener('resize', debounce(() => {
      if (currentView === 'analytics') renderSpendingChart();
    }, 250));
  }

  function toggleSidebarOverlay(show) {
    let overlay = document.querySelector('.sidebar-overlay');
    if (show && !overlay) {
      overlay = document.createElement('div');
      overlay.className = 'sidebar-overlay active';
      overlay.addEventListener('click', () => {
        document.getElementById('sidebar').classList.remove('open');
        overlay.classList.remove('active');
      });
      document.body.appendChild(overlay);
    } else if (show && overlay) {
      overlay.classList.add('active');
    }
  }

  function debounce(fn, delay) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // ─── Initialize ──────────────────────────────
  function init() {
    loadData();
    renderProfile();
    bindEvents();
    switchView('dashboard');
  }

  // ─── Public API (for inline onclick handlers) ─
  window.ExpenseFlow = {
    editExpense: openEditExpense,
    deleteExpense,
    deleteBudget,
  };

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

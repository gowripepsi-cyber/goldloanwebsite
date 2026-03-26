// ============================================================
//  db.js  –  SQLite API data layer for Gold Loan Manager
// ============================================================
const API_URL = 'http://localhost:3000/api';

const DB = {
  CUSTOMERS: 'customers', LOANS: 'loans', PAYMENTS: 'payments',
  ACCOUNTS:  'accounts',  EXPENSES: 'expenses', PLEDGES: 'pledges',
  SETTINGS:  'settings',  USERS: 'users', SESSION: 'gl_session',

  async get(key) {
    if (key === this.SESSION) {
      try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
    }
    const res = await fetch(`${API_URL}/${key}${key === 'settings' ? '' : ''}`);
    return await res.json();
  },

  async set(key, val) {
    if (key === this.SESSION) {
      localStorage.setItem(key, JSON.stringify(val));
      return;
    }
    // For settings or single objects
    const res = await fetch(`${API_URL}/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(val)
    });
    return await res.json();
  },

  async getAll(key) {
    const res = await fetch(`${API_URL}/${key}`);
    return await res.json();
  },

  async add(key, rec) {
    const res = await fetch(`${API_URL}/${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rec)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Server error');
    return data;
  },

  async findById(key, id) {
    const res = await fetch(`${API_URL}/${key}/${id}`);
    if (!res.ok) return null;
    return await res.json();
  },

  async update(key, id, upd) {
    const res = await fetch(`${API_URL}/${key}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(upd)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Server error');
    return data;
  },

  async delete(key, id) {
    const res = await fetch(`${API_URL}/${key}/${id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Server error');
    return data;
  },

  async genId(prefix, key) {
    const data = await this.getAll(key);
    if (!data.length) return `${prefix}-001`;

    const numericIds = data
      .map(r => {
        const parts = r.id.split('-');
        return parseInt(parts[parts.length - 1]);
      })
      .filter(n => !isNaN(n));

    const maxId = numericIds.length ? Math.max(...numericIds) : 0;
    return `${prefix}-${String(maxId + 1).padStart(3, '0')}`;
  },

  async clearAll() {
    const res = await fetch(`${API_URL}/clear-all`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to clear database');
    return await res.json();
  },

  async init() {
    // Session is still in localStorage for simplicity, but main data is in SQLite
    console.log("DB Initialized (API Mode)");
  },

  // Special helper for loans with items
  async getAllLoans() {
    const res = await fetch(`${API_URL}/loans-with-items`);
    return await res.json();
  },

  async addLoanComplete(loanData) {
    const res = await fetch(`${API_URL}/loans-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(loanData)
    });
    return await res.json();
  }
};

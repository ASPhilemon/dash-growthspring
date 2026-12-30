'use strict';
const $ = selector => document.querySelector(selector);
const main = $('main'),
  modal = $('#modal'),
  editor = $('#editor');
const icons = {
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z',
  coins: 'M15 5a6.5 3 0 1 1-13 0 6.5 3 0 1 1 13 0 M2 5v5c0 2 4 3 7 3 M2 10v5c0 2 3 3 6 3 M15 5v3 M22 13a5.5 3 0 1 1-11 0 5.5 3 0 1 1 11 0 M11 13v5a5.5 3 0 0 0 11 0v-5',
  credit: 'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2 M2 9h20 M6 15h4',
  wallet: 'M20 8V6a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h15a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V7 M22 14h-5v3h5',
  reports: 'M4 3v17h17 M9 15v-4 M14 15V5 M19 15V8',
  trend: 'M2 18 10 10l4 4 8-9 M15 5h7v7',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2 M8 3v4 M16 3v4 M3 10h18',
  down: 'M6 9l6 6 6-6',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  x: 'M6 6l12 12 M18 6 6 18',
  edit: 'M14 5l5 5 M4 15 16.5 2.5a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L9 20l-6 1z',
  plus: 'M12 5v14 M5 12h14',
  export: 'M12 3v12 M6 9l6 6 6-6 M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  filter: 'M3 6h3m4 0h11M3 18h11m4 0h3M6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  in: 'M19 5 5 19 M5 7v12h12',
  out: 'M5 19 19 5 M7 5h12v12',
  reset: 'M3 11a9 9 0 1 1 2 7 M3 4v7h7',
  users: 'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4a4 4 0 0 1 0 7 M18 14q4 1 4 7',
  cash: 'M2 5h20v14H2z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M6 12h.1 M18 12h.1'
};
const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[key] + '"/></svg>';
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g,
  '&quot;');
const fmt = n => n == null || !Number.isFinite(+n) ? '—' : Number(n).toLocaleString('en-US', {
  maximumFractionDigits: 2
});
const ugx = n => 'UGX ' + fmt(n);
const total = (rows, field) => rows.reduce((sum, r) => sum + Number(typeof field === 'function' ? field(r) : r[
  field]), 0);
const distinct = rows => new Set(rows.map(r => r.memberId || r.member).filter(Boolean)).size;
const byDate = (a, b) => b.date.localeCompare(a.date);
const dateStr = d => d.toISOString().slice(0, 10);
const plusDays = (date, n) => dateStr(new Date(Date.parse(date) + n * 86400000));
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const monthNames = 'January February March April May June July August September October November December'.split(
  ' ');
const monthText = d => monthNames[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
const shortDate = d => !d ? '—' : +d.slice(8) + ' ' + monthText(d).slice(0, 3) + ' ' + d.slice(0, 4);
const btn = (label, action, key = '', style = '') => '<button type="button" class="' + style + '" data-action="' +
  action + '">' + (key ? icon(key) : '') + label + '</button>';
const ibtn = (label, action, key = 'edit') => '<button type="button" class="icon" aria-label="' + label +
  '" title="' + label + '" data-action="' + action + '">' + icon(key) + '</button>';
const badge = (text, tone = '') => '<span class="badge ' + tone + '">' + esc(text) + '</span>';
const money = (n, sign = false) => '<span class="' + (sign ? (n < 0 ? 'minus' : 'plus') : '') + '">' + (sign &&
  n > 0 ? '+' : '') + fmt(n) + '</span>';
const empty = (label = 'No records match these filters.') => '<div class="empty">' + label + '</div>';
const opts = (arr, value) => arr.map(x => {
  const [id, label] = Array.isArray(x) ? x : [x, x];
  return '<option value="' + esc(id) + '" ' + (String(id) === String(value) ? 'selected' : '') + '>' + esc(
    label) + '</option>';
}).join('');

function stats(items) {
  return '<div class="stats" style="--n:' + items.length + '">' + items.map(([label, n, key, tone = '']) =>
    '<div class="stat"><span class="symbol ' + tone + '">' + icon(key) + '</span><div><small>' + label +
    '</small><b>' + (typeof n === 'number' ? fmt(n) : n) + '</b></div></div>').join('') + '</div>';
}

function table(columns, rows, numbers = [], foot) {
  const row = (cells, tag = 'td') => '<tr>' + cells.map((cell, i) => '<' + tag + (numbers.includes(i) ?
    ' class="num"' : '') + '>' + cell + '</' + tag + '>').join('') + '</tr>';
  return '<div class="scroll' + (columns[columns.length - 1] === '' ? ' editable' : '') + '"><table><thead>' +
    row(columns, 'th') + '</thead><tbody>' + rows.map(r => row(r)).join('') + '</tbody>' +
    (foot ? '<tfoot>' + row(foot) + '</tfoot>' : '') + '</table></div>' + (rows.length ? '' : empty());
}
let timer;

function toast(text) {
  clearTimeout(timer);
  $('#toast').textContent = text;
  $('#toast').hidden = false;
  timer = setTimeout(() => $('#toast').hidden = true, 3500);
}

const today = dateStr(new Date(Date.now() + 10800000)),
  firstOfYear = today.slice(0, 4) + '-01-01';
const eat = value => {
  if (!value) return '';
  if (/^\d{4}-\d\d-\d\d$/.test(value)) return value;
  const parts = String(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (parts) return parts[3] + '-' + parts[2].padStart(2, '0') + '-' + parts[1].padStart(2, '0');
  const n = Date.parse(value);
  return Number.isFinite(n) ? dateStr(new Date(n + 10800000)) : '';
};
const pending = 'Pending Approval',
  types = ['Permanent', 'Temporary'],
  sources = ['Savings', 'Profits', 'Excess Loan Payment', 'Interest'],
  loanTypes = ['Standard', 'Interest-Free'];
const optional = n => n == null || n === '' || !Number.isFinite(+n) ? null : +n;
const number = n => {
  if (optional(n) == null) throw Error(
    'A record has an invalid amount. Check the transaction before continuing.');
  return +n
};
const dateOf = value => {
  const d = eat(value);
  if (!d) throw Error('A transaction is missing its date.');
  return d
};
const objectId = x => String(x?._id || x?.id || x || '');
const sortNames = (a, b) => a.name.localeCompare(b.name);
let members = [],
  accounts = [],
  loans = [],
  deposits = [],
  fund = [],
  loaded = false,
  warning = '';
const lookup = (list, id) => list.find(x => x.id === String(id));
const person = id => lookup(members, id)?.name;
const account = x => lookup(accounts, objectId(x))?.name || x?.name || '—';
const memberOptions = () => members.map(m => [m.id, m.label]);
const locationOptions = () => accounts.map(a => [a.id, a.name]);
const all = (items, label = 'All') => [
  ['', label], ...items
];

async function api(path = '', method = 'GET', body) {
  const res = await fetch('/api/admin' + path, {
    method,
    cache: 'no-store',
    credentials: 'same-origin',
    headers: body ? {
      'Content-Type': 'application/json'
    } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 401) {
    location.replace('/login');
    throw Error('Please sign in again.')
  }
  const response = await res.json().catch(() => null);
  if (res.status === 403 && response?.error === 'Admin access required.') {
    location.replace('/');
    throw Error(response.error)
  }
  if (!res.ok || !response || response.error) {
    const err = Error(response?.error || 'Unable to complete this request. Please try again.');
    err.status = res.status;
    err.data = response?.data;
    throw err;
  }
  return response.data;
}

function loadRows(data) {
  members = data.members.filter(m => m.id && m.name).map(m => ({
    id: String(m.id),
    name: String(m.name)
  })).sort(sortNames);
  const duplicates = new Set(members.filter((m, i) => members[i - 1]?.name === m.name).map(m => m.name));
  for (const m of members) m.label = duplicates.has(m.name) ? m.name + ' · ' + m.id.slice(-6) : m.name;
  accounts = data.accounts.filter(a => a.id && a.name).map(a => ({
    id: String(a.id),
    name: String(a.name)
  })).sort(sortNames);
  const ids = new Set();
  deposits = data.deposits.map((r, index) => {
    const id = objectId(r._id),
      memberId = objectId(r.depositor);
    if (!id || ids.has(id)) throw Error(
      'A deposit has a missing or duplicate reference. Check the deposit records before using these totals.'
      );
    ids.add(id);
    return {
      index,
      id,
      memberId,
      member: person(memberId) || r.depositor?.fullName || '—',
      amount: number(r.amount),
      date: dateOf(r.date),
      type: r.type,
      source: r.source || '—',
      location: account(r.cashLocation),
      locationId: objectId(r.cashLocation),
      by: r.recordedBy?.fullName || '—'
    };
  });
  warning = data.loans.some(l => !l.type || !l.payments) ?
    'Some loan details are unavailable. Refresh before recording a payment.' : '';
  loans = data.loans.filter(l => l.loan_status !== 'Cancelled').map((l, index) => {
    const id = String(l.loanId),
      memberId = String(l.borrowerId || ''),
      date = dateOf(l.date || l.earliestDate || l.issueDate);
    const amount = number(l.amount ?? l.loanAmount),
      duration = parseInt(l.duration ?? l.agreedLoanDuration, 10);
    const waiting = l.loan_status === pending,
      ended = l.loan_status === 'Ended',
      flat = l.loanSystem === 'flat';
    const end = duration ? plusDays(date, 30 * duration) : '',
      age = days(date, today);
    let status = l.loan_status;
    if (flat && status === 'Ongoing') status = age >= 30 * Math.max(24, duration + 6) ? 'Bad' : age > 30 *
      duration + 7 ? 'Overdue' : status;
    const left = waiting || ended ? 0 : number(l.unclearedInterest),
      paid = waiting ? 0 : number(l.paid_interest);
    const principal = ended ? 0 : waiting ? amount : optional(l.principalLeft) ?? (number(l.amountLeft) -
      left);
    const cover = optional(l.interestCoveredByPoints);
    const rate = l.monthlyRate != null ? 100 * l.monthlyRate : l.rate != null && duration ? 100 * l.rate /
      duration : null;
    const payments = (l.payments || l.paymentHistory.map(([date, amount]) => ({
      date,
      amount
    }))).map((p, i) => ({
      id: p._id,
      index: i,
      amount: number(p.amount),
      received: number(p.amount) + Number(p.excessDeposit?.amount || 0),
      date: dateOf(p.date),
      locationId: objectId(p.location),
      location: account(p.location),
      by: p.updatedBy?.name || '—',
      capital: optional(p.principalPaid),
      interest: Array.isArray(p.interest) ? total(p.interest, 'amount') : optional(p.interestPaid),
      balance: optional(p.balanceAfter)
    }));
    return {
      id,
      index,
      memberId,
      member: person(memberId) || l.borrower || '—',
      date,
      amount,
      duration,
      end,
      status,
      flat,
      rate,
      waiting,
      ended,
      latest: eat(l.latestDate),
      type: l.type || '—',
      comment: l.comment || '',
      principal,
      left,
      paid,
      interest: paid + left,
      principalPaid: amount - principal,
      cover,
      balance: principal + left,
      payments,
      funding: (l.sources || []).map(f => account(f.id) + ' · ' + ugx(f.amount)).join(' / ') || '—'
    };
  });
  fund = Object.values(data.fund).flatMap(y => y.records.map(t => ({
    date: dateOf(t.date),
    name: t.name,
    kind: t.isOutflow ? 'Expense' : 'Income',
    amount: number(t.amount),
    reason: t.reason,
    location: t.account || '—'
  }))).sort(byDate);
}

const nav = $('#pages'),
  menu = $('#menu'),
  links = Array.from(nav.querySelectorAll('a'));
const scrolls = {},
  closed = new Set(innerWidth <= 790 ? ['filters1', 'filters2'] : []),
  expanded = new Set();
let page = 0,
  exportRows = [],
  exportName = '',
  version = 0,
  firstLoad = true;

function toggleMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  menu.innerHTML = icon(open ? 'x' : 'menu') + ' Menu';
}
menu.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => {
  if (e.target.closest('a')) toggleMenu(false)
});
document.addEventListener('click', e => {
  if (!e.target.closest('header') && nav.classList.contains('open')) toggleMenu(false);
  const button = e.target.closest('button[data-action]');
  if (button && !button.disabled) {
    const [key, ...args] = button.dataset.action.split(':');
    actions[key]?.(...args);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') toggleMenu(false)
});
document.addEventListener('click', e => {
  if (e.target.type === 'date' && e.target.showPicker) try {
    e.target.showPicker()
  } catch {}
});
document.addEventListener('toggle', e => {
  if (e.target.tagName !== 'DETAILS' || !e.target.id || !e.target.isConnected) return;
  const {
    id,
    open
  } = e.target;
  (open ? expanded : closed).add(id);
  (open ? closed : expanded).delete(id);
}, true);
const currentPage = () => Math.max(0, links.findIndex(a => a.hash === location.hash));

function markPage() {
  links.forEach((a, i) => {
    a.classList.toggle('on', i === page);
    a.setAttribute('aria-current', i === page ? 'page' : 'false')
  });
  document.title = 'GrowthSpring · ' + links[page].textContent;
}
window.onhashchange = () => {
  scrolls[page] = scrollY;
  page = currentPage();
  markPage();
  if (loaded) {
    render();
    window.scrollTo(0, scrolls[page] || 0)
  }
};
window.onpagehide = () => {
  main.hidden = true;
  modal.close()
};
window.onpageshow = e => {
  if (e.persisted) location.reload()
};

function render() {
  version++;
  exportName = links[page].textContent.trim();
  exportRows = [];
  main.innerHTML = [home, records, records, clubFund, reports, profits][page]();
  if (page === 4) loadReport();
  if (page === 5 && profitStep === 0) loadIncomeInterest();
}
async function reload() {
  if (loaded) {
    preview = null;
    if (profitStep === 1) profitStep = 0
  }
  loaded = false;
  version++;
  main.innerHTML = empty('Loading records…');
  try {
    loadRows(await api());
    if (firstLoad) {
      const latest = ledger().find(t => t.date <= today)?.date;
      if (latest && latest < filters[0].from) {
        const first = latest.slice(0, 7) + '-01';
        filters[0] = {
          from: first,
          to: plusDays(plusDays(first, 32).slice(0, 7) + '-01', -1)
        };
      }
      firstLoad = false;
    }
    loaded = true;
    render();
  } catch (err) {
    loaded = false;
    main.innerHTML =
      `<div class="panel pad stack" role="alert"><h2>Couldn’t load admin records</h2><p>${esc(err.message)}</p>${btn('Try again','reload','reset')}</div>`;
  }
}

function title(name, tools = '', download = true) {
  return `<div class="title"><h1>${name}</h1><div class="tools">${tools}${download?btn('Export','export','export'):''}</div></div>`;
}

function section(id, head, body, open = true, cls = 'monthly') {
  return `<details id="${id}" class="block ${cls}" ${(open?!closed.has(id):expanded.has(id))?'open':''}><summary>${head}${icon('down')}</summary>${body}</details>`;
}
const field = (name, label, value = '', type = 'text', limits = '', wide = false) =>
  `<label class="${wide?'wide':''}">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${limits} required></label>`;
const select = (name, label, items, value, wide = false) =>
  `<label class="${wide?'wide':''}">${label}<select name="${name}" required>${opts(items,value)}</select></label>`;
const picker = (key, label, value, max = today, min = '') =>
  `<label>${label}<input data-filter="${key}" type="date" value="${esc(value)}" max="${max}" min="${min}"></label>`;
const dateRange = f => `<div class="dates">${picker('from','From',f.from)}${picker('to','To',f.to)}</div>`;
const interval = (row, f) => (!f.from || row.date >= f.from) && (!f.to || row.date <= f.to);
const defaults = () => ({
  from: '',
  to: '',
  member: '',
  type: '',
  status: '',
  locationId: '',
  source: '',
  sort: 'Newest first',
  size: 20,
  index: 0
});
const filters = [{
  from: today.slice(0, 7) + '-01',
  to: today
}, defaults(), defaults(), {
  from: '',
  to: today
}];
const grouped = (rows, n) => {
  const groups = new Map();
  for (const row of rows) {
    const k = row.date.slice(0, n);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(row);
  }
  return Array.from(groups);
};

function ledger() {
  const rows = deposits.map(d => ({
    ...d,
    kind: 'Deposit',
    action: d.source === 'Excess Loan Payment' ? '' : 'deposit:' + d.index
  }));
  for (const l of loans.filter(l => !l.waiting)) {
    rows.push({
      member: l.member,
      kind: 'Loan issued',
      amount: -l.amount,
      date: l.date,
      location: l.funding
    });
    // Any excess on a payment is already a separate deposit.
    for (const p of l.payments) rows.push({
      ...p,
      member: l.member,
      kind: 'Loan payment',
      action: l.flat && p.id ? 'payment:' + l.index + ':' + p.index : ''
    });
  }
  return rows.sort(byDate);
}

function cash(rows) {
  const deposits = total(rows.filter(x => x.kind === 'Deposit'), 'amount'),
    payments = total(rows.filter(x => x.kind === 'Loan payment'), 'amount');
  const issued = -total(rows.filter(x => x.kind === 'Loan issued'), 'amount') || 0;
  return {
    deposits,
    payments,
    issued,
    inflow: deposits + payments,
    net: deposits + payments - issued
  };
}

function home() {
  const rows = ledger().filter(r => interval(r, filters[0])),
    c = cash(rows);
  const columns = ['Date', 'Transaction', 'Member', 'Cash location', 'Amount (UGX)'];
  exportRows = [columns, ...rows.map(t => [t.date, t.kind, t.member, t.location, t.amount]), ['Total inflow', '',
      '', '', c.inflow
    ],
    ['Loans issued', '', '', '', c.issued],
    ['Net cash flow', '', '', '', c.net]
  ];
  return title('Cash flow', dateRange(filters[0]) + btn('New entry', 'new', 'plus', 'primary')) +
    `<section class="panel">${stats([['Deposits',c.deposits,'coins','mint'],['Loan payments',c.payments,'credit'],['Total inflow',c.inflow,'in','mint'],['Loans issued',c.issued,'out','amber']])}</section>` +
    (rows.length ? grouped(rows, 7).map(([month, list]) => {
      const s = cash(list);
      return section('m' + month,
        `<h2>${monthText(month)}</h2><span class="count">${list.length} transactions</span><span class="right">Net &nbsp;${money(s.net,true)}</span>`,
        (list.length === rows.length ? '' :
          `<div class="subline"><span>Deposits <b>${fmt(s.deposits)}</b></span><span>Loan payments <b>${fmt(s.payments)}</b></span><span>Inflow <b>${fmt(s.inflow)}</b></span><span>Issued <b>${fmt(s.issued)}</b></span></div>`
          ) +
        table([...columns, ''], list.map(t => [shortDate(t.date), badge(t.kind, t.amount < 0 ? 'amber' : t
            .kind === 'Deposit' ? 'mint' : ''), esc(t.member), esc(t.location), money(t.amount, true), t
          .action ? ibtn('Edit ' + t.kind.toLowerCase(), t.action) : ''
        ]), [4]));
    }).join('') : empty('No transactions in this period.') + btn('Show all dates', 'reset', 'reset'));
}

function clubFund() {
  const f = filters[3],
    rows = fund.filter(r => interval(r, f));
  const signed = r => r.kind === 'Income' ? r.amount : -r.amount;
  const income = total(rows.filter(r => r.kind === 'Income'), 'amount'),
    net = total(rows, signed);
  const through = date => total(fund.filter(r => !date || r.date <= date), signed);
  const columns = ['Date', 'Type', 'Name', 'Reason', 'Account', 'Amount (UGX)'];
  exportRows = [columns, ...rows.map(r => [r.date, r.kind, r.name, r.reason, r.location, signed(r)]), ['Net', '',
      '', '', '', net
    ],
    ['Closing balance', '', '', '', '', through(f.to)]
  ];
  return title('Club Fund', dateRange(f) + btn('Add record', 'fund', 'plus', 'primary')) +
    '<div class="panel">' + stats([
      ['Income', income, 'in', 'mint'],
      ['Expenses', income - net, 'out', 'coral'],
      ['Net change', net, 'trend'],
      ['Closing balance', through(f.to), 'wallet', 'amber']
    ]) + '</div>' +
    (grouped(rows, 4).map(([y, list]) => {
      const inc = total(list.filter(r => r.kind === 'Income'), 'amount'),
        net = total(list, signed);
      return section('y' + y,
        `<h2>${y}</h2><span class="right">Balance &nbsp;${ugx(through(list[0].date))}</span>`,
        `<div class="subline"><span>Income <b>${fmt(inc)}</b></span><span>Expenses <b>${fmt(inc-net)}</b></span><span>Net <b>${fmt(net)}</b></span></div>` +
        table(columns, list.map(r => [shortDate(r.date), badge(r.kind, signed(r) > 0 ? 'mint' : 'coral'),
          esc(r.name), esc(r.reason), esc(r.location), money(signed(r), true)
        ]), [5]));
    }).join('') || empty());
}

function selectFilter(key, label, choices, f = filters[page]) {
  return `<label>${label}<select data-filter="${key}">${opts(choices,f[key])}</select></label>`;
}

function filterBar() {
  const f = filters[page],
    dep = page === 1;
  return `<div class="filters">
 <label>Member<input type="search" id="memberFilter" list="members" placeholder="All members" value="${esc(f.member)}"><datalist id="members">${opts(members.map(m=>m.label))}</datalist></label>
 ${picker('from','From',f.from)}${picker('to','To',f.to)}
 ${selectFilter('type',dep?'Account':'Loan type',all(dep?types:loanTypes))}
 ${dep?selectFilter('source','Source',all(sources)):selectFilter('status','Status',all(['Ongoing',pending,'Overdue','Bad','Ended']))}
 ${dep?selectFilter('locationId','Cash location',all(locationOptions())):''}
 ${selectFilter('sort','Sort by',['Newest first','Oldest first','Highest amount','Lowest amount'])}
 ${selectFilter('size','Per page',[20,50,100,500])}
 ${btn('Reset filters','reset','reset','bare')}</div>`;
}

function updateFilter(key, value) {
  const f = page === 4 ? report : filters[page];
  f[key] = value;
  f.index = 0;
  for (const [a, b] of [
      ['from', 'to'],
      ['dueFrom', 'dueTo']
    ]) {
    if (f[a] && f[b] && f[a] > f[b]) {
      const other = key === a ? b : a;
      f[other] = value;
      main.querySelector('[data-filter="' + other + '"]').value = value;
    }
  }
  if (page === 4) return loadReport();
  if (page === 1 || page === 2) $('#results').innerHTML = results();
  else render();
}
main.addEventListener('input', e => {
  if (e.target.id === 'memberFilter') updateFilter('member', e.target.value);
  if (e.target.closest('#income')) {
    preview = null;
    updateSummary()
  }
});
main.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.filter) updateFilter(el.dataset.filter, el.value);
  if (el.id === 'reportPicker') changeReport(el.value);
  if (el.dataset.choice) choose(+el.dataset.choice, el.value);
  if (el.id === 'allocationSort') {
    order = el.value;
    render()
  }
  if (el.id === 'investment') investment = el.value;
});

function records() {
  const dep = page === 1;
  return title(dep ? 'Deposits' : 'Loans', btn(dep ? 'Add deposit' : 'Request loan', dep ? 'deposit' : 'request',
      'plus', 'primary')) +
    `<section class="panel" style="margin:0;border-bottom-left-radius:0;border-bottom-right-radius:0;border-bottom:0"><details id="filters${page}" ${closed.has('filters'+page)?'':'open'}><summary>${icon('filter')}Filter &amp; sort${icon('down')}</summary>${filterBar()}</details></section><div id="results">${results()}</div>`;
}

function filterSummary(rows, dep) {
  const columns = dep ? ['Account', 'Savers', 'Total (UGX)', 'Deposits', 'Average (UGX)'] : ['Status', 'Members',
    'Loans', 'Principal', 'Principal paid', 'Principal left', 'Total interest', 'Interest paid',
    'Interest left', 'Amount left'
  ];

  function row(label, list) {
    const amount = total(list, 'amount');
    if (dep) return [label, distinct(list), fmt(amount), list.length, fmt(list.length ? Math.round(amount / list
      .length) : 0)];
    return [label, distinct(list), list.length, fmt(amount), ...['principalPaid', 'principal', 'interest', 'paid',
      'left', 'balance'
    ].map(k => label === pending ? '—' : fmt(total(list, k)))];
  }
  const parts = dep ? types : ['Ongoing', 'Ended', pending];
  const groups = parts.map(k => row(k, rows.filter(r => dep ? r.type === k : k === 'Ongoing' ? !r.waiting && !r
    .ended : r.status === k)));
  return `<details class="filterTop" id="totals${page}" ${closed.has('totals'+page)?'':'open'}>
 <summary>${icon('reports')}Filter summary <span class="count">UGX</span>${icon('down')}</summary>
 ${table(columns,groups,[1,2,3,4,5,6,7,8,9],row(dep?'All deposits':'All issued',rows.filter(r=>!r.waiting)))}</details>`;
}

function results() {
  const dep = page === 1,
    f = filters[page],
    chosen = members.find(m => m.label === f.member);
  const rows = (dep ? deposits : loans).filter(r => interval(r, f) &&
    (chosen ? r.memberId === chosen.id : r.member.toLowerCase().includes(f.member.trim().toLowerCase())) &&
    (!f.status || r.status === f.status || (f.status === 'Ongoing' && !r.waiting && !r.ended)) && ['type',
      'source', 'locationId'
    ].every(k => !f[k] || r[k] === f[k]));
  rows.sort((a, b) => ({
    'Newest first': byDate(a, b),
    'Oldest first': byDate(b, a),
    'Highest amount': b.amount - a.amount,
    'Lowest amount': a.amount - b.amount
  })[f.sort] || a.index - b.index);
  const last = Math.max(0, Math.ceil(rows.length / f.size) - 1);
  f.index = Math.min(last, f.index);
  const from = f.index * f.size,
    visible = rows.slice(from, from + Number(f.size));
  const pager = last ?
    `<div class="actions"><button data-action="move:-1" ${f.index?'':'disabled'}>Previous</button><button data-action="move:1" ${f.index<last?'':'disabled'}>Next</button></div>` :
    '';
  const columns = ['Member', 'Date', 'Amount (UGX)', 'Account', 'Source', 'Cash location', 'Recorded by'];
  exportRows = dep ? [columns, ...rows.map(d => [d.member, d.date, d.amount, d.type, d.source, d.location, d.by]),
    ['Total', '', total(rows, 'amount')]
  ] : [
    ['Member', 'Date', 'Status', 'Type', 'Duration (months)', 'Principal', 'Principal paid', 'Principal left',
      'Total interest', 'Interest paid', 'Interest left', 'Amount left',
      'Legacy interest covered by points (UGX)', 'Comment'
    ],
    ...rows.map(l => [l.member, l.date, l.status, l.type, l.duration, l.amount, ...(l.waiting ? Array(6).fill(
        '') : [l.principalPaid, l.principal, l.interest, l.paid, l.left, l.balance]), l.flat || l.ended || l
      .waiting || l.type !== 'Standard' ? '' : l.cover ?? '', l.comment
    ])
  ];
  let content = '';
  if (dep) {
    const groups = f.sort.includes('amount') ? [
      ['All', visible]
    ] : grouped(visible, 7);
    for (const [key, list] of groups) {
      if (!list.length) continue;
      const matched = key === 'All' ? rows : rows.filter(d => d.date.startsWith(key));
      const info = matched.length > list.length ? ' · ' + list.length + ' of ' + matched.length + ' records' : '';
      content += section('dep' + key,
        `<h2>${key==='All'?'Deposits':monthText(key)}</h2><span class="count">${distinct(matched)} savers${info}</span><span class="right">${ugx(total(matched,'amount'))}</span>`,
        table([...columns, ''], list.map(d => [`<b>${esc(d.member)}</b>`, shortDate(d.date), fmt(d.amount),
          badge(d.type, d.type === types[0] ? 'mint' : ''), esc(d.source), esc(d.location), esc(d.by), d
          .source === 'Excess Loan Payment' ? '' : ibtn('Edit deposit', 'deposit:' + d.index)
        ]), [2]));
    }
  } else content = visible.map(loanCard).join('');
  return `<div class="panel" style="border-radius:0 0 16px 16px;border-top:0">${filterSummary(rows,dep)}</div>
 ${!dep&&warning?'<p class="notice">'+warning+'</p>':''}<div class="between caption"><h2>${rows.length} ${dep?'deposits':'loans'}</h2>
 ${last?`<span class="muted">${from+1}–${from+visible.length} of ${rows.length}</span>`:''}${pager}</div>${content||empty()}${pager}`;
}

function loanCard(l) {
  const head = `<div class="lender"><b>${esc(l.member)}</b>${badge(l.status,l.ended?'mint':l.waiting?'amber':l.status==='Ongoing'?'':'coral')}<small class="phone">${ugx(l.amount)}</small></div>
 <div class="issued"><small>Principal</small><b>${fmt(l.amount)}</b></div>
 <div class="repay"><small>${l.waiting?'Requested':'Amount left'}</small><b>${fmt(l.balance)}</b></div>
 <div class="loanDate"><small>${l.waiting?'Requested for':'Loan date'}</small>${shortDate(l.date)}</div>
 <div class="term"><small>Duration</small>${l.duration} months</div>`;
  const items = [
    ['Duration', l.duration + ' months'],
    ['Monthly rate', l.rate == null ? '—' : +l.rate.toFixed(4) + '%']
  ];
  if (l.waiting) items.push(['Latest date', shortDate(l.latest)]);
  else {
    items.push(['Principal paid', ugx(l.principalPaid)], ['Principal left', ugx(l.principal)], ['Interest paid',
      ugx(l.paid)
    ], ['Interest left', ugx(l.left)], ['Maturity', shortDate(l.end)]);
    if (!l.ended && !l.flat && l.type === 'Standard' && l.cover != null) items.push(['Covered by points', ugx(l
      .cover)]);
  }
  const options = l.waiting ? btn('Cancel request', 'cancel:' + l.index, '', 'danger') + btn('Approve',
      'approve:' + l.index, '', 'primary') :
    l.ended ? '' : btn('Add payment', 'payment:' + l.index, 'plus', 'primary');
  const history = table(['Date', 'Received', 'Principal', 'Interest', 'Excess deposit', 'Cash location',
      'Recorded by', ''
    ],
    l.payments.map(p => [shortDate(p.date), fmt(p.received), fmt(p.capital), fmt(p.interest), fmt(p.received - p
      .amount), esc(p.location), esc(p.by), l.flat && p.id ? ibtn('Edit payment', 'payment:' + l.index +
      ':' + p.index) : '']), [1, 2, 3, 4]);
  const body =
    `<div class="pad stack">
 <div class="between wrap"><h3>${l.type==='Standard'?(l.flat?'Standard · Flat':'Standard · Legacy'):esc(l.type)} · #${esc(l.id.slice(-7))}</h3><div class="tools">${options}</div></div>
 <div class="detailsGrid">${items.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
 ${l.waiting?'':`<p>Funding &nbsp; ${esc(l.funding)}</p>`}
 <div class="note"><small>Comment</small>${esc(l.comment)||'—'}</div>
 ${l.waiting?'':'<h3>Payment history</h3>'+(l.payments.length?history:'<p class="muted">No payments yet.</p>')}</div>`;
  return section('loan' + esc(l.id), head, body, false, 'loan');
}

const amountField = (value = '', label = 'Amount (UGX)') => field('amount', label, value, 'number',
  'min="1" max="999999999999" step="1"');
const dateField = (date = today, min = '2020-01-02', label = 'Date') => field('date', label, date, 'date',
  `min="${min}" max="${today}"`);
const accountField = id => select('location', 'Cash location', all(locationOptions(), 'Select account'), id ||
'');
const memberField = () => select('member', 'Member', all(memberOptions(), 'Select a member'), '', true);
const uuid = () => typeof crypto.randomUUID === 'function' ? crypto.randomUUID() :
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const n = crypto.getRandomValues(new Uint8Array(1))[0] & 15;
    return (c === 'x' ? n : (n & 3) | 8).toString(16);
  });
let saving = false;
modal.oncancel = e => {
  if (saving) e.preventDefault()
};

function dialog(name, body, save, onSave) {
  $('#heading').textContent = name;
  editor.innerHTML = body + '<p id="formError" role="alert"></p>' + (save ?
    `<div class="actions">${btn('Back','close')}<button class="primary" type="submit">${save}</button></div>` :
    '');
  editor.oninput = null;
  editor.onchange = null;
  editor.onsubmit = async event => {
    event.preventDefault();
    if (saving || !onSave) return;
    const data = Object.fromEntries(new FormData(editor));
    if (data.amount) data.amount = number(data.amount);
    const submit = editor.querySelector('[type=submit]');
    saving = true;
    submit.disabled = true;
    submit.textContent = 'Submitting…';
    $('#formError').textContent = '';
    try {
      const message = await onSave(data);
      modal.close();
      const y = scrollY;
      await reload();
      if (loaded) window.scrollTo(0, y);
      toast(message || 'Saved');
    } catch (err) {
      $('#formError').textContent = err.message + (err.status >= 500 || err instanceof TypeError ?
        ' Verify the record before retrying.' : '');
    } finally {
      saving = false;
      submit.disabled = false;
      submit.textContent = submit.dataset.next || save
    }
  };
  if (!modal.open) modal.showModal();
}

function newEntry() {
  dialog('New entry',
    `<div class="fields">${btn('Deposit','deposit','coins')}${btn('Loan request','request','credit')}${btn('Loan payment','chooseLoan','wallet')}${btn('Club Fund','fund','cash')}</div>`
    );
}

function chooseLoan() {
  const rows = loans.filter(l => !l.waiting && !l.ended).sort(byDate);
  if (!rows.length) return dialog('Record payment', empty('No ongoing loans.'));
  dialog('Record payment', select('loan', 'Loan', all(rows.map(l => [l.index,
    `${l.member} · ${shortDate(l.date)} · ${ugx(l.balance)} · #${l.id.slice(-6)}`
  ]), 'Select loan'), ''), 'Continue');
  editor.onsubmit = e => {
    e.preventDefault();
    paymentForm(editor.elements.loan.value)
  };
}

function depositForm(index) {
  const d = deposits[index],
    id = uuid();
  const who = d ? `<p class="wide note">${esc(d.member)} · ${esc(d.type)} · ${esc(d.source)}</p>` :
  memberField() + select('type', 'Account', types) + select('source', 'Source', sources.filter(x => x !==
      'Excess Loan Payment'));
  dialog(d ? 'Edit deposit' : 'Add deposit',
    `<div class="fields">${who}${amountField(d?.amount)}${dateField(d?.date)}${accountField(d?.locationId)}</div>`,
    d ? 'Save changes' : 'Record deposit', async data => {
      const location = lookup(accounts, data.location);
      const cashLocation = {
        _id: location.id,
        name: location.name
      };
      const {
        date,
        amount
      } = data;
      if (d) {
        const patch = {
          amount,
          date,
          cashLocationToAdd: cashLocation
        };
        if (d.locationId) patch.cashLocationToDeduct = {
          _id: d.locationId,
          name: d.location
        };
        await api('/deposits/' + encodeURIComponent(d.id), 'PUT', patch);
        return 'Deposit updated';
      }
      await api('/deposits', 'POST', {
        _id: id,
        depositor: {
          _id: data.member,
          fullName: person(data.member)
        },
        date,
        amount,
        type: data.type,
        source: data.source,
        cashLocation
      });
      return 'Deposit recorded';
    });
}

function fundForm() {
  dialog('Add Club Fund record', `<div class="fields">${select('kind','Type',['Income','Expense'])}${dateField()}
 ${field('name','Name','','text','maxlength="80"',true)}${field('reason','Reason','','text','maxlength="160"',true)}
 ${amountField()}${accountField()}</div>`, 'Save record', async d => {
    if (!d.name.trim() || !d.reason.trim()) throw Error('Enter a name and reason.');
    await api('/fund-transactions', 'POST', {
      transaction_type: d.kind,
      name: d.name.trim(),
      reason: d.reason.trim(),
      account: d.location,
      date: d.date,
      amount: d.amount
    });
    return 'Club Fund record saved';
  });
}

function loanForm() {
  dialog('Request loan', `<div class="fields">${memberField()}${select('type','Loan type',loanTypes,undefined,true)}
 ${amountField('','Principal (UGX)')}${field('duration','Duration (months)',6,'number','min="1" max="24"')}
 ${field('date','Earliest date',today,'date')}${field('latest','Latest date',today,'date')}
 <label class="wide">Comment<textarea name="comment" maxlength="500" rows="2"></textarea></label>
 <div class="wide note" id="terms">Enter the member and principal to check the terms.</div></div>`,
    'Submit request', async d => {
      if (d.date > d.latest) throw Error('Check the date range.');
      await api('/loans/initiate', 'POST', {
        borrowerId: d.member,
        loanType: d.type,
        amount: d.amount,
        duration: +d.duration,
        earliestDate: d.date,
        latestDate: d.latest,
        comment: d.comment.trim()
      });
      return 'Loan request submitted';
    });
  let delay, revision = 0;
  const terms = $('#terms');
  editor.oninput = () => {
    const d = Object.fromEntries(new FormData(editor)),
      current = ++revision;
    clearTimeout(delay);
    if (d.type !== 'Standard' || !d.member || !(+d.amount > 0 && +d.duration > 0)) {
      terms.textContent = d.type !== 'Standard' ? 'Interest-free loan' :
        'Enter the member and principal to check the terms.';
      return;
    }
    terms.textContent = 'Checking terms…';
    delay = setTimeout(async () => {
      if (!terms.isConnected || !modal.open) return;
      try {
        const q = await api('/loans/standard/quote/' + d.member + '?' + new URLSearchParams({
          amount: d.amount,
          duration: d.duration
        }));
        if (current === revision) terms.textContent =
          `Available ${ugx(q.availableLimit)} · Monthly rate ${+(q.monthlyRate*100).toFixed(4)}%\nTotal interest ${ugx(q.totalInterest)} · Total repayment ${ugx(q.totalRepayment)}${q.eligible?'':'\nOutside the available limit or points balance.'}`;
      } catch {
        if (current === revision) terms.textContent =
          'A live quote is unavailable. Eligibility will be checked when you submit.'
      }
    }, 400);
  };
}

function cancelLoan(index) {
  const l = loans[index];
  dialog('Cancel request?', `<p>${esc(l.member)} · ${ugx(l.amount)}</p>`, 'Cancel request', async () => {
    await api('/loans/cancel/' + l.id, 'POST', {});
    return 'Request cancelled';
  });
}

function approve(index) {
  const l = loans[index];
  let confirmationToken;
  dialog('Approve loan', `<div class="note">${esc(l.member)} · ${ugx(l.amount)} · ${l.duration} months</div>
 <h3>Funding sources</h3><div class="fields">${accounts.map((a,i)=>field('fund'+i,esc(a.name),0,'number','min="0"')).join('')}</div>
 <p id="difference"></p><p id="confirmTerms" hidden></p>`, 'Approve loan', async d => {
    const funding = accounts.map((a, i) => ({
      id: a.id,
      amount: +d['fund' + i]
    })).filter(x => x.amount);
    if (total(funding, 'amount') !== l.amount) throw Error('Funding must equal the principal.');
    try {
      await api('/loans/approve/' + l.id, 'POST', {
        sources: funding,
        confirmationToken
      })
    } catch (err) {
      if (err.status === 409 && err.data?.requiresConfirmation) {
        const q = err.data.quote;
        confirmationToken = err.data.confirmationToken;
        $('#confirmTerms').hidden = false;
        $('#confirmTerms').textContent =
          `Revised monthly rate ${+(q.monthlyRate*100).toFixed(4)}% · Total repayment ${ugx(q.totalRepayment)} · Points ${fmt(q.pointsRequired)}`;
        editor.querySelector('[type=submit]').dataset.next = 'Approve revised terms';
      }
      throw err;
    }
    if (filters[2].status === pending) filters[2].status = '';
    return 'Loan approved';
  });
  editor.oninput = () => $('#difference').textContent = 'Unallocated · ' + ugx(l.amount - total([...editor
    .querySelectorAll('input')
  ], i => +i.value));
  editor.oninput();
}

function paymentForm(index, paymentIndex) {
  const l = loans[index],
    p = l.payments[paymentIndex],
    reference = uuid();
  dialog(p ? 'Edit loan payment' : 'Add payment', `<div class="note">${esc(l.member)} · Loan #${esc(l.id.slice(-7))}
Amount left <b>${ugx(l.balance)}</b></div>
 <div class="fields">${amountField(p?.received)}${dateField(p?.date,l.date,'Payment date')}${accountField(p?.locationId)}
 ${p?field('reason','Reason for correction','','text','maxlength="180"',true):''}</div>`, p ? 'Save correction' :
    'Record payment', async d => {
      const body = {
        paymentAmount: d.amount,
        cashLocationId: d.location,
        paymentDate: d.date
      };
      if (p) {
        if (!d.reason.trim()) throw Error('Enter the reason for correcting this payment.');
        await api('/loans/' + l.id + '/payments/' + p.id, 'PATCH', {
          ...body,
          reason: d.reason.trim()
        });
        return 'Payment corrected';
      }
      await api('/loans/payment/' + l.id, 'POST', {
        ...body,
        reference
      });
      return 'Payment recorded';
    });
}

const reportNames = ['Portfolio', 'Interest by loan', 'Payments', 'Member performance', 'Projections', 'Monthly interest'];
const reportOrder = [0, 5, 1, 2, 3, 4];
const paths = ['portfolio', 'interest', 'payments', 'performance', 'projections'];
const report = {
  tab: 0,
  member: '',
  from: firstOfYear,
  to: today,
  asOf: today,
  dueFrom: '',
  dueTo: ''
};

function tabs(items, active, action, order = items.map((_, i) => i)) {
  return `<div class="tabs">${order.map(i=>btn(items[i],action+':'+i,'',i===active?'on':'')).join('')}</div>`;
}

function changeReport(i) {
  report.tab = +i;
  render()
}

function reports() {
  const {
    tab
  } = report;
  let controls = selectFilter('member', 'Member', all(memberOptions(), 'All members'), report);
  controls += [1, 2, 5].includes(tab) ? picker('from', 'From', report.from) + picker('to', 'To', report.to) :
    picker('asOf', 'As of', report.asOf);
  if (tab === 4) controls += picker('dueFrom', 'Due from', report.dueFrom, '') + picker('dueTo', 'Due to', report
    .dueTo, '');
  return title('Reports') +
    `<select class="reportPicker" id="reportPicker" aria-label="Report">${opts(reportOrder.map(i=>[i,reportNames[i]]),tab)}</select>` +
    tabs(reportNames, tab, 'report', reportOrder) +
    `<div class="panel pad flex wrap reportFilters">${controls}</div><div id="reportBody"></div>`;
}

function currentMembers(rows) {
  const groups = new Map();
  for (const l of rows.filter(l => !l.ended && !l.waiting)) {
    const key = l.memberId || l.member;
    const member = groups.get(key) || {
      memberName: l.member,
      numberOfLoans: 0,
      totalPrincipal: 0,
      paidPrincipal: 0,
      outstandingPrincipal: 0,
      outstandingInterest: 0
    };
    member.numberOfLoans++;
    member.totalPrincipal += l.amount;
    member.paidPrincipal += l.principalPaid;
    member.outstandingPrincipal += l.principal;
    member.outstandingInterest += l.left;
    groups.set(key, member);
  }
  return Array.from(groups.values());
}
async function monthlyInterest({from, to, member}) {
  if (!from || !to || from > to || to > today) throw Error('Choose a start and end date through today.');
  const query = new URLSearchParams({periodStart: from, periodEnd: to});
  if (member) query.set('userId', member);
  const data = await api('/loans/reports/monthly-interest?' + query);
  const {months, totals} = data;
  if (!Array.isArray(data.carried) || !Array.isArray(data.issues) || !Array.isArray(data.review) ||
      !Array.isArray(months) || !totals || data.issues.length !== data.review.length)
    throw Error('Monthly interest is unavailable. Refresh and try again.');
  if (months[0]?.from !== from || months[months.length - 1]?.to !== to ||
      months.some((m, i) => m.legacy + m.flat !== m.total || (i && plusDays(months[i-1].to, 1) !== m.from)) ||
      ['legacy', 'flat', 'total'].some(k => !Number.isSafeInteger(totals[k]) || total(months, k) !== totals[k])) {
    throw Error('Incomplete loan charges. Refresh before using these figures.');
  }
  return data;
}

function reviewNotice(data) {
  if (!data.review.length) return '';
  const rows = data.issues.map(s => [esc(person(s.memberId) || '—'), esc(s.id), esc(s.reason)]);
  return `<details class="block"><summary>Excluded loans · ${rows.length} ${icon('down')}</summary>
    ${table(['Member', 'Loan reference', 'Reason'], rows)}</details>`;
}

function earlierLoans(data) {
  if (!data.carried.length) return '';
  const rows = data.carried.map(c => [esc(person(c.memberId) || '—'), '#' + esc(c.id.slice(-7)),
    shortDate(c.date), c.system === 'flat' ? 'Flat-rate' : 'Legacy', fmt(c.total)]);
  return `<details class="block"><summary class="wrap">Loans carried forward · ${rows.length}
    <span class="right">${ugx(total(data.carried, 'total'))}</span>${icon('down')}</summary>
    ${table(['Member', 'Loan', 'Issued', 'Type', 'Interest in period'], rows, [4])}</details>`;
}

function showMonthly(data, r) {
  const columns = ['Month', 'Legacy', 'Flat-rate', 'Total'];
  const rows = data.months.map(m => [monthText(m.month), m.legacy, m.flat, m.total]);
  const foot = [data.review.length ? 'Subtotal' : 'Total', data.totals.legacy, data.totals.flat, data.totals.total];
  exportName = 'Monthly interest ' + r.from + ' to ' + r.to + (r.member ? ' · ' + person(r.member) : '');
  exportRows = [columns, ...rows, foot];
  if (data.review.length) exportRows.push(...data.issues.map(s =>
    ['Excluded loan', person(s.memberId) || '', s.id, s.reason]));
  const display = row => row.map((v, i) => i ? fmt(v) : esc(v));
  const use = !r.member && !data.review.length ? btn('Use in Profits', 'useInterest', 'trend', 'primary') : '';
  return `<div class="panel charges"><div class="pad between wrap"><div><h2>Interest charged · UGX</h2>
    <small>${shortDate(r.from)} – ${shortDate(r.to)}</small></div>${use}</div>
    ${data.review.length ? '<div class="pad">'+reviewNotice(data)+'</div>' : ''}
    ${table(columns, rows.map(display), [1, 2, 3], display(foot))}</div>${earlierLoans(data)}`;
}

async function reportData(r) {
  if (r.tab === 5) return monthlyInterest(r);
  const {
    tab,
    member,
    from,
    to,
    asOf,
    dueFrom,
    dueTo
  } = r;
  const args = new URLSearchParams();
  if (member) args.set('userId', member);
  if (tab === 1 || tab === 2) {
    if (from) args.set('periodStart', from);
    if (to) args.set('periodEnd', to);
  } else args.set('asOf', asOf || today);
  if (tab === 4) {
    if (dueFrom) args.set('periodStart', dueFrom);
    if (dueTo) args.set('periodEnd', dueTo);
  }
  const subset = loans.filter(l => !member || l.memberId === member);
  if ((tab === 0 || tab === 3) && (!asOf || asOf === today)) return {
    members: currentMembers(subset)
  };
  try {
    return await api('/loans/reports/' + paths[tab] + '?' + args)
  } catch (e) {
    if (e.status !== 404) throw e;
    if (tab === 1) {
      const legacy = await api('/loans/reports/uncleared-interest?asOf=' + (to || today));
      return {
        legacy: legacy.filter(x => !member || String(x.memberId) === member)
      };
    }
    if (tab === 2) return subset.flatMap(l => l.payments.filter(p => interval(p, r)).map(p => ({
      date: p.date,
      loanId: l.id,
      borrower: {
        name: l.member
      },
      location: p.locationId,
      principalPaid: p.capital,
      interestPaid: p.interest,
      received: p.received
    })));
    throw Error('This report is unavailable for the selected period.');
  }
}
async function loadReport() {
  const revision = ++version,
    body = $('#reportBody'),
    r = {
      ...report
    };
  exportRows = [];
  body.innerHTML = empty('Loading report…');
  try {
    const data = await reportData(r);
    if (revision !== version) return;
    const tab = r.tab;
    if (tab === 5) {
      body.innerHTML = showMonthly(data, r);
      return;
    }
    let columns, rows, numeric, details = '',
      metrics;
    const label = row => [person(row.borrowerId) || row.borrower?.name || row.borrower?.fullName || loans.find(
      l => l.id === String(row.loanId))?.member || '—', '#' + String(row.loanId).slice(-7)].join(' · ');
    if (tab === 0 || tab === 3) {
      columns = ['Member', 'Loans', 'Principal', 'Principal paid', 'Principal left', 'Interest left',
        'Amount left'
      ];
      rows = (data.members || data).map(m => [m.memberName, +m.numberOfLoans, +m.totalPrincipal, +m
        .paidPrincipal, +m.outstandingPrincipal, +m.outstandingInterest, +m.outstandingPrincipal + (+m
          .outstandingInterest)
      ]);
      rows.sort((a, b) => b[6] - a[6]);
      numeric = [1, 2, 3, 4, 5, 6];
      metrics = [1, 4, 5, 6];
      if (tab === 3) {
        columns.push('Principal repaid');
        rows.forEach(row => row.push(row[2] ? (row[3] * 100 / row[2]).toFixed(1) + '%' : '—'));
        rows.sort((a, b) => parseFloat(a[7]) - parseFloat(b[7]));
      }
    } else if (tab === 1 && data.legacy) {
      columns = ['Member', 'Gross interest', 'Covered by points', 'Current unpaid', 'Excluded', 'Uncleared'];
      rows = data.legacy.map(m => [m.memberName, m.grossUnclearedInterest, m.interestCoveredByPoints, m
        .currentUnclearedInterest, m.currentUnclearedInterest - m.totalUnclearedInterest, m
        .totalUnclearedInterest
      ]);
      numeric = [1, 2, 3, 4, 5];
      metrics = [1, 2, 3, 5];
      details = 'As of ' + shortDate(r.to || today);
    } else if (tab === 1) {
      columns = ['Member · Loan', 'Charged', 'Earned', 'Collected', 'Distributable', 'Unpaid interest',
        'Projected'
      ];
      rows = data.rows.map(x => [label(x), x.charged, x.earned, x.collected, x.distributable, x
        .unpaidContractual, x.projected
      ]);
      numeric = [1, 2, 3, 4, 5, 6];
      metrics = [1, 2, 3, 4];
      details = 'Flat-rate loans' + (data.excluded?.length ? ' · ' + data.excluded.length + ' excluded' : '');
    } else if (tab === 2) {
      columns = ['Date', 'Member · Loan', 'Cash location', 'Principal paid', 'Interest paid', 'Received'];
      rows = data.map(p => [dateOf(p.date), label(p), account(p.location), optional(p.principalPaid), optional(p
        .interestPaid), number(p.received)]).sort((a, b) => b[0].localeCompare(a[0]));
      numeric = [3, 4, 5];
      metrics = [3, 4, 5];
      if (rows.some(r => r[3] == null || r[4] == null)) details =
        'Some payments have no recorded split.';
    } else {
      columns = ['Maturity', 'Member · Loan', 'Status', 'Principal left', 'Interest left', 'Expected payment',
        'Future earnings'
      ];
      rows = data.map(x => [dateOf(x.dueDate), label(x), x.pastMaturity ? 'Past maturity' : 'Upcoming', x
        .principal, x.interest, x.expectedPayment, x.remainingEarnings
      ]);
      numeric = [3, 4, 5, 6];
      metrics = numeric;
    }
    const foot = columns.map((c, i) => i === 0 ? 'Total' : numeric.includes(i) ? rows.some(row => row[i] ==
      null) ? '—' : total(rows, row => row[i]) : '');
    const display = row => row.map((v, i) => numeric.includes(i) ? v === '—' ? v : fmt(v) : esc(v));
    const shown = rows.map(row => {
      const cells = display(row);
      if (tab === 2 || tab === 4) cells[0] = shortDate(row[0]);
      if (tab === 3) cells[7] +=
        `<div class="progress"><div style="width:${Math.max(0,Math.min(100,parseFloat(row[7])||0))}%"></div></div>`;
      if (tab === 4) cells[2] = badge(row[2], row[2] === 'Upcoming' ? 'mint' : 'coral');
      return cells;
    });
    exportName = data.legacy ? 'Uncleared interest' : reportNames[tab];
    exportRows = [columns, ...rows, foot];
    body.innerHTML = `<div class="panel">${stats(metrics.map((k,i)=>[columns[k],foot[k],['credit','trend','cash','coins'][i],['','amber','','mint'][i]]))}</div>
   <div class="panel"><div class="pad"><h2>${exportName} <span class="count"> · UGX</span></h2>${details?'<small>'+esc(details)+'</small>':''}</div>
   ${table(columns,shown,numeric,rows.length?display(foot):null)}</div>`;
  } catch (err) {
    if (revision === version) body.innerHTML = empty(esc(err.message)) + btn('Retry', 'retry', 'reset')
  }
}

const profit = {
  from: firstOfYear,
  to: plusDays(today, -1),
  tax: 20,
  sources: [],
  interest: null
};
let profitStep = 0,
  preview = null,
  historyRun = null,
  historyDate = firstOfYear,
  order = 'Units',
  investment = '';

function useInterest() {
  if (report.member) return;
  profit.from = report.from;
  profit.to = report.to;
  preview = null;
  profitStep = 0;
  scrolls[5] = 0;
  location.hash = 'profits';
}

let interestRequest = 0;
async function loadIncomeInterest() {
  const target = $('#loanIncome');
  const request = ++interestRequest;
  version++;
  preview = null;
  profit.interest = null;
  target.textContent = 'Loading loan interest…';
  $('#payout').innerHTML = incomeSummary();
  try {
    const data = await monthlyInterest(profit);
    if (request !== interestRequest || !target.isConnected) return;
    if (data.review.length) {
      target.innerHTML = reviewNotice(data);
      return;
    }
    const {legacy, flat, total} = data.totals;
    profit.interest = {legacy, flat};
    target.innerHTML = `<div class="between"><span>Legacy</span><b>${ugx(legacy)}</b></div>
      <div class="between"><span>Flat-rate</span><b>${ugx(flat)}</b></div>
      <div class="between"><b>Interest charged</b><b>${ugx(total)}</b></div>`;
    $('#payout').innerHTML = incomeSummary();
  } catch (e) {
    if (target.isConnected && request === interestRequest)
      target.innerHTML = esc(e.message) + btn('Retry', 'refreshIncome', 'reset', 'bare');
  }
}

function switchProfit(i) {
  if (+i === 1 && !preview) {
    if (profitStep !== 0) {
      profitStep = 0;
      render()
    }
    if ($('#income').reportValidity()) makePreview();
    return;
  }
  profitStep = +i;
  render();
  window.scrollTo(0, 0);
}

function incomeSummary() {
  if (!profit.interest) return '<h2>Distribution summary</h2><div class="between"><span>Total income</span><b>—</b></div>';
  const gross = profit.interest.legacy + profit.interest.flat + total(profit.sources, s => Math.round(+s.amount * 100)) / 100;
  const tax = Math.round(gross * Number(profit.tax) / 100);
  return `<h2>Distribution summary</h2><div class="between"><span>Total income</span><b>${fmt(gross)}</b></div>
 <div class="between"><span>Club tax (${fmt(profit.tax)}%)</span><b>${fmt(tax)}</b></div><hr>
 <div><small>Available for distribution</small><strong>${ugx(Math.round(gross)-tax)}</strong></div>
 <button class="gold" type="submit">${icon('users')}Preview allocation</button><p id="profitError" role="alert"></p>`;
}

function updateSummary() {
  version++;
  const data = new FormData($('#income'));
  const periodChanged = profit.from !== data.get('from') || profit.to !== data.get('to');
  profit.from = data.get('from');
  profit.to = data.get('to');
  profit.tax = data.get('tax');
  profit.sources.forEach((s, i) => {
    s.name = data.get('name' + i);
    s.amount = data.get('amount' + i)
  });
  if (periodChanged) return loadIncomeInterest();
  $('#payout').innerHTML = incomeSummary();
}

function editSources(i) {
  if (+i === -1) profit.sources.push({
    name: '',
    amount: ''
  });
  else profit.sources.splice(+i, 1);
  preview = null;
  render();
}

function incomePage() {
  return `<form class="profitGrid" id="income"><div class="panel"><div class="pad stack"><h2>Reporting period</h2>
 <div class="fields">${field('from','Start date',profit.from,'date','max="'+today+'"')}${field('to','End date',profit.to,'date','max="'+today+'"')}</div></div>
 <div class="pad stack"><div class="between wrap"><h2>Loan interest</h2>${btn('Refresh','refreshIncome','reset','bare')}</div>
 <div class="note" id="loanIncome" aria-live="polite"></div></div>
 <div class="pad stack"><h2>Other income</h2>
 ${profit.sources.map((s,i)=>`<div class="income">${field('name'+i,'Source',s.name,'text','maxlength="80"')}
 ${field('amount'+i,'Amount (UGX)',s.amount,'number','step="0.01" min="0" max="999999999999"')}
 ${ibtn('Remove source','source:'+i,'x')}</div>`).join('')}
 <div class="between wrap">${btn('Add source','source:-1','plus','bare')}${field('tax','Club tax (%)',profit.tax,'number','min="0" max="100" step="0.000001" style="width:120px"')}</div></div></div>
 <div class="panel pad payout stack" id="payout">${incomeSummary()}</div></form>`;
}

function allocationData(data, input) {
  const rows = data.members.map((m, i) => ({
    i,
    id: m.memberId,
    member: m.memberName,
    amount: number(m.amount),
    units: number(m.units),
    earnings: number(m.earnings),
    share: Number(m.ownershipPercentage).toFixed(3) + '%',
    choice: m.profitStatus || '',
    reconciled: m.reconciled
  }));
  if (total(rows, 'earnings') !== data.amountForDistribution) throw Error(
    'The allocation does not match the distribution total.');
  return {
    input,
    rows,
    from: data.startDate,
    to: data.endDate,
    net: data.amountForDistribution,
    tax: data.clubTax,
    gross: data.totalProfit,
    sources: data.incomeSources,
    units: data.totalUnits,
    id: data.previewId,
    canApply: data.canApply === true,
    distributionEnabled: data.distributionEnabled,
    openStart: data.openStart
  };
}
async function makePreview() {
  const form = $('#income');
  if (!form || !profit.interest || !form.reportValidity() || form.querySelector('[type=submit]').disabled) return;
  const revision = ++version;
  const input = {
    startDate: profit.from,
    endDate: profit.to,
    taxRate: +(+profit.tax / 100).toFixed(8),
    loanInterest: profit.interest,
    incomeSources: profit.sources.map(s => ({
      name: s.name.trim(),
      amount: +s.amount
    }))
  };
  try {
    form.querySelector('[type=submit]').disabled = true;
    $('#profitError').textContent = 'Calculating member earnings…';
    if (input.startDate > input.endDate) throw Error('Check the date range.');
    if (!input.loanInterest.flat && !input.loanInterest.legacy && !total(input.incomeSources, 'amount'))
      throw Error('There is no income to allocate for this period.');
    const result = await api('/profits/preview', 'POST', input);
    if (revision !== version) return;
    if (result.loanInterest?.legacy !== input.loanInterest.legacy ||
        result.loanInterest?.flat !== input.loanInterest.flat ||
        result.incomeSources?.[0]?.amount !== input.loanInterest.legacy ||
        result.incomeSources?.[1]?.amount !== input.loanInterest.flat ||
        result.incomeSources.length !== input.incomeSources.length + 2)
      throw Error('The preview does not match the loan report. Refresh income and try again.');
    preview = allocationData(result, input);
    investment = '';
    switchProfit(1);
  } catch (e) {
    if (revision === version) {
      $('#profitError').textContent = e.message;
      form.querySelector('[type=submit]').disabled = false
    }
  }
}
const choices = [
  ['', 'Choose'],
  ['withdraw', 'Withdraw'],
  ['re-invest', 'Re-invest']
];

function choose(index, value) {
  preview.rows.forEach(r => {
    if (+index === -1 || r.i === +index) r.choice = value
  });
  const x = $('#alloc .scroll').scrollLeft;
  render();
  $('#alloc .scroll').scrollLeft = x;
}

function split(run) {
  const reinvest = total(run.rows.filter(r => r.choice === 're-invest'), 'earnings'),
    withdraw = total(run.rows.filter(r => r.choice === 'withdraw'), 'earnings');
  return {
    reinvest,
    withdraw,
    unassigned: run.rows.filter(r => !r.choice).length
  };
}

function allocationPage(run, locked) {
  const {
    withdraw,
    reinvest,
    unassigned
  } = split(run);
  const rows = run.rows.slice().sort((a, b) => order === 'Name' ? a.member.localeCompare(b.member) : order ===
    'Savings' ? b.amount - a.amount : order === 'Earnings' ? b.earnings - a.earnings : b.units - a.units);
  const columns = ['Member', 'Savings', 'Units', 'Ownership', 'Earnings (UGX)', 'Destination'];
  const list = rows.map(r => [r.member, r.amount, r.units, r.share, r.earnings, r.choice]);
  const foot = ['Total', total(rows, 'amount'), run.units, '100%', run.net, ''];
  exportName = 'Profits ' + run.from + ' to ' + run.to;
  exportRows = [columns, ...list, foot, [],
    ['Income source', 'Amount'], ...run.sources.map(s => [s.name, s.amount]), ['Total income', run.gross],
    ['Club tax', run.tax],
    ['Net', run.net]
  ];
  const display = r => r.map(v => typeof v === 'number' ? fmt(v) : esc(v));
  const grid = table(columns, list.map((r, i) => {
    const cells = display(r);
    if (!locked) cells[5] =
      `<select aria-label="Destination for ${esc(r[0])}" data-choice="${rows[i].i}">${opts(choices,r[5])}</select>`;
    if (!rows[i].reconciled) cells[0] += ' ' + badge('Check units', 'amber');
    return cells;
  }), [1, 2, 3, 4], display(foot));
  const tools = locked ? '' :
    `<div class="tools">${btn('Withdraw all','all:withdraw')}${btn('Reinvest all','all:re-invest')}
 <select id="allocationSort" aria-label="Sort allocation">${opts(['Units','Name','Savings','Earnings'].map(x=>[x,'Sort by '+x]),order)}</select></div>`;
  const location = !locked && run.rows.some(r => r.choice === 're-invest') ?
    `<label>Reinvestment account<select id="investment">${opts(all(locationOptions(),'Select cash location'),investment)}</select></label>` :
    '';
  const action = locked ? '' : run.canApply ? btn('Review distribution', 'review', '', 'primary') :
    `<p class="notice">${run.distributionEnabled === false ? 'Distribution disabled' :
      run.from !== run.openStart ? 'Open period starts ' + shortDate(run.openStart) :
      run.to >= today ? 'Select a completed period.' : 'Review member units.'}</p>`;
  return `<div class="panel"><div class="pad between wrap"><h2>${shortDate(run.from)} – ${shortDate(run.to)}</h2>${locked?badge('Distributed','mint'):btn('Edit income','profit:0','edit','bare')}</div>
 ${stats([['Total income',run.gross,'cash'],['Club tax',run.tax,'coins','amber'],['Withdrawals due',withdraw,'out'],['Reinvestments',reinvest,'in','mint']])}
 <div class="pad between wrap"><h2>Total allocation · ${ugx(run.net)}${!locked&&unassigned?'<small>'+unassigned+' choices remaining</small>':''}</h2>${location}${action}</div></div>
 <div class="panel" id="alloc"><div class="pad between wrap"><h2>Member allocations</h2>${tools}</div>${grid}</div>`;
}

function reviewDistribution() {
  const p = preview,
    {
      withdraw,
      reinvest,
      unassigned
    } = split(p);
  if (!p.id || !p.canApply) return toast('Preview the open period again.');
  if (unassigned) return toast('Choose a destination for every member.');
  const investing = p.rows.some(r => r.choice === 're-invest');
  if (investing && !investment) return toast('Select the reinvestment account.');
  dialog('Confirm distribution', `<p>${shortDate(p.from)} – ${shortDate(p.to)} · ${p.rows.length} members</p>
 <div class="note">Withdrawals due · ${ugx(withdraw)}
Reinvestments · ${ugx(reinvest)} ${investing?'· '+esc(account(investment)):''}
<b>Total · ${ugx(p.net)}</b></div>
 <p>This will record earnings and close the reporting period.</p>`, 'Confirm distribution', async () => {
    await api('/profits/apply', 'POST', {
      input: p.input,
      previewId: p.id,
      membersProfitStatus: p.rows.map(r => ({
        memberId: r.id,
        profitStatus: r.choice
      })),
      reinvestCashLocationId: investing ? investment : undefined
    });
    historyDate = p.from;
    historyRun = null;
    preview = null;
    profitStep = 2;
    profit.from = plusDays(p.to, 1);
    profit.to = today;
    profit.sources = [];
    profit.interest = null;
    return 'Distribution submitted. Open the saved period to review it.';
  });
}
async function openHistory(form) {
  const rev = ++version;
  historyDate = form.elements.startDate.value;
  historyRun = null;
  exportRows = [];
  $('#historyBody').innerHTML = empty('Loading distribution…');
  try {
    const result = await api('/profits/distributions/' + historyDate);
    if (rev !== version) return;
    historyRun = allocationData(result);
    render();
  } catch (e) {
    if (rev === version) $('#historyBody').innerHTML = empty(esc(e.message))
  }
}

function profits() {
  const heading = title('Profits', '', !!(profitStep === 1 || profitStep === 2 && historyRun)) + tabs(['Income',
    'Preview & allocation', 'Distributions'
  ], profitStep, 'profit');
  if (!profitStep) return heading + incomePage();
  if (profitStep === 1) return heading + allocationPage(preview, false);
  return heading + `<form class="panel pad tools" id="history" style="align-items:flex-end">${field('startDate','Period start date',historyDate,'date','max="'+today+'"')}<button class="primary">Open distribution</button></form>
 <div id="historyBody">${historyRun?allocationPage(historyRun,true):''}</div>`;
}
main.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'income') makePreview();
  if (e.target.id === 'history') openHistory(e.target);
});
function exportDialog() {
  dialog('Export ' + exportName,
    `<div class="fields">${btn('Excel (.xlsx)','excel','export')}${btn('Print / PDF','print','reports')}</div>`);
}

function excel() {
  const link = document.createElement('a');
  link.download = 'GrowthSpring ' + exportName + '.xlsx';
  link.href = URL.createObjectURL(workbook(exportRows, esc));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  modal.close();
}

function printReport() {
  modal.close();
  const paper = document.createElement('section');
  paper.id = 'paper';
  const cell = v => typeof v === 'number' ? fmt(v) : esc(v);
  paper.innerHTML = `<div class="pad"><h2>GrowthSpring · ${esc(exportName)}</h2><p>Amounts in UGX</p></div>` +
    table(exportRows[0].map(esc), exportRows.slice(1).map(r => r.map(cell)));
  document.body.append(paper);
  document.body.classList.add('printing');
  window.onafterprint = () => {
    paper.remove();
    document.body.classList.remove('printing');
    window.onafterprint = null
  };
  window.print();
}
const actions = {
  reload,
  retry: loadReport,
  new: newEntry,
  deposit: depositForm,
  fund: fundForm,
  request: loanForm,
  chooseLoan,
  payment: paymentForm,
  approve,
  cancel: cancelLoan,
  report: changeReport,
  useInterest,
  refreshIncome: loadIncomeInterest,
  profit: switchProfit,
  source: editSources,
  all: value => choose(-1, value),
  review: reviewDistribution,
  close: () => {
    if (!saving) modal.close()
  },
  export: () => exportRows.length ? exportDialog() : toast('Load a report before exporting.'),
  excel,
  print: printReport,
  reset: () => {
    filters[page] = defaults();
    render()
  },
  move: delta => {
    filters[page].index += +delta;
    render();
    window.scrollTo(0, 0)
  }
};
links.forEach((link, i) => link.insertAdjacentHTML('afterbegin', icon(['home', 'coins', 'credit', 'wallet',
  'reports', 'trend'
][i])));
$('#close').innerHTML = icon('x');
toggleMenu(false);
page = currentPage();
markPage();
reload();

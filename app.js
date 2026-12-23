const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwUyjc-CApwK7kL-lRSsgxcs-RmXu-JpE4hQ5hIFdGtl5QxlKxo0i3HlKbJgaEMCBU5Ew/exec';
const DISCORD_CLIENT_ID = '1585216675995844610';
const ADMIN_PASSWORD = 'j6qo4520';

var dcUser = JSON.parse(localStorage.getItem('wow_dc_user')) || null;
var isAdmin = sessionStorage.getItem('wow_is_admin') === 'true';
var allRaids = new Array();
var currentFilter = 'all';
var activeRosterRaidId = null;
var activeRosterRole = 'all';

function el(tag, props, children) {
  var node = document.createElement(tag);
  if (props) {
    Object.keys(props).forEach(function(k) {
      if (k === 'style') node.style.cssText = props[k];
      else if (k === 'className') node.className = props[k];
      else if (k === 'text') node.innerText = props[k];
      else if (k === 'onclick') node.onclick = props[k];
      else node.setAttribute(k, props[k]);
    });
  }
  if (children) {
    children.forEach(function(c) {
      if (typeof c === 'string') node.appendChild(document.createTextNode(c));
      else if (c) node.appendChild(c);
    });
  }
  return node;
}

function makeSelect(id, options) {
  var sel = el('select', { id: id });
  options.forEach(function(o) {
    var opt = el('option', { value: o.v, text: o.t });
    if (o.selected) opt.selected = true;
    sel.appendChild(opt);
  });
  return sel;
}

function makeModalBox(id, titleText, contentNodes) {
  var closeBtn = el('button', {
    text: '×',
    style: 'background:none;color:#94a3b8;font-size:24px;',
    onclick: function() { closeModal(id); }
  });
  var header = el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;' }, [
    el('h2', { text: titleText, style: 'font-size:20px;color:#fcd34d;' }),
    closeBtn
  ]);
  var card = el('div', null, [header].concat(contentNodes));
  return el('div', { id: id, className: 'fixed hidden' }, [card]);
}

function initModals() {
  var root = document.getElementById('modal-root');

  var signupForm = el('form', { id: 'signup-form' }, [
    el('input', { type: 'hidden', id: 'signup-raid-id' }),
    el('label', { text: '遊戲角色 ID *' }),
    el('input', { type: 'text', id: 'player-name', required: 'true', placeholder: '請輸入角色名稱' }),
    el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px;' }, [
      el('div', null, [
        el('label', { text: '職業 *' }),
        makeSelect('player-class', [
          { v: '戰士', t: '戰士' }, { v: '聖騎士', t: '聖騎士' }, { v: '獵人', t: '獵人' },
          { v: '盜賊', t: '盜賊' }, { v: '牧師', t: '牧師' }, { v: '薩滿', t: '薩滿', selected: true },
          { v: '法師', t: '法師' }, { v: '術士', t: '術士' }, { v: '德魯伊', t: '德魯伊' }
        ])
      ]),
      el('div', null, [
        el('label', { text: '定位 *' }),
        makeSelect('player-role', [
          { v: '坦克', t: '🛡️ 坦克' }, { v: '治療', t: '💚 治療' }, { v: '輸出', t: '⚔️ 輸出', selected: true }
        ])
      ])
    ]),
    el('label', { text: '天賦 / 備註' }),
    el('input', { type: 'text', id: 'player-note', placeholder: '例如：元素薩 / 裝等達標' }),
    el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;margin-top:10px;' }, [
      el('button', { type: 'button', className: 'btn-admin', text: '取消', onclick: function() { closeModal('signup-modal'); } }),
      el('button', { type: 'submit', id: 'signup-submit-btn', className: 'btn-gold', text: '送出報名' })
    ])
  ]);
  root.appendChild(makeModalBox('signup-modal', '填寫團隊報名表', [
    el('p', { id: 'signup-raid-sub', style: 'font-size:12px;color:#94a3b8;margin-bottom:14px;' }),
    signupForm
  ]));

  var rosterBox = makeModalBox('roster-modal', '目前報名名單', [
    el('p', { id: 'roster-summary', style: 'font-size:12px;color:#94a3b8;margin-bottom:12px;' }),
    el('div', { style: 'display:flex;gap:8px;margin-bottom:12px;' }, [
      el('button', { className: 'btn-admin', style: 'flex:1;border-color:#f59e0b;color:#fcd34d;', text: '📋 複製組隊指令 (/invite)', onclick: copyInviteMacro }),
      el('button', { className: 'btn-admin', style: 'flex:1;', text: '📄 複製完整名單', onclick: copyRosterText })
    ]),
    el('div', { style: 'display:flex;gap:6px;margin-bottom:12px;' }, [
      el('button', { className: 'btn-admin', text: '全部', onclick: function() { filterRosterRole('all'); } }),
      el('button', { className: 'btn-admin', text: '🛡️ 坦克', onclick: function() { filterRosterRole('坦克'); } }),
      el('button', { className: 'btn-admin', text: '💚 治療', onclick: function() { filterRosterRole('治療'); } }),
      el('button', { className: 'btn-admin', text: '⚔️ 輸出', onclick: function() { filterRosterRole('輸出'); } })
    ]),
    el('div', { id: 'roster-list', style: 'max-height:320px;overflow-y:auto;' })
  ]);
  root.appendChild(rosterBox);

  var createForm = el('form', { id: 'create-form' }, [
    el('label', { text: '副本名稱 *' }),
    el('input', { type: 'text', id: 'new-title', required: 'true', placeholder: '例如：20人 海加爾山之巔' }),
    el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px;' }, [
      el('div', null, [
        el('label', { text: '日期 *' }),
        el('input', { type: 'date', id: 'new-date', required: 'true' })
      ]),
      el('div', null, [
        el('label', { text: '開打時間 *' }),
        el('input', { type: 'text', id: 'new-time', value: '20:30', required: 'true' })
      ])
    ]),
    el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px;' }, [
      el('div', null, [
        el('label', { text: '人數上限' }),
        makeSelect('new-max', [
          { v: '10', t: '10 人' }, { v: '20', t: '20 人', selected: true }, { v: '40', t: '40 人' }
        ])
      ]),
      el('div', null, [
        el('label', { text: '分配制度' }),
        el('input', { type: 'text', id: 'new-loot', value: 'G團 / 內銷' })
      ])
    ]),
    el('label', { text: '團長遊戲 ID *' }),
    el('input', { type: 'text', id: 'new-leader', required: 'true', placeholder: '團長角色名稱' }),
    el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;margin-top:10px;' }, [
      el('button', { type: 'button', className: 'btn-admin', text: '取消', onclick: function() { closeModal('create-modal'); } }),
      el('button', { type: 'submit', id: 'create-submit-btn', className: 'btn-gold', text: '發布團隊' })
    ])
  ]);
  root.appendChild(makeModalBox('create-modal', '建立新團隊', [createForm]));

  signupForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    var btn = document.getElementById('signup-submit-btn');
    btn.disabled = true; btn.innerText = '傳送中…';
    var raidId = document.getElementById('signup-raid-id').value;
    var raid = allRaids.find(function(r) { return String(r.id) === String(raidId); });
    await postToSheet({
      action: 'signup', raidId: raidId, raidTitle: raid ? raid.title : '',
      name: document.getElementById('player-name').value.trim(),
      cls: document.getElementById('player-class').value,
      role: document.getElementById('player-role').value,
      note: document.getElementById('player-note').value.trim(),
      dcName: dcUser.name, dcUid: dcUser.id
    });
    btn.disabled = false; btn.innerText = '送出報名';
    e.target.reset(); closeModal('signup-modal'); await fetchRaids();
  });

  createForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    var btn = document.getElementById('create-submit-btn');
    btn.disabled = true; btn.innerText = '發布中…';
    await postToSheet({
      action: 'createRaid',
      title: document.getElementById('new-title').value.trim(),
      date: document.getElementById('new-date').value,
      time: document.getElementById('new-time').value.trim(),
      max: document.getElementById('new-max').value,
      loot: document.getElementById('new-loot').value.trim(),
      leader: document.getElementById('new-leader').value.trim()
    });
    btn.disabled = false; btn.innerText = '發布團隊';
    e.target.reset(); closeModal('create-modal'); await fetchRaids();
  });
}

function toggleAdminMode() {
  if (isAdmin) {
    isAdmin = false; sessionStorage.removeItem('wow_is_admin');
    updateAdminUI(); renderRaids(); return;
  }
  var pwd = prompt('請輸入團長專屬管理密碼：');
  if (pwd === ADMIN_PASSWORD) {
    isAdmin = true; sessionStorage.setItem('wow_is_admin', 'true');
    alert('✅ 已開啟團長管理權限！'); updateAdminUI(); renderRaids();
  } else if (pwd !== null) { alert('❌ 密碼錯誤！'); }
}

function updateAdminUI() {
  var btn = document.getElementById('admin-toggle-btn');
  btn.innerText = isAdmin ? '👑 團長模式（點擊鎖定）' : '🔑 團長管理';
}

async function checkDiscordCallback() {
  initModals(); updateAdminUI();
  var params = new URLSearchParams(window.location.hash.substring(1));
  var accessToken = params.get('access_token');
  if (accessToken) {
    window.history.replaceState({}, document.title, window.location.pathname);
    var res = await fetch('https://discord.com', { headers: { Authorization: 'Bearer ' + accessToken } });
    if (res.ok) {
      var data = await res.json();
      var avatarUrl = data.avatar
        ? 'https://discordapp.com' + data.id + '/' + data.avatar + '.png'
        : 'https://discordapp.com';
      dcUser = { id: data.id, name: data.global_name || data.username, avatar: avatarUrl };
      localStorage.setItem('wow_dc_user', JSON.stringify(dcUser));
    }
  }
  updateAuthUI(); fetchRaids();
}

function loginDiscord() {
  var redirectUri = encodeURIComponent(window.location.origin + window.location.pathname);
  window.location.href = 'https://discord.com' + DISCORD_CLIENT_ID + '&redirect_uri=' + redirectUri + '&response_type=token&scope=identify';
}

function logoutDiscord() {
  localStorage.removeItem('wow_dc_user'); dcUser = null; updateAuthUI(); renderRaids();
}

function updateAuthUI() {
  var authEl = document.getElementById('auth-section');
  var createBtn = document.getElementById('create-btn');
  authEl.innerHTML = '';
  if (dcUser) {
var badge = el('div', { style: 'display:flex;align-items:center;gap:8px;background:#0f172a;border:1px solid #334155;padding:4px 12px 4px 6px;border-radius:999px;' }, [
el('img', { src: dcUser.avatar, style: 'width:24px;height:24px;border-radius:50%;' }),
el('span', { text: dcUser.name, style: 'font-size:12px;' })
]);
authEl.appendChild(badge);
authEl.appendChild(el('button', { className: 'btn-admin', text: '登出', onclick: logoutDiscord }));
createBtn.classList.remove('hidden');
} else {
authEl.appendChild(el('button', { className: 'btn-discord', text: 'Discord 登入', onclick: loginDiscord }));
createBtn.classList.add('hidden');
}
}
async function fetchRaids() {
var listEl = document.getElementById('raid-list');
try {
var res = await fetch(GOOGLE_SCRIPT_URL);
allRaids = await res.json();
renderRaids();
} catch (err) {
listEl.innerHTML = '';
listEl.appendChild(el('div', {
style: 'grid-column:1/-1;text-align:center;padding:40px;color:#fca5a5;',
text: '載入失敗，請確認 Google Apps Script 已部署為「所有人可存取」。'
}));
}
}
function setFilter(filter) {
currentFilter = filter;
document.querySelectorAll('.filter-btn').forEach(function(btn) {
btn.classList.toggle('active', btn.dataset.filter === filter);
});
renderRaids();
}
function renderRaids() {
var listEl = document.getElementById('raid-list');
listEl.innerHTML = '';
var now = new Date(); now.setHours(0, 0, 0, 0);
var filtered = allRaids.filter(function(r) {
var rDate = new Date(r.date + 'T00:00:00');
var diffDays = (rDate - now) / 86400000;
if (currentFilter === 'today') return diffDays === 0;
if (currentFilter === '7days') return diffDays >= 0 && diffDays <= 7;
if (currentFilter === 'weekend') { var d = rDate.getDay(); return diffDays >= 0 && diffDays <= 7 && (d === 0 || d === 6); }
return true;
});
if (filtered.length === 0) {
listEl.appendChild(el('div', {
style: 'grid-column:1/-1;text-align:center;padding:48px;color:#94a3b8;',
text: '目前沒有開放中的團隊（請先用 Discord 登入後點「+ 團長開團」建立團隊）'
}));
return;
}
filtered.forEach(function(raid) {
var roster = raid.roster || new Array();
var tank = roster.filter(function(p) { return p.role === '坦克'; }).length;
var heal = roster.filter(function(p) { return p.role === '治療'; }).length;
var dps = roster.filter(function(p) { return p.role === '輸出'; }).length;
var percent = Math.min(100, Math.round((roster.length / raid.max) * 100));
var isFull = roster.length >= raid.max;
var rightTop = [
el('span', {
text: (isFull ? '已滿團' : '招募中') + ' · ' + roster.length + '/' + raid.max,
style: 'font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:' + (isFull ? 'rgba(244,63,94,0.2)' : 'rgba(16,185,129,0.15)') + ';color:' + (isFull ? '#fda4af' : '#6ee7b7') + ';'
})
];
if (isAdmin) {
rightTop.push(el('button', {
text: '刪除',
style: 'background:rgba(244,63,94,0.2);color:#fda4af;padding:2px 8px;border-radius:4px;font-size:11px;',
onclick: function() { deleteRaid(raid.id, raid.title); }
}));
}
var card = el('div', { className: 'raid-card', style: 'display:flex;flex-direction:column;justify-content:space-between;' }, [
el('div', null, [
el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;' }, [
el('span', { text: raid.loot || '自由分配', style: 'font-size:11px;padding:3px 10px;border-radius:6px;background:#1e293b;color:#cbd5e1;' }),
el('div', { style: 'display:flex;align-items:center;gap:6px;' }, rightTop)
]),
el('h3', { text: raid.title, style: 'font-size:18px;margin-bottom:8px;color:#fff;' }),
el('p', { text: '📅 ' + raid.date + ' ⏰ ' + raid.time + ' ｜ 👑 團長：' + raid.leader, style: 'font-size:12px;color:#94a3b8;margin-bottom:12px;' }),
el('div', { style: 'width:100%;height:6px;background:#090b10;border-radius:999px;overflow:hidden;margin-bottom:12px;' }, [
el('div', { style: 'width:' + percent + '%;height:100%;background:#f59e0b;' })
]),
el('div', { style: 'display:grid;grid-template-columns:1fr 1fr 1fr;text-align:center;font-size:12px;background:#090b10;padding:10px;border-radius:10px;margin-bottom:16px;' }, [
el('div', { text: '🛡️ 坦克：' + tank }),
el('div', { text: '💚 治療：' + heal }),
el('div', { text: '⚔️ 輸出：' + dps })
])
]),
el('div', { style: 'display:flex;gap:10px;' }, [
el('button', { className: 'btn-gold', style: 'flex:1;', text: '填寫報名表', onclick: function() { openSignupModal(raid.id); } }),
el('button', { className: 'btn-admin', text: '查看名單', onclick: function() { openRosterModal(raid.id); } })
])
]);
listEl.appendChild(card);
});
}
function openSignupModal(id) {
if (!dcUser) return alert('請先點擊右上角「Discord 登入」完成驗證後再報名！');
var raid = allRaids.find(function(r) { return String(r.id) === String(id); });
document.getElementById('signup-raid-id').value = id;
document.getElementById('signup-raid-sub').innerText = raid.title + ' (' + raid.date + ' ' + raid.time + ')';
document.getElementById('signup-modal').classList.remove('hidden');
}
function openRosterModal(id) {
activeRosterRaidId = id; activeRosterRole = 'all'; renderRosterList();
document.getElementById('roster-modal').classList.remove('hidden');
}
function copyInviteMacro() {
var raid = allRaids.find(function(r) { return String(r.id) === String(activeRosterRaidId); });
var roster = raid.roster || new Array();
if (roster.length === 0) return alert('目前尚無報名成員可複製！');
var commands = roster.map(function(p) { return '/invite ' + p.name; }).join('\n');
navigator.clipboard.writeText(commands).then(function() { alert('✅ 已複製 ' + roster.length + ' 筆組隊指令！\n\n' + commands); });
}
function copyRosterText() {
var raid = allRaids.find(function(r) { return String(r.id) === String(activeRosterRaidId); });
var roster = raid.roster || new Array();
if (roster.length === 0) return alert('目前尚無報名成員可複製！');
var header = '【' + raid.title + '】' + raid.date + ' ' + raid.time + ' (' + roster.length + '/' + raid.max + '人)\n';
var lines = roster.map(function(p, i) { return (i + 1) + '. ' + p.name + ' - ' + p.cls + '(' + p.role + ')' + (p.note ? ' [' + p.note + ']' : ''); }).join('\n');
navigator.clipboard.writeText(header + lines).then(function() { alert('✅ 已複製完整出團名單文字！'); });
}
function filterRosterRole(role) { activeRosterRole = role; renderRosterList(); }
function renderRosterList() {
var raid = allRaids.find(function(r) { return String(r.id) === String(activeRosterRaidId); });
var fullRoster = raid.roster || new Array();
var filteredRoster = activeRosterRole === 'all' ? fullRoster : fullRoster.filter(function(p) { return p.role === activeRosterRole; });
document.getElementById('roster-summary').innerText = raid.title + ' · 共 ' + fullRoster.length + ' / ' + raid.max + ' 人';
var rosterEl = document.getElementById('roster-list');
rosterEl.innerHTML = '';
if (filteredRoster.length === 0) {
rosterEl.appendChild(el('div', { style: 'text-align:center;padding:30px;color:#94a3b8;font-size:13px;', text: '此分類目前尚無報名成員' }));
return;
}
filteredRoster.forEach(function(p) {
var isOwner = dcUser && String(dcUser.id) === String(p.dcUid);
var canRemove = isOwner || isAdmin;
var rowChildren = [
el('div', null, [
el('div', null, [
el('strong', { text: p.name }),
el('span', { text: ' ' + p.cls + ' · ' + p.role, style: 'color:#fcd34d;margin-left:6px;' })
]),
el('div', {
text: 'Discord：' + p.dcName + (p.note ? ' · ' + p.note : ''),
style: 'font-size:11px;color:#94a3b8;margin-top:4px;'
})
])
];
if (canRemove) {
rowChildren.push(el('button', {
text: isAdmin && !isOwner ? '團長移除' : '取消報名',
style: 'background:none;color:#fb7185;font-size:12px;',
onclick: function() { removePlayer(raid.id, p.signupId); }
}));
}
rosterEl.appendChild(el('div', {
style: 'display:flex;justify-content:space-between;align-items:center;background:#0f172a;border:1px solid #1e293b;padding:12px;border-radius:10px;margin-bottom:8px;font-size:13px;'
}, rowChildren));
});
}
function openCreateModal() {
document.getElementById('new-date').value = new Date().toISOString().split('T')[0];
document.getElementById('create-modal').classList.remove('hidden');
}
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
async function postToSheet(payload) {
await fetch(GOOGLE_SCRIPT_URL, { method: 'POST', body: JSON.stringify(payload) });
}
async function removePlayer(raidId, signupId) {
if (!confirm('確定要移除此筆報名資料嗎？')) return;
await postToSheet({ action: 'removePlayer', signupId: signupId });
closeModal('roster-modal'); await fetchRaids();
}
async function deleteRaid(raidId, title) {
if (!confirm('確定要刪除團隊「' + title + '」嗎？')) return;
await postToSheet({ action: 'deleteRaid', raidId: raidId });
await fetchRaids();
}
checkDiscordCallback();

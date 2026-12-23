const GOOGLE_SCRIPT_URL = 'google.com';
const DISCORD_CLIENT_ID = '1585216675995844610';
const ADMIN_PASSWORD = 'j6qo4520';
const CLASS_COLORS = {
'戰士': 'text-[#C69B6D] bg-[#C69B6D]/15 border-[#C69B6D]/30',
'聖騎士': 'text-[#F48CBA] bg-[#F48CBA]/15 border-[#F48CBA]/30',
'獵人': 'text-[#AAD372] bg-[#AAD372]/15 border-[#AAD372]/30',
'盜賊': 'text-[#FFF468] bg-[#FFF468]/15 border-[#FFF468]/30',
'牧師': 'text-[#FFFFFF] bg-white/15 border-white/30',
'薩滿': 'text-[#0070DD] bg-[#0070DD]/20 border-[#0070DD]/40',
'法師': 'text-[#3FC7EB] bg-[#3FC7EB]/15 border-[#3FC7EB]/30',
'術士': 'text-[#8788EE] bg-[#8788EE]/15 border-[#8788EE]/30',
'德魯伊': 'text-[#FF7C0A] bg-[#FF7C0A]/15 border-[#FF7C0A]/30'
};
let dcUser = JSON.parse(localStorage.getItem('wow_dc_user')) || null;
let isAdmin = sessionStorage.getItem('wow_is_admin') === 'true';
let allRaids = [];
let currentFilter = 'all';
let activeRosterRaidId = null;
let activeRosterRole = 'all';
function el(tag, cls, html) {
const node = document.createElement(tag);
if (cls) node.className = cls;
if (html) node.innerHTML = html;
return node;
}
function initModals() {
const root = document.getElementById('modal-root');
const classes = ['戰士','聖騎士','獵人','盜賊','牧師','薩滿','法師','術士','德魯伊']
.map(c => <option value="${c}" ${c==='薩滿'?'selected':''}>${c}</option>).join('');
root.appendChild(el('div', 'fixed inset-0 bg-black/80 hidden items-center justify-center p-4 z-50', <div class="bg-[#111622] gold-border rounded-2xl max-w-md w-full p-6"> <div class="flex justify-between items-start mb-4"> <div><span class="text-xs text-amber-400 font-semibold">填寫報名表</span><h2 class="text-xl font-bold text-white" id="signup-raid-title"></h2><p class="text-xs text-slate-400 mt-1" id="signup-raid-time"></p></div> <button onclick="closeModal('signup-modal')" class="text-slate-400 hover:text-white text-2xl">&times;</button> </div> <form id="signup-form" class="space-y-4"> <input type="hidden" id="signup-raid-id" /> <div><label class="block text-xs text-slate-300 mb-1">遊戲角色 ID *</label><input type="text" id="player-name" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm" /></div> <div class="grid grid-cols-2 gap-3"> <div><label class="block text-xs text-slate-300 mb-1">職業 *</label><select id="player-class" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm">${classes}</select></div> <div><label class="block text-xs text-slate-300 mb-1">定位 *</label><select id="player-role" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm"><option value="坦克">🛡️ 坦克</option><option value="治療">💚 治療</option><option value="輸出" selected>⚔️ 輸出</option></select></div> </div> <div><label class="block text-xs text-slate-300 mb-1">天賦 / 備註</label><input type="text" id="player-note" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm" /></div> <div class="flex justify-end gap-2 pt-3 border-t border-slate-800"> <button type="button" onclick="closeModal('signup-modal')" class="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-sm">取消</button> <button type="submit" id="signup-submit-btn" class="px-5 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm">送出報名</button> </div> </form> </div>)).id = 'signup-modal';
root.appendChild(el('div', 'fixed inset-0 bg-black/80 hidden items-center justify-center p-4 z-50', <div class="bg-[#111622] gold-border rounded-2xl max-w-lg w-full p-6 max-h-[88vh] flex flex-col"> <div class="flex justify-between items-start mb-3"> <div><span class="text-xs text-amber-400 font-semibold">查看名單</span><h2 class="text-xl font-bold text-white" id="roster-raid-title"></h2><p class="text-xs text-slate-400 mt-1" id="roster-summary"></p></div> <button onclick="closeModal('roster-modal')" class="text-slate-400 hover:text-white text-2xl">&times;</button> </div> <div class="flex flex-wrap gap-2 mb-3 bg-slate-950 p-2.5 rounded-xl border border-slate-800"> <button onclick="copyInviteMacro()" class="flex-1 bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold px-3 py-1.5 rounded-lg text-xs">📋 複製組隊指令 (/invite)</button> <button onclick="copyRosterText()" class="flex-1 bg-slate-800 text-slate-200 font-medium px-3 py-1.5 rounded-lg text-xs">📄 複製完整名單文字</button> </div> <div class="flex gap-1.5 mb-3 pb-3 border-b border-slate-800"> <button onclick="filterRosterRole('all')" data-role="all" class="roster-tab bg-amber-500 text-slate-950 font-bold px-3 py-1 rounded-lg text-xs">全部</button> <button onclick="filterRosterRole('坦克')" data-role="坦克" class="roster-tab bg-slate-800 text-slate-300 px-3 py-1 rounded-lg text-xs">🛡️ 坦克</button> <button onclick="filterRosterRole('治療')" data-role="治療" class="roster-tab bg-slate-800 text-slate-300 px-3 py-1 rounded-lg text-xs">💚 治療</button> <button onclick="filterRosterRole('輸出')" data-role="輸出" class="roster-tab bg-slate-800 text-slate-300 px-3 py-1 rounded-lg text-xs">⚔️ 輸出</button> </div> <div id="roster-list" class="overflow-y-auto space-y-2 flex-1 pr-1"></div> </div>)).id = 'roster-modal';
root.appendChild(el('div', 'fixed inset-0 bg-black/80 hidden items-center justify-center p-4 z-50', <div class="bg-[#111622] gold-border rounded-2xl max-w-md w-full p-6"> <div class="flex justify-between items-start mb-4"><h2 class="text-xl font-bold text-amber-400">建立新團隊</h2><button onclick="closeModal('create-modal')" class="text-slate-400 hover:text-white text-2xl">&times;</button></div> <form id="create-form" class="space-y-4"> <div><label class="block text-xs text-slate-300 mb-1">副本名稱 *</label><input type="text" id="new-title" required placeholder="例如：20人 海加爾山之巔" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm" /></div> <div class="grid grid-cols-2 gap-3"> <div><label class="block text-xs text-slate-300 mb-1">日期 *</label><input type="date" id="new-date" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-sm" /></div> <div><label class="block text-xs text-slate-300 mb-1">開打時間 *</label><input type="text" id="new-time" value="20:30" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-sm" /></div> </div> <div class="grid grid-cols-2 gap-3"> <div><label class="block text-xs text-slate-300 mb-1">人數上限</label><select id="new-max" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm"><option value="10">10 人</option><option value="20" selected>20 人</option><option value="40">40 人</option></select></div> <div><label class="block text-xs text-slate-300 mb-1">分配制度</label><input type="text" id="new-loot" value="G團 / 內銷" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm" /></div> </div> <div><label class="block text-xs text-slate-300 mb-1">團長遊戲 ID *</label><input type="text" id="new-leader" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm" /></div> <div class="flex justify-end gap-2 pt-3 border-t border-slate-800"> <button type="button" onclick="closeModal('create-modal')" class="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-sm">取消</button> <button type="submit" id="create-submit-btn" class="px-5 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm">發布團隊</button> </div> </form> </div>)).id = 'create-modal';
bindForms();
}
function bindForms() {
document.getElementById('signup-form').addEventListener('submit', async e => {
e.preventDefault();
const btn = document.getElementById('signup-submit-btn');
btn.disabled = true; btn.innerText = '傳送中…';
const raidId = document.getElementById('signup-raid-id').value;
const raid = allRaids.find(r => String(r.id) === String(raidId));
await postToSheet({
action: 'signup', raidId, raidTitle: raid.title,
name: document.getElementById('player-name').value.trim(),
cls: document.getElementById('player-class').value,
role: document.getElementById('player-role').value,
note: document.getElementById('player-note').value.trim(),
dcName: dcUser.name, dcUid: dcUser.id
});
btn.disabled = false; btn.innerText = '送出報名';
e.target.reset(); closeModal('signup-modal'); await fetchRaids();
});
document.getElementById('create-form').addEventListener('submit', async e => {
e.preventDefault();
const btn = document.getElementById('create-submit-btn');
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
const pwd = prompt('請輸入團長專屬管理密碼：');
if (pwd === ADMIN_PASSWORD) {
isAdmin = true; sessionStorage.setItem('wow_is_admin', 'true');
alert('✅ 已開啟團長管理權限！'); updateAdminUI(); renderRaids();
} else if (pwd !== null) { alert('❌ 密碼錯誤！'); }
}
function updateAdminUI() {
const btn = document.getElementById('admin-toggle-btn');
btn.className = isAdmin
? "bg-amber-500/20 border border-amber-500 text-amber-300 px-3 py-2 rounded-lg text-xs font-bold"
: "bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 px-3 py-2 rounded-lg text-xs font-medium";
btn.innerHTML = isAdmin ? '👑 團長模式（點擊鎖定）' : '🔑 團長管理';
}
async function checkDiscordCallback() {
initModals(); updateAdminUI();
const params = new URLSearchParams(window.location.hash.substring(1));
const accessToken = params.get('access_token');
if (accessToken) {
window.history.replaceState({}, document.title, window.location.pathname);
const res = await fetch('discord.com', { headers: { Authorization: Bearer ${accessToken} } });
if (res.ok) {
const data = await res.json();
const avatarUrl = data.avatar ? https://discordapp.com{data.id}/${data.avatar}.png : 'discordapp.com';
dcUser = { id: data.id, name: data.global_name || data.username, avatar: avatarUrl };
localStorage.setItem('wow_dc_user', JSON.stringify(dcUser));
}
}
updateAuthUI(); fetchRaids();
}
function loginDiscord() {
const redirectUri = encodeURIComponent(window.location.origin + window.location.pathname);
window.location.href = https://discord.com{DISCORD_CLIENT_ID}&redirect_uri=${redirectUri}&response_type=token&scope=identify;
}
function logoutDiscord() {
localStorage.removeItem('wow_dc_user'); dcUser = null; updateAuthUI(); renderRaids();
}
function updateAuthUI() {
const authEl = document.getElementById('auth-section');
const createBtn = document.getElementById('create-btn');
if (dcUser) {
authEl.innerHTML = <div class="flex items-center gap-2 bg-slate-900 border border-slate-700 pl-2 pr-3 py-1 rounded-full"><img src="${dcUser.avatar}" class="w-6 h-6 rounded-full border border-amber-400/50" /><span class="text-xs font-medium text-slate-200">${dcUser.name}</span></div><button onclick="logoutDiscord()" class="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg text-xs">登出</button>;
createBtn.classList.remove('hidden');
} else {
authEl.innerHTML = <button onclick="loginDiscord()" class="bg-[#5865F2] hover:bg-[#4752C4] text-white font-semibold px-4 py-2 rounded-lg text-sm">Discord 登入</button>;
createBtn.classList.add('hidden');
}
}
async function fetchRaids() {
const listEl = document.getElementById('raid-list');
try {
const res = await fetch(GOOGLE_SCRIPT_URL);
allRaids = await res.json(); renderRaids();
} catch (err) {
listEl.innerHTML = <div class="col-span-2 text-center py-12 bg-rose-950/20 border border-rose-500/30 rounded-2xl text-rose-300 text-sm">載入失敗，請確認 Google Apps Script 網址是否正確並部署為「所有人可存取」。</div>;
}
}
function setFilter(filter) {
currentFilter = filter;
document.querySelectorAll('.filter-btn').forEach(btn => {
btn.className = btn.dataset.filter === filter
? "filter-btn bg-amber-500 text-slate-950 font-bold px-4 py-1.5 rounded-full text-sm"
: "filter-btn bg-slate-900 border border-slate-800 text-slate-300 px-4 py-1.5 rounded-full text-sm";
});
renderRaids();
}
function renderRaids() {
const listEl = document.getElementById('raid-list');
const now = new Date(); now.setHours(0, 0, 0, 0);
const filtered = allRaids.filter(r => {
const rDate = new Date(r.date + 'T00:00:00');
const diffDays = (rDate - now) / 86400000;
if (currentFilter === 'today') return diffDays === 0;
if (currentFilter === '7days') return diffDays >= 0 && diffDays <= 7;
if (currentFilter === 'weekend') { const d = rDate.getDay(); return diffDays >= 0 && diffDays <= 7 && (d === 0 || d === 6); }
return true;
});
if (filtered.length === 0) {
listEl.innerHTML = <div class="col-span-2 text-center py-16 bg-slate-900/40 border border-slate-800 rounded-2xl text-slate-400 text-sm">目前此日期區間沒有開放中的團隊</div>;
return;
}
listEl.innerHTML = filtered.map(raid => {
const roster = raid.roster || [];
const tank = roster.filter(p => p.role === '坦克').length;
const heal = roster.filter(p => p.role === '治療').length;
const dps = roster.filter(p => p.role === '輸出').length;
const percent = Math.min(100, Math.round((roster.length / raid.max) * 100));
const isFull = roster.length >= raid.max;
return <div class="bg-[#111622] gold-border rounded-2xl p-5 flex flex-col justify-between"><div><div class="flex justify-between items-center gap-2 mb-3"><span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">${raid.loot || '自由分配'}</span><div class="flex items-center gap-2"><span class="text-xs font-bold px-2.5 py-0.5 rounded-full ${isFull ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'}">${isFull ? '已滿團' : '招募中'} · ${roster.length} / ${raid.max}</span>${isAdmin ? 刪除 : ''}</div></div><h3 class="font-bold text-lg text-white mb-2">${raid.title}</h3><p class="text-xs text-slate-400 mb-3">📅 <strong class="text-slate-200">${raid.date}</strong> ⏰ <strong class="text-slate-200">${raid.time}</strong> ｜ 👑 團長：${raid.leader}</p><div class="w-full bg-slate-950 h-2 rounded-full overflow-hidden mb-3 border border-slate-800"><div class="bg-gradient-to-r from-amber-500 to-amber-300 h-full" style="width: ${percent}%"></div></div><div class="grid grid-cols-3 gap-2 text-center text-xs mb-4 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800"><div>🛡️ 坦克：<strong class="text-white">${tank}</strong></div><div>💚 治療：<strong class="text-white">${heal}</strong></div><div>⚔️ 輸出：<strong class="text-white">${dps}</strong></div></div></div><div class="flex gap-2.5"><button onclick="openSignupModal('${raid.id}')" class="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 rounded-xl text-sm">填寫報名表</button><button onclick="openRosterModal('${raid.id}')" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm">查看名單</button></div></div>;
}).join('');
}
function openSignupModal(id) {
if (!dcUser) return alert('請先點擊右上角「Discord 登入」完成驗證後再報名！');
const raid = allRaids.find(r => String(r.id) === String(id));
document.getElementById('signup-raid-id').value = id;
document.getElementById('signup-raid-title').innerText = raid.title;
document.getElementById('signup-raid-time').innerText = 📅 ${raid.date} ⏰ ${raid.time} ｜ 團長：${raid.leader};
document.getElementById('signup-modal').classList.replace('hidden', 'flex');
}
function openRosterModal(id) {
activeRosterRaidId = id; activeRosterRole = 'all'; updateRosterTabs(); renderRosterList();
document.getElementById('roster-modal').classList.replace('hidden', 'flex');
}
function copyInviteMacro() {
const raid = allRaids.find(r => String(r.id) === String(activeRosterRaidId));
const roster = raid.roster || [];
if (roster.length === 0) return alert('目前尚無報名成員可複製！');
const commands = roster.map(p => /invite ${p.name}).join('\n');
navigator.clipboard.writeText(commands).then(() => alert(✅ 已複製 ${roster.length} 筆組隊指令！\n\n${commands}));
}
function copyRosterText() {
const raid = allRaids.find(r => String(r.id) === String(activeRosterRaidId));
const roster = raid.roster || [];
if (roster.length === 0) return alert('目前尚無報名成員可複製！');
const header = 【${raid.title}】${raid.date} ${raid.time} (${roster.length}/${raid.max}人)\n;
const lines = roster.map((p, i) => ${i + 1}. ${p.name} - ${p.cls}(${p.role})${p.note ? ' [' + p.note + ']' : ''}).join('\n');
navigator.clipboard.writeText(header + lines).then(() => alert('✅ 已複製完整出團名單文字，可直接貼到 Discord 頻道！'));
}
function filterRosterRole(role) {
activeRosterRole = role; updateRosterTabs(); renderRosterList();
}
function updateRosterTabs() {
document.querySelectorAll('.roster-tab').forEach(btn => {
btn.className = btn.dataset.role === activeRosterRole
? "roster-tab bg-amber-500 text-slate-950 font-bold px-3 py-1 rounded-lg text-xs"
: "roster-tab bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1 rounded-lg text-xs";
});
}
function renderRosterList() {
const raid = allRaids.find(r => String(r.id) === String(activeRosterRaidId));
const fullRoster = raid.roster || [];
const filteredRoster = activeRosterRole === 'all' ? fullRoster : fullRoster.filter(p => p.role === activeRosterRole);
document.getElementById('roster-raid-title').innerText = raid.title;
document.getElementById('roster-summary').innerText = 總報名人數：${fullRoster.length} / ${raid.max} 人;
const rosterEl = document.getElementById('roster-list');
if (filteredRoster.length === 0) {
rosterEl.innerHTML = <div class="text-center py-10 text-slate-400 text-sm">此分類目前尚無報名成員</div>;
} else {
rosterEl.innerHTML = filteredRoster.map(p => {
const isOwner = dcUser && String(dcUser.id) === String(p.dcUid);
const canRemove = isOwner || isAdmin;
const clsStyle = CLASS_COLORS[p.cls] || 'text-amber-300 bg-amber-500/15 border-amber-500/30';
return <div class="flex justify-between items-center bg-slate-900 border border-slate-800 px-3.5 py-3 rounded-xl text-sm"><div><div class="flex items-center gap-2 flex-wrap"><span class="font-bold text-white">${p.name}</span><span class="text-[11px] font-semibold px-2 py-0.5 rounded border ${clsStyle}">${p.cls}</span><span class="text-xs text-slate-300">${p.role}</span></div><div class="text-xs text-slate-400 mt-1">Discord：${p.dcName} ${p.note ? · ${p.note}: ''}</div></div>${canRemove ?${isAdmin && !isOwner ? '團長移除' : '取消報名'} : ''}</div>;
}).join('');
}
}
function openCreateModal() {
document.getElementById('new-date').value = new Date().toISOString().split('T')[0];
document.getElementById('create-modal').classList.replace('hidden', 'flex');
}
function closeModal(id) {
document.getElementById(id).classList.replace('flex', 'hidden');
}
async function postToSheet(payload) {
await fetch(GOOGLE_SCRIPT_URL, { method: 'POST', body: JSON.stringify(payload) });
}
async function removePlayer(raidId, signupId) {
if (!confirm('確定要移除此筆報名資料嗎？')) return;
await postToSheet({ action: 'removePlayer', signupId });
closeModal('roster-modal'); await fetchRaids();
}
async function deleteRaid(raidId, title) {
if (!confirm(⚠️ 確定要刪除整個團隊「${title}」及其所有報名名單嗎？)) return;
await postToSheet({ action: 'deleteRaid', raidId });
await fetchRaids();
}
checkDiscordCallback();
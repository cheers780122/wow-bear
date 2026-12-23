const GOOGLE_SCRIPT_URL = 'https://google.com';
const DISCORD_CLIENT_ID = '1585216675995844610';
const ADMIN_PASSWORD = 'j6qo4520';
var dcUser = JSON.parse(localStorage.getItem('wow_dc_user')) || null;
var isAdmin = sessionStorage.getItem('wow_is_admin') === 'true';
var allRaids = new Array();
var currentFilter = 'all';
var activeRosterRaidId = null;
var activeRosterRole = 'all';
function makeBox(id, title, bodyHtml) {
var wrap = document.createElement('div');
wrap.id = id;
wrap.className = 'fixed hidden';
wrap.innerHTML = '' + title + '×' + bodyHtml + '';
return wrap;
}
function initModals() {
var root = document.getElementById('modal-root');
var clsOpts = '戰士聖騎士獵人盜賊牧師薩滿法師術士德魯伊';
var roleOpts = '🛡️ 坦克💚 治療⚔️ 輸出';
var signupHtml = '' +
'' +
'' +
'遊戲角色 ID *' +
'' +
'職業 *' + clsOpts + '' +
'定位 *' + roleOpts + '' +
'' +
'天賦 / 備註' +
'' +
'取消' +
'送出報名' +
'';
var rosterHtml = '' +
'' +
'📋 複製組隊指令 (/invite)' +
'📄 複製完整名單' +
'' +
'' +
'全部' +
'🛡️ 坦克' +
'💚 治療' +
'⚔️ 輸出' +
'' +
'';
var createHtml = '' +
'副本名稱 *' +
'' +
'日期 *' +
'開打時間 *' +
'' +
'' +
'人數上限10 人20 人40 人' +
'分配制度' +
'' +
'團長遊戲 ID *' +
'' +
'取消' +
'發布團隊' +
'';
root.appendChild(makeBox('signup-modal', '填寫團隊報名表', signupHtml));
root.appendChild(makeBox('roster-modal', '目前報名名單', rosterHtml));
root.appendChild(makeBox('create-modal', '建立新團隊', createHtml));
document.getElementById('signup-form').addEventListener('submit', async function(e) {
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
document.getElementById('create-form').addEventListener('submit', async function(e) {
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
btn.innerHTML = isAdmin ? '👑 團長模式（點擊鎖定）' : '🔑 團長管理';
}
async function checkDiscordCallback() {
initModals(); updateAdminUI();
var params = new URLSearchParams(window.location.hash.substring(1));
var accessToken = params.get('access_token');
if (accessToken) {
window.history.replaceState({}, document.title, window.location.pathname);
var res = await fetch('discord.com', { headers: { Authorization: 'Bearer ' + accessToken } });
if (res.ok) {
var data = await res.json();
var avatarUrl = data.avatar ? 'discordapp.com' + data.id + '/' + data.avatar + '.png' : 'discordapp.com';
dcUser = { id: data.id, name: data.global_name || data.username, avatar: avatarUrl };
localStorage.setItem('wow_dc_user', JSON.stringify(dcUser));
}
}
updateAuthUI(); fetchRaids();
}
function loginDiscord() {
var redirectUri = encodeURIComponent(window.location.origin + window.location.pathname);
window.location.href = 'discord.com' + DISCORD_CLIENT_ID + '&redirect_uri=' + redirectUri + '&response_type=token&scope=identify';
}
function logoutDiscord() {
localStorage.removeItem('wow_dc_user'); dcUser = null; updateAuthUI(); renderRaids();
}
function updateAuthUI() {
var authEl = document.getElementById('auth-section');
var createBtn = document.getElementById('create-btn');
if (dcUser) {
authEl.innerHTML = '' + dcUser.name + '登出';
createBtn.classList.remove('hidden');
} else {
authEl.innerHTML = 'Discord 登入';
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
listEl.innerHTML = '載入失敗，請確認 Google Apps Script 已部署為「所有人可存取」。';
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
listEl.innerHTML = '目前沒有開放中的團隊（請先用 Discord 登入後點「+ 團長開團」建立團隊）';
return;
}
listEl.innerHTML = filtered.map(function(raid) {
var roster = raid.roster || new Array();
var tank = roster.filter(function(p) { return p.role === '坦克'; }).length;
var heal = roster.filter(function(p) { return p.role === '治療'; }).length;
var dps = roster.filter(function(p) { return p.role === '輸出'; }).length;
var percent = Math.min(100, Math.round((roster.length / raid.max) * 100));
var isFull = roster.length >= raid.max;
var delBtn = isAdmin ? '刪除' : '';
return '' +
'' +
'' +
'' + (raid.loot || '自由分配') + '' +
'' +
'' + (isFull ? '已滿團' : '招募中') + ' · ' + roster.length + '/' + raid.max + '' +
delBtn +
'' +
'' + raid.title + '' +
'📅 ' + raid.date + ' ⏰ ' + raid.time + ' ｜ 👑 團長：' + raid.leader + '' +
'' +
'' +
'' +
'🛡️ 坦克：' + tank + '' +
'💚 治療：' + heal + '' +
'⚔️ 輸出：' + dps + '' +
'' +
'' +
'填寫報名表' +
'查看名單' +
'';
}).join('');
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
if (filteredRoster.length === 0) {
rosterEl.innerHTML = '此分類目前尚無報名成員';
} else {
rosterEl.innerHTML = filteredRoster.map(function(p) {
var isOwner = dcUser && String(dcUser.id) === String(p.dcUid);
var canRemove = isOwner || isAdmin;
var rmBtn = canRemove ? '' + (isAdmin && !isOwner ? '團長移除' : '取消報名') + '' : '';
return '' +
'' + p.name + ' ' + p.cls + ' · ' + p.role + '' +
'Discord：' + p.dcName + (p.note ? ' · ' + p.note : '') + '' +
rmBtn + '';
}).join('');
}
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

// app.js
// 扩列 KUOLIE · FIND YOUR PEOPLE
// 原生 ES Module + Supabase JS SDK

import { supabase } from './config.js';

/* =========================================================
   常量与元素引用
   ========================================================= */

const PLATFORMS = ['微信', 'QQ', 'Instagram', 'Telegram', 'WhatsApp', 'LINE', 'Discord', 'X'];
// 管理员个人名片固定排在发现页最前面。
const PINNED_PROFILE_ID = 'ed0e0a0e-21c7-4ca3-950f-78416c8099cf';

const LIMITS = {
  nickname: 24,
  ageMin: 13,
  ageMax: 99,
  region: 40,
  interests: 120,
  bio: 180,
  contactValue: 200,
  interestMax: 30,
  interestCount: 12,
};

const $ = (id) => document.getElementById(id);

const els = {
  // 顶栏
  userLabel: $('user-label'),
  authOpen: $('auth-open'),
  logout: $('logout'),
  profileOpen: $('profile-open'),
  heroJoin: $('hero-join'),
  bottomJoin: $('bottom-join'),

  // 认证弹窗
  authModal: $('auth-modal'),
  authForm: $('auth-form'),
  authEmail: $('auth-email'),
  authPassword: $('auth-password'),
  authSubmit: $('auth-submit'),
  authTitle: $('auth-title'),
  authSub: $('auth-sub'),
  authMessage: $('auth-message'),
  switchAuth: $('switch-auth'),
  switchHint: $('switch-hint'),

  // 资料弹窗
  profileModal: $('profile-modal'),
  profileForm: $('profile-form'),
  displayName: $('display-name'),
  age: $('age'),
  region: $('region'),
  interests: $('interests'),
  bio: $('bio'),
  isPublic: $('is-public'),
  contactFields: $('contact-fields'),
  saveProfile: $('save-profile'),
  deleteProfile: $('delete-profile'),
  profileMessage: $('profile-message'),

  // 发现页
  search: $('search'),
  regionFilter: $('region-filter'),
  sortFilter: $('sort-filter'),
  peopleGrid: $('people-grid'),
  memberCount: $('member-count'),
  notice: $('notice'),

  // 详情弹窗
  detailModal: $('detail-modal'),
  announcementArea: $('announcement-area'),
  detailContent: $('detail-content'),
};

/* =========================================================
   全局状态
   ========================================================= */

const state = {
  session: null,
  user: null,
  profile: null,
  contacts: [],
  people: [],
  authMode: 'signin',
  announcements: [],
  announcementReads: new Set(),
};

/* =========================================================
   工具函数
   ========================================================= */

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function initialOf(name) {
  const chars = [...String(name ?? '').trim()];
  return chars.length ? chars[0] : '?';
}

function formatMonth(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function parseInterests(raw) {
  return [...new Set(
    String(raw ?? '')
      .split(/[,，、;；\/|\n\r]+/)
      .map((s) => s.trim().slice(0, LIMITS.interestMax))
      .filter(Boolean)
  )].slice(0, LIMITS.interestCount);
}

function translateError(err) {
  const message = String(err?.message ?? '');
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return '邮箱或密码不正确。';
  if (m.includes('email not confirmed')) return '邮箱尚未验证，请先查收验证邮件。';
  if (m.includes('user already registered')) return '该邮箱已注册，请直接登录。';
  if (m.includes('password should be at least')) return '密码太短，至少需要 8 位。';
  if (m.includes('unable to validate email') || m.includes('invalid email')) return '邮箱格式不正确。';
  if (m.includes('rate limit') || m.includes('too many requests')) return '操作太频繁，请稍后再试。';
  if (m.includes('row-level security')) return '没有权限执行该操作。';
  if (m.includes('duplicate key')) return '存在重复数据，请检查后重试。';
  if (m.includes('failed to fetch') || m.includes('networkerror')) return '网络异常，请检查网络后重试。';
  return message || '操作失败，请稍后重试。';
}

function setBusy(button, busy, busyText) {
  if (!button) return;
  if (busy) {
    button.dataset.idleText = button.textContent;
    button.textContent = busyText || '处理中…';
    button.disabled = true;
  } else {
    if (button.dataset.idleText) button.textContent = button.dataset.idleText;
    button.disabled = false;
  }
}

let noticeTimer = null;
function showNotice(text, kind = 'info') {
  if (!els.notice) return;
  els.notice.textContent = text;
  els.notice.classList.remove('hidden');
  els.notice.style.color = kind === 'error' ? '#e18d9b' : '';
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => els.notice.classList.add('hidden'), 4500);
}

/* =========================================================
   弹窗控制
   ========================================================= */

const MODALS = () => ({
  auth: els.authModal,
  profile: els.profileModal,
  detail: els.detailModal,
});

function openModal(modal) {
  if (!modal) return;
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeModal(modal) {
  if (!modal) return;
  modal.classList.add('hidden');
  if (!Object.values(MODALS()).some((m) => m && !m.classList.contains('hidden'))) {
    document.body.style.overflow = '';
  }
}

function bindModalClose() {
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeModal(MODALS()[btn.dataset.close]);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const top = [els.detailModal, els.profileModal, els.authModal]
      .find((m) => m && !m.classList.contains('hidden'));
    if (top) closeModal(top);
  });
}

/* =========================================================
   认证
   ========================================================= */

function applyAuthMode() {
  const isSignup = state.authMode === 'signup';
  els.authTitle.textContent = isSignup ? '创建账号' : '欢迎回来';
  els.authSub.textContent = isSignup ? '注册后即可创建你的个人名片。' : '登录后管理你的个人名片。';
  els.authSubmit.textContent = isSignup ? '注册' : '登录';
  els.switchHint.textContent = isSignup ? '已经有账号？' : '还没有账号？';
  els.switchAuth.textContent = isSignup ? '直接登录' : '创建账号';
  els.authPassword.autocomplete = isSignup ? 'new-password' : 'current-password';
}

function openAuthModal(mode = 'signin') {
  state.authMode = mode;
  applyAuthMode();
  els.authMessage.textContent = '';
  openModal(els.authModal);
  setTimeout(() => els.authEmail.focus(), 60);
}

function refreshAuthUI() {
  const signedIn = !!state.user;
  els.authOpen.classList.toggle('hidden', signedIn);
  els.logout.classList.toggle('hidden', !signedIn);

  if (signedIn) {
    const nick = state.profile?.nickname;
    els.userLabel.textContent = nick ? `你好，${nick}` : '已登录';
  } else {
    els.userLabel.textContent = '';
  }

  els.profileOpen.textContent = state.profile ? '✎ 编辑资料' : '＋ 发布资料';
}

async function syncAuth(session) {
  state.session = session ?? null;
  state.user = session?.user ?? null;
  if (state.user) {
    await loadMyProfile();
  } else {
    state.profile = null;
    state.contacts = [];
  }
  refreshAuthUI();
}

async function loadMyProfile() {
  if (!state.user) {
    state.profile = null;
    state.contacts = [];
    return;
  }

  const [profileRes, contactsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', state.user.id).maybeSingle(),
    supabase.from('contacts').select('*').eq('user_id', state.user.id).order('created_at', { ascending: true }),
  ]);

  if (profileRes.error) console.warn('[profile] 读取失败：', profileRes.error.message);
  if (contactsRes.error) console.warn('[contacts] 读取失败：', contactsRes.error.message);

  state.profile = profileRes.data ?? null;
  state.contacts = contactsRes.data ?? [];
}

async function handleAuthSubmit(event) {
  event.preventDefault();

  const email = els.authEmail.value.trim();
  const password = els.authPassword.value;

  if (!email || !password) {
    els.authMessage.textContent = '请填写邮箱和密码。';
    return;
  }
  if (state.authMode === 'signup' && password.length < 8) {
    els.authMessage.textContent = '密码至少需要 8 位。';
    return;
  }

  els.authMessage.textContent = '';
  setBusy(els.authSubmit, true, state.authMode === 'signup' ? '注册中…' : '登录中…');

  try {
    if (state.authMode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + window.location.pathname },
      });
      if (error) throw error;

      if (data.session) {
        // 项目关闭了邮箱验证，注册后直接登录
        await syncAuth(data.session);
        closeModal(els.authModal);
        els.authForm.reset();
        await loadPeople();
        showNotice('注册成功，欢迎加入扩列！');
        openProfileModal();
      } else {
        els.authMessage.textContent = '注册成功！请前往邮箱点击验证链接完成验证，再回来登录。';
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      await syncAuth(data.session);
      closeModal(els.authModal);
      els.authForm.reset();
      await loadPeople();
      showNotice('登录成功，欢迎回来。');
    }
  } catch (err) {
    els.authMessage.textContent = translateError(err);
  } finally {
    setBusy(els.authSubmit, false);
    applyAuthMode();
  }
}

async function handleLogout() {
  try {
    await supabase.auth.signOut();
    await syncAuth(null);
    els.profileForm.reset();
    els.contactFields.innerHTML = '';
    showNotice('已退出登录。');
  } catch (err) {
    showNotice(translateError(err), 'error');
  }
}

/* =========================================================
   个人资料
   ========================================================= */

function renderContactFields() {
  els.contactFields.innerHTML = PLATFORMS.map((platform) => {
    const existing = state.contacts.find((c) => c.platform === platform);
    const value = existing?.value ?? '';
    const isPublic = !!existing?.is_public;
    return `
      <div class="contact-line" data-platform="${esc(platform)}">
        <span>${esc(platform)}</span>
        <input class="contact-value" type="text" maxlength="${LIMITS.contactValue}"
               placeholder="填写你的 ${esc(platform)}" value="${esc(value)}">
        <label><input class="contact-public" type="checkbox" ${isPublic ? 'checked' : ''}>公开</label>
      </div>`;
  }).join('');
}

function fillProfileForm() {
  const p = state.profile;
  els.displayName.value = p?.nickname ?? '';
  els.age.value = p?.age ?? '';
  els.region.value = p?.region ?? '';
  els.interests.value = Array.isArray(p?.interests) ? p.interests.join('、') : '';
  els.bio.value = p?.bio ?? '';
  els.isPublic.checked = p ? !!p.is_public : true;
  renderContactFields();
  els.deleteProfile.classList.toggle('hidden', !p);
}

function openProfileModal() {
  if (!state.user) {
    openAuthModal('signin');
    els.authMessage.textContent = '请先登录，再创建你的名片。';
    return;
  }
  fillProfileForm();
  els.profileMessage.textContent = '';
  openModal(els.profileModal);
  setTimeout(() => els.displayName.focus(), 60);
}

function collectContacts() {
  return [...els.contactFields.querySelectorAll('.contact-line')].map((line) => ({
    platform: line.dataset.platform,
    value: line.querySelector('.contact-value').value.trim(),
    isPublic: line.querySelector('.contact-public').checked,
  }));
}

async function saveContacts(userId) {
  const rows = collectContacts();

  for (const row of rows) {
    if (row.value) {
      if (row.value.length > LIMITS.contactValue) {
        throw new Error(`${row.platform} 的联系方式过长（最多 ${LIMITS.contactValue} 字符）。`);
      }
      const { error } = await supabase
        .from('contacts')
        .upsert(
          {
            user_id: userId,
            platform: row.platform,
            value: row.value,
            is_public: row.isPublic,
          },
          { onConflict: 'user_id,platform' }
        );
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from('contacts')
        .delete()
        .eq('user_id', userId)
        .eq('platform', row.platform);
      if (error) throw error;
    }
  }
}

async function handleProfileSubmit(event) {
  event.preventDefault();

  if (!state.user) {
    openAuthModal('signin');
    return;
  }

  const nickname = els.displayName.value.trim();
  if (!nickname) {
    els.profileMessage.textContent = '请填写昵称。';
    els.displayName.focus();
    return;
  }
  if ([...nickname].length > LIMITS.nickname) {
    els.profileMessage.textContent = `昵称最多 ${LIMITS.nickname} 个字符。`;
    return;
  }

  const ageRaw = els.age.value.trim();
  let age = null;
  if (ageRaw) {
    const parsed = Number(ageRaw);
    if (!Number.isInteger(parsed) || parsed < LIMITS.ageMin || parsed > LIMITS.ageMax) {
      els.profileMessage.textContent = `年龄需在 ${LIMITS.ageMin}–${LIMITS.ageMax} 之间。`;
      return;
    }
    age = parsed;
  }

  const region = els.region.value.trim();
  if (region.length > LIMITS.region) {
    els.profileMessage.textContent = `地区最多 ${LIMITS.region} 个字符。`;
    return;
  }

  const interests = parseInterests(els.interests.value);
  const bio = els.bio.value.trim();
  if (bio.length > LIMITS.bio) {
    els.profileMessage.textContent = `个性签名最多 ${LIMITS.bio} 个字符。`;
    return;
  }

  els.profileMessage.textContent = '';
  setBusy(els.saveProfile, true, '保存中…');

  try {
    const payload = {
      id: state.user.id,
      nickname,
      age,
      region: region || null,
      interests,
      bio,
      is_public: els.isPublic.checked,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' });
    if (error) throw error;

    await saveContacts(state.user.id);

    await loadMyProfile();
    await loadPeople();
    refreshAuthUI();

    closeModal(els.profileModal);
    showNotice('名片已保存 ✓');
  } catch (err) {
    els.profileMessage.textContent = translateError(err);
  } finally {
    setBusy(els.saveProfile, false);
  }
}

async function handleDeleteProfile() {
  if (!state.user || !state.profile) return;

  const confirmed = window.confirm('确定要删除你的个人资料吗？联系方式会一并删除，且无法恢复。');
  if (!confirmed) return;

  els.profileMessage.textContent = '';
  try {
    // 先删联系方式，再删主资料（即使外键没有级联也不会留下孤儿数据）
    const { error: contactsError } = await supabase
      .from('contacts')
      .delete()
      .eq('user_id', state.user.id);
    if (contactsError) throw contactsError;

    const { error: profileError } = await supabase
      .from('profiles')
      .delete()
      .eq('id', state.user.id);
    if (profileError) throw profileError;

    await loadMyProfile();
    await loadPeople();
    refreshAuthUI();

    closeModal(els.profileModal);
    showNotice('你的资料已删除。');
  } catch (err) {
    els.profileMessage.textContent = translateError(err);
  }
}

/* =========================================================
   发现页：加载 / 筛选 / 渲染
   ========================================================= */

async function loadPeople() {
  els.peopleGrid.innerHTML = '<div class="empty-state">正在寻找新朋友…</div>';
  els.memberCount.textContent = '正在加载';

  const { data, error } = await supabase
    .from('profiles')
    .select('id, nickname, age, region, interests, bio, created_at')
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(300);

  if (error) {
    console.error('[people] 加载失败：', error);
    els.peopleGrid.innerHTML = `<div class="empty-state">加载失败：${esc(translateError(error))}</div>`;
    els.memberCount.textContent = '暂不可用';
    showNotice('无法加载公开资料，请稍后刷新。', 'error');
    return;
  }

  state.people = data ?? [];
  buildRegionOptions();
  renderPeople();
}

function buildRegionOptions() {
  const current = els.regionFilter.value;
  const regions = [...new Set(state.people.map((p) => p.region).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));

  els.regionFilter.innerHTML =
    '<option value="">所有地区</option>' +
    regions.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join('');

  if (regions.includes(current)) els.regionFilter.value = current;
}

function filterPeople() {
  const keyword = els.search.value.trim().toLowerCase();
  const region = els.regionFilter.value;

  let list = state.people.filter((p) => {
    if (region && p.region !== region) return false;
    if (!keyword) return true;
    const haystack = [
      p.nickname,
      p.region,
      p.bio,
      ...(Array.isArray(p.interests) ? p.interests : []),
    ].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(keyword);
  });

  if (els.sortFilter.value === 'name') {
    list = [...list].sort((a, b) =>
      String(a.nickname ?? '').localeCompare(String(b.nickname ?? ''), 'zh-Hans-CN')
    );
  }
  // 无论选择最新加入还是昵称排序，管理员名片都优先置顶。
  list.sort((a, b) => Number(b.id === PINNED_PROFILE_ID) - Number(a.id === PINNED_PROFILE_ID));

  // 'new' 已在服务端按 created_at 倒序返回
  return list;
}

function cardHtml(person) {
  const meta = [person.region, person.age ? `${person.age} 岁` : ''].filter(Boolean).join(' · ') || '来自未知星球';
  const tags = (Array.isArray(person.interests) ? person.interests : [])
    .slice(0, 4)
    .map((t) => `<span class="tag">${esc(t)}</span>`)
    .join('');
  const bio = person.bio ? esc(person.bio) : '这个人很神秘，还没有写签名。';

  return `
    <article class="person-card ${person.id === PINNED_PROFILE_ID ? 'is-pinned' : ''}" data-id="${esc(person.id)}" tabindex="0" role="button" aria-label="查看 ${esc(person.nickname)} 的名片">
      <div class="person-top">
        <div class="avatar">${esc(initialOf(person.nickname))}</div>
        <div>
          <div class="person-name">${esc(person.nickname)}${person.id === PINNED_PROFILE_ID ? '<span class="pinned-label">创始人</span>' : ''}</div>
          <div class="person-meta">${esc(meta)}</div>
        </div>
      </div>
      <p class="person-bio">${bio}</p>
      <div class="tags">${tags}</div>
      <div class="card-foot">
        <span>加入于 ${esc(formatMonth(person.created_at)) || '—'}</span>
        <span>查看名片 →</span>
      </div>
    </article>`;
}

function renderPeople() {
  const list = filterPeople();

  if (!list.length) {
    els.peopleGrid.innerHTML = state.people.length
      ? '<div class="empty-state">没有找到匹配的人，换个关键词试试。</div>'
      : '<div class="empty-state">还没有人发布名片，来当第一个吧。</div>';
  } else {
    els.peopleGrid.innerHTML = list.map(cardHtml).join('');
  }

  const total = state.people.length;
  const shown = list.length;
  els.memberCount.textContent = shown === total
    ? `${total} 位成员`
    : `${shown} / ${total} 位成员`;
}

/* =========================================================
   详情弹窗
   ========================================================= */

function linkifyContact(value) {
  const text = String(value ?? '');
  if (/^https?:\/\//i.test(text)) {
    return `<a href="${esc(text)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  }
  return `<span class="contact-value-text">${esc(text)}</span>`;
}

function detailHtml(person, contacts) {
  const meta = [person.region, person.age ? `${person.age} 岁` : ''].filter(Boolean).join(' · ') || '来自未知星球';
  const interests = Array.isArray(person.interests) ? person.interests : [];

  const interestsHtml = interests.length
    ? `<div class="detail-section"><h4>兴趣</h4><div class="tags">${
        interests.map((t) => `<span class="tag">${esc(t)}</span>`).join('')
      }</div></div>`
    : '';

  const contactsHtml = contacts.length
    ? `<div class="detail-section"><h4>联系方式</h4>${
        contacts.map((c) => `
          <div class="contact-item">
            <span>${esc(c.platform)}</span>
            ${linkifyContact(c.value)}
          </div>`).join('')
      }</div>`
    : `<div class="detail-section"><h4>联系方式</h4>
        <div class="contact-item"><span>暂未公开</span><span>对方还没有公开联系方式</span></div>
      </div>`;

  return `
    <div class="detail-head">
      <div class="avatar">${esc(initialOf(person.nickname))}</div>
      <div>
        <div class="detail-name">${esc(person.nickname)}</div>
        <div class="detail-sub">${esc(meta)} · 加入于 ${esc(formatMonth(person.created_at)) || '—'}</div>
      </div>
    </div>
    <div class="detail-bio">${person.bio ? esc(person.bio) : '这个人很神秘，还没有写签名。'}</div>
    ${interestsHtml}
    ${contactsHtml}
    <button class="report-user" data-report-user="${esc(person.id)}">举报此用户</button>
  `;
}

async function openDetail(id) {
  const person = state.people.find((p) => p.id === id);
  if (!person) return;

  els.detailContent.innerHTML = '<div class="empty-state">正在加载…</div>';
  openModal(els.detailModal);

  const { data, error } = await supabase
    .from('contacts')
    .select('platform, value, is_public')
    .eq('user_id', id)
    .eq('is_public', true);

  if (error) {
    console.warn('[detail] 联系方式读取失败：', error.message);
    els.detailContent.innerHTML = detailHtml(person, []);
    return;
  }

  els.detailContent.innerHTML = detailHtml(person, data ?? []);
}


/* =========================================================
   全站播报
   ========================================================= */
function announcementReadKey(id){return `kuolie-announcement-read-${id}`;}
function hasReadAnnouncement(id){
  return state.announcementReads.has(id)||localStorage.getItem(announcementReadKey(id))==='1';
}
async function loadAnnouncements(){
  if(!els.announcementArea)return;
  const {data,error}=await supabase.from('announcements')
    .select('id,title,body,severity,pinned,publish_at,created_at')
    .eq('status','published').lte('publish_at',new Date().toISOString())
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order('pinned',{ascending:false}).order('publish_at',{ascending:false}).limit(5);
  if(error){console.warn('[announcements] load failed:',error.message);return;}
  state.announcements=data??[];
  state.announcementReads=new Set();
  if(state.user&&state.announcements.length){
    const ids=state.announcements.map(a=>a.id);
    const {data:reads}=await supabase.from('announcement_reads').select('announcement_id').in('announcement_id',ids).eq('user_id',state.user.id);
    (reads??[]).forEach(r=>state.announcementReads.add(r.announcement_id));
  }
  renderAnnouncements();
}
function renderAnnouncements(){
  if(!els.announcementArea)return;
  const visible=state.announcements.filter(a=>!hasReadAnnouncement(a.id)||a.severity==='normal');
  if(!visible.length){els.announcementArea.innerHTML='';return;}
  els.announcementArea.innerHTML=visible.map(a=>{
    const important=a.severity!=='normal';
    const label=a.severity==='urgent'?'紧急通知':a.severity==='important'?'重要公告':'全站播报';
    const read=hasReadAnnouncement(a.id);
    return `<article class="announcement-item" data-severity="${esc(a.severity)}">
      <div class="announcement-kicker">◈ ${label}</div>
      <div class="announcement-copy"><strong>${esc(a.title)}</strong><p>${esc(a.body)}</p><div class="announcement-meta">${esc(new Date(a.publish_at).toLocaleString())}${a.pinned?' · 置顶':''}</div></div>
      <div class="announcement-actions">${important?'<button class="ack" data-ann-read="'+esc(a.id)+'">'+(read?'已确认':'我已阅读')+'</button>':'<button data-ann-dismiss="'+esc(a.id)+'">关闭</button>'}</div>
    </article>`;
  }).join('');
}
async function markAnnouncementRead(id){
  state.announcementReads.add(id);
  localStorage.setItem(announcementReadKey(id),'1');
  if(state.user){
    const {error}=await supabase.from('announcement_reads').insert({announcement_id:id,user_id:state.user.id});
    if(error&&error.code!=='23505')console.warn('[announcements] read receipt failed:',error.message);
  }
  renderAnnouncements();
}

/* =========================================================
   事件绑定
   ========================================================= */

function bindEvents() {
  els.announcementArea?.addEventListener('click',async e=>{
    const read=e.target.closest('[data-ann-read]');
    const dismiss=e.target.closest('[data-ann-dismiss]');
    if(read)await markAnnouncementRead(read.dataset.annRead);
    if(dismiss){localStorage.setItem(announcementReadKey(dismiss.dataset.annDismiss),'1');renderAnnouncements();}
  });
  els.detailContent.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-report-user]');
    if (!button) return;
    if (!state.user) { showNotice('请先登录后再举报。', 'error'); closeModal(els.detailModal); openAuthModal('signin'); return; }
    if (button.dataset.reportUser === state.user.id) { showNotice('不能举报自己的账号。', 'error'); return; }
    const reasonChoice = window.prompt('举报原因：1 骚扰  2 不当/色情内容  3 冒充  4 垃圾信息  5 诈骗  6 其他', '6');
    const reasons = { '1':'harassment', '2':'sexual', '3':'impersonation', '4':'spam', '5':'scam', '6':'other' };
    const reason = reasons[String(reasonChoice || '').trim()];
    if (!reason) return;
    const details = window.prompt('补充说明（选填，最多1000字）', '') || '';
    try {
      const { error } = await supabase.from('reports').insert({ reporter_id: state.user.id, reported_user_id: button.dataset.reportUser, reason, details: details.slice(0,1000) });
      if (error) throw error;
      showNotice('举报已提交，感谢你帮助维护社区安全。');
      closeModal(els.detailModal);
    } catch (err) { showNotice(translateError(err), 'error'); }
  });
  // 顶栏
  els.authOpen.addEventListener('click', () => openAuthModal('signin'));
  els.logout.addEventListener('click', handleLogout);
  els.profileOpen.addEventListener('click', openProfileModal);

  // 认证弹窗
  els.authForm.addEventListener('submit', handleAuthSubmit);
  els.switchAuth.addEventListener('click', (e) => {
    e.preventDefault();
    state.authMode = state.authMode === 'signin' ? 'signup' : 'signin';
    applyAuthMode();
    els.authMessage.textContent = '';
  });

  // 资料弹窗
  els.profileForm.addEventListener('submit', handleProfileSubmit);
  els.deleteProfile.addEventListener('click', handleDeleteProfile);

  // 底部 / Hero 入口
  els.heroJoin.addEventListener('click', () => {
    if (!state.user) openAuthModal('signup');
    else openProfileModal();
  });
  els.bottomJoin.addEventListener('click', () => {
    if (!state.user) openAuthModal('signup');
    else openProfileModal();
  });

  // 筛选
  els.search.addEventListener('input', renderPeople);
  els.regionFilter.addEventListener('change', renderPeople);
  els.sortFilter.addEventListener('change', renderPeople);

  // 卡片点击 / 键盘
  els.peopleGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.person-card');
    if (card?.dataset.id) openDetail(card.dataset.id);
  });
  els.peopleGrid.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('.person-card');
    if (!card?.dataset.id) return;
    e.preventDefault();
    openDetail(card.dataset.id);
  });
}

/* =========================================================
   启动
   ========================================================= */

async function init() {
  bindModalClose();
  bindEvents();
  applyAuthMode();

  // 先订阅状态变化，避免页面初始化期间错过登录/退出事件。
  // 回调内不直接调用 Supabase 查询，放到下一个任务中执行，避免 Auth 锁死。
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      state.session = null;
      state.user = null;
      state.profile = null;
      state.contacts = [];
      refreshAuthUI();
      window.setTimeout(() => { void Promise.all([loadPeople(),loadAnnouncements()]); }, 0);
      return;
    }

    if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
      state.session = session ?? null;
      state.user = session?.user ?? null;
      refreshAuthUI();
      window.setTimeout(() => {
        void (async () => {
          await loadMyProfile();
          refreshAuthUI();
          await Promise.all([loadPeople(),loadAnnouncements()]);
        })();
      }, 0);
      return;
    }

    if (event === 'TOKEN_REFRESHED' && session) {
      state.session = session;
      state.user = session.user;
    }
  });

  const { data, error } = await supabase.auth.getSession();
  if (error) console.warn('[auth] 读取会话失败：', error.message);

  await syncAuth(data?.session ?? null);
  await Promise.all([loadPeople(),loadAnnouncements()]);
}

init().catch((err) => {
  console.error('[init] 初始化失败：', err);
  showNotice('页面初始化失败，请刷新重试。', 'error');
});
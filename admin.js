import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://ahixsqrvjhnehuwfkeax.supabase.co","sb_publishable_SkDabtN1lv0KFOuh5vEySQ_kYHUzZZZ",{auth:{persistSession:true,autoRefreshToken:true,storageKey:"kuolie-auth"}});
const ADMIN_ID="ed0e0a0e-21c7-4ca3-950f-78416c8099cf", $=id=>document.getElementById(id);
let allUsers=[],currentUser=null;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function msg(t){$("global-message").textContent=t;setTimeout(()=>$("global-message").textContent="",5000)}
async function api(action,extra={}){const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error("登录状态已失效");const {data,error}=await supabase.functions.invoke("kuolie-admin",{body:{action,...extra}});if(error)throw error;if(data?.error)throw Error(data.error);return data}
function showLogin(t=""){$("login-panel").classList.remove("hidden");$("dashboard").classList.add("hidden");$("login-message").textContent=t}
async function start(){const {data:{user}}=await supabase.auth.getUser();if(!user)return showLogin();if(user.id!==ADMIN_ID){await supabase.auth.signOut();return showLogin("此账号没有管理员权限。")} $("login-panel").classList.add("hidden");$("dashboard").classList.remove("hidden");$("logout").classList.remove("hidden");$("admin-email").textContent=user.email??"管理员";await refresh()}
async function refresh(){try{const d=await api("dashboard");$("stat-users").textContent=d.users;$("stat-profiles").textContent=d.profiles;$("stat-reports").textContent=d.reports;$("stat-actions").textContent=d.actions;await loadUsers()}catch(e){msg(e.message)}}
async function loadUsers(){const d=await api("users");allUsers=d.users??[];renderUsers()}
function renderUsers(){const q=$("user-search").value.trim().toLowerCase();const rows=allUsers.filter(u=>u.id!==ADMIN_ID&&[u.email,u.profile?.nickname].some(v=>String(v??"").toLowerCase().includes(q)));$("users-body").innerHTML=rows.map(u=>{const banned=!!u.banned_until&&new Date(u.banned_until)>new Date();return `<tr><td>${esc(u.profile?.nickname??"未创建名片")}<div class="muted">${esc(u.id.slice(0,8))}</div></td><td>${esc(u.email)}</td><td>${esc(new Date(u.created_at).toLocaleDateString())}</td><td class="status ${banned?"banned":""}">${banned?"已封禁":u.profile?.is_public===false?"资料隐藏":"正常"}</td><td><div class="actions"><button class="btn" data-detail="${esc(u.id)}">详情 / 编辑</button><button class="btn" data-action="send_reset" data-id="${esc(u.id)}">重置密码</button><button class="btn ${banned?"":"danger"}" data-action="${banned?"unban_user":"ban_user"}" data-id="${esc(u.id)}">${banned?"解封":"封禁"}</button></div></td></tr>`}).join("")||'<tr><td colspan="5">没有匹配用户。</td></tr>'}
async function openUser(id){try{const d=await api("user_detail",{userId:id});currentUser=d.user;$("detail-title").textContent=d.user.profile?.nickname||d.user.email||"用户详情";$("detail-email").textContent=d.user.email||"";$("edit-nickname").value=d.user.profile?.nickname||"";$("edit-age").value=d.user.profile?.age??"";$("edit-region").value=d.user.profile?.region||"";$("edit-bio").value=d.user.profile?.bio||"";$("edit-interests").value=(d.user.profile?.interests||[]).join(", ");$("edit-public").checked=!!d.user.profile?.is_public;$("contact-list").innerHTML=(d.contacts||[]).map(c=>`<div class="contact-row"><span>${esc(c.platform)} · ${esc(c.value)} · ${c.is_public?"公开":"私密"}</span><button class="btn danger" data-contact-delete="${esc(c.id)}">删除</button></div>`).join("")||"暂无联系方式";$("warning-list").innerHTML=(d.warnings||[]).map(w=>`<p>${esc(new Date(w.created_at).toLocaleString())} · ${esc(w.reason)}</p>`).join("")||"暂无警告记录";$("user-detail").classList.remove("hidden")}catch(e){msg(e.message)}}
async function loadReports(){const d=await api("reports");$("reports-list").innerHTML=(d.reports||[]).map(r=>`<article class="report"><strong>${esc(r.reason)}</strong><p>${esc(r.details)}</p><small>用户：${esc(r.reported_user_id)} · ${esc(new Date(r.created_at).toLocaleString())}</small><div class="actions"><button class="btn" data-report="${esc(r.id)}" data-status="reviewed">已查看</button><button class="btn" data-report="${esc(r.id)}" data-status="dismissed">驳回</button><button class="btn danger" data-report="${esc(r.id)}" data-status="actioned">已处理</button></div></article>`).join("")||'<div class="empty">暂无举报。</div>'}

async function loadAnnouncements(){
 const d=await api("announcements");const rows=d.announcements||[];
 $("announcements-body").innerHTML=rows.map(a=>{
  const level=a.severity==="urgent"?"紧急":a.severity==="important"?"重要":"普通";
  const status=a.status==="withdrawn"?"已撤回":new Date(a.publish_at)>new Date()?"定时发布":a.status==="scheduled"?"定时发布":"已发布";
  return `<tr><td class="announcement-row-title">${esc(a.title)}<small>${esc(new Date(a.publish_at).toLocaleString())}${a.pinned?" · 置顶":""}</small></td><td><span class="badge ${esc(a.severity)}">${level}</span></td><td>${status}</td><td>${a.read_count??0}</td><td><div class="actions"><button class="btn" data-ann-edit="${esc(a.id)}">编辑</button>${a.status!=="withdrawn"?'<button class="btn danger" data-ann-withdraw="'+esc(a.id)+'">撤回</button>':''}</div></td></tr>`;
 }).join("")||'<tr><td colspan="5">暂无公告。</td></tr>';
 window.kuolieAnnouncements=rows;
}
function resetAnnouncementForm(){
 $("announcement-id").value="";$("announcement-title").value="";$("announcement-body").value="";
 $("announcement-severity").value="normal";$("announcement-pinned").checked=false;$("announcement-publish").value="";
}

async function loadLogs(){const d=await api("logs");$("logs-body").innerHTML=(d.logs||[]).map(l=>`<tr><td>${esc(new Date(l.created_at).toLocaleString())}</td><td>${esc(l.action)}</td><td>${esc(l.target_user_id||"—")}</td><td>${esc(JSON.stringify(l.details||{}))}</td></tr>`).join("")||'<tr><td colspan="4">暂无记录。</td></tr>'}
$("login-form").addEventListener("submit",async e=>{e.preventDefault();$("login-message").textContent="正在登录…";const {error}=await supabase.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)return showLogin(error.message);await start()});
$("logout").addEventListener("click",async()=>{await supabase.auth.signOut();showLogin("已退出登录。");$("logout").classList.add("hidden")});
$("user-search").addEventListener("input",renderUsers);
$("users-body").addEventListener("click",async e=>{const d=e.target.closest("[data-detail]");if(d)return openUser(d.dataset.detail);const b=e.target.closest("[data-action]");if(!b)return;let x={userId:b.dataset.id};if(b.dataset.action==="ban_user"){x.duration=prompt("封禁时长：1d、3d、7d、30d、permanent","7d");if(!x.duration)return;x.reason=prompt("封禁原因（必填）","违反社区规则")||"";if(!x.reason.trim())return msg("请填写封禁原因")}else if(!confirm("确认执行该操作？"))return;try{await api(b.dataset.action,x);msg("操作成功");await refresh()}catch(err){msg(err.message)}});
$("save-user").addEventListener("click",async()=>{if(!currentUser)return;try{await api("update_profile",{userId:currentUser.id,profile:{nickname:$("edit-nickname").value.trim(),age:$("edit-age").value?Number($("edit-age").value):null,region:$("edit-region").value.trim(),bio:$("edit-bio").value.trim(),interests:$("edit-interests").value.split(/[,，、]/).map(x=>x.trim()).filter(Boolean).slice(0,30),is_public:$("edit-public").checked}});msg("资料已更新");await refresh();await openUser(currentUser.id)}catch(e){msg(e.message)}});
$("warn-user").addEventListener("click",async()=>{if(!currentUser)return;const reason=prompt("警告原因");if(!reason?.trim())return;try{await api("warn_user",{userId:currentUser.id,reason:reason.trim()});msg("警告已记录");await openUser(currentUser.id)}catch(e){msg(e.message)}});
$("delete-user").addEventListener("click",async()=>{if(!currentUser)return;if(prompt(`永久删除账号及关联数据。请输入该用户邮箱确认：${currentUser.email}`)!==currentUser.email)return;try{await api("delete_user",{userId:currentUser.id,confirmation:currentUser.email});$("user-detail").classList.add("hidden");currentUser=null;msg("账号已删除");await refresh()}catch(e){msg(e.message)}});
$("contact-list").addEventListener("click",async e=>{const b=e.target.closest("[data-contact-delete]");if(!b||!confirm("删除这条联系方式？"))return;try{await api("delete_contact",{contactId:b.dataset.contactDelete});msg("联系方式已删除");await openUser(currentUser.id)}catch(err){msg(err.message)}});
$("close-detail").addEventListener("click",()=>$("user-detail").classList.add("hidden"));
$("announcement-form").addEventListener("submit",async e=>{
 e.preventDefault();const id=$("announcement-id").value||null;
 const publish=$("announcement-publish").value?new Date($("announcement-publish").value).toISOString():new Date().toISOString();
 try{await api("announcement_save",{announcementId:id,title:$("announcement-title").value.trim(),body:$("announcement-body").value.trim(),severity:$("announcement-severity").value,pinned:$("announcement-pinned").checked,publishAt:publish});msg("公告已保存");resetAnnouncementForm();await loadAnnouncements()}catch(err){msg(err.message)}
});
$("announcement-reset").addEventListener("click",resetAnnouncementForm);
$("announcements-body").addEventListener("click",async e=>{
 const edit=e.target.closest("[data-ann-edit]"),withdraw=e.target.closest("[data-ann-withdraw]");
 if(edit){const a=(window.kuolieAnnouncements||[]).find(x=>x.id===edit.dataset.annEdit);if(!a)return;
  $("announcement-id").value=a.id;$("announcement-title").value=a.title;$("announcement-body").value=a.body;
  $("announcement-severity").value=a.severity;$("announcement-pinned").checked=!!a.pinned;
  $("announcement-publish").value=new Date(new Date(a.publish_at).getTime()-new Date(a.publish_at).getTimezoneOffset()*60000).toISOString().slice(0,16);$("announcement-form").scrollIntoView({behavior:"smooth"});return;
 }
 if(withdraw){if(!confirm("撤回后用户将不再看到这条公告，确认继续？"))return;
  try{await api("announcement_withdraw",{announcementId:withdraw.dataset.annWithdraw});msg("公告已撤回");await loadAnnouncements()}catch(err){msg(err.message)}
 }
});
$("reports-list").addEventListener("click",async e=>{const b=e.target.closest("[data-report]");if(!b)return;try{await api("resolve_report",{reportId:b.dataset.report,status:b.dataset.status});await loadReports();msg("举报已更新")}catch(err){msg(err.message)}});
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",async()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));["users","reports","logs","announcements"].forEach(t=>$(`${t}-panel`).classList.toggle("hidden",t!==b.dataset.tab));if(b.dataset.tab==="reports")await loadReports();if(b.dataset.tab==="logs")await loadLogs();if(b.dataset.tab==="announcements")await loadAnnouncements()}));
supabase.auth.onAuthStateChange(e=>{if(e==="SIGNED_OUT")showLogin()});start().catch(e=>showLogin(e.message));

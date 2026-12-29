// Tuyển dụng WASU — giao diện
{
const DEF = {
  branches: ['Vĩnh Yên', 'Phú Thọ', 'Phúc Yên', 'Bắc Ninh'],
  positions: ['Phục vụ', 'Bếp', 'Phụ bếp', 'Thu ngân', 'Lễ tân', 'Tạp vụ', 'Quản lý'],
  sources: ['Quảng cáo Facebook', 'Người quen giới thiệu', 'TikTok', 'Zalo', 'Biển tuyển dụng tại quán', 'Khác'],
  passReasons: ['Có kinh nghiệm', 'Thái độ tốt', 'Giao tiếp tốt', 'Ca làm phù hợp', 'Chịu khó, muốn học', 'Làm được lâu dài', 'Khác'],
  failReasons: ['Thiếu kinh nghiệm', 'Không khớp ca làm', 'Lương mong muốn cao', 'Thái độ chưa phù hợp', 'Giao tiếp yếu', 'Không làm được lâu dài', 'Đã đủ người', 'Ứng viên không nhận việc'],
};
const CAT = { branches: 'Cơ sở', positions: 'Vị trí', sources: 'Nguồn ứng viên', passReasons: 'Lý do trúng tuyển', failReasons: 'Lý do không trúng tuyển' };
const RES = { pass: ['Trúng tuyển', 'green'], fail: ['Không trúng tuyển', 'red'], wait: ['Chờ quyết định', 'amber'] };
const SHIFTS = ['Full-time', 'Part-time sáng', 'Part-time tối', 'Part-time linh hoạt'];
const DRAFT = 'wasu-td-nguoi-pv';
const store = window.TD_STORE || firebaseStore();
const $ = id => document.getElementById(id);
const S = { user: null, acc: undefined, set: { ...DEF }, rows: null, accounts: [], view: 'nhap', edit: null, period: 'thang', f: { branch: '', result: '', position: '', q: '' }, err: '' };
let subs = [], candSub = null, toastT;

const today = () => dayKey(Date.now());
const vnDate = d => d ? d.split('-').reverse().join('/') : '';
const all = () => S.acc.branch === '*';
const canWrite = () => S.acc.role !== 'viewer';
const opts = (list, sel, first) => (first == null ? '' : `<option value="">${esc(first)}</option>`) + (sel && !list.includes(sel) ? [sel, ...list] : list).map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');
const pill = r => `<span class="pill ${RES[r]?.[1] || 'gray'}">${RES[r]?.[0] || '?'}</span>`;
const why = r => [...(r.reasons || []), r.note].filter(Boolean).join(' · ');
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 3500); }
let yayT;
function yay(t) { const e = $('yay'); e.hidden = true; void e.offsetWidth; e.innerHTML = `<img src="${img('hop')}" alt=""><b></b>`; e.lastChild.textContent = t; e.hidden = false; $('toast').hidden = true; clearTimeout(yayT); yayT = setTimeout(() => e.hidden = true, 1900); }
function errText(e) {
  const c = String(e?.code || '').replace(/^\w+\//, '');
  return ({
    'permission-denied': 'Tài khoản này không có quyền làm việc đó.',
    'invalid-credential': 'Sai tên đăng nhập hoặc mật khẩu.', 'wrong-password': 'Sai tên đăng nhập hoặc mật khẩu.', 'user-not-found': 'Sai tên đăng nhập hoặc mật khẩu.',
    'invalid-email': 'Tên đăng nhập chưa đúng.', 'weak-password': 'Mật khẩu cần ít nhất 6 ký tự.',
    'email-already-in-use': 'Tên đăng nhập này đã có người dùng. Chọn tên khác.',
    'too-many-requests': 'Nhập sai nhiều lần. Đợi vài phút rồi thử lại.', 'network-request-failed': 'Không có mạng. Kiểm tra kết nối rồi thử lại.',
  })[c] || `Có lỗi, thử lại sau${c ? ` (${c})` : ''}.`;
}
// Khi mất mạng, Firestore giữ lệnh ghi trong hàng đợi và không trả lời: báo cho người dùng thay vì treo nút
const timed = p => Promise.race([p.then(() => 'ok'), new Promise(r => setTimeout(r, 9000, 'slow'))]);
const SLOW = 'Mạng đang yếu nên chưa gửi được. Giữ trang này mở, app sẽ tự gửi khi có mạng.';

function range(p) {
  const t = today(), ym = t.slice(0, 7), y = +t.slice(0, 4), m = +t.slice(5, 7);
  const back = n => { const d = new Date(Date.UTC(y, m - 1 - n, 1)); return d.toISOString().slice(0, 7); };
  if (p === 'truoc') { const r = monthRange(back(1)); return [r.from, r.to]; }
  if (p === '3thang') return [back(2) + '-01', monthRange(ym).to];
  if (p === 'nam') return [`${y}-01-01`, `${y}-12-31`];
  if (p === 'tatca') return ['2000-01-01', '2999-12-31'];
  const r = monthRange(ym); return [r.from, r.to];
}
const PERIODS = { thang: 'Tháng này', truoc: 'Tháng trước', '3thang': '3 tháng gần đây', nam: 'Năm nay', tatca: 'Tất cả' };
const periodSel = () => `<select class="inp" id="fPeriod" aria-label="Thời gian">${Object.entries(PERIODS).map(([k, v]) => `<option value="${k}" ${k === S.period ? 'selected' : ''}>${v}</option>`).join('')}</select>`;

// ---------- khung ----------
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const VIEWS = {
  nhap: ['Nhập mới', svg('<circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 12-5M18 14v6M15 17h6"/>')],
  ds: ['Danh sách', svg('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>')],
  th: ['Tổng hợp', svg('<path d="M5 20V10M12 20V4M19 20v-7"/>')],
  cd: ['Thiết lập', svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>')],
};
const img = n => (window.TD_IMG && window.TD_IMG[n]) || (n === 'logo' ? 'logo.png' : `p-${n}.jpg`);
// Tài khoản cơ sở dùng tên đăng nhập; Firebase cần dạng email nên app tự ghép đuôi (không phải hộp thư thật)
const TAIL = '@tk.wasu.vn', NAME_OK = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const toUser = v => fold(v).replace(/\s+/g, ''), toEmail = v => { const u = toUser(v); return u.includes('@') ? u : u + TAIL; }, shown = e => String(e || '').replace(TAIL, '');
const HERO = { nhap: ['Ứng viên phỏng vấn', 'Nhập ngay sau buổi phỏng vấn', 'hop'], ds: ['Danh sách ứng viên', 'Chạm vào tên để xem hoặc sửa', 'cuon'], th: ['Tổng hợp', 'Ai đỗ, ai trượt và vì sao', 'cahoi'], cd: ['Thiết lập', 'Tài khoản và danh mục', 'mangve'] };
const stage = ([t, p, i], cls = '') => `<header class="stage ${cls}"><div class="wrap">${top()}${cls ? `<div class="art"><img src="${img(i)}" alt=""></div>` : ''}<h1>${esc(t)}</h1><p>${esc(p)}</p>${cls ? '' : `<div class="art"><img src="${img(i)}" alt=""></div>`}</div></header>`;
const views = () => [...(canWrite() ? ['nhap'] : []), 'ds', 'th', ...(S.acc.role === 'admin' ? ['cd'] : [])];
const top = () => `<div class="top"><div class="brand"><img class="mark" src="${img('logo')}" alt="WASU"><span><b>Tuyển dụng</b><small>${S.acc ? esc(S.acc.role === 'admin' ? 'Quản trị' : S.acc.role === 'viewer' ? 'Chỉ xem' : all() ? 'Tất cả cơ sở' : 'Cơ sở ' + S.acc.branch) : 'Dữ liệu phỏng vấn các cơ sở'}</small></span></div>${S.user ? '<button class="btn small" id="logout">Đăng xuất</button>' : ''}</div>`;

function render() {
  const app = $('app');
  if (S.acc === undefined) { app.innerHTML = '<p class="skel">Đang tải…</p>'; return; }
  if (!S.user) return loginView();
  if (!S.acc) {
    app.innerHTML = `${stage(['Chưa vào được', 'Tài khoản cần được cấp quyền', 'mangve'])}<div class="wrap body"><div class="card narrow"><h3>${S.err ? 'Chưa kiểm tra được tài khoản' : 'Tài khoản chưa có quyền tuyển dụng'}</h3><p class="ink2">${S.err ? esc(S.err) : `${esc(shown(S.user.email))} chưa được gắn với cơ sở nào. Nhờ quản trị thêm ở Tuyển dụng, mục Thiết lập.`}</p><button class="btn" id="again">Thử lại</button></div></div>`;
    $('logout').onclick = () => store.logout(); $('again').onclick = () => enter(S.user); return;
  }
  const v = views(); if (!v.includes(S.view)) S.view = v[0];
  app.innerHTML = `${stage(S.view === 'nhap' && S.edit ? ['Sửa thông tin', S.edit.name, 'hop'] : HERO[S.view])}<div class="wrap body"><main id="main"></main></div><nav class="tabs"><div class="in">${v.map(k => `<a href="#${k}" class="${k === S.view ? 'on' : ''}" ${k === S.view ? 'aria-current="page"' : ''}>${VIEWS[k][1]}<span>${VIEWS[k][0]}</span></a>`).join('')}</div></nav>`;
  $('logout').onclick = () => store.logout();
  ({ nhap: formView, ds: listView, th: sumView, cd: setView })[S.view]();
}

function loginView() {
  $('app').innerHTML = `${stage(['Đăng nhập', 'Dùng tài khoản quán đã cấp', 'khay'], 'login')}<div class="wrap body"><form class="card narrow" id="login">
    <label class="f" for="lgEmail">Tên đăng nhập</label><input class="inp" id="lgEmail" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required>
    <label class="f" for="lgPass">Mật khẩu</label><input class="inp" id="lgPass" type="password" autocomplete="current-password" required>
    <p class="err" id="lgErr" role="alert"></p>
    <div class="acts"><button class="btn primary" type="submit">Đăng nhập</button><button class="btn" type="button" id="forgot">Quên mật khẩu</button></div></form></div>`;
  $('login').onsubmit = async e => {
    e.preventDefault(); const b = e.submitter || e.target.querySelector('[type=submit]'); b.disabled = true; $('lgErr').textContent = '';
    try { await store.login(toEmail($('lgEmail').value), $('lgPass').value); } catch (x) { if ($('lgErr')) $('lgErr').textContent = errText(x); b.disabled = false; }
  };
  $('forgot').onclick = async () => {
    const m = $('lgEmail').value.trim(); if (!m) { $('lgErr').textContent = 'Nhập tên đăng nhập trước, rồi bấm lại Quên mật khẩu.'; return; }
    if (!m.includes('@')) { $('lgErr').textContent = 'Tài khoản cơ sở không tự lấy lại mật khẩu được. Nhờ quản trị tạo cho tài khoản mới.'; return; }
    try { await store.reset(m); toast('Đã gửi email đặt lại mật khẩu'); } catch (x) { $('lgErr').textContent = errText(x); }
  };
}

// ---------- nhập / sửa ----------
function formView() {
  const r = S.edit, x = r || { result: '', reasons: [], date: today() };
  let who = ''; try { who = localStorage.getItem(DRAFT) || ''; } catch {}
  const id = r ? r.id : store.newId(), stamp = r ? r.createdAt : Date.now();
  let dateTouched = !!r;
  $('main').innerHTML = `<form class="narrow" id="cand" novalidate>
  <div class="card">
    <label class="f" for="cName">Họ và tên *</label><input class="inp" id="cName" maxlength="80" autocomplete="off" value="${esc(x.name)}">
    <div class="g2"><div><label class="f" for="cPhone">Số điện thoại *</label><input class="inp" id="cPhone" type="tel" inputmode="tel" maxlength="16" autocomplete="off" value="${esc(x.phone)}"></div>
    <div><label class="f" for="cBirth">Năm sinh</label><input class="inp" id="cBirth" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(x.birth || '')}"></div></div>
    <div id="dup" role="status"></div>
    <div class="g2"><div><label class="f" for="cPos">Vị trí *</label><select class="inp" id="cPos">${opts(S.set.positions, x.position, 'Chọn vị trí')}</select></div>
    <div><label class="f" for="cShift">Ca làm</label><select class="inp" id="cShift">${opts(SHIFTS, x.shift, 'Chưa rõ')}</select></div>
    <div><label class="f" for="cBranch">Cơ sở *</label><select class="inp" id="cBranch" ${all() && !(r && S.acc.role !== 'admin') ? '' : 'disabled'}>${all() ? opts(S.set.branches, x.branch, 'Chọn cơ sở') : opts([S.acc.branch], S.acc.branch)}</select></div>
    <div><label class="f" for="cDate">Ngày phỏng vấn *</label><input class="inp" id="cDate" type="date" value="${esc(x.date)}"></div>
    <div><label class="f" for="cSrc">Biết đến quán qua</label><select class="inp" id="cSrc">${opts(S.set.sources, x.source, 'Chưa rõ')}</select></div>
    <div><label class="f" for="cWho">Người phỏng vấn *</label><input class="inp" id="cWho" maxlength="60" value="${esc(r ? x.interviewer : who)}"></div></div>
  </div>
  <div class="card">
    <fieldset><legend style="margin-top:0">Kết quả *</legend><div class="res">${Object.entries(RES).map(([k, v]) => `<label><input type="radio" name="result" class="${k}" value="${k}" ${x.result === k ? 'checked' : ''}><span>${v[0]}</span></label>`).join('')}</div></fieldset>
    <div id="whyBox"></div>
    <label class="f" for="cNote" id="noteLbl">Ghi chú</label><textarea class="inp" id="cNote" rows="3" maxlength="600">${esc(x.note)}</textarea>
    <label class="keep"><input type="checkbox" id="cKeep" ${x.keep ? 'checked' : ''}><span>Ứng viên đồng ý cho quán lưu hồ sơ để liên hệ ở đợt tuyển sau, kể cả khi không trúng tuyển</span></label>
    <p class="err" id="cErr" role="alert"></p>
    <button class="bigbtn in" type="submit" style="margin-top:14px">${r ? 'Lưu thay đổi' : 'Lưu ứng viên'}</button>
    ${r ? '<button class="btn" type="button" id="cancel" style="width:100%;margin-top:10px">Bỏ qua</button>' : ''}
  </div></form>`;
  const f = $('cand'), picked = { pass: [], fail: [], wait: [] };
  if (x.result) picked[x.result] = [...(x.reasons || [])];
  const res = () => f.querySelector('[name=result]:checked')?.value || '';
  const noteLbl = () => { const k = res(); $('noteLbl').textContent = picked[k]?.includes('Khác') ? 'Ghi rõ lý do khác *' : k === 'pass' || k === 'fail' ? 'Nói rõ thêm (hoặc lý do khác)' : 'Ghi chú'; };
  const drawWhy = () => {
    const k = res(), list = k === 'pass' ? S.set.passReasons : k === 'fail' ? S.set.failReasons : null;
    noteLbl();
    $('whyBox').innerHTML = !list ? '' : `<fieldset><legend>Vì sao ${RES[k][0].toLowerCase()}? *</legend><div class="chips">${[...new Set([...list, ...picked[k]])].map(t => `<label class="chip"><input type="checkbox" name="why" value="${esc(t)}" ${picked[k].includes(t) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>${k === 'pass' ? `<label class="f" for="cStart">Ngày bắt đầu đi làm</label><input class="inp" id="cStart" type="date" value="${esc(x.startDate || '')}">` : ''}`;
    $('whyBox').querySelectorAll('[name=why]').forEach(c => c.onchange = () => { picked[k] = [...f.querySelectorAll('[name=why]:checked')].map(i => i.value); noteLbl(); if (c.value === 'Khác' && c.checked) $('cNote').focus(); });
    if ($('cStart')) $('cStart').onchange = e => x.startDate = e.target.value;
  };
  f.querySelectorAll('[name=result]').forEach(i => i.onchange = drawWhy); drawWhy();
  $('cDate').onchange = () => dateTouched = true;
  const phone = () => $('cPhone').value.replace(/[^\d+]/g, '').replace(/^\+?84(?=\d{9}$)/, '0');
  $('cPhone').onblur = async () => {
    const p = phone(), box = $('dup'); box.innerHTML = ''; if (p.length < 9) return;
    try {
      const old = (await store.byPhone(p, S.acc.branch)).filter(o => o.id !== id).sort((a, b) => b.date.localeCompare(a.date));
      if (old.length && box.isConnected && phone() === p) box.innerHTML = `<div class="notice amber" style="margin:12px 0 0"><span>Số này đã phỏng vấn ngày ${vnDate(old[0].date)} tại ${esc(old[0].branch)}: ${esc(old[0].name)}, ${RES[old[0].result][0].toLowerCase()}${why(old[0]) ? ` (${esc(why(old[0]))})` : ''}.</span></div>`;
    } catch (e) { console.warn(e); }
  };
  if ($('cancel')) $('cancel').onclick = () => { S.edit = null; go('ds'); };
  f.onsubmit = async e => {
    e.preventDefault();
    const k = res(), birth = $('cBirth').value.trim(), y = +today().slice(0, 4);
    const d = {
      name: $('cName').value.trim().replace(/\s+/g, ' '), phone: phone(), birth: birth ? +birth : null, position: $('cPos').value, shift: $('cShift').value,
      branch: $('cBranch').value, date: dateTouched ? $('cDate').value : today(), source: $('cSrc').value, interviewer: $('cWho').value.trim(),
      result: k, reasons: k === 'wait' ? [] : picked[k] || [], note: $('cNote').value.trim(), startDate: k === 'pass' ? ($('cStart')?.value || '') : '',
      keep: $('cKeep').checked, anon: false, createdAt: stamp, by: r ? r.by : S.user.uid, updatedAt: Date.now(), updatedBy: S.user.uid,
    };
    const bad = !d.name ? ['cName', 'Nhập họ và tên.'] : !/^0\d{9,10}$/.test(d.phone) ? ['cPhone', 'Số điện thoại cần 10 số, bắt đầu bằng 0.']
      : birth && !(d.birth >= y - 80 && d.birth <= y - 14) ? ['cBirth', 'Kiểm tra lại năm sinh.'] : !d.position ? ['cPos', 'Chọn vị trí ứng tuyển.'] : !d.branch ? ['cBranch', 'Chọn cơ sở.']
      : !d.date ? ['cDate', 'Chọn ngày phỏng vấn.'] : d.date > today() ? ['cDate', 'Ngày phỏng vấn đang ở tương lai.'] : !d.interviewer ? ['cWho', 'Nhập tên người phỏng vấn.']
      : !k ? ['', 'Chọn kết quả phỏng vấn.'] : k !== 'wait' && !d.reasons.length && !d.note ? ['', 'Chọn ít nhất một lý do, hoặc ghi lý do ở ô bên dưới.'] : d.reasons.includes('Khác') && !d.note ? ['cNote', 'Bạn chọn Khác: ghi rõ lý do vào ô này.'] : null;
    $('cErr').textContent = bad ? bad[1] : ''; if (bad) { if (bad[0]) $(bad[0]).focus(); return; }
    const b = f.querySelector('[type=submit]'), label = b.textContent; b.disabled = true; b.textContent = 'Đang lưu…';
    try {
      if (await timed(store.save(id, d)) === 'slow') { if (b.isConnected) { $('cErr').textContent = SLOW; b.disabled = false; b.textContent = label; } return; }
      if (!r) try { localStorage.setItem(DRAFT, d.interviewer); } catch {}
      if (k === 'pass') yay(`${d.name} trúng tuyển`); else toast(`Đã lưu ${d.name}: ${RES[k][0].toLowerCase()}`);
      S.edit = null; if (r) go('ds'); else if (S.view === 'nhap') { formView(); scrollTo(0, 0); }
    } catch (x2) { $('cErr').textContent = errText(x2); b.disabled = false; b.textContent = label; }
  };
}

// ---------- danh sách ----------
const filtered = () => (S.rows || []).filter(r => (!S.f.branch || r.branch === S.f.branch) && (!S.f.result || r.result === S.f.result) && (!S.f.position || r.position === S.f.position)
  && (!S.f.q || fold(`${r.name} ${r.phone} ${r.interviewer}`).includes(fold(S.f.q)))).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
function listView() {
  $('main').innerHTML = `<div class="filters">
    <input class="inp q" id="fQ" type="search" placeholder="Tìm tên hoặc số điện thoại" aria-label="Tìm tên hoặc số điện thoại" value="${esc(S.f.q)}">
    ${periodSel()}
    <select class="inp" id="fRes" aria-label="Kết quả"><option value="">Mọi kết quả</option>${Object.entries(RES).map(([k, v]) => `<option value="${k}" ${S.f.result === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
    <select class="inp" id="fPos" aria-label="Vị trí">${opts(S.set.positions, S.f.position, 'Mọi vị trí')}</select>
    ${all() ? `<select class="inp" id="fBranch" aria-label="Cơ sở">${opts(S.set.branches, S.f.branch, 'Mọi cơ sở')}</select>` : ''}</div>
    <div class="row" style="margin-bottom:10px"><span class="ink2" id="count"></span><button class="btn small" id="csv">Tải file Excel (CSV)</button></div><div id="list"></div>`;
  const on = (id, k) => { const e = $(id); if (e) e.oninput = () => { S.f[k] = e.value; S.shown = 100; drawList(); }; };
  on('fQ', 'q'); on('fRes', 'result'); on('fPos', 'position'); on('fBranch', 'branch');
  $('fPeriod').onchange = e => { S.period = e.target.value; watch(); };
  $('csv').onclick = exportCsv; S.shown = 100; drawList();
}
function drawList() {
  if (!$('list')) return;
  if (!S.rows) { $('list').innerHTML = `<p class="empty">${esc(S.err || 'Đang tải…')}</p>`; return; }
  const rs = filtered(); $('count').textContent = `${rs.length} ứng viên`; $('csv').disabled = !rs.length;
  $('list').innerHTML = rs.slice(0, S.shown).map(r => `<button class="item" type="button" data-id="${esc(r.id)}"><b>${esc(r.name)}</b>${pill(r.result)}<small>${vnDate(r.date)} · ${esc(r.position)}${all() ? ' · ' + esc(r.branch) : ''}${r.phone ? ' · ' + esc(r.phone) : ''}</small>${why(r) ? `<small>Lý do: ${esc(why(r))}</small>` : ''}</button>`).join('')
    + (rs.length > S.shown ? '<button class="btn" id="more" style="width:100%">Xem thêm</button>' : '')
    || `<p class="empty"><img src="${img('cuon')}" alt="">${S.rows.length ? 'Không có ứng viên khớp bộ lọc.' : 'Chưa có ứng viên nào trong thời gian này.'}</p>`;
  $('list').querySelectorAll('[data-id]').forEach(b => b.onclick = () => detail(S.rows.find(r => r.id === b.dataset.id)));
  if ($('more')) $('more').onclick = () => { S.shown += 100; drawList(); };
}
function exportCsv() {
  // Chặn công thức lạ trong Excel; số điện thoại giữ số 0 đầu
  const c = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const head = ['Ngày phỏng vấn', 'Cơ sở', 'Họ và tên', 'Số điện thoại', 'Năm sinh', 'Vị trí', 'Ca làm', 'Nguồn', 'Kết quả', 'Lý do', 'Ghi chú', 'Ngày đi làm', 'Người phỏng vấn', 'Đồng ý lưu hồ sơ'];
  const lines = filtered().map(r => [vnDate(r.date), r.branch, r.name, null, r.birth, r.position, r.shift, r.source, RES[r.result][0], (r.reasons || []).join('; '), r.note, vnDate(r.startDate), r.interviewer, r.keep ? 'Có' : 'Không'].map((v, i) => i === 3 ? (/^\d+$/.test(r.phone) ? `"=""${r.phone}"""` : '""') : c(v)).join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [head.map(c).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = `ung-vien-wasu-${today()}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function closeModal() { $('modal').innerHTML = ''; document.onkeydown = null; }
function sheet(html) {
  $('modal').innerHTML = `<div class="modal-bg"><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">${html}</div></div>`;
  $('modal').firstChild.onclick = e => { if (e.target === e.currentTarget) closeModal(); };
  document.onkeydown = e => { if (e.key === 'Escape') closeModal(); }; $('modal').querySelector('.sheet').focus();
}
function detail(r) {
  if (!r) return;
  const L = [['Kết quả', pill(r.result), 1], ['Lý do', (r.reasons || []).join(', ')], ['Ghi chú', r.note], ['Ngày đi làm', vnDate(r.startDate)], ['Điện thoại', r.phone ? `<a href="tel:${esc(r.phone)}">${esc(r.phone)}</a>` : '', 1], ['Năm sinh', r.birth], ['Vị trí', r.position], ['Ca làm', r.shift], ['Cơ sở', r.branch], ['Phỏng vấn', `${vnDate(r.date)}, ${r.interviewer}`], ['Nguồn', r.source], ['Lưu hồ sơ', r.anon ? 'Đã xóa danh tính' : r.keep ? 'Ứng viên đồng ý' : 'Chưa đồng ý']];
  sheet(`<h2>${esc(r.name)}</h2><dl>${L.filter(l => l[1]).map(l => `<dt>${l[0]}</dt><dd>${l[2] ? l[1] : esc(l[1])}</dd>`).join('')}</dl>
    <div class="acts">${canWrite() && !r.anon ? '<button class="btn primary" id="dEdit">Sửa</button>' : ''}${canWrite() && !r.anon && r.result === 'fail' ? '<button class="btn" id="dAnon">Xóa danh tính</button>' : ''}${S.acc.role === 'admin' ? '<button class="btn" id="dDel" style="color:var(--red)">Xóa hẳn</button>' : ''}<button class="btn" id="dClose">Đóng</button></div>`);
  $('dClose').onclick = closeModal;
  if ($('dEdit')) $('dEdit').onclick = () => { closeModal(); S.edit = r; S.keepEdit = 1; go('nhap'); };
  if ($('dAnon')) $('dAnon').onclick = () => ask('Xóa danh tính ứng viên?', 'Tên, số điện thoại, năm sinh và ghi chú sẽ bị xóa, không khôi phục được. Kết quả và lý do đã chọn vẫn giữ để thống kê.', 'Xóa danh tính', () => { const { id, ...d } = r; return store.save(id, { ...d, name: 'Ứng viên đã xóa danh tính', phone: '', birth: null, note: '', keep: false, anon: true, reasons: d.reasons?.length ? d.reasons : ['Lý do khác'], updatedAt: Date.now(), updatedBy: S.user.uid }); });
  if ($('dDel')) $('dDel').onclick = () => ask('Xóa hẳn ứng viên này?', `${r.name} sẽ mất khỏi danh sách và thống kê, không khôi phục được.`, 'Xóa hẳn', () => store.remove(r.id));
}
function ask(t, p, ok, fn) {
  sheet(`<h2>${esc(t)}</h2><p class="ink2">${esc(p)}</p><p class="err" id="aErr" role="alert"></p><div class="acts"><button class="btn" id="aOk" style="background:var(--red);border-color:var(--red);color:#fff">${esc(ok)}</button><button class="btn" id="aNo">Giữ lại</button></div>`);
  $('aNo').onclick = closeModal;
  $('aOk').onclick = async () => { $('aOk').disabled = true; try { const s = await timed(fn()); closeModal(); toast(s === 'slow' ? SLOW : 'Đã xóa'); } catch (e) { $('aErr').textContent = errText(e); $('aOk').disabled = false; } };
}

// ---------- tổng hợp ----------
const cnt = rs => { const c = { n: rs.length, pass: 0, fail: 0, wait: 0 }; rs.forEach(r => c[r.result]++); return c; };
const rate = c => c.pass + c.fail ? Math.round(c.pass / (c.pass + c.fail) * 100) + '%' : 'chưa có';
function sumView() { $('main').innerHTML = `<div class="period">${periodSel()}</div><div id="sum"></div>`; $('fPeriod').onchange = e => { S.period = e.target.value; watch(); }; drawSum(); }
function drawSum() {
  if (!$('sum')) return; const rs = S.rows;
  if (!rs || !rs.length) { $('sum').innerHTML = `<div class="card"><p class="empty">${rs ? `<img src="${img('cahoi')}" alt="">` : ''}${rs ? 'Chưa có ứng viên nào trong thời gian này.' : esc(S.err || 'Đang tải…')}</p></div>`; return; }
  const c = cnt(rs);
  const group = key => { const m = new Map(); rs.forEach(r => { const k = r[key] || 'Chưa rõ'; m.set(k, [...(m.get(k) || []), r]); }); return [...m].map(([k, v]) => [k, cnt(v)]).sort((a, b) => b[1].n - a[1].n); };
  const stack = (title, g) => { const max = Math.max(...g.map(x => x[1].n)); return `<section class="card"><h3>${title}</h3>${g.map(([k, x]) => `<div class="bar"><p><b>${esc(k)}</b><span>${x.pass} đỗ, ${x.fail} trượt${x.wait ? `, ${x.wait} chờ` : ''}${x.pass + x.fail ? ' · ' + rate(x) : ''}</span></p><i>${['pass', 'fail', 'wait'].map(z => x[z] ? `<u class="u-${z}" style="width:${x[z] / max * 100}%"></u>` : '').join('')}</i></div>`).join('')}</section>`; };
  const reasons = (k, title) => { const m = {}; const list = rs.filter(r => r.result === k); list.forEach(r => (r.reasons?.length ? r.reasons : ['Lý do khác']).forEach(t => m[t] = (m[t] || 0) + 1)); const g = Object.entries(m).sort((a, b) => b[1] - a[1]); return `<section class="card"><h3>${title}</h3>${g.map(([t, n]) => `<div class="bar"><p><b>${esc(t)}</b><span>${n} người</span></p><i><u class="u-${k}" style="width:${n / g[0][1] * 100}%"></u></i></div>`).join('') || '<p class="empty">Chưa có.</p>'}</section>`; };
  $('sum').innerHTML = `<div class="nums"><div><b>${c.n}</b><span>Đã phỏng vấn</span></div><div><b style="color:var(--green)">${c.pass}</b><span>Trúng tuyển</span></div><div><b style="color:var(--red)">${c.fail}</b><span>Không trúng tuyển</span></div><div><b style="color:var(--amber)">${c.wait}</b><span>Chờ quyết định</span></div></div>
    <p class="ink2" style="margin:0 0 14px;font-size:14px">Tỷ lệ đỗ chung: <b>${rate(c)}</b>, không tính người đang chờ. Trên thanh: xanh là đỗ, đỏ là không đỗ, cam là chờ.</p>
    <div class="cols">${reasons('fail', 'Vì sao không trúng tuyển')}${reasons('pass', 'Vì sao trúng tuyển')}${all() ? stack('Theo cơ sở', group('branch')) : ''}${stack('Theo nguồn ứng viên', group('source'))}${stack('Theo vị trí', group('position'))}</div>`;
}

// ---------- thiết lập ----------
function setView() {
  $('main').innerHTML = `<div class="cols"><section class="card"><h3>Tài khoản cơ sở</h3><div id="accs"></div>
    <form id="addAcc"><h3 style="margin-top:20px">Thêm tài khoản</h3>
    <label class="f" for="aBranch">Cơ sở</label><select class="inp" id="aBranch">${opts(S.set.branches, '', 'Chọn cơ sở')}<option value="*">Tất cả cơ sở (nhân sự chung)</option></select>
    <label class="f" for="aName">Tên người dùng</label><input class="inp" id="aName" maxlength="60" autocomplete="off">
    <label class="f" for="aEmail">Tên đăng nhập</label><input class="inp" id="aEmail" maxlength="60" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="ví dụ: vinhyen">
    <label class="f" for="aPass">Mật khẩu (ít nhất 6 ký tự)</label><input class="inp" id="aPass" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
    <p class="err" id="accErr" role="alert"></p><div class="acts"><button class="btn primary" type="submit">Tạo tài khoản</button></div></form></section>
    <form class="card" id="cats"><h3>Danh mục trong phiếu</h3><p class="ink2" style="margin:0;font-size:14px">Mỗi dòng là một lựa chọn.</p>${Object.entries(CAT).map(([k, t]) => `<label class="f" for="s_${k}">${t}</label><textarea class="inp" id="s_${k}" rows="${S.set[k].length + 1}">${esc(S.set[k].join('\n'))}</textarea>`).join('')}
    <p class="err" id="catErr" role="alert"></p><div class="acts"><button class="btn primary" type="submit">Lưu danh mục</button></div></form></div>`;
  drawAccs();
  $('addAcc').onsubmit = async e => {
    e.preventDefault(); const d = { branch: $('aBranch').value, name: $('aName').value.trim(), user: toUser($('aEmail').value), email: toEmail($('aEmail').value), password: $('aPass').value }, b = e.target.querySelector('[type=submit]');
    const miss = !d.branch ? 'Chọn cơ sở.' : !d.name ? 'Nhập tên người dùng.' : !(d.user.includes('@') || NAME_OK.test(d.user)) ? 'Tên đăng nhập cần từ 3 ký tự, chỉ gồm chữ, số, dấu chấm hoặc gạch.' : d.password.length < 6 ? 'Mật khẩu cần ít nhất 6 ký tự.' : '';
    if (miss) { $('accErr').textContent = miss; return; }
    b.disabled = true; $('accErr').textContent = '';
    try { const how = await store.addAccount(d); e.target.reset(); toast(how === 'linked' ? `${d.user} đã có tài khoản: vẫn dùng mật khẩu cũ` : `Đã tạo tài khoản ${d.user}`); } catch (x) { $('accErr').textContent = errText(x); }
    b.disabled = false;
  };
  $('cats').onsubmit = async e => {
    e.preventDefault(); const d = {}; for (const k in CAT) d[k] = [...new Set($('s_' + k).value.split('\n').map(s => s.trim()).filter(Boolean))];
    const miss = Object.keys(CAT).find(k => !d[k].length); if (miss) { $('catErr').textContent = `${CAT[miss]} cần ít nhất một dòng.`; return; }
    try { $('catErr').textContent = ''; toast(await timed(store.saveSettings(d)) === 'slow' ? SLOW : 'Đã lưu danh mục'); } catch (x) { $('catErr').textContent = errText(x); }
  };
}
function drawAccs() {
  if (!$('accs')) return;
  $('accs').innerHTML = S.accounts.map(a => `<div class="acc"><span style="overflow-wrap:anywhere"><b>${esc(a.name)}</b> ${a.active ? '' : '<span class="pill gray">Đã khóa</span>'}<br><small class="ink2">${esc(a.branch === '*' ? 'Tất cả cơ sở' : a.branch)} · ${esc(shown(a.email))}</small></span><button class="btn small" data-acc="${esc(a.id)}">${a.active ? 'Khóa' : 'Mở lại'}</button></div>`).join('') || '<p class="ink2" style="margin:0">Chưa có tài khoản nào. Tạo cho mỗi cơ sở một tài khoản ở bên dưới.</p>';
  $('accs').querySelectorAll('[data-acc]').forEach(b => b.onclick = async () => { const a = S.accounts.find(x => x.id === b.dataset.acc); b.disabled = true; try { await store.setAccount(a.id, { active: !a.active }); } catch (e) { toast(errText(e)); b.disabled = false; } });
}

// ---------- chạy ----------
function go(v) { if (location.hash === '#' + v) { S.view = v; render(); } else location.hash = v; scrollTo(0, 0); }
addEventListener('hashchange', () => { closeModal(); if (!S.acc) return; const v = location.hash.slice(1); if (!views().includes(v)) return; if (!S.keepEdit) S.edit = null; S.keepEdit = 0; S.view = v; render(); });
const fail = e => { console.error(e); S.err = errText(e); drawList(); drawSum(); };
function watch() {
  candSub?.(); S.rows = null; S.err = ''; drawList(); drawSum();
  const [a, b] = range(S.period); candSub = store.watchCandidates(S.acc.branch, a, b, rs => { S.rows = rs; drawList(); drawSum(); }, fail);
}
async function enter(u) {
  subs.forEach(f => f()); subs = []; candSub?.(); candSub = null; closeModal();
  Object.assign(S, { user: u, acc: undefined, rows: null, accounts: [], edit: null, err: '', set: { ...DEF } });
  if (!u) { S.acc = null; render(); return; }
  render(); let acc = null;
  try { acc = await store.access(u.uid); } catch (e) { console.error(e); S.err = errText(e); }
  if (S.user !== u) return;
  S.acc = acc; const v = location.hash.slice(1); if (VIEWS[v]) S.view = v;
  if (!acc) { render(); return; }
  let first = true;
  subs.push(store.watchSettings(d => { for (const k in DEF) S.set[k] = d[k]?.length ? d[k] : DEF[k]; if (first) { first = false; render(); } }, e => { console.error(e); if (first) { first = false; render(); } }));
  if (acc.role === 'admin') subs.push(store.watchAccounts(a => { S.accounts = a.sort((x, y) => x.branch.localeCompare(y.branch, 'vi')); drawAccs(); }, e => console.error(e)));
  watch();
}
// nghiêng theo chuột (máy tính) và theo cuộn (điện thoại)
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, root = document.documentElement;
if (!calm) {
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    root.style.setProperty('--mx', (e.clientX / innerWidth * 2 - 1).toFixed(2)); root.style.setProperty('--my', (e.clientY / innerHeight * 2 - 1).toFixed(2));
    const t = e.target.closest?.('.nums div'); document.querySelectorAll('.nums div').forEach(d => { if (d !== t) { d.style.removeProperty('--rx'); d.style.removeProperty('--ry'); } });
    if (t) { const b = t.getBoundingClientRect(); t.style.setProperty('--rx', ((e.clientX - b.left) / b.width - .5) * 22); t.style.setProperty('--ry', ((e.clientY - b.top) / b.height - .5) * -22); }
  }, { passive: true });
  addEventListener('scroll', () => { if (scrollY < 320) root.style.setProperty('--my', Math.min(1, scrollY / 200).toFixed(2)); }, { passive: true });
}
store.onAuth(enter);
}

/**
 * 安全与越权回归（断言版）。
 *
 * 前置：Tomcat 在跑，库是刚导入 db/init.sql 的干净状态（本脚本会写一条 2026-11-18 的 XSS 日报，并切换一次密码再改回）。
 * 跑法：node tools/qa/qa-sec.js
 *
 * 覆盖：令牌 / WEB-INF / 登出 / SQL 注入 / XSS（输出转义）/ 高管越权 / 安全响应头 / next 回跳防开放重定向 / 改密。
 */
const { req, login, token, jar, DEFAULT_PASSWORD } = require('./lib');
const Q = s => new URLSearchParams(s).toString();
const strip = h => h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  PASS  ' + name + (extra ? '  [' + extra + ']' : '')); }
  else { fail++; console.log('  FAIL  ' + name + (extra ? '  [' + extra + ']' : '')); }
};
const H = (h, k) => h[k] || '';

async function loginWithNext(user, next) {
  const j = jar();
  let body = `username=${encodeURIComponent(user)}&password=${encodeURIComponent(DEFAULT_PASSWORD)}`;
  if (next !== null && next !== undefined) {
    body += `&next=${encodeURIComponent(next)}`;
  }
  const p = await req(j, '/login', 'POST', body);
  return { j, status: p.s, loc: p.h.location || '', body: p.body };
}

(async () => {
  // ---------- A. 基础防护 ----------
  const admin = await login('admin');
  ok('admin 登录成功', admin.status === 302 && /\/admin\/users/.test(admin.loc), admin.loc);

  let r = await req(admin.j, '/admin/depts', 'POST', Q({ action: 'create', deptName: '无令牌部门', parentId: '1' }));
  ok('A1 无令牌 POST /admin/depts -> 403 重复提交', r.s === 403 && strip(r.body).includes('这次提交已经处理过了'), `${r.s} ${strip(r.body).slice(0, 30)}`);

  r = await req(admin.j, '/WEB-INF/views/admin/users.jsp');
  ok('A2 直访 WEB-INF -> 404', r.s === 404, `${r.s}`);

  await req(admin.j, '/logout');
  r = await req(admin.j, '/workbench');
  ok('A3 登出后 /workbench -> 302 login.jsp', r.s === 302 && (r.h.location || '').includes('/login.jsp'), `${r.s} ${(r.h.location || '').replace('/Worklog', '')}`);

  const inj = await login("' OR '1'='1", "' OR '1'='1");
  ok('A4 注入登录被拒且不泄露账号', inj.status === 200 && /用户名或密码错误/.test(inj.body), `${inj.status}`);

  const a2 = await login('admin');
  r = await req(a2.j, '/admin/users?keyword=' + encodeURIComponent("' OR 1=1 -- "));
  const trs = (r.body.match(/<tr[\s>]/g) || []).length;
  ok('A5 注入筛选不返回用户数据', r.s === 200 && trs <= 1 && !r.body.includes('wangfan') && !r.body.includes('liyue'), `${r.s} tr=${trs}`);

  // ---------- B. XSS：写一条带三种逃逸向量的日报，看明细是否转义 ----------
  const payload = "<script>alert('x')</script><img src=x onerror=alert(1)><svg/onload=alert(2)>\"'><b>QA-XSS-9F3A";
  const wf = await login('wangfan');
  const ed = await req(wf.j, '/report/edit?date=2026-11-18');
  r = await req(wf.j, '/report/save', 'POST', Q({
    _token: token(ed.body), reportDate: '2026-11-18', projectId: '1',
    contentDone: payload, contentPlan: 'x', hours: '8', action: 'submit'
  }));
  ok('B1 XSS 日报写入成功', r.s === 302 && /msg=submitted/.test(r.h.location || ''), `${r.s} ${(r.h.location || '').replace('/Worklog', '')}`);

  const bo = await login('boss');
  const det = await req(bo.j, '/summary/detail?userId=4&tab=daily&from=2026-11-16&to=2026-11-22');
  const db = det.body;
  ok('B2 明细返回 200 且含标记', det.s === 200 && db.includes('QA-XSS-9F3A'), `${det.s}`);
  ok('B3 无原始 <script> 标签', !db.includes("<script>alert('x')"));
  ok('B4 无原始 <img onerror> 标签', !db.includes('<img src=x onerror=alert(1)>'));
  ok('B5 无原始 <svg onload> 标签', !db.includes('<svg/onload=alert(2)>'));
  ok('B6 转义后的 &lt;script&gt; 存在', db.includes('&lt;script&gt;alert'));

  // ---------- C. 越权：EXECUTIVE 不得进入管理后台 / 不得解锁 ----------
  for (const p of ['/admin/users', '/admin/depts', '/admin/audit', '/admin/members']) {
    const g = await req(bo.j, p);
    ok(`C 高管 GET ${p} -> 403`, g.s === 403, `${g.s}`);
    const pst = await req(bo.j, p, 'POST', 'x=1');
    ok(`C 高管 POST ${p} -> 403`, pst.s === 403, `${pst.s}`);
  }
  const prof = await req(bo.j, '/profile');
  const boToken = token(prof.body);
  r = await req(bo.j, '/summary/unlock', 'POST', Q({ _token: boToken || '', id: '1' }));
  ok('C 高管 POST /summary/unlock -> 403 noperm', r.s === 403 && r.body.trim() === 'noperm', `${r.s} ${JSON.stringify(r.body)}`);
  r = await req(bo.j, '/summary');
  ok('C 高管 GET /summary -> 200（只读能力保留）', r.s === 200, `${r.s}`);
  r = await req(bo.j, '/admin/users');
  ok('C 高管 /admin/users 仍为 403', r.s === 403, `${r.s}`);

  r = await req(wf.j, '/summary');
  ok('C 员工 GET /summary -> 403', r.s === 403, `${r.s}`);
  r = await req(wf.j, '/admin/users');
  ok('C 员工 GET /admin/users -> 403', r.s === 403, `${r.s}`);
  r = await req(wf.j, '/summary/unlock', 'POST', Q({ id: '1' }));
  ok('C 员工 POST /summary/unlock -> 403', r.s === 403, `${r.s}`);

  // ---------- D. 安全响应头 ----------
  const anon = jar();
  const loginPage = await req(anon, '/login.jsp');
  const lh = loginPage.h;
  ok('D1 登录页 X-Content-Type-Options=nosniff', H(lh, 'x-content-type-options') === 'nosniff', H(lh, 'x-content-type-options'));
  ok('D2 登录页 X-Frame-Options=DENY', H(lh, 'x-frame-options') === 'DENY', H(lh, 'x-frame-options'));
  ok('D3 登录页 Referrer-Policy=same-origin', H(lh, 'referrer-policy') === 'same-origin', H(lh, 'referrer-policy'));
  ok('D4 登录页 Cache-Control=no-store', H(lh, 'cache-control') === 'no-store', H(lh, 'cache-control'));
  const csp = H(lh, 'content-security-policy');
  ok('D5 登录页 CSP 含 default-src self 与 frame-ancestors none',
    csp.includes("default-src 'self'") && csp.includes("frame-ancestors 'none'"), csp.slice(0, 60));
  const rd = await req(anon, '/workbench');
  ok('D6 302 响应也带安全头', rd.s === 302 && H(rd.h, 'x-frame-options') === 'DENY' && H(rd.h, 'x-content-type-options') === 'nosniff', `${rd.s}`);
  const wb = await req(wf.j, '/workbench');
  ok('D7 登录后页面也带安全头', wb.s === 200 && H(wb.h, 'x-frame-options') === 'DENY' && H(wb.h, 'content-security-policy').includes("default-src 'self'"), `${wb.s}`);

  // ---------- E. 未登录回跳 next ----------
  const anon2 = jar();
  r = await req(anon2, '/workbench?foo=1');
  const loc = r.h.location || '';
  const m = /[?&]next=([^&]+)/.exec(loc);
  const gotNext = m ? decodeURIComponent(m[1]) : '';
  ok('E1 未登录访问 GET 保留原地址', r.s === 302 && loc.includes('/login.jsp?next=') && gotNext === '/workbench?foo=1', `${loc.replace('/Worklog', '')}`);

  const back = await loginWithNext('wangfan', gotNext);
  ok('E2 登录后回跳原地址', back.status === 302 && back.loc === '/Worklog/workbench?foo=1', back.loc);

  for (const bad of ['//evil.example/x', 'https://evil.example/x', '/login', '/logout', '/login.jsp?next=/x', '/apply?kind=RESET']) {
    const b = await loginWithNext('wangfan', bad);
    ok('E3 非法 next 被拒：' + bad, b.status === 302 && b.loc === '/Worklog/workbench', b.loc);
  }

  r = await req(anon2, '/report/save', 'POST', 'x=1');
  ok('E4 未登录 POST 不回跳且无 next', r.s === 302 && r.h.location === '/Worklog/login.jsp', `${r.s} ${r.h.location || ''}`);

  // ---------- F. PBKDF2 改密：旧密码校验、新密码登录、改回默认 ----------
  const NEW_PW = 'QaNew#2026';
  const wf2 = await login('wangfan');
  let tk = token((await req(wf2.j, '/profile')).body);
  r = await req(wf2.j, '/profile', 'POST', Q({
    _token: tk || '', action: 'password', oldPassword: 'wrong-old', newPassword: NEW_PW, confirmPassword: NEW_PW
  }));
  ok('F1 旧密码错误被拒', r.s === 302 && /msg=oldwrong/.test(r.h.location || ''), (r.h.location || '').replace('/Worklog', ''));

  tk = token((await req(wf2.j, '/profile')).body);
  r = await req(wf2.j, '/profile', 'POST', Q({
    _token: tk || '', action: 'password', oldPassword: DEFAULT_PASSWORD, newPassword: NEW_PW, confirmPassword: NEW_PW
  }));
  ok('F2 正确旧密码改密成功', r.s === 302 && /msg=ok/.test(r.h.location || ''), (r.h.location || '').replace('/Worklog', ''));

  const oldLogin = await login('wangfan', DEFAULT_PASSWORD);
  ok('F3 改密后旧密码不能登录', oldLogin.status === 200 && /用户名或密码错误/.test(oldLogin.body), `${oldLogin.status}`);
  const newLogin = await login('wangfan', NEW_PW);
  ok('F4 新密码可登录', newLogin.status === 302 && /workbench/.test(newLogin.loc), newLogin.loc);

  tk = token((await req(newLogin.j, '/profile')).body);
  r = await req(newLogin.j, '/profile', 'POST', Q({
    _token: tk || '', action: 'password', oldPassword: NEW_PW, newPassword: DEFAULT_PASSWORD, confirmPassword: DEFAULT_PASSWORD
  }));
  ok('F5 改回默认密码成功', r.s === 302 && /msg=ok/.test(r.h.location || ''), (r.h.location || '').replace('/Worklog', ''));
  const backLogin = await login('wangfan');
  ok('F6 默认密码恢复可登录', backLogin.status === 302 && /workbench/.test(backLogin.loc), backLogin.loc);

  console.log(`\n${pass} PASS / ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();

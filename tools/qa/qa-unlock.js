/**
 * 跨周日报解锁（/summary/unlock）的状态流转与权限边界回归。
 *
 * 前置：Tomcat 在跑，库是刚导入 db/init.sql 的干净状态（本脚本会真的改库）。
 * 跑法：node tools/qa/qa-unlock.js
 *
 * 覆盖：
 *   正常解锁：已提交(1) -> 草稿(0) + 审计 UNLOCK_REPORT + 站内信；
 *   重复解锁：unlock_draft；本周内：unlock_week；不存在：404 unlock_none；缺 id：400 unlock_none；
 *   高管 POST：403 noperm；负责人解外部门：403 noperm；员工调用：403。
 */
const { req, login, token, DEFAULT_PASSWORD } = require('./lib');
const { execSync } = require('child_process');

const MYSQL = '"C:/Program Files/MySQL/MySQL Server 9.7/bin/mysql.exe"';
const q = s => execSync(`${MYSQL} -uroot -p${DEFAULT_PASSWORD} --default-character-set=utf8mb4 -N -B -e "USE worklog; ${s}"`,
  { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }).trim();

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  PASS  ' + name + (extra ? '  [' + extra + ']' : '')); }
  else { fail++; console.log('  FAIL  ' + name + (extra ? '  [' + extra + ']' : '')); }
};
const esc = s => String(s).replace(/'/g, "''");

async function freshToken(j) {
  const p = await req(j, '/profile');
  return token(p.body);
}

async function postUnlock(j, id) {
  const tk = await freshToken(j);
  let body = '_token=' + encodeURIComponent(tk || '');
  if (id !== null && id !== undefined) {
    body += '&id=' + encodeURIComponent(String(id));
  }
  return req(j, '/summary/unlock', 'POST', body);
}

function findReport(deptId, dateCond) {
  const out = q("SELECT r.id, r.user_id, DATE_FORMAT(r.report_date, '%Y-%m-%d') "
    + "FROM daily_report r JOIN sys_user u ON u.id = r.user_id "
    + `WHERE u.dept_id = ${deptId} AND r.status = 1 AND ${dateCond} `
    + 'ORDER BY r.report_date DESC LIMIT 1');
  if (!out) return null;
  const [id, uid, day] = out.split('\t');
  return { id: Number(id), uid: Number(uid), day };
}

const statusOf = id => q(`SELECT status FROM daily_report WHERE id = ${id}`);
const auditCount = (uid, day) => q("SELECT COUNT(*) FROM sys_audit_log WHERE action = 'UNLOCK_REPORT' "
  + `AND target_id = ${uid} AND detail LIKE '%${esc(day)}%'`);
const msgCount = uid => q("SELECT COUNT(*) FROM sys_message WHERE user_id = " + uid
  + " AND title = '日报已解锁，可重新编辑'");

(async () => {
  const weekStart = q('SELECT DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)');

  // 1) 找一条本部门（技术中心，dept_id=2）跨周、已提交的日报
  let cross = findReport(2, `r.report_date < '${weekStart}'`);
  if (!cross) {
    // 极端日期（例如周日）种子里可能没有跨周记录，补一条夹具再取
    const day = q("SELECT DATE_SUB(DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY), INTERVAL 2 DAY)");
    q("INSERT INTO daily_report (user_id, project_id, report_date, content_done, content_plan, hours, status) "
      + `VALUES (4, 1, '${day}', 'QA 解锁用例：跨周已提交日报', 'QA 回归', 8.0, 1)`);
    cross = findReport(2, `r.report_date < '${weekStart}'`);
  }
  ok('前置 找到跨周已提交日报', !!cross, cross ? `id=${cross.id} user=${cross.uid} ${cross.day}` : '无');
  if (!cross) { process.exit(1); }

  // 2) 本周内已提交（不需要解锁，本人可撤）与外部门跨周记录
  const inWeek = findReport(2, `r.report_date >= '${weekStart}' AND r.report_date <= CURDATE()`);
  const otherDept = findReport(3, `r.report_date < '${weekStart}'`);
  ok('前置 找到本周内已提交日报', !!inWeek, inWeek ? `id=${inWeek.id} ${inWeek.day}` : '无');
  ok('前置 找到外部门跨周日报', !!otherDept, otherDept ? `id=${otherDept.id} ${otherDept.day}` : '无');

  const li = await login('liyue');
  const bo = await login('boss');
  const wf = await login('wangfan');
  ok('李悦登录落点 /summary', li.status === 302 && /summary/.test(li.loc), li.loc);
  ok('高管登录落点 /board', bo.status === 302 && /board/.test(bo.loc), bo.loc);

  const auditBefore = Number(auditCount(cross.uid, cross.day));
  const msgBefore = Number(msgCount(cross.uid));

  // 3) 正常解锁
  let r = await postUnlock(li.j, cross.id);
  ok('正常解锁返回 200 + unlocked', r.s === 200 && r.body.trim() === 'unlocked', `${r.s} ${JSON.stringify(r.body)}`);
  ok('正常解锁 text/plain 响应', /text\/plain/.test(r.h['content-type'] || ''), r.h['content-type'] || '');
  ok('解锁后日报 status=0（草稿）', statusOf(cross.id) === '0', 'status=' + statusOf(cross.id));
  ok('写一条 UNLOCK_REPORT 审计', Number(auditCount(cross.uid, cross.day)) === auditBefore + 1,
    `${auditBefore} -> ${auditCount(cross.uid, cross.day)}`);
  ok('发一条解锁站内信', Number(msgCount(cross.uid)) === msgBefore + 1,
    `${msgBefore} -> ${msgCount(cross.uid)}`);

  // 4) 重复解锁 -> unlock_draft，状态仍为 0，不重复写审计/消息
  r = await postUnlock(li.j, cross.id);
  ok('重复解锁返回 unlock_draft', r.s === 200 && r.body.trim() === 'unlock_draft', `${r.s} ${JSON.stringify(r.body)}`);
  ok('重复解锁不改状态与审计', statusOf(cross.id) === '0'
    && Number(auditCount(cross.uid, cross.day)) === auditBefore + 1
    && Number(msgCount(cross.uid)) === msgBefore + 1);

  // 5) 本周内已提交 -> unlock_week，状态不变
  if (inWeek) {
    r = await postUnlock(li.j, inWeek.id);
    ok('本周内日报返回 unlock_week', r.s === 200 && r.body.trim() === 'unlock_week', `${r.s} ${JSON.stringify(r.body)}`);
    ok('本周内日报状态仍为 1', statusOf(inWeek.id) === '1', 'status=' + statusOf(inWeek.id));
  }

  // 6) 缺失 id -> 400 unlock_none；不存在 id -> 404 unlock_none
  r = await postUnlock(li.j, null);
  ok('缺 id 返回 400 unlock_none', r.s === 400 && r.body.trim() === 'unlock_none', `${r.s} ${JSON.stringify(r.body)}`);
  r = await postUnlock(li.j, 999999);
  ok('不存在 id 返回 404 unlock_none', r.s === 404 && r.body.trim() === 'unlock_none', `${r.s} ${JSON.stringify(r.body)}`);

  // 7) 高管（可看不可改）POST -> 403 noperm
  if (otherDept) {
    r = await postUnlock(bo.j, otherDept.id);
    ok('高管 POST 解锁返回 403 noperm', r.s === 403 && r.body.trim() === 'noperm', `${r.s} ${JSON.stringify(r.body)}`);
    ok('高管调用后外部门日报仍为已提交', statusOf(otherDept.id) === '1', 'status=' + statusOf(otherDept.id));

    // 8) 负责人跨部门 -> 403 noperm
    r = await postUnlock(li.j, otherDept.id);
    ok('负责人解外部门返回 403 noperm', r.s === 403 && r.body.trim() === 'noperm', `${r.s} ${JSON.stringify(r.body)}`);
    ok('跨部门调用后日报仍为已提交', statusOf(otherDept.id) === '1', 'status=' + statusOf(otherDept.id));
  }

  // 9) 员工调用 -> 403（AuthFilter 直接拦截）
  if (inWeek) {
    r = await postUnlock(wf.j, inWeek.id);
    ok('员工 POST 解锁返回 403', r.s === 403, `${r.s}`);
    ok('员工调用后日报状态不变', statusOf(inWeek.id) === '1', 'status=' + statusOf(inWeek.id));
  }

  console.log(`\n${pass} PASS / ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();

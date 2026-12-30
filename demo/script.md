# 演示脚本

答辩用。整套走一遍约 10 分钟，四类角色都能露到；时间紧就按第 2 节的顺序走，每一步都有预期结果。

## 1. 准备

- 环境：Tomcat 9 已启动，地址 `http://localhost:8080/Worklog/`（部署步骤见 [DEPLOY.md](../DEPLOY.md)）。
- 演示账号统一密码见 [README「测试账号」](../README.md#测试账号)。用到的四个账号：

| 角色 | 账号 | 姓名 | 部门 | 登录后落在 |
|---|---|---|---|---|
| 员工 | `wangfan` | 王帆 | 技术中心 | `/workbench` |
| 部门负责人 | `liyue` | 李悦 | 技术中心 | `/workbench` |
| 高管 | `boss` | 周明远 | —（看全公司） | `/board` |
| 管理员 | `admin` | 张启明 | — | `/admin/users` |

- 演示前重置数据（会重建 `worklog` 库，手录数据会清空）：

```bash
mysql -uroot -p --default-character-set=utf8mb4 < db/init.sql
```

不想清库、只把日期挪到今天：

```bash
mysql -uroot -p worklog < db/refresh-demo-date.sql
```

## 2. 十分钟流程

### 0:00–1:00 开场：高管看板

1. 打开登录页，用 `boss` 登录，自动落到 `/board`。
2. 指四块内容：全公司提交率环形卡、近 7 日趋势折线、部门提交率柱状对比、项目周期列表。
3. 说明图表是 `BoardServlet` 在服务端算好坐标、JSP 输出内联 SVG，不引图表库，断网也能显示；`range` 可以切本周 / 上周 / 本月 / 近 30 天，`projectId` 按项目筛。

预期：页面显示折线、柱图和环形图，提交率与汇总页对得上。

### 1:00–2:30 员工：日报填报 + 我的看板

1. 换 `wangfan` 登录，落在 `/workbench`，看今日状态和待办。
2. 进 `/report/edit` 选今天，填「今日完成」（至少 5 个字）、「明日计划」、工时，选一个参与的项目，点「提交日报」。
3. 提交后页面变只读；日历上当天标记为已提交。
4. 进 `/mine`：看项目时间线（今天固定在左侧，未到期在右、超期项目在左），按住鼠标左右拖动；下面记录区点开一行就地看正文，草稿可以直接续写或删除。

预期：刚提交的日报在日历和我的看板都能看到；时间轴有 1 个超期项目落在「今天」左边。

### 2:30–4:00 负责人：催报 + 汇总下钻

1. 换 `liyue` 登录，落在 `/workbench`，看本部门提交情况。
2. 点「今日未交」弹窗，对未交成员点催报；同一个人同一天再点不会重复发消息。
3. 进 `/summary`：切「按人 / 部门 / 项目 / 日」四个维度，改日期区间和关键字；点数字弹成员名单，再点成员看明细；点「导出 CSV」。
4. 进 `/board`，负责人这里只统计技术中心本部门；把地址里的 `deptId` 改掉也不会看到别的部门。

预期：汇总里能看到王帆刚提交的记录；CSV 用 Excel 打开中文不乱码（UTF-8 带 BOM）。

### 4:00–5:30 跨周解锁（重点）

1. 仍用 `liyue`，在 `/summary` 按人找到王帆，点开明细，选一条早于本周的已提交日报。
2. 记录下方是「已过本周，本人只能查看」和「解锁修改」按钮（截图 `screenshots/06` 就是这一步）。
3. 点「解锁修改」，确认。
4. 预期变化：
   - 这条日报退回草稿，本人明细里不再出现（明细只列已提交记录）；
   - 管理员 `/admin/audit` 多一条 `UNLOCK_REPORT` 审计；
   - `wangfan` 的消息中心多一条「日报已解锁，可重新编辑」；
   - 切回 `wangfan` 打开那天的 `/report/edit`，表单变成可编辑，改完可以重新提交。
5. 补充一句：高管能看全公司明细，但没有解锁权，直接 POST `/summary/unlock` 会被 `SummaryUnlockServlet` 第 42~43 行挡成 403 `noperm`；员工同样 403；负责人传外部门日报 id 也会在同文件第 65~67 行被挡成 403。

### 5:30–7:00 高管：全公司汇总

1. 换 `boss` 登录，自动落到 `/board`，再进 `/summary`。
2. 切「按部门」看 5 个部门对比；切「按项目」；输入关键字筛选；点名单和明细下钻；导出 CSV。
3. 回 `/board` 切 `range=last`、`range=month`，再按某个项目筛。
4. 说明：高管全部只读，明细里没有「解锁修改」按钮。

### 7:00–8:30 管理员：后台与审计

1. 换 `admin` 登录，落在 `/admin/users`。
2. 新增一个账号（填角色和部门），再把它禁用、启用；点重置密码。
3. 进 `/admin/audit`，能看到刚才的 `UPDATE_USER`、`DISABLE_USER`、`ENABLE_USER`、`RESET_PASSWORD` 和跨周解锁的 `UNLOCK_REPORT`；审计只增不改，重置密码只写「已重置为初始密码」，不记明文。
4. 进 `/admin/depts` 看两级部门树；进 `/admin/projects` 看项目状态（进行中 / 已归档）和成员。
5. 说明：管理员进不了 `/report/edit`、`/summary`、`/board`、`/mine`（403），看不到任何人的日报周报正文。

### 8:30–10:00 权限边界与收尾

1. 换 `wangfan` 访问 `/admin/users` 或 `/summary`，返回 403 页，页面上写明这个模块对哪些角色开放、当前角色是什么。
2. 断网后刷新 `/board`，图表仍能显示（字体、样式、脚本都在本地）。
3. 收尾点一下实现：四个过滤器 `EncodingFilter → SecurityHeadersFilter → AuthFilter → FormTokenFilter`；权限在 `AuthFilter.MODULE_ROLES` 一张表；数据范围从 session 取；事务在 `BaseDao` 用 `ThreadLocal`；统计口径在 `Rhythm` 和 `StatsDao`；密码校验在 `util/Password`（PBKDF2WithHmacSHA1 加盐哈希）；测试和文档索引在 README。

## 2.1 异常场景演练（被问到再点，不占主线时间）

| 场景 | 操作 | 预期 |
|---|---|---|
| 未登录访问深链接 | 退出后直接打开 `/Worklog/workbench?foo=1` | 跳到 `/login.jsp?next=%2Fworkbench%3Ffoo%3D1`，登录后回到原地址 |
| 伪造 `next` | 把地址改成 `/login.jsp?next=https://evil.example/x` 或 `//evil.example/x` 再登录 | 不跳外站，落回角色首页 |
| 越权路径 | `wangfan` 打开 `/summary`、`/admin/users` | 403 页写明允许角色与当前角色 |
| 表单令牌 | 用脚本不带 `_token` 直接 POST `/admin/depts` 或 `/summary/unlock` | 403 |
| 跨部门解锁 | `liyue` 用接口 POST 一个其他部门的日报 id | 403 `noperm`，记录状态不变 |
| 高管解锁 | `boss` 打开 `/summary` 明细没有「解锁修改」按钮，直接 POST 解锁 | 403 `noperm` |
| 重复提交 | 同一天再提交一次日报 | 302 `msg=locked`，内容不被覆盖 |
| 跨周撤回 | 对上周已提交日报点撤回 | 302 `msg=weeklocked`，记录仍为已提交 |
| 更早周报撤回 | 对两周前周报点撤回 | 302 `msg=weeklylocked`，状态不变 |
| 改密旧密码错 | `/profile` 旧密码故意填错 | 回页面提示，密码不变 |
| 禁用账号 | 管理员禁用某账号，对方已登录页面点任意链接 | 下一请求即被踢回登录页 |
| 访问 WEB-INF | 直接请求 `/WEB-INF/web.xml` | 404 |

## 3. 解锁前后对照

| 时刻 | 日报状态 | 汇总明细里 | 审计 / 站内信 |
|---|---|---|---|
| 解锁前 | `status=1` 已提交，只读 | 显示「已过本周，本人只能查看」和「解锁修改」按钮 | — |
| 解锁后 | `status=0` 退回草稿，本人可继续编辑 | 从已提交明细里消失（明细只列已提交） | 多一条 `UNLOCK_REPORT` 审计 + 一条通知 |

截图对照：解锁前 `screenshots/06-负责人-跨周解锁.png`（王帆明细 6 份，12-27 有「解锁修改」）；解锁后 `screenshots/06b-负责人-跨周解锁后.png`（5 份，12-27 消失，合计 38.5 h）。

## 4. 可能被问到的点

| 问题 | 回答 |
|---|---|
| 为什么没有 `service` 层？ | 项目规模小，业务判断在 Servlet、跨表写在 DAO 事务、共用规则在 `util`；`ReportUnlock` 两个入口共用，留在 `util`，详见架构设计 3.11 |
| 图表用什么库？ | 不用库；`BoardServlet` 算坐标输出内联 SVG，环形半径 66、周长 414.69，柱宽 `min(18, slot*0.34)` |
| 演示数据过期了吗？ | 不会，`db/init.sql` 的日期都相对 `CURDATE()` 生成；库放久了用 `db/refresh-demo-date.sql` 平移日期 |
| 密码怎么存的？ | `util/Password` 用 PBKDF2WithHmacSHA1，65536 次迭代、16 字节随机盐、256 位输出，存成 `pbkdf2$sha1$65536$盐$哈希`；登录和改密都调 `verify` 做常量时间比较；会话里 `password` 置空。演示账号的初始密码仍是「用户名 + 统一初始密码」，答辩可现场跑 `Password.main` 生成哈希对比库里那一列 |
| 为什么不用 MD5 / 自己拼盐？ | MD5 太快且加盐容易拼错（盐要随机、每个账号不同、比较要常量时间）；PBKDF2 是 JDK 自带 `SecretKeyFactory` 的标准 KDF，不引第三方依赖，和 Java EE 8 基线不冲突 |
| 未登录为什么能回到原页面？ | `AuthFilter.loginUrl` 只对 GET 拼 `?next=`，`LoginServlet.isSafeNext` 只放行 `/` 开头、非 `//`、无反斜杠 / 控制字符、不以 `/login` `/logout` `/apply` 开头的站内路径，长度 ≤512；不合法就回落角色首页，防开放重定向 |
| 安全响应头为什么单独一个过滤器、不在 `EncodingFilter` 里做？ | 职责分开：编码只管字符集；安全头集中在一个 `SecurityHeadersFilter` 里、在 `AuthFilter` 之前执行，302 与登录页也能带上；`EncodingFilter` 不做转义，XSS 靠 `c:out` 输出转义（139 处）兜底，避免二次转义破坏正文 |
| 日报状态校验怎么验证的？ | `qa-daily.js` 覆盖保存 / 提交 / 重复提交 / 撤回 / 跨周撤回，断言 302 的 `msg` 和库里 `status`；更新 SQL 带 `status=0` 条件看受影响行数，`qa-unlock.js` 再验证解锁与重复解锁 |
| 为什么拒 Spring Boot？ | 课程基线是 Java EE 8 + 外置 Tomcat 9 + `javax.servlet`，引框架会绕开 Servlet 生命周期、Filter 链、JDBC 关资源这些考点，见 `AI_LOG.md` A-02 和第 3 节 |
| `/weekly/list` 还在吗？ | 还在，`WeeklyListServlet` 只做重定向：把旧地址 `/weekly/list?status=` 转成 `/mine?tab=weekly&st=done|draft#records`，周报列表已并入我的看板，不再维护第二套界面 |
| 为什么管理员看不到日报？ | 有意设计：管理员只管组织关系，业务内容对管理员关闭（`AuthFilter` 里 `/admin` 之外全 403） |

## 5. 演示后复位

```bash
mysql -uroot -p --default-character-set=utf8mb4 < db/init.sql
```

会清空演示中新增、修改的数据，项目状态和日期回到刚导库时的样子。

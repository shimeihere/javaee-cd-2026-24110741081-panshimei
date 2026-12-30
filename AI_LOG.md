# AI_LOG：AI 协作记录

| 项 | 内容 |
|---|---|
| 记什么 | 这个仓库里所有实质性的 AI 协作，按《设计方案》里的 L2 级别一条条记 |
| 用的工具 | WorkBuddy 内置的 AI 编程助手（客户端 5.11.3，模型 DeepSeek-V4.1-Flash 等） |
| 级别 | L1 随手用（补全、语法、报错解释），README 里声明一下就行；L2 要声明（需求拆解、架构 / 数据库 / 接口草案、核心规则、重构方案），逐条记在下面；L3 禁止（让 AI 整包生成项目、伪造证据、隐瞒用了 AI） |
| 每条记什么 | 时间、工具、目的、大概问了什么、产出是什么、最后采纳还是改了哪里、对应哪次提交 |
| 说明 | 2026 年 11 月那几条是从当时的实验报告（`reports/` 里实验四到实验八）整理回来的；提交号因为后来统一改写过，这里写的是当前仓库里的提交标题 |

## 1. L2 记录

### A-01 起手的 MVP：用户列表和新增（2026-10-12，实验四）

- 工具：WorkBuddy 5.11.3
- 目的：让它照 `sys_user` 生成一版 Servlet + DAO + JSP 和建表 SQL，顺便走一遍「AI 生成 → 我看 → 跑起来」的流程。
- 提示要点：限定 Java EE 8、`javax.servlet`、Tomcat 9、JDK 8、MySQL 8，不许引框架，要 `AdminUserServlet` 的列表和新增、`UserDao.listAll` / `insert`、`users.jsp`。
- 给出来的东西：项目骨架，Servlet、DAO、JSP 都有；DAO 里用的是字符串拼 SQL。
- 采纳和改动：
  - 采纳了包结构、`PreparedStatement` 的写法、JSTL 遍历那段；
  - 没采纳字符串拼 SQL（`"SELECT * FROM sys_user WHERE username='" + username + "'"`），改成写死字段加 `?` 占位符，顺便把部门名左连接出来；
  - AI 给的 `@WebServlet` 全改成了 `web.xml` 映射；
  - 用 `grep` 查了 `jakarta` 和 `org.springframework`，都是 0。
- 涉及文件：`src/main/java/com/example/report/dao/UserDao.java`（`PreparedStatement`、部门左连接）、`servlet/admin/AdminUserServlet.java`、`src/main/webapp/WEB-INF/views/admin/users.jsp`、`db/init.sql`（`sys_user` 建表与种子）。
- 对应提交：`feat(init): 初始化周览 Worklog 企业日报周报与项目看板系统（JavaEE 版）`

### A-02 看它会不会建议换技术栈（2026-10-12，实验四）

- 目的：故意问它有没有更现代的做法，先把拒绝的理由记下来。
- 问了什么：给一套「更现代的 Java EE 方案」。
- 给出来的东西：建议继续用 Spring Boot 3 + Vue + MyBatis-Plus 的原型，或者用内嵌 Tomcat 省事。
- 采纳和改动：全拒。这些和课程基线冲突（Spring、MyBatis、内嵌容器、Tomcat 10 以上、`jakarta.*` 都不行），而且会绕开 Servlet 生命周期、Filter 链、JDBC 关资源这些要练的点。核查命令和输出记在实验四报告里。
- 对应提交：无，只是留了拒绝记录

### A-03 日报周报的规则和状态流转（2026-11 中旬，实验五）

- 目的：理清草稿、提交、撤回怎么转，校验放哪。
- 问了什么：按业务描述写日报保存 / 提交 / 撤回的 Servlet 分支和 DAO 更新条件，要能防重复提交。
- 给出来的东西：状态判断基本对，但有三处错：提交按钮被 `disabled` 掉了导致 `action` 没带上，提交变成了存草稿；更新语句没带 `status=0`，可能覆盖已提交的记录；统计的时候把草稿算成了已提交。
- 采纳和改动：草稿和已提交两态、`uk_user_date` 唯一键这个思路用了；提交按钮改成 CSS `pointer-events` 保证 `action=submit` 能提交上去；更新 SQL 改成 `UPDATE ... WHERE id=? AND user_id=? AND status=0`，看受影响行数；草稿不算提交率。验证跑了 `qa-daily.js` 的 A 到 L 和 `qa-sync.js` 提交前后三处数字，都过。
- 对应提交：`feat(init): 初始化周览 Worklog 企业日报周报与项目看板系统（JavaEE 版）`、`fix(report): 「提交日报」不再被降级成「保存草稿」`

### A-04 把统计口径统一（2026-11-18，实验五审查和验收整改）

- 目的：工作台、日历、汇总、看板四个页面提交率对不上，要定一套口径。
- 问了什么：应提交、提交率、逾期怎么算，SQL 怎么写，禁用账号和高管、管理员算不算进分母。
- 给出来的东西：建议应提交 = 用户数 × 工作日，提交率 = 已提交 ÷ 应提交。第一版 SQL 没排除禁用账号，还把草稿算进了分子。
- 采纳和改动：框架用了，抽成 `util/Rhythm` 和 `dao/StatsDao`；`StatsDao.byUser`、`byDept`、`hoursByDept` 的 JOIN 都加了 `u.status = 0`；提交率显示封顶 100%；高管和管理员不进分母。验证看 `qa-fix.js` 的「汇总排除禁用账号」和 `qa-sync.js` 的 2/3→3/3、6 人 60%→7 人 70%。
- 对应提交：`fix(stats): 消息中心不再说「王帆还是草稿」；汇总表头点明按区间统计`

### A-05 权限矩阵和越权处理（2026-11 中旬，实验三、实验五）

- 目的：二十多个 Servlet 的认证和授权想集中管。
- 问了什么：按 URL 前缀给一张「模块 → 允许角色」的表，再说下数据范围怎么从 session 来。
- 给出来的东西：建议每个 Servlet 里面自己 `if` 判断角色。
- 采纳和改动：没按它说的分散写，改成 `AuthFilter.MODULE_ROLES` 一张表加 `BaseServlet.deptScope()`；管理员特意排除在业务模块之外；`Summary*` 遇到跨部门请求直接 403。验证在 `qa-sec.js` 和 `qa-mine.js`。
- 涉及文件：`src/main/java/com/example/report/filter/AuthFilter.java`（`MODULE_ROLES` 第 66~73 行、403 页面 `writeForbidden` 第 236 行起）、`servlet/BaseServlet.java`（`deptScope()`）、`servlet/SummaryUnlockServlet.java`（负责人二次校验第 42~43、65~67 行）、`tools/qa/qa-sec.js`、`tools/qa/qa-mine.js`。
- 权限相关的测试用例（`docs/测试/测试用例集.md`）：TC-SEC-01（无令牌 POST 被拦）、TC-SEC-02（直访 WEB-INF 被拒）、TC-SEC-03（登出后访问受保护页）、TC-SEC-08（越权角色 403）、TC-SEC-09（越权数据范围 403）、TC-SEC-10（负责人改 URL 换部门只看本部门）、TC-M-03（高管 / 管理员进 `/mine` 403）。脚本对应 `qa-sec.js` 和 `qa-mine.js`。
- 对应提交：`feat(init): 初始化周览 Worklog 企业日报周报与项目看板系统（JavaEE 版）`

### A-06 数据库脚本和日期相对化（2026-11-18，整改 D-01）

- 目的：演示数据放几天就过期，要修。
- 问了什么：把种子数据里的写死日期改成相对 `CURDATE()` / `NOW()`，再给一个保留数据只平移日期的脚本。
- 给出来的东西：日报用 `DATE_SUB(CURDATE(), INTERVAL n DAY)`，周报用 `WEEKDAY(CURDATE())` 倒推周一；平移脚本先整体加 10000 天再减回来，避免中途撞唯一键。
- 采纳和改动：思路用了，我自己又核对了 5 个部门的负责人是不是都有日报、确认负责人也要进「应提交」的分母，并在 `db/refresh-demo-date.sql` 里加了自检查询。验证：导入当天就能看到本周数据；手动把数据推回 20 天后跑平移脚本，日期准确回到最近 6 天。
- 对应提交：`feat(seed): 市场运营部负责人陈莉入库并补齐日报`、`fix(admin): 账号禁用/启用一键生效；周欣恢复启用并补日报`

### A-07 我的看板：时间轴怎么排（2026-11-18，第六轮）

- 目的：员工视角的项目时间线，超期在左边、未来在右边、卡片不能叠在一起。
- 问了什么：今天固定左侧，按剩余或超期天数算横坐标，相邻卡片留最小间距，怎么算。
- 给出来的东西：建议等比例算，然后放前端 JS 里算。没考虑超期和截止日相同的情况，也没考虑跨过今天的节点要让位。
- 采纳和改动：改成服务端算（`MyBoardServlet.layout()`），`PX_PER_DAY=3`、`CARD_W=268`、`NODE_GAP=294`，跨今天的再额外让开 92px；前端 JS 只做拖动滚动。验证 `qa-mine.js` 11/11。
- 对应提交：`feat(mine): 员工视角「我的看板」——可拖拽的项目时间线 + 个人日报周报`、`refactor(mine): 我的看板精简为两块 —— 时间线 + 日报周报（行内展开）`

### A-08 部署加固：数据库密码能从外面覆盖（2026-11 下旬，实验七）

- 目的：换环境不用重新打包，也尽量不把真实密码写进仓库。
- 问了什么：`druid.properties` 里的密码怎么用 JVM 参数覆盖，改动小一点。
- 给出来的东西：读到配置后判断 `System.getProperty("worklog.db.password")`，有值就覆盖。
- 采纳和改动：用了，另外补了 `druid.properties.template` 和 `DEPLOY.md` 里的 `setenv.bat` / `setenv.sh` 示例，确认没多引依赖。搭档按 `DEPLOY.md` 在他机器上部署成功。
- 对应提交：`feat(config): 支持环境变量覆盖数据库密码`、`docs(deploy): 新增独立部署说明文档`

### A-09 看搭档项目的启动报错（2026-11 下旬，实验六）

- 目的：搭档项目（tax-management-system）启动时抛异常，我帮着看。
- 问了什么：`BadSqlGrammarException ... Unknown column 'taxpayer_code'` 这种一般怎么查。
- 给出来的东西：定位到建表脚本 `sql/sys_taxpayer.sql` 里的列名和代码里查的列名不一样，建议改实体字段名去对齐。
- 采纳和改动：没按它说的改源码，部署方不改别人的代码，这是实验要求。最后记成问题提了 issue。
- 对应提交：无，记录在 `README.md` 的配对部署验证小节

### A-10 迁到课程设计仓库、重写文档（2026-12-28）

- 工具：WorkBuddy（这次会话）
- 目的：按课程要求把仓库改成规范结构，补齐需求、架构、数据库、接口、测试和这份日志。
- 提示要点：先让它读旧仓库 `javaee-worklog` 的代码、SQL 和提交历史；对照《设计方案》表 3 列出缺的文件；文档按**现在的代码**写，不照搬之前那份《开发规格说明书 v1.0》；图用 Mermaid 画。
- 产出：需求规格说明书、架构设计说明书、数据库设计说明书、接口清单、测试用例集、测试报告、缺陷登记与回归记录；`sql/` 挪到 `db/`，验收报告放进 `docs/测试/`；README 补了课程信息和 AI 使用声明。
- 采纳和改动：AI 起草后我对着 `AuthFilter`、`BaseServlet`、`web.xml`、`db/init.sql` 和各 Servlet 的参数校验逐项核了一遍。旧规格书里写的 3 类角色、7 张表、附件表、`sys_dept` 和现在的代码对不上，没有采用（现在是 4 类角色、8 张表、`department` 表、没有附件）。措辞也改成了我自己平时的写法。
- 对应提交：仓库迁移那一次提交（`git log` 里的 `docs(repo)` 那条）

### A-11 第 1 轮评语整改：文档补证据（2026-12-28，课程设计第 1 轮）

- 工具：WorkBuddy（同天这次会话）
- 目的：老师转来第一轮评语，让核对权限矩阵、分层结构、表结构和演示账号，并把漏的文件路径、命令、截图补上。
- 提示要点：先逐条核实评语里说的是不是真的；文档只补「代码根据」，不改已经对得上的内容；提交信息带需求/设计章节；这轮开始走 feature 分支和 PR。
- 产出：需求 §2 补了 `/summary/unlock` 的二次校验、`/index` `/lifecycle` 和 `deptScope()` 三处说明；架构 §2.2 补包路径与 `Rhythm`/`StatsDao` 的位置；数据库 §3.2 补「没有单独的负责人字段」、§6 补四角色账号表；README 补全建库命令和负责人跨周解锁截图；AI_LOG 补 A-01、A-05 的文件路径。
- 采纳和改动：评语说「AI_LOG 最新只到 2026-10-12」「缺 `sys_user` 负责人字段」「refresh 脚本要覆盖四类角色」，核对下来都不成立——A-10 已经是 12-28，负责人就是用 `role` 字段标，刷新脚本不造账号。这三条没照改，在文档里把依据写明。其余几条都改了，措辞按我自己的写法。
- 对应提交：`docs(需求)`、`docs(设计)`、`docs(readme)`、`docs(ai_log)` 四条，合并见 `feature/r1-doc-evidence` 的 PR

### A-12 看板图表的做法（2026-12-28 补记）

- 背景：评语让补一条「图表生成」的 AI 协作记录。翻了一下，图表是 11 月中旬写看板时定的：数据由 `StatsDao` 用 `GROUP BY` 一次取完，`BoardServlet` 把折线的 `points`、面积图的 `path`、柱子的坐标都算成字符串，JSP 里直接输出内联 `<svg>`，没用前端图表库。这个取舍本身是我定的（见架构文档 3.7，当时考虑的是答辩现场断网也能出图），不是 AI 生成的。
- 坐标参数（`BoardServlet.java` 里现在跑的值）：
  - 折线：viewBox 660×220，边距左 34 / 右 30 / 上 14 / 下 26；y 轴固定 0~100%；右边距留 30 是为了容下最后一个日期标签的半宽，留小了会被 viewBox 裁掉。
  - 柱状：viewBox 660×280，边距左 42 / 右 14 / 上 18 / 下 40；`slot = (660 - 42 - 14) / 部门数`，柱宽 `min(18, slot * 0.34)`；柱高按最大提交率归一化（最高的柱子占满绘图区），刻度只画 0 / 中间 / 最大三条；只有一个部门时不画对比。
  - 环形：半径 66，周长 `2πr ≈ 414.69`；`arc = 提交率 × 414.69 / 100`，`stroke-dasharray` 写 `"${arc} 414.69"`，`rotate(-90 80 80)` 从 12 点方向开始顺时针。
- 人工调整的地方：柱宽封顶 18，部门多了不会糊在一起；柱高按最大值归一化，否则部门普遍 20%~30% 时柱子矮得看不出差别；折线右边距加到 30 是给最后一个日期标签留半宽；环形从 12 点方向起画。这几个数都是对着页面量和改的。
- 编号说明：第 2 轮评语里把「SVG 坐标调整」写成了 A-03，A-03 其实是日报周报规则的记录；图表这一条是 A-12，这里把参数补全。
- 这次用到 AI 的地方：让它帮我核对文档和代码是否一致，顺手查出 `webapp/js/echarts.min.js` 虽在仓库里但没有任何页面引用，README 目录说明里「本地 echarts」的说法不准确。
- 对应提交：`docs(设计)`（补包路径）、本节随 `AI_LOG.md` 的整改提交一起入库

### A-13 第 2 轮评语整改：补部署步骤、演示脚本和核对证据（2026-12-30，课程设计第 2 轮）

- 工具：WorkBuddy（同一次会话）
- 目的：逐条核对第 2 轮评语，成立的问题补上，指向对不上的写清依据。
- 提示要点：先看代码和 `git log` 再改文档；这一轮不改代码；补 `demo/script.md` 和 README 的 Tomcat 路径；浏览器兼容只写实际测过的范围。
- 产出：架构 §3.4 补 `BaseDao` 行号、§3.11 写清不设 `service` 层的理由；需求 §2 说明 `AuthFilter.java` 第 48 行是未登录白名单；数据库 §3.2/§6 写清负责人标识和高管 `dept_id` 为空；§4 改正「解锁三件事在同一事务」的说法（实际是顺序执行，没有包事务）；README 补 Tomcat 部署步骤、解锁前后状态表和演示脚本索引；新增 `demo/script.md`；测试报告补浏览器矩阵和 R-07；缺陷记录补 D-16（改角色 / 禁用后旧会话要重登才生效）；AI_LOG 补 A-05 的测试用例编号和 A-12 的坐标参数。
- 采纳和改动：评语里提到的 `service/ReportUnlocker`、`util/TransactionManager`、`dept_leader_flag`、`department_id`、`js/timeline.js`、提交「`feat(summary): 实现部门汇总下钻（对应需求文档2.4节）`」在仓库里都找不到，没有按评语改代码或改类名，在对应文档里写了实际位置和依据；`A-03` 实际是日报周报规则，图表在 `A-12`，已在 A-12 注明。
- 对应提交：`docs(设计)` 两条、`docs(需求)`、`docs(readme)`、`docs(ai_log)`，见第 2 轮 PR

### A-14 第 2 轮遗留修复：会话每请求重查账号、解锁三步纳入事务（2026-12-30，同日）

- 工具：WorkBuddy
- 目的：把 A-13 里登记为遗留的两处改掉，并补上跨周解锁的「解锁后」截图。
- 改动：`AuthFilter` 拿到 session 里的 `loginUser` 后按 userId 调 `UserDao.findById` 重查，账号不存在或 `status = STATUS_DISABLED` 就 `invalidate()` 并 302 回 `/login.jsp`，否则用新查到的 `User` 做角色判定并回写 session（D-16）；`ReportUnlock.unlock` 改用 `DailyReportDao.executeInTransaction` 把退回草稿、写 `UNLOCK_REPORT` 审计、发站内信包在同一个事务里，任一步异常整体回滚并返回 `unlock_fail`（D-17）；`flash.jspf` 的 `unlock_fail` 文案补「或系统繁忙」；新增解锁后截图 `screenshots/06b-负责人-跨周解锁后.png`（王帆明细 6 份 46.5 h → 5 份 38.5 h）。
- 验证：`qa-fix`、`qa-mine`、`qa-sync`、`qa-sec`、`qa-daily`、`qa-weekly` 在重灌 `db/init.sql` 后复跑；双会话实测改角色、禁用均下一请求生效；故障注入（临时让站内信写入抛异常）确认库里 `status` 仍为 1、无审计、无消息；恢复代码后复跑正常。第 3 轮补的 `qa-unlock.js` 已把解锁正常路径、重复解锁、本周、缺 id、越权 403 写成 22 条自动断言，不再依赖手工点。
- 文档同步：数据库 §4（解锁事务、禁用会话）、架构 §3.2 / §3.11、缺陷登记（D-16 / D-17 关闭）、回归记录、README 06b 图注、`demo/script.md`、测试报告 2.4。
- 说明：A-13 里「解锁三件事没有包事务」是当时对代码的如实记录；本次改完之后该描述已过时，以本条和数据库 §4 为准，A-13 原文保留不改。
- 对应提交：`fix(filter)`、`fix(unlock)`、`docs(设计)`、`docs(test)`、`docs(readme)`、`docs(ai_log)`，见 `feature/r3-code-fix`

### A-15 第 3 轮评语整改：密码加盐、安全响应头、登录回跳、拖拽边界（2026-12-30，课程设计第 3 轮）

- 工具：WorkBuddy（同一次会话）
- 目的：老师第 3 轮评语指出密码明文存储、未登录跳转丢原地址、缺少安全响应头、时间轴拖拽边界等问题；逐条核对源码后，把成立的改掉，不成立的写清依据。
- 提示要点：保持 Java EE 8 基线、不加依赖；密码哈希用 JDK 自带的 `SecretKeyFactory`；先给方案再改代码；每改一处补对应断言脚本；文档行号以改后代码为准。
- 产出：
  - `util/Password.java`：PBKDF2WithHmacSHA1、65536 次迭代、16 字节盐、256 位输出，`hash` / `verify`，`verify` 用 `MessageDigest.isEqual` 且兼容无前缀旧值；`UserDao` 写入统一走 `hash`；`LoginServlet`、`ProfileServlet` 改用 `verify`；登录与改密后清空 session 里的密码；`db/init.sql` 12 个账号改为哈希、`password` 列改 `VARCHAR(255)`。
  - `filter/SecurityHeadersFilter.java`：统一写 `nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: same-origin`、`Cache-Control: no-store`、CSP；`web.xml` 过滤器链变四个。
  - `AuthFilter.loginUrl` + `LoginServlet.isSafeNext` + `login.jsp` 隐藏域：仅 GET 带 `next`，登录后校验站内路径再回跳，拒绝 `//`、协议、反斜杠、控制字符、`/login` `/logout` `/apply` 前缀和超长值。
  - `mine/index.jsp` 内联拖拽脚本补 `maxScroll()` 钳制、指针捕获、溢出判断；`.mtl__rail` 补 `touch-action: pan-y`。
  - 脚本：新增 `qa-unlock.js`（22 条），把 `qa-sec.js` 重写为 48 条断言（含安全头、回跳、改密、XSS 多载荷），`qa-sync.js` 扩到 21 条（CSV 与全表哈希断言），`lib.js` 抽出 `DEFAULT_PASSWORD`。
- 采纳和改动：两个方案没采用——一是引 BCrypt 第三方库，要多一个依赖、超出课程基线，JDK 自带的 `PBKDF2WithHmacSHA1` 已经够；二是在 `EncodingFilter` 里统一做 HTML 转义，会把已写好的 `c:out` 转义变成二次转义（正文里的 `<` 会变成 `&amp;lt;`），所以转义仍留在 JSP 输出层（139 处 `c:out`），安全头单独放一个过滤器。`isSafeNext` 只判 `startsWith("/")` 会放过 `//evil.com`，所以补了协议、反斜杠、控制字符、`/login` `/logout` `/apply` 前缀和长度几条。
- 验证：重导 `db/init.sql` 后跑 7 组脚本，`qa-sec` 48/48、`qa-sync` 21/21、`qa-unlock` 22/22，其余全部通过；另用 Python `hashlib.pbkdf2_hmac` 生成同一哈希给 Java `Password.verify` 交叉校验为真。
- 文档同步：需求 §2/§5/§7/§8、架构 3.12~3.14 与 4.3/4.4、数据库表结构与 §6、接口清单 0.1/0.2/6.5 与新接口行、测试用例集、测试报告、缺陷记录 D-18 ~ D-20、README、DEPLOY、`demo/script.md`。
- 对应提交：见 `feature/r4-final-quality` 的 `feat(security)`、`feat(auth)`、`fix(mine)`、`test(qa)` 与 `docs(...)` 若干条

### A-16 安全与解锁断言的补法（2026-12-30 补记）

- 目的：第 3 轮要的是「拿得出验证」，不是只在文档里写一句「已修复」。
- 怎么补的：`qa-unlock.js` 直接查库取跨周 / 本周 / 外部门已提交日报，用 `_token` 走真实 POST，断言响应码、`text/plain` 响应体、`daily_report.status`、审计条数、站内信条数；`qa-sec.js` 改成 PASS/FAIL 计数，每项带实测值，失败时能看到响应摘要；`qa-sync.js` 用 `select count(*)` 断言 12 个账号全部是 `pbkdf2%`。
- 采纳和改动：哈希串每次都带新随机盐，没法硬编码整串做断言；脚本只断言 `password LIKE 'pbkdf2%'`、列长 87、以及改密后旧密码失败 / 新密码成功，既稳定又能证明走的是加盐校验。
- 对应提交：`test(qa)` 与 `docs(test)`，随 `feature/r4-final-quality` 入库

## 2. L1 的用法（不逐条记，README 有声明）

- 补全和样板：JSP 表单、DAO 的 `PreparedStatement` 模板、`try-with-resources` 改写；
- 报错解释：Maven 和 Tomcat 的启动日志、JSP 编译错误定位；
- 让它生成 SQL、JSP、CSS 片段，我自己核对字段名、作用域和编码；
- 帮我理顺文档里的句子，但不改事实和结论。

## 3. 没采纳的建议（攒在一起方便答辩时说）

| 时间 | 它建议什么 | 为什么不用 |
|---|---|---|
| 2026-10-12 | 换成 Spring Boot 3 + Vue + MyBatis-Plus | 违反 Java EE 8 基线，绕开课程要练的东西 |
| 2026-10-12 | 内嵌 Tomcat、升到 Tomcat 10 用 `jakarta.*` | 违反外置 Tomcat 9 和 `javax.*` 的约定 |
| 2026-10-12 | 用 `@WebServlet` 注册 | 路由要全走 `web.xml` |
| 2026-10-12 | DAO 用字符串拼 SQL | 有注入风险，改成占位符 |
| 2026-11 中旬 | 在 Web 层每个 Servlet 自己判角色 | 容易漏，改成 `AuthFilter` 统一矩阵 |
| 2026-11 中旬 | 我的看板坐标放前端 JS 算 | 关掉 JS 就看不到，改成服务端算 |
| 2026-11 中旬 | 直接改搭档项目的实体字段 | 部署方不应该改别人的源码 |
| 2026-11-18 | 审计明细原样写操作参数 | 会把明文密码写进日志，改成脱敏文案 |

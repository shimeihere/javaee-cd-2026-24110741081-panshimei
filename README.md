# 周览 Worklog

企业日报、周报与项目看板。四类角色（员工 / 部门负责人 / 高管 / 管理员）各有独立工作台，把「谁没写、写得怎样、项目还剩几天」摆在一张屏上。

| 项 | 内容 |
|---|---|
| 课程 | Java EE 及高级开发课程设计（2026） |
| 题目 | 周览 Worklog · 企业日报周报与项目看板系统 |
| 抽题编号 | CH.29B（企业日报周报与项目看板：填报/汇总/看板/提醒） |
| 作者 | 潘世梅 · 学号 24110741081 · 2024 级软件工程 2 班 |
| 仓库 | `javaee-cd-2026-24110741081-panshimei` |

| 登录 | 高管 · 数据看板 |
|---|---|
| ![登录](screenshots/00-登录页.png) | ![看板](screenshots/01-高管-数据看板.png) |

| 员工 · 我的看板（项目时间线 + 日报记录） | 员工 · 日报填报 |
|---|---|
| ![我的看板](screenshots/15-员工-我的看板.png) | ![日报填报](screenshots/08-员工-填写日报.png) |

| 部门负责人 · 工作台 | 部门负责人 · 跨周解锁（解锁前：记录只读） |
|---|---|
| ![负责人工作台](screenshots/03-负责人-工作台.png) | ![跨周解锁](screenshots/06-负责人-跨周解锁.png) |

其余实拍在 [`screenshots/`](screenshots)：高管汇总中心、负责人催报、日报日历、管理员四张后台表、403 越权拦截。

截图 `06` 是解锁**前**的状态：跨周日报已提交，本人不能改，明细里只能点「解锁修改」。解锁**后**见 [`screenshots/06b-负责人-跨周解锁后.png`](screenshots/06b-负责人-跨周解锁后.png)：同一人（王帆）的已提交明细从 6 份（合计 46.5 h）变成 5 份（合计 38.5 h），12 月 27 日那条退回草稿、从列表里消失；汇总页顶部同时出现「已解锁为草稿，已通知本人重新提交，本次放行记入审计」。点过之后的状态变化：

| 时刻 | 日报状态 | 汇总明细里 | 审计 / 站内信 |
|---|---|---|---|
| 解锁前 | `status=1` 已提交，只读 | 显示「已过本周，本人只能查看」和「解锁修改」按钮 | — |
| 解锁后 | `status=0` 退回草稿，本人可以继续编辑 | 这条记录从已提交明细里消失（明细只列已提交） | 多一条 `UNLOCK_REPORT` 审计，本人收到一条站内信 |

![Java](https://img.shields.io/badge/Java-8-007396?logo=openjdk&logoColor=white)
![Servlet](https://img.shields.io/badge/Servlet-4.0-C7202C)
![JSP](https://img.shields.io/badge/JSP%20%2B%20JSTL-1.2-6E4C1E)
![JDBC](https://img.shields.io/badge/JDBC-Druid%201.2.20-2E7D32)
![Tomcat](https://img.shields.io/badge/Tomcat-9-F8DC75?logo=apachetomcat&logoColor=black)
![Packaging](https://img.shields.io/badge/packaging-war-blue)

路由写在 `web.xml`，SQL 走 `PreparedStatement`，事务用 `ThreadLocal` 管，图表坐标在服务端算完输出 SVG —— 全站零框架、零图表库。

---

## 快速开始

需要 JDK 8、Maven 3.6+、MySQL 5.7/8.x、**Tomcat 9**（10 起改用 `jakarta.servlet`，本工程是 `javax.servlet`）。完整部署步骤、配置覆盖方式与故障分支见 [DEPLOY.md](DEPLOY.md)。

```bash
# 1. 建库 + 灌演示数据（会先 DROP DATABASE worklog；演示库账号 root / 123456）
mysql -uroot -p123456 --default-character-set=utf8mb4 < db/init.sql
# 不想把密码敲在命令行上，就改用 mysql -uroot -p --default-character-set=utf8mb4 < db/init.sql，执行时会提示输入

# 1.1 导完自查：8 张表、12 个用户
mysql -uroot -p123456 worklog -e "show tables; select count(*) from sys_user;"

# 2. 配置数据库连接（仓库里只有模板，复制一份再改）
cp src/main/resources/druid.properties.template src/main/resources/druid.properties

# 3. 打包
mvn clean package -DskipTests

# 4. 部署到 Tomcat 9：$CATALINA_HOME 是 Tomcat 9 安装目录，Windows 下用 %CATALINA_HOME%（例如 C:\apache-tomcat-9.0.x）
cp target/Worklog.war "$CATALINA_HOME/webapps/"
# Windows 用 copy target\Worklog.war %CATALINA_HOME%\webapps\

# 5. 启动（Windows 双击 bin\startup.bat，或在 cmd 里执行 %CATALINA_HOME%\bin\startup.bat）
"$CATALINA_HOME/bin/startup.sh"

# 6. 确认部署成功：webapps 下多了 Worklog 目录，日志里出现 Server startup in [xxxx] ms
ls "$CATALINA_HOME/webapps/Worklog/WEB-INF/web.xml"
tail -f "$CATALINA_HOME/logs/catalina.out"     # Windows 看 %CATALINA_HOME%\logs\catalina.YYYY-MM-DD.log
```

访问 <http://localhost:8080/Worklog/>，未登录跳登录页。打不开先看两处：`webapps` 下有没有解压出 `Worklog` 目录（war 名必须是 `Worklog.war`），日志最后有没有 `Server startup in ... ms`；404 多半是上下文路径写错，8080 被占用或数据库连不上的排查见 [DEPLOY.md](DEPLOY.md) 第 4 节。

`--default-character-set=utf8mb4` 不能省，否则中文是乱码。`druid.properties` 被 `.gitignore` 排除了，仓库里只有 `druid.properties.template`，本地复制一份填上自己的密码就行；演示库默认是 `root / 123456`。

---

## 配对部署验证

与 [funshunhui180/tax-management-system](https://github.com/funshunhui180/tax-management-system)（范顺慧）结对互审：交换仓库与部署文档，各自在本人机器上从 `git clone` 起按对方文档独立部署，不改对方源码。

| 方向 | 结果 | 说明 |
|---|---|---|
| 我部署对方 | 部分成功 | 构建、启动、登录与纳税人管理页正常；申报管理列表与新增返回 500 —— 对方 `sql/sys_taxpayer.sql` 的建表列名（`taxpayer_identify_no` / `company_name` / `legal_person` / `contact_phone`）与代码查询列名（`taxpayer_code` / `taxpayer_name` / `legal_person` / `phone`）不一致，且脚本未提供纳税人种子数据。记录见 [tax-management-system#1](https://github.com/funshunhui180/tax-management-system/issues/1) |
| 对方部署本项目 | 成功 | 搭档在其本机 Windows 11 + JDK 11 + Tomcat 9.0.122 + MySQL 8 环境下，按 [DEPLOY.md](DEPLOY.md) 导入 `db/init.sql` 建库、打包 WAR 放入 `webapps` 一次跑通，登录页访问正常；未修改任何源码，仅改本地 `druid.properties` 的数据库密码。记录见 [javaee-worklog#1](https://github.com/shimeihere/javaee-worklog/issues/1) |

文档侧结论：`DEPLOY.md` 覆盖版本、建库、构建、启动、验证与四类失败分支，对方独立执行全程未卡住、未索取补充说明；工程在 JDK 11 运行时下同样可编译可跑通，`1.8` 字节码向下兼容成立。

---

## 测试账号

演示账号密码统一是 `123456`（库中 `sys_user.password` 存的是 PBKDF2 加盐哈希，不是明文；页面和登录仍用这个初始密码）。

| 账号 | 姓名 | 角色 | 部门 | 落点 |
|---|---|---|---|---|
| `admin` | 张启明 | 管理员 | — | `/admin/users` |
| `boss` | 周明远 | 高管 | — | `/board` |
| `liyue` `chenxi` `yulan` `chenli` | 李悦 陈曦 于岚 陈莉 | 部门负责人 | 技术 / 产品 / 质量 / 市场 | `/summary` |
| `wangfan` `zhaolin` `sunqi` `zhouyang` `chenjia` `zhouxin` | 王帆 赵琳 孙琪 周洋 陈嘉 周欣 | 员工 | 各业务部门 | `/workbench` |

看时间轴效果用 `wangfan` → 我的看板：他参与 4 个项目，其中 1 个已超期 5 天。

---

## 功能

| 模块 | 路由 | 做了什么 |
|---|---|---|
| 登录 / 申请账号 | `/login` `/apply` | session 登录；禁用账号在登录处即被拒；无账号可提交申请单 |
| 工作台 | `/workbench` | 四角色四种内容：员工看待办、负责人看本部门未交名单、高管看全公司概览、管理员看系统状态 |
| 日报 | `/report/edit` `/report/calendar` | 草稿 → 提交 → 撤回（只有本周内的能自己撤；跨周由负责人在汇总下钻里解锁，解锁写审计）；一人一天一份；月历网格自己算，圆点区分已提交 / 草稿 / 逾期 |
| 周报 | `/weekly/*` | 一周一份，`start_date` 恒为该周周一；草稿 → 提交 → 撤回（本周和上周的能自己撤，更早的归档只读）；**不能填未来周** |
| 汇总中心 | `/summary` | 按人 / 部门 / 项目 / 日聚合，区间 + 关键字 + 下钻 + CSV 导出（带 BOM） |
| 数据看板 | `/board` | 趋势折线、部门柱、项目环形、工时排行，全是服务端算好的内联 SVG |
| 我的看板 | `/mine` | 员工视角：项目时间线（还剩几天）+ 日报周报记录区 —— 状态 / 时间 / 项目三个条件组合筛，行内展开看正文，草稿就地续写或删除 |
| 消息中心 | `/message` | 催报与通知；负责人在「今日未交」里一键催，同一天不重复打扰 |
| 系统管理 | `/admin/*` | 四张表 CRUD、账号禁用/启用、批量建号、花名册、操作审计 |

**技术栈**：JSP + JSTL + 手写 CSS；28 个 `HttpServlet` 全在 `web.xml` 注册；原生 JDBC + Druid 连接池；外置 Tomcat 9 打 war。`pom.xml` 只有 5 个依赖进 `WEB-INF/lib`，`servlet-api` 是 `provided`（否则与容器类冲突）。

---

## 权限模型

`AuthFilter` 里一张 `MODULE_ROLES` 表说了算：URL 前缀 → 允许的角色，不在集合里直接 403。

| 模块 | 员工 | 负责人 | 高管 | 管理员 |
|---|:---:|:---:|:---:|:---:|
| `/workbench` `/message` `/profile` | ✅ | ✅ | ✅ | ✅ |
| `/report/*` `/weekly/*` | ✅ | ✅ | ❌ | ❌ |
| `/summary` `/board` | ❌ | ✅ 仅本部门 | ✅ 全公司 | ❌ |
| `/mine` | ✅ 只看自己 | ✅ 只看自己 | ❌ | ❌ |
| `/admin/*` | ❌ | ❌ | ❌ | ✅ |

三条配套规则：

1. **菜单在服务端渲染**，没权限的菜单不出现：`head.jspf` 里的 `c:if` 决定 HTML 里有没有这一项，不靠 CSS 藏。
2. **数据范围从 session 取**。部门维度读 `session.deptId`，URL 上不带部门参数 —— 改地址也拿不到别部门数据。
3. **管理员看不到业务内容**，这是刻意的：部门/项目里能点开花名册（组织关系是系统维护必需），但打不开任何人的日报；汇总与看板整个模块 403（工作内容是业务数据）。花名册里的人名是纯文本、不可点，不是没做完，是故意把跳转断掉。

`/board` 看**组织**（提交率、排行、横向比较），`/mine` 看**自己**（我的项目还剩几天、我的日报）。员工没有组织级权限，但项目进度本就该他自己看得见，所以单开一页只读自己的数据，而不是把 `/board` 放给员工。

**账号禁用 / 启用随时可做、立刻生效**：列表行内直接点，`status=1` 后下次登录进不去，不用重启、不用清 session；再点启用即恢复，历史数据一条不动；两次操作都进审计（`DISABLE_USER` / `ENABLE_USER`）；自己的账号没有这个入口，后端也挡一层，防止把最后一个管理员锁在门外。被禁用的账号立即退出「应提交」分母，不拖累部门提交率 —— 这是离职场景该用禁用而不是删除的原因。

**安全相关的四条规则**：

1. **密码不落明文**：`util/Password` 用 `PBKDF2WithHmacSHA1`（65536 次迭代、16 字节随机盐、256 位输出），库里存 `pbkdf2$sha1$65536$盐$哈希`；登录与改密都调 `verify`（`MessageDigest.isEqual` 常量时间比较），会话里 `password` 置空；`verify` 对无前缀旧值保留明文比对分支，只用于兼容老库。
2. **四个过滤器一条链**：`EncodingFilter → SecurityHeadersFilter → AuthFilter → FormTokenFilter`（`web.xml` 顺序）。未登录跳登录页，角色不对 403；每次请求按 userId 重查账号，改角色 / 禁用下一请求生效。
3. **安全响应头**：`SecurityHeadersFilter` 统一写 `X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: same-origin`、`Cache-Control: no-store` 和 `Content-Security-Policy`（`script-src 'self' 'unsafe-inline'`，页面里只有少量内联事件与内联脚本，没有外链资源）。
4. **登录回跳防开放重定向**：未登录 GET 受保护页时带 `?next=`，`LoginServlet.isSafeNext` 只认站内绝对路径（`/` 开头、非 `//`、无反斜杠 / 控制字符、不以 `/login` `/logout` `/apply` 开头、长度 ≤512），不合法就落回角色首页。

**日报的撤回窗口是本周（周一 ~ 周日）**。跨周的记录已经进过汇总、催报名单和月报，本人不能再撤 —— 否则"上周提交率"这类已经发布过的数字可以被追溯改写。确实要改，由**部门负责人**在「汇总中心 → 下钻明细」里点「解锁修改」放行一次：记录退回草稿、写一条 `UNLOCK_REPORT` 审计、给本人发一条站内信。管理员的 `/admin/audit` 里有一个同功能的兜底入口，只用于负责人本人就是当事人、跨部门、负责人不在这类够不着的情况；两条路径共用同一份实现（`util/ReportUnlock`），所以审计明细与通知完全一致。高管能看全公司明细，但没有放行权 —— 他看的是结果，不是过程。

---

## 演示数据不会过期

`db/init.sql` 里**没有一个写死的日期**：日报用 `DATE_SUB(CURDATE(), INTERVAL n DAY)` 生成，周报用 `WEEKDAY(CURDATE())` 反推本周一，项目起止也相对今天算。

所以**哪一天导入，长出来的就是哪一天的数据** —— 本周已交、上周有缺交、一个项目超期 5 天落在时间轴左侧、其余分别还剩 14 / 30 / 60 天。clone 下来直接导库就有全套数据，不用手工改时间戳。

库放久了想刷新：没手录数据就重跑 `init.sql`（会清空）；手录了不少就用 `mysql -uroot -p worklog < db/refresh-demo-date.sql`，只把日期整体平移到今天，业务数据全保留（平移时先统一 +10000 天中转再减回，避免撞 `uk_user_date` 唯一键）。

### 归档项目在哪儿消失、在哪儿还在

归档只改一个字段 `project.status = 1`，历史日报一条不动。三个位置的口径是分开的：

| 位置 | 归档后 | 为什么 |
|---|---|---|
| 我的看板 · 时间线 | 不再出现 | 归档项目没有"还剩几天"的意义，画上去只会把轴拉长 |
| 记录区「项目」筛选 | 仍然可选，标「已归档」 | 否则它名下的历史记录就查不到了 |
| 汇总中心 / 数据看板 | 项目下拉标「（已归档）」，统计数字照算 | 历史数据不因归档而消失 |

要让某个项目回到时间线：管理员 →「项目管理」→ 编辑 → 状态改回「进行中」，会产生一条 `UPDATE_PROJECT` 审计。

**重跑 `init.sql` 会连项目状态一起恢复成出厂值**：种子数据里 5 号项目「报表查询性能专项」是有意设成「进行中但已超期」的，用来演示时间轴"往左是已超期"。归档过它再重灌一次，它就会回到进行中 —— 这是种子数据覆盖，不是缓存、也没有任何定时任务的复位逻辑（全项目只有 `insert` / `update` 两处写 `project` 表）。

---

## 几个值得讲的实现点

**1. 手写事务，为什么不能用 `static Connection`**

`BaseDao` 用 `ThreadLocal<Connection>` 做「一线程一连接」：`beginTransaction()` 取连接 → `setAutoCommit(false)` → 绑定线程，事务内所有 Dao 复用同一条连接，`commit`/`rollback` 只作用于本线程，`releaseTransaction()` 解绑、复位、还池。放 `static` 的话线程 A 的 `commit()` 会提交线程 B 的半截事务，B 的 `rollback()` 又会把 A 的数据一起撤掉 —— 这正是并发提交异常的来源。

提交本身用乐观条件，不先查后改：`UPDATE ... WHERE id=? AND user_id=? AND status=0`，受影响行数 = 1 才算成功，0 行说明已被别处提交，整个事务回滚。

**2. 防重复提交两层**

`FormTokenFilter` 在 GET 时把 UUID 放进 session，POST 比对后立刻换新，连点、刷新重发、回退重提交全部 403；再叠一层 `status=0` 条件 + `uk_user_date` / `uk_user_start` 唯一键，令牌被绕过也写不出重复数据。

**3. 统计口径统一**

工作台、日历、汇总、看板四处共用一套算法（抽在 `util/Rhythm.java`），否则数字对不上：

- 应提交 = 填报名额（员工 + 负责人，`status=1` 不算）× 区间内已过去的工作日数
- 提交率 = 已提交 ÷ 应提交，展示封顶 100%（周末加班填的人会让分子大于分母）
- 逾期未填 = 工作日 + 已过去 + 当天没有已提交记录；高管与管理员不进分母

**4. 图表坐标在服务端算**

`BoardServlet` 把折线的 `points`、面积图的 `path`、柱子的 `x/y/height` 全算成字符串输出，页面只有内联 SVG，一个图表库都不引：刷新即出图、不闪白、断网也能看。聚合 SQL 落在 `StatsDao`，`GROUP BY` + `CASE WHEN` 一次取完，不在 Java 里循环查库。

**5. 「我的看板」时间轴，坐标也是自己算的**

三条规则写在 `MyBoardServlet.layout()`：今天固定在左边，未来往右、超期往左（超期是真的过去了，画右边会误导）；相邻节点至少隔一个卡片宽，同期截止时做一次推挤（轴因此不是严格等比，但卡片永远可读）；跨过今天的节点额外让开 92px，否则最近的节点贴在「今天」上会糊在一起。前端 JS 只做两件事：拖拽改 `scrollLeft`、没得滚时藏掉箭头。布局一行不碰，禁用 JS 也看得完整。

**6. 日报周报为什么用 `<details>`**

`/mine` 要能看正文。不弹窗、不跳列表页、也不发第二次请求：正文随列表一次带回，套在原生 `<details>` 里点一行就地展开。浏览器自带开合、键盘可达、禁用 JS 也能用。切「日报 / 周报」只切 `hidden`。

**7. JSP 的两个坑（都踩过）**

`.jspf` 静态包含片段默认按 ISO-8859-1 解析，外层写了 `pageEncoding` 也照样乱码，得在 `web.xml` 用 `<jsp-config><jsp-property-group>` 给 `*.jsp` / `*.jspf` 统一声明；taglib 只能在最外层页面声明，`.jspf` 里重复声明会报 `prefix [c] ... previously used` —— 静态包含是文本拼接，`c:if` 先出现、`taglib` 后出现，Jasper 认为前缀被重复定义。

---

## 数据库

库名 `worklog`，8 张表，InnoDB + utf8mb4。

| 表 | 说明 | 关键约束 |
|---|---|---|
| `department` | 两级部门树 | `parent_id=0` 为顶级，`uk_dept_name` 防重名 |
| `sys_user` | 账号 | `uk_username`；`role` 四种；`status` 0 正常 / 1 禁用 |
| `project` | 项目 | `leader_id`、`dept_id`（数据权限锚点）、起止日期、`status` |
| `project_member` | 项目成员 | `uk_project_user` |
| `daily_report` | 日报 | **`uk_user_date`：一人一天一份** |
| `weekly_report` | 周报 | **`uk_user_start`：一人一周一份**，`start_date` 恒为周一 |
| `sys_message` | 站内信 | 1 催报 / 2 通知 |
| `sys_audit_log` | 操作审计 | 只增不改 |

---

## AI 工具使用说明

这个项目用了 WorkBuddy 内置的 AI 编程助手（客户端 5.11.3，模型 DeepSeek-V4.1-Flash 等）。实验一到三没怎么用，从实验四开始按课程的 L1 / L2 规则来：补全、报错解释、SQL 和 JSP 片段这类随手用；需求拆解、架构和数据库草案、业务规则、重构方案这些属于 L2，逐条记在 [`AI_LOG.md`](AI_LOG.md) 里。

用到的地方主要是：代码补全和样板（DAO / JSP / CSS 片段）、看报错、SQL 草案、文档初稿和措辞。AI 给的东西我都对着代码核过字段、作用域、权限和业务规则，采纳还是拒绝由我决定，核心的规则、权限矩阵、统计口径和表结构是本人负责的。典型的拒绝有：改用 Spring Boot / MyBatis、内嵌 Tomcat / `jakarta.*`、字符串拼 SQL、每个 Servlet 里分散判角色、直接改搭档项目源码，原因都记在 `AI_LOG.md` 第 3 节。

技术栈固定是 Java EE 8（`javax.servlet.*`）+ 外置 Tomcat 9 + JDK 8 + MySQL 8，没有用 `jakarta.*`、Spring、MyBatis 或内嵌容器。

---

## 课程设计文档

| 文档 | 位置 |
|---|---|
| 需求规格说明书（用例图、用例描述、功能 / 非功能清单、验收标准） | [`docs/需求/需求规格说明书.md`](docs/需求/需求规格说明书.md) |
| 架构设计说明书（分层图、模块职责、部署图、ADR） | [`docs/设计/架构设计说明书.md`](docs/设计/架构设计说明书.md) |
| 数据库设计说明书（E-R、表结构、约束与索引） | [`docs/设计/数据库设计说明书.md`](docs/设计/数据库设计说明书.md) |
| 接口清单（28 条路由的参数 / 返回 / 错误码） | [`docs/设计/接口清单.md`](docs/设计/接口清单.md) |
| 测试用例集 / 测试报告 / 缺陷登记与回归记录 / 验收报告 | [`docs/测试/`](docs/测试) |
| AI 协作记录 | [`AI_LOG.md`](AI_LOG.md) |
| 演示脚本（四类角色 + 10 分钟流程 + 重置数据命令） | [`demo/script.md`](demo/script.md) |
| 部署说明 | [`DEPLOY.md`](DEPLOY.md) |

---

## 目录结构

```
javaee-cd-2026-24110741081-panshimei/
├─ pom.xml                      # war 打包，finalName=Worklog，源码级别 1.8
├─ README.md                    # 题目、技术栈、运行步骤、数据库初始化、目录说明、AI 声明
├─ DEPLOY.md                    # 从零部署步骤 + 配置覆盖 + 故障分支
├─ AI_LOG.md                    # AI 协作记录（L2 逐条：时间/工具/目的/提示要点/产出/采纳与修改）
├─ db/
│  ├─ init.sql                  # 建库 + 8 张表 + 演示数据（日期全部相对 CURDATE()）
│  └─ refresh-demo-date.sql     # 只平移日期，不动业务数据
├─ demo/
│  └─ script.md                 # 答辩演示：四类角色、10 分钟流程、重置命令
├─ docs/
│  ├─ 需求/需求规格说明书.md
│  ├─ 设计/架构设计说明书.md、数据库设计说明书.md、接口清单.md
│  └─ 测试/测试用例集.md、测试报告.md、缺陷登记与回归记录.md、验收报告-2026-11-18.md
├─ screenshots/                 # 各角色页面实拍
├─ tools/qa/                    # 接口级验收脚本（Node，需 Tomcat 在跑）
├─ reports/                     # 课程实验报告，8 份 docx
└─ src/main/
   ├─ java/com/example/report/
   │  ├─ entity/ dto/           # 实体 + 视图数据（*Row / CalendarDay / TimelineNode）
   │  ├─ dao/                   # BaseDao（ThreadLocal 事务）+ 各表 Dao + StatsDao
   │  ├─ filter/                # EncodingFilter / SecurityHeadersFilter / AuthFilter / FormTokenFilter
   │  ├─ servlet/               # 28 个 Servlet，按模块分包
   │  └─ util/                  # JDBCUtils / DateUtils / Web / RoleRouter / CalendarBuilder / Rhythm / Password / ReportUnlock
   ├─ resources/               # druid.properties.template（部署模板）；本地的 druid.properties 不入库
   └─ webapp/
      ├─ login.jsp  apply.jsp
      ├─ css/  js/  fonts/      # 全站手写样式、离线字体；js 里的 echarts.min.js 是早期遗留，看板图由后端算坐标输出 SVG，页面没引用它
      └─ WEB-INF/
         ├─ web.xml             # 4 个过滤器 + 28 个 Servlet + 错误页 + jsp-config
         └─ views/              # workbench/ mine/ report/ weekly/ summary/ board/ message/ profile/ admin/
```

分包按「实体 / 传输对象 / 数据访问 / 过滤器 / 控制器 / 工具」切，没有引入任何框架的分层约定。

---

## 实验报告

八份课程实验报告在 [`reports/`](reports/)，docx 格式，图片全部内嵌，clone 下来直接能打开，不依赖 `screenshots/` 或 `shots/`。

| 文件 | 内容 |
|---|---|
| [`实验一_JavaEE8开发环境搭建与Servlet基础.docx`](reports/实验一_JavaEE8开发环境搭建与Servlet基础.docx) | JDK 8 + Tomcat 9 部署、Servlet 生命周期 |
| [`实验二_JSP_Servlet_MVC与JDBC_CRUD实践.docx`](reports/实验二_JSP_Servlet_MVC与JDBC_CRUD实践.docx) | MVC 分层与 JDBC CRUD |
| [`实验三_会话过滤器JSTL与分层重构.docx`](reports/实验三_会话过滤器JSTL与分层重构.docx) | Session 会话、Filter 拦截、JSTL 视图 |
| [`实验四_AI辅助编程入门与个人项目正式选题.docx`](reports/实验四_AI辅助编程入门与个人项目正式选题.docx) | 选题与需求边界 |
| [`实验五_核心业务闭环与首次外部部署.docx`](reports/实验五_核心业务闭环与首次外部部署.docx) | 业务闭环、war 打包与部署 |
| [`实验六_配对编程与搭档项目首次部署.docx`](reports/实验六_配对编程与搭档项目首次部署.docx) | 部署搭档项目，缺陷记录见 [tax-management-system#1](https://github.com/funshunhui180/tax-management-system/issues/1) |
| [`实验七_双向部署确认与个人项目部署加固.docx`](reports/实验七_双向部署确认与个人项目部署加固.docx) | 双向部署确认、失败分支加固 |
| [`实验八_GitHub最终项目提交与课程总结.docx`](reports/实验八_GitHub最终项目提交与课程总结.docx) | 提交记录与课程总结 |

报告里的运行截图取自本仓库实际部署的工程，部署验证结论与「[配对部署验证](#配对部署验证)」一节一致，提交记录对应本仓库 `git log`。

这八份报告是课程交付完成后归档进仓库的，因此 `git log` 的总提交数比实验八报告里记录的「32 次」多出归档这一次；报告里的数字和首页截图是交付时点抓取的快照，没有回改。归档提交不带源码改动，不影响该节「筛除 docs/chore 后有效 21 条」的口径。

---

## 验收

`tools/qa/` 是接口级用例，Node 原生 `http` 带 cookie 串行跑，不依赖浏览器。前置：Tomcat 在跑、库是刚导入的干净状态；端口默认 8080，可用环境变量 `QA_PORT` 改（例如 `QA_PORT=8090 node tools/qa/qa-sec.js`）。

```bash
node tools/qa/qa-fix.js     # 18 条：修复回归
node tools/qa/qa-mine.js    # 11 条：我的看板（越权 403、节点数、超期项目在轴左侧）
node tools/qa/qa-sync.js    # 21 条：跨角色一致性（提交后负责人/高管的数字要立刻变）+ CSV 导出 + 全表密码哈希
node tools/qa/qa-sec.js     # 48 条：越权、注入、XSS、安全响应头、登录回跳、改密
node tools/qa/qa-daily.js   # 日报全状态流转（A~L）
node tools/qa/qa-weekly.js  # 9 条：周报状态流转与撤回窗口（先插 id=90 夹具）
node tools/qa/qa-unlock.js  # 22 条：跨周解锁正常路径、重复、本周、缺 id、越权 403
```

断言的是 HTTP 状态码 + 响应内容片段（或库里状态），不是「肉眼看着对」。逐条结果记在 [`docs/测试/测试报告.md`](docs/测试/测试报告.md)，历史验收细节在 [`docs/测试/验收报告-2026-11-18.md`](docs/测试/验收报告-2026-11-18.md)。

---

## 已知取舍

1. **初始密码是统一的演示口令**。库里存的是 PBKDF2WithHmacSHA1 加盐哈希，代码和会话里都不留明文；统一初始口令只是为了答辩好演示，真实部署应在建号时逐个设强密码。
2. **催报只发站内信**，没接邮件或短信网关。
3. **列表没有真分页**。日报取 60 条、周报取 40 条，超出的用「时间」筛选缩小范围；数据量上来要改成 `LIMIT ?,?` + 总数查询。
4. **看板每次请求都扫表聚合**，数据量大要改成按日预聚合的统计表。
5. **CSRF 只有一次性表单令牌**。覆盖了重复提交这条主要风险，没有独立的 CSRF token 校验。
6. **时间轴节点是推挤排布，不是严格等比**，优先保证卡片可读（见「实现点 5」）。
7. **跨周改日报要人工放行**。窗口按自然周切（周一切），不是"提交后 N 天"；周五的日报到周一就出了窗口。这是刻意的：统计口径按周算，窗口也就按周切。放行只有负责人和管理员两个入口，都写审计，员工端看到的只是"联系负责人"。
8. **周报的窗口比日报宽一周，且不提供解锁**。日报窗口是"本周"（周一 ~ 周日），周报是"本周 + 上周"——周报天然在周末写，只开"该周本身"的话，周日提交、周一发现错字就改不了，等于 0 天窗口。更早的周报归档只读，**不给放行入口**：周报不进提交率和工时统计（`StatsDao` 三处聚合全部只读 `daily_report`），改错的代价只是"内容要重写"，不像日报那样会把已发布的指标改掉。这条不对称是刻意的，不是漏做。

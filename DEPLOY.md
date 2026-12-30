# Worklog 部署说明（DEPLOY.md）

本文件给出从空白环境到可访问页面的完整步骤。项目基线固定为 **JavaEE 8 / `javax.*`、外置 Tomcat 9、JDK 8、MySQL 5.7/8.x、Maven 3.6+**，不使用 Spring、MyBatis、Thymeleaf、内嵌容器或 `jakarta.*`。

## 1. 环境前提与版本核查

| 组件 | 要求 | 核查命令 |
|---|---|---|
| JDK | 8（源码级别 1.8；实测 JDK 8 与 JDK 21 编译目标 1.8 在 Tomcat 9 下均可运行） | `java -version` |
| Maven | 3.6+ | `mvn -v` |
| MySQL | 5.7 / 8.x（实测 9.7 也可），库名 `worklog`，字符集 `utf8mb4` | `mysql --version` |
| Tomcat | 9.x（**不能是 10+，10 起是 `jakarta.servlet`**） | `$CATALINA_HOME/bin/version.sh`，Windows 用 `catalina.bat version` |
| Node | 仅运行 `tools/qa/` 验收脚本时需要（原生 `http`，无第三方包） | `node -v` |

`pom.xml` 中 `javax.servlet-api` 与 `javax.servlet.jsp-api` 均为 `provided`，由 Tomcat 9 提供；不要改成 `compile`，否则 war 内容与容器类冲突。

## 2. 外置 Tomcat 9 部署（推荐）

### 2.1 初始化数据库

```bash
mysql -uroot -p --default-character-set=utf8mb4 < db/init.sql
```

注意：

- 脚本会先 `DROP DATABASE IF EXISTS worklog`，**会清空同名库**，演示环境再执行。
- `--default-character-set=utf8mb4` 不能省，否则中文乱码。
- 演示数据日期全部由 `CURDATE()` 相对生成，哪天导入就是哪天的数据，不存在“数据过期”。
- 想保留手录数据、只把日期平移到今天：`mysql -uroot -p worklog < db/refresh-demo-date.sql`。
- 演示账号初始密码统一为 `123456`，库里 `sys_user.password` 存的是 PBKDF2WithHmacSHA1 加盐哈希（`pbkdf2$sha1$65536$盐$哈希`，每行盐不同），页面与登录仍用这个初始密码；真实部署请在「用户管理」建号时逐个设强密码。

### 2.2 配置数据库连接

仓库里不带 `druid.properties`（在 `.gitignore` 里），先复制模板再按实际环境改这三项：

```bash
cp src/main/resources/druid.properties.template src/main/resources/druid.properties
```

```properties
url=jdbc:mysql://<DB_HOST>:3306/worklog?useUnicode=true&characterEncoding=utf8&useSSL=false&serverTimezone=Asia/Shanghai&allowPublicKeyRetrieval=true
username=<DB_USER>
password=<DB_PASSWORD>
```

**不重打包切换密码**（适用于换环境部署）：`JDBCUtils` 会读取 JVM 系统属性 `worklog.db.password`，存在且非空时覆盖配置文件中的 `password`。在 Tomcat 的 `bin/` 目录新建本地文件，**不要提交到仓库**：

```bat
:: Windows: bin/setenv.bat
set "CATALINA_OPTS=%CATALINA_OPTS% -Dworklog.db.password=实际密码"
```

```bash
# Linux / macOS: bin/setenv.sh
CATALINA_OPTS="$CATALINA_OPTS -Dworklog.db.password=实际密码"
export CATALINA_OPTS
```

配置样例见 `src/main/resources/druid.properties.template`。

### 2.3 构建与部署

```bash
mvn clean package -DskipTests
cp target/Worklog.war "$CATALINA_HOME/webapps/"
"$CATALINA_HOME/bin/startup.sh"    # Windows 用 startup.bat
```

确认 `$CATALINA_HOME/webapps/Worklog` 目录已解压生成；war 名必须是 `Worklog.war`，上下文路径才是 `/Worklog`。

### 2.4 访问与验证

1. 浏览器打开 `http://<HOST>:8080/Worklog/login.jsp`，未登录会跳登录页。
2. 用 `wangfan / 123456` 登录，进入「我的看板」应看到项目时间轴（含 1 个超期项目）。
3. 用 `boss / 123456` 登录 `/board`，数据看板应有折线、柱图与环形图。
4. 运行接口验收（需 Tomcat 正在跑、库是刚导入的干净状态；默认连 8080，可用 `QA_PORT=8090` 改端口；`qa-weekly` 运行前先按脚本文档插入 `weekly_report id=90` 夹具）：

```bash
node tools/qa/qa-fix.js
node tools/qa/qa-mine.js
node tools/qa/qa-sync.js
node tools/qa/qa-sec.js
node tools/qa/qa-daily.js
node tools/qa/qa-weekly.js
node tools/qa/qa-unlock.js
```

逐条结果见 `docs/测试/测试报告.md`（第 2 节）和 `docs/测试/验收报告-2026-11-18.md`。

## 3. Docker 备选路径

适合隔离本机 JDK 环境（例如本机是 JDK 21 时固定为 JDK 8）。仓库根目录新建 `Dockerfile`：

```dockerfile
FROM tomcat:9-jdk8-temurin
ENV CATALINA_HOME=/usr/local/tomcat
COPY target/Worklog.war $CATALINA_HOME/webapps/Worklog.war
EXPOSE 8080
CMD ["catalina.sh", "run"]
```

```bash
mvn clean package -DskipTests
docker build -t worklog:javaee8 .
docker run -d --name worklog-tomcat -p 8080:8080 \
  -e CATALINA_OPTS="-Dworklog.db.password=实际密码" \
  --add-host=host.docker.internal:host-gateway \
  worklog:javaee8
```

数据库在宿主机时，把 `druid.properties` 的 `url` 主机改为 `host.docker.internal`；数据库在容器时改为对应容器名并确保同网络。

## 4. 常见故障分支

| 现象 | 排查 |
|---|---|
| 中文乱码 | 导入 SQL 必须带 `--default-character-set=utf8mb4`；检查库/表字符集为 `utf8mb4` |
| 404 | war 名必须为 `Worklog.war`；确认 `webapps/Worklog` 已解压；访问路径带 `/Worklog` |
| 数据库连接失败 | 核对 `druid.properties` 的 url/用户名/密码；MySQL 是否启动；`-Dworklog.db.password` 是否覆盖成功；容器网络是否可达 |
| `ClassNotFoundException: javax.servlet.*` | Tomcat 版本错误（10+ 用 `jakarta.servlet`）；换回 Tomcat 9 |
| 8080 端口被占 | `netstat -ano | findstr 8080`，结束占用进程或改 Tomcat `conf/server.xml` |
| JSP 中文乱码 | `web.xml` 的 `jsp-config` 必须同时覆盖 `*.jsp` 与 `*.jspf` |
| 提交变草稿 | 提交按钮的 `name="action"` 不能被 submit 事件里 `disabled` 吞掉；用 CSS `pointer-events` 替代 |
| 登录后落回角色首页、没回原地址 | 正常：只有站内合法 `next` 才回跳（`/` 开头、非 `//`、不以 `/login` `/logout` `/apply` 开头、≤512 字符）；外站地址、登录后改地址栏的场景都会按设计回落首页 |
| 页面样式或脚本被 CSP 拦 | 确认没有引入外链脚本 / 样式 / 图片；本项目 CSP 为 `default-src 'self'`，资源全部在 `webapp` 内 |
| 老库升级后登录不了 | 旧库若还是明文密码，`Password.verify` 能直接校验通过；重新导入 `db/init.sql` 则全部是 PBKDF2 哈希，初始密码不变 |
| 五个 / 七个验收脚本个别失败 | 任一脚本会写库，跑完一组再跑下一组前要重新导入 `db/init.sql`，或整组按 README 顺序在干净库上跑 |

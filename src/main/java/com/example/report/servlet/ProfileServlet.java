package com.example.report.servlet;

import com.example.report.dao.AuditDao;
import com.example.report.dao.DailyReportDao;
import com.example.report.dao.ProjectDao;
import com.example.report.dao.UserDao;
import com.example.report.entity.AuditLog;
import com.example.report.entity.User;
import com.example.report.util.DateUtils;
import com.example.report.util.Password;
import com.example.report.util.Web;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.LocalDate;

/** 个人中心：看自己的档案 + 改密码（改完不清 session，下次登录生效）。 */
public class ProfileServlet extends BaseServlet {

    private static final long serialVersionUID = 1L;

    private final UserDao userDao = new UserDao();
    private final DailyReportDao reportDao = new DailyReportDao();
    private final ProjectDao projectDao = new ProjectDao();

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp)
            throws ServletException, IOException {
        User sessionUser = me(req);
        User user = userDao.findById(sessionUser.getId().longValue());
        long userId = user.getId().longValue();

        LocalDate today = DateUtils.today();
        req.setAttribute("profile", user);
        req.setAttribute("totalCount", Long.valueOf(reportDao.listByUser(userId, null).size()));
        req.setAttribute("submittedCount", Long.valueOf(reportDao.countByStatus(userId, 1)));
        req.setAttribute("draftCount", Long.valueOf(reportDao.countByStatus(userId, 0)));
        req.setAttribute("monthHours", Double.valueOf(reportDao.sumHoursInRange(userId,
                DateUtils.toSqlDate(DateUtils.monthStart(today)), DateUtils.toSqlDate(today))));
        req.setAttribute("lastDate", DateUtils.format(reportDao.lastDate(userId)));
        if (user.isFiller()) {
            req.setAttribute("myProjects", projectDao.listSelectable(user.getId(), user.getDeptId()));
        }
        forward(req, resp, "profile/index.jsp");
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp)
            throws ServletException, IOException {
        User sessionUser = me(req);
        String oldPwd = Web.str(req, "oldPassword");
        String newPwd = Web.str(req, "newPassword");
        String confirm = Web.str(req, "confirmPassword");

        if (Web.blank(oldPwd) || Web.blank(newPwd) || Web.blank(confirm)) {
            redirect(req, resp, "/profile?msg=blank");
            return;
        }
        // 会话里的 User 不带密码（登录后和每次请求都由过滤器置空），旧密码必须回库对照哈希校验
        User current = userDao.findById(sessionUser.getId().longValue());
        if (current == null || !Password.verify(oldPwd, current.getPassword())) {
            redirect(req, resp, "/profile?msg=oldwrong");
            return;
        }
        if (newPwd.length() < 6 || newPwd.length() > 20) {
            redirect(req, resp, "/profile?msg=length");
            return;
        }
        if (!newPwd.equals(confirm)) {
            redirect(req, resp, "/profile?msg=mismatch");
            return;
        }
        userDao.updatePassword(sessionUser.getId().longValue(), newPwd);   // Dao 内部做加盐哈希
        sessionUser.setPassword(null);   // 会话里不留密码（明文或哈希都不留）

        AuditLog log = new AuditLog();
        log.setOperatorId(sessionUser.getId());
        log.setOperatorName(sessionUser.getRealName());
        log.setAction("UPDATE_PASSWORD");
        log.setTargetType("USER");
        log.setTargetId(sessionUser.getId());
        log.setDetail("修改本人登录密码");
        new AuditDao().insert(log);

        redirect(req, resp, "/profile?msg=ok");
    }
}

package com.example.report.filter;

import javax.servlet.Filter;
import javax.servlet.FilterChain;
import javax.servlet.FilterConfig;
import javax.servlet.ServletException;
import javax.servlet.ServletRequest;
import javax.servlet.ServletResponse;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;

/**
 * 安全响应头过滤器。
 *
 * 放在 EncodingFilter 之后、AuthFilter 之前：无论放行、302 还是 403，响应都带同一组头，
 * 不需要在每个 Servlet 里重复写。只加响应头，不改请求参数，也不读写会话。
 *
 *   X-Content-Type-Options: nosniff  禁止浏览器把脚本 / 样式猜成别的类型
 *   X-Frame-Options: DENY           禁止被 iframe 嵌套（配合 CSP 的 frame-ancestors）
 *   Referrer-Policy: same-origin    跨站跳转不带 Referer，避免泄露站内地址
 *   Cache-Control: no-store         业务页不进浏览器缓存，退出后后退看不到旧页面
 *   Content-Security-Policy         只允许同源资源 + 页面内的内联脚本 / 样式（本项目没用前端框架，
 *                                   页面用内联 <script> 与 style 属性，所以白名单要保留 'unsafe-inline'）
 *
 * 没加 HSTS：本地是 HTTP 部署，强行加会让浏览器后续访问走 HTTPS；生产上 HTTPS 由容器 / 反向代理配置。
 */
public class SecurityHeadersFilter implements Filter {

    private static final String CSP = "default-src 'self'; "
            + "script-src 'self' 'unsafe-inline'; "
            + "style-src 'self' 'unsafe-inline'; "
            + "img-src 'self' data:; "
            + "font-src 'self' data:; "
            + "connect-src 'self'; "
            + "frame-ancestors 'none'; "
            + "base-uri 'self'; "
            + "form-action 'self'";

    @Override
    public void init(FilterConfig filterConfig) throws ServletException {
        // 固定响应头，无需配置
    }

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        if (response instanceof HttpServletResponse) {
            HttpServletResponse resp = (HttpServletResponse) response;
            resp.setHeader("X-Content-Type-Options", "nosniff");
            resp.setHeader("X-Frame-Options", "DENY");
            resp.setHeader("Referrer-Policy", "same-origin");
            resp.setHeader("Cache-Control", "no-store");
            resp.setHeader("Content-Security-Policy", CSP);
        }
        chain.doFilter(request, response);
    }

    @Override
    public void destroy() {
        // 无资源需要释放
    }
}

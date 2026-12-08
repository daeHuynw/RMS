package com.rms.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.rms.common.GlobalExceptionHandler;
import com.rms.config.SecurityConfig;
import com.rms.modules.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Khi deploy, backend phục vụ luôn file frontend (HTML/CSS/JS) trên cùng một địa chỉ.
 * Trang tĩnh phải mở được khi chưa đăng nhập; mọi /api/** chưa đăng nhập vẫn bị 401.
 *
 * Trong test không có file tĩnh thật, nên trang "mở được" nghĩa là đi qua bảo mật rồi nhận 404,
 * không phải bị chặn 401 ở filter.
 */
@WebMvcTest(
        useDefaultFilters = false,
        includeFilters = {
            @ComponentScan.Filter(type = FilterType.REGEX, pattern = "com\\.rms\\.config\\.WebConfig"),
            @ComponentScan.Filter(
                    type = FilterType.ASSIGNABLE_TYPE,
                    classes = {JwtAuthenticationFilter.class, GlobalExceptionHandler.class})
        })
@Import(SecurityConfig.class)
class StaticPagesSecurityTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private JwtService jwt;

    @MockitoBean
    private UserRepository users;

    @Test
    void anonymousVisitorsReachThePages() throws Exception {
        for (String page : new String[] {
            "/home.html", "/menu.html", "/staff/orders.html", "/admin/dashboard.html", "/kitchen/index.html",
            "/assets/index.js", "/favicon.ico"}) {
            mvc.perform(get(page)).andExpect(status().isNotFound());
        }
    }

    @Test
    void theKitchenFolderServesItsIndexPage() throws Exception {
        mvc.perform(get("/kitchen/")).andExpect(forwardedUrl("/kitchen/index.html"));
    }

    @Test
    void everyApiPathStillRequiresSignIn() throws Exception {
        for (String api : new String[] {"/api/v1/orders/my", "/api/v1/not-a-real-endpoint", "/api/v2/anything"}) {
            mvc.perform(get(api))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        }
    }
}

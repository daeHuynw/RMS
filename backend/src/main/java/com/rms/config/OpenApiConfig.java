package com.rms.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Mô tả chung cho tài liệu OpenAPI (springdoc tự quét controller để sinh phần endpoint).
 * Xem: /swagger-ui.html (giao diện) và /v3/api-docs (JSON).
 *
 * <p>Khai báo bearer JWT để nút "Authorize" của Swagger UI gửi header Authorization cho mọi request.
 * Quyền vẫn do SecurityConfig quyết định; tài liệu công khai không mở thêm API nào.
 */
@Configuration
public class OpenApiConfig {

    private static final String BEARER = "bearerAuth";

    @Bean
    OpenAPI rmsOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("RMS — Restaurant Management System API")
                        .version("v1")
                        .description("""
                                REST API của RMS. Đăng nhập bằng POST /api/v1/auth/login, chép accessToken \
                                vào nút Authorize. Lỗi luôn trả JSON ApiError {status, code, message, errors}.""")
                        .license(new License().name("MIT").url("https://opensource.org/licenses/MIT")))
                .components(new Components().addSecuritySchemes(BEARER, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList(BEARER));
    }
}

package com.rms.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Khi deploy, frontend đã build nằm trong classpath:/static và backend phục vụ nó.
 * Spring tự trả index.html cho "/", nhưng không cho thư mục con: link "/kitchen/" cần chỉ rõ.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/kitchen/").setViewName("forward:/kitchen/index.html");
    }
}

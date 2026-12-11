package com.rms;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties({com.rms.config.SecurityProperties.class, com.rms.config.LoginLimitProperties.class})
public class RmsApplication {

    public static void main(String[] args) {
        SpringApplication.run(RmsApplication.class, args);
    }
}

//spring quet package com.rms; create bean cho tat ca cac class co annotation @Component, @Service, @Repository, @Controller, @RestController, @Configuration, @Bean
//va tu dong truyen bean nay vao constructors cua cac bean khac (dependency injection) khi can thiet.

//flyway chay migration v1-v19 trc khi jpa chay
// roi hibernate so entity voi cac real table

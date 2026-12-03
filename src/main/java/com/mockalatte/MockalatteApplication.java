package com.mockalatte;

import com.mockalatte.config.MockalatteProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(MockalatteProperties.class)
public class MockalatteApplication {

    public static void main(String[] args) {
        SpringApplication.run(MockalatteApplication.class, args);
    }
}

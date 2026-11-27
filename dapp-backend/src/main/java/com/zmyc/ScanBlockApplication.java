package com.zmyc;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class ScanBlockApplication {
    
    public static void main(String[] args) {
        SpringApplication.run(ScanBlockApplication.class, args);
    }
} 
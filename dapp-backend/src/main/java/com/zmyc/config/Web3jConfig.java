package com.zmyc.config;

import okhttp3.OkHttpClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import jakarta.annotation.PreDestroy;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.http.HttpService;

import java.util.concurrent.TimeUnit;

@Configuration
public class Web3jConfig {

    @Value("${web3.url}")
    private String rpcUrl;

    private Web3j web3j;

    @Bean
    public Web3j web3j() {
        if (web3j == null) {
            OkHttpClient client = new OkHttpClient.Builder()
                    .connectTimeout(60, TimeUnit.SECONDS)
                    .readTimeout(60, TimeUnit.SECONDS)
                    .writeTimeout(60, TimeUnit.SECONDS)
                    .retryOnConnectionFailure(true)
                    .connectionPool(new okhttp3.ConnectionPool(5, 2, TimeUnit.MINUTES))
                    .build();
            web3j = Web3j.build(new HttpService(rpcUrl, client));
        }
        return web3j;
    }

    /**
     * 应用关闭时自动关闭Web3j连接
     */
    @PreDestroy
    public void destroy() {
        if (web3j != null) {
            try {
                web3j.shutdown();
                System.out.println("Web3j连接已关闭");
            } catch (Exception e) {
                System.err.println("关闭Web3j连接时发生错误: " + e.getMessage());
            }
        }
    }
}

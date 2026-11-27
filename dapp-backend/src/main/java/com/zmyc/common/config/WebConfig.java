package com.zmyc.common.config;

import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import jakarta.servlet.*;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;

/**
 * Web配置
 */
@Configuration
@RequiredArgsConstructor
public class WebConfig implements WebMvcConfigurer {
    
    @Override
    public void addInterceptors(@NonNull InterceptorRegistry registry) {
    }
    
    @Bean
    public FilterRegistrationBean<ContentCachingFilter> contentCachingFilter() {
        FilterRegistrationBean<ContentCachingFilter> registrationBean = new FilterRegistrationBean<>();
        registrationBean.setFilter(new ContentCachingFilter());
        registrationBean.addUrlPatterns("/*");
        registrationBean.setOrder(1);
        return registrationBean;
    }
    
    /**
     * 请求体缓存过滤器
     */
    public static class ContentCachingFilter implements Filter {
        @Override
        public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
                throws IOException, ServletException {
            if (request instanceof HttpServletRequest) {
                HttpServletRequest httpRequest = (HttpServletRequest) request;
                // 使用自定义的包装器，在包装时就读取请求体
                CachedBodyHttpServletRequest wrapper = new CachedBodyHttpServletRequest(httpRequest);
                chain.doFilter(wrapper, response);
            } else {
                chain.doFilter(request, response);
            }
        }
    }
    
    /**
     * 缓存请求体的包装器
     */
    public static class CachedBodyHttpServletRequest extends jakarta.servlet.http.HttpServletRequestWrapper {
        private final byte[] cachedBody;
        
        public CachedBodyHttpServletRequest(HttpServletRequest request) throws IOException {
            super(request);
            // 在构造时就读取并缓存请求体
            java.io.InputStream inputStream = request.getInputStream();
            this.cachedBody = inputStream.readAllBytes();
        }
        
        @Override
        public jakarta.servlet.ServletInputStream getInputStream() {
            return new CachedBodyServletInputStream(this.cachedBody);
        }
        
        @Override
        public java.io.BufferedReader getReader() {
            return new java.io.BufferedReader(
                new java.io.InputStreamReader(getInputStream(), java.nio.charset.StandardCharsets.UTF_8)
            );
        }
        
        public byte[] getCachedBody() {
            return cachedBody;
        }
    }
    
    /**
     * 缓存的输入流
     */
    public static class CachedBodyServletInputStream extends jakarta.servlet.ServletInputStream {
        private final java.io.ByteArrayInputStream cachedBodyInputStream;
        
        public CachedBodyServletInputStream(byte[] cachedBody) {
            this.cachedBodyInputStream = new java.io.ByteArrayInputStream(cachedBody);
        }
        
        @Override
        public boolean isFinished() {
            return cachedBodyInputStream.available() == 0;
        }
        
        @Override
        public boolean isReady() {
            return true;
        }
        
        @Override
        public void setReadListener(jakarta.servlet.ReadListener readListener) {
            throw new UnsupportedOperationException();
        }
        
        @Override
        public int read() {
            return cachedBodyInputStream.read();
        }
    }
}


package com.zmyc.application.vo.response;

import lombok.Data;

@Data
public class ApiResponse<T> {
    
    private int code;
    
    private String message;
    
    private T data;
    
    public ApiResponse() {}
    
    public ApiResponse(int code, String message) {
        this.code = code;
        this.message = message;
    }
    
    public ApiResponse(int code, String message, T data) {
        this.code = code;
        this.message = message;
        this.data = data;
    }
    
    public static <T> ApiResponse<T> success(T data) {
        return new ApiResponse<>(0, "操作成功", data);
    }

    public static <T> ApiResponse<T> error(int code, String message) {
        return new ApiResponse<>(code, message);
    }
    
    public static <T> ApiResponse<T> error(int code, String message, T data) {
        return new ApiResponse<>(code, message, data);
    }
    


}
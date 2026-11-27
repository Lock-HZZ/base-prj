package com.zmyc.application.controller;

import com.zmyc.application.vo.response.ApiResponse;
import com.zmyc.application.vo.response.SellQuotaResponse;
import com.zmyc.service.SellQuotaService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/sell")
@RequiredArgsConstructor
public class SellQuotaController {

    private final SellQuotaService sellQuotaService;

    @GetMapping("/quota")
    public ApiResponse<SellQuotaResponse> quota(@RequestParam String address) {
        return ApiResponse.success(sellQuotaService.query(address));
    }
}

package com.zmyc.application.vo.response;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Builder
public class SellQuotaResponse {

    private String address;

    private BigDecimal soldAmount;

    private Boolean whitelist;
}

package com.zmyc.listener.indexer.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.math.BigInteger;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SwappedModel {

    private String txHash;

    private Integer logIndex;

    private String user;

    private String tokenIn;

    private BigDecimal amountIn;

    private String tokenOut;

    private BigDecimal amountOut;

    private BigInteger blockNumber;

    /**
     * tokenIn 为指定卖出代币时为 true
     */
    private boolean sell;
}

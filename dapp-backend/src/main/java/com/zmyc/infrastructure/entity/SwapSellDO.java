package com.zmyc.infrastructure.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 合约卖出记录
 */
@TableName("swap_sell")
@Data
public class SwapSellDO {

    @TableId(type = IdType.AUTO)
    private Long id;

    /**
     * 交易哈希
     */
    private String txHash;

    /**
     * 同一交易内的日志索引
     */
    private Integer logIndex;

    /**
     * 卖出用户
     */
    private String userAddress;

    /**
     * 卖出代币
     */
    private String tokenIn;

    /**
     * 卖出数量（18 位精度）
     */
    private BigDecimal amountIn;

    /**
     * 得到的代币
     */
    private String tokenOut;

    /**
     * 得到数量（18 位精度）
     */
    private BigDecimal amountOut;

    /**
     * 区块高度
     */
    private Long blockNumber;

    /**
     * 入库时间
     */
    private LocalDateTime createdAt;
}

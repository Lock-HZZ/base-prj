package com.zmyc.infrastructure.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 白名单
 */
@TableName("whitelist")
@Data
public class WhitelistDO {

    @TableId(type = IdType.AUTO)
    private Long id;

    /**
     * 钱包地址
     */
    private String address;

    /**
     * 创建时间
     */
    private LocalDateTime createdAt;
}

package com.zmyc.config;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * 启动时确保卖出记录表存在
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SwapSellTableInitializer {

    private static final String CREATE_TABLE_SQL = """
            CREATE TABLE IF NOT EXISTS swap_sell (
                id BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键',
                tx_hash VARCHAR(66) NOT NULL COMMENT '交易哈希',
                log_index INT NOT NULL COMMENT '日志索引',
                user_address VARCHAR(42) NOT NULL COMMENT '卖出用户',
                token_in VARCHAR(42) NOT NULL COMMENT '卖出代币',
                amount_in DECIMAL(36,18) NOT NULL COMMENT '卖出数量',
                token_out VARCHAR(42) NOT NULL COMMENT '得到代币',
                amount_out DECIMAL(36,18) NOT NULL COMMENT '得到数量',
                block_number BIGINT NOT NULL COMMENT '区块高度',
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '入库时间',
                PRIMARY KEY (id),
                UNIQUE KEY uk_tx_log (tx_hash, log_index),
                KEY idx_user_address (user_address)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='合约卖出记录'
            """;

    private static final String CREATE_WHITELIST_SQL = """
            CREATE TABLE IF NOT EXISTS whitelist (
                id BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键',
                address VARCHAR(42) NOT NULL COMMENT '钱包地址',
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
                PRIMARY KEY (id),
                UNIQUE KEY uk_address (address)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='白名单'
            """;

    private final DataSource dataSource;

    @PostConstruct
    public void init() {
        try (Connection connection = dataSource.getConnection();
             Statement statement = connection.createStatement()) {
            statement.execute(CREATE_TABLE_SQL);
            statement.execute(CREATE_WHITELIST_SQL);
            log.info("swap_sell、whitelist 表已就绪");
        } catch (SQLException ex) {
            throw new IllegalStateException("创建 swap_sell 或 whitelist 表失败", ex);
        }
    }
}

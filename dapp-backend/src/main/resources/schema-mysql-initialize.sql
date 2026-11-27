CREATE TABLE IF NOT EXISTS bamboo_check_point (
    chain_id BIGINT NOT NULL COMMENT '链 ID',
    block_height BIGINT NOT NULL COMMENT '下次扫描起始区块',
    created_date DATETIME(6) NOT NULL COMMENT '创建时间',
    last_modified_date DATETIME(6) NOT NULL COMMENT '修改时间',
    PRIMARY KEY (chain_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='扫链检查点';

CREATE TABLE IF NOT EXISTS bamboo_event_log (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键',
    chain_id BIGINT NOT NULL COMMENT '链 ID',
    address VARCHAR(128) NOT NULL COMMENT '合约地址',
    topics TEXT NOT NULL COMMENT '事件 topics，逗号分隔',
    data MEDIUMTEXT NULL COMMENT '事件 data',
    block_number BIGINT NOT NULL COMMENT '区块高度',
    transaction_hash VARCHAR(80) NOT NULL COMMENT '交易哈希',
    transaction_index BIGINT NOT NULL COMMENT '交易在区块中的序号',
    block_hash VARCHAR(80) NOT NULL COMMENT '区块哈希',
    log_index BIGINT NOT NULL COMMENT '日志索引',
    removed TINYINT(1) NOT NULL COMMENT '是否因分叉移除',
    created_date DATETIME(6) NOT NULL COMMENT '创建时间',
    last_modified_date DATETIME(6) NOT NULL COMMENT '修改时间',
    processed TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否已处理',
    PRIMARY KEY (id),
    UNIQUE KEY uk_event (chain_id, address, transaction_hash, log_index),
    KEY idx_processed_created (processed, created_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='扫链事件日志';

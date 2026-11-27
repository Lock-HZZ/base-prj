package com.zmyc.infrastructure.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.zmyc.infrastructure.entity.SwapSellDO;
import com.zmyc.infrastructure.mapper.SwapSellMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 卖出记录
 */
@Slf4j
@Repository
@RequiredArgsConstructor
public class SwapSellRepository {

    private final SwapSellMapper swapSellMapper;

    public void saveIfAbsent(SwapSellDO record) {
        LambdaQueryWrapper<SwapSellDO> query = new LambdaQueryWrapper<>();
        query.eq(SwapSellDO::getTxHash, record.getTxHash())
                .eq(SwapSellDO::getLogIndex, record.getLogIndex());
        Long count = swapSellMapper.selectCount(query);
        if (count != null && count > 0) {
            log.info("卖出记录已存在, txHash={}, logIndex={}", record.getTxHash(), record.getLogIndex());
            return;
        }
        try {
            swapSellMapper.insert(record);
        } catch (DuplicateKeyException ex) {
            log.info("卖出记录已存在, txHash={}, logIndex={}", record.getTxHash(), record.getLogIndex());
        }
    }

    public BigDecimal sumAmountIn(String userAddress, LocalDateTime start, LocalDateTime end) {
        QueryWrapper<SwapSellDO> wrapper = new QueryWrapper<>();
        wrapper.select("IFNULL(SUM(amount_in), 0) AS total")
                .eq("user_address", userAddress)
                .ge("created_at", start)
                .lt("created_at", end);
        List<Map<String, Object>> rows = swapSellMapper.selectMaps(wrapper);
        if (rows == null || rows.isEmpty() || rows.get(0) == null || rows.get(0).get("total") == null) {
            return BigDecimal.ZERO;
        }
        Object total = rows.get(0).get("total");
        if (total instanceof BigDecimal decimal) {
            return decimal;
        }
        return new BigDecimal(total.toString());
    }
}

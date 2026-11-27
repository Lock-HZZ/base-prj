package com.zmyc.service;

import com.zmyc.application.vo.response.SellQuotaResponse;
import com.zmyc.infrastructure.repository.SwapSellRepository;
import com.zmyc.infrastructure.repository.WhitelistRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.regex.Pattern;

/**
 * 查询地址当日卖出额度
 */
@Service
@RequiredArgsConstructor
public class SellQuotaService {

    private static final BigDecimal DAILY_LIMIT = new BigDecimal("100");
    private static final Pattern ADDRESS_PATTERN = Pattern.compile("^0x[a-fA-F0-9]{40}$");
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");

    private final SwapSellRepository swapSellRepository;
    private final WhitelistRepository whitelistRepository;

    public SellQuotaResponse query(String address) {
        if (address == null || !ADDRESS_PATTERN.matcher(address).matches()) {
            throw new IllegalArgumentException("地址格式错误");
        }
        String normalized = address.toLowerCase();

        LocalDate today = LocalDate.now(ZONE);
        LocalDateTime start = today.atStartOfDay();
        LocalDateTime end = today.plusDays(1).atStartOfDay();
        BigDecimal soldAmount = swapSellRepository.sumAmountIn(normalized, start, end);

        return SellQuotaResponse.builder()
                .address(normalized)
                .soldAmount(soldAmount)
                .whitelist(whitelistRepository.exists(normalized))
                .build();
    }
}

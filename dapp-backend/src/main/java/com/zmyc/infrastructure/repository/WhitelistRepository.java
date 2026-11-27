package com.zmyc.infrastructure.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.zmyc.infrastructure.entity.WhitelistDO;
import com.zmyc.infrastructure.mapper.WhitelistMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

/**
 * 白名单
 */
@Repository
@RequiredArgsConstructor
public class WhitelistRepository {

    private final WhitelistMapper whitelistMapper;

    public boolean exists(String address) {
        LambdaQueryWrapper<WhitelistDO> query = new LambdaQueryWrapper<>();
        query.eq(WhitelistDO::getAddress, address);
        Long count = whitelistMapper.selectCount(query);
        return count != null && count > 0;
    }
}

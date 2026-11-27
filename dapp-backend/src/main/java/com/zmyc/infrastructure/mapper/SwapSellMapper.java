package com.zmyc.infrastructure.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.zmyc.infrastructure.entity.SwapSellDO;
import org.apache.ibatis.annotations.Mapper;

/**
 * 卖出记录 Mapper
 */
@Mapper
public interface SwapSellMapper extends BaseMapper<SwapSellDO> {
}

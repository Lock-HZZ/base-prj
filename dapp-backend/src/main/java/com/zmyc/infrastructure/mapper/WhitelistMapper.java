package com.zmyc.infrastructure.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.zmyc.infrastructure.entity.WhitelistDO;
import org.apache.ibatis.annotations.Mapper;

/**
 * 白名单 Mapper
 */
@Mapper
public interface WhitelistMapper extends BaseMapper<WhitelistDO> {
}

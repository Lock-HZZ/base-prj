package com.zmyc.infrastructure.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.zmyc.infrastructure.entity.AnnouncementDO;
import com.zmyc.infrastructure.mapper.AnnouncementMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * 公告Repository
 */
@Repository
public class AnnouncementRepository {
    
    @Autowired
    private AnnouncementMapper announcementMapper;
    
    /**
     * 根据ID查询公告
     */
    public Optional<AnnouncementDO> findById(Integer id) {
        AnnouncementDO announcement = announcementMapper.selectById(id);
        return Optional.ofNullable(announcement);
    }

    public AnnouncementDO findAvtive() {
        LambdaQueryWrapper<AnnouncementDO> queryWrapper = new LambdaQueryWrapper<>();
        queryWrapper.eq(AnnouncementDO::getStatus, 1);
        queryWrapper.orderByDesc(AnnouncementDO::getSort);
        queryWrapper.last("LIMIT 1");
        return announcementMapper.selectOne(queryWrapper);
    }
}


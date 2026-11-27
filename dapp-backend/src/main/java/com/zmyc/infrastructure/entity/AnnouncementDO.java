package com.zmyc.infrastructure.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 公告表实体类
 */
@TableName("announcement")
@Data
public class AnnouncementDO {
    
    /**
     * 主键ID
     */
    @TableId(type = IdType.AUTO)
    private Integer id;
    
    /**
     * 标题-中文
     */
    private String titleZh;
    
    /**
     * 标题-英文
     */
    private String titleEn;
    
    /**
     * 标题-韩文
     */
    private String titleKo;
    
    /**
     * 标题-日文
     */
    private String titleJa;
    
    /**
     * 标题-越南文
     */
    private String titleVi;
    
    /**
     * 公告类型 0.弹框公告
     */
    private Integer type;
    
    /**
     * 内容-中文
     */
    private String contentZh;
    
    /**
     * 内容-英文
     */
    private String contentEn;
    
    /**
     * 内容-日文
     */
    private String contentJa;
    
    /**
     * 内容-越南文
     */
    private String contentVi;
    
    /**
     * 内容-韩文
     */
    private String contentKo;
    
    /**
     * 创建时间
     */
    private LocalDateTime createTime;
    
    /**
     * 修改时间
     */
    private LocalDateTime updateTime;
    
    /**
     * 排序值(升序)
     */
    private Integer sort;
    
    /**
     * 创建人ID
     */
    private Long createdBy;

    private Integer status;
}


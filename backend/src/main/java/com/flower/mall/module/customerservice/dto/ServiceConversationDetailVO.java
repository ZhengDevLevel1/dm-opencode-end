package com.flower.mall.module.customerservice.dto;

import lombok.Data;

import java.util.List;

@Data
public class ServiceConversationDetailVO {

    private ServiceConversationVO conversation;
    private List<ServiceMessageVO> messages;
}

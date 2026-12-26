package com.flower.mall.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.tags.Tag;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class OpenApiConfig {

    private static final String SECURITY_SCHEME = "BearerAuth";
    private static final List<String> TAG_ORDER = List.of(
            "公开-商品浏览",
            "公开-商品配置",
            "公开-门店信息",
            "公开-智能推荐",
            "公开-数据字典",
            "公开-页面外观",
            "公开-首页公告",
            "公开-商品评价",
            "公开-AI 花艺师",
            "通用-认证与账号",
            "通用-主题偏好",
            "通用-文件上传",
            "通用-地图标注",
            "顾客-地址簿",
            "顾客-购物车",
            "顾客-商品收藏",
            "顾客-优惠券",
            "顾客-我的订单",
            "顾客-订单支付",
            "顾客-我的评价",
            "顾客-客服咨询",
            "顾客-意见反馈",
            "顾客-在线行为",
            "店员-我的菜单",
            "店员-订单履约",
            "店员-商品管理",
            "店员-库存管理",
            "店员-优惠券发放",
            "店员-商品配置",
            "店员-标签管理",
            "店员-指标配置",
            "店员-客户洞察",
            "店员-客服接待",
            "店员-AI 履约助手",
            "管理员-商品管理",
            "管理员-商品配置",
            "管理员-门店管理",
            "管理员-标签管理",
            "管理员-优惠券管理",
            "管理员-节日配置",
            "管理员-用户管理",
            "管理员-评价管理",
            "管理员-反馈处理",
            "管理员-公告管理",
            "管理员-外观设置",
            "管理员-订单设置",
            "管理员-店员菜单",
            "管理员-角色模板",
            "管理员-指标配置",
            "管理员-推荐管理",
            "管理员-AI 运营",
            "管理员-商家 AI 助手",
            "管理员-经营分析",
            "管理员-操作日志",
            "管理员-数据维护");

    @Bean
    public OpenAPI flowerShopOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("花店管理系统 API")
                        .description("基于内容匹配与多因素加权的花店智能推荐系统后端接口")
                        .version("1.0.0")
                        .contact(new Contact().name("毕业设计项目组")))
                .addSecurityItem(new SecurityRequirement().addList(SECURITY_SCHEME))
                .tags(TAG_ORDER.stream().map(name -> new Tag().name(name)).toList())
                .components(new Components().addSecuritySchemes(SECURITY_SCHEME,
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("登录后获取的 JWT 令牌，格式：Bearer {token}")));
    }
}

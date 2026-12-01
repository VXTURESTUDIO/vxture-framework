# PF03 接入前提复核与阻断

> 后续核查修正：本文保留首次环境观测，不代表PF03离线工作必须停工。缺真实授权只阻断真实正向验收；源码契约、模拟依赖和隔离工程可继续。2026-12-01已完成25文件/82回归/7探针，发现4项抽取缺口，详见[PF03源码核查](60-pf03-source-audit.md)。GitHub保护与独立review是合并/发布门禁，不是离线核查门禁。

日期：2026-12-01。用户授权PF02–PF09持续执行直到实际阻断；PF02完整工程验收已通过，故本轮继续执行PF03开工前核查。未因重复确认停工。

## 本轮实际检查

| 前提 | 观测结果 | 含义 |
| --- | --- | --- |
| DS私有读取 | 新secret配置后，干净CI成功安装DS17 | 已解除，不再作为后续停工原因 |
| 客户本地配置 | 缺OIDC_RP_ENABLED、OIDC_CLIENT_SECRET、OIDC_REDIRECT_URI、PLATFORM_API_URL | 当前产品独立平台注册与真实授权会话不可推断 |
| 员工本地配置 | 缺KARDA_OPS_ENABLED、KARDA_OPS_CLIENT_ID、KARDA_OPS_CLIENT_SECRET、KARDA_OPS_PRODUCT_ID、PLATFORM_API_URL | 不能借客户授权构建员工平面 |
| 本地/api/access | HTTP200，status=open，reason=dev-no-oidc | 仅开发放行，不是真实准入 |
| 本地/auth/session、/auth/login | 本轮15秒请求超时 | 未获得已认证会话或有效登录重定向，不声明正向联调成功 |
| 当前接口台账 | schemaStatus=partial-source-inventory，readiness=blocked-for-extraction | 客户wire/生产部署版本及完整错误/限流契约待核定；不能先搬认证代码后假称契约已确认 |
| 发布Environment | protection_rules数量0、can_admins_bypass=true | 不是有效人工审批门禁 |
| main保护 | API403，套餐不支持当前私有保护 | 不改公开、不绕过 |
| 基础PR人工review | PR #1 reviews=0，PR #2 reviews=0 | 不自审、不合并未审基础 |

配置检查只输出缺少的键名，不输出值；不会要求在聊天提供密钥。用户配置DS包secret只解决构建依赖读取，不自动创建产品OIDC注册、工作空间授权或平台接口发布记录。

## 批次处置

PF03认证/准入抽取目前被真实产品注册与授权环境、仍未完成的平台wire及发布版本核验阻断。PF04员工接入、PF06/07平台读写及PF08真实双平面验证依赖相应授权与契约；PF09另受私有保护、独立人审与未发布实现验收阻断。本轮不把fixture当真实产品，不复制Karda未解决的握手/撤销边界，不从浏览器DTO推导授权，不变更台账readiness为verified。

解除条件：提供或配置一个专用的已注册/启用测试产品环境和授权会话，确认对应平台部署版本与完整接口schema；后续仅使用本产品已授予能力。敏感值只进受控运行环境。发布前另须有效分支/Environment保护及独立人工评审。到时先重验这些条件，继续PF03，不重新改造已通过的PF02。

当前交付边界：双包基础和PF02展示门禁已实现并通过工程验证；认证抽取、工作人员真实接入、G1–G9外壳、平台资源读写、vxtpl迁移和正式发布尚未交付。不能将“PF02完成”报告为“PF02–PF09完成”。

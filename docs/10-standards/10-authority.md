# 权威来源与文档约定

权威为平台仓D:/MyWebSite/vxture/vxture-platform：

- docs/30-design/product_260_product-framework.md：DS、框架与产品的职责和独立授权。
- product_200_integration、product_210_tool-protocol：现有平台接入、令牌与能力调用契约。
- product_240_repo-template：产品治理、刚性机制与留白区；公共机制改为依赖分发的修订须登记。
- product_250_management-plane-contract 主要适用 L1；product_251 是归档指针，不把它们机械用作所有产品工作人员票据规范。
- 工作人员当前接口以现行飞书《产品接入通则》和运营 API 参考为准；定向阅读范围见21-interface-ledger.json。Karda 是实现参考，源码不是接口权威或上线证明。
- docs/10-standards/060-design-system.md、061-design-system-consumer-acceptance.md：DS消费与实际验收。
- 070-docs-taxonomy、140-repo-governance-standard：文档和仓库治理。

已批准本仓保持私有；不沿用公开产品仓的可见性要求，也不为GitHub套餐限制改成公开仓。

docs顶层使用00/10/20至90十进制目录；按平台070规则Markdown必须编号，域文件允许百位编号，非Markdown产物遵循各自惯例。索引00-index.md。已批准的30-design/framework-system-plan专项记录保留fwNN稳定链接及独立HTML入口，不全局放开其他无编号Markdown。脚本check-repository.mjs检查上述规则。根README/AGENTS/CLAUDE及包README保留惯例命名，源代码和配置ASCII，中文说明写在docs。

本仓只记录实现和已核实接口，不另造平台API。框架包名按实际GitHub owner使用@vxturestudio，DS继续为@vxture；跨组织读权限是显式接入条件。

## MODIFIED Requirements

### Requirement: 顶部全局分组导航

应用 SHALL 在 workbench 顶部使用一行全局导航呈现导航、编辑器、数据、文本、编码、时间、生成、研讨室八个一级分组，设置由独立按钮进入。

#### Scenario: 顶部一级入口可识别
- **WHEN** 用户启动应用并查看 workbench 顶部
- **THEN** 每个一级分组显示文字名称和当前分组的程序化 active state

#### Scenario: 顶部空间不足
- **WHEN** 应用窗口的宽度不足以同时容纳所有一级分组文字
- **THEN** 导航保留可访问名称并允许横向查看，且不会挤压主工具内容到不可用宽度

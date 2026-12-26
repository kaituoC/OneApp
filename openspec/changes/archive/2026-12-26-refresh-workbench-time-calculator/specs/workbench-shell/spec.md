# Spec Delta

## MODIFIED Requirements

### Requirement: Context shell surface

Workbench shell SHALL 围绕当前工具提供一致的 context 和 status surface。context bar 承载当前分组的工具导航（工具与子工具 chips），多任务分类以带图标的选中入口作为可见标题，保留语义标题，单任务分类显示独立标题，快捷键在同一行展示，chip tooltip 补充入口说明；顶栏提供独立主题按钮，字号在设置页调整。

#### Scenario: 当前工具上下文可见
- **WHEN** 任意一级工具处于激活状态
- **THEN** 页面标题标示当前任务，多任务分类的工具导航条以选中 chip 标示具体任务，当前编辑文件等 context detail 由 status area 展示

#### Scenario: Context bar 不重复设置项
- **WHEN** 用户查看 context bar
- **THEN** context bar 不显示主题或字号 chip，主题与字号仍可在设置页查看和即时调整

#### Scenario: Context bar 在窄宽度下保持可读
- **WHEN** 导航 chips 与可用宽度冲突
- **THEN** context bar 导航条允许横向滚动，工具说明与快捷键信息保留在 chip tooltip 中，避免与内容重叠

#### Scenario: Status bar 覆盖全部工具
- **WHEN** Agent Workshop 或任意其他一级工具处于激活状态
- **THEN** status area 显示该工具的人类可读 label，并且不会显示空值或 undefined

#### Scenario: 时间工具摘要包含 Cron 和多时区能力
- **WHEN** 用户查看时间工具导航说明或上下文摘要
- **THEN** 系统可体现时间工具除日期与时间戳转换外，还包含时间加减、时间差、Cron 表达式解释和多时区对照能力

### Requirement: 导航文字与图标协作

应用 SHALL 使用单一 icon library 提升导航和紧凑 command control 的可扫描性。

#### Scenario: 导航与任务标题清晰可辨
- **WHEN** 用户查看主导航
- **THEN** 一级导航入口显示文字 label，当前任务的可见标题提供对应工具 icon；搜索、主题与设置使用可访问的图标按钮

#### Scenario: 紧凑控件仍可理解
- **WHEN** 某个命令主要通过图标表示
- **THEN** 该控件包含 accessible label、title 或相邻文字来说明操作

## MODIFIED Requirements

### Requirement: 分组 workbench navigation

应用 SHALL 通过顶部全局 navigation 呈现八个一级任务分组，并提供独立设置入口，并在 context-bar 横向导航条中呈现当前分组的具体任务入口，而不是使用宽大的分组左侧一级 navigation 或拥挤的横向文字 tab bar。

#### Scenario: 导航分组可见
- **WHEN** 应用启动
- **THEN** 顶部全局导航显示导航、编辑器、数据、文本、编码、时间、生成、研讨室；设置通过独立按钮进入

#### Scenario: Agent Workshop 是 AI 入口
- **WHEN** 用户查看研讨室入口
- **THEN** Agent Workshop 通过研讨室一级入口直接进入

#### Scenario: 生成器是生成工具入口
- **WHEN** 用户查看生成工具分组
- **THEN** Generator 作为生成工具分组下的入口显示，并在说明中体现 UUID、密码、Lorem 和二维码能力

#### Scenario: 选择导航入口
- **WHEN** 用户选择任意顶部一级分组或 context-bar 导航条中的工具、子工具入口
- **THEN** 主内容区切换到对应工具，并保留该工具现有 state model

#### Scenario: 单工具分组直达内容
- **WHEN** 用户切换到导航、编辑器、研讨室或设置等单工具分组
- **THEN** 不渲染任何侧栏或空白导航列，工具内容使用完整横向空间

#### Scenario: 子工具在 context-bar 导航条呈现
- **WHEN** 当前工具包含子工具（数据工具、编码、生成器、时间）
- **THEN** context-bar 导航条直接呈现子工具入口，不重复父工具；文本处理操作通过页内模式选择器访问，选择子工具同时激活对应工具并切换到该子工具，页面主体不再出现重复的第三层导航控件

### Requirement: 键盘导航兼容性

应用 SHALL 保留原有数字直达，并提供涵盖导航的循环切换能力，并只展示操作系统能够可靠交付给应用的组合键。

#### Scenario: 数字快捷键覆盖全部工具
- **WHEN** 用户按下 Windows/Linux 的 Ctrl+1 到 Ctrl+9 或 Ctrl+0，或在 macOS 上按下 Cmd+1 到 Cmd+9 或 Cmd+0
- **THEN** 应用通过对应数字快捷键切换到 Editor、Data Tools、Diff、Text Processing、Time、Regex、Encode、Agent Workshop、Settings 和 Generator

#### Scenario: 循环切换覆盖全部工具
- **WHEN** 用户在任意支持的平台按下 Ctrl+Tab 或 Ctrl+Shift+Tab
- **THEN** 应用在全部 11 个一级工具之间正向或反向循环，并且不会跳过 Text Processing、Generator 或 AI 入口

#### Scenario: macOS 保留系统应用切换快捷键
- **WHEN** 用户在 macOS 按下 Cmd+Tab 或 Cmd+Shift+Tab
- **THEN** OneApp 不将该组合键声明或显示为内部工具循环快捷键

#### Scenario: 快捷键帮助与实际绑定一致
- **WHEN** Settings 或 context surface 展示工具导航快捷键
- **THEN** 文案来自与键盘处理逻辑相同的快捷键定义，并按当前平台显示正确修饰键

#### Scenario: 门户启动和直达
- **WHEN** 用户按 Cmd/Ctrl+Shift+L 或选择导航作为启动页后重启
- **THEN** 显示网址导航，未设置时沿用编辑器启动

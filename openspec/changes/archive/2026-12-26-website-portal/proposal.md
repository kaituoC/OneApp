## Why

同一站点常有多个项目、环境或工作区，用户每次都要从主页逐层查找常用页面。网址导航让用户直接打开主页或指定子页面，自己维护二级菜单，并在重启后继续使用。

## What Changes

- 增加可选作启动页的导航入口，提供分类、常用直达、站内搜索和主站与二级菜单的增删改。
- 使用本机存储和可预览的 JSON 导入、导出，示例只包含搜索、视频、新闻、社区、开发和设计协作类公开站点。保持原有工具快捷键与草稿。

## Capabilities

### New Capabilities
- `website-portal`：管理、搜索和打开个人网址及其二级链接，备份和恢复本机数据。

### Modified Capabilities
- `contextual-tool-navigation`：顶栏增加导航入口。
- `workbench-shell`：门户接入全局导航、键盘与启动偏好。

## Impact

调整工作台、导航元数据、受限 IPC 与 electron-store 存储。没有远端同步、网页嵌入、外部图标请求或新依赖。

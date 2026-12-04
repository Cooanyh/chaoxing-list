# 学习通作业 / 考试 / 任务列表（优化版）

![版本](https://img.shields.io/badge/版本-2.6.0-blue?style=flat-square) ![许可证](https://img.shields.io/badge/协议-AGPL--3.0-green?style=flat-square) [![修改者](https://img.shields.io/badge/修改者-Coren-orange?style=flat-square)](https://github.com/Cooanyh) ![原作者](https://img.shields.io/badge/原作者-甜檸Cirtron-ff69b4?style=flat-square)

> 面向超星学习通网页版的用户脚本，提供 Linear 精密桌面工作台体验，集中汇总待办、作业、考试、课程任务与课程进度，支持全页深浅色模式、直达跳转与低风控同步。

本项目基于 [lcandy2/chaoxing-assignment](https://github.com/lcandy2/user.js/tree/main/websites/chaoxing.com/chaoxing-assignment) 优化重构。

## 核心功能

- **Linear 精密桌面工作台**：54px 顶栏搭配 4 项 KPI 概览卡、主工作区与「24h 紧急焦点 / 课程进度」双栏布局，视觉清爽、信息密度均衡。
- **全页面深浅色模式**：支持浅色、深色与跟随系统，自动同步适配学习通外层主框架（`i.chaoxing.com` / `i.mooc.chaoxing.com` 顶栏与侧边栏），切换时提供以主题按钮为圆心的实时内容圆形扩散动画。
- **`Ctrl+K` 全局搜索与分类筛选**：支持跨待办、作业、考试、课程任务与课程进度的分组检索；课程任务提供固定类别列与动态二级分类胶囊标签，默认聚焦未完成任务（可在设置中调整）。
- **免拦截直达与考试整卷预览**：支持作业直接解析并打开做题/查看页；支持讨论、分组、问卷等活动免浏览器二次弹窗拦截直达；进入考试作答页自动触发「整卷预览」。
- **低风控同步与缓存体系**：短时缓存（5 分钟）与定时同步默认开启，支持「轻量刷新」快速同步作业与考试，课程活动采用两阶段并发限速抓取并内置 429/验证码自适应退避与熔断保护。
- **课程管理与配置备份**：支持课程忽略弹窗 `Shift` 区间连选、0 任务点课程一次提醒一键隐藏、JSON 配置导出/导入。
- **聚光灯新手引导与帮助中心**：首次进入自动以模拟数据展示 6 步高亮新手引导，设置页内提供「帮助与指南」（支持重看引导与高频 Q&A）。

## 安装

1. 安装用户脚本管理器，例如 [ScriptCat](https://scriptcat.org/) 或 [Tampermonkey](https://www.tampermonkey.net/)。
2. 在浏览器中打开[当前正式版脚本](https://raw.githubusercontent.com/Cooanyh/chaoxing-list/main/chaoxing-list.user.js)，按管理器提示完成安装。
3. 登录[学习通网页版](https://i.chaoxing.com/)并刷新页面（首次安装后请允许脚本读取所需学习通接口权限）。

## 使用与提示

脚本会在学习通页面左侧菜单自动添加并打开「学习仪表盘」。

- **快捷检索**：按下 `Ctrl+K`（macOS 为 `Cmd+K`）快速唤起全局搜索面板。
- **直达异常回退**：若直达解析失败，会自动回退打开课程对应列表页；若讨论/问卷提示新标签页被拦截，请点击地址栏右侧允许当前站点弹窗。
- **读取异常与重试**：课程任务出现「读取不完整」横幅时，点击「重试读取」即可手动补抓；课程列表读取失败时会保留已有缓存结果，不会误覆盖为空列表。

## 界面预览（模拟数据演示）

| 浅色工作台 | 深色工作台（课程任务分类） |
| :---: | :---: |
| ![浅色工作台](docs/images/dashboard-light.png) | ![深色工作台](docs/images/dashboard-dark.png) |

| 双栏设置中心 |
| :---: |
| ![双栏设置中心](docs/images/settings-panel.png) |

## 更新记录与历史归档

- 当前正式版本为 **v2.6.0**，完整版本变更记录见 [CHANGELOG.md](CHANGELOG.md)。
- 如需回退旧版本（如 `v2.5.1`、`v2.3.0`），可在 [archive/](archive/README.md) 目录获取对应完整快照。

## 问题反馈

请通过 [GitHub Issues](https://github.com/Cooanyh/chaoxing-list/issues) 提交问题，并注明脚本版本、浏览器与管理器类型及控制台报错或提示内容。提交截图或响应数据前，请移除账号、Cookie、密码以及课程链接中的 `enc` 等敏感信息。

## 许可证与致谢

本脚本采用 [AGPL-3.0](LICENSE) 开源协议。

* **原作者**：[甜檸Cirtron (lcandy2)](https://github.com/lcandy2)
* **原项目地址**：[chaoxing-assignment](https://github.com/lcandy2/user.js/tree/main/websites/chaoxing.com/chaoxing-assignment)
* **原作者脚本地址**：[脚本猫地址](https://scriptcat.org/zh-CN/script-show-page/1845)
* **修改者**：Coren

如果你觉得本脚本有用，请优先支持原作者的项目。

<p align="center">
  <img src="./public/icon/icon.svg" alt="CordonTab logo" width="112" />
</p>

<h1 align="center">CordonTab</h1>

<p align="center">
  <a href="./README.md">English</a> | <strong>简体中文</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/cordontab/fmmncgfdiocoddfgoemhemmhmildiign"><strong>从 Chrome 应用商店安装</strong></a>
</p>

CordonTab 是一个 Chrome 扩展，帮助你了解并控制自己在浏览器中度过的时光，类似于 iOS 上的"屏幕使用时间"。它会统计你在每个网站上花费的时长和打开次数，并可以通过组织成"模式"的规则进行干预。所有数据都保存在你的设备上。

## 界面展示

<p align="center">
  <img src="https://github.com/user-attachments/assets/1326b846-55a6-4114-ad7c-ad4da6040804" alt="弹窗快捷操作" width="320" /><br />
  <sub>弹窗 —— 当前站点的快捷操作</sub>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/8960b6e4-3204-47ec-976a-a5e6b2ae970a" alt="拦截页面" width="360" /><br />
  <sub>拦截页 —— 拦截规则触发时展示的页面</sub>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/aa75e90d-9e06-44a4-8b86-0c0ea2738fd7" alt="统计仪表盘" width="840" /><br />
  <sub>统计页 —— 小时分布图与域名排行</sub>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/538cc185-e3c9-42e1-bfc6-41f4bec589cc" alt="模式列表" width="840" /><br />
  <sub>模式 —— 可切换的规则分组</sub>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/3896357d-edbd-42ff-ac7b-fec2c1e094f3" alt="模式详情与拦截规则" width="840" /><br />
  <sub>模式详情 —— 拦截与放行规则</sub>
</p>

## 功能特性

- **本地时长统计。** CordonTab 记录你访问的每个域名的每日使用时长和打开次数，并将所有数据保存在本地的 IndexedDB 中，不会有任何数据被上传。
- **精准的计时。** 跟踪器会跟随每个窗口（也可以设置为仅跟随聚焦窗口）的活动标签页，在机器空闲或锁定时暂停计时，桥接短暂的中断，并且在 Service Worker 重启后不会丢失数据。
- **实际时长总量。** 在每个域名各自累计的基础上，另有一套按天和按小时的总量指标，用于统计"任意标签页处于活跃状态"的实际经过时间，因此多窗口并行绝不会让你的每日总量超过 24 小时。
- **基于规则的干预。** 规则可以按域名、通配符或正则表达式匹配站点，并可以限定在特定的星期和时间段内生效，或者设定每日时长预算。每条规则执行以下动作之一：模糊蒙层、硬性拦截页、重定向、倒计时延迟门、警告条，或者用于豁免其他规则的放行例外。
- **模式。** 规则按模式分组，内置"工作 / 娱乐 / 专注 / 禅"四个预置模式，您也可以创建自己的模式。禅模式展示了白名单机制：一条全站规则默认拦截所有网站，放行规则则用于创建例外。同一时间只有一个模式生效，因此切换使用场景只需要一次点击。
- **弹窗快捷操作。** 您可以拦截当前站点、将其加入始终放行列表，或者授予一个带实时倒计时的临时放行，全程无需打开设置页面。
- **信息完整的拦截蒙层。** 当规则生效时，蒙层会显示当前模式、拦截原因以及您今日预算的已用量，并提供"关闭标签页"或"再允许几分钟"的选项。
- **统计图表。** 仪表盘提供今日的小时分布图、最近 7 天、30 天或 90 天的每日总量图，以及带有时长和打开次数对比横条的域名排名。
- **调试面板。** 可选的调试视图会展示每个窗口的实时跟踪状态和详细的事件日志，让计时行为完全透明、可验证。

## 本地化

CordonTab 目前提供 English 和 简体中文。非常欢迎支持更多语言——如果你希望看到自己使用的语言，请在 [issue](https://github.com/chaneyzorn/CordonTab/issues) 中告诉我。

## 隐私

CordonTab 完全在本地运行（local-only）：所有浏览数据都保存在浏览器的 IndexedDB 中，不存在任何分析或遥测，卸载扩展会删除其全部数据。完整政策请参阅 [PRIVACY.md](./PRIVACY.md)。

## 技术栈

- [WXT](https://wxt.dev/) — 浏览器扩展框架（Manifest V3）
- [Vue 3](https://vuejs.org/) — UI 框架
- [TypeScript](https://www.typescriptlang.org/) — 类型安全
- [Tailwind CSS](https://tailwindcss.com/) — 样式
- [Dexie.js](https://dexie.org/) — IndexedDB 封装

## 开发

```bash
# 安装依赖
pnpm install

# 启动带热重载的开发构建
pnpm dev
```

然后在 Chrome 中以未打包扩展的形式加载 `.output/chrome-mv3/` 目录（见下文）。

常用脚本：

```bash
pnpm compile        # 使用 vue-tsc 进行类型检查
pnpm lint           # 使用 oxlint 进行代码检查
pnpm format:check   # 使用 oxfmt 检查格式
pnpm test           # 运行匹配器冒烟测试
```

## 构建

```bash
pnpm build          # 生产构建，输出到 .output/chrome-mv3/
pnpm zip            # 将构建产物打包为用于上架提交的 zip
```

## 安装

您可以从 [Chrome 应用商店](https://chromewebstore.google.com/detail/cordontab/fmmncgfdiocoddfgoemhemmhmildiign) 安装 CordonTab。

如需手动加载开发构建：

1. 打开 `chrome://extensions/`。
2. 启用**开发者模式**。
3. 点击**加载已解压的扩展程序**，选择 `.output/chrome-mv3/` 目录。

首次安装时，CordonTab 会打开设置页面并显示一张欢迎卡片，向您说明预置的模式和规则，因此默认启用的预置规则不会让您感到意外。

## 许可证

CordonTab 基于 [GNU 通用公共许可证 v3.0](LICENSE) 开源。任何衍生作品——包括重新发布的扩展——都必须以相同的许可证保持开源。

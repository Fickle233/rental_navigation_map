# 租房地图导航

> 输入地址，一键查询周边租房信息，在地图上直观展示房源价格、距离、地铁站，并支持步行/公交导航规划。

基于 Next.js + 高德地图 JS SDK 构建。后端对接贝壳找房数据源（内置演示数据 / opencli 真实抓取），前端用高德 Geocoder 补全房源经纬度、Walking/Transfer 插件规划真实路网导航路线。

## 效果展示

### 1. 总览：地图 + 房源列表
输入「中关村地铁站」查询后，左侧展示房源卡片（价格/户型/距离/地铁），右侧地图打点标注，列表与地图双向联动。
![总览](docs/screenshots/01-overview.png)

### 2. 点击房源 → 信息窗
点击列表卡片或地图标记，地图飞到对应房源并弹出信息窗，展示价格、户型面积、到目标地址距离、最近地铁站。
![信息窗](docs/screenshots/02-infowindow.png)

### 3. 步行导航（沿真实路网）
信息窗点击「导航到这里」，高德 Walking 插件沿真实路网规划步行路线（蓝色虚线），距离与时长均为高德实测值。
![步行导航](docs/screenshots/03-walking-route.png)

### 4. 公交导航切换
右上角浮层可切换「步行 / 公交」，公交模式调用高德 Transfer 插件规划换乘方案，显示预估时长与换乘次数。
![公交导航](docs/screenshots/04-transit-route.png)

### 5. 切换地址 → 地图实时飞行
更换目标地址后重新查询，地图自动飞到新位置，房源列表与地图标记同步刷新。下图从「中关村」切换到「五道口地铁站」，地图飞至五道口周边（清华大学/北京语言大学），4 条新房源打点呈现。
![地址切换](docs/screenshots/05-address-switch.png)

## 功能特性

- **地址搜索**：输入地铁站/小区/地名，查询周边租房
- **地图打点**：房源以「编号 + 价格」标记呈现，目标地址用粉色中心点标识
- **双向联动**：点列表卡片 → 地图飞行 + 信息窗；点地图标记 → 列表高亮
- **信息窗**：价格、户型面积、直线距离、最近地铁站（线路 + 步行距离）
- **步行导航**：高德 Walking 沿真实路网画线，真实距离/时长
- **公交导航**：高德 Transfer 换乘方案，预估时长与换乘次数
- **筛选**：价格区间（≤3000 / 3000-6000 / 6000-10000 / 不限）、搜索半径（1/2/3/5km）
- **状态完备**：加载骨架屏、空结果、贝壳未登录、配额超限等错误态
- **数据源可切换**：内置 Mock 演示数据（开箱即用）/ opencli 驱动贝壳真实抓取

## 技术栈

| 层 | 技术 |
|---|---|
| 框架 | Next.js 14 (App Router) + TypeScript |
| 前端 | React 18 + 高德地图 JS SDK 2.0 |
| 地图能力 | AMap.Geocoder（地理编码）/ AMap.Walking（步行规划）/ AMap.Transfer（公交规划）|
| 数据源 | MockProvider（演示）/ ShellProvider（opencli + 贝壳）|
| 测试 | Playwright（截图 + 控制台错误捕获）|

## 快速开始

### 1. 环境要求

- Node.js ≥ 18
- 高德开放平台 Web JS API Key（[申请地址](https://lbs.amap.com/dev/key/app)）

### 2. 安装

```bash
git clone https://github.com/Fickle233/rental_navigation_map.git
cd rental_navigation_map
npm install
```

### 3. 配置环境变量

复制 `.env.local.example` 为 `.env.local`，填入你的高德 Key：

```bash
cp .env.local.example .env.local
```

```env
# 高德 Web JS API Key（控制台类型必须选 "Web端(JS API)"）
NEXT_PUBLIC_AMAP_JS_KEY=你的key

# JS API 安全密钥（创建 Key 时生成的 securityJsCode）
NEXT_PUBLIC_AMAP_SECURITY_CODE=你的安全密钥

# 数据源：mock（演示数据，默认）/ shell（opencli 贝壳真实抓取）
RENTAL_PROVIDER=mock
```

> **关于 Key 类型**：本项目所有高德调用（地图渲染、Geocoder、Walking、Transfer）都在**前端**完成，因此必须使用「Web端(JS API)」类型的 Key，而非「Web服务」类型。后端不调用高德。

### 4. 启动

```bash
npm run dev
```

打开 http://localhost:3000 ，默认查询「中关村地铁站」周边租房。

### 5. 生产构建

```bash
npm run build
npm start
```

## 项目结构

```
rental_navigation_map/
├── app/
│   ├── layout.tsx              # 根布局
│   ├── page.tsx                # 主页（状态管理 + 查询编排 + geocode 流程）
│   ├── globals.css             # 全局样式 + 设计 token
│   └── api/search/route.ts     # POST /api/search 搜索接口
├── components/
│   ├── MapView.tsx             # 高德地图（forwardRef 暴露 selectAndFly/clearRoute）
│   ├── FilterBar.tsx           # 筛选栏（地址/价格/半径/查询）
│   ├── RentalList.tsx          # 房源列表
│   ├── RentalCard.tsx          # 房源卡片
│   └── StateView.tsx           # 加载/空/错误状态视图
├── lib/
│   ├── types.ts                # 共享类型（前后端）
│   ├── amap-client.ts          # 高德 JS SDK 加载 + Geocoder 工具
│   ├── search-service.ts       # 搜索编排（Provider 选择 + 降级）
│   └── providers/
│       ├── rental-provider.ts  # 数据源接口 + 错误类型
│       ├── mock-provider.ts    # 演示数据（30 条北京房源）
│       └── shell-provider.ts   # opencli 贝壳适配
├── mockups/index.html          # UI 交互原型（Leaflet + 高德瓦片，设计阶段产物）
├── docs/screenshots/           # 效果图
├── scripts/screenshot.mjs      # Playwright 截图脚本
├── REQUIREMENTS.md             # 需求文档（Part 1）
├── UI_DESIGN.md                # 设计规范（Part 2）
└── .env.local.example          # 环境变量模板
```

## 数据源说明

项目通过 `RentalProvider` 接口抽象数据源，支持两种实现：

### Mock 数据（默认，开箱即用）

`RENTAL_PROVIDER=mock`，内置 30 条北京中关村周边合成房源，覆盖不同价格区间与区域。无需任何外部依赖。

### 贝壳真实数据（可选）

`RENTAL_PROVIDER=shell`，通过 [opencli](https://github.com/nicepkg/opencli) 驱动本地 Chrome 抓取贝壳找房租房列表。

**前置条件：**
1. 安装 opencli
2. Chrome 装好 Browser Bridge 扩展（`opencli doctor` 通过）
3. 在 Chrome 中登录 `ke.com` 并手动过一次验证码

**注意：** 贝壳反爬严格，验证码可能再次触发。触发时后端自动降级到 Mock 数据并在页面提示「贝壳需要登录验证，已降级为演示数据」。

## API 接口

### POST /api/search

搜索周边租房。

**请求体：**
```json
{
  "address": "中关村地铁站",
  "city": "北京",
  "priceMin": 3000,
  "priceMax": 6000,
  "radius": 2000,
  "limit": 30
}
```

**响应：**
```json
{
  "center": { "name": "中关村地铁站", "lnglat": { "lng": 0, "lat": 0 } },
  "rentals": [
    {
      "id": "r1",
      "title": "...",
      "community": "...",
      "area": "22㎡",
      "layout": "1室1厅",
      "price": 4800,
      "url": "https://m.ke.com/..."
    }
  ],
  "total": 3,
  "elapsedMs": 493,
  "source": "mock"
}
```

> `center.lnglat` 由前端 Geocoder 解析地址后填充（因 Key 为 JS API 类型，后端不调用高德 Web 服务）。房源经纬度、直线距离同样由前端 geocode 小区名后补全。

## 数据流

```
用户输入地址
    │
    ▼
POST /api/search ──► RentalProvider（Mock / Shell+贝壳）
    │                   返回原始房源（title/community/price/...）
    ▼
前端 AMap.Geocoder 解析地址 ──► 中心点经纬度
    │
    ▼
前端并行 Geocoder 解析每个小区 ──► 房源经纬度
    │
    ▼
haversine 算直线距离 ──► 半径过滤 + 距离排序
    │
    ▼
地图打点 + 列表渲染
    │
    ▼（点击房源「导航到这里」）
AMap.Walking / Transfer 沿真实路网规划路线
```

## 测试

项目使用 Playwright 进行截图测试与控制台错误捕获：

```bash
# 需先启动 dev server
npm run dev

# 另开终端运行截图测试
npx playwright install chromium   # 首次需下载浏览器
node scripts/screenshot.mjs
```

脚本会自动截取 5 个关键状态（总览 / 信息窗 / 步行导航 / 公交导航 / 地址切换）并捕获控制台错误。截图保存到 `docs/screenshots/`。

**测试结果：** 全部状态截图成功，控制台无错误。

## 部署

本项目为标准 Next.js 应用，可部署到 Vercel、Netlify 或任意支持 Node.js 的平台。

```bash
npm run build
npm start
```

> 部署到云端时，若使用 `shell` 数据源需确保服务器可运行 opencli + Chrome；建议云端使用 `mock` 或自建抓取服务。

## 设计文档

- [`REQUIREMENTS.md`](REQUIREMENTS.md) — 需求确认（目标/数据源/数据流/接口/验收标准）
- [`UI_DESIGN.md`](UI_DESIGN.md) — UI 设计规范（信息架构/组件清单/色板/状态设计）

## 许可

MIT

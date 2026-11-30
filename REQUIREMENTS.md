# 租房地图导航 — 需求确认文档（Part 1）

> 状态：已确认 · 版本 v1.0 · 日期 2026-12-01
> 范围：仅 Part 1 需求确认。后续 Part 2 页面UI设计、Part 3 前后端开发、Part 4 测试本文档为输入。

---

## 1. 项目概述

输入一个地址（如「中关村地铁站」），调用贝壳获取该城市租房列表，再用高德地图服务补全每套房源的**经纬度、到目标地址的距离、周边地铁站与步行距离**，最终在地图上打点标注并提供导航。

一句话目标：**「输入地址 → 看到周边租房的价格/距离/地铁 → 地图上点一下能导航过去」**。

## 2. 已确认的关键决策

| 决策项 | 选择 | 影响 |
|---|---|---|
| 数据源 | opencli + 本地 Chrome 驱动贝壳 | 真实数据，但必须有一台带登录态的 Chrome；不可直接上云 |
| 技术栈 | Next.js 全栈（TypeScript） | 前后端一体，API Routes 当后端，AMap JS 直接集成 |
| 部署目标 | 本地优先、预留上线能力 | 数据源抽象成 Provider 接口，本地用 OpenCli，云端可切 Mock/其他源 |
| 城市规模 | 单城 demo（北京），单次查询 ≤30 条 | 控制高德配额与性能 |

## 3. 用户故事

1. 作为租房者，我输入「中关村地铁站」，设好价格区间（如 3000–6000）和搜索半径（如 2km），点查询。
2. 系统在地图上以**中心点 + 多个房源标记**呈现，每个标记显示价格。
3. 点开房源标记，看到：标题、小区、面积、户型、月租、到目标地址的距离、最近地铁站及步行距离、贝壳详情链接。
4. 我选中一套房源，地图画出从目标地址到该房源的**步行/公交导航路线**。
5. 列表与地图联动：点列表项地图聚焦该标记，点标记列表高亮。

## 4. 功能需求

### 4.1 核心功能（MVP 必做）

| ID | 功能 | 说明 |
|---|---|---|
| F1 | 地址输入与解析 | 文本输入地址 + 城市（默认北京），后端调高德 `maps_geo` 得中心点经纬度 |
| F2 | 租房列表获取 | 后端调 `opencli ke zufang`，按 city/价格区间/limit 取房源 |
| F3 | 房源地理补全 | 对每个房源的小区名调高德 `maps_geo` 得经纬度；geocode 失败的房源剔除 |
| F4 | 距离过滤与排序 | 用高德 `maps_distance`（步行 type=3）算房源到中心点距离，按半径过滤、按距离升序 |
| F5 | 地铁站补全 | 对每个入选房源调高德 `maps_around_search`（keywords=地铁站，radius=1000m）取最近站；再 `maps_distance` 算步行距离 |
| F6 | 地图渲染 | 前端高德 JS SDK：中心点标记 + 房源标记 + 信息窗（价格/距离/地铁/链接） |
| F7 | 导航 | 选中房源后，前端高德 JS 绘制目标地址→房源的步行路线；可选公交方案 |
| F8 | 列表-地图联动 | 列表与标记双向高亮聚焦 |
| F9 | 错误兜底 | 贝壳验证码/登录失效、高德配额超限、geocode 失败 → 友好提示 |

### 4.2 不做（MVP 范围外）

- 用户登录注册、收藏历史
- 多城市切换、全国分页
- 二手房/小区/成交数据（贝壳其他适配器）
- 价格走势、性价比分析
- 后台管理与数据存储（仅做内存/LRU 缓存）
- 上线部署（仅本地运行；架构预留）

## 5. 数据源与外部依赖

### 5.1 贝壳（ke.com）— opencli 适配器

- 命令：`opencli ke zufang --city bj --district <pinyin> --min-price <n> --max-price <n> --limit <n>`
- 返回字段：`title, community, area, layout, price, url`
- **已知约束**：
  - 浏览器驱动型，需要本地 Chrome 已安装 OpenCLI Browser Bridge 扩展并保持连接（`opencli doctor` 通过）
  - 首次/触发风控时会要求验证码，需人工在 Chrome 中登录 ke.com 并过码
  - 无经纬度、无地铁站字段 → 必须由高德补全
  - `ke zufang` 不支持按经纬度/半径筛选，只支持 city/district/price → 「周边」逻辑由本项目用距离过滤实现
  - district 参数为拼音（如 `chaoyang`），需维护「中文区名→拼音」映射（从高德 regeocode 的 district 字段转换）
- **抓取策略**：单次拉取池 `limit=50`，经半径过滤+距离排序后，前端展示 top ≤30（保证周边相关性）

### 5.2 高德地图 MCP（服务端计算，已实测可用）

| 能力 | MCP 工具 | 用途 |
|---|---|---|
| 地理编码 | `maps_geo` | 地址/小区名 → 经纬度 |
| 周边搜 | `maps_around_search` | 房源周边地铁站 |
| 距离测量 | `maps_distance` | 房源到中心点、房源到地铁站（步行 type=3） |
| 路线规划（可选） | `maps_direction_walking` / `maps_direction_transit_integrated` | 后端预算路线，前端亦可直接用 JS SDK 画 |

### 5.3 高德 JS SDK（前端渲染）

- 需单独申请 **Web 端 JS API Key**（lbs.amap.com），与 MCP 的 key 相互独立
- 用于：地图底图、标记、信息窗、步行/公交路线绘制、缩放定位

### 5.4 OpenCLI 运行时

- 后端通过 `child_process` 调 `opencli ke zufang ...`，解析 JSON 输出
- 调用前先 `opencli doctor` 自检，扩展未连接时直接返回友好错误

## 6. 数据流

```
用户输入(地址+价格+半径)
   │
   ▼  后端 API Route /api/search
[F1] maps_geo(地址) ───────────────► 中心点 lng,lat
[F2] opencli ke zufang(city,price) ─► 房源列表(≤50)
   │
   ▼  对每个房源并发(限流)
[F3] maps_geo(小区名) ─────────────► 房源 lng,lat（失败剔除）
[F4] maps_distance(房源→中心,步行) ► 距离 → 半径过滤 + 距离排序 → top≤30
[F5] maps_around_search(房源,地铁站,1000m) → 最近站
     maps_distance(房源→地铁站,步行) ──► 步行距离
   │
   ▼  聚合返回 JSON
前端: 高德 JS 地图打点 + 信息窗 + 列表
[F7] 选中房源 → JS SDK 画步行/公交导航路线
```

并发限流：高德地图 MCP 并发建议 ≤5，geocode 结果按小区名做 LRU 缓存（同名小区跨查询复用）。

## 7. 非功能需求

| 维度 | 要求 |
|---|---|
| 性能 | 单次查询 P95 ≤ 8s（50 房源 × geocode/距离/地铁 串并混合 + 限流）；前端首屏 ≤ 2s |
| 配额 | 单次查询高德调用 ≈ 1 + N + N + N（N≤50）≈ 150 次；命中缓存可降 50%+；务必做缓存 |
| 可用性 | 贝壳验证码/登录失效 → 明确提示「请在 Chrome 登录 ke.com 并过验证码」；高德超限 → 提示稍后重试 |
| 合规 | 仅个人学习演示用途；不高频抓取、不存储转售贝壳数据、尊重 robots/反爬；上线前需重新评估数据源合法性 |
| 可维护 | 数据源抽象为 `RentalProvider` 接口，本地=`OpenCliBeikeProvider`，预留 `MockProvider` 供云端/测试 |

## 8. 系统架构（Next.js 全栈）

```
租房地图导航/
├── app/
│   ├── page.tsx                 # 地图主页面（客户端组件）
│   ├── api/
│   │   └── search/route.ts      # POST: 输入地址+筛选 → 返回聚合房源
│   └── layout.tsx
├── lib/
│   ├── providers/
│   │   ├── rental-provider.ts   # 接口定义
│   │   ├── opencli-beike.ts     # opencli ke zufang 封装
│   │   └── mock-beike.ts        # Mock 数据（测试/云端兜底）
│   ├── amap/
│   │   ├── geocode.ts           # maps_geo 封装 + LRU 缓存
│   │   ├── around.ts            # maps_around_search
│   │   └── distance.ts          # maps_distance
│   ├── services/
│   │   └── search-service.ts    # 编排 F1-F5（业务逻辑层）
│   └── config.ts                # 集中配置 + env 校验
├── components/                  # 地图、标记、列表、筛选栏（Part 2 设计）
├── types/                       # 共享类型
└── .env.example                 # AMAP_JS_KEY / OPENCLI_PATH / CITY
```

分层遵循 Controller(API Route) → Service(search-service) → Provider/Repository 三层。

## 9. 接口草案（为 Part 3 铺路）

### POST /api/search

请求：
```json
{ "address": "中关村地铁站", "city": "北京", "minPrice": 3000, "maxPrice": 6000, "radius": 2000, "limit": 30 }
```
响应：
```json
{
  "center": { "lng": 116.316, "lat": 39.984, "name": "中关村地铁站" },
  "rentals": [
    {
      "id": "...", "title": "...", "community": "...", "area": "15㎡", "layout": "1室1厅",
      "price": 4500, "url": "https://ke.com/...",
      "location": { "lng": ..., "lat": ... },
      "distanceToCenter": 850,            // 米，步行
      "nearestSubway": { "name": "中关村", "line": "10号线", "walkingDistance": 320 }
    }
  ],
  "stats": { "total": 23, "fetched": 50, "geocoded": 47, "errors": [] }
}
```
错误码：`BEIKE_AUTH_REQUIRED`（验证码/未登录）、`AMAP_QUOTA_EXCEEDED`、`GEOCODE_FAILED`、`OPENCLI_NOT_CONNECTED`。

## 10. 前置准备清单（开发前必须完成）

- [ ] 本地 Chrome 安装 OpenCLI Browser Bridge 扩展，`opencli doctor` 通过
- [ ] 在 Chrome 登录 ke.com 并手动过一次验证码（建立登录态）
- [ ] 申请高德 Web JS API Key
- [ ] 确认高德 MCP 在本环境可用（已实测通过）
- [ ] Node.js ≥ 18、Next.js ≥ 14

## 11. 验收标准（Part 4 测试依据）

1. 输入「中关村地铁站」+ 价格 3000–6000 + 半径 2km，≤8s 返回≤30 条房源
2. 每条房源包含价格、到中心点距离、最近地铁站+步行距离、贝壳链接
3. 地图正确打点：中心点 1 个 + 房源 N 个，信息窗内容完整
4. 选中房源能画出步行导航路线
5. 列表与地图双向联动正常
6. 贝壳未登录时返回 `BEIKE_AUTH_REQUIRED` 友好提示，不崩溃
7. 高德 geocode 失败的房源被剔除且不影响其他房源展示

## 12. 风险与缓解

| 风险 | 缓解 |
|---|---|
| 贝壳验证码频繁触发 | 限频（≥10s 一次查询）、复用 Chrome 会话、提供 Mock 兜底 |
| 高德配额耗尽 | LRU 缓存小区 geocode、限并发≤5、单次≤50 房源 |
| 贝壳 district 拼音映射不全 | 维护北京各区拼音表；映射缺失时退化为 city 级拉取再距离过滤 |
| opencli 扩展掉线 | 每次查询前 doctor 自检，掉线直接报错引导重连 |
| 上线合规风险 | 仅本地演示；Provider 接口预留云端切 Mock |

---

**下一步**：本文档确认后进入 Part 2 页面 UI 设计（地图布局、筛选栏、房源列表卡片、信息窗样式、加载/错误态）。

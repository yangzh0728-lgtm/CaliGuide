# 日常福利：数据源验证与爬虫

范围：洛杉矶与湾区可用的日常免费资源与省钱机会。包括食物领取、限时优惠、免费物品、工具借用、文化门票、公共服务及附近活动；园艺只是物资／服务的一种标签，不是范围上限。项目已接入公开的 `/daily` 页面和 `/api/daily-resources` 接口。原始档案仍保留 `draft`，单独的公开投影按下述规则筛选；没有数据库写入、领券或注册操作。本地实现和定时更新已启用，尚未部署到 AWS 网站。

## 页面更新与自动下架

日常页标题下方按洛杉矶时间显示上次采集完成时间。公开快照和发布报告中的 `lastCrawledAt` 均取自采集档案的 `finishedAt`。单独运行 `--publish-only` 或在页面点击刷新会沿用该值。各条资源的核对时间见卡片详情。

```sh
# 完整采集、发现新线索并原子替换公开快照
bun --no-env-file scripts/daily-resources/update.ts
# 只重新筛选已有数据，不刷新任何来源的核对时间
bun --no-env-file scripts/daily-resources/update.ts --publish-only
```

公开数据默认写入 `public/daily/resources.json`，作为可随部署交付的初始快照。Express 每次读取当前文件，并返回 `Cache-Control: no-store`；替换数据无需重新构建或重启。生产可通过 `DAILY_RESOURCES_FILE` 指定独立持久化文件，更新进程和服务进程必须使用同一路径。纯静态站点会回退读取 `/daily/resources.json`，该模式需要上传更新后的静态文件。

页面设有「日常资源」与「附近活动」入口，活动额外支持适合年龄和免费筛选，并按开始时间排序。支持地区、分类、关键词的组合筛选，筛选参数保留在 URL；领取资格、限制、日期、原始链接和采集／核对时间分别显示。界面支持现有五种语言，来源详情保留原文。

- API 请求时和页面打开期间均按有效期过滤，页面每秒检查到期、每五分钟重新拉取数据。精确截止按来源时区；仅日期的截止包含洛杉矶当地当天。无需等待下一轮爬虫才能下架。
- 缺货、过期、条款冲突、停用项目和来源中消失的记录不进入公开快照；原始档案保留供追踪。
- 来源没有注明截止日期时直接显示“来源未注明”，不推断永久有效；Prime × Uber Eats 的推算截止明确标注待确认。
- 从最后成功采集时刻起，活动源有效缓存 2 天，自动优惠源有效缓存 3 天，园艺源 14 天，其他自动源 7 天；到期未刷新则隐藏。这是内部复查期限，不冒充商家截止日期。
- `reviewed-offers.json` 是官方页面核对后的补充记录，最长展示 7 天。仅实际重新核对原始条款后才能修改 `checkedAt`，脚本不会延长该时间。当前 Instacart 等受限来源不绕过 robots 抓取。
- 任一采集／发现失败使更新命令退出 `1`，但仍可发布其他成功来源和复查窗口内的旧数据。查看 `publication-report.json` 和 `latest.json` 的逐源错误；不能只看公开条目数判断成功。
- `.update.lock` 防止完整更新重叠；异常中止后必须核对其中 PID 已退出才能删除。底层采集与发现各有独立锁。
- DealNews 新发现线索不会自动公开。先核对官方条款，再增加官方适配器或有固定核对时间的补充记录。

### 运动赛事与农夫市集

直接访问 `/daily` 默认打开「附近活动」。`?topic=sports` 和 `?topic=markets` 可直接打开运动或市集，`?category=all` 保留日常资源入口，具体资源分类和圣诞活动链接仍可使用。

#### 职业比赛

`/daily?topic=sports&league=NBA` 可按联赛直达。只展示未来 60 天内有明确开赛时间的本地主场。主队在前，开赛后从列表隐藏，未复核的赛程仍受 48 小时采集时限约束。观赛卡片链接到球队赛历或场馆页面，未核实的票价和年龄限制保留未知。

- NBA 读取[湖人](https://www.nba.com/lakers/schedule)和[快船](https://www.nba.com/clippers/schedule)赛程的公开赛事数据。勇士的公开列表未返回逐场信息，暂按 `pro-games.ts` 内的 `warriorsPages` 逐一复核 [Chase Center 单场页](https://chasecenter.com/events/20261225-gsw-vs-den/)。初始 7 个链接覆盖至 2027 年 1 月 30 日，后续需要补充场馆公布的新链接。脚本不猜测赛程或页面地址。
- NHL 读取 [Crypto.com Arena](https://www.cryptoarena.com/events/team/kings) 和 [SAP Center](https://www.sapcenter.com/events/all) 的对阵、日期、时间和详情链接。SAP Center 同时覆盖 PWHL 圣何塞海狮。AHL 读取 [San Diego Gulls](https://www.sandiegogulls.com/games) 的主客场标注。
- NFL 读取[公羊](https://www.therams.com/schedule/)、[闪电](https://www.chargers.com/schedule/)和 [49 人](https://www.49ers.com/schedule/)的球队赛历。逐场核对本地时间与结构化时间，跳过时间待定或不一致的比赛。

#### 其他运动与市集

- 运动来源包括 [USA Badminton](https://usabadminton.org/athletes/juniors/junior-tournament-schedule/)、[A Better World Running](https://www.abetterworldrunning.com/calendar-best-running-races)、[Brazen Racing](https://brazenracing.com/races/calendar/) 和 [San Diego Running Co.](https://www.sandiegorunningco.com/sdrc-events/)。青少年赛历是暂定安排。对外公布赛程不表示门票在售或符合报名条件。YONEX 洛杉矶国际赛决赛单独核对官方规程，按决赛结束时间下架。
- 每次从 [CCFM](https://ccfm.com/locations/)、[Claremont Forum](https://www.claremontforum.org/farmers-artisans-market)、[Foodwise](https://foodwise.org/markets/ferry-plaza-farmers-market/) 和 [San Diego Markets](https://sandiegomarkets.com/markets) 核对固定时段，按洛杉矶当地时间推算每个地点每个开市日的下一场。Foodwise 已排除[公告列明](https://foodwise.org/articles/farmers-market-winter-holiday-guide/)的 2026 年 12 月 24 日及 31 日 Ferry Plaza 停市。其他临时调整需查看主办方最新通知。费用和年龄未明确时保留未知。
- 上述来源已加入日常全量采集。定向检查可重复使用 `--source`，例如 `bun --no-env-file scripts/daily-resources/run.ts --source=ccfm-events --source=claremont-market-events --out=artifacts/daily-resources/market-check`。指定独立输出目录可避免替换全量报告。

### 圣诞特别活动

`/daily?view=christmas` 从同一份公开快照筛选主办方明确列出的节庆活动，沿用地区、费用、适龄、报名状态及 48 小时有效期。洛杉矶县图书馆、East Bay Regional Park District 等现有日历会随常规定时采集自动更新。`filoli-holiday-events` 另读取 [Filoli 节日日历](https://filoli.org/holidays) 及其列出的花环手作和茶会详情，逐场核对当地时段、地点、票价与会员条款。

2026-12-11 复查了[小红书 robots.txt](https://www.xiaohongshu.com/robots.txt)，适用于本项目爬虫的通配规则为 `Disallow: /`。项目不向笔记、搜索结果或登录接口发起爬取请求。

## 定时更新与部署状态

2026-11-11 已在本聊天创建本地自动任务 **CaliGuide 日常资源更新**（ID `caliguide`），每天洛杉矶时间 08:00、20:00 运行完整更新，并复查即将陈旧的官方补充优惠。任务使用当前项目目录，计算机和桌面应用需要保持运行；参见 [官方定时任务文档](https://learn.chatgpt.com/docs/automations?surface=app)。首次完整命令已手动跑通，未来调度是否成功以运行记录为准。

这项本地任务不会自动同步 AWS。部署时需交付前后端代码、`scripts/daily-resources` 和初始公开快照，构建并重启现有 `caliguide.service`；随后在服务器的定时系统中以同一应用用户、项目为工作目录，每天 08:00、20:00（America/Los_Angeles）执行上述完整命令，记录标准输出和非零退出码。服务器需要 Bun 1.3、HTTPS 外网和输出目录写权限，不需要会员账号或 API 密钥。不要覆盖工作区中的其他未发布修改，也不要只上传 `dist` 却遗漏 API 所读取的数据文件。

上线验收：`/daily` 无需登录可读；`/api/daily-resources` 返回 JSON 和 no-store；服务器定时任务至少完成一轮并产出成功报告；更新 JSON 后无需重新构建就能从 API 读到新内容。当前这些生产部署步骤尚未执行。

## 运行

在项目根目录执行，需 Bun 1.3 和外网访问，不需要任何 API 密钥：

```sh
bun --no-env-file scripts/daily-resources/run.ts
bun --no-env-file scripts/daily-resources/discover.ts
bun --no-env-file scripts/daily-resources/run.ts --probes
bun --no-env-file scripts/daily-resources/run.ts --source=westside-food
bun --no-env-file scripts/daily-resources/run.ts --out=/tmp/caliguide-daily-check
bun --no-env-file test scripts/daily-resources
```

`--probes` 额外验证受限来源及商店入口；探测成功仅代表网页可达，不能计入已解析福利。`--source` 只刷新一个来源，保留其他来源的已有记录。

输出：

- `artifacts/daily-resources/latest.json`：当前合并快照，包含逐来源结果、网络请求状态、地区覆盖统计和条目。
- `artifacts/daily-resources/runs/<UTC timestamp>.json`：每次运行的独立快照。
- 每次先写完整运行快照，再原子替换 `latest.json`。`.crawl.lock` 防止同一输出目录并发写入。异常退出遗留锁时，先确认文件中 PID 对应的进程已结束，再删除锁。
- 原始档案和发现历史在 Git 中忽略。代码、测试、来源清单、核对补充记录及 `public/daily/resources.json` 初始快照保留在仓库。
- 全部登记的采集源成功返回退出码 `0`；任一采集源失败返回 `1`，仍保存结果并保留旧数据。可选探测的失败不会改变主采集的退出码。

## 来源与边界

| ID | 发布者 | 提取内容 |
| --- | --- | --- |
| `fleet-events` | Fleet Science Center（圣地亚哥） | 当前公开活动列表，最多 12 个同域详情、每个节目最多 3 个明确列出的未来馆内场次；交叉核对可见日期／时间与官方页面嵌入的日历链接，保留票价、会员、65+ 等适用条件；不抓取外部票务或日历服务 |
| `lacma-events` | LACMA | 当前公开日历，每个节目选下一场、最多 12 个详情；核对可见日期／时间与结构化场次，保留入馆费、NexGenLA 条件、年龄与预约；不推断重复场次 |
| `sfmoma-events` | SFMOMA | 当前可见列表，最多 12 个馆内活动详情；艺术、手作、电影和社区活动；保留分档票价、会员及同行宾客条件，售罄和虚拟／实体场地冲突隔离；共用多日期页及场外 FOG 暂不发布 |
| `descanso-events` | Descanso Gardens | 当前及官方链接的下一月月历；每个节目选下一场，最多 12 个详情；核对编号场次、年龄、会员／入园费与预约，售罄不公开 |
| `gggp-events` | Gardens of Golden Gate Park | 当前日历最多 12 个详情；保留自然、手作、观鸟、免费日与灯光季明确日期，核对场地；隐藏票务组件不作为售罄证据，场地冲突隔离 |
| `laphil-neighborhood-events` | Los Angeles Philharmonic | 社区音乐会列表及最多 12 个详情；核对年份、当地时间、结构化 UTC 场次与洛杉矶县场地，保留预约、先到先得、持票不保证座位及停车条件 |
| `asian-art-events` | Asian Art Museum | 当前 Upcoming 区块及最多 12 个不同详情；核对时间戳、可见日期和详情，保留门票与会员条件，共用详情页日期冲突的场次隔离 |
| `skirball-events` | Skirball Cultural Center | 当前日历逐日条目与最多 12 个详情；用带年份的分页链接核对日期，只保留已列出的场次，保留整期课程价格、会员／监护／材料条件，排除闭馆通知及满额场次 |
| `curiodyssey-events` | CuriOdyssey | 当前列表与最多 12 个详情、每项最多一层官方节目说明；核对可见日期、时间与 JSON-LD，保留感官友好活动的适用对象、预约及车辆入园费，区分入馆收费和活动免费 |
| `getty-family-events` | Getty | 官方 Family Programming 页面当前可见 Upcoming 卡片及最多 12 个详情；只枚举明确列出的日期／场次，保留入馆预约、停车费用和双语说明 |
| `lawrence-events` | Lawrence Hall of Science | 官方活动列表及最多 12 个详情；核对可见时间与 JSON-LD，保留门票条件、低价入馆及接驳说明，跨日活动仅在明确每日开放窗口内展开并排除闭馆日 |
| `chabot-events` | Chabot Space & Science Center | 当前可见活动列表与最多 12 个有明确时间的官方详情；天文、科学及创作活动，核对跨夜场次、年龄、会员票价和入场范围 |
| `arboretum-events` | Los Angeles County Arboretum & Botanic Garden | 当前月历中尚未开始／当日的最多 12 个官方详情；保留自然探索、艺术与社区活动的课程期数、年龄、会员及预约条件，排除地点尚未确定的线上／线下活动 |
| `lacounty-events` | LA County Library | 官方页面引用的同域公开 GET 列表，未来 7 天；保留分馆、年龄、预约和满额状态，排除私人、线上及未核实外部场地 |
| `presidio-events` | Presidio Trust | 当前精选场次及一层相关活动，最多 12 个官方详情；核对具体日期、编号场次、费用、年龄和志愿条件 |
| `hammer-events` | Hammer Museum | 当前日历页及最多 12 个官方详情，核对具体日期／重复时段、年龄、费用、预约与监护要求 |
| `omca-events` | Oakland Museum of California | 当前可见活动列表，逐场日期、时间、地点、年龄分类及费用；排除购物促销和会员互惠权益 |
| `kidspace-events` | Kidspace Children’s Museum | 当前列表中的明确日期活动，排除开闭馆／募款通知 |
| `calacademy-events` | California Academy of Sciences | 可访问的当天日历，分别保存各节目场次；受限翻页未启用 |
| `discovery-museum-events` | Bay Area Discovery Museum | 有明确年份的活动公告，保留跨日和指定开放日限制 |
| `lapl-events` | Los Angeles Public Library | 当前日历前 3 页，最多补查 12 个有具体时间且年龄未知的活动详情；保留跨日项目结束日期 |
| `ebparks-events` | East Bay Regional Park District | 当前公园活动列表、UTC 开始时间、园区及官方指定的报名平台链接；不跟随报名平台抓取 |
| `nhm-events` | Natural History Museum of Los Angeles County | 当前日历显示的逐日活动／展览，按日历年月日建档；多场次说明保留 |
| `oakland-events` | Oakland Public Library | 官方链接的 BiblioCommons 日历当前页及精选活动，解析公开 JSON 中的日期、分馆、年龄和报名状态 |
| `petersen-events` | Petersen Automotive Museum | 洛杉矶馆内活动日历；STEM Night 另核对详情日期、全年龄说明、价格和订票提示，排除纽约等外地场地 |
| `sfpl-events` | San Francisco Public Library | 官方日历当前第一页（最多 25 条）的明确时间、分馆、年龄标签及免费说明 |
| `chase-doordash` | DoorDash 官方支持页 | Reserve／Preferred／Freedom／Slate 的周期券；按卡种、次数、订单类型分开 |
| `walmart-burger-king` | Walmart+ 官方条款 | 每日折扣与每季度购物赠品；关联账户和消费要求 |
| `dashpass-lyft` | DoorDash 官方支持页 | 新版消费返积分与旧版两次乘车券，分别保存过渡截止和资格 |
| `amazon-prime-uber` | Amazon 官方公告 | 具体限时活动：每单减免、门槛、次数、会员条件、下单入口和期限依据 |
| `la-household-benefits` | LA Sanitation & Environment | 免费节水用品与免费设计服务分别建档；不把返现项目计为免费 |
| `lapl-culture-passes` | Los Angeles Public Library | 免费或低价门票、年龄／居住／借书证条件 |
| `berkeley-tool-lending` | Berkeley Public Library | 工具借用、归还期限、损坏费用、注册条件 |
| `westside-food` | Westside Food Bank | 表格中的领取点、地址、ZIP、日期说明、时间、电话 |
| `second-harvest-food` | Second Harvest of Silicon Valley | 官方页面公开加载的 JSON；关联项目、地点、资格、容量、常规时间、场次 |
| `la-garden` | LA Sanitation & Environment | 免费物资地点、开放时间、配送日期、市居民条件 |
| `sf-compost-events` | SF Recreation & Parks | 有明确年份的堆肥活动；历史活动保留并标记过期 |
| `berkeley-compost` | City of Berkeley | Berkeley Marina 常设领取点；区分配送时间与领取时间 |
| `garrod-compost` | Garrod Farms | 供应方直接发布的自装条件、代装费用、首次到访要求及缺货状态 |
| `grocery-outlet-coupons` | Grocery Outlet | App 与邮件注册优惠分别提取；金额冲突隔离 |

精确 URL 见 `sources.ts`。Second Harvest 数据端点由官方 `get-food` 页面加载的 `mm-food-locator` 前端脚本公开引用，不使用登录、私有接口或账户令牌。

UC 农业推广部门的目录曾成功提取，但重复验证出现 403，且目录没有反映供应方缺货通知。因此默认运行改用 Berkeley 市政府及 Garrod 供应方页面；UC 降为可选探测，`parseUcCompost` 保留用于对照验证。

优惠分两层：`run.ts` 解析已适配的官方活动和项目；`discover.ts` 持续从 DealNews 的公开 RSS 获取新优惠线索。后者不是固定优惠清单，不需要每次先手工写入活动名称。但发现入口仍是有限覆盖，不能宣称已抓取全网优惠。

Amazon Prime × Uber Eats 已适配官方公告：前两笔符合条件的订单，每笔满 $25 减 $20，通过 Amazon 网站或 App 下单。公告描述上线后 14 天，因此保存 `durationDays` 与 `estimatedEndDate`，但不将推算日期写为确定的 `validTo`；精确截止时间仍需核对活动条款，记录进入 `needs_verification`。不把同页 Prime Visa 返现的截止日套用到满减活动。

Grocery Outlet 的门店选项仅证明地区相关性，不能证明每家门店接受优惠；`storeApplicability` 保持 `confirm_with_store`。全国优惠共享一条记录，两地覆盖不能相加当作不同券数。

### 自动发现新优惠

`discover.ts` 输出 `artifacts/daily-resources/discovery.json` 及独立的 `discovery-runs/` 历史记录。按规范化来源链接去重，保留首次／最近发现时间，滚动保存 30 天的线索；RSS 中消失不代表活动结束。失败运行保留上一份快照并写错误日志，独立锁与原子替换避免写入冲突。

只提取标题、来源链接、商家、来源分类、发布时间、来源给出的失效时间和条件信号。`providerExpiresAt` 是聚合站元数据，不能代替官方条款中的 `officialExpiresAt`。所有线索为 `unverified`／`draft`，两地适用性为 `unconfirmed`；不会混入已适配的官方资源计数。

“包邮”“购物赠品”“返现后免费”“会员专属”“部分账户可用”分别标记。标题出现 free 不会自动变成免费物品。不执行页面脚本，不打开账户，不跟随 RSS 中的商家跳转。

扩展路径：新增允许抓取的信息流／公开活动列表 → 去重并识别条件 → 根据商家域名增加官方条款适配器 → 验证地点、会员与有效期 → 审核后进入页面。下一阶段可扩展停车、更多城市的活动日历、维修活动和生活物品赠送，继续用来源注册方式扩展，避免固定成几个示例。涉及会员专属和账户定向的优惠保留条件，不能替用户确认资格。

湾区食品记录按项目计数，同一地点可以有多个项目。当前有效采集覆盖圣克拉拉县及圣马特奥县；SF-Marin 定位器暂未启用，不能宣称已覆盖湾区每个县。

## 附近活动与非餐饮优惠（2026-11-12）

新增 `events.ts`，复用原有 robots、主机白名单、限速、失败保留及原子发布流程。Petersen、SFPL、LAPL、东湾公园、NHM、Oakland Public Library 已接入完整更新命令。本批最初覆盖这六家机构的公开列表（11 月 14 日新增三家见下文），不代表洛杉矶或湾区全部活动；SFPL、东湾公园和 Oakland 暂只取当前列表页，LAPL 有界采集前 3 页。Petersen 仅保留已识别的洛杉矶馆内场地，其他场地不猜测地区。

活动保存开始／结束时间、当地日期、场地、原始年龄说明、费用类型、预约要求、状态及官方链接。仅明确 All Ages / families of all ages 才进入「全年龄」筛选；儿童、青少年、成人、长者与年龄待确认分别展示。缺失报名要求标为向主办方确认。只有明确免费的条目进入「只看免费活动」，儿童部分年龄免费、会员专属或混合票价不进入；日历标免费但未说明入馆、停车费用时保留提示。

结束时间到达即隐藏；没有结束时间的活动在来源明确的结束日期（`event.endDate`，否则为开始日期）过后隐藏，跨日展览不在首日下架。售罄、取消或报名关闭活动保留原始档案但不公开。STEM Night 的详情日期和时段必须与日历一致；不一致会报告来源失败并保留旧核对时间，旧记录仍受结束时间和 2 天陈旧期限约束。来源结构错误沿用逐来源失败报告。

本轮补充 Target Circle、Nike 生日优惠，Amtrak 加州学生／长者优惠，AMC Stubs 周二／周三票价权益及 Metrolink 儿童周末同行优惠。全部来自官方条款，保留会员、年龄、线路、排除项目和账户有效期条件；没有把「加入会员」等同于优惠已到账。补充记录仍受 7 天人工核对期限限制，脚本不会刷新核对时间。更早的官方优惠核对时间保持原样。

本地定时任务仍每天 America/Los_Angeles 08:00 和 20:00 运行，任务说明已纳入活动及购物、交通、娱乐、通信和生活服务优惠的持续发现。当前已落地的非餐饮条目以快照为准，不能将未来发现方向计为已有覆盖。完整验证记录见 `docs/audits/2026-11-12-daily-events.md`。

## 数据质量规则

- 保留来源 URL、来源记录 ID、抓取时间、响应 SHA-256 与字段依据。`lastVerifiedAt` 一律为空，避免把网络采集误称为人工核验。
- 日期按 `America/Los_Angeles` 判断，截止日包含当天。`listed` 仅表示来源仍列出项目，不代表现在营业、有库存或用户符合资格。
- `validTo` 缺失不会伪造截止日。优惠缺截止日进入 `needs_verification`；食物／园艺常设项目保留来源说明并设置复查期限。
- Second Harvest 的原始 Salesforce 时间字段保留在 `sourceStartTime/sourceEndTime`；展示应优先使用场次 `displayTime`。不能把带 `Z` 的时间值直接当成 UTC 换算。
- 同时保留取消场次，只有日期不早于本地当天且状态为 `Active` 的场次进入 `upcomingEvents`。此字段不保证当天的时段尚未结束。
- 食物资格、邮编限制、候补容量、领取文件要求独立保存；不将未知资格改成“所有人可领”。
- 免费赠送、借用、混合票价、免费服务分别记录。工具必须归还，借用费未写明时不推断为免费；免费设计不代表施工和材料免费。
- 堆肥、覆盖物分别记录；“不提供 mulch”不会被识别为供应 mulch。免费自装与收费代装同时保留。
- 供应方明确声明无货时标记 `unavailable`，不能因为同一页还介绍免费项目而标记可领取。
- 新采集会以稳定 ID 更新；失败来源的旧记录不删除，标记待核实。成功来源中消失的记录也保留并标记 `not_seen_in_latest_fetch`，不猜测取消原因。
- 缺少关键结构、表头改变、关联字段缺失、重复 ID、数量低于来源下限或低于前次一半时，不覆盖该来源的旧数据。正常减少的记录也应由人工复查后处理。
- HTML 通过 Bun HTMLRewriter 解析，不运行页面脚本。只取需要的公开字段，不存完整第三方响应、地图配置密钥或网页表单数据。

## 网络策略

请求前检查每个源的 `robots.txt`，采用 `CaliGuideSourceValidator/0.1` 标识。robots 返回 403、5xx 或 HTML 时停止该源；404/410 视为规则未提供。显式禁止的路径不请求数据。

仅访问登记的 HTTPS 主机，逐跳验证重定向并重新检查 robots；不跟随到本机、任意第三方域或带凭据 URL。顺序采集，单主机至少间隔 1 秒，并遵守更长的 Crawl-delay；25 秒超时、5 MB 响应限制。429/502/503/504 最多重试一次，遵守 Retry-After；需要等待超过 30 秒则终止该次源采集。

公开投影只保留所需事实与条款摘要及原始链接，不复制整页内容。扩展来源时继续核对其使用条件、保留来源链接，并抽查信息时效。

## 验证

```sh
bun --no-env-file test scripts/daily-resources
bun --no-env-file run typecheck
VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=sb_publishable_ci bun --no-env-file test
bun --no-env-file run build
```

全套测试需要允许启动本地临时 HTTP 服务；示例 Supabase 变量是测试占位符，不使用生产凭据。联网采集与自动化单元测试分开，避免网站临时故障使正常 CI 不稳定。

本次验证结果见 `docs/audits/2026-11-10-daily-source-validation.md`。

联名优惠扩展调查见 `docs/audits/2026-11-10-partner-coupons.md`。`partnerOffer` 保留金额、百分比、周期、使用次数、下单入口和精确截止（如来源提供）。没有截止日期的周期权益仍待核实；结构化抓取与账户实测分别记录。

### 活动来源第二批扩展

2026-11-12 增加 LAPL、东湾公园、NHM 和 Oakland 四个实际适配器。LAPL 自动跟随最多两个同主机下一页链接，再补查最多 12 个具体时段、年龄尚未确定的官方详情。来源若采用 `/index%2Ephp/events/` 或百分号编码字母的 `index.php` 前缀，也只在路径归类时解码，抓取与 robots 检查继续使用原始链接，不改写路径绕过 robots。HTML 中的受控链接仍经过原有主机及 robots 检查。

Oakland 的日历域名由官方 `oaklandlibrary.org/events/` 重定向到 `oaklandlibrary.bibliocommons.com/v2/events`，后者独立检查 robots。只解析公开 HTML 中惰性的 `application/json` 数据，不执行脚本，不读取登录账户；只保留列表／精选活动及所需分馆和年龄字段。源缺失关联标签会失败而不猜测。年龄标签同时列出多个群体不等于来源明确写全年龄。

NHM 只采集日历标记为 NHM 的洛杉矶场次，按页面年月日归属；跨月缺少明确年份／月份上下文时失败保留旧数据。电影多场时间与变化提示保留在参加说明，结束时间未提供则不推算片长。没有明确价格时不进入免费筛选。东湾公园的 Drop-in 仅说明不必报名，不说明免费；停车／入园费用需确认。

未启用的候选：Exploratorium robots 返回 403；Getty 旧日历缺少年份且含过往条目，不能用当前年份补齐；Berkeley Libnet 返回以脚本加载为主的列表，尚未验证稳定的事件数据。这些候选不计作成功活动来源，也不发布推测记录。California Academy 在本批调查时尚未适配，已于 11 月 14 日接入可访问的当天日历，受限翻页仍未启用，详见第三批扩展。

本批真实运行与测试结果见 `docs/audits/2026-11-12-event-source-expansion.md`。

## 圣地亚哥地区（2026-11-13）

地区筛选、URL、公开快照校验和采集覆盖统计支持 `san-diego`。首批通过官方页面人工核对的资源保存在 `reviewed-offers.json`：

- `review-sd-food-bank`：San Diego Food Bank 食物领取点查询；具体资格与时段以地图中各站点为准。
- `review-sd-discover-go`：San Diego Public Library Discover & Go；保留年龄、永久借书证及预约限制。
- `review-sd-miramar`：Miramar Greenery 市居民免费自装堆肥／覆盖物；代装与 wood chips 另收费。

三项按人工核对资源处理，原始核对时间超过 7 天自动下架；仅重新生成快照不会延长其有效期。2026-11-26 已新增 Fleet Science Center 活动日历自动采集（见下文），不将其他地区优惠未经核对扩大到圣地亚哥。

## 附近活动主题

页面提供科学科技、艺术文化、户外运动、阅读学习、社区交流和其他六类轻量主题。`src/lib/eventTopics.ts` 根据活动标题中的明确主题词归类，允许多主题，未匹配的保留在其他类；这些浏览标签不代表来源方认证，不用于推断年龄、费用或报名条件。URL 参数 `topic` 可与地区、年龄、免费和搜索条件组合。新增采集记录自动适用同一规则，不需要改写历史快照。

### 活动来源第三批扩展（2026-11-14）

新增三家机构，均接入完整更新命令及现有每天 08:00／20:00（America/Los_Angeles）任务：

| ID | 官方来源 | 当前采集边界 |
| --- | --- | --- |
| `kidspace-events` | Kidspace Children’s Museum，Pasadena | 当前日历列表的公开 Event JSON-LD；排除闭馆、额外开放日与 Giving Tuesday 募款通知，保留跨年项目结束日期 |
| `calacademy-events` | California Academy of Sciences，San Francisco | 当天日历明确日期、各场次时间与馆内地点；同一节目不同场次分别建档，不采集开闭馆提示 |
| `discovery-museum-events` | Bay Area Discovery Museum，Sausalito | 仅有明确年份的活动公告；保留跨日／跨年日期与“周末及部分工作日”限制，跳过待公布、无年份的公告 |

科学馆当前页可访问，但其日历“下一天”链接 `/daily-calendar-view/2026-11-15` 实际返回 HTTP 403。因此只启用 `/daily-calendar`，不继续请求受限翻页、不改写 URL 绕过限制。当前日历不代表未来几天的安排；当日结束后自动隐藏，后续运行读取新日历日期。

年龄、票价和预约未说明的继续显示待确认。Kidspace 的幼儿专场不因同一段写“博物馆向全年龄开放”而变成全年龄活动；Discovery 的亲子说明不等于无限制全年龄，成人筹款活动保留成人标签。科学馆“通常包含在入馆门票内”不计为免费。只保留明确可见的取消／售罄状态；未标注这些状态不保证仍有票。

Discovery 部分未来活动详情／售票页尚未准备好，因此原始链接指向提供日期的官方活动列表，不把待开放的链接当作可订票入口。Kidspace 全天／跨日活动保留结束日期，午夜边界不冒充真实开放时间。

Lawrence Hall of Science 的 `todays-activities` 页面本轮可访问，但没有明确年月日，暂不接入，避免按抓取日期替来源补日期。原有其他候选保持原状态。真实运行结果见 `docs/audits/2026-11-14-more-event-sources.md`。

### 2026-11-14 官方优惠补充核对

`review-verizon-netflix-max` 来自当日实际重访的 Verizon 完整条款及 FAQ：合资格套餐的美国成年用户可另付 $13/月获得 Netflix Standard with ads＋HBO Max Basic with Ads。明确基础套餐另计、加入即计费、两项需分别激活、旧订阅可能继续收费及取消后的 Netflix 恢复计费条件。不是免费福利或所有 Verizon 用户通用优惠；无固定截止，按人工核对来源的 7 天窗口隐藏。此前 15 条人工核对记录的时间保持不变。

Hilton × Lyft 新用户三次 $5 抵扣仅作为候选：官网条款使用“may receive”，还需核对当前合作落地页是否仍开放该奖励。Hammer Museum／GO ARTS UCLA 作为艺术与社区活动候选，尚未经过本项目 robots-aware 采集验证，不计入启用来源。

### 2026-11-14 晚间核对

新增 `review-bofa-museums`：实际重访 Bank of America 官方资格条款与参与场馆名单，确认洛杉矶／湾区的 Museums on Us 常规入场权益。仅合资格持卡人本人，需有效卡和政府照片证件，限定每月第一个完整周末；特展等另付，不含同行人、不保证入场。San José Museum of Art 的仅周日限制单独保留。作为文化资源而非全年龄免费活动，7 天未复核自动隐藏，原有 16 条人工记录保持不变。

Hammer 官方活动日历的 robots-aware 探测成功，可进入下一批适配调查；GO ARTS UCLA 的 robots.txt 返回 HTML，按规则停止，未抓取其日历正文。探测成功不等于已解析或公开活动，结果记录于 `artifacts/daily-resources/art-calendar-probe-2026-11-14.json`。

### 2026-11-15 科学馆周日日历适配

周日日历包含没有活动标题链接的 `museum-hours` 会员提前入馆提示，以及 Sensory Inclusive Science Morning 特别活动。前者作为开放时间提示排除，不冒充活动；普通活动的 `special-restriction` 原文保留在参加条件中。

仅这项已核对的特殊活动允许补查官方详情，并要求具体日期与日历一致，且详情仍明确 10:00–11:00 仅会员或活动参加者、11:00–13:00 公众时段、日间门票或有效会员为入场条件；不标全年龄或无条件免费。详情请求继续经过原有 transport，日期或限制变化会失败并保留旧核对时间，其他未适配的特殊活动仍报告待核查错误。受限日期翻页继续停用。

### 2026-11-15 艺术与社区活动扩展

新增 Hammer Museum（洛杉矶）与 Oakland Museum of California（湾区）两家官方活动爬虫，活动来源登记数由 9 家增至 11 家。首次真实运行各解析并公开 10 条，共 20 条；涵盖艺术手作、电影放映、导览、建筑漫步、展厅对谈、表演和节日市集。它们通过 `sources.ts` 自动纳入现有每日 08:00／20:00 更新命令，无需单独调度；仍遵守 robots、主机限制、限速和 48 小时陈旧隐藏。

Hammer 以当前日历筛选字段的明确年份配合列表日期，并逐条核对详情中的日期或星期／时段；不使用历史重复活动 URL 中的年份，更不使用抓取年份补全。跨年等无法核对的情况会失败并保留旧核对时间。Art Lab 明确全年龄及儿童监护要求；8–14 岁写作课保留年龄范围，不把全馆通用的全年龄说明套到活动。收费放映按详情票价显示，免费入馆不等于电影免费；预约、现场取票和停车另付均保留。

OMCA 仅取当前可见列表，不使用页面中可能滞后的 JSON-LD 活动集合。日期含明确年份，多个场次有独立 ID；亲子分类不等于全年龄。会员导览不标无条件免费，入馆门票要求及价格未知状态保留。购物促销、跨馆会员互惠权益不混入活动；本次互惠摘要存在旧日期和其他场馆文字，也没有转换为可领取福利。

验证：68 项爬虫测试、TypeScript 检查、16 项桌面／移动浏览器测试通过。公开 API 200／no-store，可读到新增 20 条；发布检查没有过期、不可用、冲突或陈旧条目泄漏，17 条人工优惠文件未改变。新增来源的两次真实运行及发布审计见 `artifacts/daily-resources/art-events-expansion-2026-11-15.json`。本批采用逐源采集后公开投影；此前完整更新曾非零退出，已单独留存其报告，不能把本批 publish-only 的成功解释成所有旧来源均刷新成功。未部署 AWS。

### 2026-11-16 早间维护

全量采集 25 个来源中 24 个成功，LAPL 因官网活动新增 `/MonthlyMakerSpace` 别名而失败；其 203 条旧档案的 `fetchedAt` 全部保持不变。实际访问官方别名详情并验证后，仅对该路径增加例外，强制核对标题、具体场次日期和时间；年龄取详情标签，报名入口不直接解释成强制报名。仍最多三页和十二个详情，仍用原始 URL 经过 robots 检查，不放开其他自定义路径。补采成功取得 72 条，再生成公开快照。完整失败报告与补采成功报告分别保留在 `artifacts/daily-resources/heartbeat-2026-11-16-am.json`，不是将 publish-only 的退出码当成完整采集结果。

重新访问并核对六条临近人工核对期限的官方优惠：Instacart × PayPal、Instacart × Mastercard、DoorDash 团餐／礼卡／年付升级、Cash App Pay × DoorDash。补充 Mastercard 两单各满 $10、同一卡种／资料、现有会员须直接购买等限制，PayPal 精确截止以及 Cash App 排除商家。其余 11 条既有人工记录保持不变。

新增人工核对权益 `review-walmart-expedia`：实际访问 Walmart+ 条款 2.6、Travel FAQ 及 Walmart Cash 条款。美国账单地址、预订时有效会员、指定入口、先付款完成旅行后返 Walmart Cash 均保留；机票 2%、酒店／租车／活动 10%，不含税费，一般约 30 天可用，后付费租车约 90 天。不是即时优惠或免费旅行；取消／修改会调整奖励，不叠加其他旅行忠诚计划积分，不用于未来旅行预订。无固定截止，7 天未重新核对自动隐藏。

Presidio 与 LA County Library 日历经保护性探测可达，尚未适配，不计为公开活动。DealNews 本次 49 条新近线索、合计 514 条仍为未核实草稿。验证：69 项爬虫测试、TypeScript 检查通过；最终公开 552 条资源、196 条活动，380 条被禁止公开的档案记录零泄漏，活动仍受 48 小时新鲜度限制。未部署或重启 AWS。

### 2026-11-16 晚间维护

25 个来源完整采集全部成功，LAPL 的别名修复已通过后续全量运行验证。最终公开 550 条资源、194 条活动；502 条不可公开档案零泄漏，活动 48 小时新鲜度和即时结束隐藏检查通过。18 条既有人工核对记录保持不变，最早复查期限仍约三天后。

实际重访 Instacart 官方 Peacock 条款及合作 FAQ 后，新增 `review-instacart-peacock`：仅美国、会员计划包含该权益的合资格账户，可另行激活 Peacock Premium 广告版；非 Premium Plus。保留家庭共享附加用户排除、商业账户激活、已有 Peacock 订阅须等待原计费期结束、试用名额与付款方式限制。Instacart+ 基础会员费和续费条款另计，不表示免费加入会员或保证账户可领。没有统一截止，仍按 7 天人工复核窗口隐藏。

NYT Cooking 专用条款／合作 FAQ 与福利总览对资格和时长描述不一致，保留在 `research-candidates.json` 草稿，不公开“一年免费”或推断资格。Presidio 志愿活动详情确认了报名、监护同意及团体限制，但日历适配未完成，未作为公开活动添加。DealNews 本轮 50 条新近线索、累计 558 条继续全部为未核实草稿。69 项爬虫测试通过；完整采集报告与新增权益发布后的投影报告分别保存在 `artifacts/daily-resources/heartbeat-2026-11-16-pm.json`，未部署或重启 AWS。

## 社区与户外活动扩展（2026-11-17，已完成真实验证）

`community-calendars.ts` 两个新来源已通过晚间真实运行，纳入完整更新命令及现有每天两次更新：

- `lacounty-events`：LA County Library 官方活动页及公开脚本引用的同域 `/eeventcaldata` GET 列表，`private=false`，有界请求未来 7 天（最多接受 1,500 条、传输仍限 5 MB）。本次解析 352 条，公开 311 条，41 条满额未公开。保留分馆、逐场日期、年龄与监护要求；候补不算余位；取消与报名关闭隐藏，改期旧场次、私人、外部场地及线上活动不采入。零报名费不推断整个活动免费；交叉检查描述，避免把误标为 INPERSON 的 Zoom 活动当成现场项目。
- `presidio-events`：从官方页面公开的 `__NEXT_DATA__` 中读取精选场次，再跟随一层相关活动卡片；每轮最多 12 个详情、每个同名系列只取首个发现场次，不外推循环日期，不进入报名站点。本次 11 个详情解析 13 场、公开 12 场；Fort Point 三场 15 分钟讲解分别建档。页面生成时间允许正常秒数，活动时间仍严格核对；支持官方 `/日期/编号/` 场次路径，继续核对日期、标题和时段。年龄未知仍未知，“所有水平”不等于全年龄；保留费用、停车、天气、集合点、志愿协议和准备物品。11 月清洁活动仍沿用旧 Fleet Week 描述，标记 `conflicting_event_details` 留档并排除公开，等待主办方确认。

早间实现时的自动审批超时已由本次定时任务的真实运行解决。全量 27 个来源中 25 个成功，Presidio 时间解析错误修复后单独补采成功；NHM 官网现在显示每周项目卡片，缺少原有逐日分组和年份上下文，因此仍报告失败，不推断日期。NHM 的 72 条旧档案保留原 `fetchedAt`，其中 9 条仍符合活动有效期与 48 小时缓存条件；结束或陈旧后自动隐藏。完整失败报告和补采报告分别保存在 `artifacts/daily-resources/heartbeat-2026-11-17-pm.json`，不能把 publish-only 的成功当作 27 个来源全部成功。

最终公开 868 条资源、512 条活动；两家新来源共 323 条。696 条禁止公开档案零泄漏，陈旧过滤和 48 小时活动缓存验证通过。84 项爬虫测试、TypeScript 检查通过。未部署或重启 AWS。

实际重新访问官方来源后刷新 Target、Nike、Amtrak 学生／长者、Metrolink 共 5 条人工核对记录，补上 Nike 最低 $100 消费、前 $500 适用及商品／渠道限制。其余 14 条保持不变；AMC 当前条款页遇到重定向／排队页，未绕过，也未延长其核对时间。Audible × JetBlue 入口条款和季节促销标题已作为新线索留档，因地区／合作资格或完整条件尚未确认，均未公开。DealNews 本轮 50 条新近线索、总计 641 条仍全部为未核实草稿。

## 11 月 18 日早间复核

完整运行 27 个来源中 26 个成功，Academy 新增的 Wowsabout 会员预览夜因未知 special-events 类别被拒绝；旧数据原核对时间保留。新增精确路径适配后补采成功，核对详情 JSON-LD 的年份、时刻、标题、旧金山场馆及页面会员／预约说明，保存 18:00–21:00、会员验证与餐饮购物另付，不标为公众免费或全年龄。其他未知活动类别继续拒绝。NHM 本轮恢复明确逐日结构并成功采集，无需猜测周活动日期。

公开快照现有 875 条资源，其中 519 场活动；LA County Library 307 场、Presidio 12 场。760 条禁止公开档案零泄漏，活动 48 小时缓存有效。85 项爬虫测试及 TypeScript 检查通过。全量失败、补采与最终发布分别留存于 `artifacts/daily-resources/heartbeat-2026-11-18-am.json`，publish-only 不代表首次全量运行全部成功。

实际复查并更新圣地亚哥 Food Bank、Discover & Go、Miramar 三条官方补充记录，其余 16 条未改。AMC 当前条款访问仍被排队／重定向阻挡，未延长核对时间。T-Mobile × Hulu 当前权益与既有订阅条件仍需进一步确认，留作草稿；DealNews 47 条新近线索、累计 683 条继续全部未核实。LA Fixit Clinic 已由 LA County 公开列表采入，详情 403 未绕过。未部署或重启 AWS。

## 11 月 18 日晚间官方优惠核对

实际访问 REI 会员页、优惠券完整条款及 AllTrails 合作 FAQ／完整条款，增加两条人工核对资源：

- `review-rei-alltrails`：仅美国境内经验证的个人 REI Co-op 会员，须关联账户并走 REI 专用结账入口；Plus $24.99／年、Peak $49.99／年。每次年度续订前必须重新选择优惠，否则条款列明恢复 $35.99／$79.99 年费；基础 REI 会员费另计，不表示免费或自动永久续用。没有统一活动截止，7 天未复核隐藏。
- `review-rei-holiday`：HOLIDAY2026 为一件合资格正价商品及一件 Outlet 商品各减 20%，每位顾客限一次；分别保留门店／网站／电话渠道与 Outlet 仅线上限制。会员、排除商品与品牌、不可叠加及不产生会员返利等限制写入卡片。精确截止 2026-11-23 23:59 America/Los_Angeles。

Verizon 的 Netflix＋HBO Max 条款与 FAQ 已重访，核对时间更新，并补充按月自动续费、90 天内至少激活一项及当期取消不按比例退款说明。其余 18 条既有人工记录不变；AMC 条款页仍跳转不可访问的排队页，未绕过或延长核对时间。

发现 SFPL 的 Repair, Reuse and Circular Living 成人维修／再利用工作坊及 REI Better Trails Club 徒步入口。前者须电话预约，尚未扩大 SFPL 当前第一页采集范围；后者仍是 October 文案，当前场次未确认。均保留研究草稿，未据此发布全年龄、免费或可报名的活动。运行结果见 `artifacts/daily-resources/heartbeat-2026-11-18-pm.json`。未操作账户、报名或部署 AWS。

晚间全量 27 个来源全部成功；最终公开 849 条资源、491 场活动。980 条禁止公开档案零泄漏，活动 48 小时／人工核对 7 天窗口和 REI 精确截止边界验证通过。DealNews 本轮 50 条新近线索、累计 728 条均为草稿。85 项爬虫测试与 TypeScript 检查通过。

## 11 月 19 日早间维护

首次全量采集在 Presidio 请求超时后于 Hammer 阶段被更新进程的时限终止，未提交新的采集档案；首次发布使用上一轮档案重新过滤，所有原核对时间保持不变。确认遗留锁中的 PID 32377 已退出后清理该锁，再按相同网络规则补跑一次。初次失败报告与补跑结果单独保存在 `artifacts/daily-resources/heartbeat-2026-11-19-am.json`。

Academy 本轮官方日历新增 `NightLife: November 19`，指向 `https://www.calacademy.org/nightlife/nightlife-november-19`，不属于当前已适配的 `/events/` 路径，因此报告 `Unexpected museum event URL`。保护性诊断中 robots 与日历均返回 200。未放宽路径或猜测该活动的年龄、票价及报名条件；该来源旧档案保留原核对时间，结束和 48 小时限制照常生效。

实际重访 Bank of America 资格条款与参与场馆名单，刷新 Museums on Us；其他既有人工记录未刷新。AMC 仍跳转不可访问排队页，保持原 checkedAt。

新增 `review-walmart-streaming`，依据实际访问的 Walmart+ 当前条款 2.4 与流媒体 FAQ：有效会员可选 Peacock Premium 或 Paramount+ Essential 广告版一项，每 90 天切换；基础会员费及续费另计，须激活，旧订阅须按来源流程处理，无广告升级另收费。不把二选一当作同时赠送，不把会员权益当作无条件免费。7 天未重新核对隐藏；未操作账户。

Hilton × Lyft 条款仍写新用户“may receive”三次 $5、指定入口注册后 30 天内的合资格美国／加拿大行程；落地页仍仅脚本容器，保留草稿。SFPL 科学工作坊搜索结果包含旧场次和未来系列说明，未按推测日期发布。未部署或重启 AWS。

补跑结果：26/27 来源成功，Academy 79 条旧档案核对时间全部保留，已结束的旧活动均未公开。最终 834 条资源、476 场活动；1,034 条禁止公开档案零泄漏，活动 48 小时与人工 7 天窗口验证通过。DealNews 最新 50 条线索、累计 795 条仍为未核实草稿。85 项爬虫测试、TypeScript 检查通过；本轮没有声称全部来源刷新成功。

## 科学与自然活动来源扩充（2026-11-20）

新增 `science-nature-calendars.ts`，Chabot 科学馆和洛杉矶县植物园均完成 robots 检查及真实采集，登记活动来源从 13 家增至 15 家（全部资源来源 29 家）。两家各最多访问 12 个详情；列表与详情标题、日期、时段冲突时整源失败保留旧记录，不推算系列活动缺失场次，不访问购票或会员账户。Chabot 读取当前可见卡片，植物园读取当前月份官方日历格及带日期的详情链接，均仅输出仍有效的场次。这是有界覆盖，不是全站所有活动。

本次新增 Chabot 12 个场次、植物园 11 个场次，涉及家庭天文夜、跨夜流星雨观测、冬季科学体验、艺术创作、自然亲子课及花园探索。明确 21+、12+、0–5 岁、9–12 年级分别保留；家庭活动不会自动标为全年龄。会员免费／折扣保留会员条件，普通付费课程中的 “Feel free to explore” 不解释为免费。六周／四周课程价格保留整期含义。植物园读书会由组织者另行决定 Zoom 或园内地点，未发布为已确认的附近活动。

预览检查同时修复 LA County Library 月龄范围解析：0–18／0–24 months 只归入儿童，不能按年份归入青少年或成人；监护条件和原文年龄仍显示。取消／退款政策和未来可能因天气取消的说明不会误判成已取消。

新来源自动纳入原有每天 America/Los_Angeles 08:00、20:00 的完整更新命令，继承活动 48 小时陈旧隐藏、结束即下架、售罄／取消／报名关闭排除机制。未调整调度，未部署或重启 AWS。

早间完整采集 26/27 旧来源成功；LAPL 当前出现 `https://www.lapl.org/ar/events/indie-pendent-voices-celebration-authors-and-zines`，超出现有路径适配范围，已记录失败。保留该来源原有 523 条档案及原 fetchedAt；只有仍在有效期内的旧记录可展示。本次补充来源的定向采集报告与完整报告分开记录，不能以 publish-only 的退出码代表全部来源成功。

所有 22 条人工核对记录保持原 checkedAt；AMC 条款此前仍不可访问，超过 7 天核对窗口后已隐藏。DealNews 的 839 条候选继续保持草稿。验证记录见 `docs/audits/2026-11-20-science-nature-event-sources.md` 与 `artifacts/daily-resources/heartbeat-2026-11-20-am.json`。

## 11 月 20 日晚间维护

完整更新已完成：29 个来源中 28 个成功，公开快照写入 685 条资源，其中 331 场活动；Chabot 12 场、植物园 11 场均成功刷新。LAPL 仍因 `/ar/events/indie-pendent-voices-celebration-authors-and-zines` 未适配而失败，523 条历史档案保留原核对时间，仅 1 条仍符合展示期限。实际访问该官方语言版页面确认它包含一项已满额子场次，因此没有简单放宽路径或推断整个活动都可报名。

公开投影与档案重建结果一致；1,320 条禁止公开档案零泄漏，结束、缺货、售罄、取消、报名关闭、冲突及陈旧过滤生效，活动 48 小时、人工记录 7 天窗口和 REI 精确截止边界验证通过。DealNews 最新 50 条、累计 883 条候选均为草稿。

22 条人工优惠记录未修改。AMC 官方条款重访仍跳转不可访问排队页，未绕过，过期核对记录继续隐藏；其他最早复查窗口在 11 月 23 日到期。新增 Chase Preferred／Reserve × Apple、Prime × Amex 搜索线索与 Santa Monica Pier、San José 图书馆两项活动来源研究候选，全部未公开：Apple 地区／账户条件待核实；Amazon 旧搜索摘要实际跳转到已结束活动页；码头未来活动费用和预约待确认；San José 官方日历要求反机器人验证，未继续。SFPL 循环生活工作坊官方详情已重访，保留成人和电话预约要求，继续草稿。

本轮仅更新数据和记录，没有代码变更，不重复声称执行早间的测试。发布、保留和有效期检查见 `artifacts/daily-resources/heartbeat-2026-11-20-pm.json`。未操作会员账户、报名、部署或重启 AWS；既有 America/Los_Angeles 08:00／20:00 调度未改。

## 11 月 21 日：家庭艺术与科学活动扩展

新增 Getty Family Programming 与 Berkeley 的 Lawrence Hall of Science，已实跑并发布 27 个场次（Getty 17、Lawrence 10）。当前登记 31 个资源来源，其中 17 个为活动来源；仍是有界日历覆盖，不代表全部城市活动。Getty 只采集当前可见 Upcoming 卡片，不把隐藏的加载更多或往期活动算作已覆盖。Exploratorium 的 robots 请求返回 403，未继续采集或启用该来源。

Getty 免费手作／示范仍需入馆预约、停车另收费；只有明确写明 all-ages 的活动归入全年龄。Lawrence 的含门票活动保留一般门票及会员条件，$5 入馆日不会因为提供免费接驳车而标成免费；感恩节跨日科学活动按明确的每日开放窗口展开，排除 11 月 26 日闭馆日。

新增 13 个测试，总计 113 个爬虫测试（456 项断言）及 typecheck 通过。审查后修复了“无需报名”被误判为必须报名，以及 18+ 年龄限制漏识别／团体人数误作年龄的问题；实际活动重解析结果一致。公开快照现为 713 条资源、359 场活动，接口验证包含新增 27 场且返回 no-store。1,339 条禁止展示档案零泄漏，48 小时活动／7 天人工优惠窗口和精确截止验证通过。

早间完整采集 28/29 个原有来源成功；LAPL 仍因编码的 `/index.php/ar/events/...` 路径未适配而失败，523 条旧档案保留原 fetchedAt，仅 1 条仍在展示窗口。新来源两次定向采集均成功；最终 publish-only 报告的退出码不代表旧来源全部成功。22 条人工优惠未更改 checkedAt，过期 AMC 继续隐藏，919 条 DealNews 线索仍为草稿。完整结果见 `artifacts/daily-resources/heartbeat-2026-11-21-am.json` 和 `docs/audits/2026-11-21-family-science-event-sources.md`。

新来源复用已有 America/Los_Angeles 08:00／20:00 更新任务及自动下架机制。未调整调度、部署或重启 AWS，也未操作账户或报名。

## 11 月 21 日晚间维护

完整更新 31/31 来源成功，采集与发现退出码均为 0。LAPL 恢复成功采集 72 条；没有修改适配器或放宽路径限制。最终公开快照为 759 条资源，其中 404 场活动；Getty 15 场、Lawrence 9 场继续成功刷新。公开投影重建与文件一致，1,440 条禁止展示档案零泄漏，到期、缺货、售罄、取消、关闭报名、消失、冲突与陈旧条目过滤通过；活动 48 小时和人工核对 7 天窗口及 REI 精确截止边界均已检查。

实际重新访问官方条款后刷新 8 条人工优惠：Instacart × PayPal／Mastercard／Peacock、DoorDash 团餐／礼卡／年付升级／Cash App Pay、Walmart+ × Expedia。原金额、期限及资格限制不变；其余 14 条原记录保持原 checkedAt。AMC 条款仍跳转不可访问排队页，未绕过，过期记录继续隐藏。下一批未过期人工记录最早核对窗口于 11 月 24 日晚（当地时间）到期。

新增官方核对记录 `review-costco-instacart`：美国有效 Costco Executive 会员在 Costco 的 Instacart 店铺／Same-Day 渠道，每月一笔合资格满 $150 减 $10；同会员号和平台间共享一次，月末失效、不结转，排除酒类、处方药、礼卡与各项费用，配送依 ZIP／地址。Instacart 美国完整条款与 Costco 官方 FAQ 交叉确认，保留会员费、关联账户和地址条件，没有操作账户或领券。仅新增发布白名单条目及对应 7 天边界测试，未新增自动抓取受限来源。

新增 4 条研究草稿：DashPass × Upside 加油返平台 credit（指定市场／首次奖励限制待核实）、Airbnb × Instacart（满减指定城市待核实，免配送与满减分别保存期限）、SF Rec & Park 女孩排球（11–15 岁收费比赛，不能标全年龄／免费）、Metro Bike Share 日历（实际页面仅有过期场次，不沿用搜索摘要）。DealNews 最新 46 条、累计 939 条线索继续为草稿。

发布及可见性相关 9 个测试、31 项断言通过；新 Costco 发布条目测试先失败、加入白名单后通过。完整采集报告与新增白名单后的 publish-only 报告分别保存在 `artifacts/daily-resources/heartbeat-2026-11-21-pm.json`，避免把重新发布误写为再次完整采集。America/Los_Angeles 08:00／20:00 调度未改；未部署或重启 AWS，未报名、订阅或购买。


## 11 月 22 日新增文化与社区活动来源

新增 Skirball Cultural Center（洛杉矶）和 CuriOdyssey（San Mateo），自动活动来源达到 19 个，所有自动来源共 33 个。它们随已有完整更新命令运行，沿用每天洛杉矶时间 08:00／20:00 的本地任务、48 小时活动复查期限和到期自动下架规则。

Skirball 采集当前页面显示的逐日安排，使用带明确年份的下一页链接作为日历锚点，并检查星期、月份、年份和详情一致；不根据每周规则补出日历没有列出的场次。每次最多读取 12 个不同详情，覆盖亲子艺术、音乐故事、花园活动、社区交流、课程和节庆。闭馆日不生成活动，满额课程只保留档案。课程价格保留整期与材料条件，不当作单次课票价；入馆包含的活动不标为免费。正文及票务区的取消、会员和预约限制均参与检查。

CuriOdyssey 读取当前列表、最多 12 个详情及每项最多一层同站节目说明（相同链接复用），核对可见时间与结构化时间。只保留有官方场地依据的实体活动；闭馆／提前关闭通知不进入活动。Sensory Sunday 明确保留感官需求人群与陪同者的适用条件、提前报名及车辆入园费用；只对主办方明确写明全年龄的项目使用全年龄标签。First Friday Nights 当前详情未注明活动价格，保留“未注明”，不能因适合家庭而推断免费。详情、价格或时间结构变化会失败保留旧数据，旧采集时间不刷新。

本次接入仅更新本地数据与爬虫，未部署 AWS。实时验证与条目数量见 `docs/audits/2026-11-22-cultural-community-event-sources.md`。

本次实跑新增公开 31 个场次（Skirball 28、CuriOdyssey 3），两门满额课程仅保留档案。完整更新 33 源中 32 源成功；NHM 报 `NHM daily calendar structure missing`，其 100 条旧档案保持原采集时间，其中 12 条在有效期内继续展示。最终快照 793 条资源／438 个活动场次。133 项爬虫测试与类型检查通过，localhost API 已读取新快照；人工补充优惠核对时间未修改。最终 publish-only 成功不代表 NHM 抓取恢复，详见本次审计。

## 11 月 22 日晚间维护

完整更新于 2026-11-23T04:04:19.290Z（洛杉矶 11 月 22 日晚）完成，31/33 自动来源成功，采集退出码 1、发现退出码 0。公开快照已写入 772 条资源／417 个活动场次；localhost API 返回 HTTP 200、no-store 且与文件一致。

- NHM 的 robots 与日历均 HTTP 200，但 `#events-data` 显示 “No events match your search”，`events-main-list-day` 日期区块为 0；保留 100 条旧档案的原采集时间，8 条仍在活动期限与 48 小时展示窗口内。
- Presidio 的 robots 与精选日历均 HTTP 200，未排入详情请求，解析 0 条，低于基于前次记录的 6 条下限；保留 28 条旧档案的原采集时间，5 条仍符合展示规则。没有绕过数量保护或将零条结果写成成功刷新。
- 公开投影重建完全一致，1,540 条终止／消失／冲突档案及 1,285 条陈旧档案均未泄漏（两组可重叠）；活动 48 小时、人工补充 7 天、REI 11 月 23 日 23:59 PST 精确截止边界通过。

实际重新打开官方条款并逐项比较后，复核 8 条补充记录：Target／Nike 生日优惠、Amtrak 学生／长者优惠、Metrolink 儿童周末同行、San Diego Food Bank、Discover & Go 与 Miramar 自装物资。金额、资格、限制和期限依据未变，仅更新 checkedAt 和核对证据；其余 15 条补充记录不变。AMC 历史公告可读，但当前促销页仍不可访问，旧 checkedAt 不变，记录继续隐藏。

新增 3 条官方研究草稿：Uber One 年付 × Marriott Silver（继续核对酒店方状态期限及取消条件）、Salesforce Park Winterfest（花环场次 11/23 开放预约，材料和名额有限）、LA Phil 十二月社区音乐会（先到先得，持票不保证座位，停车／最终票务待确认）。它们没有进入公开快照；DealNews 本轮 50 条新线索、累计 1,018 条仍全部为草稿。未修改适配器、调度，未操作账户、领券、报名、部署或重启 AWS。审计：`artifacts/daily-resources/heartbeat-2026-11-22-pm.json`。

## 11 月 23 日音乐与社区活动扩展

新增 `laphil-neighborhood-events` 与 `asian-art-events`，自动活动来源达到 21 个（全部自动来源 35 个）。本次新增公开 11 场：洛杉矶 2 场免费社区音乐会、湾区 9 场艺术／音乐／社区活动。Asian Art 的 3 个共用详情日期冲突场次仅保留档案。未注明年龄或票价的项目继续标为未知，不根据“家庭活动”推断全年龄，不根据“包含在门票内”推断免费入场。

151 项爬虫测试与类型检查通过；完整更新 33/35 源成功，Presidio 零条保护与 LAPL 超时保留旧时间，NHM 恢复。修正后的 Asian Art 定向补跑及重新发布成功，最终公开 780 条资源／425 个活动场次；localhost API 与快照一致。23 条人工补充记录未改核对时间。具体失败、保留状态、排除规则及新来源覆盖边界见 `docs/audits/2026-11-23-music-community-event-sources.md` 和 `artifacts/daily-resources/music-community-2026-11-23.json`。未部署 AWS。

## 11 月 23 日晚间维护

完整更新于 2026-11-24T04:07:47.857Z（洛杉矶 11 月 23 日晚）完成，32/35 来源成功，采集退出码 1、发现退出码 0。公开快照已写入 724 条资源／369 个活动场次；localhost API HTTP 200、no-store，records 与 generatedAt 和文件一致。

- Lawrence 新增 Winter Weeks（2026-12-19 至 2027-01-03），详情页页脚仅有感恩节 11/21–29 开放时段及 11/26 闭馆说明，没有匹配冬季日程。`Lawrence multi-day event needs matching explicit daily hours` 保护生效，未将旧时段套用于新跨年活动。保留 10 条旧档案原时间，7 条符合展示规则。
- Presidio 解析 0 条，低于 6 条下限，保留 28 条旧档案原时间，5 条仍可展示。
- LAPL 列表出现尚未验证的新链接格式 `https://www.lapl.org/event/13100`，当前官方详情通过研究工具亦不可访问。保留路径校验，记录 `Unexpected calendar event URL`；保留 614 条旧档案原时间，15 条仍可展示。

公开投影重建完全一致，1,648 条终止／消失／冲突档案和 1,455 条陈旧档案均排除（两组可重叠）；活动 48 小时与人工优惠 7 天窗口、REI 11/23 23:59 PST 精确到期边界通过。实际重新访问官方条款后复核 Verizon Netflix＋HBO Max、BOA Museums on Us、REI × AllTrails、REI 会员券与 Walmart+ 流媒体共 5 条，资格／金额／期限未变，仅更新 checkedAt 和证据；其余 18 条不变。AMC 当前促销页仍不可访问，核对时间不变且继续隐藏。

新研究草稿：T-Mobile × Pandora 同页续费价格冲突，未公开；T-Mobile × Delta 每月里程选项尚待核对 Picks 成本及合作方条款，未公开。TJPA Winterfest 已复查官方详细日程和其链接的主办方报名页，补记每邮箱最多两票、每人一只花环、候补及材料限制，并按详细页更新电影结束时间；年龄／场次状态仍待核对，保持草稿。DealNews 本轮 50 条新线索、累计 1,111 条全部保持草稿。未修改适配器、调度、账户或部署。审计：`artifacts/daily-resources/heartbeat-2026-11-23-pm.json`。

## 2026-11-24：新增花园与社区活动源

新增 Descanso Gardens 与 Gardens of Golden Gate Park；两次定向实采均成功，共 20 条原始记录、17 条新增公开活动，两个售罄工作坊和一个场地冲突免费日已排除。保留儿童年龄、会员、入园费、预约和陪同成人条件，未知年龄不标全年龄。已纳入既有完整更新任务，活动仍适用 48 小时陈旧隐藏和结束即下架。173 项爬虫测试、类型检查、地区筛选及 localhost API 验证通过。此次只刷新两家新来源，其他来源核对时间和补充优惠保持不变；此前完整更新失败不应被 publish-only 成功覆盖解释。详细记录见 `docs/audits/2026-11-24-garden-community-event-sources.md`。

## 2026-11-24 晚间更新

洛杉矶时间 20:05 启动，完整运行 34/37 来源成功，发现任务成功。Descanso 官网默认入口从月视图切为列表视图，原校验拒绝解析；实际访问官网明确链接的 `/events/month/` 确认月历结构后，仅修正该来源地址。定向重跑成功（11 条），最终有效成功来源为 35/37。Presidio 本轮恢复（14 条）。最终公开 715 条资源，其中 360 条活动；原始档案 2,554 条。完整运行退出码仍为 1，随后 publish-only 的 0 不代表全来源成功。

未恢复来源：Lawrence 冬季活动缺少匹配的每日开放窗口，保留 10 条旧档案原核对时间，6 条仍在展示窗口。LAPL 出现新的 `/es/events/la-care-and-blue-shield-community-resource-center` 路径，官方详情可读，但西语路径和对应结构尚未完成适配；保留 614 条旧档案原时间，当前 0 条符合公开规则。未放宽日期／路径验证。

公开投影与 localhost API 完全一致，HTTP 200/no-store；1,851 条终止／消失／冲突档案及 1,627 条陈旧档案排除（可重叠），活动 48 小时、补充优惠 7 天、精确到期与 LA／湾区筛选检查通过。23 条人工优惠均未刷新；AMC 当前页仍不可访问且隐藏，REI 假日优惠已过期并隐藏。来源地址修正通过原有 22 项解析测试／50 次断言及类型检查。

新增研究草稿：Lyft × United 前两程折扣及新用户里程（完整合作条款无可读正文，资格／地区／期限未完整核实）；Huntington 蜂鸟自然活动（入园费、分场时间、天气限制）；SFMOMA 十二月免费风筝与家庭建筑手作（活动免费不等于馆内展览免费，亲子不自动标全年龄）。DealNews 本轮 50 条线索、累计 1,202 条保持草稿。未操作账户、领券、报名、部署或 AWS，调度未改。完整逐源结果与修复报告：`artifacts/daily-resources/heartbeat-2026-11-24-pm.json`。

## 2026-11-25 早间更新

本次实际采集于洛杉矶时间 09:35 启动，09:41 完成；调度设置仍为 08:00／20:00。完整运行 34/37 来源成功、发现任务成功。Descanso 月视图入口与 Presidio 均正常。LA Phil 初次返回 `LA Phil structured event date/identity conflict`，保留 2 条旧档案原时间；随后只读诊断中的 Lancaster 12/5 13:00 PST 与 Compton 12/11 19:00 PST 均与结构化 UTC 时间一致，未修改校验规则，定向重跑成功 2 条。首次冲突根因未确定，完整失败报告保留。最终有效成功来源为 35/37；publish-only 的退出码 0 不代表全来源成功。

最终公开 717 条资源／362 条活动，原始档案 2,583 条。Lawrence 仍缺少匹配冬季活动的每日开放窗口，10 条旧档案保持原核对时间，6 条暂在 48 小时窗口内；LAPL 仍出现未适配的 `/es/events/la-care-and-blue-shield-community-resource-center` 路径，614 条旧档案保持原时间，0 条符合公开规则。

公开投影及 localhost API 完全一致（HTTP 200、no-store），1,885 条终止／消失／冲突档案、1,627 条陈旧档案排除，两组可重叠。活动 48 小时、人工优惠 7 天、精确到期与 LA／湾区筛选通过。23 条人工优惠完全未变；AMC 当前页不可访问，保持隐藏；已过期 REI 假日优惠保持隐藏。

新增研究草稿：Chase × Peloton 每月会员抵扣，新旧持卡人资格表述不一致，未公开；LA County Library 十二月冬季科学与手作线索，官方详情访问返回 403／不可读取，未根据搜索摘要公开。SJPL 详情未能读取，不绕过验证。DealNews 本轮 48 条线索、累计 1,246 条全部保持草稿。未修改适配器、账户、领券、报名、部署、AWS 或调度。完整逐源结果、失败保留检查和 LA Phil 诊断记录：`artifacts/daily-resources/heartbeat-2026-11-25-am.json`。

## 2026-11-25：新增艺术与创作活动爬虫

新增 LACMA 与 SFMOMA 两个官方日历，自动活动来源增至 25 个（全部自动来源 39 个）。本次两源实采 22 条，新公开 20 条：洛杉矶 12 条、湾区 8 条，其中 5 条活动免费。包括免费艺术创作、馆内导览、电影、手作市集、社区开幕、风筝制作与礼物创作。只在官方明确说明时标全年龄；“会员免费”不等于“仅限会员”，“活动免费”不等于全馆展览免费。保留 21+、同行宾客与分项活动适龄说明。

SFMOMA Member Party 已售罄，未公开；Family Studio 建筑手作的可见教室与结构化 VirtualLocation 冲突，保留档案并隔离；Parol 共用多日期页和场外 FOG 不在本适配器已验证范围内。爬虫遵守 robots、主机白名单与限速，每源最多 12 个详情，已纳入既有每日洛杉矶时间 08:00／20:00 完整更新。48 小时陈旧隐藏和到期下架验证通过。

194 项爬虫测试／729 次断言、类型检查通过；公开投影、LA／湾区与免费筛选、localhost API 200/no-store 和浏览器页面已核对。最终本地快照 744 条资源／388 条活动。24 条人工补充优惠和其他源原始数据／核对时间未改；既有 reconciliation 仅重新排列了 26 条食物记录的派生 upcomingEvents，事件内容未变。本次没有重新核对人工优惠。

此前完整更新的 34/37 成功结果已保留在审计中：CuriOdyssey 节目链接结构变化、Lawrence 冬季每日时段缺失、LAPL HTTP 403 仍是原有失败；随后两个新源成功和 publish-only 退出 0 不代表全量来源成功。未部署或重启 AWS。详情：`docs/audits/2026-11-25-art-making-event-sources.md`；机器审计：`artifacts/daily-resources/art-making-2026-11-25.json`。

## 2026-11-26 早间更新

完整更新于洛杉矶时间 08:03 启动、08:10 完成，37/39 来源成功，采集退出码 1、发现退出码 0。LAPL 恢复，新增采集 72 条；LACMA、SFMOMA 和 Oakland 均正常。最终公开快照 816 条资源／459 条活动，原始档案 2,838 条。localhost API HTTP 200、no-store，records 和 generatedAt 与快照一致。

CuriOdyssey 仍报 `CuriOdyssey program link structure changed`：此前诊断确认冬季观鸟活动出现两条 Blackbaud RSVP 链接，超出单个官方节目说明链接的适配边界；本次未跟随外部报名或放宽主机限制。保留 3 条旧记录的 11/25 17:36 UTC 核对时间，3 条暂在 48 小时窗口内。Lawrence 仍缺少匹配冬季跨日活动的每日开放时段；10 条旧档案保留原时间，均已超出展示窗口，公开 0 条。

本次实际读取 Shutterfly 公开合作页完整条款、美国 FAQ 和当前 Costco Photo 页，新增 Costco × Shutterfly 补充优惠：合资格正价商品减 51%（支付原价 49%），折后税前满 $30 的美国境内经济配送免费。保留有效美国会员、账户关联、每会员号最多 3 个账户、商品／配送排除项、不能叠加及主办方可变更条件。未列商家截止日期；内部 7 天复核窗口单独计算。未操作账户、上传照片或下单，未宣称个人已符合资格。

原有 24 条人工优惠完全未变；未来 48 小时内没有新条目达到 7 天窗口。AMC 当前页仍不可读取，旧核对时间不变并保持隐藏；已过期 REI 优惠保持隐藏。新增优惠需重新加载发布白名单，因此完整运行报告保留后执行 publish-only；其退出码 0 不代表 39 源全部成功。

公开投影精确重建、活动 48 小时／人工 7 天窗口、结束时刻、地区筛选和终止状态检查通过。2,040 条终止／消失／冲突记录、1,818 条陈旧记录均已排除，两组可能重叠。发布测试 4 项／16 断言及类型检查通过。

新增 2 条 Exploratorium 草稿：Storytime Glow 同页推荐年龄 4–8 与 6–10 冲突；Glow Festival 的周日 11 点开始与通用会员专场入场窗口需核对。两者均不因亲子文案标为全年龄，也不把含入馆门票的活动当成无条件免费。重新访问 T-Mobile × AAA 官方 FAQ，补充套餐／企业账户限制，仍待加州俱乐部条件确认，保持草稿。DealNews 本轮 49 条、累计 1,339 条线索保持未核实草稿。

完整逐源结果、失败保留时间和验证记录：`artifacts/daily-resources/heartbeat-2026-11-26-am.json`。未部署、重启 AWS、领券、报名或修改调度，仍按 America/Los_Angeles 每日 08:00／20:00。

## 2026-11-26 17:22 手动刷新

按用户“更新爬虫”请求，洛杉矶时间 17:15 启动完整更新，17:22 完成。37/39 来源成功；公开快照 872 条资源／515 条活动，比早间净增 56 条。LA County Library 采集 210 条（早间 152 条），LAPL 72 条；DealNews 本轮 50 条、累计 1,387 条均保持待核实草稿。

CuriOdyssey 节目链接结构变化与 Lawrence 冬季跨日活动缺少每日时段仍未解决；分别保留 3／10 条旧档案及原核对时间，其中 3／0 条符合公开规则。完整命令退出码 1 如实保留。公开投影重建一致，2,049 条终止／消失／冲突及 1,822 条陈旧记录排除（两组可重叠）；48 小时活动窗口、7 天人工核对窗口和精确结束时刻检查通过。25 条人工优惠完全未改，未刷新 checkedAt。localhost API 200/no-store，内容及生成时间与快照完全一致。未改适配器、调度或其他板块，未部署或重启 AWS。审计：`artifacts/daily-resources/manual-refresh-2026-11-27T01-15-42-260Z.json`（文件名为 UTC 时间）。

## 2026-11-26 20:08 更新核验

接续 20:01 已运行的完整更新，20:08 完成；37/39 来源成功，采集退出码 1、发现退出码 0。公开 869 条资源／512 条活动，原始档案 2,912 条；DealNews 本轮 50 条、累计 1,410 条线索仍为未核实草稿。

CuriOdyssey 仍报节目链接结构变化，保留 3 条旧记录及原采集时间，暂在 48 小时窗口内；Lawrence 仍缺少冬季跨日活动的明确每日时段，保留 10 条旧档案且公开 0 条。未放宽结构、主机或 robots 限制。

重新访问 Instacart 官方条款，并核对 Peacock／Costco 官方 FAQ，更新 PayPal、Mastercard、Peacock、Costco Executive 四项人工记录的 checkedAt；金额、资格、地区、期限及账户条件保留。Walmart Expedia 虽读取条款与 FAQ，本次未完整重证美国账单地址条件，核对时间不变；其余共 21 条人工记录不变。未操作会员账户或领取。

公开投影精确重建，2,061 条终止／消失／冲突记录及 1,844 条陈旧记录均已排除（两组可重叠），活动 48 小时与人工 7 天窗口检查通过。发布测试 4 项／16 断言通过；localhost API 200/no-store，records 与 generatedAt 完全匹配。未改适配器或调度、未部署或重启 AWS。审计：`artifacts/daily-resources/manual-refresh-2026-11-27T04-01-15-937Z.json`。

### 圣地亚哥活动与精简卡片（2026-11-26）

新增 `fleet-events`，自动来源共 40 个。采集 Fleet Science Center 当前列表及最多 12 个同域节目详情，每节目最多 3 个官网明确列出的未来馆内场次；不推算重复日期。可见月份／日期／时段必须与页面嵌入的含年份 Google、Outlook 日历值一致，仅解析这些链接参数，不访问外部日历、票务或会员账户。日期、标题或结构不一致时失败并保留旧核对时间。

首批实采 16 个场次、8 个节目，含天文、音乐、December Nights、长者讲座及无障碍友好早场，仅代表该馆当前公开日历。午夜至 23:59 的全天占位保留为日期，不冒充开放时间；65+、会员折扣、入馆票及同行宾客条件保留，亲子文案不推断全年龄。场外 Caffe Calabria 节目不纳入该馆范围；嵌套的场外天文台参观年龄限制也不套用到馆内活动。

San Diego Public Library 官方日历域名的 robots 返回 HTTP 403，未启用；The Nat 公共日历依赖的 `/tools/packages/calendar/default_sort.php` 被 robots 禁止，未请求该路径。两者不计为已接入来源。新增来源随既有 America/Los_Angeles 每天 08:00／20:00 完整更新运行，适用活动 48 小时陈旧隐藏和到期自动下架。

活动卡片默认仅显示标题、地区／主题、地点、结构化时间、费用类别及必要预约提示；优惠卡保留优惠概要、截止日期和资格待确认提示。完整条件、年龄、原文时段说明、核对时间和领取／报名入口放入「展开详情」。来源链接始终可见，免责声明仍仅在页面底部集中显示。空活动列表注明当前已收录范围有限，不将零结果解释为当地没有活动。

完整更新于洛杉矶时间 23:34 启动、23:41 完成，38/40 来源成功，采集退出码 1、发现退出码 0。公开快照 885 条资源／528 个活动场次，圣地亚哥 16 场；localhost API HTTP 200、no-store，records 与 generatedAt 与文件一致。2,067 条终止／冲突／消失记录及 1,851 条陈旧记录被排除（可重叠）；活动 48 小时、人工核对 7 天及精确到期规则检查通过，25 条人工优惠未修改。

CuriOdyssey 节目链接结构变化，保留 3 条旧档案原核对时间，当前 3 条仍在展示窗口；Lawrence 多日活动缺少匹配每日时段，保留 10 条旧档案原时间，公开 0 条。DealNews 本轮 50 条、累计 1,414 条仍为未核实草稿。203 项爬虫测试、2 项主题筛选测试及类型检查通过；浏览器确认收起／展开、来源链接、空状态及圣地亚哥 16 场展示。未运行 Playwright CLI 端到端套件；使用浏览器实际交互检查。无部署、AWS 重启或账户操作。机器审计：`artifacts/daily-resources/san-diego-2026-11-27T07-34-35-081Z.json`；候选访问边界：`artifacts/daily-resources/san-diego-source-validation-2026-11-26.json`。

页面顶部显示本次采集档案的完成时间（洛杉矶时区）。仅重新发布快照沿用档案时间。旧版快照回退至已采集记录的最近采集时间。每张卡片仍保留自己的核对时间。

日常卡片按界面语言呈现标题和说明。已校对词条按原文精确匹配。其余公开条目通过服务端已有的 `GOOGLE_TRANSLATE_API_KEY` 使用 [Google Cloud Translation](https://cloud.google.com/translate) 按需翻译。标题进入视口时请求，展开后请求费用、资格、日程及参加说明。原始地址和官方链接保留用于导航。服务不可用时可读原文并重试；同一进程按原文与目标语言复用译文。

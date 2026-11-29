# 更新日志

## 2026-11-26

* **首页改造：banner 轮播 + 去大时钟 + 视频迁预览页 + 波浪/公告/统计卡/资料卡 + 歌词移入播放器**——按站长逐项要求落地：
  * **Banner**：`.home-banner` 全宽 55vh，4 层交叉淡入（1500ms）+ Ken Burns（scale 1.03→1.13 / 7500ms），6s 一轮；点图或回车切下一张（320ms 快速淡入，点完重置自动计时；按下抬起位移 >12px 判为滑动不切）。图池跟主题走：角色主题用素材包，普通主题优先用后台「首页轮播」相册（≥2 张取前 4），没有则回落静态列表。
  * **去大时钟**：时钟 HUD、扫描线、毫秒、秒位脉冲全删；`updateClock` 改为 30 秒一次的日期/问候/今日印记驱动。
  * **视频迁 `/blog/`**：新增 `PAGE_MODULES.blog`，补 `startPageVideo`/`stopPageVideo`（原首页版本没有 destroy，pjax 离页后会继续出声）；搜索「视频」改跳预览页，后台开关改「预览页视频」。
  * **底部波浪**：四层 SVG 视差（9/13/19/26s），填页面底色。波长 176 用户单位、位移 -176 才无缝（-88 是半个波，每次循环波峰变波谷）；`viewBox` 必须 `0 20 150 32`。自定义背景与复古四主题不显示。
  * **公告条**：后台「外观 → 站点公告」发布，首页 banner 下方可关闭窄条，关闭状态按公告文本记忆，换内容重新出现。
  * **站点统计卡**：hero 右列小卡（6 项 + 600ms 上滚）；关于页 8 格改为独立小卡。
  * **手机端隐藏统计卡**：≤640px 整卡不显示（参考站 Mizuki 手机端整条侧栏都不渲染）——窄屏六项是单列六行，会把「最新随笔/快捷入口」压到第二屏；数据在 /docs/ 关于页小卡仍可看。纯 CSS 媒体查询，641~900 横屏/平板仍横排两张卡；同段把原 560 堆叠断点上移到 640。
  * **留白收口（横竖版）**：①桌面把「最新随笔 / 快捷入口」并进 hero 左列——`.hero-section` 改 `grid-template-areas: "main side" / "lower side"`，右列侧栏跨两行并 `sticky top:96px`；原来左列只有 137px、侧栏 745px，下方空出约 600px 纯白，现在两列高度对齐（左约 684 / 右约 625），首页总高 1750→1379px，滚动时资料卡跟手。②统计卡改 2 列 ×3 行（高 270→150）。③手机端：资料卡改横排紧凑卡（头像 78px 在左，高 321→102，顺带修掉 181px 窄卡）、banner 46vh→38vh、快捷磁贴 84→72、问候区两段 margin 收紧，手机首页总高 1593→1285px。全部 CSS + 首页 markup 改动，`check-code` 五步过；1280/960/700/641/390 逐档量过无横向溢出，sticky 实测滚动后 sideTop 恒 96。
  * **个人资料卡**：超管用户名 + 站长头像 + 寄语签名 + GitHub（项目地址），B站/其他链接后台填了才显示。
  * **登录卡改左右排版**：卡片 `min(780px, 94vw)` 两列，左品牌栏（居中字标 YHUO + 主题色渐变底 + 纯 CSS 装饰圆环，按站长要求「左边简洁不要介绍」，不放标语与模块清单）+ 右表单；表单侧把动态的 `#loginSub` 升为标题，桌面隐藏重复的 `.login-logo`；≤720px 品牌栏退场、回单列居中卡片原形态。登录卡是八页外壳，markup 八页同步（脚本替换），`check-code` 步骤[4] 比对通过。
  * **后台图片管理修「全选」口径**：在相册视图里点「全选」此前会选中全站所有照片（旧 handler 只按搜索词过滤、漏了相册筛选）——现在只选当前可见条目（搜索词 + 相册筛选），`renderList` 与全选共用 `visibleItems()` 一份口径；顺带修快路径勾选不同步（复用卡片时只切 `display`，`.sel` 不打勾，导致「批量计数变 N 但卡片没勾」）。实测：TestAlbum 视图 2 张 → 全选=2（修前 96）；搜索「3」11 条 → 全选=11；全部图片 → 全选=96。
  * **后台修「每张图显示两份」**：静态媒体同步的「先查后写」在 D1 上不原子——同时开两个后台标签页各跑一轮，同一批图被导了两份（实测 93 条里 20 个重复标题）。修：`/api/admin/import` 改 `INSERT … WHERE NOT EXISTS` 单语句原子判定，被抢先的一侧删掉刚写的 KV 孤儿并计入 skipped；新增 `POST /api/admin/dedupe` 清存量（每标题保留最早一条），列表工具区在检测到重复时显示「清理重复项 (n)」（按住 1.5s 确认）。实测：并发两发同名导入 → imported 1 / skipped 1、库里仍 1 行；本地 20 条重复清理后 73 条全唯一、按钮自动隐藏。
  * **预览页视频改「只剩片名 + 悬停小窗」**：`/blog/` 不再有任何播放器（页面里连 `<video>` 都没有，卡片只剩 ~146px 高的片名清单）；hover 片名 150ms 弹 300px 小卡静音循环（同后台视频行，clamp 视口、离开即收），**点击不展开任何东西**（触屏点片名把同一个小窗固定在底部弹出、再点收起）；主题过滤后清单重渲染，后台 seq/single/random 现在只决定清单呈现（single 只留指定那条 / random 打乱）。
  * **修「云端删掉的媒体又自己回来」**：不是 git 的问题——后台每次打开都会跑静态媒体自动同步（按 `images/denia/aemeath/music/video` 清单补库里没有的文件），后台删过的条目没有留痕，就被清单原样重新导入（连相册一起回来了）。现在删除会写 `media_deleted` 墓碑（type+title），`/api/admin/import` 遇到墓碑直接跳过；手动上传同名文件会清墓碑（有意恢复），想批量恢复也可在 D1 删掉对应墓碑行。实测：删 `1` → 再导入同名 → `imported 0 / skipped ["1"]`、库里保持 72 条；上传同名后墓碑清空。
  * **资料卡头像可单独自定义**：后台「外观 → 个人资料卡 → 上传专属头像」（JPG/PNG/GIF/WebP，≤4MB）——只喂首页右侧那张卡，跟「我的」页与留言板的管理员头像互不影响；不上传时自动回落管理员头像（`/api/settings` 优先级 `profile_avatar` → `admin_avatar` → 超管 `avatar_key`）。存储走 KV `profile/` 前缀 + site_settings `profile_avatar`，换图删旧、清除即回落；后台同卡片带圆形预览 +「上传专属头像」/「恢复默认」（危险操作走按住 1.5s 确认）。
  * **歌词移入播放器**：播放时歌词覆盖迷你条歌名位置、暂停回歌名。两个坑：切歌 `textContent` 会清空子节点（用 `.mini-title-wrap` 隔离）；`.lyric-line` 的 17px/1.5 与歌名 13px/1.6 不同导致上下留白不一致（改 inherit + grid 同格叠放）。
  * 接口：`/api/settings` 新增 `announce`/`siteAdmin`/`profile`；site_settings 新键 `announce`/`profile_config`。外观页（含新公告与资料卡）仍为超管专属。
  * 测试坑：批量删 CSS 段漏删一个 `@media` 闭合括号，其后 6000 行被套进媒体查询（多处样式静默失效）；wrangler 换指纹必须改前 8 位。

## 2026-11-25

* **进站门屏改回首访语义（站长「这个界面能不能改成第一次进入网站显示」）**——门屏从 2026-10-14 的「每次落到 / 都演」改回「首次进入显示」：八页 head 首帧判定增加 localStorage `yhuoGateSeenV1`，只有根路径 + 无 hash + 未看过才打 `html.gate-pending`；common.js 门屏段在 teardown（点「开始探索」/点卡内链接/pjax 离开首页）时写标记，后续整页回访、刷新、新标签、pjax 回首页都不再重演。`?gate=1` 可强制重看（调试/截图用）。连带修两处：①强制模式只在本次加载生效，teardown 后 `gateForce` 复位，避免 pjax 回首页继续重演；②首访结束后 pjax 回首页会清掉 innerHTML 重插的 `.home-gate` 克隆，避免无门控 fixed 浮层盖住真首页（坑 44 同族）。八页 head 同步；check-code 五步过。

* **首页改版尝试回退（站长「怎么看也不像之前的风格」→「回退到没改动」）**——本地曾提交 `9c2f751`（首页去时钟、视频搬 `/blog/`），并另做一版独立编辑式原型；站长认为脱离原有主题/组件语言，决定整体回退。`git reset --hard 5b8ccb9` 撤销本地提交并与 origin 同步：首页恢复大时钟+首页视频，`/blog/` 恢复原预览页，`原型/首页重构/` 删除、8899 预览服务停止。线上即 `5b8ccb9`（该改版从未推送，线上首页未受影响）。后续首页改动原则：只动结构与顺序，保留胶囊导航、主题色、气泡/立绘、白卡、weather/quote chips、歌词条。

## 2026-11-12

* **ReactBits 交互整合第一批 + /lab/ 效果实验室（站长「能加的尽量都加上去」）**——把 ReactBits 五类 218 个组件筛完后，按站内零依赖方式做了 49 个效果的独立页 `/lab/`（不接八页外壳、不进导航、`noindex`，6 组：全局质感/AI/首页相册/列表导航/卡片文字/主题背景），并把其中 10 个低风险效果接进正式页面：AI 思考态点阵波 + 三行轨迹 + 秒表（替换三点跳动）、听写麦克风胶囊（EQ + 计时）、留言板管理员移动端左滑删除（桌面保留删除钮）、课表提前量/每节时长拖动改值（ScrubField）+ 开关按压形变、文档阅读层上下缘渐进模糊、后台存储/用量条液面波、首页快捷入口指针光斑、问候语高光扫过。需要改布局/重做相册视图/动桌面导航的效果（ScrollExpand、HalftoneReveal、ChromaGrid、Masonry、StickerPeel、GooeyNav/PillNav、LineSidebar/AnimatedList 等）仍只留在 lab。**测试坑**：本地 wrangler 指纹钉 git HEAD，改 assets 后同 URL 吃 immutable 缓存——本次用 `--binding CF_PAGES_COMMIT_SHA=20261102f` 重启换指纹后复验。check-code 五步过。

## 2026-11-02

* **停用外部定时任务，取消自动备份（站长「我已经关闭了这个计划我不需要这个功能了」）**——站长关闭 cron-job.org 的定时任务，课表提醒不再自动发送；同日拍板「不要自动备份这个功能」，只保留后台手动备份。代码侧：`/api/schedule/tick` 撤掉每日备份搭车调用（`maybeRunDailyBackup` 一并移除），`functions/lib/backup.js` 仅保留 `runBackupNow` 供后台「立即备份」使用；`backup:lastdate` 由手动备份写入，`/api/health` 的 `backupLastDate` 照旧可看最近一次备份日期。界面文案：后台「邮件」页课表提醒段标注已停用、「状态」页备份卡改「手动备份」、状态页/关于页健康灯「每日备份」改名「数据备份」、公开工程亮点与路线图同步去掉「每日自动备份」表述。**接口与后台课表提醒 UI 保留但默认不再自动运行**，将来恢复按部署说明 §2 重配外部 cron。check-code 五步过。

## 2026-10-24

* **窄屏抽屉导航滑动指示器（站长发抽屉截图「窄屏状态这个能不能也改成那样」）**——aside.sidenav 抽屉的 active 高亮从逐行换底色改为一颗胶囊垫滑行，机制同 GlideSelect 滑垫：transform 合成器动画 220ms 同条贝塞尔、按 active 行 offsetTop/offsetHeight 定位（普通管理员 data-super-nav 行隐藏的行位偏移天然正确）、变行才写 DOM。切页时垫子从旧行滑到新行；**悬停其他行垫子半透明预览滑过去（peek）**、离开滑回 active 行；**active 行文字反色由 .lit 跟随垫子**——初版 peek 时误把悬停行文字也反色（浅垫上白字对比度不足，回归截图抓到），修正为反色只跟实心垫走、预览态文字保持深色。实现：#drawerNav 末位加 .drawer-ind（:nth-child 入场级联不受影响，层级 z-index 垫底）、按钮原生 hover 底色退役由垫子接管、量取依赖抽屉可见故开抽屉免动画直落+切页滑行双路径兜底。桌面顶栏 pill 导航未动（后续可选同款）。实测（真实鼠标 cua.move 全链路）：开抽屉垫子精确对位 active 行（0.22s 过渡）、peek 垫滑至悬停行且文字保持深色可读、离开滑回 home 且反色恢复、切页滑行+lit 跟随、Esc/点遮罩收起回归。**测试坑**：IAB 合成事件后浏览器会在真实光标位置补发 pointer 事件与合成序列交叠（垫子被拽去别的行、.lit 被清），交互验证须用 cua.move 真实鼠标路径；剪裁截图疑似触发 resize 关 gs 菜单（全视口截图正常）。**上线首日站长实报「概览行文字不可见」（深垫上深字）——动画时钟冻结病：IAB/手机省电节流让 CSS 动画时钟停走，入场动画 backwards 填充把 active 行 opacity 锁死在 from 帧 0（本地 IAB 复现实锤：animationState=running 2 秒不推进、opacity 恒 0；与 2026-10-16 九相册揭示壳「时钟冻结卡 from 帧」同病）**——修：开抽屉 1.2s 后（最晚条目 ≈886ms 收尾）给 #drawerNav 加 .drawer-anim-done 强制 `animation: none` 直出终态，关抽屉摘类让下次级联重播照旧（非冻结环境 1.2s 时动画早已自然结束零感知）；实测两条路径：冻结场景兜底类直出可见（确定性 CSS）、正常场景 opacity 全程 1 零感知、收起重开兜底类正确摘挂。check-code 五步过。已推送

* **相册操作菜单换壳 GlideSelect（站长看完丝滑分析后拍板④「同类归一」，本批为盘点建议的第④项）**——侧栏相册 ⋯ 从 `.as-more` 幽灵钮（22px、悬停显现、触屏下 opacity:0 不可发现）+ 自绘 `.album-menu` 弹层，整体改为 makeGlideSelect：滑行高亮垫/按住刷选/键盘全套（方向键/首字母 typeahead）/reduced-motion 直达与图片卡菜单同一组件同一份代码。四动作（重命名/上移/下移/解散相册）与撤销 toast 链路原样保留——旧 openAlbumMenu/closeAlbumMenu 与 .album-menu 样式整段退役，动作用新增 `albumMenuOptions(name)` 选项工厂按相册现算：边界项不显示上移/下移（与旧逻辑同守卫）、位置 tag「n/总数」与图片卡菜单同规约、解散仍走 ask 危险确认。细节：chip 小号 22px 行内不撑高、安静底色（默认透明 55% 透明度，悬停/打开/聚焦才显 chip 底+描边——触屏可发现性比旧幽灵钮好）、active 反色行用半透白 chip（同 .as-count 配方）、纯 ⋯ chip 不配箭头、host click stopPropagation 防误触行的筛选/批量移入。实测（真实浏览器）：5 相册 5 chip 全装配（22×22）、首相册无「上移」/末相册无「下移」、tag 1/5 与 5/5 正确、chip 点击不切筛选（active 不变）、重命名 ask 弹窗带输入框正常、菜单开合/Esc 回归；切相册性能无回退（7.5~38.8ms，快路径含侧栏重建 5 个 gs 实例）。测试坑：剪裁截图疑似触发 resize 走「缩放防抖即关」，gs 菜单截图用全视口；状态目录清理后重跑要重新 setup+等同步。check-code 五步过。已推送

* **相册切换卡顿修复（站长「各个相册之间切换卡顿严重」）**——`renderList` 加数据指纹快路径：数据没变（只切相册/搜索）时不再整页重建，按 id 显隐既有卡片（DOM/图片/每卡 GlideSelect 菜单全复用）。旧路径每次切换全量重建 73~96 卡：DOM 重建 + 每卡 GlideSelect 菜单 DOM + 缩略图重挂解码 + 跑马灯逐卡「读 scrollWidth→写样式」交错强制回流，本地实测每次切换同步阻塞 11~98ms 且累积 2×98ms longtask，96 卡实机更重=卡顿主源；快路径 1~19ms、longtask 归零（73 卡同协议前后对比：26.8/38.5/11.1/97.2ms → 1.4/18.7/9.6/9.4ms）。数据指纹含 id|title|album（图片）/has_lrc|has_cover（音乐视频），上传/删除/排序/改名/归属/歌词封面变更自动回落全量重建，行为不变。连带三处：①跑马灯测量两阶段化（先全量读差值再统一写，重建回流 73 次→1 次）；②「归属相册」onPick 成功后补 `renderList()`——旧链路只刷侧栏、不重建列表，菜单 DOM 的「当前」tag 是渲染时烙进去的，改归属后重开菜单仍显示旧归属（回归实测抓到的既有问题，顺手修）；③排序把手改始终装配+筛选态内联隐藏（快路径需要能跟平显隐；网格 CSS 本就隐藏不影响观感）+ 省掉逐项 `arr.indexOf` 的 O(n²)。实测（真实浏览器）：筛选计数正确（达妮娅·官方=14、全部图片=73）、改归属后菜单「当前」正确跟随且侧栏计数同步、开合回归。check-code 五步过。已推送

* **⋯ 菜单文字溢出修复（站长发菜单截图「看出来什么问题了吗」→「我是让你看这个菜单的文字显示有没有问题」）**——⋯ GlideSelect 菜单盒固定 176px（menuWidth 原版默认），但 `.gs-list` 的 grid 列轨道按 max-content 取尺寸、行内容超宽时整行撑出菜单盒：实测最宽行内容 200.5px（icon 13 + 「归属相册：达妮娅 · 表情包」文本 141.5 + 隐藏勾选符占位 12 + gap×3 24 + 行 padding 18）> 176px——「当前」/「n/N」标签右缘压在菜单边框上、最长行文字顶缘（站长机字体度量更宽时被圆角直接裁掉）。**纯 CSS 两行**：①`.gs-menu` 宽度固定改 `fit-content` 自适应内容——min-width 取 menuWidth 传参（语义从「固定宽」变「最小宽」保底，原版默认 176 仍是下限）、max-width 300 封顶沿用，placeMenu 按实际 offsetWidth 摆位不受影响；②`.gs-list` 补 `grid-template-columns: minmax(0, 1fr)`——超过 300px 的超长行在菜单内走 `.gs-tx` 既有 ellipsis 兜底，不再戳出边框。实测（真实浏览器）：菜单 176→209.8px、12 行全部在盒内零截断、「当前」/「1/73」标签右缘回到 padding 内（修前 176.2 > 菜单 176 出界）；50 字相册名触发 300px 封顶+行内省略号；开合/Esc 回归。check-code 五步过。本地提交未推送

* **图片卡 ⋯ 角标「黑色观感违和」修复三连（站长发截图「图片管理界面的图片更多按钮是黑色观感很违和」）**——①**配色回归组件 token**：钮身从无差别深墨 rgba(0,0,0,.55)+白点（2026-10-16「为什么是透明的」定版，当时以为钮压在图片上）改回 GlideSelect 组件同款主题 token：`var(--chip)` 底 + `var(--fg)` 点（浅 #f3e9e8/#1b1c1e、深 #241b26/#f5f0f2 自动跟随），不透明性质保留（半透底压缩略图仍透图），加 `inset 0 0 0 1px var(--border)` 发丝描边 + 0 1px 4px 浅阴影保层次；悬停/开启态改组件同款 `color-mix(in srgb, var(--fg) 12%, var(--chip))`。违和根源：6e44c9a 起角标锚**整卡**右下、恒悬在信息区上（不在图上），深墨与浅色信息区相冲。②**圆点补显（隐藏 bug 实锤）**：放大站长截图+本地实锤——角标自 GlideSelect 化（635724e）起**从没显示出过 ⋯ 圆点**：`.ic-ov .row-actions span{display:none}`（隐藏旧按钮文字的老规则）把 chip 钮内装图标的 `.gs-lbl` span 一并连坐（svg 实测 0×0，线上一直是无圆点的空方块；ac1399a 只豁免了宿主 span.gs，漏了钮内层）。补 `.img-grid .ic-ov .row-actions .gs-lbl { display:inline-flex }` 豁免；`.gs-chev` 显式 `display:none` 定版「⋯ 纯图标 chip 不配箭头」（makeGlideSelect 的 JS 条件在 chipContent 非空时并不内联隐藏它，此前全靠旧规则误伤才没露出来）。chip 随之 28×28→34×28（圆点 14px + 通用行钮 padding 5px 10px，尺寸机制与历史一致）。③**meta 日期避让**：站长截图里「尺寸 · 日期」行钻进角标底下（角标左缘距卡右 6+34=40px，meta 内容右缘原只到 11px）——`.ic-info .meta` 补 `padding-right:33px`（11+33=44 > 40，净缝 4px），超长仍走省略号。实测（本地一次性 wrangler 8811 独立 `--persist-to` 状态目录 + 真实浏览器，76 卡全量断言）：浅色 chip #f3e9e8/点 #1b1c1e/描边 #ecd9da、深色 #241b26/#f5f0f2/#3a2d3c、净缝全 4px、圆点 svg 14×14、开启态 color-mix(srgb .851/.817/.815)、菜单 11 行开合/Esc 关/portal 全回归、浅深两态特写截图目验。**测试坑（坑 31 变体）**：本地 wrangler 指纹钉 git HEAD，未提交改动同 URL 照吃 immutable 缓存——先热替换 link href cache-bust 验 CSS，提交+重启换指纹后终验。check-code 五步过。本地提交未推送

## 2026-10-20

* **脚本库服务端（Sprout Pro 在线脚本，按 `AF/sprout-pro-signing/服务端提示词.md` 契约实现）**——给 App 提供签名脚本的只读分发，同时让网站在 KV 被改的情况下也装不进未签名脚本。①只读接口：新增 `functions/api/scripts/index.js`（清单，按 name 升序，只下发元数据完整条目）与 `functions/api/scripts/[name].js`（原文，`text/plain; charset=utf-8` + `ETag "<sha256>"` + `Cache-Control: no-cache` + `If-None-Match` 304 + `nosniff`/CSP `default-src 'none'`；不存在/元数据残缺/未签名一律 404）；两者都要求 `X-Sprout-Token === SCRIPTS_TOKEN`（固定时间比较），未配置 `SCRIPTS_TOKEN` 一律 503（fail closed）；`scripts/` 没有加入 `/media/[[key]].js` 的 ALLOWED 前缀，绕不过鉴权。②签名公共库 `functions/lib/scripts.js`：文件名规则、512KB 上限、严格 UTF-8（NUL 拒绝）、SHA-256、固定字段顺序的 payload；**关键实现点=Node 产出的 ECDSA DER 签名必须先转 WebCrypto 要的 raw r||s（P-256 固定 64 字节）再 `crypto.subtle.verify`，直接喂 DER 验签恒 false**（已用 `sample/monitor.sh` + `.sig` 实测）。③管理接口：`functions/api/admin/scripts/index.js` 上传/列表、`[name].js` 删除；multipart 字段 `file`+`sig`+`description`+`version`+`keyId`；上传按「文件名→大小→严格 UTF-8→SHA-256/payload→ECDSA 验签→写 KV」顺序，验签失败绝不落 KV；`description` 逐字节保留（不 trim，签名覆盖它）；`metadata` 写前按 JSON 字节数预检 1024 上限；DELETE 幂等；日志记录管理员/文件名/时间。`functions/api/admin/_middleware.js` 的 `SUPER_PREFIX` 加 `/api/admin/scripts`，普通管理员读写删全 403。④后台 UI：侧栏抽屉与顶部胶囊新增「脚本」超管页（`data-super-nav`，普通管理员自动隐藏），上传控件选择 `.sh`+`.sig` 两个文件、说明/版本、同名覆盖确认（沿用按住确认）、列表显示说明/大小/版本/北京时间/sha256 前 8 位/删除，空态/骨架/浅深主题跟随；`assets/admin.css` 补脚本段样式（含 `:focus-within` 键盘焦点）。⑤测试：函数级 69 项断言（配置缺失 503/错 token 401、样例上传、清单/原文/ETag/304、篡改 1 字节拒写且 KV 不变、说明多空格/NUL/非法 UTF-8/非法文件名/513KB 413、残缺 metadata 过滤、排序/删除/路径穿越）；真实 wrangler 22 项（初始化管理员→上传→公开清单/原文→304→篡改拒写→`/admin` 导航与面板→`/api/settings`/`playlist`/`notes`/`summary`/`health`/`admin/media` 回归）；角色边界 9 项（普通管理员脚本接口全 403、`/api/admin/media` 仍 200）；真实浏览器实测上传成功、同名覆盖确认、删除确认、浅色/深色截图目验。check-code 五步过。本地提交未推送

* **脚本上传上限调整（站长「就改成不限制大小，你改服务端就行了」）**——服务端撤掉 512KB 业务限制，`MAX_SCRIPT_SIZE` 改为 `MAX_SCRIPT_BYTES = 20MB` 平台保护上限（KV 单值 25MiB/Worker 内存余量），上传的 content-length 与 file.size 只按 20MB 兜底；公开清单的 `scriptItemFromMeta` 不再按 512KB 过滤 `size`，>512KB 的脚本可正常进清单与原文接口；后台 UI 撤掉客户端 512KB 前置判断，文件选择区显示实际文件大小；脚本上传请求超时单独放宽到 120s（其余后台请求仍 20s），防慢网 6MB 上传被浏览器中止。App 端 `REMOTE_SCRIPT_MAX_BYTES` 仍是 512KB（本次按站长要求只改服务端），>512KB 的脚本 App 下载/安装仍会 `TOO_LARGE`，需另行改 App 并重装。实测：函数级 6 项（6MB 上传 200、清单出现、原文逐字节一致、ETag 正确；20MB+1 返回 413；旧样例仍可上传）+ 真实 wrangler 5 项（6MB multipart 上传、清单、原文 6MB 逐字节、ETag、既有 /api/settings 回归）；check-code 五步过。

* **脚本库新增免签名直接上传（站长「重新加一个功能吧，可以直接上传脚本，app那端我会直接同步」）**——后台脚本页加「直接上传（免签名，按原始字节发布）」开关：勾选后只需选 `.sh`，服务端不再要求 `.sig`/公钥，也不校验 UTF-8/NUL，按原始字节写入 KV；metadata 加 `mode:'direct'`。公开清单新增 `mode` 字段（旧签名条目为 `signed`，直传为 `direct`；直传的 `signature`/`keyId` 为空串）；直传原文以 `application/octet-stream` 返回原始字节，仍带 ETag/sha256、no-cache、nosniff/CSP 与 `X-Sprout-Mode`。签名模式完全保留：`mode=signed`、`text/plain`、ECDSA 验签。实测：函数级 11 项（非 UTF-8/含 NUL 直传、无公钥直传、清单 mode/空签名、原文逐字节+ETag、6MB 直传、签名回归/篡改拒写/文件名/版本校验）+ 真实 wrangler 5 项（6MB 非 UTF-8 直传/清单/原文逐字节/ETag//api/settings）+ 浏览器实测勾选直传→选二进制 `.sh`→列表出现「免签名」行；check-code 五步过。App 端按 §13.5 同步：`mode=direct` 跳过签名/UTF-8 校验，按 sha256+size 校验后直接安装原始字节。

* **「文档」脚本库交接补齐（2026-10-20）**——§13 更新：两个 Secrets 已配置生产（Preview 未配）；撤掉过时的「App 端仍 512KB」口径，写明 App 已同步（`RemoteScript.mode`/`isDirect`、`REMOTE_SCRIPT_MAX_BYTES=20MB`、`ServiceViewModel` 对 direct 跳过验签、`ServiceManager.installRemoteScript(allowRawBytes)` 跳过 UTF-8、UI 免签名徽标+确认）；新增 §13.6 App 同步状态与验证清单；§13.5 补下载权限口径（`X-Sprout-Token` 是 App 内置共享密钥，不是按用户隔离，拿到 APK 可提取并下载全部脚本）。check-code 五步过。

## 2026-10-17

* **门屏态放行流星特效（站长发门屏截图「首页的这个界面也要流星特效」，deb85d3）**——进站门屏此前被「门屏态强制极简黑白」的门控把流星层一起藏了（site.css 门屏背景装饰隐藏清单含 `.fx-meteors`=门屏只剩纯平色无任何装饰），站长要求这个界面也要有流星。纯 CSS 三处：①门屏背景装饰隐藏清单撤 `.fx-meteors`（流星层本就在 body 直下 z:-1、开场揭幕后即挂载，门屏层 `.home-gate` 满屏透明、面板毛玻璃，直接透出，零 JS 改动）；②新增门屏流星配色跟极简黑白走（默认灰蓝 rgba(148,163,184) 是彩色的，与「始终极简黑白」口径冲突）：浅态=石墨灰 rgba(82,82,82,.95)、深态=浅灰白 rgba(212,212,212,.95)，尾迹渐变同调；③denia/aemeath 两处主题级流星退场规则（泡泡/星屑是角色签名，主题下流星本就退场）加 `:not(.gate-pending)` 豁免——两角色主题的门屏同样要流星，角色泡泡/星屑/立绘水印/看板娘在门屏态仍照旧退场。实测（真实浏览器，指纹 deb85d30）：门屏态流星层 display:block/z-1/51 颗全 running、配色浅态石墨灰；深色态截图目验黑底浅灰白流星带尾迹清晰（浅色态石墨灰较细淡，符合极简气质）；denia 主题门屏同放行（另一条豁免链路同验）；走正式收场钩子（__gateTeardown）后门屏类与节点退场、流星层被主题规则重新接管回 display:none=撤门即还原，与既有「门屏态强制极简黑白」口径自洽。测试注意：流星是 1~2px 细线+随机相位，静态截图未必有显眼的一颗在屏（两帧对比确认动画时钟真实在走后才用「钉相位截图法」目验——pause+负 delay 定相位，验完还原）。check-code 五步过。本地提交未推送

## 2026-10-16

* **图片卡标题跑马灯「显示不完整」修复（站长「显示不完整啊有文字被截断了」，232131e）**——站长实测报截断。诊断反转一次：首探 `.title` 本身 computed animationName=none 以为动画没跑，实则**动画挂在子元素 `.mq-inner` 上**（`.title.mq .mq-inner` 规则，探错对象）；重探 26 条 titleMq 全 running、31 溢出卡全打 mq、零漏测——跑马灯一直在转，但**视觉上仍是「一直在截断」**。真病根两枚都实锤：①**省略号恒钉缺陷**：`.title` 仍带 `text-overflow:ellipsis`，其「…」按**布局溢出**绘制、恒定钉在裁剪窗右缘，而跑马灯靠 **transform** 平移（不改布局），滚动文字始终从「…」底下穿过——冻结动画同帧截图对比实锤（修前滚动到中段的文字右端被钉死的「…」盖住，修后干净裁切露出）。修复=mq 卡撤省略号改 `clip`（`.img-grid .ic-info .title.mq { text-overflow: clip }`），非溢出卡仍走原 ellipsis；②**reduced-motion 击杀隐患**：全局减动态规则 `animation-duration:.01ms!important` 会把 infinite 跑马灯整个停死且右缘无任何截断指示=「看不见的截断」（该规则注释写于「无 infinite 动画」时代），跑马灯段补专项回退（reduce 时 `animation:none`+恢复 ellipsis 保静态可读），并纠错两处过时注释。实测（指纹 232131eb，真实浏览器整页强刷+切图片页签）：73 卡/27 张 mq 卡全量 text-overflow:clip、零 ellipsis 残留、27 条动画全 running；真实指针（action hover 坐标，合成 mouseover 不触发 :hover 伪类是测试假阴性）悬停标题 → matches(':hover') true + animationPlayState paused，移开恢复 running；末列卡（茶会 01）悬停暂停目验：标题右缘与 ⋯ 角标仅字降部约 2-3px 纵向交叠、角标不透明深墨底绘制在上层（positioned 压 static），无遮挡感。check-code 五步过。本地提交未推送

* **图片卡 ⋯ 角标钮不透明化 + 特异性补漏二连（站长「为什么是透明的」，27d0915+aa908ca）**——常驻定版后钮身不能再用悬停浮层时代的半透明白玻璃 rgba(255,255,255,.16)+backdrop-filter:blur(4px)（压在图片上=透图），改不透明深墨实底 rgba(0,0,0,.55)+白点，悬停/开启态同色微亮 .72，backdrop-filter 撤（不透明底无需毛玻璃）。**第一笔没生效，真病根是特异性**：`.img-grid .ic-ov .row-actions button` (0,3,1) 的白玻璃三条一直压着新规则 `.img-grid .ic-ov .gs-btn` (0,3,0)，位置靠后救不了特异性差一档——GlideSelect chip（button.gs-btn）本就嵌在 .row-actions 里，两条规则命中同一枚钮，白玻璃赢。此前 27d0915 实测「computedStyle 恒读旧值+blur」其实读的是**对的值**（白玻璃规则真在生效），交接时误判成坑 31 缓存变体；特异性补漏后 computedStyle 立即翻转，无需缓存理论。修复=三旧规则加 `:not(.gs-btn)` 排除 chip（padding/svg 尺寸/hover 三条同改，chip 由 gs-btn 段专管），两处注释同步纠错。实测（指纹 aa908ca1，真实浏览器）：73 钮全量常驻 rgba(0,0,0,0.55)+blur 消失+白点+距整卡右下 6.7px 不变；开菜单 portal 在 body/fixed/176×305/11 行全序（查看大图/修改名称/归属相册×6/上移 1/73/下移 1/73/删除）、data-state=open、开钮加深 rgba(0,0,0,0.72)、Esc 关闭归零；特写截图目验深墨实底白点清晰、图片完全不透过钮身。教训入册：**特异性冲突先逐条列出所有命中同元素的同属性规则比特异性，别急着归罪缓存**。check-code 五步过。本地提交未推送

* **图片卡 ⋯ 角标常驻不再悬停隐身（站长「右下角常驻的三个点而不是透明的」，70bec16）**——删 @media(hover:hover) and (pointer:fine) 里的桌面悬停显规则整块（.ic-ov 的 opacity:0+pointer-events:none+transition .18s 与 li:hover/li:focus-within 复显两条），桌面与触屏统一常驻：⋯ 角标恒在整卡右下 6px，不再悬停才浮现；白色玻璃底+box-shadow 对比度方案不变。实测（指纹 70bec160，admin 真实页面强刷、切「图片」页签）：不悬停时 73 卡 .ic-ov opacity 1/pointer-events auto、⋯ 钮距整卡右缘/底缘 6.7px；菜单回归：合成 pointerdown 开菜单 portal 挂 body（opacity 1/fixed/176×305/11 行全序：查看大图/修改名称/归属相册×5/上移 1/73/下移 1/73/删除）、Esc 关闭归零；截图目验首卡右下角标常驻+菜单开着（此前测款式截图模糊系页面过渡动画态，Esc+滚回页首+重开+静置后清晰）。check-code 五步过。本地提交未推送

* **图片卡 ⋯ 角标改钉整张卡片右下角（站长纠正「是卡片的右下角」，两笔 6e44c9a⇠补漏 e3834a1）**——上一批把 ⋯ 角标钉在缩略图（图片）右下角后，站长指正锚定对象应是**整张卡片**（含下方信息区）：.ic-ov 从 .ic-thumbs 内（缩略图容器）提到 **li 直下**——`ul.list.img-grid li` 本就 position:relative，挂直下即以整卡为定位参照，无视信息区高度恒贴整卡右下 6px；装配行同步改 `icOv.appendChild(actions); li.appendChild(icOv); li.appendChild(icInfo)`。**重构事故一枚（075b9f4/8ab4bea 同源三连）**：第一版 6e44c9a 改挂点时误剪 `icOv.appendChild(actions)`——.ic-ov 空壳、gs-btn 0 枚、角标整个消失，实测复现（outerHTML `<div class="ic-ov"></div>`）后补回（e3834a1）。实测（指纹 e3834a1f，admin 真实页面强刷逐项断言）：73 卡全量 .ic-ov 为 li 直下子节点（directChild:true）、⋯ 钮距卡片右缘/底缘均 6.7px（6px 定位+1px 边框）、距缩略图容器底 -59.7px（**角标伸出缩略图区进信息区=锚定整卡的直接证据**）；菜单回归：合成 pointerdown 开菜单 portal 在 body（menu.parentElement.parentElement===body）、fixed 定位、11 行齐全、opacity 1、左对齐 176px 宽、danger 行在末位、按钮在视口下部自动上翻（isUp:true）、Esc 关闭归零；截图目验角标在整卡右下+菜单 11 行开着。check-code 五步过。本地提交未推送

* **图片卡 ⋯ 钮移到图片右下角三圆点角标（站长「这个更多放在图片的右下角用三个点表示」，5f6668e）**——悬停层从「通栏渐变底+居中钮组」定版为一枚 ⋯ 角标钉右下角：.ic-ov 由 left/right/bottom 通栏 + linear-gradient 渐变 + 24/6/6 大 padding + 居中布局，改 **right/bottom 6px 定角 + justify-content:flex-end + 渐变与 padding 全退场**；.row-actions 居中/wrap/gap 组一并撤（单钮无需换行兜底）；.gs-btn 补 box-shadow 0 1px 4px（浅色图上白玻璃钮的边缘对比度改由阴影承担，原靠渐变底）；浮现时机不变（桌面悬停显 / 触屏常显）。实测（指纹 5f6668e0，真实页面强刷）：⋯ 钮距缩略图容器 bottom/right 均 6px、hover 层背景 none、菜单正常开合（上翻/摆位/11 行/opacity 1 全回归）——截图目验角标在图片右下角。check-code 五步过。本地提交未推送

* **图片卡 ⋯ 菜单修「看不到任何内容」+ 六项复测全过（站长实测反馈「自己截图看吧傻子改的什么玩意瞎改」，三笔 8ab4bea⇠075b9f4⇠b5b917e）**——真实浏览器诊断出双根因：①**裁剪根因（b5b917e，portal 化）**：gs-menu 原 position:absolute 挂在悬停层 .gs 宿主内，而图片卡 `ul.list.img-grid li` 是 overflow:hidden（2026-10-03 截断修复钉的），11 项 305px 高的菜单画在 ~200px 卡内被卡缘整段裁掉——getBoundingClientRect 全量正常（此前机器断言全绿却「看不到任何内容」的真相，纯视觉截断，机器人量不出）。修复=**portal 化**：菜单 DOM 仍建在宿主（隐藏态无布局），open 时 `document.body.appendChild(portal)` 移出卡外 + CSS 改 `position:fixed`（z-index 200）；placeMenu 按按钮视口 rect 摆位（默认按钮正下方左对齐、右缘出界换右对齐、下方放不下翻上方 .up+transformOrigin 同步，测量时 visibility:hidden 防闪烁）；窗口滚动/缩放 120ms 防抖即关（fixed 菜单不跟手，原生 select 同直觉）；document 点空白判定补 `menuEl.contains` 守卫（portal 后菜单不在宿主子树，点菜单行不再被「点空白关闭」误杀）。**重构事故二连**（同源于重构装配段/placeMenu 时误剪旧行）：补漏①装配段误剪 `menu.appendChild(list)`——列表没进菜单、菜单一行 0 高（075b9f4，机器人一测即穿）；补漏②placeMenu 末尾的 data-state 揭示三连（`closed→void offsetHeight→open`，重触发 pop 过渡）被剪——菜单 portal 出卡后 rect/rows 全对但 opacity 恒 0 纯隐形（8ab4bea；前段「探测数据全 0」之谜同此解开：querySelector 命中的是 73 个宿主内 hidden 克隆，真打开的那个在最后）。②**六项复测全过（指纹 8ab4bea4，admin 真实页面）**：①顶卡开菜单（opacity:1/11 行/摆位正确/paintHit 命中）②底卡向上翻转（up:true 上下夹边换向）③滚轮滚动即关（有效滚动 546px 后菜单关+portal 摘——首次 window.scrollBy 在页面底部未产生事件是测试误设，非 bug）④点「查看大图」行选动作收场（menuOpen 0+预览弹层正确弹出并加载大图 /media/...webp）⑤点空白关 ⑥Esc 关；截图目验菜单完整 11 项在按钮旁。**测试基建教训（记录防复踩）**：ZCode 内置浏览器输入管线会整体挂死——症状=mousemove 通而 mousedown/键盘/cuaScroll 全静默丢失，closeSession/browser.close 都无法重建进程（generation 不变）；此时用合成 PointerEvent/KeyboardEvent 走真实 DOM 监听器等价验证交互逻辑（④⑤⑥即此法过）；另一坑=tab 可停旧指纹页面（075b9f4b）菜单开着也隐形，先验页面 script ?v= 再测；grid 布局下按钮真实坐标先 elementFromPoint 确认（此前点错位致「菜单弹不出」假阴性连耗三轮）。check-code 五步过。本地提交未推送

* **图片卡操作全收进 ⋯ 菜单（站长看后拍板「都放在这里面，完美复刻」）**——悬停层从 3 控件（查看/⋯/删除）再收成 **⋯ 一枚**：查看大图（eye）与 删除（trash，danger 危险色）也进菜单，菜单全序=查看大图/修改名称/归属相册×N（带「当前」tag）/上移/下移（带 位置/总数 tag）/删除（danger 行）；playBtn 与全局 del 钮对 currentType==='image' 跳过（音乐 7 钮/视频 6 钮不动）；makeGlideSelect 新增 menuWidth 选项（**默认 176=原版 menuWidth prop 默认值**，此前我拍脑袋写的 168 校准回原版），gs-menu 宽度改 width:var(--gs-menu-w,176px)+min-width:100%（对齐原版 [width:var(--gs-menu-w)] min-w-full）。实测（指纹 12a3872f，真实浏览器逐项断言）：悬停层 children=[gs] 单控件×73 卡、菜单 11 行全序+danger 行在末位（rgb(220,38,38)）、「查看大图」pick 后预览弹层出现（大图可见）、「删除」pick 后 ask 确认弹窗（danger-ok）出现 Esc 可关、390 窄屏 iframe 菜单 176 宽完整在视口无横滚、音乐/视频行回归。check-code 五步过。本地提交未推送

* **后台图片管理收纳进 GlideSelect 动作菜单 + 名称常滚跑马灯（站长发 https://reactbits.dev/c/micro/glide-select 研读后问「图片管理按钮太多了用着很不舒服，改成这样怎么样」→ 拍板「全放在一起」+ 追加「图片名称太长使用滚动显示」）**——①**makeGlideSelect 零依赖原生复刻**（admin.js 新工厂，原版 React+Tailwind+hugeicons 交互面逐项对齐）：chip 触发钮+角落弹出菜单（pop 180ms/收 120ms/scale .95→1，底部不够自动上翻）+跨行滑行高亮垫（pill glide 220ms cubic-bezier(0.23,1,0.32,1)）+悬停滑行/按住刷选（pointer capture 扫过亮行松手选中）/键盘全套（Enter/空格/↑↓ 开、↑↓/Home/End 跳变、Enter 选、Esc/Tab 关、首字母 typeahead）/外点关/Esc 全关/断连清理（gsInsts 注册表，同 aiDrops 家族）/reduced-motion 全直达；配色走站内 token（--chip/--hover/--brand/--danger，浅深自动跟随）。②**图片卡改版「全放在一起」**：悬停层 5 钮+卡内相册下拉 → 3 控件（查看大图/⋯更多/删除），「⋯更多」菜单收 修改名称/归属相册（未分组+全部相册带「当前」tag）/上移/下移（带 位置/总数 tag），原保存+撤销链路原样接（onPick 走旧 PUT+toast 撤销）；音乐/视频行不动。③**实测修三 bug**：图片卡悬停层多出 2 枚 ghost 排序钮（全局 up/down 块无条件 append→currentType!=='image' 跳过，84e2081）；⋯ 菜单弹不出（`.ic-ov .row-actions span{display:none}` 隐藏旧按钮文字的规则把 gs 宿主 span 连坐，组件整个 display:none、rect 全 0——补 span.gs 豁免，ac1399a）；390 窄屏 iframe 验菜单 168px 完整在视口无横滚。④**名称常滚跑马灯**（80e6e9d→0a5a92a 四连修）：.mq 门控从 :hover 提到常态、悬停暂停便于读名/点改名；溢出量测量从 pointerenter 改渲染后同步测量（读 scrollWidth 强制回流，rAF 时钟在某些环境冻结会漏测）；**根因=裁剪窗没钉住**——.title 与 .ic-info 都缺 max-width:100%，flex/grid 子项被 nowrap 内容反向撑宽（实测注入长名 titleCW=innerSW=428 恒等，溢出永远量不出来；旧悬停版靠 pointerenter 时 DOM 已稳定侥幸可用），两层各补 max-width:100%（+title 补 min-width:0）后实测 shift=284/动画 10.9s 正确挂上。**终态实测（指纹 0a5a92a3）**：真实数据 29/73 张长名卡常滚（最长名溢出 393px、390 窄屏同 29 张、时长按 26px/s 缩放 3.0s/4.5s）；菜单 9 行齐全/滑垫 translateY(216px)=8×27 行高/下移+撤销（swapped+backToOrigin 双断言）/相册切换+撤销（「当前」tag 还原）/改名 inline-edit 带原值/音乐 7 钮视频 6 钮回归。check-code 五步过。本地提交未推送

* **相册修「爱弥斯官方相册打不开」（站长「你自己看看这个爱弥斯官方的相册能打开吗」，390px iframe 复现抓到真凶）**——真凶不在牌堆/照片墙，在 **FX 滚动揭示壳**：.apple-card.is-revealed 的可见终态只由 fx-reveal-in 动画 to 帧承载（规则本身无 opacity 声明）+ fill:backwards——渲染层动画时钟一旦不推进（实测：IAB 内嵌 390px iframe 整层冻结、动画 currentTime 恒 0；移动端后台节流/省电分屏同类），is-revealed 壳永久卡在 from 帧 opacity:0，展开的照片墙 6 张全在（op 全 1）但被隐形壳罩住=站长视角「点了没反应」。三修到位：①.is-revealed 规则补终态三件套（9958698，复测仍 0——running 动画帧值在 cascade 顶层盖过普通声明）②揭示批 setTimeout 到点补挂 reveal-done 类 {animation:none+终态}（f98d6ef，壳亮）③照片层同源冻结——.wall-item 的 .in 过渡锁在 deal 终点，albumEnterWall 尾部定时器补判 op<0.5 直补终态（55be5b8，6 张全亮）。复现手段：主文档 1280 合成事件全场景（连点/拖拽残留/切相册/收回再展）均正常无法复现，页内 390px iframe（media query 按 iframe 视口生效）一把复现。实测（指纹 55be5b8e）：iframe 390 展开爱弥斯官方壳 op1+6 张 op 全 1+照片墙 432px；桌面 1280 展开可见/灯箱开图/收合全回归。check-code 五步过。本地提交未推送

* **相册手机版优化适配（站长「相册进行手机版优化适配」）**——390px 实测口径：单列 entry≈358px、牌堆固定 240×200、fan 最外卡（40°/origin 右下）左探 entry 外 36px、下探 83px 压标题；灯箱翻页只有键盘方向键（手机无键盘）。①≤640px 断点 CSS：牌堆 width min(240px,74%)+aspect 6/5 等比缩小（fan 探出量随宽收窄）、cover 呼吸位 padding 14/18、标题热区加大（padding 8/12/10 触达≥44px、margin 20→14）、照片墙收紧（白框 8/26→6/18、gap 22/20→14/12、内衬 22→14）、展开态满屏高度补偿 96→84、灯箱 padding 5vw→10px、徽章 11px→10px②灯箱触摸手势（pointer events 挂灯箱，只认 pointerType=touch）：左右滑>60px 翻页（跟手 1:1 带图）、下滑>80px 关闭（0.6 衰减下坠感）、死区 24px 防轻点误判、松手 transform 归位；桌面零影响（鼠标拖拽实测不触发翻页）。实测（指纹 61b2e43f）：site.css 新规则全量在场+matchMedia 断点可匹配、合成 touch 右滑翻下一张/下滑关闭（关闭动画 250ms 后 hidden 摘除——首验 500ms 采早误报，复验过）、鼠标 pointerType 过滤回归。check-code 五步过。本地提交未推送

* **相册角色主题过滤：只显当前角色相册+默认相册（站长「在角色主题下不显示非当前角色的其他角色相册但是要显示默认相册」）**——①albumGroups 渲染层滤组：CHAR_THEME_ALBUM_PREFIX 前缀表（denia→['denia','达妮娅']、aemeath→['aemeath','爱弥斯']，与首页视频 THEME_VIDEO_RE 同套前缀约定，中英都认、不区分大小写），角色主题下只保留未分组（默认相册，恒显）+相册名以该角色前缀开头的组，其他角色整组不渲染；普通主题不过滤；数据层 albumImgs 保持全量（收藏跳转/灯箱全局索引/灯箱跨相册翻页不动）②主题切换重滤：applyAccent 挂 window.__albumThemeSync 钩子（看板娘/首页轮播同款接线），按主题名本身比对（首版按「是否角色主题」比对漏掉 denia→aemeath 角色间互换——实测踩中即修），变了才重渲染；展开态切主题先 albumCollapseFinish 立即收拢再重建；destroyAlbumPage 摘钩子。实测（指纹 4198401e，五主题循环断言）：terracotta/denia/aemeath/qinghua/terracotta 各组显隐全对（普通=5 组全显、denia=未分组+达妮娅×2、aemeath=未分组+爱弥斯×2）、denia 下展开（默认相册 8 张入场）/展开态切 aemeath（先收拢再重滤，expanded 摘除）全过。check-code 五步过。本地提交未推送

* **相册牌堆修「卡片先黑后显影」（站长「每次加载卡片都是黑色然后才显示图片」）**——根因两层：①图源本身 Cache-Control 一年并非每次重拉（视觉上的每次=每次进场解码未完）；槽位 img 直接赋 src，浏览器解码大 webp 前渲染空白帧，透明卡底在深色页叠出黑卡观感。修：decodedImg 预载缓存（onload 主闸+decode() 竞速+1.5s 超时兜底——实测部分内嵌窗格 decode() promise 永悬不 resolve，onload 都到了解码仍 pending，拿它当唯一闸门首图永不上屏）、换图 120ms 交叉淡入（CSS transition）、首挂卡带 ys-img-loading 类 .ys-content 兜底 var(--card) 面色（浅深主题跟随，替代透黑）。②上屏回调连踩两坑：ES5 var 循环闭包（si 共享末值 els[6] undefined 提前 return，IIFE 参数捕获修）→ IIFE 又误写成立即执行回调本体（.then(undefined) 空转，真根因——IIFE 必须【返回】回调交给 then）。实测（指纹 fd9ca2cb）：首挂 6/6 卡 src 到位+loading 类摘净+120ms 淡入、翻 1 次底槽换第 7 张新图淡入、展开收合 settle 复位回第 1 张、拖拽翻牌不展开回归。check-code 五步过。本地提交未推送

* **相册牌堆槽位池化治卡顿（站长「这个页面感觉有点卡顿啊」）**——诊断（真实浏览器采样）：静止态弹簧已收敛零空转、滚动零 longtask，开销在三处常驻结构：54 张卡全量建 DOM（每张大模糊阴影 box-shadow）+54 个 will-change 合成层白吃显存+52 张永不显示的 img 仍挂解码。**改槽位池模型**：只为扇形可见位建 SLOTS=min(visible,count) 张卡（5 堆全 6 张=30 张，原 54），order 只存槽位下标、翻牌转槽位序，位置 p 显示的照片=imgs[(base+p)%count]、base 每翻 +1；飞行槽离堆瞬间（turn/land/clearOfPile/1500ms 兜底四路全挂 swapImg）才换图源——堆外不可见肉眼无感；settle（展开照片墙前）顺带全环复位（base=0+牌序复位+图源重映射，收场后牌堆回开场照片与照片墙第一张对齐）；z 层级口径 S.count→SLOTS 全文统一五处；池内 img 去 lazy（常驻 6 张无需 lazy，lazy 会让扇后卡换图卡住）。实测（指纹 3110341c）：5 堆×6=30 卡 30 img、翻 1 次底槽换上第 7 张新图（扇形可见 6 张不动）、翻满 count 次池循环闭环回第 1 张、静止落位 0/8/16/24/32/40°+scale 1/0.94/…/0.70 与复刻基准逐位吻合、单击展开（8 张入场）/标题收合/拖拽翻牌全回归、滚动采样零 longtask。check-code 五步过。本地提交未推送

* **相册点牌堆展开照片墙、拖拽翻牌（站长拍板「点牌堆展开，拖拽翻牌」+「展开形态维持现状」）**——复刻 Stack 后点牌堆只能翻牌、展开入口只剩标题区小字太隐蔽，本次把点击语义交还展开：①引擎 S 接 opts.onOpen 回调——顶卡单击（未过 CLICK_SLOP 6px 判定）且 onOpen 在场时调 onOpen 并 settleFace 归位按压，不再 sendToBack 翻牌；onOpen 未接的裸引擎仍走原版点击翻牌（复刻语义不破）②albumRender 传 onOpen=albumToggleEntry(entry,wall)——点牌堆=就地展开照片墙（发牌动画照旧），拖拽/键盘=翻牌、点非顶卡露出卡角=静默（onDown 只认顶卡）③标题区自带开合接线不动（stopPropagation 防双触发），卡 click stopPropagation 老规则保留双保险。实测（指纹 b7273889，真实浏览器逐项断言）：顶卡单击展开（.expanded 挂上+8 张入场+顶卡 z 不变）、标题区收合（collapsed+牌堆归位）、收回后再点牌堆重展（8 张重入）、拖拽 150px 快甩翻牌不展开（z0 8→1、卡 1 升顶）、翻一轮后点最外层卡（z1、40°）露出的左上角静默（无展开无翻牌 z 序不动）、键盘 Enter 翻牌。check-code 五步过。本地提交未推送

* **相册牌堆完美复刻 fan 扇形布局（站长拍板「完美复刻，相册展开的问题以后再说」，基准=官网 demo ?autoplay=true&visible=6&tilt=0&spread=1 实测形态）**——牌堆从 pile 噪声散堆切到原版默认 fan 扇形，并把站长给的四参数接进引擎：①**layout 接 opts.layout（默认 'fan'）**，placement 补 fan 分支原版原式（x:0/y:0、rotate: position*spread*8、scale: 1-position*depth*0.12；pile 分支保留可回退）②**卡元素挂 transformOrigin '90% 90%'**（原版 ORIGINS.fan=[0.9,0.9] 右下角轴——扇形的「从右下角展开」全靠它）③**sendToBack 出牌方向接原版 EXITS**：fan=[1,-0.3] 右上飞出（cascade/deck 同表补齐，pile 仍 noise 圆周）④**S.tilt 接 opts.tilt**（默认 30 不变）⑤**albumRender 传参 {visible:6, tilt:0, spread:1}**——6 张可见全 opacity 1、每张 +8°、每张 scale -0.06（1/0.94/0.88/0.82/0.76/0.70）、拖拽无 3D 倾斜。**顺带修出牌堆隐藏 bug：animate() 错峰延迟单位错误**——调用方全按毫秒传（mount 错峰 position*60ms、placeAll stagger*1000ms），tick 循环按秒积分（mv.delay -= dt），60 被当 60 秒：除首卡（delay 0）外所有延迟弹簧永不落位。旧 pile 下卡片初值≈目标值完全看不出；fan 初值（叠直）≠目标（展开）才暴露——实测牌堆卡死叠直态（卡 0-7 全 0°/scale1 停 5.5s+）。animate() 内统一 /1000 换算。实测（新指纹 11b479b3，真实浏览器逐项断言）：扇形落位 0/8/16/24/32/40°+scale 1/0.94/0.88/0.82/0.76/0.70 与官网 demo 逐位吻合（本地 IAB rAF 冻结走看门狗定时器落位慢是预期）、点击翻牌（卡 0 z8→1 落 40°、卡 1 升顶 0°）、拖拽 tilt=0（拖拽中 face 无 tiltX/tiltY 分量、松手正常翻牌）、截图对照官网 demo 同款扇形形态。check-code 五步过。本地提交未推送

* **相册牌堆去白框+对齐原版开放参数（站长「相册无边框」+「你可以看看那个网站，还有很多设置效果可以自行调整效果」）**——查原版 Stack.jsx props 表：frame 默认 0（此前我取 6px 拍立得白框偏离原版默认）、visible 默认 4、depth 默认 0.5、shadow 默认 true。①FRAME 6→0：face backgroundColor 改 frame>0 才上色（原版 frame>0 ? frameColor : 'transparent' 同义）、padding 0、内外圆角同值（INNER_RADIUS=RADIUS-FRAME=16）；site.css .ys-face 的 background: var(--card) 常驻底色同步改 transparent（CSS 先于 JS 露白底的源头一并堵住）②visible 5→4（同屏少一张，与原版 demo 观感一致）；depth=0.5 的 pile 深层微缩（1-position*depth*.03）本就在 placement 原式里生效。实测（新指纹 3514cc72，真实浏览器）：face bg rgba(0,0,0,0)/padding 0/radius 16px/双层阴影在场，翻牌 z 8→1 正常，展开照片墙 8 张全入场+收回复位，截图目验牌堆=纯照片叠放无白框。check-code 五步过。本地提交未推送

* **相册封面牌堆复刻 reactbits Stack（站长发 https://reactbits.dev/c/components/stack 拍板「以那个网站为主，复刻为优先」+中途报「显示都错位了」+追改「相册封面不要自动切换了，直接和那个网站的例子对齐就行了」）**——原版是 React+motion 组件，本站零构建原生栈不能直接搬，common.js 新增 albumStackCreate 子系统（约 400 行）零依赖原生复刻，替换原「三张叠放+悬停扇开+4s 交叉淡入」轮播：①**pile 布局**——整组照片进堆（visible=5 只渲染 5 张），Math.sin(seed*127.1+311.7)*43758.5453 伪随机噪声算每张卡的散落偏移与旋转（原版 placement 的 pile 分支原式），无固定三档扇形②**弹簧物理**——SPRINGS 七组原值照抄（fling[650,42]/place[260,24]/settle[320,34]/tuck[240,28]/face[240,30]/lean[240,28]/press[420,34]），半隐式欧拉积分器（dt/2×2 子步、restDelta 0.01/restSpeed 0.5）代替 motion 的 animate；opacity/shade 走 0.35s easeOut cubic tween（原版 fade 语义非弹簧，误走弹簧会过冲）③**交互全对齐原版**：只有顶卡可拖（touch-action:none 只挂顶卡，其余卡 pan-y 照常滚屏）、6px 点击容差（CLICK_SLOP）、按住抬起 PRESS_SCALE=1.035、拖动 3D 倾斜（tilt=30、lean 公式原式）、松手位移>90px 或甩速>650px/s 且与拖向同向 → sendToBack（原版 threshold/FLICK_SPEED）；点击顶卡=弹簧飞出塞到堆底；键盘 ArrowRight/ArrowDown/Enter/Space 翻牌（tabIndex=0 挂容器）；④**掷出动画**——EXITS.pile 走伪随机方向飞出，清屏距离 clearance*1.12+40，rAF 监听「离堆」（bbox 相交检测）先压 z 到堆底（turn）再落 z（land），1500ms 兜底；z 层级走 motionValue.set 同款瞬时置位（走弹簧会延迟生效）⑤**皮肤**——原版 stack-card-face 白框（FRAME 6px）/圆角 16px/阴影 `0 14px 34px -10px rgba(0,0,0,.45), 0 3px 8px -2px rgba(0,0,0,.18)`/ys-shade 黑色深度遮暗 min(.6,深度×.14)；悬停扇开 CSS 整段退场。**点击语义拆分**：牌堆=翻牌（卡 click 不冒泡），标题区=展开照片墙（album-info 加 role=button/键盘可达；展开前 engine.settle() 停拖拽+飞行卡瞬回，防发牌起点量偏）；照片墙发牌/收回动画原样保留。**无 autoplay**：查原版第 84 行 autoplay 默认 false，站长追改后对齐——曾补的 autoplayDelay:4000+悬停暂停+visibilitychange 整环拆除（38 行），封面翻牌只由点击/拖拽/键盘驱动。**实测坑两枚**：①IAB 内嵌窗格 rAF 整体冻结（visibilityState=visible 但裸 rAF 探针一帧不跑，弹簧全死）——armWatchdog 看门狗 260ms 无 tick 即永久切 16ms setTimeout，实测生效；②站长报「显示都错位了」=本地 wrangler 指纹钉死在启动时 git HEAD、浏览器磁盘缓存 immutable 旧 site.css 缺 .ys-card 皮肤（卡无 absolute 定位溢出压叠）——按停止服务器.bat 机制精准重启 wrangler 换指纹+强刷后样式全对。实测（真实浏览器逐项断言，新指纹 d22ebfe7）：静置 6s 顶卡不变（无 autoplay）、点击翻牌 z 8→1+顶卡换人、拖拽甩出 z 8→1、键盘 ArrowRight 顶卡换到 idx3、展开照片墙 8 张全入场、收回复位、截图目验三堆散落正常（错位消除）、390 窄屏无横滚+牌堆在视口内（顶卡散落略超容器=原版 pile 特性）。check-code 五步过。本地提交未推送

## 2026-10-15

* **门屏态补藏悬浮播放器（站长实测截图反馈「这种状态下如果设置为悬浮播放器，那么悬浮播放器就会显示」）**——后台播放器款式=悬浮播放器（博客款音乐球 .music-player，using-blog-player 挂载）时，门屏态会漏出右下角白色圆球：门控隐藏清单此前只藏了迷你播放条（.mini-player），漏了悬浮款。补 html.gate-pending .music-player { display:none !important } 一行。实测（走后台真实链路：本地管理员登录 → PUT /api/admin/appearance {player:{mode:'blog'}} → 整页加载）：门屏态球 display:none（漏出复现→修复）、CTA 收场进真首页球 display:block 正常回归；验证完后台款式已还原 mini。check-code 五步过。本地提交未推送

* **门屏态强制极简黑白不随主题（站长「这个状态下就始终极简黑白色主题不要背景」）**——门开着时整站只认黑与白+深浅两态：站内主题（陶土/青花/达妮娅/爱弥斯/win98/portal/crt/oldbook 等）的门屏态全部被覆盖，撤门（收场/换页）即整组还原，主题自身零改动零 JS 参与。①**色板覆盖**（全挂 html.gate-pending 门控类，深浅两态由既有 .dark 组合选择器跟随）：--brand-400/500 强制墨色（深态浅灰白）、纸底 #f6f6f4/深态 #0a0a0a、卡片/次级面/边框全套中性灰、--glow-a/b 清 transparent（画布光晕消失、html 背景整段撤成平色 !important）②**背景装饰全部退场**：流星层/自定义背景层/雨雪 canvas/denia 泡泡与立绘水印/aemeath 星尘与立绘水印/看板娘（.chibi-mascot）全部 display:none③**复古主题 body 级装饰**：CRT 扫描线+暗角（body::before/after content:none）、crt 文字磷光 text-shadow、oldbook 纸纹同撤④**复古主题的门屏面板皮肤回退**：win98 浮雕实底 #d4d0c8 换回中性毛玻璃、四款复古主题的圆角清零回退为门屏圆角语言（[data-accent] 组合选择器提一档压住同特异性靠后的皮肤规则）。实测（真实浏览器逐项断言）：denia 深色门屏=背景 #0a0a0a/强调 #f5f5f4/html 背景图 none/流星与泡泡与立绘水印与看板娘全 display:none/面板中性灰毛玻璃；浅色门屏=背景 #f6f6f4/强调墨色/CTA 墨色渐变；win98 门屏=面板 18px 圆角+中性底（浮雕皮回退）；收场后 denia 完整还原（--brand-500 #c25571/泡泡 display:block/立绘 opacity .18/光晕回归/顶栏回归）；深浅色切换在门屏态照常工作（揭示仍以门屏钮为圆心）。check-code 五步过。本地提交未推送

* **门屏收尾两处（站长「菜单展开后为什么还有一个开始探索，我不要这个移除」+「深浅色切换按钮在右上角但是点击为什么从左上角开始变化」）**——①删展开区通栏「开始探索」：.gate-cta--wide 元素+CSS 段+JS 监听三处全退场（该档是原版组件窄屏形态，桌面展开后与顶栏 CTA 重复）；窄屏改顶栏 CTA 居中常显（grid `1fr auto 1fr` 中列天然精确居中，390px 实测偏移 0——不用绝对定位+translate，入场 WAAPI 对 .gate-bar > * 的错峰淡入在延迟段强制 transform 会盖掉它，实测偏移 46px 后改网格）。展开高度随之 300→248px（桌面）/465→413px（390），三卡不变。②修门屏深色钮圆形揭示从左上角扫出：此前转发 themeToggle.click()，门开着时顶栏被门控 display:none、getBoundingClientRect 全零 → 圆心 (0,0)；改为主题切换逻辑抽成 toggleThemeFrom(originEl)（挂 window.__toggleThemeFrom 跨段调用），门屏钮直调并把自己当圆心（实测注入的 keyframe 圆心 95.99%/96% 与钮心重合），顶栏钮行为不变；门屏圆钮同挂 view-transition-name: theme-toggle 获得同款图标翻转动效（两者任一时刻只渲染一个，不撞名）。实测：桌面展开 248px 无通栏残留、窄屏 CTA 居中偏移 0、深色钮圆心重合+深色往返、CTA 收场 hero/header/mini 全回归、深色截图目验。check-code 五步过。本地提交未推送

* **首页「进站门屏」升格常驻名义首页 + 删底部提示行（站长「我要这个常驻而不是只显示一次，我的目的是当一个名义的首页」+「不要显示这种文字，点击「开始探索」进入，或从卡片直达任意页面」）**——门屏从「会话一次」改成「每次落到 / 都演」：会话旗标 sessionStorage.yhuoGateDone 机制整个退场（head 判定简化为「根路径 + 无 hash」，八页同步）——刷新、新开标签、pjax 回首页、后退/前进回首页全部重演整场入场。①**common.js 门屏段重排为 arm/disarm 模型**：teardown 从「摘节点出局」改「节点下场不出局」（游离态由闭包持有，引用与监听全保留，重演零重建）；入场演出 IIFE 改具名 intro() 每次 arm 重放；arm() = 打门控类 + 挂回节点 + 弹簧/菜单/门控态复位（含清扫 pjax innerHTML 重插的克隆节点，只认引擎手里的 root 防双层叠影）；disarm() = 同步摘类摘节点。②**pjaxSwap 接线**：换页前先 __gateDisarm（顺带修上批漏网 bug：门开着点浏览器后退到子页，popstate 走 pjaxSwap 时目标页还挂 gate-pending 被整页藏成白屏——实测复现并修复），落地 key==home 时 __gateArm 原地重演。③**子页最小钩子**：非首页整页加载时段挂 __gateArm=打类+location.replace('/')（引擎不在无法原地重演，整页导航落地由 head 判定重演；第一版用 reload() 是 bug——此刻 URL 还没 pushState 成 /，等于刷新当前子页，「点首页没反应」实测复现后改 replace）、__gateDisarm=摘类+清门屏克隆。④**删底部提示行**：.gate-hint 元素与样式一并移除（站长要求）。**实测（真实浏览器逐项断言，全部在站长当前标签页）**：强刷首演（pending/gate 1 枚/panelH 64px/钩子注册）、展开 64→300+Esc 收拢 300→64+shown 摘除、卡内直达 /notes/ 内容可见（pending 摘）、引擎版 pjax 回首页原地重演（无整页导航无克隆）、子页点首页整页导航重演、CTA 收场（gate-out 摘类摘节点，hero/header/mini 全回归）、深链 /#album-bar 不演、后退/前进回首页重演、带门后退到子页不白屏（标题/内容/顶栏全回归）、刷新重演（核心诉求）、深色钮双向、390 窄屏（卡片竖排/logo 左菜单右/窄 CTA 藏/宽 CTA 44×311/无横滚）、桌面 1280 回归、hint 零残留。check-code 五步过。本地提交未推送

* **首页「进站门屏」上线（reactbits.dev CardNav 原生复刻；站长拍板「进入网站只显示极简导航栏点击开始才进入真正的首页」）**——首访进站先见一块居中的极简导航卡（菜单/YHuo/开始探索 顶栏 + 点开弹簧展开三张链接卡），点「开始探索」整层淡出收场进真首页，点卡内链接直达对应页；深链/子页/会话内回访不演。①**markup**：首页 main 里 .home-gate（坑 23 免同步，永不进外壳），head 内联片段八页同步判定「根路径+无 hash+本会话未过门（sessionStorage.yhuoGateDone）」才打 html.gate-pending——门开着时真首页内容与外壳件（顶栏/回顶/外观钮/迷你条/页脚/进度条）全部 display:none，防先闪一帧原首页再被盖住。②**动效零依赖原生复刻**（common.js「进站门屏」段）：面板高度弹簧展开（半隐式欧拉 240Hz 子步、k=160、开=欠阻尼 1-0.68·bounce(.2) 过冲回弹/收=临界阻尼）、三卡错峰浮起（easeOut cubic + translateY 26px + scale .97→1，lag 0.12）、首次入场 clip-path 胶囊→整条 820ms + bar 子件错峰淡入、菜单词 菜单/收起 翻转、箭头 hover 斜飞（纯 CSS）；Esc/外点收拢；reduced-motion 全直达。③**收场**：CTA=gate-out 整层淡出 420ms→animationend 后摘 gate-pending+摘门屏节点本体+写旗标；卡内链接=写旗标+同步收场后放行 pjax。**复测批修四处实测复现的 bug**：pjax 回首页门屏标记随 main 重插成无门控 fixed 浮层盖住真首页（teardown 摘节点 + pjaxSwap 落地调 __gateSweep 双保险）、卡内直达时目标页还挂 gate-pending 被整页藏掉（直达同步 teardown）、宽 CTA 类名 gate-cta-wide≠CSS 的 .gate-cta--wide 静默失样、带旗标刷新门屏节点残留+9 秒兜底把演到一半的门强拆（兜底改「__gateTeardown 非函数才拆」+IIFE 旗标在即秒摘节点）。窄屏 ≤560px 卡片竖排/CTA 通栏移入内容区/深色钮复用主题切换。实测（真实浏览器逐项断言）：全新访客门屏初始 64px/入场演出、展开 64→300(桌面)/64→465(390) 弹簧+错峰、Esc 收拢 276→64+shown 摘除、CTA 收场 animationend 419ms→类摘除→节点摘除→真首页还原、卡内直达 /notes/ 内容可见+页头回归、pjax 往返门屏不重现、带旗标刷新秒摘、深色钮双向+深色截图目验、390 窄屏逐项断言（logo 左/菜单右/CTA 藏/竖排/宽 CTA 44×311）、桌面 1280 回归；本地缓存坑 31 变体（预热必须带完整 ？v= 指纹 URL）踩了两回。check-code 五步过。本地提交未推送

* **后台开关一族「选中=黑墨」统一 + 功能开关改点击即存带撤销（站长看 Rubber Segment 黑拇指后拍板「这个点击变成黑色的很不错，能不能拓展一下比如在功能开关的设置，每个开关改成这样选中为黑色」+「就这样很好，然后点击即保存」）**——两件事一批：①**配色统一**：后台滑块开关一族 on/checked 态从主题玫瑰色（--brand）改黑墨反白（--fg 轨道，admin.css .geo-toggle.on 与 .switch input:checked 两处规则），与 Rubber Segment 拇指/.seg-btn.on/chip active 同一套「激活=墨色反白」语言（此前开关是全家唯一用主题色的异类）；浅深主题自动反转（浅色 on=深墨轨道白拇指、深色 on=浅墨轨道深拇指，实测色值翻转），拇指滑动的弹性贝塞尔原有过冲保留不加戏。②**功能开关点击即存**（原「保存功能开关」钮撤掉，与播放器款式同口径）：点一枚翻一枚立即 PUT /api/admin/appearance {flags}（后端契约不变，整包上行）；乐观先行+失败翻回+err toast；成功 toast 白卡带「撤销」钮——撤销翻回并反向保存（撤销本身也可再撤销，链路无限安全）；请求序号防连点时旧响应顶掉新状态；renderFlagRows 补 data-flag 标记供按 key 回滚。admin 模板删保存钮区块+section-sub 改「点选即刻保存（可撤销）」。实测（真实浏览器逐项断言）：点「天气胶囊」关=轨道 rgb(27,28,30) 黑墨+PUT body weather:false+白卡 toast「「天气胶囊」已关闭…」带撤销钮；撤销→翻回开启+反向 PUT+toast「已开启」；撤销的撤销→再翻回关闭（两级链路闭环）；状态恢复全开后 GET 复核一致；深色主题 on 态轨道 rgb(245,240,242)（--fg 自动反转）；「我的」页 2FA 开关（.switch 一族）同批生效；check-code 五步过。**追改（同日站长发截图「我要的是这种开启了是黑色的这种」——要的不是滑块轨道变黑而是截图里那种胶囊）：功能开关六枚从滑块开关改版为胶囊钮（geo-toggle：选中=黑墨药丸白字 border-radius 999px，与 Rubber Segment 拇指/.seg-btn.on 同款；未选中=透明底描边灰字，悬停提色；gt-track/gt-thumb 滑块标记与样式一并退场，JS 改纯文字标记），点击即存+撤销链路改版后回归全过（歌词横条关→开翻转+PUT+撤销翻回），六枚全胶囊断言+截图目验过**。**再追改（数分钟后站长又发截图「要和我刚才发的卡片一样正方形带圆角」——胶囊 999px 全圆头也不对，要的是截图里那种圆角矩形卡片）：.geo-toggle 圆角 999px→7px（--rs-thumb-radius 同款数值，与 Rubber Segment 拇指圆角一致），padding/黑墨白字/描边灰字其余口径不动，六枚全部断言 radius 7px+选中态 rgb(27,28,30)/rgb(250,244,242)+截图目验过**。本地提交未推送

* **后台播放器款式切换改 Rubber Segment + 点击即刻保存（站长发 reactbits.dev/c/micro/rubber-segment 拍板「后台设置音乐播放器按钮使用这种…然后改成点击即刻设置来适配这种特效」）**——reactbits.dev Rubber Segment 原生复刻（原版 React+motion 组件，registry JSON 直取 TSX/CSS 源码按原版常量零依赖复刻，与按住确认/滑动确认/数字弹格同口径）：**外观页「底部音乐播放器」两钮换成一段式橡皮筋分段控件，点选/拖拽松手即保存（PUT /api/admin/appearance {player:{mode}}，原「保存播放器设置」钮撤掉）**。①动效对齐原版：点选非当前项 = 两缘向目标并集拉伸 190ms（EASE_OUT cubic-bezier(.23,1,.32,1)）→ 交接 150ms → 弹簧落位（UI 0.3s bounce0，前缘续力后缘挤压 3px 再 RELAX 0.16s 回弹）；拖拽 = 死区 4px 起手、拇指整块跟手、越界橡皮筋（RUBBER 0.55 公式：拖出 25px 时右缘 145.35=158−rubber(25,158) 实测吻合）、松手速度采样（100ms 窗口）flick>110px/s 走惯性档（MOMENTUM 0.4s bounce.2）+ glide 75 投影选槽；键盘 = 选中项可聚焦（roving tabIndex）+ ←→↑↓/Home/End 直达；reduced-motion 全程直达。②结构 = 原版同构：轨道 grid + 真按钮（role=radio）+ 拇指层全量文字副本（aria-hidden），拇指 background var(--fg) 深墨、clip-path inset 裁窗只露选中副本（浅色主题反色同读）。取色全走后台主题变量（--chip 轨道/--fg 拇指与墨/--bg 激活墨），浅深两态自动跟随。③量测：ResizeObserver + document.fonts.ready 双驱动 measure()，面板隐藏→显示自动重测（实测往返 clip 复位），拖拽中不重排；面板隐藏期间 clip-path 兜底 inset(0 100% 0 0)=零可见。④保存链路：乐观先行（拇指已落位）+ 失败回滚（setValue 翻回+err toast）+ 请求序号防旧响应顶掉新点击；成功 toast「播放器已切换为「迷你播放条（原版）」，访客下次进页面生效」口径。admin 模板 markup 只剩 #playerSeg 空壳（结构 JS 构建，坑 18 零波及），后端 PUT player 分支零改动。实测（真实浏览器逐项断言，1280/390 两档）：结构（radiogroup/2 radio 按钮+拇指副本层/aria-checked roving tabIndex）、点击即存（首帧中间态 160.42px→定格 158px、PUT body {"player":{"mode":"blog"}}、toast 白卡文案）、拉伸动画 rAF 轨迹（158→0 拉伸 → 0.7 过渡 → 弹簧 161 过冲 3px → 回弹定稳 158）、拖拽切换（带速度松手落位+PUT）、点击判定 SLOP（拖出 30px 松手回弹原槽不误切）、键盘 ←→ 切换+焦点跟随、持久化 GET 复核、深浅主题色值全翻（轨道 24,27,38/拇指 245,240,242 ↔ 243,233,232/27,28,30）、390px（宽 315px、无横滚、ResizeObserver 自动重测）、面板往返回归；check-code 五步过。本地提交未推送

* **全站 toast 翻白（站长「不是你这个提示怎么还是黑色的，我要白色的」）**——上一批按原版落地的固定深灰卡（#27272a 底/#f5f5f5 字）被站长否掉：改白卡，按原版同一套 token 结构对调（bg/ink 互换），几何/动画/位置/撤销链路零改动——①卡片：卡底 #27272a→#fff、字 #f5f5f5→#27272a（前台 .swipe-toast-card 与后台 .toast-card 两处同口径）②撤销动作钮：浅色药丸翻成深底白字反色（#f5f5f5 底/#27272a 字 → #27272a 底/#fff 字；悬停 .88/按压 .97/focus 琥珀描边不变）③X 关闭钮悬停：10% 白 → 10% 深墨 rgba(39,39,42,.1)（图标色继承卡字色自动翻深）④引线保持 #f5a524 琥珀不变；右下角 32px/≤600px 16px、燃烧时长、撤销 7 处接线全部不动。实测（真实浏览器逐项断言，含 390px 复验）：后台 1280 卡底 rgb(255,255,255)/字 rgb(39,39,42)/撤销钮 rgb(39,39,42) 底 rgb(255,255,255) 字/引线在场；后台 390 rightGap/bottomGap=16/16、宽 356px+撤销实跑「已下移→已撤销」相册顺序复原；前台 1280+390 白卡全项（卡 343px、bottomGap 184px 让位、深底白字药丸）；check-code 五步过。本地提交未推送

* **全站 toast 补批：颜色对齐原版固定深灰卡 + 撤销动作钮 + X 关闭钮（站长两连修正「完美复刻你是不是听不懂，颜色也要」「参考的不还有撤销，还有X移除操作」）**——上一批实现用站点主题变量取色、且没做动作钮与关闭钮，两处均与原版不符，本批全数补齐：①**颜色=原版固定深灰卡，不随主题深浅**——卡底 #27272a、字 #f5f5f5、引线 #f5a524 琥珀（原版 Swipe Toast 硬编码色板；此前 var(--fg)/var(--apple-card) 系全数替换），卡规格同时对齐全原版：padding 16px、圆角 12px、间距 8px、阴影 `0 1px 2px rgba(0,0,0,.05), 0 4px 12px rgba(0,0,0,.1)`②**撤销动作钮**（原版 .swipe-toast__action 同款：24px 高浅色药丸、#f5f5f5 底/#27272a 字、padding 0 8px、圆角 5px、12px/500、悬停 opacity .88、按压 scale(.97)、focus 琥珀描边）——toast 第五参 opts.action={label,cb} 才显示；带撤销的提示燃烧时长 2600→4000ms（原版带 action 默认 duration 4000）；后台接线 7 处：批量移入相册（逐张回滚原归属）、行内相册下拉（回原相册）、排序（回原顺序）、行内改名（回原标题）、禁用/解封（反转）、相册上/下移（反向移动）、相册重命名（反向改名）③**X 关闭钮**（原版 .swipe-toast__close 同款：24×24 透明方钮、圆角 5px、图标 12px 描边 2.5、::before 命中区外扩 8px、悬停 10% 白、按压 .97）——无条件显示；Esc/键盘触发的关走原版 instant 口径（直达不走下滑动画，data-instant 同款）④**入场/出场动画对齐原版**：入场整卡 translateY(100%)→0 400ms cubic-bezier(.23,1,.32,1)+淡入 240ms（原版 lift）；出场下滑 280ms+淡出 200ms；滑动关闭时卡片带速度下坠+200ms 淡出（原版 swipeOut）⑤**前台登录欢迎浮窗同款补齐**：「进入后台」建成原版动作钮同款（浅色药丸；规则加 .swipe-toast-card 前缀 0,2,0 压过文件后方 .appear-btn 文字链样式）+ 原版 X 钮；右下角偏移 28→32px、断点 560→600px 随批对齐原版口径。实测（真实浏览器逐项断言）：后台 1280px 停稳 rightGap/bottomGap=32/32、390px=16/16，撤销链路三条实跑全复原（排序回原顺序/相册下移反向回原位/行内改名回原标题，均「已撤销」闭环）、X 关闭/Esc/合成滑动全过；前台 1280px（当时深色卡/「进入后台」药丸 rgb(245,245,245)/rgb(39,39,42)）与 390px（卡 343px、X 关闭全过、迷你条让位 184px）全过；check-code 五步过。**追改：本批深灰卡配色经站长「不是你这个提示怎么还是黑色的，我要白色的」翻白为 #fff 底/#27272a 字（bg/ink 按原版同一套 token 结构对调、动作钮深底白字、X 悬停 10% 深墨），详见上方新条**。本地提交未推送

* **全站 toast 轻提示升级 Swipe Toast + 登录欢迎浮窗同款（后台与前台均右下角，站长发 reactbits.dev/c/micro/swipe-toast 要求了解后给建议，拍板「可以，前台的也要这样改成同款右下角即可」）**——reactbits.dev Swipe Toast 原生复刻（与按住确认/滑动确认同口径，原版 React 组件不能直接搬）：**卡片底部一根引线随剩余时间烧完自动关；向下滑走手动关（带速度甩出）；向上拖有橡皮筋阻力、未达阈值松手带速度弹簧回弹；悬停/切后台暂停燃烧不吞消息；Esc 关；键盘可聚焦**。常量对齐原版：FLICK 0.11px/ms、死区 3px、阻力 24px、滑出阈值 40px、回弹弹簧对应 bounce .2（半隐式欧拉+8ms 子步，omega 12.6 zeta 0.8；关闭路径临界阻尼 omega 18≈原版 slideMs*EXIT 280ms）；引线走 WAAPI scaleX 1→0 线性烧完（无 WAAPI 环境 setTimeout 兜底）、拖拽中到点的关闭请求排队到手势结束（原版 pendingClose 同款）；reduced-motion 直达不走动画。落地两处：①**后台 toast 整体升级**——签名 toast(text, cls, sticky) 不变、175 处调用零改动、admin 模板 markup 零改动（卡内结构 JS 构建）；位置=右下角（原版口径 right/bottom 32px、≤600px 16px，与前台同角落），引线烧完=原 2600ms 自动消失口径不变；sticky 常驻无引线仍可滑走/Esc；ok/err 前缀移入 .toast-text::before②**前台登录欢迎浮窗同款化并移右下角**（站长指定）——八页外壳 markup 零改动（结构 JS 构建、进入后台钮/关闭钮 reparent 进卡），引线 6 秒=原停留口径不变；彩蛋系统 Toast（Konami 彩带）经 window.__yhuoWelcomeToast 桥复用同控制器。让位修正（浏览器实测发现并修复）：博客悬浮播放器模式原 96px 会同时压住回顶钮与外观圆钮→桌面抬到 148px、窄屏 184px；AI 页输入条占底部且随多行长高→按输入条顶缘动态抬升（12px 缝隙，pjax 换页重估防内联残留）。实测（真实浏览器逐项断言）：引线烧完自动关（后台 2.6s/前台 6s）、合成 PointerEvent 拖 80px 滑走关闭、悬停引线 paused 超时点不关移开恢复、Esc 关闭、拖拽跟手（死区后位移逐帧核对）、深浅主题目验、390px 手机版（后台与前台右下角及三态让位全过；后台位置经站长修正为右下角 32px/16px 口径）、pjax 跨页内联重估、关闭钮/进入后台钮显隐；check-code 五步过。本地提交未推送

* **后台危险操作确认改「按住确认」（站长发 reactbits.dev/c/micro/hold-button 后拍板「这个放在删除的按钮上面很好」，reactbits.dev Hold Button 原生复刻）**——原版是 React 组件，本站零构建原生栈不能直接搬，admin.js 新模块 askHold 零依赖复刻接进询问弹窗：**危险操作（danger）确认钮换「按住确认」——按住不放液面从左往右涨满 1.5s 才执行，中途松手弹回取消；普通操作（改名/重置密码等）保持点按直通**。①几何/时序常量对齐原版：涨满线性、松手回弹 200ms easeOut（1-(1-t)³）、按压缩放 0.97、波浪振幅 6px、完成守卫「不满 holdTime-50ms 不触发」；液面=clip-path 逐帧裁切（右缘含 0.75/0.25 波浪补偿公式），液锋=SVG 波形 mask repeat-y 平铺双轴位移（流速 cycles=holdTime/1100 与时长换算）；按住时长取 1.5s（原版默认 2s，后台确认场景取更短）②取消路径全齐：松手回弹/漂出按钮 10px（HIT_PAD 原版口径）/窗口失焦/切后台/Esc；键盘 Space/Enter 按住起、松手即取消，按满同样触发（e.repeat 防抖）③完成态：脉冲扩散+文案切「已确认」，展示 600ms 后自动关弹窗执行动作——askSeq 序号作废在途定时器（按住完成前弹窗被关掉/被新一轮 ask 顶掉都不误执行）④防绕过：合成 click（含键盘松手产生的）在按住模式下不当作确认、输入框回车在按住模式下直接吞掉——确认只能靠按满⑤无障碍：aria-describedby 播报「按住 1.5 秒确认」、常态/完成两套文案按阶段互斥播报（液面两层副本 aria-hidden 防三重复读）、prefers-reduced-motion 退化成透明度渐变（无裁切/无波浪/无脉冲）、prefers-contrast 描边。覆盖全部 16 处危险操作（解散相册/移除歌词/移除封面/删除管理员/清空前端错误/删除文件/批量删除/禁用用户/删除账号/清除背景图/删除模型/删除供应商/删除随笔/解绑邮箱/退出其他设备/移除头像）。实测（真实浏览器）：鼠标按住满 1.5s→「已确认」→弹窗关→真链路执行（「退出其他设备」实测「已退出 2 个其他会话」）；轻点无反应（防误触）；按一半松手弹回取消；漂出取消；键盘 Space 按满触发/中途松手取消；Esc 取消；非危险操作（随笔导入）保持点按；深浅主题目验+中途几何断言（液面裁切 36.13%/波浪 mask 位移 -33px/缩放 0.97/危险色辉光）全过；check-code 五步过。本地提交未推送

* **AI 页模型菜单对齐原版 + 「管理模型」改管理员专属（站长「模型选择怎么和人家的不一样，用户为什么会显示管理模型」）**——①原版模型菜单是扁平列表（名字+标签+选中勾、200px 窄栏、36px 行高），此前做成了「供应商分组标题+大行」像旧版后台菜单；现扁平化对齐（去掉分组标题，行规格与 @// 菜单同规约）并接上同一套悬停光斑（跟着高亮行滑动，选中勾由 aria-selected 固定在选中模型上不跟悬停跑）②「管理模型」入口此前对所有人可见，普通用户点进去只会撞后台登录页；现经 /api/user/me 判定身份，仅管理员显示（进页拉一次身份，拉到后重渲染菜单即时生效；失败按非管理员处理，不影响聊天）。实测：管理员身份（扁平行/光斑对齐选中行/悬停跟手/勾不动/管理模型在场）+ 普通用户身份（管理模型隐藏/光斑正常）双身份全过；check-code 五步过。本地提交未推送

* **AI 页输入条完整复刻 Prompt Bar（站长发 reactbits.dev/c/micro/prompt-bar 后拍板「完整复刻」）**——原版是 React 组件，本站零构建原生栈不能直接搬，common.js 新增 pb 子系统（约 670 行）+ site.css 样式段 + ai/index.html markup 升级（输入框 input→textarea、@ 菜单容器、火花 canvas、发送键改 SVG 双态路径）做全量原生复刻：①发送键形变——↑⇄■ 走 SVG 路径逐帧插值（7 点路径 lerp，cubic-bezier(0.77,0,0.175,1) 240ms）叠 8° 倾斜与 0.12 收缩，busy 态 aria 换「停止生成」点击即中止流（复用原 AbortController 链，实测 cancelled→回箭头→aria 回「发送」）②textarea 自动增高——行高 22px 从 1 行长到 5 行封顶 110px 超出滚动③@ 来源菜单——6 项（文件/音乐/相册/随笔/留言板/课表），文件项走原附件选择器，其余发送时抓站内真实数据拼「【站内数据 · 音乐】…」块注入（实测请求体带真实歌单「晴天 - 周杰伦.mp3／远航星的告别.mp3」，来自真实 /api/playlist）④/ 指令菜单——5 条（总结/提要点/润色/翻译/解释）发送时展开为提示词模板⑤强度面板——原强度下拉换成 Prompt Bar 滑杆面板（拖拽+键盘 Home/End/←→），拉满触发火花 canvas（0.14s 生成间隔/30 枚上限/0.8s 能量衰减/面板顶部脉冲发光，实测拉满火花 6967px 渲染）⑥听写——SpeechRecognition（zh-CN），不支持环境自动隐藏按钮⑦@/模型/强度三菜单互斥+Escape 依次关闭+reduced-motion 全降级（形变/火花/滑杆动画直补）。接线：submit 先过 pbExpandDraft（/ 展开+@ 抓数据）再走原发送链，aiStopBusy 经 pbSetBusy，destroyAiPage 挂 pbTeardown 防 pjax 残留。实测：@ 菜单键盘选择、/ 指令展开、自动增高封顶、强度拉满火花、形变与停止链、模型菜单回归互斥、390px 无横滚发送键完整、深色主题目验、pjax 往返零错误、重载后回归零报错；check-code 五步过。**追改（站长「思考强度滑块改成圆形」）**：把手 14×28 胶囊改 18×18 圆形（top 2px 居中于 22px 轨道），fill 宽度换算同步 +7px→+9px（半宽），两端/中档几何实测圆心对齐零偏差、390px 面板内不越界。本地提交未推送

* **后台上传改「滑动确认」（站长「放在后台的上传确认，就这样执行」，参考 reactbits.dev Slide Commit 原生复刻）**——原版是 React+motion+hugeicons 的滑到最右才确认的控件，按原版几何/时序常量做零依赖原生复刻（admin.js 工厂 makeSlideCommit）：拖到最右 —— 把手随拖拽从左手把窗逐帧展成整条胶囊（clip-path 逐帧裁切，同原版单一元素裁窗口径）、松手未到底带速度感弹簧回弹（刚度 580/质量 .9/阻尼取临界值 62%，对齐原版 stiffness/mass/returnBounce）、拖拽反向有 8% 收缩挤压；上传中把手变转圈（最短 300ms 防闪，原版 MIN_PENDING 同口径）→ 成功整条冻结展开成绿色药丸（对勾+「已上传 N 个」，停留 1.5s 自动复位，原版 holdMs 同口径）；失败整条染红抖一下（抖动序列 [0,-5,5,-3,3,-1,0] 450ms）弹回原位、失败原因就地显示。①接线：点「上传」不再直接开传——上传入口换成滑动确认条（原按钮隐藏留句柄），拖入/点选只填进「待上传」选区并提示「向右滑动确认」，所有上传统一走滑动确认（uploadFiles 改 Promise 化，resolve/reject 供 pending/done/error 三态；全失败/无文件/会话过期均 reject 出失败态不悬 pending）②键盘无障碍：role=slider + ArrowRight/Up 步进 10%、End 直接提交、ArrowLeft/Down 回退、Home/Esc 归零，aria-valuenow/valuetext 随拖拽百分比更新 + aria-live 播报状态（对齐原版可访问性口径）③reduced-motion 降级：无抖动/脉冲/悬停膨胀，收尾改 200ms 直补间（原版 prefers-reduced-motion 口径）④主题自适应：轨道 --input-bg/把手 --brand/成功 --ok/失败 --danger，浅深两态由 YIQ 取反色规则保证对比度；窄屏 ≤640px 高 44→40；胶囊首帧兜底裁窗与 JS 量取等值（面板 hidden→visible 经 ResizeObserver 重量取）⑤实测：390px+桌面两档滑条几何/键盘/失败态（无文件「请先选择文件」染红抖回）全过；真实上传链路（页面内构造 2KB mp3 → 密集拖拽到底）pending「正在上传 1/1」→ done「已上传 1 个」绿药丸 + 队列行/进度条/toast 同步、1.5s 自动复位；拖入 2 文件只填选区不出队（toast 引导）、短拖/中途松手弹簧回弹、深色主题目验、刷新后零报错；测试媒体行与 KV 对象经真实 DELETE API 清理、临时会话删除。check-code 五步过（坑 18/23 零波及：admin 模板只改一句提示文案，无内联脚本改动）。本地提交未推送

## 2026-10-14（五）：登录/注册验证码输入改「数字弹格」微交互（参考 reactbits.dev Code Slots，原生复刻零依赖）

* **验证码格子输入（reactbits Code Slots 的原生复刻）**——站长问「验证码输入是否可以使用这个动效」后拍板做：React Bits 组件是 React 生态，本站零构建原生栈不能直接搬，改原生 CSS+JS 复刻交互——JS 工厂 __initCodeSlots 把既有单个验证码输入原地包进 6 格镜像容器：真输入视觉透明+绝对定位铺满容器，继续承担全部原生能力（聚焦/键入/粘贴/短信自动填充 autocomplete=one-time-code/移动端数字键盘），6 个 .code-slot 只做镜像显示；单字弹入（scale 0.4→1.12→1 过冲回弹，cubic-bezier 双段模拟弹簧），焦点高亮当前位，清空整组下沉淡出示意。①零 markup 改动：八页外壳 markup 一字未动（坑 23 风险归零），工厂在 common.js 启动链按 id 自动接线（gateCode 登录卡验证码行 + pemailCode 资料卡绑定邮箱行），提交逻辑读的仍是原输入框 value，前端 /^\d{6}$/ 校验与后端零改动②输入清洗：粘贴「123 456」带空格/非数字自动过滤只留数字（截 6 位）③动效守规约：prefers-reduced-motion 下全部动画关停（静态镜像仍工作），格子 aria-hidden 纯装饰不重复读屏④主题适配：格子取色全用 --apple-* 变量自动跟随 15 套主题；四复古主题并入既有直角语言（win98 另给凹陷双线边+深色暗色变体）；390px 下格高 40→36px、间距 8→6px，实测 6 格不挤无横滚⑤修一处特异性坑：.login-field span（12px/600/灰）会压 .code-slot，选择器带 .code-slots 前缀提特异性压过。本地实测两档（390px+桌面）：逐字键入镜像+当前位高亮+只弹新落格、粘贴 6 位弹成小浪、退格不弹、非数字过滤、clear() 清空+下沉类自动摘除、聚焦/失焦、win98 与 win98 暗色、390px 无溢出、刷新后启动链自动接线（gate+pemail 两处各 6 格）全过；浅/暗两态截图目验过。check-code 五步过。本地提交未推送

* **验证码「确认态/错误态」补齐（站长复查「验证码正确格子合并显示对勾」——原版 Code Slots 确有 status=success 这段，首批只做了输入段）**——拉原版 React 源码核清时序后原生复刻：①成功态——校验通过时主题色洗条从中间铺开把整排连成一块（视觉即「六格合并」）、数字逐格下沉隐去、对勾（SVG 描边勾）延迟 0.28s 弹性升起（WASH 0.3s / 下沉 60ms+i·30ms / 勾 0.35s bounce，全对齐原版常量），展示约 0.76s 后复位再执行后续动作（注册通行/重置回登录/2FA 通行/绑定刷新卡片），期间 readOnly 锁键入+按钮保持禁用防双提交②错误态——整排染红（边框+底色 color-mix 红调）、有字格从右往左逐个 evaporate（20ms 步进、300ms 蒸发），排空后自动清空复位；排空期间忽略键入（原版 busy 同口径）③触发口径：四处提交流程（注册/重置密码/登录二次验证/绑定邮箱）按「验证码本身不可用」类错误文案判定（不正确/过期/失效/次数过多/校验失败）才染红——用户名占用等失败服务端刻意未消费验证码，排空反逼用户重取（与 register.js 前置检查口径同源）④reduced-motion 全降级（状态直达：成功数字即隐+勾即现、错误数字即隐）⑤格子结构升级：数字移入 .code-slot-ink 墨层（状态动画只动墨层，格子底不受影响，对齐原版 fill/ink 分离），洗条 z1 只盖格子、输入层 z4 始终可聚焦。实测：真实链路错误态（错码提交→染色排空→563ms 自动复位，服务端真返回「验证码不正确（还剩 2 次机会）」）+成功态目验（整排紫色洗条+白对勾）+错误态目验（红框红底+数字蒸发中）+刷新后自动接线回归，全过。本地提交未推送

## 2026-10-14（四）：新主题「爱弥斯 · 星海轻歌」——鸣潮角色第二位，与达妮娅同款全链路

* **第 15 枚主题「爱弥斯 · 星海轻歌」（aemeath）**——鸣潮 3.1 限定五星爱弥斯（星炬学院的电子幽灵，迅刀·热熔，别名飞行雪绒）专属配色：电光粉发的丁香粉 × 长航星辉的星紫，与达妮娅「玫瑰粉×焰金」错开冷暖。浅色=纸底透紫粉（#f9f4f9），深色=星海夜空紫黑（#14101d），光斑=丁香粉×星紫；::selection、链接悬停渐变、首页光斑、开场封面、滚动条全程跟随。外观抽屉色板第 15 格，后台也可设为站点默认。达妮娅主题全链路照搬一遍，一个不少：①两层星屑（背景 20 细屑 + 前景 6 大屑 z30，负延迟预填，reduced-motion 不注入）②右缘立绘水印（官方全身立绘 webp，浅 .18/深 .26）③左下角看板娘随主题进出（静态立绘+台词气泡，点击/空闲冒一句，台词换爱弥斯口吻「你，看见我了？」「飞行雪绒，起飞！」等 8 句）④暗色模式不显示星屑（2026-10-14 站长要求与达妮娅同口径，前台 html.dark + 后台 [data-theme=dark] 两条门控，聚光背景一并隐掉）⑤手机端：子页底垫 112px 让位看板娘、前景星屑 ≤600px 缩到 4 枚治雾感、回顶钮让位等既有规则经 data-accent 选择器直接覆盖到 aemeath⑥首页视频轮播主题感知（THEME_VIDEO_RE 加 aemeath 前缀，素材到位后照前缀命名即自动归组；本地暂无 aemeath-*.mp4，过滤后为空自动回退全量清单，轮播永不空）⑦后台氛围整套跟随（admin.css 暗色聚光+两层星屑+右缘水印+左下角看板娘，admin.js ADMIN_THEMES 注册表+__adminChibiSync 随站点默认主题切角色，无角色主题回落达妮娅不空场）⑧角色素材包 aemeath/（官方图 6 张：全身立绘/遗物套装×3/头像/主页形象，BWIKI 官方游戏资料站源，manifest 带 album 字段「爱弥斯 · 官方」，打开后台即自动同步进相册，_routes.json 静态排除已加）。素材来源与处理记录见 aemeath/credits.md（二创组与官方 PV 同日追批补齐）
* **common.js 注册表化（为多角色主题铺路）**——CHIBI_THEMES 主题注册表（sprite/alt/两层星屑类名/立绘水印类名/台词表）替代 denia 专属分支，__chibiSync 按注册表挂/卸元素与切换素材，新增角色主题只需加一个注册项；accentNames 加「爱弥斯」。八页外壳色板第 15 格逐字同步（check-code 步骤[4] 610 行比对过），服务端 appearance.js ACCENTS 白名单同步登记。本地实测：浅色全元素断言（看板娘/20+6 星屑/水印/无达妮娅残留）、暗色门控（星屑 block→none→block）、切回达妮娅回归（无爱弥斯残留）、390px 手机端（看板娘 88px/底垫 112px/前景 4 枚）、后台 __adminChibiSync 三向切换（爱弥斯⇄达妮娅⇄无角色回落）全过；check-code 五步过

* **「爱弥斯 · 二创」同人图组 14 张补齐（素材包收尾）**——与达妮娅二创批（2026-10-11）同口径：safebooru `aemeath_(wuthering_waves)` 790 帖全抓（dapi pid 0~7；yande.re 的 `aemeath` 标签查证 type=4 是同名单纯画师，非角色）→ 无 AI 标签+分辨率≥1400+硬排除敏感词清单（safebooru rating 字段恒 q 不可信）→ 649 过滤 → 有源 solo 池 → 16 张缩略图目验 → 终选 14 张；**剔除 2 张**（female_rover 双人构图、4girls 群像）。画师署名：safebooru 画师标一律 type=0 不可用，改「source 原链+画师样式标签」交叉——x.com 源取 @handle，pixiv 源走官方 ajax 接口查名（pong2/auui/do_brando/hikaku 四个标签与 pixiv 名互证，auui 另经 yande.re type=1 确证）；8 张 X/Twitter+6 张 Pixiv。原图最大 12.7MB 经 PIL 长边≤1800 转 webp q82，单张 55~521KB 共约 2.1MB，`aemeath/fanart/` 同构命名 aemeath-fanart-01~14。manifest 加 14 条目（album「爱弥斯 · 二创」，标题带画师名），开后台自动同步进相册；逐张署名与来源帖/原链见 aemeath/fanart-credits.md，画师要求下架联系站长即删。表情包贴纸组经站长拍板 2026-10-14 不做（站内不收表情包组）；官方 PV 同日追批补齐见下条
* **官方 PV 进首页轮播（爱弥斯主题链路最后一环补齐）**——B 站鸣潮官方账号（官方认证核验 mid 1955897084/role=3/539 万粉）《鸣潮》共鸣者「爱弥斯」PV | 祝福合集 P1【中】版（BV1EAFTzeEfY 4 分 P=中日英韩，取 P1 与站点受众一致，270s）：非登录 playurl（platform=html5 type=mp4）最高仅 360P，h264+aac 单文件 17MB——低于 25MiB 上限免 ffmpeg 压缩，CDN 直取入 video/aemeath-pv.mp4；video/playlist.json 同步追加（syncStaticMedia 的 video job 现成，推送后开一次后台即自动进曲库与静态清单同名去重共存）；THEME_VIDEO_RE 的 aemeath 前缀零改动生效。本地四态断言：aemeath 主题只播 aemeath-pv.mp4（且正常起播）、默认主题全量清单、denia 主题仍只播 denia-pv.mp4、切回 aemeath 恢复——「过滤后为空回退全量」「当前视频仍在列表不重载不打断」两条既有护栏实测 behaved as designed（本次过滤恒命中，回退路径由上一批验证）。YouTube 官方源 yt-dlp 被「Sign in to confirm you're not a bot」拦（无登录态不可用），B 站为本次可用源
* **「爱弥斯 · 二创」14 张全量替换为库街区版（站长指定图片来源，safebooru 旧批同日下线）**——站长发话「图片什么的可以去库街区」「就这些图片足够了」，即以库街区（kurobbs.com，库洛官方社区）重做二创组：搜索接口 POST forum/search/v2/join（keyword=爱弥斯&gameId=3，pageIndex 翻页，token 留空可匿名）抓全 586 帖 → 357 帖带图 → 点赞排序+人工筛（攻略/表情包/截图感先剔）→ 24 帖候选拼图目验（6 张存疑图放大复核，原 #14 为 2560×1440 游戏截图感剔除）→ **终选 14 张，纯点赞序 14349~1011**；剔除 10 张=攻略×2+表情包×1（站长明确不收）+截图感×3+点赞垫底×4（她是猫 997/新春特别篇 910/画了爱弥斯 614/别哭啦 495）；多图帖取首图，01/08 为「启程！公路片续集」同系列漫画两章双收。图片 CDN prod-alicdn-community.kurobbs.com 须带 Referer: https://www.kurobbs.com/ 直取成功；PIL 长边≤1800 转 webp q82，单张 41~357KB 共约 2.7MB（旧批 2.1MB 删除），文件名沿用 aemeath-fanart-01~14 同构替换零改码。manifest 14 条目重写（标题=帖子标题+画师名，album「爱弥斯 · 二创」不变），本地 D1 整组删除重灌（DELETE album 14 行 → 后台 import API 分 2 批≤12 文件/请求灌回 14 行，临时会话即用即删）；相册页逐项断言过：爱弥斯 · 二创 14 张/官方 6 张/达妮娅组无损、无 safebooru 旧标题残留、展开照片墙 14 条署名齐全。fanart-credits.md 全量重写为「画师+帖子标题+原帖链接」表（kurobbs.com/mc/post/<id>），抓取与筛选取舍记录含后续加图途径；credits.md 渠道注记同步

## 2026-10-14（三）：手机版信息密度批 + 无用文案清理 + 达妮娅暗色不显示泡泡

* **手机版信息密度批（站长实报「手机版的UI缩放有点大了可显示的内容太少」）**——排查结论：字号本身已合理（根字号 16px 标准、正文 16px、课程卡 11~14.5px），吃屏的是留白——子页顶部固定留白 96px + 课表页头（眉题+标题+引导语）135px + 今日卡 131px，390×844 首屏滚到 471px 才见到第一张课程卡（正好半张）。修复全在 site.css 末尾「手机版信息密度批」段，桌面零改动：①子页顶部留白 96→68px（≤640px，与 AI 页 2026-09-06「向上移动不要太多空」同口径 68=胶囊下沿+余量，其余子页跟进；特异度与原 0-3-2 通用规则相同靠源码顺序取胜）②卡片内边距 16→12px（≤640px，全部子页苹果卡+外观抽屉/个人中心等浮层卡同步收紧）③课表页头专项（≤560px）：装饰性英文眉题 SCHEDULE 隐藏、标题 26→22px、今日卡/星期筛选行/视图切换条下间距 14→10px、今日卡内边距 12px 14px、课程卡间距 12→10px。实测 390px：第一张课程卡起点 471→382px（多出约一整张卡的可见内容）；七个子页逐页过（68px 全生效+无横向溢出）；桌面 1280px 回归 96px/30px/眉题/23px 内边距全零变化
* **无用文案清理（站长「这段话没必要显示吧」起，全站扫了一遍可见文案）**——①课表页引导语「按星期查看，正在上的课会标出「正在上课」。切到「编辑」可排课、导入 WakeUp 课表、设置邮件提醒。」整段删除（功能入口就在页面上无需文字解释；桌面手机同步生效）+ .sched-page-lead 两处死 CSS 清掉②随笔页装饰 lead「一些个人思考、日记和零碎的感悟——不成文章，随手记下。」整行删除（与课表同类装饰句），.notes-lead 死 CSS 与滚动模糊揭示清单同步移除（site.css 两处 :is(...) + 注释 + common.js 顶部 SEL 选择器——该清单两侧要求同步改，只改一边会导致采集与揭示不一致）③随笔页空态「还没有随笔。写一条：往 notes/notes.json 加一条 {date, mood, text}（date 形如…）…」→「还没有随笔。」（内部 JSON 格式不再暴露给访客；JS 接口失败另有动态文案「随笔清单加载失败。」互不影响）④关于页空态「docs/docs.json 里还没有文档条目。」→「暂无文档。」。同批扫过判定保留的：留言板空态「来抢个沙发」（访客互动鼓励）、首页打字引言（一键 API 页面性格）、状态页副标题（说明 60 秒自动刷新机制）、卡片 eyebrow（全站统一设计语言）；相册空态「在后台「图片」页上传照片…」与博客页 DEMO 占位内容（页头「预览 · DEMO」+ 链接导航卡两张演示链接）为低优先级，站长未拍板前不动。验证：390px 两页新文案生效+无横滚；check-code 五步过
* **达妮娅暗色模式不显示泡泡（站长「达妮娅主题下，暗色模式下就不要显示气泡特效了」）**——纯 CSS 门控不动 JS 挂载：前台 site.css 加 html[data-accent='denia'].dark 下 .denia-bubbles（背景 20 细泡）与 .denia-bubbles-fg（前景大泡）display:none，暗色档顶部聚光背景一并隐掉；后台 admin.css 加 [data-theme="dark"] 下同口径隐藏（前台暗色是 html.dark 类、后台是 data-theme 属性，两套机制各配一条）。切暗色即时生效（含 View Transitions 圆形揭示切换瞬间）、切回亮色自动恢复；达妮娅其余氛围（右缘立绘水印/画布光晕/左下角看板娘）暗色下照常。实测前台与后台亮→暗→亮三态：泡泡 block→none→block，水印全程 block；check-code 五步过

## 2026-10-11：新主题「达妮娅 · 粉焰剧场」+ 角色素材包 + Q版看板娘

* **第 14 枚主题「达妮娅 · 粉焰剧场」（denia）**——鸣潮角色达妮娅专属配色：粉发的玫瑰粉 × 热熔的焰金 × 终幕剧场的暗夜李紫。浅色是暖白透粉的纸底，深色整套换成剧场幕布紫黑，光斑=玫瑰粉×焰金（画布光晕、首页光斑、开场封面自动跟随）。外观抽屉色板第 14 格，后台也可设为站点默认
* **角色专属小细节**（仅此主题）：文字选中变玫瑰粉、正文链接悬停出现粉→焰金渐变下划线、页面角落多两枚柔和的泡泡光斑（呼应技能「泡泡与饵」）
* **Q版看板娘（真·表情包）**——切到达妮娅主题，左下角出现 Q版达妮娅：19 款表情 GIF（12 款站长收集的官方表情包 + 7 款 Tenor 社区 chibi：待机眨眼/趴桌打瞌睡/嘟嘴/放大镜偷看/点头/比心/转圈小花，已自托管并附署名清单 denia/chibi-credits.md），轻轻浮动，点一下换一款表情并冒一句台词，放着不动她偶尔自己也会说话；GIF 加载失败自动回落官方全身立绘；切回别的主题她就退场；「减弱动态效果」开启时无动画且不出现泡泡群
* **角色素材包进相册**——相册页新增「达妮娅 · 官方」组（14 张官方图：立绘、卡池卡图、角色设定图、抽卡定格、版本美术）；后台打开时自动从素材包清单同步并按相册分组。「达妮娅 · 二创」组也随包自带 12 张同人图（画师署名直接写在图题里，完整来源清单见 denia/fanart-credits.md），开后台自动同步、无需手动上传
* **首页视频轮播新增官方 PV**——达妮娅 PV「人类伪装指南」，且**达妮娅主题下轮播只播这一段**（主题感知过滤，切回其他主题恢复完整清单；正在播的视频若两个清单都有就接着播不重载）；IGN 战斗演示（开头是其他角色）与技能展示（战斗画面）经站长拍板均不入轮播，已删（git 历史可找回）
* **主题元素可见化**——导航激活胶囊从墨黑换成玫瑰、首页时钟的毫秒与冒号染玫瑰、页面右缘常驻一幅淡淡的达妮娅立绘水印（官方全身立绘）、三枚大而淡的泡泡飘在内容之上（不挡点击、不遮文字）
* **流星换泡泡**——达妮娅主题下全站流星退场，一群泡泡从页底缓缓升起（「泡泡与饵」技能签名）；顶栏胶囊、卡片、滚动条同步染粉，深色档顶部有一道舞台聚光
* 上线后首次打开后台会自动把素材包同步进相册（官方 14 + 二创 12 共约 26 张，超 12 张会分批自动续传，稍等片刻）
* **左下角清场 + 表情包进相册**——达妮娅主题的泡泡（背景+前景两层）生成时避开看板娘的角落，左下角只有她一个人；站长的 12 款 GIF 表情包做进静态素材包，相册页新增「达妮娅 · 表情包」组（灯箱里动图会动），官方/二创/表情包三组并列
* **后台管理界面刷成达妮娅**——后台亮/暗两套配色对齐前台粉焰剧场：浅色暖白透粉纸底+玫瑰粉主题色，深色暗夜李紫幕布+粉金提亮，亮暗切换机制不变；前台那套氛围也一并搬了进来——顶部画布光晕、满屏升起的泡泡、右缘立绘水印、左下角的达妮娅（会冒台词）
* **后台音乐页「匹配封面（QQ 音乐）」**——一键按歌名搜索 QQ 音乐，把首个匹配结果的专辑封面下载存进本站（不热链），给没封面的歌批量补上；已有封面自动跳过、每轮 10 首自动续跑
* **看板娘=静态官方立绘**——左下角的达妮娅是官方全身透明立绘本体，不再轮换 GIF 姿态与贴纸；交互只剩台词气泡（点击冒一句、空闲偶尔自己说一句）；达妮娅主题的泡泡生成时避开她的角落，左下角只有她；站长收集的 12 款 GIF 表情包 + 她的 7 款姿态 GIF 都在相册「达妮娅 · 表情包」组（19 张全套，灯箱里会动）
* **线上部署修复：单文件 25MiB 上限**——全量推送后线上一直停在旧版（构建 Failure）：denia-pv.mp4 26.3MB 超 Cloudflare Pages 单文件 25MiB 上限约 113KB；重编码压到 21.3MiB（画质目验无损）后部署成功。以后入库媒体单文件必须 <24MB，更大的走后台 KV 上传
* **迷你播放条闲置自动收纳**——播放条不再常驻：5 秒无交互整条下沉藏起，鼠标/触点移到屏幕底部边缘即浮出（被动监听，不挡任何点击），键盘 Tab 聚焦也能唤出；悬停条上或曲库/频谱面板开着时不误收，收纳时右下角回顶按钮回位；悬浮播放器（博客款）行为不变
* **二创图 12 张做进素材包**——yande.re / safebooru.org 公开图站开放 API 抓取（danbooru/konachan 被 Cloudflare 挑战拦走不通）；rating:safe 全年龄、排除 AI 生成、缩略图逐张目验，另剔除 3 张疑似官方图保证「二创」组纯度；画师经图站标签类型核实（sigrika 等社团名未冒充画师），署名见每张图题与 denia/fanart-credits.md，画师要求下架联系站长即删
* **课表手机端布局重排（站长实拍手机截图「课表界面不美观」）**——①课程卡从「时间列+内容列」左右两栏改上下堆叠：首行=等宽时间+周次+徽标同排（长周次超宽截断省略号，此前长周次文本会把课名/教师挤成两三个字一行的窄竖条），课名/教师/地点整行铺开；②星期筛选胶囊（全部/周一~周日）改单行横滑（隐藏滚动条+惯性滚动，两行收一行省一截竖向空间）；③课程信息行教师/地点/提醒拆成整项 span（CSS nowrap），换行只发生在项与项之间，不再出现「地/点：526」半句折断；④周次文本压缩：纯奇/纯偶满序列再压一档——「2,4,6,8,10,12,14,16,18周」→「2-18双周」（与编辑框 schedParseWeeks 单双周解析同规则可无损回填，node 单测 10 组往返全过；中间真缺周的保持逐段）；⑤达妮娅主题手机端 .page-main 底部让出 112px+安全区，页面最后一块内容能完整滚到左下角看板娘上方不被立绘/气泡盖住（特异度须压过子页 main.page-main 的 padding-bottom:24px，选择器写 html[data-page][data-accent=denia] main.page-main）。桌面端 ≥561px 零改动。390px 视口本地实测：堆叠/单行横滑/整项换行/2-18双周/底部留白 112px/无横向溢出全过+check-code 五步过
* **手机版全面视觉合规批（站长要求「审查一下手机版页面还有没有视觉不合规的地方」——两路只读代理深扫 site.css 9253 行/common.js/blog-player.js/八页外壳 + 浏览器逐项断言，9 项修复）**——①**右下角浮层重叠**：回顶钮(right28/bottom92/48px)与外观圆钮(right12/bottom84/40px,z165)圆心距约 20px<半径和 44px 必然叠住——≤560px 回顶钮让位（right16/bottom136+safe-area，mini-active 同值；圆钮有拖动记忆不能动）②**随笔标题超长撑卡**：.note-title 补 word-break:break-word+overflow-wrap:anywhere（无标题随笔取正文前 24 字，开头是超长 URL 时 CSS 断词兜底）③**外观圆钮跨视口钳制**：存档是绝对像素，宽屏拖到上部的钮在手机上贴顶栏——vw≤600 时 bottom 下限 40→96px（applyStored/拖动钳制/存档写入三处同口径，桌面零变化）④**课表编辑工具区手机折行**：date 收 108px+按钮 12px+gap 收紧，toolbar-right 从 3 行收进 2 行⑤**达妮娅前景泡泡手机端雾感**：≤600px 注入参数 90~170px→60~110px、sway ±80→±40、6 枚→4 枚（实测 75~108px）⑥**相册旋转残留**：展开时 inline minHeight 是展开瞬间锁的，旋转后立即收回用旧视口高锁错——resize 防抖 200ms 清展开残留 inline（收回时现量现锁，不再预锁）⑦**播放球跨断点悬空**：桌面拖过的球（内联 left/top）缩到 ≤859px 悬在屏中部且 CSS 68px 避让失效——resize 监听进 sheet 布局时清 root 内联 left/top/right/bottom（实测 300,250→311,780 回右下角）⑧**课表周视图手机列宽**：minmax(0,1fr) 390px 每列仅 39px 字挤一列——≤560px 改 minmax(86px,1fr)+节次列 24px，保持横向滚动（实测列 86px 可滚）⑨**课表触屏拖选（新功能）**：手机排课此前只能逐节添加——touchstart 起格+grid touchmove elementFromPoint 反查格（含命中课程块时按 gridColumn/gridRow 反解）+touchend 走既有 dragStart/onCellEnter/onCellUp 状态机，350ms 合成 click 屏蔽防双开；.sched-empty-cell 窄屏 touch-action:none 起手不滚页面，鼠标路径零改动（实测划选周五 1-2 节预填正确+无双开）。iOS 输入框 16px 一项经站长确认跳过（用安卓）。桌面 1280px 回归：回顶钮/圆钮默认位、鼠标拖选预填、周视图无横滚、date 框 119px 全部零变化+check-code 五步过；已推送上线（线上指纹 site.css?v=08c7dc67 探测通过）

## 2026-10-08：四款复古主题（连「形」一起换）+ 后台默认主题色修复

* **外观面板新增四款「很多年前的网站」复古主题**——Win98 经典（银灰桌面 + 海军蓝标题条 + 浮雕按钮）、早期门户（淡蓝底 + 深蓝页头条 + 宋体大字报）、CRT 终端（黑底荧光绿等宽字 + 扫描线 + 磷光辉光）、老书纸（米黄纸 + 墨绿/砖红 + 衬线书卷气）。不只换配色：直角卡片、宋体正文、经典链接色（未访问蓝 / 已访问紫）、顶栏毛玻璃换实色标题条，真的是「老网页」的形
* **四款都带深浅两档**，画布光晕、开场封面跟着换纸；CRT 深色档是最带感的一张：黑屏、扫描线、荧光绿辉光
* **后台「外观」页默认主题色圆点同步补到 13 枚**，并修复了一个隐藏问题：此前在后台把站点默认主题设为青花/青瓷/水墨/焙茶会被静默拒绝（服务端白名单漏登，提示「未知主题色」），本批一并修好
* 色板一排放不下 13 枚时会自动换行，窄屏不挢压
* 头像保持圆形不跟著变方——方头像是「坏掉的复古」

## 2026-10-06（二）：开场进度条（分快慢两套）+ 加载完直接淡出

* **加载动画结束后封面直接淡出**——原先是圆形从满屏收拢成一个点，现在改成简单的淡出：停留片刻后整层封面渐渐消失，页面就在下面。字标随封面一起淡出，页面内容正常显现不跟着动。整个过程全程显卡加速，打开过程不再卡顿
* **开场多了一条加载进度线，线路快慢自动换两种走法**——网络快时是一条匀速走完的细线（时机与揭幕严格对齐，点一下会迅速冲满再揭开）；网络慢时改成**真实加载进度**（随资源实际到位情况涨落，走到100% 才揭开），并带流光提示。慢线路下最多等一会儿就强制揭开，不会把页面一直捂在后面
* **打开过程不再卡顿**——原先开场动画和卡片入场动画叠在一起跑，两批都在做逐帧重绘，1.8 秒里一直在卡。现在卡片的入场效果改为等开场结束后再开始，页面打开明显顺滑
* **开场节奏明显放缓**——之前太快的不只是数字小，而是**揭幕抢在字标站稳之前**：副标要 1 秒多才淡入完，停顿却只有 0.62 秒，于是「字标还没看清就被收掉」。现在字标入场放慢、副标完整淡入后留一点呼吸才开始收拢，全程约 1.8 秒（原 1.5 秒→先前调快到 1.1 秒，现回到更从容的节奏）
* 网络慢时会自动压缩等待时间，封面不会一直捂住

## 2026-10-06（一）：开场动画修三处+ 加开关 + 节奏加快

* **揭幕那一下不再整页横向跳一下**——之前开场期间为了锁滚动会临时藏掉滚动条，页面因此窄了约 15 像素，封面一撤走滚动条回来、页面又宽回去，整个页面在揭幕瞬间横向跳一下。现在滚动条槽位恒定保留，揭幕前后宽度完全一致
* **设了自定义背景的访客，揭幕前后是同一张画布**——之前封面是不透明的纸底，会把背景图和流星层整个盖住，揭幕瞬间背景「啪」一下出现；现在纸底透明、只保留那圈暖橙光晕，背景图从头就在下面，揭幕前后连续无跳变
* **节奏加快约四分之一**——字标停留 0.88→0.62 秒、圆形揭幕 0.6→0.48 秒、点击跳过 0.26→0.2 秒，全过程约 1.1 秒（原 1.5秒），字标看得清但不膈应
* **后台外观页新增「开场动画」开关**（功能开关卡片里第六项）——关掉后访客不再演首帧动画，页面内容与外壳一概不动。与其余五个开关同一套机制：保存后访客下次进页面生效；某台设备第一次访问时没有缓存会照常演一次，之后就按开关走了
* 顺手清掉一个失效的内部标记类与三处与代码不符的注释（纯内部整理，对行为零影响）

## 2026-10-04（一）：全屏开场动画（每个标签页一次）

* **第一次打开站点有一段约一秒半的开场**——暖白纸底和顶部那圈暖橙光晕先登场（和进站后的背景是同一张画布），YHUO 字标带着一颗陶土色小圆点浮现、下面一行「个人主页」，然后封面向页面中心收拢成一个圆点、露出真实首页；收拢和深色模式切换是同一套圆形语言（那边是摊开、这边是合拢）
* **同一个标签页只演一次**——刷新、前进后退、站内切页都不会再看到；新开标签页会再有一次。点一下、按任意键、滚一下滚轮都能立刻跳过
* 从分享链接直接落到某篇随笔（网址带 #）时不出开场，直奔内容；系统开了「减弱动态效果」也不出
* 网络慢、内容还没到时开场会自动缩短停顿少耽误人；就算脚本彻底加载失败，封面最多捂 9 秒自动揭开，绝不会把站点捂死

## 2026-10-03（九）：图片网格文件名——截断根治 + 悬停滚动读全名

* **长文件名不再被卡片拦腰切断**——之前名字太长时文字会从卡片两边溢出被硬裁（开头结尾都不见、归属下拉也被裁掉一半），现在规范地显示为「前缀…」省略号收尾，尺寸日期和归属下拉完整
* **鼠标放到名字上会自动滚动展示全名**——省略号收尾时信息会缺，现在悬停超长的文件名，文字会缓缓向左滚动让你读完整名字（到头停一下再折返，速度按名字长度自适应）；移开就收回省略号状态
* 根因是个潜伏很久的样式冲突：列表行的基础排版规则（内容居中收缩）一直作用在网格卡片上，名字一长就把信息区撑到两倍卡宽再被整体裁掉；修复后文字乖乖待在卡片内、超长走省略号、悬停可读全文

## 2026-10-03（八）：后台上传框改紧凑横条

* **上传区小了一半多**——原来是一个 130px 高的大框（大图标+按钮+说明竖着排三行），现在压成一行：小图标、选择文件按钮和说明并排，三页（音乐/视频/图片）同时生效
* 点击选择、拖文件/整个文件夹进来这些用法完全不变

## 2026-10-03（七）：后台相册管理优化——封面缩略图 + 相册排序

* **相册侧栏有了封面**——「图片」页左侧每个相册显示该相册第一张照片的缩略图，一眼看出哪个相册是什么内容（空相册显示占位底色）
* **相册可以排序了**——点相册行尾的 ⋯，新增「上移 / 下移」；后台排好的顺序，前台 /album/ 的牌堆和照片墙立刻跟着变（挂了很久的待办清账）
* 顺手加固：管理清单不再吃浏览器缓存（刚改完立即看到最新状态）；拖图片进相册时的落点提示更明显

## 2026-10-03（六）：随笔卡片「按角下陷」3D 按压手感

* **鼠标压在卡片哪个角，哪个角就向下陷**——卡片带 3D 透视，悬停位置越靠近某个角，那个角越明显地仰进屏幕、对角微微翘起，像按一张真实卡片的一角；移到中间是整体轻压，移开平滑归位
* **压痕跟着指尖走**——压下去的位置会出现一小片凹陷暗影，光标移到哪里暗影跟到哪里，凹陷感更真实（而不是整张卡浮着一层固定阴影）
* **按住不松会拍平压得更深**，松开快速回弹；边框保持原色不变（站长要求悬停不要描边），时间轴挂点变实心保留
* 触屏设备不启用（滑动浏览不会带歪卡片）；系统开了「减弱动态效果」时自动退化为无动画的轻压；深色模式同样生效

## 2026-10-03（五）：示例随笔自动转正——不再需要手动导入

* **示例随笔现在「真实存在」了**——页面上最早的几篇示例随笔会自动存进数据库，变成和你自己写的完全一样的文章：后台里可编辑（补标题、标签）、可转草稿、可删除，不需要点任何导入按钮
* **只自动做一次**——部署后首次有人访问随笔数据时完成转正；之后删掉哪篇就是真删了，不会复活；你自己写的随笔原样保留、互不冲突
* 上一条的「从静态清单导入」按钮保留，作为手动兜底（自动转正覆盖不到的时候用）

## 2026-10-03（四）：后台恢复「从静态清单导入」

* **解决「后台写一个随笔，原来那几篇就不显示了」**——页面上最早的几篇随笔来自仓库里的手工清单；只要后台写过一篇，前台就改为显示数据库内容、手工清单整体不再出现。现在后台「随笔」页有了「从静态清单导入」按钮，点一次就能把那几篇搬进数据库
* **导入是安全的**——与已有随笔按「日期+正文」自动去重，重复点击不会产生重复文章；静态文件本身不动；导入后它们就是后台里普通的文章，可以正常编辑、补标题标签
* 入口曾在 10-02 改版时按设计稿撤下（导入接口一直保留），本次恢复

## 2026-10-03（三）：随笔列表改「时间树」排布

* **随笔列表有了时间轴的形态**——照博客站同款：左侧一条主轴竖线，年份是轴上的实心圆点（旁边标注「2026 · N 篇」），每篇摘要卡挂在轴线的空心节点上；鼠标悬停时卡片轻轻右移、边框点亮、节点变成实心主题色
* **一切交互照旧**——点卡片进详情、返回列表、分享链接、搜索跳转、阅读计数全部不变，这次只动观感
* 深色模式与手机窄屏自动适配（颜色全走主题变量）

## 2026-10-03（二）：后台可以重置前台用户密码了

* **账号页用户行新增「重置密码」**——输入新密码即可帮用户改密，其已登录的会话会全部踢出、需用新密码重新登录。以前纯用户名注册（没绑邮箱）的用户忘了密码没有任何补救办法，账号被盗时也没有止损手段，现在都能处理
* **不影响管理员身份**——如果该用户名同时是管理员，重置的只是前台密码，后台登录密码是独立的一份，不受影响（确认框里有提示）
* 全程超管专属，操作记录进「我的」页最近记录（[管理] 前缀）

## 2026-10-03：管理员课表按人分份

* **每个管理员有自己的课表了**——以前所有管理员共用一份课表（谁改了大家都变），现在超管和每位普通管理员各自独立，互不影响；原有的那份课表自动归到站长名下，其他什么都不用做
* **课表邮件提醒跟着人走**——站长（超管）的课表提醒照常发到管理员邮箱；普通管理员暂时收不到提醒（管理员邮箱功能目前只有站长能用），但课表数据是独立保存的，以后邮箱功能放开后提醒自动跟上
* **后台「发送测试提醒」**——测试管理员课表时按站长的那份来测

## 2026-10-02（十四）：课表假期卡置灰 + 切星期有动效

* **假期的课也变灰了**——假期当天的课程卡现在和「已上过」的课一样整卡变灰、色条和时间不再用彩色，只留一枚「假期」小章说明原因；还没到的日子（如周六）照常全彩可查，整周课表不受影响
* **切星期有动效了**——点「全部 / 周一~周日」筛选时，课程卡一张接一张错峰淡入上浮，不再生硬瞬切；同一天重复点击、每 30 秒的自动刷新、首次进页都不会重播动画（系统开了「减弱动态效果」时自动关闭）
* **顺手修了两个潜伏 bug**——①上一批「已上过置灰」的色条去彩实际从未生效过：课程颜色写在了更高优先级的位置，置灰样式一直压不过它，色条其实还是彩的只是被卡片透明度盖住了大半，这次把课程色挪了个位置让置灰真正接管（假期置灰同享）；②入场动画的「终点」不能写死——填充模式用错会把置灰卡的透明度在播完后永久顶回不透明，关键帧写死终点又会让灰卡先淡入到全亮、播完才突然跳回灰色（站长实报「点前天的课过一会才变灰」）——最终改成动画只定义起点、终点交给每张卡自己的落位值：普通卡淡入到全亮、灰卡从头到尾直接淡入到灰，不再有二次跳变

## 2026-10-02（十三）：随笔页改「摘要列表 ⇄ 点进详情」

* **列表只显示摘要，点进去读全文**——随笔列表每篇改成紧凑摘要卡（标题 + 日期标签 + 三行摘要），点击整卡进入详情：大标题、完整日期、阅读数、预计阅读时长、标签和 Markdown 渲染的全文，还有「生成分享图 / 复制链接」
* **详情有独立网址**——进详情后地址变为 /notes/#note-编号，可以直接分享给别人或收藏；浏览器前进后退、返回按钮都好用
* **全站入口跟着升级**——Ctrl+K 搜随笔、首页「最新随笔」卡片点进去都是直接打开那篇的详情
* **阅读数更真实**——以前列表一刷就算读过，现在打开详情才算一次阅读
* **后台「写一篇」弹窗有了开合动画**——展开时放大上浮入场、关闭时淡出下沉收场，不再是生硬地突然出现/消失

## 2026-10-02（十二）：课表页接入节假日——放假不再显示「正在上课」

* **课表页现在认法定节假日**——之前「节假日不推送」只管邮件，课表页面放假了还照常显示「正在上课」；现在页面与邮件用同一份假日表，国庆等假期内今日卡会显示「假期中 · 今天不上课」和「邮件提醒已停发」
* **假期的课不再误标**——假期当天不再出现「正在上课」亮标、已到时间也不置灰成「上过了」，课程照常可以查看（挂「假期」小章），整周课表不受影响
* **后台节假日设置全同步**——后台「邮件」页改节假日表（含设为 none 全停）对课表页即时生效，假期结束自动恢复正常展示

## 2026-10-02（十一）：后台随笔改「文章管理」形态

* **随笔页整体重做（站长给的设计稿）**——原来的「上方表单 + 下方列表」改成「写一篇」按钮 + 搜索框 + 文章列表：每篇显示标题、已发布/草稿徽标、时间、阅读数、标签和摘要，行内直接编辑、转草稿、删除
* **文章有了完整字段**——新增标题、标签、摘要、草稿、阅读数（数据库自动补列，老随笔零影响：没标题的前台照旧只显示正文）；「保存为草稿」的文章前台不显示；摘要留空会自动从正文截取
* **前台联动**——/notes/ 时间线现在会显示标题和 #标签；访客浏览随笔会自动累计阅读数（同一会话刷新不重复计）
* **弹窗编辑**——点「写一篇」或「编辑」弹居中窗口，支持 Markdown 预览和 AI 润色，右下角保存
* **顺修一批隐藏 bug**——后台脚本拆分时遗留的 7 处转义写法错误（其中两处邮箱验证码的 6 位校验实际永远不通过），本次一并还原

## 2026-10-02（十）：课表双视图重做——看课列表为主，编辑收进工具视图

* **看课列表视图（新默认）**——进课表页先看到「今天是周几 + 日期」卡和今天的课程，不用再从七列网格里找；星期筛选「全部/周一~周日」进页默认选今天；课程卡左侧色条与周视图同名课同色，正在上的课挂呼吸点「正在上课」徽标（每 30 秒自动刷新），今日卡里的课程胶囊点一下就能在列表里定位高亮
* **编辑视图收纳原周视图**——排课拖选、WakeUp 导入导出、清空/移除、邮件提醒设置、作息时间全部留在「编辑」视图里原样可用，切换记忆在本地，两视图数据实时同步
* **两个新字段**——「每节时长」（默认 45 分钟，可改 20~120）：课程列表的结束时间和「正在上课」判定都按它算，老课表零操作自动兼容；课程「备注」（选填，30 字以内）：编辑弹窗新增输入框，如「带习题册/实验课」
* **「导入 WakeUp 格式 / 新增课程」按钮同样移出看课视图**——看课侧只剩浏览与筛选，导入课表和添加课程都到「编辑」视图里做
* **课程卡不再带「编辑/删除」按钮**——看课视图专心展示，修改课程（改时间/删课/加备注）切到「编辑」视图操作，两边数据实时同步
* **已上过的课置灰**——今天已经结束的课（以及本周已过去的日期上的课），卡片整体变灰、色条和时间不再用彩色，「正在上课」的课依旧高亮，状态每 30 秒自动刷新不用手动刷页面
* **未登录不再空白页**——没登录访问课表页，现在显示页头和「登录 / 注册」卡片；每节时长与备注由后端统一校验保存

## 2026-10-02（九）：修留言板发布框「裸奔成浏览器默认样式」

* **病根是工具页移除的漏网**——发布框的文本框和按钮一直借用工具页的样式类，10-01 工具页整体移除时那段样式被连着删掉，文本框从此变成浏览器默认样子（直角、细灰边、右下角拉伸柄）、按钮灰扑扑（站长实报「太丑」）。现在改成留言板自有样式：10px 圆角主题化文本框（聚焦时主题色描边+柔光，对齐全站输入框设计语言）、陶土色胶囊发布按钮（悬停浮起、发布中半透明）、深浅主题自动跟随。

## 2026-10-02（八）：骨架屏 + 站内预取提速（慢线路体验批）

* **进站立即预取全部子页（真实提速）**——原来的预取是「鼠标悬停才拉」，手机触屏没有 hover 完全吃不到，而手机恰是最慢的设备。现在进站后台立即预取 7 个子页（HTML 有 5 分钟缓存可复用，gzip 后合计约 130KB 低优先级流量，不抢首屏）——之后任何站内跳转都是本地速度。
* **换页骨架屏**——站内点击后 160ms（秒回不闪）显示目标页的轮廓骨架（列表形/相册/首页/AI 四种变体自动切换），替代原来干等的变暗态；观感是「旧页 → 骨架 → 新页」而不是「点了没反应」。
* **数据骨架屏**——文档、随笔、留言板、相册四个数据驱动页，在内容到达前先显示形状骨架（脉冲占位块，深浅主题自动跟随、减弱动态时静止），数据渲染或加载失败时撤掉让位给真实内容/错误提示。
* **如实说明**：骨架屏改善的是等待时的观感，不减少实际传输时间；实际提速主要靠上面的预取（换页 HTML 不再走慢线路）。
* **实测**：慢网模拟下四页骨架「加载中可见 → 数据到隐藏」全过；换页骨架层 160ms 出现、变体正确、盖满视口、秒回不闪、换页完成即撤；预取规则上线；390px 骨架单列零溢出；check-code 五步全过。

## 2026-10-02（七）：展开时卡片背景盖满一屏、收回不再「突然不能滚动」

* **展开的相册卡片背景向下延伸到屏幕底**——照片少时卡片以前只到半屏就断了；现在展开期间卡片背景（含收回全程）始终盖住一屏，页面保持可滚动。
* **修「收回时突然变成不滑动」**——收回时照片墙高度收拢会把页面总高压到低于「当前滚动位+一屏」，浏览器中途强制把滚动位置拽回顶部（滚动条瞬间消失、画面上跳），照片越少越明显。现在收回瞬间给卡片背景锁上「延伸到视口底沿」的最低高度撑住页面，全程不触发滚动钳制；收尾时先量好摘掉撑高后的自然页高、把滚动一次性落到安全位置（与牌堆归位动画同一帧完成，无跳变），卡片背景再平滑回落到格子大小——滚动条从头到尾连续缩短，不再有「突然没了」的顿感。
* **顺手加固**——收尾定时器被系统节流拉长后可能晚到在「重新展开」的状态上把新展开误收回去（连点场景），加了轮次守卫：收尾只对发起它的那轮收回生效。本地实测：展开卡片盖满一屏（卡底 924 ≥ 视口 900）、滚到中途收回撑高立即生效（页高 1184 ≥ 滚动位+视口）、收回后零残留、连点与重展开全路径干净。

## 2026-10-02（六）：灯箱开着时搜索框方向键不再偷翻大图

* **同类死角补漏**——Ctrl+K 搜索面板可以叠在开着的灯箱上，此前在搜索框里按 ←/→ 移动光标会同时给背后的隐藏大图换地址（每按一下白拉一张原图流量），与之前修过的「灯箱关着按方向键」同族。现在输入框里的方向键只移光标；面板关掉后方向键照常翻页、Esc 照常关灯箱（本地六项断言全过）。

## 2026-10-02（五）：收回动画改「全程可见地飞回」（修照片少时顿感）

* **病根是飞回过程近乎隐形**——收回的淡出曲线（.38s ease-out）起手就快速隐身，而位移曲线前慢后快，卡还没走多远就看不见了：观感只剩「照片闪没 → 空等 → 相册冒出来」，照片越少空等占比越大。改：**卡全程可见地飞回**——淡出压到飞行最后 0.22s（各卡延迟 +0.34s 起，缩着旋进牌堆时才溶掉）；飞行 .48s→.56s；错峰放宽（3 卡相册总错峰 110ms×2=220ms，照片少也有明显过程；卡多时封顶 ~700ms 防拖沓）；牌堆「接卡」轻弹延迟对齐首卡临堆时刻；收尾压着最后一张溶进堆的点 +40ms 触发（全程无死时间）。发牌（展开）与收牌节奏刻意不对称——快发慢收。实测：起飞后 250ms 三卡 opacity 全 1、过渡 0.56s+0.22s 双段延迟正确解析；单照片与 3 卡相册收回后零残留。

## 2026-10-02（四）：修「收回后顿一下才显示所有相册」

* **收回收尾提前（站长实报空窗顿挫）**——收回时最后一张卡起飞后原先干等 600ms 才触发收尾（其他相册那时才回来），而卡的淡出过渡只有 0.38s、落地前约 200ms 就已完全看不见，全是死时间。收尾提前到「最后一张卡起飞后 420ms」（此刻所有卡视觉上已消失、飞行动作仍在播，观感无缝衔接），兜底不低于 520ms 让 0.5s 的高度收拢走完；其他相册浮回动画 0.34s→0.28s 配合提速。实测：浮回 0.28s 就位、全路径零残留；收尾触发时刻在测试窗格量到 1000ms 系后台标签定时器节流假象（对齐整秒，与冻结判定同族），算式与 CSS 已按方法论核验，观感待站长有焦点视图确认。

## 2026-10-02（三）：修「展开顿一下」

* **发牌动效二修（站长实报展开顿挫）**——两处根因：①首版为量位移先把卡摆到格心再改再量，点击到首帧之间塞了两次全量强制重排；②淡入沿用 0.6s，发牌起手那阵墙面全空、卡才突然出现。修法：测量改 `offset*`（布局盒天生不受 transform 影响，全程只剩起飞前一次重排，点击同步任务实测 25ms）；淡入提速到 0.28s——卡在牌堆位就现身、边飞边大（与收回的晚段淡出刻意不对称：展开始于可见、收回终于隐没）。向量与旧法交叉验证一致（367/122/-122px）、收回/连点/pjax 全路径零残留；动画观感待站长有焦点视图确认（本地测试窗格冻结，rAF 心跳 2 秒仅 1 帧，按坑 31 方法论以 computed 规则核验代替）。

## 2026-10-02（二）：相册展开改「发牌」动效（收回的镜像）

* **展开=收回的逆过程**——收回是每张卡飞回牌堆封面，展开原来是普通的自下浮入；现在展开时每张卡**从牌堆位置逐张发向各自的格子**：飞出位移复用收回同一套向量（方向相反）、错峰节奏同公式，牌堆同时轻缩一下像「放牌」（收回时「接卡」轻弹的镜像）。本地实测：t=120ms 采样卡片 scale≈0.079（正以牌堆里的卡背大小从堆顶起飞）、三卡位移各异且错峰 0/55/110ms；播完零残留、收回/连点/pjax 中断全路径回归通过。

## 2026-10-02（一）：相册照片统一比例显示

* **照片墙不再有宽有矮**——原来横图和竖图分两档比例显示（横 4:3、竖 4:5），展开后格子高矮参差。现统一为单一比例：先出 1:1 方形版，站长看过后定版 **4:3 宽幅**（横图几乎不裁、网格行高恒定）；想看完整原片点照片开灯箱即可。后台记的横竖分档逻辑同步移除。

## 2026-10-01（十）：全站专项找茬审计修复（三批十四处）

* **修「管理员删除留言必失败」**——留言删除接口引用了一个没在 import 清单里的函数，一点删除就报 500，删除功能自上次留言身份改造起整体不可用。改用现行管理员鉴权后恢复正常（本地实测 200 且真删）。
* **修「留言板点『加载更多』旧留言全消失」**——接口是真分页（每页 30 条），但页面每次拉取都先清空列表再渲染新页，留言超过 30 条后翻页只剩最后几条。现改为追加式：旧留言保留、新条目直接接在后面（本地实测 30 条点更多后 36 条完整累积）。
* **修「慢网络下快速切换页面、文档/随笔内容翻倍」**——文档页与随笔页的数据加载没有防竞态：慢网下进页后快速离开再回来，两轮加载先后落地会把文档卡、随笔条目重复渲染一遍（随笔的日期锚点 id 也跟着重复）。现按进页时锁定的容器判存活，旧响应到达时页面已换走就直接丢弃（本地模拟 2.5 秒慢网实测：文档卡 4 张不翻倍、随笔 5 条不翻倍）。
* **修「后台『前端错误』时间显示偏晚 8 小时」**——错误上报落库时间写成了 UTC+8，而读取端按 UTC 再转一次本地，北京时区看到的时间比实际晚 8 小时。现统一按 UTC 落库（站内既有口径）。
* **加固「同一账号 60 秒一条留言」**——原实现是先查再插，同一瞬间并发发两条可以同时穿过。改为单条 SQL 原子判定（本地并发实测：一条成功、另一条 429）。
* **加固「注册接口 IP 限速」**——纯用户名注册路径（后台关掉「注册必须邮箱」时）此前完全没有频率限制，可脚本批量刷号。现加每小时每 IP 10 个的上限（本地实测第 11 个起 429）；注册时「用户名被占用」的检查也挪到了验证码消费之前——不再出现码被作废还得重取的尴尬。
* **加固「登录不再泄露账号禁用状态」**——原来输错密码也能立刻看出「该账号已被禁用」，给撞库探测指路。现密码验证通过后才告知禁用状态，密码错的禁用账号与其他账号一样返回「用户名或密码错误」。
* **加固「换绑邮箱并发防撞」**——两个账号同时换绑同一邮箱原先可能都成功，之后找回密码只会命中其中一个。改为写入时单语句原子校验，后者直接拒绝。
* **加固「相册新建/改名并发冲突」**——并发新建同名相册或改成同一目标名原来会报 500，现友好返回「已存在」。
* **收敛「管理端错误回显」**——后台八处接口原先把邮件服务商、AI 上游的原始报错片段直接回显给前端，现统一固定文案、细节进服务端日志（与前台既有约定对齐）。
* **运维加固**——邮件发送明细表补保留上限（最近 1000 条，统计不受影响）；限速表补 24 小时过期清理（此前部分键永不清理会缓慢堆积）。
* **顺手清理**——样式表里工具页移除时漏删的一条死选择器。
* **实测**：check-code 五步全过；本地 wrangler 全链路——删除留言 403/200 分级、并发留言限速、注册限速边界、禁用账号登录口径、相册/邮箱并发 SQL 语义、错误上报 UTC 落库、慢网竞态双渲染回归、390px 八页零溢出。

## 2026-10-01（九）：相册功能体检修复

* **修「相册页内点搜索图片/收藏照片没反应还留隐患」**——这两处点击原本一律"写 sessionStorage 通道 + 跳相册页"，但人已站在相册页时跳转只滚顶、不重新初始化：灯箱不开、通道残留，下次进相册页会凭空弹出一张老照片的灯箱。现改为统一入口 albumOpenPhoto：已在相册页就地开灯箱（清单还在加载则写通道等渲染完消费、照片已删则清通道），不在相册页才跳页；相册页加载失败同样清通道，通道绝不隔次残留。
* **修「灯箱关着按 ←/→ 也会翻页白拉大图」**——相册页上灯箱没开时按方向键（键盘滚屏、搜索框里移光标）会偷偷切换隐藏大图的地址、每按一下下载一张。现灯箱未开（含关闭动画那 250ms）方向键直接忽略。
* **修「后台关掉相册界面后收藏照片入口漏守卫」**——搜索的图片/相册组有关闭守卫，个人主页「照片」收藏区没有：关掉开关后点收藏照片会被弹回首页并留下通道残留。现照片区与「照片」标题随开关一起隐藏（收藏数据不动、重开即回），空收藏文案不再指路照片。
* **修「展开/收回动画卡顿」+「收回突兀」（站长两报）**——照片墙容器原用 max-height 0→4000px 过渡撑开：那是 layout 动画，过渡期间每帧全量重排（照片越多越卡），且 4000px 上限大半程空跑（收回时前段页面毫无变化、后段突然收起，观感是「点了没反应再猛收」）。现改为：**展开**＝容器 display 瞬切 + 每张照片原有的错落入场（纯 transform/opacity，不触发布局）承担视觉；**收回**＝照片墙先整体淡出下沉 220ms（纯合成），到点一次性收起布局，之前退场的相册再浮回（260ms 动画）——高度全程不参与动画。图片解码改 async 挪出动画关键路径；快速连点有防重入（收回进行中再点会先立即完成旧收回再响应）；两个过渡定时器随离页清理。本地 30 张照片压测 rAF 帧采样：展开最长帧 56.5ms→17.6ms、平均 5.1→2.1ms，收回最长 33.1→8.4ms，掉帧归零；连点/重复收回/pjax 往返全测过。
* **修「展开后界面被滚到下面」（站长实报）**——展开相册原来用平滑 scrollIntoView 滚到目标，观感是页面往下漂，且 360ms 后其他相册消失时布局收缩还会造成位置二次跳变。现改：展开项 `order: -1` 即刻排到列表最前 + 瞬时锚定（scrollIntoView instant 压过全局 smooth，-96px 头部胶囊补偿=子页 padding-top 同源）——展开的相册块直接显示在视口最上方；其他相册消失时展开项位置纹丝不动（实测 entryTop 恒 96px）；收回同款瞬时锚定。识图确认展开内容在胶囊之下最上方、导航不遮挡；帧采样回归展开最长 10.2ms / 收回 5.2ms、零掉帧。
* **顺手清理**——照片墙下标改 url→index 映射（替代逐张 indexOf 的 O(n²)）；揭示清单 JS 侧漏删的 .tool-card/.tool-more 与搜索「工具」组死引用清零（工具页移除批残留）；八页外壳与 site.css/common.js 注释里的「九页」口径全部改「八页」。
* **实测**：本地假数据源浏览器全链路——加载失败清通道、牌堆/照片墙/灯箱渲染、同页搜索点图就地开灯箱且通道零残留、跨页搜索跳转自动开灯箱、灯箱开着方向键翻页正常/关着被拦（键盘事件送达探针确认非假阴性）；check-code 五步全过（八页外壳 570 行）。

## 2026-10-01（八）：工具页整体移除

* **「工具」页下线**——重要日子、番茄钟、换算器、文本工具、随机决策、计算器与密码生成器随页面一并退役，导航不再显示；旧链接访问 /tools/ 会回到首页。完整代码保留在 git 历史中，想恢复随时可以。
* 各工具的本地存档（浏览器里的重要日子、番茄钟记录等）未删除，仅页面不再展示。

## 2026-10-01（七）：相册页恢复上线

* **相册回来了**——顶栏新增「相册」（第九个页面 /album/）：照片按相册分组，牌堆封面点击展开照片墙，再点照片全屏大图预览（左右翻页、♥ 收藏、Esc 关闭）。2026-09-05 曾随架构调整移除，本次按现行九页架构重新接线：数据直接来自后台「图片」页上传的照片与相册分组，后台怎么传前台就怎么展示。
* **收藏照片回归**——相册大图右上角 ♥ 收藏的照片，重新出现在个人主页「照片」区，点击直达大图。
* **可被关闭**——后台「外观」页功能开关新增「相册界面」（缺省开启）；关掉后导航入口隐藏、搜索里也搜不到。

## 2026-10-01（六）：注册邮箱改为可选（后台可强制）

* **注册不再强制邮箱**——邮件服务开着时，注册页出现「使用邮箱注册」勾选框（默认勾选=照旧填邮箱+验证码）；去勾即可纯用户名+密码注册。没绑邮箱的账号之后可在个人主页绑定邮箱，再用找回密码/二次验证。
* **后台新增「注册必须邮箱」开关**——后台「邮件」页服务配置区（缺省开启=维持现状强制邮箱验证；关闭后访客注册自选）。邮件服务本身关闭时维持现状：纯用户名注册、无勾选框。
* **实测**：强制态无邮箱注册被拒、可选态无邮箱注册成功、填邮箱仍需验证码、后台开关保存与前台设置下发即时生效、八页注册卡同步（外壳比对 568 行）、check-code 全过。

## 2026-10-01（五）：账号页收口——去掉「新建管理员」表单，超级管理员唯一

* **「新建管理员」表单下线**——管理员只来自一个入口：账号页用户列表的「授权」按钮（对方先在前台注册）。独立建号表单与后端 create 动作一并移除。
* **超级管理员唯一**——不再有「升为超级管理员」操作：后端 set-role（升降角色）动作删除、授权一律给普通管理员、授权弹窗不再选角色（一个确认框即完成）。超管只有首建的那一个账号，防误操作守护（不能操作自己、可用超管不能归零）保持不变。
* **实测**：授权 → 对方用前台密码登后台 → 重置密码 → 用新密码登录 → 移除 → 前台账号照常登录，全链路复测通过；旧 create/set-role 动作已无代码路径（请求落到「目标管理员不存在」404）；served 模板核对无新建表单/升降级钮/专用弹窗；check-code 全过。

## 2026-10-01（四）：后台「用户」「管理员」合并 + 用户一键授权为管理员

* **账号页合并**——后台原来的「用户」「管理员」两个页签合成一个「账号」页（一页两区：上半区前台用户、下半区管理员），导航从 12 项变 11 项。
* **用户一键授权为管理员**——用户行新增「授权」按钮：弹窗选角色（默认普通管理员）后，该前台用户即刻获得管理员身份，**密码沿用其前台密码**（无需另设或转告，本人立即可登后台；之后两边改密互不影响）。已是管理员的用户挂徽标、不重复授权；被禁用的账号需先解封再授权。
* **移除更放心**——删除管理员只删管理员身份，其同名前台账号与数据（收藏/签到/课表）不受影响；想再给授权随时可以。
* **实测**：本地双账号全链路（授权→新管理员用前台密码登后台→移除→前台账号照常登录）、同名/禁用号拒绝路径、check-code 全过。

## 2026-10-01（三）：下线短链服务

* **短链服务整体移除**——`/s/码` 跳转与后台「短链」标签页退役（2026-09-09 上线，用得少，站点用不上）。跳转路由、管理接口、数据库建表、后台导航与面板一并清掉；外面若还有旧短链，访问时 301 回首页而不是报错。其余功能零影响。

## 2026-10-01（二）：后台工程结构拆分

* **后台脚本与样式拆出为独立文件**——管理后台原本是「单文件 HTML+CSS+JS」（整页包在服务端模板字符串里，近 30 万字符），改内联代码有模板转义暗坑（正则反斜杠必须双写、禁用模板语法）。现在 CSS 与 JS 拆为普通静态文件，享受全站统一的「部署指纹 + 一年长缓存」机制；服务端只留 HTML 模板与主题预应用小脚本。历史暗坑随拆分消灭，代码校验器同步新增两个新文件的语法与完整性检查。纯机械搬移，行为零变化（本地实测初始化、登录、面板切换、管理员管理全链路正常）。

## 2026-10-01：课表提醒节假日停发 + 多管理员四处收尾

* **课表提醒按节假日停发**——法定假日放假没课，早报与课前提醒整天跳过（此前国庆当天照推不误）。内置一份假日默认表（元旦/春节/清明/五一/端午/中秋/国庆），后台「邮件」页可整表覆盖或增删（支持"每年"与"指定年份"两种写法，写 none 可完全关闭）；每日数据自动备份不受影响照常执行；定时任务留痕会显示"节假日停发（命中条目）"。

* **留言板：管理员不再冒名站长**——此前普通管理员发留言会被显示成「站长」（金标+站长头像）；现在站长留言挂金标用官方形象，普通管理员留言挂独立的绿色「管理员」徽标、显示本人的名字与头像。

* **账号管理收尾三件**——删除管理员时连带清理其头像文件（不再留孤儿文件，也不会让留言板站长形象指向已删除的文件）；头像迁移回填只给最早一位超管（未来多位超管并存时不会互相"继承"）；后台界面拿不到当前角色时按低权限渲染（此前按高权限显示、点进去才被拒）。

* **实测**：本地模拟国庆日（10-01）定时任务命中默认表整天停发、后台改 none/自定义表/恢复默认即时生效、坏条目保存被拒；站长与管理员留言徽标/名字/头像各归各；删除管理员后其头像文件立即 404；两位超管并存时迁移回填只给最早一位；check-code 五步全过。

## 2026-09-30（三）：后台支持多管理员分级

* **后台：超级管理员 + 普通管理员两级账号体系**——站长（超级管理员）之外可以新建多个权限低一档的普通管理员：他们能处理内容与互动（音乐/视频/图片/随笔管理、留言删除、看概览与状态），碰不到站点命门（管理员账号、用户管理、邮件服务与课表提醒任务、AI 供应商配置、数据备份、短链、外观全局设置）。边界在服务端逐接口强制，界面隐藏只是体验层。（同日稍后调整：应用户要求，邮件页对普通管理员整体隐藏。）

* **安全设计**——每个登录会话绑定到具体管理员；被禁用的账号立即下线且无法再登录；管理动作（建号/重置密码/改角色/禁用/删除）全部记入安全记录并标注操作者；不能对自己执行账号操作；系统永远保证至少保留一个可用的超级管理员。邮箱两步验证仍只属于超级管理员（普通管理员忘记密码由超管重置）。

* **「我的」页按人化**——改密码、登录设备列表、退出其他设备、最近登录记录都只作用于本人；普通管理员不再看到站长邮箱卡与两步验证开关。

* **头像按人化（同日稍后）**——此前全站只有一份「站长头像」，所有管理员在前台身份卡、后台顶栏都显示它；现在每个管理员在「我的」页各自上传自己的头像（站长的存量头像自动迁移、换头像时同步留言板「站长留言」的官方形象，其他管理员的头像与之互不影响）。

* **实测**：本地空库双角色全链路——普通管理员 18 项接口权限矩阵逐项核对（该放的 200、该挡的 403 一项不差）、禁用即时下线、重置密码踢出全部会话、删除账号、审计记录带操作者、全局开两步验证后普通管理员登录直达而超管仍需验证码、后台界面普通管理员导航只剩内容运营项、超管「管理员」页建号改角色全通。

## 2026-09-30（二）：前台体验与正确性体检修复一批

* **前台：首页「今日印记」站内跳页后不再消失**——节气红章与流星雨预告只在「日期变化」时重算，而印记容器随内容区被换页重建为隐藏态：同一天内从别的页跳回首页，红章/预告就永久消失（跨零点或整页刷新才恢复）。已修复。

* **前台：Markdown 链接增加协议白名单**——随笔/文档/AI 回复的渲染器此前只防标签注入不校验链接协议，`javascript:` 形式的「链接」可以原样变成可点击的可执行链接（AI 回复里的内容也会走这个渲染器）。现在只放行 http(s) 与站内相对地址，其余按纯文本显示。

* **前台与状态页杂项修复**——管理员首次打开留言板时若身份确认晚于列表渲染，删除按钮会缺失（身份确认后自动补一次重绘）；悬浮播放器与个人中心面板的贴边定位改用不含滚动条的视口尺寸（此前系统性偏移约一个滚动条宽度）；站内跳页时收起迷你播放器的曲库列表面板；番茄钟响铃改为复用同一个音频上下文（长期挂机若干轮后可能静默失铃）；播放器为悬浮款时不再替隐藏的迷你条自动续播（防「看不见的歌」与双声道）；命令面板算数示例的得数笔误修正；全新部署的状态页不再把「数据库待初始化」误报为红灯。

* **实测**：check-code 五步全过；本地 wrangler + 浏览器——日期劫持到双子座极大夜后印记出现，pjax 往返工具页回首页印记仍在（修复前消失）；含 `javascript:` 链接/图片的随笔渲染为纯文本、https 链接正常成链；状态页空库四盏灯口径正确。

## 2026-09-30（后台安全与原子性体检修复一批）

* **安全加固：邮件验证码全链路限速补全**——上一轮给公开发码接口加了「先记账后发送」的每小时上限，但换绑邮箱、管理员绑定邮箱、两步验证登录发码等入口没有同层保护，绕开任意一个都能持续消耗发信配额（配额烧完后两步验证收不到码，管理员可能被锁在门外）。现在所有发码入口共用同一套按 IP 的原子记账上限；「60 秒重发间隔」与「每个验证码最多试 5 次」也都改为数据库原子判定，并发请求无法再一起穿过同一个旧计数。

* **安全加固：验证码与找回通道收口**——验证码随机源从可预测随机数升级为加密安全随机数；「管理员找回密码」对错误邮箱不再返回可区分的提示（无法再枚举探测管理员的验证码收件箱）；首次初始化接口补并发保护（不会再意外建出两个管理员账号）。

* **安全加固：报错与媒体响应收口**——三处发码入口的失败响应不再携带上游邮件服务商的原始报错（细节只留服务端日志）；SVG 图片经站内媒体路由直开时禁用其内嵌脚本。

* **稳定与数据卫生**——访问计数接口补按 IP 的每分钟限速（超限静默丢弃，脚本刷不动总量与趋势图）；AI 用量限速的记账行加入过期清理（不再无界增长）；管理员课表「发送测试」遇到损坏数据不再返回 500。

* **后台显示修正**——「邮件发送明细」与用户注册、文件上传等各处时间的显示统一从 UTC 换算为浏览器本地时间（此前北京时区看到的时间全部比真实早 8 小时）。

* **实测**：check-code 五步全过；本地 wrangler 空库并发复验——并发初始化只建出一个管理员、并发错误验证码的剩余次数严格递减且第 5 次即封顶作废、每小时 8 次上限精确生效且换绑口同样受限、41 次访问计数只计 30 次、SVG 响应带内容安全策略头、60 秒重发冷却的放行/拦截/边界三态正确。

## 2026-09-20（全站安全加固 + 一批前台体验修复）

* **安全加固：媒体文件路由白名单化**——`/media/` 公开路由此前对读取的存储键名不做校验，现在只允许六种媒体前缀（音乐/视频/图片/背景/头像/封面）通过，其它内部键一律 404。建议所有注册用户顺手更新一次密码（作为例行谨慎，不强制）。

* **安全加固：登录认证链三处修复**——①后台「解绑管理员邮箱」按钮此前必然报错，已修复；②管理员两步验证（2FA）在邮箱绑定记录意外缺失的场景下会被静默跳过，现在改为**拒绝登录**（宁可锁死也不裸奔，前后台两个管理员入口 + 前台用户 2FA 同口径一起修）；③邮箱验证码接口的限速改为「先记账后发送」，并发与反复触发失败都无法再绕过每小时上限。

* **安全加固：留言板与信息泄露收口**——路人留言在原有Cookie/内存限速之外补了按 IP 的数据库级限速（换身份、多实例都拦得住）；AI 对话接口不再把上游服务商的原始报错转发给前台用户（细节只留服务端日志）；课表定时任务的密钥响应补 no-store 缓存头。

* **性能与稳定**——数据库补了两条高频查询索引（按邮箱查用户、按对话查 AI 历史），三处列表接口加 1000 条上限；公开健康检查接口改为纯只读（不再顺手跑建表迁移，状态页每 60 秒轮询时更轻）。

* **稳定：课表提醒防重发（2026-09-30 补记）**——定时任务超时重试或两轮执行重叠时，同一条课表提醒可能给同一用户连发两封；现已改为发送前先原子登记防重锁、发送失败自动放回待重试（宁可少发不重发）。此项当时随代码上线但漏了公开记录，此处补记。

* **前台：文档阅读层分隔线显形修复**——开着「滚动模糊揭示」动画时，文档里的 `---` 分隔线会被 CSS 压成透明却永远进不了显形名单（JS 采集清单与 CSS 清单两侧不一致的典型暗病），现在已对齐。

* **前台：站内跳页后分享卡信息跟随更新**——pjax 换页此前只换标题，浏览器地址已变但页面头部的规范链接/og 元信息还停在进站那页（分享出去的卡片会指错页）；现在换页同步换 meta。

* **前台：番茄钟跨页不再重置**——开始专注后去别的页逛一圈再回工具页，此前剩余时间会无声重置成 25:00；现在精确接续（离页暂停、回页续走的语义不变）。

* **前台：深色主题首帧不再闪浅色 + 页脚年份自动化**——深色用户整页加载会先闪一帧浅色底、主题图标也会闪错，现在页头内联脚本首帧预应用主题（八页同步）；页脚版权年份从硬编码改为每年自动跟上。

* **仓库卫生**——删除三个零引用的早期遗留文件（script.js/style.css/tools.css，线上可直接访问的死代码）；「工程亮点」「关于本站」等访客文档里宣传已删除功能（语音输入/人格预设/PWA/相册）的文案全部修正；sitemap lastmod 刷新。

* **实测**：check-code 五步全过；本地 wrangler（D1/KV）——备份键 404/媒体键 200、验证码限速 8 次后 429 且失败不泄上游报错、路人留言 3 条/分钟按 IP 生效、健康检查只读化、番茄钟回页保留 24:23、pjax 后 canonical/og 跟随、文档分隔线滚入视口正常显形、深色首帧黑底；全部改动文件过语法检查。

## 2026-09-17（信箱留言板 + 首页今日印记：节气红章/流星雨预告，创意集 v2 前两件）

* **前台：留言板「信箱」化（创意集 v2 2.1）**——每条留言从「分隔线列表行」改成「一封信」：信纸卡（12px 圆角卡面 + 105° 单道折痕背景）+ 圆形邮戳（虚线外圈 + 实线内圈、rotate(-9deg) 微倾，戳面三行 YHUO/今天|N月N日/HH:MM，原 .board-time 文案升级为戳面）+ 角上小邮票（34×42 齿孔白框 + 渐变票面 + 白日/雪线图案，按留言 id %4 轮换陶土/金/绿/紫四款色）；入场改展信动画（letterIn 420ms rotateX -12° 展开板 + fill backwards，boardLoad 逐封内联 animation-delay 45ms 错峰、封顶 12 封，发布/翻页重建列表时重播）；≤560px 邮票收起、邮戳缩到 46px；**数据与 /api/messages 接口零改动**，删除钮/等级徽标/站长金标/路人灰标原位保留；新增三个语义变量 --letter-crease/--postmark-ink/--seal-ink（site.css 末段定义、.dark 各自重定义），reduced-motion 只去展信动画。顺带 fmtBoardTime → fmtBoardParts（拆日期/时间两行喂邮戳，UTC 补 Z 口径不变，坑 37 同源）

* **前台：首页「今日印记」——节气红章 + 流星雨极大预告（创意集 v2 1.2/1.3）**——common.js 文件头新增 `window.__siteCalendar` 历法纯函数：二十四节气用「寿星公式」现算（21 世纪 C 系数，1~2 月节气的闰年修正取 (y-1)/4，不带年份表；极少数例外年份 ±1 天装饰性可接受），流星雨极大日硬编码八场年度表（象限仪/天琴/宝瓶η/英仙/天龙/猎户/狮子/双子）；index.html hero 日期行下加 #heroMarks 容器（只在首页 main，坑 23 免同步；hidden 属性口径坑 14），applyHeroMarks 由 updateClock 在**日期变化时**调用（跨零点/pjax 回首页都会重算，5 次/秒的 tick 零多余判断）：节气当天出 44px 朱砂红章（竖排双字、-4° 微倾、内嵌细框），流星雨极大日出「✦ 今夜 · N座流星雨极大」胶囊（✦ 走主题色）；**流星密度加倍**：文件尾流星 IIFE 在极大日 18:00~次日 6:00 把 30/18 颗档翻倍（本次加载判定，跨零点不重排；reduced-motion 0 颗不受影响）。节气寄语选句（1.3 后半）留给创意集 §4.1「寄语看天说话」一起做

* **实测**：check-code 全过；本地 wrangler + 浏览器——信箱 1280/390 两档与展信动画落定、历法 10 项断言全过（冬至/白露/立春/跨年小寒/夏至/平日为空 + 双子/英仙/象限仪/平日为空）、Date 劫持模拟印记端到端（平日 hidden → 冬至出章 → 双子出胶囊 → 切回当日消失，深浅主题各截一帧）、pjax 回归（首页 marks hidden / 留言页 2 信 2 戳 2 票）、今日流星基线 51 颗未被误加倍（加倍分支受无 init-script 注入限制未整页 E2E，纯函数与接线已验证）

## 2026-09-15（性能体检 + 分享卡 + 高价值小功能 + 站长效率 四包一批）

* **前台：摘除 Tailwind 浏览器运行时编译器（2026-09-15，全站性能体检最大单项）**——八页 head 原本同步引入 `@tailwindcss/browser@4`（jsdelivr CDN、无 defer 无 fallback，运行时 JIT 编译占主线程且国内访问不稳）；审计核实**全站零 Tailwind 工具类**（八页 markup + common.js + blog-player.js 中 `flex/grid` 等命中全为自定义类名或内联 style）、`@theme` 变量无任何外部消费者、后台不用 Tailwind——其唯一作用是"编译"一段本就手写的 reset。改法：CDN script 行删除；`<style type="text/tailwindcss">` 转普通 `<style>`（浏览器本不应用未知 type 的样式块，原先全靠 CDN 编译），块内 `@theme inline {…}` 转 `:root {…}`（变量原样保留零行为差异），`@layer base` preflight 是合法原生 CSS 原样保留。八页 head 同步（坑 23），check-code 步骤[4]过

* **前台：八页补分享卡元信息 + canonical**——原先只有 og:title/og:description/og:type，缺 og:url/og:image/twitter:card/canonical（社交分享无卡片图、无规范地址）。新增 `images/og-banner.jpg`（1200×630 暖白纸底 + 陶土光晕 + 站名 + 域名，PowerShell System.Drawing 绘制）；og:url/og:image/canonical 统一用主域名 190963.xyz（与 sitemap/RSS 同口径）。**check-code 步骤[4]归一化白名单同步补 `<link rel="canonical">` 行豁免**（og:url 在既有 og:* 前缀豁免内），否则按页路径不同的 canonical 必报不一致

* **前台：背景选择器缩略图化（省 7.6MB）**——原 openBgPicker 把清单里的图**原图**直接当缩略图加载，`images/1.jpg`（8185×5787，7.6MB）开一次选择器就整张拉取。现新增 `images/thumbs/`（>300KB 的静态图本地一次性生成小图：长边 480、JPEG q80，Pillow 处理——GDI+ 对这张 47MP 大图解码出白图）；前端 `/images/<名>.<ext>` 映射 `/images/thumbs/<名>.jpg` 展示，onerror 回落原图，点击仍套用原图（背景要全分辨率，只改展示层）；缩略图加 `loading="lazy" decoding="async"`。顺带修 manifest 兜底清单裸相对路径（坑 20）：openBgPicker 内统一归一根相对

* **前台：favicon 瘦身**——favicon.png 128px/34KB → 64px 重采样 9.6KB（System.Drawing；apple-touch-icon 180px 重编码反而更大，保留原文件）。两者已被 `?v=` 部署指纹覆盖，换文件即全局换新

* **后端：`.json` 静态清单补缓存头**——notes/notes.json 与 docs/docs.json 走 `[[path]].js` "头不动"透传 = 完全无 Cache-Control（浏览器启发式缓存，一份错的能赖很久）。现 .json 透传统一补 `Cache-Control: public, max-age=300`；其余非 HTML（sw.js/robots/sitemap/icons）维持逐字节透传不受扰动

* **前台：Ctrl+K 命令面板补全（创意库 E5 收尾）**——①数据源加随笔（/api/notes 失败回落静态 notes.json，与随笔页同链路，60 秒缓存同款）；②新增「随笔」组：剥 md 摘要做标题、日期/天气做副文本、**全文参与匹配**（push 白名单加 opts.full 通道），点击 `pjaxGo('/notes/#'+日期)`（随笔页 onHash locateNote 定位高亮现成）；③新增前缀作用域模式：`/xx` 只搜随笔、`#xx` 只搜音乐（与 `=` 算数同思路），空查询列全组、高亮长度按剥前缀后的查询算（appendHighlighted 改收 qlen 参数，否则 mark 截多一位）；④placeholder 与空态提示同步三前缀用法（顺带清掉已随 /misc/ 移除的"图片"死文案），八页同步

* **后端+前台：公开寄语 API + SVG 徽章（创意库 D6）**——`GET /api/quotes/random` 公开无鉴权：site_settings.quotes 随机一条（旧单条 quote 并入口径同后台外观页），没配寄语 ok:false(404)；`?format=svg` 返回自绘 SVG 徽章（暖白纸底 + 陶土圆点 + 站名 + 手动断行/省略号的寄语文本，XML 转义），外站 `<img>` 可直接引用。边缘/浏览器缓存 10 分钟（随机性在缓存窗口内生效）

* **后端+前台：公开状态页 /status/（创意库 D7）**——独立自足页（offline.html 同思路，**不进八页外壳、不进导航**避开坑 23），四盏健康灯读 /api/health：数据库（绑定+可查+建表）、对象存储（绑定+可列）、邮件服务（**health 新增 mail 布尔**，读 email_config.enabled 只回布尔不泄细节；关 = 灰色「未启用」不算故障）、每日备份（backupLastDate：≤1 天正常 / 2~3 天黄 / 更久红 / 无灰），60 秒自刷 + 手动刷新 + 北京时间口径。sitemap 补 /status/（9 条，lastmod 全量更新）；入口 = 关于页「站点数据」卡底部链接

* **后端+前台：后台 AI 润色与留言总结（创意库 A3/A4）**——新端点 `POST /api/admin/ai/complete`（管理员会话由 _middleware 守卫）：{prompt ≤6000 字} 非流式补全，getAiProviders/pickModel/buildUpstreamRequest 同 test.js 链路但**不截断回复**（test 只回前 100 字没法用），OpenAI 兼容与 Anthropic 双协议解析同款；后台①随笔编辑区加「AI 润色」：结果落预览区（模型名+耗时），「应用到正文」才写回 textarea（预览期正文原样不动防丢稿），表单重置/取消编辑联动清预览；②概览页新增「今日留言」卡（AI 用量卡与邮件统计卡之间）：公开 /api/messages 翻页取今日（created_at 北京时间前缀，最多 4 页 120 条）显示条数/路人数/最新时间，「AI 总结今日」拼留言（身份标记 + 80 字截断）让默认模型出 3~5 句氛围总结、需站长处理的内容单独点出。两处全部守坑 18（无反引号、无 ${、正则双写）

* **后台：上传图片自动压缩（创意库 I4）**——图片页 >500KB 且 ≤20MB 的图片上传前本地压缩：`<img>`+canvas 长边压到 1920、`toBlob('image/webp', 0.85)`（浏览器不支持/压不小一律回落原文件——**压缩绝不挡上传**；需要缩放且 ≤2MB 的小图不强行重编码）；文件名扩展名随实际 blob 类型改（webp/png/jpg，TYPE_EXT 白名单内）；压缩说明拼进队列行（「已压缩 3.2MB → 410KB」）。上传动作行加「大图自动压缩」开关（localStorage adminImgCompress，默认开）。改 uploadFiles 把 xhr 段包进 `send(file, note)`，压缩完成再入队

* **工具：check-code 新增步骤[5]「admin 求值后内联脚本语法」（坑 18 补强）**——原步骤[1]对 admin/index.js 的原始文件跑校验，查的是模板转义**前**的代码：源码合法但求值产物可能直接炸（本轮实测即踩中——后台润色/总结 prompt 里的单写 `'\n'` 经模板变成真实换行 → 浏览器 SyntaxError → 整个后台脚本挂死，而 check-code 全绿）。现把 `const PAGE` 模板按 JS 模板字面量语义 `(0,eval)` 原样求值（与线上浏览器拿到的页面逐字一致），再对求值产物内联 `<script>` 跑 new Function。**注意**：正则里匹配字面 `/` 时原始源码（要 `\//`）与求值后（要 `\\//`）不可兼得，这类判断改用 `indexOf('image/')` 字符串方法绕开

* **前台：背景选择器缩略图映射补强（实测补）**——本地/线上的静态图片经「静态媒体自动同步」进了 KV，/api/playlist 给的是 `/media/<uuid>` 地址且 **images 字段名是 `name` 不是 `title`**（title 为 null）——按 url 匹配 `/images/` 的初版映射在主路径上落空。现按「title || name 剥扩展名」或「/images/ url 文件名」双来源推导缩略图名（静态同步条目的标题=原文件名），缩略图缺失 onerror 回落原图。本地实测：1.jpg/8.jpeg 两张大图命中 thumbs（21KB/20KB），其余小图走原图，全部加载成功

* **后台：今日留言卡改 UTC 时间窗过滤（实测补，见 §9 坑 37）**——messages.created_at 是 D1 CURRENT_TIMESTAMP 的 **UTC** 时间（初版按北京时间日期前缀过滤，北京 0~8 点的留言会被漏掉）；现按「[北京当天 00:00, +1 天) 换算回 UTC 窗口」过滤，「最新一条 HH:MM」同步转北京时区显示。本地实测：昨日/今日混合数据下计数正确、mock 上游总结链路通

* **文档：roadmap.md 状态校准**——CI 校验补勾（.github/workflows/check.yml 已在库多时）、游戏页条目移除（曾做完又整体移除，不再挂"计划中"）、语音输入/角色预设改口径（已移除/已改思考强度）、本轮完成项（命令面板升级/公开小接口/状态页/AI 随笔润色/图片压缩上传）勾掉

## 2026-09-12

* **前台：思考强度菜单去掉 emoji 图标（2026-09-12，用户要求）**——AI_EFFORTS 清单 icon 字段清空（默认/低/中/高纯文字，✓ 选中标记保留），菜单项与入口标签渲染逻辑不变（icon 为空自然不拼）。实测：check-code 全过；线上新指纹（57de6085）下精确确认清单 icon 全空

## 2026-09-12（AI 菜单弹出/收回动画）

* **前台：AI 页模型菜单与思考强度菜单补弹出/收回动画（2026-09-12，用户要求）**——两个菜单共用 `.ai-model-menu` 类（思考强度自动同款）：①**弹出**走 CSS `.ai-model-menu:not([hidden])` 挂 `aiMenuIn 200ms var(--ease-out) backwards`（hidden 摘除即重播，零额外 JS 状态），from 下沉 8px + scale 0.96 上浮展开，transform-origin 取菜单左下（贴输入条锚点）；②**收回**由 common.js 新增 `aiCloseMenu`（挂 `.closing` 播 `aiMenuOut 160ms forwards`，170ms 定时器到点摘类 + 真 hidden——定时器比动画长 10ms 保证定格帧盖住间隙；重开走 `aiToggleMenu` 先摘 `.closing` 防迟到定时器把新开的菜单藏掉，closing 期 `pointer-events:none` 挡误点）；③按钮 toggle/选完项/点外部/Esc/两菜单互斥共 10 处 `hidden` 直写全部改走助手函数，「AI 未配置」同步路径保留瞬时隐藏；reduced-motion 下双向 `animation: none`（hidden 语义不变，只去动画）。实测：node --check + check-code 全过；本地静态站控制台强制唤出菜单后走真实点击链路——getAnimations 采到 aiMenuIn 起始帧（opacity 0 + translateY(8px) scale(0.96)）、落定态 opacity 1 / transform none、收回 closing 类挂上后 hidden 真翻转、两菜单互斥开合正常；注：遮挡窗格会冻结 CSS 动画并节流定时器（visibilityState 仍报 visible），中帧采不到属测试环境假象，真机手感以实际为准

## 2026-09-11（晚间九：移除 AI 语音输入）

* **前台：移除 AI 页语音输入功能（2026-09-11 晚间九，用户要求；该功能为 2026-09-10 深夜批次 A2 加入）**——aiMicBind 整段（Web Speech API 特性检测注入麦克风钮/zh-CN 识别/中间结果实时上屏/权限拒绝 toast）与 aiMicRec 状态、destroyAiPage 的识别停止清理、site.css 语音输入样式段（.ai-mic-btn.listening 主题色高亮 + aiMicPulse 脉冲光环）全删；「＋」上传钮原位保留，输入条工具行现为 ＋ / 思考强度 / 模型 / 发送。恢复点见 git 历史（7b13ee0 的父提交）。实测：残留检查零命中、node --check 过、check-code 全过；本地新指纹（7b13ee07）下浏览器确认 #aiMicBtn/.ai-mic-btn 零残留、其余控件在位、无页面错误

## 2026-09-11（晚间八：悬停浮起调参 + AI 页思考强度）

* **前台+后端：AI 页移除人格预设，原位换思考强度选择 + 思考中等待态可感知（2026-09-11 晚间八，用户三点需求）**——①人格六选一下线（AI_PERSONAS/aiPersona* 全清，localStorage yhuoAiPersona 不再读写）；②原位换思考强度「默认/🌙低/⚡中/🧠高」（yhuoAiEffort，**默认不发字段 = 跟随服务商默认**，避免不支持 reasoning_effort 的模型报 400），payload 附 effort，chat.js 白名单校验后经 lib/ai.js buildUpstreamRequest 仅 **OpenAI 兼容协议附 reasoning_effort**（Anthropic 协议参数体系不同忽略），菜单底注「仅部分模型支持，只影响之后的回复」；③思考中等待态从孤零零静态文字改为「三点跳动（纯 CSS keyframes 零 DOM 写入）+ 思考中 + 耗时秒数（1s/次 textContent，远低于坑 36 阈值）」，首个 delta 到达即被正文替换，finish/失败/离页三路停表 + isConnected 兜底防僵尸计时；ai/index.html 人格开关 DOM 原位改思考强度开关（id/class/aria 同步），site.css ai-persona-* 改名 ai-effort-* + 新增 ai-thinking 动画段。实测：check-code 全过 + node --check common.js；本地 wrangler 配 mock OpenAI 供应商（127.0.0.1:8791 SSE 慢吐字）全链路浏览器实测——菜单四档/选高发信/**上游请求体 reasoning_effort=high 实录**/切默认上游无该字段/等待态 1.2s 时显示「思考中 1s」且三点动画声明挂载（ai-think-bounce 1.2s）/流式回复与 token 用量行正常

* **后台：悬停浮起动画去生硬（2026-09-11 晚间八，用户反馈「浮起动画太生硬」）**——晚间七的浮起是 1px 行程配 ease-spring（过冲缓动），小振幅 + 过冲读起来是「抖一下」；改行程 1→**2px**、transform 过渡 .18s ease-spring→**.25s ease-outc**（无过冲柔和缓出，悬停进出对称），按下保持 80ms 快速回弹；覆盖全局 button 与胶囊/抽屉/动作圆钮三处 transition 声明。check-code 全过

## 2026-09-11（晚间七：后台悬停语言统一）

* **后台：全后台悬停动效统一（2026-09-11 晚间七，用户要求「概览的停留动画优化一下，整个后台的停留动画都优化一下」）**——一套「悬停语言」走既有令牌（--ease-outc/--ease-spring）：①**大按钮全局轻浮起** `button:hover { transform: translateY(-1px) }`（base 已有 transform .18s ease-spring 过渡，直接生效），按下仍是全局 scale .97（active 规则重申在 hover 之后防被压过），细粒度小控件（行内操作钮/图片网格操作钮/胶囊 ✕/icon-mini/下拉选项/AI 添加框）显式排除只变底色不位移；②**胶囊导航/顶栏动作圆钮/抽屉导航**补 transform 过渡（原先只有底色瞬变），抽屉项悬停 scale .98 + 按下 .96 加速（对齐前台抽屉按压手感）；③**列表行/AI 供应商项**背景过渡平滑（原为瞬时切换）；④**section-card** 悬停边框微加深（大容器不抬升只描边）；⑤**数据表格行**加悬停浅底+过渡。reduced-motion 由既有全局 .01ms 块兜底（悬停态瞬切）。实测：check-code 全过；CSSOM 遍历确认规则落位正确（hover:hover 块顶层）、`.card/.stat` 原有悬浮不受影响；注：内嵌测试面板合成指针 hover 链路不稳定且隐藏态渲染时钟挂起（transform 过渡冻在首帧，连内联样式都被压），中帧无法在测试环境采信，真机手感以实际为准

## 2026-09-11（晚间六：后台抽屉级联动画）

* **后台：窄屏抽屉展开动画对齐前台（2026-09-11 晚间六，用户要求「侧边栏展开动画和前台一样」）**——原后台抽屉是裸 `.22s` 平移 + 遮罩（100vmax box-shadow）瞬现；现整体移植前台 nav-drawer 的动画机制：①**条目级联滑入**——12 个导航项 nth-child 注入 `--i`，开抽屉播 `sidenav-item-in 420ms var(--ease-outc) backwards`，延迟 `calc(70ms + var(--i) × 36ms)`（70~466ms 逐项递增），from 隐藏 + fill backwards 盖住延迟期、**不设 opacity:0 基准态**（前台踩过的坑：基准隐藏条目会永远隐形），关抽屉摘类即停、重开自动重播；②**抽屉平移** .22s（默认 ease）→ .32s ease-outc；③**遮罩渐现**——box-shadow 加进 transition（.28s）不再瞬现；④整段套 `prefers-reduced-motion: no-preference` 门控，纯 CSS 零 JS 改动（body.nav-open 类切换即驱动，无高频 DOM 写入不踩坑 36）。实测：check-code 全过 + 本地 500px 视口 getAnimations 确认 12 个动画延迟 70/106/…/466ms 与公式一致、落定帧 12 项全部显示且遮罩正常（后台标签页定时器节流抓不到中帧，级联手感以真机为准）

## 2026-09-11（晚间五：窄屏顶栏动作钮靠右、头像原位）

* **后台：窄屏顶栏改「头像留在汉堡旁原位，动作钮组推到最右」（2026-09-11 晚间五，用户澄清「只把头像改回去」）**——晚间三曾把头像+动作钮一起推右、晚间四整体回退后，按用户澄清的最终形态重做：`margin-left: auto` 从头像挪到 `.header-pill .header-actions`（仅 ≤900px 媒体查询内）——汉堡与头像靠左原样排列，回前台/主题/退出动作组贴右缘；胶囊 gap:6px 兜底最小间距，宽屏居中布局不动。实测：500px 视口量测 汉堡左缘 9px/头像 55px（紧邻汉堡）/动作组右缘 9px；check-code 全过

## 2026-09-11（晚间四：回退窄屏顶栏布局）

* **后台：回退「汉堡靠左、头像+动作钮靠右」，头像恢复原位（2026-09-11 晚间四，用户要求「还是把头像放回原来的位置吧」）**——撤掉晚间三加的 `.header-pill .mark { margin-left: auto }`（仅一行，窄屏媒体查询内），窄屏顶栏恢复为 汉堡/头像/动作钮 靠左排列的原布局；晚间三条目保留存档不删。实测：check-code 全过

## 2026-09-11（晚间三：后台窄屏顶栏布局）

* **后台：窄屏顶栏改「汉堡靠左、头像+动作钮靠右」（2026-09-11 晚间三，用户要求）**——≤900px 胶囊收窄为 汉堡/头像/动作钮 后全部堆在左侧，右侧大片留白；现给 `.header-pill .mark` 加 `margin-left: auto`（仅窄屏媒体查询内，宽屏胶囊居中布局不动），头像与 回前台/主题/退出 动作组整体推到最右，汉堡独占左侧；胶囊自带 gap:6px 兜底最紧时的最小间距。实测：500px 视口量测 汉堡左缘 9px/动作组右缘 9px（贴边对称）、导航确认隐藏；check-code 全过

## 2026-09-11（晚间二：图片网格操作钮单行）

* **后台：修图片网格悬停操作钮仍 4+1 两行（2026-09-11 晚间二，用户实拍「还是有按钮被遮挡」）**——b881dcf 的「按钮只留图标 + 允许换行」治标不治本：5 钮按原尺寸（图标 16 + padding 5×7/5×10 = 30~36px/钮、gap 6）一行需 **~186px**，而 158px 最小列去掉操作层内边距只有 **~142px** 可用——无论窗口多宽，卡片落在最小列附近就必然换成 4+1 两行，孤零零的第二行删除钮压在缩略图上。**根治 = 紧凑化让单行数学上必成立**：图标 16→14、padding 统一 4px 5px（!important 覆盖 icon-btn-sm 的 5px 7px 与行钮 5px 10px）、gap 6→3、操作层侧边距 8→6、最小列 158→164px——5 钮一行共 **~132px**，最坏情况（最小列）可用 ~152px，冗余 20px；flex-wrap 保留仅作极端兜底（正常永不触发）。实测：check-code 全过 + 本地 wrangler 登录后台用真实图片数据（8 张）四档视口（1440/900/500/390）强制显示悬停层逐卡量测 rows 全部 = 1（最坏 390 视口卡宽 167px 仍单行，操作条 133px/卡 179px）

## 2026-09-11（晚间：首页内容区 + 坑 36）

* **前台：首页 hero 下新增「内容区」——把首页从一屏钟表屏保变成能滚的门面（2026-09-11 晚间，用户「首页好单调」看法采纳第 1 条）**——hero 之下三件套：①**最新随笔卡**（.home-notes-card）：取最新 3 条（MM-DD 日期 + note-mood 天气胶囊 + noteStripMd 剥 md 单行省略摘要），数据链与随笔页完全同源（/api/notes → 空库/失败回落 notes/notes.json，startHomeLower 内 AbortController 串链）；点击经 `/notes/#日期` pjax 换页 + locateNote 定位高亮；底部「去随笔页看全部 →」；加载期三根骨架条呼吸（min-height 锁高度零布局位移），两路全失败显示提示行不收卡。②**快捷入口卡**：随笔/工具/AI/留言四枚磁贴（2×2，≤900px 内容区单列、磁贴仍 2 列，≤480px 收紧），图标复用导航抽屉那套，悬停浮起+↗ 提示；ff-tools-off/ff-ai-off（含 boot-hide 档）同口径隐藏磁贴（本地未配 AI 供应商时只剩三枚属正常）。③**站点数据行**（#homeStats）：/api/summary → 「已运行 N 天 · N 条随笔 · N 条留言 · N 首曲目 · 总访问 N 次」（数字 <b> 主题色、textContent 组装防注入），失败整行保持 hidden（与关于页数据卡同口径）。改动只动首页 main + site.css 末尾「首页内容区」段 + common.js 首页模块（startHomeLower/homeNotesRender/homeLowerAbort，PAGE_MODULES.home init/destroy 挂钩，pjax 离页 abort），不碰八页外壳（坑 23 免同步）；.apple-card 自动进滚动模糊揭示清单；顺带修：≤900px 网格覆写裸 1fr 会被单行省略文本的 min-content 撑破视口（必须 minmax(0,1fr)）。实测：check-code 全过；本地 wrangler 深浅主题桌面/390 窄屏、随笔回落链、pjax 点击链、ff-* 隐藏全过

* **前台：根治坑 36——毫秒时钟 50ms textContent 写入把「滚动模糊揭示」的 80ms 防抖重扫饿死，换页回首页新内容永不显现（2026-09-11 晚间，用户实报「切换到别的界面之后再点击主页，添加的内容会消失」）**——揭示模块（common.js 顶部 IIFE）在 .page-main 上挂 MutationObserver(childList+subtree) 防抖 80ms 重扫 collect()/show()；首页毫秒位每 50ms `textContent = …` 替换文本节点 = childList 突变，定时器每 tick 被清零重排 → 只要停在首页重扫永远不落定，pjax 回首页后新卡片不被采集也不被揭示（滚动也没用，targets 数组停在上一页），只有整页刷新（IIFE 启动同步 collect+show）才显示；其他子页无毫秒时钟故无恙——首页内容区是第一个踩中此潜伏饥饿 bug 的揭示目标。**修法**：startHomeClock 毫秒位改保留文本节点 `clockMsText.nodeValue` 写入（characterData 突变不在该 observer 监听配置内，零扰动），节点缺失/非文本兜底重建，stopHomeClock 清引用。**教训**：高频 DOM 写入（周期 < 防抖窗口）会饿死一切「防抖等平静」的观察者——凡 textContent 轮询写常驻元素，改用常驻文本节点 nodeValue；决定性排查手法：摘掉可疑高频写入源看症状是否立刻消失（实测摘 #clockMs 症状即刻恢复）。修复后基线+留言/工具/随笔三链路换页回首页卡片全部揭示、毫秒位照常跳动；check-code 全过

## 2026-09-11（输入细节打磨）

* **后台：修图片网格悬停操作层按钮溢出裁切（2026-09-11 第七轮，用户截图实报）**——网格卡片窄（~158px），操作条是 flex:none 不换行的整块（查看/删除带文字总宽超卡片），整块溢出被卡片 overflow:hidden 裁掉、重命名钮被挤没；修复=网格悬停层里按钮只留图标（`.img-grid .ic-ov .row-actions span { display:none }`，说明走 title 提示）+ 操作条允许居中换行（flex-wrap + max-width:100%），删除钮补 title。实测：check-code 全过 + 悬停验证 5 个按钮（重命名/查看/上移/下移/删除）全部在卡片边界内

* **后台：图片列表改缩略图网格（2026-09-11 第六轮，用户拍板方向）**——原图片页与音乐/视频共用行式列表（缩略图仅 54×38 的点、标题列全是数字、一行大片留白+重复的相册下拉），改为**响应式缩略图卡片网格**（`#list.img-grid`，auto-fill minmax(158px,1fr)）：4:3 大缩略图 + 卡片底部信息区（名称/大小·日期/相册下拉小 chip）；悬停浮现底部渐变操作层（白色玻璃底按钮：查看/重命名/↑↓/删除，触屏常显不隐藏），勾选框悬停或选中时显示在左上角、选中卡片边框转陶土色（:has(.sel:checked)）；**交互零删减**——勾选/全选/批量删、拖卡片到左侧相册归类、点名称行内重命名、点缩略图预览、↑↓ 排序、搜索过滤全部保留（renderList 图片分支把缩略图/操作层/信息区包进 .ic-thumbs/.ic-ov/.ic-info 结构，音乐/视频分支不动；`#list` 类名用 classList.toggle('img-grid') 不碰 list-swap 动画类）。实现坑：首版漏把 .ic-info append 进卡片导致信息区不渲染，浏览器实测抓出已修。实测：check-code 全过 + 浏览器验证网格布局/悬停操作层/勾选批量删/行内重命名/窄屏两列自适应/音乐视频行式不受影响

* **后台：选中文件支持单独移除（2026-09-11 第五轮，用户实报「选择的文件不能移除」）**——选中文件确认条从一行文字改为胶囊列表：每个文件一枚白底胶囊（名称+大小，超长省略+title），右侧 ✕ 点击即从待上传列表移除（经 DataTransfer 重建 input.files，纯前端不改上传逻辑），头部「N 个文件，共 X」计数与胶囊实时同步，全部移完确认条自动收起；文件名一律 textContent 组装防注入。实测：check-code 全过 + DataTransfer 模拟选 3 个文件逐个移除（计数同步/全部移除后收起）验证

* **后台：选中文件反馈升级（2026-09-11 第四轮）**——用户实报「点击上传后文件列表不明显」：原「已选 N 个文件」是一条 12px 浅灰小字（夹在名称输入框与存储条之间，几乎看不见），现改为显眼的确认条——`.file-pick-info` 绿（--ok）色浅底横条 + 「✓ 已选择」前缀，位置上移到拖放区正下方（名称/上传行之前），文案带文件数、总大小与前 3 个文件的名称和各自大小（textContent 组装防注入不变，超 3 个显示「等 N 个」）。实测：check-code 全过 + DataTransfer 模拟选文件验证渲染

* **后台：上传区改居中式大拖放区（2026-09-11 第三轮，音乐/视频/图片三页共用一处改动）**——原一行式上传行（虚线在纸感底上几乎隐形、可选的显示名称输入框反占最大宽度、上传按钮被挤到最右）改为经典 dropzone：框加高居中放大号陶土上传图标 + 「点击选择文件」钮，支持多选/文件夹/同名跳过/24MB 上限的说明收进框内副文案（#uploadHint 元素保留原位语义——renderAlbumSide 会按相册视图动态追加「新上传自动归入该相册」提示）；显示名称输入框与上传按钮收进框下方独立的 `.upload-actions` 行；整块拖放区可点（点空白处等同选择文件，按钮/输入框上的点击除外防重复弹窗），hover 陶土虚线浅陶土底、拖入 `.dragover` 实线加深。实测：check-code 全过；本地 wrangler + 浏览器验证宽窄两档、拖入高亮态、图片页相册视图动态提示正常

## 2026-09-11

* **后台：输入界面细节打磨（2026-09-11 第二轮，仍仅动 functions/admin/index.js）**——①**控件主题化**：滑杆/勾选框 `accent-color` 走陶土 `--brand`（外观页背景模糊滑杆从原生蓝变主题色），上传行拖入高亮同步 brand，`input[readonly]`（课表 tick 地址）加 muted 底色与等宽字体与可编辑框区分；②**字数计数器**：新增 `attachCounter(el, max)` 助手（输入框下方 `n/上限` 小字、超 90% 转警示色），应用随笔正文 2000 / 自定义邮件正文 5000 / AI 系统提示词 2000 / 主页寄语动态行 100（renderQuoteRows 随行挂载）；③**搜索框升级**：媒体与用户两处搜索换 `.search-box`（左放大镜图标 + 有值时出现一键清空钮，清空后派发 input 事件复用既有过滤逻辑；switchPage 程序化清空时同步清 has-value 态）；④**邮箱绑定卡重排**：「我的」页管理员邮箱绑定从两行平铺改为与改密卡同款的两列字段栅格；⑤**Enter 提交**：登录门（含 2FA 验证码框）/ 初始化卡 / 短链创建的输入框按 Enter 直接触发对应按钮（`enterToClick` 转触发既有 click 处理器，不改提交逻辑）；⑥**AI 供应商详情表单**：Base URL / API 格式两列一行，API Key、系统提示词包进 `.field`，与全站字段体系统一。实测：check-code 全过；本地 wrangler + 浏览器逐项验证（滑杆/开关陶土色、四处计数器打字、搜索过滤与一键清空刷新、短链与登录 Enter 提交、AI 表单、邮箱绑定卡——临时启用邮件服务验证后已停用还原）

* **后台：管理界面 UI 现代化（2026-09-11，仅动 functions/admin/index.js 单文件，后端接口零改动、全部元素 ID 不动 JS 绑定零破坏）**——12 个功能页整体重排：①**配色对齐前台**：语义变量换前台暖白纸感系（浅色 #f8f7f4 纸感底/#e6e3da 边框/#f0ede6 chip，深色对齐前台纯黑底 #000 + #1c1c1e 卡），新增 `--brand`（浅 #b0532b / 深 #c96a42，对齐前台 terracotta）与 `--on-brand`——主按钮陶土化，输入焦点环/进度条/存储条/访问趋势柱/邮件趋势柱/用量条全部改 brand 强调，顶栏胶囊毛玻璃不动；②**新组件层 CSS**（集中在「组件层（2026-09-11 UI 现代化）」注释段）：`.page-head` 页面标题区（大标题+一句说明+右侧主操作，邮件页「保存配置」等主按钮上提）/ `.section-card` 分组卡 / `.field`+`.form-grid` 字段栅格 / `.data-table` 统一表格 / `.list-row`+`.chip-tag` 统一列表行 / `.empty-state` 图标空状态 / `.sk*` 骨架屏 / `.switch` 自绘开关 / `.seg-btn` 分段钮（旧 vm-chip/el-chip/range-btn/player-mode-btn 四处重复激活态收编为一份分组规则）/ `.meter-row` 用量条 / `.mini-bars` 迷你柱图；③**逐页重排**：邮件页从「label+input 平铺堆」拆成 4 张分组卡（服务配置/测试发送/自定义邮件/课表提醒定时任务），外观页拆 6 张（主题色/背景图/背景模糊/寄语/功能开关/播放器款式/备份），概览 AI 用量与邮件统计的裸内联 table 换 .data-table，状态页存储/额度换用量条、近 7 天迷你柱图去内联样式，随笔/短链/登录设备/最近登录/备份清单换列表行+chip 徽标，用户徽标换 chip-tag 且行操作收进悬停浮现组，「我的」页改密走字段栅格、2FA 原生 checkbox 换自绘开关（geo-toggle on 态同步绿→陶土统一），媒体页/AI/用户/状态/概览等面板加页面标题区（媒体页标题随音乐/视频/图片在 switchPage 动态切换），登录门四卡加标题与 label 字段、主按钮整行化；④**加载/空态收口**：新增 skListHtml()/emptyStateHtml() 字符串助手（遵守模板串禁反引号约定），约 10 处「加载中…」裸文本换骨架屏、裸段落空态换图标空状态（含接口失败态）；⑤**清债**：删旧 .st-row/.badge 死样式与重复激活态规则，renderStatus/renderSec/renderNotesList/renderLinksList/renderUsers 的逐条内联 style 补丁全部改类；级联入场选择器扩到 .section-card/.page-head。实测：check-code 全过；本地 wrangler + 浏览器 12 页逐页过——1280/390 两档 × 深浅两主题、加载/空/失败三态、随笔新增→ask 删除全链路、退出登录看登录门、重新登录、导航悬停预览卡（预览帧内也是新 UI）全过

## 2026-09-10（上午）

* **前台：站点图标换成站长指定图（2026-09-10 上午）**——用户给的 1280 方图经 PIL 居中裁方缩出 `assets/icons/favicon.png`（128）与 `apple-touch-icon.png`（180），八页 head 在 RSS 行后加回 `<link rel="icon">` 与 `<link rel="apple-touch-icon">`；`functions/[[path]].js` 指纹清单同步加入两个图标路径——**以后换图标图只需覆盖文件，?v= 随部署自动变化**，不会再踩「边缘缓存旧图标一年」的坑。实测：本地 HTML 引用带指纹、图标 200 image/png、check-code 全过

* **前台：移除站点图标 favicon（2026-09-10 上午，用户要求「不要显示那个 Y」）**——八页 head 删 `<link rel="icon">`（svg/png）与 `<link rel="apple-touch-icon">` 三行；标签页恢复浏览器默认图标。`assets/icons/` 图标文件与 `tools/gen-icons.mjs` 生成器留档不删（不再被引用），想要图标时九页 head 加回三行即可。同日稍后：assets/icons/ 六个文件与 tools/gen-icons.mjs 生成器也一并从仓库删除（应用户要求彻底移除；均可在 git 历史找回）。theme-color/description/OG 等 SEO 标签不受影响

* **前台：移除 PWA（2026-09-10 上午，用户要求）+ 修 admin 白屏（914f2f3 → 本次）**——①**admin 白屏急修**：状态页前端错误卡的 `split('换行转义')` 未按坑 18 双写反斜杠，admin/index.js 是模板字符串，求值时转义符变真换行把字符串字面量截断，服务出的整段启动脚本语法错误、登录门永不显示（页面只剩吉祥物），本地与线上同时中招；改双写反斜杠修复。诊断方法沉淀：**check-code 只验源码模板，验不出「求值后转义」类问题——curl 服务输出的 script 块逐块 node --check 才是这类白屏的正解**。②**PWA 整体移除**：删 manifest.webmanifest/offline.html；common.js 删注册 IIFE；九页 head 删 manifest link（favicon/theme-color/RSS 等非 PWA 专属标签保留）；_headers 删 manifest 规则、保留 /sw.js no-cache；**sw.js 改为自卸载器**（v4：注销自身+清光历史缓存，给装过旧版的访客自动拆除，恢复 PWA 找回 22a03bf）；_redirects 补 /manifest.webmanifest 301。实测：首页无 manifest link、无 SW 控制器、九页校验全过、后台登录/渲染正常

* **前台+后端：性能工程批次 L1/L2（22a03bf）+ 游戏页移除（623b171）**——上午用户过目后要求移除游戏页（已整体拆除，见上一条 changelog），随后落地四件性能工程：①**资源指纹边缘注入**：新增根级 functions/[[path]].js catch-all + 手写 _routes.json（assets/music/video/images 四类静态直连排除），服务 HTML 时动态把 common.js/site.css/blog-player.js 改写为 `?v=<部署SHA前8位>` 并注入 build-version meta；_headers /assets/* 升级 `max-age=31536000, immutable`——**每次部署自动全员换新，改版不再等 1 小时缓存/Ctrl+F5**；HTML max-age=300；非 HTML 逐字节透传；全程 fail-open（函数挂了回落纯静态，站点不倒）；sw.js 对带 ?v= 资产放行（浏览器 immutable 兜底），SW_VERSION 升 v3；②**悬停预取**：九页 head 加 Speculation Rules（prefetch moderate，悬停预取点击秒开，排除 /admin/*，不支持则静默忽略）；③**首屏防白闪**：head 内联两行引导背景色（与 site.css 变量同值）——完整 critical CSS 评估后主动放弃（无构建工具下手工抽取漂移风险大于收益）；④**前端错误自动上报 RUM**：common.js 顶部采集（onerror/unhandledrejection/资源失败，扩展噪音过滤、10 秒节流、keepalive 静默、iframe 守卫）→ POST /api/rum（公开、字段截断、单会话+全局双层限速、永远 200、表自动留 200 条、北京时间入库）→ 后台状态页「前端错误」卡（最近 10 条+总数+两段式清空）。实测：首页含 ?v=<sha>、immutable 头、既有函数路由零劫持（api/admin/s/media/feed 与 /games 301 全过）、RUM 中文负载入库→后台查询全通；check-code 全过

（2026-09-09 深夜自主执行批次，七个 commit 全部**本地已提交未推送**——按站内 §10 约定等用户明说才推；全部过 check-code 并本地 wrangler + 浏览器实测）

* **前台：移除游戏页 /games/（2026-09-10 上午，用户看后要求删除）**——按昨晚批次 A 接入清单逆向整体拆除：删 `games/index.html`；八页顶栏导航「游戏」（gamesBtn）与窄屏抽屉「游戏」条目两处 DOM 移除（九项回八项）；common.js 删 PAGE_ROUTE/PAGE_TITLES games 键、PAGE_MODULES.games 注册、NAV_INFO `/games` 条目、Ctrl+K 搜索快跳「游戏」项、整个 `initGamesPage`/`destroyGamesPage` 函数块（约 450 行）、顶部揭示 IIFE SEL 清单 `.game-card`；site.css 删末尾「游戏页」整段（约 280 行，含抽屉 nth-child(9) 级联档）与「滚动模糊揭示」段两处 `.game-card` 引用；sitemap.xml 删 `/games/`、check-code.mjs PAGES 回八页；`_redirects` 照 /misc 先例补 `/games`、`/games/` 301 防伪 200。roadmap「游戏页」回 ⬜、《创意规划.md》K1 翻 ❌ 放弃（代码在 8c131d4 批次 A 可找回）。check-code 全过（八页外壳一致性），common.js `node --check` 过

* **前台+后端：全量代码审查六处修复（667c2d1）**——🔴**sw.js 导航缓存从未生效**（`cache.put` 对 mode:navigate 的请求按规范直接 reject 且未 catch，RUNTIME 从未写入、「已打开页面断网可回看」整条链路落空；改 `new Request(url,{method:'GET'})` 做键 + 静默 catch，SW_VERSION 升 v2）；SWR 分支补 `.catch(offlineText)`（首访离线 /assets 曾硬失败）；🟡频谱 initGraph 半途抛错时 `inited` 恒 false 致已接管元素永久静音（改按 sourced.length 记状态 + catch 内补 resume）；Context 被系统中断后无恢复钩（trackPlay resume 不再依赖 inited + visibilitychange 回前台补 resume）；标题彩蛋快照过期（pjax 换页后恢复成旧页标题，改 hidden 时实时快照）；feed.xml 坏日期不再输出 `<pubDate>Invalid Date</pubDate>`（isNaN 省略 + lastBuildDate 回落）。审查同时确认：注入面 / SQL 参数化 / SSRF 白名单（endsWith 带点后缀）/ 路人限速兜底 / init-destroy 配对全部干净

* **前台+工程：批次 K 三件套 + 工程亮点文档（34148bd）**——①**GitHub Actions CI**（.github/workflows/check.yml：push/PR 到 main 跑 `node check-code.mjs`，零依赖 node20 单 job）；②**首页鼠标视差光斑**（hero 内两枚 .hero-glow 柔光斑，mousemove rAF 节流 + lerp 阻尼反向缓移，reduced-motion/触屏/预览 iframe 只留静态光斑，destroy 全清理，transform 只加光斑自身不碰容器守坑 22/28）；③**《工程亮点》上站**（docs/highlights.md + docs.json 第四条：pjax 不断播 / 双协议 AI 代理 / 课表提醒链路 / 每日备份 / 短链 / RSS / PWA，访客可见的作品展示区）

* **前台：随笔分享卡片生成器（3b8533c）**——renderNotes 每条随笔尾部加「生成分享图」钮（坑 29 预览帧不渲染），离屏 canvas 900×1200@DPR2 固定暖白纸感（#f8f7f4 底 + #cc7442 顶部光晕 + 陶土圆点 + 双域名水印），中文逐字测宽折行 14 行上限省略号收尾（折行/剥 md/省略号三个纯函数 node 单测 20 项全过），toBlob 下载 `随笔-日期.png`，按钮「已生成 ✓」复原 + 防连点

* **前台+后端：批次 I 两件套（c515e5d）**——①**天气联动粒子层**：common.js 末尾独立 IIFE（不碰流星段），60 秒轮询天气胶囊已缓存的 Open-Meteo weathercode——雨类（51-67/80-82）起雨丝 ~90 颗、雪类（71-77/85-86）起雪片 ~60 颗、按视口宽高自适应，天气类别变化清空重生成；canvas fixed z-1 与流星层同级，reduced-motion 与预览 iframe 双守卫（坑 29），visibilitychange 停帧、resize 防抖重设。②**留言板「路人」投递**：复用 messages.is_admin 整型列加值 2=路人（0=注册用户 1=站长 2=路人，零建表），无会话 POST 发 `yhuo_guest` 随机 Cookie（16 位 hex，180 天长效匿名标识）作身份；单人 60 秒一条滑动窗口 + 全局每分钟 10 条兜底**双限速**（超限 429，内存 Map 超 500 条自动清理）；渲染 🎭 首字块 + 灰色路人徽章，已登录用户逻辑一字未动。实测：路人首条 ok / 紧接着 429 友好文案 / 列表 isGuest:true + level:null 全过

* **前台+后端：批次 G/H 三件套（639dd50）**——①**AI 页语音输入**：Web Speech API 特性检测不过按钮不渲染，zh-CN interim 实时写输入框末尾**不自动发送**，识别中主题色脉冲（reduced-motion 只变色），权限拒绝 toast，离页 stop。②**AI 人格预设六选一**：后端 chat.js 最小扩展——POST body 可选 `system` 字段 ≤500 字截断并进供应商系统提示词，经 pick.systemPrompt 单点同时覆盖 openai 首条 system 消息与 anthropic 顶层 system 两协议；前端模型菜单同款人格菜单，存 `yhuoAiPersona`，iframe 守卫，只影响之后的回复。③**/s/ 短链服务**：short_links 表进 migrate DDL 自动建；`functions/s/[code].js` 校验码格式 → SELECT → UPDATE clicks+1 → **302 + no-store**（防边缘缓存跳计次），未命中自足 404 页；`/api/admin/links` 增删改查 + URL http(s) 校验 + 留空自动 6 位码 + 24 项站内保留字黑名单 + UNIQUE 撞码友好 400；后台新增「短链」标签页（随笔后）按五处清单接入，行渲染 textContent 防注入，删除 ask 两段式，/s/码 一键复制。实测：创建自动码 / 非法 url 400 / 黑名单 400 / 访问 302 两次 clicks=2 / 未命中 404 / 未登录 401 全过

* **前台+后端：批次 E/F 五件套（34d4493）**——①AI 历史抽屉**对话导出 .md**（当前对话走内存、其余按 conv 拉接口，导出钮镜像删除钮的 hover/触屏常显行为）；②**Ctrl+K 命令面板 = 算数模式**（=开头走计算器同款白名单 + Function 求值，Enter 复制结果带降级链，不影响常规搜索）；③**番茄钟历史热力图**（`yhuoPomoHist` 按日计数 + 旧键 yhuoPomo 迁移幂等双写，15 周 GitHub 风格三档色阶 + 累计/连续小字）；④**D1 数据每日自动备份**：`functions/lib/backup.js` 四表（notes/messages/checkins/users）全量 JSON 进 KV 轮换 7 份，`maybeRunDailyBackup` **搭课表 tick 便车**免注册新 cron、waitUntil 不拖慢响应、失败绝不影响提醒主流程、lastdate 只在全查成功后写（防半途落标）；`/api/admin/backup` 清单/强制备份/按日期下载（_middleware 门卫兜鉴权）+ 后台状态页「数据备份」卡（坑 18 全程 + 号拼接）+ health 加 `backupLastDate`；⑤**签到成就徽章墙 8 枚**（累计 1/7/30/100/300 + 满级 + 连续 7/100，零后端改动实时计算，未达成 title 显示还差 N 天，跟随签到卡显隐）。实测：备份全链路（未登录 401 / 管理员 POST 备份 594B / 清单 counts / 下载 attachment 头 / health 新字段）全过

* **前台+后端：批次 A~D 四连（8c131d4，深夜创意大批次）**——①**第九页 /games/ 游戏页**：2048/贪吃蛇/记忆翻牌三款纯本地小游戏（键盘+触屏双操作，最高分 localStorage，PAGE_MODULES init/destroy 全清理），九页外壳同步 + check-code PAGES 扩到九页；②**PWA 可安装 + 离线兜底**：manifest + 手写零依赖 PNG 图标生成器 tools/gen-icons.mjs + sw.js（导航 network-first 3 秒超时回缓存回 /offline.html、assets SWR、媒体 cache-first 60 条上限、/api //admin//media/ 与 Range 请求全穿透，common.js 尾部 `self===top` 守卫注册）+ **SEO 基线**（九页 description/OG/theme-color/favicon 四连 + robots.txt + sitemap.xml + _headers sw.js no-cache）；③**RSS 订阅 /feed.xml**（D1 notes 空库回落静态 notes.json）+ **音乐频谱可视化**（`__miniAudioEl` 暴露 + 尾部 IIFE 注入迷你条/悬浮款两处开关，AudioContext 手势内创建、MediaElementSource 永久接管对策、谁在播画谁，坑 29 iframe 守卫）+ **每日壁纸**（/api/wallpaper 双源 Bing 接口边缘缓存 6h + /api/wallpaper/image 白名单反代缓存 1 天 + 背景选择器注入「今日壁纸」首格走既有存档链）；④**/api/summary 公开聚合统计**（只计数不含任何个体数据）+ 关于页站点数据卡（600ms 计数上滚、失败整卡隐藏）+ **Konami 秘技彩带彩蛋 + 离开标签页标题彩蛋** + 《灵感池与路线图》上站（docs/roadmap.md + docs.json 第三条）；《创意规划.md》建档（26 条创意六轴分组 + 今晚执行方案）。实测：14 条路由冒烟 / 壁纸全链路出网（元信息-白名单 400-图片代理 334KB）/ summary 聚合 / feed.xml 空库回落全过；浏览器实测九页导航与三款游戏（2048 键盘+最高分、贪吃蛇运行）与频谱面板待机态与数据卡渲染与今日壁纸设背景全过，Chrome 已出 PWA 安装提示

## 2026-09-09

* **前台+后端：全站代码审计第二轮（用户要求「审计全部代码看看有没有问题，必须看完」）+ 本地全链路 UI 实测，两处功能性 bug 修复 + 一处文案修正 + 一处死代码清理**——本轮通读全部代码（前台八页 HTML、site.css/common.js/blog-player.js 三资产全文、functions 后端 lib 七个库 + api 全部 52 个端点 + admin 单文件、schema/_headers/_redirects/杂项），修复：①**AI 历史抽屉「N 条」计数每轮保存后回落为 2 永不增长**（common.js `aiSaveHistory` 在 `filter` 回调里把消息数累加到**随即被移除**的对象上，之后新建的侧栏条目只取本次增量 `d.added`，累计值随丢弃对象一起丢——修为把累计后的条数带进新对象，见坑 32）；②**AI 用量上报限流键所有前台用户共享**（api/ai/usage.js 误写 `user.id`，`getUserSession` 返回的字段是 `userId`，取出来是 undefined，拼出的限流键恒为 `'uundefined'`——全员共用 120 次/小时的上报配额，一个活跃用户能把其他人的配额烧光；chat.js 同位置用的是正确的 `user.userId`，此处属笔误，已改，见坑 33）；③个人主页管理员身份卡文案把「课表」误列入「仅前台注册账号可用」（管理员课表实际已开放，改为「课表可用」）；④site.css 删 `.icon-*` 蒙版死规则约 42 行（引用不存在的 `assets/icons/dl_builtin_apple/*.svg`，全站零使用、不发请求，纯历史残留）。**审计确认干净的面**：上轮 27 处修复成果完好（admin 门卫/双会话隔离/SQL 参数化/后台转义面/登录限速/验证码 2FA 闭环/Cookie 属性/时间盲区对冲），pjax 竞态守卫、伪 200 兜底（音乐/歌词/清单三处）、预览 iframe 续播丢弃、歌词按歌名拉取等复杂机制守卫全在位，无新引入的安全问题。**本地 wrangler 全链路 UI 实测**（`pages dev` + 本地 D1/KV，API 铺测试数据后浏览器实点）：四档视口 1920×1080/1280×800/768×1024/390×844（四种屏比）前台八页全过——含坑 25 断点夹缝（1280 时钟秒数不被视频盒遮挡）、≤900 汉堡抽屉（768/390，图标/高亮/级联/选中收起）、AI 页手机端贴边+锁视口+隐藏播放条与外观圆钮、课表页未登录弹卡→登录→启用→周视图全链路、留言板等级徽标与 UTF-8 渲染、天气胶囊实拉成功；后台宽窄两态全过——登录门、概览（统计卡/趋势图/AI 用量/邮件统计/静态媒体自动同步）、音乐/图片（相册侧栏+缩略图）、随笔/外观/AI（宽屏左右栏、窄屏上下堆叠）/我的（安全中心）/状态/用户（触屏常显操作钮）、顶栏悬停实时缩略预览卡。check-code 全过。已推送上线（0e160b8）

## 2026-09-08

* **前台+后端：留言板显示留言用户真实头像（用户问「为什么不显示留言用户的头像」后拍板实现）**——原实现只渲染「首字字母头像」（用户名首字色块，管理员「站」），留言接口也从不返回头像数据。现：①后端 `GET /api/messages` 查询带出 `users.avatar_key`（返回 avatar 字段）；页面含站长留言时才查一次 `site_settings.admin_avatar`（站长头像用后台「我的」页设置的那个）；②前端 `boardItem`：有头像渲染 `<img class="board-avatar-img" src="/media/{键}">` 绝对定位盖在首字块上（object-fit cover 圆形裁切、lazy 加载），**加载失败移除 img 回落首字块**（坏键/已注销用户无 avatar 自然回落），无头像保持原首字；③CSS `.board-avatar` 加 relative + `.board-avatar-img` 覆盖规则。avatar_key 为服务端生成键（avatars/u{id}-{hex}.ext）非用户输入，src 直接拼接安全。实测（本地桩 /api/messages + 临时 /media 文件）：成功路径真实图片渲染盖住首字、坏键回落首字、无头像回落首字、站长无后台头像回落「站」四条路径全过；校验全过。已推送上线

* **前台：AI 页不显示外观圆钮（用户要求）**——全屏聊天布局自足，外观圆钮浮在上面容易遮挡输入区。一条规则：`html[data-page="ai"] .appear-tab { display:none !important; }`（面板本体无需同规则：只能由圆钮打开，pjax 进 AI 页时 closeAllTransientOverlays 已收起）。实测 AI 页隐藏/其他页正常；校验全过。已推送上线

* **前台：修外观圆钮「点击展开抽屉后被带出屏外」（用户实报：拖到左侧后点击展开，按钮直接左移出屏）**——圆钮此前挂在 `.appear-dock` 内，dock 收起时 `translateX(100%)` 右移出屏、展开时左移 300px 回来，圆钮跟着停靠架一起走：拖到屏幕左侧的钮一开抽屉就被带出左屏。修：**圆钮挪出 dock、挂到 body 下用真正的 `position: fixed; right:12px; bottom:84px; z 165` 视口固定定位**（transformed 祖先会劫持 fixed，dock 内 fixed 不可用——坑 28 同机制；z 165 高于外观面板 160，开着时浮在面板上就是关闭把手，低于搜索 350/登录 400）。拖动/持久化逻辑随之大幅简化：拖动偏移与存取全部变成纯视口坐标（无需再做面板 rect 换算），clamp 保证钮永远整颗在屏内；dock 的外点关闭判断不受影响（钮自身 click 有 stopPropagation）。实测（本地 8001）：拖到 (100,240) → 点开抽屉钮原地不动浮于面板上（z165）→ 再点收起 → 刷新位置保持 (100,240)；开合功能正常；校验全过。已推送上线

* **前台：外观圆钮支持自由拖动（用户要求「这个按钮可以自由拖动」）**——按住圆钮拖到任意位置松手即停，位置按视口坐标存 localStorage（yhuoAppearKnob），刷新/换页/重开浏览器都保持；窗口缩放时按视口右/下距重新回贴并 clamp 在屏内。实现要点：①位移 ≥5px 判为拖动、否则是点击开关抽屉（拖动结束的收尾 click 用 _dragMoved 标志跳过）；②move/up 监听挂 **document** 而非钮上——setPointerCapture 对合成输入不可靠，指针拖出钮范围会半路断听；③`position:fixed` 不可用（面板 transform 劫持包含块，坑 28 同机制），拖动改写的是相对包容块 .appear-dock 的 right/bottom 内联偏移，回贴时用 dock 实时 rect 从视口坐标换算；④坐标纪律：全程 clientWidth/Height（不含滚动条）——innerWidth 含滚动条与 rect 系混用会出现 15px 级漂移（首版踩过：恢复位偏 15px + 二次拖动失效）；⑤touch-action:none 让触屏拖动不吃页面滚动。实测（本地 390/8001，cua 真实拖动）：拖到 (100,240) 精确落位+存档+刷新精确恢复、纯点击开合正常、拖动不误触抽屉、1280 宽位置按视口保持、缩回 390 clamp 在屏内；校验全过。已推送上线

* **前台：外观抽屉入口从「白色耳朵」改成圆形毛玻璃小钮（用户反馈「外观箭头不好」，三方案中选定圆钮）**——原入口是 34×60 不透明白色圆角耳朵贴在屏缘（‹ 箭头），与下方迷你播放器收起钮挤在一起观感突兀。现：①形态改 40×40 圆钮、调音推子线性图标（sliders，比 ‹ 更达意「外观设置」），毛玻璃配方与顶栏胶囊同款（半透明+saturate blur+内侧高光），深浅主题各一档（.dark 补了旧耳朵时代没有的深色变体）；②仍挂在面板左缘随面板滑动：关着露出 34px 成独立圆钮、开着贴回面板左缘当圆形把手（点它收起，svg 转 90°+主题色提示激活态）；③**定位踩坑**：圆钮 position:absolute 挂在面板内，而面板收起位在不同宽度不齐屏缘——≤900 包容块内收 15px（搭接 11px 恰全在屏内）、桌面则与屏缘齐平（搭接 11px 会悬出屏外切掉图标，曾实测 1280/1600 各悬出 11px），故桌面档改外离 6px（`right: calc(100% + 6px)`）留缝隙；`position:fixed` 不可用（面板 transform 劫持包含块，坑 28 同机制，fixed 会变相随面板飞出屏）；④bottom 84px 避让回顶钮（bottom≤62）与音乐球（≤60）。图标 chevron→sliders 八页同步（坑 23，外壳比对 539 行过）。实测（本地 390/800/1280/1600 + 深浅主题 + 开合）：四档圆钮全在屏内（390/800 距缘 4px、1280/1600 留 6px 缝）、开合功能与把手形态正常、深色毛玻璃正常；校验全过。已推送上线

* **全站代码审计（用户要求「审计一下看看还有没有其他暗病」）：三路并行深读全部此前未逐行覆盖的代码（common.js 全量 7046 行 / functions 后端 38 端点 + lib + admin 单文件 / blog-player.js + site.css 全文 + 八页 main），确认 27 处暗病全部修复**——【前端 common.js】①页脚访问计数裸 sessionStorage 无 try/catch，存储被禁的环境抛异常会杀死整个主 IIFE（登录/播放器/路由全灭）→ 包 try/catch；②一言池当日缓存是死代码（内层回调 resolve 不 return，缓存 then 拿到 undefined 抛 TypeError）→ 改 return texts，省请求机制恢复；③AI 流式被打断（切对话/离页 abort）后 aiBusy 永不复位，重进 /ai/ 无法发消息 → AbortError 分支补 aiStopBusy；④scroll-spy 持有 pjax 前的过期 #home 引用，首页→子页一滚动就把子页导航高亮抹掉点亮「首页」→ 加 isConnected 守卫；⑤寄语打字机：settings/一言池请求在离页后才 resolve 会启动僵尸轮播链写已分离 DOM 且永不可清 → hqDead 标志全入口拦截；⑥mdToHtml 转义不含双引号+链接 URL 段允许引号，`[a](x"onmouseover="…)` 可逃逸属性注入（AI 回复/随笔/文档共用此渲染器）→ esc 补 &quot;/&#39;、URL 段排除引号；⑦天气城市搜索竞态（请求在飞时改词/清空，旧响应覆盖新状态）→ 回调校验当前关键词；⑧七处浮层关闭 setTimeout 无守卫，260ms 内重开会被旧定时器打回 hidden「打开即消失」→ 全部加 show 态守卫（登录卡×2/课表编辑/个人主页/天气/背景/阅读层）；⑨曲库清单指向的文件全 404 时 finishMusicLoad 不执行，播放器永远「曲库加载中…」→ 空结果也走统一收口；⑩home destroy 漏清歌词打字 interval → 补清；⑪歌词条引用 pjax 后 detached 不为 null，悬浮款在子页切歌白白 fetch 歌词+写脱离节点 → 四处守卫加 isConnected；⑫播放器款式热切换不暂停另一款 audio（「看不见的歌」/双声）→ applyPlayerMode 停另一款。【blog-player.js】⑬引用全项目不存在的 __blogOverlayCoordinator（demo 残留），互斥机制从未生效 → 换成 __blogPlayerClosePanel 钩子并挂进 closeAllTransientOverlays（pjax 换页收起播放器面板）；⑭封面加载失败只 hidden 不清 src，下次切回复现空破图 → error 时连 src 清掉。【site.css/HTML】⑮`.to-top` 是死选择器（实际是 .back-top），移动端播放器 sheet 打开时回顶钮隔面板透出 → 改选择器；⑯≤520px 悬浮球右半边被外观抽屉箭头（z160>z40）压住点不到 → 博客款球上移 68px 避让；⑰课表编辑弹窗 radiogroup 下是普通按钮（错误语义）→ 改 group；⑱13 个只有 placeholder 的输入框补 aria-label（工具页/课表编辑/个人主页/天气搜索/AI 输入框；外壳元素八页同步，曾触发外壳比对报错后补齐）；⑲重复的抽屉图标悬停规则去重。【后端 functions】⑳**用户登录完全无限速**（管理员分支有限速、普通用户分支没有，可在线爆破密码）→ 套同套 login_throttle（scope=userlogin，5 次锁 10 分钟）；㉑**解绑邮箱不同步关 2FA**（登录端点因查不到邮箱跳过验证码直接发正式会话，2FA fail-open 形同虚设）→ email-remove 时同步删 admin_2fa；㉒**验证码签发无 IP 级上限**（匿名批量请求可烧穿邮件日配额，耗尽后 2FA 发码失败把管理员锁在门外）→ 单 IP 每小时 8 封上限（login_throttle 按小时键计数）；㉓后台「设为默认模型」永久 404（models 已是对象数组还用 includes 查字符串）→ 改按 m.id 比对；㉔chat.js 引用未定义变量 s.protocol 被 catch 吞掉，上游错误详情永远为空 → 改 pick.protocol；㉕health 公开端点泄露 KV 键名/管理员数/DB 错误详情 → 只回布尔可用性；㉖tick 错误密钥每次写库可被刷 D1 写配额 → 60 秒节流；㉗AI 用量上报无频控可灌水 → 每身份每小时 120 次上限；上传 title 回退未截 200。**审计确认扎实的面**：admin 门卫全覆盖、会话双轨隔离、SQL 全参数化、admin 模板零插值+全 textContent/escapeHtml、API Key 只回尾 4 位、验证码/2FA 票据一次性闭环、Cookie HttpOnly+SameSite=Strict、上传类型/大小白名单、tick 幂等、曲库合并与歌词时间源逻辑闭合。校验全过。已推送上线

* **前台：代码审计两处暗病修复（用户要求「审计一下看看还有没有其他暗病」）**——①**登录卡闪现（慢线首访暗病）**：登录卡 markup 默认可见（无 hidden/hide），全靠 body 末尾的 common.js（约 200KB）执行时才隐藏——慢线上匿名访客每次整页加载都会先看到几秒半透明遮罩+登录卡才消失（「首访不弹卡」改造后全员受影响）；其他浮层（docViewer/cmdk/weatherPicker/bgPicker/profileView/schedEditor/miniPlaylist）默认都正确 hidden，唯独登录卡漏了。修：八页 markup 初始即 `class="login-gate hide" hidden`（openGate 本就会摘 hide+hidden，与「关闭后再打开」路径完全一致；.hide 的 visibility:hidden 不依赖 [hidden] 的 UA 样式，不会被 .login-gate 的 display:flex 盖掉；无 JS 用户本来无法登录，无副作用），实测头像点击开合/反复开合正常。②**Esc 分层混乱**：抽屉开着按 Esc 会把同帧把其下所有 document 级监听层（阅读层/个人主页等）一起关掉，而比抽屉高的搜索面板（350）/登录卡（400）开着时又会错误先关抽屉。修：抽屉 Esc 守卫——高层浮层开着时让位不关抽屉；处理完 `stopImmediatePropagation()`（同节点 document 上的后续监听只有它能拦住，抽屉监听注册早于阅读层等故可拦），Esc 从此一层一层关。**审计过无问题的**：八页无重复 ID；功能开关/预览卡与抽屉互不影响；transform fill 全部 backwards 无坑 22 残留；z-index 表一致；reduced-motion 降级齐备；宽窄两档八项回归（抽屉/搜索/揭示/pjax 前进后退/登录卡开合/深色变量）+ 错误收集器全零异常。校验全过。已推送上线

* **前台：修窄屏（480-767px）首页问候语被顶栏遮住上半截（用户手机截图实报，190963.xyz）**——用户手机视口约 509 CSS px 正落在 480-767 断点，该断点 `.hero-section` 顶部留白还是汉堡模式改造前的 40px，而顶栏（汉堡+logo+动作钮）高约 51px，问候语「夜深了 🌙」被盖 11px；≤480 与 768-899 两档均为 64/68px 一直正常，唯独这一档漏改。修：该断点 hero 顶部留白 40→68px（与相邻断点一致），实测 360/412/500/600/760/800/880/1280 八档间隙全部 15-25px 为正；顺带把该断点注释里过时的「导航可横向滑动」口径改为抽屉模式。校验全过。已推送上线

* **前台：全站搜索面板弹出/收回动画（用户要求「顶栏的搜索按钮增加弹出收回动画」）**：原面板只有 0.18s 的轻微过渡（scale .98→1，几乎看不出）。现——①**弹出**：scale(0.94)+下移 12px 起步，弹簧曲线 cubic-bezier(0.34,1.56,0.64,1) 320ms 带**轻微过冲**（scale 冲过 1 再落回），配合背景模糊淡入，放大镜/Ctrl+K 唤起都有"蹦出来"的感觉；②**收回（二次修正：用户反馈"还是很突然像瞬间消失"）**——首版 ease-in 起步慢、150ms 淡出先掉完，半透明玻璃面板没动几下就没了，观感即瞬间消失；改 ease-out（--ease-out 260ms）让位移从第一帧就明显，行程放大 scale(0.9)+下沉 22px，淡出拉长 240ms 与位移同步，遮罩淡出同步放缓 240ms，closePanel hidden 延时 280ms（>260ms 过渡）；③搜索按钮本体加 :active 按压缩放（scale 0.86，transition 原本就带 transform）；④prefers-reduced-motion 下两个方向的过渡都瞬时化。过渡方向归属：弹出过渡写在 .show 态（after-change style 决定用哪条 transition），收回写在基准态。实测（本地 1280/390）：弹出中帧 scale 0.9988→终态 1（弹簧生效）、Esc 后 100ms 收回中帧可见（scale 0.991 缩小中、未 hidden）、210ms 后 hidden=true；校验全过。已推送上线
* **前台：未登录首次访问不再自动弹登录卡（用户要求）**：

* **前台：顶栏窄屏改「汉堡+抽屉」模式（对齐后台，两种导航自由适配）+ 阅读层接入滚动模糊揭示（用户要求）**：①**窄屏导航抽屉**——网站顶栏的窄屏适配从「胶囊拉满行宽 + 导航横滑」改成与后台 /admin 完全同款的模式：**≤900px（后台同断点）**胶囊收窄为 汉堡+logo+动作钮（搜索/登录/深色），八个导航项进左侧毛玻璃抽屉（汉堡唤出、点遮罩/✕/选中任一项/Esc 收起、开抽屉锁背景滚动），>900px 维持原悬浮胶囊导航、汉堡与抽屉纯 CSS 藏起不可用，窗口跨断点时 matchMedia 自动复位抽屉状态——两种导航自由适配。实现：汉堡按钮（#navToggle）与抽屉 markup（#navDrawerMask/#navDrawer，八项 .nav-drawer-link 带 data-target）入外壳**八页同步**（坑 23，外壳比对 538 行过）；抽屉项高亮由 applyNavActive 顺手同步（active + aria-current，与胶囊同款反色 chip；并在启动按 `<html data-page>` 补调一次——原先 applyNavActive 只在 pjaxSwap 里调，整页加载/刷新时抽屉项没有高亮），功能开关按 `.nav-drawer-link[data-target]` 同口径隐藏（ff-tools/docs/ai-off 与 ff-*-boot-hide 全覆盖），pjax 换页经 closeAllTransientOverlays 收起；预览卡不受影响（resolveLink 只认 .site-nav 内的链接，抽屉项不弹）；原 ≤480px「藏 logo」规则删除（胶囊里只剩汉堡+logo+三钮，logo 放得下）；≤900px 下搜索/头像/主题动作组 `margin-left:auto` 推到胶囊最右（胶囊占满行宽后 `.site-nav` 的 flex:1 撑开元素没了，动作组原先紧贴 logo）；**抽屉视觉重做（用户反馈"不是很好看"）**：每项加 18px 线性图标（nav-drawer-ico，默认次级色、悬停/选中随文字变色），当前项从反色黑块 chip 改为主题色柔和底（`color-mix(primary 12%)` + 主题色文字/图标，深浅主题自动跟随），条目加高到 46px/间距 6px、抽屉加宽到 min(80vw,320px)，开抽屉时条目从左 36ms 级联滑入（keyframes from 隐藏 + fill backwards 盖延迟期；⚠️ 不能设 opacity:0 基准态——backwards 动画结束回基准样式，基准隐藏条目会永远隐形，踩过已修）；reduced-motion 下级联整体关闭；条目悬停按压感（hover scale(0.98) 下压+背景变深、:active scale(0.96) 更深，transform 150/80ms 过渡；.active 主题色底不被悬停底盖）；**抽屉右侧留白收整（用户反馈"右边留白太多"）**：每项行尾加导航箭头（.nav-drawer-chev，margin-left:auto 锚住行右缘、悬停右移 2px 提示），抽屉宽度 min(80vw,320px)→min(75vw,292px)，底部加「© YHuo」落款（margin-top:auto 沉底+上分隔线）填充列表下方竖向空白。②**阅读层（docViewer）接入滚动模糊揭示**——此前只有关于页的文档卡片有揭示，《更新日志》/《关于本站》点开后的正文没有：现 mdToHtml 顶层块（h1~h6/p/列表/pre/blockquote/table/img/hr）与更新日志时间轴**按天（.cl-day）**逐块揭示，阅读层内滚动（.doc-scroll 内部容器滚动，单独挂监听）与 openDoc 注入正文（MutationObserver 监听 #docViewer）都会触发重扫；阅读层关着时不采集（display:none 量到 0 会全部被误判已入视口）。实测（本地 8000，浏览器）：390×844 抽屉开合/点项 pjax 导航+自动收起/「关于」高亮 active/Esc 关闭/跨回 1280 胶囊导航回归全过，浅深两主题抽屉视觉正常；更新日志 9 个 .cl-day 首屏揭示+下方 blur10px 待揭示+层内滚动到底全部揭示、关于本站 10 个顶层块揭示正常；首页/blog/ai/board 四页 pjax 回归无异常，抽屉与阅读层随换页正确收起；校验全过。已推送上线并线上验证

* **前台：接入滚动模糊揭示（参考博客站 04 号特效，用户要求"给我的网页加入这种效果"）**：栏目卡片等内容进入视口时从「模糊 10px + 下移 20px」0.6s 渐变清晰，同批进入的元素按 60ms 逐个级联（封顶 6 档，`--reveal-delay`），已揭示不重播；位置判断法（`top < 94% 视口高`）对快速滚动/锚点跳转/滚动恢复稳健——被跳过的内容直接出现不补播。**覆盖范围**：顶栏标题条 `.album-bar`、内容卡 `.apple-card`、工具卡 `.tool-card`、折叠区 `.tool-more`、文档卡 `.doc-card`（异步渲染）、随笔条目 `article.note`/`.notes-year`/`.notes-lead`，**全部限定 `.page-main` 内**——外观抽屉/个人主页/登录卡在外壳里也是 `.apple-card`，绝不能被藏；首页 hero 三件套（有自己的入场+布局恒定修复）与 AI 流式消息不参与。**实现要点**：①采集+揭示在 common.js **顶部独立 IIFE**（放最前：后面模块就算抛错揭示监听也已就位，不会内容常隐）；②pjax 换页替换 main、docs/notes/board 接口返回插图，都靠 **main 上的 MutationObserver（80ms 防抖）重扫**，无需侵入各模块；③**门控**：head 内联脚本在 JS 可用且未开启 prefers-reduced-motion 时给 `<html>` 打 `fx-reveal` 类（与 ff-* 预隐藏同思路，防首帧闪现；无 JS 内容常显），common.js 启动打 `__fxRevealBoot` 标记、head 3 秒兜底摘类（防脚本加载失败把内容永远藏住）——八页 head 同步改（坑 23，外壳比对 514 行过）；④CSS 用 **animation + fill backwards** 不用 transition：过渡规则会常驻压过卡片自身 hover 过渡，backwards 动画结束零残留（不残留 transform 改 fixed 后代包含块——坑 22 同源），规则在 site.css 末尾「滚动模糊揭示」段。实测（本地 8000，浏览器）：工具页首屏外 `opacity:0+blur(10px)` 待揭示/首屏级联/滚动揭示全过；docs 异步卡片经 MO 重扫正常揭示（不卡隐藏）；notes/board/blog/ai/schedule 八页过一遍全正常；pjax 换页级联正常；外壳外观抽屉 opacity 1 不受影响；首页 0 个揭示目标；`display:none` 的 `#schedCard` 被立即预揭示（启用课表后直接可见）；旧缓存 HTML + 新 JS = 门控类不存在优雅降级全显。校验全过。已推送上线并线上验证
* **前台：未登录首次访问不再自动弹登录卡（用户要求）**：原首访逻辑是 sessionStorage 无登录记录就先给 body 挂 `login-lock` 锁滚动、再问 `/api/user/me`，查无有效会话 300ms 后浮出登录卡片——访客落地第一眼是暗色遮罩 + 登录卡，想先逛逛都得先点掉。现改为**一律不弹**：无记录时登录卡立即置 hide + hidden（与"已通过门"分支同处理），`/api/user/me` 只做**静默会话恢复**（Cookie 有效则 passGate 恢复登录态/头像并触发课表页钩子），无会话或接口失败都保持匿名浏览、不锁滚动；登录卡入口不变——点顶栏头像或做需登录的动作（留言发送/收藏/AI 发送/进课表页）时照常弹出。附带收益：顶栏导航悬停预览的实时 iframe 缩略图不会再在帧内弹卡/锁滚动（坑 29 场景）。实测（本地 8000）：首访不弹 + 可正常浏览、点头像可开可关、关闭后匿名刷新不弹、游客进入后刷新不弹（原 gatePassed 行为保持）、课表页未登录门照常弹；校验全过。已推送上线并线上验证
* **修：一言每次刷新都让歌词条上下抽搐（用户实报）**：根因是 hero 三件套（天气胶囊/一言/歌词条）都从 `display:none`（markup hidden）在各自异步数据到达时才弹进文档流——每弹一个，下面的内容（歌词条最直观）就被顶一截，慢线上十分显眼；窄屏一言还是换行样式，打字机逐字增长时行数变化会把歌词条顶得上下抖。修法（**首帧占位**）：①三件套 markup 摘掉 hidden，从首帧起常驻文档流、靠已有的 opacity/translateY 渐现入场（`.loaded`/`.show`），异步到达**零布局位移**；一言胶囊加 `min-height: calc(1.6em + 16px)` 让空胶囊与单行有字同高（否则首个一言到达时仍会长高 21px）；②flag 关闭/失败路径**显式补 hidden**（原"flag 关 = 永不给摘 hidden"的隐式隐藏随占位策略失效）：歌词三入口（lyricShowPlaceholder/lyricStartTyping/lyricRebind）与天气 renderWeather 改为显式收起，天气拉取失败也收起（保住"接口失败静默隐藏"原行为，不留幻影空隙）；③一言打字机（hqTypeText）打字前先用完整文本量出这条的最终高度锁进 min-height（CSS 260ms 过渡承接轮播切换的高度差），打字期间行数增长不再动布局。实测（本地 8804）：桌面 1280 全程 62 个采样歌词条 offsetTop 恒定 463（覆盖天气/一言到达与首轮播）；390 宽轮播全程恒定 569；点击触发打字机路径，打字首帧（0 字）min-height 已锁 37px、打字全程胶囊高度不变、歌词条位置恒定；校验全过。已推送上线并线上验证
* **前台：换页入场淡入（用户反馈"加载好了每个界面切换太生硬、像突然出现"）**：内容替换后给 `main.page-main` 挂 `.pjax-enter` 播 **300ms opacity 0→1**（pjaxEnter，--ease-out 令牌），八页统一入场——原 pageFade 只盖 tools/docs/board/ai 四页且与上一条的变暗恢复叠加后观感生硬；首页/课表/随笔/预览从此也有淡入。**只动 opacity 不动 transform**：transform 配 fill 会把 main 里 fixed 后代（AI 历史抽屉）的包含块改到 main 上（坑 22/28 同源雷，fill:both 残留 opacity:1 无副作用）；挂法：先摘类 + 强制 reflow 再挂回，保证每次换页都重播；仅 pjax 换页触发（整页加载不吃这个动画，不与 pageFade 叠加）；reduced-motion 下关闭。实测：动画中段采样 opacity 0.9（播放中）、结束归 1、二次换页重播正常；校验全过。已推送上线并线上验证
* **前台：pjax 换页加载反馈（用户提议"点击界面有个加载动画"）**：慢线上点击导航后到内容就位之间零反馈、像"点了没反应"，现 fetch 发起 **160ms 后还没返回**就亮反馈——复用顶部阅读进度条变**滑动加载段**（`.progress-bar.pjax-busy`：width 30% !important 压过滚动处理器写的内联宽，滑动动画走 translateX 与 width 互不打架、无限循环）+ 内容与页脚**轻降透明度 0.55**（`body.pjax-loading`，180ms 过渡不突兀）；**内容就位即全部撤除**，160ms 内返回（本地/快线）完全不出现不闪；fetch 失败整页加载兜底时保留加载态让旧页带着进度条直到卸载；`prefers-reduced-motion` 下降级为静态 40% 段无动画。样式在 site.css「Reading Progress Bar」后的「pjax 换页加载态」段，挂钩在 common.js pjaxSwap（pjaxLoadingOn/Off，撤除放 postVisit 前防上报慢时残留半截反馈）。实测（本地 8802）：快换零闪现、拦 fetch 延迟 900ms 后 160ms 准时出反馈（截图确认滑动条+内容变暗）、就位后类全撤/透明度回 1/新页渲染正常；校验全过。已推送上线并线上验证
* **修：后台随笔表单去掉日期项（用户反馈"都写随笔了还设时间多余"）**——随笔就是当日随手记，日期不该手填：①服务端 `create` 自动取**北京时间当天**（`Date.now()+8h` 转 ISO，与 visit\_daily/checkins 同口径），前端不再传 date；②`update` 日期不参与更新（保持创建当天的值），只改天气/时段与正文；③后台表单移除日期输入框，标题改「新增随笔（日期自动取当天）」、编辑标题标注「（日期不变）」；④`import` 动作保留清单原日期（搬存量场景不受影响）。校验全过。已推送上线并线上验证
* **修：随笔「心情」字段实为天气/时段，后台与文档文案全改**（用户实报"晴/夜是天气情况、时间，怎么搞成心情了"）——「心情」是接入参考博客站时沿用的原站叫法（mood 标记），但本站实际用法是天气（晴/雨）与时段（夜）；后台随笔表单占位文案改「天气 / 时段（可空，如 晴 / 雨 / 夜）」，交接文档/changelog/site.css 注释同步改口径。**字段名 mood（DB 列/接口/JSON 键）不改**——纯内部键名访客不可见，改名要动 D1 列与前后端三处、纯增量成本无收益；前台胶囊只显示值本身（晴/夜），本就不带"心情"字样，访客侧零影响。校验全过。已推送上线并线上验证
* **后台+前台：随笔接入后台管理**：随笔从"手改静态 JSON"升级为后台可管理——①**D1 新建 `notes` 表**（migrate.js 自动建，date/mood/text；schema.sql 同步留档）；②**公开接口 `GET /api/notes`**（日期倒序）+ **后台接口 `GET/POST /api/admin/notes`**（动作式：create/update/delete/import，date YYYY-MM-DD、mood ≤12 字、text 1~2000 字超限 400；import 按 date+text 去重，返回 {imported, skipped}）；③**后台新增第十一项「随笔」标签页**（导航在「图片」后，胶囊/抽屉双 DOM + 悬停预览卡 PANEL_INFO 同步）：上方表单新增/编辑（日期预填今天、天气/时段可空、正文 textarea），下方全部随笔列表（日期倒序、行尾编辑/删除图标钮、删除走 ask 两段式确认），「从静态清单导入」把 notes/notes.json 存量一键搬进 D1（date+text 全同自动跳过，重复导入零副作用）；进页即重置表单防草稿串场。④**前台数据源链改为 /api/notes → 失败或空库回落静态 notes/notes.json**（后台录入后静态清单不再参与显示）。实现注意：admin/index.js 是模板字符串（坑 18），注释里连 `${` 字面量都不能出现——本轮注释写"不许出现反引号和 ${"直接把模板字符串炸出语法错误，check-code 当场拦住；正则反斜杠一律双写。实测（本地 wrangler + D1/KV 模拟， fresh 建号登录）：建表/空清单/增改删/导入 5 条→再导全跳过/非法日期·空正文·超长各 400/未登录 401 全链路 curl 过；后台 UI 新增→编辑→删除（含确认弹窗文案）浏览器过；悬停「随笔」导航项预览卡实时切到随笔面板；前台 /notes/ 渲染 D1 数据 6 条、UTF-8 完整、同日多条并存；校验全过。已推送上线并线上验证
* **前台：新增随笔页 /notes/（站点七页收拢为八页）**：对齐参考博客站 `/notes/` 的随笔时间线——单卡片内按**年份分组**（年份标签 + 分隔线），每条 = 日期（"2026 年 9 月 7 日"格式）+ 天气/时段胶囊（可空）+ 正文，正文走 mdToHtml（先整体转义再解析防注入，支持粗斜体/行内码/链接/列表/引用）。**数据在 `notes/notes.json` 手工维护**（与 docs.json 同思路：加一条随笔 = 数组加一个 `{date, mood, text}` 对象，渲染时统一日期倒序 + 年份分组，同日多条锚点 id 顺延去重）。单条锚点 id=日期，`/notes/#2026-09-07` 可直达/分享——内容异步渲染原生锚点会扑空，渲染完成后 locateNote 补定位 + cmdk-flash 高亮。接入点：PAGE_ROUTE/PAGE_TITLES/PAGE_MODULES(notes)/预览卡 NAV_INFO('/notes')/搜索界面快跳「随笔」（紧跟首页）全部同步；顶栏导航八项 **首页|随笔|工具|AI|留言|课表|预览|关于**（随笔排在首页后，与参考博客站一致），外壳八页同步（坑 23），无功能开关（始终显示）；check-code.mjs 纳入第八页（八页外壳一致性比对 507 行全过）。实测（本地 8801 端口）：页面渲染/天气时段胶囊/markdown/pjax 首页↔随笔往返（标题 URL 高亮都正确）/搜索条目跳转/锚点直达定位/顶栏悬停预览卡（实时缩略图 + "YHuo · 随笔"说明）全部通过；390×844 无横向溢出，深浅主题排印正常。已推送上线并线上验证
* **修：窄屏流星左下角仍然偏少（二次修正）**：用户再报"左下角太少了"。上一版把出生带按视口自适应后，采样虽"九区全覆盖"，但**整条出生带约 3/4 在屏幕左侧外**——路径穿过左下角的迹线不仅占比小、在屏时间也短（从左缘进入到落出屏底只有约 0.1 屏高），观感仍稀。二次修正（common.js 流星段）：①**分配方式改为"屏幕目标点反推"**——每颗流星先在屏幕上均匀取一个路径必经点（x 0~100%、y 12~92%），按 35° 斜落几何反推出生横坐标 = 目标x − 1.427×(目标y + 64px)，resize 重排按存下的目标点重算；②但实测发现按目标点均匀取线时，**长对角线（穿屏幕中央）被选中概率正比于在屏长度**，左下角只被短迹线路过、频率反而被摊薄（390×844 采样左下 5/177）；③最终方案：**主群全屏均匀 + 补充群（数量≈主群 70%）目标点收紧到穿过左下角的几何带**（tx -0.05~0.35 / ty 0.5~0.95，带内约八成迹线扫过左下角九宫格），用更高出现频率补密度；④触屏窄屏档流星数 15→18。实测（390×844 十秒采样）：左下角 5 → **29**，与中左/上左同量级，底部一行（123）反超顶部（44）；宽屏 1280×800 回归：九区全覆盖、左下角 90 为最密区无退化；校验全过。已推送上线并线上验证（线上 /assets/common.js 含 birthLeftFor 目标点反推逻辑）
  - 排查注：浏览器对 /assets/common.js 有 1h 缓存（_headers），改完代码本地验证需换端口或强刷，否则跑的是旧脚本（本轮曾在 8798/8797 端口被缓存坑过两次）

## 2026-09-06

* **修：后台顶栏导航悬停预览卡始终钉在左上角**（用户实报"怎么始终在左上角预览"）——`.fx-admin-preview .ap-card` 漏写了 `position:absolute`：卡片的 left/top 由 JS 按鼠标位置写入，但 left/top 对**静态定位元素无效**，卡片于是永远渲染在 fixed 容器原点（左上角）。补 `position:absolute; left:0; top:0`（与前台 `.fx-link-preview__card` 同款写法）后，卡片正确出现在鼠标右下 18px 处并跟随移动。本地实测：悬停靠右的「状态」项（鼠标 x834,y33），卡片落在 (852,51) 紧贴鼠标；校验全过。已推送上线并线上验证（线上 /admin 含修复样式 position:absolute; left:0; top:0）

* **后台（顶栏导航悬停预览卡 + 视频行悬停播放卡，两处"首页同款"悬停预览）**：①**顶栏导航项悬停出栏目实时缩略卡**——后台是单页应用、十个栏目共用 /admin 一个地址，与前台多页面不同：视觉区放**一个常驻 iframe**（加载 /admin 自身，1280 宽 scale(0.25) 缩进 320×112），悬停不同栏目时 **postMessage（type=adminPreviewPanel）让 iframe 里的 admin 实例 switchPage 切到对应面板**——悬停哪个栏目就实时预览哪个，一个 iframe 全搞定；iframe 在登录门/加载态收到的消息先存 pending、enterMain 末尾补应用，iframe 就绪（enterMain）后回发 adminPreviewReady 通知父页补发；栏目描述表 PANEL_INFO 十项；触屏不启用。实测：悬停 音乐/外观 缩略实时切到对应管理面板、主界面自身不动。②**视频列表行悬停出播放卡**：renderList 给视频行挂 _vkey/_vtitle（JS 属性），悬停 150ms 弹 320 宽悬浮卡内 `<video muted loop>` 自动静音循环播放 + 底部标题条，移出/滚动即收起并卸载 src 停止下载；行内 ▶ 预览弹窗行为不变。实测：悬停不同行出对应视频且真实播放推进、移开即停即卸载。两卡样式走后台 --card/--border/--shadow 变量、z-index 400（压过抽屉让过弹窗/吐司）、仅悬停设备启用；校验全过。已推送上线并线上验证（线上 /admin 含 fx-admin-preview/video-hover-preview/adminPreviewPanel 全部新标记）

* **后台（顶栏复刻前台悬浮胶囊：宽屏胶囊即导航，窄屏保留侧边栏抽屉）**：按用户要求把网站顶栏复刻到后台管理界面，并按用户确认采用**响应式分工**——宽屏（>900px）胶囊即导航：`.admin-header`/`.header-pill` 毛玻璃胶囊（样式移植前台：rgba 硬编码+saturate(1.8) blur(22px)+内高光+投影，变量映射到后台 --fg/--bg/--hover），内容为 头像圆（原 brandMark，点击进「我的」）+ 十项纯文字导航（active=前台同款反色 chip）+ header-actions（回前台链接/黑白主题切换/退出登录）；胶囊外点击穿透、滚动 >10px 加深投影（.scrolled 监听）。窄屏（≤900px）胶囊收窄为 汉堡+头像+动作钮，**导航回原侧边栏抽屉**（aside.sidenav 原样保留为抽屉，汉堡唤出/遮罩收起/选完页自动收起）。退役：左侧常驻侧边栏、#sideInd 竖排滑动指示器与 moveSideIndicator()、侧栏收起按钮（nav-collapsed）、topbar 页标题（pageTitle/PAGE_TITLES）、themeLabel 文字。实现要点：①胶囊(#sideNav 纯文字)与抽屉(#drawerNav 图标)是**两套导航按钮 DOM**，navBtns 选择器扩为双容器覆盖，active 同走 switchPage；②applyTheme 对 themeLabel 本就有空值守卫，元素删除零改动；③**踩坑**：后台有全局 `button { padding:9px 18px }`，34px 圆钮被内边距吃光导致 svg 宽 0（图标"消失"）——.action-btn 显式 `padding:0` 抵消；④窄屏藏胶囊导航的选择器要用 `.site-nav.pill-nav`（两档类名），单 `.pill-nav` 会被基础规则 `nav.site-nav` 的 display:flex 压过。实测（1280 宽/390 宽双态）：十页切换 active 双导航同步、主题浅/深切换、头像进我的、回前台、滚动投影、抽屉开合与选页收起、退出登录回登录门，全部通过；校验全过。已推送上线并线上验证（线上 /admin 含 admin-header/header-pill/drawerNav 新标记、旧 topbar/pageTitle 零残留）

* **前台（课表课程块配色：8 色扩到 20 色 + 互不撞色分配）**：用户反馈"课程表界面的课颜色就几种"——旧实现 `SCHED_COLORS` 只有 8 个颜色且按课程名哈希取模，课一多（典型一学期 10~20 门）大量撞色。①色板扩为 **20 色白字友好色板**（原 8 色保留在前，新增 红/草绿/姜黄/湖蓝/靛蓝/兰紫/品红/棕/松绿/酒红/中蓝/墨蓝灰，全部按白字可读的明度挑选，深浅主题通用）；②**分配逻辑升级**：renderSchedGrid 每轮渲染先 `schedRebuildColors()` 给当前课表出现过的课程名分配颜色——从名字哈希位开始线性探测，**不同名的课在 20 色内互不重复、同名课恒同色**（哈希保证跨渲染稳定），课程超过 20 门才回落哈希复用；编辑器实时预览的未入库名字走哈希兜底。实测（本地导入 14 节 WakeUp 测试课表，8 门不同课程）：8 色零撞色、同名课同色、白字全部清晰；校验全过。已推送上线并线上验证（线上 /assets/common.js 含新分配逻辑）

* **前台（移除杂项界面 /misc/ 及其全部相关代码，站点八页收拢为七页）**：按用户要求整体退役图片画廊页。①**删除 `misc/` 目录**，其余七页外壳各摘三处：顶栏「杂项」导航项（miscBtn）、head 预隐藏脚本的 `ff-misc-off` 行、外观抽屉「动效」段两个开关（大卡片跟随鼠标/小图片倾斜——唯一消费者就是画廊，连 common.js 2082-2110 的读写接线一起删）。②**common.js 摘除画廊主体**（约 240 行：initMiscGallery/destroyMiscGallery/牌堆轮播/resetCardMouse/状态变量），PAGE_ROUTE/PAGE_TITLES/applyFeatureFlags/搜索界面清单/PAGE_MODULES/旧 hash 归一/预览卡 NAV_INFO 的 misc 项全部摘掉。③**搜索模块清掉 images 死代码**（data.images 一直在加载但 buildItems 从未消费）。④**背景选择器功能保全**：「从站内图片挑选」原来直接读画廊的已加载缓存，改在 openBgPicker 现场 fetch /api/playlist（失败回落 /images/manifest.json）——实测 8 张站内图正常出网格。⑤**顺手修一个相册时代残留雷**：renderFavorites 里 `if (f.type === 'image') photos.push(f)` 的 photos 从未声明（'use strict' 下存有旧图片收藏必然 ReferenceError），已删。⑥后台配套：FLAG_DEFS/FLAG_KEYS/settings flags 白名单移除 misc（旧库存 misc:false 自动忽略）；/api/playlist images 字段保留（背景选择器在用）。⑦**新增仓库根 `_redirects`**：/misc(/) 301 回首页——没有它 Cloudflare SPA 回退会把 /misc/ 以 200 返回首页内容（坑 2）。check-code.mjs 收拢为七页。实测：七页导航无杂项、pjax 往返正常、外观抽屉无动效段、搜索无杂项条目、直达 /misc/ 被弹回首页、零控制台报错；校验全过（含步骤[4] 六个子页外壳比对 506 行）。已推送上线并线上验证：/misc 与 /misc/ 均 301 弹回首页、首页 HTML 无 miscBtn/ff-misc 残留、六个导航项齐全、settings flags 无 misc 键、_headers 首次入库即生效（assets 缓存头 max-age=3600 在线确认）

* **后台+工具（坑 5 / 坑 23 根治：相册落库 + 外壳一致性校验）**：①**建 albums 表根治「空相册不落库」**——此前相册列表完全由 media.album 派生，新建的空相册只存在后台页面的会话内存里，刷新即消失；现在 migrate.js 建 albums 表（name 主键 + sort_order 预留相册排序）并把存量 media.album 回填进去，`POST /api/admin/albums` 新增 create 动作、rename/delete 改为 albums 表与 media.album 的 batch 双写（rename 三语句防主键冲突：先改行名 → INSERT OR IGNORE 兜底 → 再改 media；目标名已存在返回 400），upload 与单图改相册（`PUT /api/admin/media/:id`）凡写相册名都同步 upsert albums 行，`GET /api/admin/media` 响应新增 albums 名单（顺带补上该接口一直缺的 ensureSchema），后台前端删掉 extraAlbums 会话补丁改为 serverAlbums 与派生名取并集展示。实测：界面新建空相册 → F5 刷新仍在 → 重命名 → 刷新仍在 → 解散消失；API 层 建/重名 400/移入/改名/撞名 400/解散/双写 全链路 curl 全过。②**check-code.mjs 新增步骤 [4] 外壳一致性比对**（坑 23 的「后续可加比对脚本」落地）——剔除 `<main>` 区间取外壳，归一化三处合法差异（data-page / `<title>` / 导航高亮的 active+aria-current）后多页逐行比对，漏同步当场报出错页与首个差异行号；实测注入一行漂移即报 ✗、还原后恢复全过。校验全过。已推送上线并线上验证

* **前台（AI 页头部上移 + 移除右侧新对话图标）**：接上条头部精简，用户继续要求"向上移动不要太多空，右边的图标移除"。①**移除头部右侧「新对话」图标**（aiNewChatBtn）——JS 绑定处本就有 `if (aiNewChatBtn)` 守卫可直接删；「新对话」入口保留在历史抽屉顶部（aiHistNewBtn），功能不丢。②**顶部留白 96→68px**：子页统一 96px 顶部留白在 AI 页过大（悬浮胶囊下沿 ~58px，之下近 40px 空档），AI 页单独收到 68px，`#aiView` 全高公式同步 `calc(100dvh - 68px - 24px)`；③**标题行上下内边距 14→8px**。②③的选择器都要越过子页通用规则 `html[data-page]:not([data-page=home]) …` 的 0-3-2 特异性——用 :not() 补平（同分靠源码顺序）或多一档类名。④**顺带揪出坑 28 的一个隐藏后遗症**：坑 28 把 #aiView 从 static 改 relative 后，老全屏层样式残留的 `top:52px; bottom:0` 开始生效（static 时被忽略），整页内容下坠 52px——relative 化必须把 top/bottom/left/right 一并归零 auto（已入坑 28 条目）。实测（390×844）：头部行顶到 68px、首条消息 197→145px、输入条正常贴底、无横向溢出、抽屉开合与新对话正常、桌面 1280px 布局一致；校验全过

* **前台（AI 页头部移除「AI 助手」标题）**：按用户要求去掉头顶的"AI 助手"四个字——album-bar 是 space-between 弹性布局，直接删掉中间的 `<p class="album-title">` 后历史抽屉按钮与新对话按钮仍各贴两端，分隔线与行高不变（行高由 36px 按钮撑起）；页面 `aria-label`、浏览器标签页标题「AI 助手 - YHuo」与搜索面板条目名保持不变（只去可见的头部文字）。实测：头部仅剩左右两个图标、无横向溢出；校验全过

* **前台（AI 页手机端对话气泡/输入条贴边）**：用户实报"需要对话框贴边"并附手机截图——AI 页气泡外侧留白是**双重叠加**：`.page-main`（手机端 4vw）+ `.ai-chat`（6vw）+ 消息区 2px，390px 宽下气泡离屏幕边 ~41px，长回复右侧还留一大块空底，观感"悬在半空"。修复（site.css 末尾 AI 页专属段，**仅 ≤767px 生效**）：`html[data-page="ai"] .page-main` 侧留白 4vw→8px、`.ai-chat` 6vw→2px，总留白收到 **~12px**，机器人/用户气泡与输入条都贴向屏幕两侧（顶栏 album-bar 分隔线同步变宽，整页一致）；桌面与平板（≥768px）的居中栏式布局不变。实测（390×844）：气泡左缘 41→12px、输入条 10px、顶栏 8px，`scrollWidth−innerWidth=0` 无横向溢出；校验全过

* **前台（悬浮播放器歌词联动：点歌后首页歌词条不再一直是待机文案）**：用户反馈"使用悬浮播放器，不显示歌词"——原设计歌词横条只联动迷你播放条，悬浮款（博客款）播放时歌词条永远停在待机（文档原注"属预期"，按用户反馈改为联动）。实现（common.js + blog-player.js 双侧）：①blog-player.js 曲目映射保留**原始文件名**（rawName，同名 .lrc 拉取要用）与**后台自带歌词文本**（lrc，原映射直接丢掉）；②common.js 暴露 `window.__lyricBarApi`（loadTrack/tick/setPlaying/setSource），悬浮款经它驱动同一根歌词条：切歌（含播完自动切下一首）载词、timeupdate 驱动打字机、playing/pause 切律动并补完当前句；③**歌词时间源抽象**（lyricTimeSource）：默认读迷你条 audio，悬浮款 playing 时注入自己的 {now,dur}、暂停后**保留**（暂停拖进度条歌词仍跟悬浮款位置），迷你条 play 事件收回——谁最后开播谁驱动歌词条，两款的 tick 事件天然错开不打架；④pjax 回首页时 lyricRebind 经新增的 `window.__blogPlayerTrack()` 优先按悬浮款当前曲目补载歌词（原来只会取迷你条 tracks[current]，悬浮款在播时会挂错歌）；⑤初始被动恢复（载入上次曲目但未开播）**不上报**歌词，歌词条保持待机；待机文案在悬浮款款式下改指"右下角悬浮播放器"（原"打开底部播放器"在迷你条隐藏时是死路）。实测（本地 blog 模式）：点歌开播歌词打字机跟随悬浮款进度（0 秒行→"词：周杰伦"推进）、暂停律动熄灭且当前句补完、切歌换词、pjax 去留言页再回首页歌词条按悬浮款 72→75 秒处恢复并继续滚动；mini 模式回归正常（迷你条驱动照旧）；校验全过

* **前台（修：窄屏下流星只出现在屏幕一小块区域）**：用户实报"窄屏状态下流星效果只有一小部分，需要全屏都有"。几何根因：流星沿 `rotate(215deg) translate(-180vh)` 向右下 35° 斜落，屏幕空间水平行程**恒为 1.474×视口高、与屏宽无关**（竖直行程 1.033×视口高，出生点 top:-4rem）——而出生横坐标 `--left` 是**相对屏宽**的百分比。宽屏（1280×720）下水平行程 ≈0.83 屏宽，固定出生带 -80%~+100% 恰好让路径扫遍全屏（当日早间"左下角修复"正是在这个前提下成立）；**窄屏（390×844）下水平行程高达 3.2 倍屏宽**，同一个出生带只能命中上半段对角走廊：390×844 十秒采样（每 500ms 读 computed transform 矩阵换算屏幕位置、按九宫格计数）显示上排 20/40/40、中排 0/0/20、**下排 0/0/0**——底部三分之一整块从没有流星，中部大半也没有。修复（common.js 流星段）：①**出生带按视口几何自适应**——birthLeft() 反推最左出生 `minPct = -((0.95×innerHeight+64)×(1.474/1.033)/innerWidth)×100`（让路径恰好从左缘 95% 高度处进入屏幕；64=top:-4rem 偏移），右端 +100% 保持不变，宽屏下算出 ≈-83%~+100% 与旧值几乎一致（桌面观感不变），窄屏自动延展到 ≈-317%；②**resize/旋转屏 200ms 防抖重排**全部出生坐标（横行程÷屏宽比例随窗口变化）；③触屏窄屏档流星数 10→15（修复后每颗的路径都真正进屏，适度补密度）。修后实测：390×844 九宫格九区全覆盖（19/10/26 | 14/10/18 | 29/17/12），总可见采样次数 120→155；宽屏 1280×720 九区同样覆盖无退化；resize 后出生带按新视口重算（390→1100 宽时 -315%→-107% 起）。校验全过。注：ⅠAB 的 setViewportSize 不派发 resize 事件（真实设备旋转/窗口拖拽会触发），重排逻辑用手动 dispatch 验证

* **前台（修：播放音乐后切换界面，越切越多路音乐同时播）**：用户实报"首页播放音乐后切换界面，原来的音乐不停止（预期内），但还会重新播放音乐，两个音频同时响；再多进一个界面又多一路"。排查先排除了 pjax 本身——注入 play() 监听后逐页切换（工具/AI/杂项/留言/返回首页）全程零新建音频、零新播放调用，外壳的 `new Audio()` 只有一份。真正根因在**当天刚上的顶栏悬停预览**：预览卡的实时缩略图是按路径常驻缓存的本站整页 iframe（同源，与主页面**共享 localStorage**），每个 iframe 都会完整执行 common.js 的"恢复上次播放"流程——主页面音乐播放中时 `musicMeta.playing=true`，于是**悬停过的每个导航项都会让自己的预览帧自动续播一整份曲库**，且帧常驻不销毁，音频逐路累积。本地实测复现：悬停 5 个导航项 = 5 个 iframe 全部在放 + 主页面共 6 路音频。修复：common.js 读 `musicMeta` 初始化 pendingMeta 时检测 `window.self !== window.top`（预览帧场景）**整份丢弃恢复数据**——预览帧不再自动续播，顺带避免缩略图偷跑下载整首歌；主页面自身的续播行为不受影响。浏览器实测：主页播放中依次悬停 工具/AI/留言/课表/杂项，5 个预览帧全部静音且缩略图照常渲染（is-ready 正常）；pjax 切页音乐继续、返回首页歌词条实时走句；主页整页加载自动续播照旧；校验全过（坑 29 入文档）。线上验证（推送后）：线上曲库播放中悬停 AI/留言/课表/预览，4 个预览帧全部静音、缩略图正常渲染

* **前台（修：手机访问 AI 界面的三处 UI 问题）**：用户实报手机端 AI 界面 UI 异常，手机视口（390/320px）实测定位三处并修复：①**整页可滚、输入条被滚走**——页脚跟在全高聊天区下面把页面撑出 100+px，与消息区内部滚动形成双滚混乱；修复：AI 页锁视口（`html[data-page=ai] body` overflow:hidden + 100dvh）、页脚不参与，应用式全高布局桌面手机统一，pjax 离开即恢复。②**历史抽屉被顶栏胶囊压住**——抽屉顶部「新对话」按钮点不到；根因是**坑 28**：pageFade 入场动画（fill:both）让 #aiView 在 Chromium 里持续构成层叠上下文，抽屉的 z60 被关进容器的 z:auto 里，整体画在顶栏 z50 之下；修复：AI 页把 #aiView 自身抬到 z60（容器盒从 y96 起与顶栏不重叠，无副作用），抽屉/遮罩模态化罩住含顶栏的全屏。③**iOS 聚焦缩放**——输入框 14px 触发 Safari 强制放大视口，触屏设备提到 16px。浏览器实测（390/320/900px 三档）：滚动锁定、抽屉按钮可命中、遮罩点击关闭、pjax 往返、窄屏无横向溢出；校验全过

* **前台（修：流星雨左下角整块没有流星）**：用户实报"流星雨不是全屏都有，左下角就没有"。几何原因：流星是出生在顶边、向右下方 35° 斜落的（rotate(215deg) + translate(-180vh)），经过某点的前提是"出生横坐标 = 该点横坐标 − 下落水平分量"，左下角对应的出生位置要在 -60% 以远——而出生范围 `--left` 只取 -35%~+90%（示例站原样），左下角天然整块空白。修复：出生范围左移扩为 **-80%~+100%**。浏览器定量实测（10 秒每 500ms 采样可见流星所在象限）：左下从 0 → 87 个采样点（四象限最高之一），其余象限 48~91 覆盖均匀；校验全过

* **前台（AI 页隐藏播放条，音乐后台续播）**：按用户要求，AI 页不再显示底部播放条——迷你播放条（#miniPlayer）与悬浮播放器款式（.music-player）在 html[data-page="ai"] 下都 display:none，聊天输入条独占底部；**音乐本身不打断**：pjax 只换 `<main>`、外壳的 audio 不参与换页（本来就不会停），隐藏纯视觉——切到 AI 页歌继续放（迷你条 playing 状态类仍在），切回首页播放条与歌词原样恢复。顺带修一个同族小尾巴：lyricRebind 重绑出的新歌词条没有旧的 playing 律动态（播放中回首页律动条静止），现在按 audio.paused 实况补上。浏览器实测：播放中切 AI 页（条隐藏、音乐续播）→ 切回首页（条恢复、律动/歌词实时走句）；校验全过

* **前台（修：子页强刷后 pjax 回首页歌词不显示 + 顺手修静态曲目 .lrc 拉取失效）**：用户实报"非主页强刷后再点主页，主页歌词不显示"。根因两层：①子页整页加载时 `#lyricBar` 不存在，播放器恢复上次播放（applyResume/restoreCachedTracks）调 musicLyricsLoad 会**重置歌词状态后早退**——歌词数据从此是空的；pjax 回首页时 lyricRebind 见 audio.src 已恢复走了"播放中"分支，musicLyricsTick 又因没歌词数据静默早退 → 歌词条可见但**完全空白**。修复：lyricRebind 发现"有播放源但没歌词数据"时**补载当前曲目歌词**（tracks[current] 的 media.lrc / 同名 .lrc / 歌名占位三档照旧）。②顺带发现更老的静默回归：musicLyricsLoad 里 `!/music\//.test(src)` 的守卫在曲目 src 改为 blob URL（曲库缓存重构）后永远命中，**静态 music/ 曲目的同名 .lrc 拉取一直没真正执行过**（后台 KV 曲库的 media.lrc 不走这条所以平时正常）——守卫改为按歌名一律尝试同名 .lrc，404 自然回落歌名占位（与文档记载的歌词来源优先级一致）。排查利器：runPageHook 的吞错 catch 临时加 `window.__pageErrors` 错误面包屑（坑 24 教训的落地，已保留）。浏览器实测：子页强刷→回首页，歌词条正确恢复「晴天」30 秒处的当前句「故事的小黄花」（打字机态）；清掉播放历史后待机文案正常；pjax 往返状态延续；校验全过

* **前台（顶栏预览卡升级：站内页面显示实时缩略图）**：接用户要求，顶栏导航项的预览卡从纯文字说明升级为**实际界面内容**——视觉区放一个 1280 宽渲染、CSS `scale(0.25)` 缩进 320×112 的**实时 iframe 缩略图**，悬停即见目标页面真实渲染（导航、卡片、时钟都在 miniature 里）；加载完成前显示主题色兜底当 loading 态。iframe 按路径缓存常驻（首次悬停加载 1~2 秒，之后秒出），显隐用 `is-current` 类切 display——**不动 DOM 就不触发 iframe 重载**；切到站外链接（GitHub/B站演示卡）时全部藏掉防叠影，`pointer-events:none` 纯展示不可交互。**踩坑**：初版所有缩略帧常驻叠放且不管理层级，切回旧页时新页的帧压在上面、外链卡上也残留站内缩略图——用 is-current 显隐管理根治。浏览器实测：首悬停出真实缩略图、切页回切立即秒开且内容正确、外链卡零叠影；校验全过

* **前台（顶栏导航项悬停也弹预览卡）**：接用户要求，链接预览模块扩展到顶栏导航——悬停 首页/工具/AI/杂项/留言/课表/预览/关于 任一项 150ms 后弹出同款卡片，内容换成**页面说明**（视觉区「站内页面」+ 主题色底，meta 区「YHuo · 页面名」/ 导航文字 / 各页功能简述）；页面说明表 `NAV_INFO` 在 common.js 预览模块内（键 = 去尾斜杠 pathname，加页面改那里）。其余站内链接（页脚、正文等）照旧不弹，外链白名单与 /blog/ 演示页不受影响。**踩坑**：NAV_INFO 键初版带尾斜杠、与 resolveLink 归一化后的 pathname（`/tools/`→`/tools`）对不上，除「首页」外全部静默不弹——事件序列正常但查表落空，用捕获阶段事件计数器定位后统一键格式。浏览器实测：八项全部出卡、页脚站内链接不弹；校验全过

* **前台（顶栏「博客」外链改为「预览」演示页 /blog/，第八页）**：接上条，按用户要求改成独立界面演示——顶栏项从外链改回**站内真链接** `/blog/`（id blogBtn，导航文字改名「预览」，八页外壳同步，坑 23），页面内容对齐 `博客动画源码/demo.html` 的链接预览演示区：一张卡片里放**两个示例外链**（GitHub 上的 clay-blog 仓库 / 哔哩哔哩），悬停即出预览卡——GitHub 链接带仓库 opengraph 预览图与「laogou717 / clay-blog」上下文，B站走粉色视觉+台标，与示例站效果一致；复用全站卡片样式（album-bar / apple-card / card-eyebrow）。中途曾按"独立界面"反馈把 /blog/ 做成 iframe 内嵌参考博客站（对方站无 X-Frame-Options 禁嵌头、实测可嵌），最终确认要的是演示链接，iframe 方案退役、路由与第八页外壳保留。common.js：PAGE_ROUTE/PAGE_TITLES/搜索快跳加 blog 项（搜索词「链接预览演示」）；check-code.mjs 页面清单扩为八个。浏览器实测：两个示例链接悬停出卡、pjax 往返/返回键/直达刷新高亮正确；校验全过

* **前台（顶栏新增「博客」外链 + 链接预览卡片，参考博客站）**：顶栏在「课表」与「关于」之间新增「博客」链接（指向特效参考的博客站 yyyyyolo7a79-blog.pages.dev，**新标签打开**，带 ↗ 外链标识；七个页面同步，坑 23；插在「关于」前保持其最右位置）。同时把参考博客站的**链接预览卡片**特效接入本站（源码 博客动画源码/06，样式/脚本精简改写）：悬停白名单站点的外链 150ms 后弹出小卡片（站点名 + 链接文字 + 描述 + 上下文标识，GitHub 链接另取 opengraph 预览图、失败回落图标），跟随鼠标、贴边自动钳制，滚动/滚轮/触屏滑动/失焦即隐藏；白名单外（含全部站内链接）一律不弹，卡片不出现原始 URL。白名单：博客站 / GitHub / 哔哩哔哩（common.js 尾部 SITE_INFO，加站点改那里）。**实现要点**：卡片 DOM 由 common.js 尾部 IIFE 注入一次（外壳跨 pjax 不换，免七页同步），document 级监听整站常驻、pjax 换页后照常工作；颜色/阴影/缓动全映射站点语义变量（--card/--border/--primary/--spring 等），深浅主题与主题色自动跟随；仅「可悬停+精确指针」设备启用，`prefers-reduced-motion` 时去掉入场动画。**顺手修了原示例就存在的贴边缺陷**：钳制计算改用 `offsetWidth/offsetHeight`——原 `getBoundingClientRect` 在入场动画 scale(0.92) 期间量到缩小尺寸，动画放完卡片右/下缘会溢出屏幕十几 px。本地浏览器实测：悬停顶栏「博客」出卡（陶土色视觉+「博客首页」上下文）、临时 GitHub 外链出 opengraph 预览图（深浅主题各验一遍）、右下角贴边钳制进视口、pjax 换页后悬停仍出卡、滚动即隐藏；校验全过

* **前台（「文档」界面更名「关于」）**：顶栏与页面身份 文档→关于（导航文字、页面标题「关于 - YHuo」、界面标题「关于 · ABOUT」、搜索入口与结果分组标签同步），**位置移到导航最右**（首页 | 工具 | AI | 杂项 | 留言 | 课表 | 关于），路由 /docs/、id docsBtn、功能开关、docs.json 内容机制全部不动——页内仍是《关于本站》《更新日志》两张卡，点开阅读层不变（阅读层标题栏保留「文档」文案，属通用阅读器）。七页外壳同步（坑 23）

* **前台（课表新增「清空课程」）**：用户反馈"加入可以移除导入的课程"。课表页工具栏新增危险色「清空课程」按钮——移除全部课程（含 WakeUp 导入的）但**保留课表本体与作息、提醒设置**（区别于「移除课表」的连设置一起删），导完课表想重排/删掉部分导入课程时不必删掉整个课表重来。确认交互沿用 AI 对话删除同款**两段式确认**（首点变红显示「确认清空 N 门？」，2.5 秒内再点才执行，点别处/超时自动解除）——期间发现前台根本没有后台那套 ask() 组件，「移除课表」一直走的是原生 confirm，文档描述有误已更正。本地实测：添加 4 门课程→清空→网格归零、提示「已清空全部课程（4 门）」、服务端 courses=0 且作息（12 节）/每日早报/提前量全保留、课表 exists 不变；校验全过

* **前台（课表从毛玻璃浮层改回真实页面 /schedule/，第七页）**：接上条——用户进一步反馈"界面能不能改成其他界面一样不要那个白色浮层了"。照办：顶栏「课表」从 button 改回**真链接**（指向新建的第七个真实页面 `/schedule/`，七页外壳同步，坑 23 扩为七处），`#schedView` 浮层与全部浮层期配套（流星抬层/顶缝磨砂带对课表的部分保留给个人主页）退役；课表卡与课程编辑弹窗 markup 移入课表页 `<main>`（随 pjax 装卸）。**common.js 手术**：约 700 行课表代码（元素查询/绑定/渲染/保存）整体封装进 `initSchedPage()` 注册为 PAGE_MODULES.schedule（pjax 每次进出重查重绑）；document 级监听（编辑器 Esc 捕获处理器、周视图拖选 mouseup——后者原本每次渲染就叠一个）改为具名 + `schedPageCleanup` 离页摘除；新增 `onGatePassedPageHook` 机制（passGate 末尾触发）：未登录进课表页弹登录卡、页面本体留白，登录/过门后自动拉取课表，不必刷新。路由表/标题表/全站搜索快跳加课表项；check-code.mjs 页面清单扩为七个。**本地测试踩坑记录**：验证游客路径时先后被 两层会话骗过——`yhuo_user` cookie 未清（UI 登出点击没真正落到按钮）导致 /api/user/me 静默恢复登录态，后又发现浏览器还带着早前后台登录的 `yhuo_session` 管理员 cookie（me 接口识别管理员也回登录态，且 /api/schedule 本就接受管理员课表）——两个 cookie 都登出才是真游客。wrangler 全场景实测：游客直达/导航进课表页弹登录卡、登录后钩子自动加载、完整视图/启用视图正确、编辑弹窗 Esc 分层、pjax 往返+返回键+反复装卸无监听叠加、导航高亮随页切换；校验全过

* **前台（修：自定义背景下课表浮层顶部与下方判若两界）**：用户反馈"设置自定义背景的情况下，课表界面的最上方和下面的显示差异很大"。本地注入高对比背景复现实锤：浮层从 52px 起铺毛玻璃，顶部 0~52px 那条（导航后面）露出的是**原图原样**（饱和橙红、清晰的图形），52px 以下全被磨砂洗成淡色——一条贯穿全宽的生硬分界线。修复：`body:has(.profile-view.show) .site-header::before` 给头部透明壳补一条**与浮层同参数的磨砂带**（高 52px、65% 底色+blur14+saturate1.2），与浮层连成整面；头部 z50 < 浮层 150，带子只在顶条露出、正好补齐缺口；胶囊/阅读进度条在头部内绘制于带子之上不受影响，壳本身 pointer-events:none 不挡点击；浮层关闭随 `:has(.profile-view.show)` 失效自动消失。与上一条"流星抬层"同一触发条件，两者共组"浮层打开时的整套环境融合"。本地注入背景实测：接缝消失、顶条与下方连续磨砂、关闭后带子消失顶条恢复原图。（注：该浮层套修复现仅个人主页在用；课表已改真实页面，不存在此问题）

* **前台（修：课表浮层盖住流星，观感成"独立实心背景"）**：用户反馈课表浮层打开后看不到流星。两处修复：①`.profile-view` 外壳（个人主页/课表共用）毛玻璃从 88% 不透明+blur20 降到 **65%+blur14+saturate(1.2)**——原先太高把身后内容全部闷掉；②关键一手：流星层在 z 负层（内容后面），隔着玻璃只剩模糊影子，所以加 `body:has(.profile-view.show) .fx-meteors { z-index: 155 }`——**浮层打开时把流星抬到玻璃之上**（150<155<外观抽屉/头像下拉 160，头部胶囊 z50 与浮层不重叠），关闭自动回落 z:-1，日常"流星在内容后面"的设计不变，个人主页同外壳自动获得同款效果。本地实测：浮层打开时流星层 z=155、流星清晰划过课表界面、卡片可读性完好；关闭后 z=-1 回落；个人主页打开同样生效

* **前台（课表界面搬到顶栏，直达）**：顶栏导航新增「课表」按钮（六页外壳同步，坑 23）——点击直接打开课表界面浮层 `#schedView`，不用再绕 头像 → 我的主页 → 课表卡。实现：原个人主页里的课表卡（`#schedCard`，含周视图/WakeUp 导入导出/提醒设置/作息时间）**整体抽出**为独立全屏浮层（复用 `.profile-view` 外壳样式与开合动效，个人主页里不再有课表卡）；`openSchedView()` 未登录先弹登录卡（与收藏 ♥ 同口径），与个人主页/阅读层互斥，pjax 换页经 `closeAllTransientOverlays` 自动收起，Esc 分层（课程编辑弹窗开着时其捕获阶段处理器 stopImmediatePropagation，先只关编辑弹窗再关浮层）；顶栏「课表」是唯一的 button 型导航项（`button.nav-link` 在 site.css 加复位补丁，外观与链接项完全一致）。wrangler 本地全场景实测：游客点课表弹登录卡、登录后直达浮层并正确显示启用入口/完整视图、启用课表、课程编辑弹窗 Esc 分层、pjax 换页自动收起、个人主页无课表卡残留；校验全过

* **后台（移除访问 IP 记录 + UI 动效升级，参考 yyyyyolo7a79 博客站）**：①**「最近访问」IP 明细功能整体移除**（用户要求）——`/api/visit` 不再记录 IP/UA/访问明细（访问总量与按天计数保留，后台趋势图不受影响），`/api/admin/visit-logs`、`/api/admin/geoip` 接口连同文件删除，概览页「最近访问」卡片/样式/JS 摘除（fmtLogTime 保留给邮件发送明细、geo-toggle 滑动开关样式保留给外观页功能开关复用），migrate.js 不再建 visit_logs 表——线上残留旧表如需清数据可在 D1 控制台执行 `DROP TABLE IF EXISTS visit_logs;`。②**后台动效对齐参考站缓动体系**——动效令牌入 `:root`（`--ease-soft`/`--ease-outc`/`--ease-spring`/`--t-fast|med|reveal`）；页面切换改「模糊揭示」入场（上浮+blur 收焦，面板内卡片按 switchPage 写入的 `--stagger-i` 级联 55ms；fill 只用默认/backwards，防坑 22 的 fixed 包含块问题）；侧栏新增**滑动胶囊指示器**（参考站导航胶囊指示器竖排移植，moveSideIndicator 量 active 按钮对齐，`:has(#sideInd)` 兜底防选中项无底色）；主题切换加**圆形揭示**（View Transitions + element.animate 的 clip-path circle，半径按归一化对角线换算百分比，Firefox/减弱动态/无 VT 回退即时切换，themeVTBusy 锁防连点）；概览统计数字滚动（countUp，仅首次从 0 填充时播）；卡片悬浮轻抬+边框加深（hover:hover 才启用）、按钮 ：active 弹簧缩放、弹窗弹簧入场+blur、列表/吐司换弹簧曲线、细滚动条随主题。wrangler 本地全场景实测：IP 卡消失、指示器在展开/收起/收起态切页/窄屏抽屉全对齐、圆形揭示真实执行（埋点 startViewTransition 验证）、预览弹窗开关正常；校验全过

* **前台（修：进入其他界面后点「首页」回不去）**：用户实报"进入其他界面后点击首页好像回不去首页"，线上复现实锤。根因有两层：①pjax 只换 `<main>` 不换外壳，**导航的"形状"永远停留在最初加载的那个页面**——从首页出发 pjax 到其他页后，「首页」仍是首页外壳的 `#home` 锚点形态（直达子页时它是真链接 `href="/"`，反而正常，所以只有"从首页走进其他界面"才复现，隐蔽性强）；②锚点平滑滚动处理器**先无条件 `preventDefault()` 再找 `#home` 元素**——其他页面内容里没有 `#home`，点击被吞成毫无反应，pjax 拦截器见 `e.defaultPrevented` 也跳过（logo 原先同为 `#home`，在子页面一样点不动）。修复：①六页标记统一（坑 23 六处同步）——「首页」一律 `<a href="/" class="nav-link" data-target="home">`（仅首页那份带 active/aria-current），logo 一律 `href="/"`；②common.js 的 sectionLinks 处理器改为**先找目标、找不到不吞事件**（放行给 pjax）。场景矩阵实测全过：首页→pjax 留言→点首页回首页（高亮正确、时钟模块重绑后正常走动）、直达子页点首页回首页、logo 从文档页回家、首页内点首页平滑滚顶且 URL 不变、返回键正常、直达子页静态高亮不受影响。教训进交接文档坑 26：跨页共用的外壳里，凡"假设自己在某个页面"的锚点形态链接都是 pjax 定时炸弹——导航一律写真链接，行为差异交给 JS 按当前页面判定；pjax 验证必须覆盖"从首页出发"与"直达子页"两种外壳形态

* **前台（修：900~1199px 窗口宽度下时钟秒数被视频遮挡）**：用户实报"一定窗口比例下视频会盖住时间的秒数"。根因是响应式断点夹缝——900~1199px 段 `.page-main` 有专属规则收窄到 860px，但该段里首页 hero 行的视频盒仍固定 `flex: 0 0 320px` 占右侧、时钟字号仍是 `clamp(3rem, 9vw, 6rem)`（该段最大 96px），时钟容器 `.clock-hud` 又是 `overflow:hidden`，整段必溢出且溢出方向正对视频盒：线上逐宽度实测 901~1199px 全段复现（901px 起秒位开始缺角、1040px 起秒位整位消失；≤900px 视频换行到时钟下方、≥1200px 主容器加宽，两段边界外都正常）。修复：该段媒体查询内视频盒收窄 320→260px、`.clock-hud` 左右 padding 34→24px、时钟字号降一档 `clamp(3rem, 7.5vw, 68px)`、毫秒降为 `clamp(1rem, 2vw, 1.25rem)` + `min-width:3em`；实测该段全宽溢出转负（−31~−48px，秒位完整可见），≥1200px 恢复原字号不受影响。教训进交接文档坑 25：给某段窗口宽度单独收窄容器时，段内所有"固定宽度 + vw 大字号"的并排元素必须一起复核，验证要逐宽度扫描量 `scrollWidth − clientWidth`，不能只看首尾两端

* **前台（线上热修：首页时钟/视频/寄语/天气全部失效）**：多页面改造手术时把 `updateClock` 函数定义连同旧启动代码一起删掉，但新的 `startHomeClock` 仍在调用——ReferenceError 被 `runPageHook` 的 try/catch 静默吞掉，首页四大模块全部静默失效（线上实报"时钟不显示、视频不播放"；毫秒停在 .000、问候语停在标记初始值）。补回原函数体后线上复验：时钟秒位真实走动、视频拿到播放源、问候语按时段更新、天气胶囊正常、零报错。教训进交接文档坑 24：吞错模块改动后逐函数核对定义存在；验证页面行为用真实状态采样（秒位对比），别用"元素存在"当判据。本轮推送直连被重置，走系统代理端口推送（推完 unset）

* **前台（架构改造：拆多页面站点 + pjax 跨页不断播音乐）**：参考多页博客站形态，把单文件 index.html（13832 行全内联）拆成**六个真实 HTML 页面**——`/`（首页）、`/tools/`（工具）、`/docs/`（文档）、`/ai/`（AI 助手）、`/misc/`（杂项画廊）、`/board/`（留言板），各栏目内容原为全屏毛玻璃层（fixed + .show 显隐），现改为常规文档流页面（去关闭按钮/去全屏壳，内容排在悬浮胶囊导航下方随页滚动）。**共享外壳**：样式提取 `assets/site.css`、全站脚本提取 `assets/common.js`（流星特效并入）、悬浮播放器提取 `assets/blog-player.js`；头部胶囊导航改**真链接**（当前页静态高亮，保留 #toolsBtn 等 id 使功能开关 ff-* 隐藏规则继续生效），登录卡/个人主页/全站搜索/外观抽屉/docViewer/两个播放器等浮层**六个页面共用**（改外壳要六处同步，check-code.mjs 已扩展为校验全部六页）。**pjax 无缝换页**：站内导航被拦截 → fetch 目标页 → DOMParser 只替换 `<main>`（头部/播放器/浮层/页脚在外壳里不动）→ **音乐跨页不断播**（参考站同款机制）；后退/前进走 popstate 同套替换并恢复滚动位置；fetch 失败/禁 JS 整页加载兜底；外链//admin//api//media/新窗口不拦截；`/tools` 无斜杠由 Cloudflare Pages 与本地服务器自动 308 到 `/tools/`；旧 `#/tools` hash 链接启动时自动归一。**页面模块化**：原主 IIFE 里按页初始化的模块改为 init/teardown 注册制（首页时钟/寄语/视频/天气/歌词条重绑、工具七件套、画廊、AI、留言板按页装卸，pjax 换页旧页 teardown 新页 init，AI 离页断流 + document 监听防叠加）；全屏层管理器（FS_TOP/fsOpen/fsClose/垫底覆盖）与路径路由器（FS_ROUTE/popstate 深链接）整体移除；功能开关改**按页守卫**（后台关掉某栏目后访问/停留该页整页回首页）；pjax 换页按真实路径补报 /api/visit。**顺修三个移除相册时引入的现存 bug**：画廊加载调用（startGalleryIfAllowed/fetch/imgDone）被整体误删导致画廊完全不出图（恢复加载链，实测 8 张图入牌堆）；三处 Esc 处理器仍解引用已不存在的 lightbox（个人主页/docViewer 的 Esc 按下即静默 TypeError）；非杂项页外观开关触发 resetCardMouse 踩 undefined（画廊状态变量提升到 IIFE 作用域）。**改造中修的新坑**：①`data-page` 标在 `<html>` 上，页面化 CSS 选择器必须写 `html[data-page=…]` 而非 body；②页面容器入场动画不能带 transform（fadeInUp 配 fill:both 持续占位会把 position:fixed 的 AI 历史抽屉包含块改成视图自身，抽屉被顶出屏幕左缘），改只做透明度的 pageFade；③`.ai-chat` 入场态原由 .ai-view.show 门控，独立页直接放行；④**子页面相对路径坑**：`images/…`/`music/…`/`video/…` 等相对路径在 `/misc/` 等深度会解析成子路径 404，全部改根相对（/images/…）。wrangler 全链路实测：六页 200/308、跨页导航音乐持续播放（audio 206 流式不断）、返回键首页重建、刷新直达、#/tools 归一、搜索跨页跳留言板与 /tools/#toolCalc 定位、文档原地阅读、留言板身份/等级徽标/管理员删除、AI 页布局、深浅主题、头像→我的主页浮层；校验脚本全过

## 2026-09-05

* **前台（修：界面里点顶栏「首页」无反应）**：路径路由上线时漏掉的真 bug——顶栏「首页」锚点的平滑滚动处理器一律 `preventDefault`，URL hash 永不变动，路由器的"锚点回首页"分支（popstate）从不触发；于是全屏界面里点「首页」只是去滚动被界面盖住的底层页面，肉眼毫无反应（点其他界面正常，观感即"切界面和回主页不一样"）。修复：全屏界面开着或路径带路由时放行默认锚点行为（URL 变 /docs#home → popstate → 关所有层 + 路径清回 /），仅首页正常浏览时才接管为平滑滚动（preventDefault 阻止 hash 污染）。实测：/docs 里真实点击「首页」→ 层关闭/URL 回 / /标题与高亮恢复；首页正常浏览点「首页」仍平滑滚回顶部且 URL 不带 #home

* **前台（移除相册界面，代码完整备份）**：顶栏"相册"入口、相册界面（牌堆封面/照片墙/灯箱三层结构）及全部 CSS/JS 从 index.html 摘除，个人主页收藏卡的照片区一并移除（音乐收藏保留）——灯箱与收藏照片依赖相册，属于同一功能闭环。同步清理：FS_TOP/FS_ROUTE/FS_TITLES/FULLSCREEN_CLOSE_IDS 的 albumView 条目、功能开关的 album 键（后台 FLAG_DEFS、服务端 FLAG_KEYS、/api/settings flags）、全站搜索的相册快跳与图片/相册组、画廊照片点击进相册的跳转（画廊改纯展示）、图片加载门控改为只看杂项开关。**代码完整备份在 `相册功能备份/`**（CSS/DOM/JS 分文件 + 《恢复说明.md》列出 11 处需同步还原的零散修改点），本地目录不入库。**保留未动**：后台「图片」页相册分组侧栏、media.album 数据、user_favorites 照片收藏数据、/api/admin/albums 接口。验证：校验全过、无 albumView 等功能残留引用；导航（首页/工具/文档/AI/杂项/留言）、杂项画廊、全站搜索、收藏音乐均正常

* **前台+后台（双播放器：悬浮播放器可选用）**：把参考博客站的音乐播放器（悬浮球 + 点击 morph 展开面板）完整接入本站，**原迷你播放条保留**，后台「外观」页新增「底部音乐播放器样式」二选一（缺省迷你播放条，行为不变）；**播放列表与迷你播放条同一份站内曲库**（后台 KV 曲库 + music/ 静态目录合并去重，经主脚本暴露的 `window.__siteMusicTracks` 快照读取，不接网易云等外部 API；歌名按「歌名 - 歌手」自动拆分展示；本地文件夹 blob 曲目同样可播）。实现：播放器 CSS/DOM/JS 从 `博客动画源码/`（08/09 + fx CSS 音乐段 ~33KB）内联进 index.html，CSS 的原站 token（--brand/--surface/--nav-pill-bg 等）整体映射到本站语义变量并限定在播放器作用域（主按钮自动变陶土色）；JS 去掉 00 设置核心与 Astro 路由依赖，改为 `window.__initBlogPlayer()` 由设置回调按需拉起（DOM 常驻但 display:none，不切到它就不请求网易云）。切换链路：site_settings `player_config`（{mode,neteaseId,apiBase}）→ /api/settings 下发 playerMode/playerPlaylistId/playerApiBase → applyPlayerMode 挂 `using-blog-player` 类反向显隐（`html.using-blog-player #miniPlayer{display:none}`）+ 初始化；localStorage `yhuoPlayerMode` 供 head 内联脚本首屏预切防闪现，接口失败 5 秒兜底拉起防两个播放器都不出现。改造中修了两个真 bug：loadPlaylist 改造时漏建 AbortController（超时逻辑空指针直接进失败分支）、曲目字段映射错（迷你条的曲目字段是 src 不是 url，全被过滤成空歌单）。wrangler 全链路实测：API 往返（默认 mini→PUT blog→settings 下发→前台球显示/迷你条隐藏→面板列出站内曲库并正确拆分歌名歌手→播放站内歌曲 currentTime 走动→PUT mini→刷新恢复迷你条）、后台 UI（选中态切换）；校验全过。**补丁：切换后立刻刷新不生效的观感 bug**——/api/settings 带 `Cache-Control: max-age=60`，保存后 1 分钟内的刷新会拿到浏览器缓存的旧配置（播放器款式、视频模式等全部受影响，实测复现）；前台 4 处 /api/settings 请求统一加时间戳参数穿透，保存后下次进页面立即生效（接口缓存头保留，其他调用方不受影响）

* **前台（接入参考博客站流星特效）**：首页新增全屏流星层（源码取自用户提供的 `博客动画源码/03-流星-meteors.js` + fx CSS，本地参考目录不入库）——桌面 30 颗、触屏窄屏自动降 10 颗、`prefers-reduced-motion` 不渲染（JS 计 0 + CSS media 双保险），每颗随机位置/时长/负 delay（首帧即不同相位，不会集体从起点等起）+ 渐隐尾巴；浅色主题也显示（原站仅暗色，按其 demo 的双主题可见方案），主题切换 View Transitions 快照期间隐藏防半截流星入快照。**配套层级改造**：底色+顶部光晕从 body 挪到 html（画布层）、body 常透明——body 的不透明盒背景会盖住 z-index:-1 的流星层（上次光晕坑的同款机制）；`.bg-layer`（自定义背景）加 `display:none` 门控、`body.has-custom-bg` 才显示——body 透明后默认态 25% 压暗层（bgDim）会漏出来把整页压灰，此前靠 body 不透明底色无意间盖住。三场景实测：浅色（暖白底+光晕+流星）、暗色（流星最出彩）、自定义背景（图+压暗+流星共存）；校验脚本全过

* **前台（默认白色主题对齐参考博客站配色）**：默认浅色主题从纯白 + iOS 蓝改为参考站（yyyyolo7a79 的博客）同款**暖白纸感配色**——页面底色 `#f8f7f4`（暖白）、卡片/弹层纯白、正文 `#1b1c1e`（炭黑）、次级面 `#f0ede6`、边框 `#e6e3da`、次要文字 `#5f6166`；**默认主题色（强调色）从蓝色换成参考站品牌陶土色 `#b0532b`**（brand-50~900 全套色阶重做，链接/主按钮/选中态/播放器圆盘等全站强调色随之变为陶土色）。外观抽屉主题色五选一的首项同步改为「陶土」，后台「外观」页默认主题色列表同步（服务端 accent 白名单 blue→terracotta）；旧存档兼容：localStorage 或后台存过 `blue` 的自动归一到陶土色（applyAccent 统一归一，无残留蓝色）。暗色主题不受影响（浅色语义变量只在 :root 覆盖，.dark 全量重定义）。**补：顶部暖橙光晕**——对比参考站截图发现光看底色数值一致仍"偏冷"，参考站页面顶部有一层暖橙 radial 光晕（body::before fixed 540px 高，亮色 #cc7442/16% 起、暗色 #e7a37c/12% 起往下渐隐）才是其"暖白纸感"的另一来源；本站不能照抄 body::before z-index:-1（html 自带背景，body 的不透明底色属于普通盒背景绘制在负 z 伪元素之上会把光晕盖没——首版即踩此坑，像素采样验证光晕几乎不可见），改为**光晕做成 body 背景的第一层**（radial-gradient + `background-attachment: fixed` + size 100% 540px），底色第二层，暗色 .dark body 同构覆盖，`body.has-custom-bg` 的 background:transparent 整体覆盖天然去光晕。修后与参考站同点位像素采样逐位一致（±2 以内）。本地浏览器实测：校验脚本全过

* **前台（路径路由：每个界面一个真实地址）**：参考用户的多页博客站形态，把原 hash 路由（`#/tools`）升级为**真实路径路由**——六个顶栏界面各有一个干净地址（`/tools`、`/docs`、`/ai`、`/album`、`/misc`、`/board`），地址栏直接体现所在界面，与多页站点观感一致；**页面标题联动**（如 `/tools` 显示"工具合集 - YHuo"，关闭/返回恢复）。行为全部保留：刷新/分享直达、浏览器前进/后退、✕/Esc 静默清路由（replaceState 不产生历史）、`#home` 等锚点视为回首页（`/tools` 下点首页变成 `/tools#home`，路由器识别为锚点回首页：关层 + 路径清回 `/`，修了这个边界）；旧链接 `#/tools` 自动归一化成 `/tools`（boot 与路由器双入口兼容）；全站搜索等旁路入口统一走 `fsNavigate`。实现：依赖 Cloudflare Pages 的 SPA 回退（坑 2）——未知路径返回首页 200，脚本按 `location.pathname` 拉起界面；导航点击由 fsOpen `history.pushState` 写地址（不触发 popstate 不重复处理），路由器挂 `popstate` 统一处理后退/前进/锚点/手改地址。**注意**：本地 `python http.server` 没有 SPA 回退，直接刷新 `/tools` 会 404（导航点击不受影响），测直达/刷新用 wrangler 或线上。wrangler 实测：六档行为全过（/tools↔/docs 前进后退互斥切换、/docs 刷新直达、/album /board 直达、#/board 归一化、Esc 清回 /+标题恢复、/tools#home 锚点回首页、搜索跳转 /album）；校验脚本全过

* **前台（主题切换圆形揭示动效）**：参考用户提供的博客站，深色/浅色切换加 **View Transitions API 圆形揭示**——点击切换按钮，新主题从按钮位置以圆形扫满全屏（0.52s），旧主题定格垫底；切换按钮本身独立成像，配出场旋转缩小/入场反转进入的小翻转。实现：切换时算按钮中心与覆盖全屏所需半径，**全部换算成百分比**注入 `@keyframes theme-reveal`（坑：Chrome 快照按设备像素密度光栅化，px 裁剪坐标在 2x 屏只画一半；circle() 百分比半径按归一化对角线 hypot(W,H)/√2 解析）+ `html.theme-vt` 类接 `::view-transition-old/new(root)` 静态规则（旧帧 animation:none 垫底、新帧跑揭示、去默认混合、快照期间冻结元素自身过渡）；`themeSwitching` 锁防连点。**降级链**：Firefox 等不支持 VT、系统 prefers-reduced-motion、后台标签被浏览器跳过过渡——三种情况都直接落回即时切换（主题照常生效不坏）。本地实测：注入关键帧圆心=按钮真实坐标、`::view-transition-new(root)` 动画运行中 clip-path 圆形半径随时长推进（180ms 时 33%，与 520ms 线性吻合）、按钮翻转动画并行、结束后 theme-vt 类清理与 localStorage 持久化正确

* **前台（顶栏改居中悬浮胶囊导航）**：参考用户给的博客站点（yyyyyolo7a79-blog.pages.dev）顶栏形态重做——原通栏毛玻璃横条改为**居中悬浮胶囊**：logo + 七个导航项 + 搜索/登录/深色三钮全部装进一个 999px 圆角胶囊（半透明白底 + `saturate(1.8) blur(22px)` 毛玻璃 + 内侧 1px 高光 + 柔和投影，深色主题各一档），胶囊悬浮在页面上方、**胶囊外区域点击穿透**（头部 pointer-events:none）；**当前项高亮改反色 chip**（前景色底 + 背景色文字，参考站同款选中态），滚动后投影加深（沿用 .scrolled 钩子）；头部从 sticky 改 fixed（不再占文档流，hero 顶部留白相应加到 72/80px 容胶囊）。**顺带修了窄屏顶栏溢出的老问题**：390px 下导航原被挤成竖排文字且「留言」截断——现 ≤767px 胶囊占满行宽、导航区横向滑动（隐藏滚动条），≤480px 隐藏 logo 省空间；登录按钮登录态由描边变色改淡色底。全屏层（z-151，top 52px 起）与胶囊衔接自然：胶囊悬浮在层上方缝隙。实测 390/640/768/900/1024/1280 六档宽度：胶囊与右侧按钮完整可见、页面零横向溢出、首屏内容与胶囊间距 13~25px；暗色主题、Ctrl+K、头像下拉、全屏层开关全冒烟通过

* **前台（播放器审计补漏）**：全面复查本次上线功能时补的两处——①个人主页「收藏音乐」列表也剥格式后缀显示（musicDisplayName 只走展示层，收藏匹配仍用原名）；②迷你播放器封面图加加载失败容错：封面 KV 被手删/备份恢复后键悬空时回落音符图标，不露破图（src 每次切歌重新赋值，同地址走缓存，保证失败后再次选中仍能触发 onerror）。浏览器实测封面旋转链路：后台传封面的曲目播放时圆盘显示封面并旋转（transform 持续变化）、暂停保持角度，中心白点与律动条正常

* **前台（AI 历史对话抽屉重做）**：针对「不美观 + 使用有问题」整体翻新——**美观**：列表条目改两行式（标题 + 「N 条 · 相对时间」，aiConvTime 此前是死代码现已用上），当前对话主题色淡底高亮，空状态改图标+主副文案居中，「新对话」改实心主色 CTA，抽屉加右侧圆角，顶栏「新对话」图标从 ↻（像刷新）换成笔（新建语义）；**使用**：①删除确认弃用原生 window.confirm（前台根本没有 ask 组件，一直走的原生弹窗），改留言板同款**两段式确认**（首点删除钮变红武装，2.5 秒内再点才真删，点别处/关抽屉解除）；②**触屏可删**：删除钮原来纯 hover 浮现，触屏没有 hover 永远显示不出来，现 `@media (hover: none)` 常显（后台同款约定）；③加**半透明遮罩**（点遮罩关抽屉，原来只有点聊天区能关、点头栏无反应）；④**Esc 分层**：抽屉开着先只关抽屉，再按才关整个 AI 界面（原来一键盘 Esc 连界面一起关）；⑤唤出按钮加 aria-expanded 与高亮态；⑥头栏与抽屉两个「新对话」行为统一（都关抽屉）。本地 wrangler + 浏览器全实测：列表两行条目/高亮/空状态、切换对话自动关抽屉、武装态红钮与超时解除、两段式删除后列表即时更新、遮罩点击关闭、Esc 两层顺序、aria-expanded 翻转

* **前台（播放器细节打磨）**：①歌名展示全面去掉音频格式后缀——迷你播放条标题、播放列表面板、全站搜索的音乐项统一显示「晴天 - 周杰伦」而非「晴天 - 周杰伦.mp3」（新增 musicDisplayName 展示名处理，只剥一层音频扩展名；tracks[].name 数据保持原名，收藏定位与搜索匹配不受影响）；②律动条暂停不再瞬间弹回原始状态——迷你播放条与歌词条两处律动条改为**动画常驻、播放状态只切 animation-play-state**：暂停冻结在当前姿态、恢复原地接续（原来移除 animation 会直接跳回基础高度，观感生硬）；延迟从负值改正值让未播放的待机态停在基础高度；灰色↔主题色加 300ms 过渡淡入淡出；顺带把两处律动条纳入 prefers-reduced-motion（系统减弱动态时静止在基础高度）。本地浏览器实测：播放标题/播放列表/搜索均无后缀、暂停 800ms 后 transform 逐位一致（真冻结）、恢复 running 接续、颜色过渡生效

* **前台+后台（音乐专辑封面）**：后台音乐页每行新增「封面」按钮——上传/替换专辑封面（jpg/png/gif/webp/avif ≤2MB，已设显示 ✓ 和移除 ✕），存 media.cover 列（KV covers/，换图删旧，删除歌曲连封面一并清理），新接口 `POST/DELETE /api/admin/media/:id/cover`、/api/admin/media 清单带 has\_cover；前台迷你播放器左侧圆盘升级为**专辑封面显示**：当前曲目带封面时黑胶式旋转（播放转、暂停保持角度、`prefers-reduced-motion` 不转、中心白点固定不随图转），无封面回落原音符图标；封面随 /api/playlist 下发（静态 music/ 曲库与本地文件夹歌曲无封面），曲目合并/缓存恢复时后台清单后到会自动补齐并即时刷新。**顺手修了一个真 bug**：autoLoadMusicFolder 把 /api/playlist 的 music 项映射成 {name,url} 时丢了 lrc 字段——后台曲库配的歌词从未真正到达播放器（一直只有静态 music/ 同名 .lrc 在生效），现一并携带并经 wrangler 全链路实测确认下发。本地实测：登录→传歌→传封面→清单 has\_cover/cover 地址→封面 200 image/png→替换后旧 KV 404 新图 200→配歌词 playlist 带 lrc→移除封面后回落、lrc 保留→删歌曲封面 KV 连带清理，校验脚本全过

* **前台（课表导出）**：个人主页课表卡工具栏在「导入 WakeUp」旁新增「导出课表」按钮——纯前端把当前课表转成 **WakeUp 兼容 JSON** 下载（文件名 `WakeUp课表导出-日期.json`），本站「导入 WakeUp」可直接导回（服务端解析时保留提醒设置/作息；termStart 随文件携带，WakeUp App 忽略未知字段不受影响），WakeUp App 也能识别导入；weeks 转布尔数组（下标 0 = 第 1 周），内部空 weeks（= 每周都上）导出为全 true 保语义无损；无课程时提示不生成文件。本地实测：导出 → 服务端真实 parseWakeUp 解析往返测试，课程名/地点/教师/星期/节次跨度/周次/每周语义全部无损；校验脚本全过

* **前台（账号昵称，展示名与登录名分离）**：登录账号不再直接当昵称用——个人主页身份卡用户名旁新增「改昵称」入口（1~20 字，留空保存即恢复显示用户名），改完**即时同步**顶栏字母徽章/下拉菜单/欢迎语（sessionStorage demoLoginName 改存展示名），登录账号名保持不变（登录仍用账号名）。留言板历史留言的署名取**实时昵称**（改昵称会同步旧留言的显示，署名按 user_id 实时解析）；login/register/me/profile 接口响应均带 nickname；新接口 `POST /api/user/nickname`（仅前台用户会话；users 表补 nickname 列，ensureSchema 自动补列）。本地实测：改昵称后身份卡/顶栏字母/存储名三处同步、重登后昵称保持、留言板署名显示昵称 + 等级徽标

* **前台（留言板）**：顶栏新增「留言」全屏界面（hash 路由 #/board，Ctrl+K 快跳清单同步收录）——前台用户登录后可发布留言（≤500 字，同一用户 60 秒一条防刷），每条留言显示**用户名 + 签到等级徽标（Lv.0~6，与签到共用 lib/levels.js 规则）**；管理员可发布（金色「站长」徽标）并删除任意留言（两段式确认：首点变「确认删除」再点才删）；游客打开可见留言，发布时弹登录卡。实现：新表 messages（is_admin=1 为站长留言），新接口 GET/POST/DELETE /api/messages（双会话鉴权与 AI 同口径；/api/user/me 补 alsoAdmin 字段——同一浏览器同时有用户登录与管理员会话时，留言板据此显示删除入口）；全屏层走统一管理器注册（FS_ROUTE #/board、Esc 逐层退、垫底覆盖机制全部自动生效）。本地实测：游客拦截、登录发布带 Lv.2 徽标、60 秒限速、站长发布、两段式删除后其余留言保留（修了删除后分页偏移 bug）、搜索快跳直达

* **前台（更新日志时间轴）**：文档区《更新日志》改为时间轴渲染——`## 日期` 自动分组为时间轴节点（主题色圆点 + 竖线），每条更新变独立卡片（标题取条目开头的 **粗体** 段，正文支持行内代码/加粗/链接）；超 220 字的长条目默认折叠出「展开全部/收起」按钮，阅读体验不再是一整屏密文字。其余文档仍走原 Markdown 渲染，写日志的格式完全不变（部署说明照常 `## 日期` + `* 条目` 即可）。本地实测：7 个日期分组 64 条条目正确分组、折叠展开切换、Esc 逐层退出

* **后台（管理员安全中心，「我的」页四件套）**：「我的」页在头像/邮箱之外新增**安全卡**——①**修改管理员密码**：补上此前完全缺失的改密入口（原唯一途径是邮箱验证码重置，邮件服务故障即无解），旧密码验证 + 新密码 6-100 位，旧密码试错复用登录限速（scope=pwd，5 次锁 10 分钟），成功后自动踢掉其他设备（当前登录保持）；②**登录设备管理**：列出全部有效管理员会话（IP/UA/登录时间，标记「本设备」，不回传 token），「退出其他设备」一键吊销（sessions 表补 ip/ua 列，登录时记录来源）；③**最近登录记录**：最近 10 条成功/失败登录（✓/✕ + 原因 + IP + 时间），新表 admin_login_logs 自动裁剪只留 100 条；④**管理员登录二次验证（2FA）**：开关存 site_settings `admin_2fa`，开启前提是已绑管理员邮箱且邮件服务已启用——开启后**后台登录页与前台主页管理员直登两个入口**密码通过后都向管理员邮箱发 6 位验证码（purpose=admin2fa），凭一次性票据换会话（票据复用 email_login_pending 表，user_id 取负数=管理员，与 schedule_sent 约定同源；验证码错一次票据即作废防爆破）。**⚠️ 已知风险**：2FA 开启后若邮件服务故障，管理员会被锁在门外（两个入口都止步于发信失败），届时删 site_settings 的 `admin_2fa` 键即可恢复密码登录——开启门槛已因此要求邮件服务必须在线。后台登录卡相应增加验证码输入行（needCode 时出现、自动聚焦、按钮变「验证并登录」）。本地实测：改密错误旧密码 401 / 正确后旧会话失效 / 新旧密码登录边界、双会话踢单、登录日志全类型记录、2FA 未绑邮箱 400 / 两入口 needCode 拦截（不下发会话）/ 错码票据作废 / 对码发会话、UI 安全卡渲染与改密刷新、登录卡验证码行出现逻辑（fetch 桩模拟 needCode）。

* **前台（全站搜索 Ctrl+K）**：新增命令面板式搜索——**Ctrl/Cmd+K** 或顶栏放大镜（`#searchToggle`）唤起，任何界面里可用：搜索**界面**（首页/工具/文档/AI/相册/杂项，走 hash 路由返回键可用）、**工具卡**（打开工具界面后滚动定位到对应卡并高亮脉冲一下，密码生成会自动展开折叠区）、**文档**（docs.json 清单，直达阅读层）、**音乐**（按歌名回曲库定位播放，与收藏同机制，曲库中已删除的置灰）、**图片**（派发 yhuo:open-photo 直开大图）与**相册名**、**视频**（回首页）。实现要点：独立浮层 z-index 350（高于灯箱低于登录卡），**不参与全屏层互斥**——任何界面里唤起、关闭回到原界面；数据源 /api/playlist + docs.json（60 秒缓存，接口失败回退 music|video|images 三个静态清单，坑 2 的伪 200 也走兜底）；键盘 ↑↓ 选择 / Enter 打开 / Esc 关闭，**捕获阶段接管按键**（面板开着时按键不再漏给其他全屏层，stopPropagation 隔离）；匹配词高亮 `<mark>`（DOM textNode+mark 构建防注入，命中位置 0 的 falsy 坑已修）；分组渲染保持组整体不交错（组内按命中位置排序、组间按各组最佳命中排序）；被功能开关关闭的界面/模块（含 AI 全局开关）**不出现在结果里**；`prefers-reduced-motion` 关过渡。本地实测：唤起/关闭/搜歌播放（迷你播放器载入晴天）/搜"更新日志"直达阅读层/搜图开灯箱/快跳清单/方向键导航/AI 未配置时自动隐藏/后台关 docs+album+video 后搜索结果同步只剩音乐组，恢复开关即回。修了一个真 bug：文档项若立即 openDoc 会被 hash 路由拉起 docsView 时的互斥收掉（docViewer 会被其他层关闭），改为等界面拉起后再开阅读层

## 2026-09-04

* **前台（每日签到 + 等级 0~6）**：个人主页新增签到卡（身份卡下方，仅前台注册账号可见，管理员隐藏）——每日点「签到」记一天（北京时间计天，同日重复请求幂等返回 already 不报错），卡片显示**等级徽标 + 等级名 + 距下一级进度条 + 累计/连续天数 + 近 7 日签到圆点**；等级按**累计签到天数**实时计算（不入库）：0/5/15/40/80/150/300 天对应 Lv.0 初来乍到 → Lv.1 渐入佳境 → Lv.2 常客 → Lv.3 老朋友 → Lv.4 中坚力量 → Lv.5 镇站之宝 → Lv.6 传奇（改阈值只需改服务端 LEVELS 数组，存量自动重算；满级徽标金色、进度恒 100%）；连续天数断一天清零（今天未签时按昨天起算显示历史连续，签上即接回）。实现：新表 checkins（(user_id, day) 主键防同日重复，ensureSchema 自动建）；新接口 GET/POST /api/user/checkin（仅前台用户会话，管理员 401 与收藏同口径）；前端纯渲染，进度条百分比由服务端 prev/next 阈值算出。本地实测：未登录 401、注册→首签（total/streak/近 7 日圆点即时更新）→重复签到幂等→回填 16 天历史后自动升 Lv.2 常客（连签 17 天、进度 8%、「再签 23 天升到 Lv.3」）、管理员打开个人主页卡片隐藏，校验脚本全过

* **后台（按钮与动效体检 + 无障碍合规）**：排查全后台不合规代码并优化按钮/动画——①**状态色合规**：删除类按钮此前是"中性灰样式、毫无危险感"（`button.danger` 悬停不变色），且两处硬编码危险色（删除确认弹窗的「确定」钮 `#d64545`、相册 ⋯ 菜单的危险项 `#e0342b`）违反"状态色走 --ok/--warn/--danger 变量（深浅主题各一档）"约定——现 `button.danger` 悬停转危险色（文字/边框/浅红底全走 `--danger` 的 color-mix），两处硬编码改 `var(--danger)`（深色主题自动换亮红档，确认钮文字取 `--bg` 保证两主题对比度）；②**动画切换增强**：询问/预览弹窗此前瞬间弹出无过渡——现背景淡入 + 卡片缩放上滑入场（靠 hidden 切换 display 自动重播 CSS 动画，零 JS 参与）；登录门四张卡（初始化/登录/找回密码/网络错误）互切与进入主界面同样加了入场动效；③**无障碍合规**：`prefers-reduced-motion` 原来只覆盖 3 处动画（列表/下拉/侧边栏/弹窗等全漏），改为全局压缩规则（全部动画/过渡时长瞬时化，全后台无 infinite 动画所以安全）；新增全局 `:focus-visible` 焦点环（Tab 键盘导航可见，鼠标点击不触发）；④**全量排查结论**：模板字符串内 8 处正则反斜杠全部规范双写（坑 18 无回归）、无原生 confirm/prompt/alert（自定义 ask 全覆盖）、行内操作钮无文本字符（仅 toast/日志的状态 ✓✕ 标记属正当使用）、innerHTML 注入点 textContent/escapeHtml 到位。本地 wrangler 实测：13 个页面切换动画全覆盖零报错、删除确认/图片预览弹窗动画与深浅主题危险钮配色正确、danger 悬停变色与键盘焦点环生效

* **前台（工具合集六卡重做）**：工具界面整体换血——砍掉"手机上有更好替代品"的旧倒计时和颜色转换，换成六张更实用的卡：**🎯 重要日子**（考试/纪念日倒计时，多条记录按日期排序，显示"今天/明天/还有 N 天/已过 N 天"，存 localStorage）；**🍅 番茄钟**（原倒计时升级：专注 25 / 短休 5 / 长休 15 分段切换，响铃沿用原倒计时的 Web Audio 三声铃，专注完成自动计入"今日完成 N 个"并切到短休，跨天自动归零，存 localStorage）；**🔄 换算器**（单位 + 进制合一：长度/重量/温度/数据大小四类单位互转，温度走公式、其余按系数；进制二/八/十/十六互转用 BigInt 逐位解析杜绝超精度失真，四进制同行显示、点击行复制，非法输入显示 —）；**📝 文本工具**（字数统计实时四项：字符/不含空格/词数（中文按字、英文数字串按词）/行数；按行整理：去重/排序/去空行/去首尾空格/大小写；时间戳转日期（10 位以内按秒、更长按毫秒）与当前时间戳；JSON 格式化/压缩带报错提示）；**🎲 随机决策**（每行一个选项滚灯式抽取约 1 秒落定，选项自动保存）；**🧮 计算器**保留并新增历史记录（最近 20 条持久化，点击一条把结果填回屏幕，可一键清空；连续相同算式不重复入历史）。密码生成器为低频工具收进底部「更多工具 ▾」折叠区（功能不变）。全部纯本地无外部依赖、随机决策/重要日子/番茄钟计数/计算器历史分别存 localStorage（yhuoDice / yhuoDays / yhuoPomo / yhuoCalcHist），网格仍为 2 列自适应（窄屏单列）。本地实测：六卡添加/换算/进制/统计/整理/时间戳/JSON/抽签/计算/历史/折叠区全链路通过，刷新后持久化正常，hash 路由直达正常

* **前台（切换界面不再闪现主页）**：五个全屏界面本就是半透明毛玻璃（背景 88% 不透明 + blur），此前切换时旧层 250ms 淡出、新层 250ms 淡入，中途两层同时半透明、主页从缝隙里闪出来。现改为"垫底覆盖"：切换时旧层不淡出，原样压在新层下面（新层 z-index 提到 151 垫在最上、旧层加 fs-covered 禁点击），等新层过渡完（320ms）再在遮盖下走正常关闭流程——主页全程被挡住；快速切回被覆盖层会撤销覆盖原样留住（FS_COVER_TIMER 定时器管理）；fsClose 的滚动锁解锁改为"还有别的层开着就保持锁定"（排除自身 .show 未摘的时序），修复覆盖层延迟关闭会提前解锁主页滚动的问题。浏览器逐帧采样实测（189 帧）：切换全程 0 闪现帧，✕/Esc 关闭后滚动锁正确解除

* **前台（hash 路由）**：顶栏五个全屏界面与地址栏双向同步——点工具/文档/AI/相册/杂项，地址变为 #/tools、#/docs、#/ai、#/album、#/misc；**浏览器返回/前进键可用**（相册返回回工具、再返回回首页，修复此前"进了界面按返回直接退出网站"的缺陷）；**刷新/分享直达**：以 #/xxx 打开页面直接拉起对应界面；✕/Esc 手动关闭时路由静默清除（replaceState，不产生历史记录，返回键不会"重开"已手关的界面）；顶栏"首页"/logo/回到顶部等 #home 锚点视为回首页路由，自动关闭打开的界面。实现：FS_ROUTE 路由表挂在统一全屏管理器上——fsOpen 先写路由再互斥关闭其他层（防 fsClose 误清新路由）、fsClose 校验后静默清路由、hashchange 路由器与深链接都经注册表新增的 open 回调拉起界面（界面的实际显示在各自 open 函数里，直接调 fsOpen 不会显示，注册表原本只存 close 不存 open）；个人主页与文档阅读层不参与路由；与功能开关联动：指向已关闭界面的路由静默清掉（缓存已知关闭直接回首页，首访无缓存先拉起、配置到达后就地关闭并清路由），正开着的界面被后台新配置关闭时同样处理

* **前台（功能开关）**：后台「外观」页新增「功能开关」卡片——顶栏四个界面（工具/文档/相册/杂项）与首页三个模块（天气胶囊/歌词横条/首页视频）可逐个关闭，保存后前台**直接隐藏**（顶栏项消失导航自动补位、全屏层彻底打不开、首页模块不渲染，访客感知不到功能存在过）；AI 不在此列、跟随「AI」页的全局启用开关（且全局开关关闭时前台顶栏 AI 入口现在也直接消失，而不是打开后才看到"接入中"）。实现：site\_settings 新增 feature\_flags 键（白名单 tools/docs/album/misc/weather/lyric/video，缺省全开，全部为开时自动清键），/api/settings 下发 flags 字段（接口失败一律全开、不裁功能），前台 fsOpen 管理器与各界面 open 函数入口双重守卫（画廊点照片跳相册等旁路入口一并拦住），/api/admin/appearance PUT 支持 {flags}；开关改完对访客下次进页面生效（settings 60 秒缓存）。**首屏无闪现**：flags 每次成功拉取后存 localStorage（yhuoFlags / yhuoAiOff），head 末尾内联脚本在 body 渲染前读缓存给 html 打 ff-*-off 类（CSS display:none!important 隐藏导航项与视频框），applyFeatureFlags/fetchAiConfig 拿到最新配置后增删同样的类校正并刷新缓存——访客下一次进页面，被关功能从第一帧就不出现；**首次到访（无缓存）改为先藏后放**：head 内联脚本先打 ff-boot-hide / ff-ai-boot-hide 把顶栏可选项与视频框整体藏住，settings/AI 配置到达后放行真实状态，接口失败或 3 秒超时兜底强制放行（缺省全开不裁功能）——被关功能任何情况下都不会闪现；**配套省流量：杂项和相册都关闭时，前台启动不再下载任何图片**（画廊与相册照片墙共用同一批图，只关其一时仍属正当展示照常加载；判断用 head 内联脚本同步存的 window.\_\_FF\_CACHE 加实时 flags 双查，配置到达后经 FF\_APPLY\_HOOKS 钩子校正——管理员重新开启时自动补加载；首次到访无缓存时无从得知开关仍会加载，与首屏"先藏后放"同一取舍）；浏览器实测验证：模拟首访（清缓存 + settings 人为延迟 5 秒）——首帧可选功能全部隐藏、3 秒超时放行、5 秒配置到达后按真实 flags 校正，回访（有缓存）首帧即最终状态；杂项相册双关时画廊 0 张图 0 个图片请求（仅站点背景图正常加载），重新开启后配置到达自动补加载 8 张

* **修复管理员绑定邮箱 / 忘记密码重置（2026-08-31 遗留 Bug 根治）**：后台「我的」页绑定管理员邮箱、登录页「忘记密码」重置后台密码，验证码校验从来通不过——根因：后台整页 HTML+CSS+JS 包在 `const PAGE = \`...\`` 模板字符串里，内联正则 `/^\d{6}$/` 的 `\d` 被模板转义吃成 `d`，浏览器实际执行 `/^d{6}$/`（匹配 6 个字母 d），任何数字验证码都被前端拦截（报"请填写 6 位验证码"/"请填写邮箱和 6 位验证码"），请求根本没发到服务端；服务端/D1/邮件发送全程正常（验证码收得到、curl 直调接口一次通过），所以此前排查走了弯路。现把模板里全部 8 处被吞的反斜杠双写修复（2 处 `\d{6}` 验证码校验 + 6 处 `\.` 歌词后缀/去扩展名正则），`const PAGE` 上方留防回归注释——以后后台页面内联代码写正则必须 `\\d`、`\\.` 双写（校验脚本查不出这类错，它不解释模板转义）。已实测绑定/解绑/错误验证码提示/忘记密码放行全链路正常；前台用户绑定邮箱走 index.html 真实文件、不受影响

* **后台概览（访问趋势）**：访问趋势图支持柱状图 / 环形图切换（右上角图标按钮）——环形图按日期顺时针排段、多色调色板取色（纯色无灰底、细缝分隔；零流量天不画段，占比按有访问的天计）；活动日 ≤8 个全画，更多时只画占比 Top 7、其余合并成灰色「其他」段（颜色恒不复用、图例收敛 ≤8 行，点击可列出所含逐日明细），今天的段默认径向外移 5px 作锚点、图例带「今」徽标；中心显示近 N 天总量与日均、大段环外标注占比；环在左、图例在右双列布局（窄卡片自动换成上下）；两种视图统一悬停交互：柱子抬起 / 扇区径向外移并放大、其余淡出、跟随鼠标的数值气泡（日期·次数·占比）、点击弹出当日访问明细（含星期/占比/峰值标记）——顺带修了两个悬停 bug：扇区 --dx/--dy 漏写 px 单位导致 transform 整条失效（径向外移从未生效过），柱/扇区缩放未设 transform-box 导致绕 SVG 左上原点而非自身中心（右边的柱悬停会横漂）；悬停弹出改"进即弹、离缓回"——鼠标落到柱/扇区瞬间到位（悬停规则内关过渡），移开后 0.2s 平滑弹回，气泡仍跟随鼠标；**命中层与视觉层分离**根治悬停抽搐——此前弹出动的是被悬停元素自己，鼠标贴环内缘（或柱底）时「弹出→鼠标悬空→回落→再弹出」无限循环抽搐，现每个扇区/柱子配一个静止的透明命中层接管指针事件，视觉层 pointer-events:none 纯展示随便弹；切 14/30 天与切视图互不影响

* **后台概览（最近访问·IP 归属地）**：新增"最近访问"卡片——每次访问（每浏览器会话一条）记录 IP / 时间 / 页面路径 / UA，列表展示最近 20 条（悬停看完整 UA、点击无明细弹窗不变）；IP 归属地逐条懒查询（国内走 whois.pconline 返回中文省/市，国外兜底 ipwho.is 经内置中文国家表转中文，接口侧 24 小时内存缓存去重、查询失败显示"—"）；归属地可随时关闭——卡片头部滑动开关（仅站长模式化独立设置，不删数据重开即恢复）

* **后台概览（邮件统计）**：邮件统计卡全面细化——新增发送明细列表（最近 20 条：时间/类型徽标/收件人打码/主题/✓ 成功 ✕ 失败，失败的悬停可看原因；验证码邮件只显示"验证码邮件"不泄露验证码）；新增近 14 天发送趋势迷你柱状图；按类型筛选 chips（全部/验证码/测试/自定义/早报/课前提醒/提醒测试）；卡内新块加载淡入、明细行悬停高亮、趋势柱悬停抬起；每次发送（成功与失败）都记明细，失败带原因（email\_logs 表）

* **后台概览（统计卡）**：新增"网站运行"统计卡（时钟样式、与前台页脚同源基准时间，每秒刷新　X 天 X 时 X 分 X 秒，内容居中展示）；访问量卡改名为"总访问量（历史累计）"，访问趋势卡汇总行新增"历史累计 X 次"前缀；统计卡统一去图标居中

* **后台（上传）**：音乐/视频/图片上传行弃用浏览器原生文件控件——改为自定义"选择文件"按钮（ghost 风格 + 上传图标，保留多选/文件夹/类型限制全部能力），选择后按钮下方淡入"已选 N 个文件：…"提示，上传完成后同步清空

* **后台（动效）**：功能界面切换加入场动效（新面板淡入 + 轻微上移）；图片页相册切换与整表刷新（重命名/解散/批量移入）时列表淡入 + 上移 5px，搜索输入不触发避免击键闪烁

* **后台外观（侧边栏）**：左上角头像（含默认 YH 徽标）改为正圆形；标题改为"管理界面"并移除副标题小字；侧边栏展开/收起动画重做——文字改为"宽度从 0 平滑展开 + 淡入"（与侧边栏宽度过渡严格同步，0.2s 级），按钮间距与图标对齐过渡平滑，彻底消除展开时文字/图标"闪一下"的跳变

* **后台（访问统计口径）**：新增 visit\_logs / email\_logs 两张明细表与对应接口（/api/admin/visit-logs、/api/admin/geoip、/api/admin/email/logs），前端访问带上页面路径上报；均为新数据从上线后开始积累

* **前台（管理员体验）**：管理员用账号密在前台登录后，顶栏直接显示后台「我的」页设置的管理头像（刷新页面静默恢复时同样识别管理员会话）；点击个人主页不再显示"未登录"——改为显示管理员身份卡（用户名/头像/管理员标识与创建时间），并隐藏仅前台账号可用的功能卡（收藏/邮箱/改密/更换头像，头像需在后台改）

* **前台（管理员课表）**：管理员也能使用课表功能——前台个人主页课表卡对管理员开放（启用/导入 WakeUp/手动编辑/提醒设置全部可用），课表数据存 site\_settings.admin\_schedule（独立于用户课表）；每日早报与重点课课前提醒对管理员生效，提醒邮件发到后台「我的」页绑定的管理员邮箱（未绑定则发站长邮箱，仅站长模式下限定站长邮箱）；后台「邮件」页「发送测试提醒」在邮箱命中管理员邮箱时也可测管理员课表；管理员检测诊断与普通账号同列

* **首页（视频播放模式）**：后台视频页顶部新增播放模式设置（顺序循环 / 单视频循环 / 随机播放三个胶囊按钮）——单视频模式可在视频列表任一条点「设为独播」指定循环哪一条（星标高亮，选中项显示在设置栏）——设置存 site\_settings.video\_mode；前台首页右侧视频轮播按模式播放：单视频循环 = 当前视频播完自动重播（指定视频被删除自动回落顺序）；随机 = 每次播完随机换一条（不重复上一个）；顺序 = 原行为依次循环

* **首页（歌词律动条）**：歌词横条右侧的音乐图标改为与底部迷你播放器同款的律动条（三根竖条）——播放时主题色错峰跳动（0.9s 循环，与 .mini-eq 同款动画与延迟），暂停/待机时灰色静止（半透明）；播放状态经 updatePlayIcon 与播放器同步切换，窄屏下与其他条内装饰一样隐藏。窄屏居中修复：左右装饰（待机点/律动条）改为同时隐藏——此前只藏右侧律动条，左侧待机点 opacity:0 仍占约 25px 布局空间，居中歌词被顶向右偏约 12px

## 2026-09-02

* **后台曲库歌词（新功能）**：管理后台音乐页支持歌词——①上传歌曲时同选同名 .lrc 自动配对成附件随歌曲入库（.lrc 不单独成条目，未配对会提示）；②每首歌曲行新增「歌词」按钮，可补传/替换 .lrc（≤200KB），已配显示 ✓ 并附移除按钮；③歌词存数据库随歌单接口直接下发，前台歌词横条播放后台曲库的歌时同步逐句显示（此前后台曲库只能显示歌名占位）；静态 music/ 同名 .lrc 方案不变，后台歌词优先

## 2026-09-01

* **课表提醒**：tick 接口增加访问留痕——每次被访问（无论密钥对错）都记北京时间时间戳与结果到 site\_settings（成功/密钥错误分开记），后台「邮件」页 tick URL 下方显示"最近一次 cron 访问"，外部 cron 没在跑或用过期 URL 敲 401 一眼可见，不用去 cron-job.org 后台查

* **课表提醒**：「立即执行一次」升级为带诊断——逐账号显示"为什么没发/发了什么"（今天没课、邮箱未绑定未验证、仅站长模式不符、早报未开/未到点/今天已发过、重点课是否在提醒窗口、发送错误原因，邮箱打码显示），不再是干巴巴的"发送 0 封"；排查"真实提醒没到点发"从此一眼定位

* **课表提醒**：后台「邮件」页新增「发送测试提醒」——不用等真实到点，按真实课表算出"今天该发什么"并立即发送早报 / 课前提醒样式的【测试】邮件，主动验证 解析→计算→拼邮件→发送 全链路；收件邮箱可指定（留空=站长邮箱，仅站长模式下只能发站长邮箱），需是绑定了已验证邮箱且启用过课表的账号；测试发送不写防重发记录，不影响真实提醒；发送结果回显教学周/星期/今日课程数，测试邮件计入邮件统计（"课表提醒测试"）

## 2026-08-31

* **课表**：新增"移除课表"——提醒设置区底部红色按钮，自定义确认框二次确认后删除服务端的全部课程/作息/提醒设置（提醒邮件随之停止）；没启用过课表的账号个人主页只显示"＋ 启用课表"入口行，不再直接铺开空表格

* **后台**：邮件设置支持移除站长邮箱——清空"站长邮箱"输入框后点"保存配置"即移除（原先清空保存仍保留旧值，无法移除）；若"仅站长使用"处于开启状态会自动关闭，输入框下方提示已说明

* **课表修复**：修复 WakeUp JSON 导入报"没有解析到有效课程"——部分版本导出的字段名不同（name/teacher/room/startSection/endSection、weeks 为文本如"1-16"、"2-16双"），解析器已全部兼容（已用真实导出文件验证 14 门课全部正确解析，双周课周次正确）

* **课表**：导入支持 WakeUp 的 CSV 格式（此前仅 JSON）——按表头名匹配列（课程名/星期/讲师/节数/教室/周次，兼容列序变化和别称），支持"第1,2节"、"周一"等中文写法、带引号转义的字段和 BOM；前端按扩展名+文件内容自动分流两种格式

* **课表**：修复个人主页课表卡「作息时间」展开后布局错乱——格子里"第N节"文字和时间输入框横向溢出互相挤压，改为标签在上、输入框占满整格的纵向排列

* **课表提醒（新功能）**：个人主页新增「课表」卡——周视图展示本学期课程（按教学周过滤、可切周），支持导入 WakeUp 课程表导出的 JSON（解析在服务端，保留提醒设置）+ 手动添加/编辑/删除课程；提醒设置支持每日早报（每天固定时间一封列出当天所有课）和重点课课前提醒（勾选的课程提前 N 分钟单独发邮件），作息时间（各节上课时间）可自定义；后台「邮件」页新增定时任务配置——显示 tick URL、复制/重新生成密钥、手动执行一次，需配合外部 cron（推荐 cron-job.org 每 5 分钟）触发。提醒发给用户绑定的已验证邮箱

* **首页/杂项**：顶栏新增「杂项」全屏界面；首页的图片画廊（折叠牌堆轮播）迁入杂项界面，首页不再直接展示图片（相册界面不受影响）

* **首页**：普通用户登录成功后也弹顶部欢迎浮窗（👋 欢迎回来，用户名；不显示"进入后台"按钮，6 秒自动消失）；管理员浮窗行为不变

* **首页**：退出账号后弹顶部浮窗提示「👋 已退出登录，期待下次再见」；关闭登录卡片改为上飘滑出退场动效（点击空白处/登录成功关闭时卡片向上浮起淡出）

* **首页**：登录卡片的登录/注册/找回密码/验证码模式切换改为平滑过渡——邮箱、验证码、密码等输入行高度渐展开收起，注册按钮宽度渐变，副标题与提交按钮文案淡出淡入（尊重系统"减少动态效果"设置）

* **首页修复**：修复天气胶囊被拉伸占满整行、右侧大片留白的问题，现在按内容自适应宽度

* **后台**：用户列表显示注册用户的头像（没设头像的仍显示用户名首字徽章）

* **首页**：未播放音乐时，歌词横条改为显示一言（管理员寄语 > 每日一言当日缓存 > 待机提示）

* **首页**：一言从歌词横条移出，改为天气胶囊下方的独立胶囊（与天气同款样式，打字机轮播）；点击一言胶囊可立即切换下一句

* **后台**：主页寄语支持保存多条（最多 20 条）；前台寄语/一言打字机轮播（没配寄语或只配一条时拉 6 条一言混合轮播，3 秒切一句，主域名失败自动换国际备用域名）；一言改为天气胶囊同款样式；修复刷新后自动接续播放导致歌词条待机一言被歌名覆盖的问题

* **AI 助手**：对话记录服务端保存（按账号隔离，每人最多 200 条，刷新/换界面后自动恢复）；关闭界面不再清空对话，点「新对话」才清（本地+服务端一起清）；退出登录清空内存对话防止串号

* **AI 助手**：多对话管理——历史对话改为抽屉式（默认收起，顶栏气泡按钮唤出，点聊天区/选完对话自动关闭，全屏宽一致）；新对话/切换历史对话继续聊/删除带确认框，对话自动以第一句命名，最多 50 个；旧的单条历史自动归入"历史对话"

* **邮箱体系**：后台新增「邮件」设置页（Resend/Brevo 双协议，API Key 存 D1 不回显，测试发送）；启用后前台开放——注册需邮箱验证码、登录卡片新增「忘记密码」（邮箱验证码重置，重置后踢全部设备）、个人主页可绑定/换绑邮箱并开启**登录二次验证**（2FA）；验证码 6 位、10 分钟有效、限 5 次尝试、60 秒重发间隔；未配置邮件服务时所有邮箱相关 UI 自动隐藏，注册流程不变

* **邮箱·仅站长模式**：邮件页新增「仅站长使用」开关——无域名邮件服务（如 Resend onboarding 只能发给自己）场景下，普通用户注册不要求邮箱、看不到邮箱卡，只有站长邮箱（后台单独填写）能收验证码/绑定/开 2FA/找回密码

* **邮箱·管理员**：后台「我的」页新增管理员邮箱绑定/解绑（验证码验证，存 site\_settings）；后台登录页新增「忘记密码？」（邮箱验证码重置管理员密码，重置后踢掉全部管理员会话）；未启用邮件服务时入口自动隐藏

## 2026-08-30

* **AI token 用量统计**：概览页新增「AI 用量」卡片（今日/近 14/近 30 天 tokens 与调用次数 + 按模型排行）；每次对话结束回复气泡下显示 ↑输入/↓输出 tokens 小字

* **AI 模型类型标签**：后台可为每个模型标注类型（文本/视觉/推理），前台切换菜单里模型名后显示小徽标（与桌面客户端同款样式）

* **首页歌词横条**：播放 music/ 曲库的歌时，首页横条上打字机逐字同步显示当前句；把 `.lrc` 歌词文件和歌曲一起放进 music/（同名）即可生效，没有歌词则显示歌名占位

* **外观**：新增"背景模糊"滑杆（0\~30），给自定义背景加上毛玻璃质感；管理员可在后台设置**全站默认模糊度**，访客没自己调过时自动采用

* **后台「我的」页面**：侧边栏左上角的 YH 徽标可换成管理员头像（点击直达），支持更换/移除

* **后台下拉动效化**：所有下拉选择换为统一动效组件（展开/收起动画、点空白或 Esc 关闭）；AI 管理界面顶部说明精简、全局开关移至供应商列表下方

* **前台修复**：修复从 AI 界面切不到工具/文档/相册等其他界面的问题

* **后台整体精致化**：统一线性图标体系（行内操作全部换 SVG，替换掉 ✏️▶👁★☆＋⋯ 等文本字符），新增状态色变量并适配深浅主题；AI 供应商页细节拉齐（图标底块、绿点光圈、虚线添加钮、API Key 眼睛内嵌输入框并可切换显隐图标、模型行/默认徽标配色）；顺带修复音乐/视频列表被相册侧栏容器误隐藏的回归

* **AI 助手**：对话功能正式实装！支持 OpenAI 兼容与 Anthropic 两种协议（GLM/DeepSeek/Kimi/Claude 等主流服务商均可接入），流式打字机回复、多轮对话、Markdown 渲染；后台「AI」页升级为**供应商管理**（左侧供应商列表+右侧详情，一个供应商挂多个模型，✏️改名/启停/删除/★设默认，模型名支持自动获取），前台输入条底部可随时切换模型（按供应商分组的弹出菜单，仿桌面客户端样式）。仅登录用户可对话，服务商 Key 只存后台数据库

* **首页**：新增天气胶囊（Open-Meteo 免费接口，点击换城市）；顶栏新增「工具」与「文档」入口

* **工具合集**：计算器、倒计时、密码生成器、颜色转换四件套上线

* **文档**：文档区上线，当前收录《关于本站》《更新日志》

* **个人中心**：头像下拉菜单全新改版；新增「我的主页」（身份卡、自助修改密码、收藏聚合）

* **收藏**：相册灯箱和播放列表支持 ♥ 收藏，个人主页聚合展示

* **管理员**：登录后首页弹出欢迎浮窗（含进入后台入口）

* **后台**：图片页相册交互重做——左侧相册栏 + 拖拽归类，替代原来的下拉工具行

* **全屏界面**：工具、文档改为与 AI/相册一致的独立全屏界面，五个入口互斥切换、顶栏高亮跟随；图片画廊留在首页

## 2026-08-29

* 站点上线：时钟首页、相册、音乐播放器、访客/管理员登录、访问统计

* 管理后台上线：媒体上传管理、用户管理、外观设置、访问趋势


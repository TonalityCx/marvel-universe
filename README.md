# 漫威宇宙档案馆

中文 MCU 观影档案。V1.0 包含首页、电影海报墙、电影详情、剧集与分集打卡、观影指南、个人中心和 Supabase 账号。访客的数据保存在当前浏览器的 IndexedDB。页面使用 Nuxt SSR，个人记录在客户端读取。

## 本地运行

推荐 Node 24 LTS。依赖由 `package-lock.json` 锁定。使用 NVM for Windows 时，可先运行 `nvm list` 查看已安装版本。开发环境验证时使用 Node 24.22.3。

```powershell
npm ci
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。不需要填写环境变量即可使用访客的打卡、收藏、评分及备份。

## 启用 Supabase

1. 在已有 Supabase 项目中启用 Email Auth。将 [SQL 迁移](supabase/migrations/202612170001_archive.sql)应用到该项目。CLI 用户可以从本目录运行 `supabase link --project-ref <project-ref>` 再运行 `supabase db push`。建议先用空白测试项目验证。
2. 将 `.env.example` 复制为 `.env`。将项目 URL 和浏览器可用的 **publishable key** 或旧版 **anon key** 分别填入 `NUXT_PUBLIC_SUPABASE_URL` 和 `NUXT_PUBLIC_SUPABASE_KEY`。服务角色密钥无需配置到这个应用。
3. 在 Supabase Auth 的 URL 配置设置 Site URL，并把站点的 `/login` 和 `/login?recover=1` 添加到允许的重定向地址。配置本地开发时也加入对应本地地址。注册验证及账户恢复的邮件请在发起请求的同一浏览器中打开。
4. 重启应用并访问 **我的宇宙 → 云端账号**。登录后，用户可选择是否把当前浏览器里的访客数据合并到云端。已有记录优先，合并只补充缺少的条目。
5. 在两个独立浏览器环境登录同一账号，检查打卡、取消、收藏、评分和分集同步。同步会在写入、恢复联网、窗口聚焦和前台每 25 秒触发，也支持手动刷新。建议再用两个不同测试账号执行数据库与界面隔离验收。

登录用户的待发送变更按账号写入 IndexedDB。数据库用操作 UUID 去重，使用服务端版本检查并发冲突，保留取消状态，确保旧设备上的打卡不会覆盖更新的取消记录。冲突时采用云端当前版本。浏览器离线时，已打开的页面仍可以记录，完整站点的断网启动依赖后续 PWA 工作。

## 数据与备份

- 片库截至 2026-12-17 包含六阶段 39 部电影，38 部已上映、1 部待上映。日期口径为美国首轮公映。《复仇者联盟：毁灭之日》在当前快照排除于进度分母之外，待发行状态确认后更新数据与构建。剧集首批 17 部，进度按已收录的各季集数独立计算。
- 导出文件含 schemaVersion、导出时间和当前账号或访客的记录，包括能保留取消、清除语义的条目。恢复时选择 JSON，核对新增及保留条目，再确认合并。未知作品、重复条目、无效类型和版本会被拒绝。账户处于云端模式时，导入前会先刷新云端记录。
- 电影及剧集版本化数据位于 `data/catalog.json`，图像来源随作品记录。TMDB 公开作品页用于匹配海报。可用 `node scripts/refresh-catalog.mjs` 在维护时重新拉取，并用 `npm run verify:images` 检查响应状态、类型和尺寸。脚本需要 curl；应用本身直接读取已提交的片库。每项正版链接单独记录地区和核验日期。
- 上映与阶段参照 [Disney+ 发行指南](https://www.disneyplus.com/en-gb/explore/articles/marvel-movies-in-order)。2026 年发行状态参考 [索尼影业](https://www.sonypictures.com/movies/spidermanbrandnewday) 与 [迪士尼电影](https://movies.disney.com/avengers-doomsday)。剧情时间线是编辑路线，平行宇宙和事件重叠的作品存在其他排序口径。
- 海报由 [TMDB](https://www.themoviedb.org/) 提供来源信息，图像版权归各权利人。网站为非官方粉丝项目。对外发布前应依实际用途核对 [TMDB 许可与署名](https://developer.themoviedb.org/docs/faq)、图像使用权与隐私政策。

## 测试与部署

```powershell
npm run lint
npm run typecheck
npm test
npm run test:db
npm run build
npx playwright install chromium
npm run test:e2e
```

- 可用 `$env:MCU_BROWSER='msedge'` 改用本机 Microsoft Edge。浏览器测试从生产构建启动 SSR。
- `npm run test:db` 在内嵌 PostgreSQL 上执行真实迁移、RPC 与 RLS；其 Auth 环境为最小测试桩。拥有 Docker 的开发环境可在本目录运行 `supabase start` 和 `supabase test db`，使用配置中的 Supabase Auth 与 Mailpit 继续测试注册及恢复流程。
- 本地生产运行使用 `npm run build` 和 `node .output/server/index.mjs`。实际服务进程需通过运行环境注入变量。Vercel 部署选 Nuxt 框架、项目根目录和 Node 24，并添加相同的两个公开运行时变量；上线前需用独立测试项目验收 Auth 重定向和云端同步。[Vercel 的 Nuxt 部署说明](https://vercel.com/docs/frameworks/full-stack/nuxt)

## 开发阶段

| 阶段 | 主要文件 | 验收 |
| --- | --- | --- |
| 工程与片库 | Nuxt 配置、锁文件、`data/`、采编脚本 | 6 个阶段、39 部影片、17 部剧集、112 条图像资源通过 HTTP 与尺寸核验 |
| 页面与本地记录 | `pages/`、`components/`、`assets/css/`、IndexedDB | 浏览器验证海报墙、搜索筛选、打卡与取消、刷新保留、评分、分集及备份 |
| 云端与备份 | `stores/archive.ts`、`lib/records.ts`、`supabase/` | 本地 PostgreSQL 角色测试验证数据隔离、幂等和版本冲突 |
| 打包与终验 | `tests/`、`playwright.config.ts` | Node SSR 及 Vercel 适配器的本地构建通过。在 1440px 桌面及 390px 移动视口测试生产站点 |

当前交付环境没有配置 Supabase 项目。云端注册邮件、真实账号的跨设备同步、云项目中的 RLS 以及公开发布仍待项目环境验收。原收藏馆 HTML 和个人记录也未随 PRD 提供，未执行旧库迁移。

按 PRD 使用 Nuxt 3。本次 `npm audit --omit=dev` 仍报告 14 项中等告警，包括 Nuxt 3 及其依赖链。公开部署前需重新评估生产依赖，部分修复需要迁移到 Nuxt 4。

# 扩列 · FIND YOUR PEOPLE

这是一个可部署到 Netlify 的静态网站项目，使用 Supabase 实现邮箱账号、个人资料和公开扩列名片。

## 技术结构

- 前端：原生 HTML、CSS、JavaScript（ES modules）
- 身份认证：Supabase Auth（邮箱 + 密码）
- 数据库：Supabase PostgreSQL
- 部署：Netlify
- 入口文件：index.html

## 当前文件

- `index.html`：页面结构与弹窗
- `styles.css`：暗色紫色主题和响应式样式
- `config.js`：Supabase Project URL、Publishable Key 和客户端初始化
- `app.js`：认证、资料 CRUD、联系方式、搜索与详情
- `supabase.sql`：**新建 Supabase 项目时使用的初始数据库脚本**

## 重要：现有 Supabase 项目不要重复运行初始 SQL

当前线上项目 ID：`ahixsqrvjhnehuwfkeax`

该项目的 `public.profiles` 和 `public.contacts` 已经创建并配置 RLS。不要在现有项目上重新执行 `supabase.sql`，也不要删除或重建表。该文件用于一个全新的空 Supabase 项目；`CREATE TABLE IF NOT EXISTS` 不会自动把旧表结构迁移成新结构。

当前数据库字段：

### profiles

| 字段 | 类型 |
|---|---|
| id | uuid，关联 auth.users.id |
| nickname | text，必填，1–40 字符 |
| age | smallint，可空，13–120 |
| region | text，可空，最多 80 字符 |
| interests | text[]，默认空数组 |
| bio | text，默认空字符串，最多 500 字符 |
| is_public | boolean，默认 true |
| created_at | timestamptz |
| updated_at | timestamptz |

### contacts

| 字段 | 类型 |
|---|---|
| id | uuid，自动生成 |
| user_id | uuid，关联 auth.users.id |
| platform | text，1–30 字符 |
| value | text，1–200 字符 |
| is_public | boolean，默认 false |
| created_at | timestamptz |

唯一约束：`unique(user_id, platform)`。

## Supabase 配置

1. 在 Supabase Dashboard 打开 Authentication，启用 Email provider。
2. 建议保留邮箱验证。
3. 在 Authentication → URL Configuration 中设置 Site URL 为实际 Netlify 网站地址。
4. 将实际 Netlify 域名加入 Redirect URLs；本地测试时也加入本地预览地址。
5. `config.js` 使用 Project URL 和 Publishable Key。前端绝对不能使用 `service_role` 或 Secret Key。
6. 确认 Data API 对 `public.profiles` 和 `public.contacts` 可用。

当前仓库的 `config.js` 已经填入该项目的 Project URL 和 Publishable Key。

## 部署到 Netlify

1. 在 Netlify 导入这个 GitHub 仓库。
2. Build command 留空。
3. Publish directory 填 `.`。
4. 部署后，把 Netlify 最终域名加入 Supabase Authentication 的 Site URL 和 Redirect URLs。

本地预览建议使用 VS Code Live Server 或其他静态服务器。直接双击 index.html 可能无法正确加载 ES modules。

## 功能

- 邮箱注册、邮箱密码登录、退出登录
- 创建、编辑和删除个人名片
- 公开 / 隐藏个人资料
- 昵称、年龄、地区、兴趣、个性签名
- 微信、QQ、Instagram、Telegram、WhatsApp、LINE、Discord、X 等联系方式
- 联系方式逐项公开开关
- 公开资料浏览、搜索、地区筛选、昵称排序
- 用户详情弹窗

## 隐私与安全

- 邮箱不会被公开资料查询读取或展示。
- 联系方式单独存放，默认不公开。
- RLS 必须保持启用；不要为了排错而关闭。
- 用户只能管理自己的资料和联系方式。
- 其他用户只能读取公开资料和公开联系方式；公开联系方式还要求个人资料本身公开。
- 不要收集真实住址、学校班级、证件号码等敏感信息。

## 上线前测试清单

- [ ] 注册新邮箱，检查验证邮件和回跳地址
- [ ] 登录、刷新页面、退出登录
- [ ] 使用账号 A 创建公开资料
- [ ] 使用账号 B 检查是否能看到账号 A 的公开资料
- [ ] 将账号 A 的资料设为隐藏，检查账号 B 是否无法看到
- [ ] 检查未公开联系方式不会出现在账号 B 的详情页
- [ ] 检查公开联系方式只在个人资料公开时可见
- [ ] 编辑、删除资料和联系方式
- [ ] 检查手机端布局
- [ ] 检查浏览器 Console 和 Network 是否有错误

这是项目的开发版本。正式公开运营前，还应补充隐私政策、使用条款、举报/封禁、内容审核和滥用防护。

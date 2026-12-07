# 扩列 · FIND YOUR PEOPLE

这是一个可部署到 Netlify 的静态网站起步项目，使用 Supabase 实现邮箱账号、个人资料和公开扩列名片。

## 1. 创建 Supabase 项目

1. 打开 https://supabase.com/dashboard 创建新项目。
2. 进入项目的 SQL Editor，把 `supabase.sql` 全部粘贴并运行。
3. 进入 Project Settings / API Keys，复制 **Project URL** 和 **Publishable key**。
4. 打开 `config.js`，填入这两个值。

注意：前端只使用 Publishable key。**不要把 service_role 或 secret key 放进网站文件。**

## 2. 设置邮箱验证

在 Supabase Dashboard 的 Authentication 设置中：
- 开启 Email provider。
- 建议保留邮箱确认。
- 在 URL Configuration 中，把 Site URL 设置为 Netlify 的网站地址。
- Redirect URLs 加入 Netlify 网站地址以及本地预览地址（如需要）。

免费项目的默认邮件发送额度有限；正式公开运营前建议配置自定义 SMTP。

## 3. 部署到 Netlify

1. 把解压后的整个项目文件夹上传到 Netlify，或推送到 GitHub 后连接 Netlify。
2. Build command 留空。
3. Publish directory 填 `.`（项目根目录）。
4. 部署完成后，把最终网址补充到 Supabase Authentication 的 Site URL / Redirect URLs。

## 4. 本地预览

由于使用 ES modules，建议用任意本地静态服务器打开项目，例如 VS Code Live Server。直接双击 `index.html` 可能无法正确加载模块。

## 5. 当前版本包含

- 邮箱注册、邮箱密码登录、退出登录
- 个人名片创建与编辑
- 公开 / 隐藏个人资料
- 昵称、年龄、地区、兴趣、个性签名
- 微信、QQ、Instagram、Telegram 等联系方式
- 联系方式逐项公开开关
- 公开资料浏览、搜索、地区筛选
- 删除公开资料（不删除账号）

## 隐私与安全说明

- 邮箱不会展示在公开资料页。
- 联系方式默认不公开，并与公开个人资料分表保存。
- 数据库开启 RLS，用户只能修改自己的资料和联系方式。
- 不要收集真实住址、学校班级、证件号码等敏感信息。
- 公开发布前应补充隐私政策、使用条款、举报/封禁和内容审核流程。
- 这是第一版起步项目，不是已经上线的服务；需要完成 Supabase 配置和部署后才可供其他人使用。

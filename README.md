# 单词抓抓乐

小学生英语学习 PWA：三返昼夜（早建立 / 午打捞 / 晚句型）+ 间隔复习 + 错词优先。

## 快速启动（Docker）

在项目根目录（会同时启动 PostgreSQL + Web）：

```bash
export NEXTAUTH_URL=http://你的IP或域名:3000
export NEXTAUTH_SECRET=$(openssl rand -base64 32)
export DATABASE_URL='postgresql://postgres:强密码@host.docker.internal:5432/wordcatch'
docker compose up --build -d
```

浏览器打开：`http://你的IP:3000`

注册账号后即可使用。家长 PIN 在注册成功时只显示一次，请由家长保存。生产环境必须设置足够长的随机 `NEXTAUTH_SECRET`，且不要使用示例默认值。

数据保存在宿主机 PostgreSQL。Web 容器内通过 `host.docker.internal` 连接数据库（不要用 `localhost`）。

## 本地开发

```bash
cd web
cp .env.example .env   # 按需修改
npm install --legacy-peer-deps
npx prisma migrate dev
npm run db:seed
npm run dev
```

打开 http://localhost:3000

SQLite 文件默认在 `web/sqlite/wordcatch.db`（已 gitignore）。

## 功能

- 今日三关任务（晨/午/晚）
- 主题词库地图 + 掌握进度
- 错词岛
- 家长模式（调每日新词数 10–20）
- 账号本地持久化（SQLite）
- 内置约 400+ 核心词（按主题成群，可继续往 800 扩展）

设计说明见 `docs/superpowers/specs/2026-09-11-word-catch-design.md`。

开发服务默认：`http://localhost:3000`（本机已可直接打开试用）。

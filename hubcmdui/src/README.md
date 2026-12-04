# MirrorDock 前端

Vue 3 + Vite。Material Design 3 风格的视觉层保留现有 Element Plus、Vue Router、i18n 和 API 客户端；没有改动 Go 代理服务或后端认证。

## 本地预览

```sh
npm ci
npm run dev:mock
```

- 镜像加速页：`http://127.0.0.1:5174/`
- 管理控制台：`http://127.0.0.1:5174/admin`

`mockApi.js` 只在 Vite 的 `mock` 模式中挂载，直接在 `/api` 边界提供样例数据。预览默认有管理会话，不需要真实账号。容器启停和代理配置保存只影响预览进程的内存，重启后复原。未实现的接口返回 404，不会转发到真实后端。示例代理域名使用保留的 `example.com`，不能用于实际拉取镜像。

真实接口联调使用 `npm run dev`：Vite 将 `/api` 转发到本机 `3000` 的 Express 服务，仍使用原来的认证。`npm run build` 生成生产资源到 `../web/dist`，不包含 mock API 服务。

## 视觉约定

- `styles/theme.css` 是颜色、形状、表面和公共控件样式的所有者；品牌色与标识源于 `public/images/mirrordock.svg`。
- 配置表单采用 outlined 文本字段；搜索与过滤采用 filled 字段。字段有常驻标签、清晰焦点和独立的说明行。
- 对话框与菜单使用分层表面和中性 elevation；不使用装饰渐变、彩色光晕或毛玻璃。
- 开关使用 52 × 32 的轨道，关闭时 16px、开启时 24px 的柄；定位由全局主题统一定义。
- 参数表单依据内容区宽度排列，不以固定列数挤压输入控件。移动端导航使用抽屉，中等屏幕可手动展开图标侧栏。
- 管理文案沿用已有名词和动作：配置、代理、容器、保存、启用、停用；标题、字段说明与操作按钮分层，不把实现细节当作页面说明。

这是一版可交互的视觉预览。生产验收还需要接入真实 API，核对各管理页的配置、权限和错误状态。

## 资源路由

公开页的“开发资源加速”从同一份 `lib/resourceCatalog.json` 读取资源定义，生产 Express 入口和本地资源预览共用 `services/resourceGateway.js`。资源服务只允许 `GET`、`HEAD` 和 `OPTIONS`，源站固定在目录中，禁止任意目标 URL。

| 分类 | 路径 | 服务 |
| --- | --- | --- |
| 容器镜像 | 独立 Registry Host 下的 `/v2/` | Docker Hub、GHCR、GCR、Quay、Kubernetes、MCR、Elastic、NVIDIA NGC |
| 软件包 | `/packages/npm/`、`/packages/pypi/`、`/packages/maven/`、`/packages/go/`、`/packages/cargo/` | npm、PyPI、Maven Central、Go Modules、Cargo |
| 字体 | `/fonts/google/` | Google Fonts CSS 与字体文件 |
| 前端库 | `/npm/`、`/gh/`、`/libraries/cdnjs/`、`/libraries/google/` | 保留 jsDelivr 兼容入口，另提供 cdnjs 与 Google Hosted Libraries |
| 源码与 API | `/github/raw/`、`/github/api/` | GitHub Raw 与 GitHub API |

`/gh/` 与 `/npm/` 保留旧兼容路径。资源元数据中的下载地址会改写到同一分类的本地入口，二进制文件保留 Range 与缓存相关响应头。Docker Registry 客户端继续使用独立 Host 的 `/v2/` 协议入口。

GitHub API 镜像 `/github/api/` 只接受服务端配置的凭据。部署时在 `.env` 设置 `GITHUB_API_TOKEN`，或配置 `ghcr` Registry 凭据复用其中的 Token。未配置凭据时接口返回 `401`，客户端请求中的 `Authorization` 不会被转发到任意资源上游。

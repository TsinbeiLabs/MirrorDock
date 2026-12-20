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
| 论文和元数据 | `/academic/arxiv/pdf/`、`/academic/arxiv/src/`、`/academic/arxiv/api/`、`/academic/openalex/`、`/academic/crossref/`、`/academic/pubmed/`、`/academic/europe-pmc/`、`/academic/datacite/`、`/academic/ror/` | arXiv 论文、源码、检索与公共学术 API |
| 数据与模型 | `/academic/openml/api/`、`/academic/openml/data/`、`/academic/pytorch/models/` | OpenML 数据集和 PyTorch 模型权重 |
| 生命科学 | `/academic/uniprot/`、`/academic/ncbi-datasets/`、`/academic/pdb/`、`/academic/pdb/files/`、`/academic/alphafold/api/`、`/academic/alphafold/files/` | 公开 API 和结构文件 |
| 科研软件 | `/packages/conda-forge/`、`/packages/conda/`、`/packages/cran/`、`/packages/bioconductor/` | conda-forge、Anaconda main、CRAN、Bioconductor packages |
| 作者和文献 | `/academic/orcid/`、`/academic/pmc/`、`/academic/biorxiv/`、`/academic/medrxiv/` | ORCID v3、PMC 引文、bioRxiv 和 medRxiv 的 details API |
| 项目与数据集 | `/academic/osf/`、`/academic/datahub/`、`/academic/kaggle/` | OSF v2、DataHub Core、Kaggle 公开数据集 API 与下载 |
| 模型资源 | `/academic/modelscope/models/`、`/academic/modelscope/api/`、`/academic/tfhub/`、`/academic/openmmlab/`、`/academic/tiktoken/`、`/academic/ngc/` | ModelScope 公开模型与文件列表、TensorFlow Hub 压缩包、OpenMMLab、OpenAI 分词编码、NGC 模型元数据 |
| 数据库 API | `/academic/ena/portal/`、`/academic/ena/browser/`、`/academic/ensembl/`、`/academic/reactome/`、`/academic/string/`、`/academic/gtex/` | ENA、Ensembl、Reactome、STRING、GTEx v2。SRA、GEO 和 PMC 的数据库信息可通过 `/academic/pubmed/einfo.fcgi?db=sra&retmode=json` 查询，替换 `db` 为 `gds` 或 `pmc` 即可。 |
| Julia Pkg | `/packages/julia/` | 官方美东节点的注册表和软件包，保留 Pkg 协议中的相对路径 |
| 字体 | `/fonts/google/` | Google Fonts CSS 与字体文件 |
| 前端库 | `/npm/`、`/gh/`、`/ajax/`、`/ajax/libs/`、`/libraries/google/` | 保留 jsDelivr 兼容入口，另提供 cdnjs 与 Google Hosted Libraries |
| 源码与 API | `/github/raw/`、`/github/api/`、`/github/releases/`、`/github/assets/`、`/github/archive/`、`/github/gist/` | GitHub Raw、API、Release 下载、Release 资产、仓库归档和 Gist 文件 |
| AI 模型与数据集 | `/huggingface/`、`/huggingface/xet/`、`/huggingface/lfs/`、`/huggingface/cdn/`、`/huggingface/cas/` | Hugging Face Hub、模型与数据集 API、Hub 文件和大文件下载 |

`/gh/` 与 `/npm/` 保留旧兼容路径。资源元数据中的下载地址会改写到同一分类的本地入口，二进制文件保留 Range 与缓存相关响应头。Docker Registry 客户端继续使用独立 Host 的 `/v2/` 协议入口。

学术入口供匿名只读访问，受各上游的许可和限流规则约束。请勿在 URL 中填写密钥。OpenML 与 AlphaFold 的 JSON 文件链接会指向本地下载入口。软件包索引和文件按原始内容传输。

```bash
curl -fSL https://mirrors.example.com/academic/arxiv/pdf/1706.03762 -o paper.pdf
curl -fSL https://mirrors.example.com/academic/kaggle/download/uciml/iris -o iris.zip
curl -fSL 'https://mirrors.example.com/academic/tfhub/google/nnlm-en-dim50/2?tf-hub-format=compressed' -o model.tar.gz
export JULIA_PKG_SERVER=https://mirrors.example.com/packages/julia
conda install --override-channels -c https://mirrors.example.com/packages/conda-forge/ numpy
```

cdnjs 目录页支持在浏览器中按名称筛选当前目录的文件和子目录。`/ajax` 和 `/ajax/libs` 会跳转至对应的带斜杠地址。

| 入口 | 调用方凭据 |
| --- | --- |
| `/github/api/` | 必须提供 `Authorization: Bearer <token>` 等 GitHub 支持的凭据。匿名请求返回 `401`。 |
| `/github/raw/` | 可选的 GitHub `Authorization`。私有文件也可通过 GitHub API 的 Contents 接口读取。 |
| `/github/releases/` | 可选的 GitHub `Authorization`。用于 GitHub Release 的下载链接，下载跳转会继续进入 MirrorDock。 |
| `/github/assets/` | 可选的 GitHub `Authorization`。用于 Release 资产的实际文件域名。 |
| `/github/archive/` | 可选的 GitHub `Authorization`。用于仓库的 tar.gz 和 zip 归档。 |
| `/github/gist/` | 可选的 GitHub `Authorization`。用于 Gist 返回的原始文件地址。 |
| `/huggingface/` | 可选的 Hugging Face `Authorization: Bearer <token>`。用于 Hub 文件、模型、数据集、Space 和 API。API 与元数据中的 `huggingface.co` 文件地址会改写到 MirrorDock。 |
| `/huggingface/xet/`、`/huggingface/lfs/`、`/huggingface/cdn/`、`/huggingface/cas/` | 可选的 Hugging Face `Authorization`。用于 Hub 重定向后的 Xet、LFS、CDN 和 CAS 大文件，支持 Range 下载。 |
| `/packages/npm/` | 可选的 npm `Authorization`，适用于私有包的元数据和下载。在 `.npmrc` 中将 `_authToken` 绑定到镜像域名的 `/packages/npm/` 路径。 |
| `/packages/cargo/api/` | 可选的 crates.io `Authorization`。直接使用 crates.io API Token 作为头值，具体权限由 crates.io 校验。 |
| 独立 Registry Host 的 `/v2/` | 支持客户端显式提供上游接受的 `Authorization`。Bearer Registry 使用从原站取得的 Registry Token。匿名 `/v2/` 探活继续返回 `200`。 |

凭据发往对应入口的固定上游。带凭据的响应使用 `Cache-Control: private, no-store`，Registry 请求也绕过镜像的共享文件缓存。其他开发资源入口提供匿名读取，覆盖公开的包索引、静态文件和 CDN。

Release 资产和归档通常从 GitHub API 的下载接口开始。API 返回的 302 会被改写到 `/github/assets/` 或 `/github/archive/`，直接下载地址也可以分别使用 `/github/releases/` 和 `/github/archive/`。

Hugging Face 模型、数据集和 Space 文件可以把 `https://huggingface.co/` 替换为 MirrorDock 的 `/huggingface/` 路径。例如 `https://mirrors.example.com/huggingface/gpt2/resolve/main/config.json`。大文件的 Xet、LFS、CDN 和 CAS 跳转会继续改写到对应的本地入口。

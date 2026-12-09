---
title: StreamRAG Workspace · 多路混合检索与离线评测 RAG 工作台
summary: 面向 AI 应用工程落地的端到端 RAG 工作台（FastAPI + Next.js 16 + PostgreSQL/pgvector & SQLite），实现多格式结构感知切片、BM25 + 向量 + RRF + 重排多路溯源、可控中断 SSE 问答与 4 策略离线评测看板。
category: workflow
status: live
year: "2026-12"
stack:
  - FastAPI
  - PostgreSQL / pgvector
  - Next.js 16
  - BM25 / RRF
metric: 10 项 pytest + 真实 pgvector 容器 CI 全绿 · 4 策略离线评测（Hit@K / Recall@K / MRR）· 可控中断 SSE
featured: true
releaseUrl: https://github.com/2211825733p-debug/stream-rag-workspace/releases/tag/v0.1.0
repoUrl: https://github.com/2211825733p-debug/stream-rag-workspace
order: 2
---

## 1. 业务目标与工程定位

在真实企业知识库落地中，单靠“把 PDF 塞进向量库再拼 Prompt”远远不够：一方面，纯向量检索在精确错误码（如 `HTTP 429`、`Retry-After`）与专有配置名场景召回偏弱；另一方面，如果缺少切块检查器与量化评测基准，调整 `chunk_size`、`RRF` 参数或重排策略就只能凭感觉“盲调”。

**StreamRAG Workspace（`v0.1.0`）**围绕四项工程目标构建完整闭环：

- **结构感知入库与幂等去重**：支持 PDF / Markdown / TXT / CSV / Excel 多格式解析，提取标题层级 `section_title` 与页码，跳过代码块内 `#` 注释；入库前基于原始字节 `SHA-256` 幂等去重，避免重复调用 Embedding 接口。
- **双存储无缝自适应**：本地开发零 Docker 默认使用 SQLite WAL 模式；配置 `DATABASE_URL` 后自动切换至 **PostgreSQL + pgvector**（`vector(1536)` HNSW 余弦索引 + `tsvector` GIN 全文索引），并在 GitHub Actions CI 中通过真实 `pgvector/pgvector:pg16` 容器跑通端到端验证。
- **透明可解释的多路检索与重排**：实现 Okapi BM25 + 稠密向量余弦相似度 + RRF（`k=60`）倒数排名融合 + 多信号轻量重排，完整保留每条命中的 `vector_rank`、`bm25_rank`、`rrf_score` 与 `rerank_score` 供前端工作台逐条对比。
- **可控中断 SSE 与 4 策略离线评测**：前端通过 `AbortController` 随时终止流式输出，FastAPI 侧周期性监测 `request.is_disconnected()` 与 `CancelledError` 立即关闭上游连接止损；内置 8 条基准评测集，一键横向对比 `bm25` / `vector` / `hybrid` / `hybrid+rerank` 的 `Hit@K`、`Recall@K`、`MRR` 与 Badcase 缺失关键词。

## 2. 系统数据流与架构拆解

![StreamRAG Workspace 多路混合检索与离线评测架构图](/diagrams/stream-rag-hybrid-eval-flow.svg)

| 模块层 | 核心技术选型 | 职责与可验证边界 |
| --- | --- | --- |
| 解析与切块管线 | `pypdf` + `openpyxl` + 结构感知切块器 | 兼容 5 种常见办公/技术格式，保留 `section_title` / `page_number` 元数据，SHA-256 幂等复用 |
| 双存储与向量化 | PostgreSQL (`pgvector`) / SQLite + 双模式 1536d Embedding | 配置 `EMBEDDING_API_KEY` 走 OpenAI 兼容接口；离线/无 Key 自动回退 1536 维确定性特征哈希向量 |
| 混合检索引擎 | Okapi BM25 + Vector Cosine + RRF + Multi-Signal Rerank | 支持 `bm25` / `vector` / `hybrid` 模式切换、重排开关、文档范围过滤与多路排名溯源透出 |
| 流式问答与评测 | FastAPI `StreamingResponse` + 离线评测器 | `sources -> delta -> done` 标准帧序，记录 `TTFT` / 检索耗时，提供 `/api/v1/eval/compare` 四策略矩阵 |
| 前端工作台与交付 | Next.js 16（`standalone`）+ Docker Compose + 双路 CI | 含文档切块检查器、策略可调流式问答台与评测对比看板；GitHub Actions 并行校验后端 pgvector 集成与前端构建 |

## 3. 核心工程验证

- **后端自动化回归与真实 pgvector 容器验证**：`backend/tests` 包含 10 项 `pytest` 用例（文档生命周期、SHA-256 去重、多格式解析、1536 维向量语义序、三路检索溯源、SSE 帧序与引用、4 策略对比与 Badcase 捕获），GitHub Actions 在 `pgvector/pgvector:pg16` 服务容器上同步执行端到端冒烟与 `ruff` 静态检查。
- **前端工程门禁**：Next.js 16 + React 19 + TypeScript 工作台通过 `tsc --noEmit`、`eslint` 与 `next build`（`output: "standalone"`），并已配置三服务 `docker-compose.yml`（`postgres` + `backend` + `frontend`）一键编排。

## 4. 当前局限与后续演进

- **当前局限**：无远端 `EMBEDDING_API_KEY` 时默认使用确定性特征哈希向量做零依赖降级，侧重精确术语与词干匹配，跨语种深层语义泛化需配置远端 Embedding API；重排阶段当前为轻量多信号规则加权（毫秒级 CPU 响应），尚未内置重型 Cross-Encoder 模型。
- **后续演进**：规划支持自定义评测集 JSON/CSV 批量导入导出、对接外部 Reranker API（如 BGE-Reranker / Cohere），以及提供云端只读演示环境。

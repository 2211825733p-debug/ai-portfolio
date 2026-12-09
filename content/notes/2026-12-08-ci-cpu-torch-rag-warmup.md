---
pubDate: "2026-12-08 17:50"
tags:
  - Docker
  - CI
  - RAG
---

在 `smart-lab-booking-agent` 上跑通 GitHub Actions 3 路并行 CI（MySQL `pytest` + Vite 8 构建 + Docker Compose 全栈冒烟）时踩了两个很真实的坑：

1. 默认装 PyTorch 会拉取带 CUDA 的大包导致镜像膨胀和构建超时，后端 `Dockerfile` 显式改用纯 CPU 版 PyTorch 后构建稳定在 `1m30s` 左右。
2. 启动期同步加载 `BAAI/bge-small-zh-v1.5` 会拖慢容器 `/api/health` 探活，改成后台异步预热并支持 `RAG_WARMUP_ON_STARTUP=false` 后，无 Key 环境下全栈冒烟终于干脆利落地绿了。

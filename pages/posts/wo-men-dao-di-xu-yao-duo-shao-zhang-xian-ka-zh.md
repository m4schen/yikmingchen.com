---
title: 我们到底需要多少张显卡？
date: '2026-12-04T00:00:00Z'
type: blog
lang: zh
tech: true
duration: 15min
description: 面试常被问「上线这个模型要几张卡」。这篇记录我从显存、单步耗时、延迟与吞吐到余量估算的思路，并以 LLaMA-3 70B 在 H100 上的部署为例浅算一遍。
---

[[toc]]

<!-- TODO(style): 把全文的 [1][3] 编号引用改成直接的行内链接，去掉文末机械编号感，更贴合个人技术 Reference 风格 -->

最近面试，隔三差五就会被问到同一个问题：「**如果我们要上线[这个模型]，到底需要多少张显卡？**」偶尔还会附上几个根本算不出结果的数字。

每次听到这个问题，我其实都有点犯嘀咕。这题真要认真算，光是把前提条件一个个列完，面试官可能都已经看表准备问「你还有什么想问我的吗」了。

我把自己的思考过程整理在这里，可能不一定成熟，权且当抛砖引玉了。

## 算卡绕不开的四件事

不管面对什么模型，把推理服务拆到硬件层面，绕不开的约束其实就四个：显存装不装得下、每跑一步要花多久、在延迟上限内单实例能扛多少流量，以及多阶段怎么汇总和留余量。

<figure>
  <img img-light src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/steps-light.webp" alt="推理算卡的四个约束：显存、单步耗时、延迟和吞吐、汇总和余量">
  <img img-dark src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/steps-dark.webp" alt="推理算卡的四个约束：显存、单步耗时、延迟和吞吐、汇总和余量">
</figure>

在我们动笔之前，我们会需要这些基本数据：

| 类别 | 变量                       | 含义                                          |
| ---- | -------------------------- | --------------------------------------------- |
| 业务 | QPS / FPS                  | 每秒进来多少条请求，或多少帧画面              |
|      | SLO                        | 延迟上限，比如端到端延迟、TTFT、TPOT          |
|      | $B$（batch size）          | 一个实例同时处理多少条请求                    |
| 硬件 | $\text{VRAM}_{\text{gpu}}$ | 单卡显存容量，比如 H100 是 80 GB，L4 是 24 GB |
|      | $\text{Peak\_FLOPS}$       | 单卡在目标精度下的标称峰值算力                |
|      | $\text{HBM\_BW}$           | 单卡显存带宽（BW 即 bandwidth）               |
|      | MFU / MBU                  | 算力和带宽的实际利用率，现实里跑不到标称峰值  |
| 模型 | $M_W$、$M_{\text{dyn}}$    | 权重显存，以及推理时的中间激活或缓存显存      |
|      | FLOPs、Bytes               | 跑一次要做多少次浮点运算，从显存搬多少字节    |

### 显存

最先要过的是容量这一关，所有常驻和动态占用的显存加起来不能超过单实例的总显存：

$$
M_W + M_{\text{dyn}}(B) + M_{\text{reserve}} \le N_{\text{inst}} \cdot \text{VRAM}_{\text{gpu}}
$$

式子里的 $M_{\text{reserve}}$ 大致包含四块东西：推理框架默认留出的安全缓冲、CUDA 运行时与 NCCL 通信缓冲、CUDA Graph 占用，以及前向激活峰值。经验上通常按总显存的 10% 到 15% 预留，或者按模型和 batch size 测出前向激活峰值再加上 5% 到 10% 的安全缓冲。

这条不等式能同时回答两件事：我们一个实例需要几张卡，以及单实例在容量上最多能撑多少并发。一张卡装得下，单卡就是一个实例（$N_{\text{inst}} = 1$）；装不下，就得用张量并行（TP）或流水线并行（PP）把模型切开，定出一个实例最少要几张卡。放完权重和预留之后，剩下的显存除以单条请求的动态占用，就能得出单实例在容量上最多能撑多少并发，记作 $B_{\text{vram}}$。

我们熟知的很多推理显存优化，动的就是不等式的左边。权重量化（FP8、AWQ）在压 $M_W$；针对 $M_{\text{dyn}}(B)$ 的手段更多——GQA、MLA 和 KV 量化在压单 token 的缓存体积，前缀缓存（Prefix Caching）省掉多条请求间的重复存储，PagedAttention 则是在挤掉按最大长度预占和显存碎片带来的浪费等等。

### 单步耗时

GPU 干活主要分两件事，把数据从显存（HBM）搬到计算单元，以及做乘加运算。两件事并行推进，整步耗时由更慢的那一头决定，再加上多卡通信和外围调度开销：

$$
T_{\text{step}}(B) = \max\left( \frac{\text{FLOPs}(B)}{N_{\text{inst}} \cdot \text{Peak\_FLOPS} \cdot \text{MFU}},\ \frac{\text{Bytes}(B)}{N_{\text{inst}} \cdot \text{HBM\_BW} \cdot \text{MBU}} \right) + T_{\text{comm}} + T_{\text{other}}
$$

算的时间更长，属于 compute-bound，此时得少算或者换算力更高的卡；搬的时间更长，属于 memory-bound，算力其实闲着，需要减少搬运量（量化、压缩缓存）或者换带宽更高的卡。两者的分界点就是 Roofline 模型里的拐点（ridge point）[1][3]，等于 $\text{Peak\_FLOPS} / \text{HBM\_BW}$。以 H100 SXM 为例，BF16 拐点大约是 989 TFLOP/s ÷ 3.35 TB/s ≈ 295 FLOPs/Byte [6]，每搬 1 字节能做的浮点运算少于这个数，瓶颈就在带宽上。

<figure>
  <img img-light src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/roofline-light.webp" alt="H100 BF16 的 Roofline 图，标出 Decode B=1、Decode B=160 和 Prefill 的位置">
  <img img-dark src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/roofline-dark.webp" alt="H100 BF16 的 Roofline 图，标出 Decode B=1、Decode B=160 和 Prefill 的位置">
  <figcaption>H100 BF16 的 Roofline（拐点约 295 FLOPs/Byte），以 LLaMA-3 70B 线性层为例标出三个典型工况</figcaption>
</figure>

推理加速里另一大半工作就和这条公式有关：FlashAttention 和算子融合在砍无谓的显存往返，投机解码让单步搬一次权重多吐几个字，通信计算重叠和 CUDA Graph 则是在把后面的 $T_{\text{comm}}$ 和 $T_{\text{other}}$ 压下去。

### 延迟与吞吐

batch 越大，GPU 的整体吞吐通常越高，但每一步也会跟着变慢。可以把一个实例想象成公交车，batch size（$B$）就是一趟车拉多少人——车上装得越满，单位时间运走的人越多，但发车和停靠也越耗时。

具体算的时候，先用延迟红线 $T_{\text{step}}(B) \le T_{\text{SLO}}$ 反解出延迟允许的最大并发 $B_{\text{slo}}$，再和前面的显存上限取小，得到实际能跑的 $B_{\max} = \min(B_{\text{vram}}, B_{\text{slo}})$。有了 $B_{\max}$，单实例吞吐就是 $B_{\max} / T_{\text{step}}(B_{\max})$，用业务总流量除以它，就能算出需要多少个基础实例。

### 汇总与余量

接下来我们就可以合拢各阶段的计算了。同一个阶段内部，显存、算力和带宽必须同时满足，所以并发取最紧的 min，卡数取最大的 max。串在一起的多个阶段之间，GPU 时间是相加的（一张卡不可能在同一时刻既满载跑 Prefill，又满载跑 Decode）。打个比方，厨房里切菜和炒菜是两道工序，如果一小时的订单里，光切菜需要 1.7 个厨师满负荷干，光炒菜需要 1.1 个厨师满负荷干，工时加起来是 `1.7 + 1.1 = 2.8`，至少得雇 3 个厨师。

后面会见到的 Chunked Prefill、PD 分离、异构卡配比，以及集群前置的缓存感知路由，本质上都是为了把这些不同阶段的资源拆得更干净、让调度更高效。

算出基础卡数还只是均值下的理论下限，真正上线前通常还要再乘三层余量：线上高峰一般是平均流量的 2 到 3 倍；排队系统一旦负载超过 70% 到 80%，延迟会急剧恶化，加上还要防单机故障，一般会按除以 0.7 留出水位线（或直接多备一台整机）；最后按单机 8 卡向上取整（参考常见的 8 卡 NVLink 节点设计），顺手核对一下 CPU 预处理、PCIe 和网卡会不会先成为短板。

## 模型不同，瓶颈不同

四道约束本身对所有模型都成立，但落到不同的架构上，最先撞墙的地方差别很大：

| 模型                                 | 显存大头                                     | 计算量怎么算                                           | 主要瓶颈                                                      |
| ------------------------------------ | -------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------- |
| CV 判别式（YOLO、ResNet、ViT、分割） | 中间特征图，权重通常只有几十到几百 MB        | 按输入分辨率查或测 GFLOPs [11]                         | 高分辨率算力，以及 CPU 解码、PCIe 拷贝、NMS 后处理            |
| LLM（LLaMA、Qwen、DeepSeek）         | 权重和 KV Cache                              | 线性层为主，每个 token 约 $2 P_{\text{active}}$ [3][4] | Prefill 卡算力，Decode 卡显存带宽 [3][4][5]                   |
| 多模态 VLM（Qwen-VL、视频 LLM）      | LLM 权重，加上视觉 token 带来的大量 KV Cache | 视觉编码、Prefill、Decode 三段相加                     | 视频和高分辨率图片产出大量视觉 token，压垮 Prefill 和 KV 显存 |

这里有一个跨领域时很常踩的坑：我们熟知的 LLM 里「每个 token 计算量约等于 $2P$」的经验公式 [3][4]，换到 CV 模型也拿参数量乘 2，算出来会直接差出两个数量级。原因在于 LLM 的线性层处理一个 token 时，每个权重只参与一次乘加（2 次浮点运算）；但 CNN 的卷积核会在整张特征图上反复滑动，同一个权重被复用成千上万次。拿输入 224×224 的 ResNet-50 来说，参数量只有 25.6M，按 $2P$ 算是 51 MFLOPs，实际前向计算量却是 8.2 GFLOPs（4.1 GMACs × 2），差了 160 倍 [11]。

而且 CV 模型的计算量对分辨率非常敏感，宽高翻 1 倍，卷积的计算量就会变成 4 倍，ViT 的自注意力还会随 token 数平方增长。所以估 CV 模型时需要查官方数字，或者用 `thop`、`fvcore` 测出对应分辨率下的单帧 GFLOPs。另外，CV 推理也往往不只看 GPU——高帧率视频流的 CPU 软解、resize、PCIe 拷贝和后处理经常比推理本身更先打满。

## 拿 LLaMA-3 70B 在 H100 上算一遍

下面用最典型的自回归 LLM 走一遍完整计算。LLM 推理分成两个性质完全不同的阶段：Prefill 一次性处理整段输入，Decode 一个字一个字往外生成。两段硬件瓶颈不同（Prefill 是 compute-bound，Decode 是 memory-bound），延迟上限（TTFT 和 TPOT）和流量口径（输入和输出 token）也不一样。套进上面的四步框架，就是先合起来过显存这一关，再把「单步耗时 + 延迟与吞吐」分别对 Prefill 和 Decode 各跑一遍，最后把两边的实例数相加。为方便手算，下面的容量统一按十进制（1 GB = 1000 MB）估算。

> **场景设定**
>
> - **模型**：LLaMA-3 70B（稠密模型，BF16）[7]。总参数 $P = 70\text{B}$，稠密模型的活跃参数同样是 70B；共 80 层，GQA 下 8 个 KV 头，每头 128 维，隐藏维度 8192；权重和 KV 均占 2 字节。
> - **业务**：QPS = 10，平均输入 2000 个 token，平均输出 500 个 token。因为输出是逐个长出来的，平均只占一半，显存里每条请求的平均上下文长度按 2000 + 500 ÷ 2 = 2250 个 token 算。
> - **延迟上限**：首字延迟 TTFT ≤ 500 ms，吐字间隔 TPOT ≤ 50 ms（每秒至少 20 个字）。
> - **硬件**：H100 80GB SXM，BF16 稠密峰值 989 TFLOP/s，显存带宽 3350 GB/s [6]；工程利用率按 MFU 50%、MBU 65% 估 [3][5]。

### 先算显存

模型权重本身占 $M_W = 70\text{B} \times 2\ \text{B} = 140\ \text{GB}$。一张 80 GB 的卡显然装不下；两张虽然凑出 160 GB，但扣掉 15% 预留后可用空间只剩 136 GB，加载 140 GB 权重就会 OOM。按 2 的幂次切张量并行，一个实例最少需要 4 张 H100（$N_{\text{TP}} = 4$，总显存 320 GB）。扣除 15% 预留后剩 272 GB，放完权重，留给 KV Cache 的空间是 132 GB。

每个 token 要同时存 K 和 V 两份，单 token 的 KV 占用是：

$$
M_{\text{kv}} = 2 \times n_{\text{layers}} \times n_{\text{kv\_heads}} \times d_{\text{head}} \times b_{\text{kv}} = 2 \times 80 \times 8 \times 128 \times 2\ \text{B} = 327{,}680\ \text{B} \approx 328\ \text{KB}
$$

一条平均 2250 个 token 的请求大概占 0.74 GB，所以一个 4 卡实例在显存上最多能撑 $B_{\text{vram}} = \lfloor 132 / 0.74 \rfloor = 178$ 条并发。

<figure>
  <img img-light src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/memory-light.webp" alt="LLaMA-3 70B BF16 在 2 张和 4 张 H100 上的显存分配对比">
  <img img-dark src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/memory-dark.webp" alt="LLaMA-3 70B BF16 在 2 张和 4 张 H100 上的显存分配对比">
  <figcaption>LLaMA-3 70B BF16 的显存账：2 卡扣掉预留后 OOM，4 卡留出 132 GB 给 KV Cache</figcaption>
</figure>

### 再算 Prefill

Prefill 阶段可以把整段输入拼成大矩阵一次乘完，数据搬进来能复用很多遍，瓶颈在算力。一条请求的线性层计算量大约是：

$$
\text{FLOPs}_{\text{prefill}} \approx 2 \cdot P_{\text{active}} \cdot L_{\text{in}} = 2 \times 70\text{B} \times 2000 = 280\ \text{TFLOPs}
$$

注意力里 $QK^T$ 和乘 $V$ 的二次项是 $2 \cdot n_{\text{layers}} \cdot d \cdot L_{\text{in}}^2 \approx 5.24$ TFLOPs，还不到线性层的 2%，我们这里就忽略不计。

4 张卡的有效算力是 4 × 989 × 0.5 = 1978 TFLOP/s，算完 280 TFLOPs 需要约 142 ms。再加上多卡同步：按 Megatron-LM 的张量并行方式 [8]，每层要做 2 次 AllReduce，80 层共 160 次。每次同步的激活张量是 2000 × 8192 × 2 B ≈ 32.8 MB，Ring AllReduce 下每张卡的收发流量系数是 $2(N - 1)/N = 1.5$，也就是每卡约 49 MB；在单向标称 450 GB/s 的机内 NVLink 上 [6]，按 350 GB/s 有效带宽加启动开销估算，通信耗时大约 30 ms。合起来单条请求的 TTFT 约 172 ms，远在 500 ms 红线以内。

按这个速度，一个实例每 0.172 秒处理 2000 个输入 token，吞吐约 11,628 token/s。而业务每秒会进来 10 × 2000 = 20,000 个输入 token，单是 Prefill 就需要 20,000 ÷ 11,628 ≈ 1.72 个实例；如果独立部署，向上取整是 2 个 TP = 4 实例，共 8 张卡。

### 再算 Decode

到了 Decode 阶段，每一步只吐出一个新 token，却要把整份权重和当前所有并发请求的历史 KV Cache 从显存里完整读一遍。计算单元很快算完，大部分时间在等显存搬数据，瓶颈就从算力换成了带宽。

在并发为 $B$ 时，所有请求共用一份权重，但各自的 KV 要分别读，因此单步读取量是：

$$
\text{Bytes}_{\text{step}} = M_W + B \cdot L_{\text{avg}} \cdot M_{\text{kv}} = 140\ \text{GB} + B \times 0.74\ \text{GB}
$$

因为权重和 KV 均匀切在 4 张卡上，4 张卡的有效显存带宽可以叠加，总共是 4 × 3350 × 0.65 = 8710 GB/s。50 ms 的 TPOT 上限里扣掉通信和调度约 6 ms，剩 44 ms 给显存搬运，最多能搬 8710 × 0.044 ≈ 383 GB。减去 140 GB 权重后，留给 KV 的额度是 243 GB，带宽层面允许的并发上限是 $B_{\text{bw}} = \lfloor 243 / 0.74 \rfloor = 328$ 条。

<!-- TODO(completeness):
1. 补上 Decode `6 ms` 通信和调度开销的来源（160 次 AllReduce 处于 latency-bound，~30–40 μs 启动延迟 × 160）。
2. 补上水位线 `0.7` 的排队论依据（M/M/1 下 1/(1-ρ) 在 0.7 约 3.3x、到 0.8 变 5x）以及 MFU 50% / MBU 65% 的适用区间。
3. 补上长上下文拐点（L_in 多长时 QK^T 二次项反超线性层，以及单请求 KV 撑爆显存的场景）。
4. 单独标出硬件口径避坑：H100 稠密 989 vs 稀疏 1979 TFLOP/s、NVLink 单向 450 vs 双向 900 GB/s、1 GB = 1000 MB 口径。
-->

拿带宽上限 328 和前面的显存上限 178 一比，会发现显存先到顶了。再留 10% 左右的余量应对请求长短波动，实际可以按 $B = 160$ 来跑。代回去验算一下：每步读取 140 + 160 × 0.74 = 258.4 GB，搬运耗时 258.4 ÷ 8710 ≈ 29.7 ms，加上 6 ms 通信，TPOT 约 36 ms，落在 50 ms 内。核对算力，160 个 token 的线性层计算量是 2 × 70B × 160 = 22.4 TFLOPs，算完只要 11.3 ms，远短于 29.7 ms，说明此时确实依然卡在带宽上。

<figure>
  <img img-light src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/tpot-light.webp" alt="4 卡 H100 上 Decode TPOT 与纯计算耗时随并发条数 B 变化的曲线">
  <img img-dark src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/tpot-dark.webp" alt="4 卡 H100 上 Decode TPOT 与纯计算耗时随并发条数 B 变化的曲线">
  <figcaption>4 卡 H100 上 Decode 耗时随并发数 B 的变化：显存在 B = 178 先到顶，远早于带宽上限 328</figcaption>
</figure>

每 36 ms 同时吐出 160 个 token，单实例的 Decode 吞吐大约是 4444 token/s。业务每秒需要输出 10 × 500 = 5000 个 token，因此 Decode 需要 5000 ÷ 4444 ≈ 1.13 个实例，独立部署向上取整也是 2 个实例，8 张卡。

> 也可以用排队论里的 Little's Law [2] 交叉验算一下：每条请求在系统里平均停留 0.172 s + 500 × 0.036 s ≈ 18.2 s。每秒进来 10 条，系统里同时存活的请求数就是 10 × 18.2 = 182 条。一个实例最多按 160 条跑，182 ÷ 160 ≈ 1.14，同样是 2 个实例。

### 合起来看

和前面厨房切菜和炒菜的逻辑相同，Prefill 和 Decode 的工时要相加。如果做 **PD 混布**，同一批卡分时处理两种任务，等效需求是 1.72 + 1.13 = 2.85，至少 3 个实例（12 张卡）；但 Prefill 插队会打断正在生成的 Decode，让吐字一顿一顿的，实际通常要配到 4 个实例（16 张卡）。如果做 **PD 分离** [9]，Prefill 池配 2 个实例（8 张），Decode 池配 2 个实例（8 张），一共也是 16 张，但两边彻底互不干扰；而且流量规模放大以后取整的零头浪费会变小，比如 10 倍流量下就可以精确配成 18 个 Prefill 实例和 12 个 Decode 实例。

<figure>
  <img img-light src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/pd-light.webp" alt="PD 混布与 PD 分离的时间轴对比示意">
  <img img-dark src="/images/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh/pd-dark.webp" alt="PD 混布与 PD 分离的时间轴对比示意">
  <figcaption>PD 混布时 Prefill 会插队打断 Decode；PD 分离后两组卡各跑各的，中间传 KV Cache</figcaption>
</figure>

最后乘上工程余量：16 张 × 峰值 2 倍 ÷ 水位线 0.7 ≈ 45.7 张，按单机 8 卡取整，需要 6 台 8 卡 H100，一共 48 张卡。

## 我们还能用更少的卡吗

48 张 H100 这个数字是按 BF16、稠密模型、纯文本算出来的。实际落地时很少停在这个默认配置上，不过我们只需要改动几个数就能做出新的估算。

最常见的改动是量化到 FP8（权重、激活和 KV Cache 全用 FP8）。H100 的显存带宽本身并不会变，但权重从 140 GB 降到 70 GB（一个实例可以缩到 TP = 2），每个 token 的 KV 也从 328 KB 降到 164 KB，单步搬运量减半，Decode 速度大约翻倍；与此同时，H100 的 FP8 稠密算力也是 BF16 的两倍（1979 TFLOP/s）[6]，Prefill 也快了一倍。合起来，整体需要的卡数大致能减半。

如果换成 MoE 模型，比如总参数 671B、每个 token 激活 37B 且使用 MLA 的 DeepSeek-V3 [10]，显存还是得按总参数 671B 算，因为所有专家都要常驻显存，不过 MLA 把每层 KV 压到 576 维，同等显存能装多得多的并发；Prefill 算力则按活跃参数算，即 $2 \times 37\text{B} \times L_{\text{in}}$。但 Decode 的带宽计算会比较麻烦：单条请求确实只读 37B 权重，但并发一多，不同 token 会被路由到不同专家。每个 token 从 256 个专家里选 8 个，假设路由均匀，$B = 64$ 时就已经有约 87% 的专家被选中（$1 - (1 - 8/256)^{64} \approx 0.87$），大 batch 下单步读取的权重会重新逼近全部参数。这也是大规模 MoE 推理普遍采用专家并行（EP）加注意力数据并行，并把 All-to-All 通信藏在计算后面的原因 [10]。

如果输入从纯文本变成视频多模态（VLM），卡数往往会往另一个方向涨——整笔账从两段变成三段相加：视觉编码（偏算力）、Prefill 和 Decode。视频抽帧后产出的视觉 token 动辄几千上万，很快会把 Prefill 算力和 KV 显存双双吃满，所以大规模多模态服务常把三段拆开各自扩缩容，最前端还得补上 CPU 或 NVDEC 解码视频的成本。

当然，更常见的现实情况是反过来的：卡数锁死的情况下，我们最大能上线多大的模型？理论上还是同一套约束，我们只需要把已知和未知互换：先用显存容量、TTFT 和 TPOT 反解出单实例能扛的参数量上限，再要求 Prefill 和 Decode 在峰值流量下吃掉的总卡数不超过手头的 $N$ 张。不过真到选型时好像也用不着硬解联立方程，毕竟开源模型不是连续变量，我们也很难凭空变出一个什么 23.7B 的模型。先用显存和单步延迟划掉明显跑不动的模型档位，再把剩下的两三个候选档位代回前面的四步算一遍，选算出来不超过 $N$ 张卡的最大那一档就行。

<!-- TODO(ai-infra-deep-dive): 后续学完推理优化与系统部分后，按「改写公式哪一项」补全以下章节（全用行内链接，不用 [1][3] 编号）：

## AI Infra 推理优化全景（按公式变量拆解）

### 1. 显存与搬运量优化（动 M_W、M_dyn、Bytes）
- 权重量化：FP8 (W8A8) vs W4A16 (AWQ/GPTQ) —— 什么时候只省显存和 Decode 带宽、什么时候连 Prefill 算力一起翻倍、反量化开销在哪
- KV Cache 架构压缩：MHA -> GQA -> MLA（低秩潜向量 + 矩阵吸收的代价）
- KV Cache 系统管理：PagedAttention（解决碎片、逼近 B_vram 理论上限）、Prefix Caching / RadixAttention（复用前缀省显存+Prefill）、KV 量化

### 2. 单卡执行效率优化（动 MFU、MBU、T_other）
- FlashAttention (1/2/3)：不省 FLOPs（甚至略增重计算），但把 O(N^2) 中间矩阵留在 SRAM，大幅压低 HBM 读写
- 算子融合 (Kernel Fusion) 与编译：RMSNorm + Residual + RoPE 融合，减少 HBM 往返与 launch 开销
- CUDA Graph：消除 Decode 阶段 CPU 发射 kernel 的 T_other 瓶颈，以及静态 shape / 分桶 padding 的代价

### 3. 突破 Decode 的 Memory-Bound（改写算术强度）
- 投机解码 (Speculative Decoding / EAGLE / MTP)：从 Roofline 角度把「搬一次权重吐 1 字」变成「吐多字」，以及大 batch 下收益衰减的边界

### 4. 多卡并行与通信隐藏（动 N_inst 与 T_comm）
- TP / PP / DP / EP 选型与适用场景对比表（为什么 TP 通常止步单机 8 卡、为什么 MoE 大规模推理需要 EP + Attention DP）
- 通信计算重叠 (Overlap)：micro-batch 乒乓调度，把 T_comm 藏进计算耗时里

### 5. 系统调度与集群架构（解决阶段耦合与排队）
- Continuous Batching：消灭静态批处理的木桶气泡
- Chunked Prefill：切块混跑保 TPOT + 喂饱 Decode 闲置算力
- PD 分离与异构配比：拆池条件、KV 传输对 RDMA 带宽的要求
- 缓存感知路由 (Cache-Aware Routing)：前缀粘性与热点负载均衡的权衡

## 速查表与自用计算脚本
- 一页公式速查 + 常见 GPU（H100 / H20 / L40S / B200）真实口径参数表
- 一段可直接跑的 Python 算卡脚本（输入模型/SLO/QPS 输出显存、TTFT/TPOT 与实例数）
-->

## References

1. Samuel Williams, Andrew Waterman, David Patterson. [Roofline: An Insightful Visual Performance Model for Multicore Architectures](https://doi.org/10.1145/1498765.1498785). Communications of the ACM, 52(4), 2009.
2. John D. C. Little. [A Proof for the Queuing Formula: L = λW](https://doi.org/10.1287/opre.9.3.383). Operations Research, 9(3), 1961.
3. Jacob Austin, Sholto Douglas, Roy Frostig, Anselm Levskaya, Reiner Pope, et al. [How to Scale Your Model](https://jax-ml.github.io/scaling-book/). Google DeepMind.
4. kipply. [Transformer Inference Arithmetic](https://kipp.ly/transformer-inference-arithmetic/).
5. Megha Agarwal, Asfandyar Qureshi, Nikhil Sardana, et al. [LLM Inference Performance Engineering: Best Practices](https://www.databricks.com/blog/llm-inference-performance-engineering-best-practices). Databricks, 2023.
6. NVIDIA. [NVIDIA H100 Tensor Core GPU](https://www.nvidia.com/en-us/data-center/h100/).
7. Meta AI. [The Llama 3 Herd of Models](https://arxiv.org/abs/2407.21783). arXiv:2407.21783, 2024.
8. Mohammad Shoeybi et al. [Megatron-LM: Training Multi-Billion Parameter Language Models Using Model Parallelism](https://arxiv.org/abs/1909.08053). arXiv:1909.08053, 2019.
9. Yinmin Zhong et al. [DistServe: Disaggregating Prefill and Decoding for Goodput-optimized Large Language Model Serving](https://arxiv.org/abs/2401.09670). OSDI 2024.
10. DeepSeek-AI. [DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437). arXiv:2412.19437, 2024. Also [DeepSeek-V3/R1 Inference System Overview](https://github.com/deepseek-ai/open-infra-index).
11. Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun. [Deep Residual Learning for Image Recognition](https://arxiv.org/abs/1512.03385). CVPR 2016.

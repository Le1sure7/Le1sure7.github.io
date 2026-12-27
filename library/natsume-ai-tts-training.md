---
id: natsume-ai-tts-training
title: "夏目蓝语音训练笔记：用日语语料微调 Qwen3-TTS，让它说中文"
date: 2026-12-28
category: 技术
tags: [AIGC, 未审查]
summary: "从 721 条日语样本到第 7 轮中文默认档：语料清洗、双目标 LoRA、版本对比和推理代码。"
---

第 8 轮的声学验证损失比第 7 轮低，最后却选了第 7 轮做中文默认档。原因是：**训练损失衡量的是对日语音频 token 的预测，而使用时想比较的是同一句中文的音色与发音。** 这两个问题需要不同的测试。

这是基于游戏角色夏目蓝的非官方、本地 TTS 实验。本文只记录方法与简化代码，不发布原声、台词、语料或声音权重。复现时请用获准录音，明确标记合成语音，不把生成内容当作真人发言。

## 1. 清洗：先核对字幕，再编码音频

清洗台账从 1,726 条记录开始。先按音量、静音比例、音高、时长和字幕可用性筛选。用日语 ASR 的转写核对字幕，相似度低于 0.92 的剔除；再做 Unicode 归一化、字幕去重、字数与时长比检查，并把指定参考片段留出。阈值只用于这次工程筛选，ASR 也可能误删有效片段。

筛选后用固定种子 731 打乱，721 条进入训练（约 59.9 分钟），50 条进入日语验证（约 4.0 分钟）。这是片段级划分，没按整场戏分组。相邻片段可能很像，严格评估应按场景或录制批次拆分。

音频转单声道并重采样到 24 kHz，去直流偏置，限制峰值和 RMS。用底模配套语音 tokenizer 预编码，得到 [帧数, 16] 的离散码本索引，缓存为 int16。项目脚本按每帧 1,920 个采样点做容差检查，约 80 ms 一帧。这样每轮训练不用再跑一遍音频编码器。

~~~python
# encode.py 核心逻辑，省略批处理与加载。
with torch.inference_mode():
    codes = tokenizer.encode([audio_24k], sr=24000).audio_codes[0]
    assert codes.ndim == 2 and codes.shape[1] == 16
    assert abs(len(audio_24k) / 1920 - codes.shape[0]) < 2
    np.save(output_path, codes.cpu().numpy().astype(np.int16))
~~~

## 2. LoRA：主干预测第一路，辅助分支预测剩余 15 路

底模是 [Qwen3-TTS-12Hz-1.7B-Base](https://github.com/QwenLM/Qwen3-TTS)。用 BF16 加载底模并冻结权重，在 talker 主干和 code predictor 的 q_proj、v_proj、o_proj、down_proj 上加 [LoRA](https://arxiv.org/abs/2106.09685)。实际匹配 132 个线性层，共 4,849,664 个可训练参数。rank=8、alpha=16，增量缩放系数为 2；B 初始化为零，所以一开始不会改变原层的输出。

~~~python
# train.py / extend.py 的等价精简实现。
class LoRALinear(nn.Module):
    def __init__(self, base, rank=8, alpha=16):
        super().__init__()
        self.base = base.requires_grad_(False)
        self.A = nn.Parameter(torch.empty(rank, base.in_features, device=base.weight.device))
        self.B = nn.Parameter(torch.zeros(base.out_features, rank, device=base.weight.device))
        nn.init.kaiming_uniform_(self.A, a=math.sqrt(5))
        self.scale = alpha / rank

    def forward(self, x):
        z = F.linear(x, self.A.to(x.dtype))
        return self.base(x) + self.scale * F.linear(z, self.B.to(x.dtype))
~~~

输入前缀包含文本、日语条件和固定的说话人向量。训练时喂真实的上一帧音频 token，主干预测下一帧第一路码本以及结束 token；文本前缀、填充位置的标签设为 -100，不计入损失。辅助分支用抽样帧的主干隐状态与前序真实码本，预测剩余 15 路。每条训练样本最多随机选 36 帧，验证在 20 个等间距位置取样，避免为每帧都算辅助损失。

~~~python
# 简化后的损失计算；输入嵌入和辅助帧在此前已组装。
h = talker.model(inputs_embeds=inputs, use_cache=False).last_hidden_state
main = F.cross_entropy(
    talker.codec_head(h).flatten(0, 1).float(),
    labels.flatten(), ignore_index=-100,
)
pred = code_predictor.forward_finetune(
    inputs_embeds=aux_inputs, use_cache=False
).logits
extra = F.cross_entropy(pred.flatten(0, 1).float(), sampled_codes[:, 1:].flatten())
loss = main + aux_weight * extra
optimizer.zero_grad(set_to_none=True)
loss.backward()
nn.utils.clip_grad_norm_(lora_parameters, 1.0)
optimizer.step()
~~~

## 3. 从第 3 轮继续，为主干与声学分支分配不同学习率

前 3 轮用 AdamW，辅助损失权重为 0.8。第 4–8 轮从第 3 轮的 A、B 权重开始，**重建 AdamW，不继承优化器状态**。续训辅助损失权重改成 1.25，学习率预热后余弦衰减，主干和声学分支分别乘 0.68 与 1.55。多项设置一起变了，没有做消融，不把结果归功于某一项。

~~~python
# extend.py 的续训调度；step 从 338 继续。
phase = ((epoch - 4) + batch_index / num_batches) / 5
warmup = min(1.0, (step - 338) / 22)
lr = 4e-5 * warmup * (0.2 + 0.4 * (1 + math.cos(math.pi * phase)))
optimizer.param_groups[0]["lr"] = 0.68 * lr
optimizer.param_groups[1]["lr"] = 1.55 * lr
loss = main + 1.25 * extra
~~~

| 轮次 | 累计步数 | 日语验证：首路交叉熵 | 日语验证：其余码本交叉熵 |
| --- | ---: | ---: | ---: |
| 2 | 225 | 1.0289 | 4.5169 |
| 3 | 338 | 1.0208 | 4.5031 |
| 7 | 790 | 1.0226 | 4.4678 |
| 8 | 902 | 1.0237 | 4.4650 |

每轮保存 FP16 的低秩张量为 safetensors，单份约 9.7 MB，不覆盖底模。第 8 轮的辅助损失更低，但主损失并没有同步下降。

## 4. 为什么中文选第 7 轮

没有拿配对的中文录音训练。推理时输入新的中文文本，指定中文语言条件，利用底模的普通话能力；LoRA 和说话人参考负责调整声音表现。对同一批句子分别合成，用两组各 12 条中文比较第 2、7、8 轮。音色分是说话人嵌入与参考向量的点积代理分；文字匹配分来自 ASR 转写与输入的字符串匹配，不是人工打分，也不是一减字错率。

| 版本 | 音色分 A / B | 文字匹配 A / B |
| --- | ---: | ---: |
| 第 2 轮 | 0.7461 / 0.7478 | 0.9608 / 0.9941 |
| 第 7 轮 | 0.7567 / 0.7588 | 0.9697 / 1.0000 |
| 第 8 轮 | 0.7415 / 0.7394 | 0.9756 / 1.0000 |

第 7 轮在两组的音色代理分都高于原标准档，第 8 轮的文字匹配仍然不错。部署选择第 7 轮，是这批小样本上的取舍，不是「一定更像」的证明。更扎实的下一步是用从未参与选档的句子做等音量盲听，把音色、清晰度、停顿和自然度分开评。

## 5. 推理和回退

控制台以第 7 轮作为中文默认，日语自动回退原标准档（第 2 轮）；旧的标准档和加强档仍可手动切换。权重只在内存中合并，切换时要从未合并的底模权重出发，避免在旧增量上反复叠加。

~~~python
# worker.py / adapter.py 的路由和内存合并，省略权重加载。
def effective_model(language, preset):
    if language == "ja" and preset == "zh7":
        return "standard"
    return preset

@torch.no_grad()
def merge_into_(weight, base_weight, A, B, strength=1.0):
    a = A.to(weight.device, torch.float32)
    b = B.to(weight.device, torch.float32)
    weight.copy_(base_weight.float() + 2.0 * strength * (b @ a))
~~~

本地用五条合成请求检查了新中文档、两个旧档和日语回退。RTX 5080 上，一次预热后的中文请求生成约 2.95 秒音频，用时约 0.75 秒；同轮首次中文请求约 8.58 秒。这只是本地请求到 WAV 返回的单次实测，不含 QQ 上传、发送或网络延迟，也不代表平均延迟。

这次值得保留的是三套不同的证据：**日语验证损失看训练，固定中文句子看跨语言表现，独立盲听看人耳判断。** 它们不必选出同一轮，更不该只看最后一个 checkpoint。

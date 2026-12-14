// /research/a-line 与 /research/b-line 两个子卷的正文文案：中英两份，逐键对应。
//
// 为什么内联而不进 messages/*.json：这些句子只在这两卷出现，且每句都紧贴版式位置
// （子卷页眉、边注、小节标题与说明、表头与 caption、徽标、图注、脚注、aria-label）。
// 等别的页要复用时再迁进 messages/；待迁键名见交付说明。
//
// 规则：
// - 不写数字：页面上的数字一律经 lib/claims 的 getClaim / formatClaim / unitLabel 输出；
//   句子里需要嵌数字时写成 `{key}` 占位符，由调用方用 fillCopyTemplate / splitCopyTemplate 填充。
// - 不留中文在 en 里；
// - 术语沿用站内既有译法（与 content/*.json 的英文一致）：卷 = volume、子卷 = sub-volume、
//   前置条件 = precondition、响应性 = responsiveness、零模型 = null model、操作点 = operating point、
//   契约覆盖 = contract coverage、契约 = contract、口径 = scope、可识别性 = identifiability、
//   阴性结果 = negative result、审计 = audit、检查点 = checkpoint、家族 = family、
//   受控扰动 = controlled perturbation、人类天花板 = human ceiling、外部零样本 = external zero-shot、
//   读出探针 = readout probe、静默失败 = silent failure、预注册判据 = pre-registered criteria。
import type { Locale } from '@/lib/i18n/config';

/** 一条边注：术语 + 正文。 */
export interface CopyNote {
  term: string;
  body: string;
}

/** 页内目录的一项：锚点 + 标签。 */
export interface CopyTocItem {
  id: string;
  label: string;
}

/** 两个子卷共用的页面外壳文案。 */
export interface LinesCommonCopy {
  /** 路由不认识 line 段时的 <title>。 */
  notFoundTitle: string;
  /** 页眉「第 … 卷 · 子卷 …」的三段：数字由页面用 label-num 单独排。 */
  volumePrefix: string;
  /** zh 是「卷」；英文句法里没有量词，en 留空串，页面按长度判断是否输出。 */
  volumeSuffix: string;
  subPrefix: string;
  /** 页眉裁决章：本卷自成一份。 */
  selfContainedStamp: string;
  /** 阴性结果卷的裁决章。 */
  negativeStamp: string;
  /** 结论条的小标签。 */
  thesisTerm: string;
  /** 边注栏标题。 */
  asideTitle: string;
  /** 边注里的「相关卷宗」。 */
  relatedTitle: string;
  /** 边注栏里页内目录的标签，同时是 nav 的可读名称。 */
  tocLabel: string;
  /** 出处前缀：后接 content 里的 source 字段。 */
  sourcePrefix: string;
}

/** 子卷页眉：卷名、元信息、页内目录与边注。 */
export interface LineHeaderCopy {
  /** OG 卡左上角的小标签。 */
  kicker: string;
  /** 面包屑最后一级。 */
  navLabel: string;
  /** 页面 h1。 */
  title: string;
  /** <title> / OG 标题：带父卷，便于在分享卡片上定位。 */
  metaTitle: string;
  description: string;
  /** 这一卷回答什么：一句话，不重复 h1。 */
  question: string;
  /** 本页结论：先给答案再给证据。 */
  thesis: string;
  toc: readonly CopyTocItem[];
  aside: readonly CopyNote[];
}

/** A 线深潜：页眉 + 九个章节的正文文案。 */
export interface ALineCopy extends LineHeaderCopy {
  checkpoints: {
    /** 六个检查点在矩阵中的角色。 */
    role: string;
    caption: string;
    columns: readonly [string, string, string];
  };
  matrix: {
    eyebrow: string;
    title: string;
    description: string;
    notes: {
      checkpoints: string;
      families: string;
      crossmodal: string;
    };
    statLabel: string;
    statNote: string;
    /** 占位符：{crossmodal} {local}。 */
    crossmodalBody: string;
  };
  datasets: {
    eyebrow: string;
    title: string;
    description: string;
    chartAria: string;
    /** 三层数据各自在条形对比里的行标签。 */
    bars: {
      nih: string;
      padchest: string;
      openi: string;
    };
  };
  ledger: {
    eyebrow: string;
    title: string;
    description: string;
    ariaLabel: string;
    /** Waterfall 的可读描述模板（client 组件，只能传字符串）：{ariaLabel} {n} {label} {value}。 */
    descriptionTemplate: string;
  };
  reversals: {
    eyebrow: string;
    title: string;
    description: string;
  };
  silent: {
    eyebrow: string;
    title: string;
    description: string;
    chart: {
      ariaLabel: string;
      xLabel: string;
      yLabel: string;
      series: string;
      noise: string;
      resolution: string;
      reference: string;
    };
    cards: {
      noiseTitle: string;
      resolutionTitle: string;
      ratioTitle: string;
      noiseNote: string;
      resolutionNote: string;
      ratioNote: string;
    };
  };
  probe: {
    eyebrow: string;
    title: string;
    description: string;
    probeTitle: string;
    probeSubtitle: string;
    probeAria: string;
    promptedTitle: string;
    promptedSubtitle: string;
    promptedAria: string;
    /** 占位符：{dense} {lo} {hi}。 */
    baselineBody: string;
  };
  geometry: {
    eyebrow: string;
    title: string;
    description: string;
    /** 占位符：{images}。 */
    caption: string;
    columns: readonly [string, string, string];
    /** 占位符：{sweep} {images} {iLo} {iHi} {qLo} {qHi}。 */
    body: string;
  };
  negative: {
    eyebrow: string;
    title: string;
    description: string;
    stamp: string;
    stampNote: string;
    cardTitle: string;
    coverageNote: string;
    gainNote: string;
    body: string;
  };
  figures: {
    eyebrow: string;
    title: string;
    description: string;
  };
}

/** B 线深潜：页眉 + 九个章节的正文文案（含影像叠加对比器）。 */
export interface BLineCopy extends LineHeaderCopy {
  dataset: {
    eyebrow: string;
    title: string;
    description: string;
    notes: {
      publicImages: string;
      dedup: string;
      patients: string;
      /** 占位符：{readers}。 */
      readers: string;
    };
    /** 占位符：{doc} {dedup} {gap}。 */
    bodyGap: string;
    /** 占位符：{doc} {dedup}。 */
    bodyNoGap: string;
  };
  design: {
    eyebrow: string;
    title: string;
    description: string;
    caption: string;
    columns: readonly [string, string];
    rows: {
      foldsSeedsArch: string;
      independentRuns: string;
      epochs: string;
      learningRate: string;
      batchSize: string;
      emaDecay: string;
      patchSize: string;
      tta: string;
      totalHours: string;
      gpu: string;
      cpu: string;
      ram: string;
    };
    /** 占位符：{images} {patients}。 */
    body: string;
  };
  results: {
    eyebrow: string;
    title: string;
    description: string;
    diceTitle: string;
    diceSubtitle: string;
    diceAria: string;
    ceilingTitle: string;
    ceilingSubtitle: string;
    ceilingAria: string;
    labels: {
      image: string;
      patient: string;
      human: string;
    };
    caption: string;
    columns: readonly [string, string, string];
  };
  verdict: {
    title: string;
    description: string;
    criteria: Record<'C1' | 'C2' | 'C3', { name: string; criterion: string }>;
    thresholdLabel: string;
    observedLabel: string;
    /** 占位符：{lo} {hi}。 */
    intervalBody: string;
    negativeStamp: string;
    negativeNote: string;
    cardTitle: string;
    /** 占位符：{gain} {lo} {hi} {p}。 */
    body: string;
    note: string;
  };
  spearman: {
    eyebrow: string;
    title: string;
    description: string;
    ariaLabel: string;
    negativeDirection: string;
    positiveDirection: string;
  };
  ceiling: {
    eyebrow: string;
    title: string;
    description: string;
    ariaLabel: string;
    labels: {
      pairwise: string;
      crossRater: string;
      icc: string;
      sixReading: string;
      human: string;
      imageCeiling: string;
    };
    referenceLabel: string;
    /** 占位符：{image} {patient} {human}。 */
    body: string;
  };
  external: {
    eyebrow: string;
    title: string;
    description: string;
    notes: {
      cases: string;
      /** 占位符：{sd}。 */
      dice: string;
      hd95: string;
      instanceF1: string;
    };
  };
  layers: {
    eyebrow: string;
    title: string;
    description: string;
    tabListAria: string;
    viewModes: Record<'overlay' | 'original' | 'mask', string>;
    failed: string;
    loading: string;
    /** 占位符：{stem} {view}。 */
    canvasTemplate: string;
    glandOpacity: string;
    eyelidOpacity: string;
    selectCase: string;
    caution: string;
    cautionNote: string;
  };
  figures: {
    eyebrow: string;
    title: string;
    description: string;
  };
}

/** 两卷共用的文案对象：common 是页面外壳，a / b 分别对应两个子卷。 */
export interface LinesCopy {
  common: LinesCommonCopy;
  a: ALineCopy;
  b: BLineCopy;
}

const ZH: LinesCopy = {
  common: {
    notFoundTitle: '找不到这一页',
    volumePrefix: '第',
    volumeSuffix: '卷',
    subPrefix: '· 子卷',
    selfContainedStamp: '本卷自成一份',
    negativeStamp: '阴性结果',
    thesisTerm: '本页结论',
    asideTitle: '边注',
    relatedTitle: '相关卷宗',
    tocLabel: '本卷小节',
    sourcePrefix: '出处：',
  },
  a: {
    kicker: 'A 线',
    navLabel: 'A 线',
    title: '医学 VLM 评测的可识别性',
    metaTitle: 'A 线 · 医学 VLM 评测的可识别性',
    description:
      '四项前置条件与四个反转：把「模型不看图」「模型更鲁棒」「量化损害能力」这些结论逐一放回测量系统里检验。',
    question:
      '把「模型不看图」「模型更鲁棒」「量化损害能力」这些结论逐一放回测量系统里检验。四项前置条件缺一不可，缺一条结论就会被反转。',
    thesis: '四条结论都能被前置条件反转；选择性信任框架按阴性结果公开。',
    toc: [
      { id: 'matrix', label: '主矩阵' },
      { id: 'datasets', label: '三层数据' },
      { id: 'ledger', label: '调用台账' },
      { id: 'reversals', label: '四个反转' },
      { id: 'silent-failure', label: '静默失败' },
      { id: 'probe', label: '读出探针' },
      { id: 'geometry', label: '几何 sweep' },
      { id: 'negative', label: '阴性结果' },
      { id: 'figures', label: '相关图表' },
    ],
    aside: [
      {
        term: '口径',
        body: '「六个检查点」只指 CXR 主矩阵；LLaVA-Med 是仅做报告生成的第七模型，不进模式合规矩阵。',
      },
      {
        term: '验证范围',
        body: '四项反转里两项全六模型验证、两项部分检查点验证，不得声称四项全部复制。',
      },
      {
        term: '读法',
        body: '先看主矩阵与四个反转，再看静默失败象限；阴性结果必须与四个反转一起读。',
      },
    ],
    checkpoints: {
      role: '开源检查点',
      caption: '主矩阵检查点与家族分布（六个开源检查点）',
      columns: ['模型', '家族', '在矩阵中的角色'],
    },
    matrix: {
      eyebrow: '主矩阵',
      title: '六个检查点，四个家族',
      description:
        '主矩阵只覆盖 CXR 方向的六个开源检查点，四个家族各自独立；矩阵之外还有两个容易被并进来的数字。',
      notes: {
        checkpoints: '仅指 CXR 主矩阵',
        families: 'MedGemma 与 Qwen 各两席，InternVL、CheXagent 各一席',
        crossmodal: '三个本地检查点加一个中继，不是六个',
      },
      statLabel: 'clean 宏 AUROC 区间',
      statNote: '上界仍低于监督基线',
      crossmodalBody:
        '第七模型 LLaVA-Med 只做报告生成，不参与模式合规矩阵；跨模态复制覆盖 {crossmodal}（{local}，另加一个中继）。',
    },
    datasets: {
      eyebrow: '三层数据',
      title: 'NIH / PadChest / Open-i 各承担一个反转',
      description:
        'NIH 做退化网格，PadChest 做响应性反转，Open-i 做零模型反转；三层规模不同，不能互相换算。',
      chartAria: '三层数据集的研究数',
      bars: {
        nih: 'NIH ChestX-ray14',
        padchest: 'PadChest 跨院',
        openi: 'Open-i 报告生成',
      },
    },
    ledger: {
      eyebrow: '调用台账',
      title: '逐级展开：交付单元数与请求数必须分列',
      description: '每一级同时给累计值与增量。只报其中一个，就会把「做了多少」说错一个量级。',
      ariaLabel: 'A 线调用台账瀑布',
      descriptionTemplate: '{ariaLabel}：共 {n} 级；最高一级 {label} {value}',
    },
    reversals: {
      eyebrow: '四个反转',
      title: '四个结论，与检查之后的结论',
      description: '两项全六模型验证、两项仅部分检查点验证——不得声称四项全部复制。',
    },
    silent: {
      eyebrow: '静默失败象限',
      title: '损伤大而几乎不被察觉',
      description:
        '噪声与分辨率造成的损伤相当，但模型自身「察觉」退化的 marker 触发率相差两个数量级——落在左下角的就是静默失败。',
      chart: {
        ariaLabel: '静默失败象限散点图',
        xLabel: 'marker 触发率（%）',
        yLabel: '损伤 Δ 阳性召回（pp）',
        series: '退化条件',
        noise: '噪声',
        resolution: '分辨率',
        reference: '噪声触发率',
      },
      cards: {
        noiseTitle: '噪声',
        resolutionTitle: '分辨率',
        ratioTitle: '两者触发率倍数差',
        noiseNote: '触发率仅',
        resolutionNote: '触发率',
        ratioNote: '损伤接近，察觉程度差两个数量级',
      },
    },
    probe: {
      eyebrow: '读出探针 vs 零样本提示',
      title: '标签信息在表征里，零样本读不出来',
      description:
        '冻结视觉塔加逻辑回归探针的宏 AUROC 明显高于零样本提示读出；两种读出的排序并不一致，不能当降序抄。',
      probeTitle: '冻结编码器探针',
      probeSubtitle: '患者分组五折交叉验证',
      probeAria: '探针宏 AUROC',
      promptedTitle: '零样本提示读出',
      promptedSubtitle: '同一模型，不训练探针',
      promptedAria: '零样本提示读出宏 AUROC',
      baselineBody:
        '监督基线 DenseNet-121 为 {dense}，高于全部 VLM 提示读出（区间 {lo}–{hi}）。',
    },
    geometry: {
      eyebrow: '几何 sweep',
      title: '长边一变，噪声敏感度排序就翻转',
      description:
        '长边取最小档时 InternVL3.5 更敏感，取最大档时 Qwen3-VL 更敏感；排序翻转发生在最大档，不在中间档。',
      caption: '几何 sweep 三档长边下的噪声 P1（两个模型 × 每档 {images} NIH 图）',
      columns: ['长边', 'InternVL3.5 噪声 P1', 'Qwen3-VL 噪声 P1'],
      body:
        '几何对照共 {sweep}，在同样 {images} 上进行。clean AUROC 区间：InternVL3.5 {iLo}–{iHi}，Qwen3-VL {qLo}–{qHi}。',
    },
    negative: {
      eyebrow: '阴性结果',
      title: '选择性信任框架未通过验证',
      description:
        '按预声明的风险预算报告实际覆盖率，而不是报告「加入风险信号后看起来更好」；结论阴性、按原样公开。',
      stamp: '未通过验证',
      stampNote: '按原样公开 · 不弱化为「部分有效」',
      cardTitle: '覆盖率上界与误差排序增益都不支持自动判读',
      coverageNote: '风险预算内的覆盖率上界',
      gainNote: '复合风险信号对误差排序的 AUROC 增益上界',
      body: '这条结论必须和四个反转一起读：反转说明「只报一个指标会被反转」，阴性结果说明「补齐前置条件之后，框架本身仍然不成立」。两者不互相抵消。',
    },
    figures: {
      eyebrow: '相关图表',
      title: '主论文七张图',
      description: '每张图都给出图注与出处；点击可放大，PDF 版本可下载。',
    },
  },
  b: {
    kicker: 'B 线',
    navLabel: 'B 线',
    title: '睑板腺分割的决策对齐评测',
    metaTitle: 'B 线 · 睑板腺分割的决策对齐评测',
    description:
      '把分割指标与临床分级正确性解耦，受控误差注入加指标审计加预注册训练干预。结论是阴性结果：H0 不被拒绝。',
    question:
      '把分割指标与临床分级正确性解耦，用受控误差注入、指标审计与预注册训练干预检验「分割更好是否等于分级更准」。',
    thesis: 'C1、C3 未过预注册判据，C2 通过，H0 不被拒绝。',
    toc: [
      { id: 'dataset', label: '数据集画像' },
      { id: 'design', label: '实验设计' },
      { id: 'results', label: '四架构结果' },
      { id: 'verdict', label: '预注册判据' },
      { id: 'spearman', label: '跨 run 相关性' },
      { id: 'ceiling', label: '人类天花板' },
      { id: 'external', label: '外部零样本' },
      { id: 'layers', label: '影像三层' },
      { id: 'figures', label: '相关图表' },
    ],
    aside: [
      {
        term: '口径',
        body: 'HD95 单位是像素（px），未做物理标定，不能读成毫米；Dice 与 HD95 都只是分割层面的指标。',
      },
      {
        term: '预注册',
        body: '三条判据在训练前声明并在代码里硬编码，结果出来后不再修改；只读 C2 会得出相反结论。',
      },
      {
        term: '阴性结果',
        body: 'C1 FAIL / C2 PASS / C3 FAIL，干预在预注册判据层面没有通过，按原样公开。',
      },
    ],
    dataset: {
      eyebrow: 'MGD-1K 数据集',
      title: '公开标称规模与去重后规模不同',
      description:
        '公开标称规模、去重后病例与患者编号是三套口径，不能互相替代；患者编号是全篇最未核实的假设。',
      notes: {
        publicImages: '数据集标称规模',
        dedup: '按数值研究编号去重',
        patients: '文档标称值另计，两者差异无法核实',
        readers: '{readers}；数据集自带参考标准，不是本项目实施的判读',
      },
      bodyGap:
        '数据集文档标称 {doc}，去重后得到 {dedup}，两者相差 {gap}；论文把这条差异明确标注为「无法核实」，不当作已经解决的清洗问题。',
      bodyNoGap:
        '数据集文档标称 {doc}，去重后得到 {dedup}；论文把这条差异明确标注为「无法核实」，不当作已经解决的清洗问题。',
    },
    design: {
      eyebrow: '实验设计',
      title: '独立训练的统一配方',
      description:
        '四次架构、折与种子全部走同一套超参；患者级划分避免同患者跨折泄漏，预注册判据在代码里硬编码，结果出来之后不再修改。',
      caption: '训练与评测配方（四次架构 × 折 × 种子共用同一套超参）',
      columns: ['项目', '取值'],
      rows: {
        foldsSeedsArch: '折数 × 种子 × 架构',
        independentRuns: '独立训练次数',
        epochs: '训练轮数',
        learningRate: '学习率',
        batchSize: '批大小',
        emaDecay: 'EMA 衰减',
        patchSize: '训练分块',
        tta: '测试时增强',
        totalHours: '合计时长',
        gpu: 'GPU',
        cpu: 'CPU',
        ram: '内存',
      },
      body: '患者级划分共 {images}，涉及 {patients}。',
    },
    results: {
      eyebrow: '四架构主结果',
      title: 'Dice 最高不等于决策最优',
      description: 'Dice 与 HD95 只是分割层面的指标；HD95 单位是像素、未做物理标定，不能读成毫米。',
      diceTitle: '患者级 Dice',
      diceSubtitle: '四架构，同一套训练配方',
      diceAria: '四架构患者级 Dice',
      ceilingTitle: '单标量通道 QWK 上限',
      ceilingSubtitle: '掩膜完美、切点在同一数据上拟合到最优时的信息上限',
      ceilingAria: '单标量通道 QWK 上限',
      labels: {
        image: '图像级',
        patient: '患者级',
        human: '人-人天花板',
      },
      caption: '四架构 Dice 与 HD95 双指标（HD95 单位 px，未做物理标定）',
      columns: ['架构', '患者级 Dice', '患者级 HD95（px）'],
    },
    verdict: {
      title: '预注册判据裁决：C1 FAIL / C2 PASS / C3 FAIL',
      description:
        '判据在训练前声明并在代码中硬编码，结果出来之后不再修改。三条判据的裁决必须一起读：只读 C2 会得出「干预有效」的相反结论。',
      criteria: {
        C1: {
          name: '决策 QWK 提升',
          criterion: '决策 QWK 提升达到预注册阈值，且患者级配对 bootstrap 95% 置信区间不跨过零点（不含 0）',
        },
        C2: {
          name: 'Dice 不下降',
          criterion: 'Dice 下降不超过预注册上限',
        },
        C3: {
          name: 'flip 率下降',
          criterion: 'flip 率下降达到预注册下限',
        },
      },
      thresholdLabel: '阈值',
      observedLabel: '实测',
      intervalBody: '置信区间 [{lo}, {hi}]，跨过零点。',
      negativeStamp: 'H0 不被拒绝',
      negativeNote: '阴性结果 · 按原样公开',
      cardTitle: '决策对齐训练干预未通过预注册判据',
      body: 'C1 实测 ΔQWK 未达阈值且置信区间跨过零点；C3 实测 flip 率下降幅度未达阈值。QWK 增益只在 UNet 上显著（{gain}，置信区间 [{lo}, {hi}]，p = {p}）。',
      note: '因此不得宣称该干预在所有架构上都带来 QWK 提升；这条干预在预注册判据层面没有通过。',
    },
    spearman: {
      eyebrow: '跨 run 相关性',
      title: 'Dice 是最弱的模型选择指标',
      description:
        '与决策 QWK 的跨 run Spearman 相关性：dropout-ratio error 最强但方向为负，clDice 高于 Dice。',
      ariaLabel: '跨 run Spearman 相关性绝对值',
      negativeDirection: '方向为负',
      positiveDirection: '方向为正',
    },
    ceiling: {
      eyebrow: '人类天花板',
      title: '专家一致性决定模型 QWK 的参照上限',
      description:
        'Meiboscore 是数据集自带的六轮专家分级参考标准，不是本项目实施的判读；六次判读合并后的平均 QWK 不能与单次人-人一致性比较。',
      ariaLabel: '专家一致性与天花板',
      labels: {
        pairwise: 'pairwise QWK',
        crossRater: 'cross-rater QWK',
        icc: '专家一致性 ICC',
        sixReading: '六轮判读平均',
        human: '人-人天花板',
        imageCeiling: '单标量通道上限（图像级）',
      },
      referenceLabel: '人-人天花板',
      body: '单标量通道的信息上限（图像级 {image}、患者级 {patient}）低于人-人天花板 {human}。这说明「把掩膜做得更准」这条路径本身有上限，不能靠分割指标替代分级正确性。',
    },
    external: {
      eyebrow: '外部零样本',
      title: 'CAMG 外部队列：实例级检出几乎失效',
      description:
        '外部队列不在训练分布内；Dice 的离散度远大于内部评测，实例级 F1 说明「检出几个腺体」这件事在外部几乎不成立。',
      notes: {
        cases: '外部验证集，非训练分布',
        dice: '标准差 {sd}，离散度远大于内部',
        hd95: '单位是像素，未做物理标定',
        instanceF1: '实例级检出几乎失效',
      },
    },
    layers: {
      eyebrow: '影像三层',
      title: '原图 / 腺体掩膜 / 眼睑掩膜',
      description:
        '拖动滑块改变两层掩膜的不透明度，或在「叠加 / 原图 / 掩膜」之间切换；影像层全部来自公开数据集，落地文件的哈希与源文件哈希不同。',
      tabListAria: '查看方式',
      viewModes: {
        overlay: '叠加',
        original: '原图',
        mask: '掩膜',
      },
      failed: '这一例的影像层没能加载，请换一例再试。',
      loading: '影像层载入中…',
      canvasTemplate: '{stem} 的{view}视图',
      glandOpacity: '腺体掩膜不透明度',
      eyelidOpacity: '眼睑掩膜不透明度',
      selectCase: '选择病例',
      caution: '注意',
      cautionNote: '影像层的 sha256 记录的是落地文件哈希（JPG 被重编码过），与源文件哈希不同。',
    },
    figures: {
      eyebrow: '相关图表',
      title: '睑板腺篇与临床工作流设想',
      description:
        '定性对比图给出四类案例；翻转率曲线说明翻转率是决策层面的指标，与 Dice 不同源。临床工作流图是方法学设想，不是已实施的部署。',
    },
  },
};

const EN: LinesCopy = {
  common: {
    notFoundTitle: 'Page not found',
    volumePrefix: 'Volume',
    volumeSuffix: '',
    subPrefix: '· Sub-volume',
    selfContainedStamp: 'Self-contained volume',
    negativeStamp: 'Negative result',
    thesisTerm: "This page's conclusion",
    asideTitle: 'Marginalia',
    relatedTitle: 'Related volumes',
    tocLabel: 'On this page',
    sourcePrefix: 'Source: ',
  },
  a: {
    kicker: 'Line A',
    navLabel: 'Line A',
    title: 'Identifiability of medical VLM evaluation',
    metaTitle: 'Line A · Identifiability of medical VLM evaluation',
    description:
      'Four preconditions and four reversals: each conclusion — “the model does not look at the image”, “the model is more robust”, “quantisation damages capability” — is put back into the measurement system and tested one by one.',
    question:
      'Each conclusion — “the model does not look at the image”, “the model is more robust”, “quantisation damages capability” — is put back into the measurement system and tested. All four preconditions are required; omit one and the conclusion reverses.',
    thesis:
      'All four conclusions can be reversed by a precondition; the selective-trust framework is published as a negative result.',
    toc: [
      { id: 'matrix', label: 'Main matrix' },
      { id: 'datasets', label: 'Three data layers' },
      { id: 'ledger', label: 'Call ledger' },
      { id: 'reversals', label: 'Four reversals' },
      { id: 'silent-failure', label: 'Silent failure' },
      { id: 'probe', label: 'Readout probe' },
      { id: 'geometry', label: 'Geometry sweep' },
      { id: 'negative', label: 'Negative result' },
      { id: 'figures', label: 'Related figures' },
    ],
    aside: [
      {
        term: 'Scope',
        body: 'The “six checkpoints” refer only to the CXR main matrix; LLaVA-Med is a seventh model used for report generation only and does not enter the modality-compliance matrix.',
      },
      {
        term: 'Validation scope',
        body: 'Of the four reversals, two are validated across all six models and two only on some checkpoints; the claim that all four are replicated must not be made.',
      },
      {
        term: 'How to read',
        body: 'Read the main matrix and the four reversals first, then the silent-failure quadrant; the negative result must be read together with the four reversals.',
      },
    ],
    checkpoints: {
      role: 'Open-weight checkpoint',
      caption: 'Checkpoints and family distribution in the main matrix (six open-weight checkpoints)',
      columns: ['Model', 'Family', 'Role in the matrix'],
    },
    matrix: {
      eyebrow: 'Main matrix',
      title: 'Six checkpoints, four families',
      description:
        'The main matrix covers only the six open-weight checkpoints in the CXR direction, and the four families are independent; outside the matrix there are two further numbers that are easily counted in by mistake.',
      notes: {
        checkpoints: 'CXR main matrix only',
        families: 'Two seats each for MedGemma and Qwen, one each for InternVL and CheXagent',
        crossmodal: 'Three local checkpoints plus one relayed access, not six',
      },
      statLabel: 'Clean macro-AUROC range',
      statNote: 'Even the upper bound stays below the supervised baseline',
      crossmodalBody:
        'The seventh model, LLaVA-Med, is used for report generation only and is not part of the modality-compliance matrix; cross-modal replication covers {crossmodal} ({local}, plus one relayed access).',
    },
    datasets: {
      eyebrow: 'Three data layers',
      title: 'NIH, PadChest and Open-i each carry one reversal',
      description:
        'NIH provides the degradation grid, PadChest the responsiveness reversal and Open-i the null-model reversal; the three layers differ in scale and cannot be converted into one another.',
      chartAria: 'Study counts of the three data layers',
      bars: {
        nih: 'NIH ChestX-ray14',
        padchest: 'PadChest cross-hospital',
        openi: 'Open-i report generation',
      },
    },
    ledger: {
      eyebrow: 'Call ledger',
      title: 'Level by level: delivered units and request counts must be listed separately',
      description:
        'Each level reports both the cumulative value and the increment. Reporting only one of them misstates “how much was done” by an order of magnitude.',
      ariaLabel: 'Line A call-ledger waterfall',
      descriptionTemplate: '{ariaLabel}: {n} levels; the highest is {label} at {value}',
    },
    reversals: {
      eyebrow: 'Four reversals',
      title: 'Four conclusions, and the conclusions after checking',
      description:
        'Two are validated across all six models and two only on some checkpoints — the claim that all four are replicated must not be made.',
    },
    silent: {
      eyebrow: 'Silent-failure quadrant',
      title: 'Large damage, almost no notice taken',
      description:
        'Noise and resolution cause comparable damage, yet the trigger rate of the marker by which the model itself “notices” degradation differs by two orders of magnitude — whatever falls in the lower-left corner is a silent failure.',
      chart: {
        ariaLabel: 'Silent-failure quadrant scatter plot',
        xLabel: 'Marker trigger rate (%)',
        yLabel: 'Damage Δ positive recall (pp)',
        series: 'Degradation condition',
        noise: 'Noise',
        resolution: 'Resolution',
        reference: 'Noise trigger rate',
      },
      cards: {
        noiseTitle: 'Noise',
        resolutionTitle: 'Resolution',
        ratioTitle: 'Trigger-rate ratio between the two',
        noiseNote: 'Trigger rate only',
        resolutionNote: 'Trigger rate',
        ratioNote: 'Comparable damage, awareness two orders of magnitude apart',
      },
    },
    probe: {
      eyebrow: 'Readout probe vs zero-shot prompting',
      title: 'The label information is in the representation; zero-shot prompting cannot read it',
      description:
        'A frozen vision tower with a logistic-regression probe scores clearly higher macro AUROC than zero-shot prompted readout; the two readouts are not ranked consistently, so neither ordering can be copied over as a descending list.',
      probeTitle: 'Frozen-encoder probe',
      probeSubtitle: 'Five-fold cross-validation grouped by patient',
      probeAria: 'Probe macro AUROC',
      promptedTitle: 'Zero-shot prompted readout',
      promptedSubtitle: 'Same model, no probe training',
      promptedAria: 'Zero-shot prompted-readout macro AUROC',
      baselineBody:
        'The supervised baseline DenseNet-121 reaches {dense}, above every VLM prompted readout (range {lo}–{hi}).',
    },
    geometry: {
      eyebrow: 'Geometry sweep',
      title: 'Change the long edge and the noise-sensitivity ranking flips',
      description:
        'At the smallest long-edge setting InternVL3.5 is more sensitive, at the largest setting Qwen3-VL is; the flip happens at the largest setting, not at the middle one.',
      caption: 'Noise P1 at three long-edge settings in the geometry sweep (two models × {images} NIH images per setting)',
      columns: ['Long edge', 'InternVL3.5 noise P1', 'Qwen3-VL noise P1'],
      body:
        'The geometry comparison uses {sweep}, run on the same {images}. Clean AUROC range: InternVL3.5 {iLo}–{iHi}; Qwen3-VL {qLo}–{qHi}.',
    },
    negative: {
      eyebrow: 'Negative result',
      title: 'The selective-trust framework fails validation',
      description:
        'Coverage is reported against the pre-declared risk budget rather than as “it looks better once a risk signal is added”; the conclusion is negative and published as is.',
      stamp: 'Fails validation',
      stampNote: 'Published as is · not softened into “partly effective”',
      cardTitle: 'Neither the coverage ceiling nor the error-ranking gain supports automated reads',
      coverageNote: 'Coverage ceiling within the risk budget',
      gainNote: 'AUROC gain ceiling of the composite risk signal for error ranking',
      body: 'This conclusion must be read together with the four reversals: the reversals show that reporting a single metric gets reversed, and the negative result shows that the framework still does not hold once the preconditions are filled in. The two do not cancel each other out.',
    },
    figures: {
      eyebrow: 'Related figures',
      title: 'Seven figures from the main paper',
      description:
        'Every figure comes with a caption and a source; click to enlarge, and a PDF version is available for download.',
    },
  },
  b: {
    kicker: 'Line B',
    navLabel: 'Line B',
    title: 'Decision-alignment evaluation of meibomian gland segmentation',
    metaTitle: 'Line B · Decision-alignment evaluation of meibomian gland segmentation',
    description:
      'Decouple segmentation metrics from clinical-grading correctness through controlled error injection, metric auditing and a pre-registered training intervention. The conclusion is a negative result: H0 is not rejected.',
    question:
      'Decouple segmentation metrics from clinical-grading correctness, and use controlled error injection, metric auditing and a pre-registered training intervention to test whether “better segmentation means more accurate grading”.',
    thesis: 'C1 and C3 fail the pre-registered criteria, C2 passes, and H0 is not rejected.',
    toc: [
      { id: 'dataset', label: 'Dataset profile' },
      { id: 'design', label: 'Experimental design' },
      { id: 'results', label: 'Four-architecture results' },
      { id: 'verdict', label: 'Pre-registered criteria' },
      { id: 'spearman', label: 'Cross-run correlation' },
      { id: 'ceiling', label: 'Human ceiling' },
      { id: 'external', label: 'External zero-shot' },
      { id: 'layers', label: 'Three image layers' },
      { id: 'figures', label: 'Related figures' },
    ],
    aside: [
      {
        term: 'Scope',
        body: 'HD95 is in pixels (px) and is not physically calibrated, so it must not be read as millimetres; Dice and HD95 are both segmentation-level metrics only.',
      },
      {
        term: 'Pre-registration',
        body: 'The three criteria were declared before training and hard-coded in the source, and were not revised once the results were in; reading only C2 yields the opposite conclusion.',
      },
      {
        term: 'Negative result',
        body: 'C1 FAIL / C2 PASS / C3 FAIL: the intervention does not pass at the level of the pre-registered criteria and is published as is.',
      },
    ],
    dataset: {
      eyebrow: 'MGD-1K dataset',
      title: 'The public nominal scale differs from the de-duplicated scale',
      description:
        'The public nominal scale, the de-duplicated cases and the patient identifiers are three different scopes and cannot stand in for one another; the patient identifiers are the least verified assumption in the whole volume.',
      notes: {
        publicImages: 'Nominal dataset scale',
        dedup: 'De-duplicated by numeric study identifier',
        patients: 'The documented value is counted separately; the difference between the two cannot be verified',
        readers: '{readers}; the reference standard ships with the dataset and was not a read performed by this project',
      },
      bodyGap:
        'The dataset documentation states {doc}; de-duplication yields {dedup}, a difference of {gap}. The paper marks this discrepancy explicitly as “unverifiable” and does not treat it as a solved cleaning problem.',
      bodyNoGap:
        'The dataset documentation states {doc}; de-duplication yields {dedup}. The paper marks this discrepancy explicitly as “unverifiable” and does not treat it as a solved cleaning problem.',
    },
    design: {
      eyebrow: 'Experimental design',
      title: 'One recipe for independent training',
      description:
        'All four architectures, folds and seeds use the same hyperparameters; the patient-level split prevents the same patient leaking across folds, and the pre-registered criteria are hard-coded in the source and not revised once the results are in.',
      caption: 'Training and evaluation recipe (four architectures × folds × seeds share the same hyperparameters)',
      columns: ['Item', 'Value'],
      rows: {
        foldsSeedsArch: 'Folds × seeds × architectures',
        independentRuns: 'Independent training runs',
        epochs: 'Training epochs',
        learningRate: 'Learning rate',
        batchSize: 'Batch size',
        emaDecay: 'EMA decay',
        patchSize: 'Training patch size',
        tta: 'Test-time augmentation',
        totalHours: 'Total duration',
        gpu: 'GPU',
        cpu: 'CPU',
        ram: 'Memory',
      },
      body: 'The patient-level split covers {images}, involving {patients}.',
    },
    results: {
      eyebrow: 'Main results across four architectures',
      title: 'The highest Dice is not the best decision quality',
      description:
        'Dice and HD95 are segmentation-level metrics only; HD95 is in pixels and is not physically calibrated, so it must not be read as millimetres.',
      diceTitle: 'Patient-level Dice',
      diceSubtitle: 'Four architectures, one training recipe',
      diceAria: 'Patient-level Dice across four architectures',
      ceilingTitle: 'Single-scalar-channel QWK ceiling',
      ceilingSubtitle:
        'The information ceiling when the mask is perfect and the cut-point is fitted to its optimum on the same data',
      ceilingAria: 'Single-scalar-channel QWK ceiling',
      labels: {
        image: 'Image level',
        patient: 'Patient level',
        human: 'Human-human ceiling',
      },
      caption: 'Dice and HD95 for the four architectures (HD95 in px, not physically calibrated)',
      columns: ['Architecture', 'Patient-level Dice', 'Patient-level HD95 (px)'],
    },
    verdict: {
      title: 'Pre-registered criteria: C1 FAIL / C2 PASS / C3 FAIL',
      description:
        'The criteria were declared before training and hard-coded in the source, and were not revised once the results came in. The three verdicts must be read together: reading only C2 yields the opposite conclusion, that the intervention works.',
      criteria: {
        C1: {
          name: 'Decision-QWK improvement',
          criterion:
            'The decision-QWK improvement reaches the pre-registered threshold, and the patient-level paired-bootstrap 95% confidence interval does not cross zero (excludes 0)',
        },
        C2: {
          name: 'Dice does not drop',
          criterion: 'The Dice drop does not exceed the pre-registered maximum',
        },
        C3: {
          name: 'Flip-rate drop',
          criterion: 'The flip-rate drop reaches the pre-registered minimum',
        },
      },
      thresholdLabel: 'Threshold',
      observedLabel: 'Observed',
      intervalBody: 'Confidence interval [{lo}, {hi}], crossing zero.',
      negativeStamp: 'H0 not rejected',
      negativeNote: 'Negative result · published as is',
      cardTitle: 'The decision-alignment training intervention fails the pre-registered criteria',
      body: 'C1 falls short of its threshold with a confidence interval that crosses zero, and C3 falls short of its threshold. The QWK gain is significant only on UNet ({gain}, confidence interval [{lo}, {hi}], p = {p}).',
      note: 'So the intervention must not be claimed to raise QWK on every architecture; it does not pass at the level of the pre-registered criteria.',
    },
    spearman: {
      eyebrow: 'Cross-run correlation',
      title: 'Dice is the weakest model-selection metric',
      description:
        'Cross-run Spearman correlation with decision QWK: dropout-ratio error is the strongest but negative in direction, and clDice is higher than Dice.',
      ariaLabel: 'Absolute cross-run Spearman correlation',
      negativeDirection: 'Negative direction',
      positiveDirection: 'Positive direction',
    },
    ceiling: {
      eyebrow: 'Human ceiling',
      title: 'Expert agreement sets the reference ceiling for model QWK',
      description:
        'Meiboscore is the six-reading expert grading reference standard shipped with the dataset and is not a read performed by this project; the mean QWK over six merged readings cannot be compared with single-pass human-to-human agreement.',
      ariaLabel: 'Expert agreement and ceilings',
      labels: {
        pairwise: 'pairwise QWK',
        crossRater: 'cross-rater QWK',
        icc: 'Expert-agreement ICC',
        sixReading: 'Six-reading mean',
        human: 'Human-human ceiling',
        imageCeiling: 'Single-scalar-channel ceiling (image level)',
      },
      referenceLabel: 'Human-human ceiling',
      body: 'The information ceiling of the single-scalar channel ({image} at the image level, {patient} at the patient level) is below the human-human ceiling of {human}. This shows that “make the mask more accurate” has a ceiling of its own, and that segmentation metrics cannot substitute for grading correctness.',
    },
    external: {
      eyebrow: 'External zero-shot',
      title: 'CAMG external cohort: instance-level detection almost fails',
      description:
        'The external cohort is outside the training distribution; Dice dispersion is far larger than in the internal evaluation, and the instance-level F1 shows that “how many glands were detected” almost does not hold externally.',
      notes: {
        cases: 'External validation set, not the training distribution',
        dice: 'Standard deviation {sd}, far more dispersed than internally',
        hd95: 'Unit is pixels, not physically calibrated',
        instanceF1: 'Instance-level detection almost fails',
      },
    },
    layers: {
      eyebrow: 'Three image layers',
      title: 'Original image / gland mask / eyelid mask',
      description:
        'Drag the sliders to change the opacity of the two mask layers, or switch between overlay, original and mask; all image layers come from a public dataset, and the hash of the landed file differs from the hash of the source file.',
      tabListAria: 'View mode',
      viewModes: {
        overlay: 'Overlay',
        original: 'Original',
        mask: 'Mask',
      },
      failed: 'The image layers for this case could not be loaded; please try another case.',
      loading: 'Loading image layers…',
      canvasTemplate: '{stem} — {view} view',
      glandOpacity: 'Gland mask opacity',
      eyelidOpacity: 'Eyelid mask opacity',
      selectCase: 'Select a case',
      caution: 'Note',
      cautionNote:
        'The sha256 recorded for the image layer is the hash of the landed file (the JPG was re-encoded), which differs from the hash of the source file.',
    },
    figures: {
      eyebrow: 'Related figures',
      title: 'The meibomian-gland paper and a clinical-workflow proposal',
      description:
        'The qualitative comparison shows four kinds of cases; the flip-rate curve shows that the flip rate is a decision-level metric with a different origin from Dice. The clinical-workflow figure is a methodological proposal, not a deployment that has been implemented.',
    },
  },
};

const COPY: Record<Locale, LinesCopy> = { zh: ZH, en: EN };

/** 按语言取两卷的文案对象；所有句子都在上面两份对象里，页面里不留中文。 */
export function getLinesCopy(locale: Locale): LinesCopy {
  return COPY[locale];
}

/** 模板占位符：`{key}`，key 只允许字母开头的字母数字。每次调用新建，避免共享 lastIndex。 */
function placeholderPattern(): RegExp {
  return /\{([a-zA-Z][a-zA-Z0-9]*)\}/g;
}

/** 模板被拆开后的一段：要么是文字，要么是一个待填充的占位符键。 */
export interface CopyTemplateSegment {
  /** 占位符键；为 null 时本段是纯文字。 */
  key: string | null;
  text: string;
}

/**
 * 把文案模板拆成「文字 / 占位符」交替的片段。
 *
 * 为什么要拆而不是传函数：正文里的数字一律经 `formatClaim` 输出，但数字需要套上
 * `label-num` 才能与正文混排；把整句留在这里、把数字留给调用方插，句子顺序才能
 * 按语言各自成立（英文的语序和中文不同）。返回纯数据，函数不跨 RSC 边界。
 */
export function splitCopyTemplate(template: string): readonly CopyTemplateSegment[] {
  const segments: CopyTemplateSegment[] = [];
  let cursor = 0;

  for (const match of template.matchAll(placeholderPattern())) {
    const start = match.index ?? 0;
    if (start > cursor) {
      segments.push({ key: null, text: template.slice(cursor, start) });
    }
    segments.push({ key: match[1] ?? '', text: '' });
    cursor = start + match[0].length;
  }

  if (cursor < template.length) {
    segments.push({ key: null, text: template.slice(cursor) });
  }

  return segments;
}

/** 填充模板并返回字符串：给 table caption、note 这类只能收字符串的 prop 用。 */
export function fillCopyTemplate(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(placeholderPattern(), (match: string, key: string) => values[key] ?? match);
}

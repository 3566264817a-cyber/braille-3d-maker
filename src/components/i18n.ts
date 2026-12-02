export type Locale = 'zh' | 'en';

export type ViewportMode = 'mono' | 'dual-color' | 'xray-audit';

export type TemplateCategoryId = 'function' | 'geometry' | 'crystal' | 'bar_chart';

export interface I18nStrings {
  skipToMain: string;
  brandTitle: string;
  brandSubtitle: string;
  brandBadge: string;
  missionBanner: string;
  langToggle: string;
  langToggleAria: string;
  highContrastOn: string;
  highContrastOff: string;
  highContrastAria: string;
  largeTextOn: string;
  largeTextOff: string;
  largeTextAria: string;
  speakGuideStart: string;
  speakGuideStop: string;
  speakGuideUnsupported: string;
  speakGuideAria: string;
  categoriesLabel: string;
  categories: Record<
    TemplateCategoryId,
    { label: string; shortLabel: string; desc: string }
  >;
  galleryHeading: string;
  gallerySearchPlaceholder: string;
  galleryCount: (n: number) => string;
  viewportHeading: string;
  viewportModesLabel: string;
  modeMono: string;
  modeMonoDesc: string;
  modeDual: string;
  modeDualDesc: string;
  modeXray: string;
  modeXrayDesc: string;
  resetCamera: string;
  topView: string;
  isoView: string;
  pauseLayerBadge: (zMm: number) => string;
  dimensionsLabel: string;
  materialEstimateLabel: string;
  materialEstimateValue: (grams: number, costCny: number, costUsd: number, minutes: number) => string;
  marburgBadge: string;
  marburgDetail: string;
  ergonomicsHeading: string;
  auditPassTitle: string;
  auditPassBody: (minGapMm: number) => string;
  auditWarnTitle: (count: number) => string;
  auditWarnBody: (minGapMm: number) => string;
  autoFixSpacing: string;
  autoFixedDone: string;
  collisionListTitle: string;
  inspectorHeading: string;
  plateTitleLabel: string;
  brailleTextLabel: string;
  brailleTextHint: string;
  brailleCellsPreview: string;
  plateWidthLabel: string;
  plateHeightLabel: string;
  baseThicknessLabel: string;
  reliefHeightLabel: string;
  lineWidthLabel: string;
  functionExprLabel: string;
  functionExprHint: string;
  xRangeLabel: string;
  showAxesLabel: string;
  showTicksLabel: string;
  showGridLabel: string;
  geometryTypeLabel: string;
  geometryScaleLabel: string;
  crystalTypeLabel: string;
  atomRadiusLabel: string;
  bondRadiusLabel: string;
  barDataLabel: string;
  barAddLabel: string;
  barRemoveLabel: string;
  barNamePlaceholder: string;
  exportHeading: string;
  download3mf: string;
  download3mfSub: string;
  downloadStl: string;
  downloadStlSub: string;
  downloadGuide: string;
  downloadGuideSub: string;
  audioScriptHeading: string;
  swapGuideHeading: string;
  keyboardShortcutsTitle: string;
  keyboardShortcutsText: string;
  compileErrorTitle: string;
  livePresetSwitched: (title: string, category: string, auditSummary: string) => string;
  liveModeSwitched: (modeName: string) => string;
  liveAuditChanged: (passed: boolean, count: number, minGapMm: number) => string;
  liveExportStarted: (format: string, filename: string) => string;
  liveAutoFixed: (passed: boolean, minGapMm: number) => string;
  webglFallbackTitle: string;
  webglFallbackBody: string;
  footerPublicGood: string;
  footerStandards: string;
}

export const DICT: Record<Locale, I18nStrings> = {
  zh: {
    skipToMain: '跳至主内容区',
    brandTitle: '触见工坊',
    brandSubtitle: 'Braille3DMaker · 视障盲文 3D 触觉教具开源工坊',
    brandBadge: '¥2 打印替代 ¥30,000 压纹机',
    missionBanner:
      '公益开源 · 国际 Marburg Medium 圆顶盲文规范 · 纯浏览器本地编译，零上传',
    langToggle: 'EN',
    langToggleAria: '切换为英文界面',
    highContrastOn: '高对比度：已开',
    highContrastOff: '高对比度',
    highContrastAria: '切换 WCAG AAA 黑底黄字高对比度无障碍模式',
    largeTextOn: '大字号：已开',
    largeTextOff: '大字号',
    largeTextAria: '切换大字号低视力友好模式',
    speakGuideStart: '朗读教具导览',
    speakGuideStop: '停止语音朗读',
    speakGuideUnsupported: '当前浏览器不支持语音朗读',
    speakGuideAria: '使用浏览器语音朗读当前触觉教具的教学导览文稿',
    categoriesLabel: '教具模板分类',
    categories: {
      function: {
        label: '📐 数学函数',
        shortLabel: '数学函数',
        desc: '输入任意函数公式，实时生成凸起曲线、坐标轴与刻度',
      },
      geometry: {
        label: '🔺 几何图形',
        shortLabel: '几何图形',
        desc: '勾股定理、单位圆、黄金矩形、椭圆焦点等立体触摸板',
      },
      crystal: {
        label: '💎 晶体与化学',
        shortLabel: '晶体与化学',
        desc: 'SC / BCC / FCC 晶胞、苯环共轭骨架与高分子折叠片晶',
      },
      bar_chart: {
        label: '📊 触觉统计图',
        shortLabel: '触觉统计图',
        desc: '把柱状图数据变成凹凸分明的触摸条，让指尖读懂分布',
      },
    },
    galleryHeading: '精选现成教具库',
    gallerySearchPlaceholder: '搜索教具名称、知识点或公式…',
    galleryCount: (n) => `共 ${n} 款免调参教具`,
    viewportHeading: '3D 触觉教具实时工作台',
    viewportModesLabel: '3D 预览视觉模式切换',
    modeMono: '单色原样',
    modeMonoDesc: '单卷 PLA 直接打印的实体浮雕质感',
    modeDual: '黑白双色换料',
    modeDualDesc: '底板哑光黑 + 2.0mm 停顿换象牙白，兼顾全盲与低视力',
    modeXray: '8mm 指尖体检 X 光',
    modeXrayDesc: '透视检测所有小于 2.5mm 的过窄沟槽并红光闪烁预警',
    resetCamera: '重置视角',
    topView: '俯视平面',
    isoView: '斜角浮雕',
    pauseLayerBadge: (zMm) => `单喷头换料停顿层：Z = ${zMm.toFixed(1)} mm（黑 → 象牙白）`,
    dimensionsLabel: '实体尺寸',
    materialEstimateLabel: '预估耗材与成本',
    materialEstimateValue: (grams, costCny, _costUsd, minutes) =>
      `约 ${grams.toFixed(1)}g PLA · 成本约 ¥${costCny.toFixed(1)} · 打印约 ${minutes} 分钟`,
    marburgBadge: 'Marburg Medium 国际盲文规范',
    marburgDetail: '点距 2.5mm · 字胞距 6.0mm · 行距 10.0mm · 球顶 Ø1.5×H0.6mm（圆润不扎手）',
    ergonomicsHeading: '8mm 指尖触觉分辨力体检',
    auditPassTitle: '触觉体检通过 · 指尖清晰可辨',
    auditPassBody: (minGapMm) =>
      `当前最小沟槽间距约 ${minGapMm.toFixed(2)} mm（≥ 2.50 mm 安全红线），指腹横向滑动时不会糊成一团。`,
    auditWarnTitle: (count) => `发现 ${count} 处过窄沟槽（< 2.5 mm）`,
    auditWarnBody: (minGapMm) =>
      `当前最小间隙仅 ${minGapMm.toFixed(2)} mm，8mm 成人指腹容易误触粘连，建议拉宽间距或调大底板。`,
    autoFixSpacing: '一键自动拉宽间距（安全重排）',
    autoFixedDone: '已完成自动安全重排',
    collisionListTitle: '过窄碰撞点位清单',
    inspectorHeading: '参数微调与内容定制',
    plateTitleLabel: '教具中文/显示标题',
    brailleTextLabel: '顶部盲文标注内容',
    brailleTextHint: '支持英文 UEB、Nemeth 数学符号（+ - = ^ sin cos π）与常用中文自动转写',
    brailleCellsPreview: '盲文点阵预览',
    plateWidthLabel: '底板宽度 (mm)',
    plateHeightLabel: '底板高度 (mm)',
    baseThicknessLabel: '底板厚度 / 换料层高度 (mm)',
    reliefHeightLabel: '图形凸起高度 (mm)',
    lineWidthLabel: '凸棱线宽 (mm)',
    functionExprLabel: '数学函数表达式 y = f(x)',
    functionExprHint: '安全表达式解析，例如 sin(x)、x^2 - 1、exp(-x^2)、cos(2*x)',
    xRangeLabel: 'X 轴取值范围',
    showAxesLabel: '显示凸起坐标轴',
    showTicksLabel: '显示坐标轴刻度点',
    showGridLabel: '显示低矮辅助网格线',
    geometryTypeLabel: '几何教具模型',
    geometryScaleLabel: '图形缩放比例',
    crystalTypeLabel: '晶体 / 分子结构模型',
    atomRadiusLabel: '原子球半径 (mm)',
    bondRadiusLabel: '化学键柱半径 (mm)',
    barDataLabel: '统计柱状图数据项',
    barAddLabel: '添加柱条',
    barRemoveLabel: '删除该项',
    barNamePlaceholder: '标签名',
    exportHeading: '一键导出可打印文件',
    download3mf: '下载双色 .3mf（推荐）',
    download3mfSub: '标准 OPC 3MF · 附带 2.0mm 换料说明',
    downloadStl: '下载通用 .stl',
    downloadStlSub: '水密二进制 STL · 兼容所有切片软件',
    downloadGuide: '下载打印与教学指南卡 (.md)',
    downloadGuideSub: '含换料层参数 + 盲人摸图导览词',
    audioScriptHeading: '配套语音导览与教学摸图词',
    swapGuideHeading: '单喷头双色换料打印步骤',
    keyboardShortcutsTitle: '无障碍键盘快捷键',
    keyboardShortcutsText:
      'Tab 键顺序切换控件 · 数字 1/2/3 切换 3D 视角模式 · 快捷键 R 朗读/停止导览',
    compileErrorTitle: '公式或参数需要检查',
    livePresetSwitched: (title, category, auditSummary) =>
      `已切换至${category}教具：${title}。${auditSummary}`,
    liveModeSwitched: (modeName) => `3D 视图已切换为：${modeName}`,
    liveAuditChanged: (passed, count, minGapMm) =>
      passed
        ? `触觉体检通过，最小沟槽间距 ${minGapMm.toFixed(2)} 毫米，适合视障同学触摸阅读。`
        : `触觉体检提示：发现 ${count} 处小于 2.5 毫米的过窄沟槽，最小间隙 ${minGapMm.toFixed(2)} 毫米，可点击一键自动拉宽间距按钮修复。`,
    liveExportStarted: (format, filename) => `已开始下载 ${format} 文件：${filename}`,
    liveAutoFixed: (passed, minGapMm) =>
      passed
        ? `已自动拉宽间距，目前触觉体检通过，最小间距 ${minGapMm.toFixed(2)} 毫米。`
        : `已尝试自动优化布局，当前最小间距 ${minGapMm.toFixed(2)} 毫米，可继续增大底板尺寸。`,
    webglFallbackTitle: '已切换至无障碍 2D 触觉概览模式',
    webglFallbackBody:
      '当前环境未开启 WebGL 硬件加速，但不影响任何水密 3D STL / 3MF 编译、触觉体检与文件下载。',
    footerPublicGood:
      '触见工坊 Braille3DMaker · MIT 开源公益项目 · 让每一位视障孩子都能用手“看见”科学之美',
    footerStandards:
      '遵循国际 Marburg Medium 盲文点距标准 · WCAG 2.2 AAA 无障碍与读屏器兼容设计',
  },
  en: {
    skipToMain: 'Skip to main content',
    brandTitle: 'Braille3DMaker',
    brandSubtitle: 'Open-Source Tactile STEM & Braille 3D Aid Studio',
    brandBadge: '$0.25 3D Print vs $4,000 Embosser',
    missionBanner:
      'Open-Source Accessibility · Marburg Medium Domed Braille · 100% Local In-Browser Compiler',
    langToggle: '中文',
    langToggleAria: 'Switch interface language to Chinese',
    highContrastOn: 'High Contrast: ON',
    highContrastOff: 'High Contrast',
    highContrastAria: 'Toggle WCAG AAA black and yellow high-contrast mode',
    largeTextOn: 'Large Text: ON',
    largeTextOff: 'Large Text',
    largeTextAria: 'Toggle large text mode for low-vision readability',
    speakGuideStart: 'Read Audio Guide',
    speakGuideStop: 'Stop Narration',
    speakGuideUnsupported: 'Web Speech API unavailable in this browser',
    speakGuideAria: 'Read the tactile teaching guide aloud using browser speech synthesis',
    categoriesLabel: 'Tactile template categories',
    categories: {
      function: {
        label: '📐 Math Functions',
        shortLabel: 'Math Functions',
        desc: 'Type any safe expression to compile raised curves, axes, and ticks',
      },
      geometry: {
        label: '🔺 Geometry',
        shortLabel: 'Geometry',
        desc: 'Pythagorean triangle, unit circle, golden rectangle, ellipse foci',
      },
      crystal: {
        label: '💎 Crystals & Chemistry',
        shortLabel: 'Crystals & Chem',
        desc: 'SC / BCC / FCC lattices, benzene ring, and polymer chain lamellae',
      },
      bar_chart: {
        label: '📊 Tactile Charts',
        shortLabel: 'Tactile Charts',
        desc: 'Turn numerical series into crisp raised tactile bars for fingertips',
      },
    },
    galleryHeading: 'Ready-to-Print STEM Library',
    gallerySearchPlaceholder: 'Search tactile plates, formulas, topics…',
    galleryCount: (n) => `${n} calibrated presets`,
    viewportHeading: '3D Tactile Plate Studio Viewport',
    viewportModesLabel: '3D preview inspection mode',
    modeMono: 'Single Filament',
    modeMonoDesc: 'Raw single-spool PLA tactile relief finish',
    modeDual: 'Dual-Color Swap',
    modeDualDesc: 'Matte black base + ivory top at 2.0mm pause for blind & low-vision',
    modeXray: '8mm Fingertip X-Ray',
    modeXrayDesc: 'Highlights grooves narrower than 2.5mm with pulsing red markers',
    resetCamera: 'Reset View',
    topView: 'Top Plan',
    isoView: '3D Relief',
    pauseLayerBadge: (zMm) => `Filament Pause Layer: Z = ${zMm.toFixed(1)} mm (Black → Ivory)`,
    dimensionsLabel: 'Physical Size',
    materialEstimateLabel: 'Estimated Filament & Cost',
    materialEstimateValue: (grams, _costCny, costUsd, minutes) =>
      `~${grams.toFixed(1)}g PLA · ~$${costUsd.toFixed(2)} · ~${minutes} min print`,
    marburgBadge: 'Marburg Medium Tactile Spec',
    marburgDetail:
      'Dot pitch 2.5mm · Cell 6.0mm · Line 10.0mm · Smooth Dome Ø1.5×H0.6mm',
    ergonomicsHeading: '8mm Fingertip Groove Ergonomics Audit',
    auditPassTitle: 'Ergonomics Audit Passed · Crisp Tactile Separation',
    auditPassBody: (minGapMm) =>
      `Minimum ridge clearance is ${minGapMm.toFixed(2)} mm (≥ 2.50 mm threshold). Fingertips can trace every ridge distinctly.`,
    auditWarnTitle: (count) => `${count} Narrow Groove Alert${count > 1 ? 's' : ''} (< 2.5 mm)`,
    auditWarnBody: (minGapMm) =>
      `Tightest gap is ${minGapMm.toFixed(2)} mm, which may blur under an 8mm fingertip pad. Auto-widen spacing or enlarge plate.`,
    autoFixSpacing: 'Auto-Widen Spacing (Safe Layout)',
    autoFixedDone: 'Safe tactile spacing applied',
    collisionListTitle: 'Detected Narrow-Gap Hotspots',
    inspectorHeading: 'Customize Parameters & Braille',
    plateTitleLabel: 'Plate Title',
    brailleTextLabel: 'Top Braille Label Text',
    brailleTextHint: 'Supports UEB English, Nemeth math (+ - = ^ sin cos π), and Chinese transliteration',
    brailleCellsPreview: 'Live Braille Dot Array',
    plateWidthLabel: 'Plate Width (mm)',
    plateHeightLabel: 'Plate Height (mm)',
    baseThicknessLabel: 'Base / Swap Layer Height (mm)',
    reliefHeightLabel: 'Raised Relief Height (mm)',
    lineWidthLabel: 'Ridge Width (mm)',
    functionExprLabel: 'Math Function y = f(x)',
    functionExprHint: 'Safe parser: e.g. sin(x), x^2 - 1, exp(-x^2), cos(2*x)',
    xRangeLabel: 'X Domain Range',
    showAxesLabel: 'Raised Coordinate Axes',
    showTicksLabel: 'Axis Tick Markers',
    showGridLabel: 'Subtle Reference Grid',
    geometryTypeLabel: 'Geometry Model',
    geometryScaleLabel: 'Figure Scale',
    crystalTypeLabel: 'Crystal / Molecular Structure',
    atomRadiusLabel: 'Atom Sphere Radius (mm)',
    bondRadiusLabel: 'Bond Rod Radius (mm)',
    barDataLabel: 'Bar Chart Data Series',
    barAddLabel: 'Add Bar',
    barRemoveLabel: 'Remove bar',
    barNamePlaceholder: 'Label',
    exportHeading: 'One-Click Print Exports',
    download3mf: 'Download Dual-Color .3mf',
    download3mfSub: 'Standard OPC 3MF · 2.0mm swap layer notes',
    downloadStl: 'Download Binary .stl',
    downloadStlSub: 'Watertight Binary STL · Universal slicer ready',
    downloadGuide: 'Download Print & Teaching Card (.md)',
    downloadGuideSub: 'Swap-layer checklist + spoken tactile walkthrough',
    audioScriptHeading: 'Spoken Tactile Walkthrough Script',
    swapGuideHeading: 'Single-Extruder Dual-Color Swap Guide',
    keyboardShortcutsTitle: 'Accessibility Shortcuts',
    keyboardShortcutsText:
      'Tab through controls · Keys 1/2/3 switch 3D modes · Key R toggles Audio Guide',
    compileErrorTitle: 'Expression or Parameter Notice',
    livePresetSwitched: (title, category, auditSummary) =>
      `Loaded ${category} preset: ${title}. ${auditSummary}`,
    liveModeSwitched: (modeName) => `3D viewport switched to ${modeName}`,
    liveAuditChanged: (passed, count, minGapMm) =>
      passed
        ? `Ergonomics check passed. Minimum groove clearance is ${minGapMm.toFixed(2)} millimeters.`
        : `Ergonomics warning: ${count} groove gaps under 2.5 millimeters detected. Minimum gap is ${minGapMm.toFixed(2)} millimeters. Activate Auto-Widen Spacing to resolve.`,
    liveExportStarted: (format, filename) => `Downloading ${format} file: ${filename}`,
    liveAutoFixed: (passed, minGapMm) =>
      passed
        ? `Spacing widened successfully. Audit now passes with ${minGapMm.toFixed(2)} millimeter minimum gap.`
        : `Layout expanded; current minimum gap is ${minGapMm.toFixed(2)} millimeters. Consider widening plate dimensions.`,
    webglFallbackTitle: 'Accessible 2D Tactile Summary Mode',
    webglFallbackBody:
      'WebGL is unavailable in this browser context. Watertight STL/3MF compilation, ergonomics audit, and exports remain fully functional.',
    footerPublicGood:
      'Braille3DMaker · MIT Open-Source Initiative · Helping blind and low-vision learners touch science',
    footerStandards:
      'Marburg Medium International Braille Standard · WCAG 2.2 AAA Screen-Reader & Keyboard Accessible',
  },
};

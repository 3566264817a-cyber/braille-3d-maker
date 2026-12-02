import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Contrast,
  Globe,
  HeartHandshake,
  Keyboard,
  Lightbulb,
  Square,
  Type,
  Volume2,
} from 'lucide-react';
import type {
  CompiledTactileModel,
  MathExpressionCheck,
  TactileCategory,
  TactileModelConfig,
  TactilePreset,
} from './types';
import { TACTILE_PRESETS } from './data/presets';
import { compileTactileModel } from './geometry/tactileCompiler';
import { autoReflowConfig } from './geometry/ergonomicsAudit';
import { validateMathExpression } from './geometry/mathParser';
import { DICT, type Locale, type ViewportMode } from './components/i18n';
import { TactileViewport3D } from './components/TactileViewport3D';
import { PresetGallery } from './components/PresetGallery';
import { BraillePreviewStrip } from './components/BraillePreviewStrip';
import { ErgonomicsAuditPanel } from './components/ErgonomicsAuditPanel';
import { ParameterInspector } from './components/ParameterInspector';
import { ExportAndGuidePanel } from './components/ExportAndGuidePanel';
import { isSpeechSupported, speakText, stopSpeaking } from './components/speechGuide';

const CATEGORIES: TactileCategory[] = ['function', 'geometry', 'crystal', 'bar_chart'];

function cloneConfig<T extends TactileModelConfig>(cfg: T): T {
  return JSON.parse(JSON.stringify(cfg)) as T;
}

export default function App() {
  const initialPreset = TACTILE_PRESETS[0];

  const [locale, setLocale] = useState<Locale>('zh');
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);

  const [activeCategory, setActiveCategory] = useState<TactileCategory>(
    initialPreset.category,
  );
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [searchQuery, setSearchQuery] = useState('');
  const [config, setConfig] = useState<TactileModelConfig>(() =>
    cloneConfig(initialPreset.config),
  );
  const [viewportMode, setViewportMode] = useState<ViewportMode>('dual-color');
  const [lastReflowNotes, setLastReflowNotes] = useState<string[]>([]);

  // Screen reader live announcement region
  const [liveMessage, setLiveMessage] = useState('');

  // Web Speech API state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(0.96);

  const t = DICT[locale];

  // Sync HTML attributes for WCAG high contrast, text scale, and document lang
  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale === 'zh' ? 'zh-CN' : 'en';
    if (highContrast) {
      root.setAttribute('data-contrast', 'high');
    } else {
      root.removeAttribute('data-contrast');
    }
    if (largeText) {
      root.setAttribute('data-text-scale', 'large');
    } else {
      root.removeAttribute('data-text-scale');
    }
  }, [locale, highContrast, largeText]);

  // Clean up speech synthesis on unmount
  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const announce = useCallback((msg: string) => {
    setLiveMessage('');
    window.requestAnimationFrame(() => {
      setLiveMessage(msg);
    });
  }, []);

  // Validate safe math expressions before compilation
  const exprCheck: MathExpressionCheck | null = useMemo(() => {
    if (config.category !== 'function') return null;
    return validateMathExpression(config.expression);
  }, [config]);

  const secondaryExprCheck: MathExpressionCheck | null = useMemo(() => {
    if (config.category !== 'function' || !config.secondaryExpression?.trim()) {
      return null;
    }
    return validateMathExpression(config.secondaryExpression);
  }, [config]);

  const lastValidModelRef = useRef<CompiledTactileModel | null>(null);

  const { compiledModel, compileError } = useMemo(() => {
    if (config.category === 'function') {
      if (exprCheck && !exprCheck.valid) {
        const fallback =
          lastValidModelRef.current ?? compileTactileModel(initialPreset.config);
        return {
          compiledModel: fallback,
          compileError: locale === 'zh' ? exprCheck.errorZh ?? '表达式无效' : exprCheck.errorEn ?? 'Invalid expression',
        };
      }
      if (secondaryExprCheck && !secondaryExprCheck.valid) {
        const fallback =
          lastValidModelRef.current ?? compileTactileModel(initialPreset.config);
        return {
          compiledModel: fallback,
          compileError:
            locale === 'zh'
              ? secondaryExprCheck.errorZh ?? '对比表达式无效'
              : secondaryExprCheck.errorEn ?? 'Invalid secondary expression',
        };
      }
    }

    try {
      const nextModel = compileTactileModel(config);
      lastValidModelRef.current = nextModel;
      return { compiledModel: nextModel, compileError: null };
    } catch (err) {
      const fallback =
        lastValidModelRef.current ?? compileTactileModel(initialPreset.config);
      return {
        compiledModel: fallback,
        compileError: err instanceof Error ? err.message : String(err),
      };
    }
  }, [config, exprCheck, secondaryExprCheck, initialPreset.config, locale]);

  // Announce ergonomics audit status changes to screen readers
  const prevAuditSigRef = useRef<string>('');
  useEffect(() => {
    const { passed, issueCount, minClearanceMm } = compiledModel.audit;
    const sig = `${activePresetId}:${passed}:${issueCount}:${minClearanceMm.toFixed(1)}`;
    if (prevAuditSigRef.current && prevAuditSigRef.current !== sig) {
      announce(t.liveAuditChanged(passed, issueCount, minClearanceMm));
    }
    prevAuditSigRef.current = sig;
  }, [compiledModel.audit, activePresetId, announce, t]);

  const activePreset = useMemo(
    () => TACTILE_PRESETS.find((p) => p.id === activePresetId) ?? initialPreset,
    [activePresetId, initialPreset],
  );

  const handleSelectPreset = useCallback(
    (preset: TactilePreset) => {
      stopSpeaking();
      setIsSpeaking(false);
      setActivePresetId(preset.id);
      setActiveCategory(preset.category);
      const nextCfg = cloneConfig(preset.config);
      setConfig(nextCfg);
      setLastReflowNotes([]);

      const previewAudit = compileTactileModel(nextCfg).audit;
      const title = locale === 'zh' ? preset.titleZh : preset.titleEn;
      const catLabel = t.categories[preset.category].shortLabel;
      const auditText = locale === 'zh' ? previewAudit.summaryZh : previewAudit.summaryEn;
      announce(t.livePresetSwitched(title, catLabel, auditText));
    },
    [announce, locale, t],
  );

  const handleSelectCategory = useCallback(
    (category: TactileCategory) => {
      setActiveCategory(category);
      setSearchQuery('');
      const firstInCategory = TACTILE_PRESETS.find((p) => p.category === category);
      if (firstInCategory && activePreset.category !== category) {
        handleSelectPreset(firstInCategory);
      }
    },
    [activePreset.category, handleSelectPreset],
  );

  const handleConfigChange = useCallback((next: TactileModelConfig) => {
    setConfig(next);
    setLastReflowNotes([]);
  }, []);

  const handleModeChange = useCallback(
    (mode: ViewportMode) => {
      setViewportMode(mode);
      const label =
        mode === 'mono'
          ? t.modeMono
          : mode === 'dual-color'
            ? t.modeDual
            : t.modeXray;
      announce(t.liveModeSwitched(label));
    },
    [announce, t],
  );

  const handleAutoFixSpacing = useCallback(() => {
    const reflow = autoReflowConfig(config);
    setConfig(reflow.config);
    setLastReflowNotes(locale === 'zh' ? reflow.adjustmentsZh : reflow.adjustmentsEn);
    const updatedAudit = compileTactileModel(reflow.config).audit;
    announce(t.liveAutoFixed(updatedAudit.passed, updatedAudit.minClearanceMm));
  }, [announce, config, locale, t]);

  const handleToggleSpeak = useCallback(() => {
    if (!isSpeechSupported()) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const script =
      locale === 'zh' ? compiledModel.audioScriptZh : compiledModel.audioScriptEn;
    speakText(script, locale, speechRate, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  }, [compiledModel.audioScriptEn, compiledModel.audioScriptZh, isSpeaking, locale, speechRate]);

  // Accessible keyboard shortcuts (ignored while typing in inputs/textareas/selects)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (e.key === '1') {
        handleModeChange('mono');
      } else if (e.key === '2') {
        handleModeChange('dual-color');
      } else if (e.key === '3') {
        handleModeChange('xray-audit');
      } else if (e.key.toLowerCase() === 'r') {
        handleToggleSpeak();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleModeChange, handleToggleSpeak]);

  const activeTitle = locale === 'zh' ? activePreset.titleZh : activePreset.titleEn;
  const activeDesc = locale === 'zh' ? activePreset.descriptionZh : activePreset.descriptionEn;
  const activeTip = locale === 'zh' ? activePreset.teachingTipZh : activePreset.teachingTipEn;

  return (
    <div className="min-h-screen flex flex-col braille-pattern-bg">
      {/* WCAG Skip Link */}
      <a href="#main-content" className="skip-link">
        {t.skipToMain}
      </a>

      {/* Screen-Reader Live Announcement Region (NVDA / VoiceOver / JAWS) */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveMessage}
      </div>

      {/* Top Warm Studio Header & Accessibility Toolbar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: highContrast ? '#000000' : 'rgba(255, 255, 255, 0.94)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-[1540px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Emblem & Warm Mission */}
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
              style={{
                backgroundColor: '#141820',
                border: `1.5px solid ${highContrast ? '#ffe600' : '#334155'}`,
              }}
              aria-hidden="true"
            >
              <div className="grid grid-cols-2 gap-1">
                <span className="w-2 h-2 rounded-full bg-[#fffaf0]" />
                <span className="w-2 h-2 rounded-full bg-[#fffaf0]" />
                <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                <span className="w-2 h-2 rounded-full bg-slate-600" />
                <span className="w-2 h-2 rounded-full bg-[#fffaf0]" />
                <span className="w-2 h-2 rounded-full bg-[#fffaf0]" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight leading-tight">
                  {t.brandTitle}
                </h1>
                <span
                  className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--accent-warm-soft)',
                    color: 'var(--accent-warm)',
                    border: '1px solid var(--accent-warm)',
                  }}
                >
                  <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.brandBadge}</span>
                </span>
              </div>
              <p
                className="text-xs truncate mt-0.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t.brandSubtitle}
              </p>
            </div>
          </div>

          {/* WCAG Accessibility Toolbar */}
          <div
            role="toolbar"
            aria-label={locale === 'zh' ? '无障碍与语言快捷控制栏' : 'Accessibility and language controls'}
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              onClick={handleToggleSpeak}
              disabled={!isSpeechSupported()}
              aria-pressed={isSpeaking}
              aria-label={t.speakGuideAria}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-45"
              style={{
                backgroundColor: isSpeaking
                  ? 'var(--accent-danger)'
                  : 'var(--accent-primary)',
                color: isSpeaking ? '#ffffff' : 'var(--accent-primary-text)',
              }}
            >
              {isSpeaking ? (
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isSpeaking ? t.speakGuideStop : t.speakGuideStart}</span>
            </button>

            <button
              type="button"
              onClick={() => setHighContrast((v) => !v)}
              aria-pressed={highContrast}
              aria-label={t.highContrastAria}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: highContrast ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                color: highContrast ? 'var(--accent-primary-text)' : 'var(--text-primary)',
                border: '1.5px solid var(--border-strong)',
              }}
            >
              <Contrast className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{highContrast ? t.highContrastOn : t.highContrastOff}</span>
            </button>

            <button
              type="button"
              onClick={() => setLargeText((v) => !v)}
              aria-pressed={largeText}
              aria-label={t.largeTextAria}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: largeText ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                color: largeText ? 'var(--accent-primary-text)' : 'var(--text-primary)',
                border: '1.5px solid var(--border-strong)',
              }}
            >
              <Type className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{largeText ? t.largeTextOn : t.largeTextOff}</span>
            </button>

            <button
              type="button"
              onClick={() => setLocale((l) => (l === 'zh' ? 'en' : 'zh'))}
              aria-label={t.langToggleAria}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                border: '1.5px solid var(--border-strong)',
              }}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.langToggle}</span>
            </button>
          </div>
        </div>

        {/* 4-Category STEM Template Navigation Tabs */}
        <nav
          aria-label={t.categoriesLabel}
          className="border-t"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-elevated)',
          }}
        >
          <div className="max-w-[1540px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label={t.categoriesLabel} className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const isSelected = activeCategory === cat;
                const count = TACTILE_PRESETS.filter((p) => p.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectCategory(cat)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--accent-primary)'
                        : 'var(--bg-surface)',
                      color: isSelected
                        ? 'var(--accent-primary-text)'
                        : 'var(--text-primary)',
                      border: `1.5px solid ${
                        isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)'
                      }`,
                    }}
                  >
                    <span>{t.categories[cat].label}</span>
                    <span
                      className="text-xs px-1.5 py-0.5 rounded-md font-mono"
                      style={{
                        backgroundColor: isSelected
                          ? 'rgba(255,255,255,0.22)'
                          : 'var(--bg-subtle)',
                        color: isSelected
                          ? 'var(--accent-primary-text)'
                          : 'var(--text-secondary)',
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <span
              className="hidden xl:inline-flex items-center gap-1.5 text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span>{t.missionBanner}</span>
            </span>
          </div>
        </nav>
      </header>

      {/* Main Accessible Studio Workspace */}
      <main
        id="main-content"
        className="flex-1 max-w-[1540px] w-full mx-auto px-4 sm:px-6 py-5"
      >
        {compileError && (
          <div
            role="alert"
            className="mb-4 rounded-xl px-4 py-3 text-sm font-semibold border"
            style={{
              backgroundColor: 'var(--accent-danger-bg)',
              borderColor: 'var(--accent-danger)',
              color: 'var(--accent-danger)',
            }}
          >
            <strong>{t.compileErrorTitle}: </strong>
            {compileError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: 26-Preset Gallery */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            <PresetGallery
              presets={TACTILE_PRESETS}
              activeCategory={activeCategory}
              activePresetId={activePresetId}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectPreset={handleSelectPreset}
              locale={locale}
              t={t}
            />

            {/* Empathetic Tactile Teaching Tip */}
            <section
              aria-label={locale === 'zh' ? '触摸教学提示' : 'Tactile Teaching Tip'}
              className="surface-card rounded-2xl p-4"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Lightbulb
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--accent-warm)' }}
                  aria-hidden="true"
                />
                <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  {locale === 'zh' ? '如何引导视障同学触摸本教具' : 'Tactile Exploration Tip'}
                </h2>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {activeTip}
              </p>
            </section>
          </div>

          {/* Center Column: Cinema 3D Viewport + Live Braille Strip + Exports & Audio Guide */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            {/* Active Tactile Plate Context Card */}
            <div className="surface-card rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold leading-snug">
                  {activeTitle}
                </h2>
                <p
                  className="text-xs sm:text-sm mt-0.5 leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {activeDesc}
                </p>
              </div>
            </div>

            {/* Cinema Three.js 3D Tactile Viewport */}
            <TactileViewport3D
              model={compiledModel}
              mode={viewportMode}
              onModeChange={handleModeChange}
              highContrast={highContrast}
              locale={locale}
              t={t}
            />

            {/* Live Marburg Medium Braille Dot Matrix Preview */}
            <BraillePreviewStrip
              braille={compiledModel.brailleTitle}
              locale={locale}
              t={t}
            />

            {/* One-Click Exports (.3mf, .stl, .md) & Web Speech Audio Guide */}
            <ExportAndGuidePanel
              model={compiledModel}
              isSpeaking={isSpeaking}
              speechRate={speechRate}
              onSpeechRateChange={setSpeechRate}
              onToggleSpeak={handleToggleSpeak}
              onExportAnnounce={(fmt, fname) => announce(t.liveExportStarted(fmt, fname))}
              locale={locale}
              t={t}
            />

            {/* Keyboard Accessibility Hint */}
            <div
              className="rounded-xl px-4 py-2.5 text-xs flex items-center gap-2 border"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Keyboard className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                <strong style={{ color: 'var(--text-primary)' }}>
                  {t.keyboardShortcutsTitle}：
                </strong>
                {t.keyboardShortcutsText}
              </span>
            </div>
          </div>

          {/* Right Column: 8mm Fingertip Ergonomics Audit + Live Parameter Customizer */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            <ErgonomicsAuditPanel
              audit={compiledModel.audit}
              lastReflowNotes={lastReflowNotes}
              onAutoFix={handleAutoFixSpacing}
              onInspectXray={() => handleModeChange('xray-audit')}
              locale={locale}
              t={t}
            />

            <ParameterInspector
              config={config}
              exprCheck={exprCheck}
              secondaryExprCheck={secondaryExprCheck}
              onChange={handleConfigChange}
              locale={locale}
              t={t}
            />
          </div>
        </div>
      </main>

      {/* Public-Good Footer */}
      <footer
        className="mt-8 border-t"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-[1540px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            {t.footerPublicGood}
          </p>
          <p style={{ color: 'var(--text-secondary)' }}>{t.footerStandards}</p>
        </div>
      </footer>
    </div>
  );
}

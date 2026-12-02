import { useState } from 'react';
import {
  Box,
  Download,
  FileText,
  Layers,
  Square,
  Volume2,
} from 'lucide-react';
import type { CompiledTactileModel } from '../types';
import {
  exportBinarySTL,
  exportThreeMF,
  generateExportBundle,
} from '../export/meshExporter';
import type { I18nStrings, Locale } from './i18n';
import { isSpeechSupported } from './speechGuide';

interface ExportAndGuidePanelProps {
  model: CompiledTactileModel;
  isSpeaking: boolean;
  speechRate: number;
  onSpeechRateChange: (rate: number) => void;
  onToggleSpeak: () => void;
  onExportAnnounce: (format: string, filename: string) => void;
  locale: Locale;
  t: I18nStrings;
}

function slugifyName(text: string): string {
  const ascii = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || 'braille-tactile-plate';
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function ExportAndGuidePanel({
  model,
  isSpeaking,
  speechRate,
  onSpeechRateChange,
  onToggleSpeak,
  onExportAnnounce,
  locale,
  t,
}: ExportAndGuidePanelProps) {
  const [exportStatus, setExportStatus] = useState<string>('');
  const speechOk = isSpeechSupported();
  const baseSlug = slugifyName(model.config.titleEn || model.config.id || 'tactile-aid');

  const handleDownload3MF = () => {
    const bytes = exportThreeMF(model);
    const filename = `${baseSlug}-dual-color.3mf`;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    triggerBrowserDownload(
      new Blob([copy], { type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' }),
      filename,
    );
    setExportStatus(filename);
    onExportAnnounce('3MF', filename);
  };

  const handleDownloadSTL = () => {
    const bytes = exportBinarySTL(model);
    const filename = `${baseSlug}.stl`;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    triggerBrowserDownload(
      new Blob([copy], { type: 'application/octet-stream' }),
      filename,
    );
    setExportStatus(filename);
    onExportAnnounce('STL', filename);
  };

  const handleDownloadGuide = () => {
    const bundle = generateExportBundle(model);
    const filename = `${baseSlug}-teaching-guide.md`;
    const content = [
      bundle.guideMarkdown,
      '',
      '---',
      '',
      '## Spoken Tactile Walkthrough / 视障摸图语音导览词',
      '',
      '### 中文导览',
      bundle.audioScriptZh,
      '',
      '### English Narration',
      bundle.audioScriptEn,
      '',
    ].join('\n');
    triggerBrowserDownload(
      new Blob([content], { type: 'text/markdown;charset=utf-8' }),
      filename,
    );
    setExportStatus(filename);
    onExportAnnounce(locale === 'zh' ? '教学指南卡 Markdown' : 'Teaching Guide MD', filename);
  };

  const { printEstimate } = model;
  const audioScript = locale === 'zh' ? model.audioScriptZh : model.audioScriptEn;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* One-Click Exports Card */}
      <section
        aria-label={t.exportHeading}
        className="surface-card rounded-2xl p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.exportHeading}
          </h2>
          <span
            className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {model.combinedMesh.triangleCount.toLocaleString()} tris
          </span>
        </div>

        <button
          type="button"
          onClick={handleDownload3MF}
          aria-label={`${t.download3mf} - ${t.download3mfSub}`}
          className="w-full flex items-center gap-3 p-3.5 rounded-xl text-left transition-all cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-primary-text)',
          }}
        >
          <Layers className="w-5 h-5 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold">{t.download3mf}</div>
            <div className="text-xs opacity-90">{t.download3mfSub}</div>
          </div>
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadSTL}
            aria-label={`${t.downloadStl} - ${t.downloadStlSub}`}
            className="flex items-center gap-2.5 p-3 rounded-xl text-left cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              border: '1.5px solid var(--border-strong)',
            }}
          >
            <Box className="w-5 h-5 shrink-0" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold">{t.downloadStl}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {t.downloadStlSub}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleDownloadGuide}
            aria-label={`${t.downloadGuide} - ${t.downloadGuideSub}`}
            className="flex items-center gap-2.5 p-3 rounded-xl text-left cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              border: '1.5px solid var(--border-strong)',
            }}
          >
            <FileText className="w-5 h-5 shrink-0" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold">{t.downloadGuide}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {t.downloadGuideSub}
              </div>
            </div>
          </button>
        </div>

        {exportStatus && (
          <p
            className="text-xs font-semibold px-3 py-1.5 rounded-lg"
            style={{
              backgroundColor: 'var(--accent-safe-bg)',
              color: 'var(--accent-safe)',
            }}
          >
            ✓ {locale === 'zh' ? '已生成并触发下载：' : 'Generated & downloaded: '}
            <span className="font-mono">{exportStatus}</span>
          </p>
        )}

        {/* Single-Extruder Dual-Color Swap Card */}
        <div
          className="rounded-xl p-3 text-xs border"
          style={{
            backgroundColor: 'var(--accent-warm-soft)',
            borderColor: 'var(--accent-warm)',
            color: 'var(--text-primary)',
          }}
        >
          <p className="font-bold mb-1" style={{ color: 'var(--accent-warm)' }}>
            {t.swapGuideHeading}
          </p>
          <ol className="list-decimal pl-4 space-y-0.5 leading-relaxed">
            {locale === 'zh' ? (
              <>
                <li>
                  切片层高建议 <strong>{printEstimate.recommendedLayerHeightMm.toFixed(2)} mm</strong>（15% 填充，无需支撑，平放热床）。
                </li>
                <li>
                  0 ～ <strong>{printEstimate.colorSwapHeightMm.toFixed(1)} mm</strong>（第 1～{printEstimate.swapLayerNumber} 层）使用<strong>哑光黑色 PLA</strong> 打印底板。
                </li>
                <li>
                  在第 <strong>{printEstimate.swapLayerNumber + 1} 层（Z = {printEstimate.colorSwapHeightMm.toFixed(1)} mm）</strong>添加暂停换料（M600 / Bambu Studio 换色停顿），换上<strong>象牙白 PLA</strong>，既清晰防眩光又服务低视力同学。
                </li>
              </>
            ) : (
              <>
                <li>
                  Slice at <strong>{printEstimate.recommendedLayerHeightMm.toFixed(2)} mm</strong> layer height (15% infill, flat on bed, zero supports).
                </li>
                <li>
                  Print baseplate layers 1–{printEstimate.swapLayerNumber} (0–<strong>{printEstimate.colorSwapHeightMm.toFixed(1)} mm</strong>) in <strong>Matte Black PLA</strong>.
                </li>
                <li>
                  Insert a Pause / Filament Change (M600) at <strong>Layer {printEstimate.swapLayerNumber + 1} (Z = {printEstimate.colorSwapHeightMm.toFixed(1)} mm)</strong> and switch to <strong>Ivory White PLA</strong> for high-contrast low-vision + tactile clarity.
                </li>
              </>
            )}
          </ol>
        </div>
      </section>

      {/* Audio Guide Card */}
      <section
        aria-label={t.audioScriptHeading}
        className="surface-card rounded-2xl p-4 flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.audioScriptHeading}
          </h2>
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="speech-rate-select"
              className="text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              {locale === 'zh' ? '语速' : 'Speed'}
            </label>
            <select
              id="speech-rate-select"
              value={speechRate}
              onChange={(e) => onSpeechRateChange(Number(e.target.value))}
              aria-label={locale === 'zh' ? '语音朗读语速' : 'Narration playback speed'}
              className="text-xs font-mono font-bold px-2 py-1 rounded-lg"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                border: '1.5px solid var(--border-subtle)',
              }}
            >
              <option value={0.82}>0.82×</option>
              <option value={0.96}>1.0×</option>
              <option value={1.15}>1.15×</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleSpeak}
          disabled={!speechOk}
          aria-pressed={isSpeaking}
          aria-label={t.speakGuideAria}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: isSpeaking ? 'var(--accent-danger)' : 'var(--accent-primary)',
            color: isSpeaking ? '#ffffff' : 'var(--accent-primary-text)',
          }}
        >
          {isSpeaking ? (
            <Square className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            {!speechOk
              ? t.speakGuideUnsupported
              : isSpeaking
                ? t.speakGuideStop
                : t.speakGuideStart}
          </span>
        </button>

        <div
          className="rounded-xl p-3 text-xs leading-relaxed border max-h-40 overflow-y-auto"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {audioScript}
        </div>
      </section>
    </div>
  );
}

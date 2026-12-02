import type { BrailleEncodingResult } from '../types';
import type { I18nStrings, Locale } from './i18n';

interface BraillePreviewStripProps {
  braille: BrailleEncodingResult;
  locale: Locale;
  t: I18nStrings;
}

const DOT_GRID_ORDER = [
  [1, 4],
  [2, 5],
  [3, 6],
] as const;

export function BraillePreviewStrip({
  braille,
  locale,
  t,
}: BraillePreviewStripProps) {
  const systemLabel =
    braille.systemUsed === 'nemeth'
      ? locale === 'zh'
        ? 'Nemeth 数学盲文'
        : 'Nemeth Math Braille'
      : braille.systemUsed === 'zh_braille'
        ? locale === 'zh'
          ? '中文拼音盲文转写'
          : 'Chinese Braille Transliteration'
        : locale === 'zh'
          ? 'UEB 国际英语盲文'
          : 'UEB Braille';

  return (
    <div
      className="rounded-xl p-3.5 border"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-subtle)',
      }}
      aria-label={`${t.brailleCellsPreview}: ${braille.input}, ${braille.cellCount} cells, ${braille.dots.length} dots`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
          {t.brailleCellsPreview}
        </span>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span
            className="px-2 py-0.5 rounded-md font-semibold"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {systemLabel}
          </span>
          <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
            {braille.cellCount} {locale === 'zh' ? '字胞' : 'cells'} · {braille.dots.length}{' '}
            {locale === 'zh' ? '球顶凸点' : 'domes'} · {braille.widthMm.toFixed(1)}×
            {braille.heightMm.toFixed(1)}mm
          </span>
        </div>
      </div>

      {/* Visual Tactile Cells */}
      <div
        className="flex flex-wrap gap-1.5 p-2.5 rounded-lg overflow-x-auto"
        style={{
          backgroundColor: '#141820',
          border: '1px solid var(--border-strong)',
        }}
        role="img"
        aria-label={
          locale === 'zh'
            ? `盲文点阵：${braille.unicodeBraille}，对应内容：${braille.transliteration}`
            : `Braille dot matrix ${braille.unicodeBraille} representing ${braille.transliteration}`
        }
      >
        {braille.cells.slice(0, 28).map((cell) => {
          const activeDots = new Set(cell.dots);
          return (
            <div
              key={`${cell.line}-${cell.col}-${cell.index}`}
              className="flex flex-col items-center gap-1 px-1.5 py-1.5 rounded bg-slate-900/90 border border-slate-700/70"
              title={`${cell.sourceToken} (${cell.unicode})`}
            >
              <div className="grid grid-cols-2 gap-1">
                {DOT_GRID_ORDER.flat().map((dotNum) => {
                  const raised = activeDots.has(dotNum);
                  return (
                    <span
                      key={dotNum}
                      className="w-2 h-2 rounded-full block"
                      style={{
                        backgroundColor: raised ? '#fffaf0' : '#2d3748',
                        boxShadow: raised
                          ? '0 0 4px rgba(255, 250, 240, 0.7)'
                          : 'none',
                      }}
                    />
                  );
                })}
              </div>
              <span className="text-[10px] font-mono text-slate-300 leading-none">
                {cell.sourceToken === ' ' ? '␣' : cell.sourceToken.slice(0, 3)}
              </span>
            </div>
          );
        })}
        {braille.cells.length > 28 && (
          <div className="flex items-center px-2 text-xs text-slate-300 font-semibold">
            +{braille.cells.length - 28}
          </div>
        )}
      </div>

      {/* Unicode & Transliteration readout */}
      <div
        className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ color: 'var(--text-secondary)' }}
      >
        <span className="font-mono tracking-widest text-sm" style={{ color: 'var(--text-primary)' }}>
          {braille.unicodeBraille || '⠀'}
        </span>
        <span>
          {locale === 'zh' ? '转写：' : 'Transliteration: '}
          <strong style={{ color: 'var(--text-primary)' }}>{braille.transliteration}</strong>
        </span>
      </div>
    </div>
  );
}

import {
  AlertTriangle,
  CheckCircle2,
  ScanSearch,
  Wand2,
} from 'lucide-react';
import type { ErgonomicsAuditResult } from '../types';
import type { I18nStrings, Locale } from './i18n';

interface ErgonomicsAuditPanelProps {
  audit: ErgonomicsAuditResult;
  lastReflowNotes: string[];
  onAutoFix: () => void;
  onInspectXray: () => void;
  locale: Locale;
  t: I18nStrings;
}

export function ErgonomicsAuditPanel({
  audit,
  lastReflowNotes,
  onAutoFix,
  onInspectXray,
  locale,
  t,
}: ErgonomicsAuditPanelProps) {
  const passed = audit.passed;

  return (
    <section
      aria-label={t.ergonomicsHeading}
      className="surface-card rounded-2xl p-4 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
          {t.ergonomicsHeading}
        </h2>
        <span
          className="text-xs font-mono font-bold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0"
          style={{
            backgroundColor: passed ? 'var(--accent-safe-bg)' : 'var(--accent-danger-bg)',
            color: passed ? 'var(--accent-safe)' : 'var(--accent-danger)',
            border: `1px solid ${passed ? 'var(--accent-safe)' : 'var(--accent-danger)'}`,
          }}
        >
          min {audit.minClearanceMm.toFixed(2)} / {audit.requiredMinClearanceMm.toFixed(1)} mm
        </span>
      </div>

      {/* Primary Status Box */}
      <div
        className="rounded-xl p-3.5 border flex items-start gap-3"
        style={{
          backgroundColor: passed ? 'var(--accent-safe-bg)' : 'var(--accent-danger-bg)',
          borderColor: passed ? 'var(--accent-safe)' : 'var(--accent-danger)',
        }}
      >
        {passed ? (
          <CheckCircle2
            className="w-5 h-5 shrink-0 mt-0.5"
            style={{ color: 'var(--accent-safe)' }}
            aria-hidden="true"
          />
        ) : (
          <AlertTriangle
            className="w-5 h-5 shrink-0 mt-0.5"
            style={{ color: 'var(--accent-danger)' }}
            aria-hidden="true"
          />
        )}
        <div className="flex-1 min-w-0">
          <p
            className="text-sm font-bold"
            style={{
              color: passed ? 'var(--accent-safe)' : 'var(--accent-danger)',
            }}
          >
            {passed ? t.auditPassTitle : t.auditWarnTitle(audit.issueCount)}
          </p>
          <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {passed
              ? t.auditPassBody(audit.minClearanceMm)
              : t.auditWarnBody(audit.minClearanceMm)}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      {!passed ? (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onAutoFix}
            aria-label={t.autoFixSpacing}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold leading-snug cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-text)',
            }}
          >
            <Wand2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.autoFixSpacing}</span>
          </button>
          <button
            type="button"
            onClick={onInspectXray}
            aria-label={t.modeXray}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              border: '1.5px solid var(--border-strong)',
            }}
          >
            <ScanSearch className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.modeXray}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onInspectXray}
          aria-label={t.modeXray}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            border: '1.5px solid var(--border-subtle)',
          }}
        >
          <ScanSearch className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{locale === 'zh' ? '进入 8mm 指尖 X 光透视核验' : 'Inspect in 8mm Fingertip X-Ray'}</span>
        </button>
      )}

      {/* Reflow feedback notes */}
      {lastReflowNotes.length > 0 && (
        <div
          className="rounded-xl p-3 text-xs border"
          style={{
            backgroundColor: 'var(--accent-warm-soft)',
            borderColor: 'var(--accent-warm)',
            color: 'var(--text-primary)',
          }}
        >
          <p className="font-bold mb-1" style={{ color: 'var(--accent-warm)' }}>
            {t.autoFixedDone}
          </p>
          <ul className="list-disc pl-4 space-y-0.5">
            {lastReflowNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Collision hotspot list */}
      {audit.issues.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
            {t.collisionListTitle}
          </h3>
          <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {audit.issues.slice(0, 6).map((issue) => (
              <li
                key={issue.id}
                className="rounded-lg px-3 py-2 text-xs border"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span>{locale === 'zh' ? issue.messageZh : issue.messageEn}</span>
                  <span
                    className="font-mono shrink-0"
                    style={{ color: 'var(--accent-danger)' }}
                  >
                    {issue.clearanceMm.toFixed(2)}mm
                  </span>
                </div>
                <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  ({issue.position.x.toFixed(1)}, {issue.position.y.toFixed(1)}) mm
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

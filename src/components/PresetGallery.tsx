import { Search } from 'lucide-react';
import type { GradeLevel, TactileCategory, TactilePreset } from '../types';
import type { I18nStrings, Locale } from './i18n';

interface PresetGalleryProps {
  presets: TactilePreset[];
  activeCategory: TactileCategory;
  activePresetId: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectPreset: (preset: TactilePreset) => void;
  locale: Locale;
  t: I18nStrings;
}

const GRADE_LABELS: Record<GradeLevel, { zh: string; en: string }> = {
  k12_elementary: { zh: '小学', en: 'Elem' },
  k12_middle: { zh: '初中', en: 'Middle' },
  k12_high: { zh: '高中', en: 'High' },
  university: { zh: '大学', en: 'Univ' },
};

export function PresetGallery({
  presets,
  activeCategory,
  activePresetId,
  searchQuery,
  onSearchChange,
  onSelectPreset,
  locale,
  t,
}: PresetGalleryProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = presets.filter((p) => {
    if (!normalizedQuery && p.category !== activeCategory) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      p.titleZh,
      p.titleEn,
      p.subtitleZh,
      p.subtitleEn,
      p.descriptionZh,
      p.descriptionEn,
      ...p.tags,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  return (
    <aside
      aria-label={t.galleryHeading}
      className="surface-card rounded-2xl p-4 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          {t.galleryHeading}
        </h2>
        <span
          className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {t.galleryCount(presets.length)}
        </span>
      </div>

      {/* Accessible Search Input */}
      <div className="relative">
        <Search
          className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--text-muted)' }}
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t.gallerySearchPlaceholder}
          aria-label={t.gallerySearchPlaceholder}
          className="w-full pl-9 pr-3 py-2 rounded-xl text-sm font-medium"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            border: '1.5px solid var(--border-subtle)',
          }}
        />
      </div>

      {/* Category summary helper */}
      {!normalizedQuery && (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {t.categories[activeCategory].desc}
        </p>
      )}

      {/* Preset List */}
      <div
        role="listbox"
        aria-label={t.galleryHeading}
        className="flex flex-col gap-2 max-h-[540px] overflow-y-auto pr-1"
      >
        {filtered.length === 0 ? (
          <p
            className="text-sm py-8 text-center rounded-xl border border-dashed"
            style={{
              color: 'var(--text-muted)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {locale === 'zh'
              ? '未找到匹配的教具，请尝试清空搜索词'
              : 'No matching tactile aids found. Try clearing your search.'}
          </p>
        ) : (
          filtered.map((preset) => {
            const isSelected = preset.id === activePresetId;
            const title = locale === 'zh' ? preset.titleZh : preset.titleEn;
            const subtitle = locale === 'zh' ? preset.subtitleZh : preset.subtitleEn;
            const grade = GRADE_LABELS[preset.gradeLevel][locale];

            return (
              <button
                key={preset.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                aria-label={`${title} — ${subtitle} (${grade})`}
                onClick={() => onSelectPreset(preset)}
                className="w-full text-left p-3 rounded-xl transition-all cursor-pointer flex flex-col gap-1"
                style={{
                  backgroundColor: isSelected ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                  color: isSelected ? 'var(--accent-primary-text)' : 'var(--text-primary)',
                  border: `1.5px solid ${
                    isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)'
                  }`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-bold leading-snug">{title}</span>
                  <span
                    className="shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-md"
                    style={{
                      backgroundColor: isSelected
                        ? 'rgba(255,255,255,0.2)'
                        : 'var(--bg-subtle)',
                      color: isSelected
                        ? 'var(--accent-primary-text)'
                        : 'var(--text-secondary)',
                    }}
                  >
                    {grade}
                  </span>
                </div>
                <span
                  className="text-xs leading-snug line-clamp-2"
                  style={{
                    color: isSelected
                      ? 'var(--accent-primary-text)'
                      : 'var(--text-secondary)',
                    opacity: isSelected ? 0.92 : 1,
                  }}
                >
                  {subtitle}
                </span>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}

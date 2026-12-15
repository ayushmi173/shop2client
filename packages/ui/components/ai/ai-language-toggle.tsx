'use client';

import { useLanguageStore, type WebLanguage } from '@/stores/language';

/**
 * Lets the user pick the language MistriPe AI replies in — before they ask
 * anything. The choice is stored in the same persisted language store the
 * site header uses, so it also sets the app language and is sent with the
 * first AI request (`language: 'en' | 'hi'`).
 */
export function AiLanguageToggle({ className = '' }: { className?: string }) {
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);

  const options: Array<{ value: WebLanguage; label: string }> = [
    { value: 'en', label: 'English' },
    { value: 'hi', label: 'हिंदी' },
  ];

  return (
    <div
      className={`flex items-center gap-2 ${className}`}
      role="group"
      aria-label="MistriPe AI reply language / भाषा चुनें"
    >
      <span className="text-xs font-medium text-muted-foreground">
        {language === 'hi' ? 'जवाब की भाषा' : 'Reply in'}
      </span>
      {options.map((option) => {
        const active = language === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => setLanguage(option.value)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export type CountryOption = {
  code: string;
  name: string;
  dial: string;
  flag: string;
};

const RAW_COUNTRIES: ReadonlyArray<readonly [string, string, string, string]> =
  [
    ['IN', 'India', '+91', '🇮🇳'],
    ['US', 'United States', '+1', '🇺🇸'],
    ['GB', 'United Kingdom', '+44', '🇬🇧'],
    ['AE', 'United Arab Emirates', '+971', '🇦🇪'],
    ['SA', 'Saudi Arabia', '+966', '🇸🇦'],
    ['AF', 'Afghanistan', '+93', '🇦🇫'],
    ['AL', 'Albania', '+355', '🇦🇱'],
    ['DZ', 'Algeria', '+213', '🇩🇿'],
    ['AD', 'Andorra', '+376', '🇦🇩'],
    ['AO', 'Angola', '+244', '🇦🇴'],
    ['AG', 'Antigua and Barbuda', '+1', '🇦🇬'],
    ['AR', 'Argentina', '+54', '🇦🇷'],
    ['AM', 'Armenia', '+374', '🇦🇲'],
    ['AU', 'Australia', '+61', '🇦🇺'],
    ['AT', 'Austria', '+43', '🇦🇹'],
    ['AZ', 'Azerbaijan', '+994', '🇦🇿'],
    ['BS', 'Bahamas', '+1', '🇧🇸'],
    ['BH', 'Bahrain', '+973', '🇧🇭'],
    ['BD', 'Bangladesh', '+880', '🇧🇩'],
    ['BB', 'Barbados', '+1', '🇧🇧'],
    ['BY', 'Belarus', '+375', '🇧🇾'],
    ['BE', 'Belgium', '+32', '🇧🇪'],
    ['BZ', 'Belize', '+501', '🇧🇿'],
    ['BJ', 'Benin', '+229', '🇧🇯'],
    ['BT', 'Bhutan', '+975', '🇧🇹'],
    ['BO', 'Bolivia', '+591', '🇧🇴'],
    ['BA', 'Bosnia and Herzegovina', '+387', '🇧🇦'],
    ['BW', 'Botswana', '+267', '🇧🇼'],
    ['BR', 'Brazil', '+55', '🇧🇷'],
    ['BN', 'Brunei', '+673', '🇧🇳'],
    ['BG', 'Bulgaria', '+359', '🇧🇬'],
    ['BF', 'Burkina Faso', '+226', '🇧🇫'],
    ['BI', 'Burundi', '+257', '🇧🇮'],
    ['KH', 'Cambodia', '+855', '🇰🇭'],
    ['CM', 'Cameroon', '+237', '🇨🇲'],
    ['CA', 'Canada', '+1', '🇨🇦'],
    ['CV', 'Cape Verde', '+238', '🇨🇻'],
    ['CF', 'Central African Republic', '+236', '🇨🇫'],
    ['TD', 'Chad', '+235', '🇹🇩'],
    ['CL', 'Chile', '+56', '🇨🇱'],
    ['CN', 'China', '+86', '🇨🇳'],
    ['CO', 'Colombia', '+57', '🇨🇴'],
    ['KM', 'Comoros', '+269', '🇰🇲'],
    ['CG', 'Congo', '+242', '🇨🇬'],
    ['CD', 'Congo (DRC)', '+243', '🇨🇩'],
    ['CR', 'Costa Rica', '+506', '🇨🇷'],
    ['HR', 'Croatia', '+385', '🇭🇷'],
    ['CU', 'Cuba', '+53', '🇨🇺'],
    ['CY', 'Cyprus', '+357', '🇨🇾'],
    ['CZ', 'Czech Republic', '+420', '🇨🇿'],
    ['DK', 'Denmark', '+45', '🇩🇰'],
    ['DJ', 'Djibouti', '+253', '🇩🇯'],
    ['DM', 'Dominica', '+1', '🇩🇲'],
    ['DO', 'Dominican Republic', '+1', '🇩🇴'],
    ['EC', 'Ecuador', '+593', '🇪🇨'],
    ['EG', 'Egypt', '+20', '🇪🇬'],
    ['SV', 'El Salvador', '+503', '🇸🇻'],
    ['GQ', 'Equatorial Guinea', '+240', '🇬🇶'],
    ['ER', 'Eritrea', '+291', '🇪🇷'],
    ['EE', 'Estonia', '+372', '🇪🇪'],
    ['SZ', 'Eswatini', '+268', '🇸🇿'],
    ['ET', 'Ethiopia', '+251', '🇪🇹'],
    ['FJ', 'Fiji', '+679', '🇫🇯'],
    ['FI', 'Finland', '+358', '🇫🇮'],
    ['FR', 'France', '+33', '🇫🇷'],
    ['GA', 'Gabon', '+241', '🇬🇦'],
    ['GM', 'Gambia', '+220', '🇬🇲'],
    ['GE', 'Georgia', '+995', '🇬🇪'],
    ['DE', 'Germany', '+49', '🇩🇪'],
    ['GH', 'Ghana', '+233', '🇬🇭'],
    ['GR', 'Greece', '+30', '🇬🇷'],
    ['GD', 'Grenada', '+1', '🇬🇩'],
    ['GT', 'Guatemala', '+502', '🇬🇹'],
    ['GN', 'Guinea', '+224', '🇬🇳'],
    ['GW', 'Guinea-Bissau', '+245', '🇬🇼'],
    ['GY', 'Guyana', '+592', '🇬🇾'],
    ['HT', 'Haiti', '+509', '🇭🇹'],
    ['HN', 'Honduras', '+504', '🇭🇳'],
    ['HK', 'Hong Kong', '+852', '🇭🇰'],
    ['HU', 'Hungary', '+36', '🇭🇺'],
    ['IS', 'Iceland', '+354', '🇮🇸'],
    ['ID', 'Indonesia', '+62', '🇮🇩'],
    ['IR', 'Iran', '+98', '🇮🇷'],
    ['IQ', 'Iraq', '+964', '🇮🇶'],
    ['IE', 'Ireland', '+353', '🇮🇪'],
    ['IL', 'Israel', '+972', '🇮🇱'],
    ['IT', 'Italy', '+39', '🇮🇹'],
    ['CI', 'Ivory Coast', '+225', '🇨🇮'],
    ['JM', 'Jamaica', '+1', '🇯🇲'],
    ['JP', 'Japan', '+81', '🇯🇵'],
    ['JO', 'Jordan', '+962', '🇯🇴'],
    ['KZ', 'Kazakhstan', '+7', '🇰🇿'],
    ['KE', 'Kenya', '+254', '🇰🇪'],
    ['KI', 'Kiribati', '+686', '🇰🇮'],
    ['KW', 'Kuwait', '+965', '🇰🇼'],
    ['KG', 'Kyrgyzstan', '+996', '🇰🇬'],
    ['LA', 'Laos', '+856', '🇱🇦'],
    ['LV', 'Latvia', '+371', '🇱🇻'],
    ['LB', 'Lebanon', '+961', '🇱🇧'],
    ['LS', 'Lesotho', '+266', '🇱🇸'],
    ['LR', 'Liberia', '+231', '🇱🇷'],
    ['LY', 'Libya', '+218', '🇱🇾'],
    ['LI', 'Liechtenstein', '+423', '🇱🇮'],
    ['LT', 'Lithuania', '+370', '🇱🇹'],
    ['LU', 'Luxembourg', '+352', '🇱🇺'],
    ['MO', 'Macau', '+853', '🇲🇴'],
    ['MG', 'Madagascar', '+261', '🇲🇬'],
    ['MW', 'Malawi', '+265', '🇲🇼'],
    ['MY', 'Malaysia', '+60', '🇲🇾'],
    ['MV', 'Maldives', '+960', '🇲🇻'],
    ['ML', 'Mali', '+223', '🇲🇱'],
    ['MT', 'Malta', '+356', '🇲🇹'],
    ['MH', 'Marshall Islands', '+692', '🇲🇭'],
    ['MR', 'Mauritania', '+222', '🇲🇷'],
    ['MU', 'Mauritius', '+230', '🇲🇺'],
    ['MX', 'Mexico', '+52', '🇲🇽'],
    ['FM', 'Micronesia', '+691', '🇫🇲'],
    ['MD', 'Moldova', '+373', '🇲🇩'],
    ['MC', 'Monaco', '+377', '🇲🇨'],
    ['MN', 'Mongolia', '+976', '🇲🇳'],
    ['ME', 'Montenegro', '+382', '🇲🇪'],
    ['MA', 'Morocco', '+212', '🇲🇦'],
    ['MZ', 'Mozambique', '+258', '🇲🇿'],
    ['MM', 'Myanmar', '+95', '🇲🇲'],
    ['NA', 'Namibia', '+264', '🇳🇦'],
    ['NR', 'Nauru', '+674', '🇳🇷'],
    ['NP', 'Nepal', '+977', '🇳🇵'],
    ['NL', 'Netherlands', '+31', '🇳🇱'],
    ['NZ', 'New Zealand', '+64', '🇳🇿'],
    ['NI', 'Nicaragua', '+505', '🇳🇮'],
    ['NE', 'Niger', '+227', '🇳🇪'],
    ['NG', 'Nigeria', '+234', '🇳🇬'],
    ['KP', 'North Korea', '+850', '🇰🇵'],
    ['MK', 'North Macedonia', '+389', '🇲🇰'],
    ['NO', 'Norway', '+47', '🇳🇴'],
    ['OM', 'Oman', '+968', '🇴🇲'],
    ['PK', 'Pakistan', '+92', '🇵🇰'],
    ['PW', 'Palau', '+680', '🇵🇼'],
    ['PS', 'Palestine', '+970', '🇵🇸'],
    ['PA', 'Panama', '+507', '🇵🇦'],
    ['PG', 'Papua New Guinea', '+675', '🇵🇬'],
    ['PY', 'Paraguay', '+595', '🇵🇾'],
    ['PE', 'Peru', '+51', '🇵🇪'],
    ['PH', 'Philippines', '+63', '🇵🇭'],
    ['PL', 'Poland', '+48', '🇵🇱'],
    ['PT', 'Portugal', '+351', '🇵🇹'],
    ['QA', 'Qatar', '+974', '🇶🇦'],
    ['RO', 'Romania', '+40', '🇷🇴'],
    ['RU', 'Russia', '+7', '🇷🇺'],
    ['RW', 'Rwanda', '+250', '🇷🇼'],
    ['KN', 'Saint Kitts and Nevis', '+1', '🇰🇳'],
    ['LC', 'Saint Lucia', '+1', '🇱🇨'],
    ['VC', 'Saint Vincent and the Grenadines', '+1', '🇻🇨'],
    ['WS', 'Samoa', '+685', '🇼🇸'],
    ['SM', 'San Marino', '+378', '🇸🇲'],
    ['ST', 'Sao Tome and Principe', '+239', '🇸🇹'],
    ['SN', 'Senegal', '+221', '🇸🇳'],
    ['RS', 'Serbia', '+381', '🇷🇸'],
    ['SC', 'Seychelles', '+248', '🇸🇨'],
    ['SL', 'Sierra Leone', '+232', '🇸🇱'],
    ['SG', 'Singapore', '+65', '🇸🇬'],
    ['SK', 'Slovakia', '+421', '🇸🇰'],
    ['SI', 'Slovenia', '+386', '🇸🇮'],
    ['SB', 'Solomon Islands', '+677', '🇸🇧'],
    ['SO', 'Somalia', '+252', '🇸🇴'],
    ['ZA', 'South Africa', '+27', '🇿🇦'],
    ['KR', 'South Korea', '+82', '🇰🇷'],
    ['SS', 'South Sudan', '+211', '🇸🇸'],
    ['ES', 'Spain', '+34', '🇪🇸'],
    ['LK', 'Sri Lanka', '+94', '🇱🇰'],
    ['SD', 'Sudan', '+249', '🇸🇩'],
    ['SR', 'Suriname', '+597', '🇸🇷'],
    ['SE', 'Sweden', '+46', '🇸🇪'],
    ['CH', 'Switzerland', '+41', '🇨🇭'],
    ['SY', 'Syria', '+963', '🇸🇾'],
    ['TW', 'Taiwan', '+886', '🇹🇼'],
    ['TJ', 'Tajikistan', '+992', '🇹🇯'],
    ['TZ', 'Tanzania', '+255', '🇹🇿'],
    ['TH', 'Thailand', '+66', '🇹🇭'],
    ['TL', 'Timor-Leste', '+670', '🇹🇱'],
    ['TG', 'Togo', '+228', '🇹🇬'],
    ['TO', 'Tonga', '+676', '🇹🇴'],
    ['TT', 'Trinidad and Tobago', '+1', '🇹🇹'],
    ['TN', 'Tunisia', '+216', '🇹🇳'],
    ['TR', 'Turkey', '+90', '🇹🇷'],
    ['TM', 'Turkmenistan', '+993', '🇹🇲'],
    ['TV', 'Tuvalu', '+688', '🇹🇻'],
    ['UG', 'Uganda', '+256', '🇺🇬'],
    ['UA', 'Ukraine', '+380', '🇺🇦'],
    ['UY', 'Uruguay', '+598', '🇺🇾'],
    ['UZ', 'Uzbekistan', '+998', '🇺🇿'],
    ['VU', 'Vanuatu', '+678', '🇻🇺'],
    ['VA', 'Vatican City', '+39', '🇻🇦'],
    ['VE', 'Venezuela', '+58', '🇻🇪'],
    ['VN', 'Vietnam', '+84', '🇻🇳'],
    ['YE', 'Yemen', '+967', '🇾🇪'],
    ['ZM', 'Zambia', '+260', '🇿🇲'],
    ['ZW', 'Zimbabwe', '+263', '🇿🇼'],
  ];

export const COUNTRIES: CountryOption[] = RAW_COUNTRIES.map(
  ([code, name, dial, flag]) => ({ code, name, dial, flag }),
);

export const DEFAULT_COUNTRY = COUNTRIES[0];

/** Splits an optional E.164 or raw phone param into country + local digits. */
export function splitPhoneWithCountry(raw: string | null): {
  country: CountryOption;
  digits: string;
} {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return { country: DEFAULT_COUNTRY, digits: '' };

  if (trimmed.startsWith('+')) {
    const sorted = [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length);
    const matched = sorted.find((c) => trimmed.startsWith(c.dial));
    if (matched) {
      return {
        country: matched,
        digits: trimmed.slice(matched.dial.length).replace(/\D/g, ''),
      };
    }
  }

  return {
    country: DEFAULT_COUNTRY,
    digits: trimmed.replace(/\D/g, ''),
  };
}

export function formatE164(dial: string, localInput: string): string {
  const digits = localInput.replace(/\D/g, '');
  if (!digits) return '';
  return `${dial}${digits}`;
}

/**
 * Renders a real flag image instead of the regional-indicator emoji.
 * Emoji flags (🇮🇳) render as two letters ("IN"), boxes, or nothing on
 * Windows browsers and many Android devices, so we load the flag from
 * flagcdn and only fall back to the emoji if the image fails to load.
 */
export function CountryFlag({ code, flag }: { code: string; flag: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span aria-hidden="true" className="shrink-0 text-base leading-none">
        {flag}
      </span>
    );
  }

  return (
    <img
      src={`https://flagcdn.com/w80/${code.toLowerCase()}.png`}
      alt=""
      aria-hidden="true"
      width={22}
      height={16}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-4 w-[22px] shrink-0 rounded-[3px] object-cover ring-1 ring-black/10"
    />
  );
}

export function CountryCodeSelect({
  value,
  onChange,
  disabled,
}: {
  value: CountryOption;
  onChange: (country: CountryOption) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      setMenuPos({
        top: rect.bottom + 6,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 264)),
      });
    };

    updatePosition();

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filtered = COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      c.dial.includes(query.trim()) ||
      c.code.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={`Country code ${value.name} ${value.dial}`}
        aria-expanded={open}
        onClick={() => {
          setQuery('');
          setOpen((prev) => !prev);
        }}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
      >
        <CountryFlag code={value.code} flag={value.flag} />
        <span>{value.dial}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </button>

      {open &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-64 rounded-xl border border-border bg-background p-2 shadow-xl"
          >
            <div className="mb-2 flex items-center gap-2 rounded-lg border border-input px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country or code..."
                autoFocus
                className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="max-h-56 overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="px-2 py-3 text-center text-xs text-muted-foreground">
                  No matching countries
                </p>
              ) : (
                filtered.map((country) => (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => {
                      onChange(country);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted',
                      country.code === value.code &&
                        'bg-primary/10 font-semibold text-primary',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <CountryFlag code={country.code} flag={country.flag} />
                      <span className="truncate">{country.name}</span>
                    </span>
                    <span className="ml-2 shrink-0 text-muted-foreground">
                      {country.dial}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

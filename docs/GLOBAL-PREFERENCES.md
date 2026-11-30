# Global theme/language implementation contract (active)

Latest request supersedes fixed-display cancellation. Keep brand/layout. Three locales id/en/zh (Simplified Chinese), three saved themes light/dark/system. Settings uses draft state; Save applies globally and persists, Cancel resets draft only; no reload/logout required. Language names remain native, without country flags.

## Shared contracts
- lib/i18n.ts exports `t(message:string, vars?:Record<string,string|number>, language?:Language):string`, `translate(message,language,vars?)`, `getLanguage()`, Language='id'|'en'|'zh', Theme='light'|'dark'|'system'. Indonesian message keys, explicit namespace JSON dictionaries in lib/locales/{id,en,zh}/{public,dashboard,land,land-public,workflows,errors,common}.json. Dictionaries interface only, never names/property title/address/description/CMS user content. Translation safe vars, fallback id, missing-key detection. HTTP negotiation accepts zh/zh-CN/zh-Hans; storage uses zh.
- components/shared/Preferences.tsx exports PreferencesProvider and usePreferences()->{language,theme,resolvedTheme,save(preferences:{language,theme}):Promise<void>,saving,error}; useI18n()->{t,language,formatNumber,formatDate,formatCurrency}. t is reactive via useI18n / usePreferences subscription. Never key/remount application/forms.
- Account precedence wins on login/mount, visitor preferences separate local key papsel.visitor.preferences; account preferences never overwrite visitor storage. Logout restores visitor. No write default during bootstrap. Auth event papsel:auth from Api. Save waits bootstrap, merge server prefs. Race generation guard.
- lib/format.ts existing id helpers remain; new i18n formatters locale id-ID/en-GB/zh-CN, IDR, WIT (Asia/Jayapura). Currency and timezone do not change with interface language.
- Theme root data-theme resolved light/dark, data-theme-preference actual saved value; root before-paint script ignores untrusted data. System live matchMedia. No inversion of logos/media.

## Ownership
Parent: lib/i18n.ts, common JSON, shared Preferences.tsx, shared AppearanceSettings.tsx, Api.tsx, app/layout.tsx, app/themes.css, docs/integration/QA. Create dictionary placeholders first so parallel imports always resolve.
Public child: components/public/**, app/(public)/** app/not-found.tsx; public JSON id/en; tests/i18n-public*. Only this scope.
Dashboard child: components/dashboard/**; dashboard JSON id/en; tests/i18n-dashboard*. Import AppearanceSettings from shared into Account appearance tab; parent creates that actual component BEFORE consumers. Do not edit Api/provider/root/CSS. Static arrays translate at render, helper shared components all labels translated; UGC untouched. Charts status labels etc.
Backend child: lib/backend.ts accounts.ts types.ts http.ts reports.ts platform.ts only when needed; errors JSON id/en; backend preference/error/report/notification tests. Retain JSONB generic preferences, transactions/limits; no migration needed. New notifications should preserve key+vars if adding metadata requires migration then coordinate first, otherwise localize at retrieval from safe templates without translating UGC. No DB persistent CLI while main dev server active. All tests memory:true.

## Validation
TDD meaningful failing behavior before fix. Build, typecheck, full tests, browser public/dashboard/admin nine combinations; save/cancel, persistence, account isolation, system live/manual override, UGC intact, screenshots mobile/desktop. Chinese targeted isolated browser QA: `QA_SCRIPT=scripts/verify-chinese-preferences.mjs node scripts/verify-isolated-admin.mjs`. No claim full coverage based only dictionaries. Old fixed-only tests must be replaced but keep security/data integrity assertions.

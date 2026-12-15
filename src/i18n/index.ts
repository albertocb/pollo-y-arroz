import { en, MessageKey, Messages } from './en';
import { es } from './es';

export type { MessageKey } from './en';
export type Language = 'en' | 'es';

const MESSAGES: Record<Language, Messages> = { en, es };

/** The phone's language if the app has it; Spanish otherwise (the app's main language). */
export function deviceLanguage(): Language {
    try {
        const locale = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
        return locale.startsWith('en') ? 'en' : 'es';
    } catch {
        return 'es';
    }
}

export type Vars = Record<string, string | number>;

/** The text for `key`, with each {name} replaced by `vars.name`. */
export function translate(language: Language, key: MessageKey, vars?: Vars): string {
    const text = MESSAGES[language][key] ?? es[key];
    return vars ? text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match)) : text;
}

/** Text in the phone's language. A language setting in Profile comes later. */
export function t(key: MessageKey, vars?: Vars): string {
    return translate(deviceLanguage(), key, vars);
}

/** Keys that may hold personal data, credentials or identity documents. */
const SENSITIVE_KEY = /token|authorization|cookie|password|otp|secret|phone|e-?mail|name|address|card|cin|nin|dob|birth|selfie|photo|uri|lat|lng|longitude|latitude/i;

const JWT = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const BEARER = /Bearer\s+[\w.~+/=-]+/gi;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE = /(?:\+?213|\b0)[\s.-]?[567](?:[\s.-]?\d){8}\b/g;
const LONG_NUMBER = /\b\d{9,}\b/g;

const scrubText = (text: string) =>
    text
        .replace(BEARER, '[filtré]')
        .replace(JWT, '[filtré]')
        .replace(EMAIL, '[filtré]')
        .replace(PHONE, '[filtré]')
        .replace(LONG_NUMBER, '[filtré]');

function scrub(value: any, depth = 0): any {
    if (typeof value === 'string') return scrubText(value);
    if (!value || typeof value !== 'object') return value;
    if (depth > 6) return '[filtré]';
    if (Array.isArray(value)) return value.map((item) => scrub(item, depth + 1));
    return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
            key,
            SENSITIVE_KEY.test(key) ? '[filtré]' : scrub(item, depth + 1),
        ]),
    );
}

/** Sentry `beforeSend`: keep the crash, drop who it happened to. */
export function scrubEvent<T extends Record<string, any>>(event: T): T {
    const clean: Record<string, any> = { ...event };

    if (clean.request) {
        // No headers, cookies, body or query string
        clean.request = { method: clean.request.method, url: clean.request.url?.split('?')[0] };
    }
    if (clean.user) clean.user = { id: clean.user.id };
    if (clean.message) clean.message = scrub(clean.message);
    if (clean.extra) clean.extra = scrub(clean.extra);
    if (clean.breadcrumbs) clean.breadcrumbs = clean.breadcrumbs.map(scrubBreadcrumb);
    if (clean.exception?.values) {
        clean.exception = {
            ...clean.exception,
            values: clean.exception.values.map((item: any) => ({
                ...item,
                value: typeof item.value === 'string' ? scrubText(item.value) : item.value,
            })),
        };
    }
    return clean as T;
}

/** Sentry `beforeBreadcrumb`: same rule for the trail leading to the crash. */
export function scrubBreadcrumb<T extends Record<string, any>>(breadcrumb: T): T {
    const clean: Record<string, any> = { ...breadcrumb };
    if (clean.message) clean.message = scrub(clean.message);
    if (clean.data) {
        clean.data = scrub(clean.data);
        if (typeof clean.data.url === 'string') clean.data.url = clean.data.url.split('?')[0];
    }
    return clean as T;
}

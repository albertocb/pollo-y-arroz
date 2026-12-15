/** Lower case without accents, so "platano" finds "Plátano". */
export function normalizeForSearch(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .trim();
}

/** Every word of the query appears somewhere in the name. */
export function matchesQuery(name: string, query: string): boolean {
    const haystack = normalizeForSearch(name);
    return normalizeForSearch(query)
        .split(/\s+/)
        .filter(Boolean)
        .every((word) => haystack.includes(word));
}

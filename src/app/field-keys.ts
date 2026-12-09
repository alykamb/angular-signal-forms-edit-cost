/** Both examples use the same flat model shape and stable field names. */
export function fieldKeys(count: number): string[] {
    return Array.from({ length: count }, (_, index) => `field${index}`);
}

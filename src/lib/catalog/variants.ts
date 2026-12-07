import type { CatalogProduct, CatalogVariant } from "./types";

export type SelectedOptions = Record<string, string>;

export function isDefaultTitleVariant(product: CatalogProduct) {
  const [variant] = product.variants;
  return product.variants.length === 1
    && variant?.title.trim().toLocaleLowerCase("en-US") === "default title"
    && variant.selectedOptions.every((option) => option.name === "Title" && option.value === "Default Title");
}

export function getOptionNames(variants: CatalogVariant[]) {
  return [...new Set(variants.flatMap((variant) => variant.selectedOptions.map((option) => option.name)).filter((name) => name !== "Title"))];
}

export function initialSelection(variants: CatalogVariant[]): SelectedOptions {
  const variant = variants.find((candidate) => candidate.availableForSale) ?? variants[0];
  return Object.fromEntries(variant?.selectedOptions.filter((option) => option.name !== "Title").map((option) => [option.name, option.value]) ?? []);
}

export function selectedVariant(variants: CatalogVariant[], selection: SelectedOptions) {
  return variants.find((variant) => variant.selectedOptions
    .filter((option) => option.name !== "Title")
    .every((option) => selection[option.name] === option.value)) ?? null;
}

export function optionValues(variants: CatalogVariant[], optionName: string) {
  return [...new Set(variants.flatMap((variant) => variant.selectedOptions.filter((option) => option.name === optionName).map((option) => option.value)))];
}

/** Physical area of a `W×H` / `W x H` value (units ignored), or null when it is not a size. */
export function sizeArea(value: string) {
  const match = value.match(/(\d+(?:\.\d+)?)\s*(?:in(?:ch(?:es)?)?|")?\s*[×xX]\s*(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) * Number(match[2]) : null;
}

/** Option values for display: ascending physical area when every value parses as a size, otherwise Shopify order. */
export function orderedOptionValues(variants: CatalogVariant[], optionName: string) {
  const values = optionValues(variants, optionName);
  const areas = values.map(sizeArea);
  if (values.length < 2 || areas.some((area) => area === null)) return values;
  return values
    .map((value, index) => ({ value, index, area: areas[index] as number }))
    .sort((a, b) => a.area - b.area || a.index - b.index)
    .map((entry) => entry.value);
}

/**
 * A value is selectable when it exists in ANY available variant. The other
 * options are snapped by `selectOptionValue`, so no value is a dead end.
 * (`selection` is kept for call-site compatibility.)
 */
export function isOptionValueSelectable(variants: CatalogVariant[], _selection: SelectedOptions, optionName: string, optionValue: string) {
  void _selection;
  return variants.some((variant) => variant.availableForSale && variant.selectedOptions.some((option) => option.name === optionName && option.value === optionValue));
}

/**
 * New selection after the shopper picks `value` for `optionName`. Snaps the
 * other options to the available variant containing that value which keeps the
 * most current choices, ties broken by Shopify variant order. Returns the
 * selection unchanged when no available variant has the value.
 */
export function selectOptionValue(variants: CatalogVariant[], selection: SelectedOptions, optionName: string, value: string): SelectedOptions {
  let best: CatalogVariant | null = null;
  let bestScore = -1;
  for (const variant of variants) {
    if (!variant.availableForSale) continue;
    const options = variant.selectedOptions.filter((option) => option.name !== "Title");
    if (!options.some((option) => option.name === optionName && option.value === value)) continue;
    const score = options.filter((option) => option.name !== optionName && selection[option.name] === option.value).length;
    if (score > bestScore) { best = variant; bestScore = score; }
  }
  if (!best) return selection;
  return Object.fromEntries(best.selectedOptions.filter((option) => option.name !== "Title").map((option) => [option.name, option.value]));
}

// In-memory only, so a page reload resets the filters.
let saved = null

export const getSavedQuotationFilters = () => saved
export const saveQuotationFilters = (filters) => {
  saved = filters
}
export const clearSavedQuotationFilters = () => {
  saved = null
}

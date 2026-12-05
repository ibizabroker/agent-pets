import { parseCatalog, type Catalog } from './catalog';

export const readCatalog = async (
  url: string,
  get: typeof fetch = fetch,
): Promise<Catalog | null> => {
  try {
    const response = await get(url);
    return response.ok ? parseCatalog(await response.json()) : null;
  } catch {
    return null;
  }
};

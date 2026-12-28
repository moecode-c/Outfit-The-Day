import { toAppPath } from '@/lib/links';
import { load, REOPEN, save } from '@/lib/storage';

const read = (path: string) => {
  try {
    if (/^(exp\+)?otd:\/\/expo-development-client/.test(path)) return path;
    return toAppPath(path.replace(/^otd:\/\/\/?/, '/')) ?? '/';
  } catch {
    return '/';
  }
};

/** Links from emails and the website ("https://…/ar/account/orders/OTD-1") open the same page in the app. */
export async function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (!initial) return read(path);
  // After switching language the app starts again, and Android hands it the link it was first opened with.
  const reopen = await load<{ path: string; at: number } | null>(REOPEN, null);
  if (reopen) await save(REOPEN, null);
  return reopen && Date.now() - reopen.at < 20_000 ? reopen.path : read(path);
}

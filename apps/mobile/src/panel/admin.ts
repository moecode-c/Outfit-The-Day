import { usePathname } from 'expo-router';
import { useAuth } from '@/lib/store';
import type { IconName } from '@/ui';

/** Every admin page, the permission it needs, and its icon. */
export const ADMIN: [path: string, key: string, perm: string, icon: IconName][] = [
  ['/admin', 'dashboard', '', 'chart'],
  ['/admin/orders', 'orders', 'orders', 'box'],
  ['/admin/products', 'products', 'products', 'tag'],
  ['/admin/sellers', 'sellers', 'sellers', 'store'],
  ['/admin/returns', 'returns', 'orders', 'undo'],
  ['/admin/reviews', 'reviews', 'products', 'star'],
  ['/admin/finance', 'finance', 'finance', 'coin'],
  ['/admin/coupons', 'coupons', 'coupons', 'tag'],
  ['/admin/categories', 'categories', 'catalog', 'grid'],
  ['/admin/content', 'content', 'content', 'image'],
  ['/admin/shipping', 'shipping', 'settings', 'truck'],
  ['/admin/users', 'users', 'users', 'users'],
  ['/admin/reports', 'reports', 'reports', 'file'],
  ['/admin/settings', 'settings', 'settings', 'settings'],
  ['/admin/admins', 'admins', '*', 'user'],
  ['/admin/outbox', 'outbox', 'settings', 'mail'],
];

export function useCan() {
  const perms = useAuth().me?.adminPerms ?? [];
  return (p: string) => !p || perms.includes('*') || perms.includes(p);
}

/** Whether this admin may open the page they are on (it can be reached by a link too). */
export function useAllowed() {
  const can = useCan();
  const path = usePathname();
  const page = ADMIN.filter(([p]) => path === p || path.startsWith(`${p}/`)).sort((a, b) => b[0].length - a[0].length)[0];
  return !page || can(page[2]);
}

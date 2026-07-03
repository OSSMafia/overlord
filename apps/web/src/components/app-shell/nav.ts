import {
  Bell,
  Boxes,
  FileText,
  FolderGit2,
  Gauge,
  Github,
  KeyRound,
  LayoutDashboard,
  Server,
  ShieldAlert,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Primary navigation. Order matches the plan's information architecture. */
export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/vendors', label: 'Vendors', icon: Store },
  { href: '/contractors', label: 'Contractors', icon: Users },
  { href: '/systems', label: 'Systems', icon: Server },
  { href: '/projects', label: 'Projects', icon: FolderGit2 },
  { href: '/github', label: 'GitHub', icon: Github },
  { href: '/security', label: 'Security', icon: ShieldAlert },
  { href: '/contracts', label: 'Contracts', icon: FileText },
  { href: '/costs', label: 'Costs', icon: Wallet },
  { href: '/access', label: 'Access Map', icon: KeyRound },
  { href: '/notifications', label: 'Notifications', icon: Bell },
];

export const SECONDARY_NAV: NavItem[] = [{ href: '/settings', label: 'Settings', icon: Gauge }];

export const BRAND_ICON = Boxes;

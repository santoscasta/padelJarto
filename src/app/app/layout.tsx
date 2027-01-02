import Link from 'next/link';
import { Brand, River } from '@/components/brand/Brand';
import { PushSync } from '@/components/push/PushSync';
import { BottomNav, NoticesLink, TopNav } from '@/components/shell/Nav';
import { suggestionsMail } from '@/app/privacidad/info';
import { NewsButton } from '@/components/shell/News';
import { ToastProvider } from '@/components/ui/Toast';
import { isStaff } from '@/lib/domain/roles';
import { unreadOf } from '@/lib/my-tasks';
import { freshDeps, pendingFor } from '@/lib/queries';
import { requireActive } from '@/lib/session';
import { newsFor } from '@/lib/view/news';

export default async function AppLayout({ children }: LayoutProps<'/app'>) {
  const { member, role } = await requireActive();
  const deps = await freshDeps();
  const [unread, pending] = await Promise.all([unreadOf(deps, member), isStaff(role) ? pendingFor(role) : null]);
  const admin = pending && { pending: pending.total };

  return (
    <ToastProvider>
      <a href="#contenido" className="sr-only z-50 rounded-campo bg-blanco px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Saltar al contenido</a>
      <header className="cabecera sobre-cesped bg-cesped-hondo pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-14 max-w-[1240px] items-center gap-3 px-4 lg:min-h-16 lg:px-8 xl:gap-8">
          <Link href="/app" aria-label="Pádel Náutico, ir a Inicio" className="cabecera-marca"><Brand /></Link>
          <TopNav admin={admin} />
          <div className="ml-auto flex items-center lg:ml-0">
            <NewsButton news={newsFor(role)} mail={suggestionsMail()} />
            <NoticesLink unread={unread} />
          </div>
        </div>
        <River />
      </header>
      <main id="contenido" tabIndex={-1} className="mx-auto max-w-[1240px] px-4 pb-32 pt-4 outline-none lg:px-8 lg:pb-16 lg:pt-8">{children}</main>
      <BottomNav />
      <PushSync memberId={member.id} />
    </ToastProvider>
  );
}

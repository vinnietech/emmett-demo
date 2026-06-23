import { createFileRoute, Outlet, useLocation } from '@tanstack/react-router'
import { AppSidebar, navItems } from '../components/app-sidebar'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '../components/ui/sidebar'

export const Route = createFileRoute('/_layout')({
  component: Layout,
})

function Layout() {
  const { pathname } = useLocation()
  const title = navItems.find((item) => item.to === pathname)?.title ?? 'Taxi Bookings'

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-6">
          <SidebarTrigger className="-ml-2" />
          <h1 className="text-base font-medium">{title}</h1>
        </header>
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

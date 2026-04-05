export const dynamic = 'force-dynamic'

import { Sidebar } from '@/components/layout/sidebar'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="flex-1 ml-56 overflow-auto">
        <div className="p-6 max-w-7xl">
          {children}
        </div>
      </main>
    </div>
  )
}

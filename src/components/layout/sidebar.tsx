'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  ClipboardList,
  ShoppingCart,
  Warehouse,
  Truck,
  FileText,
  Banknote,
  School,
  BookOpen,
  Bot,
  LogOut,
  Building2,
  ScrollText,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/talepler', label: 'Talepler', icon: ClipboardList },
  { href: '/siparisler', label: 'Siparişler', icon: ShoppingCart },
  { href: '/depo', label: 'Depo', icon: Warehouse },
  { href: '/sevkiyat', label: 'Sevkiyat', icon: Truck },
  { href: '/fatura', label: 'Fatura', icon: FileText },
  { href: '/tahsilat', label: 'Tahsilat', icon: Banknote },
  { href: '/okullar', label: 'Okullar', icon: School },
  { href: '/urunler', label: 'Ürünler', icon: BookOpen },
  { href: '/yayinevleri', label: 'Yayınevleri', icon: Building2 },
  { href: '/tedarikciler', label: 'Tedarikçiler', icon: Truck },
  { href: '/log', label: 'İşlem Logu', icon: ScrollText },
  { href: '/agent', label: 'AI Agent', icon: Bot },
]

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <aside className="fixed left-0 top-0 h-screen w-56 bg-gray-900 text-white flex flex-col z-40">
      {/* Logo */}
      <div className="px-4 py-5 border-b border-gray-700">
        <h1 className="text-lg font-bold text-white">📚 Kitap Dağıtım</h1>
        <p className="text-xs text-gray-400 mt-0.5">Operasyon Sistemi</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium mb-1 transition-colors',
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-300 hover:bg-gray-800 hover:text-white'
              )}
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="p-2 border-t border-gray-700">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-400 hover:bg-gray-800 hover:text-white w-full transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Çıkış Yap
        </button>
      </div>
    </aside>
  )
}

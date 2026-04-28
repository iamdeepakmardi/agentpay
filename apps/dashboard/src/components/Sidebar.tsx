"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  Lock,
  BarChart3,
  Webhook,
  Users,
  Star,
  Zap,
} from "lucide-react";

const navItems = [
  { href: "/",             label: "Overview",      icon: LayoutDashboard },
  { href: "/agents",       label: "Agents",        icon: Users           },
  { href: "/wallets",      label: "Wallets",       icon: Wallet          },
  { href: "/transactions", label: "Transactions",  icon: ArrowLeftRight  },
  { href: "/escrow",       label: "Escrow",        icon: Lock            },
  { href: "/usage",        label: "Usage Billing", icon: BarChart3       },
  { href: "/webhooks",     label: "Webhooks",      icon: Webhook         },
  { href: "/reputation",   label: "Reputation",    icon: Star            },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="w-60 flex flex-col border-r"
      style={{
        background: "#161b27",
        borderColor: "#2a3347",
        minHeight: "100vh",
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b" style={{ borderColor: "#2a3347" }}>
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}
        >
          <Zap size={16} className="text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-white tracking-tight">AgentPay</p>
          <p className="text-xs" style={{ color: "#64748b" }}>Payment Rails</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150"
              style={{
                background: active ? "rgba(16,185,129,0.12)" : "transparent",
                color: active ? "#10b981" : "#94a3b8",
                border: active ? "1px solid rgba(16,185,129,0.2)" : "1px solid transparent",
              }}
            >
              <Icon size={16} />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom: live indicator */}
      <div className="px-6 py-4 border-t" style={{ borderColor: "#2a3347" }}>
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full animate-pulse-slow"
            style={{ background: "#10b981" }}
          />
          <span className="text-xs" style={{ color: "#64748b" }}>
            API Live · v0.1.0
          </span>
        </div>
      </div>
    </aside>
  );
}

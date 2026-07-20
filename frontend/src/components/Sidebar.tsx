import type { TabId } from '../types';

interface NavItem {
  id: TabId;
  icon: string;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard',   icon: '📊', label: 'Dashboard'         },
  { id: 'digitalTwin', icon: '🌀', label: 'Digital Twin'      },
  { id: 'standards',   icon: '📜', label: 'Standards Audit'   },
  { id: 'changeLog',   icon: '📝', label: 'Decision Log (ADR)'},
  { id: 'aiSession',   icon: '🤖', label: 'AI Context'        },
  { id: 'roadmap',     icon: '🗺️', label: 'Roadmap Tracker'  },
  { id: 'security',    icon: '🛡️', label: 'Security & RAG'   },
];

interface SidebarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  version?: string;
}

export default function Sidebar({ activeTab, onTabChange, version = 'v0.3.0' }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="logo-container">
        <div className="logo-icon" />
        <span className="logo-text">GovPlatform</span>
      </div>

      <nav className="nav-menu">
        {NAV_ITEMS.map(item => (
          <div
            key={item.id}
            id={`nav-${item.id}`}
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => onTabChange(item.id)}
            role="button"
            tabIndex={0}
            onKeyDown={e => e.key === 'Enter' && onTabChange(item.id)}
            aria-current={activeTab === item.id ? 'page' : undefined}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.label}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        {version} (SQLite)
      </div>
    </aside>
  );
}

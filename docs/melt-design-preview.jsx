import React, { useState } from 'react';

export default function MeltDesignShowcase() {
  const [activeTab, setActiveTab] = useState('colors');
  const [darkMode, setDarkMode] = useState(false);
  const [celebrationActive, setCelebrationActive] = useState(false);
  const [taskCompleted, setTaskCompleted] = useState(false);

  const theme = {
    light: {
      bg: '#FAFAF9',
      surface: '#FFFFFF',
      text: '#1C1917',
      textSecondary: '#78716C',
      border: '#E8E6E3',
    },
    dark: {
      bg: '#1A1A2E',
      surface: '#252542',
      text: '#F5F5F5',
      textSecondary: '#A0A0B0',
      border: '#3D3D5C',
    }
  };

  const colors = darkMode ? theme.dark : theme.light;

  const handleTaskComplete = () => {
    setTaskCompleted(true);
    setCelebrationActive(true);
    setTimeout(() => setCelebrationActive(false), 2000);
  };

  return (
    <div className={`min-h-screen transition-all duration-300 ${darkMode ? 'bg-[#1A1A2E]' : 'bg-gradient-to-b from-rose-50 to-cyan-50'}`} style={{ fontFamily: "'Nunito', system-ui, sans-serif", color: colors.text }}>
      {/* Header */}
      <header className="p-5 flex items-center justify-between border-b" style={{ borderColor: colors.border, background: colors.surface }}>
        <div className="flex items-center gap-3">
          <span className="text-4xl animate-pulse">🫟</span>
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-[#FF6B6B] to-[#4ECDC4] bg-clip-text text-transparent">melt</h1>
            <p className="text-xs" style={{ color: colors.textSecondary }}>mess → magic ✨</p>
          </div>
        </div>
        <button onClick={() => setDarkMode(!darkMode)} className="px-4 py-2 rounded-full border-2 text-sm font-medium flex items-center gap-2" style={{ borderColor: colors.border, color: colors.text }}>
          {darkMode ? '☀️ Light' : '🌙 Dark'}
        </button>
      </header>

      {/* Nav */}
      <nav className="flex gap-2 p-4 overflow-x-auto border-b" style={{ borderColor: colors.border }}>
        {['colors', 'components', 'characters', 'demo'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} className={`px-5 py-2.5 rounded-full font-semibold text-sm whitespace-nowrap transition-all ${activeTab === tab ? 'text-white shadow-lg' : ''}`} style={{ background: activeTab === tab ? 'linear-gradient(135deg, #FF6B6B 0%, #FFE66D 50%, #4ECDC4 100%)' : colors.surface, color: activeTab === tab ? 'white' : colors.text }}>
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </nav>

      {/* Content */}
      <main className="p-5 max-w-2xl mx-auto">
        {activeTab === 'colors' && (
          <div className="space-y-8">
            <h2 className="text-xl font-bold">🎨 Color Palette - "The Goop"</h2>
            
            <div>
              <h3 className="text-xs font-medium mb-3" style={{ color: colors.textSecondary }}>PRIMARY BRAND COLORS</h3>
              <div className="flex gap-3 flex-wrap">
                {[{ name: 'Coral', color: '#FF6B6B' }, { name: 'Teal', color: '#4ECDC4' }, { name: 'Sunny', color: '#FFE66D' }, { name: 'Sage', color: '#95E1D3' }, { name: 'Peachy', color: '#F38181' }].map(c => (
                  <div key={c.name} className="text-center">
                    <div className="w-16 h-16 rounded-2xl mb-2" style={{ background: c.color, boxShadow: `0 4px 12px ${c.color}40` }} />
                    <div className="font-semibold text-xs">{c.name}</div>
                    <div className="text-[10px]" style={{ color: colors.textSecondary }}>{c.color}</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-medium mb-3" style={{ color: colors.textSecondary }}>THE SIGNATURE GRADIENT</h3>
              <div className="h-20 rounded-2xl flex items-center justify-center text-white font-bold text-lg" style={{ background: 'linear-gradient(135deg, #FF6B6B 0%, #FFA07A 25%, #FFE66D 50%, #4ECDC4 75%, #95E1D3 100%)', textShadow: '0 2px 4px rgba(0,0,0,0.2)' }}>
                ✨ The Melt Gradient ✨
              </div>
            </div>

            <div>
              <h3 className="text-xs font-medium mb-3" style={{ color: colors.textSecondary }}>ENTITY COLORS</h3>
              <div className="flex gap-3 flex-wrap">
                {[{ name: 'Message', color: '#6C5CE7', emoji: '💬' }, { name: 'Task', color: '#00B894', emoji: '📋' }, { name: 'Decision', color: '#FDCB6E', emoji: '⚡' }, { name: 'Note', color: '#E17055', emoji: '📝' }, { name: 'File', color: '#74B9FF', emoji: '📁' }].map(c => (
                  <div key={c.name} className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: `${c.color}15`, border: `2px solid ${c.color}30` }}>
                    <span className="text-lg">{c.emoji}</span>
                    <div>
                      <div className="font-semibold text-xs">{c.name}</div>
                      <div className="text-[10px]" style={{ color: c.color }}>{c.color}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-medium mb-3" style={{ color: colors.textSecondary }}>PRIORITY LEVELS</h3>
              <div className="flex gap-2 flex-wrap">
                {[{ name: 'Chill', color: '#81ECEC', emoji: '😌' }, { name: 'Soonish', color: '#74B9FF', emoji: '🙂' }, { name: 'Spicy', color: '#FFEAA7', emoji: '😬' }, { name: 'FIRE', color: '#FF7675', emoji: '🔥' }].map(p => (
                  <span key={p.name} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: `${p.color}30` }}>
                    <span>{p.emoji}</span>{p.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'components' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">🧱 Components</h2>
            
            <div className="p-5 rounded-2xl" style={{ background: colors.surface }}>
              <h3 className="text-xs font-medium mb-4" style={{ color: colors.textSecondary }}>BUTTONS</h3>
              <div className="flex gap-3 flex-wrap items-center">
                <button className="px-6 py-3 rounded-full font-semibold text-white shadow-lg animate-[gradientShift_3s_ease_infinite]" style={{ background: 'linear-gradient(135deg, #FF6B6B 0%, #FFA07A 25%, #FFE66D 50%, #4ECDC4 75%, #95E1D3 100%)', backgroundSize: '200% 200%' }}>
                  Primary Action
                </button>
                <button className="px-6 py-3 rounded-full font-semibold" style={{ background: colors.border, color: colors.text }}>Secondary</button>
                <button className="px-6 py-3 rounded-full font-semibold text-[#FF6B6B]">Ghost</button>
                <button className="w-12 h-12 rounded-full text-white text-2xl shadow-lg" style={{ background: 'linear-gradient(135deg, #FF6B6B, #4ECDC4)' }}>+</button>
              </div>
            </div>

            <div className="p-5 rounded-2xl" style={{ background: colors.surface }}>
              <h3 className="text-xs font-medium mb-4" style={{ color: colors.textSecondary }}>CARDS</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="p-4 rounded-2xl" style={{ background: `linear-gradient(135deg, rgba(0, 184, 148, 0.05) 0%, ${colors.surface} 50%)`, border: `1px solid ${colors.border}` }}>
                  <div className="flex gap-2 mb-2">
                    <span className="px-2 py-1 rounded-full text-[10px] font-semibold" style={{ background: '#00B89420', color: '#00B894' }}>📋 Task</span>
                    <span className="px-2 py-1 rounded-full text-[10px]" style={{ background: '#FFEAA730' }}>😬 Spicy</span>
                  </div>
                  <h4 className="font-semibold text-sm mb-1">Design the logo</h4>
                  <p className="text-xs" style={{ color: colors.textSecondary }}>Due tomorrow • Assigned to you</p>
                </div>
                <div className="p-4 rounded-2xl" style={{ background: `linear-gradient(135deg, rgba(253, 203, 110, 0.08) 0%, ${colors.surface} 50%)`, border: `1px solid ${colors.border}` }}>
                  <div className="flex gap-2 mb-2">
                    <span className="px-2 py-1 rounded-full text-[10px] font-semibold" style={{ background: '#FDCB6E20', color: '#D68910' }}>⚡ Decision</span>
                  </div>
                  <h4 className="font-semibold text-sm mb-1">Go with blue theme</h4>
                  <p className="text-xs" style={{ color: colors.textSecondary }}>Made by Sarah • Design</p>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl" style={{ background: colors.surface }}>
              <h3 className="text-xs font-medium mb-4" style={{ color: colors.textSecondary }}>STATUS BADGES</h3>
              <div className="flex gap-2 flex-wrap">
                {[{ label: '😴 Todo', bg: '#DFE6E9', color: '#636E72' }, { label: '🏃 Doing', bg: '#74B9FF30', color: '#0984E3' }, { label: '🧐 Review', bg: '#A29BFE30', color: '#6C5CE7' }, { label: '🥳 Done', bg: '#55EFC430', color: '#00B894' }].map(b => (
                  <span key={b.label} className="px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: b.bg, color: b.color }}>{b.label}</span>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'characters' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">🫠 The Melt Crew</h2>
            
            <div className="p-6 rounded-2xl text-center" style={{ background: colors.surface }}>
              <h3 className="text-xs font-medium mb-4" style={{ color: colors.textSecondary }}>MAIN MASCOT - MELTY</h3>
              <div className="text-7xl mb-4 animate-bounce">🫟</div>
              <p className="text-sm max-w-xs mx-auto" style={{ color: colors.textSecondary }}>
                The melting face represents ideas flowing together. Boundaries dissolve, creativity happens.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[{ emoji: '🟡', name: 'Yolk', desc: 'Ideas & tasks' }, { emoji: '🟢', name: 'Sage', desc: 'Decisions' }, { emoji: '🔵', name: 'Splash', desc: 'Messages' }, { emoji: '🟠', name: 'Ember', desc: 'Urgency' }].map(c => (
                <div key={c.name} className="p-4 rounded-2xl text-center" style={{ background: colors.surface }}>
                  <div className="text-4xl mb-2">{c.emoji}</div>
                  <div className="font-semibold text-sm">{c.name}</div>
                  <div className="text-xs" style={{ color: colors.textSecondary }}>{c.desc}</div>
                </div>
              ))}
            </div>

            <div className="p-5 rounded-2xl" style={{ background: colors.surface }}>
              <h3 className="text-xs font-medium mb-4" style={{ color: colors.textSecondary }}>CHARACTER STATES</h3>
              <div className="grid grid-cols-3 gap-4">
                {[{ emoji: '😴', title: 'No tasks yet!', sub: "What's on your mind?" }, { emoji: '👀', title: "It's quiet here...", sub: 'Too quiet' }, { emoji: '🫠💦', title: 'Oops, something melted', sub: "Let's try again?" }].map((s, i) => (
                  <div key={i} className="text-center py-4">
                    <div className="text-3xl mb-2">{s.emoji}</div>
                    <div className="font-semibold text-xs">{s.title}</div>
                    <div className="text-[10px]" style={{ color: colors.textSecondary }}>{s.sub}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'demo' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">📱 Interactive Demo</h2>
            
            {/* Phone Frame */}
            <div className="max-w-sm mx-auto rounded-[40px] overflow-hidden shadow-2xl" style={{ border: `8px solid ${darkMode ? '#333' : '#1C1917'}`, background: colors.bg }}>
              {/* Status Bar */}
              <div className="flex justify-between px-5 py-2 text-xs font-semibold">
                <span>9:41</span>
                <span>📶 🔋</span>
              </div>
              
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: colors.border }}>
                <div className="flex items-center gap-2">
                  <span className="text-lg">🎨</span>
                  <span className="font-semibold">Album Art</span>
                  <span className="text-xs">▼</span>
                </div>
                <div className="flex gap-3">
                  <span>🔔</span>
                  <span>⚙️</span>
                </div>
              </div>
              
              {/* Content */}
              <div className="h-96 overflow-y-auto p-4 space-y-4">
                {/* Task */}
                <div className="p-3 rounded-2xl transition-all" style={{ background: `linear-gradient(135deg, ${taskCompleted ? 'rgba(85, 239, 196, 0.1)' : 'rgba(0, 184, 148, 0.05)'} 0%, ${colors.surface} 50%)`, border: `1px solid ${colors.border}` }}>
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold" style={{ background: taskCompleted ? '#55EFC430' : '#00B89420', color: '#00B894' }}>
                        {taskCompleted ? '🥳 Done' : '🏃 Doing'}
                      </span>
                      <h4 className={`font-semibold text-sm mt-2 ${taskCompleted ? 'line-through opacity-60' : ''}`}>Design the logo</h4>
                      <p className="text-[10px]" style={{ color: colors.textSecondary }}>Due tomorrow</p>
                    </div>
                    <button onClick={handleTaskComplete} disabled={taskCompleted} className="w-7 h-7 rounded-full flex items-center justify-center text-white text-sm" style={{ background: taskCompleted ? 'linear-gradient(135deg, #00B894, #55EFC4)' : 'transparent', border: taskCompleted ? 'none' : `2px solid ${colors.border}` }}>
                      {taskCompleted && '✓'}
                    </button>
                  </div>
                </div>

                {/* Message */}
                <div className="flex gap-2">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#FF6B6B] to-[#FFA07A]" />
                  <div>
                    <div className="text-[10px] mb-1" style={{ color: colors.textSecondary }}>Sarah • 2m ago</div>
                    <div className="px-3 py-2 rounded-2xl rounded-tl text-sm" style={{ background: darkMode ? '#2D2D4A' : '#F5F4F3' }}>
                      Let's finalize the color palette by Friday! 🎨
                    </div>
                    <div className="flex gap-1 mt-1">
                      <span className="px-1.5 py-0.5 rounded-lg text-xs" style={{ background: colors.surface, border: `1px solid ${colors.border}` }}>👍 2</span>
                      <span className="px-1.5 py-0.5 rounded-lg text-xs" style={{ background: 'rgba(255, 107, 107, 0.1)', border: '1px solid rgba(255, 107, 107, 0.3)' }}>🎉 1</span>
                    </div>
                  </div>
                </div>

                {/* Elevation indicator */}
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs" style={{ background: 'linear-gradient(90deg, rgba(108, 92, 231, 0.1), rgba(0, 184, 148, 0.1))' }}>
                  <span className="text-[#6C5CE7]">💬</span>
                  <span style={{ color: colors.textSecondary }}>→</span>
                  <span className="text-[#00B894]">📋 Created task</span>
                </div>

                {/* Empty state */}
                <div className="text-center py-8">
                  <div className="text-5xl mb-2">🫟</div>
                  <div className="font-semibold text-sm">From mess to magic</div>
                  <div className="text-xs" style={{ color: colors.textSecondary }}>Tap + to add more goop</div>
                </div>
              </div>
              
              {/* Bottom nav */}
              <div className="flex justify-around py-3 pb-6 border-t" style={{ borderColor: colors.border, background: colors.surface }}>
                {[{ icon: '💬', label: 'Chat' }, { icon: '📋', label: 'Tasks', active: true }, { icon: '⚡', label: 'Decisions' }, { icon: '📁', label: 'Files' }].map(n => (
                  <div key={n.label} className={`text-center ${n.active ? '' : 'opacity-50'}`}>
                    <div className="text-lg">{n.icon}</div>
                    <div className="text-[10px]">{n.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center">
              <button onClick={() => setTaskCompleted(false)} className="px-5 py-2 rounded-full text-sm" style={{ background: colors.surface, border: `2px solid ${colors.border}`, color: colors.text }}>
                🔄 Reset Demo
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Celebration */}
      {celebrationActive && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="p-10 rounded-3xl text-center animate-[popIn_0.3s_ease]" style={{ background: colors.surface }}>
            <div className="text-6xl mb-4">🎉🫠🎉</div>
            <h2 className="text-xl font-bold mb-1">You did it!</h2>
            <p style={{ color: colors.textSecondary }}>+1 chaos point earned</p>
          </div>
        </div>
      )}

      <style>{`
        @keyframes popIn {
          from { opacity: 0; transform: scale(0.8); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes gradientShift {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
      `}</style>
    </div>
  );
}

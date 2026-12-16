import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { TUTORIALS, TUTORIAL_CATEGORY_STYLES } from '../data/tutorials';

export default function TutorialsPage() {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    document.title = 'Scaffolding & Shuttering Tutorials – Billing & Inventory | Scaffoldingapp.Com';
  }, []);

  const filteredTutorials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return TUTORIALS;
    return TUTORIALS.filter(
      (tut) =>
        tut.title.toLowerCase().includes(q) ||
        tut.description.toLowerCase().includes(q) ||
        tut.category.toLowerCase().includes(q) ||
        tut.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  return (
    <div className="bg-[#f8fafc] min-h-[75vh]">
      <PageHeader
        title="Step-by-Step Tutorials"
        subtitle="Complete illustrated guides to help you set up your business profile, manage godown stock, issue challans, and generate GST invoices."
        tone="light"
        minHeight="min-h-[26vh]"
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="max-w-xl mx-auto mb-8 relative">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search tutorials by title, description, or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:border-[#1e3a8a]"
          />
        </div>

        {filteredTutorials.length === 0 ? (
          <p className="text-center text-slate-500 py-12">
            No tutorials found matching &quot;{searchQuery}&quot;.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredTutorials.map((tut) => {
              const pillCls =
                TUTORIAL_CATEGORY_STYLES[tut.category] || 'bg-[#eff6ff] text-[#1e3a8a]';
              return (
                <div
                  key={tut.slug}
                  className="p-6 rounded-lg bg-white border border-black/8 flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${pillCls}`}>
                        {tut.category}
                      </span>
                      <span className="text-xs font-bold text-slate-400">#{tut.number}</span>
                    </div>
                    <h2 className="text-lg font-bold text-[#1e3a8a] mb-2">{tut.title}</h2>
                    <p className="text-sm text-[#475569] leading-relaxed mb-5">
                      {tut.description}
                    </p>
                  </div>
                  <div>
                    <Link
                      to={`/tutorials/${tut.slug}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-[#1e3a8a] text-[#1e3a8a] hover:bg-blue-50 text-xs font-bold"
                    >
                      Read Tutorial
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

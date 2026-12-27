import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Search } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { BLOG_CATEGORIES, BLOG_POSTS } from '../data/blogPosts';

export default function BlogPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    document.title = 'Scaffolding & Shuttering Business Blog | SKYWINN SCAFFOLDING AND SHUTTERING';
  }, []);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BLOG_POSTS.filter((post) => {
      const catMatch = selectedCategory === 'All' || post.category === selectedCategory;
      const textMatch =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [selectedCategory, searchQuery]);

  return (
    <div className="bg-[#f8fafc] min-h-[75vh]">
      <PageHeader
        title="Scaffolding & Shuttering Business Blog"
        subtitle="Expert insights, guides, and tips to grow your construction rental business."
        tone="light"
        minHeight="min-h-[26vh]"
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="max-w-xl mx-auto mb-6 relative">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search blog posts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:border-[#1e3a8a]"
          />
        </div>

        <div className="flex overflow-x-auto border-b border-slate-200 mb-8 gap-1">
          {BLOG_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2.5 text-sm font-bold whitespace-nowrap border-b-2 transition cursor-pointer ${
                  active
                    ? 'border-[#1e3a8a] text-[#1e3a8a]'
                    : 'border-transparent text-slate-600 hover:text-[#1e3a8a]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {filteredPosts.length === 0 ? (
          <p className="text-center text-slate-500 py-12">No blog posts match your search.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filteredPosts.map((post) => (
              <article
                key={post.slug}
                className="p-6 rounded-lg bg-white border border-black/8 flex flex-col justify-between transition-all hover:-translate-y-1 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#1e3a8a] text-white">
                      {post.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                      <Clock size={14} />
                      {post.readTime}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-[#0f172a] leading-snug mb-3">
                    {post.title}
                  </h2>
                  <p className="text-sm text-[#334155] leading-relaxed mb-5">{post.excerpt}</p>
                </div>
                <div>
                  <Link
                    to={`/blog/${post.slug}`}
                    className="inline-flex items-center gap-1 text-sm font-bold text-[#1e3a8a] hover:underline"
                  >
                    Read More
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

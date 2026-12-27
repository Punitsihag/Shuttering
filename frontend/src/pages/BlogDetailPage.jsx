import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { BLOG_POSTS } from '../data/blogPosts';
import { TUTORIALS } from '../data/tutorials';
import { AppleIcon, PlayStoreIcon } from '../components/StoreIcons';
import { APP_STORE_URL, PLAY_STORE_URL } from '../constants/links';

export default function BlogDetailPage() {
  const { slug } = useParams();
  const idx = BLOG_POSTS.findIndex((p) => p.slug === slug);
  const post = idx >= 0 ? BLOG_POSTS[idx] : BLOG_POSTS[0];

  const relatedTutorials = (post.relatedTutorialSlugs || [])
    .map((tSlug) => TUTORIALS.find((t) => t.slug === tSlug))
    .filter(Boolean);

  const relatedArticles = BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(0, 3);

  useEffect(() => {
    document.title = `${post.title} | SKYWINN SCAFFOLDING AND SHUTTERING`;
    window.scrollTo(0, 0);
  }, [post.title, slug]);

  return (
    <div className="bg-[#f8fafc] min-h-[75vh] py-10">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <nav className="text-sm text-slate-500 mb-4 flex items-center gap-2 flex-wrap">
          <Link to="/" className="hover:underline">Home</Link>
          <span>/</span>
          <Link to="/blog" className="hover:underline">Blog</Link>
          <span>/</span>
          <span className="text-slate-800 font-medium truncate max-w-xs">{post.title}</span>
        </nav>

        <Link
          to="/blog"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#1e3a8a] text-[#1e3a8a] text-xs font-bold hover:bg-blue-50 mb-6"
        >
          <ArrowLeft size={14} />
          Back to Blog
        </Link>

        <article className="bg-white rounded-lg border border-black/8 p-6 md:p-10 mb-8">
          <div className="flex items-center gap-3 mb-4">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#1e3a8a] text-white">
              {post.category}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
              <Clock size={14} />
              {post.readTime}
            </span>
          </div>

          <h1 className="text-2xl md:text-4xl font-extrabold text-[#0f172a] leading-tight mb-4">
            {post.title}
          </h1>
          <p className="text-[#334155] leading-relaxed mb-3">{post.excerpt}</p>
          <p className="text-xs font-semibold text-slate-500">
            By SKYWINN SCAFFOLDING AND SHUTTERING • {post.date}
          </p>

          <hr className="my-6 border-slate-200" />

          <div className="space-y-5 text-[#334155] leading-relaxed">
            <h2 className="text-xl font-bold text-[#1e3a8a]">
              Why Digital Management Matters for Scaffolding &amp; Shuttering Businesses
            </h2>
            <p>
              In India&apos;s fast-moving construction rental industry, managing hundreds of
              shuttering plates, props, spans, and ledgers across multiple active sites on paper
              registers leads to hidden revenue leakage. Manual date-by-date rent calculations,
              missed return challans, and unbilled lost items can quietly cost a store thousands of
              rupees every month.
            </p>
            <h3 className="text-lg font-bold text-[#1e3a8a]">
              Key Operational Challenges Solved Automatically
            </h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Real-Time Godown &amp; Site Stock:</strong> Track Available, Issued,
                Hired, Lost, and Scrapped quantities along with item weights in real time.
              </li>
              <li>
                <strong>Zero-Error Rental Billing:</strong> Support per-piece, plate-area,
                scaffold-area, and flexible rate-slab billing with automatic missing-invoice
                detection.
              </li>
              <li>
                <strong>One-Click GST &amp; E-Way Bills:</strong> Generate GST/Non-GST bills in 5
                formats, create GSTR-1/GSTR-3B exports, and share ledgers instantly on WhatsApp.
              </li>
            </ul>
          </div>
        </article>

        {relatedTutorials.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold text-[#1e3a8a] mb-4">
              Learn How to Do It: Step-by-Step Tutorials
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {relatedTutorials.map((tut) => (
                <Link
                  key={tut.slug}
                  to={`/tutorials/${tut.slug}`}
                  className="p-4 rounded-lg bg-white border border-black/8 hover:shadow-md transition block"
                >
                  <div className="text-sm font-bold text-[#1e3a8a] mb-1">{tut.title}</div>
                  <div className="text-xs text-[#475569]">{tut.description}</div>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="p-8 rounded-lg bg-[#1e3a8a] text-white text-center mb-8">
          <h2 className="text-2xl font-bold mb-2">Ready to Transform Your Business?</h2>
          <p className="text-sm text-white/90 mb-5">
            Start your 1-month free trial or explore our step-by-step guides and mobile apps.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/pricing"
              className="bg-[#4CAF50] hover:bg-[#45a049] text-white font-bold px-5 py-2.5 rounded text-sm"
            >
              Start Free Trial
            </Link>
            <Link
              to="/tutorials"
              className="border border-white text-white hover:bg-white/10 font-bold px-5 py-2.5 rounded text-sm"
            >
              View Tutorials
            </Link>
            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-white text-black font-bold px-4 py-2.5 rounded text-sm"
            >
              <PlayStoreIcon size={16} />
              ANDROID APP Google Play
            </a>
            <a
              href={APP_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-white text-black font-bold px-4 py-2.5 rounded text-sm"
            >
              <AppleIcon size={16} color="#000000" />
              IPHONE APP App Store
            </a>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg border border-black/8 mb-8">
          <h2 className="text-xl font-bold text-[#1e3a8a] mb-4">Frequently Asked Questions</h2>
          <div className="space-y-4">
            {(post.faqs || []).map((faq) => (
              <div key={faq.q}>
                <h3 className="text-base font-bold text-[#0f172a] mb-1">{faq.q}</h3>
                <p className="text-sm text-[#475569] leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-xl font-bold text-[#1e3a8a] mb-4">Related Articles</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {relatedArticles.map((art) => (
              <div
                key={art.slug}
                className="p-4 rounded-lg bg-white border border-black/8 flex flex-col justify-between"
              >
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#1e3a8a] text-white mb-2">
                    {art.category}
                  </span>
                  <div className="text-sm font-bold text-[#0f172a] mb-2">{art.title}</div>
                </div>
                <Link
                  to={`/blog/${art.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1e3a8a] hover:underline"
                >
                  Read More <ArrowRight size={13} />
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center">
          <Link
            to="/blog"
            className="inline-block bg-[#1e3a8a] hover:bg-[#172554] text-white font-bold px-6 py-2.5 rounded-md text-sm"
          >
            All Blog Posts
          </Link>
        </div>
      </div>
    </div>
  );
}

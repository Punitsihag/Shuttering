import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { TUTORIALS, TUTORIAL_CATEGORY_STYLES } from '../data/tutorials';

function StepScreenshot({ image, caption }) {
  const [failed, setFailed] = useState(false);

  if (!image || failed) {
    return (
      <div className="mt-4 p-6 rounded-md bg-slate-100 border border-dashed border-slate-300 text-center">
        <BookOpen size={30} className="mx-auto text-slate-500 mb-2" />
        <p className="text-xs font-bold text-slate-600 uppercase">{caption}</p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <img
        src={image}
        alt={caption}
        onError={() => setFailed(true)}
        className="w-full max-h-[480px] object-contain rounded-md border border-slate-200"
      />
      <p className="mt-2 text-xs text-slate-500 uppercase font-semibold tracking-wide">
        {caption}
      </p>
    </div>
  );
}

export default function TutorialDetailPage() {
  const { slug } = useParams();
  const idx = TUTORIALS.findIndex((t) => t.slug === slug);
  const tutorial = idx >= 0 ? TUTORIALS[idx] : TUTORIALS[0];
  const nextTutorial = idx >= 0 && idx + 1 < TUTORIALS.length ? TUTORIALS[idx + 1] : null;
  const pillCls =
    TUTORIAL_CATEGORY_STYLES[tutorial.category] || 'bg-[#eff6ff] text-[#1e3a8a]';

  useEffect(() => {
    document.title = `${tutorial.title} | SKYWINN SCAFFOLDING AND SHUTTERING`;
    window.scrollTo(0, 0);
  }, [tutorial.title, slug]);

  return (
    <div className="bg-[#f8fafc] min-h-[75vh] py-10">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <nav className="text-sm text-slate-500 mb-4 flex items-center gap-2 flex-wrap">
          <Link to="/" className="hover:underline">Home</Link>
          <span>/</span>
          <Link to="/tutorials" className="hover:underline">Tutorials</Link>
          <span>/</span>
          <span className="text-slate-800 font-medium">{tutorial.title}</span>
        </nav>

        <Link
          to="/tutorials"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#1e3a8a] text-[#1e3a8a] text-xs font-bold hover:bg-blue-50 mb-6"
        >
          <ArrowLeft size={14} />
          Back to Tutorials
        </Link>

        <div className="mb-8">
          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold mb-3 ${pillCls}`}>
            {tutorial.category}
          </span>
          <h1 className="text-2xl md:text-4xl font-extrabold text-[#1e3a8a] mb-3">
            {tutorial.title}
          </h1>
          <p className="text-[#475569] leading-relaxed">{tutorial.description}</p>
        </div>

        <div className="space-y-6 mb-8">
          {tutorial.steps.map((step, sIdx) => (
            <div key={sIdx} className="p-6 rounded-lg bg-white border border-black/8 flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-[#1e3a8a] text-white flex items-center justify-center font-bold text-sm shrink-0">
                {sIdx + 1}
              </div>
              <div className="flex-1 min-w-0">
                {step.text.split('\n\n').map((para, pIdx) => (
                  <p key={pIdx} className="text-[#223354] leading-relaxed mb-2">
                    {para}
                  </p>
                ))}
                <StepScreenshot image={step.image} caption={step.caption} />
              </div>
            </div>
          ))}
        </div>

        {nextTutorial && (
          <Link
            to={`/tutorials/${nextTutorial.slug}`}
            className="p-5 mb-6 flex items-center justify-between rounded-lg bg-[#eff6ff] border border-[#bfdbfe] hover:bg-[#dbeafe] transition"
          >
            <div>
              <div className="text-xs font-bold text-[#1e3a8a]">Next Tutorial</div>
              <div className="text-lg font-bold text-[#1e3a8a]">{nextTutorial.title}</div>
            </div>
            <ArrowRight size={20} className="text-[#1e3a8a]" />
          </Link>
        )}

        <div className="text-center">
          <Link
            to="/tutorials"
            className="inline-block bg-[#1e3a8a] hover:bg-[#172554] text-white font-bold px-6 py-2.5 rounded-md text-sm"
          >
            All Tutorials
          </Link>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Copy, Play, Search } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { VIDEO_CATEGORIES, VIDEO_TUTORIALS } from '../data/videoTutorials';

export default function VideoTutorialsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const activeId = searchParams.get('video') || VIDEO_TUTORIALS[0].id;
  const activeIndex = useMemo(() => {
    const idx = VIDEO_TUTORIALS.findIndex((v) => v.id === activeId);
    return idx >= 0 ? idx : 0;
  }, [activeId]);
  const activeVideo = VIDEO_TUTORIALS[activeIndex];

  useEffect(() => {
    document.title = 'Scaffolding & Shuttering Video Tutorials | SKYWINN SCAFFOLDING AND SHUTTERING';
  }, []);

  useEffect(() => {
    setVideoError(false);
  }, [activeVideo.id]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VIDEO_TUTORIALS.filter((video) => {
      const catMatch = selectedCategory === 'ALL' || video.category === selectedCategory;
      const textMatch =
        !q ||
        video.title.toLowerCase().includes(q) ||
        video.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [selectedCategory, searchQuery]);

  const handleSelectVideo = (id) => setSearchParams({ video: id });
  const handleNext = () => {
    const nextIdx = (activeIndex + 1) % VIDEO_TUTORIALS.length;
    handleSelectVideo(VIDEO_TUTORIALS[nextIdx].id);
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/video-tutorials?video=${activeVideo.id}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard errors
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const activeCategoryLabel =
    VIDEO_CATEGORIES.find((c) => c.id === activeVideo.category)?.label || '';

  return (
    <div className="bg-[#f8fafc] min-h-[75vh]">
      <PageHeader
        title="Video Tutorials"
        subtitle="Watch quick demo videos covering every feature of Scaffolding & Shuttering ERP."
        tone="primary"
        minHeight="min-h-[24vh]"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-wrap gap-2 mb-6">
          {VIDEO_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-[#1e3a8a] text-white border-[#1e3a8a]'
                    : 'bg-white text-[#334155] border-black/12 hover:bg-slate-100'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-4 bg-white rounded-lg border border-black/8 p-4">
            <div className="relative mb-3">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1e3a8a]"
              />
            </div>

            <div className="space-y-1 max-h-[540px] overflow-y-auto pr-1">
              {filteredVideos.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  No tutorials match your search.
                </p>
              ) : (
                filteredVideos.map((video) => {
                  const isSelected = video.id === activeVideo.id;
                  return (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => handleSelectVideo(video.id)}
                      className={`w-full flex items-center gap-2 text-left px-3 py-2.5 rounded-md text-sm transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#1e3a8a] text-white font-bold'
                          : 'text-[#223354] hover:bg-slate-100 font-medium'
                      }`}
                    >
                      <Play size={14} className="shrink-0" />
                      <span>{video.title}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="md:col-span-8 bg-white rounded-lg border border-black/8 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#eff6ff] text-[#1e3a8a] mb-1.5">
                  {activeCategoryLabel}
                </span>
                <h2 className="text-xl font-bold text-[#1e3a8a]">{activeVideo.title}</h2>
                <p className="text-sm text-[#475569]">{activeVideo.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#1e3a8a] text-[#1e3a8a] text-xs font-semibold hover:bg-blue-50 cursor-pointer"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied!' : 'Copy link to this video'}
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold cursor-pointer"
                >
                  Next
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>

            <div className="rounded-lg overflow-hidden bg-slate-900 aspect-video flex items-center justify-center">
              <video
                key={activeVideo.videoUrl}
                src={activeVideo.videoUrl}
                controls
                playsInline
                onError={() => setVideoError(true)}
                className="w-full h-full"
              />
            </div>

            {videoError && (
              <div className="mt-4 p-3 rounded-md bg-blue-50 border border-blue-200 text-xs text-blue-900">
                Video stream ({activeVideo.videoUrl}) could not be loaded in this environment.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

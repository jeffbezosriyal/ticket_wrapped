import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  STORAGE_KEY,
  PROFILE_KEY,
  POSTERS_KEY,
  API_KEY_STORAGE,
  TMDB_KEY_STORAGE,
  GEMINI_MODEL,
  DEFAULT_PROFILE,
  SLIDE_META,
} from './data/constants.js';
import { DEMO_TICKETS } from './data/demoTickets.js';
import { normalizeStr, toNullableNum, safeLoadJSON } from './utils/formatters.js';
import { findDuplicateGroups, mergeTicketPair, computeStats } from './utils/analytics.js';
import { sfx } from './utils/audio.js';
import { buildZipBlob } from './utils/zipBuilder.js';
import {
  cleanApiKey,
  getEnvGeminiKey,
  compressImageToDataUrl,
  testGeminiApiKey,
  makeFallbackTicket,
  extractTicketWithGemini,
} from './services/geminiVision.js';
import {
  getEnvTmdbKey,
  enrichTicketMetadata,
  enrichTicketsBatch,
} from './services/movieMetadata.js';
import { renderShareSlideCanvas } from './services/canvasExporter.js';
import Header from './components/Header.jsx';
import UploadTab from './components/UploadTab.jsx';
import ReviewTab from './components/ReviewTab.jsx';
import WrappedDeck from './components/WrappedDeck.jsx';
import ShareStudioModal from './components/ShareStudioModal.jsx';
import PosterReceiptModal from './components/PosterReceiptModal.jsx';
import ScreenshotModal from './components/ScreenshotModal.jsx';

const INITIAL_MANUAL_DRAFT = {
  title: '',
  language: 'English',
  formats: 'IMAX 2D',
  theater_name: '',
  show_date: '2026-12-20',
  show_time: '20:30',
  seat_ids: 'G10',
  seat_count: 1,
  total_paid: '',
  convenience_fee: '',
  runtime_mins: 145,
  genres: 'Action, Sci-Fi',
  currency: '₹',
};

export default function App() {
  const envKey = useMemo(() => getEnvGeminiKey(), []);
  const envTmdbKey = useMemo(() => getEnvTmdbKey(), []);

  const [tickets, setTickets] = useState(() => safeLoadJSON(STORAGE_KEY, DEMO_TICKETS));
  const [isDemoMode, setIsDemoMode] = useState(() => !localStorage.getItem(STORAGE_KEY));
  const [customPosters, setCustomPosters] = useState(() => safeLoadJSON(POSTERS_KEY, {}));
  const [profile, setProfile] = useState(() => safeLoadJSON(PROFILE_KEY, DEFAULT_PROFILE));
  const [apiKey, setApiKey] = useState(() => {
    try {
      const saved = localStorage.getItem(API_KEY_STORAGE);
      return saved !== null ? saved : envKey;
    } catch {
      return envKey;
    }
  });
  const [tmdbKey, setTmdbKey] = useState(() => {
    try {
      const saved = localStorage.getItem(TMDB_KEY_STORAGE);
      return saved !== null ? saved : envTmdbKey;
    } catch {
      return envTmdbKey;
    }
  });
  const [enriching, setEnriching] = useState(false);

  const [activeTab, setActiveTab] = useState('wrapped');
  const [splitMode, setSplitMode] = useState('full');
  const [bufferMins, setBufferMins] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [slideIdx, setSlideIdx] = useState(0);

  const [shareOpen, setShareOpen] = useState(false);
  const [selectedSlides, setSelectedSlides] = useState([10, 4, 1, 11]);
  const [shareTheme, setShareTheme] = useState('acid');
  const [hideMoney, setHideMoney] = useState(false);
  const [includeAddYours, setIncludeAddYours] = useState(true);
  const [previewSlideId, setPreviewSlideId] = useState(11);
  const [exportBusy, setExportBusy] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState({ current: 0, total: 0 });
  const [keyTestState, setKeyTestState] = useState({ status: 'idle', msg: '' });
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [reviewThumbs, setReviewThumbs] = useState({});
  const [previewThumb, setPreviewThumb] = useState(null);
  const [selectedPosterTicket, setSelectedPosterTicket] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualDraft, setManualDraft] = useState(INITIAL_MANUAL_DRAFT);

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg, tone = 'ok') => {
    setToast({ msg, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => { sfx.enabled = soundOn; }, [soundOn]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets)); } catch {} }, [tickets]);
  useEffect(() => { try { localStorage.setItem(POSTERS_KEY, JSON.stringify(customPosters)); } catch {} }, [customPosters]);
  useEffect(() => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch {} }, [profile]);
  useEffect(() => { try { localStorage.setItem(API_KEY_STORAGE, apiKey); } catch {} }, [apiKey]);
  useEffect(() => { try { localStorage.setItem(TMDB_KEY_STORAGE, tmdbKey); } catch {} }, [tmdbKey]);

  const activeTickets = useMemo(() => tickets.filter((t) => t.status !== 'duplicate_skipped'), [tickets]);
  const duplicateGroups = useMemo(() => findDuplicateGroups(tickets), [tickets]);
  const stats = useMemo(() => computeStats(tickets, { splitMode, bufferMins }), [tickets, splitMode, bufferMins]);

  useEffect(() => {
    if (activeTab !== 'wrapped') return;
    if (slideIdx === 9) sfx.playStamp();
    if (slideIdx === 10) sfx.playReveal();
  }, [slideIdx, activeTab]);

  const goSlide = useCallback((next) => {
    const clamped = Math.max(0, Math.min(SLIDE_META.length - 1, next));
    if (clamped !== slideIdx) {
      sfx.playClick();
      setSlideIdx(clamped);
    }
  }, [slideIdx]);

  const openShareWithSlide = useCallback((id) => {
    setPreviewSlideId(id);
    setSelectedSlides((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setShareOpen(true);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        setShareOpen(false);
        setSelectedPosterTicket(null);
        setPreviewThumb(null);
        return;
      }
      if (activeTab === 'wrapped' && !shareOpen && !selectedPosterTicket && !previewThumb) {
        if (e.key === 'ArrowRight') goSlide(slideIdx + 1);
        if (e.key === 'ArrowLeft') goSlide(slideIdx - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab, shareOpen, selectedPosterTicket, previewThumb, slideIdx, goSlide]);

  const handleChangeApiKey = (val) => {
    setApiKey(val);
    if (keyTestState.status !== 'idle') setKeyTestState({ status: 'idle', msg: '' });
  };

  const handleTestKey = async () => {
    setKeyTestState({ status: 'testing', msg: 'Checking key with Gemini API...' });
    try {
      await testGeminiApiKey(apiKey);
      setKeyTestState({ status: 'ok', msg: `Key valid! Ready to scan with ${GEMINI_MODEL}.` });
      showToast('Gemini API key verified!');
    } catch (err) {
      setKeyTestState({ status: 'err', msg: err.message || 'Key check failed.' });
      showToast(err.message || 'Key check failed.', 'err');
    }
  };

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(
      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(f.name)
    );
    if (files.length === 0) {
      showToast('Drop PNG, JPG, or WebP screenshots.', 'err');
      return;
    }
    const key = cleanApiKey(apiKey);
    setUploading(true);
    setOcrProgress({ current: 0, total: files.length });

    let ocrOk = 0;
    let ocrFallback = 0;
    const extracted = [];
    const newThumbs = {};

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setOcrProgress({ current: i + 1, total: files.length });
      try {
        const compressed = await compressImageToDataUrl(file);
        const thumbUrl = await compressImageToDataUrl(file, 520, 0.72);
        if (key) {
          try {
            const rawItem = await extractTicketWithGemini(compressed, key, file.name);
            const { ticket: enrichedItem } = await enrichTicketMetadata(rawItem, tmdbKey);
            extracted.push(enrichedItem);
            if (thumbUrl) newThumbs[enrichedItem.id] = thumbUrl;
            ocrOk += 1;
          } catch (ocrErr) {
            const fallbackItem = makeFallbackTicket(file.name, ocrErr.message, true);
            extracted.push(fallbackItem);
            if (thumbUrl) newThumbs[fallbackItem.id] = thumbUrl;
            ocrFallback += 1;
          }
        } else {
          const manualItem = makeFallbackTicket(file.name, '', false);
          extracted.push(manualItem);
          if (thumbUrl) newThumbs[manualItem.id] = thumbUrl;
          ocrFallback += 1;
        }
      } catch (err) {
        const fallbackItem = makeFallbackTicket(file.name, err.message, false);
        extracted.push(fallbackItem);
        ocrFallback += 1;
        showToast(`${file.name}: ${err.message}`, 'err');
      }
    }

    if (extracted.length > 0) {
      setReviewThumbs((prev) => ({ ...(isDemoMode ? {} : prev), ...newThumbs }));
      setTickets((prev) => (isDemoMode ? extracted : [...extracted, ...prev]));
      setIsDemoMode(false);
      setActiveTab('review');
      if (key && ocrFallback === 0) showToast(`Parsed ${ocrOk} ticket(s) with ${GEMINI_MODEL}!`);
      else if (key) showToast(`Parsed ${ocrOk}, ${ocrFallback} fell back to manual review.`, 'err');
      else showToast(`Added ${ocrFallback} screenshot(s). Add a Gemini key for auto-OCR or edit inline.`);
    }
    setUploading(false);
    setOcrProgress({ current: 0, total: 0 });
  };

  const handleMergeGroup = (group) => {
    const merged = mergeTicketPair(group);
    const firstThumb = group.map((g) => reviewThumbs[g.id]).find(Boolean);
    const idsToRemove = new Set(group.map((g) => g.id));
    setTickets((prev) => [merged, ...prev.filter((t) => !idsToRemove.has(t.id))]);
    setReviewThumbs((prev) => {
      const next = { ...prev };
      idsToRemove.forEach((id) => delete next[id]);
      if (firstThumb) next[merged.id] = firstThumb;
      return next;
    });
    showToast(`Merged ${group.length} duplicate entries for "${merged.title}".`);
  };

  const startEditTicket = (t) => {
    setEditingId(t.id);
    setEditDraft({
      title: t.title || '',
      theater_name: t.theater_name || '',
      screen_label: t.screen_label || '',
      language: t.language || 'English',
      format_tags_str: (t.format_tags || []).join(', '),
      genres_str: (t.genres || []).join(', '),
      show_date: t.show_date || '',
      show_time: t.show_time || '',
      release_date: t.release_date || '',
      seat_ids_str: (t.seat_ids || []).join(', '),
      seat_count: t.seat_count || 1,
      seat_tier: t.seat_tier || 'Standard',
      currency: t.currency || '₹',
      base_price: t.base_price ?? '',
      convenience_fee: t.convenience_fee ?? '',
      tax: t.tax ?? '',
      fnb_total: t.fnb_total ?? '',
      total_paid: t.total_paid ?? '',
      runtime_mins: t.runtime_mins || 140,
    });
  };

  const saveEditTicket = (id) => {
    if (!editDraft) return;
    const seatArr = editDraft.seat_ids_str.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    const fmtArr = editDraft.format_tags_str.split(',').map((s) => s.trim()).filter(Boolean);
    const genreArr = editDraft.genres_str.split(',').map((s) => s.trim()).filter(Boolean);
    setTickets((prev) =>
      prev.map((x) =>
        x.id === id
          ? {
              ...x,
              title: editDraft.title.trim() || x.title,
              theater_name: editDraft.theater_name.trim() || 'Local Cinema',
              screen_label: editDraft.screen_label.trim(),
              language: editDraft.language.trim() || 'English',
              format_tags: fmtArr.length ? fmtArr : ['2D'],
              genres: genreArr.length ? genreArr : ['Drama'],
              show_date: editDraft.show_date,
              show_time: editDraft.show_time,
              release_date: editDraft.release_date,
              seat_ids: seatArr,
              seat_count: Math.max(1, Number(editDraft.seat_count) || seatArr.length || 1),
              seat_tier: editDraft.seat_tier || 'Standard',
              currency: editDraft.currency.trim() || '₹',
              base_price: toNullableNum(editDraft.base_price),
              convenience_fee: toNullableNum(editDraft.convenience_fee),
              tax: toNullableNum(editDraft.tax),
              fnb_total: toNullableNum(editDraft.fnb_total),
              total_paid: toNullableNum(editDraft.total_paid),
              runtime_mins: Math.max(40, Number(editDraft.runtime_mins) || 140),
              status: 'confirmed',
              ocr_error: '',
            }
          : x
      )
    );
    setEditingId(null);
    setEditDraft(null);
    showToast('Ticket updated!');
  };

  const sumEditBreakdown = () => {
    if (!editDraft) return;
    const vals = [editDraft.base_price, editDraft.convenience_fee, editDraft.tax, editDraft.fnb_total].map(toNullableNum);
    if (vals.every((v) => v === null)) return;
    const total = vals.reduce((acc, v) => acc + (v || 0), 0);
    setEditDraft((d) => ({ ...d, total_paid: String(Math.round(total * 100) / 100) }));
  };

  const handleDeleteTicket = (id) => {
    setTickets((prev) => prev.filter((x) => x.id !== id));
    setReviewThumbs((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (editingId === id) { setEditingId(null); setEditDraft(null); }
  };

  const handleAddManual = (e) => {
    e.preventDefault();
    if (!manualDraft.title.trim()) { showToast('Enter a movie title first.', 'err'); return; }
    const totalVal = manualDraft.total_paid === '' ? null : Number(manualDraft.total_paid);
    const feeVal = manualDraft.convenience_fee === '' ? null : Number(manualDraft.convenience_fee);
    const item = {
      id: `m-${Date.now()}`,
      title: manualDraft.title.trim(),
      language: manualDraft.language.trim() || 'English',
      format_tags: manualDraft.formats.split(',').map((s) => s.trim()).filter(Boolean),
      theater_name: manualDraft.theater_name.trim() || 'Local Cinema',
      screen_label: '',
      show_date: manualDraft.show_date || '2026-12-20',
      show_time: manualDraft.show_time || '20:00',
      seat_ids: manualDraft.seat_ids.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
      seat_count: Math.max(1, Number(manualDraft.seat_count) || 1),
      seat_tier: 'Prime',
      base_price: totalVal !== null ? Math.max(0, totalVal - (feeVal || 0)) : null,
      convenience_fee: feeVal,
      tax: null,
      fnb_total: null,
      total_paid: totalVal,
      currency: manualDraft.currency || '₹',
      runtime_mins: Math.max(40, Number(manualDraft.runtime_mins) || 140),
      genres: manualDraft.genres.split(',').map((s) => s.trim()).filter(Boolean),
      release_date: '',
      source_app: 'Manual Entry',
      confidence: 1,
      status: 'confirmed',
    };
    setTickets((prev) => (isDemoMode ? [item] : [item, ...prev]));
    setIsDemoMode(false);
    setManualOpen(false);
    setManualDraft((d) => ({ ...d, title: '', theater_name: '', total_paid: '', convenience_fee: '' }));
    showToast(`Added "${item.title}" to your 2026 reel.`);
  };

  const handlePosterUpload = async (title, file) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 720, 0.85);
      setCustomPosters((prev) => ({ ...prev, [normalizeStr(title)]: dataUrl }));
      showToast(`Custom poster set for ${title}!`);
    } catch {
      showToast('Could not load poster image.', 'err');
    }
  };

  const handleLoadDemo = () => {
    setTickets(DEMO_TICKETS);
    setIsDemoMode(true);
    setSlideIdx(0);
    setActiveTab('wrapped');
    showToast('Loaded 2026 Demo Slate (12 tickets, 1 duplicate pair ready).');
  };

  const handleClearAll = () => {
    setTickets([]);
    setReviewThumbs({});
    setPreviewThumb(null);
    setEditingId(null);
    setEditDraft(null);
    setIsDemoMode(false);
    setSlideIdx(0);
    setActiveTab('upload');
    showToast('Cleared slate. Upload screenshots to start fresh.');
  };

  const handleEnrichAll = async () => {
    if (tickets.length === 0 || enriching) return;
    setEnriching(true);
    try {
      const { tickets: updated, enrichedCount } = await enrichTicketsBatch(tickets, tmdbKey);
      setTickets(updated);
      showToast(
        enrichedCount > 0
          ? `Fetched posters & metadata for ${enrichedCount} ticket(s)!`
          : 'No additional posters found — add a TMDB key or upload custom posters.'
      );
    } catch (err) {
      showToast(err.message || 'Metadata enrichment failed.', 'err');
    }
    setEnriching(false);
  };

  const handleExportBackup = () => {
    try {
      const payload = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), profile, tickets }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'TicketWrapped-2026-Backup.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Exported ${tickets.length} tickets to JSON backup!`);
    } catch {
      showToast('Could not export backup.', 'err');
    }
  };

  const handleImportBackup = async (file) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedTickets = Array.isArray(parsed) ? parsed : parsed?.tickets;
      if (!Array.isArray(importedTickets) || importedTickets.length === 0) {
        throw new Error('No tickets array found in JSON file.');
      }
      setTickets(importedTickets);
      if (parsed?.profile?.handle) setProfile(parsed.profile);
      setIsDemoMode(false);
      showToast(`Restored ${importedTickets.length} tickets from backup!`);
    } catch (err) {
      showToast(err.message || 'Invalid backup JSON file.', 'err');
    }
  };

  const renderSlideToBlob = async (id) => {
    const c = document.createElement('canvas');
    await renderShareSlideCanvas(c, id, stats, {
      themeId: shareTheme,
      hideMoney,
      splitMode,
      bufferMins,
      customPosters,
      handle: profile.handle,
      hotTake: profile.hotTake,
      includeAddYours,
    });
    return new Promise((res) => c.toBlob((blob) => res(blob), 'image/png'));
  };

  const handleDownloadSingle = async () => {
    setExportBusy(true);
    try {
      const blob = await renderSlideToBlob(previewSlideId);
      if (!blob) throw new Error('PNG render failed');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TicketWrapped-2026-Slide${String(previewSlideId + 1).padStart(2, '0')}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Saved 1080×1920 IG/Snap-safe PNG!');
    } catch (err) {
      showToast(err.message || 'Export failed', 'err');
    }
    setExportBusy(false);
  };

  const handleDownloadZip = async () => {
    const ids = selectedSlides.length ? selectedSlides : [previewSlideId];
    setExportBusy(true);
    try {
      const files = [];
      for (const id of ids) {
        const blob = await renderSlideToBlob(id);
        if (!blob) continue;
        const buf = new Uint8Array(await blob.arrayBuffer());
        const meta = SLIDE_META.find((s) => s.id === id);
        files.push({ name: `TicketWrapped_${meta?.num || id}_${meta?.short || 'Slide'}.png`, data: buf });
      }
      const zipBlob = buildZipBlob(files);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TicketWrapped-2026-StoryPack-${files.length}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(`Downloaded ${files.length}-slide Story Pack (.zip)!`);
    } catch (err) {
      showToast(err.message || 'ZIP export failed', 'err');
    }
    setExportBusy(false);
  };

  const handleNativeShare = async () => {
    setExportBusy(true);
    try {
      const ids = selectedSlides.length ? selectedSlides.slice(0, 4) : [previewSlideId];
      const files = [];
      for (const id of ids) {
        const blob = await renderSlideToBlob(id);
        if (blob) files.push(new File([blob], `TicketWrapped-2026-${id + 1}.png`, { type: 'image/png' }));
      }
      if (navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({
          title: 'My TicketWrapped 2026',
          text: `My 2026 movie archetype is ${stats.winningArchetype.name} (${stats.fhi}/100 Format IQ)! #TicketWrapped2026`,
          files,
        });
        showToast('Shared to Story sheet!');
      } else {
        await handleDownloadSingle();
        showToast('Native share unavailable here — saved PNG instead!');
      }
    } catch (err) {
      if (err?.name !== 'AbortError') showToast('Share canceled or unavailable.', 'err');
    }
    setExportBusy(false);
  };

  const handleCopyCaption = async () => {
    const caption = `My 2026 in the dark: ${stats.N} screenings, ${stats.hMovie.toFixed(1)} hrs offline, ${stats.fhi}/100 Format IQ — officially ${stats.winningArchetype.name}. "${profile.hotTake}" #TicketWrapped2026 #TW2026`;
    try {
      await navigator.clipboard.writeText(caption);
      showToast('Copied Story caption to clipboard!');
    } catch {
      showToast('Could not copy automatically.', 'err');
    }
  };

  const getCustomSrc = (t) => customPosters[normalizeStr(t?.title)] || t?.poster_url || null;

  return (
    <div className="min-h-screen bg-[#09090b] text-[#fff8eb] flex flex-col overflow-x-hidden">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        ticketCount={activeTickets.length}
        onLoadDemo={handleLoadDemo}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-4 sm:py-6">
        {activeTab === 'upload' && (
          <UploadTab
            uploading={uploading}
            ocrProgress={ocrProgress}
            onFiles={handleFiles}
            onLoadDemo={handleLoadDemo}
            onOpenManual={() => { setManualOpen(true); setActiveTab('review'); }}
            apiKey={apiKey}
            envKey={envKey}
            onChangeApiKey={handleChangeApiKey}
            onTestKey={handleTestKey}
            keyTestState={keyTestState}
            tmdbKey={tmdbKey}
            envTmdbKey={envTmdbKey}
            onChangeTmdbKey={setTmdbKey}
          />
        )}

        {activeTab === 'review' && (
          <ReviewTab
            activeTickets={activeTickets}
            stats={stats}
            duplicateGroups={duplicateGroups}
            splitMode={splitMode}
            onToggleSplitMode={() => setSplitMode((m) => (m === 'full' ? 'share' : 'full'))}
            manualOpen={manualOpen}
            onToggleManualOpen={() => setManualOpen((v) => !v)}
            manualDraft={manualDraft}
            onChangeManualDraft={(patch) => setManualDraft((d) => ({ ...d, ...patch }))}
            onAddManual={handleAddManual}
            onClearAll={handleClearAll}
            onLaunchWrapped={() => { setSlideIdx(0); setActiveTab('wrapped'); }}
            onMergeGroup={handleMergeGroup}
            onEnrichAll={handleEnrichAll}
            enriching={enriching}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            reviewThumbs={reviewThumbs}
            onPreviewThumb={setPreviewThumb}
            getCustomSrc={getCustomSrc}
            onPosterUpload={handlePosterUpload}
            editingId={editingId}
            editDraft={editDraft}
            onStartEdit={startEditTicket}
            onChangeEditDraft={(patch) => setEditDraft((d) => ({ ...d, ...patch }))}
            onSaveEdit={saveEditTicket}
            onSumEditBreakdown={sumEditBreakdown}
            onCancelEdit={() => { setEditingId(null); setEditDraft(null); }}
            onDeleteTicket={handleDeleteTicket}
          />
        )}

        {activeTab === 'wrapped' && (
          <WrappedDeck
            stats={stats}
            activeTickets={activeTickets}
            isDemoMode={isDemoMode}
            slideIdx={slideIdx}
            onGoSlide={goSlide}
            profile={profile}
            onChangeProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
            bufferMins={bufferMins}
            onToggleBuffer={() => setBufferMins((b) => (b === 0 ? 22 : 0))}
            splitMode={splitMode}
            onToggleSplitMode={() => setSplitMode((m) => (m === 'full' ? 'share' : 'full'))}
            hideMoney={hideMoney}
            onToggleHideMoney={() => setHideMoney((h) => !h)}
            getCustomSrc={getCustomSrc}
            onSelectPosterTicket={setSelectedPosterTicket}
            onOpenShareSlide={openShareWithSlide}
            onOpenShareAll={() => setShareOpen(true)}
            onGoUpload={() => setActiveTab('upload')}
            onLoadDemo={handleLoadDemo}
          />
        )}
      </main>

      {shareOpen && (
        <ShareStudioModal
          stats={stats}
          profile={profile}
          onChangeProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
          selectedSlides={selectedSlides}
          onChangeSelectedSlides={setSelectedSlides}
          previewSlideId={previewSlideId}
          onChangePreviewSlideId={setPreviewSlideId}
          shareTheme={shareTheme}
          onChangeShareTheme={setShareTheme}
          hideMoney={hideMoney}
          onToggleHideMoney={() => setHideMoney((h) => !h)}
          includeAddYours={includeAddYours}
          onToggleIncludeAddYours={() => setIncludeAddYours((v) => !v)}
          splitMode={splitMode}
          bufferMins={bufferMins}
          customPosters={customPosters}
          exportBusy={exportBusy}
          onNativeShare={handleNativeShare}
          onDownloadSingle={handleDownloadSingle}
          onDownloadZip={handleDownloadZip}
          onCopyCaption={handleCopyCaption}
          onClose={() => setShareOpen(false)}
        />
      )}

      <PosterReceiptModal
        ticket={selectedPosterTicket}
        customSrc={getCustomSrc(selectedPosterTicket)}
        hideMoney={hideMoney}
        onPosterUpload={handlePosterUpload}
        onClose={() => setSelectedPosterTicket(null)}
      />

      <ScreenshotModal previewThumb={previewThumb} onClose={() => setPreviewThumb(null)} />

      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 border-2 border-black shadow-hard-black font-mono-tech text-xs font-bold ${
            toast.tone === 'err' ? 'bg-[#ff4d9d] text-white' : 'bg-[#b8ff2c] text-black'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

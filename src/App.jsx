import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  STORAGE_KEY,
  PROFILE_KEY,
  POSTERS_KEY,
  DEFAULT_PROFILE,
  SLIDE_META,
} from './data/constants.js';
import { normalizeStr, toNullableNum, safeLoadJSON, classifyReleaseDelta } from './utils/formatters.js';
import { findDuplicateGroups, mergeTicketPair, computeStats } from './utils/analytics.js';
import { sfx } from './utils/audio.js';
import { buildZipBlob } from './utils/zipBuilder.js';
import {
  getEnvGeminiKey,
  isSupportedImageFile,
  compressImageToDataUrl,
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
import ProcessingScreen from './components/ProcessingScreen.jsx';
import ReviewTab from './components/ReviewTab.jsx';
import WrappedDeck from './components/WrappedDeck.jsx';
import ShareStudioModal from './components/ShareStudioModal.jsx';
import PosterReceiptModal from './components/PosterReceiptModal.jsx';
import ScreenshotModal from './components/ScreenshotModal.jsx';
import SupportTab from './components/SupportTab.jsx';

const INITIAL_MANUAL_DRAFT = {
  title: '',
  language: '',
  formats: 'IMAX 2D',
  theater_name: '',
  show_date: '',
  show_time: '',
  seat_ids: '',
  seat_count: 1,
  total_paid: '',
  convenience_fee: '',
  runtime_mins: '',
  genres: '',
  currency: '₹',
};

/** Loads persisted tickets, dropping any leftover demo rows from earlier builds. */
function loadTickets() {
  const saved = safeLoadJSON(STORAGE_KEY, []);
  return Array.isArray(saved) ? saved.filter((t) => !String(t?.id || '').startsWith('demo-')) : [];
}

/** Collapses duplicate screenshots (e.g. order page + M-Ticket QR) into single tickets. */
function autoMergeDuplicates(list) {
  const groups = findDuplicateGroups(list);
  if (groups.length === 0) return list;
  const drop = new Set(groups.flat().map((t) => t.id));
  return [...groups.map(mergeTicketPair), ...list.filter((t) => !drop.has(t.id))];
}

export default function App() {
  const geminiKey = useMemo(() => getEnvGeminiKey(), []);
  const tmdbKey = useMemo(() => getEnvTmdbKey(), []);

  const [tickets, setTickets] = useState(loadTickets);
  const [customPosters, setCustomPosters] = useState(() => safeLoadJSON(POSTERS_KEY, {}));
  const [profile, setProfile] = useState(() => safeLoadJSON(PROFILE_KEY, DEFAULT_PROFILE));
  const [enriching, setEnriching] = useState(false);

  // 'upload' | 'processing' | 'wrapped' | 'review'
  const [activeTab, setActiveTab] = useState(() => (loadTickets().length > 0 ? 'wrapped' : 'upload'));
  const [splitMode, setSplitMode] = useState('full');
  const [bufferMins, setBufferMins] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [slideIdx, setSlideIdx] = useState(0);
  const [isFullScreen, setIsFullScreen] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [selectedSlides, setSelectedSlides] = useState([10, 4, 1, 11]);
  const [shareTheme, setShareTheme] = useState('original');
  const [hideMoney, setHideMoney] = useState(false);
  const [includeAddYours, setIncludeAddYours] = useState(true);
  const [previewSlideId, setPreviewSlideId] = useState(11);
  const [exportBusy, setExportBusy] = useState(false);

  const [ocrProgress, setOcrProgress] = useState({ current: 0, total: 0 });
  const [uploadErrors, setUploadErrors] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [reviewThumbs, setReviewThumbs] = useState({});
  const [previewThumb, setPreviewThumb] = useState(null);
  const [selectedPosterTicket, setSelectedPosterTicket] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualDraft, setManualDraft] = useState(INITIAL_MANUAL_DRAFT);

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const autoEnrichedRef = useRef(false);

  const showToast = useCallback((msg, tone = 'ok') => {
    setToast({ msg, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => { sfx.enabled = soundOn; }, [soundOn]);
  useEffect(() => {
    if (activeTab !== 'wrapped' && isFullScreen) setIsFullScreen(false);
  }, [activeTab, isFullScreen]);
  useEffect(() => {
    if (!isFullScreen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [isFullScreen]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets)); } catch {} }, [tickets]);
  useEffect(() => { try { localStorage.setItem(POSTERS_KEY, JSON.stringify(customPosters)); } catch {} }, [customPosters]);
  useEffect(() => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch {} }, [profile]);

  // Automatically backfill missing banners/posters & release dates for saved tickets on mount
  useEffect(() => {
    if (autoEnrichedRef.current) return;
    const needsEnrich = tickets.some((t) => !t.poster_url || !t.backdrop_url || !t.release_date);
    if (!needsEnrich || tickets.length === 0) return;
    autoEnrichedRef.current = true;
    enrichTicketsBatch(tickets, tmdbKey)
      .then(({ tickets: updated, enrichedCount }) => {
        if (enrichedCount > 0) setTickets(updated);
      })
      .catch(() => {});
  }, [tickets, tmdbKey]);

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
    setSelectedSlides([id]);
    setShareOpen(true);
  }, []);

  const openSharePack = useCallback(() => {
    setPreviewSlideId(slideIdx);
    setSelectedSlides([10, 4, 1, 11]);
    setShareOpen(true);
  }, [slideIdx]);

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        if (shareOpen) { setShareOpen(false); return; }
        if (selectedPosterTicket) { setSelectedPosterTicket(null); return; }
        if (previewThumb) { setPreviewThumb(null); return; }
        if (isFullScreen) { setIsFullScreen(false); return; }
        return;
      }
      if (activeTab === 'wrapped' && !shareOpen && !selectedPosterTicket && !previewThumb) {
        if (e.key === 'ArrowRight') goSlide(slideIdx + 1);
        if (e.key === 'ArrowLeft') goSlide(slideIdx - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab, shareOpen, selectedPosterTicket, previewThumb, isFullScreen, slideIdx, goSlide]);

  const handleFiles = async (fileList) => {
    if (activeTab === 'processing') return;
    const files = Array.from(fileList || []).filter(isSupportedImageFile);
    if (files.length === 0) {
      setUploadErrors(['Please select image files (PNG, JPG, WebP, HEIC/HEIF, AVIF, GIF, BMP, TIFF, or SVG).']);
      return;
    }

    setUploadErrors([]);
    setActiveTab('processing');
    setOcrProgress({ current: 1, total: files.length });

    const extracted = [];
    const errors = [];
    const newThumbs = {};

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setOcrProgress({ current: i + 1, total: files.length });
      try {
        const compressed = await compressImageToDataUrl(file);
        const thumbUrl = await compressImageToDataUrl(file, 520, 0.72);
        const raw = await extractTicketWithGemini(compressed, geminiKey, file.name);
        const { ticket } = await enrichTicketMetadata(raw, tmdbKey);
        extracted.push(ticket);
        if (thumbUrl) newThumbs[ticket.id] = thumbUrl;
      } catch (err) {
        errors.push(`${file.name}: ${err?.message || 'Could not read ticket'}`);
      }
    }

    setUploadErrors(errors);

    if (extracted.length === 0) {
      setActiveTab('upload');
      return;
    }

    setTickets((prev) => autoMergeDuplicates([...extracted, ...prev]));
    setReviewThumbs((prev) => ({ ...prev, ...newThumbs }));
    setSlideIdx(0);
    setActiveTab('wrapped');
    setIsFullScreen(true);
    if (errors.length > 0) showToast(`${errors.length} screenshot(s) couldn't be read.`, 'err');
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
      language: t.language || '',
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
      runtime_mins: t.runtime_mins ?? '',
    });
  };

  const saveEditTicket = (id) => {
    if (!editDraft) return;
    const seatArr = editDraft.seat_ids_str.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    const fmtArr = editDraft.format_tags_str.split(',').map((s) => s.trim()).filter(Boolean);
    const genreArr = editDraft.genres_str.split(',').map((s) => s.trim()).filter(Boolean);
    const rtNum = Number(editDraft.runtime_mins);
    const dateCheck = classifyReleaseDelta(editDraft.show_date, editDraft.release_date);
    const nextWarnings = [];
    if (!editDraft.show_date) nextWarnings.push('Show date not printed on ticket');
    if (dateCheck?.isError && dateCheck.label) nextWarnings.push(dateCheck.label);
    setTickets((prev) =>
      prev.map((x) =>
        x.id === id
          ? {
              ...x,
              title: editDraft.title.trim() || x.title,
              theater_name: editDraft.theater_name.trim(),
              screen_label: editDraft.screen_label.trim(),
              language: editDraft.language.trim(),
              format_tags: fmtArr,
              genres: genreArr,
              show_date: editDraft.show_date,
              show_time: editDraft.show_time,
              release_date: editDraft.release_date,
              date_check: dateCheck,
              integrity_warnings: nextWarnings,
              seat_ids: seatArr,
              seat_count: Number(editDraft.seat_count) > 0 ? Math.round(Number(editDraft.seat_count)) : seatArr.length > 0 ? seatArr.length : null,
              seat_tier: editDraft.seat_tier || '',
              currency: editDraft.currency.trim() || '₹',
              base_price: toNullableNum(editDraft.base_price),
              convenience_fee: toNullableNum(editDraft.convenience_fee),
              tax: toNullableNum(editDraft.tax),
              fnb_total: toNullableNum(editDraft.fnb_total),
              total_paid: toNullableNum(editDraft.total_paid),
              runtime_mins: Number.isFinite(rtNum) && rtNum > 30 ? Math.round(rtNum) : null,
              status: dateCheck?.isError || !editDraft.show_date ? 'needs_review' : 'confirmed',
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

  const handleAddManual = async (e) => {
    e.preventDefault();
    if (!manualDraft.title.trim()) { showToast('Enter a movie title first.', 'err'); return; }
    const totalVal = manualDraft.total_paid === '' ? null : Number(manualDraft.total_paid);
    const feeVal = manualDraft.convenience_fee === '' ? null : Number(manualDraft.convenience_fee);
    const rtVal = Number(manualDraft.runtime_mins);
    const rawItem = {
      id: `m-${Date.now()}`,
      title: manualDraft.title.trim(),
      language: manualDraft.language.trim(),
      format_tags: manualDraft.formats.split(',').map((s) => s.trim()).filter(Boolean),
      theater_name: manualDraft.theater_name.trim(),
      screen_label: '',
      show_date: manualDraft.show_date || '',
      show_time: manualDraft.show_time || '',
      seat_ids: manualDraft.seat_ids.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
      seat_count: Math.max(1, Number(manualDraft.seat_count) || 1),
      seat_tier: 'Prime',
      base_price: totalVal !== null ? Math.max(0, totalVal - (feeVal || 0)) : null,
      convenience_fee: feeVal,
      tax: null,
      fnb_total: null,
      total_paid: totalVal,
      currency: manualDraft.currency || '₹',
      runtime_mins: Number.isFinite(rtVal) && rtVal > 30 ? Math.round(rtVal) : null,
      genres: manualDraft.genres.split(',').map((s) => s.trim()).filter(Boolean),
      release_date: '',
      source_app: 'Manual Entry',
      confidence: 1,
      status: 'confirmed',
    };
    const { ticket: enriched } = await enrichTicketMetadata(rawItem, tmdbKey);
    setTickets((prev) => [enriched, ...prev]);
    setManualOpen(false);
    setManualDraft((d) => ({ ...d, title: '', theater_name: '', total_paid: '', convenience_fee: '' }));
    showToast(`Added "${enriched.title}" to your 2026 reel.`);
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

  const handleClearAll = () => {
    setTickets([]);
    setReviewThumbs({});
    setPreviewThumb(null);
    setEditingId(null);
    setEditDraft(null);
    setUploadErrors([]);
    setSlideIdx(0);
    setActiveTab('upload');
    showToast('Cleared. Upload screenshots to start fresh.');
  };

  const handleEnrichAll = async () => {
    if (tickets.length === 0 || enriching) return;
    setEnriching(true);
    try {
      const { tickets: updated, enrichedCount } = await enrichTicketsBatch(tickets, tmdbKey);
      setTickets(updated);
      showToast(
        enrichedCount > 0
          ? `Fetched banners & release dates for ${enrichedCount} ticket(s)!`
          : 'No additional posters found — upload custom posters instead.'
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

  const triggerBlobDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadSingle = async () => {
    setExportBusy(true);
    try {
      const blob = await renderSlideToBlob(previewSlideId);
      if (!blob) throw new Error('PNG render failed');
      const meta = SLIDE_META[previewSlideId] || SLIDE_META[0];
      const themeSuffix = shareTheme && shareTheme !== 'original' ? `-${shareTheme}` : '';
      triggerBlobDownload(blob, `TicketWrapped-2026-${meta.num}-${meta.short}${themeSuffix}.png`);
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
      const themeSuffix = shareTheme && shareTheme !== 'original' ? `_${shareTheme}` : '';
      for (const id of ids) {
        const blob = await renderSlideToBlob(id);
        if (!blob) continue;
        const buf = new Uint8Array(await blob.arrayBuffer());
        const meta = SLIDE_META.find((s) => s.id === id);
        files.push({ name: `TicketWrapped_${meta?.num || id}_${meta?.short || 'Slide'}${themeSuffix}.png`, data: buf });
      }
      const zipBlob = buildZipBlob(files);
      triggerBlobDownload(zipBlob, `TicketWrapped-2026-StoryPack-${files.length}.zip`);
      showToast(`Downloaded ${files.length}-slide Story Pack (.zip)!`);
    } catch (err) {
      showToast(err.message || 'ZIP export failed', 'err');
    }
    setExportBusy(false);
  };

  const handleNativeShare = async () => {
    setExportBusy(true);
    try {
      // Ensure previewSlideId is always included when sharing a subset
      const rawIds = selectedSlides.length ? [...selectedSlides] : [previewSlideId];
      const orderedIds = rawIds.includes(previewSlideId)
        ? [previewSlideId, ...rawIds.filter((id) => id !== previewSlideId)]
        : rawIds;
      const ids = orderedIds.slice(0, 4);

      const files = [];
      for (const id of ids) {
        const blob = await renderSlideToBlob(id);
        const meta = SLIDE_META[id] || SLIDE_META[0];
        if (blob) {
          files.push(new File([blob], `TicketWrapped-2026-${meta.num}-${meta.short}.png`, { type: 'image/png' }));
        }
      }

      if (files.length === 0) throw new Error('Could not render slide PNG');

      if (navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({
          title: 'My TicketWrapped 2026',
          text: `My 2026 movie archetype is ${stats.winningArchetype.name}${stats.hasFormatData ? ` (${stats.fhi}/100 Format IQ)` : ''}! #TicketWrapped2026`,
          files,
        });
        showToast('Shared to Story sheet!');
      } else if (files.length === 1) {
        triggerBlobDownload(files[0], files[0].name);
        showToast('Native share unavailable here — saved PNG instead!');
      } else {
        await handleDownloadZip();
        showToast('Native share unavailable here — downloaded Story Pack (.zip)!');
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        showToast('Share unavailable — try Download PNG or ZIP.', 'err');
      }
    }
    setExportBusy(false);
  };

  const handleCopyCaption = async () => {
    const hrsText = stats.runtimeCount > 0 ? `${stats.hMovie.toFixed(1)} hrs offline, ` : '';
    const caption = `My 2026 in the dark: ${stats.N} screenings, ${hrsText}${stats.hasFormatData ? `${stats.fhi}/100 Format IQ — ` : ''}officially ${stats.winningArchetype.name}. "${profile.hotTake}" #TicketWrapped2026 #TW2026`;
    try {
      await navigator.clipboard.writeText(caption);
      showToast('Copied Story caption to clipboard!');
    } catch {
      showToast('Could not copy automatically.', 'err');
    }
  };

  const getCustomSrc = (t) => customPosters[normalizeStr(t?.title)] || t?.poster_url || null;
  const getBannerSrc = (t) => customPosters[normalizeStr(t?.title)] || t?.backdrop_url || t?.poster_url || null;

  return (
    <div className="min-h-screen bg-[#09090b] text-[#f8f8f6] flex flex-col overflow-x-hidden">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        ticketCount={activeTickets.length}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-4 sm:py-6">
        {activeTab === 'upload' && (
          <UploadTab
            onFiles={handleFiles}
            onOpenManual={() => { setManualOpen(true); setActiveTab('review'); }}
            onClearAll={handleClearAll}
            errors={uploadErrors}
            existingCount={activeTickets.length}
            onViewWrapped={() => { setSlideIdx(0); setActiveTab('wrapped'); setIsFullScreen(true); }}
            profile={profile}
            onChangeProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
          />
        )}

        {activeTab === 'processing' && <ProcessingScreen progress={ocrProgress} />}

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
            onLaunchWrapped={() => { setSlideIdx(0); setActiveTab('wrapped'); setIsFullScreen(true); }}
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

        {activeTab === 'support' && <SupportTab onShowToast={showToast} />}

        {activeTab === 'wrapped' && (
          <WrappedDeck
            stats={stats}
            activeTickets={activeTickets}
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
            getBannerSrc={getBannerSrc}
            onSelectPosterTicket={setSelectedPosterTicket}
            onOpenShareSlide={openShareWithSlide}
            onOpenShareAll={openSharePack}
            onGoUpload={() => setActiveTab('upload')}
            isFullScreen={isFullScreen}
            onEnterFullScreen={() => setIsFullScreen(true)}
            onExitFullScreen={() => setIsFullScreen(false)}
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
        bannerSrc={getBannerSrc(selectedPosterTicket)}
        hideMoney={hideMoney}
        onPosterUpload={handlePosterUpload}
        onClose={() => setSelectedPosterTicket(null)}
      />

      <ScreenshotModal previewThumb={previewThumb} onClose={() => setPreviewThumb(null)} />

      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full font-mono-tech text-xs font-bold shadow-xl ${
            toast.tone === 'err' ? 'bg-[#ff2e93] text-white' : 'bg-[#1ed760] text-black'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

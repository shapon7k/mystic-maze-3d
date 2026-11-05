/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Bug, Crosshair, Copy, Download, Trash2, X, ScanLine, Map as MapIcon, Eye, EyeOff, FileText } from 'lucide-react';
import { GfxBugLogger } from '../debug/GfxBugLogger';
import { GfxBugEntry, GfxKind, faceText, fixHint, kindLabel } from '../debug/gfxCore';

interface Props {
  logger: GfxBugLogger;
  inStory: boolean;
}

const KIND_STYLE: Record<GfxKind, string> = {
  zfight: 'bg-rose-600 text-white',
  near: 'bg-orange-500 text-white',
  samemat: 'bg-lime-600 text-white',
  manual: 'bg-cyan-600 text-white',
  error: 'bg-fuchsia-700 text-white',
};

/**
 * Android WebView ignores <a download>. Order: native share sheet with the file (WhatsApp, Drive, Files...),
 * then the normal download link. Returns how it went so the panel can fall back to the text view / Copy.
 */
async function saveFile(name: string, text: string, mime: string): Promise<'shared' | 'link'> {
  try {
    const file = new File([text], name, { type: mime });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
      await nav.share({ files: [file], title: name });
      return 'shared';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'shared'; // user closed the sheet
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'link';
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Bug button + log panel for the graphic bug logger (Settings → Graphic Bug Logger). */
export const GfxBugPanel: React.FC<Props> = ({ logger, inStory }) => {
  useSyncExternalStore(
    (cb) => logger.subscribe(cb),
    () => logger.getVersion(),
  );
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [textView, setTextView] = useState(false);
  const [filter, setFilter] = useState<'all' | 'sure'>('all');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!inStory) setPicking(false);
  }, [inStory]);

  const list = logger.entries.filter((e) => (filter === 'sure' ? e.kind === 'zfight' || e.kind === 'manual' || e.kind === 'error' : true));
  const shown: GfxBugEntry[] = [...list].reverse();
  const flash = (t: string) => {
    setMsg(t);
    window.setTimeout(() => setMsg(''), 2500);
  };

  const btn = 'h-9 px-2.5 rounded bg-slate-800/90 border border-slate-600/70 text-slate-100 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer active:scale-95';

  return (
    <>
      {inStory && (
        <div className="absolute top-2 right-[6.25rem] sm:top-3 flex gap-2 z-[45] pointer-events-auto">
          <button type="button" aria-label="Mark a flickering block" onClick={() => { setPicking(true); setOpen(false); }} className="w-9 h-9 rounded bg-rose-900/85 border border-rose-400/70 text-rose-100 flex items-center justify-center cursor-pointer active:scale-95">
            <Crosshair className="w-4 h-4" />
          </button>
          <button type="button" aria-label="Graphic bug log" onClick={() => setOpen((o) => !o)} className="relative w-9 h-9 rounded bg-slate-900/85 border border-rose-400/70 text-rose-200 flex items-center justify-center cursor-pointer active:scale-95">
            <Bug className="w-4 h-4" />
            {logger.entries.length > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-rose-600 text-white text-[10px] leading-[1.1rem] text-center font-bold">{logger.entries.length}</span>}
          </button>
        </div>
      )}

      {picking && (
        <div
          className="absolute inset-0 z-[60] cursor-crosshair pointer-events-auto"
          onPointerDown={(e) => {
            e.preventDefault();
            logger.requestPick(e.clientX, e.clientY);
            setPicking(false);
            flash('Marked');
          }}
        >
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded bg-rose-700/95 text-white text-xs sm:text-sm font-bold text-center shadow-lg">
            Tap the blinking / broken block
            <button type="button" className="ml-3 underline font-semibold" onPointerDown={(e) => { e.stopPropagation(); setPicking(false); }}>cancel</button>
          </div>
        </div>
      )}

      {(open || (!inStory && logger.entries.length > 0 && open)) && (
        <div className="absolute z-[55] right-2 top-14 bottom-2 w-[min(34rem,calc(100%-1rem))] rounded-lg bg-slate-950/95 border border-rose-500/50 shadow-2xl flex flex-col pointer-events-auto text-slate-200">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800">
            <div className="flex items-center gap-2 text-rose-300 font-bold text-xs uppercase tracking-wider">
              <Bug className="w-4 h-4" /> Graphic bugs ({logger.entries.length})
            </div>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="p-1 text-slate-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>

          <div className="flex flex-wrap gap-1.5 px-3 py-2 border-b border-slate-800">
            <button type="button" className={btn} onClick={() => { setPicking(true); setOpen(false); }}><Crosshair className="w-3.5 h-3.5" />Mark spot</button>
            <button type="button" className={btn} onClick={() => { logger.requestScanView(); flash('Scanning view...'); }}><ScanLine className="w-3.5 h-3.5" />Scan view</button>
            <button type="button" className={btn} onClick={() => { logger.requestAuditLevel(); flash('Scanning level...'); }}><MapIcon className="w-3.5 h-3.5" />Scan level</button>
            <button type="button" className={btn} onClick={() => logger.setAutoScan(!logger.autoScan)}>{logger.autoScan ? 'Auto: on' : 'Auto: off'}</button>
            <button type="button" className={btn} onClick={() => logger.setMarkers(!logger.markersOn)}>{logger.markersOn ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}Markers</button>
          </div>
          <div className="flex flex-wrap gap-1.5 px-3 py-2 border-b border-slate-800">
            <button type="button" className={btn} onClick={async () => flash((await copyText(logger.reportText())) ? 'Report copied' : 'Copy failed: use Text view')}><Copy className="w-3.5 h-3.5" />Copy report</button>
            <button type="button" className={btn} onClick={() => setTextView((v) => !v)}><FileText className="w-3.5 h-3.5" />{textView ? 'List' : 'Text'}</button>
            <button type="button" className={btn} onClick={async () => { if ((await saveFile('graphic-bugs.md', logger.reportText(), 'text/markdown')) === 'link') { setTextView(true); flash('If no file was saved (phone), use Copy report or select the text below'); } }}><Download className="w-3.5 h-3.5" />.md</button>
            <button type="button" className={btn} onClick={async () => { if ((await saveFile('graphic-bugs.json', logger.reportJson(), 'application/json')) === 'link') flash('If no file was saved (phone), use .md / Copy report'); }}><Download className="w-3.5 h-3.5" />.json + shots</button>
            <button type="button" className={btn} onClick={() => setFilter(filter === 'all' ? 'sure' : 'all')}>{filter === 'all' ? 'Show: all' : 'Show: sure only'}</button>
            <button type="button" className={btn + ' !border-rose-500/70'} onClick={() => { if (window.confirm('Clear the whole log?')) logger.clear(); }}><Trash2 className="w-3.5 h-3.5" />Clear</button>
          </div>
          {(msg || logger.status) && <div className="px-3 py-1 text-[11px] text-amber-300 border-b border-slate-800">{msg || logger.status}</div>}

          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2 touch-pan-y">
            {textView ? (
              <textarea readOnly value={logger.reportText()} onFocus={(e) => e.currentTarget.select()} className="w-full h-full min-h-[12rem] bg-slate-900 text-[11px] font-mono p-2 rounded border border-slate-700" />
            ) : shown.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-6 text-center">Nothing logged yet. Walk around, or tap the red crosshair and then the blinking block.</p>
            ) : (
              shown.map((e) => (
                <div key={e.id} className="rounded border border-slate-700 bg-slate-900/80 p-2 text-[11px] leading-snug">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-1.5 py-0.5 rounded font-bold uppercase text-[10px] ${KIND_STYLE[e.kind]}`}>{e.kind}</span>
                    <span className="text-slate-400">{e.ctx.scene} · {e.ctx.episode} · beat {e.ctx.beat}</span>
                    {e.count > 1 && <span className="text-slate-500">×{e.count}</span>}
                  </div>
                  {e.ctx.objective && <div className="text-amber-200">“{e.ctx.objective}”</div>}
                  <div className="text-slate-300">at ({e.point.map((n) => Math.round(n * 10) / 10).join(', ')})</div>
                  {e.a && <div className="text-slate-300 break-words"><b>A</b> {faceText(e.a)}</div>}
                  {e.b && <div className="text-slate-300 break-words"><b>B</b> {faceText(e.b)}</div>}
                  {e.note && <div className="text-slate-400">{e.note}</div>}
                  <div className="text-emerald-300/90 mt-1">{kindLabel(e.kind)}: {fixHint(e)}</div>
                  {e.thumb && <img src={e.thumb} alt="screenshot" className="mt-1.5 rounded border border-slate-700 max-w-full" />}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
};

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { definePluginApp, Markdown, useComposer, useRpc, useSdk, useSettings, useRealtime, experimental_showErrorToast, experimental_ProviderModelPicker as Picker, type ExperimentalProviderModelPickerValue as Model, type PluginComposerApi } from '@get-bb/plugin-sdk/app';
import type { rpcContract } from './server';
import { arrowPath } from './arrow';
import { draftLine, type DraftSelection } from './draft';

function addToDraft(composer: PluginComposerApi, item: string) {
  // Tiptap keeps both ends of the selection when the pencil takes focus.
  type Editor = HTMLElement & { editor?: { state: { selection: DraftSelection } } };
  let parent = panels.get(composer.key)?.parentElement;
  while (parent && parent !== document.body) {
    const editor = parent.querySelector<Editor>('.ProseMirror[contenteditable=true]')?.editor;
    if (editor) {
      const text = draftLine(item, editor.state.selection);
      try {
        composer.insert(text, { at: 'cursor' });
        return;
      } catch (error) {
        if (!(error instanceof Error) || error.message !== "This composer isn't on screen.") throw error;
        break;
      }
    }
    if (parent.hasAttribute('data-promptbox-shell')) break;
    parent = parent.parentElement;
  }
  composer.insert(draftLine(item, composer.text), { at: 'end' });
  composer.focus();
}

function ModelSettings() {
  const rpc = useRpc<typeof rpcContract>();
  const { values } = useSettings();
  const [model, setModel] = useState<Model>();
  const [inline, setInline] = useState<Model>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    rpc.call('modelGet').then(setModel, () => setError(true));
    rpc.call('inlineGet').then(setInline, () => setError(true));
  }, [rpc]);
  async function change(next: Model, input = false) {
    setSaving(true);
    try {
      if (input) setInline(await rpc.call('inlineSet', next));
      else setModel(await rpc.call('modelSet', next));
      setError(false);
    }
    catch { setError(true); }
    finally { setSaving(false); }
  }
  return <>
    {values?.currentModel === false && model && inline && <>
      <div>Follow-up cards <Picker value={model} onChange={v => change(v)} allowProviderChange align="start" disabled={saving} /></div>
      <div>Inline completion <Picker value={inline} onChange={v => change(v, true)} allowProviderChange align="start" disabled={saving} /></div>
    </>}
    {values?.currentModel && <p>Suggestions use the provider and model selected in the chat composer.</p>}
    {error && <p role="alert">Could not load or save model settings.</p>}
  </>;
}

function SentMark({ threadId, text }: { threadId: string; text: string }) {
  const mark = useRef<HTMLElement>(null);
  useEffect(() => {
    const source = mark.current!;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(svg.namespaceURI!, 'path');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Link to sent message');
    svg.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90;fill:none;stroke:var(--primary, currentColor);stroke-width:2;stroke-linecap:round;stroke-linejoin:round';
    svg.append(path);
    document.body.append(svg);
    const card = source.closest<HTMLElement>('[data-suggestion]')!;
    const selector = '[data-timeline-row-id], [data-queued-message-row]';
    const expected = text.replace(/\s+/g, ' ').trim();
    let frame = 0;
    function draw() {
      frame = 0;
      const from = card.getBoundingClientRect();
      const rows = pane.querySelectorAll<HTMLElement>(selector);
      let d = '';
      for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i];
        const box = row.getBoundingClientRect();
        if (box.bottom < from.top - 300 || box.right < from.left || box.left > from.right || box.top >= from.top) continue;
        const id = row.dataset.timelineRowId;
        if (id && (id.includes(':assistant:') || (id.startsWith('thr_') && !id.startsWith(`${threadId}:`)))) continue;
        if (!row.textContent?.replace(/\s+/g, ' ').includes(expected)) continue;
        let target = row;
        row.querySelectorAll<HTMLElement>('p, span, div').forEach(el => {
          if (el.textContent?.replace(/\s+/g, ' ').trim() === expected) target = el;
        });
        if (target === row && row.textContent.replace(/\s+/g, ' ').trim() !== expected) continue;
        const to = target.getBoundingClientRect();
        if (to.bottom > 0 && from.bottom <= innerHeight && to.width && to.height) d = arrowPath(from, to, innerWidth);
        break;
      }
      svg.style.display = d ? 'block' : 'none';
      path.setAttribute('d', d);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    const changes = new MutationObserver(schedule);
    let pane = card;
    while (pane.parentElement && !pane.querySelector('[data-timeline-row-id]')) pane = pane.parentElement;
    changes.observe(pane, { childList: true, subtree: true, characterData: true });
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      changes.disconnect();
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
      svg.remove();
    };
  }, [threadId, text]);
  return <strong ref={mark} style={{ marginLeft: 4, color: '#4ade80' }}>✓</strong>;
}

const initialSkeletons = ['76%', '58%', '68%'].map(width => ({ height: 30, lines: [{ left: 10, top: 10, width }] }));

function measureSkeleton(card: HTMLElement) {
  const box = card.getBoundingClientRect();
  const text = card.querySelector('[data-draft-text]')!;
  const nodes = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const lines: { left: number; right: number; center: number }[] = [];
  // Inline Markdown can split one visual line into several text fragments.
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    range.selectNodeContents(node);
    const rects = range.getClientRects();
    for (let i = 0; i < rects.length; i++) {
      const rect = rects[i];
      if (!rect.width) continue;
      const center = rect.top + rect.height / 2;
      const last = lines.at(-1);
      if (last && last.center >= rect.top && last.center < rect.bottom) {
        last.left = Math.min(last.left, rect.left);
        last.right = Math.max(last.right, rect.right);
      } else lines.push({ left: rect.left, right: rect.right, center });
    }
  }
  return {
    height: box.height,
    lines: lines.map(({ left, right, center }) => ({ left: left - box.left, top: center - box.top - 5, width: `${right - left}px` })),
  };
}
const panels = new Map<string, HTMLElement>();
const recentCards = new Map<string, { items: string[]; sent: string[] }>();

function Suggestions({ threadId }: { threadId: string }) {
  const sdk = useSdk();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string[]>(() => recentCards.get(threadId)?.sent ?? []);
  async function send(text: string) {
    setSending(true);
    try {
      await sdk.threads.send({ threadId, mode: 'auto', input: [{ type: 'text', text, mentions: [] }] });
      setSent(previous => [...previous, text]);
      setStatus('');
    } catch {
      setStatus('Could not send message');
    } finally {
      setSending(false);
    }
  }
  const composer = useComposer();
  const rpc = useRpc<typeof rpcContract>();
  const { values } = useSettings();
  const [items, setItems] = useState<string[]>(() => recentCards.get(threadId)?.items ?? []);
  useEffect(() => {
    if (!items.length) return;
    recentCards.delete(threadId);
    if (recentCards.size >= 64) recentCards.delete(recentCards.keys().next().value!);
    recentCards.set(threadId, { items, sent });
  }, [threadId, items, sent]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [skeletons, setSkeletons] = useState(initialSkeletons);
  const loadingHeight = useRef(0);
  useLayoutEffect(() => {
    const panel = panels.get(composer.key);
    if (!panel) return;
    const height = panel.offsetHeight;
    const from = loadingHeight.current;
    loadingHeight.current = busy ? height : 0;
    if (!busy && from && from !== height && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const animation = panel.animate([
        { height: `${from}px`, overflow: 'clip' },
        { height: `${height}px`, overflow: 'clip' },
      ], { duration: 180, easing: 'ease-out' });
      return () => animation.cancel();
    }
  }, [busy, composer.key]);
  const sequence = useRef(0);
  const manual = useRef(false);
  const running = composer.isRunning;
  const current = values?.currentModel;
  const { providerId, model, reasoningLevel, serviceTier } = composer.selection ?? {};
  async function refresh(force = false) {
    if (!force && manual.current) return;
    manual.current = force;
    const id = ++sequence.current;
    const chat = current && providerId && model ? { providerId, model, reasoningLevel: reasoningLevel ?? '', ...(serviceTier && { serviceTier }) } : undefined;
    const cards = panels.get(composer.key)?.querySelectorAll<HTMLElement>('[data-suggestion]');
    if (cards?.length) {
      setSkeletons(Array.from(cards, measureSkeleton));
    }
    setBusy(true);
    try {
      const result = await rpc.call('suggest', { threadId, force, ...(chat && { chat }) });
      if (sequence.current !== id) return;
      if (result.items.length) {
        setItems(result.items);
        setSent(previous => previous.filter(item => result.items.includes(item)));
      }
      setStatus(result.status);
    } catch {
      if (sequence.current === id) setStatus('Could not reach the plugin');
    } finally {
      if (sequence.current === id) {
        manual.current = false;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    if (!manual.current) setBusy(false);
    const timer = !running && current !== undefined ? setTimeout(refresh, 400) : undefined;
    return () => { clearTimeout(timer); if (!manual.current) sequence.current++; };
  }, [running, current, providerId, model, reasoningLevel, serviceTier]);
  if (composer.layout === 'compact') return null;
  return <section ref={node => { if (node) panels.set(composer.key, node); else panels.delete(composer.key); }}
    aria-label="Suggested follow-ups" data-draft-followups="" style={{ minWidth: 0, fontSize: 13 }}>
    <style>{`
      [data-draft-followups] { position: relative; display: flow-root; }
      [data-draft-followups] > .draft-card { display: flex; margin-top: 4px; min-height: 30px; line-height: 20px; }
      .draft-card[data-suggestion] { border-radius: 6px; background: color-mix(in srgb, currentColor 6%, transparent); }
      .draft-toolbar { display: flex; align-items: center; gap: 6px; }
      .draft-toolbar:has(+ .draft-card) { position: absolute; top: 6px; right: 0; }
      .draft-toolbar + .draft-card { margin-right: 32px; border-radius: 6px 10px 10px 6px; }
      .draft-complete-refresh { border-radius: 8px; flex-shrink: 0; }
      .draft-card.draft-skeleton { position: relative; overflow: clip; }
      @media (hover: hover) {
        .draft-card:not(:hover) > [data-action^="insert-"]:not(:focus-visible) { opacity: 0; }
      }
      .draft-skeleton > span { position: absolute; height: 10px; border-radius: 4px; background: currentColor; opacity: .13; }
      @keyframes draft-shimmer { from { background-position: 100% 0; } to { background-position: 0 0; } }
      @keyframes draft-complete-spin { to { transform: rotate(360deg) } }
      @media (prefers-reduced-motion: no-preference) {
        .draft-skeleton > span {
          background: linear-gradient(100deg, transparent 38%, currentColor 50%, transparent 62%) 0 0 / 200% 100% color-mix(in srgb, currentColor 45%, transparent);
          opacity: .29;
          animation: draft-shimmer 2.4s linear infinite;
        }
        .draft-complete-refresh:disabled > svg { animation: draft-complete-spin 4s linear infinite; }
      }
      .draft-suggestion-text { min-width: 0; font-size: inherit; line-height: inherit; overflow-wrap: anywhere; }
      .draft-suggestion-text > :first-child { margin-top: 0; }
      .draft-suggestion-text > :last-child { margin-bottom: 0; }
      [data-promptbox-shell] > .grid:has(> [aria-label="To-do list"]) > .contents > [data-draft-followups] { order: 1; }
      [data-promptbox-shell] > .grid:has(> .contents > [data-draft-followups]) > [aria-label="To-do list"] ~ * { order: 2; }
    `}</style>
    <div className="draft-toolbar">
      <span role="status" style={busy || items.length ? { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' } : { flex: 1, minWidth: 0, opacity: .75 }}>
        {busy ? 'Refreshing suggestions' : status}
      </span>
      <button type="button" className="draft-complete-refresh" data-action="refresh" title={status && !busy ? `${status} — Refresh` : 'Refresh'} aria-label="Refresh" disabled={busy} onClick={() => refresh(true)}
        style={{ display: 'grid', placeItems: 'center', width: 26, height: 26, cursor: busy ? 'wait' : 'pointer' }}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
        </svg>
      </button>
    </div>
    {busy ? skeletons.map(({ height, lines }, i) =>
      <div key={i} className="draft-card draft-skeleton" aria-hidden="true" style={{ height }}>
        {lines.map((style, j) => <span key={j} style={style} />)}
      </div>) :
    items.map((item, i) => <div key={item} data-suggestion="" className="draft-card">
      <div style={{ position: 'relative', display: 'flex', gap: 4, flex: 1, minWidth: 0, padding: '4px 6px' }}>
        <span>{i + 1}.{sent.includes(item) && <SentMark threadId={threadId} text={item} />}</span>
        <div inert data-draft-text="" style={{ minWidth: 0 }}><Markdown className="draft-suggestion-text" content={item} /></div>
        <button type="button" data-action={`send-${i + 1}`} title={sent.includes(item) ? undefined : 'Send now'}
          aria-label={`Send suggestion ${i + 1}: ${item}`} disabled={sending || sent.includes(item)} onClick={() => send(item)}
          style={{ position: 'absolute', inset: 0, background: 'transparent', cursor: sending ? 'wait' : sent.includes(item) ? 'default' : 'pointer' }} />
      </div>
      <button type="button" data-action={`insert-${i + 1}`} title="Add to draft" aria-label={`Add suggestion ${i + 1} to draft`}
        style={{ display: 'grid', placeItems: 'center', border: 0, background: 'transparent', padding: '6px 10px', cursor: 'pointer' }}
        onClick={() => addToDraft(composer, item)}>
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4" />
        </svg>
      </button>
    </div>)}
    {!busy && items.length > 0 && status && <div aria-hidden="true" style={{ opacity: .75 }}>{status}</div>}
  </section>;
}

function SuggestionToggle({ setting, label, path }: { setting: 'followUps' | 'inlineEnabled'; label: string; path: string }) {
  const sdk = useSdk();
  const { values } = useSettings();
  const [saving, setSaving] = useState(false);
  const enabled = values?.[setting];
  async function toggle() {
    setSaving(true);
    try {
      await sdk.plugins.updateSettings({ pluginId: 'draft-complete', values: { [setting]: !enabled } });
    } catch (error) {
      experimental_showErrorToast({ error, fallbackMessage: `Could not update ${label}` });
    } finally { setSaving(false); }
  }
  return <button type="button" aria-label={label} aria-pressed={enabled === true}
    title={`${enabled ? 'Disable' : 'Enable'} ${label.toLowerCase()}`} disabled={saving || enabled === undefined}
    onMouseDown={e => e.preventDefault()} onClick={toggle}
    style={{ display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: 6,
      cursor: saving ? 'wait' : 'pointer', opacity: enabled ? 1 : .55,
      background: enabled ? 'color-mix(in srgb, currentColor 9%, transparent)' : 'transparent' }}>
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
      {enabled === false && <path d="M3 3l18 18" />}
    </svg>
  </button>;
}

function SuggestionControls() {
  return <div style={{ display: 'flex', gap: 4 }}>
    <SuggestionToggle setting="inlineEnabled" label="Inline completion" path="M3 5h6M6 5v14M3 19h6M11 12h1m4 0h1m4 0h.5" />
    <SuggestionToggle setting="followUps" label="Follow-up suggestions" path="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM7 9h10M7 13h6" />
  </div>;
}

function Panel() {
  const { scope } = useComposer();
  const { values } = useSettings();
  return values?.followUps && scope.kind === 'thread' ? <Suggestions key={scope.threadId} threadId={scope.threadId} /> : null;
}

function Completion() {
  const { values } = useSettings();
  return values?.inlineEnabled ? <InlineCompletion /> : null;
}

function InlineCompletion() {
  const marker = useRef<HTMLSpanElement>(null);
  const composer = useComposer();
  const rpc = useRpc<typeof rpcContract>();
  const [client] = useState(() => crypto.randomUUID());
  const cached = useRef({ key: '', prefix: '', full: '' });
  const progress = useRef<(() => void) | null>(null);
  useRealtime('draft-progress', payload => {
    if ((payload as { client?: string } | null)?.client === client) progress.current?.();
  });
  const text = composer.text;
  const { values } = useSettings();
  const draftChars = Number(values?.draftChars ?? 800);
  const { providerId, model, reasoningLevel, serviceTier } = composer.selection ?? {};
  const current = values?.currentModel === true;
  const threadId = composer.scope.kind === 'thread' ? composer.scope.threadId : undefined;
  useEffect(() => {
    if (text.trim().length < 4 || /^\s*\/|(?:sk-|Bearer |PRIVATE KEY|password\s*[:=]|api[_-]?key\s*[:=])/i.test(text)) return;
    let parent = marker.current?.parentElement;
    while (parent && !parent.querySelector('[contenteditable=true]')) parent = parent.parentElement;
    const editor = parent?.querySelector<HTMLElement>('[contenteditable=true]');
    if (!editor || parent === document.body) return;

    const lifecycle = new AbortController();
    const { signal } = lifecycle;
    const ghost = document.createElement('span');
    ghost.setAttribute('role', 'status');
    ghost.style.cssText = 'position:fixed;pointer-events:none;user-select:none;white-space:pre;overflow:hidden;text-overflow:ellipsis;opacity:.48;z-index:100;';
    function dismiss() {
      lifecycle.abort();
      ghost.remove();
    }
    function caret() {
      const sel = window.getSelection();
      if (signal.aborted || document.activeElement !== editor || composer.text !== text || !sel?.isCollapsed || !sel.rangeCount || !editor?.contains(sel.anchorNode)) return;
      const range = sel.getRangeAt(0);
      const tail = range.cloneRange();
      tail.setEnd(editor, editor.childNodes.length);
      if (!tail.toString()) return range.getBoundingClientRect();
    }
    let timer: number;
    let pending = false;
    let result = '';
    const token = crypto.randomUUID();
    const key = JSON.stringify([composer.key, current, providerId, model]);
    const previous = cached.current;
    if (previous.key === key && text.length > previous.prefix.length && previous.full.startsWith(text)) {
      result = previous.full.slice(text.length);
    }
    cached.current = { key, prefix: text, full: text + result };
    function position() {
      const rect = caret();
      if (!rect || !editor || !result) { ghost.remove(); return; }
      const box = editor.getBoundingClientRect();
      const node = window.getSelection()?.anchorNode;
      const style = getComputedStyle(node instanceof Element ? node : node?.parentElement ?? editor);
      const left = rect.height ? rect.right : box.left;
      const wrap = box.right - left < 80;
      Object.assign(ghost.style, { left: `${wrap ? box.left : left}px`,
        top: `${rect.height ? (wrap ? rect.bottom : rect.top) : box.bottom}px`,
        maxWidth: `${wrap ? box.width : box.right - left}px`,
        fontSize: style.fontSize, fontFamily: style.fontFamily, fontWeight: style.fontWeight, fontStyle: style.fontStyle,
        lineHeight: rect.height ? `${rect.height}px` : style.lineHeight, color: style.color, letterSpacing: style.letterSpacing });
      if (!ghost.isConnected) document.body.append(ghost);
    }
    function display(value: string) {
      if (signal.aborted) return;
      result = value;
      cached.current.full = text + value;
      ghost.textContent = value;
      ghost.setAttribute('aria-label', `Press Tab to accept: ${value}`);
      position();
    }
    progress.current = async () => {
      if (!pending) return;
      const value = await rpc.call('preview', { token }).catch(() => '');
      if (pending && value.length > result.length) display(value);
    };
    async function request() {
      if (pending || !caret()) return;
      pending = true;
      const chat = current && providerId && model ? { providerId, model, reasoningLevel: reasoningLevel ?? '', ...(serviceTier && { serviceTier }) } : undefined;
      try { display(await rpc.call('complete', { text: text.slice(-draftChars), client, token, ...(threadId && { threadId }), ...(chat && { chat }) })); }
      catch { display(''); }
      finally { pending = false; }
    }
    window.addEventListener('keydown', e => {
        if (!ghost.isConnected || e.isComposing || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || !caret()) return;
        if (e.key !== 'Tab' && e.key !== 'Escape') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        cached.current.full = '';
        dismiss();
        if (e.key === 'Tab') composer.insert(result, { at: 'end' });
    }, { capture: true, signal });
    window.addEventListener('scroll', position, { capture: true, signal });
    window.addEventListener('resize', position, { signal });
    function schedule() {
      if (result) return position();
      clearTimeout(timer);
      if (!pending) timer = window.setTimeout(request, 150);
    }
    document.addEventListener('selectionchange', schedule, { signal });
    editor.addEventListener('focus', schedule, { signal });
    editor.addEventListener('blur', () => { if (document.hasFocus()) ghost.remove(); }, { signal });
    editor.addEventListener('beforeinput', () => ghost.remove(), { signal });
    if (result) display(result);
    else schedule();
    return () => { progress.current = null; clearTimeout(timer); dismiss(); };
  }, [composer, text, client, rpc, threadId, draftChars, current, providerId, model, reasoningLevel, serviceTier]);
  return <span hidden ref={marker} />;
}

export default definePluginApp(app => {
  function shortcut(id: string, title: string, key: string, shift = false) {
    const target = (composerKey: string) => panels.get(composerKey)?.querySelector<HTMLButtonElement>(`button[data-action="${id}"]:enabled`);
    app.composer.experimental_registerCommand({
      id, title, scopes: ['thread'], defaultShortcut: { key, alt: true, shift },
      isAvailable: ({ composer }) => !!target(composer.key),
      run: ({ composer }) => target(composer.key)?.click(),
    });
  }
  for (const n of ['1', '2', '3']) {
    shortcut(`send-${n}`, `Send suggestion ${n}`, n);
    shortcut(`insert-${n}`, `Add suggestion ${n} to draft`, n, true);
  }
  shortcut('refresh', 'Refresh suggestions', 'r');
  app.slots.settingsSection({ id: 'model', title: 'Suggestion providers and models', component: ModelSettings });
  app.composer.customize({
    id: 'draft-complete',
    actions: [{ id: 'toggles', component: SuggestionControls }],
    banners: [
      { id: 'suggestions', chrome: 'bare', component: Panel },
      { id: 'completion', chrome: 'bare', component: Completion },
    ],
  });
});

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Eye, FileText, Globe, Plus, Save, Trash2 } from 'lucide-react';
import type {
  AboutDetailsConfig,
  CmsPageConfig,
  CmsPageKey,
  FaqCategory,
  FaqItem,
  FooterLinkKey,
  StoreSettings,
} from '../../types';
import { apiFetch } from '../../lib/api';

const PAGE_LABELS: Array<{ key: CmsPageKey; label: string }> = [
  { key: 'privacy-policy', label: 'Privacy Policy (/privacy-policy)' },
  { key: 'terms-and-conditions', label: 'Terms & Conditions (/terms-and-conditions)' },
  { key: 'refund-policy', label: 'Refund Policy (/refund-policy)' },
  { key: 'about', label: 'Our Story (/about)' },
  { key: 'shipping', label: 'Shipping Info (/shipping)' },
  { key: 'returns', label: 'Returns (/returns)' },
  { key: 'contact', label: 'Contact Us (/contact)' },
  { key: 'track-order', label: 'Order Tracking (/track-order)' },
  { key: 'faqs', label: 'FAQs (/faqs)' },
];

const FOOTER_LINK_LABELS: Array<{ key: FooterLinkKey; label: string }> = [
  { key: 'contact', label: 'Contact Us (/contact)' },
  { key: 'shipping', label: 'Shipping Information (/shipping)' },
  { key: 'returns', label: 'Returns (/returns)' },
  { key: 'track-order', label: 'Order Tracking (/track-order)' },
  { key: 'faqs', label: 'FAQs (/faqs)' },
  { key: 'about', label: 'Our Story (/about)' },
  { key: 'instagram', label: 'Instagram Profile Link' },
  { key: 'privacy-policy', label: 'Privacy Policy (/privacy-policy)' },
  { key: 'terms-and-conditions', label: 'Terms & Conditions (/terms-and-conditions)' },
  { key: 'refund-policy', label: 'Refund Policy (/refund-policy)' },
];

const FAQ_CATEGORIES: FaqCategory[] = [
  'Orders & Purchases',
  'Payments',
  'Shipping & Delivery',
  'Returns & Refunds',
  'Products & Sizing',
  'Account & Security',
  'Contact & Support',
];

export default function AdminContentCmsSection({
  settings,
  onSettingsUpdated,
  onToast,
}: {
  settings: StoreSettings;
  onSettingsUpdated: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [subTab, setSubTab] = useState<'pages' | 'about' | 'faqs' | 'footer'>('pages');
  const [saving, setSaving] = useState(false);

  // Pages & Policies CMS state
  const [pageKey, setPageKey] = useState<CmsPageKey>('privacy-policy');
  const [cmsMap, setCmsMap] = useState<Record<CmsPageKey, CmsPageConfig>>(
    settings.cmsPages || ({} as Record<CmsPageKey, CmsPageConfig>)
  );
  const [previewOpen, setPreviewOpen] = useState(false);

  const activePageCfg = cmsMap[pageKey];
  const [pageTitle, setPageTitle] = useState(activePageCfg?.draftTitle || activePageCfg?.title || '');
  const [pageSubtitle, setPageSubtitle] = useState(activePageCfg?.draftSubtitle || activePageCfg?.subtitle || '');
  const [seoTitle, setSeoTitle] = useState(activePageCfg?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(activePageCfg?.seoDescription || '');
  const [sections, setSections] = useState<Array<{ heading: string; body: string }>>(
    activePageCfg?.draftSections || activePageCfg?.sections || []
  );

  // Our Story state
  const [about, setAbout] = useState<AboutDetailsConfig>(
    settings.aboutDetails || {
      intro: '',
      beginning: '',
      vision: '',
      mission: '',
      values: [],
      collectionsSummary: '',
      commitment: '',
    }
  );

  // FAQs state
  const [faqs, setFaqs] = useState<FaqItem[]>(() =>
    [...(settings.faqs || [])].sort((a, b) => a.displayOrder - b.displayOrder)
  );
  const [newFaqCat, setNewFaqCat] = useState<FaqCategory>('Orders & Purchases');
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  // Footer visibility toggles
  const [footerVisibility, setFooterVisibility] = useState<Record<FooterLinkKey, boolean>>(
    settings.footerLinksEnabled || {
      contact: true,
      shipping: true,
      returns: true,
      'track-order': true,
      faqs: true,
      about: true,
      instagram: true,
      admin: true,
      'privacy-policy': true,
      'terms-and-conditions': true,
      'refund-policy': true,
    }
  );

  useEffect(() => {
    const cfg = cmsMap[pageKey];
    setPageTitle(cfg?.draftTitle || cfg?.title || '');
    setPageSubtitle(cfg?.draftSubtitle || cfg?.subtitle || '');
    setSeoTitle(cfg?.seoTitle || '');
    setSeoDescription(cfg?.seoDescription || '');
    setSections(cfg?.draftSections || cfg?.sections || []);
    setPreviewOpen(false);
  }, [pageKey, cmsMap]);

  const handleSavePage = async (publishNow: boolean) => {
    if (!pageTitle.trim()) {
      onToast('Page title is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const cleanSections = sections.filter((s) => s.heading.trim() && s.body.trim());
      const res = await apiFetch<{ cmsPages: Record<CmsPageKey, CmsPageConfig> }>('/api/admin/cms', {
        method: 'PUT',
        scope: 'admin',
        body: JSON.stringify({
          pageKey,
          pageData: {
            title: pageTitle.trim(),
            subtitle: pageSubtitle.trim() || undefined,
            sections: cleanSections,
            seoTitle: seoTitle.trim() || undefined,
            seoDescription: seoDescription.trim() || undefined,
            publishNow,
          },
        }),
      });
      setCmsMap(res.cmsPages);
      onToast(publishNow ? 'Page published live to storefront.' : 'Draft saved for review.', 'success');
      onSettingsUpdated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save page.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAbout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/admin/cms', {
        method: 'PUT',
        scope: 'admin',
        body: JSON.stringify({ aboutDetails: about }),
      });
      onToast('Our Story content updated.', 'success');
      onSettingsUpdated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update story.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const persistFaqs = async (nextList: FaqItem[], toastMsg: string) => {
    const normalized = nextList.map((f, idx) => ({ ...f, displayOrder: idx + 1 }));
    setFaqs(normalized);
    setSaving(true);
    try {
      await apiFetch('/api/admin/cms', {
        method: 'PUT',
        scope: 'admin',
        body: JSON.stringify({ faqs: normalized }),
      });
      onToast(toastMsg, 'success');
      onSettingsUpdated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save FAQs.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFaqQ.trim() || !newFaqA.trim()) return;
    const item: FaqItem = {
      id: `faq-${Date.now()}`,
      category: newFaqCat,
      question: newFaqQ.trim(),
      answer: newFaqA.trim(),
      displayOrder: faqs.length + 1,
      published: true,
    };
    setNewFaqQ('');
    setNewFaqA('');
    await persistFaqs([...faqs, item], 'FAQ added.');
  };

  const moveFaq = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= faqs.length) return;
    const copy = [...faqs];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    await persistFaqs(copy, 'FAQ order updated.');
  };

  const handleSaveFooterLinks = async () => {
    setSaving(true);
    try {
      await apiFetch('/api/admin/cms', {
        method: 'PUT',
        scope: 'admin',
        body: JSON.stringify({ footerLinksEnabled: footerVisibility }),
      });
      onToast('Footer link visibility updated.', 'success');
      onSettingsUpdated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update footer links.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#172B4D]">Website Content, Policies &amp; FAQs</h1>
        <p className="text-xs text-[#64748B]">
          Draft, preview, and publish footer information pages, edit Our Story, manage FAQs, and configure footer links.
        </p>
      </div>

      <div className="inline-flex flex-wrap rounded-xl border border-[#E5E7EB] bg-white p-1">
        {[
          { id: 'pages', label: 'Policies & Page SEO' },
          { id: 'about', label: 'Our Story (/about)' },
          { id: 'faqs', label: `FAQ Manager (${faqs.length})` },
          { id: 'footer', label: 'Footer Links' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              subTab === t.id ? 'bg-[#172B4D] text-white' : 'text-[#64748B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'pages' && (
        <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-6 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="font-semibold text-[#172B4D]">Select Page:</label>
              <select
                value={pageKey}
                onChange={(e) => setPageKey(e.target.value as CmsPageKey)}
                className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#172B4D]"
              >
                {PAGE_LABELS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                  activePageCfg?.status === 'draft'
                    ? 'bg-[#E9A23B]/15 text-[#9A6010]'
                    : 'bg-[#16A36A]/10 text-[#16A36A]'
                }`}
              >
                {activePageCfg?.status === 'draft' ? 'Has Draft Changes' : 'Published'}
              </span>
              {activePageCfg?.lastUpdated && (
                <span className="text-[#64748B]">Updated: {activePageCfg.lastUpdated}</span>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-semibold">Page Title</label>
              <input
                value={pageTitle}
                onChange={(e) => setPageTitle(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold">SEO Meta Title</label>
              <input
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold">Page Subtitle</label>
              <input
                value={pageSubtitle}
                onChange={(e) => setPageSubtitle(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold">SEO Meta Description</label>
              <input
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-[#E5E7EB] pt-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#172B4D]">Structured Content Sections ({sections.length})</span>
              <button
                type="button"
                onClick={() => setSections((prev) => [...prev, { heading: 'New Section', body: '' }])}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-3 py-1.5 font-semibold text-[#172B4D] hover:border-[#356AE6]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Section
              </button>
            </div>
            {sections.length === 0 ? (
              <p className="rounded-lg bg-[#F7F8FA] p-3 text-[#64748B]">
                This page uses structured Store Settings data (and SEO/Header fields above). Legal policy pages (Privacy, Terms, Refund) render sections below.
              </p>
            ) : (
              sections.map((sec, idx) => (
                <div key={idx} className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3">
                  <div className="flex items-center gap-2">
                    <input
                      value={sec.heading}
                      onChange={(e) =>
                        setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, heading: e.target.value } : s)))
                      }
                      placeholder="Section Heading"
                      className="h-9 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setSections((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-2 text-[#DC4545] hover:bg-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={sec.body}
                    onChange={(e) =>
                      setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, body: e.target.value } : s)))
                    }
                    placeholder="Section content..."
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white p-3"
                  />
                </div>
              ))
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPreviewOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] px-4 py-2.5 font-semibold text-[#172B4D]"
            >
              <Eye className="h-4 w-4" />
              <span>{previewOpen ? 'Hide Preview' : 'Preview Draft'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSavePage(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#356AE6] px-5 py-2.5 font-semibold text-[#356AE6] hover:bg-[#356AE6]/5 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSavePage(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#172B4D] px-6 py-2.5 font-semibold text-white hover:bg-[#356AE6] disabled:opacity-60"
            >
              <Globe className="h-4 w-4" />
              <span>Publish Live</span>
            </button>
          </div>

          {previewOpen && (
            <div className="mt-4 rounded-xl border border-[#356AE6]/30 bg-white p-6">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#356AE6]">Preview Before Publishing</p>
              <h2 className="mt-1 text-xl font-bold text-[#264B82]">{pageTitle}</h2>
              {pageSubtitle && <p className="mt-1 text-[#64748B]">{pageSubtitle}</p>}
              <div className="mt-4 space-y-4">
                {sections.map((s, i) => (
                  <div key={i} className="border-t border-[#E5E7EB] pt-3">
                    <h3 className="font-bold text-[#172B4D]">{s.heading}</h3>
                    <p className="mt-1 text-[#475569]">{s.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'about' && (
        <form onSubmit={handleSaveAbout} className="space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-6 text-xs">
          <div>
            <label className="block font-semibold">Brand Introduction (What is VADIVASAL?)</label>
            <textarea
              rows={2}
              value={about.intro}
              onChange={(e) => setAbout({ ...about, intro: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3"
            />
          </div>
          <div>
            <label className="block font-semibold">Our Beginning</label>
            <textarea
              rows={3}
              value={about.beginning}
              onChange={(e) => setAbout({ ...about, beginning: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-semibold">Our Vision</label>
              <textarea
                rows={3}
                value={about.vision}
                onChange={(e) => setAbout({ ...about, vision: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3"
              />
            </div>
            <div>
              <label className="block font-semibold">Our Mission</label>
              <textarea
                rows={3}
                value={about.mission}
                onChange={(e) => setAbout({ ...about, mission: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold">Our Collections Summary</label>
            <textarea
              rows={2}
              value={about.collectionsSummary}
              onChange={(e) => setAbout({ ...about, collectionsSummary: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3"
            />
          </div>
          <div>
            <label className="block font-semibold">Our Commitment</label>
            <textarea
              rows={2}
              value={about.commitment}
              onChange={(e) => setAbout({ ...about, commitment: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#E5E7EB] p-3"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#172B4D] px-6 py-2.5 font-semibold text-white hover:bg-[#356AE6] disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Publish Story Content'}
          </button>
        </form>
      )}

      {subTab === 'faqs' && (
        <div className="space-y-5">
          <form onSubmit={handleAddFaq} className="grid gap-3 rounded-xl border border-[#E5E7EB] bg-white p-5 text-xs sm:grid-cols-12">
            <div className="sm:col-span-3">
              <label className="block font-semibold">Category</label>
              <select
                value={newFaqCat}
                onChange={(e) => setNewFaqCat(e.target.value as FaqCategory)}
                className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3"
              >
                {FAQ_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-9">
              <label className="block font-semibold">Question</label>
              <input
                required
                value={newFaqQ}
                onChange={(e) => setNewFaqQ(e.target.value)}
                placeholder="Enter customer question"
                className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3"
              />
            </div>
            <div className="sm:col-span-10">
              <label className="block font-semibold">Answer</label>
              <input
                required
                value={newFaqA}
                onChange={(e) => setNewFaqA(e.target.value)}
                placeholder="Clear, accurate answer"
                className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3"
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="h-10 w-full rounded-lg bg-[#172B4D] font-semibold text-white hover:bg-[#356AE6]"
              >
                Add FAQ
              </button>
            </div>
          </form>

          <div className="divide-y divide-[#F1F5F9] rounded-xl border border-[#E5E7EB] bg-white">
            {faqs.map((item, idx) => (
              <div key={item.id} className="flex flex-wrap items-start justify-between gap-4 p-4 text-xs">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#F1F5F9] px-2 py-0.5 font-semibold text-[#172B4D]">{item.category}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void persistFaqs(
                          faqs.map((f) => (f.id === item.id ? { ...f, published: !f.published } : f)),
                          item.published ? 'FAQ hidden.' : 'FAQ published.'
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                        item.published ? 'bg-[#16A36A]/10 text-[#16A36A]' : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {item.published ? 'Published' : 'Hidden'}
                    </button>
                  </div>
                  <input
                    value={item.question}
                    onChange={(e) =>
                      setFaqs((prev) => prev.map((f) => (f.id === item.id ? { ...f, question: e.target.value } : f)))
                    }
                    className="w-full rounded-lg border border-[#E5E7EB] px-3 py-1.5 font-bold text-[#172B4D]"
                  />
                  <textarea
                    rows={2}
                    value={item.answer}
                    onChange={(e) =>
                      setFaqs((prev) => prev.map((f) => (f.id === item.id ? { ...f, answer: e.target.value } : f)))
                    }
                    className="w-full rounded-lg border border-[#E5E7EB] p-2 text-[#475569]"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void moveFaq(idx, -1)}
                    className="rounded-lg border border-[#E5E7EB] p-2 disabled:opacity-40"
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === faqs.length - 1}
                    onClick={() => void moveFaq(idx, 1)}
                    className="rounded-lg border border-[#E5E7EB] p-2 disabled:opacity-40"
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void persistFaqs(faqs, 'FAQ saved.')}
                    className="rounded-lg bg-[#172B4D] px-3 py-2 font-semibold text-white hover:bg-[#356AE6]"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => void persistFaqs(faqs.filter((f) => f.id !== item.id), 'FAQ deleted.')}
                    className="rounded-lg border border-[#E5E7EB] p-2 text-[#DC4545]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'footer' && (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 text-xs">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#172B4D]" />
            <h2 className="font-bold text-[#172B4D]">Enable / Disable Footer Navigation Links</h2>
          </div>
          <p className="mt-1 text-[#64748B]">Toggle which links appear in the storefront footer.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FOOTER_LINK_LABELS.map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 font-semibold text-[#172B4D]"
              >
                <input
                  type="checkbox"
                  checked={footerVisibility[item.key] ?? true}
                  onChange={(e) => setFooterVisibility({ ...footerVisibility, [item.key]: e.target.checked })}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveFooterLinks()}
            className="mt-5 rounded-xl bg-[#172B4D] px-6 py-2.5 font-semibold text-white hover:bg-[#356AE6] disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Footer Links'}
          </button>
        </div>
      )}
    </div>
  );
}

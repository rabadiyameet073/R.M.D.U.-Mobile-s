/**
 * Site content: the `site_settings` key/value rows.
 *
 * One row per section (`site`, `hero`, `nav`, `footer`, or any new section). The
 * editor is a JSON document on purpose: the storefront renders whatever shape the
 * row holds, so a new section needs a row, not a new form. Saving is
 * version-checked, which is why the modal shows the revision it read.
 */

import React, { useMemo, useState } from 'react';

import { api } from '../api';
import MediaUpload from '../MediaUpload';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Loading,
  Modal,
  Notice,
  NumberInput,
  SectionHeader,
  Select,
  TextInput,
  Textarea,
  Toggle,
  useApi,
} from '../ui';

const FORM_KEYS = new Set(['hero', 'trust', 'footer', 'budget_tiers']);
const SOCIAL_NETWORKS = ['youtube', 'instagram', 'linkedin', 'x'];
const ICON_CHOICES = [
  'banknote',
  'gamepad',
  'camera',
  'battery',
  'crown',
  'sparkles',
  'layers',
  'microscope',
  'scale',
  'target',
  'shield',
  'star',
  'zap',
];

const KEY_PATTERN = /^[a-z][a-z0-9_]{1,79}$/;

const BLANK = {
  key: 'section',
  value: '{\n  \n}',
  description: '',
  is_public: true,
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-IN');
}

export default function SiteContentSection({ notify }) {
  const list = useApi(() => api('/admin/site/settings', { admin: true }), []);
  const [editing, setEditing] = useState(null); // { key, value, description, is_public, version } | BLANK
  const [editorMode, setEditorMode] = useState('json'); // 'form' | 'json'
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const items = useMemo(() => list.data?.items || [], [list.data]);

  const openCreate = () => {
    setProblem(null);
    setUploadedUrl('');
    setCopied(false);
    setEditorMode('json');
    setEditing({ ...BLANK });
  };

  const openEdit = (row) => {
    setProblem(null);
    setUploadedUrl('');
    setCopied(false);
    const hasForm = FORM_KEYS.has(row.key);
    setEditorMode(hasForm ? 'form' : 'json');
    setEditing({
      key: row.key,
      value: JSON.stringify(row.value ?? {}, null, 2),
      description: row.description || '',
      is_public: Boolean(row.is_public),
      version: row.version,
    });
  };

  const parsedDoc = useMemo(() => {
    if (!editing?.value) return null;
    try {
      const parsed = JSON.parse(editing.value);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }, [editing?.value]);

  const updateDoc = (nextDoc) => {
    setEditing((prev) => (prev ? { ...prev, value: JSON.stringify(nextDoc, null, 2) } : prev));
  };

  const copyUrl = async () => {
    if (!uploadedUrl) return;
    try {
      await navigator.clipboard.writeText(uploadedUrl);
      setCopied(true);
      notify('success', 'Media URL copied to clipboard.');
    } catch {
      notify('warn', 'Could not access clipboard; select and copy the URL manually.');
    }
  };

  const submit = async () => {
    setProblem(null);
    const key = (editing.key || '').trim();
    if (!editing.version && !KEY_PATTERN.test(key)) {
      setProblem({
        code: 'invalid_key',
        message: 'A section key starts with a letter and uses only a-z, 0-9 and _.',
      });
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(editing.value);
    } catch (error) {
      setProblem({ code: 'invalid_json', message: `The document is not valid JSON: ${error.message}` });
      return;
    }
    if (parsed === null || typeof parsed !== 'object') {
      setProblem({ code: 'invalid_json', message: 'The document must be a JSON object or array.' });
      return;
    }

    const body = {
      value: parsed,
      description: editing.description.trim() || null,
      is_public: Boolean(editing.is_public),
    };

    setBusy(true);
    try {
      if (editing.version) {
        await api(`/admin/site/settings/${encodeURIComponent(key)}`, {
          method: 'PUT',
          admin: true,
          body: { ...body, version: editing.version },
        });
        notify('success', `"${key}" saved. The storefront reads it on the next page load.`);
      } else {
        await api('/admin/site/settings', {
          method: 'POST',
          admin: true,
          body: { ...body, key },
        });
        notify('success', `"${key}" created.`);
      }
      setEditing(null);
      list.reload();
    } catch (error) {
      setProblem(error);
      notify('danger', `${error.code || 'error'}: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row) => {
    if (!window.confirm(`Delete the "${row.key}" section? The storefront falls back to built-in copy.`)) {
      return;
    }
    setBusy(true);
    try {
      await api(`/admin/site/settings/${encodeURIComponent(row.key)}`, { method: 'DELETE', admin: true });
      notify('success', `"${row.key}" deleted.`);
      list.reload();
    } catch (error) {
      notify('danger', `${error.code || 'error'}: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-stack">
      <SectionHeader
        eyebrow="storefront"
        title="Site content"
        description="Hero, navigation and footer copy. Every row here is served by /site/settings, so a save reaches the public site without a deploy."
        actions={<Button onClick={openCreate}>New section</Button>}
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : null}
      {list.loading && !list.data ? <Loading label="Reading site copy…" /> : null}

      {list.data && items.length === 0 ? (
        <EmptyState title="No sections stored">
          The storefront is using its built-in copy. Apply migration 09 to seed the site, hero, nav
          and footer rows, or create a section here.
        </EmptyState>
      ) : null}

      {items.length ? (
        <table className="adm-table">
          <thead>
            <tr>
              <th>Section</th>
              <th>Visibility</th>
              <th className="adm-num">Version</th>
              <th>Updated</th>
              <th className="adm-actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong>{row.key}</strong>
                  {row.description ? <div className="adm-muted adm-clamp">{row.description}</div> : null}
                </td>
                <td>
                  {row.is_public ? <Badge tone="ok">Public</Badge> : <Badge tone="warn">Server-only</Badge>}
                </td>
                <td className="adm-num">{row.version}</td>
                <td className="adm-muted">{formatDate(row.updated_at)}</td>
                <td className="adm-actions-col">
                  <div className="adm-row-actions">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
                      Edit
                    </Button>
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => remove(row)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <Modal
        open={Boolean(editing)}
        title={editing?.version ? `Edit "${editing.key}"` : 'New section'}
        onClose={() => setEditing(null)}
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={submit} busy={busy}>
              Save section
            </Button>
          </>
        }
      >
        {editing ? (
          <div className="adm-form-grid">
            <Field
              label="Key"
              required={!editing.version}
              hint="Lowercase letters, digits and underscores; starts with a letter."
            >
              <TextInput
                value={editing.key}
                onChange={(value) => setEditing({ ...editing, key: value })}
                maxLength={80}
                disabled={Boolean(editing.version)}
                placeholder="hero"
              />
            </Field>

            <Field label="Public" hint="Off keeps the section out of /site/settings.">
              <Toggle
                checked={editing.is_public}
                onChange={(value) => setEditing({ ...editing, is_public: value })}
                label={editing.is_public ? 'Served to the storefront' : 'Server-only'}
              />
            </Field>

            <div className="adm-field adm-field--wide">
              <div className="adm-card__head">
                <span className="adm-field__label">Document</span>
                {FORM_KEYS.has(editing.key) ? (
                  <div className="adm-row-actions">
                    <Button
                      variant={editorMode === 'form' ? 'solid' : 'ghost'}
                      size="sm"
                      disabled={!parsedDoc}
                      onClick={() => setEditorMode('form')}
                    >
                      Form editor
                    </Button>
                    <Button
                      variant={editorMode === 'json' ? 'solid' : 'ghost'}
                      size="sm"
                      onClick={() => setEditorMode('json')}
                    >
                      Raw JSON
                    </Button>
                  </div>
                ) : null}
              </div>

              {editorMode === 'form' && FORM_KEYS.has(editing.key) && parsedDoc ? (
                <SectionFormEditor sectionKey={editing.key} doc={parsedDoc} onChange={updateDoc} />
              ) : (
                <>
                  <Textarea
                    value={editing.value}
                    onChange={(value) => setEditing({ ...editing, value })}
                    rows={14}
                    maxLength={20000}
                    spellCheck={false}
                  />
                  <span className="adm-field__hint">
                    A JSON object or array. This is what the site renders.
                  </span>
                </>
              )}
            </div>

            <Field
              label="Media upload"
              span={2}
              hint="Upload a video or image to Storage, then copy the returned URL into the document above."
            >
              <div className="adm-media-field adm-media-field--stack">
                <div className="adm-import-actions">
                  <MediaUpload
                    kind="site-video"
                    label="Upload video"
                    onUploaded={(url) => {
                      setUploadedUrl(url);
                      setCopied(false);
                      notify('success', 'Video uploaded. Copy the URL below.');
                    }}
                    onError={(error) => notify('danger', error.message)}
                  />
                  <MediaUpload
                    kind="site-image"
                    label="Upload image"
                    onUploaded={(url) => {
                      setUploadedUrl(url);
                      setCopied(false);
                      notify('success', 'Image uploaded. Copy the URL below.');
                    }}
                    onError={(error) => notify('danger', error.message)}
                  />
                </div>
                {uploadedUrl ? (
                  <div className="adm-media-field">
                    <TextInput
                      value={uploadedUrl}
                      readOnly
                      onChange={() => {}}
                      onClick={(event) => event.target.select()}
                    />
                    <Button variant="ghost" size="sm" onClick={copyUrl}>
                      {copied ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                ) : null}
              </div>
            </Field>

            <Field label="Description" span={2} hint="Internal note for the next editor.">
              <TextInput
                value={editing.description}
                onChange={(value) => setEditing({ ...editing, description: value })}
                maxLength={500}
              />
            </Field>

            {editing.version ? (
              <p className="adm-muted">
                Saving sends version {editing.version}; a concurrent edit returns 409.
              </p>
            ) : null}

            {problem ? (
              <Notice tone="danger" title={problem.code || 'Could not save'}>
                {problem.message}
              </Notice>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function SectionFormEditor({ sectionKey, doc, onChange }) {
  if (sectionKey === 'hero') {
    const primary = doc.primary_cta || { label: '', href: '' };
    return (
      <div className="adm-form-grid">
        <Field label="Eyebrow" span={2}>
          <TextInput value={doc.eyebrow || ''} onChange={(v) => onChange({ ...doc, eyebrow: v })} />
        </Field>
        <Field label="Title" span={2} hint="Use a newline for a deliberate two-line heading.">
          <Textarea value={doc.title || ''} rows={2} onChange={(v) => onChange({ ...doc, title: v })} />
        </Field>
        <Field label="Subtitle" span={2}>
          <TextInput value={doc.subtitle || ''} onChange={(v) => onChange({ ...doc, subtitle: v })} />
        </Field>
        <Field label="Primary CTA label">
          <TextInput
            value={primary.label || ''}
            onChange={(v) => onChange({ ...doc, primary_cta: { ...primary, label: v } })}
          />
        </Field>
        <Field label="Primary CTA href">
          <TextInput
            value={primary.href || ''}
            onChange={(v) => onChange({ ...doc, primary_cta: { ...primary, href: v } })}
          />
        </Field>
        <Field label="Quiz CTA label" span={2}>
          <TextInput
            value={doc.quiz_cta_label || ''}
            onChange={(v) => onChange({ ...doc, quiz_cta_label: v })}
          />
        </Field>
      </div>
    );
  }

  if (sectionKey === 'trust') {
    const features = Array.isArray(doc.features) ? doc.features : [];
    const cta = doc.cta || { label: '', href: '' };
    const setFeature = (idx, patch) =>
      onChange({
        ...doc,
        features: features.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
      });
    return (
      <div className="adm-stack">
        <div className="adm-form-grid">
          <Field label="Label">
            <TextInput value={doc.label || ''} onChange={(v) => onChange({ ...doc, label: v })} />
          </Field>
          <Field label="Title">
            <TextInput value={doc.title || ''} onChange={(v) => onChange({ ...doc, title: v })} />
          </Field>
          <Field label="CTA label">
            <TextInput value={cta.label || ''} onChange={(v) => onChange({ ...doc, cta: { ...cta, label: v } })} />
          </Field>
          <Field label="CTA href">
            <TextInput value={cta.href || ''} onChange={(v) => onChange({ ...doc, cta: { ...cta, href: v } })} />
          </Field>
        </div>

        <div className="adm-stack">
          <div className="adm-card__head">
            <strong>Trust cards</strong>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                onChange({ ...doc, features: [...features, { icon: 'sparkles', title: '', body: '' }] })
              }
            >
              Add card
            </Button>
          </div>
          {features.map((item, idx) => (
            <div key={idx} className="adm-card adm-form-grid">
              <Field label="Icon">
                <Select
                  value={item.icon || 'sparkles'}
                  onChange={(v) => setFeature(idx, { icon: v })}
                  options={ICON_CHOICES}
                />
              </Field>
              <Field label="Title">
                <TextInput value={item.title || ''} onChange={(v) => setFeature(idx, { title: v })} />
              </Field>
              <Field label="Body" span={2}>
                <TextInput value={item.body || ''} onChange={(v) => setFeature(idx, { body: v })} />
              </Field>
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange({ ...doc, features: features.filter((_, i) => i !== idx) })}
                >
                  Remove card
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (sectionKey === 'footer') {
    const features = Array.isArray(doc.features) ? doc.features : [];
    const links = Array.isArray(doc.links) ? doc.links : [];
    const social = Array.isArray(doc.social) ? doc.social : [];
    return (
      <div className="adm-stack">
        <Field label="Showcase heading">
          <TextInput
            value={doc.showcase_title || ''}
            onChange={(v) => onChange({ ...doc, showcase_title: v })}
            placeholder="Explore Further"
          />
        </Field>
        <Field label="Showcase subtitle">
          <TextInput
            value={doc.showcase_subtitle || ''}
            onChange={(v) => onChange({ ...doc, showcase_subtitle: v })}
            placeholder="Continue Your Research"
          />
        </Field>
        <Field label="Footer note" span={2}>
          <TextInput value={doc.note || ''} onChange={(v) => onChange({ ...doc, note: v })} />
        </Field>

        <div className="adm-card__head">
          <strong>Feature pillars</strong>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onChange({ ...doc, features: [...features, { title: '', body: '', image: '', href: '' }] })
            }
          >
            Add pillar
          </Button>
        </div>
        {features.map((item, idx) => (
          <div key={idx} className="adm-card adm-form-grid">
            <Field label="Title" span={2}>
              <TextInput
                value={item.title || ''}
                onChange={(v) =>
                  onChange({
                    ...doc,
                    features: features.map((f, i) => (i === idx ? { ...f, title: v } : f)),
                  })
                }
              />
            </Field>
            <Field label="Body" span={2}>
              <Textarea
                rows={2}
                value={item.body || ''}
                onChange={(v) =>
                  onChange({
                    ...doc,
                    features: features.map((f, i) => (i === idx ? { ...f, body: v } : f)),
                  })
                }
              />
            </Field>
            <Field label="Image URL">
              <TextInput
                value={item.image || ''}
                onChange={(v) =>
                  onChange({
                    ...doc,
                    features: features.map((f, i) => (i === idx ? { ...f, image: v } : f)),
                  })
                }
                placeholder="/media/posters/goat.webp"
              />
            </Field>
            <Field label="Link Href">
              <TextInput
                value={item.href || ''}
                onChange={(v) =>
                  onChange({
                    ...doc,
                    features: features.map((f, i) => (i === idx ? { ...f, href: v } : f)),
                  })
                }
                placeholder="/search?sort=score_desc"
              />
            </Field>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onChange({ ...doc, features: features.filter((_, i) => i !== idx) })}
            >
              Remove pillar
            </Button>
          </div>
        ))}

        <div className="adm-card__head">
          <strong>Footer links</strong>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange({ ...doc, links: [...links, { label: '', href: '' }] })}
          >
            Add link
          </Button>
        </div>
        {links.map((item, idx) => (
          <div key={idx} className="adm-form-grid">
            <Field label="Label">
              <TextInput
                value={item.label || ''}
                onChange={(v) =>
                  onChange({
                    ...doc,
                    links: links.map((l, i) => (i === idx ? { ...l, label: v } : l)),
                  })
                }
              />
            </Field>
            <Field label="Href">
              <div className="adm-media-field">
                <TextInput
                  value={item.href || ''}
                  onChange={(v) =>
                    onChange({
                      ...doc,
                      links: links.map((l, i) => (i === idx ? { ...l, href: v } : l)),
                    })
                  }
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange({ ...doc, links: links.filter((_, i) => i !== idx) })}
                >
                  ×
                </Button>
              </div>
            </Field>
          </div>
        ))}

        <div className="adm-card__head">
          <strong>Social profiles</strong>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange({ ...doc, social: [...social, { network: 'youtube', href: '' }] })}
          >
            Add social
          </Button>
        </div>
        {social.map((item, idx) => (
          <div key={idx} className="adm-form-grid">
            <Field label="Network">
              <Select
                value={item.network || 'youtube'}
                onChange={(v) =>
                  onChange({
                    ...doc,
                    social: social.map((s, i) => (i === idx ? { ...s, network: v } : s)),
                  })
                }
                options={SOCIAL_NETWORKS}
              />
            </Field>
            <Field label="URL">
              <div className="adm-media-field">
                <TextInput
                  value={item.href || ''}
                  placeholder="https://…"
                  onChange={(v) =>
                    onChange({
                      ...doc,
                      social: social.map((s, i) => (i === idx ? { ...s, href: v } : s)),
                    })
                  }
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange({ ...doc, social: social.filter((_, i) => i !== idx) })}
                >
                  ×
                </Button>
              </div>
            </Field>
          </div>
        ))}
      </div>
    );
  }

  if (sectionKey === 'budget_tiers') {
    const tiers = Array.isArray(doc) ? doc : [];
    const setTier = (idx, patch) =>
      onChange(tiers.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
    return (
      <div className="adm-stack">
        <div className="adm-card__head">
          <strong>Budget tiers</strong>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange([...tiers, { id: '', label: '', min: 0, max: null }])}
          >
            Add tier
          </Button>
        </div>
        {tiers.map((tier, idx) => (
          <div key={idx} className="adm-card adm-form-grid">
            <Field label="ID">
              <TextInput value={tier.id || ''} onChange={(v) => setTier(idx, { id: v })} />
            </Field>
            <Field label="Label">
              <TextInput value={tier.label || ''} onChange={(v) => setTier(idx, { label: v })} />
            </Field>
            <Field label="Min (INR)">
              <NumberInput
                value={tier.min ?? 0}
                min="0"
                onChange={(v) => setTier(idx, { min: v === '' ? 0 : Number(v) })}
              />
            </Field>
            <Field label="Max (INR, blank = no cap)">
              <NumberInput
                value={tier.max ?? ''}
                min="0"
                onChange={(v) => setTier(idx, { max: v === '' ? null : Number(v) })}
              />
            </Field>
            <div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onChange(tiers.filter((_, i) => i !== idx))}
              >
                Remove tier
              </Button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return null;
}

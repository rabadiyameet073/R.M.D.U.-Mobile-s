/**
 * Bulk CSV import: validate with a dry run, then create devices in bulk.
 *
 * Calls `GET /admin/import/devices/template` for the schema-derived CSV header
 * and `POST /admin/import/devices` for both the dry run (`dry_run: true`) and
 * the actual write (`dry_run: false`). Imported rows default to drafts unless
 * the operator turns "Publish immediately" on.
 */

import React, { useRef, useState } from 'react';

import { api, downloadAdminFile } from '../api';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Notice,
  SectionHeader,
  Toggle,
} from '../ui';

const STATUS_TONE = {
  valid: 'ok',
  created: 'ok',
  invalid: 'danger',
  failed: 'danger',
};

export default function ImportSection({ notify, refreshStats, navigate }) {
  const fileInputRef = useRef(null);
  const [fileInfo, setFileInfo] = useState(null);
  const [csv, setCsv] = useState('');
  const [publish, setPublish] = useState(false);
  const [busy, setBusy] = useState(null); // 'template' | 'check' | 'import' | null
  const [error, setError] = useState(null);
  const [report, setReport] = useState(null);

  const handleDownload = async () => {
    setBusy('template');
    try {
      await downloadAdminFile('/admin/import/devices/template', 'rmdu-device-import-template.csv');
      notify('success', 'CSV template downloaded.');
    } catch (err) {
      notify('danger', `${err.code || 'error'}: ${err.message}`);
    } finally {
      setBusy(null);
    }
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      setFileInfo({ name: file.name, size: file.size });
      setCsv(text);
      setReport(null);
      setError(null);
    } catch (err) {
      notify('danger', `Could not read "${file.name}": ${err.message}`);
    }
  };

  const runCheck = async () => {
    if (!csv) return;
    setBusy('check');
    setError(null);
    try {
      const data = await api('/admin/import/devices', {
        method: 'POST',
        admin: true,
        body: { csv, dry_run: true },
      });
      setReport(data);
      if (data.invalid === 0) {
        notify('success', `Dry run passed: all ${data.valid} row(s) are valid.`);
      } else {
        notify('warn', `Dry run checked ${data.total} row(s): ${data.valid} valid, ${data.invalid} invalid.`);
      }
    } catch (err) {
      setReport(null);
      setError(err);
      notify('danger', `${err.code || 'error'}: ${err.message}`);
    } finally {
      setBusy(null);
    }
  };

  const runImport = async () => {
    if (!csv || !report?.dry_run || !report.valid) return;
    setBusy('import');
    setError(null);
    try {
      const data = await api('/admin/import/devices', {
        method: 'POST',
        admin: true,
        body: { csv, dry_run: false, publish },
      });
      setReport(data);
      refreshStats?.();
      if (data.failed === 0 && data.invalid === 0) {
        notify(
          'success',
          `Imported ${data.created} device(s) as ${publish ? 'published' : 'drafts'}.`,
        );
      } else {
        notify(
          'warn',
          `Imported ${data.created} device(s); ${data.failed} failed, ${data.invalid} invalid skipped.`,
        );
      }
    } catch (err) {
      setError(err);
      notify('danger', `${err.code || 'error'}: ${err.message}`);
    } finally {
      setBusy(null);
    }
  };

  const validCount = report?.valid ?? 0;
  const canImport = Boolean(report?.dry_run && validCount > 0 && !busy);
  const rows = report?.rows || [];

  return (
    <div className="adm-stack">
      <SectionHeader
        eyebrow="catalog"
        title="Bulk import"
        description="Upload a CSV built from the live schemas. Run a dry check first (writes nothing), fix any flagged rows, then import as drafts or publish immediately."
        actions={
          <Button
            variant="ghost"
            busy={busy === 'template'}
            disabled={Boolean(busy)}
            onClick={handleDownload}
          >
            Download template
          </Button>
        }
      />

      <section className="adm-card adm-stack">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={handleFileChange}
        />

        <div className="adm-import-actions">
          <Button
            variant="ghost"
            disabled={Boolean(busy)}
            onClick={() => fileInputRef.current?.click()}
          >
            {fileInfo ? 'Choose another CSV' : 'Choose CSV file'}
          </Button>

          <Button
            variant="ghost"
            busy={busy === 'check'}
            disabled={!csv || Boolean(busy)}
            onClick={runCheck}
          >
            Check
          </Button>

          <Toggle
            checked={publish}
            onChange={setPublish}
            label="Publish immediately"
          />

          <Button
            busy={busy === 'import'}
            disabled={!canImport}
            onClick={runImport}
          >
            Import {validCount} valid {validCount === 1 ? 'row' : 'rows'}
          </Button>
        </div>

        <p className="adm-muted">
          {fileInfo
            ? `Selected: ${fileInfo.name} (${Math.max(1, Math.round(fileInfo.size / 1024))} KB). ${
                publish
                  ? 'Valid rows will be published to the storefront on import.'
                  : 'Valid rows will be saved as inactive drafts for review.'
              }`
            : 'Choose a CSV file with header columns from the template (up to 500 rows per import).'}
        </p>
      </section>

      {error ? <ErrorState error={error} /> : null}

      {report ? (
        <div className="adm-stack">
          <Notice
            tone={
              report.dry_run
                ? report.invalid > 0
                  ? 'warn'
                  : 'info'
                : report.failed > 0 || report.invalid > 0
                  ? 'warn'
                  : 'success'
            }
            title={report.dry_run ? 'Dry run — nothing was written' : 'Import finished'}
          >
            {report.dry_run ? (
              <span>
                Checked {report.total} row(s): <strong>{report.valid} valid</strong>,{' '}
                <strong>{report.invalid} invalid</strong>.
              </span>
            ) : (
              <span>
                Processed {report.total} row(s): <strong>{report.created} created</strong>,{' '}
                <strong>{report.failed} failed</strong>,{' '}
                <strong>{report.invalid} invalid skipped</strong>.
              </span>
            )}
          </Notice>

          {rows.length ? (
            <table className="adm-table">
              <thead>
                <tr>
                  <th className="adm-num">Row</th>
                  <th>Name</th>
                  <th>Slug</th>
                  <th>Status</th>
                  <th>Errors / Result</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.row}>
                    <td className="adm-num">{row.row}</td>
                    <td>
                      <strong>{row.name || '—'}</strong>
                    </td>
                    <td>
                      <code>{row.slug || '—'}</code>
                    </td>
                    <td>
                      <Badge tone={STATUS_TONE[row.status] || 'neutral'}>{row.status}</Badge>
                    </td>
                    <td>
                      {row.device_id ? (
                        <div>
                          <a
                            href={`/admin/products/${row.device_id}`}
                            className="adm-link"
                            onClick={(event) => {
                              event.preventDefault();
                              navigate(`products/${row.device_id}`);
                            }}
                          >
                            Open product ↗
                          </a>
                        </div>
                      ) : null}
                      {row.errors?.length ? (
                        <ul className="adm-import-errors">
                          {row.errors.map((message, index) => (
                            <li key={index}>{message}</li>
                          ))}
                        </ul>
                      ) : !row.device_id ? (
                        <span className="adm-muted">—</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState title="No rows returned">The file did not produce any rows.</EmptyState>
          )}
        </div>
      ) : null}
    </div>
  );
}

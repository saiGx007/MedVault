import React, { useEffect, useState, useCallback } from 'react';
import { FileText, Download, Upload, Trash2, X } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import EmptyState from '../components/EmptyState';
import SkeletonRows from '../components/SkeletonRows';
import ConfirmModal from '../components/ConfirmModal';
import { generatePrescriptionPdf } from '../utils/prescriptionPdf';
import { formatDate, formatBytes, extractErrorMessage } from '../utils/format';

export default function MedicalRecords() {
  const toast = useToast();
  const [tab, setTab] = useState('prescriptions');
  const [prescriptions, setPrescriptions] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    title: '',
    category: 'Lab Report',
    notes: '',
    file: null,
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [rxRes, docRes] = await Promise.all([
        api.get('/api/prescriptions/patient/my-records'),
        api.get('/api/patient/records/documents'),
      ]);
      setPrescriptions(rxRes.data || []);
      setDocuments(docRes.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load medical records.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const downloadPrescriptionPdf = (record) => {
    generatePrescriptionPdf(record);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadForm.file || !uploadForm.title.trim()) {
      toast.error('Please enter a title and select a file.');
      return;
    }
    if (uploadForm.file.size > 2 * 1024 * 1024) {
      toast.error('File must be smaller than 2 MB.');
      return;
    }
    setUploading(true);
    try {
      await api.post('/api/patient/records/documents', {
        title: uploadForm.title.trim(),
        category: uploadForm.category,
        notes: uploadForm.notes.trim(),
        fileName: uploadForm.file.name,
        contentType: uploadForm.file.type || 'application/octet-stream',
        sizeBytes: uploadForm.file.size || 0,
      });
      toast.success('Document metadata saved to your vault.');
      setUploadOpen(false);
      setUploadForm({ title: '', category: 'Lab Report', notes: '', file: null });
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not upload document.'));
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadDoc = async (docItem) => {
    try {
      const res = await api.get(`/api/records/documents/${docItem.id}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = docItem.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not download file.'));
    }
  };

  const handleDeleteDoc = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/api/patient/records/documents/${deleteTarget.id}`);
      toast.success('Document removed.');
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not delete document.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Medical records</h1>
          <p className="text-sm text-[#475569] mt-1">
            Access issued prescriptions and upload lab reports or imaging summaries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
        >
          <Upload size={15} />
          <span>Upload document</span>
        </button>
      </div>

      <div className="inline-flex p-1 bg-[#eef2f6] rounded-lg">
        {[
          { id: 'prescriptions', label: `Prescriptions (${prescriptions.length})` },
          { id: 'documents', label: `Uploaded reports (${documents.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-white text-[#0f172a] shadow-sm' : 'text-[#475569] hover:text-[#0f172a]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonRows rows={3} />
      ) : tab === 'prescriptions' ? (
        prescriptions.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No prescriptions issued yet"
            description="Digital prescriptions appear here as soon as a doctor completes your consultation."
          />
        ) : (
          <div className="bg-white border border-[#e2e8f0] rounded-xl divide-y divide-[#eef2f6]">
            {prescriptions.map((rx) => (
              <div key={rx.id} className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <h3 className="text-sm font-semibold text-[#0f172a]">
                      Dr. {rx.appointment?.doctor?.user?.fullName || 'Physician'}
                    </h3>
                    <span className="text-xs text-[#475569]">
                      {rx.appointment?.doctor?.specialization}
                    </span>
                    <span className="text-xs font-mono text-[#64748b]">
                      Issued {formatDate(rx.issuedDate)}
                    </span>
                  </div>
                  <p className="text-xs text-[#0f172a] leading-relaxed">
                    {String(rx.medicines || '').replace(/ \| /g, '  ·  ')}
                  </p>
                  {rx.doctorNotes && (
                    <p className="text-xs text-[#475569] leading-relaxed">{rx.doctorNotes}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => downloadPrescriptionPdf(rx)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#e2e8f0] hover:border-[#2563eb] hover:text-[#2563eb] rounded-lg text-xs font-medium text-[#0f172a] whitespace-nowrap shrink-0"
                >
                  <Download size={14} />
                  <span>Download PDF</span>
                </button>
              </div>
            ))}
          </div>
        )
      ) : documents.length === 0 ? (
        <EmptyState
          icon={Upload}
          title="No uploaded documents"
          description="Keep lab reports, scan summaries, or vaccination certificates securely in your vault."
          actionLabel="Upload document"
          onAction={() => setUploadOpen(true)}
        />
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-xl divide-y divide-[#eef2f6]">
          {documents.map((d) => (
            <div key={d.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0f172a] truncate">{d.title}</p>
                <p className="text-xs text-[#475569] mt-0.5 font-mono tabular-nums">
                  {d.category} · {d.fileName} · {formatBytes(d.sizeBytes)} · {formatDate(d.uploadedAt)}
                </p>
                {d.notes && <p className="text-xs text-[#475569] mt-1">{d.notes}</p>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadDoc(d)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#e2e8f0] hover:border-[#2563eb] rounded-lg text-xs font-medium text-[#0f172a]"
                >
                  <Download size={13} />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(d)}
                  className="p-1.5 text-[#475569] hover:text-[#b42318]"
                  aria-label={`Delete ${d.title}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-[#0f172a]/40 backdrop-blur-[2px]">
          <form
            onSubmit={handleUpload}
            className="w-full max-w-md bg-white border border-[#e2e8f0] rounded-xl p-6 shadow-xl space-y-4 animate-view"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#0f172a]">Upload medical document</h3>
              <button type="button" onClick={() => setUploadOpen(false)} className="p-1 text-[#475569]">
                <X size={18} />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Document title</label>
              <input
                type="text"
                required
                value={uploadForm.title}
                onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                placeholder="e.g. Complete Blood Count Report"
                className="w-full px-3.5 py-2 border border-[#e2e8f0] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Category</label>
              <select
                value={uploadForm.category}
                onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })}
                className="w-full px-3.5 py-2 border border-[#e2e8f0] rounded-lg text-sm bg-white"
              >
                <option>Lab Report</option>
                <option>Imaging / Scan</option>
                <option>Discharge Summary</option>
                <option>Immunization</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">
                File (PDF, PNG, JPG, TXT · max 2 MB)
              </label>
              <input
                type="file"
                required
                accept=".pdf,.png,.jpg,.jpeg,.txt"
                onChange={(e) => setUploadForm({ ...uploadForm, file: e.target.files?.[0] || null })}
                className="w-full text-xs text-[#475569] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#e2e8f0] file:bg-[#f4f6fa] file:text-[#0f172a] file:font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Notes (optional)</label>
              <textarea
                rows={2}
                value={uploadForm.notes}
                onChange={(e) => setUploadForm({ ...uploadForm, notes: e.target.value })}
                className="w-full px-3.5 py-2 border border-[#e2e8f0] rounded-lg text-sm resize-none"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setUploadOpen(false)} className="px-4 py-2 text-sm border border-[#e2e8f0] rounded-lg">
                Cancel
              </button>
              <button type="submit" disabled={uploading} className="px-4 py-2 text-sm font-medium text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg disabled:opacity-60">
                {uploading ? 'Uploading...' : 'Upload'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this document?"
        description={deleteTarget ? `"${deleteTarget.title}" will be permanently removed from your vault.` : ''}
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={handleDeleteDoc}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
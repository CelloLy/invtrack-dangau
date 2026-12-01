import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  X,
  AlertTriangle,
  Send,
  Phone,
  MessageSquare,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check
} from 'lucide-react';

export const generateWaRejectMessage = (pr, reason) => {
  if (!pr) return '';
  const itemsText = pr.items && pr.items.length > 0
    ? pr.items.map((i, idx) => `${idx + 1}. ${i.item_name} (${parseFloat(i.quantity)} ${i.unit_name || 'Unit'})`).join('\n')
    : `- ${pr.notes || 'Pengajuan persediaan'}`;

  const prNum = pr.pr_number || pr.req_id || '-';
  const pemohon = pr.role || pr.requester_name || 'Petugas Gudang';
  const gudang = pr.warehouse_name || 'Gudang Dangau';
  const tanggal = pr.date || '-';

  return `*PEMBERITAHUAN PENOLAKAN PERMINTAAN PEMBELIAN*
_Dangau Kubu Raya - Sistem Inventori Dangau_
------------------------------------------------
Yth. *${pemohon}*
Lokasi Gudang: *${gudang}*

Dengan ini kami informasikan bahwa pengajuan pembelian barang berikut:
*No. Dokumen:* ${prNum}
*Tanggal:* ${tanggal}

*Rincian Barang yang Diajukan:*
${itemsText}

*Status:* *DITOLAK*
*Alasan Penolakan:*
"${reason || 'Stok masih mencukupi atau koordinasikan kembali dengan bagian Accounting.'}"

Catatan: Mohon berkoordinasi kembali dengan Admin Accounting jika membutuhkan informasi lebih lanjut.

Terima kasih.
_Admin Accounting - Dangau Kubu Raya_`;
};

const QUICK_REASONS = [
  'Stok masih tersedia di gudang lain',
  'Anggaran pengadaan belum disetujui',
  'Spesifikasi barang tidak sesuai',
  'Kuantitas melebihi batas kebutuhan',
  'Ditunda untuk pengadaan periode berikutnya'
];

const cleanPhoneNumber = (rawPhone) => {
  let clean = (rawPhone || '').replace(/[^0-9]/g, '');
  if (!clean) return '6281255098112';
  if (clean.startsWith('0')) {
    clean = '62' + clean.slice(1);
  } else if (clean.startsWith('8')) {
    clean = '62' + clean;
  } else if (!clean.startsWith('62')) {
    clean = '62' + clean;
  }
  return clean;
};

const RejectPRModal = ({ isOpen, onClose, prItem, onSuccess }) => {
  const [reason, setReason] = useState('');
  const [phone, setPhone] = useState('+62 812-5509-8112');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [sentResult, setSentResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen && prItem) {
      setReason(prItem.rejection_reason || '');
      setPhone(prItem.requester_phone || '+62 812-5509-8112');
      setErrorMsg(null);
      setSentResult(null);
      setCopied(false);
    }
  }, [prItem?.id, isOpen]);

  if (!isOpen || !prItem) return null;

  const prNum = prItem.pr_number || prItem.req_id || '-';
  const isAlreadyRejected = prItem.status === 'Ditolak';
  const finalReason = reason.trim() || 'Ditolak oleh Admin Accounting';
  const previewText = generateWaRejectMessage(prItem, reason);
  const destPhone = cleanPhoneNumber(phone);
  const waUrl = `https://wa.me/${destPhone}?text=${encodeURIComponent(previewText)}`;

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      setErrorMsg('Browser memblokir salin otomatis. Silakan salin manual dari pratinjau pesan.');
    }
  };

  const handleExecuteReject = async (sendWhatsApp = false) => {
    if (sendWhatsApp && destPhone.length < 10) {
      setErrorMsg('Nomor WhatsApp penerima tidak valid. Masukkan minimal 10 digit angka (contoh: 0812... atau 62812...).');
      return;
    }

    // Buka tab WhatsApp secara sinkron SEBELUM await agar tidak diblokir popup blocker HP/Safari/Chrome
    let waWindow = null;
    if (sendWhatsApp) {
      try {
        waWindow = window.open('about:blank', '_blank');
        if (waWindow && waWindow.document) {
          waWindow.document.write(
            '<div style="font-family:sans-serif;padding:24px;text-align:center;color:#0f172a;">Menyimpan penolakan &amp; mengalihkan ke WhatsApp...</div>'
          );
        }
      } catch (e) {
        waWindow = null;
      }
    }

    try {
      setSubmitting(true);
      setErrorMsg(null);

      const prId = prItem.id;

      // 1. Simpan penolakan ke Database PostgreSQL (atau update alasan jika sebelumnya sudah ditolak)
      if (!isAlreadyRejected || reason.trim() !== (prItem.rejection_reason || '').trim()) {
        await api.put(`/purchase-requests/${prId}/reject`, {
          rejection_reason: finalReason
        });
      }

      // 2. Arahkan tab WhatsApp yang sudah dibuka ke URL wa.me
      let openedDirect = false;
      if (sendWhatsApp && waWindow && !waWindow.closed) {
        try {
          waWindow.location.href = waUrl;
          waWindow.focus();
          openedDirect = true;
        } catch (e) {
          openedDirect = false;
        }
      }

      if (onSuccess) {
        onSuccess({
          prId,
          prNum,
          reason: finalReason,
          sentWa: sendWhatsApp,
          phone: destPhone
        });
      }

      if (sendWhatsApp) {
        // Tampilkan langkah konfirmasi dengan tombol tautan <a> langsung (anti popup blocker)
        setSentResult({
          prNum,
          destPhone,
          waUrl,
          openedDirect
        });
      } else {
        onClose();
      }
    } catch (err) {
      console.error('Gagal memproses penolakan PR:', err);
      if (waWindow && !waWindow.closed) {
        try { waWindow.close(); } catch (e) {}
      }
      const msg = err.response?.data?.message || err.message || 'Gagal menolak permohonan.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 9999 }}>
      <div
        className="modal-content modal-content-flex"
        style={{
          maxWidth: '680px',
          border: '2px solid #0f172a',
          borderRadius: '14px',
          padding: '0',
          backgroundColor: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
          overflow: 'hidden'
        }}
      >
        {/* Header Modal (Pinned Top) */}
        <div
          style={{
            padding: '14px 18px',
            background: sentResult
              ? 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)'
              : 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
            borderBottom: sentResult ? '1.5px solid #86efac' : '1.5px solid #fecaca',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div style={{
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              backgroundColor: sentResult ? '#dcfce7' : '#fee2e2',
              border: sentResult ? '1px solid #4ade80' : '1px solid #f87171',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: sentResult ? '#15803d' : '#dc2626',
              flexShrink: 0
            }}>
              {sentResult ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: sentResult ? '#14532d' : '#991b1b', margin: 0 }}>
                {sentResult
                  ? 'Penolakan Tersimpan & Siap Kirim WhatsApp'
                  : (isAlreadyRejected ? 'Kirim Pesan WhatsApp Penolakan PR' : 'Penolakan Pengajuan & Kirim WhatsApp')}
              </h3>
              <div style={{ fontSize: '12px', color: sentResult ? '#166534' : '#7f1d1d', marginTop: '2px' }}>
                Dokumen <strong>{prNum}</strong> &bull; {prItem.warehouse_name || 'Gudang Dangau'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '22px',
              cursor: 'pointer',
              color: sentResult ? '#14532d' : '#991b1b',
              flexShrink: 0,
              padding: '4px 6px'
            }}
            title="Tutup"
          >
            &times;
          </button>
        </div>

        {/* Body Modal (Scrollable Middle) */}
        <div style={{ padding: '16px 20px', flex: '1 1 auto', minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
          {sentResult ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{
                padding: '14px 16px',
                borderRadius: '10px',
                backgroundColor: '#f0fdf4',
                border: '1.5px solid #86efac',
                color: '#14532d',
                fontSize: '13px',
                lineHeight: 1.5
              }}>
                <strong>Status PR {sentResult.prNum} telah tercatat DITOLAK di database.</strong>
                <div style={{ marginTop: '4px', fontSize: '12.5px', color: '#166534' }}>
                  {sentResult.openedDirect
                    ? `Halaman WhatsApp ke +${sentResult.destPhone} sudah dibuka. Jika WhatsApp belum muncul di layar Anda, tekan tombol hijau di bawah ini:`
                    : `Browser membatasi pembukaan tab otomatis. Tekan tombol hijau di bawah ini untuk langsung membuka WhatsApp ke +${sentResult.destPhone}:`}
                </div>
              </div>

              <a
                href={sentResult.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  width: '100%',
                  padding: '13px 18px',
                  borderRadius: '10px',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 800,
                  textDecoration: 'none',
                  boxShadow: '0 4px 12px rgba(22, 163, 74, 0.3)',
                  boxSizing: 'border-box'
                }}
              >
                <Send size={16} />
                <span>Buka &amp; Kirim Pesan WhatsApp Sekarang</span>
                <ExternalLink size={15} />
              </a>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  style={{
                    flex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '9px 14px',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {copied ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                  <span>{copied ? 'Pesan Tersalin!' : 'Salin Teks Pesan WA'}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {errorMsg && (
                <div style={{
                  padding: '10px 14px',
                  marginBottom: '14px',
                  backgroundColor: '#fee2e2',
                  color: '#991b1b',
                  fontSize: '12.5px',
                  borderRadius: '6px',
                  border: '1px solid #fecaca'
                }}>
                  {errorMsg}
                </div>
              )}

              {/* Ringkasan Dokumen */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: '10px',
                padding: '12px 14px',
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                marginBottom: '14px'
              }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>No. Dokumen PR</div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>{prNum}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>Pemohon / Gudang</div>
                  <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155' }}>
                    {prItem.role || prItem.requester_name || 'Petugas Gudang'}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>{prItem.warehouse_name || 'Gudang Dangau'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>Item Barang</div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>
                    {prItem.items && prItem.items.length > 0 ? (
                      <span>{prItem.items.map(i => `${i.item_name} (${parseFloat(i.quantity)})`).join(', ')}</span>
                    ) : (
                      <span>{prItem.notes || '1 Item Barang'}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Form Input Alasan Penolakan */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                  Alasan Penolakan <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <textarea
                  rows="3"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Contoh: Stok masih mencukupi di Gudang White House, mohon lakukan mutasi internal terlebih dahulu."
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    fontSize: '13px',
                    border: '1.5px solid #cbd5e1',
                    borderRadius: '6px',
                    fontFamily: 'inherit',
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
                {/* Quick chips presets */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#64748b', alignSelf: 'center' }}>Pilihan Cepat:</span>
                  {QUICK_REASONS.map((r, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setReason(r)}
                      style={{
                        fontSize: '11px',
                        padding: '4px 8px',
                        backgroundColor: reason === r ? '#e2e8f0' : '#f1f5f9',
                        border: '1px solid #cbd5e1',
                        borderRadius: '4px',
                        color: '#334155',
                        cursor: 'pointer',
                        fontWeight: reason === r ? 700 : 500
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Form Input No WA Penerima */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                  Nomor WhatsApp Penerima (Petugas Stock / Gudang)
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    border: '1.5px solid #cbd5e1',
                    borderRadius: '6px',
                    backgroundColor: '#f8fafc',
                    flex: '1 1 200px'
                  }}>
                    <Phone size={14} color="#16a34a" style={{ flexShrink: 0 }} />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="081255098112 atau +62812..."
                      style={{
                        border: 'none',
                        background: 'transparent',
                        outline: 'none',
                        fontSize: '13px',
                        width: '100%',
                        fontWeight: 600,
                        color: '#0f172a'
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                    Tujuan: +{destPhone}
                  </span>
                </div>
              </div>

              {/* Live Preview Pesan WhatsApp */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <MessageSquare size={14} color="#16a34a" />
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                      Pratinjau Format Pesan WhatsApp
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: 'none',
                      border: '1px solid #cbd5e1',
                      borderRadius: '5px',
                      padding: '2px 8px',
                      fontSize: '11px',
                      fontWeight: 600,
                      color: '#334155',
                      cursor: 'pointer'
                    }}
                  >
                    {copied ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                    <span>{copied ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
                <div style={{
                  backgroundColor: '#eefbe8',
                  border: '1px solid #bbf7d0',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  fontSize: '11.5px',
                  color: '#14532d',
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.45,
                  fontFamily: 'monospace'
                }}>
                  {previewText}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Aksi Modal (Pinned Bottom - Selalu Terlihat & Bisa Ditekan) */}
        <div
          style={{
            padding: '12px 18px',
            background: '#f8fafc',
            borderTop: '1.5px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
            flexShrink: 0
          }}
        >
          {sentResult ? (
            <>
              <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>
                Tujuan: +{sentResult.destPhone}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="btn-dark"
                style={{
                  padding: '9px 20px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Selesai &amp; Tutup
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                style={{
                  padding: '9px 14px',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {!isAlreadyRejected && (
                  <button
                    type="button"
                    onClick={() => handleExecuteReject(false)}
                    disabled={submitting}
                    style={{
                      padding: '9px 12px',
                      border: '1px solid #fca5a5',
                      borderRadius: '6px',
                      backgroundColor: '#fee2e2',
                      color: '#b91c1c',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: submitting ? 'not-allowed' : 'pointer'
                    }}
                    title="Tolak di sistem database saja"
                  >
                    {submitting ? 'Memproses...' : 'Tolak Saja'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleExecuteReject(true)}
                  disabled={submitting}
                  style={{
                    padding: '9px 16px',
                    border: 'none',
                    borderRadius: '6px',
                    backgroundColor: submitting ? '#86efac' : '#16a34a',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 6px rgba(22, 163, 74, 0.25)'
                  }}
                  title="Tolak pengajuan dan kirim pesan WhatsApp langsung ke petugas"
                >
                  <Send size={14} />
                  <span>
                    {submitting
                      ? 'Menyimpan...'
                      : (isAlreadyRejected ? 'Kirim Pesan WA' : 'Tolak & Kirim WA')}
                  </span>
                  <ExternalLink size={13} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default RejectPRModal;

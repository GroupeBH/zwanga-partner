'use client';

import { useState } from 'react';
import { Check, Copy, Download, Expand, Share2 } from 'lucide-react';
import { QrCode } from '@/components/qr-code';
import { ScanView } from '@/components/scan-view';
import { Alert, Button, Card } from '@/components/ui';
import { errorCode, useReferralSummaryQuery } from '@/lib/api/api';
import { referralShareText } from '@/lib/field-card';
import { qrPngBlob } from '@/lib/qr';

/** Lien et code du programme de parrainage Zwanga : copier, partager, faire scanner ou enregistrer le QR. */
export function ReferralShare() {
  const { data, error, isLoading, refetch } = useReferralSummaryQuery();
  const [scanning, setScanning] = useState(false);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (isLoading) return <Card><p className="text-sm text-muted">Chargement de votre lien…</p></Card>;
  if (!data) {
    return (
      <Card>
        <h2 className="font-semibold">Votre lien de parrainage</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Alert>{errorCode(error) === 'NETWORK' ? 'Pas de connexion : lien indisponible.' : 'Lien de parrainage indisponible.'}</Alert>
          <Button variant="secondary" onClick={() => refetch()}>Réessayer</Button>
        </div>
      </Card>
    );
  }

  const { code, shareLink } = data;
  const message = referralShareText(code);

  async function copy(text: string, which: 'code' | 'link') {
    setProblem(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      window.setTimeout(() => setCopied((current) => (current === which ? null : current)), 2500);
    } catch {
      setProblem('Copie impossible : sélectionnez le texte et copiez-le à la main.');
    }
  }

  async function share() {
    setProblem(null);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Zwanga', text: message, url: shareLink });
      } catch (reason) {
        // Fermer la feuille de partage n'est pas une erreur.
        if ((reason as DOMException)?.name !== 'AbortError') setProblem('Partage impossible. Copiez le lien à la place.');
      }
      return;
    }
    // Ordinateur sans partage natif : WhatsApp Web, le canal le plus utilisé par les filleuls.
    window.open(`https://wa.me/?text=${encodeURIComponent(`${message} ${shareLink}`)}`, '_blank', 'noopener,noreferrer');
  }

  async function download() {
    setProblem(null);
    try {
      const url = URL.createObjectURL(await qrPngBlob(shareLink));
      const link = document.createElement('a');
      link.href = url;
      link.download = `zwanga-parrainage-${code}.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setProblem('Image du QR impossible à créer sur cet appareil.');
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">Votre lien de parrainage</h2>
      <p className="mt-1 text-sm text-muted">Chaque personne qui s’inscrit sur Zwanga avec ce lien, ce QR ou ce code devient votre filleul.</p>
      <div className="mt-4 grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
        <button type="button" onClick={() => setScanning(true)} className="mx-auto w-fit rounded-2xl bg-white p-1.5 ring-1 ring-line hover:ring-brand-200" aria-label="Agrandir le QR de parrainage pour le faire scanner">
          <QrCode value={shareLink} label="QR de votre lien de parrainage" className="size-40" />
        </button>
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <p className="text-xs font-medium text-muted">Code de parrainage</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="font-mono text-2xl font-semibold tracking-wider">{code}</p>
              <Button variant="ghost" onClick={() => void copy(code, 'code')} aria-label="Copier le code" className="px-2.5">
                {copied === 'code' ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
              </Button>
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-muted">Lien</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate rounded-lg bg-canvas px-3 py-2 font-mono text-xs" title={shareLink}>{shareLink}</p>
              <Button variant="secondary" onClick={() => void copy(shareLink, 'link')} className="shrink-0">
                {copied === 'link' ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied === 'link' ? 'Copié' : 'Copier'}
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-5 grid gap-2 sm:flex">
        <Button onClick={() => void share()}><Share2 size={18} aria-hidden />Partager mon lien</Button>
        <Button variant="secondary" onClick={() => setScanning(true)}><Expand size={18} aria-hidden />Faire scanner le QR</Button>
        <Button variant="secondary" onClick={() => void download()}><Download size={18} aria-hidden />Enregistrer le QR</Button>
      </div>
      <p className="sr-only" role="status">{copied === 'code' ? 'Code copié.' : copied === 'link' ? 'Lien copié.' : ''}</p>
      {problem && <div className="mt-3"><Alert>{problem}</Alert></div>}
      {scanning && (
        <ScanView title="Parrainage Zwanga" onClose={() => setScanning(false)}>
          <p className="max-w-xs text-center text-sm text-muted">Faites scanner ce code avec l’appareil photo du téléphone pour s’inscrire sur Zwanga.</p>
          <div className="rounded-3xl bg-white p-2 ring-1 ring-line">
            <QrCode value={shareLink} label="QR de votre lien de parrainage" className="size-[min(80vw,24rem)]" />
          </div>
          <p className="text-center"><span className="block text-xs text-muted">ou entrez le code</span><span className="font-mono text-3xl font-semibold tracking-wider">{code}</span></p>
        </ScanView>
      )}
    </Card>
  );
}

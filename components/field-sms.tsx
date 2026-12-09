'use client';

import clsx from 'clsx';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CircleCheck, Clock3, Send, UserRound } from 'lucide-react';
import { Sheet } from '@/components/sheet';
import { Alert, Button, controlClass } from '@/components/ui';
import { backendCode, errorCode, useFieldSmsStatusQuery, useSendFieldSmsMutation } from '@/lib/api/api';
import type { FieldReferral, FieldSmsExclusion, FieldSmsResult, FieldSmsStatus } from '@/lib/api/types';
import { PROBLEM_TEXT, exclusionText, gsmFriendly, previewSms, smsErrorText, unicodeChars } from '@/lib/field-sms';
import { referralName } from '@/lib/field-referrals';

const STARTER = 'Bonjour {prenom}, ';
const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

/** Identifiant de demande : rejouer après une coupure réseau ne renvoie pas le SMS. */
function newRequestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const sentAt = (value: string) => new Date(value).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' });

/**
 * SMS groupé à des filleuls choisis, envoyé par Zwanga sous son nom d'expéditeur. Le portail
 * n'envoie que des identifiants de filleuls : le serveur résout les numéros et ne les renvoie jamais.
 */
export function SmsComposer({ organizationId, recipients, onClose, onSent }: { organizationId: string; recipients: readonly FieldReferral[]; onClose: () => void; onSent: () => void }) {
  const { data: status, isLoading, isError, error, refetch } = useFieldSmsStatusQuery(organizationId, { refetchOnMountOrArgChange: true });
  const [send, { isLoading: sending }] = useSendFieldSmsMutation();
  const [message, setMessage] = useState(STARTER);
  const [result, setResult] = useState<FieldSmsResult | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const attempt = useRef<{ key: string; id: string } | null>(null);
  const count = recipients.length;
  // Curseur après « Bonjour {prenom}, » : l'agent écrit la suite directement.
  useEffect(() => {
    const input = field.current;
    if (input && document.activeElement === input) input.setSelectionRange(input.value.length, input.value.length);
  }, []);

  const preview = previewSms({
    prefix: status?.prefix ?? 'Votre agent Zwanga : ',
    message,
    suffix: status?.suffixExample ?? null,
    names: recipients.map((recipient) => recipient.firstName || null),
    maxSegments: status?.maxSegments ?? 2,
  });
  const special = unicodeChars(message);
  const fixable = special.length > 0 && unicodeChars(gsmFriendly(message)).length === 0;
  const blocked = !status ? null
    : !status.enabled ? 'L’envoi de SMS n’est pas encore activé par Zwanga. Vous pouvez préparer votre message, mais il ne partira pas.'
      : !status.organizationActive ? 'Votre espace terrain doit être actif pour envoyer des SMS.'
        : count > status.maxRecipients ? `Choisissez ${status.maxRecipients} filleuls au plus par envoi (${count} sélectionnés).`
          : status.remainingToday === 0 ? 'Vous avez atteint votre limite de SMS pour aujourd’hui. Réessayez demain.'
            : null;

  function insertName() {
    const input = field.current;
    const start = input?.selectionStart ?? message.length;
    const end = input?.selectionEnd ?? message.length;
    const next = `${message.slice(0, start)}{prenom}${message.slice(end)}`;
    setMessage(next);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + 8, start + 8);
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!status || blocked || preview.problem || sending) return;
    const text = message.trim();
    const referralIds = recipients.map((recipient) => recipient.userId);
    const key = JSON.stringify([referralIds, text]);
    // Même contenu = même demande : un second appui ou une reprise réseau n'envoie pas deux fois.
    if (attempt.current?.key !== key) attempt.current = { key, id: newRequestId() };
    setFailure(null);
    const response = await send({ organizationId, requestId: attempt.current.id, referralIds, message: text });
    if ('data' in response && response.data) setResult(response.data);
    else {
      const code = backendCode(response.error);
      if (code === 'SMS_FIELD_DAILY_LIMIT') refetch();
      setFailure(smsErrorText(code, status));
    }
  }

  if (result) {
    return (
      <Sheet open onClose={onSent} title={result.recipients ? 'SMS envoyé' : 'Aucun SMS envoyé'}>
        <SmsResult result={result} onDone={onSent} />
      </Sheet>
    );
  }

  return (
    <Sheet open onClose={onClose} busy={sending} title={`SMS à ${plural(count, 'filleul')}`} description="Zwanga envoie le SMS : les numéros de vos filleuls restent privés." footer={<>
      <Button type="button" variant="secondary" onClick={onClose} disabled={sending} className="flex-1">Annuler</Button>
      <Button type="submit" form="field-sms-form" disabled={!status || Boolean(blocked) || Boolean(preview.problem) || sending} className="flex-[2]">
        <Send size={16} aria-hidden />{sending ? 'Envoi…' : `Envoyer à ${plural(count, 'filleul')}`}
      </Button>
    </>}>
      <form id="field-sms-form" onSubmit={submit} className="flex flex-col gap-4">
        <ul className="flex flex-wrap gap-1.5" aria-label="Destinataires">
          {recipients.slice(0, 8).map((recipient) => (
            <li key={recipient.userId} className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-xs font-medium"><UserRound size={12} aria-hidden />{referralName(recipient)}</li>
          ))}
          {count > 8 && <li className="rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-muted">+ {plural(count - 8, 'autre')}</li>}
        </ul>

        {isLoading && <p className="text-sm text-muted">Vérification de l’envoi de SMS…</p>}
        {isError && (errorCode(error) === 'NOT_FOUND'
          ? <Alert tone="info">L’envoi de SMS arrive avec la prochaine mise à jour du serveur Zwanga.</Alert>
          : <Alert>Impossible de vérifier l’envoi de SMS. <button type="button" onClick={() => refetch()} className="font-semibold underline">Réessayer</button></Alert>)}
        {blocked && <Alert tone={status?.enabled ? 'warning' : 'info'}>{blocked}</Alert>}
        {status && !blocked && count > status.remainingToday && (
          <Alert tone="warning">Il vous reste {status.remainingToday} SMS pour aujourd’hui : l’envoi sera refusé si plus de {status.remainingToday} filleuls peuvent le recevoir.</Alert>
        )}
        {status?.enabled && !status.windowOpen && status.sendingWindow && (
          <Alert tone="info">Les SMS partent entre {status.sendingWindow.start} et {status.sendingWindow.end} (heure de Kinshasa). Le vôtre partira dès {status.sendingWindow.start}.</Alert>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="field-sms-message" className="text-sm font-medium">Votre message</label>
          <textarea id="field-sms-message" ref={field} value={message} onChange={(event) => setMessage(event.target.value)} maxLength={320} rows={5}
            enterKeyHint="enter" aria-describedby="field-sms-counter" className={clsx(controlClass, 'py-2.5')} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="secondary" onClick={insertName} className="min-h-10 px-3 text-xs">+ Prénom du filleul</Button>
            <p id="field-sms-counter" aria-live="polite" className={clsx('text-xs tabular-nums', preview.problem === 'tooLong' ? 'font-semibold text-danger' : 'text-muted')}>
              {preview.segments} SMS par filleul ·{' '}{preview.remaining >= 0 ? `${preview.remaining} caractère${preview.remaining > 1 ? 's' : ''} restant${preview.remaining > 1 ? 's' : ''}` : `${-preview.remaining} en trop`}
            </p>
          </div>
          {special.length > 0 && (
            <p className="rounded-xl bg-warning-bg px-3 py-2 text-xs text-warning-ink">
              « {special.slice(0, 4).join(' ')} » réduisent la place disponible (70 caractères par SMS au lieu de 160).
              {fixable && <> <button type="button" onClick={() => setMessage(gsmFriendly(message))} className="font-semibold underline">Remplacer par des lettres sans accent</button></>}
            </p>
          )}
          {preview.problem && preview.problem !== 'empty' && <p role="alert" className="text-sm font-medium text-danger">{PROBLEM_TEXT[preview.problem]}</p>}
        </div>

        <figure className="flex flex-col gap-1.5">
          <figcaption className="text-xs font-medium text-muted">Aperçu{recipients[0]?.firstName ? ` pour ${recipients[0].firstName}` : ''}</figcaption>
          <p className="max-w-[92%] whitespace-pre-wrap break-words rounded-2xl rounded-bl-md bg-canvas px-3.5 py-2.5 text-sm">{preview.sample}</p>
        </figure>

        {status && (
          <p className="text-xs text-muted">
            Ne le recevront pas : les filleuls qui ont refusé les SMS de Zwanga, ceux dont le numéro n’est pas vérifié
            {status.frequencyCapDays ? ` et ceux déjà contactés par SMS ces ${status.frequencyCapDays} derniers jours` : ''}.
            Aujourd’hui : {status.usedToday} / {status.dailyLimit} SMS.
          </p>
        )}

        {failure && <Alert>{failure}</Alert>}

        {status && status.recent.length > 0 && <RecentSends recent={status.recent} />}
      </form>
    </Sheet>
  );
}

function SmsResult({ result, onDone }: { result: FieldSmsResult; onDone: () => void }) {
  const excluded = (Object.entries(result.excluded) as [FieldSmsExclusion, number][]).filter(([, count]) => count > 0);
  return (
    <div className="flex flex-col gap-4">
      {result.recipients > 0 ? (
        <div className="flex items-start gap-3 rounded-2xl bg-lime-50 p-4 text-lime-900">
          {result.windowOpen ? <CircleCheck size={22} aria-hidden className="shrink-0" /> : <Clock3 size={22} aria-hidden className="shrink-0" />}
          <p className="text-sm">
            <strong className="block text-base">{plural(result.recipients, 'filleul')} {result.recipients > 1 ? 'vont' : 'va'} recevoir votre SMS.</strong>
            {result.windowOpen || !result.sendingWindow ? 'Zwanga l’envoie dans les prochaines minutes.' : `Il partira dès ${result.sendingWindow.start} (heure de Kinshasa).`}
          </p>
        </div>
      ) : (
        <Alert tone="warning">Aucun des filleuls choisis ne peut recevoir ce SMS pour le moment.</Alert>
      )}
      {excluded.length > 0 && (
        <div className="text-sm">
          <p className="font-medium">Ne le recevront pas :</p>
          <ul className="mt-1 list-disc pl-5 text-muted">
            {excluded.map(([reason, count]) => <li key={reason}>{exclusionText(reason, count)}</li>)}
          </ul>
        </div>
      )}
      <Button onClick={onDone} className="w-full">Terminer</Button>
    </div>
  );
}

const RECENT_STATUS: Partial<Record<FieldSmsStatus['recent'][number]['status'], string>> = { paused: 'en pause', cancelled: 'annulé', failed: 'échec' };

function RecentSends({ recent }: { recent: FieldSmsStatus['recent'] }) {
  return (
    <details className="group rounded-xl border border-line px-4 py-3 text-sm">
      <summary className="cursor-pointer font-medium marker:text-muted">Vos derniers SMS</summary>
      <ol className="mt-3 flex flex-col gap-3">
        {recent.map((item) => (
          <li key={item.id} className="flex flex-col gap-1 border-t border-line pt-3 first:border-t-0 first:pt-0">
            <p className="text-xs text-muted">{sentAt(item.createdAt)}{RECENT_STATUS[item.status] ? ` · ${RECENT_STATUS[item.status]}` : ''}</p>
            <p className="line-clamp-2 break-words">{item.message}</p>
            <p className="text-xs text-muted tabular-nums">
              {item.sent} envoyé{item.sent > 1 ? 's' : ''} sur {item.recipients}{item.queued ? ` · ${item.queued} en attente` : ''}{item.failed ? ` · ${item.failed} en échec` : ''}{item.skipped ? ` · ${item.skipped} non envoyé${item.skipped > 1 ? 's' : ''}` : ''}
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}

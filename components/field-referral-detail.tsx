'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CircleAlert, ExternalLink, Lock, MessageCircle, MessagesSquare, Send, Star } from 'lucide-react';
import { Chip, Fact, Plate, Retry } from '@/components/registry-ui';
import { Sheet } from '@/components/sheet';
import { Alert, Avatar, Button, Card, Spinner, buttonClass, controlClass } from '@/components/ui';
import { errorCode, useConversationMessagesQuery, useFieldReferralContactQuery, useFieldReferralQuery, useFieldReferralTripsQuery, useOpenConversationMutation, useSendMessageMutation, useSessionQuery } from '@/lib/api/api';
import type { Capabilities, FieldReferralDetail as Referral } from '@/lib/api/types';
import { REWARD_SOURCE, REWARD_STATUS, formatEarned, formatTokens, longDay, referralName, referralStatus, whatsappGreeting, whatsappLink } from '@/lib/field-referrals';

const CATEGORY = { private: 'Particulier', transport: 'Transport', intercity: 'Interurbain' } as const;
const TRIPS_PAGE = 10;
const time = (value: string) => new Date(value).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' });

/** Fiche d'un filleul : statut, contact (WhatsApp ou messagerie Zwanga), gains rapportés et trajets effectués. */
export function FieldReferralDetail({ organizationId, userId, capabilities }: { organizationId: string; userId: string; capabilities: Capabilities }) {
  const { data: referral, error, isLoading, refetch } = useFieldReferralQuery({ organizationId, userId }, { refetchOnFocus: true });
  const [contact, setContact] = useState<'chat' | 'whatsapp' | null>(null);
  const back = <Link href={`/o/${organizationId}/terrain`} className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-brand-700"><ArrowLeft size={16} aria-hidden />Mes filleuls</Link>;

  if (isLoading) return <Spinner label="Chargement de la fiche…" />;
  if (!referral) {
    return <main className="flex flex-col gap-4">{back}{errorCode(error) === 'NOT_FOUND' ? <Alert>Ce filleul est introuvable parmi les vôtres.</Alert> : <Retry message="Fiche indisponible." onRetry={() => refetch()} />}</main>;
  }

  const status = referralStatus(referral);
  const name = referralName(referral);
  const active = capabilities.organizationStatus === 'ACTIVE';

  return (
    <main className="flex flex-col gap-6">
      {back}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Avatar name={name} size="lg" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1"><Chip tone={status.tone}>{status.label}</Chip><span className="text-sm text-muted">{status.hint}</span></div>
          </div>
        </div>
        {active && (
          <div className="grid grid-cols-2 gap-2 sm:flex">
            {referral.driverStatus !== 'restricted' && (
              <>
                <Button variant="whatsapp" onClick={() => setContact('whatsapp')}><MessageCircle size={18} aria-hidden />WhatsApp</Button>
                <Button variant="secondary" onClick={() => setContact('chat')}><MessagesSquare size={18} aria-hidden />Message Zwanga</Button>
              </>
            )}
            <Link href={`/o/${organizationId}/assistance?filleul=${encodeURIComponent(referral.userId)}`} className={buttonClass('secondary', 'col-span-2')}><CircleAlert size={18} aria-hidden />Signaler</Link>
          </div>
        )}
      </header>

      <Card>
        <h2 className="font-semibold">Détails</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Fact label="Votre filleul depuis">{longDay(referral.referredAt)}</Fact>
          <Fact label="Compte créé le">{longDay(referral.memberSince)}</Fact>
          <Fact label="Note">{referral.averageRating === null ? 'Pas encore noté' : <span className="inline-flex items-center gap-1"><Star size={14} aria-hidden className="text-brand-700" />{referral.averageRating.toLocaleString('fr-FR')} / 5 ({referral.totalRatings} avis)</span>}</Fact>
          <Fact label="Activité déclarée">{referral.driverCategory ? CATEGORY[referral.driverCategory] : 'Non précisée'}</Fact>
        </dl>
        {referral.vehicles.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
            {referral.vehicles.map((vehicle) => (
              <li key={vehicle.licensePlate} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">{vehicle.brand} {vehicle.model} <span className="font-normal text-muted">· {vehicle.color}</span></span>
                <Plate value={vehicle.licensePlate} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Earnings referral={referral} />
      <Trips organizationId={organizationId} referral={referral} />
      {contact === 'chat' && <Chat onClose={() => setContact(null)} userId={referral.userId} name={name} />}
      {contact === 'whatsapp' && <WhatsApp onClose={() => setContact(null)} onFallback={() => setContact('chat')} organizationId={organizationId} referral={referral} name={name} />}
    </main>
  );
}

function Earnings({ referral }: { referral: Referral }) {
  const { earnings, rewards } = referral;
  const earned = formatEarned(earnings);
  return (
    <Card>
      <h2 className="font-semibold">Ce que ce filleul vous rapporte</h2>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{formatTokens(earnings.earnedTokens)}</p>
      {earned && <p className="text-sm text-muted">soit {earned}</p>}
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Fact label="Libérés">{formatTokens(earnings.releasedTokens)}</Fact>
        <Fact label="En attente">{formatTokens(earnings.pendingTokens)}</Fact>
        <Fact label="Annulés">{formatTokens(earnings.reversedTokens)}</Fact>
        <Fact label="Gains jusqu’au">{referral.rewardWindowEndsAt ? longDay(referral.rewardWindowEndsAt) : 'Dès son premier paiement'}</Fact>
      </dl>
      <p className="mt-4 rounded-xl bg-canvas px-4 py-3 text-sm text-muted">Vos gains viennent des abonnements payés par ce filleul et de ses réservations payées comme passager. Son premier trajet comme conducteur compte pour votre objectif, mais les trajets conduits ne génèrent pas de gain.</p>
      {rewards.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold">Derniers gains</h3>
          <ul className="mt-1 divide-y divide-line">
            {rewards.map((reward) => (
              <li key={reward.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div><p className="font-medium">{REWARD_SOURCE[reward.sourceType] ?? 'Parrainage'}</p><p className="text-xs text-muted">{longDay(reward.createdAt)}</p></div>
                <div className="text-right"><p className={clsx('font-semibold tabular-nums', reward.status === 'reversed' && 'text-muted line-through')}>{formatTokens(reward.rewardTokens)}</p>
                  <p className="text-xs text-muted">{REWARD_STATUS[reward.status]}{reward.status === 'pending' && ` jusqu’au ${longDay(reward.holdUntil)}`}</p></div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

function Trips({ organizationId, referral }: { organizationId: string; referral: Referral }) {
  const [page, setPage] = useState(1);
  const { currentData: data, error, isFetching, refetch } = useFieldReferralTripsQuery({ organizationId, userId: referral.userId, page, limit: TRIPS_PAGE }, { skip: referral.completedTrips === 0 });
  return (
    <Card>
      <h2 className="font-semibold">Trajets effectués <span className="font-normal text-muted tabular-nums">({referral.completedTrips})</span></h2>
      <p className="text-sm text-muted">Trajets terminés comme conducteur{referral.lastTripAt && ` · dernier le ${longDay(referral.lastTripAt)}`}</p>
      {referral.completedTrips === 0 && <p className="mt-4 text-sm text-muted">Aucun trajet effectué comme conducteur pour le moment.</p>}
      {!data && isFetching && <p className="mt-4 text-sm text-muted">Chargement…</p>}
      {error && !isFetching && <div className="mt-4"><Retry message="Trajets indisponibles." onRetry={() => refetch()} /></div>}
      {data && data.items.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {data.items.map((trip) => (
            <li key={trip.id} className="flex items-start justify-between gap-4 py-3 text-sm">
              <div className="min-w-0">
                {trip.isPrivate
                  ? <p className="flex items-center gap-1.5 font-medium"><Lock size={14} aria-hidden />Trajet privé</p>
                  : <p className="font-medium">{trip.departureLocation} <ArrowRight size={14} aria-label="vers" className="inline text-muted" /> {trip.arrivalLocation}</p>}
                <p className="text-xs text-muted">{time(trip.completedAt ?? trip.departureDate)}</p>
              </div>
              <p className="shrink-0 text-muted">{trip.passengers} passager{trip.passengers > 1 ? 's' : ''}</p>
            </li>
          ))}
        </ul>
      )}
      {data && data.total > TRIPS_PAGE && (
        <div className="mt-3 flex flex-wrap items-center gap-3" role="group" aria-label="Pagination des trajets">
          <Button variant="secondary" disabled={isFetching || page === 1} onClick={() => setPage(page - 1)}>Précédent</Button>
          <span className="text-sm text-muted">Page {page} / {Math.ceil(data.total / TRIPS_PAGE)}</span>
          <Button variant="secondary" disabled={isFetching || page * TRIPS_PAGE >= data.total} onClick={() => setPage(page + 1)}>Suivant</Button>
        </div>
      )}
    </Card>
  );
}

/**
 * Monté à l'ouverture seulement : le numéro n'est demandé qu'ici, puis oublié à la fermeture.
 * Un vrai lien (et non window.open après la requête) : pas de blocage de fenêtre surgissante,
 * et l'application installée ouvre WhatsApp directement depuis wa.me.
 */
function WhatsApp({ onClose, onFallback, organizationId, referral, name }: { onClose: () => void; onFallback: () => void; organizationId: string; referral: Referral; name: string }) {
  const { data: session } = useSessionQuery();
  const { data: contact, error, isFetching, refetch } = useFieldReferralContactQuery({ organizationId, userId: referral.userId }, { refetchOnMountOrArgChange: true });
  const [draft, setDraft] = useState<string | null>(null);
  const message = draft ?? whatsappGreeting(referral.firstName, session?.identity.firstName);
  const link = contact ? whatsappLink(contact.whatsappNumber, message) : null;
  const unavailable = errorCode(error) === 'NOT_FOUND' || (contact && !link);

  return (
    <Sheet open onClose={onClose} title={`WhatsApp avec ${name}`} description="Votre application WhatsApp s’ouvre avec ce message, que vous pouvez encore modifier.">
      <div className="flex flex-col gap-3">
        {unavailable ? (
          <>
            <Alert>Numéro WhatsApp indisponible pour ce filleul.</Alert>
            <Button variant="secondary" onClick={onFallback} className="w-full"><MessagesSquare size={16} aria-hidden />Écrire par la messagerie Zwanga</Button>
          </>
        ) : error && !isFetching ? (
          <Retry message="WhatsApp indisponible pour le moment." onRetry={() => refetch()} />
        ) : (
          <>
            <textarea aria-label="Message WhatsApp" value={message} onChange={(event) => setDraft(event.target.value)} maxLength={1000} rows={4} className={clsx(controlClass, 'py-2')} />
            <p className="rounded-xl bg-canvas px-4 py-3 text-xs text-muted">Son numéro apparaîtra dans WhatsApp. Utilisez-le seulement pour l’accompagner sur Zwanga, sans le partager.</p>
            {link
              ? <a href={link} target="_blank" rel="noopener noreferrer" className={buttonClass('whatsapp', 'w-full')}><ExternalLink size={16} aria-hidden />Ouvrir WhatsApp</a>
              : <Button variant="whatsapp" disabled className="w-full">Préparation…</Button>}
          </>
        )}
      </div>
    </Sheet>
  );
}

/** Monté à l'ouverture seulement : le backend retrouve la conversation directe existante, ou la crée une seule fois. */
function Chat({ onClose, userId, name }: { onClose: () => void; userId: string; name: string }) {
  const [openConversation, conversation] = useOpenConversationMutation();
  const [draft, setDraft] = useState('');
  const [send, { isLoading: sending, error: sendError }] = useSendMessageMutation();
  const conversationId = conversation.data?.id;
  const { data: messages, error } = useConversationMessagesQuery(conversationId ?? '', { skip: !conversationId, pollingInterval: 10_000, skipPollingIfUnfocused: true, refetchOnFocus: true });

  useEffect(() => { openConversation(userId); }, [openConversation, userId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const content = draft.trim();
    if (!conversationId || !content) return;
    const result = await send({ conversationId, content });
    if ('data' in result) setDraft('');
  }

  return (
    <Sheet open onClose={onClose} busy={sending} title={`Écrire à ${name}`} description="Le message arrive dans son application Zwanga. Son numéro reste privé.">
      {conversation.isError && <div className="pb-4"><Retry message="Messagerie indisponible." onRetry={() => openConversation(userId)} /></div>}
      {error && <div className="pb-4"><Alert>Messages indisponibles. Nouvelle tentative automatique.</Alert></div>}
      {conversationId && messages?.data.length === 0 && <p className="pb-4 text-sm text-muted">Aucun message pour le moment.</p>}
      {messages && messages.data.length > 0 && (
        <ol className="flex max-h-[45dvh] flex-col-reverse gap-2 overflow-y-auto pb-4" aria-label="Messages">
          {messages.data.map((message) => {
            const theirs = message.senderId === userId;
            return (
              <li key={message.id} className={clsx('max-w-[85%] rounded-2xl px-3.5 py-2 text-sm', theirs ? 'self-start bg-canvas' : 'self-end bg-brand-700 text-white')}>
                <p className="whitespace-pre-wrap break-words">{message.content}</p>
                <p className={clsx('mt-0.5 text-[11px]', theirs ? 'text-muted' : 'text-white/80')}>{theirs ? name : 'Vous'} · {time(message.createdAt)}</p>
              </li>
            );
          })}
        </ol>
      )}
      <form onSubmit={submit} className="flex flex-col gap-3">
        {sendError && <Alert>Message non envoyé. Vérifiez votre connexion puis réessayez.</Alert>}
        <textarea aria-label="Votre message" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} rows={3} required placeholder="Votre message" className={clsx(controlClass, 'py-2')} />
        <Button type="submit" disabled={sending || !conversationId || !draft.trim()} className="w-full"><Send size={16} aria-hidden />{sending ? 'Envoi…' : 'Envoyer'}</Button>
      </form>
    </Sheet>
  );
}

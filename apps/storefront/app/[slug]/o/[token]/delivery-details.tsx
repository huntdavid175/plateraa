'use client';

import { useRef, useState } from 'react';
import { Tick, field } from '../../../../components/ui';
import type { TrackedOrder } from '../../../../lib/api';
import { ghs } from '../../../../lib/money';
import { payOrder, sendDeliveryDetails } from '../../../actions';

/** "Other": the customer's area isn't one of the store's, so the store sets the rider's fee. */
const OTHER = 'other';

type Spot = 'area' | 'other' | 'address';

/**
 * A delivery taken at the counter (17 Dec, user decision): the customer says where it goes, on
 * their own phone, rather than over a call. They pick their area (whose fee the rider collects and
 * keeps), or name their own under Other, and confirm or fill in the address the store typed.
 * Then "Make payment" opens Moolre's page for the food, or "Confirm order" for cash on delivery.
 * Sent once: after that, a change is a call to the store.
 */
export function DeliveryDetails({
  token,
  order,
  onSaved,
}: {
  token: string;
  order: TrackedOrder;
  /** The order as saved, and why the payment page didn't open if it didn't. */
  onSaved: (order: TrackedOrder, problem: string | null) => void;
}) {
  const [area, setArea] = useState<string | null>(order.deliveryZoneId);
  const [otherArea, setOtherArea] = useState(order.deliveryArea ?? '');
  const [address, setAddress] = useState(order.deliveryAddress ?? '');
  const [nudge, setNudge] = useState<{ spot: Spot; words: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const spots = {
    area: useRef<HTMLUListElement>(null),
    other: useRef<HTMLInputElement>(null),
    address: useRef<HTMLTextAreaElement>(null),
  };

  const paysByLink = !order.payOnCollection;
  const zone = order.zones.find((row) => row.id === area) ?? null;
  const food = order.amountDue;

  /** What's missing, top to bottom, as the store's own order page says it. */
  const missing = (): { spot: Spot; words: string } | null => {
    if (!area) return { spot: 'area', words: 'Pick your area, or Other if it isn’t listed' };
    if (area === OTHER && !otherArea.trim()) return { spot: 'other', words: 'Name your area' };
    if (!address.trim()) {
      return {
        spot: 'address',
        words: 'Say where to bring it, with a landmark the rider can find',
      };
    }
    return null;
  };

  const say = (spot: Spot) =>
    nudge?.spot === spot && (
      <p className="text-sm text-red" role="alert">
        {nudge.words}
      </p>
    );
  const fieldFor = (spot: Spot) =>
    nudge?.spot === spot ? field.replace('border-border', 'border-red') : field;

  const choose = (id: string) => {
    setArea(id);
    setNudge(null);
  };

  const submit = async () => {
    if (busy) return;
    const gap = missing();
    if (gap) {
      setNudge(gap);
      const target = spots[gap.spot].current;
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        target.focus({ preventScroll: true });
      }
      return;
    }
    setBusy(true);
    setProblem(null);
    const saved = await sendDeliveryDetails(token, {
      ...(area === OTHER ? { area: otherArea.trim() } : { zoneId: area! }),
      address: address.trim(),
    });
    if (!saved.ok) {
      setProblem(saved.message);
      setBusy(false);
      return;
    }
    let payProblem: string | null = null;
    if (paysByLink) {
      const paying = await payOrder(token);
      if (paying.ok && paying.payUrl) {
        window.location.assign(paying.payUrl);
        return;
      }
      // The details are in all the same: the page shows Pay, and why it didn't open.
      payProblem = paying.ok ? paying.payProblem : paying.message;
    }
    onSaved(saved.order, payProblem);
  };

  const feeWords =
    area === OTHER
      ? 'The store will tell you the fee'
      : zone
        ? `${ghs(zone.fee)}, paid to the rider`
        : 'Depends on your area';

  return (
    <div className="mb-6">
      <section className="border-b border-border pb-5">
        <h2 className="text-xl font-bold text-ink">Where should we deliver?</h2>
        <p className="mt-1 text-sm text-muted">
          Pick your area. The delivery fee is paid to the rider when your food arrives.
        </p>
        <div className="mt-3 space-y-3">
          {say('area')}
          <ul
            ref={spots.area}
            role="radiogroup"
            aria-label="Your area"
            className="divide-y divide-border border-y border-border"
          >
            {order.zones.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={area === row.id}
                  onClick={() => choose(row.id)}
                  className="flex w-full items-center justify-between py-3 text-sm"
                >
                  <span className={area === row.id ? 'font-semibold text-ink' : 'text-muted'}>
                    {row.name}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-mono text-muted">{ghs(row.fee)}</span>
                    <Tick on={area === row.id} />
                  </span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                role="radio"
                aria-checked={area === OTHER}
                onClick={() => choose(OTHER)}
                className="flex w-full items-center justify-between py-3 text-sm"
              >
                <span className={area === OTHER ? 'font-semibold text-ink' : 'text-muted'}>
                  {order.zones.length ? 'Other' : 'Your area'}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-xs text-muted">The store sets the fee</span>
                  <Tick on={area === OTHER} />
                </span>
              </button>
            </li>
          </ul>
          {area === OTHER && (
            <>
              <input
                ref={spots.other}
                value={otherArea}
                onChange={(event) => {
                  setOtherArea(event.target.value);
                  setNudge(null);
                }}
                placeholder="Your area, e.g. Kasoa"
                maxLength={80}
                aria-label="Your area"
                className={fieldFor('other')}
              />
              {say('other')}
            </>
          )}
        </div>
      </section>

      <section className="border-b border-border py-5">
        <h2 className="text-xl font-bold text-ink">Address and directions</h2>
        <div className="mt-3 space-y-3">
          <textarea
            ref={spots.address}
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
              setNudge(null);
            }}
            placeholder="House no., street, and a landmark the rider can find"
            maxLength={300}
            rows={3}
            autoComplete="street-address"
            aria-label="Address and directions"
            className={`${fieldFor('address')} resize-none`}
          />
          {say('address')}
          {order.deliveryAddress && (
            <p className="text-xs text-muted">
              This is what the store wrote down. Check it, and change anything that’s wrong.
            </p>
          )}
        </div>
      </section>

      <section className="space-y-2 py-5 text-sm">
        <div className="flex justify-between">
          <span className="text-muted">{paysByLink ? 'Food, paid now' : 'Food'}</span>
          <span className="font-mono text-ink">{ghs(food)}</span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted">Delivery</span>
          <span className="text-right text-muted">{feeWords}</span>
        </div>
        {!paysByLink && (
          <p className="pt-1 text-xs text-muted">
            You pay the rider in cash when your food arrives.
          </p>
        )}
      </section>

      {problem && (
        <p className="mb-4 rounded-xl bg-red-bg px-4 py-3 text-sm text-red" role="alert">
          {problem}
        </p>
      )}

      <button
        type="button"
        onClick={() => void submit()}
        disabled={busy}
        className="w-full rounded-xl bg-brand px-6 py-3.5 text-base font-semibold text-on-brand disabled:opacity-50"
      >
        {busy ? (
          paysByLink ? (
            'Opening the payment page…'
          ) : (
            'Sending…'
          )
        ) : paysByLink ? (
          <>
            Make payment · <span className="font-mono">{ghs(food)}</span>
          </>
        ) : (
          'Confirm order'
        )}
      </button>
      <p className="mt-3 text-center text-xs text-muted">
        Once sent, your details go straight to the store. To change them after that, call the store.
      </p>
    </div>
  );
}

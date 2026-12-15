import { pinProblem } from '@brixx/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Plus, Tablet as TabletIcon, TriangleAlert } from 'lucide-react';
import { useId, useState } from 'react';
import { Alert } from '@/components/arc/alert/alert';
import { Avatar } from '@/components/arc/avatar/avatar';
import { Badge } from '@/components/arc/badge/badge';
import { Button } from '@/components/arc/button/button';
import { ConfirmMorph } from '@/components/arc/confirm-morph/confirm-morph';
import { Dialog, DialogContent } from '@/components/arc/dialog/dialog';
import { EmptyState } from '@/components/arc/empty-state/empty-state';
import { Input } from '@/components/arc/input/input';
import { RadioGroup } from '@/components/arc/radio-group/radio-group';
import { Switch } from '@/components/arc/switch/switch';
import { PlainField } from '@/components/app/money-field';
import { Panel, PanelRows } from '@/components/app/panel';
import { motionTokens } from '@/components/arc/motion-tokens';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { ago } from '../lib/money';
import { saveInPlace } from '../lib/save-in-place';
import { useSession } from '../lib/session';
import {
  addStaff,
  fetchTablets,
  fetchTeam,
  refreshTeam,
  removeTablet,
  resetPin,
  setRevenueVisibility,
  signOutTablet,
  updateStaff,
  type RevenueByRole,
  type Tablet,
  type TeamMember,
} from '../lib/team';
import { alertTone, tabletAlertWords } from '../lib/tablet-alerts';
import { ROLE_WORDS } from '../lib/words';
import { useMe } from '../shell/Shell';
import { Page } from '../ui/Page';

type StaffRole = 'MANAGER' | 'STAFF' | 'RIDER';

export function StaffPage() {
  const me = useMe();
  const { tenantId } = useSession();
  const isOwner = me.role === 'OWNER';
  const team = useQuery({ queryKey: ['team', tenantId], queryFn: fetchTeam });
  const tablets = useQuery({
    queryKey: ['tablets', tenantId],
    queryFn: fetchTablets,
    enabled: me.capabilities.includes('devices.manage'),
  });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);

  return (
    <Page
      title="Staff"
      subtitle="Who works your counter and dashboard, and the tablets they use."
      actions={
        <Button onClick={() => setAdding(true)}>
          <Plus size={16} strokeWidth={1.75} aria-hidden />
          Add staff
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        {team.isPending && (
          <Skeleton className="h-72 w-full rounded-(--radius-surface)" aria-busy="true" />
        )}
        {team.isError && (
          <Alert tone="danger" title="Couldn’t load your team">
            {team.error.message}
          </Alert>
        )}
        {team.data && (
          <>
            <TeamPanel
              staff={team.data.staff}
              byRole={team.data.revenueByRole}
              canEdit={(member) => canEdit(me.role, member)}
              onEdit={setEditing}
            />
            {isOwner && <SalesTotalsPanel byRole={team.data.revenueByRole} />}
          </>
        )}
        {tablets.data && <TabletsPanel tablets={tablets.data} />}
      </div>

      <Dialog
        open={adding || editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAdding(false);
            setEditing(null);
          }
        }}
      >
        {adding && <AddStaff isOwner={isOwner} onClose={() => setAdding(false)} />}
        {editing && (
          <EditStaff member={editing} isOwner={isOwner} onClose={() => setEditing(null)} />
        )}
      </Dialog>
    </Page>
  );
}

/** Managers look after staff and riders; only the owner changes managers, and nobody the owner. */
function canEdit(myRole: string, member: TeamMember): boolean {
  if (member.role === 'OWNER') return member.you;
  return myRole === 'OWNER' || member.role === 'STAFF' || member.role === 'RIDER';
}

/** Whether this person sees sales totals: the owner always, others by role unless set for them. */
function seesTotals(member: TeamMember, byRole: RevenueByRole): boolean {
  if (member.role === 'OWNER') return true;
  return member.seesRevenue ?? byRole[member.role];
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** The team as one ledger: a row each, switched-off people last. */
function TeamPanel({
  staff,
  byRole,
  canEdit: editable,
  onEdit,
}: {
  staff: TeamMember[];
  byRole: RevenueByRole;
  canEdit: (member: TeamMember) => boolean;
  onEdit: (member: TeamMember) => void;
}) {
  const on = staff.filter((member) => member.active);
  const off = staff.filter((member) => !member.active);
  return (
    <Panel
      title="Team"
      description={
        plural(on.length, 'person', 'people') + (off.length ? ` · ${off.length} switched off` : '')
      }
    >
      <div
        aria-hidden
        className={cn(
          TEAM_COLUMNS,
          'hidden border-t bg-muted/40 py-2 text-xs text-muted-foreground md:grid',
        )}
      >
        <span>Name</span>
        <span>Role</span>
        <span>Sales totals</span>
        <span />
      </div>
      <PanelRows>
        {[...on, ...off].map((member) => (
          <PersonRow
            key={member.id}
            member={member}
            sees={seesTotals(member, byRole)}
            ownSetting={member.role !== 'OWNER' && member.seesRevenue !== null}
            onEdit={editable(member) ? () => onEdit(member) : undefined}
          />
        ))}
      </PanelRows>
    </Panel>
  );
}

/** Name, role, sales totals and Edit; on a phone the role and totals fold under the name. */
const TEAM_COLUMNS =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 md:grid-cols-[minmax(0,1fr)_8rem_10rem_4rem]';

function PersonRow({
  member,
  sees,
  ownSetting,
  onEdit,
}: {
  member: TeamMember;
  sees: boolean;
  ownSetting: boolean;
  onEdit?: () => void;
}) {
  const totals = sees ? 'Sees them' : 'Hidden';
  return (
    <li className={cn(TEAM_COLUMNS, 'py-3')}>
      <div className={cn('flex min-w-0 items-center gap-3', !member.active && 'opacity-60')}>
        <Avatar name={member.displayName} size="sm" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate text-sm font-medium">
              {member.displayName}
              {member.you && <span className="font-normal text-muted-foreground"> (you)</span>}
            </span>
            {!member.active && <Badge size="sm">Switched off</Badge>}
            {member.active && member.pinLocked && (
              <Badge tone="warning" size="sm">
                PIN locked
              </Badge>
            )}
            {member.active && !member.hasPin && (
              <Badge tone="warning" size="sm">
                No PIN yet
              </Badge>
            )}
          </span>
          <span className="truncate text-xs text-muted-foreground md:hidden">
            {ROLE_WORDS[member.role]} · {sees ? 'sees sales totals' : 'no sales totals'}
          </span>
        </div>
      </div>
      <span className={cn('hidden text-sm md:block', !member.active && 'opacity-60')}>
        <span className="sr-only">Role: </span>
        {ROLE_WORDS[member.role]}
      </span>
      <span
        className={cn(
          'hidden text-sm md:flex md:flex-col',
          sees ? 'text-foreground' : 'text-muted-foreground',
          !member.active && 'opacity-60',
        )}
      >
        <span>
          <span className="sr-only">Sales totals: </span>
          {totals}
        </span>
        {ownSetting && <span className="text-xs text-muted-foreground">Set for them</span>}
      </span>
      <div className="justify-self-end">
        {onEdit && (
          <Button variant="ghost" size="sm" onClick={onEdit}>
            Edit
          </Button>
        )}
      </div>
    </li>
  );
}

/** Who sees sales totals, by role: three switches side by side. The owner always does. */
function SalesTotalsPanel({ byRole }: { byRole: RevenueByRole }) {
  const { tenantId } = useSession();
  const saving = useMutation({
    mutationFn: setRevenueVisibility,
    meta: { ok: 'Saved who sees sales totals' },
    // Switches move at once and stay put; they go back if saving fails.
    ...saveInPlace(
      ['team', tenantId],
      (team: Awaited<ReturnType<typeof fetchTeam>>, next: RevenueByRole) => ({
        ...team,
        revenueByRole: next,
      }),
    ),
    onSettled: refreshTeam,
  });
  const set = (role: keyof RevenueByRole, on: boolean) => saving.mutate({ ...byRole, [role]: on });

  return (
    <Panel
      title="Who sees sales totals"
      description="Sales, profit and margins, on the dashboard and the tablet. The owner always sees them, and Edit sets one person differently."
    >
      <ul className="grid border-t sm:grid-cols-3 sm:divide-x max-sm:divide-y">
        {(['MANAGER', 'STAFF', 'RIDER'] as const).map((role) => (
          <RoleSwitch
            key={role}
            label={ROLE_GROUPS[role]}
            on={byRole[role]}
            onChange={(on) => set(role, on)}
          />
        ))}
      </ul>
      {saving.error && (
        <div className="border-t p-5">
          <Alert tone="danger" title="Couldn’t save">
            {saving.error.message}
          </Alert>
        </div>
      )}
    </Panel>
  );
}

const ROLE_GROUPS = { MANAGER: 'Managers', STAFF: 'Staff', RIDER: 'Riders' } as const;

function RoleSwitch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <li className="flex items-center justify-between gap-4 px-5 py-3.5">
      <span id={id} className="flex flex-col">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-muted-foreground">{on ? 'See them' : 'Don’t see them'}</span>
      </span>
      <Switch aria-labelledby={id} checked={on} onCheckedChange={onChange} />
    </li>
  );
}

/** Tablets in use first, each a row; signed-out ones below, where they can be removed. */
function TabletsPanel({ tablets }: { tablets: Tablet[] }) {
  const inUse = tablets.filter((tablet) => !tablet.signedOut);
  const signedOut = tablets.filter((tablet) => tablet.signedOut);
  return (
    <Panel
      title="Tablets"
      description="To add one, install Brixx on the tablet, sign in with your email and pick this business."
    >
      {tablets.length === 0 ? (
        <div className="border-t p-5">
          <EmptyState
            icon={<TabletIcon size={24} strokeWidth={1.75} />}
            title="No tablet set up yet"
            description="Once a tablet signs in to this business, it shows here with whether it’s online."
          />
        </div>
      ) : (
        <>
          {inUse.length > 0 && (
            <>
              <TabletRows tablets={inUse} />
              <p className="border-t px-5 py-3 text-xs text-muted-foreground">
                Signing out stops a tablet syncing at once. Anything it hasn’t uploaded stays on it,
                and it has to be set up again.
              </p>
            </>
          )}
          {signedOut.length > 0 && (
            <>
              <div className="border-t bg-muted/40 px-5 py-2.5">
                <h3 className="text-sm font-medium">Signed out</h3>
                <p className="text-xs text-muted-foreground">
                  Remove one you no longer use. Its orders and drawer closes keep its name.
                </p>
              </div>
              <TabletRows tablets={signedOut} />
            </>
          )}
        </>
      )}
    </Panel>
  );
}

/** Rows that fold away when a tablet leaves the list (signed out, or removed). */
function TabletRows({ tablets }: { tablets: Tablet[] }) {
  const reduced = useReducedMotion();
  return (
    <ul className="flex flex-col border-t">
      <AnimatePresence initial={false}>
        {tablets.map((tablet, index) => (
          <motion.li
            key={tablet.id}
            className={cn('overflow-hidden', index > 0 && 'border-t')}
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={
              reduced ? { duration: motionTokens.duration.fast } : motionTokens.spring.smooth
            }
          >
            <TabletRow tablet={tablet} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

/** Seen in the last five minutes counts as online (the tablet checks in every minute or so). */
const ONLINE_MS = 5 * 60_000;

function TabletRow({ tablet }: { tablet: Tablet }) {
  const signingOut = useMutation({
    meta: { ok: `${tablet.name} signed out` },
    mutationFn: signOutTablet,
    onSuccess: refreshTeam,
  });
  const removing = useMutation({
    meta: { ok: `${tablet.name} removed` },
    mutationFn: removeTablet,
    onSuccess: refreshTeam,
  });
  const online =
    !tablet.signedOut &&
    tablet.lastSeenAt !== null &&
    Date.now() - new Date(tablet.lastSeenAt).getTime() < ONLINE_MS;
  const urgent = tablet.alerts.some((alert) => alertTone(alert) === 'red');
  const dot = tablet.signedOut
    ? 'bg-muted-foreground'
    : urgent
      ? 'bg-danger'
      : online && tablet.alerts.length === 0
        ? 'bg-success'
        : 'bg-warning';
  const presence = tablet.signedOut
    ? 'Signed out'
    : online
      ? 'Online now'
      : tablet.lastSeenAt
        ? `Last online ${ago(tablet.lastSeenAt)}`
        : 'Not online yet';
  const synced = tablet.signedOut
    ? tablet.lastSeenAt && `last online ${ago(tablet.lastSeenAt)}`
    : tablet.lastSyncedAt
      ? `fully synced ${ago(tablet.lastSyncedAt)}`
      : 'no full sync yet';

  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', dot)} aria-hidden />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span
              className={cn('text-sm font-medium', tablet.signedOut && 'text-muted-foreground')}
            >
              {tablet.name}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              Orders {tablet.code}1, {tablet.code}2…
            </span>
          </span>
          <span className="text-xs text-muted-foreground">
            {presence}
            {synced && ` · ${synced}`}
          </span>
          {tablet.alerts.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1.5">
              {tablet.alerts.map((alert) => (
                <li key={alert.kind} className="flex gap-2 text-sm">
                  <TriangleAlert
                    size={16}
                    strokeWidth={1.75}
                    className={cn(
                      'mt-0.5 shrink-0',
                      alertTone(alert) === 'red' ? 'text-danger' : 'text-warning',
                    )}
                    aria-hidden
                  />
                  <span className="text-text-secondary">
                    <span className="font-medium text-foreground">
                      {alertTone(alert) === 'red'
                        ? 'Needs someone now.'
                        : 'Probably the connection.'}
                    </span>{' '}
                    {tabletAlertWords(tablet.name, alert)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="shrink-0 pl-5 sm:pl-0">
        {tablet.signedOut ? (
          <ConfirmMorph
            label="Remove"
            prompt={`Remove ${tablet.name}?`}
            confirmLabel="Remove"
            pendingLabel="Removing"
            doneLabel="Removed"
            onConfirm={() => removing.mutateAsync(tablet.id)}
          />
        ) : (
          <ConfirmMorph
            label="Sign out"
            prompt={`Sign out ${tablet.name}?`}
            confirmLabel="Sign out"
            pendingLabel="Signing out"
            doneLabel="Signed out"
            onConfirm={() => signingOut.mutateAsync(tablet.id)}
          />
        )}
      </div>
    </div>
  );
}

const digits = (value: string) => value.replace(/\D/g, '').slice(0, 6);

/** A new PIN, typed twice. It's never shown, so there's no "show" button either. */
function PinFields({
  pin,
  again,
  onPin,
  onAgain,
  label,
  description,
}: {
  pin: string;
  again: string;
  onPin: (value: string) => void;
  onAgain: (value: string) => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3">
        <PlainField
          label={label}
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          value={pin}
          onChange={(value) => onPin(digits(value))}
        />
        <PlainField
          label="Same PIN again"
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          value={again}
          onChange={(value) => onAgain(digits(value))}
        />
      </div>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

/** What's wrong with a new PIN, in words, or null. */
function pinWords(pin: string, again: string): string | null {
  if (pin.length < 6) return 'The PIN is 6 digits.';
  const problem = pinProblem(pin);
  if (problem) return `${problem}.`;
  if (pin !== again) return 'The two PINs don’t match.';
  return null;
}

function RolePicker({
  value,
  onChange,
  isOwner,
}: {
  value: StaffRole;
  onChange: (role: StaffRole) => void;
  isOwner: boolean;
}) {
  return (
    <RadioGroup
      label="Role"
      value={value}
      onValueChange={(role) => onChange(role as StaffRole)}
      options={[
        {
          value: 'STAFF',
          label: 'Staff',
          description: 'Take orders, take cash and look after the drawer.',
        },
        { value: 'RIDER', label: 'Rider', description: 'Only see and update deliveries.' },
        ...(isOwner
          ? [
              {
                value: 'MANAGER',
                label: 'Manager',
                description:
                  'Also give refunds, pay out and set up the menu. They sign in to this dashboard with their own email.',
              },
            ]
          : []),
      ]}
    />
  );
}

function AddStaff({ isOwner, onClose }: { isOwner: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('STAFF');
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const problem = !name.trim() ? 'Type their name.' : pinWords(pin, again);
  const saving = useMutation({
    mutationFn: () => addStaff({ displayName: name.trim(), role, pin }),
    meta: { ok: 'Staff member added' },
    onSuccess: () => {
      refreshTeam();
      onClose();
    },
  });

  return (
    <DialogContent title="Add staff">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!problem) saving.mutate();
        }}
      >
        <Input
          label="Name"
          autoFocus
          maxLength={60}
          value={name}
          placeholder="As it shows on the tablet"
          onChange={(event) => setName(event.target.value)}
        />
        <RolePicker value={role} onChange={setRole} isOwner={isOwner} />
        <PinFields
          pin={pin}
          again={again}
          onPin={setPin}
          onAgain={setAgain}
          label="Their PIN"
          description="They unlock the tablet with it. Tell them in person; it isn’t shown anywhere."
        />
        {pin.length === 6 && problem && <p className="text-sm text-warning">{problem}</p>}
        {saving.error && (
          <Alert tone="danger" title="Couldn’t add them">
            {saving.error.message}
          </Alert>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!!problem} loading={saving.isPending}>
            Add {name.trim() || 'staff'}
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}

const REVENUE_CHOICES = [
  { value: 'role', label: 'As their role is set' },
  { value: 'yes', label: 'Always' },
  { value: 'no', label: 'Never' },
] as const;
type RevenueChoice = (typeof REVENUE_CHOICES)[number]['value'];

function EditStaff({
  member,
  isOwner,
  onClose,
}: {
  member: TeamMember;
  isOwner: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState(member.displayName);
  const [role, setRole] = useState<StaffRole>(member.role === 'OWNER' ? 'MANAGER' : member.role);
  const [active, setActive] = useState(member.active);
  const [revenue, setRevenue] = useState<RevenueChoice>(
    member.seesRevenue === null ? 'role' : member.seesRevenue ? 'yes' : 'no',
  );
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const isTheOwner = member.role === 'OWNER';
  const pinTyped = pin.length > 0 || again.length > 0;
  const problem = !name.trim() ? 'Type their name.' : pinTyped ? pinWords(pin, again) : null;

  const saving = useMutation({
    meta: { ok: 'Staff member saved' },
    mutationFn: async () => {
      await updateStaff(member.id, {
        displayName: name.trim(),
        ...(isTheOwner ? {} : { role, active }),
        ...(isOwner && !isTheOwner
          ? { seesRevenue: revenue === 'role' ? null : revenue === 'yes' }
          : {}),
      });
      if (pinTyped) await resetPin(member.id, pin);
    },
    onSuccess: () => {
      refreshTeam();
      onClose();
    },
  });

  return (
    <DialogContent title={`Edit ${member.displayName}`}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!problem) saving.mutate();
        }}
      >
        <Input
          label="Name"
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {!isTheOwner && <RolePicker value={role} onChange={setRole} isOwner={isOwner} />}
        {!isTheOwner && !member.you && (
          <div className="flex items-center justify-between gap-4 rounded-(--radius-panel) border px-4 py-3">
            <div>
              <p className="text-sm font-medium" id="switched-on">
                Switched on
              </p>
              <p className="text-xs text-muted-foreground">
                Switched off, they can’t unlock a tablet or sign in.
              </p>
            </div>
            <Switch aria-labelledby="switched-on" checked={active} onCheckedChange={setActive} />
          </div>
        )}
        {isOwner && !isTheOwner && (
          <RadioGroup
            label="Sees sales totals"
            value={revenue}
            onValueChange={(value) => setRevenue(value as RevenueChoice)}
            options={[...REVENUE_CHOICES]}
          />
        )}
        <PinFields
          pin={pin}
          again={again}
          onPin={setPin}
          onAgain={setAgain}
          label={member.hasPin ? 'New PIN' : 'PIN'}
          description={
            member.pinLocked
              ? 'Their PIN is locked after too many wrong tries. A new PIN unlocks it.'
              : 'Leave both blank to keep their PIN.'
          }
        />
        {pinTyped && pin.length === 6 && problem && (
          <p className="text-sm text-warning">{problem}</p>
        )}
        {saving.error && (
          <Alert tone="danger" title="Couldn’t save">
            {saving.error.message}
          </Alert>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!!problem} loading={saving.isPending}>
            Save
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}

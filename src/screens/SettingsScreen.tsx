import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';

import { Button, Segmented, Toggle } from '../components/controls';
import { DateTimeField } from '../components/DateTimeField';
import { Icon } from '../components/Icon';
import { Banner, Divider, Row, Section, TabScreen } from '../components/layout';
import { Tap } from '../components/Tap';
import { Txt } from '../components/Txt';
import { APP_VERSION, IS_PREVIEW } from '../config';
import { LANGUAGE_NAMES, useT } from '../i18n';
import { clearCompleted } from '../lib/actions';
import { NOTIFICATION_LIMIT, presentNow } from '../lib/notifications';
import { requestExactAlarms, requestLocationAlways, requestNotifications, usePermissions } from '../lib/permissions';
import { CHANNEL, ID_PREFIX } from '../lib/plan';
import { requestSync, useSyncStatus } from '../lib/sync';
import { showToast } from '../lib/toast';
import { openDownload, useUpdate } from '../lib/updates';
import { openSheet } from '../sheets/store';
import { useStore } from '../store/store';
import { useTheme } from '../theme/ThemeProvider';
import { ACCENT_ORDER, ACCENTS, space } from '../theme/tokens';
import type { LanguagePreference, ThemePreference } from '../types';

const minutesToDate = (minutes: number) => {
  const d = new Date();
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
};
const dateToMinutes = (d: Date) => d.getHours() * 60 + d.getMinutes();

export function SettingsScreen() {
  const { color, scheme } = useTheme();
  const t = useT();
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const doneCount = useStore((s) => s.tasks.filter((task) => task.done).length);
  const permissions = usePermissions();
  const alerts = useSyncStatus((s) => s.alerts);
  const watched = useSyncStatus((s) => s.places);

  const allow = (ask: () => Promise<boolean>) => () => {
    void ask().then(() => requestSync(0));
  };

  const grantLabel = { granted: t.settings.granted, denied: t.settings.denied, undetermined: t.settings.notAsked, unavailable: t.settings.denied };
  const locationLabel =
    permissions.locationBackground === 'granted'
      ? t.settings.locationAlways
      : permissions.locationForeground === 'granted'
        ? `${t.settings.locationWhileUsing}. ${t.settings.locationNote}`
        : `${grantLabel[permissions.locationForeground]}. ${t.settings.locationNote}`;

  const sendTest = async () => {
    const allowed = permissions.notifications === 'granted' || (await requestNotifications());
    if (!allowed) return showToast(t.toast.testBlocked);
    try {
      await presentNow({
        id: `${ID_PREFIX}test`,
        title: t.notify.testTitle,
        body: t.notify.testBody,
        data: { kind: 'place', placeId: 'test' },
        channel: CHANNEL.reminders,
      });
      showToast(t.toast.testSent);
    } catch {
      showToast(t.toast.testBlocked);
    }
  };

  const erase = () =>
    openSheet({
      kind: 'confirm',
      title: t.settings.eraseTitle,
      body: t.settings.eraseBody,
      action: t.settings.eraseAll,
      danger: true,
      onConfirm: () => {
        useStore.getState().eraseAll();
        showToast(t.toast.erased);
      },
    });

  const update = useUpdate((s) => s.available);

  const askButton = (onPress: () => void) => <Button small kind="tinted" label={t.common.allow} onPress={onPress} />;

  return (
    <TabScreen title={t.settings.title}>
      {IS_PREVIEW ? <Banner tone="accent" icon="info" title={t.places.previewTitle} body={t.settings.previewNote} /> : null}
      {update ? (
        <Banner tone="accent" icon="download" title={t.settings.updateTitle(update)} body={t.settings.updateBody} action={{ label: t.settings.updateAction, onPress: openDownload }} />
      ) : null}

      <Section title={t.settings.appearance}>
        <Block label={t.settings.theme}>
          <Segmented<ThemePreference>
            value={settings.theme}
            onChange={(theme) => updateSettings({ theme })}
            options={[
              { value: 'system', label: t.settings.themeSystem },
              { value: 'light', label: t.settings.themeLight },
              { value: 'dark', label: t.settings.themeDark },
            ]}
          />
        </Block>
        <Divider />
        <Block label={t.settings.colour}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessibilityRole="radiogroup">
            {ACCENT_ORDER.map((accent) => {
              const selected = settings.accent === accent;
              const tone = ACCENTS[accent][scheme];
              return (
                <Tap
                  key={accent}
                  onPress={() => updateSettings({ accent })}
                  haptic
                  hitSlop={4}
                  accessibilityRole="radio"
                  accessibilityLabel={t.settings.accents[accent]}
                  accessibilityState={{ selected, checked: selected }}
                  style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 2.5, borderColor: selected ? tone : 'transparent', alignItems: 'center', justifyContent: 'center' }}
                >
                  <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: tone, alignItems: 'center', justifyContent: 'center' }}>
                    {selected ? <Icon name="check" size={18} color={color.onAccent} strokeWidth={3} /> : null}
                  </View>
                </Tap>
              );
            })}
          </View>
        </Block>
        <Divider />
        <Block label={t.settings.language}>
          <Segmented<LanguagePreference>
            value={settings.language}
            onChange={(language) => updateSettings({ language })}
            options={[
              { value: 'system', label: t.settings.languageSystem },
              { value: 'en', label: LANGUAGE_NAMES.en },
              { value: 'tr', label: LANGUAGE_NAMES.tr },
            ]}
          />
        </Block>
      </Section>

      <Section title={t.settings.activeHours} note={t.settings.activeNote}>
        <Row
          title={t.settings.activeFrom}
          right={
            <DateTimeField
              mode="time"
              label={`${t.settings.activeHours}, ${t.settings.activeFrom}`}
              value={minutesToDate(settings.activeStart)}
              onChange={(d) => updateSettings({ activeStart: dateToMinutes(d) })}
            />
          }
        />
        <Row
          title={t.settings.activeUntil}
          divider={false}
          right={
            <DateTimeField
              mode="time"
              label={`${t.settings.activeHours}, ${t.settings.activeUntil}`}
              value={minutesToDate(settings.activeEnd)}
              onChange={(d) => updateSettings({ activeEnd: dateToMinutes(d) })}
            />
          }
        />
      </Section>

      <Section title={t.settings.reminders}>
        <Block label={t.settings.snooze}>
          <Segmented<string>
            value={String(settings.snoozeMinutes)}
            onChange={(value) => updateSettings({ snoozeMinutes: Number(value) })}
            options={[
              { value: '15', label: t.settings.minutes(15) },
              { value: '60', label: t.settings.hours(1) },
              { value: '180', label: t.settings.hours(3) },
            ]}
          />
        </Block>
        {Platform.OS === 'web' ? null : (
          <>
            <Divider />
            <Row
              title={t.settings.haptics}
              divider={false}
              right={<Toggle value={settings.haptics} label={t.settings.haptics} onChange={(haptics) => updateSettings({ haptics })} />}
            />
          </>
        )}
      </Section>

      {IS_PREVIEW ? null : (
        <Section title={t.settings.permissions}>
          <Row
            icon="bell"
            title={t.settings.notifications}
            subtitle={grantLabel[permissions.notifications]}
            right={permissions.notifications === 'granted' ? null : askButton(allow(requestNotifications))}
          />
          <Row
            icon="pin"
            title={t.settings.location}
            subtitle={locationLabel}
            right={permissions.locationBackground === 'granted' ? null : askButton(allow(requestLocationAlways))}
          />
          {Platform.OS === 'android' ? (
            <Row
              icon="clock"
              title={t.settings.exactAlarms}
              subtitle={permissions.exactAlarms === 'granted' ? t.settings.granted : `${t.settings.denied}. ${t.settings.exactNote}`}
              right={permissions.exactAlarms === 'granted' ? null : askButton(allow(requestExactAlarms))}
            />
          ) : null}
          <Row icon="bellRing" title={t.settings.test} chevron divider={false} onPress={() => void sendTest()} />
        </Section>
      )}

      <Section title={t.settings.status}>
        <Row
          icon="bell"
          title={alerts?.allowed ? t.settings.alertsInUse(alerts.scheduled, NOTIFICATION_LIMIT) : t.settings.alertsWanted(alerts?.wanted ?? 0)}
          divider={!IS_PREVIEW}
        />
        {IS_PREVIEW ? null : <Row icon="pin" title={t.settings.placesWatched(watched?.monitored ?? 0)} divider={!!watched?.nearby} />}
        {IS_PREVIEW || !watched?.nearby ? null : <Row icon="locate" title={t.settings.spotsWatched(watched.nearby.spots.length)} divider={false} />}
      </Section>

      <Section title={t.settings.data} note={t.settings.dataNote}>
        {doneCount > 0 ? <Row icon="check" title={t.settings.clearCompleted} value={String(doneCount)} onPress={clearCompleted} /> : null}
        <Row icon="trash" danger title={t.settings.eraseAll} divider={false} onPress={erase} />
      </Section>

      <Txt variant="caption" color="textSoft" style={{ textAlign: 'center' }}>
        {t.settings.version(APP_VERSION)}
      </Txt>
    </TabScreen>
  );
}

/** A labelled control inside a card, for choices too wide to sit beside their label. */
function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ padding: space.lg, gap: space.md }}>
      <Txt variant="body">{label}</Txt>
      {children}
    </View>
  );
}

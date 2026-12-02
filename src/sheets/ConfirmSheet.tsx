import { Button } from '../components/controls';
import { Txt } from '../components/Txt';
import { useT } from '../i18n';
import { Sheet, SheetActions } from './Sheet';
import { closeSheet, type SheetEntry, type SheetSpec } from './store';

type Spec = Extract<SheetSpec, { kind: 'confirm' }>;

/** Asks before something that cannot be undone. The safe answer is the tap outside, the swipe down, or Cancel. */
export function ConfirmSheet({ entry, spec }: { entry: SheetEntry; spec: Spec }) {
  const t = useT();
  const close = () => closeSheet(entry.key);
  return (
    <Sheet
      entry={entry}
      title={spec.title}
      footer={
        <SheetActions>
          <Button kind="quiet" label={t.common.cancel} onPress={close} style={{ flex: 1 }} />
          <Button
            kind={spec.danger ? 'danger' : 'primary'}
            label={spec.action}
            onPress={() => {
              close();
              spec.onConfirm();
            }}
            style={{ flex: 1.4 }}
          />
        </SheetActions>
      }
    >
      <Txt variant="body" color="textSoft" style={{ paddingHorizontal: 4, paddingBottom: 4 }}>
        {spec.body}
      </Txt>
    </Sheet>
  );
}

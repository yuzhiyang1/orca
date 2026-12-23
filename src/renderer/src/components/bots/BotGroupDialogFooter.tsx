import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { useTranslate } from '@/i18n/use-translate'
import type { BotGroup } from '../../../../shared/bots/bot-group'
import { useBotGroupDelete } from './use-bot-group-delete'

export function BotGroupDialogFooter({
  group,
  missing,
  saving,
  unchanged,
  save,
  onClose
}: {
  group?: BotGroup
  missing: string | null
  saving: boolean
  unchanged: boolean
  save: () => Promise<void>
  onClose: () => void
}) {
  const t = useTranslate()
  const deleteGroup = useBotGroupDelete()
  const actions = (
    <>
      <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>
        {t('bots.groups.cancel', 'Cancel')}
      </Button>
      <Button
        size="sm"
        onClick={() => void save()}
        disabled={saving || missing !== null || unchanged}
      >
        {saving
          ? t('bots.groups.saving', 'Saving…')
          : group
            ? t('bots.groups.save', 'Save')
            : t('bots.groups.create', 'Create')}
      </Button>
    </>
  )
  return (
    <DialogFooter
      className={group ? 'items-center' : 'shrink-0 flex-row flex-wrap items-center justify-end'}
    >
      {group ? (
        <Button
          variant="ghost-destructive"
          size="sm"
          className="mr-auto"
          disabled={saving}
          onClick={() =>
            void deleteGroup(group).then((deleted) => {
              if (deleted) {
                onClose()
              }
            })
          }
        >
          {t('bots.groups.deleteGroup', 'Delete group')}
        </Button>
      ) : null}
      {missing ? <span className="mr-auto text-xs text-muted-foreground">{missing}</span> : null}
      {group ? (
        actions
      ) : (
        <div className="ml-auto flex max-w-full items-center gap-2">{actions}</div>
      )}
    </DialogFooter>
  )
}

import { useToast } from '../ui/useToast.js'
import { saveBackup } from './backupFile.js'
import { canReplace } from './savedPlace.js'
import { useStore } from './useStore.js'

/** Gives back `save(where)`, which saves the data file and says how it went. See `saveInPlace` for `where`. */
export function useSaveBackup() {
  const { data, today, demo } = useStore()
  const toast = useToast()

  const save = async (where = 'same') => {
    try {
      const result = await saveBackup(data, today, { where, demo })
      // Downloads and the share sheet show by themselves what happened.
      if (!canReplace() || result === 'cancelled') return
      toast({ text: result === 'replaced' ? 'Saved. Your older file was replaced.' : 'Saved.' })
    } catch (error) {
      console.warn('Just-Tracker could not save the file', error)
      toast({
        text: 'The file could not be saved there.',
        action: { label: 'Pick another place', onClick: () => save(where === 'same' ? 'new' : where) },
      })
    }
  }
  return save
}

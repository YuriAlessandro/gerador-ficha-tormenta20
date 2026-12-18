import React, { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { CharacterNarrative } from '@/interfaces/CharacterSheet';
import {
  getNarrativeText,
  NARRATIVE_FIELDS,
  normalizeNarrative,
} from '@/functions/characterNarrative';

interface NarrativeDialogProps {
  narrative?: CharacterNarrative;
  fullScreen: boolean;
  onClose: () => void;
  onSave?: (narrative: CharacterNarrative | undefined) => Promise<boolean>;
}

const NarrativeDialog: React.FC<NarrativeDialogProps> = ({
  narrative,
  fullScreen,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState(narrative ?? {});
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const handleSave = async () => {
    if (!onSave || saving) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      if (await onSave(normalizeNarrative(draft))) {
        onClose();
      } else {
        setSaveFailed(true);
      }
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      fullWidth
      fullScreen={fullScreen}
      maxWidth='sm'
      aria-labelledby='character-narrative-title'
      onClose={saving ? undefined : onClose}
    >
      <DialogTitle id='character-narrative-title'>
        Perfil do personagem
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {onSave && (
            <Typography variant='body2' color='text.secondary'>
              Campos opcionais. O perfil acompanha a ficha quando ela é
              compartilhada ou exportada em PDF.
            </Typography>
          )}
          {NARRATIVE_FIELDS.map(({ key, label, minRows }) => {
            if (onSave) {
              return (
                <TextField
                  key={key}
                  label={label}
                  multiline
                  minRows={minRows}
                  maxRows={12}
                  disabled={saving}
                  value={getNarrativeText(draft, key)}
                  onChange={(event) =>
                    setDraft({ ...draft, [key]: event.target.value })
                  }
                />
              );
            }

            const value = getNarrativeText(narrative, key);
            return value.trim() ? (
              <Stack key={key} spacing={0.5}>
                <Typography component='h3' variant='subtitle2'>
                  {label}
                </Typography>
                <Typography
                  variant='body2'
                  sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                >
                  {value}
                </Typography>
              </Stack>
            ) : null;
          })}
          {saveFailed && (
            <Alert severity='error'>
              Não foi possível salvar o perfil. Tente novamente.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          {onSave ? 'Cancelar' : 'Fechar'}
        </Button>
        {onSave && (
          <Button variant='contained' onClick={handleSave} disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default NarrativeDialog;

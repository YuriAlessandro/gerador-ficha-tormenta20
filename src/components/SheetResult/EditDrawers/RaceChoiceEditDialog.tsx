import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CharacterSheet from '@/interfaces/CharacterSheet';
import { SelectionOptions } from '@/interfaces/PowerSelections';
import { useContentSupplements } from '@/hooks/useContentSupplements';
import {
  applyRaceChoiceEdit,
  getRaceChoiceOptions,
  getRaceChoiceSelections,
  isRaceChoiceComplete,
  RaceChoiceAbility,
} from '@/functions/powers/raceChoiceEdits';
import VersatilSelectionField from '@/components/CharacterCreationWizard/steps/VersatilSelectionField';
import DeformidadeSelectionField from '@/components/CharacterCreationWizard/steps/DeformidadeSelectionField';

interface RaceChoiceEditDialogProps {
  /** Habilidade sendo editada; `null` fecha o diálogo. */
  ability: RaceChoiceAbility | null;
  sheet: CharacterSheet;
  onClose: () => void;
  /** Recebe a ficha com a nova escolha, ANTES do recálculo. */
  onSave: (sheetWithNewChoice: CharacterSheet) => void;
}

/**
 * Refaz, na ficha pronta, as escolhas de Versátil (Humano) ou Deformidade
 * (Lefou): as mesmas perícias/poder pedidos na criação, com os mesmos campos
 * do assistente.
 */
const RaceChoiceEditDialog: React.FC<RaceChoiceEditDialogProps> = ({
  ability,
  sheet,
  onClose,
  onSave,
}) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const supplements = useContentSupplements();
  const [selections, setSelections] = useState<SelectionOptions>({});

  useEffect(() => {
    if (ability) setSelections(getRaceChoiceSelections(sheet, ability));
    // Só ao abrir: a ficha não muda enquanto o diálogo está aberto.
  }, [ability]);

  const options = useMemo(
    () =>
      ability
        ? getRaceChoiceOptions(sheet, ability, supplements)
        : { skills: [], powers: [] },
    [ability, sheet, supplements]
  );

  const handleSave = () => {
    if (!ability) return;
    onSave(applyRaceChoiceEdit(sheet, ability, selections));
    onClose();
  };

  const Field =
    ability === 'Deformidade'
      ? DeformidadeSelectionField
      : VersatilSelectionField;

  return (
    <Dialog
      open={!!ability}
      onClose={onClose}
      fullWidth
      maxWidth='sm'
      fullScreen={fullScreen}
    >
      <DialogTitle>Alterar escolhas — {ability}</DialogTitle>
      <DialogContent dividers>
        {ability && (
          // `key`: o campo guarda o tipo da 2ª escolha em estado próprio,
          // inicializado a partir das seleções na montagem.
          <Field
            key={ability}
            availableSkills={options.skills}
            availablePowers={options.powers}
            selections={selections}
            onChange={setSelections}
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button
          variant='contained'
          onClick={handleSave}
          disabled={!isRaceChoiceComplete(selections)}
        >
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default RaceChoiceEditDialog;

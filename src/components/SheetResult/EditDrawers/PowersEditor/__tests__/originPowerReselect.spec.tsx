import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { cloneDeep } from 'lodash';
import { vi } from 'vitest';
import { createMockCharacterSheet } from '@/__mocks__/characterSheet';
import { dataRegistry } from '@/data/registry';
import atlasOriginPowers from '@/data/systems/tormenta20/atlas-de-arton/powers/originPowers';
import { applyManualLevelUp } from '@/functions/general';
import { findClassDescription } from '@/functions/multiclass';
import { recalculateSheet } from '@/functions/recalculateSheet';
import CharacterSheet from '@/interfaces/CharacterSheet';
import { ClassPower } from '@/interfaces/Class';
import { GeneralPower } from '@/interfaces/Poderes';
import { SelectionOptions } from '@/interfaces/PowerSelections';
import { Spell } from '@/interfaces/Spells';
import { SupplementId } from '@/types/supplement.types';
import PowerSelectionDialog from '../../PowerSelectionDialog';
import { usePowersEditor } from '../usePowersEditor';

vi.mock('@/hooks/useContentSupplements', () => ({
  useContentSupplements: () => ['tormenta20-core', 'tormenta20-atlas-de-arton'],
}));

const { COSMOPOLITA } = atlasOriginPowers;
const ARCANISTA = findClassDescription('Arcanista')!;
const power = (name: string) =>
  ARCANISTA.powers.find((p) => p.name === name) as unknown as GeneralPower;
const CONHECIMENTO = power('Conhecimento Mágico');
const spells = (...names: string[]): Spell[] =>
  dataRegistry
    .getArcaneSpellsByCircleAndSupplements(1, [SupplementId.TORMENTA20_CORE])
    .filter((s) => names.includes(s.nome));
const spellNames = (sheet: CharacterSheet) =>
  sheet.spells.map((s) => s.nome).sort();
const toClass = (granted: GeneralPower): SelectionOptions => ({
  chosenOption: ['Poder de classe'],
  powers: [granted],
});

/** Mago com o Cosmopolita em Envolto em Mistério. */
function makeSheet(ownCopy: boolean): CharacterSheet {
  const sheet = createMockCharacterSheet();
  const base = cloneDeep(ARCANISTA);
  sheet.classe = base.setup ? base.setup(base) : base;
  sheet.classe.subname = 'Mago';
  sheet.nivel = 1;
  sheet.classLevels = [{ level: 1, className: 'Arcanista' }];
  sheet.origin = {
    name: 'Cosmopolita (Valkaria)',
    powers: [cloneDeep(COSMOPOLITA)],
  };
  sheet.spells = [];
  sheet.classPowers = [];
  sheet.generalPowers = [];
  sheet.sheetActionHistory = [];
  sheet.optionChoices = {};
  return recalculateSheet(
    applyManualLevelUp(sheet, {
      level: 2,
      powerChoice: 'class',
      ...(ownCopy
        ? {
            selectedClassPower: CONHECIMENTO as unknown as ClassPower,
            powerEffectSelections: {
              'Conhecimento Mágico': { spells: spells('Sono', 'Névoa') },
            },
          }
        : {}),
      originPowerSwaps: {
        Cosmopolita: toClass(power('Envolto em Mistério')),
      },
    })
  );
}

function openEditor(initial: CharacterSheet) {
  const ref: { editor?: ReturnType<typeof usePowersEditor> } = {};
  const saved: CharacterSheet[] = [];
  const Harness: React.FC<{ sheet: CharacterSheet }> = ({ sheet }) => {
    ref.editor = usePowersEditor({
      open: true,
      sheet,
      onSave: (updates) => saved.push(updates as CharacterSheet),
      onClose: () => undefined,
    });
    const { selectionDialog } = ref.editor;
    // Igual ao `PowersEditorContent`.
    return selectionDialog.open && selectionDialog.requirements ? (
      <PowerSelectionDialog
        open
        onClose={ref.editor.handleSelectionCancel}
        onConfirm={ref.editor.handleSelectionConfirm}
        requirements={selectionDialog.requirements}
        initialSelections={selectionDialog.initialSelections}
        ownerPower={selectionDialog.powerToAdd ?? undefined}
        sheet={sheet}
      />
    ) : null;
  };
  render(<Harness sheet={initial} />);
  const editor = () => ref.editor!;
  return {
    editor,
    edit: () =>
      act(() => editor().handleOriginPowerEdit(initial.origin!.powers[0])),
    confirm: (picked: SelectionOptions) =>
      act(() => editor().handleSelectionConfirm(picked)),
    cancel: () => act(() => editor().handleSelectionCancel()),
    save: () => {
      act(() => editor().handleSave());
      return saved[saved.length - 1];
    },
  };
}

describe('refazer a escolha do Cosmopolita no editor de poderes', () => {
  it('pede as magias do Conhecimento Mágico e grava as escolhidas', () => {
    const { editor, edit, confirm, save } = openEditor(makeSheet(false));
    edit();
    confirm(toClass(CONHECIMENTO));
    expect(editor().selectionDialog.open).toBe(true);
    expect(editor().selectionDialog.powerToAdd?.name).toBe(
      'Conhecimento Mágico'
    );
    confirm({ spells: spells('Amedrontar', 'Escuridão') });
    expect(editor().selectionDialog.open).toBe(false);

    const sheet = save();
    expect(spellNames(sheet)).toEqual(['Amedrontar', 'Escuridão']);
    expect(sheet.classPowers?.map((p) => p.name)).toEqual([
      'Conhecimento Mágico',
    ]);
  });

  it('pela tela: a segunda pergunta abre depois de confirmar a primeira', () => {
    const { edit, save } = openEditor(makeSheet(false));
    const confirmar = () =>
      fireEvent.click(screen.getByRole('button', { name: /Confirmar/ }));
    edit();
    fireEvent.click(screen.getByLabelText(/^Conhecimento Mágico/));
    confirmar();
    expect(
      screen.getByText('Seleções para Conhecimento Mágico')
    ).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Névoa'));
    fireEvent.click(screen.getByLabelText('Sono'));
    confirmar();
    expect(screen.queryByText(/^Seleções para/)).toBeNull();
    expect(spellNames(save())).toEqual(['Névoa', 'Sono']);
  });

  it('cancelar no meio mantém a escolha antiga', () => {
    const { edit, confirm, cancel, save } = openEditor(makeSheet(false));
    edit();
    confirm(toClass(CONHECIMENTO));
    cancel();
    const sheet = save();
    expect(sheet.classPowers?.map((p) => p.name)).toEqual([
      'Envolto em Mistério',
    ]);
    expect(spellNames(sheet)).toEqual([]);
  });

  it('não mexe na cópia do mesmo poder que o jogador já tinha', () => {
    const first = openEditor(makeSheet(true));
    first.edit();
    first.confirm(toClass(CONHECIMENTO));
    first.confirm({ spells: spells('Amedrontar', 'Escuridão') });
    const both = first.save();
    expect(spellNames(both)).toEqual([
      'Amedrontar',
      'Escuridão',
      'Névoa',
      'Sono',
    ]);

    const second = openEditor(both);
    second.edit();
    second.confirm(toClass(power('Envolto em Mistério')));
    const out = second.save();
    expect(spellNames(out)).toEqual(['Névoa', 'Sono']);
    expect(out.classPowers?.map((p) => p.name).sort()).toEqual([
      'Conhecimento Mágico',
      'Envolto em Mistério',
    ]);
  });
});

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { createMockCharacterSheet } from '../../../../__mocks__/characterSheet';
import { findClassDescription } from '../../../../functions/multiclass';
import atlasOriginPowers from '../../../../data/systems/tormenta20/atlas-de-arton/powers/originPowers';
import cavaleiroPowers from '../../../../data/systems/tormenta20/herois-de-arton/classPowers/cavaleiro';
import { GeneralPower } from '../../../../interfaces/Poderes';
import { ManualPowerSelections } from '../../../../interfaces/PowerSelections';
import OriginPowerSwapStep from '../OriginPowerSwapStep';

const nextPick = vi.hoisted(() => ({ value: {} as unknown }));
vi.mock('@/hooks/useContentSupplements', () => ({
  useContentSupplements: () => ['tormenta20-core'],
}));
vi.mock('@/components/SheetResult/EditDrawers/PowerSelectionDialog', () => ({
  default: (props: {
    requirements: { powerName: string };
    onConfirm: (picked: unknown) => void;
    onClose: () => void;
  }) => (
    <div>
      Diálogo de {props.requirements.powerName}
      <button
        type='button'
        onClick={() => {
          // A ordem do diálogo de verdade.
          props.onClose();
          props.onConfirm(nextPick.value);
        }}
      >
        Confirmar
      </button>
    </div>
  ),
}));

const { COSMOPOLITA } = atlasOriginPowers;
const arcanistaPower = (name: string) =>
  findClassDescription('Arcanista')!.powers.find(
    (p) => p.name === name
  ) as unknown as GeneralPower;

const renderStep = (selections: ManualPowerSelections) => {
  const onChange = vi.fn();
  render(
    <OriginPowerSwapStep
      sheet={createMockCharacterSheet()}
      powers={[COSMOPOLITA]}
      selections={selections}
      onChange={onChange}
    />
  );
  return onChange;
};

const swap = (name: string, extra: ManualPowerSelections = {}) => ({
  Cosmopolita: {
    chosenOption: ['Poder de classe'],
    powers: [arcanistaPower(name)],
  },
  ...extra,
});

describe('Benefício da Origem na subida de nível', () => {
  it('avisa e abre as escolhas do poder recebido', () => {
    renderStep(swap('Conhecimento Mágico'));
    expect(screen.getByText(/pede escolhas/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Escolher' }));
    expect(screen.getByText(/Diálogo de Conhecimento Mágico/)).toBeTruthy();
  });

  it('poder sem escolha própria não mostra aviso', () => {
    renderStep(swap('Envolto em Mistério'));
    expect(screen.queryByText(/pede escolhas/)).toBeNull();
  });

  it('desfazer tira a troca e as respostas do poder recebido', () => {
    const onChange = renderStep(
      swap('Conhecimento Mágico', { 'Conhecimento Mágico': { spells: [] } })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(onChange).toHaveBeenCalledWith({});
  });

  it('poder recebido que dá outro poder: mostra as duas escolhas', () => {
    const paladino = findClassDescription('Paladino')!.powers.find(
      (p) => p.name === 'Aumento de Atributo'
    ) as unknown as GeneralPower;
    const sagrado = cavaleiroPowers.find(
      (p) => p.name === 'Cavaleiro Sagrado'
    ) as unknown as GeneralPower;
    const selections: ManualPowerSelections = {
      Cosmopolita: { chosenOption: ['Poder de classe'], powers: [sagrado] },
    };
    const onChange = renderStep(selections);

    fireEvent.click(screen.getByRole('button', { name: 'Escolher' }));
    nextPick.value = { powers: [paladino] };
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onChange).toHaveBeenCalledWith({
      ...selections,
      'Cavaleiro Sagrado': { powers: [paladino] },
    });
    // O diálogo da escolha seguinte já abre.
    expect(screen.getByText(/Diálogo de Aumento de Atributo/)).toBeTruthy();
  });

  it('com a última escolha faltando, o aviso dela continua pendente', () => {
    const sagrado = cavaleiroPowers.find(
      (p) => p.name === 'Cavaleiro Sagrado'
    ) as unknown as GeneralPower;
    const aumento = arcanistaPower('Aumento de Atributo');
    renderStep({
      Cosmopolita: { chosenOption: ['Poder de classe'], powers: [sagrado] },
      'Cavaleiro Sagrado': { powers: [aumento] },
    });
    expect(
      screen.getByText('Escolhas de Cavaleiro Sagrado feitas.')
    ).toBeTruthy();
    expect(screen.getByText(/Aumento de Atributo pede escolhas/)).toBeTruthy();
  });
});

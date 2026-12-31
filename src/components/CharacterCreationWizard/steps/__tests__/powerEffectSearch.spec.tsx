import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { dataRegistry } from '@/data/registry';
import { SupplementId } from '@/types/supplement.types';
import PowerEffectSelectionStep from '@/components/CharacterCreationWizard/steps/PowerEffectSelectionStep';
import { Atributo } from '@/data/systems/tormenta20/atributos';
import { ManualPowerSelections } from '@/interfaces/PowerSelections';

/**
 * A busca dos cards de "Efeitos de Poderes" era guardada só pelo índice do
 * requisito. Como todo card tem um requisito de índice 0, buscar uma magia na
 * Tatuagem Mística (Qareen) filtrava também as opções do Cosmopolita, que
 * ficava só com o título "Selecione uma opção" e nenhum campo.
 */
const SUPPLEMENTS = [
  SupplementId.TORMENTA20_CORE,
  SupplementId.TORMENTA20_ATLAS_ARTON,
  SupplementId.TORMENTA20_AMEACAS_ARTON,
];

const SEARCH_PLACEHOLDER = 'Buscar por nome ou descrição...';

function findByName<T extends { name: string }>(items: T[], name: string): T {
  const found = items.find((item) => item.name === name);
  if (!found) throw new Error(`fixture indisponível: ${name}`);
  return found;
}

/** Atributos altos: a lista de poderes gerais passa de 15 e ganha a busca. */
const ATTRIBUTES: Partial<Record<Atributo, number>> = {
  [Atributo.FORCA]: 3,
  [Atributo.DESTREZA]: 3,
  [Atributo.CONSTITUICAO]: 3,
};

const races = dataRegistry.getRacesBySupplements(SUPPLEMENTS);
const bardo = findByName(
  dataRegistry.getClassesBySupplements(SUPPLEMENTS),
  'Bardo'
);
const cosmopolita = findByName(
  dataRegistry.getOriginsBySupplements(SUPPLEMENTS),
  'Cosmopolita (Valkaria)'
);

const Harness: React.FC<{ raceName: string; withOrigin?: boolean }> = ({
  raceName,
  withOrigin,
}) => {
  const [selections, setSelections] = React.useState<ManualPowerSelections>({});
  return (
    <PowerEffectSelectionStep
      race={findByName(races, raceName)}
      classe={bardo}
      origin={withOrigin ? cosmopolita : undefined}
      selections={selections}
      onChange={setSelections}
      supplements={SUPPLEMENTS}
      usedSkills={[]}
      attributeModifiers={ATTRIBUTES}
    />
  );
};

const card = (powerName: string) =>
  screen
    .getByRole('heading', { name: powerName, hidden: true })
    .closest('.MuiAccordion-root') as HTMLElement;

const searchFor = (container: HTMLElement, query: string) =>
  fireEvent.change(within(container).getByPlaceholderText(SEARCH_PLACEHOLDER), {
    target: { value: query },
  });

describe('busca nos cards de Efeitos de Poderes', () => {
  it('buscar na Tatuagem Mística não esconde as opções do Cosmopolita', () => {
    render(<Harness raceName='Qareen' withOrigin />);
    searchFor(card('Tatuagem mística'), 'Curar Ferimentos');

    // A busca continua valendo no próprio card...
    const tattoo = within(card('Tatuagem mística'));
    expect(tattoo.getByText('Curar Ferimentos')).toBeTruthy();
    expect(tattoo.queryByText('Alarme')).toBeNull();
    // ...e só nele.
    const origin = within(card('Cosmopolita'));
    expect(origin.getByText('Poder geral')).toBeTruthy();
    expect(origin.getByText('Poder de classe')).toBeTruthy();
  });

  it('trocar o ramo do Cosmopolita não leva a busca do ramo anterior', () => {
    render(<Harness raceName='Qareen' withOrigin />);
    const origin = () => within(card('Cosmopolita'));
    fireEvent.click(origin().getByText('Poder geral'));
    searchFor(card('Cosmopolita'), 'busca sem resultado');
    expect(origin().getByText(/Nenhuma opção encontrada/)).toBeTruthy();

    fireEvent.click(origin().getByText('Poder de classe'));
    expect(origin().queryByText(/Nenhuma opção encontrada/)).toBeNull();
    // Os dois ramos e mais os poderes de bardo.
    expect(
      origin().getAllByRole('radio', { hidden: true }).length
    ).toBeGreaterThan(2);
  });

  it('a busca de um poder concedido não filtra a lista do poder que o concedeu', () => {
    render(<Harness raceName='Kobolds' />);
    const talents = () => within(card('Talentos do Bando'));
    fireEvent.click(talents().getByText('Armadilha Terrível (Kobolds)'));

    const granted = talents()
      .getByText(/Armadilha Terrível \(Kobolds\) requer escolha adicional/)
      .closest('.MuiPaper-root') as HTMLElement;
    searchFor(granted, 'Alarme');

    expect(talents().getByText('Alarme')).toBeTruthy();
    expect(talents().getByText('Ex-Familiar (Kobolds)')).toBeTruthy();
  });
});

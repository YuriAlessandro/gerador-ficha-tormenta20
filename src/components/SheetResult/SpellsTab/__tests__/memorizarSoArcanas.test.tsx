import React from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { Atributo } from '@/data/systems/tormenta20/atributos';
import { dataRegistry } from '@/data/registry';
import { Spell } from '@/interfaces/Spells';
import { SupplementId } from '@/types/supplement.types';
import SpellsDisplay from '../SpellsDisplay';

vi.mock('@/hooks/useFeatureAccess', () => ({
  useFeatureAccess: () => ({ hasAccess: false }),
}));

const CORE = [SupplementId.TORMENTA20_CORE];
const { arcane, divine } = dataRegistry.getSpellsByCircleAndSupplements(
  1,
  CORE
);
const all = (circle: typeof arcane): Spell[] => Object.values(circle).flat();
const pick = (circle: typeof arcane, ...names: string[]): Spell[] =>
  all(circle)
    .filter((s) => names.includes(s.nome))
    .map((s) => ({ ...s, memorized: s.nome === 'Sono' }));

describe('memorização do Mago numa ficha que também tem magias divinas', () => {
  it('só as arcanas têm "Memorizar" e entram no limite', () => {
    render(
      <SpellsDisplay
        spells={[
          ...pick(arcane, 'Sono', 'Névoa'),
          ...pick(divine, 'Curar Ferimentos', 'Bênção'),
        ]}
        keyAttr={null}
        selectedKeyAttribute={Atributo.INTELIGENCIA}
        nivel={2}
        isMago
        onToggleMemorized={() => undefined}
      />
    );
    expect(screen.getByLabelText('Memorizar Sono')).toBeTruthy();
    expect(screen.getByLabelText('Memorizar Névoa')).toBeTruthy();
    expect(screen.queryByLabelText('Memorizar Curar Ferimentos')).toBeNull();
    expect(screen.queryByLabelText('Memorizar Bênção')).toBeNull();
    expect(screen.getByText('Memorizadas: 1 / 1')).toBeTruthy();
  });
});

import { cloneDeep } from 'lodash';
import { normalizeSheet } from '../sheetNormalizer';
import { recalculateSheet } from '../recalculateSheet';
import { createMockCharacterSheet } from '../../__mocks__/characterSheet';
import CharacterSheet from '../../interfaces/CharacterSheet';
import Equipment from '../../interfaces/Equipment';
import {
  DENTES_AFIADOS_WEAPON,
  dentesAfiadosMordida,
} from '../../data/systems/tormenta20/powers/dentesAfiados';
import tormentaPowers from '../../data/systems/tormenta20/powers/tormentaPowers';

const OLD_OWN: Equipment = { ...dentesAfiadosMordida, nome: 'Mordida' };
const RACIAL: Equipment = {
  ...dentesAfiadosMordida,
  nome: 'Mordida',
  dano: '1d6',
  tipo: 'Perf.',
};

const granted = (powerName: string, weapon: Equipment) => ({
  source: { type: 'power' as const, name: powerName },
  powerName,
  changes: [
    {
      type: 'EquipmentAdded' as const,
      equipment: { Arma: [cloneDeep(weapon)] },
    },
  ],
});

/** Ficha salva antes do nome próprio: uma "Mordida" só na mochila. */
function legacySheet(
  inBag: Equipment,
  racial: boolean,
  focus = false
): CharacterSheet {
  const sheet = createMockCharacterSheet();
  sheet.generalPowers = [cloneDeep(tormentaPowers.DENTES_AFIADOS)];
  sheet.sheetActionHistory = [
    ...(racial ? [granted('Mordida', RACIAL)] : []),
    granted('Dentes Afiados', OLD_OWN),
    ...(focus
      ? [
          {
            source: { type: 'power' as const, name: 'Foco em Arma' },
            powerName: 'Foco em Arma',
            changes: [
              {
                type: 'WeaponSpecializationSelected' as const,
                weaponName: 'Mordida',
              },
            ],
          },
        ]
      : []),
  ];
  sheet.bag.setEquipments({
    ...sheet.bag.getEquipments(),
    Arma: [{ ...cloneDeep(inBag), id: 'arma-salva' }],
  });
  return sheet;
}

const mordidas = (sheet: CharacterSheet) =>
  sheet.bag.equipments.Arma.filter((w) => w.nome.startsWith('Mordida')).map(
    (w) => [w.nome, w.baseDano ?? w.dano]
  );
const focusName = (sheet: CharacterSheet) =>
  sheet.sheetActionHistory
    .flatMap((e) => e.changes)
    .flatMap((c) =>
      c.type === 'WeaponSpecializationSelected' ? [c.weaponName] : []
    );

describe('ficha salva com a mordida de Dentes Afiados no nome antigo', () => {
  it('só o poder: ganha o nome novo e mantém o id e a escolha de arma', () => {
    const sheet = legacySheet(OLD_OWN, false, true);
    normalizeSheet(sheet);
    expect(mordidas(sheet)).toEqual([[DENTES_AFIADOS_WEAPON, '1d4']]);
    expect(sheet.bag.equipments.Arma[0].id).toBe('arma-salva');
    expect(focusName(sheet)).toEqual([DENTES_AFIADOS_WEAPON]);
  });

  it('poder + raça: a mordida da raça volta', () => {
    const sheet = legacySheet(OLD_OWN, true, true);
    normalizeSheet(sheet);
    expect(mordidas(sheet)).toEqual([
      [DENTES_AFIADOS_WEAPON, '1d4'],
      ['Mordida', '1d6'],
    ]);
    const ids = sheet.bag.equipments.Arma.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(focusName(sheet)).toEqual(['Mordida']);
  });

  it('poder + raça, com a da raça na mochila: a do poder volta', () => {
    const sheet = legacySheet(RACIAL, true);
    normalizeSheet(sheet);
    expect(mordidas(sheet)).toEqual([
      ['Mordida', '1d6'],
      [DENTES_AFIADOS_WEAPON, '1d4'],
    ]);
  });

  it('dano já aumentado pelo recálculo: vale o dado-base', () => {
    const sheet = legacySheet(
      { ...OLD_OWN, dano: '1d6+2', baseDano: '1d4' },
      true
    );
    normalizeSheet(sheet);
    expect(mordidas(sheet)[0]).toEqual([DENTES_AFIADOS_WEAPON, '1d4']);
  });

  it('é idempotente e não duplica no recálculo', () => {
    const sheet = legacySheet(OLD_OWN, true);
    normalizeSheet(sheet);
    const once = cloneDeep(mordidas(sheet));
    normalizeSheet(sheet);
    expect(mordidas(sheet)).toEqual(once);
    expect(mordidas(recalculateSheet(sheet))).toHaveLength(2);
  });

  it('mordida de raça homebrew, fora do histórico, não é renomeada', () => {
    const sheet = legacySheet({ ...OLD_OWN, dano: '1d8' }, false, true);
    normalizeSheet(sheet);
    expect(mordidas(sheet)).toEqual([
      ['Mordida', '1d8'],
      [DENTES_AFIADOS_WEAPON, '1d4'],
    ]);
    expect(focusName(sheet)).toEqual(['Mordida']);
  });

  it('dano digitado pelo jogador não faz a arma parecer de outra fonte', () => {
    const sheet = legacySheet(
      { ...OLD_OWN, dano: '1d10', hasManualEdits: true },
      false
    );
    normalizeSheet(sheet);
    expect(mordidas(sheet)).toEqual([[DENTES_AFIADOS_WEAPON, '1d10']]);
  });
});

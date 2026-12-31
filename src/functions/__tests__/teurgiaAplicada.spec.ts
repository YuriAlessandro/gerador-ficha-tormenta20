import { cloneDeep } from 'lodash';
import {
  findClassDescription,
  getClassSpellPath,
  getHighestSpellCircle,
} from '../multiclass';
import { getCastingLevel } from '../spells/teurgiaAplicada';
import { getSpellPmLimitBase } from '../spells/pmLimit';
import { createMockCharacterSheet } from '../../__mocks__/characterSheet';
import CharacterSheet from '../../interfaces/CharacterSheet';
import { GeneralPower, GeneralPowerType } from '../../interfaces/Poderes';
import { dataRegistry } from '../../data/registry';
import { SupplementId } from '../../types/supplement.types';

const distinctionPower = (name: string): GeneralPower => ({
  name,
  description: '',
  type: GeneralPowerType.DISTINCAO,
  distinctionId: 'teurgista-hermetico',
  requirements: [],
});
const CONJURACAO = distinctionPower('Conjuração Unificada');
const TEURGIA = distinctionPower('Teurgia Aplicada');
const VONTADE = distinctionPower('Vontade Sobre Matéria');

/** Clérigo e Mago com os níveis pedidos. */
function makeSheet(
  clerigo: number,
  mago: number,
  powers: GeneralPower[]
): CharacterSheet {
  const sheet = createMockCharacterSheet();
  const base = cloneDeep(findClassDescription('Clérigo')!);
  sheet.classe = base.setup ? base.setup(base) : base;
  sheet.nivel = clerigo + mago;
  sheet.classLevels = Array.from({ length: sheet.nivel }, (_, i) => ({
    level: i + 1,
    className: i < clerigo ? 'Clérigo' : 'Arcanista',
  }));
  if (mago > 0)
    sheet.multiclassSetups = { Arcanista: { arcanistaSubtype: 'Mago' } };
  sheet.multiclassSpellPaths =
    mago > 0
      ? {
          Arcanista: {
            className: 'Arcanista',
            initialSpells: 4,
            spellType: 'Arcane',
            keyAttribute: 'Inteligência',
          } as NonNullable<CharacterSheet['multiclassSpellPaths']>[string],
        }
      : undefined;
  sheet.generalPowers = powers;
  return sheet;
}

const circles = (sheet: CharacterSheet) => [
  getHighestSpellCircle(sheet, 'Divine'),
  getHighestSpellCircle(sheet, 'Arcane'),
];

describe('Teurgia Aplicada (Deuses de Arton p. 135)', () => {
  it('soma os poderes da distinção nas duas classes', () => {
    // 3 + 3 = 6 e 5 + 3 = 8, os dois com 2º círculo.
    expect(circles(makeSheet(3, 5, []))).toEqual([1, 2]);
    expect(circles(makeSheet(3, 5, [CONJURACAO, TEURGIA, VONTADE]))).toEqual([
      2, 2,
    ]);
  });

  it('só vale com o poder: os outros da distinção sozinhos não somam', () => {
    expect(circles(makeSheet(3, 5, [CONJURACAO, VONTADE]))).toEqual([1, 2]);
  });

  it('para no nível de personagem', () => {
    const sheet = makeSheet(1, 1, [CONJURACAO, TEURGIA, VONTADE]);
    expect(getCastingLevel(sheet, 'Clérigo', 1)).toBe(2);
  });

  it('conta o poder escolhido no nível que está sendo montado', () => {
    const sheet = makeSheet(3, 5, [CONJURACAO]);
    expect(getCastingLevel(sheet, 'Clérigo', 3, { power: TEURGIA })).toBe(5);
    expect(
      getCastingLevel(sheet, 'Clérigo', 3, {
        power: TEURGIA,
        characterLevel: 4,
      })
    ).toBe(4);
  });

  it('sem uma classe arcana e uma divina, não faz nada', () => {
    const sheet = makeSheet(4, 0, [CONJURACAO, TEURGIA, VONTADE]);
    expect(getCastingLevel(sheet, 'Clérigo', 4)).toBe(4);
  });

  it('sobe também o limite de PM por magia', () => {
    const divine = dataRegistry
      .getDivineSpellsByCircleAndSupplements(1, [SupplementId.TORMENTA20_CORE])
      .find((s) => s.nome === 'Bênção')!;
    expect(getSpellPmLimitBase(makeSheet(3, 5, []), divine)).toBe(3);
    expect(
      getSpellPmLimitBase(
        makeSheet(3, 5, [CONJURACAO, TEURGIA, VONTADE]),
        divine
      )
    ).toBe(6);
  });

  it('não altera o caminho de magia guardado na ficha', () => {
    const sheet = makeSheet(3, 5, [CONJURACAO, TEURGIA, VONTADE]);
    const { spellPath } = sheet.classe;
    expect(
      getClassSpellPath(
        sheet,
        'Clérigo'
      )?.spellPath.spellCircleAvailableAtLevel(3)
    ).toBe(2);
    expect(sheet.classe.spellPath).toBe(spellPath);
    expect(spellPath?.spellCircleAvailableAtLevel(3)).toBe(1);
  });
});

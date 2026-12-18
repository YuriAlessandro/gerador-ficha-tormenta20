/**
 * Conhecimento Mágico com magias de outra tradição. Linhagem Abençoada (Deuses
 * de Arton p. 33): "pode aprender magias divinas de 1º círculo como magias de
 * feiticeiro"; 2º e 3º com a Herança Aprimorada, 4º e 5º com a Superior.
 * Necromante: "magias de necromancia divinas como se fossem arcanas".
 */
import { describe, expect, it } from 'vitest';
import { cloneDeep } from 'lodash';
import { createMockCharacterSheet } from '../../__mocks__/characterSheet';
import { dataRegistry } from '../../data/registry';
import { allSpellSchools } from '../../interfaces/Spells';
import type { Spell } from '../../interfaces/Spells';
import type { ClassPower, SpellPath } from '../../interfaces/Class';
import type CharacterSheet from '../../interfaces/CharacterSheet';
import {
  applyLinhagemAbencoadaToSpellPath,
  getArcanistaSpellPath,
} from '../../data/systems/tormenta20/classes/arcanista';
import NECROMANTE from '../../data/systems/tormenta20/herois-de-arton/variantClasses/necromante';
import { findClassDescription, serializeSpellPath } from '../multiclass';
import {
  getFilteredAvailableOptions,
  getPowerSelectionRequirements,
} from '../powers/manualPowerSelection';
import { getPowerLearnableSpells } from '../spells/powerLearnableSpells';

const ARCANISTA = findClassDescription('Arcanista')!;
const power = (name: string): ClassPower =>
  cloneDeep(ARCANISTA.powers.find((p) => p.name === name)!);

const onlyDivine = (circle: number): string[] => {
  const arcane = new Set(
    [1, 2, 3, 4, 5].flatMap((c) =>
      dataRegistry
        .getArcaneSpellsByCircleAndSupplements(c, [])
        .map((s) => s.nome)
    )
  );
  return dataRegistry
    .getDivineSpellsByCircleAndSupplements(circle, [])
    .map((s) => s.nome)
    .filter((nome) => !arcane.has(nome));
};

const makeSheet = (
  nivel: number,
  spellPath: SpellPath,
  powers: string[] = []
): CharacterSheet => {
  const sheet = createMockCharacterSheet();
  sheet.nivel = nivel;
  sheet.classe = cloneDeep(ARCANISTA);
  sheet.classe.spellPath = spellPath;
  sheet.classPowers = powers.map(power);
  sheet.spells = [];
  return sheet;
};

const abencoado = () =>
  applyLinhagemAbencoadaToSpellPath(getArcanistaSpellPath('Feiticeiro'));

const offered = (sheet: CharacterSheet): string[] => {
  const [requirement] = getPowerSelectionRequirements(
    power('Conhecimento Mágico')
  )!.requirements;
  return (getFilteredAvailableOptions(requirement, sheet) as Spell[]).map(
    (s) => s.nome
  );
};

describe('Conhecimento Mágico e a outra tradição', () => {
  it('Linhagem Abençoada oferece as divinas de 1º círculo', () => {
    const names = offered(makeSheet(2, abencoado()));
    expect(names).toEqual(expect.arrayContaining(onlyDivine(1)));
    expect(names).toContain('Armadura Arcana');
  });

  it('sem Herança Aprimorada, as divinas param no 1º círculo', () => {
    const names = offered(makeSheet(5, abencoado()));
    expect(onlyDivine(2).filter((n) => names.includes(n))).toEqual([]);
    expect(names).toContain('Bola de Fogo');
  });

  it('com as Heranças, seguem o teto da linhagem e o círculo do nível', () => {
    const aprimorada = offered(
      makeSheet(9, abencoado(), ['Herança Aprimorada'])
    );
    expect(aprimorada).toEqual(expect.arrayContaining(onlyDivine(3)));

    const superior = offered(
      makeSheet(13, abencoado(), ['Herança Aprimorada', 'Herança Superior'])
    );
    expect(superior).toEqual(expect.arrayContaining(onlyDivine(4)));
    expect(onlyDivine(5).filter((n) => superior.includes(n))).toEqual([]);
  });

  it('outros feiticeiros continuam só com arcanas', () => {
    const names = offered(makeSheet(9, getArcanistaSpellPath('Feiticeiro')));
    expect(onlyDivine(1).filter((n) => names.includes(n))).toEqual([]);
  });

  it('Feiticeiro Abençoado como classe secundária', () => {
    const sheet = makeSheet(3, abencoado());
    sheet.classe = cloneDeep(findClassDescription('Guerreiro')!);
    sheet.multiclassSpellPaths = {
      Arcanista: serializeSpellPath(abencoado(), 'Arcanista'),
    };
    sheet.classLevels = ['Guerreiro', 'Arcanista', 'Arcanista'].map(
      (className, i) => ({ level: i + 1, className })
    );
    expect(offered(sheet)).toEqual(expect.arrayContaining(onlyDivine(1)));
  });

  it('Necromante oferece só as divinas de necromancia', () => {
    const names = offered(makeSheet(5, { ...NECROMANTE.spellPath! }));
    const divine = [1, 2].flatMap((c) =>
      dataRegistry.getDivineSpellsByCircleAndSupplements(c, [])
    );
    const exclusive = new Set([...onlyDivine(1), ...onlyDivine(2)]);
    const extra = divine.filter((s) => exclusive.has(s.nome));
    extra.forEach((spell) =>
      expect(names.includes(spell.nome)).toBe(spell.school === 'Necro')
    );
  });

  it('Teurgista Místico: círculo já usado sai, os outros ficam', () => {
    const path: SpellPath = {
      ...getArcanistaSpellPath('Mago'),
      includeDivineSchools: allSpellSchools,
      crossTraditionLimit: 1,
    };
    const sheet = makeSheet(5, path);
    const [known] = dataRegistry
      .getDivineSpellsByCircleAndSupplements(1, [])
      .filter((s) => onlyDivine(1).includes(s.nome));
    sheet.spells = [known];
    const names = offered(sheet);
    expect(onlyDivine(1).filter((n) => names.includes(n))).toEqual([]);
    expect(names).toEqual(expect.arrayContaining(onlyDivine(2)));
  });

  it('o sorteio usa o mesmo conjunto do seletor', () => {
    const sheet = makeSheet(2, abencoado());
    const [{ action }] = power('Conhecimento Mágico').sheetActions!;
    if (action.type !== 'learnAnySpellFromHighestCircle')
      throw new Error('ação inesperada');
    expect(
      getPowerLearnableSpells(sheet, action, [])
        .map((s) => s.nome)
        .sort()
    ).toEqual(offered(sheet).sort());
  });
});

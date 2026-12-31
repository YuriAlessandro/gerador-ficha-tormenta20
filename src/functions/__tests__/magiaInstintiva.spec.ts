/**
 * Magia Instintiva (Eiradaan, Heróis de Arton): "Você pode usar Sabedoria no
 * lugar de seu atributo-chave de magias arcanas e Misticismo". O atributo-chave
 * "afeta seus pontos de mana e a CD" (Tormenta20 p. 170). "Pode" = vale o maior.
 */
import { describe, expect, it } from 'vitest';
import { cloneDeep } from 'lodash';
import { createMockCharacterSheet } from '../../__mocks__/characterSheet';
import { Atributo } from '../../data/systems/tormenta20/atributos';
import {
  applyLinhagemAbencoadaToSpellPath,
  getArcanistaSpellPath,
} from '../../data/systems/tormenta20/classes/arcanista';
import EIRADAAN from '../../data/systems/tormenta20/herois-de-arton/races/eiradaan';
import ANAO from '../../data/systems/tormenta20/races/anao';
import CharacterSheet from '../../interfaces/CharacterSheet';
import { SpellPath } from '../../interfaces/Class';
import Skill from '../../interfaces/Skills';
import { getSpellKeyAttribute as getFoundryKeyAttribute } from '../../2foundry/items/spells';
import { applyStatModifiers } from '../general';
import {
  buildSpellPathFromSetup,
  findClassDescription,
  resolveClassSetup,
  serializeSpellPath,
} from '../multiclass';
import { buildFamiliarSheetBonuses } from '../powers/familiarBonuses';
import { recalculateSheet } from '../recalculateSheet';
import { normalizeSheet } from '../sheetNormalizer';
import { getSheetSpellKeyAttribute } from '../spells/spellDC';

const makeSheet = (
  className: string,
  spellPath: SpellPath | undefined,
  attributes: Partial<Record<Atributo, number>> = {}
): CharacterSheet => {
  const sheet = createMockCharacterSheet();
  sheet.nivel = 4;
  sheet.classe = cloneDeep(findClassDescription(className)!);
  sheet.classe.spellPath = spellPath;
  sheet.raca = cloneDeep(EIRADAAN);
  sheet.generalPowers = [];
  Object.values(Atributo).forEach((attr) => {
    sheet.atributos[attr].value = attributes[attr] ?? 0;
  });
  return sheet;
};

const feiticeiro = (attributes: Partial<Record<Atributo, number>>) =>
  makeSheet('Arcanista', getArcanistaSpellPath('Feiticeiro'), attributes);

const asAnao = (sheet: CharacterSheet): CharacterSheet => ({
  ...sheet,
  raca: cloneDeep(ANAO),
});

const attrOf = (sheet: CharacterSheet, name: Skill) =>
  sheet.completeSkills?.find((s) => s.name === name)?.modAttr;

const SAB_MAIOR = {
  [Atributo.SABEDORIA]: 5,
  [Atributo.CARISMA]: -1,
  [Atributo.INTELIGENCIA]: 2,
};

describe('Magia Instintiva', () => {
  it('Feiticeiro soma Sabedoria nos PM e na CD', () => {
    const eiradaan = recalculateSheet(feiticeiro(SAB_MAIOR));
    const anao = recalculateSheet(asAnao(feiticeiro(SAB_MAIOR)));

    expect(eiradaan.pm - anao.pm).toBe(6);
    expect(getSheetSpellKeyAttribute(eiradaan)).toBe(Atributo.SABEDORIA);
    expect(getSheetSpellKeyAttribute(anao)).toBe(Atributo.CARISMA);
    expect(getFoundryKeyAttribute(eiradaan)).toBe(Atributo.SABEDORIA);
  });

  it('a geração aleatória dá o mesmo ganho', () => {
    const withMagias = (sheet: CharacterSheet): CharacterSheet => ({
      ...sheet,
      sheetBonuses: [
        {
          source: { type: 'power', name: 'Magias' },
          target: { type: 'PM' },
          modifier: { type: 'SpecialAttribute', attribute: 'spellKeyAttr' },
        },
      ],
    });
    const eiradaan = applyStatModifiers(withMagias(feiticeiro(SAB_MAIOR)));
    const anao = applyStatModifiers(withMagias(asAnao(feiticeiro(SAB_MAIOR))));
    expect(eiradaan.pm - anao.pm).toBe(6);
  });

  it('com o atributo da classe maior, nada muda', () => {
    const sheet = recalculateSheet(
      feiticeiro({ [Atributo.SABEDORIA]: 2, [Atributo.CARISMA]: 4 })
    );
    expect(getSheetSpellKeyAttribute(sheet)).toBe(Atributo.CARISMA);
  });

  it('não grava a troca: mudar de raça devolve o atributo da classe', () => {
    const eiradaan = recalculateSheet(feiticeiro(SAB_MAIOR));
    expect(eiradaan.classe.spellPath?.keyAttribute).toBe(Atributo.CARISMA);

    const anao = recalculateSheet(asAnao(eiradaan));
    expect(getSheetSpellKeyAttribute(anao)).toBe(Atributo.CARISMA);
    expect(attrOf(anao, Skill.MISTICISMO)).toBe(Atributo.INTELIGENCIA);
  });

  it('respeita o atributo escolhido à mão na aba de magias', () => {
    const sheet = feiticeiro(SAB_MAIOR);
    sheet.manualKeyAttribute = true;
    expect(getSheetSpellKeyAttribute(recalculateSheet(sheet))).toBe(
      Atributo.CARISMA
    );
  });

  it('vale para o Bardo, que soma Carisma fixo nos PM', () => {
    const path = buildSpellPathFromSetup('Bardo', undefined, {
      spellSchools: ['Encan', 'Ilusão', 'Adiv'],
    })!;
    const eiradaan = recalculateSheet(makeSheet('Bardo', path, SAB_MAIOR));
    const anao = recalculateSheet(
      asAnao(makeSheet('Bardo', { ...path }, SAB_MAIOR))
    );
    expect(eiradaan.pm - anao.pm).toBe(6);
  });

  it('só vale para magias arcanas', () => {
    const sheet = makeSheet(
      'Clérigo',
      { ...getArcanistaSpellPath('Feiticeiro'), spellType: 'Divine' },
      SAB_MAIOR
    );
    expect(getSheetSpellKeyAttribute(sheet)).toBe(Atributo.CARISMA);
  });

  it('classe secundária: PM com Sabedoria, subtipo de ficha antiga intacto', () => {
    const sheet = makeSheet('Guerreiro', undefined, SAB_MAIOR);
    const path = applyLinhagemAbencoadaToSpellPath(
      getArcanistaSpellPath('Feiticeiro')
    );
    sheet.multiclassSpellPaths = {
      Arcanista: serializeSpellPath(path, 'Arcanista'),
    };
    sheet.classLevels = [1, 2, 3, 4].map((level) => ({
      level,
      className: level < 4 ? 'Guerreiro' : 'Arcanista',
    }));
    const eiradaan = recalculateSheet(sheet);
    const anao = recalculateSheet(asAnao(cloneDeep(sheet)));

    expect(eiradaan.pm - anao.pm).toBe(6);
    expect(resolveClassSetup(eiradaan, 'Arcanista', undefined)).toMatchObject({
      arcanistaSubtype: 'Feiticeiro',
      feiticeiroLinhagem: 'Linhagem Abençoada',
    });
  });

  it('familiar Rato usa Sabedoria em Fortitude', () => {
    const [bonus] = buildFamiliarSheetBonuses('RATO', feiticeiro(SAB_MAIOR), {
      type: 'power',
      name: 'Familiar',
    });
    expect(bonus?.target).toMatchObject({ attribute: Atributo.SABEDORIA });
  });

  it('recalcular duas vezes dá o mesmo resultado', () => {
    const once = recalculateSheet(feiticeiro(SAB_MAIOR));
    const twice = recalculateSheet(once);
    expect(twice.pm).toBe(once.pm);
    expect(attrOf(twice, Skill.MISTICISMO)).toBe(Atributo.SABEDORIA);
  });

  it('Misticismo usa o maior entre Sabedoria e Inteligência', () => {
    expect(
      attrOf(recalculateSheet(feiticeiro(SAB_MAIOR)), Skill.MISTICISMO)
    ).toBe(Atributo.SABEDORIA);
    expect(
      attrOf(
        recalculateSheet(feiticeiro({ [Atributo.INTELIGENCIA]: 3 })),
        Skill.MISTICISMO
      )
    ).toBe(Atributo.INTELIGENCIA);
  });

  it('ficha salva sem a automação ganha Misticismo ao abrir', () => {
    const saved = feiticeiro(SAB_MAIOR);
    saved.raca.abilities = saved.raca.abilities.map((ability) => ({
      ...ability,
      sheetBonuses: undefined,
    }));
    normalizeSheet(saved);
    expect(attrOf(recalculateSheet(saved), Skill.MISTICISMO)).toBe(
      Atributo.SABEDORIA
    );
  });
});

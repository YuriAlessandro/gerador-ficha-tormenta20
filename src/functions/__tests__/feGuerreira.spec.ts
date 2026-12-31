/**
 * Fé Guerreira (Arsenal, Tormenta20): "Você pode usar Sabedoria para Guerra (em
 * vez de Inteligência)". Era só texto.
 */
import { describe, expect, it } from 'vitest';
import { cloneDeep } from 'lodash';
import { createMockCharacterSheet } from '../../__mocks__/characterSheet';
import { Atributo } from '../../data/systems/tormenta20/atributos';
import GRANTED_POWERS from '../../data/systems/tormenta20/powers/grantedPowers';
import USURPADOR from '../../data/systems/tormenta20/herois-de-arton/variantClasses/usurpador';
import CharacterSheet from '../../interfaces/CharacterSheet';
import Skill from '../../interfaces/Skills';
import { applyStatModifiers } from '../general';
import { findClassDescription } from '../multiclass';
import { recalculateSheet } from '../recalculateSheet';
import { normalizeSheet } from '../sheetNormalizer';

const makeSheet = (sab: number, int: number, car = 0): CharacterSheet => {
  const sheet = createMockCharacterSheet();
  sheet.generalPowers = [cloneDeep(GRANTED_POWERS.FE_GUERREIRA)];
  sheet.atributos[Atributo.SABEDORIA].value = sab;
  sheet.atributos[Atributo.INTELIGENCIA].value = int;
  sheet.atributos[Atributo.CARISMA].value = car;
  return sheet;
};

const guerra = (sheet: CharacterSheet) =>
  sheet.completeSkills?.find((s) => s.name === Skill.GUERRA)?.modAttr;

describe('Fé Guerreira', () => {
  it('Guerra usa Sabedoria quando é maior', () => {
    expect(guerra(recalculateSheet(makeSheet(4, 1)))).toBe(Atributo.SABEDORIA);
    expect(guerra(recalculateSheet(makeSheet(1, 4)))).toBe(
      Atributo.INTELIGENCIA
    );
  });

  it('perder o poder devolve Guerra para Inteligência', () => {
    const sheet = recalculateSheet(makeSheet(4, 1));
    expect(guerra(recalculateSheet({ ...sheet, generalPowers: [] }))).toBe(
      Atributo.INTELIGENCIA
    );
  });

  it('atributo escolhido à mão em outra perícia continua', () => {
    const sheet = makeSheet(4, 1);
    sheet.completeSkills = sheet.completeSkills?.map((skill) =>
      skill.name === Skill.INTUICAO
        ? { ...skill, modAttr: Atributo.CARISMA }
        : skill
    );
    const skill = recalculateSheet(recalculateSheet(sheet)).completeSkills;
    expect(skill?.find((s) => s.name === Skill.INTUICAO)?.modAttr).toBe(
      Atributo.CARISMA
    );
  });

  it('cópia salva sem a automação se atualiza ao abrir', () => {
    const saved = makeSheet(4, 1);
    saved.generalPowers[0].sheetBonuses = undefined;
    normalizeSheet(saved);
    expect(guerra(recalculateSheet(saved))).toBe(Atributo.SABEDORIA);
  });

  it('Usurpador usa Carisma, comparando Carisma com Inteligência', () => {
    const usurpador = (car: number) => {
      const sheet = makeSheet(5, 2, car);
      sheet.nivel = 2;
      sheet.classe = cloneDeep(findClassDescription(USURPADOR.name)!);
      return sheet;
    };
    expect(guerra(recalculateSheet(usurpador(4)))).toBe(Atributo.CARISMA);
    expect(guerra(recalculateSheet(usurpador(0)))).toBe(Atributo.INTELIGENCIA);

    // Motor da ficha aleatória: recebe os bônus já coletados.
    const random = usurpador(4);
    random.sheetBonuses = cloneDeep(
      GRANTED_POWERS.FE_GUERREIRA.sheetBonuses ?? []
    );
    expect(guerra(applyStatModifiers(random))).toBe(Atributo.CARISMA);
  });
});

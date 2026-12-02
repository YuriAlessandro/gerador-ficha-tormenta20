import type CharacterSheet from '../../../interfaces/CharacterSheet';
import type { Spell } from '../../../interfaces/Spells';
import type {
  SpellChoiceOf,
  SpellModifierFilter,
} from '../../../interfaces/SpellModifiers';
import { getSpellDamageTypes, normalizeDamageType } from '../damageTypes';
import { getSpellTradition } from '../spellTradition';
import { isHealingRollLabel } from '../../spellRollAugmentation';
import { sheetHasPowerNamed } from '../../powers/hasPowerNamed';
import { sheetHasClassAbility } from '../../learnedClassAbility';
import { getSpellKeyAttribute } from '../pmLimit';
import { getClassLevel, getHighestSpellCircle } from '../../multiclass';
import { getFeiticeiroLinhagem } from '../../powers/feiticeiroHeranca';

/** Rolagem de dano: tem tipo de dano ou o rótulo fala em dano. */
export function isDamageRollLabel(label: string, damageType?: string): boolean {
  if (isHealingRollLabel(label)) return false;
  return !!damageType || /dano/i.test(label);
}

const hasHealingRoll = (spell: Spell): boolean =>
  (spell.rolls ?? []).some((roll) => isHealingRollLabel(roll.label));

const hasDamageRoll = (spell: Spell): boolean =>
  (spell.rolls ?? []).some((roll) =>
    isDamageRollLabel(roll.label, roll.damageType)
  );

/** Classe principal (ou variante dela) ou multiclasse conjuradora. */
export function sheetHasCasterClass(
  sheet: CharacterSheet | undefined,
  className: string
): boolean {
  if (!sheet) return false;
  const { classe } = sheet;
  if (
    classe?.name === className ||
    (classe?.isVariant === true && classe.baseClassName === className)
  ) {
    return true;
  }
  return Object.keys(sheet.multiclassSpellPaths ?? {}).includes(className);
}

/** Círculo da magia (1–5) a partir do rótulo "2º Circulo". */
export function getSpellCircle(spell: Spell): number {
  const match = /(\d)/.exec(spell.spellCircle ?? '');
  return match ? Number(match[1]) : 0;
}

/**
 * A magia passa no filtro? Campos combinam em E; listas são OU. `chosen` são
 * as magias que o jogador marcou para a fonte do modificador (`filter.chosen`).
 */
/**
 * Valores que uma escolha pode registrar a partir da magia: o nome, a escola
 * ou os tipos de dano dela (restritos aos que `eligible` aceita).
 */
export function choiceValuesOf(
  spell: Spell,
  of: SpellChoiceOf = 'spell',
  eligible?: SpellModifierFilter
): string[] {
  if (of === 'school') return [spell.school];
  if (of === 'damageType') {
    return getSpellDamageTypes(spell).filter(
      (type) => !eligible?.damageTypes || eligible.damageTypes.includes(type)
    );
  }
  return [spell.nome];
}

/** O valor que marcar esta magia registra (o primeiro, para tipo de dano). */
export const choiceValueOf = (
  spell: Spell,
  of: SpellChoiceOf = 'spell',
  eligible?: SpellModifierFilter
): string | undefined => choiceValuesOf(spell, of, eligible)[0];

/** A linhagem do feiticeiro (e o tipo dracônico, se pedido) é a do filtro. */
function hasFeiticeiroLinhagem(
  sheet: CharacterSheet | undefined,
  wanted: NonNullable<SpellModifierFilter['feiticeiroLinhagem']>
): boolean {
  const linhagem = sheet && getFeiticeiroLinhagem(sheet);
  if (linhagem?.name !== wanted.name) return false;
  if (!wanted.damageType) return true;
  const chosen = normalizeDamageType(linhagem.damageType);
  return !!chosen && chosen === normalizeDamageType(wanted.damageType);
}

/** Devoto da divindade (inclusive a segunda, na devoção dupla). */
function isDevoteeOf(
  sheet: CharacterSheet | undefined,
  deity: string
): boolean {
  const devoto = sheet?.devoto;
  if (!devoto) return false;
  return (
    devoto.divindade?.name === deity || devoto.divindadeSecundaria === deity
  );
}

/**
 * A parte do filtro que depende só da ficha (classe, nível, linhagem, poderes,
 * devoção). Campos sobre a magia são ignorados. Serve também de condição para
 * uma escolha de magias existir (`SpellModifierChoiceSpec.onlyIf`).
 */
export function sheetMatchesFilter(
  sheet: CharacterSheet | undefined,
  filter: SpellModifierFilter | undefined
): boolean {
  if (!filter) return true;
  if (
    filter.minCasterCircle &&
    !(sheet && getHighestSpellCircle(sheet) >= filter.minCasterCircle)
  ) {
    return false;
  }
  if (
    filter.classLevel &&
    !(
      sheet &&
      getClassLevel(sheet, filter.classLevel.className) >= filter.classLevel.min
    )
  ) {
    return false;
  }
  if (
    filter.feiticeiroLinhagem &&
    !hasFeiticeiroLinhagem(sheet, filter.feiticeiroLinhagem)
  ) {
    return false;
  }
  if (filter.channelEnergy) {
    const energy = sheet?.devoto?.divindade?.energy;
    if (energy !== filter.channelEnergy && energy !== 'qualquer') return false;
  }
  if (filter.casterClass && !sheetHasCasterClass(sheet, filter.casterClass)) {
    return false;
  }
  if (
    filter.hasPower &&
    !(
      sheet &&
      (sheetHasPowerNamed(sheet, filter.hasPower) ||
        sheetHasClassAbility(sheet, filter.hasPower))
    )
  ) {
    return false;
  }
  if (
    filter.lacksPower &&
    sheet &&
    (sheetHasPowerNamed(sheet, filter.lacksPower) ||
      sheetHasClassAbility(sheet, filter.lacksPower))
  ) {
    return false;
  }
  if (filter.devoteeOf && !isDevoteeOf(sheet, filter.devoteeOf)) return false;
  return true;
}

export function spellMatchesFilter(
  spell: Spell,
  filter: SpellModifierFilter | undefined,
  sheet?: CharacterSheet,
  chosen?: { values: string[]; of: SpellChoiceOf }
): boolean {
  if (!filter) return true;
  if (!sheetMatchesFilter(sheet, filter)) return false;
  if (
    filter.chosen &&
    !choiceValuesOf(spell, chosen?.of).some((value) =>
      chosen?.values.includes(value)
    )
  ) {
    return false;
  }
  if (
    filter.damageTypes &&
    !getSpellDamageTypes(spell).some((type) =>
      filter.damageTypes?.includes(type)
    )
  ) {
    return false;
  }
  if (filter.circles && !filter.circles.includes(getSpellCircle(spell))) {
    return false;
  }
  if (
    filter.maxCircleAttribute &&
    getSpellCircle(spell) >
      (sheet?.atributos?.[filter.maxCircleAttribute]?.value ?? 0)
  ) {
    return false;
  }
  if (filter.executions && !filter.executions.includes(spell.execucao)) {
    return false;
  }
  if (filter.spellNames && !filter.spellNames.includes(spell.nome)) {
    return false;
  }
  if (filter.schools && !filter.schools.includes(spell.school)) return false;
  if (filter.ranges && !filter.ranges.includes(spell.alcance)) return false;
  if (filter.tradition) {
    // Universal conta como as duas: a ficha não guarda por qual classe a
    // magia foi aprendida (ver `spellTradition`).
    const tradition = getSpellTradition(spell.nome);
    if (tradition !== filter.tradition && tradition !== 'universal') {
      return false;
    }
  }
  if (filter.healing && !hasHealingRoll(spell)) return false;
  if (filter.damaging && !hasDamageRoll(spell)) return false;
  if (filter.resisted && !spell.resistencia) return false;
  if (filter.area && !spell.area) return false;
  if (filter.keyAttributes) {
    const attribute = sheet ? getSpellKeyAttribute(sheet, spell) : undefined;
    if (!attribute || !filter.keyAttributes.includes(attribute)) return false;
  }
  return true;
}

/**
 * Edição, depois de criada a ficha, das escolhas de duas habilidades de raça
 * que dão "2 perícias OU 1 perícia + 1 poder":
 *
 *  - Versátil (Humano): treina perícias; o poder é um poder geral.
 *  - Deformidade (Lefou, ou Osteon/Soterrado/Yidishan que a herdou): +2 em
 *    perícias; o poder é um poder da Tormenta.
 *
 * As escolhas vivem em campos próprios da ficha (`humanoVersatil*`,
 * `lefouDeformidade*`) que `special.ts` reaplica a cada recálculo. Editar é:
 * desfazer a escolha atual (perícia treinada, poder em `generalPowers`), gravar
 * a nova nesses campos e recalcular PASSANDO a ficha anterior como original,
 * para o recálculo reverter os efeitos do poder que saiu.
 */
import CharacterSheet from '@/interfaces/CharacterSheet';
import { GeneralPower } from '@/interfaces/Poderes';
import { SelectionOptions } from '@/interfaces/PowerSelections';
import Skill from '@/interfaces/Skills';
import { SupplementId } from '@/types/supplement.types';
import { dataRegistry } from '@/data/registry';
import tormentaPowers from '@/data/systems/tormenta20/powers/tormentaPowers';
import { getOwnedGeneralPowers, isPowerAvailable } from '../powers';

export type RaceChoiceAbility = 'Versátil' | 'Deformidade';

export const RACE_CHOICE_ABILITIES: RaceChoiceAbility[] = [
  'Versátil',
  'Deformidade',
];

export interface RaceChoiceOptions {
  skills: Skill[];
  powers: GeneralPower[];
}

/** Remove UMA ocorrência de cada item de `toRemove`. */
function removeOnce<T>(list: T[], toRemove: T[]): T[] {
  const result = [...list];
  toRemove.forEach((item) => {
    const index = result.indexOf(item);
    if (index >= 0) result.splice(index, 1);
  });
  return result;
}

function currentPowerName(
  sheet: CharacterSheet,
  ability: RaceChoiceAbility
): string | undefined {
  if (ability === 'Versátil') {
    return sheet.humanoVersatilChoice?.type === 'power'
      ? sheet.humanoVersatilChoice.value
      : undefined;
  }
  return sheet.lefouDeformidadePower;
}

/** Perícias da escolha atual que estão TREINADAS por ela (só o Versátil treina). */
function currentTrainedSkills(sheet: CharacterSheet): Skill[] {
  const skills: Skill[] = [];
  if (sheet.humanoVersatilSkill) {
    skills.push(sheet.humanoVersatilSkill as Skill);
  }
  if (sheet.humanoVersatilChoice?.type === 'skill') {
    skills.push(sheet.humanoVersatilChoice.value as Skill);
  }
  return skills;
}

/**
 * A ficha tem essa habilidade com uma escolha gravada que dá para editar?
 * Fichas antigas, anteriores aos campos de escolha, não têm o que editar.
 */
export function hasEditableRaceChoice(
  sheet: CharacterSheet,
  ability: RaceChoiceAbility
): boolean {
  const hasAbility = (sheet.raca.abilities ?? []).some(
    (a) => a.name === ability
  );
  if (!hasAbility) return false;
  if (ability === 'Versátil') return !!sheet.humanoVersatilSkill;
  return sheet.lefouDeformidadeSkills !== undefined;
}

/** A escolha atual no formato dos campos de seleção do assistente. */
export function getRaceChoiceSelections(
  sheet: CharacterSheet,
  ability: RaceChoiceAbility
): SelectionOptions {
  const powerName = currentPowerName(sheet, ability);
  const power = powerName
    ? sheet.generalPowers.find((p) => p.name === powerName)
    : undefined;
  const skills =
    ability === 'Versátil'
      ? currentTrainedSkills(sheet)
      : ((sheet.lefouDeformidadeSkills ?? []) as Skill[]);
  return { skills: [...skills], powers: power ? [power] : [] };
}

/**
 * A ficha sem a escolha atual da habilidade: perícias que ela treinou e o
 * poder que ela deu saem, e os campos de escolha são zerados. É a base tanto
 * para aplicar a nova escolha quanto para listar as opções (a perícia e o
 * poder atuais voltam a ser selecionáveis).
 */
export function withoutRaceChoice(
  sheet: CharacterSheet,
  ability: RaceChoiceAbility
): CharacterSheet {
  const powerName = currentPowerName(sheet, ability);
  const powerIndex = powerName
    ? sheet.generalPowers.findIndex((p) => p.name === powerName)
    : -1;
  const generalPowers =
    powerIndex >= 0
      ? sheet.generalPowers.filter((_, i) => i !== powerIndex)
      : sheet.generalPowers;

  if (ability === 'Versátil') {
    return {
      ...sheet,
      skills: removeOnce(sheet.skills, currentTrainedSkills(sheet)),
      generalPowers,
      humanoVersatilSkill: undefined,
      humanoVersatilChoice: undefined,
    };
  }
  return {
    ...sheet,
    generalPowers,
    lefouDeformidadeSkills: undefined,
    lefouDeformidadePower: undefined,
  };
}

/** Mesmo filtro do assistente: não repete poder já possuído e exige requisitos. */
function availablePowers(
  sheet: CharacterSheet,
  pool: GeneralPower[]
): GeneralPower[] {
  const owned = getOwnedGeneralPowers(sheet);
  return pool
    .filter((power) => {
      if (owned.some((p) => p.name === power.name)) {
        return !!power.allowSeveralPicks;
      }
      return isPowerAvailable(sheet, power);
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Perícias e poderes que o seletor oferece, já contando a escolha atual como desfeita. */
export function getRaceChoiceOptions(
  sheet: CharacterSheet,
  ability: RaceChoiceAbility,
  supplements: SupplementId[]
): RaceChoiceOptions {
  const base = withoutRaceChoice(sheet, ability);
  const allSkills = Object.values(Skill).sort((a, b) => a.localeCompare(b));

  if (ability === 'Versátil') {
    const generalPool = Object.values(
      dataRegistry.getPowersBySupplements(supplements)
    ).flat();
    return {
      skills: allSkills.filter((skill) => !base.skills.includes(skill)),
      powers: availablePowers(base, generalPool),
    };
  }
  return {
    // +2 vale em qualquer perícia, treinada ou não.
    skills: allSkills,
    powers: availablePowers(base, Object.values(tormentaPowers)),
  };
}

/** 2 perícias, ou 1 perícia + 1 poder — a mesma regra das duas habilidades. */
export function isRaceChoiceComplete(selections: SelectionOptions): boolean {
  const skills = selections.skills?.length ?? 0;
  const powers = selections.powers?.length ?? 0;
  return skills >= 2 || (skills >= 1 && powers >= 1);
}

/**
 * Aplica a nova escolha. Devolve a ficha ANTES do recálculo: quem chama deve
 * rodar `recalculateSheet(resultado, fichaAnterior)` para reconstruir os bônus
 * e reverter os efeitos do poder trocado.
 */
export function applyRaceChoiceEdit(
  sheet: CharacterSheet,
  ability: RaceChoiceAbility,
  selections: SelectionOptions
): CharacterSheet {
  const skills = (selections.skills ?? []).slice(0, 2) as Skill[];
  const power = skills.length < 2 ? selections.powers?.[0] : undefined;
  const base = withoutRaceChoice(sheet, ability);
  const generalPowers = power
    ? [...base.generalPowers, power as GeneralPower]
    : base.generalPowers;

  if (ability === 'Versátil') {
    const [first, second] = skills;
    return {
      ...base,
      skills: [...base.skills, ...skills],
      generalPowers,
      humanoVersatilSkill: first,
      humanoVersatilChoice: second
        ? { type: 'skill', value: second }
        : { type: 'power', value: power!.name },
    };
  }
  return {
    ...base,
    generalPowers,
    lefouDeformidadeSkills: [...skills],
    lefouDeformidadePower: power?.name,
  };
}

import { v4 as uuid } from 'uuid';
import _, { cloneDeep, isNumber } from 'lodash';
import {
  SelectionOptions,
  ManualPowerSelections,
} from '@/interfaces/PowerSelections';
import { filterOptionsChosenIn } from './powers/optionChoices';
import { getClassFamilyName, isSameClassFamily } from './classFamily';
import { resolveHerancaPower } from './powers/feiticeiroHeranca';
import {
  getIntelligenceIncreaseSkillCount,
  getIntelligenceSkillOptions,
} from './powers/intelligenceIncreaseSkills';
import {
  createAlwaysActiveSpell,
  createTruqueSpell,
} from './spells/spellVariants';
import { Atributo } from '../data/systems/tormenta20/atributos';
import { buildFamiliarSheetBonuses } from './powers/familiarBonuses';
import { getEffectiveAttributeModifier } from './effectiveAttributes';
import { dataRegistry } from '../data/registry';
import { countDistinctionPowers } from '../premium/functions/distinctions';
import { SupplementId } from '../types/supplement.types';
import {
  recalculateSheet,
  reapplyEnhancementsAndWeaponBonuses,
} from './recalculateSheet';
import { normalizeSheet } from './sheetNormalizer';
import {
  classUsesArcanistaPath,
  healInheritedArcanistaPath,
} from './healInheritedArcanistaPath';
import { refreshBagItemsFromCatalog } from './bagCatalogRefresh';
import { isBonusActive, evaluateBonusCondition } from './bonusConditions';
import { getSheetWornArmor } from './wornArmor';
import { calculateCurrencySpaces, ignoresEncumbrance } from './encumbrance';
import { applyExtraArmorPenaltyToSkills } from './armorPenalty';
import {
  getHeavyArmorPowerBonuses,
  wornArmorReducesDisplacement,
} from './powers/heavyArmorPowers';
import { getCarapacaKappaBonuses } from './powers/kappaCarapaca';
import { getGrantedPowerPool } from './powers/grantedPowerPool';
import {
  getGrantedPowerCount,
  resolveFundamentalistChoice,
} from './powers/fundamentalista';
import { normalizeDeityName } from './deityName';
import {
  isItemWielded,
  migrateLegacyEquipState,
} from '../components/SheetResult/BackpackModal/wielding';
import { stampUsedSupplements } from './contentSources';
import {
  getClassBaseSkills,
  getClassBaseSkillsWithChoices,
  getNotRepeatedSkillsByQtd,
  getRemainingSkills,
  expandOficioInBasicas,
} from '../data/systems/tormenta20/pericias';
import EQUIPAMENTOS, {
  calcDefense,
  Armaduras,
  Escudos,
  bardInstruments,
  Armas,
  isHeavyArmor,
  ARMADURAS_INICIAIS,
} from '../data/systems/tormenta20/equipamentos';
import { getDefenseMaterialRd } from './itemEnhancements/materialEffects';
import {
  FAMILIARS,
  FAMILIAR_NAMES,
} from '../data/systems/tormenta20/familiars';
import {
  ANIMAL_TOTEMS,
  ANIMAL_TOTEM_NAMES,
} from '../data/systems/tormenta20/animalTotems';
import {
  standardFaithProbability,
  DivindadeEnum,
} from '../data/systems/tormenta20/divindades';
import { generateRandomName } from '../data/systems/tormenta20/nomes';
import {
  CharacterAttribute,
  CharacterAttributes,
  CharacterReligion,
} from '../interfaces/Character';
import Race, {
  AttributeVariant,
  RaceAttributeAbility,
} from '../interfaces/Race';
import { ClassDescription, ClassPower } from '../interfaces/Class';
import SelectedOptions from '../interfaces/SelectedOptions';
import {
  applyDeityClassVariant,
  getDeityClassVariant,
} from '../data/systems/tormenta20/deuses-de-arton/classes/deityClassVariants';
import {
  countTormentaPowers,
  getRandomItemFromArray,
  getVirtudePaladinescaPMBonus,
  mergeFaithProbabilities,
  pickFaith,
  pickFromAllowed,
  pickFromArray,
  randomFloat,
  rollDice,
  shuffleArray,
  getRandomArbitrary,
} from './randomUtils';
import { applyTormentaAttributePenalty } from './tormentaCharismaPenalty';
import todasProficiencias from '../data/systems/tormenta20/proficiencias';
import {
  getActiveArmorPenalty,
  getNonProficientArmorPenalty,
} from './proficiencies';
import { applyAttributeSubstitution } from './powers/attributeSubstitution';
import {
  generateRandomCompanion,
  createCompanion,
  getCompanionTrickDefinition,
} from '../data/systems/tormenta20/herois-de-arton/companion';
import { generateEquipmentRewards } from './equipmentRewardGenerator';
import {
  getOriginBenefits,
  ORIGINS,
  raceHasOrigin,
} from '../data/systems/tormenta20/origins';
import Equipment, {
  BagEquipments,
  DefenseEquipment,
} from '../interfaces/Equipment';
import { alchemyItems } from '../data/systems/tormenta20/equipamentos-gerais';
import Divindade, { DivindadeNames } from '../interfaces/Divindade';
import GRANTED_POWERS from '../data/systems/tormenta20/powers/grantedPowers';
import {
  calculateGolpePessoalCost,
  generateRandomGolpePessoal,
  resolveGolpePessoalEffectKey,
} from './powers/golpePessoal';
import { getArcaneSpellsOfCircle } from '../data/systems/tormenta20/magias/arcane';
import { Spell } from '../interfaces/Spells';
import { DiceRoll } from '../interfaces/DiceRoll';
import { CustomEffect } from '../premium/interfaces/CustomEffect';
import {
  applyOpenRace,
  toOpenRaceVariant,
} from '../premium/functions/openRaces';
import { getAgeBracket } from '../premium/data/ageBrackets';
import type { AgeAttributeModifier, SheetAge } from '../interfaces/Age';
import {
  getAgeAttributeTotals,
  getBaseAgeStage,
  getBaseAgeStageForYears,
  rollInitialAge,
} from './ages';
import {
  getRaceDisplacement,
  getRaceSize,
} from '../data/systems/tormenta20/races/functions/functions';
import Origin, { Items } from '../interfaces/Origin';
import {
  convertOriginItemsToBagEquipments,
  grantOriginItemsToBag,
} from './originItems';
import { resetOriginPowerChoice } from './originBenefits';
import { getSpellDisplayName } from './spells/spellDisplayName';
import {
  buildAppendSpellSchoolUpdates,
  findSchoolTargetByFamily,
  resolveActionSchools,
  spellSchoolFromLabel,
} from './spells/spellSchoolEditing';
import {
  GeneralPower,
  OriginPower,
  PowerGetter,
  PowersGetters,
} from '../interfaces/Poderes';
import CharacterSheet, {
  ClassLevelEntry,
  SheetActionReceipt,
  SheetActionStep,
  SheetBonus,
  SheetChangeSource,
  SheetOptionalRules,
  StatModifier,
  Step,
  SubStep,
} from '../interfaces/CharacterSheet';
import {
  initializeClassLevels,
  reconcileClassLevels,
  getClassLevel,
  findClassDescription,
  buildSpellPathFromSetup,
  serializeSpellPath,
  applySerializedOverrides,
  getClassSetupAbilities,
  getBaseAbilitiesForLevelUp,
  resolveClassSetup,
  getHighestSpellCircle,
  calculateMulticlassPV,
  getHpAttribute,
} from './multiclass';
import {
  LEARNED_CLASS_ABILITY_LEVEL,
  composeLearnedAbilityName,
} from './learnedClassAbility';
import { hasBestFriendAbility } from './companionLevels';
import { getCavaleiroCaminho } from './powers/cavaleiroCaminho';
import { resolveGrantClasses } from './powers/powerGrantClasses';
import {
  buildSuperiorItem,
  isSuperiorItemComplete,
  pickRandomSuperiorItem,
} from './superiorItemGrant';
import {
  resolveSchoolChoice,
  buildSpellPool,
  pickWithMinimumCrossTradition,
} from './spellPathUtils';
import Skill, {
  SkillsWithArmorPenalty,
  getSheetSkillNames,
  getSkillAttr,
  isOficioSkill,
} from '../interfaces/Skills';
import Bag, { stackByName } from '../interfaces/Bag';
import roles from '../data/systems/tormenta20/roles';
import { RoleNames } from '../interfaces/Role';
import {
  getAllowedClassPowers,
  getCharacterPowerNames,
  getForeignClassPowers,
  getFuturaLendaClassPowers,
  getPowersAllowedByRequirements,
  getWeightedInventorClassPowers,
} from './powers';
import {
  addOrCheapenRandomSpells,
  getSpellsOfCircle,
  spellsCircle1,
} from '../data/systems/tormenta20/magias/generalSpells';
import {
  applyHumanoVersatil,
  applyLefouDeformidade,
  applyOsteonMemoriaPostuma,
  applyYidishanNaturezaOrganica,
  applyMeioElfoAmbicaoHerdada,
  applyQareenResistenciaElemental,
  applyAlmaLivreSelectClass,
  applyDiferentaoSelectClassPower,
  applyTeurgistaMistico,
  applyMashinChassi,
} from './powers/special';
import {
  applyMoreauSapiencia,
  applyMoreauEspertezaVulpina,
} from './powers/moreau-special';
import {
  MOREAU_HERITAGES,
  MoreauHeritageName,
} from '../data/systems/tormenta20/ameacas-de-arton/races/moreau-heritages';
import { applyFradeAutoridadeEclesiastica } from './powers/frade-special';
import {
  updateUnarmedRolls,
  updateDesarmadoTaggedWeaponsDano,
} from './unarmedDamage';
import {
  captureUserAbilityFields,
  restoreUserAbilityFields,
} from './powers/preserveUserAbilityFields';
import { applySuragelAlternativeAbility } from '../data/systems/tormenta20/deuses-de-arton/races/suragelAbilities';
import { addOtherBonusToSkill } from './skills/general';
import { applyGolemDespertoCustomization } from '../data/systems/tormenta20/ameacas-de-arton/races/golem-desperto';
import { applyDuendeCustomization } from '../data/systems/tormenta20/herois-de-arton/races/duende';
import {
  DUENDE_SIZES,
  DUENDE_SIZE_NAMES,
} from '../data/systems/tormenta20/herois-de-arton/races/duende-config';
import { applyMoreauCustomization } from '../data/systems/tormenta20/ameacas-de-arton/races/moreau';
import {
  getAttributeIncreasesInSamePlateau,
  getCurrentPlateau,
  getPlateauByLevel,
  getTradicaoPerdidaPmValue,
  isClassSpellcastingPmBonus,
  getDeusMenorPmBonus,
  getDeityMaxSpellCircle,
} from './powers/general';
import {
  feiticeiroPaths,
  buildLinhagemDraconica,
  DRACONICA_DAMAGE_TYPES,
  arcanistaSpellPaths,
  ArcanistaSubtypes,
  createLinhagemAbencoada,
  getArcanistaSpellPath,
  applyLinhagemAbencoadaToSpellPath,
} from '../data/systems/tormenta20/classes/arcanista';

// Reexportado por compatibilidade: a implementação vive em `originItems.ts`
// (mover pra lá quebrou o ciclo de import general <-> originItems).
export { convertOriginItemsToBagEquipments };

// Race customization interface for races with customization options
export interface RaceCustomization {
  // Golem Desperto
  golemChassis?: string;
  golemEnergySource?: string;
  golemSize?: string;
  // Duende
  duendeNature?: string;
  duendeSize?: string;
  duendeBonusAttributes?: Atributo[];
  duendePresentes?: string[];
  duendeTabuSkill?: Skill;
  // Moreau
  moreauHeritage?: string;
  moreauBonusAttributes?: Atributo[];
}

// Inventor Specializations System
export enum InventorSpecialization {
  ALQUIMISTA = 'ALQUIMISTA',
  ARMEIRO = 'ARMEIRO',
  ENGENHOQUEIRO = 'ENGENHOQUEIRO',
}

export interface InventorSpecializationData {
  skill: Skill;
  relatedPowers: string[];
}

export const INVENTOR_SPECIALIZATIONS: Record<
  InventorSpecialization,
  InventorSpecializationData
> = {
  [InventorSpecialization.ALQUIMISTA]: {
    skill: Skill.OFICIO_ALQUIMIA,
    relatedPowers: [
      'Agite Antes de Usar',
      'Alquimista Iniciado',
      'Alquimista de Batalha',
      'Catalisador Instável',
      'Farmacêutico',
      'Homúnculo',
      'Conhecimento de Fórmulas',
      'Mistura Fervilhante',
      'Síntese Rápida',
      'Granadeiro',
      'Mestre Alquimista',
    ],
  },
  [InventorSpecialization.ARMEIRO]: {
    skill: Skill.OFICIO_ARMEIRO,
    relatedPowers: [
      'Armeiro',
      'Balística',
      'Couraceiro',
      'Ferreiro',
      'Oficina de Campo',
      'Pedra de Amolar',
      'Ajuste de Mira.',
      'Blindagem',
      'Cano Raiado',
    ],
  },
  [InventorSpecialization.ENGENHOQUEIRO]: {
    skill: Skill.OFICIO_EGENHOQUEIRO,
    relatedPowers: [
      'Engenhoqueiro',
      'Ativação Rápida',
      'Autômato',
      'Autômato Prototipado',
      'Chutes e Palavrões',
      'Manutenção Eficiente',
    ],
  },
};

function getInventorSpecialization(
  skills: Skill[]
): InventorSpecialization | null {
  const specializationEntries = Object.entries(
    INVENTOR_SPECIALIZATIONS
  ) as Array<[InventorSpecialization, InventorSpecializationData]>;

  const foundSpecialization = specializationEntries.find(([, data]) =>
    skills.includes(data.skill)
  );

  return foundSpecialization ? foundSpecialization[0] : null;
}

function ensureInventorSpecialization(skills: Skill[]): Skill[] {
  const hasSpecialization = getInventorSpecialization(skills);

  if (hasSpecialization) {
    return skills;
  }

  // Choose a random specialization skill if none exists
  const specializations = Object.values(INVENTOR_SPECIALIZATIONS);
  const randomSpecialization = getRandomItemFromArray(
    specializations,
    'Especialização do Inventor'
  );

  return [...skills, randomSpecialization.skill];
}

// Specific Oficio System - Replace generic "Ofício (Qualquer)" with contextual crafts
export const CONTEXTUAL_OFICIOS_BY_CLASS: Record<string, Skill[]> = {
  Inventor: [
    Skill.OFICIO_ALQUIMIA,
    Skill.OFICIO_ARMEIRO,
    Skill.OFICIO_EGENHOQUEIRO,
  ], // Already handled by specialization system
  Guerreiro: [
    Skill.OFICIO_ARMEIRO,
    Skill.OFICIO_ARTESANATO,
    Skill.OFICIO_CARPINTEIRO,
    Skill.OFICIO_MINERADOR,
  ],
  Lutador: [
    Skill.OFICIO_ARMEIRO,
    Skill.OFICIO_ARTESANATO,
    Skill.OFICIO_ALFAIATE,
    Skill.OFICIO_CULINARIA,
  ],
  Bárbaro: [
    Skill.OFICIO_FAZENDEIRO,
    Skill.OFICIO_MINERADOR,
    Skill.OFICIO_CARPINTEIRO,
    Skill.OFICIO_PESCADOR,
  ],
  Bucaneiro: [
    Skill.OFICIO_PESCADOR,
    Skill.OFICIO_CARPINTEIRO,
    Skill.OFICIO_JOALHEIRO,
    Skill.OFICIO_ARTESANATO,
  ],
  Arcanista: [
    Skill.OFICIO_ESCRIBA,
    Skill.OFICIO_JOALHEIRO,
    Skill.OFICIO_ALQUIMIA,
    Skill.OFICIO_ARTESANATO,
  ],
  Nobre: [
    Skill.OFICIO_JOALHEIRO,
    Skill.OFICIO_ALFAIATE,
    Skill.OFICIO_ESCRIBA,
    Skill.OFICIO_ARTESANATO,
  ],
  Clérigo: [
    Skill.OFICIO_ESCRIBA,
    Skill.OFICIO_CULINARIA,
    Skill.OFICIO_ARTESANATO,
    Skill.OFICIO_ALFAIATE,
  ],
  Ladino: [
    Skill.OFICIO_ALFAIATE,
    Skill.OFICIO_JOALHEIRO,
    Skill.OFICIO_ESCRIBA,
    Skill.OFICIO_ARTESANATO,
  ],
  Caçador: [
    Skill.OFICIO_CARPINTEIRO,
    Skill.OFICIO_ARTESANATO,
    Skill.OFICIO_ARMEIRO,
    Skill.OFICIO_FAZENDEIRO,
  ],
  Druida: [
    Skill.OFICIO_FAZENDEIRO,
    Skill.OFICIO_CULINARIA,
    Skill.OFICIO_ARTESANATO,
    Skill.OFICIO_CARPINTEIRO,
  ],
};

export const DEFAULT_CONTEXTUAL_OFICIOS: Skill[] = [
  Skill.OFICIO_ARTESANATO,
  Skill.OFICIO_CULINARIA,
  Skill.OFICIO_CARPINTEIRO,
  Skill.OFICIO_ALFAIATE,
  Skill.OFICIO_JOALHEIRO,
  Skill.OFICIO_ESCRIBA,
];

function replaceGenericOficioWithSpecific(
  skills: Skill[],
  className?: string
): Skill[] {
  return skills.map((skill) => {
    if (skill !== Skill.OFICIO) {
      return skill;
    }

    // Get contextual oficios for the class
    const contextualOficios =
      (className && CONTEXTUAL_OFICIOS_BY_CLASS[className]) ||
      DEFAULT_CONTEXTUAL_OFICIOS;

    // Find oficios not already in the skill list
    const availableOficios = contextualOficios.filter(
      (oficio) => !skills.includes(oficio)
    );

    // If no contextual oficios available, use default ones
    const finalOficios =
      availableOficios.length > 0
        ? availableOficios
        : DEFAULT_CONTEXTUAL_OFICIOS.filter(
            (oficio) => !skills.includes(oficio)
          );

    // Return a random specific oficio
    return finalOficios.length > 0
      ? getRandomItemFromArray(finalOficios, 'Perícia de Ofício')
      : Skill.OFICIO_ARTESANATO; // Final fallback
  });
}

export { createTruqueSpell, createAlwaysActiveSpell };

export function getModValue(attr: number): number {
  return Math.floor(attr / 2) - 5;
}

export function getInitialMoneyWithDetails(level: number): {
  amount: number;
  details?: string;
} {
  if (level === 1) {
    // Roll 4 individual dice to show the breakdown
    const dice: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      dice.push(getRandomArbitrary(1, 6, 'Dinheiro inicial (4d6)'));
    }
    const total = dice.reduce((sum, die) => sum + die, 0);
    return {
      amount: total,
      details: `(${dice.join(', ')})`,
    };
  }

  const fixedAmounts: Record<number, number> = {
    2: 300,
    3: 600,
    4: 1000,
    5: 2000,
    6: 3000,
    7: 5000,
    8: 7000,
    9: 10000,
    10: 13000,
    11: 19000,
    12: 27000,
    13: 36000,
    14: 49000,
    15: 66000,
    16: 88000,
    17: 110000,
    18: 150000,
    19: 200000,
    20: 260000,
  };

  return {
    amount: fixedAmounts[level] || rollDice(4, 6, 0, 'Dinheiro inicial (4d6)'),
  };
}

// function getRandomPer() {
//   const keys = Object.keys(PERICIAS);
//   return getRandomItemFromArray(keys);
// }

// Valor mínimo de atributo para geração aleatória (modificador -1)
const MIN_ATTRIBUTE_VALUE = 8;

function rollAttributeWithMinimum(): number {
  let value = rollDice(4, 6, 1, 'Valor de atributo (4d6)');
  while (value < MIN_ATTRIBUTE_VALUE) {
    value = rollDice(4, 6, 1, 'Valor de atributo (4d6)');
  }
  return value;
}

function rollAttributeValues(): number[] {
  const rolledValues = Object.values(Atributo).map(() =>
    rollAttributeWithMinimum()
  );

  // eslint-disable-next-line
  while (true) {
    const modifiers = rolledValues.map((value) => getModValue(value));
    const modSum = modifiers.reduce((acc, curr) => acc + curr);
    if (modSum >= 6) break;
    rolledValues.sort((a, b) => a - b);
    rolledValues.shift();
    rolledValues.push(rollAttributeWithMinimum());
  }

  return rolledValues;
}

function selectAttributeToChange(
  atributosModificados: string[],
  atributo: RaceAttributeAbility,
  priorityAttrs: Atributo[],
  excludeFromAny: Atributo[] = []
) {
  if (atributo.attr === 'any') {
    const atributosPermitidos = Object.values(Atributo).filter(
      (attr) =>
        !atributosModificados.includes(attr) && !excludeFromAny.includes(attr)
    );

    const atributosPreferidos = priorityAttrs.filter((attr) =>
      atributosPermitidos.includes(attr)
    );

    return getRandomItemFromArray<Atributo>(
      atributosPreferidos.length > 0
        ? atributosPreferidos
        : atributosPermitidos,
      'Atributo racial livre'
    );
  }

  return atributo.attr;
}

function getModifiedAttribute(
  selectedAttrName: Atributo,
  atributosModificados: CharacterAttributes,
  attrDaRaca: RaceAttributeAbility
): CharacterAttribute {
  const newValue =
    atributosModificados[selectedAttrName].value + attrDaRaca.mod;

  return {
    ...atributosModificados[selectedAttrName],
    value: newValue,
  };
}

interface ReduceAttributesParams {
  atributos: CharacterAttributes;
  nomesDosAtributosModificados: string[];
}

// Use getAttributes if available (for sex-dependent attributes like Nagah)
export function getEffectiveRaceAttrs(
  race: Race,
  sex?: 'Masculino' | 'Feminino'
): RaceAttributeAbility[] {
  return race.getAttributes && sex
    ? race.getAttributes(sex)
    : race.attributes.attrs;
}

/**
 * Modificadores finais dos seis atributos durante a criação: o modificador base
 * escolhido pelo jogador + os modificadores raciais (cada slot `any` pareado
 * por ÍNDICE com a escolha de mesmo índice, como no passo "Valores dos
 * Atributos").
 *
 * Fonte única para os passos do assistente que precisam dos atributos antes de
 * a ficha existir — em especial as fichas-mock de filtragem de poderes, onde
 * valores falsos fazem todo pré-requisito de atributo passar de graça.
 */
/**
 * O jogador já preencheu todos os slots `any` da raça?
 *
 * `undefined` conta como "nenhuma escolha feita", e é essa distinção que
 * importa: quando a raça NÃO tem slots (`attrCount === 0`) a resposta é `true`
 * mesmo sem escolha nenhuma. O passo "Atributos da Raça" passou a existir
 * também nesse caso — é onde mora o interruptor de Raças Abertas —, então
 * comparar `raceAttributeChoices?.length` direto com 0 travava o "Próximo" para
 * qualquer raça de modificadores fixos.
 */
export function isRaceAttributeSelectionComplete(
  race: Race | undefined,
  sexForAttributes: 'Masculino' | 'Feminino' | undefined,
  raceAttributeChoices: (Atributo | undefined)[] | undefined
): boolean {
  if (!race) return false;

  const attrCount = getEffectiveRaceAttrs(race, sexForAttributes).filter(
    (attr) => attr.attr === 'any'
  ).length;
  const chosen = (raceAttributeChoices ?? []).filter(
    (attr): attr is Atributo => attr !== undefined
  );

  return chosen.length === attrCount && new Set(chosen).size === attrCount;
}

export function computeFinalAttributeModifiers(
  race: Race | undefined,
  sexForAttributes: 'Masculino' | 'Feminino' | undefined,
  baseAttributes: Partial<Record<Atributo, number>> | undefined,
  raceAttributeChoices: (Atributo | undefined)[] | undefined,
  /**
   * Modificadores da idade (envelhecimento ou faixa de Idades Variadas).
   *
   * Entram aqui, e não só na hora de montar a ficha, porque o assistente decide
   * coisas a partir destes números MUITO antes disso: quantas perícias extras a
   * Inteligência concede e quais poderes passam no pré-requisito de atributo.
   * Um personagem maduro com Int +1 tem direito à perícia extra desde o passo
   * de atributos, e não só quando a ficha existe.
   */
  ageModifiers?: AgeAttributeModifier[]
): Record<Atributo, number> {
  const modifiers = Object.values(Atributo).reduce(
    (acc, attr) => ({ ...acc, [attr]: baseAttributes?.[attr] ?? 0 }),
    {} as Record<Atributo, number>
  );

  const applyAge = () => {
    ageModifiers?.forEach(({ attribute, value }) => {
      modifiers[attribute] += value;
    });
  };

  if (!race) {
    applyAge();
    return modifiers;
  }

  let anyIndex = 0;
  getEffectiveRaceAttrs(race, sexForAttributes).forEach((attr) => {
    if (attr.attr === 'any') {
      const chosen = raceAttributeChoices?.[anyIndex];
      if (chosen) modifiers[chosen] += attr.mod;
      anyIndex += 1;
    } else {
      modifiers[attr.attr] += attr.mod;
    }
  });

  applyAge();

  return modifiers;
}

// Raças com attributeVariants (ex.: Kallyanach) oferecem conjuntos alternativos
// de modificadores; a variante escolhida sobrescreve race.attributes
export function applyAttributeVariant(
  race: Race,
  variant: AttributeVariant
): Race {
  return {
    ...race,
    attributes: {
      ...race.attributes,
      attrs: variant.attrs,
      excludeFromAny: variant.excludeFromAny || race.attributes.excludeFromAny,
    },
  };
}

/**
 * Atributos que um slot `any` da raça não pode receber: `excludeFromAny` mais,
 * quando a raça diz "+1 em OUTRO atributo" (`excludeFixedFromAny`), os que ela
 * já modifica. Ponto único para o assistente e para o sorteio.
 *
 * `effectiveAttrs` é o retorno de `getEffectiveRaceAttrs` (herança, dimorfismo,
 * variante e Raças Abertas já aplicados) — com Raças Abertas todo slot é `any`
 * e não sobra atributo fixo para excluir.
 */
export function getAnySlotExcludedAttributes(
  race: Race,
  effectiveAttrs: RaceAttributeAbility[]
): Atributo[] {
  const excluded = new Set<Atributo>(race.attributes.excludeFromAny ?? []);
  if (race.attributes.excludeFixedFromAny) {
    effectiveAttrs.forEach(({ attr }) => {
      if (attr !== 'any') excluded.add(attr);
    });
  }
  return [...excluded];
}

// Sorteia uma variante de atributos (geração aleatória — no assistente quem
// escolhe é o jogador). Raças sem variantes passam intactas.
export function rollAttributeVariant(race: Race): {
  race: Race;
  variant?: AttributeVariant;
} {
  if (!race.attributeVariants || race.attributeVariants.length === 0) {
    return { race };
  }

  const variant = getRandomItemFromArray(
    race.attributeVariants,
    'Variante de atributos da raça'
  );
  return { race: applyAttributeVariant(race, variant), variant };
}

// Moreau também tem getAttributes, mas retorna o mesmo conjunto para ambos os
// sexos (depende de herança) — por isso a detecção compara os dois resultados
export function raceHasSexDimorphism(race: Race): boolean {
  if (!race.getAttributes) return false;
  return (
    JSON.stringify(race.getAttributes('Masculino')) !==
    JSON.stringify(race.getAttributes('Feminino'))
  );
}

// Gênero 'Outro' não é coberto pelas regras de dimorfismo; nesse caso o
// jogador escolhe o conjunto de atributos via dimorphismChoice (wizard)
export function resolveSexForAttributes(
  gender?: string,
  dimorphismChoice?: 'Masculino' | 'Feminino'
): 'Masculino' | 'Feminino' | undefined {
  if (gender === 'Masculino' || gender === 'Feminino') return gender;
  if (gender === 'Outro') return dimorphismChoice;
  return undefined;
}

export function modifyAttributesBasedOnRace(
  raca: Race,
  atributosRolados: CharacterAttributes,
  priorityAttrs: Atributo[],
  steps: Step[],
  manualAttributeChoices?: Atributo[],
  sex?: 'Masculino' | 'Feminino'
): CharacterAttributes {
  const values: { name: string; value: string | number }[] = [];
  let manualChoiceIndex = 0; // Track which manual choice to use next

  const raceAttributes = getEffectiveRaceAttrs(raca, sex);
  const excludeFromAny = getAnySlotExcludedAttributes(raca, raceAttributes);

  const reducedAttrs = raceAttributes.reduce<ReduceAttributesParams>(
    ({ atributos, nomesDosAtributosModificados }, attrDaRaca) => {
      // Definir que atributo muda (se for any é um random ou escolha manual)
      let selectedAttrName: Atributo;

      if (attrDaRaca.attr === 'any' && manualAttributeChoices) {
        // Use manual choice if available. Uma escolha que a raça proíbe
        // (seleção antiga, ou feita antes da trava) cai no sorteio.
        const manualChoice = manualAttributeChoices[manualChoiceIndex];
        selectedAttrName =
          (manualChoice && !excludeFromAny.includes(manualChoice)
            ? manualChoice
            : undefined) ||
          selectAttributeToChange(
            nomesDosAtributosModificados,
            attrDaRaca,
            priorityAttrs,
            excludeFromAny
          );
        manualChoiceIndex += 1;
      } else {
        // Use automatic selection (random or fixed)
        selectedAttrName = selectAttributeToChange(
          nomesDosAtributosModificados,
          attrDaRaca,
          priorityAttrs,
          excludeFromAny
        );
      }

      const atributoModificado = getModifiedAttribute(
        selectedAttrName,
        atributos,
        attrDaRaca
      );

      values.push({
        name: selectedAttrName,
        value: attrDaRaca.mod,
      });

      return {
        atributos: {
          ...atributos,
          [selectedAttrName]: atributoModificado,
        },
        nomesDosAtributosModificados: [
          ...nomesDosAtributosModificados,
          selectedAttrName,
        ],
      };
    },
    {
      atributos: atributosRolados,
      nomesDosAtributosModificados: [],
    }
  );

  steps.push({
    type: 'Atributos',
    label: 'Atributos Modificados (raça)',
    value: values,
  });

  return reducedAttrs.atributos;
}

function generateFinalAttributes(
  classe: ClassDescription,
  race: Race,
  steps: Step[],
  sex?: 'Masculino' | 'Feminino'
) {
  const atributosNumericos = rollAttributeValues();
  let freeAttrs = Object.values(Atributo);

  const priorityAttrs = shuffleArray(
    classe.attrPriority,
    'Prioridade de atributos'
  );
  const priorityGeneratedAttrs = {} as CharacterAttributes;

  priorityAttrs.forEach((attr) => {
    const maxAttr = Math.max(...atributosNumericos);
    priorityGeneratedAttrs[attr] = {
      name: attr,
      value: getModValue(maxAttr), // Armazena diretamente o modificador
    };

    atributosNumericos.splice(atributosNumericos.indexOf(maxAttr), 1);

    freeAttrs = freeAttrs.filter((freeAttr) => freeAttr !== attr);
  });

  const charAttributes = freeAttrs.reduce((acc, attr, index) => {
    const modValue = getModValue(atributosNumericos[index]);
    return {
      ...acc,
      [attr]: { name: attr, value: modValue }, // Armazena diretamente o modificador
    };
  }, priorityGeneratedAttrs) as CharacterAttributes;

  const sortedAttributes = Object.values(Atributo).reduce(
    (acc, attr) => ({
      ...acc,
      [attr]: charAttributes[attr],
    }),
    {} as CharacterAttributes
  );

  steps.push({
    label: 'Atributos iniciais',
    type: 'Atributos',
    value: Object.values(sortedAttributes).map((attr) => ({
      name: attr.name,
      value: attr.value,
    })),
  });

  return modifyAttributesBasedOnRace(
    race,
    sortedAttributes,
    classe.attrPriority,
    steps,
    undefined,
    sex
  );
}

export function selectRace(selectedOptions: SelectedOptions): Race {
  const supplements = selectedOptions.supplements || [
    SupplementId.TORMENTA20_CORE,
  ];
  const races = dataRegistry.getRacesBySupplements(supplements);

  if (selectedOptions.raca) {
    const race = dataRegistry.getRaceByName(selectedOptions.raca, supplements);
    if (race) return race;
  }

  const randomRace = getRandomItemFromArray(races, 'Raça');
  // Use randomRace directly to support race variants with same name.
  // Clona (como getRaceByName faz) porque getRacesBySupplements devolve as
  // instâncias compartilhadas do catálogo — a ficha muta raca in-place.
  return _.cloneDeep(randomRace);
}

function getRaceAndName(
  selectedOptions: SelectedOptions,
  sex: 'Homem' | 'Mulher'
) {
  // Passo 2.2: Escolher raça
  const race = selectRace(selectedOptions);

  // Forçar sexo feminino para raças exclusivamente femininas
  let finalSex = sex;
  if (race.name === 'Voracis') {
    finalSex = 'Mulher';
  }

  // Passo 2.3: Definir nome
  const nome = generateRandomName(race, finalSex);

  return { nome, race, sex: finalSex };
}

function classByName(classe: ClassDescription, classeName: string) {
  return classe.name === classeName;
}

export function isClassOrVariantOf(
  classe: ClassDescription,
  className: string
): boolean {
  return (
    classe.name === className ||
    (classe.isVariant === true && classe.baseClassName === className)
  );
}

// Reexportados aqui porque a maior parte do código já importa os predicados de
// classe deste módulo; a definição vive em `classFamily.ts`, que é folha para
// poder ser usada também de dentro de `data/`.
export { getClassFamilyName, isSameClassFamily };

/**
 * Análogo racial de `isClassOrVariantOf`. Além do nome próprio, aceita as
 * raças listadas em `countsAsRaces` — Raças Variantes (Soterrado → Osteon,
 * Trog Anão → Trog), a cláusula "é considerado um X para efeitos relacionados
 * a raça" (Meio-Orc, Meio-Elfo, Moreau) e os apelidos do livro que divergem do
 * nome do catálogo (Suraggel, Sereia/Tritão).
 *
 * A relação é de mão única: um Osteon NÃO conta como Soterrado.
 */
export function isRaceOrVariantOf(race: Race, raceName: string): boolean {
  return (
    race.name === raceName || (race.countsAsRaces ?? []).includes(raceName)
  );
}

function getClassByFilter(selectedOptions: SelectedOptions) {
  const supplements = selectedOptions.supplements || [
    SupplementId.TORMENTA20_CORE,
  ];
  const classes = dataRegistry.getClassesBySupplements(supplements);

  const foundClass = classes.find((classe) =>
    classByName(classe, selectedOptions.classe)
  );

  if (foundClass) return foundClass;

  const foundRole = Object.keys(roles).find(
    (role) => role === selectedOptions.classe
  ) as RoleNames | undefined;

  if (foundRole) {
    const choosenClassName = getRandomItemFromArray(
      roles[foundRole],
      'Classe da função'
    );

    return classes.find((classe) => classByName(classe, choosenClassName));
  }

  return null;
}

export function selectClass(
  selectedOptions: SelectedOptions
): ClassDescription {
  const supplements = selectedOptions.supplements || [
    SupplementId.TORMENTA20_CORE,
  ];
  let allClasses = dataRegistry.getClassesBySupplements(supplements);

  let selectedClass: ClassDescription | undefined | null;
  if (selectedOptions.classe) {
    selectedClass = getClassByFilter(selectedOptions);
  }

  const dv = selectedOptions.devocao.value;
  // Devoções Abertas (Heróis de Arton): qualquer classe serve a qualquer deus,
  // então o filtro por devoção some.
  if (dv && !selectedOptions.openDeities) {
    allClasses = allClasses.filter(
      (cl) => cl.faithProbability?.[dv as DivindadeNames] !== 0
    );
  }

  if (!selectedClass)
    selectedClass = getRandomItemFromArray(allClasses, 'Classe');
  selectedClass = _.cloneDeep(selectedClass);
  if (selectedClass.setup)
    return selectedClass.setup(selectedClass, supplements);
  // Classes sem setup() com escolha de escolas (homebrew): sorteia aqui,
  // por ficha (o clone acima garante que o registry não é mutado)
  if (selectedClass.spellPath) resolveSchoolChoice(selectedClass.spellPath);
  return selectedClass;
}

export function getAttributesSkills(
  attributes: CharacterAttributes,
  usedSkills: Skill[]
): Skill[] {
  if (attributes.Inteligência.value > 0) {
    return getNotRepeatedSkillsByQtd(
      usedSkills,
      attributes.Inteligência.value,
      undefined,
      'Perícias por Inteligência'
    );
  }

  return [];
}

export function getSkillsAndPowersByClassAndOrigin(
  classe: ClassDescription,
  origin: Origin | undefined,
  attributes: CharacterAttributes,
  steps: Step[]
): {
  skills: Skill[];
  powers: { origin: OriginPower[]; general: PowersGetters };
} {
  let powers: {
    origin: OriginPower[];
    general: PowerGetter[];
  } = {
    origin: [],
    general: [],
  };

  const usedSkills: Skill[] = [];
  const classBaseSkills = getClassBaseSkills(classe);
  usedSkills.push(...classBaseSkills);

  if (origin) {
    const { skills: rawOriginSkills, powers: originPowers } = getOriginBenefits(
      usedSkills,
      origin
    );

    // Replace generic oficio in origin skills
    const originSkills = replaceGenericOficioWithSpecific(
      rawOriginSkills,
      classe.name
    );

    const originSubSteps: SubStep[] = [];

    if (originSkills.length) {
      originSubSteps.push(
        ...originSkills.map((skill) => ({
          name: 'Perícia',
          value: `${skill}`,
        }))
      );
    }

    if (originPowers.origin.length) {
      originSubSteps.push(
        ...originPowers.origin.map((power) => ({
          name: 'Poder Geral',
          value: ` ${power.name}`,
        }))
      );
    }

    if (originSubSteps.length) {
      steps.push({
        label: `Benefícios da origem (${origin.name})`,
        type: 'Poderes',
        value: originSubSteps.map((substep) => ({
          name: substep.name,
          value: `${substep.value}`,
        })),
      });
    }

    powers = originPowers;
    usedSkills.push(...originSkills);
  }

  let remainingSkills = getRemainingSkills(usedSkills, classe);

  // Special handling for Inventor class to ensure synergy
  if (isClassOrVariantOf(classe, 'Inventor')) {
    const skillsWithSpecialization = ensureInventorSpecialization([
      ...usedSkills,
      ...remainingSkills,
    ]);

    // If we added a specialization skill, we need to adjust remaining skills
    const addedSkills = skillsWithSpecialization.filter(
      (skill) => !usedSkills.includes(skill) && !remainingSkills.includes(skill)
    );

    if (addedSkills.length > 0) {
      // Remove one random skill to make room for the specialization
      remainingSkills = remainingSkills.slice(0, -addedSkills.length);
      remainingSkills.push(...addedSkills);
    }
  }

  usedSkills.push(...remainingSkills);

  let classSkills = [...classBaseSkills, ...remainingSkills];

  // Replace generic "Ofício (Qualquer)" with specific crafts
  classSkills = replaceGenericOficioWithSpecific(classSkills, classe.name);

  // Update usedSkills to reflect the replaced skills
  const updatedUsedSkills = replaceGenericOficioWithSpecific(
    usedSkills,
    classe.name
  );

  steps.push({
    label: 'Perícias da classe',
    type: 'Perícias',
    value: classSkills.map((skill) => ({ value: `${skill}` })),
  });

  let attributesSkills = getAttributesSkills(attributes, updatedUsedSkills);

  // Also replace generic oficio in attributes skills
  attributesSkills = replaceGenericOficioWithSpecific(
    attributesSkills,
    classe.name
  );

  if (attributesSkills.length) {
    steps.push({
      label: 'Perícias (+INT)',
      type: 'Perícias',
      value: attributesSkills.map((skill) => ({ value: `${skill}` })),
    });
  }

  const finalSkills = [
    ...replaceGenericOficioWithSpecific(
      [...updatedUsedSkills, ...attributesSkills],
      classe.name
    ),
  ];

  return {
    skills: finalSkills,
    powers: {
      ...powers,
      general: {
        Origem: powers.general,
      },
    },
  };
}
function getWeapons(classe: ClassDescription) {
  const weapons = [];

  weapons.push(
    getRandomItemFromArray(EQUIPAMENTOS.armasSimples, 'Arma simples inicial')
  );

  if (classe.proficiencias.includes(todasProficiencias.MARCIAIS)) {
    weapons.push(
      getRandomItemFromArray(EQUIPAMENTOS.armasMarciais, 'Arma marcial inicial')
    );
  }

  return weapons;
}

function getShields(classe: ClassDescription) {
  const shields = [];
  if (classe.proficiencias.includes(todasProficiencias.ESCUDOS)) {
    shields.push(Escudos.ESCUDOLEVE);
  }

  return shields;
}

/**
 * Armaduras que a classe pode escolher no equipamento inicial (JdA p. 140):
 * couro, couro batido ou gibão de peles; com proficiência em pesadas, também a
 * brunea. Arcanista (e variantes, como o Necromante) começa sem armadura.
 */
export function getStartingArmorOptions(
  classe: ClassDescription
): DefenseEquipment[] {
  if (isClassOrVariantOf(classe, 'Arcanista')) return [];
  return classe.proficiencias.includes(todasProficiencias.PESADAS)
    ? [Armaduras.BRUNEA, ...ARMADURAS_INICIAIS]
    : ARMADURAS_INICIAIS;
}

function getArmors(classe: ClassDescription, currentBag?: Bag) {
  // Se já tem armadura no bag, não gerar nova
  if (currentBag?.equipments?.Armadura?.length) {
    return [];
  }

  const armors = [];
  if (classe.proficiencias.includes(todasProficiencias.PESADAS)) {
    armors.push(Armaduras.BRUNEA);
  } else if (!isClassOrVariantOf(classe, 'Arcanista')) {
    // Variante conta: o Necromante é Arcanista e também não recebe armadura.
    armors.push(getRandomItemFromArray(ARMADURAS_INICIAIS, 'Armadura inicial'));
  }

  return armors;
}

export function getClassEquipments(
  classe: ClassDescription,
  currentBag?: Bag
): Pick<BagEquipments, 'Arma' | 'Escudo' | 'Armadura' | 'Item Geral'> {
  const weapons = getWeapons(classe);
  const shields = getShields(classe);
  const armors = getArmors(classe, currentBag);

  const instruments: Equipment[] = [];
  if (isClassOrVariantOf(classe, 'Bardo')) {
    const instrumentName = getRandomItemFromArray(
      bardInstruments,
      'Instrumento musical inicial'
    );
    instruments.push({
      nome: instrumentName,
      group: 'Item Geral',
    });
  }

  return {
    Arma: weapons,
    Escudo: shields,
    Armadura: armors,
    'Item Geral': instruments,
  };
}

export function buildClassEquipmentsFromChoices(
  classe: ClassDescription,
  choices: import('../interfaces/WizardSelections').ClassEquipmentSelections,
  currentBag?: Bag
): Pick<BagEquipments, 'Arma' | 'Escudo' | 'Armadura' | 'Item Geral'> {
  const weapons: Equipment[] = [];
  if (choices.simpleWeapon) {
    weapons.push(choices.simpleWeapon);
  }
  if (
    choices.martialWeapon &&
    classe.proficiencias.includes(todasProficiencias.MARCIAIS)
  ) {
    weapons.push(choices.martialWeapon);
  }

  const shields = getShields(classe);

  const armors: DefenseEquipment[] = [];
  if (
    !currentBag?.equipments?.Armadura?.length &&
    !isClassOrVariantOf(classe, 'Arcanista')
  ) {
    // A escolha do jogador manda. O livro diz que, com proficiência, ele PODE
    // começar com armadura pesada — não que seja obrigado —, então o
    // assistente oferece as leves também. A pesada segue como padrão para quem
    // não escolheu (ficha antiga, ou passo pulado).
    if (choices.armor) {
      armors.push(choices.armor);
    } else if (classe.proficiencias.includes(todasProficiencias.PESADAS)) {
      armors.push(Armaduras.BRUNEA);
    }
  }

  const instruments: Equipment[] = [];
  if (isClassOrVariantOf(classe, 'Bardo')) {
    instruments.push({
      nome:
        choices.instrument ||
        getRandomItemFromArray(bardInstruments, 'Instrumento musical inicial'),
      group: 'Item Geral',
    });
  }

  return {
    Arma: weapons,
    Escudo: shields,
    Armadura: armors,
    'Item Geral': instruments,
  };
}

function getInitialBag(origin: Origin | undefined, originItems?: Items[]): Bag {
  // JDA: "Você começa com todos os itens descritos na linha 'Itens' de sua
  // origem sem pagar por eles" — vale para TODAS as origens, não só as
  // regionais. Itens são gratuitos e automáticos, independentes dos 2
  // benefícios (perícias/poderes).
  if (!origin) {
    return new Bag({ 'Item Geral': [] });
  }

  return new Bag(
    convertOriginItemsToBagEquipments(
      originItems || origin.getItems(),
      origin.name
    )
  );
}

function getThyatisPowers(
  classe: ClassDescription,
  thyatisPoderes: GeneralPower[]
) {
  const unrestrictedPowers = thyatisPoderes.filter(
    (poder) =>
      poder.name !== GRANTED_POWERS.DOM_DA_IMORTALIDADE.name &&
      poder.name !== GRANTED_POWERS.DOM_DA_RESSUREICAO.name
  );

  if (isClassOrVariantOf(classe, 'Paladino'))
    return [...unrestrictedPowers, GRANTED_POWERS.DOM_DA_IMORTALIDADE];

  if (isClassOrVariantOf(classe, 'Clérigo'))
    return [...unrestrictedPowers, GRANTED_POWERS.DOM_DA_RESSUREICAO];

  return [...unrestrictedPowers];
}

// Retorna a lista de poderes concedidos de uma divindade
function getPoderesConcedidos(
  divindade: Divindade,
  todosPoderes: boolean,
  classe: ClassDescription,
  qtd?: number
) {
  // Divindade sem poderes (ex.: homebrew sem poderes concedidos) — nada a dar.
  if (divindade.poderes.length === 0) return [];

  if (todosPoderes) {
    if (divindade.name === DivindadeEnum.THYATIS.name) {
      return getThyatisPowers(classe, divindade.poderes);
    }

    return [...divindade.poderes];
  }

  if (qtd && qtd > 1) {
    // Limita à quantidade disponível (divindades homebrew podem ter < poderes
    // do que a classe pede) — evita entradas `undefined`.
    const n = Math.min(qtd, divindade.poderes.length);
    const poderesConcedidos = pickFromArray(
      divindade.poderes,
      n,
      'Poderes concedidos da divindade'
    );
    return [...poderesConcedidos];
  }

  return [
    getRandomItemFromArray(divindade.poderes, 'Poder concedido da divindade'),
  ];
}

// Chance de uma ficha aleatória devota cultuar uma divindade de suplemento
// (deus menor ou homebrew) em vez de um dos 20 deuses maiores.
const SUPPLEMENT_DEITY_RANDOM_CHANCE = 0.15;

// Retorna se é devoto e qual a divindade
function getReligiosidade(
  classe: ClassDescription,
  race: Race,
  selectedOption: string,
  supplements: SupplementId[]
): CharacterReligion | undefined {
  if (selectedOption === '--') return undefined;

  let isDevoto = randomFloat('Ser devoto') <= classe.probDevoto;
  if (selectedOption) isDevoto = true;

  if (!isDevoto) {
    return undefined;
  }

  let divindade;
  if (!selectedOption || selectedOption === '**') {
    // Divindades de suplemento (deuses menores, homebrew) não cabem em
    // `FaithProbability`, que é tipada pelas chaves dos 20 deuses maiores.
    // Em vez de alargar esse tipo — presente em ~50 arquivos de raça/classe —
    // damos a elas uma chance própria e pequena, condizente com o livro, que
    // as descreve como cultos locais de nicho.
    const supplementDeities = dataRegistry.getSupplementDeities(supplements);
    const pickSupplementDeity =
      supplementDeities.length > 0 &&
      randomFloat('Divindade de suplemento') < SUPPLEMENT_DEITY_RANDOM_CHANCE;

    if (pickSupplementDeity) {
      divindade = getRandomItemFromArray(supplementDeities, 'Divindade');
    } else {
      const classFaithProbability =
        classe.faithProbability || standardFaithProbability;
      const raceFaithProbability =
        race.faithProbability || standardFaithProbability;

      const faithProbability = mergeFaithProbabilities(
        classFaithProbability,
        raceFaithProbability
      );

      const divindadeName = pickFaith(faithProbability, 'Divindade');
      divindade =
        dataRegistry.getDeityByName(
          DivindadeEnum[divindadeName].name,
          supplements
        ) || DivindadeEnum[divindadeName];
    }
  } else {
    const staticDeity = DivindadeEnum[selectedOption as DivindadeNames];
    if (staticDeity) {
      divindade =
        dataRegistry.getDeityByName(staticDeity.name, supplements) ||
        staticDeity;
    } else {
      // Divindade homebrew: `selectedOption` é o NOME (não há chave no enum).
      divindade = dataRegistry.getDeityByName(selectedOption, supplements);
    }
  }

  if (!divindade) return undefined;

  // Provavelmente uma merda de solução mas preguiça
  const todosPoderes = classe.qtdPoderesConcedidos === 'all';
  const qtdPoderesConcedidos = isNumber(classe.qtdPoderesConcedidos)
    ? classe.qtdPoderesConcedidos
    : 0;
  const poderes = getPoderesConcedidos(
    // Piscina filtrada, não `divindade.poderes` cru: o registry anexa um poder
    // a TODA divindade citada nos requisitos, então a lista de um deus carrega
    // os poderes de sincretismo que ele divide com outros. A ficha aleatória
    // nunca tem devoção dupla, logo nenhum deles é elegível aqui.
    {
      ...divindade,
      poderes: getGrantedPowerPool([divindade.name], supplements),
    },
    todosPoderes,
    classe,
    qtdPoderesConcedidos
  );

  return { divindade, poderes };
}

export function getNewSpells(
  nivel: number,
  classe: ClassDescription,
  usedSpells: Spell[],
  supplements: SupplementId[] = [SupplementId.TORMENTA20_CORE],
  // Devoto de deus menor: a divindade limita o círculo máximo. `null` = sem
  // limite. Vem de `getDeityMaxSpellCircle`, que já checa se a classe é
  // conjuradora divina.
  deityMaxCircle: number | null = null,
  // Poderes que o personagem possui — destravam círculos da tradição oposta
  // (Herança Aprimorada/Superior na Linhagem Abençoada).
  ownedPowerNames: readonly string[] = []
): Spell[] {
  const { spellPath } = classe;
  if (!spellPath) return [];

  const { initialSpells, spellCircleAvailableAtLevel, qtySpellsLearnAtLevel } =
    spellPath;

  const levelCircle = spellCircleAvailableAtLevel(nivel);
  const circle =
    deityMaxCircle === null
      ? levelCircle
      : Math.min(levelCircle, deityMaxCircle);

  const { spells, crossNames } = buildSpellPool({
    spellPath,
    maxCircle: circle,
    supplements,
    ownedPowerNames,
    // Teurgista Místico: no sorteio automático o limite por círculo é aplicado
    // ofertando uma única magia cross por círculo.
    crossTraditionMode: spellPath.crossTraditionLimit
      ? 'sampleOnePerCircle'
      : 'offerAll',
  });

  const availableSpells = spells.filter(
    (spell) => !usedSpells.find((usedSpell) => usedSpell.nome === spell.nome)
  );

  const qty = nivel === 1 ? initialSpells : qtySpellsLearnAtLevel(nivel);
  // O mínimo obrigatório da tradição oposta vale só para as magias iniciais
  // ("você aprende uma magia divina de 1º círculo").
  const minCross =
    nivel === 1 ? spellPath.crossTraditionRules?.minInitialSpells ?? 0 : 0;

  return pickWithMinimumCrossTradition(
    availableSpells,
    crossNames,
    qty,
    minCross
  );
}

export function calculateMaxSpaces(attributeValue: number): number {
  if (attributeValue < 0) return 10 + attributeValue;
  return 10 + 2 * attributeValue;
}

// Soma os bônus de capacidade de carga (MaxSpaces) concedidos por equipamentos
// na bolsa — p.ex. a "Mochila de aventureiro" (+2). Considera quantidade e só
// modificadores fixos (os bônus de MaxSpaces de equipamento são sempre Fixed).
export function getEquipmentMaxSpacesBonus(equipments: Equipment[]): number {
  return equipments.reduce((acc, equip) => {
    if (!equip.sheetBonuses) return acc;
    const qty = equip.quantity || 1;
    const itemBonus = equip.sheetBonuses.reduce((sum, bonus) => {
      if (
        bonus.target.type === 'MaxSpaces' &&
        bonus.modifier.type === 'Fixed'
      ) {
        return sum + bonus.modifier.value * qty;
      }
      return sum;
    }, 0);
    return acc + itemBonus;
  }, 0);
}

export { calculateCurrencySpaces };

function calcDisplacement(
  bag: Bag,
  raceDisplacement: number,
  maxSpaces: number,
  baseDisplacement: number,
  dinheiro = 0,
  dinheiroTC = 0,
  dinheiroTO = 0,
  ignoreEncumbrance = false,
  hasHeavyArmor = false
): number {
  if (!ignoreEncumbrance) {
    const totalUsedSpaces =
      bag.getSpaces() +
      calculateCurrencySpaces(dinheiro, dinheiroTC, dinheiroTO);
    const isOverloaded = totalUsedSpaces > maxSpaces;

    if (isOverloaded || hasHeavyArmor) {
      return raceDisplacement - 3;
    }
  }

  return raceDisplacement + baseDisplacement;
}

/**
 * Resolve e aplica a concessão de magias POR ESCOLHA de uma opção de
 * `chooseFromOptions` (quando a opção escolhida tem `grantedSpellsAction`).
 * Usa a seleção manual quando presente, senão sorteia do pool. As magias são
 * adicionadas a `sheet.spells` (idempotente por nome) e registradas no
 * histórico. Espelha os handlers de `learnSpell`/`learnAnySpellFromHighestCircle`.
 */
type OptionGrantedSpellsAction = NonNullable<
  Extract<
    SheetActionStep,
    { type: 'chooseFromOptions' }
  >['options'][number]['grantedSpellsAction']
>;

function applyOptionGrantedSpells(
  sheet: CharacterSheet,
  action: OptionGrantedSpellsAction,
  manualSpells: Spell[] | undefined,
  source: SheetChangeSource,
  sourceName: string,
  powerName: string,
  subSteps: SubStep[]
): void {
  let available: Spell[] = [];
  let customAttribute: Atributo | undefined;

  if (action.type === 'learnSpell') {
    available = action.availableSpells;
    customAttribute = action.customAttribute;
  } else {
    const highestCircle = getHighestSpellCircle(sheet, action.allowedType) || 1;
    for (let circle = 1; circle <= highestCircle; circle += 1) {
      if (action.allowedType === 'Arcane') {
        available.push(...getArcaneSpellsOfCircle(circle));
      } else if (action.allowedType === 'Divine') {
        available.push(...getSpellsOfCircle(circle));
      } else {
        available.push(...getArcaneSpellsOfCircle(circle));
        available.push(...getSpellsOfCircle(circle));
      }
    }
    available = available.filter(
      (spell, index, arr) =>
        arr.findIndex((s) => s.nome === spell.nome) === index
    );
    const allowedSchools = action.schools || [];
    if (allowedSchools.length > 0) {
      available = available.filter((s) => allowedSchools.includes(s.school));
    }
  }

  let learnedSpells: Spell[];
  if (manualSpells && manualSpells.length > 0) {
    learnedSpells = manualSpells;
    learnedSpells.forEach((spell) => {
      if (!sheet.spells.some((existing) => existing.nome === spell.nome)) {
        sheet.spells.push(
          customAttribute ? { ...spell, customKeyAttr: customAttribute } : spell
        );
      }
    });
  } else {
    learnedSpells = addOrCheapenRandomSpells(
      sheet,
      subSteps,
      available,
      sourceName,
      customAttribute ||
        sheet.classe.spellPath?.keyAttribute ||
        Atributo.INTELIGENCIA,
      action.pick
    );
  }

  if (learnedSpells.length > 0) {
    sheet.sheetActionHistory.push({
      source,
      powerName,
      changes: [
        {
          type: 'SpellsLearned',
          spellNames: learnedSpells.map((spell) => spell.nome),
        },
      ],
    });
  }
}

/** Ação de concessão de poderes de uma opção de pick (`grantedPowersAction`). */
type OptionGrantedPowersAction = NonNullable<
  Extract<
    SheetActionStep,
    { type: 'chooseFromOptions' }
  >['options'][number]['grantedPowersAction']
>;

/**
 * Anexa os efeitos ativos e rolagens de uma opção de pick escolhida ao
 * poder/habilidade DONO (localizado por nome em `generalPowers`/`classPowers`/
 * habilidades de classe). Dedup por `id` torna a operação idempotente no
 * recálculo. Usado para os campos de "sub-poder" de uma opção.
 */
function mergeOptionEffectsIntoOwner(
  sheet: CharacterSheet,
  ownerName: string,
  customEffects?: CustomEffect[],
  rolls?: DiceRoll[]
): void {
  const hasEffects = customEffects && customEffects.length > 0;
  const hasRolls = rolls && rolls.length > 0;
  if (!hasEffects && !hasRolls) return;

  const mergeInto = (obj: {
    customEffects?: CustomEffect[];
    rolls?: DiceRoll[];
  }) => {
    if (hasEffects) {
      const existing = obj.customEffects || [];
      const ids = new Set(existing.map((e) => e.id));
      obj.customEffects = [
        ...existing,
        ...customEffects!.filter((e) => !ids.has(e.id)),
      ];
    }
    if (hasRolls) {
      const existing = obj.rolls || [];
      const ids = new Set(existing.map((r) => r.id));
      obj.rolls = [...existing, ...rolls!.filter((r) => !ids.has(r.id))];
    }
  };

  sheet.generalPowers.forEach((p) => {
    if (p.name === ownerName) mergeInto(p);
  });
  (sheet.classPowers || []).forEach((p) => {
    if (p.name === ownerName) mergeInto(p);
  });
  sheet.classe.abilities.forEach((a) => {
    if (a.name === ownerName) mergeInto(a);
  });
}

export interface ApplyPowerOptions {
  /**
   * Instância nova de poder repetido sem escolha do jogador fica pendente, em
   * vez de sorteada. O recálculo usa: lá a ficha já existe, e sortear trocaria
   * por conta própria uma escolha que o jogador ainda não fez (ficha antiga com
   * duas instâncias do poder e uma escolha gravada).
   */
  pendingRepeatChoice?: boolean;
  /**
   * Respostas dos poderes que este concede, pelo nome do poder CONCEDIDO (a
   * convenção de `getGrantedPowerRequirements`). Presente = concessão nova: o
   * poder concedido é aplicado mesmo que a ficha já tenha outra cópia dele.
   * Ausente = o concedido recebe as seleções do próprio poder.
   */
  grantedSelections?: ManualPowerSelections;
}

export const applyPower = (
  _sheet: CharacterSheet,
  powerOrAbility: Pick<
    GeneralPower,
    'sheetActions' | 'sheetBonuses' | 'name' | 'canRepeat'
  > & {
    sourceClassName?: string;
  },
  manualSelections?: SelectionOptions,
  forceApply?: boolean,
  applyOptions?: ApplyPowerOptions
): [CharacterSheet, SubStep[]] => {
  const sheet = _.cloneDeep(_sheet);
  const subSteps: SubStep[] = [];

  /**
   * Aplica em `sheet` o poder que este acabou de conceder e carimba as entradas
   * dele no histórico com quem concedeu.
   */
  const applyGrantedPower = (
    granted: Parameters<typeof applyPower>[1]
  ): SubStep[] => {
    const recorded = sheet.sheetActionHistory.length;
    const grantedSelections = applyOptions?.grantedSelections;
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    const [updatedSheet, nestedSubSteps] = grantedSelections
      ? applyPower(sheet, granted, grantedSelections[granted.name], true, {
          grantedSelections,
        })
      : applyPower(sheet, granted, manualSelections);
    Object.assign(sheet, updatedSheet);
    sheet.sheetActionHistory = sheet.sheetActionHistory.map((entry, index) =>
      index >= recorded && entry.powerName === granted.name && !entry.grantedBy
        ? { ...entry, grantedBy: powerOrAbility.name }
        : entry
    );
    return nestedSubSteps;
  };

  /**
   * Poder escolhido várias vezes (Companheiro Animal, Mascote) com uma
   * `chooseFromOptions` por escolha: há mais instâncias do poder na ficha do
   * que escolhas gravadas? Então esta é uma instância nova e a escolha dela
   * precisa ser feita (e ACRESCENTADA a `optionChoices`), em vez de cair no
   * "já aplicado" que só reaplica a primeira.
   *
   * Com `pendingRepeatChoice` (recálculo), só conta como nova quando o jogador
   * fez a escolha: sem ela, a instância fica pendente em vez de sorteada.
   */
  const isNewRepeatChoice = (optionKey: string): boolean => {
    if (!powerOrAbility.canRepeat) return false;
    if (
      applyOptions?.pendingRepeatChoice &&
      !manualSelections?.chosenOption?.length
    ) {
      return false;
    }
    const instances = [
      ...(sheet.classPowers ?? []),
      ...(sheet.generalPowers ?? []),
    ].filter((p) => p.name === powerOrAbility.name).length;
    const recorded = sheet.optionChoices?.[optionKey]?.length ?? 0;
    return recorded > 0 && instances > recorded;
  };

  /**
   * Mesma ideia para o Aumento de Atributo (e afins): cada instância grava uma
   * entrada `AttributeIncreasedByAumentoDeAtributo` no histórico. Mais
   * instâncias na ficha do que entradas = instância nova, que precisa ser
   * aplicada em vez de cair no "já aplicado" — sem isso o 2º Aumento de
   * Atributo escolhido no editor de poderes não dava o +1.
   *
   * Com `pendingRepeatChoice` (recálculo), só aplica quando o jogador escolheu
   * o atributo: ficha antiga com instância sem entrada não ganha +1 sorteado.
   */
  const isNewRepeatAttributeIncrease = (): boolean => {
    if (!powerOrAbility.canRepeat) return false;
    if (
      applyOptions?.pendingRepeatChoice &&
      !manualSelections?.attributes?.length
    ) {
      return false;
    }
    const instances = [
      ...(sheet.classPowers ?? []),
      ...(sheet.generalPowers ?? []),
    ].filter((p) => p.name === powerOrAbility.name).length;
    const recorded = sheet.sheetActionHistory.filter(
      (entry) =>
        entry.powerName === powerOrAbility.name &&
        entry.changes.some(
          (change) => change.type === 'AttributeIncreasedByAumentoDeAtributo'
        )
    ).length;
    return instances > recorded;
  };

  const getSourceName = (source: SheetChangeSource) => {
    if (source.type === 'power') {
      return source.name;
    }
    if (source.type === 'levelUp') {
      return `Nível ${source.level}`;
    }
    if (source.type === 'origin') {
      return source.originName;
    }
    return '';
  };

  // Helper to check if this specific sheetAction was already applied
  // This prevents duplicating effects when recalculateSheet is called multiple times
  // Map action types to their corresponding history change types
  const actionToChangeTypeMap: Record<string, string[]> = {
    ModifyAttribute: ['Attribute'],
    increaseAttribute: ['AttributeIncreasedByAumentoDeAtributo'],
    addProficiency: ['ProficiencyAdded', 'ProficiencyAlreadyOwned'],
    grantSuperiorItem: ['SuperiorItemGranted'],
    learnSkill: ['SkillsAdded'],
    addSense: ['SenseAdded'],
    addEquipment: ['EquipmentAdded'],
    getGeneralPower: ['PowerAdded'],
    learnSpell: ['SpellsLearned'],
    learnAnySpellFromHighestCircle: ['SpellsLearned'],
    learnClassAbility: ['ClassAbilityLearned'],
    markTrainedSkills: ['TrainedSkillsMarked'],
    getClassPower: ['ClassPowerAdded', 'PowerAdded'],
    grantSpecificClassPower: ['ClassPowerAdded', 'PowerAdded'],
    addAlchemyItems: ['EquipmentAdded'],
    chooseFromOptions: ['OptionChosen'],
    trainSkillOrBonus: ['SkillTrainedOrBonused'],
    selectFamiliar: ['FamiliarSelected'],
    selectWeaponSpecialization: ['WeaponSpecializationSelected'],
    selectAnimalTotem: ['AnimalTotemSelected'],
    setMaxSpacesAttribute: ['MaxSpacesAttributeSet'],
  };

  const isActionAlreadyApplied = (
    actionType: string,
    powerName: string
  ): boolean =>
    sheet.sheetActionHistory.some(
      (historyEntry) =>
        historyEntry.powerName === powerName &&
        historyEntry.changes.some((change) => {
          const expectedChangeTypes = actionToChangeTypeMap[actionType] || [];
          return expectedChangeTypes.includes(change.type);
        })
    );

  // sheet action
  if (powerOrAbility.sheetActions) {
    powerOrAbility.sheetActions.forEach((sheetAction) => {
      // Ação condicionada a uma escolha anterior (ver `SheetAction.condition`).
      if (
        sheetAction.condition &&
        !evaluateBonusCondition(sheet, sheetAction.condition)
      ) {
        return;
      }

      // Unified handling for selectWeaponSpecialization (handles new instances,
      // recalculation, and override-on-change in a single block — bypassing the
      // generic isActionAlreadyApplied short-circuit below).
      if (sheetAction.action.type === 'selectWeaponSpecialization') {
        const { action } = sheetAction;
        const allWeaponNames = Object.values(Armas).map((w) => w.nome);
        const fallbackBonuses: typeof action.bonuses = [
          { kind: 'damage', value: 2 },
        ];
        const bonuses = action.bonuses ?? fallbackBonuses;
        const bonusesPerInstance = Math.max(1, bonuses.length);

        // Count how many bonuses for this power+source have already been emitted
        // in the current sheet pass — this determines which instance we're on.
        const previousBonusCount = sheet.sheetBonuses.filter(
          (b) =>
            b.source.type === 'power' &&
            b.source.name === powerOrAbility.name &&
            (b.target.type === 'WeaponDamage' ||
              b.target.type === 'WeaponAttack' ||
              b.target.type === 'WeaponDamageStep')
        ).length;
        const instanceIndex = Math.floor(
          previousBonusCount / bonusesPerInstance
        );

        const historicalEntries = sheet.sheetActionHistory.filter(
          (entry) =>
            entry.powerName === powerOrAbility.name &&
            entry.changes.some((c) => c.type === 'WeaponSpecializationSelected')
        );
        const historicalForThisInstance = historicalEntries[instanceIndex];
        const recordedChange = historicalForThisInstance?.changes.find(
          (c) => c.type === 'WeaponSpecializationSelected'
        );
        const recordedWeapon =
          recordedChange?.type === 'WeaponSpecializationSelected'
            ? recordedChange.weaponName
            : undefined;

        const userWeapons = manualSelections?.weapons || [];
        const userChoiceForThisInstance = userWeapons[instanceIndex];

        // If user provided a different weapon than recorded, drop the recorded
        // entry so we replace it with the new selection.
        if (
          userChoiceForThisInstance &&
          recordedWeapon &&
          userChoiceForThisInstance !== recordedWeapon &&
          historicalForThisInstance
        ) {
          sheet.sheetActionHistory = sheet.sheetActionHistory.filter(
            (entry) => entry !== historicalForThisInstance
          );
        }

        let selectedWeapon = userChoiceForThisInstance || recordedWeapon;

        if (!selectedWeapon) {
          if (action.optional) {
            // Optional and no choice: skip (no bonus, no history entry).
            return;
          }
          selectedWeapon = getRandomItemFromArray(
            allWeaponNames,
            `${powerOrAbility.name}: arma`
          );
        }

        bonuses.forEach((bonus) => {
          if (bonus.kind === 'attack') {
            sheet.sheetBonuses.push({
              source: sheetAction.source,
              target: {
                type: 'WeaponAttack' as const,
                weaponName: selectedWeapon,
              },
              modifier: { type: 'Fixed' as const, value: bonus.value },
            });
          } else if (bonus.kind === 'damage') {
            sheet.sheetBonuses.push({
              source: sheetAction.source,
              target: {
                type: 'WeaponDamage' as const,
                weaponName: selectedWeapon,
              },
              modifier: { type: 'Fixed' as const, value: bonus.value },
            });
          } else if (bonus.kind === 'damageStep') {
            sheet.sheetBonuses.push({
              source: sheetAction.source,
              target: {
                type: 'WeaponDamageStep' as const,
                weaponName: selectedWeapon,
              },
              modifier: { type: 'Fixed' as const, value: bonus.steps },
            });
          }
        });

        subSteps.push({
          name: getSourceName(sheetAction.source),
          value: `Arma escolhida: ${selectedWeapon}`,
        });

        const stillHasEntry = sheet.sheetActionHistory.some(
          (entry) =>
            entry.powerName === powerOrAbility.name &&
            entry === historicalForThisInstance
        );
        if (!stillHasEntry) {
          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [
              {
                type: 'WeaponSpecializationSelected',
                weaponName: selectedWeapon,
              },
            ],
          });
        }

        return;
      }

      // Override: if user provides a new manual selection that differs from the
      // recorded history, drop the old history entry so the handler runs fresh
      // with the new value (instead of being short-circuited by isActionAlreadyApplied).
      if (
        sheetAction.action.type === 'selectFamiliar' &&
        manualSelections?.familiars &&
        manualSelections.familiars.length > 0
      ) {
        const [newFamiliar] = manualSelections.familiars;
        const recorded = sheet.sheetActionHistory
          .filter((entry) => entry.powerName === powerOrAbility.name)
          .flatMap((entry) => entry.changes)
          .find((change) => change.type === 'FamiliarSelected');
        if (
          recorded &&
          recorded.type === 'FamiliarSelected' &&
          recorded.familiarKey !== newFamiliar
        ) {
          sheet.sheetActionHistory = sheet.sheetActionHistory.filter(
            (entry) =>
              !(
                entry.powerName === powerOrAbility.name &&
                entry.changes.some((c) => c.type === 'FamiliarSelected')
              )
          );
        }
      }
      if (
        sheetAction.action.type === 'selectAnimalTotem' &&
        manualSelections?.animalTotems &&
        manualSelections.animalTotems.length > 0
      ) {
        const [newTotem] = manualSelections.animalTotems;
        const recorded = sheet.sheetActionHistory
          .filter((entry) => entry.powerName === powerOrAbility.name)
          .flatMap((entry) => entry.changes)
          .find((change) => change.type === 'AnimalTotemSelected');
        if (
          recorded &&
          recorded.type === 'AnimalTotemSelected' &&
          recorded.totemKey !== newTotem
        ) {
          // Remove the previously-learned totem spell so it doesn't accumulate
          const oldSpellName = recorded.spellName;
          if (oldSpellName) {
            sheet.spells = sheet.spells.filter((s) => s.nome !== oldSpellName);
          }
          sheet.sheetActionHistory = sheet.sheetActionHistory.filter(
            (entry) =>
              !(
                entry.powerName === powerOrAbility.name &&
                entry.changes.some((c) => c.type === 'AnimalTotemSelected')
              )
          );
        }
      }

      // learnSkill com escalonamento por patamar (ex.: Biblioteca Divina):
      // bypassa o guard genérico abaixo porque ele bloquearia qualquer
      // perícia extra depois da primeira aplicação. Em vez disso, compara o
      // total esperado no patamar atual com o que já está no histórico e
      // concede só a diferença — permitindo que subir de patamar numa ficha
      // já criada complete a escolha que falta.
      if (
        sheetAction.action.type === 'learnSkill' &&
        sheetAction.action.perTierAboveIniciante
      ) {
        const { action } = sheetAction;
        const totalPick =
          action.pick +
          (action.perTierAboveIniciante ?? 0) * (getCurrentPlateau(sheet) - 1);

        const alreadyGranted = sheet.sheetActionHistory
          .filter((entry) => entry.powerName === powerOrAbility.name)
          .flatMap((entry) => entry.changes)
          .filter((change) => change.type === 'SkillsAdded')
          .flatMap((change) =>
            change.type === 'SkillsAdded' ? change.skills : []
          );

        const remainingPick = totalPick - alreadyGranted.length;
        if (remainingPick <= 0) return;

        const pickedSkills = manualSelections?.skills
          ? (manualSelections.skills as Skill[]).slice(0, remainingPick)
          : pickFromAllowed(
              action.availableSkills,
              remainingPick,
              sheet.skills,
              `${powerOrAbility.name}: perícias`
            );

        sheet.skills.push(...pickedSkills);

        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [{ type: 'SkillsAdded', skills: pickedSkills }],
        });

        pickedSkills.forEach((skill) => {
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Aprende a perícia ${skill}`,
          });
        });

        return;
      }

      // Skip if this action was already applied (prevents duplication during recalculation)
      if (
        !forceApply &&
        !(
          sheetAction.action.type === 'chooseFromOptions' &&
          isNewRepeatChoice(sheetAction.action.optionKey)
        ) &&
        !(
          sheetAction.action.type === 'increaseAttribute' &&
          isNewRepeatAttributeIncrease()
        ) &&
        isActionAlreadyApplied(sheetAction.action.type, powerOrAbility.name)
      ) {
        if (sheetAction.action.type === 'setMaxSpacesAttribute') {
          const { attribute } = sheetAction.action;
          sheet.maxSpacesAttribute = attribute;
          sheet.maxSpaces = calculateMaxSpaces(
            sheet.atributos[attribute].value
          );
          return;
        }
        // For chooseFromOptions, re-apply sheetBonuses from the chosen option
        // (sheetBonuses are cleared during recalculation, so they need to be re-added)
        if (sheetAction.action.type === 'chooseFromOptions') {
          const { optionKey, options } = sheetAction.action;
          // Replay das escolhas durante o recálculo (bônus são zerados e
          // precisam ser re-aplicados). Prioriza `optionChoices` (todas as
          // escolhas, incluindo multi-pick e picks acumulados de level-up); cai
          // para o histórico (escolha única, fichas legadas).
          let chosenNames: string[] = [];
          const persisted = sheet.optionChoices?.[optionKey];
          if (persisted && persisted.length > 0) {
            chosenNames = persisted;
          } else {
            const previousChoice = sheet.sheetActionHistory
              .flatMap((entry) => entry.changes)
              .find(
                (change) =>
                  change.type === 'OptionChosen' &&
                  change.optionKey === optionKey
              );
            if (previousChoice && previousChoice.type === 'OptionChosen') {
              chosenNames = [previousChoice.chosenName];
            }
          }
          chosenNames.forEach((name) => {
            const chosenOption = options.find((o) => o.name === name);
            if (chosenOption?.sheetBonuses) {
              sheet.sheetBonuses.push(...chosenOption.sheetBonuses);
            }
            if (chosenOption?.grantedSpells) {
              chosenOption.grantedSpells.forEach((spell) => {
                if (!sheet.spells.some((s) => s.nome === spell.nome)) {
                  sheet.spells.push(spell);
                }
              });
            }
            if (chosenOption?.grantedEquipment) {
              sheet.bag.addEquipment(chosenOption.grantedEquipment);
            }
            if (chosenOption?.grantedPowers) {
              chosenOption.grantedPowers.forEach((power) => {
                if (!sheet.generalPowers.some((p) => p.name === power.name)) {
                  sheet.generalPowers.push(power);
                }
              });
            }
            // Ações da opção: reaplicadas pelo mesmo caminho da aplicação
            // fresca. O dedupe por histórico (`isActionAlreadyApplied`) pula as
            // que já foram concedidas, então isto só recompõe o que o recálculo
            // zerou.
            if (chosenOption?.sheetActions?.length) {
              const [updatedSheet, nestedSubSteps] = applyPower(
                sheet,
                {
                  name: powerOrAbility.name,
                  sheetActions: chosenOption.sheetActions,
                },
                manualSelections
              );
              Object.assign(sheet, updatedSheet);
              subSteps.push(...nestedSubSteps);
            }
            if (chosenOption) {
              mergeOptionEffectsIntoOwner(
                sheet,
                powerOrAbility.name,
                chosenOption.customEffects,
                chosenOption.rolls
              );
            }
          });
        }
        // Já era proficiente: os bônus são zerados no recálculo e voltam aqui
        if (
          sheetAction.action.type === 'addProficiency' &&
          sheetAction.action.bonusesIfOwned &&
          sheet.sheetActionHistory.some(
            (entry) =>
              entry.powerName === powerOrAbility.name &&
              entry.changes.some((c) => c.type === 'ProficiencyAlreadyOwned')
          )
        ) {
          sheet.sheetBonuses.push(...sheetAction.action.bonusesIfOwned);
        }
        // For trainSkillOrBonus, re-apply the +2 bonus if the skill was already trained
        if (sheetAction.action.type === 'trainSkillOrBonus') {
          const previousResult = sheet.sheetActionHistory
            .filter((entry) => entry.powerName === powerOrAbility.name)
            .flatMap((entry) => entry.changes)
            .find((change) => change.type === 'SkillTrainedOrBonused');
          if (
            previousResult &&
            previousResult.type === 'SkillTrainedOrBonused' &&
            previousResult.alreadyTrained
          ) {
            sheet.sheetBonuses.push({
              source: sheetAction.source,
              target: { type: 'Skill', name: previousResult.skill },
              modifier: { type: 'Fixed', value: 2 },
            });
          }
        }
        // For selectFamiliar, re-apply Gato's +2 Furtividade and refresh power text
        // (sheetBonuses are cleared during recalculation, so they need to be re-added)
        if (sheetAction.action.type === 'selectFamiliar') {
          const previousResult = sheet.sheetActionHistory
            .filter((entry) => entry.powerName === powerOrAbility.name)
            .flatMap((entry) => entry.changes)
            .find((change) => change.type === 'FamiliarSelected');
          if (previousResult && previousResult.type === 'FamiliarSelected') {
            const familiar = FAMILIARS[previousResult.familiarKey];
            if (familiar) {
              sheet.sheetBonuses.push(
                ...buildFamiliarSheetBonuses(
                  previousResult.familiarKey,
                  sheet,
                  sheetAction.source
                )
              );
              if (sheet.classPowers) {
                const powerIndex = sheet.classPowers.findIndex(
                  (power) => power.name === 'Familiar'
                );
                if (powerIndex !== -1) {
                  sheet.classPowers[
                    powerIndex
                  ].text = `Você possui um familiar ${familiar.name}. ${familiar.description}`;
                }
              }
            }
          }
        }
        // For selectAnimalTotem, refresh power text (spell already in sheet.spells)
        if (sheetAction.action.type === 'selectAnimalTotem') {
          const previousResult = sheet.sheetActionHistory
            .filter((entry) => entry.powerName === powerOrAbility.name)
            .flatMap((entry) => entry.changes)
            .find((change) => change.type === 'AnimalTotemSelected');
          if (previousResult && previousResult.type === 'AnimalTotemSelected') {
            const totem = ANIMAL_TOTEMS[previousResult.totemKey];
            if (totem && sheet.classPowers) {
              const powerIndex = sheet.classPowers.findIndex(
                (power) => power.name === 'Totem Espiritual'
              );
              if (powerIndex !== -1) {
                sheet.classPowers[
                  powerIndex
                ].text = `Você soma seu bônus de Sabedoria no seu total de pontos de mana. Animal totêmico escolhido: ${totem.name}. ${totem.description}`;
              }
            }
          }
        }
        return;
      }

      if (sheetAction.action.type === 'setMaxSpacesAttribute') {
        const { attribute } = sheetAction.action;
        sheet.maxSpacesAttribute = attribute;
        sheet.maxSpaces = calculateMaxSpaces(sheet.atributos[attribute].value);
        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [{ type: 'MaxSpacesAttributeSet', attribute }],
        });
      } else if (sheetAction.action.type === 'ModifyAttribute') {
        const { attribute, value } = sheetAction.action;
        const newValue = sheet.atributos[attribute].value + value;
        sheet.atributos[attribute].value = newValue;

        subSteps.push({
          name: getSourceName(sheetAction.source),
          value: `+${value} em ${sheetAction.action.attribute}`,
        });
        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [
            { type: 'Attribute', attribute, value: newValue, delta: value },
          ],
        });
      } else if (sheetAction.action.type === 'addProficiency') {
        const { bonusesIfOwned } = sheetAction.action;
        if (
          bonusesIfOwned &&
          sheetAction.action.availableProficiencies.every((prof) =>
            sheet.classe.proficiencias.includes(prof)
          )
        ) {
          sheet.sheetBonuses.push(...bonusesIfOwned);
          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [{ type: 'ProficiencyAlreadyOwned' }],
          });
          return;
        }

        // Ver Proficiência em combat powers e depois remove comment
        let { availableProficiencies } = sheetAction.action;
        if (!sheet.classe.proficiencias.includes(todasProficiencias.MARCIAIS)) {
          availableProficiencies = availableProficiencies.filter(
            (prof) => prof !== todasProficiencias.EXOTICAS
          );
        }

        // Use manual selections if provided, otherwise random
        const pickedProficiencies =
          manualSelections?.proficiencies ||
          pickFromAllowed(
            availableProficiencies,
            sheetAction.action.pick,
            sheet.classe.proficiencias,
            `${powerOrAbility.name}: proficiências`
          );

        sheet.classe.proficiencias.push(...pickedProficiencies);

        // Sem nada escolhido (todas as opções já eram do personagem), não
        // grava histórico: uma entrada com `changes: []` não satisfaz o guard
        // `isActionAlreadyApplied` (que casa por TIPO de change) e faria a ação
        // ser reaplicada — empilhando uma entrada vazia a cada recálculo.
        if (pickedProficiencies.length > 0) {
          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: pickedProficiencies.map((prof) => ({
              type: 'ProficiencyAdded',
              proficiency: prof,
            })),
          });
        }

        pickedProficiencies.forEach((prof) => {
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Proficiência em ${prof}`,
          });
        });
      } else if (sheetAction.action.type === 'learnSkill') {
        // Use manual selections if provided, otherwise random.
        // O ramo manual também precisa deduplicar: o aleatório já é protegido
        // por `pickFromAllowed`, mas uma seleção do assistente pode ter ficado
        // obsoleta (voltar um passo e treinar a mesma perícia pela classe).
        // Ternário, e não `||`: com `||` um filtro que legitimamente devolve
        // `[]` cairia no ramo aleatório.
        const manualSkills = manualSelections?.skills as Skill[] | undefined;
        const pickedSkills = manualSkills
          ? manualSkills.filter((skill) => !sheet.skills.includes(skill))
          : pickFromAllowed(
              sheetAction.action.availableSkills,
              sheetAction.action.pick,
              sheet.skills,
              `${powerOrAbility.name}: perícias`
            );

        sheet.skills.push(...pickedSkills);

        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [
            {
              type: 'SkillsAdded',
              skills: pickedSkills,
            },
          ],
        });

        pickedSkills.forEach((skill) => {
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Aprende a perícia ${skill}`,
          });
        });
      } else if (sheetAction.action.type === 'addSense') {
        if (!sheet.sentidos) sheet.sentidos = [];
        if (!sheet.sentidos.includes(sheetAction.action.sense)) {
          sheet.sentidos.push(sheetAction.action.sense);
          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [{ type: 'SenseAdded', sense: sheetAction.action.sense }],
          });
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Recebe o sentido ${sheetAction.action.sense}`,
          });
        }
      } else if (sheetAction.action.type === 'addEquipment') {
        const { equipment } = sheetAction.action;
        sheet.bag.addEquipment(equipment);

        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [{ type: 'EquipmentAdded', equipment }],
        });

        subSteps.push({
          name: getSourceName(sheetAction.source),
          value: sheetAction.action.description,
        });
      } else if (sheetAction.action.type === 'getGeneralPower') {
        const { availableTypes } = sheetAction.action;
        // Piscina por categoria (ex.: Cosmopolita, "um poder geral qualquer"):
        // resolvida agora pelos suplementos ativos. Passa por
        // `getPowersAllowedByRequirements` porque `pickFromAllowed` NÃO checa
        // pré-requisito — com uma piscina de centenas de poderes, o sorteio cru
        // entregaria poderes que o personagem não pode ter.
        const availablePool = availableTypes
          ? getPowersAllowedByRequirements(sheet).filter((power) =>
              availableTypes.includes(power.type)
            )
          : sheetAction.action.availablePowers;

        // Use manual selections if provided, otherwise random
        const pickedPowers =
          manualSelections?.powers ||
          pickFromAllowed(
            availablePool,
            sheetAction.action.pick,
            sheet.generalPowers,
            `${powerOrAbility.name}: poderes`
          );

        sheet.generalPowers.push(...pickedPowers);

        // Mesmo motivo do `addProficiency` acima: histórico sem changes não
        // segura o guard de idempotência e cresceria a cada recálculo.
        if (pickedPowers.length > 0) {
          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: pickedPowers.map((power) => ({
              type: 'PowerAdded',
              powerName: power.name,
            })),
          });
        }

        pickedPowers.forEach((power) => {
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Recebe o poder geral ${power.name}`,
          });

          // Apply the picked power's sheetActions (e.g., learnSpell in Prática Arcana)
          // Pass the same manual selections so nested requirements (spells) are honored
          if (power.sheetActions && power.sheetActions.length > 0) {
            subSteps.push(...applyGrantedPower(power));
          }
        });
      } else if (sheetAction.action.type === 'learnSpell') {
        const { customAttribute, skipIfKnown } = sheetAction.action;
        const isUnknown = (spell: Spell) =>
          !sheet.spells.some((existing) => existing.nome === spell.nome);
        let learnedSpells: Spell[];

        if (manualSelections?.spells && manualSelections.spells.length > 0) {
          // Use manual selections
          learnedSpells = skipIfKnown
            ? manualSelections.spells.filter(isUnknown)
            : manualSelections.spells;

          // Add to sheet.spells if not already present
          // Apply customAttribute if defined (e.g., Sabedoria for Golem Desperto Sagrada)
          learnedSpells.forEach((spell) => {
            if (
              !sheet.spells.some((existing) => existing.nome === spell.nome)
            ) {
              const spellToAdd = customAttribute
                ? {
                    ...spell,
                    customKeyAttr: customAttribute,
                  }
                : spell;
              sheet.spells.push(spellToAdd);
            }
          });
        } else {
          // Fall back to random selection
          learnedSpells = addOrCheapenRandomSpells(
            sheet,
            subSteps,
            skipIfKnown
              ? sheetAction.action.availableSpells.filter(isUnknown)
              : sheetAction.action.availableSpells,
            getSourceName(sheetAction.source),
            sheetAction.action.customAttribute ||
              sheet.classe.spellPath?.keyAttribute ||
              Atributo.INTELIGENCIA,
            sheetAction.action.pick
          );
        }

        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [
            {
              type: 'SpellsLearned',
              spellNames: learnedSpells.map((spell) => spell.nome),
            },
          ],
        });
      } else if (sheetAction.action.type === 'learnAnySpellFromHighestCircle') {
        const highestCircle = Math.min(
          getHighestSpellCircle(sheet, sheetAction.action.allowedType) || 1,
          sheetAction.action.maxCircle ?? Infinity
        );

        let allSpellsOfCircle: Spell[] = [];
        for (let circle = 1; circle <= highestCircle; circle += 1) {
          if (sheetAction.action.allowedType === 'Arcane') {
            allSpellsOfCircle.push(...getArcaneSpellsOfCircle(circle));
          } else if (sheetAction.action.allowedType === 'Divine') {
            allSpellsOfCircle.push(...getSpellsOfCircle(circle));
          } else {
            // Both - combina arcanas e divinas
            allSpellsOfCircle.push(...getArcaneSpellsOfCircle(circle));
            allSpellsOfCircle.push(...getSpellsOfCircle(circle));
          }
        }

        // Remove duplicatas
        allSpellsOfCircle = allSpellsOfCircle.filter(
          (spell, index, array) =>
            array.findIndex((s) => s.nome === spell.nome) === index
        );

        const allowedSchools = resolveActionSchools(
          sheet,
          sheetAction.action.schools,
          sheetAction.action.schoolsFromClass
        );
        const availableSpells = allSpellsOfCircle.filter((spell) => {
          if (allowedSchools.length === 0) return true;
          return allowedSchools.includes(spell.school);
        });

        let learnedSpells: Spell[];

        if (manualSelections?.spells && manualSelections.spells.length > 0) {
          // Use manual selections
          learnedSpells = manualSelections.spells;

          // Add to sheet.spells if not already present
          learnedSpells.forEach((spell) => {
            if (
              !sheet.spells.some((existing) => existing.nome === spell.nome)
            ) {
              sheet.spells.push(spell);
            }
          });
        } else {
          // Fall back to random selection
          learnedSpells = addOrCheapenRandomSpells(
            sheet,
            subSteps,
            availableSpells,
            getSourceName(sheetAction.source),
            sheet.classe.spellPath?.keyAttribute || Atributo.INTELIGENCIA,
            sheetAction.action.pick
          );
        }

        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [
            {
              type: 'SpellsLearned',
              spellNames: learnedSpells.map((spell) => spell.nome),
            },
          ],
        });
      } else if (sheetAction.action.type === 'increaseAttribute') {
        const incValue = sheetAction.action.value ?? 1;
        const oncePerTier = sheetAction.action.oncePerTier !== false;
        const { optionKey, allowedAttributes, allowRepeats } =
          sheetAction.action;
        const picks = sheetAction.action.pick ?? 1;
        // 1×/patamar (opcional): exclui atributos já aumentados no patamar.
        const usedAttributes = oncePerTier
          ? getAttributeIncreasesInSamePlateau(sheet)
          : [];
        // `allowedAttributes` restringe o pool ("3 pontos em Força, Destreza
        // ou Constituição"). Ausente = todos os atributos.
        const pool = allowedAttributes ?? Object.values(Atributo);
        // Aumentos já aplicados por ESTA ação, para os `pick` não repetirem o
        // mesmo atributo quando `allowRepeats` é falso.
        const chosenHere: Atributo[] = [];
        const availableAttributes = pool.filter(
          (attr) => !usedAttributes.includes(attr)
        );

        // Pick first attributes higher on the priority list
        const [firstPriorityAttribute] = (
          sheet.classe.attrPriority ?? []
        ).filter((attr) => availableAttributes.includes(attr));

        let targetAttribute: Atributo | undefined;
        const persisted = optionKey
          ? sheet.optionChoices?.[optionKey]?.[0]
          : undefined;

        // Escolha manual: com um ponto só, o editor de poderes acumula uma
        // escolha por instância nova do poder repetido (`mergeSelections`), e
        // cada instância fica com a primeira que ainda cabe — as já aplicadas
        // contam como usadas no patamar. Com vários pontos, valem os `picks`
        // últimos (a aplicação mais recente) e o índice é o ponto. Em ambos os
        // casos a escolha precisa caber no pool permitido: o jogador não pode
        // pôr em Carisma um ponto que a regra manda pôr em Força, Destreza ou
        // Constituição.
        const manualPicks = (
          picks === 1
            ? manualSelections?.attributes
            : manualSelections?.attributes?.slice(-picks)
        ) as Atributo[] | undefined;
        const manualTarget =
          picks === 1
            ? manualPicks?.find((attr) => availableAttributes.includes(attr))
            : manualPicks?.[0];

        // Prioridade: escolha manual → escolha persistida (replay) → prioridade
        // de classe → aleatório entre os disponíveis.
        if (manualTarget && availableAttributes.includes(manualTarget)) {
          targetAttribute = manualTarget;
        } else if (persisted) {
          targetAttribute = persisted as Atributo;
        } else if (firstPriorityAttribute) {
          targetAttribute = firstPriorityAttribute;
        } else if (availableAttributes.length > 0) {
          // If no priority attributes available, pick any from available
          targetAttribute = getRandomItemFromArray(
            availableAttributes,
            `${powerOrAbility.name}: atributo`
          );
        }

        // Perícias escolhidas para os aumentos de Inteligência desta ação,
        // consumidas na ordem em que os aumentos acontecem.
        const manualIntelligenceSkills = (
          (manualSelections?.intelligenceSkills ?? []) as Skill[]
        ).slice();

        // Aumentar a Inteligência (de forma permanente) treina perícias novas
        // (JdA, "Escolhendo Perícias"). Elas entram na MESMA entrada de
        // histórico do aumento, para sair junto quando o poder é removido ou o
        // nível é revertido.
        const increaseAttributeValue = (
          attribute: Atributo
        ): SheetActionReceipt[] => {
          const before = sheet.atributos[attribute].value;
          sheet.atributos[attribute].value += incValue;
          const changes: SheetActionReceipt[] = [
            {
              type: 'AttributeIncreasedByAumentoDeAtributo',
              attribute,
              plateau: getCurrentPlateau(sheet),
              // Aumentos sem a restrição (ex.: Aspirante a Herói) não podem
              // bloquear o atributo para o Aumento de Atributo do patamar.
              oncePerTier,
            },
          ];
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Aumenta o atributo ${attribute} por +${incValue}`,
          });

          if (attribute !== Atributo.INTELIGENCIA) return changes;
          const skillCount = getIntelligenceIncreaseSkillCount(
            before,
            incValue
          );
          if (skillCount <= 0) return changes;

          const options = getIntelligenceSkillOptions(sheet.skills);
          const manual = manualIntelligenceSkills
            .splice(0, skillCount)
            .filter((skill) => !sheet.skills.includes(skill));
          const skills = [
            ...manual,
            ...pickFromAllowed(
              options.filter((skill) => !manual.includes(skill)),
              skillCount - manual.length,
              [],
              `${powerOrAbility.name}: perícias do aumento de Inteligência`
            ),
          ];
          if (skills.length === 0) return changes;

          sheet.skills.push(...skills);
          changes.push({ type: 'SkillsAdded', skills });
          skills.forEach((skill) => {
            subSteps.push({
              name: getSourceName(sheetAction.source),
              value: `Aprende a perícia ${skill} (aumento de Inteligência)`,
            });
          });
          return changes;
        };

        // Only apply if we found a valid target attribute
        if (targetAttribute && sheet.atributos[targetAttribute]) {
          chosenHere.push(targetAttribute);
          const firstChanges = increaseAttributeValue(targetAttribute);

          // Persiste a escolha (homebrew com optionKey) para o replay no recalc.
          if (optionKey) {
            sheet.optionChoices = {
              ...(sheet.optionChoices || {}),
              [optionKey]: [targetAttribute],
            };
          }

          // Todos os pontos da ação vão para UMA entrada de histórico. Com
          // `allowRepeats` ("3 pontos para distribuir como quiser"), dois pontos
          // no mesmo atributo gerariam entradas idênticas, e o
          // `deduplicateHistory` do recálculo descartava uma delas: o atributo
          // ficava certo, mas reverter o nível devolvia um ponto a menos.
          const actionChanges = [...firstChanges];

          // Pontos restantes da mesma ação (ex.: "3 pontos para distribuir").
          for (let pickIndex = 1; pickIndex < picks; pickIndex += 1) {
            const remaining = availableAttributes.filter(
              (attr) => allowRepeats || !chosenHere.includes(attr)
            );
            if (remaining.length === 0) break;

            const manual = manualPicks?.[pickIndex];
            const next =
              manual && remaining.includes(manual)
                ? manual
                : (sheet.classe.attrPriority ?? []).find((attr) =>
                    remaining.includes(attr)
                  ) ??
                  getRandomItemFromArray(
                    remaining,
                    `${powerOrAbility.name}: atributo`
                  );

            chosenHere.push(next);
            actionChanges.push(...increaseAttributeValue(next));
          }

          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: actionChanges,
          });
        } else {
          // Skip this attribute increase if no valid target found
          // eslint-disable-next-line no-console
          console.warn(
            `No valid attribute found for increase in plateau ${getCurrentPlateau(
              sheet
            )}`
          );
          // Skip adding to history or substeps when no valid attribute found
        }
      } else if (sheetAction.action.type === 'selectFamiliar') {
        // Get all available familiars
        const availableFamiliars = FAMILIAR_NAMES;

        let selectedFamiliar: string;

        // Use manual selection if provided, otherwise try to recover from power text
        // (migration for legacy sheets without FamiliarSelected history), else random.
        if (
          manualSelections?.familiars &&
          manualSelections.familiars.length > 0
        ) {
          [selectedFamiliar] = manualSelections.familiars;
        } else {
          let extracted: string | undefined;
          if (sheet.classPowers) {
            const existingPower = sheet.classPowers.find(
              (p) => p.name === 'Familiar'
            );
            if (existingPower?.text) {
              const lowerText = existingPower.text.toLowerCase();
              const matchedEntry = Object.entries(FAMILIARS).find(([, f]) =>
                lowerText.includes(`familiar ${f.name.toLowerCase()}.`)
              );
              if (matchedEntry) [extracted] = matchedEntry;
            }
          }
          selectedFamiliar =
            extracted ?? getRandomItemFromArray(availableFamiliars, 'Familiar');
        }

        // Get familiar data
        const familiar = FAMILIARS[selectedFamiliar];

        // Aplica os bônus mecânicos do familiar selecionado (Gato/Sapo/Rato).
        // Com o premium, o do Familiar do Arcanista sai daqui e vem do
        // parceiro (`stripPartnerOwnedBonuses`, no recálculo).
        sheet.sheetBonuses.push(
          ...buildFamiliarSheetBonuses(
            selectedFamiliar,
            sheet,
            sheetAction.source
          )
        );

        // Update power text to show selected familiar
        if (sheet.classPowers) {
          const powerIndex = sheet.classPowers.findIndex(
            (power) => power.name === 'Familiar'
          );
          if (powerIndex !== -1) {
            sheet.classPowers[
              powerIndex
            ].text = `Você possui um familiar ${familiar.name}. ${familiar.description}`;
          }
        }

        subSteps.push({
          name: getSourceName(sheetAction.source),
          value: `Familiar selecionado: ${familiar.name}`,
        });

        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [
            { type: 'FamiliarSelected', familiarKey: selectedFamiliar },
          ],
        });
      } else if (sheetAction.action.type === 'selectAnimalTotem') {
        // Get all available totems
        const availableTotems = ANIMAL_TOTEM_NAMES;
        let selectedTotem: string;

        // Use manual selection if provided, otherwise try to recover from power text
        // (migration for legacy sheets without AnimalTotemSelected history), else random.
        if (
          manualSelections?.animalTotems &&
          manualSelections.animalTotems.length > 0
        ) {
          [selectedTotem] = manualSelections.animalTotems;
        } else {
          let extracted: string | undefined;
          if (sheet.classPowers) {
            const existingPower = sheet.classPowers.find(
              (p) => p.name === 'Totem Espiritual'
            );
            if (existingPower?.text) {
              const lowerText = existingPower.text.toLowerCase();
              const matchedEntry = Object.entries(ANIMAL_TOTEMS).find(([, t]) =>
                lowerText.includes(`escolhido: ${t.name.toLowerCase()}.`)
              );
              if (matchedEntry) [extracted] = matchedEntry;
            }
          }
          selectedTotem =
            extracted ??
            getRandomItemFromArray(availableTotems, 'Totem espiritual');
        }

        // Get totem data
        const totem = ANIMAL_TOTEMS[selectedTotem];

        // Learn the spell associated with the totem (all totem spells are 1st circle)
        const spellToLearn = Object.values(spellsCircle1).find(
          (spell) => spell.nome === totem.spellName
        );
        if (spellToLearn) {
          // Set spell attribute to Sabedoria as per Totem Espiritual power
          const spellWithAttribute = { ...spellToLearn };
          spellWithAttribute.customKeyAttr = Atributo.SABEDORIA;
          sheet.spells.push(spellWithAttribute);

          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Aprendeu a magia: ${spellToLearn.nome}`,
          });
        }

        // Update power text to show selected totem
        if (sheet.classPowers) {
          const powerIndex = sheet.classPowers.findIndex(
            (power) => power.name === 'Totem Espiritual'
          );
          if (powerIndex !== -1) {
            sheet.classPowers[
              powerIndex
            ].text = `Você soma seu bônus de Sabedoria no seu total de pontos de mana. Animal totêmico escolhido: ${totem.name}. ${totem.description}`;
          }
        }

        subSteps.push({
          name: getSourceName(sheetAction.source),
          value: `Animal totêmico selecionado: ${totem.name}`,
        });

        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [
            {
              type: 'AnimalTotemSelected',
              totemKey: selectedTotem,
              spellName: spellToLearn?.nome ?? '',
            },
          ],
        });
      } else if (sheetAction.action.type === 'addTruqueMagicSpells') {
        // Add the three truque magic spells
        const originalSpells = [
          spellsCircle1.explosaoDeChamas,
          spellsCircle1.hipnotismo,
          spellsCircle1.quedaSuave,
        ];

        originalSpells.forEach((spell) => {
          const truqueSpell = createTruqueSpell(spell);
          sheet.spells.push(truqueSpell);
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Adicionando ${truqueSpell.nome} à sua lista de magias.`,
          });
        });
      } else if (sheetAction.action.type === 'addVozCivilizacaoSpell') {
        // Add the Compreensão spell with always active effect
        const compreensaoSpell = spellsCircle1.compreensao;
        const alwaysActiveSpell = createAlwaysActiveSpell(compreensaoSpell);
        sheet.spells.push(alwaysActiveSpell);
        subSteps.push({
          name: getSourceName(sheetAction.source),
          value: `Adicionando ${alwaysActiveSpell.nome} à sua lista de magias.`,
        });
      } else if (sheetAction.action.type === 'markTrainedSkills') {
        // Marca perícias JÁ treinadas (ex.: Especialista do Ladino). Não
        // concede treinamento nem bônus — é registro para o uso do poder, por
        // isso não emite `sheetBonuses`.
        const { pickByAttribute, min } = sheetAction.action;

        const attributeMod = sheet.atributos[pickByAttribute]?.value ?? 0;
        const pick = Math.max(min, attributeMod);

        const trainedSkills = sheet.skills ?? [];
        const manualSkills = (manualSelections?.skills ?? []).filter((skill) =>
          trainedSkills.includes(skill as Skill)
        ) as Skill[];

        const chosenSkills =
          manualSkills.length > 0
            ? manualSkills.slice(0, pick)
            : pickFromArray(
                trainedSkills,
                Math.min(pick, trainedSkills.length),
                `${powerOrAbility.name}: perícias treinadas`
              );

        if (chosenSkills.length > 0) {
          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [{ type: 'TrainedSkillsMarked', skills: chosenSkills }],
          });

          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Perícias escolhidas: ${chosenSkills.join(', ')}`,
          });
        }
      } else if (sheetAction.action.type === 'learnClassAbility') {
        const { availableClasses: classNames, level } = sheetAction.action;

        // `availableClasses` lista FAMÍLIAS de classe: uma variante entra pela
        // base (Necromante pela entrada 'Arcanista'), porque ela redefine o
        // array `abilities` inteiro e portanto tem habilidades de 1º nível
        // próprias — não é uma repetição da base.
        const isEligible = (cls: ClassDescription) =>
          classNames.includes(getClassFamilyName(cls)) &&
          // "uma classe que não seja a sua" — a família inteira conta como a
          // sua, nos dois sentidos (Guerreiro não pega do Inovador nem vice-versa)
          !isSameClassFamily(sheet.classe, cls) &&
          cls.abilities.some((ability) => ability.nivel === level);

        // Sorteio automático: só o livro básico. Uma ficha gerada
        // aleatoriamente não deve receber conteúdo de suplemento que o usuário
        // não ativou.
        const randomPool = dataRegistry
          .getClassesBySupplements([SupplementId.TORMENTA20_CORE])
          .filter(isEligible);

        // Escolha manual: resolvida contra todos os suplementos — o assistente
        // já filtrou pelos suplementos ativos do usuário antes de gravá-la.
        const manualSelection = manualSelections?.classAbilities?.[0];
        // `abilityName` vazio = o jogador escolheu a classe no assistente mas
        // ainda não a habilidade; trata como "sem escolha manual".
        const manuallyPickedClass = manualSelection?.abilityName
          ? dataRegistry
              .getClassesBySupplements(Object.values(SupplementId))
              .filter(isEligible)
              .find((cls) => cls.name === manualSelection.className)
          : undefined;

        const selectedClass =
          manuallyPickedClass ??
          (randomPool.length > 0
            ? getRandomItemFromArray(
                randomPool,
                `${powerOrAbility.name}: classe da habilidade`
              )
            : undefined);

        // Get abilities of the specified level
        const levelAbilities =
          selectedClass?.abilities.filter(
            (ability) => ability.nivel === level
          ) ?? [];

        if (selectedClass && levelAbilities.length > 0) {
          const selectedAbility = manuallyPickedClass
            ? levelAbilities.find(
                (ability) => ability.name === manualSelection?.abilityName
              ) ??
              getRandomItemFromArray(
                levelAbilities,
                `${powerOrAbility.name}: habilidade de classe`
              )
            : getRandomItemFromArray(
                levelAbilities,
                `${powerOrAbility.name}: habilidade de classe`
              );

          // Add the ability to classPowers array
          if (!sheet.classPowers) {
            sheet.classPowers = [];
          }

          const composedName = composeLearnedAbilityName(
            selectedAbility.name,
            selectedClass.name
          );

          // Ressalva do livro: ao escolher a habilidade "Magias" você recebe
          // +1 PM, mas NÃO soma o atributo-chave dela no total de PM. Os
          // sheetBonuses originais da habilidade fazem exatamente o contrário
          // (target PM com o atributo-chave), então são substituídos.
          const isMagiasAbility = selectedAbility.name === 'Magias';
          const learnedBonuses: SheetBonus[] = isMagiasAbility
            ? [
                {
                  source: { type: 'power', name: composedName },
                  target: { type: 'PM' },
                  modifier: { type: 'Fixed', value: 1 },
                },
              ]
            : // "como se tivesse 1 nível naquela classe": `{classLevel}` e
              // `capBy: 'classLevel'` (Insolência, Tanga de Peles) resolvem
              // para 1, não para o nível do personagem.
              (selectedAbility.sheetBonuses ?? []).map((bonus) =>
                bonus.source.type === 'power'
                  ? {
                      ...bonus,
                      source: {
                        ...bonus.source,
                        className: selectedClass.name,
                        fixedClassLevel: LEARNED_CLASS_ABILITY_LEVEL,
                      },
                    }
                  : bonus
              );

          // Convert ClassAbility to ClassPower format and add to classPowers
          sheet.classPowers.push({
            name: composedName,
            text: selectedAbility.text,
            sheetActions: selectedAbility.sheetActions,
            sheetBonuses: learnedBonuses,
            rolls: selectedAbility.rolls,
          });

          // Apply sheetBonuses from the learned ability
          sheet.sheetBonuses.push(...learnedBonuses);

          // A habilidade aprendida pode ter escolha própria (ex.: Especialista
          // do Ladino pede perícias). Aplica recursivamente, como o Futura
          // Lenda faz com o poder de classe escolhido. As sub-escolhas vêm no
          // MESMO `manualSelections` — o assistente as grava na entrada do
          // poder de origem, não numa entrada separada.
          if (selectedAbility.sheetActions?.length) {
            const [updatedSheet, abilitySubSteps] = applyPower(
              sheet,
              {
                name: composedName,
                sheetActions: selectedAbility.sheetActions,
                sheetBonuses: [],
              },
              manualSelections
            );
            Object.assign(sheet, updatedSheet);
            abilitySubSteps.forEach((subStep) => {
              subSteps.push({
                name: subStep.name || composedName,
                value: subStep.value,
              });
            });
          }

          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [
              {
                type: 'ClassAbilityLearned',
                className: selectedClass.name,
                abilityName: selectedAbility.name,
              },
            ],
          });

          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Aprendeu ${selectedAbility.name} de ${selectedClass.name}`,
          });

          // Melhor Amigo do Treinador: a habilidade não tem sheetActions — o
          // companheiro nasce aqui, no nível de treinador 1. O assistente
          // sobrescreve com as escolhas do jogador em `generateEmptySheet`.
          if (
            selectedClass.name === 'Treinador' &&
            selectedAbility.name === 'Melhor Amigo' &&
            !sheet.companions?.length
          ) {
            sheet.companions = [
              generateRandomCompanion(
                LEARNED_CLASS_ABILITY_LEVEL,
                sheet.atributos[Atributo.CARISMA]?.value ?? 0
              ),
            ];
          }

          if (isMagiasAbility) {
            subSteps.push({
              name: getSourceName(sheetAction.source),
              value:
                'Você recebe +1 PM e aprende uma única magia (sem somar o atributo-chave no total de PM). Escolha a magia manualmente na aba de Magias.',
            });
          }
        }
      } else if (sheetAction.action.type === 'buildGolpePessoal') {
        // Usa o build montado pelo usuário no assistente, se houver;
        // senão gera um Golpe Pessoal aleatório (geração automática de ficha).
        const golpePessoalBuild =
          manualSelections?.golpePessoalBuild ??
          generateRandomGolpePessoal(sheet);

        // Mapa de efeitos incluindo todos os suplementos. O build já foi
        // escolhido/validado, então efeitos de suplemento (ex.: Sequencial,
        // Sifão) precisam ser encontrados aqui para aparecerem na descrição.
        const golpePessoalEffects =
          dataRegistry.getGolpePessoalEffectsBySupplements(
            Object.values(SupplementId)
          );

        // Store the build in the power's description
        const golpePessoalPower = sheet.classPowers?.find(
          (p) => p.name === 'Golpe Pessoal'
        );
        if (golpePessoalPower) {
          // Update name to include weapon
          golpePessoalPower.name = `Golpe Pessoal (${golpePessoalBuild.weapon})`;

          // Create detailed description with effect descriptions
          const effectDescriptions = golpePessoalBuild.effects
            .map((effectData) => {
              const effectKey = resolveGolpePessoalEffectKey(
                effectData.effectName,
                golpePessoalEffects
              );
              if (!effectKey) return '';

              const effect = golpePessoalEffects[effectKey];
              let desc = `• ${effect.name}: ${effect.description}`;
              if (effectData.repeats > 1) {
                desc += ` (${effectData.repeats}x)`;
              }
              if (effectData.choices && effectData.choices.length > 0) {
                desc += ` [${effectData.choices.join(', ')}]`;
              }
              return desc;
            })
            .join('\n');

          // Recalcula o custo pelos valores atuais dos efeitos, para que builds
          // salvos com custos antigos sejam corrigidos.
          const totalCost = calculateGolpePessoalCost(
            golpePessoalBuild.effects,
            golpePessoalEffects
          );

          golpePessoalPower.text = `${effectDescriptions}\n\n💠 Custo Total: ${totalCost} PM`;
        }

        subSteps.push({
          name: getSourceName(sheetAction.source),
          value: `Golpe Pessoal criado com ${golpePessoalBuild.weapon}`,
        });
      } else if (sheetAction.action.type === 'special') {
        let currentSteps: SubStep[];
        if (sheetAction.action.specialAction === 'humanoVersatil') {
          currentSteps = applyHumanoVersatil(sheet, manualSelections);
        } else if (sheetAction.action.specialAction === 'lefouDeformidade') {
          currentSteps = applyLefouDeformidade(sheet, manualSelections);
        } else if (
          sheetAction.action.specialAction === 'osteonMemoriaPostuma'
        ) {
          currentSteps = applyOsteonMemoriaPostuma(sheet, manualSelections);
        } else if (
          sheetAction.action.specialAction === 'yidishanNaturezaOrganica'
        ) {
          currentSteps = applyYidishanNaturezaOrganica(sheet, manualSelections);
        } else if (sheetAction.action.specialAction === 'moreauSapiencia') {
          currentSteps = applyMoreauSapiencia(sheet);
        } else if (
          sheetAction.action.specialAction === 'moreauEspertezaVulpina'
        ) {
          // Habilidade migrada para `sheetBonuses`/`PickSkill`. Este ramo só
          // atende ficha antiga, cuja cópia embutida da habilidade ainda tem a
          // ação `special` — sem ele, o `throw` do `else` final quebraria todo
          // recálculo de Moreau-Raposa salvo.
          currentSteps = applyMoreauEspertezaVulpina(sheet);
        } else if (
          sheetAction.action.specialAction === 'fradeAutoridadeEclesiastica'
        ) {
          currentSteps = applyFradeAutoridadeEclesiastica(sheet);
        } else if (
          sheetAction.action.specialAction === 'meioElfoAmbicaoHerdada'
        ) {
          currentSteps = applyMeioElfoAmbicaoHerdada(sheet, manualSelections);
        } else if (
          sheetAction.action.specialAction === 'qareenResistenciaElemental'
        ) {
          currentSteps = applyQareenResistenciaElemental(sheet);
        } else if (
          sheetAction.action.specialAction === 'almaLivreSelectClass'
        ) {
          currentSteps = applyAlmaLivreSelectClass(sheet, manualSelections);
        } else if (
          sheetAction.action.specialAction === 'diferentaoSelectClassPower'
        ) {
          currentSteps = applyDiferentaoSelectClassPower(
            sheet,
            manualSelections
          );
        } else if (sheetAction.action.specialAction === 'teurgistaMistico') {
          currentSteps = applyTeurgistaMistico(sheet);
        } else if (sheetAction.action.specialAction === 'mashinChassi') {
          currentSteps = applyMashinChassi(sheet, manualSelections);
        } else {
          throw new Error(
            `Ação especial não implementada: ${JSON.stringify(sheetAction)}`
          );
        }

        subSteps.push(...currentSteps);
      } else if (sheetAction.action.type === 'getClassPower') {
        const {
          minLevel = 2,
          levelSource = 'fixed',
          fromClasses,
        } = sheetAction.action;
        // 'sheet' avalia no nível atual (poder re-escolhido a cada aventura,
        // ex.: Citadino Abastado; ou "como um guerreiro de nível igual ao
        // seu"); 'fixed' congela em `minLevel` para render a mesma lista em
        // qualquer recálculo (Futura Lenda, Cosmopolita).
        const effectiveLevel = levelSource === 'sheet' ? sheet.nivel : minLevel;

        // Filter class powers by minimum level and requirements
        const availablePowers = getFuturaLendaClassPowers(
          sheet,
          effectiveLevel,
          { fromClasses }
        );

        if (availablePowers.length === 0) {
          // Sem catálogo resolvível (classe homebrew/variante de suplemento
          // desativado) ou nenhum poder elegível: registrar e seguir. Lançar
          // aqui quebraria o recálculo inteiro da ficha, que não tem try/catch.
          // Não gravamos no sheetActionHistory de propósito — assim a concessão
          // volta a ser aplicada quando o suplemento/classe retornar.
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Nenhum poder de classe elegível (nível ${effectiveLevel})`,
          });
        } else {
          // Select power (manual or random)
          let selectedPower: ClassPower;
          if (manualSelections?.powers && manualSelections.powers.length > 0) {
            const manualPower = manualSelections.powers[0];
            selectedPower =
              availablePowers.find((p) => p.name === manualPower.name) ||
              getRandomItemFromArray(
                availablePowers,
                `${powerOrAbility.name}: poder de classe`
              );
          } else {
            selectedPower = getRandomItemFromArray(
              availablePowers,
              `${powerOrAbility.name}: poder de classe`
            );
          }

          // Add power to classPowers array
          if (!sheet.classPowers) {
            sheet.classPowers = [];
          }
          sheet.classPowers.push(selectedPower);

          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Poder de classe adquirido: ${selectedPower.name}`,
          });

          // Apply the selected power's sheetActions and sheetBonuses
          if (selectedPower.sheetActions || selectedPower.sheetBonuses) {
            const powerSubSteps = applyGrantedPower(selectedPower);
            // Add substeps from the power application with proper context
            powerSubSteps.forEach((subStep) => {
              subSteps.push({
                name: subStep.name || selectedPower.name,
                value: subStep.value,
              });
            });
          }

          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [
              {
                type: 'ClassPowerAdded',
                powerName: selectedPower.name,
              },
            ],
          });
        }
      } else if (sheetAction.action.type === 'grantSpecificClassAbility') {
        const { abilityName, fromClass } = sheetAction.action;
        const sourceClass = findClassDescription(fromClass, undefined);
        const ability = sourceClass?.abilities.find(
          (entry) => entry.name === abilityName
        );

        if (!ability) {
          throw new Error(
            `Habilidade "${abilityName}" não encontrada na classe ${fromClass}`
          );
        }

        // Entra como PODER de classe, e não em `classe.abilities`: aquele array
        // é reconstruído da descrição da classe a cada recálculo, e a
        // concessão sumiria. Mesmo caminho de `learnClassAbility`.
        const composedName = `${ability.name} (${fromClass})`;
        if (!sheet.classPowers) sheet.classPowers = [];

        const alreadyHasAbility = sheet.classPowers.some(
          (entry) => entry.name === composedName
        );
        if (!alreadyHasAbility) {
          const grantedBonuses = ability.sheetBonuses ?? [];
          sheet.classPowers.push({
            name: composedName,
            text: ability.text,
            sheetActions: ability.sheetActions,
            sheetBonuses: grantedBonuses,
            rolls: ability.rolls,
          });
          sheet.sheetBonuses.push(...grantedBonuses);

          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Habilidade concedida: ${composedName}`,
          });

          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [
              {
                type: 'ClassAbilityLearned',
                className: fromClass,
                abilityName,
              },
            ],
          });
        }
      } else if (sheetAction.action.type === 'grantSpecificClassPower') {
        const { powerName: targetPowerName, fromClass } = sheetAction.action;

        // Multiclasse: o poder concedido pertence à classe que concedeu a
        // habilidade (`sourceClassName`), que não é necessariamente a classe
        // primária da ficha — ex.: Alquimista 2 concede "Alquimista Iniciado"
        // numa ficha cuja `sheet.classe` é Ladino.
        const { sourceClassName } = powerOrAbility;
        // `fromClass` tem precedência: é a declaração explícita de que o poder
        // vem de outra classe (Vassalo → poderes de Cavaleiro).
        const ownerClassName =
          fromClass ?? sourceClassName ?? sheet.classe.name;
        const isForeignClass = ownerClassName !== sheet.classe.name;

        let targetPower = isForeignClass
          ? undefined
          : sheet.classe.powers.find((p) => p.name === targetPowerName);

        // Fallback: o catálogo `classe.powers` pode estar vazio em fichas
        // carregadas (stripSheetForStorage zera os poderes e rehydrateSheet só
        // os restaura se a variante for resolvida). Buscar no catálogo completo
        // da classe antes de falhar.
        if (!targetPower) {
          const ownerSubname = isForeignClass
            ? sheet.classLevels?.find((cl) => cl.className === ownerClassName)
                ?.classSubname
            : sheet.classe.subname;
          const fullClass = findClassDescription(ownerClassName, ownerSubname);
          targetPower = fullClass?.powers.find(
            (p) => p.name === targetPowerName
          );
        }

        if (!targetPower) {
          throw new Error(
            `Poder de classe "${targetPowerName}" não encontrado na classe ${ownerClassName}`
          );
        }

        // Only add if not already present
        if (!sheet.classPowers) {
          sheet.classPowers = [];
        }
        const alreadyHas = sheet.classPowers.some(
          (p) => p.name === targetPowerName
        );
        if (!alreadyHas) {
          sheet.classPowers.push(targetPower);

          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Poder de classe concedido: ${targetPower.name}`,
          });

          // Apply the power's sheetActions and sheetBonuses
          if (targetPower.sheetActions || targetPower.sheetBonuses) {
            const [updatedSheet, powerSubSteps] = applyPower(
              sheet,
              targetPower,
              manualSelections
            );
            Object.assign(sheet, updatedSheet);
            powerSubSteps.forEach((subStep) => {
              subSteps.push({
                name: subStep.name || targetPower.name,
                value: subStep.value,
              });
            });
          }

          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [
              {
                type: 'ClassPowerAdded',
                powerName: targetPower.name,
              },
            ],
          });
        }
      } else if (sheetAction.action.type === 'addAlchemyItems') {
        const { budget, count } = sheetAction.action;
        let selectedItems: Equipment[];

        if (
          manualSelections?.alchemyItems &&
          manualSelections.alchemyItems.length > 0
        ) {
          // Use manual selections from wizard
          selectedItems = manualSelections.alchemyItems;
        } else {
          // Select random alchemy items within budget
          const affordableItems = alchemyItems.filter(
            (item) => item.preco !== undefined && item.preco <= budget
          );

          selectedItems = [];
          let remainingBudget = budget;
          let itemsLeft = count;

          while (itemsLeft > 0 && affordableItems.length > 0) {
            const maxPrice = remainingBudget;
            const withinBudget = affordableItems.filter(
              (item) => (item.preco || 0) <= maxPrice
            );
            if (withinBudget.length === 0) break;

            const item = getRandomItemFromArray(
              withinBudget,
              `${powerOrAbility.name}: item alquímico`
            );
            selectedItems.push(item);
            remainingBudget -= item.preco || 0;
            itemsLeft -= 1;
          }
        }

        // Add "Instrumentos de Alquimista Aprimorados" automatically
        const instrumentos: Equipment = {
          nome: 'Instrumentos de Alquimista Aprimorados',
          group: 'Item Geral',
          spaces: 1,
        };
        sheet.bag.addEquipment({ 'Item Geral': [instrumentos] });

        if (selectedItems.length > 0) {
          const totalCost = selectedItems.reduce(
            (sum, item) => sum + (item.preco || 0),
            0
          );
          // Empilha os repetidos: a seleção é uma lista com repetição da
          // MESMA referência do catálogo, e N entradas idênticas na mochila
          // acabavam compartilhando um único id.
          const equipment: Partial<BagEquipments> = {
            Alquimía: stackByName(selectedItems),
          };
          sheet.bag.addEquipment(equipment);

          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [{ type: 'EquipmentAdded', equipment }],
          });

          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `${selectedItems.length} itens alquímicos adicionados (T$ ${totalCost})`,
          });
        }
      } else if (sheetAction.action.type === 'chooseFromOptions') {
        const {
          optionKey,
          options,
          linkedTo,
          applyChosenAttributeTo,
          appendChosenSpellSchoolTo,
          onlyOptionsChosenIn,
        } = sheetAction.action;
        const pick = sheetAction.action.pick ?? 1;

        // Resolve os nomes escolhidos (com repetição quando permitido). Suporta
        // multi-pick (`pick` > 1) e picks acumulados por subida de nível.
        //
        // Prioridade de resolução:
        //  1. `manualSelections.chosenOption` — escolha fresca (geração/wizard);
        //  2. `sheet.optionChoices[optionKey]` — replay persistido (sobrevive a
        //     recálculos e a acúmulo de picks de level-up, sem o problema de
        //     deduplicação do `sheetActionHistory`);
        //  3. `linkedTo` — escolha espelhada de outra ação (conteúdo oficial);
        //  4. sorteio aleatório (apenas geração inicial sem seleção).
        // Quando a escolha NÃO vem do replay persistido (casos 1/4), gravamos em
        // `optionChoices[optionKey]` para que recálculos futuros sejam
        // determinísticos.
        let chosenNames: string[] = [];
        let persistChoice = false;
        const persistedChoices = sheet.optionChoices?.[optionKey];
        // Instância nova de poder repetido: escolhe só a dela (manual ou
        // sorteio) e acrescenta às escolhas das instâncias anteriores.
        const appendChoice = isNewRepeatChoice(optionKey);
        if (
          manualSelections?.chosenOption &&
          manualSelections.chosenOption.length > 0
        ) {
          chosenNames = manualSelections.chosenOption.slice(0, pick);
          persistChoice = true;
        } else if (
          !appendChoice &&
          persistedChoices &&
          persistedChoices.length > 0
        ) {
          // Replay: usa TODAS as escolhas persistidas (inclui picks de level-up
          // acumulados); não corta por `pick`.
          chosenNames = [...persistedChoices];
        } else if (linkedTo) {
          const previousChoice = sheet.sheetActionHistory
            .flatMap((entry) => entry.changes)
            .find(
              (change) =>
                change.type === 'OptionChosen' && change.optionKey === linkedTo
            );
          if (previousChoice && previousChoice.type === 'OptionChosen') {
            chosenNames = [previousChoice.chosenName];
          }
        }
        // Picks de atributo (Tradição Perdida) NÃO sorteiam: se o jogador não
        // escolheu ativamente (nem há escolha persistida), a ação fica inerte —
        // assim fichas antigas com o poder e geração aleatória nunca recebem um
        // atributo aleatório silencioso.
        if (
          chosenNames.length === 0 &&
          options.length > 0 &&
          !applyChosenAttributeTo
        ) {
          // Fallback aleatório respeitando `repeatable` e a quantidade `pick`.
          // Escola adicional: o sorteio evita as escolas que a classe já tem.
          const ownedSchools = appendChosenSpellSchoolTo
            ? findSchoolTargetByFamily(sheet, appendChosenSpellSchoolTo)
                ?.schools ?? []
            : [];
          const allowed = onlyOptionsChosenIn
            ? filterOptionsChosenIn(sheet, onlyOptionsChosenIn, options)
            : options;
          const pool = allowed.filter((opt) => {
            const school = appendChosenSpellSchoolTo
              ? spellSchoolFromLabel(opt.name)
              : undefined;
            return !school || !ownedSchools.includes(school);
          });
          while (chosenNames.length < pick && pool.length > 0) {
            const opt = getRandomItemFromArray(
              pool,
              `${powerOrAbility.name}: opção`
            );
            chosenNames.push(opt.name);
            if (!opt.repeatable) {
              const idx = pool.indexOf(opt);
              if (idx >= 0) pool.splice(idx, 1);
            }
          }
          persistChoice = true;
        }

        if (persistChoice && chosenNames.length > 0) {
          sheet.optionChoices = {
            ...(sheet.optionChoices || {}),
            [optionKey]: appendChoice
              ? [...(persistedChoices ?? []), ...chosenNames]
              : chosenNames,
          };
        }

        // Tradição Perdida: grava o atributo escolhido no campo escalar da ficha.
        // Só no apply "fresco" (este bloco) — o replay do recálculo não reescreve,
        // então uma edição manual posterior no editor prevalece.
        if (applyChosenAttributeTo && chosenNames.length > 0) {
          const chosenAttr = chosenNames[0] as Atributo;
          if ((Object.values(Atributo) as string[]).includes(chosenAttr)) {
            if (applyChosenAttributeTo === 'pm') {
              sheet.tradicaoPerdidaPmAttribute = chosenAttr;
            } else if (sheet.classe.spellPath) {
              sheet.classe.spellPath = {
                ...sheet.classe.spellPath,
                keyAttribute: chosenAttr,
              };
            } else {
              sheet.overrideKeyAttribute = chosenAttr;
            }
          }
        }

        // Escola adicional (Xamã Místico): acrescenta às escolas da classe.
        // Idempotente — o replay com a escolha persistida não duplica.
        const appendedSchoolNames = new Set<string>();
        if (appendChosenSpellSchoolTo) {
          chosenNames.forEach((name) => {
            const school = spellSchoolFromLabel(name);
            if (!school) return;
            const updates = buildAppendSpellSchoolUpdates(
              sheet,
              appendChosenSpellSchoolTo,
              school
            );
            if (Object.keys(updates).length > 0) appendedSchoolNames.add(name);
            Object.assign(sheet, updates);
          });
        }

        const chosenOptions = chosenNames
          .map((n) => options.find((o) => o.name === n))
          .filter((o): o is (typeof options)[number] => Boolean(o));

        // Atualiza o texto da habilidade de classe (quando houver) com as escolhas.
        const abilityIndex = sheet.classe.abilities.findIndex(
          (a) => a.name === powerOrAbility.name
        );
        if (abilityIndex >= 0 && chosenOptions.length > 0) {
          sheet.classe.abilities[abilityIndex] = {
            ...sheet.classe.abilities[abilityIndex],
            text: chosenOptions.map((o) => `${o.name}. ${o.text}`).join(' '),
          };
        }

        chosenOptions.forEach((chosen) => {
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: chosen.name,
          });
          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [
              {
                type: 'OptionChosen',
                optionKey,
                chosenName: chosen.name,
                formattedText: `${chosen.name}. ${chosen.text}`,
                ...(appendedSchoolNames.has(chosen.name)
                  ? { appendedSpellSchoolTo: appendChosenSpellSchoolTo }
                  : {}),
              },
            ],
          });
          if (chosen.sheetBonuses) {
            sheet.sheetBonuses.push(...chosen.sheetBonuses);
          }
          // Magias concedidas pela opção escolhida (concessão fixa, sem nova
          // escolha). Adiciona as que ainda não estão na ficha.
          if (chosen.grantedSpells && chosen.grantedSpells.length > 0) {
            chosen.grantedSpells.forEach((spell) => {
              if (!sheet.spells.some((s) => s.nome === spell.nome)) {
                sheet.spells.push(spell);
              }
            });
            sheet.sheetActionHistory.push({
              source: sheetAction.source,
              powerName: powerOrAbility.name,
              changes: [
                {
                  type: 'SpellsLearned',
                  spellNames: chosen.grantedSpells.map((s) => s.nome),
                },
              ],
            });
          }
          // Magias concedidas POR ESCOLHA do jogador nesta opção. Usa a seleção
          // manual da opção (quando houver) ou sorteia. Aplicada uma vez aqui;
          // as magias persistem em `sheet.spells` (o atalho de recálculo não as
          // re-sorteia).
          if (chosen.grantedSpellsAction) {
            applyOptionGrantedSpells(
              sheet,
              chosen.grantedSpellsAction,
              manualSelections?.optionSpells?.[chosen.name],
              sheetAction.source,
              getSourceName(sheetAction.source),
              powerOrAbility.name,
              subSteps
            );
          }
          // Equipamento concedido pela opção (ex.: arma natural). addEquipment é
          // idempotente por nome, então é seguro reaplicar no recálculo.
          if (chosen.grantedEquipment) {
            sheet.bag.addEquipment(chosen.grantedEquipment);
          }
          // Poderes concedidos pela opção (concessão fixa). Adiciona os que ainda
          // não estão na ficha e cascateia seus sheetActions.
          if (chosen.grantedPowers && chosen.grantedPowers.length > 0) {
            const added: GeneralPower[] = [];
            chosen.grantedPowers.forEach((power) => {
              if (sheet.generalPowers.some((p) => p.name === power.name))
                return;
              sheet.generalPowers.push(power);
              added.push(power);
              if (power.sheetActions && power.sheetActions.length > 0) {
                const [updatedSheet, nestedSubSteps] = applyPower(
                  sheet,
                  power,
                  manualSelections
                );
                Object.assign(sheet, updatedSheet);
                subSteps.push(...nestedSubSteps);
              }
            });
            if (added.length > 0) {
              sheet.sheetActionHistory.push({
                source: sheetAction.source,
                powerName: powerOrAbility.name,
                changes: added.map((power) => ({
                  type: 'PowerAdded',
                  powerName: power.name,
                })),
              });
            }
          }
          // Poderes concedidos POR ESCOLHA do jogador nesta opção.
          if (chosen.grantedPowersAction) {
            // eslint-disable-next-line @typescript-eslint/no-use-before-define
            applyOptionGrantedPowers(
              sheet,
              chosen.grantedPowersAction,
              manualSelections?.optionPowers?.[chosen.name],
              sheetAction.source,
              getSourceName(sheetAction.source),
              powerOrAbility.name,
              subSteps,
              manualSelections
            );
          }
          // Ações da opção escolhida (ex.: Herança de Werra → "duas armas
          // exóticas" carrega um `addProficiency pick: 2`). Cascateadas com o
          // NOME do dono, então as seleções manuais do jogador casam pela mesma
          // chave e o dedupe por histórico vale no recálculo.
          if (chosen.sheetActions && chosen.sheetActions.length > 0) {
            const [updatedSheet, nestedSubSteps] = applyPower(
              sheet,
              {
                name: powerOrAbility.name,
                sheetActions: chosen.sheetActions,
              },
              manualSelections,
              undefined,
              { grantedSelections: applyOptions?.grantedSelections }
            );
            Object.assign(sheet, updatedSheet);
            subSteps.push(...nestedSubSteps);
          }
          // Efeitos ativos e rolagens da opção ("sub-poder") → anexados ao
          // poder/habilidade dono para aparecerem na ficha.
          mergeOptionEffectsIntoOwner(
            sheet,
            powerOrAbility.name,
            chosen.customEffects,
            chosen.rolls
          );
        });
      } else if (sheetAction.action.type === 'grantSuperiorItem') {
        const { superiorItem } = manualSelections ?? {};
        const item =
          superiorItem &&
          isSuperiorItemComplete(superiorItem, sheetAction.action.pick)
            ? buildSuperiorItem(
                superiorItem,
                sheet.supplements?.length
                  ? sheet.supplements
                  : [SupplementId.TORMENTA20_CORE]
              )
            : undefined;
        if (superiorItem && item?.id) {
          // `addEquipment` trocaria um item de mesmo nome que já esteja na
          // mochila; aqui é um item a mais.
          const equipments = sheet.bag.getEquipments();
          sheet.bag.setEquipments({
            ...equipments,
            [superiorItem.group]: [...equipments[superiorItem.group], item],
          });
          sheet.sheetActionHistory.push({
            source: sheetAction.source,
            powerName: powerOrAbility.name,
            changes: [
              {
                type: 'SuperiorItemGranted',
                group: superiorItem.group,
                itemId: item.id,
              },
            ],
          });
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Recebe ${item.nome} (${superiorItem.modifications
              .map((mod) => mod.mod)
              .join(', ')})`,
          });
        }
      } else if (sheetAction.action.type === 'trainSkillOrBonus') {
        const { skills } = sheetAction.action;
        // Escolha do assistente, se houver; senão (ficha aleatória), sorteia.
        const selectedSkill =
          skills.find((skill) => manualSelections?.skills?.includes(skill)) ??
          getRandomItemFromArray(skills, `${powerOrAbility.name}: perícia`);
        const alreadyTrained = sheet.skills.includes(selectedSkill);

        if (alreadyTrained) {
          // Already trained: add +2 bonus
          sheet.sheetBonuses.push({
            source: sheetAction.source,
            target: { type: 'Skill', name: selectedSkill },
            modifier: { type: 'Fixed', value: 2 },
          });
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Já treinado em ${selectedSkill}: +2 na perícia`,
          });
        } else {
          // Not trained: add the skill
          sheet.skills.push(selectedSkill);
          subSteps.push({
            name: getSourceName(sheetAction.source),
            value: `Treinado em ${selectedSkill}`,
          });
        }

        sheet.sheetActionHistory.push({
          source: sheetAction.source,
          powerName: powerOrAbility.name,
          changes: [
            {
              type: 'SkillTrainedOrBonused',
              skill: selectedSkill,
              alreadyTrained,
            },
          ],
        });
      } else {
        throw new Error(
          `Ação de ficha desconhecida: ${JSON.stringify(sheetAction)}`
        );
      }
    });
  }

  // sheet bonuses
  if (powerOrAbility.sheetBonuses) {
    const { sourceClassName } = powerOrAbility;
    const bonusesToPush = sourceClassName
      ? powerOrAbility.sheetBonuses.map((b) =>
          b.source.type === 'power'
            ? { ...b, source: { ...b.source, className: sourceClassName } }
            : b
        )
      : powerOrAbility.sheetBonuses;
    sheet.sheetBonuses.push(...bonusesToPush);

    // Escolha do jogador para um alvo `PickSkill` com `optionKey`. Os dois
    // motores de derivação resolvem `PickSkill` lendo `optionChoices`, e o da
    // criação (`applyStatModifiers`, chamado por `generateEmptySheet`) roda sem
    // `manualSelections` — sem semear aqui, a escolha do assistente era
    // descartada e o bônus caía numa perícia sorteada. Mesmo contorno que o
    // Chassi Mashin fazia à mão em `powers/special.ts`.
    //
    // `manualSelections.skills` é o mesmo campo usado por requisitos
    // `learnSkill` (treino, vindo de `sheetActions`) — ambiguidade que já vem
    // do gerador de requisitos. Nenhum poder do catálogo tem os dois.
    const pickedSkillChoices = manualSelections?.skills;
    if (pickedSkillChoices?.length) {
      powerOrAbility.sheetBonuses.forEach((bonus) => {
        if (bonus.target.type !== 'PickSkill' || !bonus.target.optionKey) {
          return;
        }
        sheet.optionChoices = {
          ...(sheet.optionChoices || {}),
          [bonus.target.optionKey]: pickedSkillChoices.slice(
            0,
            bonus.target.pick
          ),
        };
      });
    }

    // Generate substeps for important bonuses so they appear in the step-by-step
    powerOrAbility.sheetBonuses.forEach((bonus) => {
      const sourceName = getSourceName(bonus.source);

      if (bonus.target.type === 'PM') {
        // Generate description based on modifier type
        let bonusDescription = '';
        if (bonus.modifier.type === 'LevelCalc') {
          bonusDescription = '+1 PM por nível';
        } else if (
          bonus.modifier.type === 'Fixed' &&
          'value' in bonus.modifier
        ) {
          bonusDescription = `+${bonus.modifier.value} PM`;
        } else {
          bonusDescription = '+PM';
        }
        subSteps.push({
          name: sourceName,
          value: bonusDescription,
        });
      } else if (bonus.target.type === 'PV') {
        let bonusDescription = '';
        if (bonus.modifier.type === 'LevelCalc') {
          bonusDescription = '+1 PV por nível';
        } else if (
          bonus.modifier.type === 'Fixed' &&
          'value' in bonus.modifier
        ) {
          bonusDescription = `+${bonus.modifier.value} PV`;
        } else {
          bonusDescription = '+PV';
        }
        subSteps.push({
          name: sourceName,
          value: bonusDescription,
        });
      } else if (bonus.target.type === 'HPAttributeReplacement') {
        // Special handling for HP attribute replacement
        const { newAttribute } = bonus.target;
        const oldPv = sheet.pv;
        sheet.pv = calculateMulticlassPV(sheet, newAttribute);

        subSteps.push({
          name: sourceName,
          value: `Troca cálculo de PV de Constituição para ${newAttribute}: ${sheet.pv} (era ${oldPv})`,
        });
      } else if (bonus.target.type === 'Proficiency') {
        const { proficiency } = bonus.target;
        if (proficiency && !sheet.classe.proficiencias.includes(proficiency)) {
          sheet.classe.proficiencias.push(proficiency);
          subSteps.push({
            name: sourceName,
            value: `Proficiência: ${proficiency}`,
          });
        }
      } else if (bonus.target.type === 'DamageReduction') {
        const { damageType } = bonus.target;
        if (bonus.modifier.type === 'Fixed' && 'value' in bonus.modifier) {
          subSteps.push({
            name: sourceName,
            value: `RD de ${damageType} ${bonus.modifier.value}`,
          });
        }
      } else if (
        bonus.target.type === 'Skill' ||
        bonus.target.type === 'UntrainedSkills' ||
        bonus.target.type === 'AllAttackBonus' ||
        bonus.target.type === 'ModifySkillAttribute' ||
        bonus.target.type === 'TrainSkill'
      ) {
        // Bônus de perícia não geravam subStep nenhum: um devoto de Hyninn com
        // Golpista Divino (só bônus de perícia) não produzia nada, e o step
        // "Poderes Concedidos" — guardado por `if (subSteps.length)` — nem
        // chegava a ser criado. Sem isto o passo-a-passo do recálculo nunca
        // menciona os +2, e o poder parece inerte.
        //
        // `PickSkill` fica de fora de propósito: o bônus só se materializa
        // quando há uma escolha feita, resolvida no Step 8 do
        // `recalculateSheet`. Anunciá-lo aqui mentiria em ficha sem escolha.
        //
        // O valor sai de `modifier.value` em vez de `calculateBonusValue`
        // (declarado depois neste arquivo — `no-use-before-define`), igual aos
        // ramos de PM/PV/RD acima.
        const formatted =
          bonus.modifier.type === 'Fixed' && 'value' in bonus.modifier
            ? `${bonus.modifier.value >= 0 ? '+' : ''}${bonus.modifier.value}`
            : 'Bônus';

        let description = '';
        if (bonus.target.type === 'Skill') {
          description = `${formatted} em ${bonus.target.name}`;
        } else if (bonus.target.type === 'UntrainedSkills') {
          description = `${formatted} em perícias não treinadas`;
        } else if (bonus.target.type === 'AllAttackBonus') {
          description = `${formatted} em Luta e Pontaria`;
        } else if (bonus.target.type === 'ModifySkillAttribute') {
          description = `${bonus.target.skill} passa a usar ${bonus.target.attribute}`;
        } else {
          const { skills, pick } = bonus.target;
          description =
            pick >= skills.length
              ? `Treina ${skills.join(', ')}`
              : `Treina ${pick} perícia(s): ${skills.join(', ')}`;
        }

        subSteps.push({
          // `getSourceName` devolve '' para divindade/raça/classe, o que
          // renderizaria uma linha sem dono. Não dá pra corrigir lá sem mexer
          // nos subSteps de PV/PM/RD já existentes.
          name: sourceName || powerOrAbility.name,
          value: description,
        });
      }
    });
  }

  return [sheet, subSteps];
};

/**
 * Aplica a concessão de poderes POR ESCOLHA do jogador de uma opção de pick
 * escolhida. Usa a seleção manual quando presente, senão sorteia do pool. Os
 * poderes são adicionados a `sheet.generalPowers` (idempotente por nome), seus
 * `sheetActions` são cascateados e a concessão é registrada no histórico.
 * Espelha o handler de `getGeneralPower`. Declarada após `applyPower` por
 * referenciá-la (cascata de poderes concedidos).
 */
function applyOptionGrantedPowers(
  sheet: CharacterSheet,
  action: OptionGrantedPowersAction,
  manualPowers: GeneralPower[] | undefined,
  source: SheetChangeSource,
  sourceName: string,
  powerName: string,
  subSteps: SubStep[],
  manualSelections?: SelectionOptions
): void {
  const picked =
    manualPowers && manualPowers.length > 0
      ? manualPowers
      : pickFromAllowed(
          action.availablePowers,
          action.pick,
          sheet.generalPowers,
          `${powerName}: poderes`
        );

  const added: GeneralPower[] = [];
  picked.forEach((power) => {
    if (sheet.generalPowers.some((p) => p.name === power.name)) return;
    sheet.generalPowers.push(power);
    added.push(power);
    subSteps.push({ name: sourceName, value: `Recebe o poder ${power.name}` });
    if (power.sheetActions && power.sheetActions.length > 0) {
      const [updatedSheet, nestedSubSteps] = applyPower(
        sheet,
        power,
        manualSelections
      );
      Object.assign(sheet, updatedSheet);
      subSteps.push(...nestedSubSteps);
    }
  });

  if (added.length > 0) {
    sheet.sheetActionHistory.push({
      source,
      powerName,
      changes: added.map((power) => ({
        type: 'PowerAdded',
        powerName: power.name,
      })),
    });
  }
}

export function applyRaceAbilities(
  sheet: CharacterSheet,
  manualSelections?: ManualPowerSelections
): CharacterSheet {
  let sheetClone = _.cloneDeep(sheet);
  const subSteps: SubStep[] = [];

  // Adicionar habilidades da raça
  sheetClone.sheetActionHistory.push({
    source: {
      type: 'race',
      raceName: sheetClone.raca.name,
    },
    changes:
      sheetClone.raca.abilities.map((ability) => ({
        type: 'PowerAdded',
        powerName: ability.name,
      })) || [],
  });

  // Percorre o array VIVO, não uma cópia: Memória Póstuma (Osteon/Soterrado) e
  // Natureza Orgânica (Yidishan) acrescentam a habilidade da raça anterior a
  // `raca.abilities` durante este laço. Ela precisa ser aplicada nesta mesma
  // passada, com as escolhas do jogador (`manualSelections[nome]`); antes, só
  // rodava no recálculo seguinte, sem escolhas, e caía no sorteio.
  let index = 0;
  while (index < (sheetClone.raca.abilities || []).length) {
    const ability = sheetClone.raca.abilities[index];
    const [newSheet, newSubSteps] = applyPower(
      sheetClone,
      ability,
      manualSelections?.[ability.name]
    );
    subSteps.push(...newSubSteps);
    sheetClone = newSheet;
    index += 1;
  }

  if (subSteps.length) {
    sheetClone.steps.push({
      type: 'Poderes',
      label: 'Habilidades de Raça',
      value: subSteps,
    });
  }

  return sheetClone;
}

/**
 * Rótulo do step de poderes concedidos. Compartilhado com o
 * `applyDivinePowers` do `recalculateSheet`, que precisa reconhecer o step da
 * rodada anterior para substituí-lo — se as duas strings divergirem, o
 * passo-a-passo duplica.
 */
export const GRANTED_POWERS_STEP_LABEL = 'Poderes Concedidos';

function applyDivinePowers(
  sheet: CharacterSheet,
  manualSelections?: ManualPowerSelections
): CharacterSheet {
  let sheetClone = _.cloneDeep(sheet);
  const subSteps: SubStep[] = [];

  // Adicionar poderes concedidos da divindade
  sheetClone.sheetActionHistory.push({
    source: {
      type: 'divinity',
      divinityName: sheetClone.devoto?.divindade.name || 'Divindade',
    },
    changes:
      sheetClone.devoto?.poderes.map((power) => ({
        type: 'PowerAdded',
        powerName: power.name,
      })) || [],
  });

  sheetClone = (sheetClone.devoto?.poderes || []).reduce((acc, power) => {
    // Extract selections for this specific power
    const powerSelections = manualSelections?.[power.name];
    const [newAcc, newSubSteps] = applyPower(acc, power, powerSelections);
    subSteps.push(...newSubSteps);
    return newAcc;
  }, sheetClone);

  if (subSteps.length) {
    sheetClone.steps.push({
      type: 'Poderes',
      label: GRANTED_POWERS_STEP_LABEL,
      value: subSteps,
    });
  }

  return sheetClone;
}

/**
 * Aplica as modificações de texto de OptionChosen (chooseFromOptions) do histórico
 * nos abilities e originalAbilities da classe. Deve ser chamado sempre que
 * classe.abilities é sobrescrito a partir de originalAbilities.
 */
export function applyOptionChosenTexts(sheet: CharacterSheet): void {
  sheet.sheetActionHistory.forEach((entry) => {
    entry.changes.forEach((change) => {
      if (change.type === 'OptionChosen' && entry.powerName) {
        const abilityIdx = sheet.classe.abilities.findIndex(
          (a) => a.name === entry.powerName
        );
        if (abilityIdx >= 0) {
          sheet.classe.abilities[abilityIdx] = {
            ...sheet.classe.abilities[abilityIdx],
            text: change.formattedText,
          };
        }
        if (sheet.classe.originalAbilities) {
          const origIdx = sheet.classe.originalAbilities.findIndex(
            (a) => a.name === entry.powerName
          );
          if (origIdx >= 0) {
            sheet.classe.originalAbilities[origIdx] = {
              ...sheet.classe.originalAbilities[origIdx],
              text: change.formattedText,
            };
          }
        }
      }
    });
  });
}

function applyClassAbilities(
  sheet: CharacterSheet,
  manualSelections?: ManualPowerSelections
): CharacterSheet {
  let sheetClone = _.cloneDeep(sheet);
  const subSteps: SubStep[] = [];

  const availableAbilities = sheetClone.classe.abilities.filter(
    (abilitie) => abilitie.nivel <= sheet.nivel
  );

  // Adicionar habilidades da classe
  sheetClone.sheetActionHistory.push({
    source: {
      type: 'class',
      className: sheetClone.classe.name,
    },
    changes:
      availableAbilities.map((ability) => ({
        type: 'PowerAdded',
        powerName: ability.name,
      })) || [],
  });

  sheetClone = (availableAbilities || []).reduce((acc, ability) => {
    // Extract selections for this specific ability
    const abilitySelections = manualSelections?.[ability.name];
    const [newAcc, newSubSteps] = applyPower(
      acc,
      { ...ability, sourceClassName: sheetClone.classe.name },
      abilitySelections
    );
    subSteps.push(...newSubSteps);

    // Treinador: gerar Melhor Amigo aleatório
    if (ability.name === 'Melhor Amigo' && !newAcc.companions?.length) {
      const trainerCharisma = newAcc.atributos[Atributo.CARISMA]?.value ?? 0;
      newAcc.companions = [
        generateRandomCompanion(newAcc.nivel, trainerCharisma),
      ];
      subSteps.push({
        name: 'Melhor Amigo',
        value: `${newAcc.companions[0].companionType} ${newAcc.companions[0].size}`,
      });
    }

    // Treinador: aplicar efeitos de Treino Especializado
    if (ability.name === 'Treino Especializado' && newAcc.companions?.length) {
      const treinoChoice = newAcc.sheetActionHistory
        .flatMap((entry) => entry.changes)
        .find(
          (change) =>
            change.type === 'OptionChosen' &&
            change.optionKey === 'treinoEspecializado'
        );

      if (treinoChoice && treinoChoice.type === 'OptionChosen') {
        if (treinoChoice.chosenName === 'Conquistar pelos Números') {
          const trainerCha = newAcc.atributos[Atributo.CARISMA]?.value ?? 0;
          const secondCompanion = generateRandomCompanion(
            newAcc.nivel,
            trainerCha
          );
          newAcc.companions.push(secondCompanion);
          subSteps.push({
            name: 'Conquistar pelos Números',
            value: `Segundo melhor amigo: ${secondCompanion.companionType} ${secondCompanion.size}`,
          });
        } else if (treinoChoice.chosenName === 'Treino Intensivo') {
          newAcc.companions[0] = {
            ...newAcc.companions[0],
            treinoIntensivo: true,
          };
          subSteps.push({
            name: 'Treino Intensivo',
            value: 'Melhor amigo recebe PV extra, RD e truque adicional',
          });
        }
      }
    }

    return newAcc;
  }, sheetClone);

  if (subSteps.length) {
    sheetClone.steps.push({
      type: 'Poderes',
      label: 'Habilidades de Classe',
      value: subSteps,
    });
  }

  // Store available abilities for display, but keep original abilities list intact
  // for future level-ups to reference
  if (!sheetClone.classe.originalAbilities) {
    sheetClone.classe.originalAbilities = [...sheetClone.classe.abilities];
  }
  sheetClone.classe.abilities = sheetClone.classe.abilities.filter(
    (ability) => ability.nivel <= sheet.nivel
  );

  // Apply text modifications from chooseFromOptions history
  applyOptionChosenTexts(sheetClone);

  return sheetClone;
}

function applyGeneralPowers(sheet: CharacterSheet): CharacterSheet {
  let sheetClone = _.cloneDeep(sheet);
  const subSteps: SubStep[] = [];

  sheetClone = (sheetClone.generalPowers || []).reduce((acc, ability) => {
    const [newAcc, newSubSteps] = applyPower(acc, ability);
    subSteps.push(...newSubSteps);
    return newAcc;
  }, sheetClone);

  // A perda de atributo por poderes da Tormenta NÃO entra aqui: esta função roda
  // no Passo 11, antes do laço de níveis, e os poderes ganhos em level-up ainda
  // não existem. Ver o Passo 13.5 de `generateRandomSheet`.

  if (subSteps.length) {
    sheetClone.steps.push({
      type: 'Poderes',
      label: 'Poderes Gerais',
      value: subSteps,
    });
  }

  return sheetClone;
}
function applyPowerGetters(
  sheet: CharacterSheet,
  powersGetters: PowersGetters
): CharacterSheet {
  let sheetClone = cloneDeep(sheet);
  const subSteps: SubStep[] = [];

  powersGetters.Origem.forEach((addPower) => {
    addPower(sheetClone, subSteps);
  });

  // Poderes de origem adicionados, adicionar no histórico de ações
  sheetClone.sheetActionHistory.push({
    source: {
      type: 'origin',
      originName: sheetClone.origin?.name || 'Origem',
    },
    changes:
      sheetClone.origin?.powers.map((power) => ({
        type: 'PowerAdded',
        powerName: power.name,
      })) || [],
  });

  sheetClone = (sheetClone.origin?.powers || []).reduce((acc, ability) => {
    const [newAcc, newSubSteps] = applyPower(acc, ability);
    subSteps.push(...newSubSteps);
    return newAcc;
  }, sheetClone);

  if (subSteps.length && sheet.origin) {
    sheetClone.steps.push({
      type: 'Poderes',
      label: `Benefícios da Origem (${sheet.origin.name})`,
      value: subSteps,
    });
  }
  return sheetClone;
}
function getAndApplyPowers(
  sheet: CharacterSheet,
  powersGetters: PowersGetters
): CharacterSheet {
  let updatedSheet = sheet;

  updatedSheet = applyPowerGetters(updatedSheet, powersGetters);
  // Aplicar poderes de divindade
  updatedSheet = applyDivinePowers(updatedSheet);

  // Aplicar habilidades da raça
  updatedSheet = applyRaceAbilities(updatedSheet);

  // Aplicar habilidades da classe
  updatedSheet = applyClassAbilities(updatedSheet);

  // Aplicar poderes gerais da origem
  updatedSheet = applyGeneralPowers(updatedSheet);

  return updatedSheet;
}

/**
 * Quanto os bônus de PM `LevelCalc` crescem na subida de nível que acabou de
 * acontecer (`sheet.nivel` já incrementado). `{level}` é o nível total;
 * `{classLevel}` é o nível na classe dona do bônus (`source.className`, ex.:
 * Xamã Místico = +1 PM por nível de druida) — só cresce quando a classe
 * subida é a dona. Sem `source.className`, vale a classe subida.
 */
function getLevelCalcPMIncrement(
  sheet: CharacterSheet,
  leveledClass: Pick<ClassDescription, 'name' | 'isVariant' | 'baseClassName'>
): number {
  const leveledClassName = leveledClass.name;
  const newLevel = sheet.nivel;
  const oldLevel = newLevel - 1;
  let total = 0;
  sheet.sheetBonuses.forEach((bonus) => {
    if (bonus.target.type !== 'PM' || bonus.modifier.type !== 'LevelCalc') {
      return;
    }
    const { formula } = bonus.modifier;
    const ownerClass =
      bonus.source?.type === 'power' && bonus.source.className
        ? bonus.source.className
        : leveledClassName;
    const ownerLeveled = isSameClassFamily({ name: ownerClass }, leveledClass);
    const newClassLevel = getClassLevel(
      sheet,
      ownerLeveled ? leveledClassName : ownerClass
    );
    const oldClassLevel = ownerLeveled ? newClassLevel - 1 : newClassLevel;

    const calcBonus = (level: number, classLevel: number): number => {
      const filledFormula = formula
        .replace(/{level}/g, level.toString())
        .replace(/{classLevel}/g, classLevel.toString());
      try {
        // eslint-disable-next-line no-eval
        return eval(filledFormula);
      } catch {
        return 0;
      }
    };

    total +=
      calcBonus(newLevel, newClassLevel) - calcBonus(oldLevel, oldClassLevel);
  });
  return total;
}

function levelUp(
  sheet: CharacterSheet,
  supplements: SupplementId[] = [SupplementId.TORMENTA20_CORE]
): CharacterSheet {
  let updatedSheet = cloneDeep(sheet);
  updatedSheet.nivel += 1;

  // Check if there's an HP attribute replacement (Dom da Esperança)
  const hpAttribute = getHpAttribute(updatedSheet);

  let addPv =
    updatedSheet.classe.addpv + updatedSheet.atributos[hpAttribute].value;

  if (addPv < 1) addPv = 1;

  const newPvTotal = updatedSheet.pv + addPv;

  // Calculate PM bonus from sheetBonuses that scale with level
  // We need to add the incremental bonus for the new level
  const levelCalcPMBonus = getLevelCalcPMIncrement(
    updatedSheet,
    updatedSheet.classe
  );

  const newPmTotal =
    updatedSheet.pm + updatedSheet.classe.addpm + levelCalcPMBonus;

  const subSteps = [];

  // Aumentar PV e PM
  subSteps.push(
    {
      name: `PV (${updatedSheet.pv} + ${addPv} por nível - ${hpAttribute})`,
      value: newPvTotal,
    },
    {
      name: `PM (${updatedSheet.pm} + ${updatedSheet.classe.addpm}${
        levelCalcPMBonus > 0 ? ` + ${levelCalcPMBonus} bônus racial` : ''
      } por nível)`,
      value: newPmTotal,
    }
  );

  updatedSheet.pv = newPvTotal;
  updatedSheet.pm = newPmTotal;

  // Recalcular valor das perícias
  const skillTrainingMod = (trained: boolean, level: number) => {
    if (!trained) return 0;

    if (level >= 7 && level < 15) return 4;
    if (level >= 15) return 6;

    return 2;
  };

  const newCompleteSkills = updatedSheet.completeSkills?.map((sk) => ({
    ...sk,
    halfLevel: Math.floor(updatedSheet.nivel / 2),
    training: skillTrainingMod(
      Object.values(updatedSheet.skills).includes(sk.name),
      updatedSheet.nivel
    ),
  }));

  updatedSheet.completeSkills = newCompleteSkills;

  // Selecionar novas magias para esse nível (de acordo com o Spell Path)
  const newSpells = getNewSpells(
    updatedSheet.nivel,
    sheet.classe,
    sheet.spells,
    supplements,
    getDeityMaxSpellCircle(updatedSheet),
    getCharacterPowerNames(updatedSheet)
  );
  // Filter out duplicates before adding
  const uniqueNewSpells = newSpells.filter(
    (newSpell) =>
      !updatedSheet.spells.some((existing) => existing.nome === newSpell.nome)
  );
  updatedSheet.spells.push(...uniqueNewSpells);

  newSpells.forEach((spell) => {
    subSteps.push({
      name: `Nova magia (${spell.spellCircle})`,
      value: spell.nome,
    });
  });

  updatedSheet.sheetActionHistory.push({
    source: {
      type: 'levelUp',
      level: updatedSheet.nivel,
    },
    changes: [
      {
        type: 'SpellsLearned',
        spellNames: newSpells.map((spell) => spell.nome),
      },
    ],
  });

  updatedSheet.steps.push({
    type: 'Poderes',
    label: `Nível ${updatedSheet.nivel}`,
    value: subSteps,
  });

  // Classes com `powerGrants` (Vassalo) só recebem poder em certos níveis, e
  // sempre emprestado de outra classe. Fora desses níveis não há poder nenhum
  // a sortear — nem de classe, nem geral, já que o poder geral é a TROCA do
  // poder de classe.
  const classDescForGrants = findClassDescription(
    updatedSheet.classe.name,
    updatedSheet.classe.subname,
    supplements
  );
  const powerGrants = classDescForGrants?.powerGrants;
  const levelGrant = powerGrants?.find(
    (grant) => grant.level === updatedSheet.nivel
  );
  // Fora de um nível com concessão, não há poder nenhum a sortear.
  const grantsPowerThisLevel = !powerGrants || !!levelGrant;

  // Opção do mesmo nível que decide de onde vem o poder (Lorde): sorteada já,
  // para o poder e o caminho combinarem.
  const grantByOption = levelGrant?.classesByOption;
  const grantOption = grantByOption
    ? getRandomItemFromArray(
        Object.keys(grantByOption.classes),
        'Opção que decide o poder do nível'
      )
    : undefined;

  // Escolher novo poder aleatório (geral ou poder da classe)
  const randomNumber = randomFloat('Tipo de poder do nível (classe ou geral)');
  let allowedPowers: ClassPower[];
  if (levelGrant) {
    allowedPowers = getForeignClassPowers(
      updatedSheet,
      resolveGrantClasses(levelGrant, grantOption),
      updatedSheet.nivel,
      levelGrant.excludePowers
    );
  } else if (isClassOrVariantOf(updatedSheet.classe, 'Inventor')) {
    allowedPowers = getWeightedInventorClassPowers(updatedSheet);
  } else {
    allowedPowers = getAllowedClassPowers(updatedSheet);
  }
  const allowedGeneralPowers = getPowersAllowedByRequirements(
    updatedSheet,
    supplements
  );
  if (!grantsPowerThisLevel) {
    // Nada a fazer: a classe não concede poder neste nível.
  } else if (randomNumber <= 0.7 && allowedPowers.length > 0) {
    // Escolha poder da classe
    const newPower = resolveHerancaPower(
      updatedSheet,
      getRandomItemFromArray(allowedPowers, 'Poder de classe do nível')
    );
    if (updatedSheet.classPowers) {
      const nSubSteps: SubStep[] = [];

      updatedSheet.classPowers.push(newPower);

      const [newSheet, newSubSteps] = applyPower(updatedSheet, newPower);
      nSubSteps.push(...newSubSteps);
      if (newSheet) updatedSheet = newSheet;

      if (nSubSteps.length) {
        updatedSheet.steps.push({
          type: 'Poderes',
          label: `Novo poder de ${updatedSheet.classe.name}`,
          value: nSubSteps,
        });
      } else {
        subSteps.push({
          name: `Novo poder de ${updatedSheet.classe.name}`,
          value: newPower.name,
        });
      }

      updatedSheet.sheetActionHistory.push({
        source: {
          type: 'levelUp',
          level: updatedSheet.nivel,
        },
        changes: [
          {
            type: 'PowerAdded',
            powerName: newPower.name,
          },
        ],
      });
      // subSteps.push(nSubSteps);
    }
  } else {
    // Escolha poder geral
    const nSubSteps: SubStep[] = [];
    const newPower = getRandomItemFromArray(
      allowedGeneralPowers,
      'Poder geral do nível'
    );
    updatedSheet.generalPowers.push(newPower);

    const [newSheet, newSubSteps] = applyPower(updatedSheet, newPower);
    nSubSteps.push(...newSubSteps);
    if (newSheet) updatedSheet = newSheet;

    if (nSubSteps.length) {
      updatedSheet.steps.push({
        type: 'Poderes',
        label: `Novo poder Geral`,
        value: nSubSteps,
      });
    } else {
      subSteps.push({
        name: `Novo poder Geral`,
        value: newPower.name,
      });
    }

    updatedSheet.sheetActionHistory.push({
      source: {
        type: 'levelUp',
        level: updatedSheet.nivel,
      },
      changes: [
        {
          type: 'PowerAdded',
          powerName: newPower.name,
        },
      ],
    });
  }

  // Apply newly available class abilities for this level
  const originalAbilities =
    updatedSheet.classe.originalAbilities || updatedSheet.classe.abilities;
  const newlyAvailableAbilities = originalAbilities.filter(
    (ability) => ability.nivel === updatedSheet.nivel
  );

  if (newlyAvailableAbilities.length > 0) {
    const abilitySubSteps: SubStep[] = [];

    newlyAvailableAbilities.forEach((ability) => {
      const randomSelections: SelectionOptions = {};
      if (grantOption && grantByOption?.abilityName === ability.name) {
        randomSelections.chosenOption = [grantOption];
      }
      ability.sheetActions?.forEach(({ action }) => {
        if (action.type !== 'grantSuperiorItem') return;
        randomSelections.superiorItem = pickRandomSuperiorItem(
          updatedSheet,
          action.groups,
          action.pick,
          supplements ?? [SupplementId.TORMENTA20_CORE]
        );
      });
      const [newSheet, newSubSteps] = applyPower(
        updatedSheet,
        ability,
        _.isEmpty(randomSelections) ? undefined : randomSelections
      );
      updatedSheet = newSheet;
      abilitySubSteps.push(...newSubSteps);
    });

    if (abilitySubSteps.length) {
      updatedSheet.steps.push({
        type: 'Poderes',
        label: `Novas habilidades de classe (Nível ${updatedSheet.nivel})`,
        value: abilitySubSteps,
      });
    }

    updatedSheet.sheetActionHistory.push({
      source: {
        type: 'levelUp',
        level: updatedSheet.nivel,
      },
      changes: newlyAvailableAbilities.map((ability) => ({
        type: 'PowerAdded',
        powerName: ability.name,
      })),
    });

    // Update displayed abilities to include newly available ones.
    // A lista é reconstruída a partir de `originalAbilities` (snapshot do
    // catálogo), então os campos do usuário precisam ser capturados ANTES e
    // reaplicados — senão rolagens/efeitos/nome custom somem ao subir de nível.
    const userAbilityFields = captureUserAbilityFields(
      updatedSheet.classe.abilities
    );
    const allAvailableAbilities = originalAbilities.filter(
      (ability) => ability.nivel <= updatedSheet.nivel
    );
    updatedSheet.classe.abilities = restoreUserAbilityFields(
      allAvailableAbilities,
      userAbilityFields
    );

    // Apply text modifications from chooseFromOptions history
    applyOptionChosenTexts(updatedSheet);
  }

  // Dano desarmado (Briga, Estilo Desarmado, Corpo Aberrante).
  const newUnarmedDice = updateUnarmedRolls(updatedSheet);
  if (newUnarmedDice) {
    updatedSheet.steps.push({
      type: 'Poderes',
      label: 'Dano Desarmado',
      value: [{ name: 'Dano desarmado aumenta', value: newUnarmedDice }],
    });
  }

  return updatedSheet;
}

export function applyManualLevelUp(
  sheet: CharacterSheet,
  selections: import('../interfaces/WizardSelections').LevelUpSelections
): CharacterSheet {
  let updatedSheet = cloneDeep(sheet);

  // Initialize classLevels BEFORE incrementing nivel to avoid counting the new level as primary class.
  // Se já existe mas está dessincronizado com nivel (ex.: nível foi reduzido manualmente sem
  // aparar classLevels), reconcilia antes do push para não acumular um nível extra fantasma.
  if (!updatedSheet.classLevels) {
    updatedSheet.classLevels = initializeClassLevels(updatedSheet);
  } else if (updatedSheet.classLevels.length !== updatedSheet.nivel) {
    updatedSheet.classLevels = reconcileClassLevels(
      updatedSheet.classLevels,
      updatedSheet.nivel,
      updatedSheet.classe.name,
      updatedSheet.classe.subname
    );
  }

  updatedSheet.nivel += 1;

  // Picks adicionais concedidos ao subir de nível por ações `chooseFromOptions`
  // com config `levelUp` (caso aditivo). Anexa as escolhas deste nível ao mapa
  // persistido `optionChoices`; o recálculo final (chamado pelo caller após
  // todos os level-ups) reproduz o conjunto acumulado e aplica os bônus. Não
  // aplicamos os bônus inline porque o recálculo é a fonte autoritativa.
  if (
    selections.levelUpOptionPicks &&
    Object.keys(selections.levelUpOptionPicks).length > 0
  ) {
    const merged: Record<string, string[]> = {
      ...(updatedSheet.optionChoices || {}),
    };
    Object.entries(selections.levelUpOptionPicks).forEach(
      ([optionKey, picks]) => {
        if (picks && picks.length > 0) {
          merged[optionKey] = [...(merged[optionKey] || []), ...picks];
        }
      }
    );
    updatedSheet.optionChoices = merged;
  }

  // Troca do poder escolhido por uma origem que permite re-escolher entre
  // aventuras (Cosmopolita, Citadino Abastado). Zera a escolha anterior antes
  // de reaplicar: o replay do `chooseFromOptions` prioriza `optionChoices` e
  // ignora a seleção manual, e `isActionAlreadyApplied` casa `getClassPower`
  // com `PowerAdded` — sem o reset a troca não acontece. Ver
  // `resetOriginPowerChoice`.
  if (selections.originPowerSwaps) {
    Object.entries(selections.originPowerSwaps).forEach(
      ([powerName, powerSelections]) => {
        const originPower = updatedSheet.origin?.powers?.find(
          (power) => power.name === powerName
        );
        // Troca começada pela metade (ramo escolhido, poder não) é descartada:
        // sem `powers` o `applyPower` sortearia um poder em silêncio.
        if (!originPower || !powerSelections.powers?.length) return;

        resetOriginPowerChoice(updatedSheet, originPower, {
          reverseGranted: true,
        });
        const [swapped, swapSubSteps] = applyPower(
          updatedSheet,
          originPower,
          powerSelections,
          undefined,
          { grantedSelections: selections.originPowerSwaps }
        );
        updatedSheet = swapped;
        if (swapSubSteps.length > 0) {
          updatedSheet.steps.push({
            type: 'Poderes',
            label: `Benefício da Origem (${originPower.name})`,
            value: swapSubSteps,
          });
        }
      }
    );
  }

  // Multiclass: resolve selected class for this level
  const selectedClassName =
    selections.selectedClassName || updatedSheet.classe.name;
  const { selectedClassSubname } = selections;
  const selectedClassDesc = findClassDescription(
    selectedClassName,
    selectedClassSubname
  );
  const newEntry: ClassLevelEntry = {
    level: updatedSheet.nivel,
    className: selectedClassName,
    classSubname: selectedClassSubname,
  };
  updatedSheet.classLevels.push(newEntry);

  // Compute new class level for the selected class
  const newClassLevel = getClassLevel(updatedSheet, selectedClassName);
  const isFirstLevelInClass = newClassLevel === 1;

  // Multiclasse: as escolhas do 1º nível na classe (linhagem, deus) seguem
  // valendo nos níveis seguintes — o assistente só as pergunta uma vez.
  const classSetup = resolveClassSetup(
    updatedSheet,
    selectedClassName,
    selections.classSetup
  );
  if (classSetup && selectedClassName !== updatedSheet.classe.name) {
    updatedSheet.multiclassSetups = {
      ...(updatedSheet.multiclassSetups || {}),
      [selectedClassName]: classSetup,
    };
  }

  // Linhagem Rubra pega na multiclasse: a escolha do atributo vale para a
  // ficha toda (a perda por poderes da Tormenta não é por classe).
  if (
    isFirstLevelInClass &&
    classSetup?.feiticeiroLinhagem === 'Linhagem Rubra' &&
    classSetup.linhagemRubraAtributo
  ) {
    updatedSheet.linhagemRubraAtributo = classSetup.linhagemRubraAtributo;
  }

  // Multiclass: persist spellPath for new caster class
  if (isFirstLevelInClass) {
    const newSpellPath = buildSpellPathFromSetup(
      selectedClassName,
      selectedClassSubname,
      selections.classSetup
    );
    if (newSpellPath) {
      updatedSheet.multiclassSpellPaths = {
        ...(updatedSheet.multiclassSpellPaths || {}),
        [selectedClassName]: serializeSpellPath(
          newSpellPath,
          selectedClassName,
          selectedClassSubname
        ),
      };
    }
  }

  // Use selected class for PV/PM calculations
  const activeClassForCalc = selectedClassDesc || updatedSheet.classe;

  // Check if there's an HP attribute replacement (Dom da Esperança)
  const hpAttribute = getHpAttribute(updatedSheet);

  // PV: always use addpv (subsequent level PV) from selected class
  let addPv =
    activeClassForCalc.addpv + updatedSheet.atributos[hpAttribute].value;

  if (addPv < 1) addPv = 1;

  const newPvTotal = updatedSheet.pv + addPv;

  // PM: use selected class's addpm (or pm for first level in a new class)
  const pmFromClass = isFirstLevelInClass
    ? activeClassForCalc.pm
    : activeClassForCalc.addpm;

  // Calculate PM bonus from sheetBonuses that scale with level
  // We need to add the incremental bonus for the new level
  const levelCalcPMBonus = getLevelCalcPMIncrement(
    updatedSheet,
    activeClassForCalc
  );

  const newPmTotal = updatedSheet.pm + pmFromClass + levelCalcPMBonus;

  const subSteps = [];

  // Aumentar PV e PM
  const classLabel =
    selectedClassName !== updatedSheet.classe.name
      ? ` [${selectedClassName}]`
      : '';
  subSteps.push(
    {
      name: `PV (${updatedSheet.pv} + ${addPv} por nível${classLabel} - ${hpAttribute})`,
      value: newPvTotal,
    },
    {
      name: `PM (${updatedSheet.pm} + ${pmFromClass}${classLabel}${
        levelCalcPMBonus > 0 ? ` + ${levelCalcPMBonus} bônus racial` : ''
      } por nível)`,
      value: newPmTotal,
    }
  );

  updatedSheet.pv = newPvTotal;
  updatedSheet.pm = newPmTotal;

  // Recalcular valor das perícias
  const skillTrainingMod = (trained: boolean, level: number) => {
    if (!trained) return 0;

    if (level >= 7 && level < 15) return 4;
    if (level >= 15) return 6;

    return 2;
  };

  const newCompleteSkills = updatedSheet.completeSkills?.map((sk) => ({
    ...sk,
    halfLevel: Math.floor(updatedSheet.nivel / 2),
    training: skillTrainingMod(
      Object.values(updatedSheet.skills).includes(sk.name),
      updatedSheet.nivel
    ),
  }));

  updatedSheet.completeSkills = newCompleteSkills;

  // Magia escolhida para o poder do nível (Foco em Magia). Só a do poder
  // selecionado: voltar e trocar de poder não deixa escolha órfã.
  const levelPower = {
    class: selections.selectedClassPower,
    general: selections.selectedGeneralPower,
    almaLivre: selections.selectedAlmaLivrePower,
  }[selections.powerChoice];
  const levelPowerChoices =
    levelPower && selections.spellModifierChoices?.[levelPower.name];
  if (levelPower && levelPowerChoices) {
    updatedSheet.spellModifierChoices = {
      ...updatedSheet.spellModifierChoices,
      [levelPower.name]: levelPowerChoices,
    };
  }

  // Aplicar magias selecionadas manualmente
  if (selections.spellsLearned && selections.spellsLearned.length > 0) {
    // Filter out duplicates before adding
    const uniqueSelectedSpells = selections.spellsLearned.filter(
      (newSpell) =>
        !updatedSheet.spells.some((existing) => existing.nome === newSpell.nome)
    );
    updatedSheet.spells.push(...uniqueSelectedSpells);

    selections.spellsLearned.forEach((spell) => {
      subSteps.push({
        name: `Nova magia (${spell.spellCircle})`,
        value: spell.nome,
      });
    });

    updatedSheet.sheetActionHistory.push({
      source: {
        type: 'levelUp',
        level: updatedSheet.nivel,
      },
      changes: [
        {
          type: 'SpellsLearned',
          spellNames: selections.spellsLearned.map((spell) => spell.nome),
        },
      ],
    });
  }

  // Engenhocas fabricadas neste nível (Inventor com Engenhoqueiro). Entram como
  // magias já marcadas; o custo de fabricação sai do dinheiro e fica no
  // histórico para o "desfazer nível" devolver.
  if (
    selections.engenhocasFabricadas &&
    selections.engenhocasFabricadas.length > 0
  ) {
    const novasEngenhocas = selections.engenhocasFabricadas.filter(
      (newSpell) =>
        !updatedSheet.spells.some((existing) => existing.nome === newSpell.nome)
    );
    updatedSheet.spells.push(...novasEngenhocas);

    novasEngenhocas.forEach((spell) => {
      const displayName = getSpellDisplayName(spell);
      subSteps.push({
        name: 'Engenhoca fabricada',
        value:
          displayName === spell.nome
            ? spell.nome
            : `${displayName} (simula ${spell.nome})`,
      });
    });

    const changes: SheetActionReceipt[] = [
      {
        type: 'SpellsLearned',
        spellNames: novasEngenhocas.map((spell) => spell.nome),
      },
    ];

    const cost = Math.min(
      Math.max(0, selections.engenhocasCost ?? 0),
      updatedSheet.dinheiro ?? 0
    );
    if (cost > 0) {
      updatedSheet.dinheiro = (updatedSheet.dinheiro ?? 0) - cost;
      subSteps.push({ name: 'Dinheiro gasto', value: `T$ ${cost}` });
      changes.push({ type: 'MoneySpent', amount: cost });
    }

    updatedSheet.sheetActionHistory.push({
      source: {
        type: 'levelUp',
        level: updatedSheet.nivel,
      },
      changes,
    });
  }

  // Poderes concedidos já na ficha que ganham mais perícias por patamar (ex.:
  // Biblioteca Divina). Ao cruzar um patamar, aplica a escolha do jogador
  // nesta mesma passada — sem isso, o recálculo final concederia a perícia
  // sorteada aleatoriamente (por falta de manualSelections).
  if (
    getPlateauByLevel(updatedSheet.nivel) >
    getPlateauByLevel(updatedSheet.nivel - 1)
  ) {
    // Poderes concedidos por divindade (ex.: Biblioteca Divina) NÃO ficam em
    // `generalPowers` — moram em `devoto.poderes`, um campo separado.
    const scalingPowers = [
      ...(updatedSheet.generalPowers || []),
      ...(updatedSheet.devoto?.poderes || []),
    ].filter((power) =>
      power.sheetActions?.some(
        (sa) =>
          sa.action.type === 'learnSkill' && sa.action.perTierAboveIniciante
      )
    );
    scalingPowers.forEach((power) => {
      const powerSelections = selections.powerEffectSelections?.[power.name];
      if (!powerSelections) return;
      const [newSheet, newSubSteps] = applyPower(
        updatedSheet,
        power,
        powerSelections
      );
      updatedSheet = newSheet;
      subSteps.push(...newSubSteps);
    });
  }

  updatedSheet.steps.push({
    type: 'Poderes',
    label: `Nível ${updatedSheet.nivel}`,
    value: subSteps,
  });

  // Aplicar poder escolhido (classe ou geral)
  if (selections.powerChoice === 'class' && selections.selectedClassPower) {
    const nSubSteps: SubStep[] = [];
    const newPower = resolveHerancaPower(updatedSheet, {
      ...selections.selectedClassPower,
      className: selectedClassName, // Track which class granted this power
    });

    if (updatedSheet.classPowers) {
      updatedSheet.classPowers.push(newPower);

      const [newSheet, newSubSteps] = applyPower(
        updatedSheet,
        newPower,
        selections.powerEffectSelections?.[newPower.name],
        true
      );
      nSubSteps.push(...newSubSteps);
      if (newSheet) updatedSheet = newSheet;

      if (nSubSteps.length) {
        updatedSheet.steps.push({
          type: 'Poderes',
          label: `Novo poder de ${selectedClassName}`,
          value: nSubSteps,
        });
      } else {
        subSteps.push({
          name: `Novo poder de ${selectedClassName}`,
          value: newPower.name,
        });
      }

      updatedSheet.sheetActionHistory.push({
        source: {
          type: 'levelUp',
          level: updatedSheet.nivel,
        },
        changes: [
          {
            type: 'PowerAdded',
            powerName: newPower.name,
          },
        ],
      });
    }
  } else if (
    selections.powerChoice === 'almaLivre' &&
    selections.selectedAlmaLivrePower
  ) {
    const nSubSteps: SubStep[] = [];
    const newPower = selections.selectedAlmaLivrePower;

    if (updatedSheet.classPowers) {
      updatedSheet.classPowers.push(newPower);

      const [newSheet, newSubSteps] = applyPower(
        updatedSheet,
        newPower,
        selections.powerEffectSelections?.[newPower.name],
        true
      );
      nSubSteps.push(...newSubSteps);
      if (newSheet) updatedSheet = newSheet;

      const almaLivreLabel = `Poder de Alma Livre (${
        updatedSheet.almaLivreClass || 'Classe'
      })`;

      if (nSubSteps.length) {
        updatedSheet.steps.push({
          type: 'Poderes',
          label: almaLivreLabel,
          value: nSubSteps,
        });
      } else {
        subSteps.push({
          name: almaLivreLabel,
          value: newPower.name,
        });
      }

      updatedSheet.sheetActionHistory.push({
        source: {
          type: 'levelUp',
          level: updatedSheet.nivel,
        },
        changes: [
          {
            type: 'PowerAdded',
            powerName: newPower.name,
          },
        ],
      });
    }
  } else if (
    selections.powerChoice === 'general' &&
    selections.selectedGeneralPower
  ) {
    const nSubSteps: SubStep[] = [];
    const newPower = selections.selectedGeneralPower;
    updatedSheet.generalPowers.push(newPower);

    const [newSheet, newSubSteps] = applyPower(
      updatedSheet,
      newPower,
      selections.powerEffectSelections?.[newPower.name],
      true
    );
    nSubSteps.push(...newSubSteps);
    if (newSheet) updatedSheet = newSheet;

    if (nSubSteps.length) {
      updatedSheet.steps.push({
        type: 'Poderes',
        label: `Novo poder Geral`,
        value: nSubSteps,
      });
    } else {
      subSteps.push({
        name: `Novo poder Geral`,
        value: newPower.name,
      });
    }

    updatedSheet.sheetActionHistory.push({
      source: {
        type: 'levelUp',
        level: updatedSheet.nivel,
      },
      changes: [
        {
          type: 'PowerAdded',
          powerName: newPower.name,
        },
      ],
    });
  }

  // Apply newly available class abilities for this level
  // For multiclass: use selected class's abilities filtered by CLASS level,
  // plus any setup abilities (e.g. Feiticeiro linhagem)
  const baseAbilitiesForLevel = getBaseAbilitiesForLevelUp(
    updatedSheet.classe,
    selectedClassDesc,
    selectedClassName
  );
  const setupAbilities = getClassSetupAbilities(selectedClassName, classSetup);
  const newlyAvailableAbilities = [
    ...baseAbilitiesForLevel,
    ...setupAbilities,
  ].filter((ability) => ability.nivel === newClassLevel);

  if (newlyAvailableAbilities.length > 0) {
    const abilitySubSteps: SubStep[] = [];

    newlyAvailableAbilities.forEach((ability) => {
      const [newSheet, newSubSteps] = applyPower(
        updatedSheet,
        // Multiclasse: a habilidade pertence à classe escolhida para ESTE
        // nível, não à classe primária da ficha. Sem isso, ações como
        // grantSpecificClassPower procuram o poder no catálogo errado.
        { ...ability, sourceClassName: selectedClassName },
        selections.abilityEffectSelections?.[ability.name]
      );
      // Mesmo guard do branch de poderes: nunca substituir a ficha por um
      // retorno vazio de applyPower.
      if (newSheet) {
        updatedSheet = newSheet;
      }
      abilitySubSteps.push(...newSubSteps);

      // Treinador: aplicar efeitos de Treino Especializado no level-up
      if (
        ability.name === 'Treino Especializado' &&
        updatedSheet.companions?.length
      ) {
        const treinoChoice = updatedSheet.sheetActionHistory
          .flatMap((entry) => entry.changes)
          .find(
            (change) =>
              change.type === 'OptionChosen' &&
              change.optionKey === 'treinoEspecializado'
          );

        if (treinoChoice && treinoChoice.type === 'OptionChosen') {
          if (treinoChoice.chosenName === 'Conquistar pelos Números') {
            const trainerCha =
              updatedSheet.atributos[Atributo.CARISMA]?.value ?? 0;
            const {
              companionName,
              companionType,
              companionSize,
              companionWeaponDamageType,
              companionSpiritEnergyType,
              companionSkills,
              companionTricks,
            } = selections;
            // Usa a personalização feita no wizard quando completa; fallback
            // aleatório (retrocompatibilidade/robustez)
            const secondCompanion =
              companionType &&
              companionSize &&
              companionWeaponDamageType &&
              companionSkills?.length &&
              companionTricks?.length
                ? createCompanion({
                    name: companionName,
                    type: companionType,
                    size: companionSize,
                    weaponDamageType: companionWeaponDamageType,
                    spiritEnergyType: companionSpiritEnergyType,
                    skills: companionSkills,
                    tricks: companionTricks,
                    trainerLevel: newClassLevel,
                    trainerCharisma: trainerCha,
                  })
                : generateRandomCompanion(newClassLevel, trainerCha);
            updatedSheet.companions.push(secondCompanion);
            abilitySubSteps.push({
              name: 'Conquistar pelos Números',
              value: `Segundo melhor amigo: ${
                secondCompanion.name ? `${secondCompanion.name} — ` : ''
              }${secondCompanion.companionType} ${secondCompanion.size}`,
            });
          } else if (treinoChoice.chosenName === 'Treino Intensivo') {
            updatedSheet.companions[0] = {
              ...updatedSheet.companions[0],
              treinoIntensivo: true,
            };
            abilitySubSteps.push({
              name: 'Treino Intensivo',
              value: 'Melhor amigo recebe PV extra, RD e truque adicional',
            });
          }
        }
      }
    });

    if (abilitySubSteps.length) {
      updatedSheet.steps.push({
        type: 'Poderes',
        label: `Novas habilidades de ${selectedClassName} (Nível ${newClassLevel})`,
        value: abilitySubSteps,
      });
    }

    updatedSheet.sheetActionHistory.push({
      source: {
        type: 'levelUp',
        level: updatedSheet.nivel,
      },
      changes: newlyAvailableAbilities.map((ability) => ({
        type: 'PowerAdded',
        powerName: ability.name,
      })),
    });
  }

  // Update displayed abilities for primary class (always reflect current character level).
  // Mesmo cuidado do `levelUp`: capturar os campos do usuário antes do rebuild.
  const userAbilityFields = captureUserAbilityFields(
    updatedSheet.classe.abilities
  );
  const primaryOriginalAbilities =
    updatedSheet.classe.originalAbilities || updatedSheet.classe.abilities;
  const primaryClassLevel = getClassLevel(
    updatedSheet,
    updatedSheet.classe.name
  );
  const allAvailableAbilities = primaryOriginalAbilities.filter(
    (ability) => ability.nivel <= primaryClassLevel
  );

  // For multiclass: also include newly available abilities from secondary classes
  if (
    selectedClassName !== updatedSheet.classe.name &&
    newlyAvailableAbilities.length > 0
  ) {
    allAvailableAbilities.push(...newlyAvailableAbilities);
  }

  updatedSheet.classe.abilities = restoreUserAbilityFields(
    allAvailableAbilities,
    userAbilityFields
  );

  // Apply text modifications from chooseFromOptions history
  applyOptionChosenTexts(updatedSheet);

  // Treinador: aplicar truques do parceiro selecionados no level up
  // Pode incluir o truque automático do nível ('auto') E o truque concedido
  // pelo poder "Ensinar Truque" ('power'), em qualquer um dos companheiros.
  if (
    selections.companionTrickSelections?.length &&
    updatedSheet.companions?.length
  ) {
    selections.companionTrickSelections.forEach((entry) => {
      const targetIdx = Math.min(
        entry.companionIndex,
        updatedSheet.companions!.length - 1
      );
      // Dedup defensivo: ignora seleção duplicada de truque não-repetível
      const trickDef = getCompanionTrickDefinition(entry.trick.name);
      const canRepeat = !!trickDef?.requirements?.canRepeat;
      if (
        !canRepeat &&
        updatedSheet.companions![targetIdx].tricks.some(
          (t) => t.name === entry.trick.name
        )
      ) {
        return;
      }
      updatedSheet.companions = updatedSheet.companions!.map(
        (companion, idx) => {
          if (idx !== targetIdx) return companion;
          const next = {
            ...companion,
            tricks: [
              ...companion.tricks,
              { ...entry.trick, level: updatedSheet.nivel },
            ],
          };
          if (entry.spell) {
            const spellWithKey = {
              ...entry.spell,
              customKeyAttr: Atributo.CARISMA,
            };
            next.spells = [...(companion.spells || []), spellWithKey];
          }
          return next;
        }
      );

      const isPowerTrick = entry.reason === 'power';
      updatedSheet.sheetActionHistory.push({
        source: isPowerTrick
          ? {
              type: 'power',
              name: 'Ensinar Truque',
              className: 'Treinador',
            }
          : { type: 'class', className: 'Treinador' },
        powerName: isPowerTrick ? 'Ensinar Truque' : 'Truque do Melhor Amigo',
        changes: [
          {
            type: 'CompanionTrickLearned',
            companionIndex: targetIdx,
            trickName: entry.trick.name,
            choices: entry.trick.choices,
            spellName: entry.spell?.nome,
            level: updatedSheet.nivel,
          },
        ],
      });
    });
  }

  // Multiclasse: primeiro nível de Treinador cria o Melhor Amigo
  if (
    isFirstLevelInClass &&
    selectedClassName === 'Treinador' &&
    selections.companionType &&
    selections.companionSize &&
    selections.companionWeaponDamageType &&
    selections.companionSkills &&
    selections.companionTricks &&
    !updatedSheet.companions?.length
  ) {
    const trainerCharisma =
      updatedSheet.atributos[Atributo.CARISMA]?.value ?? 0;
    updatedSheet.companions = [
      createCompanion({
        name: selections.companionName,
        type: selections.companionType,
        size: selections.companionSize,
        weaponDamageType: selections.companionWeaponDamageType,
        spiritEnergyType: selections.companionSpiritEnergyType,
        skills: selections.companionSkills,
        tricks: selections.companionTricks,
        trainerLevel: 1,
        trainerCharisma,
      }),
    ];
  }

  return updatedSheet;
}

const calculateBonusValue = (
  sheet: CharacterSheet,
  bonus: StatModifier,
  source?: SheetChangeSource
) => {
  const resolveClassLevel = (): number => {
    if (source?.type === 'power' && source.fixedClassLevel !== undefined) {
      return source.fixedClassLevel;
    }
    const className = source?.type === 'power' ? source.className : undefined;
    return className ? getClassLevel(sheet, className) : sheet.nivel;
  };

  if (bonus.type === 'Attribute') {
    return sheet.atributos[bonus.attribute].value;
  }
  if (bonus.type === 'LevelCalc') {
    let filledFormula = bonus.formula.replace(
      /{level}/g,
      sheet.nivel.toString()
    );
    if (filledFormula.includes('{classLevel}')) {
      filledFormula = filledFormula.replace(
        /{classLevel}/g,
        resolveClassLevel().toString()
      );
    }
    // eslint-disable-next-line no-eval
    return eval(filledFormula);
  }
  if (bonus.type === 'DistinctionPowersCalc') {
    const filledFormula = bonus.formula.replace(
      /\{distPowQtd\}/g,
      countDistinctionPowers(sheet, bonus.distinctionId).toString()
    );
    // eslint-disable-next-line no-eval
    return eval(filledFormula);
  }
  if (bonus.type === 'TormentaPowersCalc') {
    const filledFormula = bonus.formula.replace(
      /\{tPowQtd\}/g,
      countTormentaPowers(sheet).toString()
    );
    // eslint-disable-next-line no-eval
    return eval(filledFormula);
  }
  if (bonus.type === 'SpecialAttribute') {
    if (bonus.attribute === 'spellKeyAttr') {
      let attr = sheet.classe.spellPath?.keyAttribute;

      // Multiclass fallback: if primary class has no spellPath, check secondary
      if (!attr && sheet.multiclassSpellPaths) {
        const spellPathEntries = Object.values(sheet.multiclassSpellPaths);
        if (spellPathEntries.length > 0) {
          attr = spellPathEntries[0].keyAttribute;
        }
      }

      return sheet.atributos[
        attr || sheet.overrideKeyAttribute || Atributo.CARISMA
      ].value;
    }
  }
  if (bonus.type === 'CappedAttribute') {
    const attrValue = sheet.atributos[bonus.attribute]?.value ?? 0;
    const cap =
      bonus.capBy === 'classLevel' ? resolveClassLevel() : sheet.nivel;
    return Math.max(0, Math.min(attrValue, cap));
  }
  if (bonus.type === 'LevelBreakpoints') {
    const lvl = bonus.by === 'classLevel' ? resolveClassLevel() : sheet.nivel;
    let best: { fromLevel: number; value: number } | null = null;
    bonus.breakpoints.forEach((bp) => {
      if (lvl >= bp.fromLevel && (!best || bp.fromLevel > best.fromLevel)) {
        best = bp;
      }
    });
    return best ? (best as { fromLevel: number; value: number }).value : 0;
  }
  if (bonus.type === 'ScaledValue') {
    let v = 0;
    if (bonus.base.kind === 'fixed') v = bonus.base.value;
    else if (bonus.base.kind === 'level') v = sheet.nivel;
    else if (bonus.base.kind === 'spellCircle')
      v = getHighestSpellCircle(sheet);
    else if (bonus.base.kind === 'attribute')
      v = sheet.atributos[bonus.base.attribute]?.value ?? 0;
    if (bonus.capByLevel) v = Math.min(v, sheet.nivel);
    if (bonus.capByAttribute)
      v = Math.min(v, sheet.atributos[bonus.capByAttribute]?.value ?? 0);
    return Math.max(0, v);
  }
  if (bonus.type === 'Fixed') {
    return bonus.value;
  }
  return 0;
};

/**
 * Motor de derivação da geração ALEATÓRIA. O espelho do wizard/recálculo é
 * `recalculateSheet` — os dois divergem em silêncio, então toda regra nova
 * precisa entrar nos dois e ser coberta por teste nos dois.
 *
 * Exportado para os testes conseguirem exercitar este caminho diretamente, sem
 * depender do sorteio de `gerarFicha`.
 *
 * Exceção conhecida à simetria: bônus de EQUIPAMENTO não têm espelho aqui. Este
 * motor só consome `sheet.sheetBonuses` já preenchido; quem coleta os bônus dos
 * itens da mochila é `applyEquipmentBonuses`, que existe apenas no
 * `recalculateSheet`. Por isso o gate de "peça de Vestuário guardada não aplica
 * bônus" mora só lá.
 */
export const applyStatModifiers = (
  _sheet: CharacterSheet,
  manualSelections?: SelectionOptions
) => {
  const sheet = _.cloneDeep(_sheet);

  // Zera o mapa de modificador temporário de atributo ANTES do laço abaixo, que
  // o reconstrói somando os alvos `Attribute`. Este motor é incremental (`+=`)
  // e não limpa `sheetBonuses` como o Step 1 do `recalculateSheet`, então sem
  // isto uma segunda passada compõe o delta em cima do anterior.
  sheet.atributosTemporarios = undefined;

  // Remove bônus cuja condição (opcional) não é satisfeita antes de aplicar
  // qualquer um — gateia todos os consumidores abaixo nesta função.
  sheet.sheetBonuses = sheet.sheetBonuses.filter((bonus) =>
    isBonusActive(sheet, bonus)
  );

  // PM extras de deus menor: entram como bônus para que o total e o
  // passo-a-passo da ficha saiam da mesma fonte. Ver `getDeusMenorPmBonus`.
  const deusMenorPm = getDeusMenorPmBonus(sheet);
  if (deusMenorPm > 0) {
    sheet.sheetBonuses.push({
      source: {
        type: 'divinity',
        divinityName: sheet.devoto?.divindade.name ?? '',
      },
      target: { type: 'PM' },
      modifier: { type: 'Fixed', value: deusMenorPm },
    });
  }

  // Encouraçado/Encastelado: o valor escala com os outros poderes da ficha, então
  // não cabe como `sheetBonuses` estático no dado do poder. Injetado aqui (o
  // espelho do Step 8.5 de `recalculateSheet`) para o loop abaixo somar tanto a
  // Defesa quanto a RD. Auto-gateado por armadura pesada VESTIDA — entra depois
  // do filtro de `isBonusActive`, então um `condition` aqui não seria aplicado.
  sheet.sheetBonuses.push(...getHeavyArmorPowerBonuses(sheet));

  // Carapaça Kappa: espelho do Step 8.5 de `recalculateSheet`. Depois do push
  // acima porque a habilidade inspeciona se algo mais já soma Constituição na
  // Defesa. Ver `getCarapacaKappaBonuses`.
  sheet.sheetBonuses.push(...getCarapacaKappaBonuses(sheet));

  // Substituição de atributo em escopo de ficha (Usurpador, "Poder de Clérigo").
  // Espelho do Step 7.47 de `recalculateSheet`: precisa rodar nos DOIS motores,
  // depois dos bônus coletados e antes do loop que os consome.
  applyAttributeSubstitution(sheet);

  const pvSubSteps: SubStep[] = [];
  const pmSubSteps: SubStep[] = [];
  const defSubSteps: SubStep[] = [];
  const skillSubSteps: SubStep[] = [];
  const displacementSubSteps: SubStep[] = [];
  const armorPenaltySubSteps: SubStep[] = [];
  const modifySkillAttributeSubSteps: SubStep[] = [];

  sheet.sheetBonuses.forEach((bonus) => {
    const bonusValue = calculateBonusValue(sheet, bonus.modifier, bonus.source);
    const getSubStepName = (source: SheetChangeSource) => {
      if (source.type === 'power') {
        return `${source.name}:`;
      }
      if (source.type === 'levelUp') {
        return `Nível ${source.level}:`;
      }
      // Assumindo que as únicas fontes de bonus são poderes e levelUp
      return '';
    };
    const subStepName: string = getSubStepName(bonus.source);

    if (bonus.target.type === 'PV') {
      sheet.pv += bonusValue;
      pvSubSteps.push({
        name: subStepName,
        value: `${bonusValue}`,
      });
    } else if (bonus.target.type === 'PM') {
      // Tradição Perdida: substitui a contribuição do atributo-chave da classe
      // (habilidade "Magias") no total de PM pelo atributo escolhido no poder
      // (com cap).
      const tradicaoPerdidaPm = isClassSpellcastingPmBonus(bonus)
        ? getTradicaoPerdidaPmValue(sheet)
        : null;
      const pmValue = tradicaoPerdidaPm ?? bonusValue;
      sheet.pm += pmValue;
      pmSubSteps.push({
        name: subStepName,
        value: `${pmValue}`,
      });
    } else if (bonus.target.type === 'Defense') {
      sheet.defesa += bonusValue;
      defSubSteps.push({
        name: subStepName,
        value: `${bonusValue}`,
      });
    } else if (bonus.target.type === 'Skill') {
      const skillName = bonus.target.name;

      // TODO: Adicionar bonus bom pra oficios
      if (skillName === Skill.OFICIO) {
        // console.warn('need good bonus for OFICIO skill');
      }

      addOtherBonusToSkill(sheet, skillName, bonusValue);

      skillSubSteps.push({
        name: subStepName,
        value: `${bonusValue} em ${skillName}`,
      });
    } else if (bonus.target.type === 'UntrainedSkills') {
      // Espelha o Step 8 do recalculateSheet (Herói dos Sete Instrumentos).
      const untrainedSkillNames = (sheet.completeSkills || [])
        .filter((skill) => !skill.training)
        .map((skill) => skill.name);
      untrainedSkillNames.forEach((skillName) => {
        addOtherBonusToSkill(sheet, skillName, bonusValue);
      });

      skillSubSteps.push({
        name: subStepName,
        value: `${bonusValue} em perícias não treinadas`,
      });
    } else if (bonus.target.type === 'AllAttackBonus') {
      // Testes de ataque = testes de Luta/Pontaria (mesmo roteamento do
      // recalculateSheet).
      addOtherBonusToSkill(sheet, Skill.LUTA, bonusValue);
      addOtherBonusToSkill(sheet, Skill.PONTARIA, bonusValue);

      skillSubSteps.push({
        name: subStepName,
        value: `${bonusValue} em Luta e Pontaria`,
      });
    } else if (bonus.target.type === 'Displacement') {
      sheet.displacement += bonusValue;

      displacementSubSteps.push({
        name: subStepName,
        value: `${bonusValue}m`,
      });
    } else if (bonus.target.type === 'MaxSpaces') {
      sheet.maxSpaces += bonusValue;

      displacementSubSteps.push({
        name: subStepName,
        value: `${bonusValue} espaços de carga`,
      });
    } else if (bonus.target.type === 'ArmorPenalty') {
      sheet.extraArmorPenalty = (sheet.extraArmorPenalty || 0) + bonusValue;

      armorPenaltySubSteps.push({
        name: subStepName,
        value: `${bonusValue}`,
      });
    } else if (bonus.target.type === 'PickSkill') {
      let pickedSkills: Skill[];
      const { optionKey } = bonus.target;
      const persisted = optionKey
        ? sheet.optionChoices?.[optionKey]
        : undefined;

      // Prioridade: escolha manual → escolha persistida (replay) → aleatório.
      if (manualSelections?.skills && manualSelections.skills.length > 0) {
        pickedSkills = manualSelections.skills.slice(
          0,
          bonus.target.pick
        ) as Skill[];
      } else if (persisted && persisted.length > 0) {
        pickedSkills = persisted.slice(0, bonus.target.pick) as Skill[];
      } else {
        // Sorteio, preferindo perícias já treinadas — um bônus numa perícia
        // que o personagem não usa (ex.: Ofício não treinado) é desperdiçado.
        const { skills: options, pick } = bonus.target;
        const trained = options.filter((skill) => sheet.skills.includes(skill));
        pickedSkills = pickFromArray(
          trained,
          Math.min(pick, trained.length),
          'Perícias do bônus'
        );
        if (pickedSkills.length < pick) {
          pickedSkills = [
            ...pickedSkills,
            ...pickFromArray(
              options.filter((skill) => !trained.includes(skill)),
              pick - pickedSkills.length,
              'Perícias do bônus'
            ),
          ];
        }
      }

      // Persiste a escolha (homebrew com optionKey) para o replay no recalc.
      if (optionKey && pickedSkills.length > 0) {
        sheet.optionChoices = {
          ...(sheet.optionChoices || {}),
          [optionKey]: pickedSkills,
        };
      }

      pickedSkills.forEach((skill) => {
        // TODO: Adicionar bonus bom pra oficios
        if (skill === Skill.OFICIO) {
          // console.warn('need good bonus for OFICIO skill');
        }

        addOtherBonusToSkill(sheet, skill, bonusValue);
      });
    } else if (bonus.target.type === 'DamageReduction') {
      const { damageType } = bonus.target;
      if (!sheet.reducaoDeDano) {
        sheet.reducaoDeDano = {};
      }
      sheet.reducaoDeDano[damageType] =
        (sheet.reducaoDeDano[damageType] ?? 0) + bonusValue;
    } else if (bonus.target.type === 'Attribute') {
      // Espelho do Step 7.46 do `recalculateSheet`: alvo `Attribute` alimenta a
      // camada de atributo efetivo, nunca `atributos[attr].value`.
      //
      // Na prática o mapa sai vazio aqui — uma ficha recém-gerada não tem
      // efeitos ativos nem `bonusAtributos`. O ramo existe porque homebrew PODE
      // emitir alvo `Attribute`, e sem ele a ficha aleatória divergiria em
      // silêncio da que passa pelo wizard.
      const { attribute } = bonus.target;
      if (bonusValue !== 0) {
        sheet.atributosTemporarios = {
          ...(sheet.atributosTemporarios ?? {}),
          [attribute]:
            (sheet.atributosTemporarios?.[attribute] ?? 0) + bonusValue,
        };
      }
    } else if (bonus.target.type === 'ModifySkillAttribute') {
      const { attribute } = bonus.target;
      const skillName = bonus.target.skill;

      const newCompleteSkills = sheet.completeSkills?.map((skill) => {
        if (skill.name === skillName) {
          return {
            ...skill,
            modAttr: attribute,
          };
        }
        return skill;
      });

      _.merge(sheet, { completeSkills: newCompleteSkills });

      modifySkillAttributeSubSteps.push({
        name: subStepName,
        value: `Modifica atributo de ${skillName} para ${attribute}`,
      });
    } else if (bonus.target.type === 'Proficiency') {
      // Espelho do ramo de `applyPower` (e do Step 8 do `recalculateSheet`).
      // Sem isto, proficiência concedida por escolha de habilidade de classe
      // (ex.: Escola de Tiro do Duelista, que empurra o bônus direto para
      // `sheet.sheetBonuses` via `chooseFromOptions`) nunca chegava na ficha
      // aleatória — que não passa por `recalculateSheet` — e a arma seguia
      // com o -5 de não-proficiência.
      const { proficiency } = bonus.target;
      if (proficiency && !sheet.classe.proficiencias.includes(proficiency)) {
        sheet.classe.proficiencias.push(proficiency);
      }
    } else {
      // console.warn('bonus não implementado', bonus);
    }
  });

  // Espelho do passo 3 do Step 7.46: re-deriva a capacidade de carga a partir
  // da Força EFETIVA. Idempotente, e no-op quando não há delta (o caso comum
  // aqui). Passa pelo `calculateMaxSpaces` porque a escala é não-linear.
  if (sheet.atributosTemporarios) {
    sheet.maxSpaces = calculateMaxSpaces(
      getEffectiveAttributeModifier(
        sheet,
        sheet.maxSpacesAttribute ?? Atributo.FORCA
      )
    );
  }

  // Class-conditional Damage Reduction. Uses ONLY the worn armor — multiple
  // armors may live in the bag now, but only the worn one drives effects.
  const wornArmor = getSheetWornArmor(sheet);
  const hasHeavyArmor = wornArmor ? isHeavyArmor(wornArmor) : false;

  // Material especial em armadura/escudo EQUIPADO (ex.: Adamante). Só o item de
  // fato equipado contribui — itens na mochila não dão RD.
  const equippedShields = sheet.bag.equipments.Escudo || [];
  const wornShield = equippedShields.find((shield) =>
    isItemWielded(shield.id, sheet)
  );
  [
    ...(wornArmor ? getDefenseMaterialRd(wornArmor, hasHeavyArmor) : []),
    ...(wornShield ? getDefenseMaterialRd(wornShield, false) : []),
  ].forEach((dr) => {
    if (!sheet.reducaoDeDano) {
      sheet.reducaoDeDano = {};
    }
    sheet.reducaoDeDano[dr.damageType] =
      (sheet.reducaoDeDano[dr.damageType] ?? 0) + dr.value;
  });

  // Bárbaro: Resistência a Dano (RD Geral escalável)
  if (sheet.classe.name === 'Bárbaro' && sheet.nivel >= 5) {
    const rdValue = 2 * Math.min(5, 1 + Math.floor((sheet.nivel - 5) / 3));
    if (!sheet.reducaoDeDano) {
      sheet.reducaoDeDano = {};
    }
    sheet.reducaoDeDano.Geral = (sheet.reducaoDeDano.Geral ?? 0) + rdValue;
  }

  // Cavaleiro: Bastião (RD Geral 5, armadura pesada)
  if (getCavaleiroCaminho(sheet) === 'Bastião' && hasHeavyArmor) {
    if (!sheet.reducaoDeDano) {
      sheet.reducaoDeDano = {};
    }
    sheet.reducaoDeDano.Geral = (sheet.reducaoDeDano.Geral ?? 0) + 5;
  }

  // Cavaleiro/Guerreiro: Especialização em Armadura (RD Geral 5, armadura pesada)
  const hasEspecArmadura = (sheet.classPowers || []).some(
    (p) => p.name === 'Especialização em Armadura'
  );
  if (hasEspecArmadura && hasHeavyArmor) {
    if (!sheet.reducaoDeDano) {
      sheet.reducaoDeDano = {};
    }
    sheet.reducaoDeDano.Geral = (sheet.reducaoDeDano.Geral ?? 0) + 5;
  }

  // Encastelado: a RD entra como `sheetBonus` injetado no topo desta função
  // (ver `getHeavyArmorPowerBonuses`), somada pelo ramo `DamageReduction` do
  // loop acima — assim também aparece em "Aplicado na ficha" no card do poder.

  // Selvagem Sanguinário (RD Geral 1, sem armadura pesada)
  const hasSelvagem = [
    ...(sheet.generalPowers || []),
    ...(sheet.origin?.powers || []),
  ].some((p) => p.name === 'Selvagem Sanguinário');
  if (hasSelvagem && !hasHeavyArmor) {
    if (!sheet.reducaoDeDano) {
      sheet.reducaoDeDano = {};
    }
    sheet.reducaoDeDano.Geral = (sheet.reducaoDeDano.Geral ?? 0) + 1;
  }

  // Carapaça Corrompida e Pele Corrompida saíram daqui: viraram `sheetBonuses`
  // com alvo `DamageReduction` (`tormentaPowerSheetBonuses.ts`), somados pelo
  // ramo `DamageReduction` do loop acima. Eram a última automação de poder da
  // Tormenta duplicada entre os dois motores de derivação.

  // Paladino: Virtudes Paladinescas (bônus progressivo de PM por quantidade)
  const virtudePM = getVirtudePaladinescaPMBonus(sheet.classPowers);
  if (virtudePM > 0) {
    sheet.pm += virtudePM;
    pmSubSteps.push({ name: 'Virtudes Paladinescas:', value: `${virtudePM}` });
  }

  if (pvSubSteps.length) {
    sheet.steps.push({
      label: 'Bonus de PV',
      type: 'Atributos Extras',
      value: pvSubSteps,
    });
  }

  if (pmSubSteps.length) {
    sheet.steps.push({
      label: 'Bonus de PM',
      type: 'Atributos Extras',
      value: pmSubSteps,
    });
  }

  if (defSubSteps.length) {
    sheet.steps.push({
      label: 'Bonus de Defesa',
      type: 'Atributos Extras',
      value: defSubSteps,
    });
  }

  if (skillSubSteps.length) {
    sheet.steps.push({
      label: 'Bonus de Perícias',
      type: 'Atributos Extras',
      value: skillSubSteps,
    });
  }

  if (displacementSubSteps.length) {
    sheet.steps.push({
      label: 'Bonus de Deslocamento',
      type: 'Atributos Extras',
      value: displacementSubSteps,
    });
  }

  if (armorPenaltySubSteps.length) {
    sheet.steps.push({
      label: 'Bonus de Penalidade de Armadura',
      type: 'Atributos Extras',
      value: armorPenaltySubSteps,
    });
  }

  if (modifySkillAttributeSubSteps.length) {
    sheet.steps.push({
      label: 'Bonus de Modificação de Atributo de Perícia',
      type: 'Modificação de Atributo de Perícia',
      value: modifySkillAttributeSubSteps,
    });
  }

  // Carimba os suplementos runtime usados (preserva inativos não verificáveis).
  stampUsedSupplements(sheet);

  return sheet;
};

export default function generateRandomSheet(
  selectedOptions: SelectedOptions
): CharacterSheet {
  const supplements = selectedOptions.supplements || [
    SupplementId.TORMENTA20_CORE,
  ];
  const targetLevel = selectedOptions.nivel;
  let powersGetters: PowersGetters = {
    Origem: [],
  };

  // Lista do passo-a-passo que deve ser populada
  const steps: Step[] = [];

  // Passo 1: Definir gênero
  const sexos = ['Homem', 'Mulher'] as ('Homem' | 'Mulher')[];
  const sexo = getRandomItemFromArray<'Homem' | 'Mulher'>(sexos, 'Gênero');

  // Passo 2: Definir raça (pode sobrescrever o sexo para raças exclusivas)
  const {
    race: baseRace,
    nome,
    sex: finalSex,
  } = getRaceAndName(selectedOptions, sexo);

  // Passo 2.1: Raças com conjuntos alternativos de modificadores (Kallyanach)
  // sorteiam a variante aqui; no assistente quem escolhe é o jogador.
  const { race, variant: attributeVariant } = rollAttributeVariant(baseRace);

  if (raceHasOrigin(race.name)) {
    steps.push({
      label: 'Gênero',
      value: [{ value: `${finalSex === 'Homem' ? 'Masculino' : 'Feminino'}` }],
    });
  }

  steps.push({
    label: 'Raça',
    value: [{ value: race.name }],
  });

  if (attributeVariant) {
    steps.push({
      label: 'Variante de Atributos',
      value: [{ value: attributeVariant.label }],
    });
  }

  // Add heritage step if race has heritage (e.g., Moreau)
  if (race.heritage) {
    const heritage = MOREAU_HERITAGES[race.heritage];
    if (heritage) {
      steps.push({
        label: 'Herança',
        value: [{ value: heritage.name }],
      });
    }
  }

  steps.push({
    label: 'Nome',
    value: [{ value: nome }],
  });

  // Passo 3: Definir a classe
  const classe = selectClass(selectedOptions);

  steps.push({
    label: 'Classe',
    value: [{ value: classe.name }],
  });

  // Passo 4: Definir origem (se houver)
  let origin: Origin | undefined;

  if (raceHasOrigin(race.name)) {
    if (selectedOptions.origin) {
      // Busca origem em todos os suplementos ativos
      const allOrigins = dataRegistry.getOriginsBySupplements(supplements);
      origin = allOrigins.find((o) => o.name === selectedOptions.origin);
    } else {
      origin = getRandomItemFromArray(Object.values(ORIGINS), 'Origem');
    }
  }

  // Nada aqui - o step de origem será criado em getSkillsAndPowersByClassAndOrigin

  // Passo 5: itens, feitiços, e valores iniciais
  // Sorteia os itens da origem UMA vez: `getItems()` é não-determinístico, e a
  // mochila e o histórico de geração precisam concordar.
  const rolledOriginItems = origin?.getItems() ?? [];
  const initialBag = getInitialBag(origin, rolledOriginItems);
  // Uma rolagem só: o passo "Dinheiro Inicial" mostra o mesmo valor que a
  // ficha recebe.
  const initialMoneyWithDetails = getInitialMoneyWithDetails(targetLevel);
  let initialMoney = initialMoneyWithDetails.amount;

  // Dinheiro da origem (Marujo, várias regionais do Atlas). Rolado uma vez:
  // o passo da origem mostra este mesmo valor.
  const originMoney = origin?.getMoney?.() ?? 0;
  initialMoney += originMoney;

  const initialSpells: Spell[] = [];
  const initialPV = classe.pv;
  const initialPM = classe.pm;
  const initialDefense = 10;

  // Gerar equipamentos de recompensa se solicitado
  const generatedEquipments: Equipment[] = [];
  let equipmentGenerationCost = 0;
  const equipmentGenerationStep: SubStep[] = [];

  if (
    selectedOptions.gerarItens &&
    selectedOptions.gerarItens !== 'nao-gerar'
  ) {
    const equipmentResult = generateEquipmentRewards(targetLevel, initialBag);

    if (equipmentResult.totalCost > 0) {
      // Extrair equipamentos gerados para adicionar ao bag
      Object.values(equipmentResult.equipments).forEach((equipmentArray) => {
        if (equipmentArray) {
          generatedEquipments.push(...equipmentArray);
        }
      });

      equipmentGenerationCost = equipmentResult.totalCost;

      // Se deve consumir dinheiro, reduzir do initial money
      if (selectedOptions.gerarItens === 'consumir-dinheiro') {
        initialMoney = Math.max(0, initialMoney - equipmentGenerationCost);
      }

      // Adicionar resumo e itens individuais aos steps
      equipmentGenerationStep.push({
        name: 'Resumo da Geração',
        value: `${equipmentResult.generationDetails} (Custo total: ${equipmentGenerationCost} T$)`,
      });

      // Adicionar cada gerado como substep
      equipmentGenerationStep.push(...equipmentResult.itemsForSteps);
    }
  }

  steps.push(
    {
      label: 'PV Inicial',
      value: [{ value: initialPV }],
    },
    {
      label: 'PM Inicial',
      value: [{ value: initialPM }],
    },
    {
      label: 'Defesa Inicial',
      value: [{ value: initialDefense }],
    },
    {
      label: 'Dinheiro Inicial',
      value: [
        {
          value: `T$ ${initialMoneyWithDetails.amount}${
            initialMoneyWithDetails.details
              ? ` ${initialMoneyWithDetails.details}`
              : ''
          }`,
        },
      ],
    },
    {
      label: 'Equipamentos Iniciais e de Origem',
      value: [],
    }
  );

  // Adicionar step dos equipamentos gerados se houver
  if (equipmentGenerationStep.length > 0) {
    steps.push({
      label: 'Equipamentos por Nível',
      type: 'Equipamentos',
      value: equipmentGenerationStep,
    });
  }

  // Passo 6: Gerar atributos finais
  const sexForAttributes: 'Masculino' | 'Feminino' =
    finalSex === 'Homem' ? 'Masculino' : 'Feminino';
  const atributos = generateFinalAttributes(
    classe,
    race,
    steps,
    sexForAttributes
  );

  // Os substeps da origem serão adicionados depois que getSkillsAndPowersByClassAndOrigin for chamado

  // Passo 6.05: Idade.
  //
  // Antes de tudo que deriva de atributo (carga, PV, perícias por Inteligência)
  // porque o envelhecimento os modifica. Na prática a rolagem sempre cai no
  // estágio Jovem — o teto dela é 27 e o piso de Maduro é 45 × o multiplicador
  // da raça, que nunca é menor que 0,7 — mas a ordem certa é a que continua
  // valendo se a tabela mudar.
  const ageYears = rollInitialAge(classe);
  const ageStage = getBaseAgeStageForYears(ageYears, race.name);
  const age: SheetAge = {
    years: ageYears,
    stage: ageStage,
    complications: [],
    extraLevels: 0,
  };

  const ageAttributeSubSteps: SubStep[] = [];
  getAgeAttributeTotals(age).forEach(({ attribute, value }) => {
    atributos[attribute].value += value;
    ageAttributeSubSteps.push({
      name: getBaseAgeStage(ageStage)?.label ?? 'Idade',
      value: `${value > 0 ? '+' : ''}${value} em ${attribute}`,
    });
  });

  steps.push({
    label: 'Idade',
    type: 'Atributos',
    value: [
      { name: 'Idade', value: `${ageYears} anos` },
      ...ageAttributeSubSteps,
    ],
  });

  // Passo 6.1: Gerar valores dependentes de atributos
  const maxSpaces = calculateMaxSpaces(atributos.Força.value);
  // Guardado à parte: poderes de origem/raça/classe (aplicados só no Passo 11)
  // podem mexer em Constituição — ver o ajuste após `getAndApplyPowers`, que é
  // também quem empurra o step "Vida máxima (+CON)" com o total já corrigido.
  const conForInitialPV = atributos.Constituição.value;
  const summedPV = initialPV + conForInitialPV;

  steps.push({
    label: 'Vida máxima (+CON)',
    value: [{ value: summedPV }],
  });

  // Passo 7: Escolher se vai ser devoto, e se for o caso puxar uma divindade

  const devote = getReligiosidade(
    classe,
    race,
    selectedOptions.devocao.value,
    supplements
  );

  if (devote) {
    steps.push({
      label: `Devoto de ${devote.divindade.name}`,
      value: [],
    });
  } else {
    steps.push({
      label: 'Não será devoto',
      value: [],
    });
  }

  // Passo 8: Gerar pericias treinadas
  const {
    powers: { general: generalGetters, origin: originPowers },
    skills,
  } = getSkillsAndPowersByClassAndOrigin(classe, origin, atributos, steps);

  powersGetters = generalGetters;

  // Adicionar substeps faltantes ao step "Benefícios da origem"
  if (origin) {
    // Encontrar o step "Benefícios da origem"
    const originStepIndex = steps.findIndex((step) =>
      step.label.startsWith('Benefícios da origem')
    );

    if (originStepIndex >= 0) {
      const additionalSubsteps: SubStep[] = [];

      // Bônus de atributo da origem NÃO entra aqui: virou `sheetAction` do
      // poder, e o `applyPowerGetters` já empurra o substep dele no step
      // "Benefícios da Origem (<nome>)". Duplicaria no passo-a-passo.

      // Itens concedidos pela origem. Usa a MESMA lista que foi para a mochila
      // (`rolledOriginItems`) — chamar `getItems()` de novo re-sortearia e o
      // histórico listaria uma arma diferente da que está na ficha.
      if (rolledOriginItems.length > 0) {
        const itemsList = rolledOriginItems.map((item) => {
          if (typeof item.equipment === 'string') {
            const qtd = item.qtd ? `${item.qtd}x ` : '';
            return `${qtd}${item.equipment}`;
          }
          return item.equipment.nome;
        });
        additionalSubsteps.push({
          name: 'Itens',
          value: itemsList.join(', '),
        });
      }

      if (origin.getMoney) {
        additionalSubsteps.push({
          name: 'Dinheiro adicional',
          value: `T$ ${originMoney}`,
        });
      }

      // Adicionar os novos substeps aos existentes
      if (additionalSubsteps.length > 0) {
        steps[originStepIndex].value.push(...additionalSubsteps);
      }
    }
  }

  let sheetOrigin;
  if (origin) {
    sheetOrigin = {
      name: origin.name,
      powers: originPowers,
    };
  }

  let charSheet: CharacterSheet = {
    id: uuid(),
    // Carimbo dos suplementos ativos: o que permite consultar o catálogo certo
    // depois da criação, de dentro de handlers que não recebem a lista.
    supplements,
    nome,
    sexo: finalSex === 'Homem' ? 'Masculino' : 'Feminino',
    nivel: 1,
    atributos,
    age,
    maxSpaces,
    raca: race,
    raceHeritage: race.heritage,
    classe,
    pv: summedPV,
    pm: initialPM,
    sheetBonuses: [],
    sheetActionHistory: [],
    defesa: initialDefense,
    bag: initialBag,
    devoto: devote,
    origin: sheetOrigin,
    displacement: 0,
    size: getRaceSize(race),
    generalPowers: [],
    classPowers: [],
    steps,
    skills,
    spells: initialSpells,
    sentidos: [],
    dinheiro: initialMoney,
    selectedAttributeVariant: attributeVariant,
  };

  // Persistir a customização do Duende (campos dedicados) a partir da raça
  // gerada pelo setup(), para o editor poder editá-la sem depender de
  // reconstrução. A natureza/presentes/tabu já ficam em `raca.*` (o editor faz
  // fallback), mas os Dons e o id de tamanho não são recuperáveis de outra forma.
  if (race.name === 'Duende') {
    if (race.duendeBonusAttributes) {
      charSheet.duendeBonusAttributes = race.duendeBonusAttributes;
    }
    // Reverse-lookup do id de tamanho (DUENDE_SIZES) a partir da categoria assada
    charSheet.raceSizeCategory = DUENDE_SIZE_NAMES.find(
      (id) => DUENDE_SIZES[id].sizeCategory === race.size
    );
  }

  // Propósito de Criação for Golem races (no origin)
  if (!origin && !raceHasOrigin(race.name)) {
    const eligiblePowers = getPowersAllowedByRequirements(
      charSheet,
      supplements
    );

    if (eligiblePowers.length > 0) {
      const purposePower = getRandomItemFromArray(
        eligiblePowers,
        'Propósito de Criação'
      );
      charSheet.generalPowers.push(purposePower);
      charSheet.propositoCriacaoPower = purposePower.name;

      charSheet.steps.push({
        label: 'Propósito de Criação',
        type: 'Poderes',
        value: [{ name: 'Poder Geral', value: purposePower.name }],
      });
    }
  }

  // Passo 9:
  // Adicionar equipamentos gerados ao bag ANTES dos equipamentos de classe
  if (generatedEquipments.length > 0) {
    const generatedEquipmentsByGroup: Partial<BagEquipments> = {};

    generatedEquipments.forEach((equipment) => {
      const group = equipment.group as keyof BagEquipments;
      if (!generatedEquipmentsByGroup[group]) {
        if (group === 'Armadura' || group === 'Escudo') {
          generatedEquipmentsByGroup[group] = [] as DefenseEquipment[];
        } else {
          generatedEquipmentsByGroup[group] = [] as Equipment[];
        }
      }
      if (group === 'Armadura' || group === 'Escudo') {
        (generatedEquipmentsByGroup[group] as DefenseEquipment[]).push(
          equipment as DefenseEquipment
        );
      } else {
        (generatedEquipmentsByGroup[group] as Equipment[]).push(equipment);
      }
    });

    charSheet.bag.addEquipment(generatedEquipmentsByGroup);
  }

  // Passo 10:
  // Gerar equipamento de classe (verificando armaduras existentes)
  const classEquipments = getClassEquipments(classe, charSheet.bag);
  charSheet.bag.addEquipment(classEquipments);

  charSheet.steps.push({
    type: 'Equipamentos',
    label: 'Equipamentos da classe',
    value: [...Object.values(classEquipments).flat()].map((equip) => ({
      value: equip.nome,
    })),
  });

  // Passo 11:
  // Gerar poderes restantes, e aplicar habilidades, e poderes
  charSheet = getAndApplyPowers(charSheet, powersGetters);

  // Poderes aplicados acima podem alterar Constituição (ex.: o +1 de "Cria da
  // Favela"), mas o PV base foi fechado no Passo 6.1 com a CON de ANTES.
  // Espelha o Step 7.5 do `recalculateSheet`, que reconstrói o PV depois dos
  // poderes. DELTA e não atribuição absoluta: o ramo `HPAttributeReplacement`
  // do `applyPower` ("Dom da Esperança") já reescreveu `pv` por outra fórmula.
  // Tem que vir antes do laço de `levelUp`, que soma sobre `charSheet.pv`.
  const conAfterPowers = charSheet.atributos.Constituição.value;
  if (
    conAfterPowers !== conForInitialPV &&
    !charSheet.sheetBonuses.some(
      (bonus) => bonus.target.type === 'HPAttributeReplacement'
    )
  ) {
    charSheet.pv += conAfterPowers - conForInitialPV;

    // Corrige o step já empurrado no Passo 6.1 sem mexer na ordem do
    // passo-a-passo. `applyPowerGetters` clona a ficha, então o array local
    // `steps` não é mais o mesmo objeto — tem que reachar em `charSheet`.
    const pvStep = charSheet.steps.find(
      (step) => step.label === 'Vida máxima (+CON)'
    );
    if (pvStep) pvStep.value = [{ value: charSheet.pv }];
  }

  // Passo 11.5:
  // Define a empunhadura inicial (arma/escudo) e a armadura vestida a partir do
  // equipamento gerado — o mesmo que `recalculateSheet` já faz ao carregar uma
  // ficha. Sem isso a geração deixa as mãos vazias, e tanto o bônus de Defesa do
  // escudo (que `calcDefense` só conta com o escudo empunhado) quanto os bônus
  // condicionais de empunhadura (ex.: Legionário) são descartados abaixo.
  charSheet = migrateLegacyEquipState(charSheet);

  // Calcular valor das perícias após poderes (pois vários poderes adicionam perícias e bonificadores)
  // Armadura/escudo sem proficiência (regra T20): a penalidade de armadura dos
  // itens ativos se estende a TODAS as perícias de Força/Destreza (as perícias
  // com penalidade de armadura padrão já levam a penalidade cheia e não
  // acumulam com esta parcela).
  const nonProficientArmorPenalty = getNonProficientArmorPenalty(charSheet);
  charSheet.completeSkills = getSheetSkillNames(charSheet.skills)
    .map((skill) => {
      // getSkillAttr (e não SkillsAttrs direto) para não perder Ofícios
      // customizados, que não existem no catálogo
      const skillAttr = getSkillAttr(skill);
      if (!skillAttr) return null;
      const attr = atributos[skillAttr];

      let armorPenalty = 0;
      if (SkillsWithArmorPenalty.includes(skill)) {
        armorPenalty = getActiveArmorPenalty(charSheet);
      } else if (
        skillAttr === Atributo.FORCA ||
        skillAttr === Atributo.DESTREZA
      ) {
        armorPenalty = nonProficientArmorPenalty;
      }

      return {
        name: skill,
        halfLevel: Math.floor(charSheet.nivel / 2),
        training: Object.values(charSheet.skills).includes(skill) ? 2 : 0,
        modAttr: attr.name,
        others: armorPenalty > 0 ? armorPenalty * -1 : 0,
      };
    })
    .filter(
      (skill): skill is NonNullable<typeof skill> =>
        !!skill && (!isOficioSkill(skill.name) || skill.training > 0)
    );

  // Passo 12:
  // Recalcular defesa
  charSheet = calcDefense(charSheet);

  // Passo 13: Gerar magias se possível
  const newSpells = getNewSpells(
    1,
    charSheet.classe,
    charSheet.spells,
    supplements,
    getDeityMaxSpellCircle(charSheet),
    getCharacterPowerNames(charSheet)
  );
  // Filter out duplicates before adding
  const uniqueNewSpells = newSpells.filter(
    (newSpell) =>
      !charSheet.spells.some((existing) => existing.nome === newSpell.nome)
  );
  charSheet.spells.push(...uniqueNewSpells);

  if (newSpells.length) {
    charSheet.steps.push({
      label: `Magias Iniciais`,
      type: 'Magias',
      value: newSpells.map((spell) => ({ value: spell.nome })),
    });
  }

  const hasHeavyArmor = wornArmorReducesDisplacement(charSheet);
  const displacement = calcDisplacement(
    charSheet.bag,
    getRaceDisplacement(charSheet.raca),
    charSheet.customMaxSpaces ??
      charSheet.maxSpaces +
        getEquipmentMaxSpacesBonus(charSheet.bag.getOrderedEquipments()),
    charSheet.displacement,
    charSheet.dinheiro,
    charSheet.dinheiroTC,
    charSheet.dinheiroTO,
    ignoresEncumbrance(charSheet),
    hasHeavyArmor
  );
  charSheet.displacement = displacement;

  for (let index = 2; index <= targetLevel; index += 1) {
    charSheet = levelUp(charSheet, supplements);
  }

  // Passo 13.45: Perícias de poderes que escalam por patamar (ex.: Biblioteca
  // Divina) foram concedidas no Passo 11, com `charSheet.nivel` ainda em 1 —
  // `getCurrentPlateau` só enxerga o patamar Iniciante ali, então uma ficha
  // gerada direto num nível alto ganhava só a perícia-piso. `applyPower`
  // já sabe conceder só a diferença entre o patamar final e o já concedido
  // (mesma lógica do cruzamento de patamar em level-up manual), então
  // reaplicar aqui — sem `manualSelections`, sorteando as que faltam — fecha
  // a lacuna sem duplicar o que já foi concedido.
  const scalingSkillPowers = [
    ...(charSheet.generalPowers || []),
    ...(charSheet.devoto?.poderes || []),
  ].filter((power) =>
    power.sheetActions?.some(
      (sa) => sa.action.type === 'learnSkill' && sa.action.perTierAboveIniciante
    )
  );
  if (scalingSkillPowers.length) {
    const scalingSubSteps: SubStep[] = [];
    scalingSkillPowers.forEach((power) => {
      const [newSheet, newSubSteps] = applyPower(charSheet, power);
      charSheet = newSheet;
      scalingSubSteps.push(...newSubSteps);
    });
    if (scalingSubSteps.length) {
      // Anexa ao step que o Passo 11 já criou, em vez de empurrar um segundo
      // com o mesmo rótulo: o passo a passo exibe um por vez, e dois
      // "Poderes Concedidos" apareceriam como seções repetidas. Só cria um
      // novo se a ficha ainda não tiver esse step (poder escalável que não
      // veio da divindade).
      const grantedStep = charSheet.steps.find(
        (step) =>
          step.type === 'Poderes' && step.label === GRANTED_POWERS_STEP_LABEL
      );
      if (grantedStep) {
        grantedStep.value.push(...scalingSubSteps);
      } else {
        charSheet.steps.push({
          type: 'Poderes',
          label: GRANTED_POWERS_STEP_LABEL,
          value: scalingSubSteps,
        });
      }
    }
  }

  // Passo 13.5: Perda de atributo por poderes da Tormenta ("ao escolher um poder
  // da Tormenta você perde 1 ponto de Carisma; para cada dois outros poderes da
  // Tormenta, perde mais 1").
  //
  // Ponto ÚNICO de aplicação neste motor. Antes rodava no Passo 11, dentro de
  // `applyGeneralPowers` — ou seja, ANTES do laço de níveis acima, então poder da
  // Tormenta sorteado em level-up não descontava nada (e ainda gravava o ledger
  // vazio, fazendo o atributo cair "sozinho" na primeira edição da ficha).
  //
  // Precisa vir antes do Passo 14, que é quem consome os `sheetBonuses` de PM —
  // classes com Carisma como atributo-chave saíam com PM inflado. As perícias são
  // imunes: `completeSkills` guarda o NOME do atributo em `modAttr` e o valor é
  // lido ao vivo. Espelha o Step 7.35 de `recalculateSheet`.
  const tormentaSubSteps = applyTormentaAttributePenalty(charSheet);
  if (tormentaSubSteps.length) {
    charSheet.steps.push({
      type: 'Atributos',
      label: 'Poderes da Tormenta',
      value: tormentaSubSteps,
    });
  }

  // Passo 14: Aplicar modificadores de atributos
  charSheet = applyStatModifiers(charSheet);

  // Passo 14.2: penalidade de armadura que não vem de armadura/escudo (Chassi,
  // sobrecarga). Depende do Passo 14, que fecha `extraArmorPenalty` e
  // `maxSpaces`. Espelha o Step 8.2 do `recalculateSheet`.
  charSheet = applyExtraArmorPenaltyToSkills(charSheet);

  // Passo 14.5: dano-base das armas `weaponTags: ['desarmado']` (Ataque
  // Desarmado, Manopla). Espelha o Step 11.9 do `recalculateSheet` — precisa
  // rodar ANTES do bake de armas do passo 15, senão o degrau de tamanho
  // (aplicado no bake, sem filtro de tag) ficaria por cima de um dado-base
  // desatualizado em vez de ser aplicado uma vez só sobre o fresco.
  updateDesarmadoTaggedWeaponsDano(charSheet);

  // Passo 15: Bakear os bônus de arma (ataque/dano/margem/crítico) vindos de
  // habilidades e poderes — o mesmo que `recalculateSheet` faz nos Steps 17/17.5.
  // `applyStatModifiers` não tem ramo para alvos de arma, então sem isto um
  // Bárbaro 3+ gerado aleatoriamente nunca recebia o +1 de Instinto Selvagem no
  // dano (as perícias vinham certas, só o dano não). Roda DEPOIS do passo 14,
  // que é quem filtra `sheetBonuses` por `isBonusActive` — bakear antes
  // aplicaria bônus condicionalmente inativos.
  charSheet = reapplyEnhancementsAndWeaponBonuses(charSheet);

  // Passo 16: dano desarmado (rolls dos poderes). Espelha o Step 11.8 do
  // `recalculateSheet`. Roda no fim porque precisa do `size` final e dos
  // bônus `UnarmedDamageStep` já filtrados por `isBonusActive` no passo 14.
  updateUnarmedRolls(charSheet);

  // Passo 17: Recalcular a ficha inteira, como o assistente já faz ao
  // confirmar a criação (`handleWizardConfirm`). O `levelUp` acima é
  // incremental e não reconstrói os derivados: somava o PM de bônus `LevelCalc`
  // a cada nível e de novo no passo 14, deixava carga/Defesa/deslocamento com o
  // atributo do nível 1 e não marcava a perícia aprendida no level-up como
  // treinada. Sem isto, a ficha exibida mudava sozinha na primeira edição.
  return recalculateSheet(charSheet);
}

export function generateEmptySheet(
  selectedOptions: SelectedOptions,
  wizardSelections?: import('../interfaces/WizardSelections').WizardSelections,
  raceCustomization?: RaceCustomization
): CharacterSheet {
  const supplements = selectedOptions.supplements || [
    SupplementId.TORMENTA20_CORE,
  ];
  // A rolagem feita no assistente (a que o Mercado mostrou); sem ela, rola
  // uma vez aqui — o passo "Dinheiro Inicial" e a ficha usam o mesmo valor.
  const initialMoneyRoll =
    wizardSelections?.initialMoneyRoll ??
    getInitialMoneyWithDetails(selectedOptions.nivel);
  let race = selectRace(selectedOptions);

  // Apply race customization if provided (from pre-wizard modal)
  if (raceCustomization) {
    // Golem Desperto customization
    if (
      race.name === 'Golem Desperto' &&
      raceCustomization.golemChassis &&
      raceCustomization.golemEnergySource &&
      raceCustomization.golemSize
    ) {
      race = applyGolemDespertoCustomization(
        race,
        raceCustomization.golemChassis,
        raceCustomization.golemEnergySource,
        raceCustomization.golemSize
      );
    }

    // Duende customization
    if (
      race.name === 'Duende' &&
      raceCustomization.duendeNature &&
      raceCustomization.duendeSize &&
      raceCustomization.duendeBonusAttributes &&
      raceCustomization.duendePresentes &&
      raceCustomization.duendeTabuSkill
    ) {
      race = applyDuendeCustomization(
        race,
        raceCustomization.duendeNature,
        raceCustomization.duendeSize,
        raceCustomization.duendeBonusAttributes,
        raceCustomization.duendePresentes,
        raceCustomization.duendeTabuSkill
      );
    }

    // Moreau customization
    if (
      race.name === 'Moreau' &&
      raceCustomization.moreauHeritage &&
      raceCustomization.moreauBonusAttributes
    ) {
      race = applyMoreauCustomization(
        race,
        raceCustomization.moreauHeritage as MoreauHeritageName,
        raceCustomization.moreauBonusAttributes
      );
    }
  }

  const size = getRaceSize(race);
  const classes = dataRegistry.getClassesBySupplements(supplements);
  const catalogClass = classes.find((classe) =>
    classByName(classe, selectedOptions.classe)
  );

  if (!catalogClass) {
    throw new Error(`Classe ${selectedOptions.classe} não encontrada`);
  }

  // Variante de classe por divindade (Deuses de Arton): "Paladino de Marah"
  // troca Golpe Divino por Mensagem de Paz e remaneja perícias.
  //
  // Aplicada AQUI, e não junto do `emptySheet.classe` lá embaixo, porque as
  // perícias iniciais são lidas de `generatedClass.periciasbasicas` na própria
  // montagem do objeto da ficha — depois já seria tarde para a troca
  // Luta → Diplomacia.
  const deityChoiceNames = [
    selectedOptions.devocao?.value,
    selectedOptions.dualDevotion
      ? selectedOptions.devocaoSecundaria?.value
      : undefined,
  ].filter((name): name is string => !!name && name !== '--');

  const generatedClass = applyDeityClassVariant(
    catalogClass,
    getDeityClassVariant(deityChoiceNames, catalogClass, supplements),
    wizardSelections?.deityClassChoices
  );

  let emptySheet: CharacterSheet = {
    id: uuid(),
    // Mesmo carimbo do gerador aleatório: o assistente também precisa que o
    // catálogo consultado depois da criação inclua os suplementos escolhidos.
    supplements,
    nome: '',
    sexo: '',
    nivel: 1,
    atributos: {
      Força: { name: Atributo.FORCA, value: 0 },
      Destreza: { name: Atributo.DESTREZA, value: 0 },
      Constituição: { name: Atributo.CONSTITUICAO, value: 0 },
      Inteligência: { name: Atributo.INTELIGENCIA, value: 0 },
      Sabedoria: { name: Atributo.SABEDORIA, value: 0 },
      Carisma: { name: Atributo.CARISMA, value: 0 },
    },
    maxSpaces: 10,
    raca: race,
    // A herança vem da customização da raça. Sem ela na ficha, as escolhas do
    // assistente que dependem da herança são descartadas logo abaixo e o
    // editor não reconhece a herança da ficha.
    raceHeritage: race.heritage,
    classe: generatedClass,
    pv: 10,
    pm: 0,
    sheetBonuses: [],
    sheetActionHistory: [],
    defesa: 10,
    bag: wizardSelections?.marketSelections
      ? new Bag(wizardSelections.marketSelections.bagEquipments)
      : new Bag(),
    devoto: undefined,
    origin: undefined,
    displacement: 0,
    size,
    generalPowers: [],
    classPowers: [],
    steps: [],
    skills: [
      ...(wizardSelections?.baseSkillChoices
        ? getClassBaseSkillsWithChoices(
            generatedClass,
            wizardSelections.baseSkillChoices,
            expandOficioInBasicas(generatedClass.periciasbasicas)
          )
        : getClassBaseSkills(generatedClass)),
      ...(wizardSelections?.classSkills || []),
      ...(wizardSelections?.intelligenceSkills || []),
    ],
    spells: [],
    dinheiro: wizardSelections?.marketSelections
      ? wizardSelections.marketSelections.remainingMoney
      : initialMoneyRoll.amount,
  };

  // Apply wizard character name and gender if provided
  if (wizardSelections?.characterName) {
    emptySheet.nome = wizardSelections.characterName;
  }
  if (wizardSelections?.characterGender) {
    emptySheet.sexo = wizardSelections.characterGender;
  }
  if (wizardSelections?.characterImageUrl) {
    emptySheet.imageUrl = wizardSelections.characterImageUrl;
  }

  // Apply wizard base attribute values if provided
  // Note: baseAttributes now contains modifiers directly (not D&D-style base values)
  if (wizardSelections?.baseAttributes) {
    Object.keys(wizardSelections.baseAttributes).forEach((attrKey) => {
      const attr = attrKey as Atributo;
      const modValue = wizardSelections.baseAttributes![attr];
      emptySheet.atributos[attr].value = modValue;
    });
  }

  // Apply wizard race attribute choices if provided
  if (wizardSelections?.raceAttributes) {
    emptySheet.raceAttributeChoices = wizardSelections.raceAttributes;
  }

  // Save Duende customization fields
  if (raceCustomization && emptySheet.raca.name === 'Duende') {
    if (raceCustomization.duendeSize) {
      emptySheet.raceSizeCategory = raceCustomization.duendeSize;
    }
    if (raceCustomization.duendeNature) {
      emptySheet.duendeNature = raceCustomization.duendeNature;
    }
    if (raceCustomization.duendePresentes) {
      emptySheet.duendePresentes = raceCustomization.duendePresentes;
    }
    if (raceCustomization.duendeTabuSkill) {
      emptySheet.duendeTabuSkill = raceCustomization.duendeTabuSkill;
    }
    // Persistir os Dons escolhidos (campo dedicado) para o editor poder editá-los.
    // Fallback para os Dons "assados" na raça pelo applyDuendeCustomization.
    emptySheet.duendeBonusAttributes =
      raceCustomization.duendeBonusAttributes ??
      emptySheet.raca.duendeBonusAttributes;
  }

  // Save Golem Desperto customization fields
  if (raceCustomization && emptySheet.raca.name === 'Golem Desperto') {
    if (raceCustomization.golemChassis) {
      emptySheet.raceChassis = raceCustomization.golemChassis;
    }
    if (raceCustomization.golemEnergySource) {
      emptySheet.raceEnergySource = raceCustomization.golemEnergySource;
    }
    if (raceCustomization.golemSize) {
      emptySheet.raceSizeCategory = raceCustomization.golemSize;
    }
  }

  // Apply Suraggel alternative ability if selected. `applySuragelAlternativeAbility`
  // devolve a MESMA referência quando não há troca (raça não-Suraggel, herança
  // desconhecida), então a identidade decide se a escolha foi registrada.
  if (wizardSelections?.suragelAbility) {
    const modifiedRace = applySuragelAlternativeAbility(
      emptySheet.raca,
      wizardSelections.suragelAbility
    );

    if (modifiedRace !== emptySheet.raca) {
      emptySheet.raca = modifiedRace;
      emptySheet.suragelAbility = wizardSelections.suragelAbility;
    }
  }

  // Variante de classe por divindade: guarda a escolha para o recálculo poder
  // reaplicar a troca de habilidade (`classe.abilities` é reconstruído sempre).
  // Só grava se a classe realmente mudou — senão uma escolha órfã (jogador
  // trocou de classe depois de responder o passo) ficaria na ficha para sempre.
  if (
    wizardSelections?.deityClassChoices &&
    generatedClass !== catalogClass &&
    (wizardSelections.deityClassChoices.alternativeAbility ||
      wizardSelections.deityClassChoices.swapInitialSkill)
  ) {
    emptySheet.deityClassChoices = wizardSelections.deityClassChoices;
  }

  // Apply Qareen element selection from wizard
  if (wizardSelections?.qareenElement && emptySheet.raca.name === 'Qareen') {
    emptySheet.qareenElement = wizardSelections.qareenElement;
  }

  // Apply Moreau Coruja Sapiência spell selection from wizard
  if (
    wizardSelections?.moreauSapienciaSpell &&
    emptySheet.raca.name === 'Moreau' &&
    emptySheet.raceHeritage === 'Coruja'
  ) {
    emptySheet.moreauSapienciaSpell = wizardSelections.moreauSapienciaSpell;
  }

  // Apply Osteon/Soterrado old race selection from wizard
  const wizardOldRaceName =
    wizardSelections?.powerEffectSelections?.['Memória Póstuma']
      ?.osteonOldRace || wizardSelections?.osteonOldRace;
  if (
    wizardOldRaceName &&
    (emptySheet.raca.name === 'Osteon' || emptySheet.raca.name === 'Soterrado')
  ) {
    const allRacesForOldRace = dataRegistry.getRacesBySupplements(
      selectedOptions.supplements || [SupplementId.TORMENTA20_CORE]
    );
    const oldRaceObj = allRacesForOldRace.find(
      (r) => r.name === wizardOldRaceName
    );
    if (oldRaceObj) {
      const modifiedRace = _.cloneDeep(emptySheet.raca);
      modifiedRace.oldRace = _.cloneDeep(oldRaceObj);
      emptySheet.raca = modifiedRace;
    }
  }

  // Apply Yidishan old race selection from wizard (Natureza Orgânica)
  const wizardYidishanOldRaceName =
    wizardSelections?.powerEffectSelections?.['Natureza Orgânica']
      ?.yidishanOldRace;
  if (wizardYidishanOldRaceName && emptySheet.raca.name === 'Yidishan') {
    const allRacesForYidishan = dataRegistry.getRacesBySupplements(
      selectedOptions.supplements || [SupplementId.TORMENTA20_CORE]
    );
    const yidishanOldRaceObj = allRacesForYidishan.find(
      (r) => r.name === wizardYidishanOldRaceName
    );
    if (yidishanOldRaceObj) {
      const modifiedRace = _.cloneDeep(emptySheet.raca);
      modifiedRace.oldRace = _.cloneDeep(yidishanOldRaceObj);
      emptySheet.raca = modifiedRace;
    }
  }

  // Handle Arcanista subtype selection specially
  if (
    generatedClass.name === 'Arcanista' &&
    wizardSelections?.arcanistaSubtype
  ) {
    // Manually apply Arcanista subtype based on wizard selection
    // instead of calling the random setup() function
    const modifiedClasse = _.cloneDeep(generatedClass);
    const subtype = wizardSelections.arcanistaSubtype;
    modifiedClasse.subname = subtype;

    // Set spellPath based on subtype. Fonte única: `arcanistaSpellPaths` —
    // literais duplicados aqui divergiam da definição da classe.
    modifiedClasse.spellPath = getArcanistaSpellPath(subtype);

    if (subtype === 'Bruxo') {
      modifiedClasse.abilities.push({
        name: 'Caminho do Arcanista',
        text: 'Você é um bruxo, capaz de lançar magias através de um foco como uma varinha, cajado, chapéu, etc.',
        nivel: 1,
      });
    } else if (subtype === 'Mago') {
      modifiedClasse.abilities.push({
        name: 'Caminho do Arcanista',
        text: 'Você é um mago, capaz de lançar magia através de todo o seu estudo mágico.',
        nivel: 1,
      });
    } else if (subtype === 'Feiticeiro') {
      modifiedClasse.attrPriority = [Atributo.CARISMA];
      modifiedClasse.abilities.push({
        name: 'Caminho do Arcanista',
        text: 'Você é um feiticeiro, capaz de lançar magias através de um poder inato que corre no seu sangue.',
        nivel: 1,
      });

      // Handle Feiticeiro linhagem
      if (wizardSelections.feiticeiroLinhagem === 'Linhagem Dracônica') {
        modifiedClasse.abilities.push(
          buildLinhagemDraconica(
            wizardSelections.draconicaDamageType ||
              getRandomItemFromArray(
                DRACONICA_DAMAGE_TYPES,
                'Linhagem Dracônica: tipo de dano'
              )
          )
        );
      } else if (wizardSelections.feiticeiroLinhagem === 'Linhagem Feérica') {
        // Enganação vem do `learnSkill` da própria habilidade: as perícias da
        // ficha já foram montadas a esta altura, então empurrar em
        // `periciasbasicas` aqui não treinava nada.
        const linhagemFeerica = feiticeiroPaths.find(
          (p) => p.name === 'Linhagem Feérica'
        );
        if (linhagemFeerica) {
          modifiedClasse.abilities.push(linhagemFeerica);
        }
      } else if (wizardSelections.feiticeiroLinhagem === 'Linhagem Rubra') {
        const linhagemRubra = feiticeiroPaths.find(
          (p) => p.name === 'Linhagem Rubra'
        );
        if (linhagemRubra) {
          modifiedClasse.abilities.push(linhagemRubra);
        }
        emptySheet.linhagemRubraAtributo =
          wizardSelections.linhagemRubraAtributo;
      } else if (wizardSelections.feiticeiroLinhagem === 'Linhagem Abençoada') {
        if (modifiedClasse.spellPath) {
          modifiedClasse.spellPath = applyLinhagemAbencoadaToSpellPath(
            modifiedClasse.spellPath
          );
        }

        const deusEscolhido =
          wizardSelections.linhagemAbencoada?.deus || 'um deus maior';
        // Habilidades da Linhagem Abençoada (nível 1 + poder concedido de nível 2).
        // Fonte única em createLinhagemAbencoada para manter detecção do wizard
        // (getClassSetupAbilities) e geração em sincronia.
        modifiedClasse.abilities.push(
          ...createLinhagemAbencoada(deusEscolhido)
        );
      }
    }

    emptySheet.classe = modifiedClasse;
  } else if (wizardSelections?.spellSchools && generatedClass.setup) {
    // Apply wizard spell school selections if provided (for Bardo/Druida)
    // Execute setup first to initialize spellPath
    const setupClass = generatedClass.setup(generatedClass, supplements);
    // Override schools with wizard selections
    if (setupClass.spellPath) {
      setupClass.spellPath.schools = wizardSelections.spellSchools;
      // Update emptySheet with the modified class
      emptySheet.classe = setupClass;
    }
  } else if (generatedClass.setup) {
    // No wizard selection, use random setup
    emptySheet.classe = generatedClass.setup(generatedClass, supplements);
  } else if (
    wizardSelections?.spellSchools &&
    generatedClass.spellPath?.schoolChoice
  ) {
    // Classes sem setup() com escolha de escolas (homebrew): aplica a escolha
    // do wizard sobre um clone (nunca mutar o objeto do registry)
    const clonedClass = _.cloneDeep(generatedClass);
    if (clonedClass.spellPath) {
      clonedClass.spellPath.schools = wizardSelections.spellSchools;
    }
    emptySheet.classe = clonedClass;
  } else if (generatedClass.spellPath?.schoolChoice) {
    // Sem escolha do wizard: sorteia as escolas (por ficha, sobre um clone)
    const clonedClass = _.cloneDeep(generatedClass);
    if (clonedClass.spellPath) resolveSchoolChoice(clonedClass.spellPath);
    emptySheet.classe = clonedClass;
  } else {
    emptySheet.classe = generatedClass;
  }

  // Apply wizard initial spell selections if provided
  if (
    wizardSelections?.initialSpells &&
    wizardSelections.initialSpells.length > 0
  ) {
    emptySheet.spells = [...wizardSelections.initialSpells];
  }

  // === STEP RECORDING FOR WIZARD-CREATED SHEETS ===
  // Record character creation steps similar to generateRandomSheet

  // Step: Gender
  if (wizardSelections?.characterGender) {
    emptySheet.steps.push({
      label: 'Gênero',
      value: [
        {
          value: wizardSelections.characterGender,
        },
      ],
    });
  }

  // Step: Race
  emptySheet.steps.push({
    label: 'Raça',
    value: [{ value: race.name }],
  });

  // Step: Heritage (for Moreau)
  if (race.heritage) {
    const heritage = MOREAU_HERITAGES[race.heritage];
    if (heritage) {
      emptySheet.steps.push({
        label: 'Herança',
        value: [{ value: heritage.name }],
      });
    }
  }

  // Step: Race customization (Golem Desperto)
  if (raceCustomization?.golemChassis) {
    const golemSubsteps: SubStep[] = [
      { name: 'Chassi', value: raceCustomization.golemChassis },
    ];
    if (raceCustomization.golemEnergySource) {
      golemSubsteps.push({
        name: 'Fonte de Energia',
        value: raceCustomization.golemEnergySource,
      });
    }
    if (raceCustomization.golemSize) {
      golemSubsteps.push({
        name: 'Tamanho',
        value: raceCustomization.golemSize,
      });
    }
    emptySheet.steps.push({
      label: 'Personalização do Golem Desperto',
      value: golemSubsteps,
    });
  }

  // Step: Race customization (Duende)
  if (raceCustomization?.duendeNature) {
    const duendeSubsteps: SubStep[] = [
      { name: 'Natureza', value: raceCustomization.duendeNature },
    ];
    if (raceCustomization.duendeSize) {
      duendeSubsteps.push({
        name: 'Tamanho',
        value: raceCustomization.duendeSize,
      });
    }
    if (raceCustomization.duendePresentes?.length) {
      duendeSubsteps.push({
        name: 'Presentes',
        value: raceCustomization.duendePresentes.join(', '),
      });
    }
    if (raceCustomization.duendeTabuSkill) {
      duendeSubsteps.push({
        name: 'Perícia Tabu',
        value: raceCustomization.duendeTabuSkill,
      });
    }
    if (raceCustomization.duendeBonusAttributes?.length) {
      duendeSubsteps.push({
        name: 'Atributos Bônus',
        value: raceCustomization.duendeBonusAttributes.join(', '),
      });
    }
    emptySheet.steps.push({
      label: 'Personalização do Duende',
      value: duendeSubsteps,
    });
  }

  // Step: Race customization (Moreau bonus attributes)
  if (raceCustomization?.moreauBonusAttributes?.length) {
    emptySheet.steps.push({
      label: 'Atributos Bônus do Moreau',
      type: 'Atributos',
      value: raceCustomization.moreauBonusAttributes.map((attr) => ({
        name: attr,
        value: '+1',
      })),
    });
  }

  // Step: Race attribute variant (e.g., Kallyanach)
  if (wizardSelections?.attributeVariant) {
    emptySheet.steps.push({
      label: 'Variante de Atributos',
      value: [
        {
          value:
            wizardSelections.attributeVariant.label || 'Variante selecionada',
        },
      ],
    });
  }

  // Step: Suraggel ability selection
  if (wizardSelections?.suragelAbility) {
    emptySheet.steps.push({
      label: 'Habilidade Suraggel',
      value: [
        {
          name: 'Habilidade Escolhida',
          value: wizardSelections.suragelAbility,
        },
      ],
    });
  }

  // Step: variante de classe por divindade (Paladino de Marah)
  if (emptySheet.deityClassChoices) {
    const { alternativeAbility, swapInitialSkill } =
      emptySheet.deityClassChoices;
    const value = [
      ...(alternativeAbility
        ? [{ name: 'Habilidade Escolhida', value: alternativeAbility }]
        : []),
      ...(swapInitialSkill
        ? [{ name: 'Perícia Inicial', value: 'Luta trocada por Diplomacia' }]
        : []),
    ];

    if (value.length > 0) {
      emptySheet.steps.push({ label: 'Paladino de Marah', value });
    }
  }

  // Step: Qareen element selection
  if (wizardSelections?.qareenElement) {
    emptySheet.steps.push({
      label: 'Elemento Qareen',
      value: [{ name: 'Elemento', value: wizardSelections.qareenElement }],
    });
  }

  // Step: Moreau Coruja Sapiência spell selection
  if (wizardSelections?.moreauSapienciaSpell) {
    emptySheet.steps.push({
      label: 'Sapiência (Moreau Coruja)',
      value: [
        {
          name: 'Magia escolhida',
          value: wizardSelections.moreauSapienciaSpell,
        },
      ],
    });
  }

  // Step: Osteon/Soterrado old race (Memória Póstuma)
  if (wizardSelections?.osteonOldRace) {
    emptySheet.steps.push({
      label: 'Memória Póstuma',
      value: [{ name: 'Raça Anterior', value: wizardSelections.osteonOldRace }],
    });
  }

  // Step: Name
  if (wizardSelections?.characterName) {
    emptySheet.steps.push({
      label: 'Nome',
      value: [{ value: wizardSelections.characterName }],
    });
  }

  // Step: Class (with subtype for Arcanista)
  const classValue = wizardSelections?.arcanistaSubtype
    ? `${generatedClass.name} (${wizardSelections.arcanistaSubtype})`
    : generatedClass.name;
  emptySheet.steps.push({
    label: 'Classe',
    value: [{ value: classValue }],
  });

  // Step: Arcanista details (Feiticeiro linhagem, Escolas de Magia)
  if (wizardSelections?.feiticeiroLinhagem) {
    const linhagemSubsteps: SubStep[] = [
      { name: 'Linhagem', value: wizardSelections.feiticeiroLinhagem },
    ];
    if (
      wizardSelections.feiticeiroLinhagem === 'Linhagem Abençoada' &&
      wizardSelections.linhagemAbencoada?.deus
    ) {
      linhagemSubsteps.push({
        name: 'Deus',
        value: wizardSelections.linhagemAbencoada.deus,
      });
    }
    emptySheet.steps.push({
      label: 'Linhagem do Feiticeiro',
      value: linhagemSubsteps,
    });
  }

  if (wizardSelections?.spellSchools?.length) {
    emptySheet.steps.push({
      label: 'Escolas de Magia',
      type: 'Magias',
      value: wizardSelections.spellSchools.map((school) => ({
        value: school,
      })),
    });
  }

  // Step: Initial values
  const initialPV = generatedClass.pv + generatedClass.addpv;
  const initialPM = generatedClass.pm;
  const initialDefense = 10;
  const marketInitialMoney = wizardSelections?.marketSelections?.initialMoney;
  const initialMoneyLabel =
    marketInitialMoney !== undefined
      ? `T$ ${marketInitialMoney}`
      : `T$ ${initialMoneyRoll.amount}${
          initialMoneyRoll.details ? ` ${initialMoneyRoll.details}` : ''
        }`;

  emptySheet.steps.push(
    {
      label: 'PV Inicial',
      value: [{ value: initialPV }],
    },
    {
      label: 'PM Inicial',
      value: [{ value: initialPM }],
    },
    {
      label: 'Defesa Inicial',
      value: [{ value: initialDefense }],
    },
    {
      label: 'Dinheiro Inicial',
      value: [{ value: initialMoneyLabel }],
    }
  );

  // Step: Base Attributes
  if (wizardSelections?.baseAttributes) {
    const attrSubsteps: SubStep[] = Object.entries(
      wizardSelections.baseAttributes
    ).map(([attr, value]) => ({
      name: attr,
      value: value >= 0 ? `+${value}` : `${value}`,
    }));

    emptySheet.steps.push({
      label: 'Atributos Base',
      type: 'Atributos',
      value: attrSubsteps,
    });
  }

  // Step: Origin (standalone)
  if (selectedOptions.origin) {
    emptySheet.steps.push({
      label: 'Origem',
      value: [{ value: selectedOptions.origin }],
    });
  }

  // Step: Origin benefits
  if (selectedOptions.origin && wizardSelections?.originBenefits) {
    const benefitSubsteps: SubStep[] = wizardSelections.originBenefits.map(
      (benefit) => ({
        name: benefit.type === 'skill' ? 'Perícia' : 'Poder',
        value: benefit.name,
      })
    );

    if (benefitSubsteps.length > 0) {
      emptySheet.steps.push({
        label: `Benefícios da origem: ${selectedOptions.origin}`,
        type: 'Origem',
        value: benefitSubsteps,
      });
    }
  }

  // Step: Trained Skills (from class and wizard selection)
  if (emptySheet.skills.length > 0) {
    const skillSubsteps: SubStep[] = emptySheet.skills.map((skill) => ({
      value: skill,
    }));

    emptySheet.steps.push({
      label: 'Perícias Treinadas',
      type: 'Perícias',
      value: skillSubsteps,
    });
  }

  // Step: Deity
  if (selectedOptions.devocao && selectedOptions.devocao.value !== '--') {
    const deityPowerNames =
      wizardSelections?.deityPowers ||
      emptySheet.devoto?.poderes?.map((p) => p.name) ||
      [];

    const deitySubsteps: SubStep[] =
      deityPowerNames.length > 0
        ? deityPowerNames.map((powerName) => ({
            name: 'Poder Concedido',
            value: powerName,
          }))
        : [];

    emptySheet.steps.push({
      label: `Devoto de ${
        selectedOptions.devocao.label || selectedOptions.devocao.value
      }`,
      type: 'Devoção',
      value: deitySubsteps,
    });
  }

  // Step: Initial Spells
  if (emptySheet.spells.length > 0) {
    const spellSubsteps: SubStep[] = emptySheet.spells.map((spell) => ({
      name: spell.nome,
      value: spell.spellCircle,
    }));

    emptySheet.steps.push({
      label: 'Magias Iniciais',
      type: 'Magias',
      value: spellSubsteps,
    });
  }

  // Step: Market equipment purchases
  if (wizardSelections?.marketSelections) {
    const marketSubsteps: SubStep[] = [];
    const { bagEquipments } = wizardSelections.marketSelections;

    Object.entries(bagEquipments).forEach(([group, items]) => {
      if (items && Array.isArray(items)) {
        (items as { nome: string }[]).forEach((item) => {
          marketSubsteps.push({
            name: group,
            value: item.nome,
          });
        });
      }
    });

    if (marketSubsteps.length > 0) {
      const spent =
        (wizardSelections.marketSelections.initialMoney || 0) -
        (wizardSelections.marketSelections.remainingMoney || 0);
      if (spent > 0) {
        marketSubsteps.unshift({
          name: 'Dinheiro Gasto',
          value: `T$ ${spent}`,
        });
      }
      emptySheet.steps.push({
        label: 'Equipamentos do Mercado',
        type: 'Equipamentos',
        value: marketSubsteps,
      });
    }
  }

  // === END STEP RECORDING ===

  // Gerar equipamentos de recompensa para ficha vazia se solicitado
  if (
    selectedOptions.gerarItens &&
    selectedOptions.gerarItens !== 'nao-gerar'
  ) {
    const equipmentResult = generateEquipmentRewards(
      selectedOptions.nivel,
      emptySheet.bag
    );

    if (equipmentResult.totalCost > 0) {
      // Adicionar equipamentos ao bag
      Object.values(equipmentResult.equipments).forEach((equipmentArray) => {
        if (equipmentArray) {
          equipmentArray.forEach((equipment) => {
            const group = equipment.group as keyof BagEquipments;
            if (!emptySheet.bag.equipments[group]) {
              if (group === 'Armadura' || group === 'Escudo') {
                emptySheet.bag.equipments[group] = [] as DefenseEquipment[];
              } else {
                emptySheet.bag.equipments[group] = [] as Equipment[];
              }
            }
            if (group === 'Armadura' || group === 'Escudo') {
              (emptySheet.bag.equipments[group] as DefenseEquipment[]).push(
                equipment as DefenseEquipment
              );
            } else {
              (emptySheet.bag.equipments[group] as Equipment[]).push(equipment);
            }
          });
        }
      });

      // Se deve consumir dinheiro, reduzir
      if (selectedOptions.gerarItens === 'consumir-dinheiro') {
        emptySheet.dinheiro = Math.max(
          0,
          (emptySheet.dinheiro || 0) - equipmentResult.totalCost
        );
      }

      // Criar steps dos equipamentos gerados
      const equipmentSteps: SubStep[] = [];

      equipmentSteps.push({
        name: 'Resumo da Geração',
        value: `${equipmentResult.generationDetails} (Custo total: ${equipmentResult.totalCost} T$)`,
      });

      // Adicionar cada gerado como substep
      equipmentSteps.push(...equipmentResult.itemsForSteps);

      // Adicionar step ao histórico
      emptySheet.steps.push({
        label: 'Equipamentos por Nível',
        type: 'Equipamentos',
        value: equipmentSteps,
      });
    }
  }

  // Apply race abilities (this adds sheetBonuses and abilities from race)
  emptySheet = applyRaceAbilities(
    emptySheet,
    wizardSelections?.powerEffectSelections
  );

  // Override race attributes with selected variant (e.g., Kallyanach +1x2 vs +2x1)
  if (wizardSelections?.attributeVariant) {
    emptySheet.raca = {
      ...emptySheet.raca,
      attributes: {
        ...emptySheet.raca.attributes,
        attrs: wizardSelections.attributeVariant.attrs,
        excludeFromAny:
          wizardSelections.attributeVariant.excludeFromAny ||
          emptySheet.raca.attributes.excludeFromAny,
      },
    };
    emptySheet.selectedAttributeVariant = wizardSelections.attributeVariant;
  }

  // Raças Abertas (Heróis de Arton): roda DEPOIS da variante — abrir a raça é a
  // última transformação dos modificadores raciais. `applyOpenRace` transforma
  // cada modificador num slot `any` e zera `getAttributes`, então
  // `modifyAttributesBasedOnRace` logo abaixo já casa cada slot com a escolha de
  // mesmo índice em `raceAttributes`, exatamente como faz com o Humano.
  if (wizardSelections?.openRaces) {
    const effectiveAttrs = getEffectiveRaceAttrs(
      emptySheet.raca,
      resolveSexForAttributes(
        wizardSelections?.characterGender,
        wizardSelections?.dimorphismChoice
      )
    );
    emptySheet.raca = applyOpenRace(emptySheet.raca, effectiveAttrs);
    emptySheet.selectedAttributeVariant = toOpenRaceVariant(effectiveAttrs);
  }

  // Apply race attribute modifiers
  const tempSteps: Step[] = [];
  emptySheet.atributos = modifyAttributesBasedOnRace(
    emptySheet.raca,
    emptySheet.atributos,
    emptySheet.classe.attrPriority || [],
    tempSteps,
    wizardSelections?.raceAttributes,
    resolveSexForAttributes(
      wizardSelections?.characterGender,
      wizardSelections?.dimorphismChoice
    )
  );
  emptySheet.steps.push(...tempSteps);

  // Apply class abilities filtering by level
  emptySheet = applyClassAbilities(
    emptySheet,
    wizardSelections?.powerEffectSelections
  );

  // Process origin if selected
  if (selectedOptions.origin) {
    // Busca origem em todos os suplementos ativos
    const allOrigins = dataRegistry.getOriginsBySupplements(supplements);
    const selectedOrigin = allOrigins.find(
      (origin) => origin.name === selectedOptions.origin
    );
    if (selectedOrigin) {
      let originPowers = selectedOrigin.poderes || [];

      if (selectedOrigin.isRegional) {
        // Regional origins: automatically grant ALL benefits (skills + powers)
        const originBenefits = selectedOrigin.getPowersAndSkills
          ? selectedOrigin.getPowersAndSkills(emptySheet.skills, selectedOrigin)
          : {
              powers: {
                origin: selectedOrigin.poderes.filter(
                  (p) => p.type === 'ORIGEM'
                ) as import('../interfaces/Poderes').OriginPower[],
                general: [],
                generalPowers: selectedOrigin.poderes.filter(
                  (p) => p.type !== 'ORIGEM'
                ) as import('../interfaces/Poderes').GeneralPower[],
              },
              skills: selectedOrigin.pericias,
            };

        // Add all origin skills
        originBenefits.skills.forEach((skill) => {
          if (!emptySheet.skills.includes(skill as Skill)) {
            emptySheet.skills.push(skill as Skill);
          }
        });

        // Poderes gerais concedidos automaticamente (origens regionais com
        // poderes gerais no pool, ex.: origem homebrew "receber tudo").
        (originBenefits.powers.generalPowers || []).forEach((generalPower) => {
          if (
            !emptySheet.generalPowers.some((p) => p.name === generalPower.name)
          ) {
            emptySheet.generalPowers.push(generalPower);
          }
        });

        // Use resolved powers from getPowersAndSkills
        originPowers = originBenefits.powers.origin;
      } else if (
        wizardSelections?.originBenefits &&
        wizardSelections.originBenefits.length > 0
      ) {
        // Get full origin benefits to distinguish origin powers from general powers
        const originBenefits =
          wizardSelections.cachedOriginBenefits ||
          getOriginBenefits(emptySheet.skills, selectedOrigin, true);

        const resolvedOriginPowers: OriginPower[] = [];

        // Non-regional origins with wizard selections: apply selected benefits
        wizardSelections.originBenefits.forEach((benefit) => {
          if (benefit.type === 'skill') {
            // Add skill if not already added
            if (!emptySheet.skills.includes(benefit.name as Skill)) {
              emptySheet.skills.push(benefit.name as Skill);
            }
          } else if (benefit.type === 'power') {
            // Check if it's an origin power or a general power
            const originPower = originBenefits.powers.origin.find(
              (p) => p.name === benefit.name
            );
            if (originPower) {
              resolvedOriginPowers.push(originPower);
            } else {
              // It's a general power selected as an origin benefit
              const generalPower = (
                originBenefits.powers.generalPowers || []
              ).find((p) => p.name === benefit.name);
              if (
                generalPower &&
                !emptySheet.generalPowers.some(
                  (p) => p.name === generalPower.name
                )
              ) {
                emptySheet.generalPowers.push(generalPower);
              }
            }
          }
          // `benefit.type === 'item'` não é mais tratado aqui: itens de origem
          // são concedidos gratuitamente para TODAS as origens no bloco abaixo,
          // sem consumir um dos 2 slots de benefício. Fichas antigas podem ter
          // itens em `selectedBenefits`; são ignorados sem perda (o item entra
          // pelo caminho novo).
        });

        originPowers = resolvedOriginPowers;
      } else {
        // Non-regional origins without wizard selections: add all pericias as fallback
        selectedOrigin.pericias.forEach((skill) => {
          if (!emptySheet.skills.includes(skill)) {
            emptySheet.skills.push(skill);
          }
        });
      }

      // Itens da origem: gratuitos e automáticos para TODAS as origens (JDA,
      // "Itens de Origem"). Só no fallback: se o usuário interagiu com o
      // Mercado, o bag do mercado já os contém.
      const itemChoices = wizardSelections?.originItemChoices;
      let grantedItemIds: string[] | undefined;
      if (!wizardSelections?.marketSelections) {
        grantedItemIds = grantOriginItemsToBag(emptySheet.bag, selectedOrigin, {
          choices: itemChoices,
          cachedItems: wizardSelections?.cachedOriginItems,
        });

        // Dinheiro da origem, idem: o Mercado já o soma ao dinheiro inicial.
        // Usa a rolagem do assistente (a que o Mercado mostrou), se houver.
        if (selectedOrigin.getMoney) {
          emptySheet.dinheiro =
            (emptySheet.dinheiro || 0) +
            (wizardSelections?.originMoneyRoll ?? selectedOrigin.getMoney());
        }
      }

      emptySheet.origin = {
        name: selectedOrigin.name,
        powers: originPowers as OriginPower[],
        selectedBenefits: wizardSelections?.originBenefits,
        itemChoices,
        grantedItemIds,
      };
    }
  }

  // Equipamento inicial da classe: escolhido no step "Equipamento Inicial" ou
  // sorteado como fallback. Só no fallback sem Mercado: se o usuário interagiu
  // com o Mercado, o bag do mercado já contém o equipamento de classe.
  // Fica após o bloco de origem para o dedup de armadura ver os itens da origem.
  if (!wizardSelections?.marketSelections) {
    const classEquipments = wizardSelections?.classEquipment
      ? buildClassEquipmentsFromChoices(
          generatedClass,
          wizardSelections.classEquipment,
          emptySheet.bag
        )
      : getClassEquipments(generatedClass, emptySheet.bag);
    emptySheet.bag.addEquipment(classEquipments);

    emptySheet.steps.push({
      type: 'Equipamentos',
      label: 'Equipamentos da classe',
      value: [...Object.values(classEquipments).flat()].map((equip) => ({
        value: equip.nome,
      })),
    });
  }

  // Propósito de Criação for Golem races (no origin)
  if (!raceHasOrigin(race.name) && wizardSelections?.propositoCriacaoPower) {
    const purposePower = wizardSelections.propositoCriacaoPower;
    if (!emptySheet.generalPowers.some((p) => p.name === purposePower.name)) {
      emptySheet.generalPowers.push(purposePower);
    }
    emptySheet.propositoCriacaoPower = purposePower.name;

    emptySheet.steps.push({
      label: 'Propósito de Criação',
      type: 'Poderes',
      value: [{ name: 'Poder Geral', value: purposePower.name }],
    });
  }

  // Complicação (Heróis de Arton) — regra opcional
  if (
    wizardSelections?.complication &&
    wizardSelections.complication !== 'declined' &&
    wizardSelections.complicationPower
  ) {
    const { complication, complicationPower } = wizardSelections;
    emptySheet.complication = {
      ...complication,
      grantedPowerName: complicationPower.name,
    };
    if (
      !emptySheet.generalPowers.some((p) => p.name === complicationPower.name)
    ) {
      emptySheet.generalPowers.push(complicationPower);
    }

    emptySheet.steps.push({
      label: 'Complicação',
      type: 'Poderes',
      value: [
        { name: 'Complicação', value: complication.name },
        { name: 'Poder Geral', value: complicationPower.name },
      ],
    });
  }

  // Idade — duas regras no mesmo bloco.
  //
  // O envelhecimento do livro básico (T20, p. 108) vale para TODA ficha e não
  // depende de suplemento: a idade em anos decide o estágio, e o estágio aplica
  // modificadores de atributo de verdade. As Idades Variadas de Heróis de Arton
  // são opcionais e, quando ligadas, SUBSTITUEM esses modificadores pelos da
  // faixa escolhida — quem resolve essa exclusão é `getAgeAttributeTotals`.
  //
  // Ficha aleatória (sem assistente) rola a idade inicial da classe; todos os
  // resultados possíveis caem no estágio Jovem, que não altera atributo nenhum.
  const variedAges =
    !!wizardSelections?.variedAges && !!wizardSelections.ageBracket;
  const ageBracketId = variedAges ? wizardSelections?.ageBracket : undefined;
  // Só o assistente chama `generateEmptySheet` — a ficha aleatória tem motor
  // próprio (`generateRandomSheet`), e é lá que a idade é rolada.
  const ageYears = wizardSelections?.ageYears;

  if (ageYears !== undefined || ageBracketId) {
    const bracket = getAgeBracket(ageBracketId);
    const stage =
      (variedAges ? undefined : wizardSelections?.ageStage) ??
      getBaseAgeStageForYears(ageYears, emptySheet.raca.name);

    emptySheet.age = {
      years: ageYears,
      stage,
      bracket: ageBracketId,
      complications: variedAges ? wizardSelections?.ageComplications ?? [] : [],
      grantedPowerName: variedAges
        ? wizardSelections?.agePower?.name
        : undefined,
      // Congelado aqui: trocar a idade depois NÃO reescreve o nível.
      extraLevels: bracket?.extraLevels ?? 0,
    };

    // Modificadores de atributo da idade: permanentes, somados aqui uma única
    // vez — exatamente como os raciais. O recálculo não os reaplica, e editar a
    // idade aplica só o delta (`getAgeAttributeTotalsDelta`).
    const ageAttributeSubSteps: SubStep[] = [];
    const ageLabel = bracket?.label ?? getBaseAgeStage(stage)?.label ?? 'Idade';
    getAgeAttributeTotals(emptySheet.age).forEach(({ attribute, value }) => {
      emptySheet.atributos[attribute].value += value;
      ageAttributeSubSteps.push({
        name: ageLabel,
        value: `${value > 0 ? '+' : ''}${value} em ${attribute}`,
      });
    });
    if (ageAttributeSubSteps.length > 0) {
      emptySheet.steps.push({
        label: 'Atributos Modificados (idade)',
        type: 'Atributos',
        value: ageAttributeSubSteps,
      });
    }

    const agePower = variedAges ? wizardSelections?.agePower : undefined;
    if (
      agePower &&
      !emptySheet.generalPowers.some((p) => p.name === agePower.name)
    ) {
      emptySheet.generalPowers.push(agePower);
    }

    emptySheet.steps.push({
      label: 'Idade',
      type: 'Atributos',
      value: [
        ...(ageYears !== undefined
          ? [{ name: 'Idade', value: `${ageYears} anos` }]
          : []),
        {
          name: variedAges ? 'Faixa etária' : 'Envelhecimento',
          value: ageLabel,
        },
        ...(emptySheet.age.complications.length > 0
          ? [
              {
                name: 'Complicações de idade',
                value: emptySheet.age.complications
                  .map((c) => c.name)
                  .join(', '),
              },
            ]
          : []),
        ...(agePower ? [{ name: 'Já Vi Coisas', value: agePower.name }] : []),
      ],
    });
  }

  // Regras opcionais de Heróis de Arton em uso. Só grava o que estiver ligado —
  // um objeto com todas as chaves `false` viraria ruído em toda ficha nova.
  const usedOptionalRules: SheetOptionalRules = {};
  if (wizardSelections?.deathByOldAge) usedOptionalRules.deathByOldAge = true;
  if (selectedOptions.openDeities) usedOptionalRules.openDeities = true;
  if (wizardSelections?.openRaces) usedOptionalRules.openRaces = true;
  if (selectedOptions.dualDevotion) usedOptionalRules.dualDevotion = true;
  // Só registra a variante de atributos quando ela NÃO é a do livro básico —
  // toda ficha usa algum método, mas só as opcionais interessam à auditoria.
  if (
    wizardSelections?.attributeMethodVariant &&
    !['heroica', 'p10'].includes(wizardSelections.attributeMethodVariant)
  ) {
    usedOptionalRules.attributeMethodVariant =
      wizardSelections.attributeMethodVariant;
  }
  if (Object.keys(usedOptionalRules).length > 0) {
    emptySheet.optionalRules = usedOptionalRules;
  }

  // Process deity if selected
  if (selectedOptions.devocao && selectedOptions.devocao.value) {
    const normalizedSearch = normalizeDeityName(selectedOptions.devocao.value);
    const deities = dataRegistry.getDeitiesWithSupplementPowers(supplements);
    const selectedDeity = deities.find(
      (deity) => normalizeDeityName(deity.name) === normalizedSearch
    );
    if (selectedDeity) {
      // Devoção Dupla: a segunda divindade é guardada por NOME e resolvida no
      // registry a cada uso. Só vale quando resolve para um deus diferente do
      // primário — senão seria uma devoção dupla degenerada.
      const secondarySearch = selectedOptions.dualDevotion
        ? selectedOptions.devocaoSecundaria?.value
        : undefined;
      const secondaryDeity = secondarySearch
        ? deities.find(
            (deity) =>
              normalizeDeityName(deity.name) ===
              normalizeDeityName(secondarySearch)
          )
        : undefined;
      const hasSecondary =
        !!secondaryDeity && secondaryDeity.name !== selectedDeity.name;

      // Fundamentalista (Deuses de Arton): +1 poder concedido. Nunca junto da
      // devoção dupla; `resolveFundamentalistChoice` revalida o formulário.
      const fundamentalista = hasSecondary
        ? undefined
        : resolveFundamentalistChoice(
            selectedOptions,
            generatedClass,
            selectedDeity.name
          );

      // A piscina de escolha é a união das duas listas; a QUANTIDADE que o
      // personagem escolhe não muda (regra explícita do livro).
      const deityNames = [selectedDeity.name];
      if (hasSecondary) deityNames.push(secondaryDeity!.name);
      const grantedPool = getGrantedPowerPool(deityNames, supplements);

      // Determine which deity powers to add based on wizard selections
      let deityPowers: import('../interfaces/Poderes').GeneralPower[] = [];

      if (
        wizardSelections?.deityPowers &&
        wizardSelections.deityPowers.length > 0
      ) {
        // Use wizard selections
        deityPowers = grantedPool.filter((p) =>
          wizardSelections.deityPowers?.includes(p.name)
        );
      } else {
        // Use automatic selection (random or all)
        const grantedCount = getGrantedPowerCount(
          generatedClass.qtdPoderesConcedidos,
          !!fundamentalista
        );
        const todosPoderes = grantedCount === 'all';
        const qtdPoderesConcedidos =
          typeof grantedCount === 'number' ? grantedCount : 1;

        deityPowers = getPoderesConcedidos(
          // Sorteio automático também escolhe da união — `getPoderesConcedidos`
          // só lê `poderes`, então basta trocar a lista.
          { ...selectedDeity, poderes: grantedPool },
          todosPoderes,
          generatedClass,
          qtdPoderesConcedidos
        );
      }

      emptySheet.devoto = {
        divindade: selectedDeity,
        poderes: deityPowers,
        ...(hasSecondary
          ? {
              divindadeSecundaria: secondaryDeity!.name,
              sincretismo: selectedOptions.sincretismo?.value || undefined,
            }
          : {}),
        ...(fundamentalista ? { fundamentalista } : {}),
      };
    }
  }

  // Generate complete skills table with base values of 0
  // Inclui os Ofícios customizados escolhidos no wizard (fora do enum)
  emptySheet.completeSkills = getSheetSkillNames(emptySheet.skills)
    .map((skill) => {
      const skillAttr = getSkillAttr(skill);
      if (!skillAttr) return null;

      return {
        name: skill,
        halfLevel: Math.floor(emptySheet.nivel / 2),
        training: emptySheet.skills.includes(skill) ? 2 : 0,
        modAttr: skillAttr,
        others: 0, // Base value of 0 for empty sheet
      };
    })
    .filter(
      (skill): skill is NonNullable<typeof skill> =>
        !!skill && (!isOficioSkill(skill.name) || skill.training > 0)
    );

  // Recalculate sheet to apply all bonuses (attributes, PV/PM, defense, skills)
  // Pass powerEffectSelections so deity/origin powers with learnSpell work correctly
  emptySheet = recalculateSheet(
    emptySheet,
    undefined,
    wizardSelections?.powerEffectSelections
  );

  // Step: Vida máxima (+CON)
  const conMod = emptySheet.atributos.Constituição?.value || 0;
  const vidaMaxima = generatedClass.pv + generatedClass.addpv + conMod;
  emptySheet.steps.push({
    label: 'Vida máxima (+CON)',
    value: [{ value: vidaMaxima }],
  });

  // Record bonus steps from sheetBonuses (step-only, values already applied by recalculateSheet)
  const pvSubSteps: SubStep[] = [];
  const pmSubSteps: SubStep[] = [];
  const defSubSteps: SubStep[] = [];
  const skillBonusSubSteps: SubStep[] = [];
  const displacementSubSteps: SubStep[] = [];
  const armorPenaltySubSteps: SubStep[] = [];
  const modifySkillAttrSubSteps: SubStep[] = [];

  const getBonusStepName = (source: SheetChangeSource) => {
    if (source.type === 'power') return `${source.name}:`;
    if (source.type === 'levelUp') return `Nível ${source.level}:`;
    return '';
  };

  // Mesmo bônus de deus menor do outro caminho, para o passo-a-passo bater.
  const deusMenorPmBonus = getDeusMenorPmBonus(emptySheet);
  if (deusMenorPmBonus > 0) {
    emptySheet.sheetBonuses.push({
      source: {
        type: 'divinity',
        divinityName: emptySheet.devoto?.divindade.name ?? '',
      },
      target: { type: 'PM' },
      modifier: { type: 'Fixed', value: deusMenorPmBonus },
    });
  }

  emptySheet.sheetBonuses.forEach((bonus) => {
    const bonusValue = calculateBonusValue(
      emptySheet,
      bonus.modifier,
      bonus.source
    );
    const subStepName = getBonusStepName(bonus.source);

    if (bonus.target.type === 'PV') {
      pvSubSteps.push({ name: subStepName, value: `${bonusValue}` });
    } else if (bonus.target.type === 'PM') {
      // Tradição Perdida: mesmo override do total de PM, para o passo-a-passo bater.
      const tradicaoPerdidaPm = isClassSpellcastingPmBonus(bonus)
        ? getTradicaoPerdidaPmValue(emptySheet)
        : null;
      const pmValue = tradicaoPerdidaPm ?? bonusValue;
      pmSubSteps.push({ name: subStepName, value: `${pmValue}` });
    } else if (bonus.target.type === 'Defense') {
      defSubSteps.push({ name: subStepName, value: `${bonusValue}` });
    } else if (bonus.target.type === 'Skill') {
      skillBonusSubSteps.push({
        name: subStepName,
        value: `${bonusValue} em ${bonus.target.name}`,
      });
    } else if (bonus.target.type === 'UntrainedSkills') {
      skillBonusSubSteps.push({
        name: subStepName,
        value: `${bonusValue} em perícias não treinadas`,
      });
    } else if (bonus.target.type === 'AllAttackBonus') {
      skillBonusSubSteps.push({
        name: subStepName,
        value: `${bonusValue} em Luta e Pontaria`,
      });
    } else if (bonus.target.type === 'Displacement') {
      displacementSubSteps.push({
        name: subStepName,
        value: `${bonusValue}m`,
      });
    } else if (bonus.target.type === 'MaxSpaces') {
      displacementSubSteps.push({
        name: subStepName,
        value: `${bonusValue} espaços de carga`,
      });
    } else if (bonus.target.type === 'ArmorPenalty') {
      armorPenaltySubSteps.push({
        name: subStepName,
        value: `${bonusValue}`,
      });
    } else if (bonus.target.type === 'ModifySkillAttribute') {
      modifySkillAttrSubSteps.push({
        name: subStepName,
        value: `${bonus.target.skill} → ${bonus.target.attribute}`,
      });
    }
  });

  if (pvSubSteps.length) {
    emptySheet.steps.push({
      label: 'Bonus de PV',
      type: 'Atributos Extras',
      value: pvSubSteps,
    });
  }
  if (pmSubSteps.length) {
    emptySheet.steps.push({
      label: 'Bonus de PM',
      type: 'Atributos Extras',
      value: pmSubSteps,
    });
  }
  if (defSubSteps.length) {
    emptySheet.steps.push({
      label: 'Bonus de Defesa',
      type: 'Atributos Extras',
      value: defSubSteps,
    });
  }
  if (skillBonusSubSteps.length) {
    emptySheet.steps.push({
      label: 'Bonus de Perícias',
      type: 'Atributos Extras',
      value: skillBonusSubSteps,
    });
  }
  if (displacementSubSteps.length) {
    emptySheet.steps.push({
      label: 'Bonus de Deslocamento',
      type: 'Atributos Extras',
      value: displacementSubSteps,
    });
  }
  if (armorPenaltySubSteps.length) {
    emptySheet.steps.push({
      label: 'Bonus de Penalidade de Armadura',
      type: 'Atributos Extras',
      value: armorPenaltySubSteps,
    });
  }
  if (modifySkillAttrSubSteps.length) {
    emptySheet.steps.push({
      label: 'Bonus de Modificação de Atributo de Perícia',
      type: 'Modificação de Atributo de Perícia',
      value: modifySkillAttrSubSteps,
    });
  }

  // Treinador: criar parceiro a partir das seleções do wizard
  if (
    wizardSelections?.companionType &&
    wizardSelections.companionSize &&
    wizardSelections.companionWeaponDamageType &&
    wizardSelections.companionSkills &&
    wizardSelections.companionTricks &&
    hasBestFriendAbility(emptySheet)
  ) {
    const trainerCharisma = emptySheet.atributos[Atributo.CARISMA]?.value ?? 0;
    emptySheet.companions = [
      createCompanion({
        name: wizardSelections.companionName,
        type: wizardSelections.companionType,
        size: wizardSelections.companionSize,
        weaponDamageType: wizardSelections.companionWeaponDamageType,
        spiritEnergyType: wizardSelections.companionSpiritEnergyType,
        skills: wizardSelections.companionSkills,
        tricks: wizardSelections.companionTricks,
        trainerLevel: 1,
        trainerCharisma,
      }),
    ];
  }

  return emptySheet;
}

/**
 * Restores spellPath function methods that are lost during JSON serialization.
 * Call this after loading a sheet from the backend or localStorage.
 */
export function restoreSpellPath(
  sheet: CharacterSheet,
  classes: ClassDescription[]
): void {
  // Defensivo: fichas malformadas / parcialmente reidratadas podem chegar sem
  // `classe` (ex.: embed anônimo de uma ficha cujo conteúdo não está disponível).
  // Sem isso, o acesso a `sheet.classe.spellPath` lança e quebra o render.

  // Repara invariantes estruturais (atributos, arrays, size, etc.) de fichas
  // antigas/corrompidas. Este é o chokepoint de todos os caminhos de carga.
  normalizeSheet(sheet);

  // Re-carimba nos itens da mochila o dado estático do catálogo (descrição e
  // bônus). A mochila guarda snapshots do momento da compra, então uma regra
  // cadastrada depois só alcançaria fichas novas sem isso.
  refreshBagItemsFromCatalog(sheet);

  if (!sheet.classe) return;

  // A classe da ficha pode NÃO estar na lista recebida: `classes` é montada com
  // os suplementos habilitados de quem está visualizando, e a ficha pode usar um
  // suplemento oficial que o usuário desativou depois (o limite de suplementos
  // força trocas) ou um homebrew ainda não registrado quando a ficha carregou.
  // O spellPath é da ficha, não do catálogo do usuário: sem esse fallback ele
  // fica sem funções e o assistente de evolução quebra
  // ("qtySpellsLearnAtLevel is not a function"). `findClassDescription` sem o
  // 3º argumento procura em todos os suplementos oficiais + runtime.
  const resolveClassByName = () =>
    classes.find((c) => c.name === sheet.classe.name) ??
    findClassDescription(sheet.classe.name, sheet.classe.subname);
  const resolveClassBySubname = () =>
    classes.find(
      (c) =>
        c.name === sheet.classe.name &&
        (c.subname || '') === (sheet.classe.subname || '')
    ) ?? findClassDescription(sheet.classe.name, sheet.classe.subname);

  // Ficha de variante sem caminho (conjuração própria) que guardou o caminho
  // do Arcanista sorteado pelo setup herdado: desfaz antes de restaurar.
  healInheritedArcanistaPath(sheet, resolveClassByName());

  // Arcanista e variantes que herdam o caminho: o subtipo salvo manda. Chamar
  // setup() aqui sortearia outro caminho a cada carga da ficha.
  const hasArcanistaPath =
    !!sheet.classe.subname &&
    classUsesArcanistaPath(resolveClassByName(), sheet.classe.name);

  // If spellPath is completely missing, try to create it for known spellcasters
  // (e.g., old sheets or stripped exports where spellPath was never serialized)
  if (!sheet.classe.spellPath) {
    if (hasArcanistaPath) {
      const subtype = sheet.classe.subname as ArcanistaSubtypes;
      if (arcanistaSpellPaths[subtype]) {
        sheet.classe.spellPath = getArcanistaSpellPath(subtype);
      }
    } else {
      const baseClass = resolveClassByName();
      if (baseClass?.setup) {
        const setupClass = baseClass.setup(sheet.classe);
        if (setupClass.spellPath) {
          sheet.classe.spellPath = setupClass.spellPath;
        }
      } else if (baseClass?.spellPath) {
        // Cópia rasa: applySerializedOverrides muta o spellPath; sem isso as
        // escolas de uma ficha contaminariam a classe do registry (homebrew)
        sheet.classe.spellPath = { ...baseClass.spellPath };
      }
    }
    if (!sheet.classe.spellPath) return;
  }

  // Preserve original values from serialized data (may have been manually changed)
  const originalSchools = sheet.classe.spellPath.schools;
  const originalKeyAttribute = sheet.classe.spellPath.keyAttribute;
  const originalIncludeDivineSchools =
    sheet.classe.spellPath.includeDivineSchools;
  const originalIncludeArcaneSchools =
    sheet.classe.spellPath.includeArcaneSchools;
  const originalCrossTraditionLimit =
    sheet.classe.spellPath.crossTraditionLimit;
  // Estes dois vêm do setup da ficha (Linhagem Abençoada dá 4 magias iniciais
  // e limita as divinas ao 1º círculo) e não existem na definição da classe,
  // então precisam ser capturados ANTES do rebuild abaixo.
  const originalInitialSpells = sheet.classe.spellPath.initialSpells;
  const originalCrossTraditionRules =
    sheet.classe.spellPath.crossTraditionRules;
  // Usurpar (Usurpador): normalmente volta do rebuild pela classe do registry,
  // mas é capturado aqui para o caso da classe não ser resolvível (suplemento
  // desativado por quem visualiza) — sem ele a aba de magias derivada some.
  const originalSpellAccess = sheet.classe.spellPath.spellAccess;

  if (hasArcanistaPath) {
    // Arcanista: lookup by subtype (setup() randomizes, so we use the saved subname)
    const subtype = sheet.classe.subname as ArcanistaSubtypes;
    if (arcanistaSpellPaths[subtype]) {
      sheet.classe.spellPath = getArcanistaSpellPath(subtype);
    }
  } else {
    const baseClass = resolveClassByName();

    if (baseClass?.setup) {
      // Classes with setup() (Bardo, Clérigo, Druida, Frade)
      const setupClass = baseClass.setup(sheet.classe);
      if (setupClass.spellPath) {
        sheet.classe.spellPath = setupClass.spellPath;
      }
    } else {
      // Variant classes or any class with spellPath defined directly
      const originalClass = resolveClassBySubname();
      if (originalClass?.spellPath) {
        // Cópia rasa: nunca compartilhar o spellPath do registry com a ficha
        sheet.classe.spellPath = { ...originalClass.spellPath };
      }
    }
  }

  // Restore user-customized fields from serialized data onto the restored spellPath
  if (sheet.classe.spellPath) {
    applySerializedOverrides(sheet.classe.spellPath, {
      initialSpells: originalInitialSpells,
      spellType: sheet.classe.spellPath.spellType,
      schools: originalSchools,
      excludeSchools: sheet.classe.spellPath.excludeSchools,
      includeDivineSchools: originalIncludeDivineSchools,
      includeArcaneSchools: originalIncludeArcaneSchools,
      crossTraditionLimit: originalCrossTraditionLimit,
      crossTraditionRules: originalCrossTraditionRules,
      keyAttribute: originalKeyAttribute,
      spellAccess: originalSpellAccess,
      className: sheet.classe.name,
      classSubname: sheet.classe.subname,
    });
  }

  // Restore multiclass spellPaths (secondary caster classes)
  if (sheet.multiclassSpellPaths) {
    Object.keys(sheet.multiclassSpellPaths).forEach((className) => {
      const serialized = sheet.multiclassSpellPaths![className];
      // Pass schools via classSetup so Bardo/Druida can rebuild their spellPath
      const restored = buildSpellPathFromSetup(
        serialized.className,
        serialized.classSubname,
        serialized.schools ? { spellSchools: serialized.schools } : undefined
      );
      if (restored) {
        applySerializedOverrides(restored, serialized);
      }
    });
  }
}

/**
 * Repassa para os PV/PM atuais o que o personagem ganhou de máximo: os pontos
 * novos nascem cheios, e não "gastos". Sem isso, um personagem em 7/7 que sobe
 * de nível aparece em 7/10, e um Aumento de Atributo em Constituição rende PV
 * máximo que o personagem não tem.
 *
 * Deve ser chamada com a ficha ANTES da mudança e a ficha DEPOIS do
 * `recalculateSheet` (é o recálculo que fecha o máximo final). Ganho negativo é
 * ignorado — máximo que cai é tratado pelo teto do próprio recálculo, que não
 * deve devolver pontos gastos.
 */
export function applyMaxPointsGainToCurrent(
  before: CharacterSheet,
  after: CharacterSheet
): CharacterSheet {
  const gainPV = Math.max(0, after.pv - before.pv);
  const gainPM = Math.max(0, after.pm - before.pm);

  if (gainPV === 0 && gainPM === 0) return after;

  const currentPV = after.currentPV ?? after.pv;
  const currentPM = after.currentPM ?? after.pm;

  return {
    ...after,
    currentPV: Math.min(after.pv, currentPV + gainPV),
    currentPM: Math.min(after.pm, currentPM + gainPM),
  };
}

/**
 * Adiciona pontos ao valor atual transbordando para os temporários o que passar
 * do máximo: quem já está cheio e recebe +2 PM fica com 2 PM temporários, em vez
 * de perder os pontos no teto.
 *
 * O transbordo mora aqui, no momento em que o jogador adiciona os pontos,
 * porque só aqui existe a intenção de ganhar pontos. O `recalculateSheet` não
 * tem como saber disso: para ele, atual acima do máximo é só um máximo que
 * encolheu, e virar temporário ali dava pontos de graça a quem só teve a ficha
 * recalculada.
 */
export function addPointsOverflowingToTemp(
  amount: number,
  current: number,
  max: number,
  temp: number
): { current: number; temp: number } {
  const target = current + amount;
  if (target <= max) return { current: target, temp };
  return { current: max, temp: temp + (target - max) };
}

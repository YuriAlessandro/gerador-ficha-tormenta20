import { Atributo } from '../data/systems/tormenta20/atributos';
import { BonusCondition } from './CharacterSheet';
import { ClassPower } from './Class';
import Equipment from './Equipment';
import { GeneralPower, GeneralPowerType, OriginPower } from './Poderes';
import { ItemMod } from './Rewards';
import { Spell } from './Spells';
import { GolpePessoalBuild } from '../data/systems/tormenta20/golpePessoal';

export type SuperiorItemGroup = 'Arma' | 'Armadura' | 'Escudo';

/** Item superior escolhido (grantSuperiorItem); parcial enquanto se escolhe. */
export interface SuperiorItemSelection {
  group: SuperiorItemGroup;
  itemName: string;
  /**
   * Cópia do item do catálogo. Os suplementos ativos na tela podem não ser os
   * da ficha, e buscar só pelo nome ao aplicar perderia o item.
   */
  baseItem?: Equipment;
  modifications: ItemMod[];
  material?: string; // Para a melhoria "Material especial"
}

/**
 * Represents the different types of selections a user can make
 */
export interface SelectionOptions {
  superiorItem?: SuperiorItemSelection; // Item superior de grantSuperiorItem
  skills?: string[];
  proficiencies?: string[];
  powers?: GeneralPower[];
  spells?: Spell[];
  attributes?: string[]; // Atributo names like 'Força', 'Destreza', etc.
  intelligenceSkills?: string[]; // Perícias treinadas por aumentar a Inteligência (increaseAttribute)
  weapons?: string[]; // Weapon names for specialization
  familiars?: string[]; // Familiar names for selection
  animalTotems?: string[]; // Animal totem names for selection
  classAbilities?: Array<{ className: string; abilityName: string }>; // Class ability selections
  chosenOption?: string[]; // Option names for chooseFromOptions actions
  optionSpells?: Record<string, Spell[]>; // Spells chosen for a chooseFromOptions option that grants player-choice spells (keyed by option name)
  optionPowers?: Record<string, GeneralPower[]>; // Powers chosen for a chooseFromOptions option that grants player-choice powers (keyed by option name)
  osteonOldRace?: string; // Old race name for Osteon/Soterrado Memória Póstuma
  yidishanOldRace?: string; // Old race name for Yidishan Natureza Orgânica
  raceAbilities?: Array<{ raceName: string; abilityName: string }>; // Race ability selections for Memória Póstuma
  almaLivreClass?: string; // Classe escolhida pelo poder Alma Livre
  almaLivrePower?: ClassPower; // Poder pré-selecionado pelo poder Alma Livre
  diferentaoClass?: string; // Classe escolhida pelo poder Diferentão
  diferentaoPower?: ClassPower; // Poder escolhido pelo poder Diferentão
  alchemyItems?: Equipment[]; // Selected alchemy items for addAlchemyItems action
  golpePessoalBuild?: GolpePessoalBuild; // Build do Golpe Pessoal montado no assistente
  originPower?: OriginPower; // Poder único de origem escolhido pela Ambição Herdada (Meio-Elfo)
  marvelSkills?: string[]; // Perícia do bônus da maravilha escolhida no Chassi Mashin (Caminho da Perfeição)
}

/**
 * A single power's manual selections
 */
export interface PowerSelection {
  powerName: string;
  selections: SelectionOptions;
}

/**
 * Collection of all manual power selections
 * For repeatable powers, selections are combined into a single SelectionOptions
 * For non-repeatable powers, stores a single selection
 */
export interface ManualPowerSelections {
  [powerName: string]: SelectionOptions;
}

/**
 * Bonus emitted by a `selectWeaponSpecialization` action.
 */
export type WeaponSpecializationBonus =
  | { kind: 'attack'; value: number }
  | { kind: 'damage'; value: number }
  | { kind: 'damageStep'; steps: number };

/**
 * Requirements for a power that needs manual selection
 */
export interface PowerSelectionRequirement {
  type:
    | 'learnSkill'
    | 'addProficiency'
    | 'getGeneralPower'
    | 'learnSpell'
    | 'learnAnySpellFromHighestCircle'
    | 'increaseAttribute'
    | 'grantSuperiorItem'
    | 'selectWeaponSpecialization'
    | 'selectFamiliar'
    | 'selectAnimalTotem'
    | 'buildGolpePessoal'
    | 'learnClassAbility'
    | 'markTrainedSkills'
    | 'getClassPower'
    | 'humanoVersatil'
    | 'lefouDeformidade'
    | 'osteonMemoriaPostuma'
    | 'yidishanNaturezaOrganica'
    | 'chooseFromOptions'
    | 'almaLivreSelectClass'
    | 'mashinChassi'
    | 'meioElfoAmbicaoHerdada';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  availableOptions: any[];
  pick: number;
  label: string; // Human-readable label like "Selecione 2 perícias"
  // For selectWeaponSpecialization: when true, listed options come only from
  // weapons already in the sheet. When true on `optional`, user may pick none.
  onlyFromSheet?: boolean;
  optional?: boolean;
  bonuses?: WeaponSpecializationBonus[];
  // Additional metadata for special cases
  metadata?: {
    allowedType?: 'Arcane' | 'Divine' | 'Both';
    schools?: string[];
    // For learnAnySpellFromHighestCircle: família da classe cujas escolas
    // escolhidas restringem o pool (ver `resolveActionSchools`).
    schoolsFromClass?: string;
    maxCircle?: number; // For learnAnySpellFromHighestCircle: teto de círculo
    includeCrossTradition?: boolean; // For learnAnySpellFromHighestCircle: ver a ação
    optionKey?: string; // For chooseFromOptions: the option key identifier
    // For chooseFromOptions com `appendChosenSpellSchoolTo`: família da classe
    // cujas escolas já possuídas saem da lista.
    spellSchoolFor?: string;
    // For chooseFromOptions com `onlyOptionsChosenIn`: só as opções já
    // escolhidas sob essa `optionKey`.
    onlyOptionsChosenIn?: string;
    linkedTo?: string; // For chooseFromOptions: linked to another option choice
    immediateClassPower?: boolean; // Diferentão grants the selected power now
    minLevel?: number; // For getClassPower: nível em que os requisitos são avaliados
    // For getClassPower: 'fixed' (padrão) avalia em `minLevel`; 'sheet' avalia
    // no nível atual do personagem.
    levelSource?: 'fixed' | 'sheet';
    // For getGeneralPower: piscina por categoria, resolvida pelo `dataRegistry`
    // com os suplementos ativos em vez de vir congelada em `availableOptions`.
    availableTypes?: GeneralPowerType[];
    fromClasses?: string[]; // getClassPower: poder vindo de outra classe
    abilityLevel?: number; // For learnClassAbility: nível das habilidades elegíveis
    // For getGeneralPower: a concessão vale apesar dos pré-requisitos dos
    // poderes ofertados (ex.: Linhagem Abençoada, "sem precisar ser devoto").
    ignorePrerequisites?: boolean;
    // For markTrainedSkills: o `pick` real é o modificador deste atributo, com
    // piso `minPick`. Só quem tem a ficha consegue resolver.
    pickByAttribute?: Atributo;
    minPick?: number;
    // For learnSkill: perícias adicionais por patamar acima de Iniciante (ex.:
    // Biblioteca Divina). O `pick` real depende do nível do personagem, com
    // piso `pick` — só quem sabe o nível-alvo consegue resolver.
    perTierAboveIniciante?: number;
    // For learnSkill vindo de um bônus `PickSkill`: a escolha dá bônus, não
    // treina a perícia — perícias já treinadas continuam elegíveis.
    skillBonusOnly?: boolean;
    // For learnSkill vindo de `trainSkillOrBonus` (ex.: Valete, do Vassalo):
    // treina a perícia ou, se já treinada, dá +2 — toda opção é elegível.
    trainOrBonus?: boolean;
    // For increaseAttribute: `false` quando a fonte não tem a restrição de
    // 1×/patamar do poder Aumento de Atributo (ex.: Aspirante a Herói).
    oncePerTier?: boolean;
    // For increaseAttribute: quanto o atributo sobe (padrão 1). Define quantas
    // perícias por Inteligência o aumento concede.
    increaseValue?: number;
    // For grantSuperiorItem: quantas melhorias o item tem.
    modificationCount?: number;
    // For increaseAttribute: os `pick` pontos podem cair no mesmo atributo
    // (ex.: Rei Mercenário).
    allowRepeats?: boolean;
    // For increaseAttribute: atributos permitidos (ex.: Visconde só em
    // Inteligência). Ausente = todos.
    allowedAttributes?: Atributo[];
    // Condição da ação (ex.: só no Caminho do Governante). Sem a ficha não dá
    // para avaliar; quem filtra as opções (`getFilteredAvailableOptions`)
    // devolve vazio quando ela não vale.
    condition?: BonusCondition;
  };
}

/**
 * All selection requirements for a power
 */
export interface PowerSelectionRequirements {
  powerName: string;
  requirements: PowerSelectionRequirement[];
}

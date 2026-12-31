import React, { useState, useEffect, useMemo } from 'react';
import _ from 'lodash';
import {
  Drawer,
  Box,
  Typography,
  TextField,
  Select,
  MenuItem,
  FormControl,
  FormGroup,
  FormControlLabel,
  FormHelperText,
  InputLabel,
  Button,
  Stack,
  IconButton,
  Divider,
  Autocomplete,
  Chip,
  Checkbox,
  Radio,
  RadioGroup,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Tooltip,
  Alert,
  OutlinedInput,
  ListItemText,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CharacterSheet, {
  ClassLevelEntry,
  Step,
  SubStep,
} from '@/interfaces/CharacterSheet';
import { AttributeVariant } from '@/interfaces/Race';
import { dataRegistry } from '@/data/registry';
import Divindade from '@/interfaces/Divindade';
import { DIVINDADES as DIVINDADES_CORE } from '@/data/systems/tormenta20/divindades';
import { CharacterAttributes } from '@/interfaces/Character';
import { Atributo } from '@/data/systems/tormenta20/atributos';
import {
  recalculateSheet,
  reverseSheetActionsForPower,
} from '@/functions/recalculateSheet';
import {
  modifyAttributesBasedOnRace,
  applyManualLevelUp,
  applyMaxPointsGainToCurrent,
} from '@/functions/general';
import { getTradicaoPerdidaPmCap } from '@/functions/powers/general';
import getNameSuggestions from '@/functions/nameSuggestions';
import {
  getAgeAttributeTotalsDelta,
  getBaseAgeStageForYears,
} from '@/functions/ages';
import { getAgeBracket } from '@/premium/functions/ages';
import {
  AgeComplicationsStep,
  AgeOptionalPowerPicker,
} from '@/premium/components/Ages';
import { isComplicationPowerSelectionComplete } from '@/premium/functions/complications';
import { SelectionOptions } from '@/interfaces/PowerSelections';
import AgeField, { AgeSelection } from '@/components/common/AgeField';
import type { AgeComplication, SheetAge } from '@/interfaces/Age';
import { useContentSupplements } from '@/hooks/useContentSupplements';
import { useOptionalRulesAvailable } from '@/hooks/useOptionalRules';
import { SupplementId } from '@/types/supplement.types';
import {
  MOREAU_HERITAGES,
  MoreauHeritageName,
  MOREAU_HERITAGE_NAMES,
  ESPERTEZA_VULPINA_ABILITY_NAME,
  ESPERTEZA_VULPINA_OPTION_KEY,
} from '@/data/systems/tormenta20/ameacas-de-arton/races/moreau-heritages';
import { getSpellsOfCircle } from '@/data/systems/tormenta20/magias/generalSpells';
import {
  GOLEM_DESPERTO_CHASSIS,
  GOLEM_DESPERTO_CHASSIS_NAMES,
  GOLEM_DESPERTO_ENERGY_SOURCES,
  GOLEM_DESPERTO_SIZE_NAMES,
  GOLEM_DESPERTO_SIZES,
  getCompatibleEnergySources,
} from '@/data/systems/tormenta20/ameacas-de-arton/races/golem-desperto-config';
import { applyGolemDespertoCustomization } from '@/data/systems/tormenta20/ameacas-de-arton/races/golem-desperto';
import {
  SURAGEL_ALTERNATIVE_ABILITIES,
  applySuragelAlternativeAbility,
  getSuragelAbilityChoiceAction,
  getSuragelDefaultAbilityName,
} from '@/data/systems/tormenta20/deuses-de-arton/races/suragelAbilities';
import { getDeityClassVariant } from '@/data/systems/tormenta20/deuses-de-arton/classes/deityClassVariants';
import {
  DUENDE_SIZES,
  DUENDE_SIZE_NAMES,
  DUENDE_NATURES,
  DUENDE_NATURE_NAMES,
  DUENDE_PRESENTES,
  DUENDE_PRESENTE_NAMES,
  DUENDE_TABU_SKILLS,
} from '@/data/systems/tormenta20/herois-de-arton/races/duende-config';
import { applyDuendeCustomization } from '@/data/systems/tormenta20/herois-de-arton/races/duende';
import { reverseRemovedRaceAbilities } from '@/functions/applyRaceCustomizationToSheet';
import Skill from '@/interfaces/Skills';
import Origin from '@/interfaces/Origin';
import {
  LevelUpSelections,
  OriginBenefit,
} from '@/interfaces/WizardSelections';
import {
  applyOriginBenefits,
  applyRegionalOriginBenefits,
  removeOriginBenefits,
} from '@/functions/originBenefits';
import {
  applyOriginItemChoices,
  originHasItemChoices,
  OriginItemChoices,
} from '@/functions/originItems';
import { GeneralPower } from '@/interfaces/Poderes';
import {
  isMulticlass,
  getMulticlassDisplayName,
  calculateMulticlassPV,
  getHpAttribute,
  calculateMulticlassPM,
  findClassDescription,
  reconcileClassLevels,
  setClassLevelCounts,
} from '@/functions/multiclass';
import {
  canRevertLastLevel,
  getLastLevelSummary,
  revertLastLevel,
} from '@/functions/revertLevel';
import NumberField from '@/components/common/NumberField';
import OriginEditDrawer from './OriginEditDrawer';
import DeityPowerEditDrawer from './DeityPowerEditDrawer';
import LevelUpWizardModal from '../../LevelUpWizard/LevelUpWizardModal';
import RevertLevelDialog from './RevertLevelDialog';

import { normalizeDeityName } from '../../../functions/deityName';
import {
  useDualDevotionAvailable,
  useSincretismos,
} from '../../../hooks/useDualDevotion';

// Reconstrói (best-effort) os Dons de um Duende legado a partir dos atributos já
// "assados" na raça, quando o campo dedicado `duendeBonusAttributes` não existe.
// Usado apenas como fallback cosmético — a segurança do save NÃO depende da
// precisão desta reconstrução (o mesmo valor é usado como seed, baseline do
// detector de mudança e baseline do gate, então uma ficha não editada compara
// igual e nunca dispara a reversão de atributos).
const reconstructDuendeDonsFromRaca = (sheet: CharacterSheet): Atributo[] => {
  const residual = new Map<Atributo, number>();
  (sheet.raca.attributes?.attrs ?? []).forEach((a) => {
    if (a.attr !== 'any') {
      residual.set(a.attr, (residual.get(a.attr) ?? 0) + a.mod);
    }
  });

  // Remover modificadores de tamanho para isolar os Dons (+ natureza Animal)
  const sizeMods = sheet.raceSizeCategory
    ? DUENDE_SIZES[sheet.raceSizeCategory]?.attributeModifiers
    : undefined;
  sizeMods?.forEach((m) => {
    if (m.attr !== 'any') {
      residual.set(m.attr, (residual.get(m.attr) ?? 0) - m.mod);
    }
  });

  const natureId = sheet.duendeNature ?? sheet.raca.nature;
  const isAnimal = natureId
    ? Boolean(DUENDE_NATURES[natureId]?.extraAttribute)
    : false;
  const maxDons = isAnimal ? 3 : 2;

  return Array.from(residual.entries())
    .filter(([, mod]) => mod >= 1)
    .sort((a, b) => b[1] - a[1])
    .map(([attr]) => attr)
    .slice(0, maxDons);
};

// Retorna os Dons do Duende para semear o editor: campo dedicado (fichas novas)
// ou reconstrução (fichas legadas). O MESMO valor deve ser usado como baseline no
// detector de mudança e no gate do botão Salvar.
const getSeedDuendeBonusAttributes = (sheet: CharacterSheet): Atributo[] => {
  if (sheet.duendeBonusAttributes && sheet.duendeBonusAttributes.length >= 2) {
    return sheet.duendeBonusAttributes;
  }
  return reconstructDuendeDonsFromRaca(sheet);
};

/** Escolha já feita dentro da herança de Suraggel (`sheet.optionChoices`). */
const getSeedSuragelAbilityChoice = (
  sheet: CharacterSheet
): string | undefined => {
  const choice = getSuragelAbilityChoiceAction(sheet.suragelAbility);
  if (!choice) return undefined;
  return sheet.optionChoices?.[choice.optionKey]?.[0];
};

/** Escolha já feita na Esperteza Vulpina do Moreau (`sheet.optionChoices`). */
const getSeedEspertezaSkills = (sheet: CharacterSheet): string[] | undefined =>
  sheet.optionChoices?.[ESPERTEZA_VULPINA_OPTION_KEY];

/**
 * Perícias oferecidas pela Esperteza Vulpina. Vem do catálogo, não da cópia
 * embutida na ficha: ficha antiga carrega a versão `special` da habilidade, e
 * o save reconstrói a raça pelo catálogo quando a escolha muda.
 */
const getEspertezaVulpinaOptions = (): string[] => {
  const ability = MOREAU_HERITAGES.Raposa.abilities.find(
    (a) => a.name === ESPERTEZA_VULPINA_ABILITY_NAME
  );
  const target = ability?.sheetBonuses?.find(
    (b) => b.target.type === 'PickSkill'
  )?.target;
  return target?.type === 'PickSkill' ? target.skills : [];
};

interface SheetInfoEditDrawerProps {
  open: boolean;
  onClose: () => void;
  sheet: CharacterSheet;
  onSave: (updates: Partial<CharacterSheet> | CharacterSheet) => void;
}

/** Estado de idade da ficha traduzido para o formato do campo de edição. */
/** Poder de "Já Vi Coisas" que a ficha já tem, resolvido pela mochila de poderes. */
function seedAgePower(sheet: CharacterSheet): GeneralPower | undefined {
  const name = sheet.age?.grantedPowerName;
  if (!name) return undefined;
  return sheet.generalPowers.find((p) => p.name === name);
}

function seedAge(sheet: CharacterSheet): AgeSelection {
  return {
    years: sheet.age?.years,
    stage: sheet.age?.stage,
    variedAges: !!sheet.age?.bracket,
    bracket: sheet.age?.bracket,
    deathByOldAge: sheet.optionalRules?.deathByOldAge,
  };
}

interface EditedData {
  nome: string;
  nivel: number;
  sexo: string;
  raceName: string;
  raceHeritage: string | undefined; // For races with heritages (like Moreau)
  moreauSapienciaSpell: string | undefined; // For Moreau Coruja Sapiência ability
  // Perícias do +2 da Esperteza Vulpina (Moreau Raposa)
  moreauEspertezaSkills: string[] | undefined;
  raceChassis: string | undefined; // For Golem Desperto
  raceEnergySource: string | undefined; // For Golem Desperto
  raceSizeCategory: string | undefined; // For Golem Desperto
  suragelAbility: string | undefined; // For Suraggel (Aggelus/Sulfure) alternative abilities
  // Escolha embutida da herança de Suraggel (habilidade élfica de Nivenciuén,
  // forma selvagem de Arbória/Chacina). Persistida em `sheet.optionChoices`.
  suragelAbilityChoice: string | undefined;
  duendeNature: string | undefined; // For Duende (animal/vegetal/mineral)
  duendePresentes: string[] | undefined; // For Duende (3 selected powers)
  duendeTabuSkill: string | undefined; // For Duende (skill with -5 penalty)
  duendeBonusAttributes: Atributo[] | undefined; // For Duende (Dons +1 attrs; 3rd entry only when Animal)
  className: string;
  /**
   * Variante de classe por divindade (Deuses de Arton): nome da habilidade
   * alternativa escolhida. `undefined` = habilidade padrão do livro básico.
   */
  deityClassAbility: string | undefined;
  originName: string;
  deityName: string;
  /** Devoção Dupla: nome da segunda divindade ('' = devoção simples). */
  secondaryDeityName: string;
  /** Sincretismo do catálogo; '' é válido (par próprio do mestre e jogador). */
  sincretismoName: string;
  attributes: CharacterAttributes;
  raceAttributeChoices: Atributo[]; // Manual choices for 'any' race attributes
  selectedAttributeVariant: AttributeVariant | undefined; // Selected attribute variant
  customPVPerLevel: number | undefined; // Custom PV per level
  customPMPerLevel: number | undefined; // Custom PM per level
  bonusPV: number; // Bonus PV
  bonusPM: number; // Bonus PM
  manualMaxPV: number | undefined; // Manual max PV override
  manualMaxPM: number | undefined; // Manual max PM override
  tradicaoPerdidaPmAttribute: Atributo | undefined; // Tradição Perdida: atributo do PM (undefined = atributo da classe)
  linhagemRubraAtributo: Atributo | undefined; // Linhagem Rubra: atributo perdido no lugar de Carisma (undefined = automático)
  imageUrl: string;
  /**
   * Idade. O envelhecimento do livro básico (T20, p. 108) vale para toda
   * ficha, então este campo vive aqui, junto de nome e gênero, e não atrás de
   * suplemento. As Idades Variadas de Heróis de Arton entram pelo interruptor
   * do próprio campo, quando a conta tem acesso.
   */
  age: AgeSelection;
  /** Complicações de idade escolhidas (só com Idades Variadas ligadas). */
  ageComplications: AgeComplication[];
  /** Adulto: tomou o poder geral opcional de "Já Vi Coisas"? */
  ageOptionalPowerTaken: boolean;
  /** Poder de "Já Vi Coisas" escolhido (só com o toggle ligado). */
  agePower: GeneralPower | undefined;
  /** Escolhas do poder de "Já Vi Coisas", quando ele pede alguma. */
  agePowerPicks: SelectionOptions | undefined;
  // Só em fichas multiclasse: distribuição de níveis por classe, editável campo
  // a campo. `nivel` acompanha o total.
  classLevels: ClassLevelEntry[] | undefined;
}

// Detecta se a configuração do Duende foi de fato editada em relação ao estado
// semeado. Compara contra os MESMOS baselines usados para semear `editedData`
// (com fallbacks para `raca.*`), de modo que uma ficha não editada — nova,
// legada ou gerada aleatoriamente — compare igual e não dispare re-customização
// nem valide o botão Salvar. Usado tanto no handleSave quanto no gate do botão.
const isDuendeConfigChanged = (
  editedData: EditedData,
  sheet: CharacterSheet
): boolean =>
  editedData.raceName === 'Duende' &&
  (editedData.raceSizeCategory !== sheet.raceSizeCategory ||
    editedData.duendeNature !== (sheet.duendeNature || sheet.raca.nature) ||
    editedData.duendeTabuSkill !==
      (sheet.duendeTabuSkill || sheet.raca.tabuSkill) ||
    !_.isEqual(
      editedData.duendePresentes ?? [],
      sheet.duendePresentes ?? sheet.raca.presentPowers ?? []
    ) ||
    !_.isEqual(
      editedData.duendeBonusAttributes ?? [],
      getSeedDuendeBonusAttributes(sheet)
    ));

// Override de PM da Tradição Perdida para os previews/breakdown do drawer: quando
// o bônus é a contribuição do atributo-chave da classe (spellKeyAttr) e há um
// atributo de PM escolhido, troca o valor pelo atributo escolhido (limitado por
// patamar). Espelha a lógica do motor (getTradicaoPerdidaPmValue), mas recebe
// nível/atributos explícitos para refletir edições ao vivo. Só se aplica ao alvo
// PM (chamado apenas nos cálculos de PM), preservando o uso de spellKeyAttr em PV.
const applyTradicaoPerdidaPmOverride = (
  modifier: { type: string; attribute?: string },
  level: number,
  attributes: CharacterAttributes,
  pmAttribute: Atributo | undefined,
  fallback: number
): number => {
  if (
    modifier.type === 'SpecialAttribute' &&
    modifier.attribute === 'spellKeyAttr' &&
    pmAttribute
  ) {
    return Math.min(
      attributes[pmAttribute]?.value ?? 0,
      getTradicaoPerdidaPmCap(level)
    );
  }
  return fallback;
};

const SheetInfoEditDrawer: React.FC<SheetInfoEditDrawerProps> = ({
  open,
  onClose,
  sheet,
  onSave,
}) => {
  const sheetIsMulticlass = isMulticlass(sheet);
  const variedAgesAvailable = useOptionalRulesAvailable();

  // A Tradição Perdida só faz sentido para conjuradores (a contribuição de PM do
  // atributo-chave vem da habilidade "Magias"). Mostra o seletor só quando a
  // ficha tem magias/atributo-chave definido.
  const canEditTradicaoPerdidaPm =
    !!sheet.classe.spellPath ||
    !!sheet.overrideKeyAttribute ||
    sheet.sheetBonuses.some(
      (b) =>
        b.target.type === 'PM' &&
        b.modifier.type === 'SpecialAttribute' &&
        b.modifier.attribute === 'spellKeyAttr'
    );
  const hasLinhagemRubra = sheet.classe.abilities?.some(
    (ability) => ability.name === 'Linhagem Rubra'
  );
  // useContentSupplements já memoiza o array (evita loop de reset por nova referência)
  const userSupplements = useContentSupplements();

  // Get races and classes based on user's enabled supplements (with supplement info for badges)
  const RACAS_WITH_INFO =
    dataRegistry.getRacesWithSupplementInfo(userSupplements);
  const CLASSES_WITH_INFO =
    dataRegistry.getClassesWithSupplementInfo(userSupplements);

  // Also keep simple arrays for backwards compatibility
  const RACAS = dataRegistry.getRacesBySupplements(userSupplements);
  const CLASSES = dataRegistry.getClassesBySupplements(userSupplements);
  const ORIGINS_WITH_INFO =
    dataRegistry.getOriginsBySupplements(userSupplements);
  const dualDevotionAvailable = useDualDevotionAvailable();
  const sincretismos = useSincretismos();

  /** Sincretismo do catálogo para um par NÃO-ORDENADO de divindades. */
  const findSincretismoByPair = useMemo(
    () => (a?: string, b?: string) => {
      if (!a || !b) return undefined;
      const [na, nb] = [normalizeDeityName(a), normalizeDeityName(b)];
      return sincretismos.find((item) => {
        const [d1, d2] = item.deities.map(normalizeDeityName);
        return (d1 === na && d2 === nb) || (d1 === nb && d2 === na);
      });
    },
    [sincretismos]
  );

  // Os 20 deuses maiores mais as divindades dos suplementos ativos. Precisa ser
  // a MESMA lista usada pelo <Select> e pelas buscas por nome abaixo: oferecer
  // no dropdown um deus que a busca não resolve dispara o aviso de "Divindade
  // não encontrada" e a edição é silenciosamente descartada.
  const DIVINDADES_DISPONIVEIS = React.useMemo(() => {
    const todas = dataRegistry.getDeitiesWithSupplementPowers(userSupplements);
    // Os 20 deuses maiores no topo, depois os de suplemento (deuses menores e
    // homebrew) — cada grupo em ordem alfabética. `getDeitiesWithSupplementPowers`
    // devolve os maiores primeiro, mas sem ordenação e com os demais anexados.
    const nomesCore = new Set(DIVINDADES_CORE.map((d) => d.name));
    const porNome = (a: Divindade, b: Divindade) =>
      a.name.localeCompare(b.name, 'pt-BR');
    return [
      ...todas.filter((d) => nomesCore.has(d.name)).sort(porNome),
      ...todas.filter((d) => !nomesCore.has(d.name)).sort(porNome),
    ];
  }, [userSupplements]);

  const [editedData, setEditedData] = useState<EditedData>({
    nome: sheet.nome,
    nivel: sheet.nivel,
    sexo: sheet.sexo || 'Masculino',
    raceName: sheet.raca.name,
    raceHeritage: sheet.raceHeritage,
    moreauSapienciaSpell: sheet.moreauSapienciaSpell,
    moreauEspertezaSkills: getSeedEspertezaSkills(sheet),
    raceChassis: sheet.raceChassis,
    raceEnergySource: sheet.raceEnergySource,
    raceSizeCategory: sheet.raceSizeCategory,
    suragelAbility: sheet.suragelAbility,
    suragelAbilityChoice: getSeedSuragelAbilityChoice(sheet),
    duendeNature: sheet.duendeNature || sheet.raca.nature,
    duendePresentes: sheet.duendePresentes || sheet.raca.presentPowers,
    duendeTabuSkill: sheet.duendeTabuSkill || sheet.raca.tabuSkill,
    duendeBonusAttributes:
      sheet.raca.name === 'Duende'
        ? getSeedDuendeBonusAttributes(sheet)
        : sheet.raceAttributeChoices,
    className: sheet.classe.name,
    deityClassAbility: sheet.deityClassChoices?.alternativeAbility,
    originName: sheet.origin?.name || '',
    deityName: sheet.devoto?.divindade.name || '',
    secondaryDeityName: sheet.devoto?.divindadeSecundaria || '',
    sincretismoName: sheet.devoto?.sincretismo || '',
    attributes: { ...sheet.atributos },
    raceAttributeChoices: sheet.raceAttributeChoices || [],
    selectedAttributeVariant: sheet.selectedAttributeVariant,
    customPVPerLevel: sheet.customPVPerLevel,
    customPMPerLevel: sheet.customPMPerLevel,
    bonusPV: sheet.bonusPV || 0,
    bonusPM: sheet.bonusPM || 0,
    manualMaxPV: sheet.manualMaxPV,
    manualMaxPM: sheet.manualMaxPM,
    tradicaoPerdidaPmAttribute: sheet.tradicaoPerdidaPmAttribute,
    linhagemRubraAtributo: sheet.linhagemRubraAtributo,
    imageUrl: sheet.imageUrl || '',
    age: seedAge(sheet),
    ageComplications: sheet.age?.complications ?? [],
    ageOptionalPowerTaken: !!seedAgePower(sheet),
    agePower: seedAgePower(sheet),
    agePowerPicks: undefined,
    classLevels: sheet.classLevels,
  });

  /**
   * Campos de Devoção Dupla a gravar em `devoto`. A secundária só vale se
   * resolver para um deus DIFERENTE do primário; o sincretismo pode ficar
   * vazio — par próprio do mestre e do jogador é um estado válido.
   */
  const buildDualDevotionFields = (
    primaryName: string
  ): { divindadeSecundaria?: string; sincretismo?: string } => {
    const secondary = editedData.secondaryDeityName;
    if (!secondary || secondary === primaryName) return {};
    return {
      divindadeSecundaria: secondary,
      sincretismo: editedData.sincretismoName || undefined,
    };
  };

  /**
   * Idade a gravar, montada a cada render a partir do que está editado.
   *
   * O ESTÁGIO é recalculado a partir dos anos e da raça EDITADA, e não do que
   * está gravado: trocar a raça muda a escala dos marcos, e um humano de 50
   * anos que vira elfo deixa de ser Maduro. Sem isso, a troca de raça manteria
   * um estágio que a nova longevidade não justifica.
   */
  /**
   * Complicações de idade que a faixa exige DESTA ficha.
   *
   * O Adulto é o único caso condicional: "Já Vi Coisas" é opcional, e a
   * complicação só é cobrada de quem ligou o toggle do poder aqui mesmo. Quem
   * não o ligou não deve nada — cobrar mesmo assim deixava o Salvar
   * permanentemente desabilitado numa ficha Adulto sem o poder, travando até a
   * edição do nome.
   */
  const ageBracketData = getAgeBracket(editedData.age.bracket);
  const ageOptionalPowerTaken =
    !!ageBracketData?.optionalGeneralPower && editedData.ageOptionalPowerTaken;
  const nextAgePower = ageOptionalPowerTaken ? editedData.agePower : undefined;
  // Toggle ligado exige o poder escolhido (e as escolhas que ele pedir).
  const agePowerIncomplete =
    ageOptionalPowerTaken &&
    (!editedData.agePower ||
      !isComplicationPowerSelectionComplete(
        editedData.agePower,
        editedData.agePowerPicks
      ));
  const requiredAgeComplications =
    ageBracketData?.optionalGeneralPower && !ageOptionalPowerTaken
      ? 0
      : ageBracketData?.requiredComplications ?? 0;

  const nextAge: SheetAge = {
    years: editedData.age.years,
    stage: getBaseAgeStageForYears(editedData.age.years, editedData.raceName),
    bracket: editedData.age.bracket,
    complications: editedData.age.bracket ? editedData.ageComplications : [],
    grantedPowerName: nextAgePower?.name,
    // Preservado: o nível já foi construído com base nele.
    extraLevels: sheet.age?.extraLevels ?? 0,
  };

  const ageAttributeDelta = getAgeAttributeTotalsDelta(sheet.age, nextAge);
  const ageChanged =
    ageAttributeDelta.length > 0 ||
    !_.isEqual(seedAge(sheet), editedData.age) ||
    !_.isEqual(sheet.age?.complications ?? [], editedData.ageComplications) ||
    sheet.age?.grantedPowerName !== nextAge.grantedPowerName;

  // State for image preview error
  const [imagePreviewError, setImagePreviewError] = useState(false);

  // State for name suggestions
  const [nameSuggestions, setNameSuggestions] = useState<string[]>(() =>
    getNameSuggestions(
      sheet.raca.name,
      sheet.sexo || 'Masculino',
      userSupplements
    )
  );

  // State for controlling which accordions are expanded
  const [expandedAccordions, setExpandedAccordions] = useState<string[]>([
    'info-basicas',
  ]);

  // 1st-circle Divination spells available for Moreau Coruja Sapiência
  const espertezaVulpinaOptions = useMemo(getEspertezaVulpinaOptions, []);

  const moreauSapienciaSpellOptions = useMemo(
    () => getSpellsOfCircle(1).filter((spell) => spell.school === 'Adiv'),
    []
  );

  // State for OriginEditDrawer
  const [originEditDrawerOpen, setOriginEditDrawerOpen] = useState(false);
  const [pendingOrigin, setPendingOrigin] = useState<Origin | null>(null);
  const [pendingUpdates, setPendingUpdates] = useState<Partial<CharacterSheet>>(
    {}
  );

  // State for DeityPowerEditDrawer
  const [deityEditDrawerOpen, setDeityEditDrawerOpen] = useState(false);
  const [pendingDeity, setPendingDeity] = useState<Divindade | null>(null);

  // State for LevelUpWizard
  const [levelUpWizardOpen, setLevelUpWizardOpen] = useState(false);
  const [revertLevelOpen, setRevertLevelOpen] = useState(false);

  // Estado local para inputs de atributos (permite campo vazio)
  const [attributeInputValues, setAttributeInputValues] = useState<
    Record<Atributo, string>
  >(() =>
    Object.values(Atributo).reduce(
      (acc, attr) => ({
        ...acc,
        [attr]: String(sheet.atributos[attr]?.value ?? 0),
      }),
      {} as Record<Atributo, string>
    )
  );

  useEffect(() => {
    setEditedData({
      nome: sheet.nome,
      nivel: sheet.nivel,
      sexo: sheet.sexo || 'Masculino',
      raceName: sheet.raca.name,
      raceHeritage: sheet.raceHeritage,
      moreauSapienciaSpell: sheet.moreauSapienciaSpell,
      moreauEspertezaSkills: getSeedEspertezaSkills(sheet),
      raceChassis: sheet.raceChassis,
      raceEnergySource: sheet.raceEnergySource,
      raceSizeCategory: sheet.raceSizeCategory,
      suragelAbility: sheet.suragelAbility,
      suragelAbilityChoice: getSeedSuragelAbilityChoice(sheet),
      duendeNature: sheet.duendeNature || sheet.raca.nature,
      duendePresentes: sheet.duendePresentes || sheet.raca.presentPowers,
      duendeTabuSkill: sheet.duendeTabuSkill || sheet.raca.tabuSkill,
      duendeBonusAttributes:
        sheet.raca.name === 'Duende'
          ? getSeedDuendeBonusAttributes(sheet)
          : sheet.raceAttributeChoices,
      className: sheet.classe.name,
      deityClassAbility: sheet.deityClassChoices?.alternativeAbility,
      originName: sheet.origin?.name || '',
      deityName: sheet.devoto?.divindade.name || '',
      secondaryDeityName: sheet.devoto?.divindadeSecundaria || '',
      sincretismoName: sheet.devoto?.sincretismo || '',
      attributes: { ...sheet.atributos },
      raceAttributeChoices: sheet.raceAttributeChoices || [],
      selectedAttributeVariant: sheet.selectedAttributeVariant,
      customPVPerLevel: sheet.customPVPerLevel,
      customPMPerLevel: sheet.customPMPerLevel,
      bonusPV: sheet.bonusPV || 0,
      bonusPM: sheet.bonusPM || 0,
      manualMaxPV: sheet.manualMaxPV,
      manualMaxPM: sheet.manualMaxPM,
      tradicaoPerdidaPmAttribute: sheet.tradicaoPerdidaPmAttribute,
      linhagemRubraAtributo: sheet.linhagemRubraAtributo,
      imageUrl: sheet.imageUrl || '',
      age: seedAge(sheet),
      ageComplications: sheet.age?.complications ?? [],
      ageOptionalPowerTaken: !!seedAgePower(sheet),
      agePower: seedAgePower(sheet),
      agePowerPicks: undefined,
      classLevels: sheet.classLevels,
    });
    setImagePreviewError(false);
    setNameSuggestions(
      getNameSuggestions(
        sheet.raca.name,
        sheet.sexo || 'Masculino',
        userSupplements
      )
    );
  }, [sheet, open, userSupplements]);

  // Sincroniza os valores dos inputs de atributos quando o sheet muda
  useEffect(() => {
    setAttributeInputValues(
      Object.values(Atributo).reduce(
        (acc, attr) => ({
          ...acc,
          [attr]: String(sheet.atributos[attr]?.value ?? 0),
        }),
        {} as Record<Atributo, string>
      )
    );
  }, [sheet, open]);

  // Update name suggestions when race or gender changes
  useEffect(() => {
    setNameSuggestions(
      getNameSuggestions(editedData.raceName, editedData.sexo, userSupplements)
    );
  }, [editedData.raceName, editedData.sexo, userSupplements]);

  // Force female gender for female-only races
  useEffect(() => {
    if (editedData.raceName === 'Voracis' && editedData.sexo !== 'Feminino') {
      setEditedData((prev) => ({ ...prev, sexo: 'Feminino' }));
    }
  }, [editedData.raceName, editedData.sexo]);

  // Get info about the currently selected race's attribute requirements
  const selectedRace = RACAS.find((r) => r.name === editedData.raceName);

  // Escolha embutida da herança de Suraggel selecionada (se houver)
  /**
   * Variante de classe por divindade (Deuses de Arton) aplicável à combinação
   * classe × divindade ATUALMENTE editada — hoje só "Paladino de Marah".
   *
   * Só a troca de habilidade é editável depois da criação: as perícias iniciais
   * já foram gravadas em `sheet.pericias` e mexer nelas aqui seria uma segunda
   * regra de negócio, não uma edição.
   */
  const deityClassVariant = useMemo(
    () =>
      getDeityClassVariant(
        [editedData.deityName, editedData.secondaryDeityName].filter(Boolean),
        CLASSES.find((c) => c.name === editedData.className),
        userSupplements
      ),
    [
      editedData.deityName,
      editedData.secondaryDeityName,
      editedData.className,
      CLASSES,
      userSupplements,
    ]
  );

  const suragelAbilityChoiceAction = getSuragelAbilityChoiceAction(
    editedData.suragelAbility
  );

  // Get race attributes (considering sex-dependent races like Nagah, heritage-based races like Moreau, and Golem Desperto)
  const raceAttributes = (() => {
    // Raças Abertas (Heróis de Arton) vem ANTES de todos os casos especiais: a
    // variante sintética já foi derivada da raça final (herança, chassi, sexo)
    // no momento da criação, então reprocessar a raça aqui desfaria a abertura.
    if (editedData.selectedAttributeVariant?.openRace) {
      return editedData.selectedAttributeVariant.attrs;
    }

    // For Moreau, use heritage attributes if heritage is selected
    if (editedData.raceName === 'Moreau' && editedData.raceHeritage) {
      const heritage =
        MOREAU_HERITAGES[editedData.raceHeritage as MoreauHeritageName];
      if (heritage) {
        return heritage.attributes;
      }
    }

    // For Golem Desperto, accumulate base + chassis + size attributes
    if (
      editedData.raceName === 'Golem Desperto' &&
      editedData.raceChassis &&
      editedData.raceEnergySource &&
      editedData.raceSizeCategory
    ) {
      const baseRace = selectedRace;
      if (baseRace) {
        const customizedRace = applyGolemDespertoCustomization(
          baseRace,
          editedData.raceChassis,
          editedData.raceEnergySource,
          editedData.raceSizeCategory
        );
        return customizedRace.attributes.attrs;
      }
    }

    // For sex-dependent races (like Nagah)
    if (selectedRace?.getAttributes && editedData.sexo) {
      return selectedRace.getAttributes(
        editedData.sexo as 'Masculino' | 'Feminino'
      );
    }

    // Use selected attribute variant if available (e.g., Kallyanach +1x2 vs +2x1)
    if (editedData.selectedAttributeVariant) {
      return editedData.selectedAttributeVariant.attrs;
    }

    // Default: use race attributes
    return selectedRace?.attributes.attrs || [];
  })();

  const anyAttributeCount = raceAttributes.filter(
    (attr) => attr.attr === 'any'
  ).length;
  const fixedAttributes = raceAttributes.filter((attr) => attr.attr !== 'any');

  // Get excluded attributes for 'any' slots (e.g., Lefou can't pick Carisma)
  const excludeFromAny: Atributo[] = (() => {
    if (
      editedData.raceName === 'Golem Desperto' &&
      editedData.raceChassis &&
      editedData.raceEnergySource &&
      editedData.raceSizeCategory
    ) {
      const baseRace = selectedRace;
      if (baseRace) {
        const customizedRace = applyGolemDespertoCustomization(
          baseRace,
          editedData.raceChassis,
          editedData.raceEnergySource,
          editedData.raceSizeCategory
        );
        return customizedRace.attributes.excludeFromAny || [];
      }
    }
    if (editedData.selectedAttributeVariant?.excludeFromAny) {
      return editedData.selectedAttributeVariant.excludeFromAny;
    }
    return selectedRace?.attributes.excludeFromAny || [];
  })();

  // Atributos que os slots `any` podem receber. Os fixos da raça só saem da
  // lista quando ela diz "+1 em OUTRO atributo" (`excludeFixedFromAny`, ex.:
  // Meio-Orc); "+1 em um/dois atributos" permite repetir o atributo fixo.
  // Mesma regra de `getAnySlotExcludedAttributes`.
  const fixedAttributeNames = selectedRace?.attributes.excludeFixedFromAny
    ? fixedAttributes.map((attr) => attr.attr)
    : [];
  const availableAttributes = Object.values(Atributo).filter(
    (attr) =>
      !fixedAttributeNames.includes(attr) && !excludeFromAny.includes(attr)
  );

  // Reset race attribute choices when race, sex, or heritage changes
  useEffect(() => {
    setEditedData((prev) => ({
      ...prev,
      raceAttributeChoices: [],
    }));
  }, [
    editedData.raceName,
    editedData.sexo,
    editedData.raceHeritage,
    editedData.raceChassis,
    editedData.raceEnergySource,
    editedData.raceSizeCategory,
  ]);

  // Handler for race attribute selection
  const handleRaceAttributeSelection = (attribute: Atributo) => {
    setEditedData((prev) => {
      const currentChoices = prev.raceAttributeChoices;
      const isSelected = currentChoices.includes(attribute);

      let newChoices: Atributo[];
      if (isSelected) {
        // Deselect
        newChoices = currentChoices.filter((attr) => attr !== attribute);
      } else if (currentChoices.length < anyAttributeCount) {
        // Select (only if under limit)
        newChoices = [...currentChoices, attribute];
      } else {
        // Already at limit, don't add
        return prev;
      }

      return {
        ...prev,
        raceAttributeChoices: newChoices,
      };
    });
  };

  const recalculateSkills = (level: number) => {
    if (!sheet.completeSkills) return sheet.completeSkills;

    return sheet.completeSkills.map((skill) => ({
      ...skill,
      halfLevel: Math.floor(level / 2),
    }));
  };

  // Calculate bonus value from sheet bonuses (mirroring recalculateSheet logic)
  const calculateBonusValue = (
    bonus: {
      type: string;
      value?: number;
      attribute?: string;
      formula?: string;
    },
    nivel: number,
    atributos: CharacterAttributes,
    spellKeyAttribute?: Atributo
  ): number => {
    if (bonus.type === 'Level') {
      return nivel;
    }
    if (bonus.type === 'HalfLevel') {
      return Math.floor(nivel / 2);
    }
    if (bonus.type === 'Attribute') {
      const attr = bonus.attribute as Atributo;
      return atributos[attr]?.value || 0;
    }
    if (bonus.type === 'SpecialAttribute') {
      if (bonus.attribute === 'spellKeyAttr') {
        const keyAttr = spellKeyAttribute || sheet.overrideKeyAttribute;
        if (keyAttr) {
          return atributos[keyAttr].value;
        }
      }
    }
    if (bonus.type === 'LevelCalc' && bonus.formula) {
      const formula = bonus.formula.replace(/{level}/g, nivel.toString());
      try {
        // eslint-disable-next-line no-eval
        return eval(formula);
      } catch {
        return 0;
      }
    }
    if (bonus.type === 'Fixed') {
      return bonus.value || 0;
    }
    return 0;
  };

  const recalculatePV = (
    level: number,
    className: string,
    attributes = sheet.atributos,
    customPVPerLevel?: number,
    bonusPV = 0
  ) => {
    const classData = CLASSES.find((c) => c.name === className);
    if (!classData) return sheet.pv;

    const conMod = attributes[getHpAttribute(sheet)].value;
    const pvBase = classData.pv + conMod;
    const pvPerLevel = Math.max(
      (customPVPerLevel ?? classData.addpv ?? 0) + conMod,
      1
    );
    let total = pvBase + pvPerLevel * (level - 1) + bonusPV;

    // Add bonuses from powers/abilities
    const pvBonuses = sheet.sheetBonuses.filter(
      (bonus) => bonus.target.type === 'PV'
    );
    pvBonuses.forEach((bonus) => {
      const bonusValue = calculateBonusValue(
        bonus.modifier,
        level,
        attributes,
        sheet.classe.spellPath?.keyAttribute
      );
      total += bonusValue;
    });

    return total;
  };

  const recalculatePM = (
    level: number,
    className: string,
    attributes = sheet.atributos,
    customPMPerLevel?: number,
    bonusPM = 0
  ) => {
    const classData = CLASSES.find((c) => c.name === className);
    if (!classData) return sheet.pm;

    // Use sheet.classe.spellPath for the key attribute (set during character creation)
    // classData.spellPath is undefined for classes like Arcanista that configure it in setup()
    const { spellPath } = sheet.classe;

    // PM base = classe.pm + (classe.addpm * (level - 1))
    // Note: Key attribute bonus (INT/CAR/SAB) is NOT added here - it comes from
    // class abilities (e.g., "Magias") via sheetBonuses to avoid double-counting
    const pmBase = classData.pm;
    const pmPerLevel = customPMPerLevel ?? classData.addpm ?? 0;
    let total = pmBase + pmPerLevel * (level - 1) + bonusPM;

    // Add bonuses from powers/abilities (this is where key attribute bonus comes from)
    const pmBonuses = sheet.sheetBonuses.filter(
      (bonus) => bonus.target.type === 'PM'
    );
    pmBonuses.forEach((bonus) => {
      const bonusValue = calculateBonusValue(
        bonus.modifier,
        level,
        attributes,
        spellPath?.keyAttribute
      );
      total += applyTradicaoPerdidaPmOverride(
        bonus.modifier,
        level,
        attributes,
        editedData.tradicaoPerdidaPmAttribute,
        bonusValue
      );
    });

    // Add manual PM edit (e.g., from manual adjustments)
    if (sheet.manualPMEdit) {
      total += sheet.manualPMEdit;
    }

    return total;
  };

  const handleAttributeInputChange = (atributo: Atributo, value: string) => {
    // Só aceita números e o símbolo '-'
    if (value !== '' && !/^-?\d*$/.test(value)) {
      return;
    }

    // Sempre atualiza o estado local (permite vazio ou apenas '-')
    setAttributeInputValues((prev) => ({ ...prev, [atributo]: value }));

    // Só propaga para editedData se for número válido
    const numValue = parseInt(value, 10);
    if (!Number.isNaN(numValue) && numValue >= -4 && numValue <= 50) {
      setEditedData((prev) => ({
        ...prev,
        attributes: {
          ...prev.attributes,
          [atributo]: {
            ...prev.attributes[atributo],
            value: numValue,
          },
        },
      }));
    }
  };

  const handleAccordionChange = (panel: string) => {
    setExpandedAccordions((prev) =>
      prev.includes(panel) ? prev.filter((p) => p !== panel) : [...prev, panel]
    );
  };

  const handleLevelUpConfirm = (levelUpSelections: LevelUpSelections[]) => {
    setLevelUpWizardOpen(false);
    let updatedSheet = sheet;
    levelUpSelections.forEach((sel) => {
      updatedSheet = applyManualLevelUp(updatedSheet, sel);
    });
    updatedSheet = recalculateSheet(updatedSheet);
    // Os PV/PM ganhos no nível novo entram cheios também no atual.
    updatedSheet = applyMaxPointsGainToCurrent(sheet, updatedSheet);
    onSave(updatedSheet);
    onClose();
  };

  // Como o Subir Nível, age sobre a ficha salva: edições pendentes do drawer
  // são descartadas.
  const revertLevelSummary = useMemo(
    () => (revertLevelOpen ? getLastLevelSummary(sheet) : null),
    [revertLevelOpen, sheet]
  );

  const handleRevertLevelConfirm = () => {
    setRevertLevelOpen(false);
    onSave(revertLastLevel(sheet));
    onClose();
  };

  // Contagem de níveis por classe da ficha multiclasse, na ordem em que as
  // classes aparecem (a primeira é a primária, a única que soma o PV base).
  // Parte das classes da ficha salva: uma classe zerada no drawer continua
  // com o campo visível (em 0) para poder voltar atrás.
  const primaryClassName = sheet.classLevels?.[0]?.className;
  const classLevelCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    (sheet.classLevels ?? []).forEach((cl) => counts.set(cl.className, 0));
    (editedData.classLevels ?? []).forEach((cl) => {
      counts.set(cl.className, (counts.get(cl.className) ?? 0) + 1);
    });
    return counts;
  }, [sheet.classLevels, editedData.classLevels]);

  const zeroedClasses = Array.from(classLevelCounts.entries())
    .filter(([, count]) => count === 0)
    .map(([className]) => className);

  const handleClassLevelChange = (className: string, value: number | null) => {
    const current = editedData.classLevels;
    if (!current) return;

    const next = new Map(classLevelCounts);
    // A primária não pode zerar (é ela que soma o PV base). Zerar uma
    // secundária a tira da ficha SEM reverter o que ela concedeu — é o
    // caminho de fichas sem registro dos níveis; o normal é o Desfazer Nível.
    const min = className === primaryClassName ? 1 : 0;
    next.set(className, Math.max(value ?? min, min));

    const total = Array.from(next.values()).reduce((sum, n) => sum + n, 0);
    if (total > 20) return;

    const rebuilt = setClassLevelCounts(current, next);
    setEditedData((prev) => ({
      ...prev,
      classLevels: rebuilt,
      nivel: rebuilt.length,
    }));
  };

  const handleSave = () => {
    // Escolha embutida da herança de Suraggel. Gravar em `optionChoices` ANTES do
    // recálculo é o que faz a escolha valer: o replay de `chooseFromOptions`
    // prioriza `optionChoices` sobre o histórico, então trocar depois funciona —
    // e sem isso a escolha seria sorteada sem volta.
    const suragelChoice = getSuragelAbilityChoiceAction(
      editedData.suragelAbility
    );
    const suragelOptionChoices =
      suragelChoice && editedData.suragelAbilityChoice
        ? {
            ...(sheet.optionChoices || {}),
            [suragelChoice.optionKey]: [editedData.suragelAbilityChoice],
          }
        : undefined;

    // Esperteza Vulpina: a escolha vai para `optionChoices`, de onde o
    // recálculo resolve o alvo `PickSkill` do bônus.
    const espertezaOptionChoices =
      editedData.raceName === 'Moreau' &&
      editedData.raceHeritage === 'Raposa' &&
      editedData.moreauEspertezaSkills?.length
        ? { [ESPERTEZA_VULPINA_OPTION_KEY]: editedData.moreauEspertezaSkills }
        : undefined;

    const mergedOptionChoices =
      suragelOptionChoices || espertezaOptionChoices
        ? {
            ...(sheet.optionChoices || {}),
            ...(suragelOptionChoices || {}),
            ...(espertezaOptionChoices || {}),
          }
        : undefined;

    const updates: Partial<CharacterSheet> = {
      ...(mergedOptionChoices ? { optionChoices: mergedOptionChoices } : {}),
      nome: editedData.nome,
      nivel: editedData.nivel,
      sexo: editedData.sexo,
      atributos: editedData.attributes,
      raceAttributeChoices:
        editedData.raceName === 'Duende' && editedData.duendeBonusAttributes
          ? editedData.duendeBonusAttributes
          : editedData.raceAttributeChoices,
      selectedAttributeVariant: editedData.selectedAttributeVariant,
      raceHeritage: editedData.raceHeritage,
      moreauSapienciaSpell: editedData.moreauSapienciaSpell,
      raceChassis: editedData.raceChassis,
      raceEnergySource: editedData.raceEnergySource,
      raceSizeCategory: editedData.raceSizeCategory,
      suragelAbility: editedData.suragelAbility,
      // A variante deixa de valer se a classe ou a divindade mudarem: sem o
      // gate a escolha ficaria órfã na ficha e o recálculo a ignoraria em
      // silêncio, dando a impressão de que a edição não salvou.
      deityClassChoices: deityClassVariant
        ? {
            ...sheet.deityClassChoices,
            alternativeAbility: editedData.deityClassAbility,
          }
        : undefined,
      duendeNature: editedData.duendeNature,
      duendePresentes: editedData.duendePresentes,
      duendeTabuSkill: editedData.duendeTabuSkill,
      customPVPerLevel: editedData.customPVPerLevel,
      customPMPerLevel: editedData.customPMPerLevel,
      bonusPV: editedData.bonusPV,
      bonusPM: editedData.bonusPM,
      manualMaxPV: editedData.manualMaxPV,
      manualMaxPM: editedData.manualMaxPM,
      tradicaoPerdidaPmAttribute: editedData.tradicaoPerdidaPmAttribute,
      linhagemRubraAtributo: editedData.linhagemRubraAtributo,
      imageUrl: editedData.imageUrl || undefined,
    };

    // Track manual edits in steps
    const newSteps: Step[] = [];

    // Check for basic info changes
    const infoChanges: SubStep[] = [];
    if (editedData.nome !== sheet.nome) {
      infoChanges.push({ name: 'Nome', value: editedData.nome });
    }
    if (editedData.nivel !== sheet.nivel) {
      infoChanges.push({ name: 'Nível', value: editedData.nivel.toString() });
    }
    if (editedData.sexo !== sheet.sexo) {
      infoChanges.push({ name: 'Gênero', value: editedData.sexo });
    }

    if (infoChanges.length > 0) {
      newSteps.push({
        label: 'Edição Manual - Informações Básicas',
        type: 'Edição Manual',
        value: infoChanges,
      });
    }

    // Check for attribute changes
    const attrChanges: SubStep[] = [];

    Object.entries(editedData.attributes).forEach(([attrName, attrData]) => {
      const originalAttr =
        sheet.atributos[attrName as keyof CharacterAttributes];
      if (attrData.value !== originalAttr.value) {
        attrChanges.push({
          name: attrName,
          value: attrData.value,
        });
      }
    });

    if (attrChanges.length > 0) {
      newSteps.push({
        label: 'Edição Manual - Modificadores de Atributos',
        type: 'Atributos',
        value: attrChanges,
      });
    }

    // Check for race change
    if (editedData.raceName !== sheet.raca.name) {
      newSteps.push({
        label: 'Edição Manual - Raça',
        type: 'Edição Manual',
        value: [{ name: 'Raça', value: editedData.raceName }],
      });

      // Add race attribute choices if applicable
      if (
        editedData.raceAttributeChoices &&
        editedData.raceAttributeChoices.length > 0
      ) {
        newSteps.push({
          label: 'Edição Manual - Atributos da Raça',
          type: 'Atributos',
          value: editedData.raceAttributeChoices.map((attr) => ({
            name: attr,
            value: raceAttributes.find((a) => a.attr === 'any')?.mod || 1,
          })),
        });
      }
    }

    // Check for heritage change (for races like Moreau)
    if (
      editedData.raceHeritage !== sheet.raceHeritage &&
      editedData.raceName === 'Moreau'
    ) {
      const heritageName = editedData.raceHeritage
        ? MOREAU_HERITAGES[editedData.raceHeritage as MoreauHeritageName]?.name
        : 'Removida';

      newSteps.push({
        label: 'Edição Manual - Herança',
        type: 'Edição Manual',
        value: [{ name: 'Herança', value: heritageName }],
      });
    }

    // Check for Moreau Sapiência spell change
    const moreauSapienciaSpellChanged =
      editedData.raceName === 'Moreau' &&
      editedData.moreauSapienciaSpell !== sheet.moreauSapienciaSpell;
    if (moreauSapienciaSpellChanged) {
      // Drop the old spell so the recalc can re-add the new one (or none, if heritage left Coruja)
      if (sheet.moreauSapienciaSpell) {
        updates.spells = sheet.spells.filter(
          (s) => s.nome !== sheet.moreauSapienciaSpell
        );
      }
      newSteps.push({
        label: 'Edição Manual - Sapiência',
        type: 'Edição Manual',
        value: [
          {
            name: 'Magia',
            value: editedData.moreauSapienciaSpell || 'Removida',
          },
        ],
      });
    }

    // Esperteza Vulpina (Moreau Raposa): perícias que recebem o +2.
    const seededEspertezaSkills = getSeedEspertezaSkills(sheet);
    const moreauEspertezaChanged =
      editedData.raceName === 'Moreau' &&
      editedData.raceHeritage === 'Raposa' &&
      (editedData.moreauEspertezaSkills ?? []).join('|') !==
        (seededEspertezaSkills ?? []).join('|');
    if (moreauEspertezaChanged) {
      newSteps.push({
        label: 'Edição Manual - Esperteza Vulpina',
        type: 'Edição Manual',
        value: [
          {
            name: 'Perícias (+2)',
            value: editedData.moreauEspertezaSkills?.join(', ') || 'Nenhuma',
          },
        ],
      });
    }

    // Check for Golem Desperto customization changes
    if (
      editedData.raceName === 'Golem Desperto' &&
      (editedData.raceChassis !== sheet.raceChassis ||
        editedData.raceEnergySource !== sheet.raceEnergySource ||
        editedData.raceSizeCategory !== sheet.raceSizeCategory)
    ) {
      const customizationChanges: SubStep[] = [];

      if (editedData.raceChassis !== sheet.raceChassis) {
        const chassisName = editedData.raceChassis
          ? GOLEM_DESPERTO_CHASSIS[editedData.raceChassis]?.name
          : 'Removido';
        customizationChanges.push({
          name: 'Chassi',
          value: chassisName,
        });
      }

      if (editedData.raceEnergySource !== sheet.raceEnergySource) {
        const energyName = editedData.raceEnergySource
          ? GOLEM_DESPERTO_ENERGY_SOURCES[editedData.raceEnergySource]
              ?.displayName
          : 'Removida';
        customizationChanges.push({
          name: 'Fonte de Energia',
          value: energyName,
        });
      }

      if (editedData.raceSizeCategory !== sheet.raceSizeCategory) {
        const sizeName = editedData.raceSizeCategory
          ? GOLEM_DESPERTO_SIZES[editedData.raceSizeCategory]?.displayName
          : 'Removido';
        customizationChanges.push({
          name: 'Tamanho',
          value: sizeName,
        });
      }

      if (customizationChanges.length > 0) {
        newSteps.push({
          label: 'Edição Manual - Customização do Golem Desperto',
          type: 'Edição Manual',
          value: customizationChanges,
        });
      }
    }

    // Check for Suraggel ability change
    if (
      editedData.raceName.startsWith('Suraggel') &&
      (editedData.suragelAbility !== sheet.suragelAbility ||
        editedData.suragelAbilityChoice !== getSeedSuragelAbilityChoice(sheet))
    ) {
      const abilityName =
        editedData.suragelAbility ||
        getSuragelDefaultAbilityName(editedData.raceName);

      const suragelChanges: SubStep[] = [
        { name: 'Habilidade', value: abilityName },
      ];
      if (editedData.suragelAbilityChoice) {
        suragelChanges.push({
          name: 'Escolha',
          value: editedData.suragelAbilityChoice,
        });
      }

      newSteps.push({
        label: 'Edição Manual - Habilidade Racial Suraggel',
        type: 'Edição Manual',
        value: suragelChanges,
      });
    }

    // Check for sex change that affects attributes (for sex-dependent races like Nagah)
    if (
      editedData.sexo !== sheet.sexo &&
      selectedRace?.getAttributes &&
      editedData.raceName === sheet.raca.name
    ) {
      newSteps.push({
        label: 'Edição Manual - Gênero (Recalculando Atributos da Raça)',
        type: 'Edição Manual',
        value: [{ name: 'Gênero', value: editedData.sexo }],
      });
    }

    // Check for class change
    if (editedData.className !== sheet.classe.name) {
      newSteps.push({
        label: 'Edição Manual - Classe',
        type: 'Edição Manual',
        value: [{ name: 'Classe', value: editedData.className }],
      });
    }

    // Check for origin change
    if (editedData.originName !== (sheet.origin?.name || '')) {
      newSteps.push({
        label: 'Edição Manual - Origem',
        type: 'Edição Manual',
        value: [{ name: 'Origem', value: editedData.originName || 'Removida' }],
      });
    }

    // Check for deity change
    if (editedData.deityName !== (sheet.devoto?.divindade.name || '')) {
      newSteps.push({
        label: 'Edição Manual - Divindade',
        type: 'Edição Manual',
        value: [
          { name: 'Divindade', value: editedData.deityName || 'Removida' },
        ],
      });
    }

    // Add new steps to the sheet
    if (newSteps.length > 0) {
      updates.steps = [...sheet.steps, ...newSteps];
    }

    // Check if attributes have changed
    const attributesChanged =
      JSON.stringify(editedData.attributes) !== JSON.stringify(sheet.atributos);

    // Check if custom PV/PM values changed.
    // `bonusPV`/`bonusPM` são semeados no editedData como `sheet.bonusX || 0`,
    // então comparar direto com o sheet acusa mudança em toda ficha que tem o
    // campo `undefined` — abrir e salvar sem editar nada já disparava recálculo.
    const customPVPMChanged =
      editedData.customPVPerLevel !== sheet.customPVPerLevel ||
      editedData.customPMPerLevel !== sheet.customPMPerLevel ||
      editedData.bonusPV !== (sheet.bonusPV || 0) ||
      editedData.bonusPM !== (sheet.bonusPM || 0);

    // Track custom PV/PM changes in steps
    if (customPVPMChanged) {
      const pvpmChanges: SubStep[] = [];

      if (editedData.customPVPerLevel !== sheet.customPVPerLevel) {
        const defaultValue = sheet.classe.addpv;
        const newValue = editedData.customPVPerLevel ?? defaultValue;
        pvpmChanges.push({
          name: 'PV por Nível',
          value: `${newValue} (padrão: ${defaultValue})`,
        });
      }

      if (editedData.customPMPerLevel !== sheet.customPMPerLevel) {
        const defaultValue = sheet.classe.addpm;
        const newValue = editedData.customPMPerLevel ?? defaultValue;
        pvpmChanges.push({
          name: 'PM por Nível',
          value: `${newValue} (padrão: ${defaultValue})`,
        });
      }

      if (editedData.bonusPV !== (sheet.bonusPV || 0)) {
        pvpmChanges.push({
          name: 'Bônus de PV',
          value: editedData.bonusPV,
        });
      }

      if (editedData.bonusPM !== (sheet.bonusPM || 0)) {
        pvpmChanges.push({
          name: 'Bônus de PM',
          value: editedData.bonusPM,
        });
      }

      if (pvpmChanges.length > 0) {
        newSteps.push({
          label: 'Edição Manual - PV/PM Customizado',
          type: 'Edição Manual',
          value: pvpmChanges,
        });
      }
    }

    // Check if manual max PV/PM overrides changed
    const manualMaxChanged =
      editedData.manualMaxPV !== sheet.manualMaxPV ||
      editedData.manualMaxPM !== sheet.manualMaxPM;

    // Track manual max PV/PM changes in steps
    if (manualMaxChanged) {
      const manualMaxChanges: SubStep[] = [];

      if (editedData.manualMaxPV !== sheet.manualMaxPV) {
        manualMaxChanges.push({
          name: 'PV Máximo Manual',
          value:
            editedData.manualMaxPV !== undefined
              ? editedData.manualMaxPV.toString()
              : 'Removido (usando cálculo automático)',
        });
      }

      if (editedData.manualMaxPM !== sheet.manualMaxPM) {
        manualMaxChanges.push({
          name: 'PM Máximo Manual',
          value:
            editedData.manualMaxPM !== undefined
              ? editedData.manualMaxPM.toString()
              : 'Removido (usando cálculo automático)',
        });
      }

      if (manualMaxChanges.length > 0) {
        newSteps.push({
          label: 'Edição Manual - PV/PM Manual',
          type: 'Edição Manual',
          value: manualMaxChanges,
        });
      }
    }

    // Recalculate level-dependent values if level changed.
    // PV/PM ficam por conta do `recalculateSheet` no fim do save: `recalculatePV`
    // e `recalculatePM` só sabem a fórmula mono-classe (classe primária × nível
    // total) e devolveriam o número errado numa ficha multiclasse.
    if (editedData.nivel !== sheet.nivel) {
      updates.completeSkills = recalculateSkills(editedData.nivel);
    }

    // Find and update race if changed OR sex changed (for sex-dependent races like Nagah) OR heritage changed (for Moreau) OR Golem Desperto customization changed OR Suraggel ability changed
    const raceOrSexOrHeritageOrGolemOrSuragelChanged =
      editedData.raceName !== sheet.raca.name ||
      (editedData.sexo !== sheet.sexo && selectedRace?.getAttributes) ||
      (editedData.raceName === 'Moreau' &&
        editedData.raceHeritage !== sheet.raceHeritage) ||
      (editedData.raceName === 'Golem Desperto' &&
        (editedData.raceChassis !== sheet.raceChassis ||
          editedData.raceEnergySource !== sheet.raceEnergySource ||
          editedData.raceSizeCategory !== sheet.raceSizeCategory)) ||
      (editedData.raceName.startsWith('Suraggel') &&
        (editedData.suragelAbility !== sheet.suragelAbility ||
          editedData.suragelAbilityChoice !==
            getSeedSuragelAbilityChoice(sheet))) ||
      // Mudar a escolha da Esperteza Vulpina reconstrói a raça pelo catálogo:
      // é isso que troca a ação `special` antiga pelo bônus `PickSkill` numa
      // ficha salva antes do conserto, fazendo a escolha valer lá também.
      moreauEspertezaChanged ||
      isDuendeConfigChanged(editedData, sheet);

    if (raceOrSexOrHeritageOrGolemOrSuragelChanged) {
      let newRace = RACAS.find((r) => r.name === editedData.raceName);
      if (newRace) {
        // For Moreau, update race with heritage attributes and abilities
        if (editedData.raceName === 'Moreau' && editedData.raceHeritage) {
          const heritage =
            MOREAU_HERITAGES[editedData.raceHeritage as MoreauHeritageName];
          if (heritage) {
            newRace = {
              ...newRace,
              heritage: editedData.raceHeritage,
              attributes: {
                attrs: heritage.attributes,
              },
              abilities: heritage.abilities,
            };
          }
        }

        // For Golem Desperto, apply customization
        if (
          editedData.raceName === 'Golem Desperto' &&
          editedData.raceChassis &&
          editedData.raceEnergySource &&
          editedData.raceSizeCategory
        ) {
          newRace = applyGolemDespertoCustomization(
            newRace,
            editedData.raceChassis,
            editedData.raceEnergySource,
            editedData.raceSizeCategory
          );

          // Update displacement and size based on customization
          if (newRace.getDisplacement) {
            updates.displacement = newRace.getDisplacement(newRace);
          }
          if (newRace.size) {
            updates.size = newRace.size;
          }
        }

        // For Suraggel races, apply alternative ability if selected
        newRace = applySuragelAlternativeAbility(
          newRace,
          editedData.suragelAbility
        );

        // For Duende, apply customization
        if (
          editedData.raceName === 'Duende' &&
          editedData.duendeNature &&
          editedData.raceSizeCategory
        ) {
          newRace = applyDuendeCustomization(
            newRace,
            editedData.duendeNature,
            editedData.raceSizeCategory,
            editedData.duendeBonusAttributes || [],
            editedData.duendePresentes || [],
            (editedData.duendeTabuSkill as Skill) || Skill.DIPLOMACIA
          );

          // Update displacement and size based on customization
          if (newRace.getDisplacement) {
            updates.displacement = newRace.getDisplacement(newRace);
          }
          if (newRace.size) {
            updates.size = newRace.size;
          }
        }

        updates.raca = newRace;

        // Recalculate attributes based on the new race
        // First, we need to remove old race modifiers and apply new ones
        // We'll do this by reverting to base attributes and reapplying race modifiers

        // Get base attributes (current attributes minus old race bonuses)
        const oldRace = sheet.raca;
        const baseAttributes = { ...editedData.attributes };

        // Get old race attributes (considering sex-dependent races)
        const oldRaceAttributes =
          oldRace.getAttributes && sheet.sexo
            ? oldRace.getAttributes(sheet.sexo as 'Masculino' | 'Feminino')
            : oldRace.attributes.attrs;

        // Remove old race attribute modifiers
        oldRaceAttributes.forEach((attrMod) => {
          if (attrMod.attr !== 'any') {
            // Fixed attribute modifier - remove it
            const currentAttr = baseAttributes[attrMod.attr];
            const newValue = currentAttr.value - attrMod.mod;
            baseAttributes[attrMod.attr] = {
              ...currentAttr,
              value: newValue,
            };
          }
        });

        // If there were 'any' attributes in old race, we need to remove those too
        // We stored them in raceAttributeChoices, so we can reverse them
        if (
          sheet.raceAttributeChoices &&
          sheet.raceAttributeChoices.length > 0
        ) {
          sheet.raceAttributeChoices.forEach((attr) => {
            const currentAttr = baseAttributes[attr];
            const newValue = currentAttr.value - 1; // 'any' attributes always give +1
            baseAttributes[attr] = {
              ...currentAttr,
              value: newValue,
            };
          });
        }

        // Now apply new race modifiers using the manual choices if provided
        const tempSteps: Step[] = [];
        const modifiedAttributes = modifyAttributesBasedOnRace(
          newRace,
          baseAttributes,
          sheet.classe.attrPriority || [],
          tempSteps,
          editedData.raceAttributeChoices.length > 0
            ? editedData.raceAttributeChoices
            : undefined,
          editedData.sexo as 'Masculino' | 'Feminino'
        );

        updates.atributos = modifiedAttributes;
      }
    }

    // Find and update class if changed
    if (editedData.className !== sheet.classe.name) {
      const newClass = CLASSES.find((c) => c.name === editedData.className);
      if (newClass) {
        updates.classe = newClass;
        // Recalculate PV and PM for the new class
        updates.pv = recalculatePV(
          editedData.nivel,
          editedData.className,
          editedData.attributes,
          editedData.customPVPerLevel,
          editedData.bonusPV
        );
        updates.pm = recalculatePM(
          editedData.nivel,
          editedData.className,
          editedData.attributes,
          editedData.customPMPerLevel,
          editedData.bonusPM
        );
      }
    }

    // Find and update origin if changed
    if (editedData.originName && editedData.originName !== sheet.origin?.name) {
      const newOrigin = ORIGINS_WITH_INFO.find(
        (o) => o.name === editedData.originName
      );
      if (newOrigin) {
        // Regional origins: auto-grant all benefits
        if (newOrigin.isRegional) {
          // Origem com item à escolha (ex.: Nobre Zakharoviano, com arma à
          // escolha; Lenhador de Tollon, com item de madeira Tollon à escolha)
          // precisa do drawer — sem ele, o item seria sorteado sem pergunta.
          if (originHasItemChoices(newOrigin)) {
            setPendingUpdates(updates);
            setPendingOrigin(newOrigin);
            setOriginEditDrawerOpen(true);
            return; // Don't save yet, wait for item selection
          }

          // Remove old origin benefits first
          let updatedSheet = removeOriginBenefits(sheet);
          // Apply new regional origin benefits
          updatedSheet = applyRegionalOriginBenefits(
            { ...updatedSheet, ...updates },
            newOrigin
          );
          updates.origin = updatedSheet.origin;
          updates.skills = updatedSheet.skills;
        } else {
          // Regular origins: need user to select benefits
          // Check if deity also changed and store it for later
          let deityToStore: Divindade | null = null;
          if (
            editedData.deityName &&
            editedData.deityName !== sheet.devoto?.divindade.name
          ) {
            const normalizedSearch = normalizeDeityName(editedData.deityName);
            const foundDeity = DIVINDADES_DISPONIVEIS.find(
              (d) => normalizeDeityName(d.name) === normalizedSearch
            );
            if (foundDeity) {
              deityToStore = foundDeity;
            }
          }

          // Store pending updates and open drawer
          setPendingUpdates(updates);
          setPendingOrigin(newOrigin);
          if (deityToStore) {
            setPendingDeity(deityToStore);
          }
          setOriginEditDrawerOpen(true);
          return; // Don't save yet, wait for benefit selection
        }
      }
    } else if (!editedData.originName && sheet.origin) {
      // Remove origin
      const updatedSheet = removeOriginBenefits(sheet);
      updates.origin = updatedSheet.origin;
      updates.skills = updatedSheet.skills;
    }

    // Find and update deity if changed
    if (
      editedData.deityName &&
      editedData.deityName !== sheet.devoto?.divindade.name
    ) {
      const normalizedSearch = normalizeDeityName(editedData.deityName);
      const newDeity = DIVINDADES_DISPONIVEIS.find(
        (d) => normalizeDeityName(d.name) === normalizedSearch
      );
      if (newDeity) {
        // Check if class gets all powers automatically
        const getsAllPowers = sheet.classe.qtdPoderesConcedidos === 'all';

        if (getsAllPowers) {
          // Classes like Clérigo, Paladino, Frade get all powers automatically
          updates.devoto = {
            divindade: newDeity,
            poderes: newDeity.poderes,
            ...buildDualDevotionFields(newDeity.name),
          };
        } else {
          // Other classes need to select powers - open drawer
          setPendingUpdates(updates);
          setPendingDeity(newDeity);
          setDeityEditDrawerOpen(true);
          return; // Don't save yet, wait for power selection
        }
      } else {
        // eslint-disable-next-line no-console
        console.warn('⚠️ Divindade não encontrada (edit):', {
          searchName: editedData.deityName,
          normalized: normalizedSearch,
          availableDeities: DIVINDADES_DISPONIVEIS.map((d) => ({
            name: d.name,
            normalized: normalizeDeityName(d.name),
          })),
        });
      }
    } else if (!editedData.deityName && sheet.devoto) {
      updates.devoto = undefined;
    } else if (sheet.devoto) {
      // Primário inalterado: só a devoção dupla mudou (segunda divindade ou
      // sincretismo). Não passa pelo drawer de poderes — a piscina muda, mas
      // os poderes já escolhidos continuam válidos até serem reeditados.
      const dual = buildDualDevotionFields(sheet.devoto.divindade.name);
      const changed =
        (dual.divindadeSecundaria || '') !==
          (sheet.devoto.divindadeSecundaria || '') ||
        (dual.sincretismo || '') !== (sheet.devoto.sincretismo || '');
      if (changed) {
        updates.devoto = {
          divindade: sheet.devoto.divindade,
          poderes: sheet.devoto.poderes,
          ...dual,
        };
      }
    }

    // Use recalculation for full sheet update if attributes, race, deity, or level changed
    const raceChanged = editedData.raceName !== sheet.raca.name;
    const deityChanged =
      editedData.deityName !== (sheet.devoto?.divindade.name || '') ||
      editedData.secondaryDeityName !==
        (sheet.devoto?.divindadeSecundaria || '');
    const levelChanged = editedData.nivel !== sheet.nivel;
    const heritageChanged =
      editedData.raceName === 'Moreau' &&
      editedData.raceHeritage !== sheet.raceHeritage;
    // Numa ficha multiclasse a distribuição vem dos campos por classe — que já
    // mantêm `nivel` como a soma. Vale também quando o total não muda (trocar um
    // nível de uma classe por outra).
    const classLevelsChanged =
      sheetIsMulticlass &&
      JSON.stringify(editedData.classLevels) !==
        JSON.stringify(sheet.classLevels);

    if (classLevelsChanged) {
      updates.classLevels = editedData.classLevels;
      // Classe zerada: o caminho de magia dela não vale mais.
      if (sheet.multiclassSpellPaths && zeroedClasses.length > 0) {
        updates.multiclassSpellPaths = _.omit(
          sheet.multiclassSpellPaths,
          zeroedClasses
        );
      }
    } else if (levelChanged && sheet.classLevels) {
      // Mono-classe (ou ficha com classLevels de uma classe só): mantém
      // classLevels em sincronia com o nível editado. Sem isso, baixar o nível
      // deixaria entradas a mais, que um level-up futuro transformaria num
      // nível fantasma da classe primária.
      updates.classLevels = reconcileClassLevels(
        sheet.classLevels,
        editedData.nivel,
        sheet.classe.name,
        sheet.classe.subname
      );
    }

    const tradicaoPerdidaPmChanged =
      editedData.tradicaoPerdidaPmAttribute !==
      sheet.tradicaoPerdidaPmAttribute;

    // Trocar o atributo da Linhagem Rubra move a perda por poderes da
    // Tormenta, que só o recálculo (ledger) desfaz e reaplica.
    const linhagemRubraChanged =
      editedData.linhagemRubraAtributo !== sheet.linhagemRubraAtributo;

    // A herança de Suraggel troca uma habilidade racial inteira (e, em algumas,
    // uma escolha embutida): sem recálculo os bônus da habilidade anterior
    // continuariam na ficha.
    const suragelChanged =
      editedData.raceName.startsWith('Suraggel') &&
      (editedData.suragelAbility !== sheet.suragelAbility ||
        editedData.suragelAbilityChoice !== getSeedSuragelAbilityChoice(sheet));

    // Idade. Roda por ÚLTIMO entre as mudanças de atributo porque o caminho de
    // troca de raça reescreve `updates.atributos` inteiro — o delta da idade
    // precisa cair em cima do resultado final, não ser sobrescrito por ele.
    //
    // Os modificadores de idade são permanentes e já estão somados em
    // `atributos`, então só a DIFERENÇA entre o total antigo e o novo se
    // aplica; comparar totais também cobre ligar ou desligar Idades Variadas
    // numa ficha pronta, em que as duas pontas usam tabelas diferentes.
    if (ageChanged) {
      if (ageAttributeDelta.length > 0) {
        const withAge = { ...(updates.atributos ?? editedData.attributes) };
        ageAttributeDelta.forEach(({ attribute, value }) => {
          withAge[attribute] = {
            ...withAge[attribute],
            value: withAge[attribute].value + value,
          };
        });
        updates.atributos = withAge;

        newSteps.push({
          label: 'Edição Manual - Idade',
          type: 'Atributos',
          value: ageAttributeDelta.map(({ attribute, value }) => ({
            name: attribute,
            value: `${value > 0 ? '+' : ''}${value}`,
          })),
        });
      }

      // Idade em branco e sem faixa é o estado "não informado" — a ficha volta
      // a não ter bloco de idade nenhum, como as criadas antes desta regra.
      updates.age =
        nextAge.years === undefined && !nextAge.bracket ? undefined : nextAge;

      // "Já Vi Coisas": o poder concedido mora em `generalPowers`, marcado pelo
      // nome em `age.grantedPowerName`. Trocar ou desligar tira o antigo.
      const previousAgePowerName = sheet.age?.grantedPowerName;
      if (previousAgePowerName !== nextAge.grantedPowerName) {
        const powers = sheet.generalPowers.filter(
          (p) => p.name !== previousAgePowerName
        );
        if (nextAgePower && !powers.some((p) => p.name === nextAgePower.name)) {
          powers.push(nextAgePower);
        }
        updates.generalPowers = powers;
      }

      const optionalRules = { ...(sheet.optionalRules ?? {}) };
      if (editedData.age.deathByOldAge) optionalRules.deathByOldAge = true;
      else delete optionalRules.deathByOldAge;
      updates.optionalRules =
        Object.keys(optionalRules).length > 0 ? optionalRules : undefined;
    }

    // A troca de habilidade por divindade reescreve `classe.abilities`, que só
    // `recalculateSheet` reconstrói. Nem Golpe Divino nem Mensagem de Paz têm
    // `sheetActions`/`sheetBonuses`, então não há nada a reverter à mão.
    const deityClassAbilityChanged =
      editedData.deityClassAbility !==
      sheet.deityClassChoices?.alternativeAbility;

    const shouldUseRecalculateSheet =
      deityClassAbilityChanged ||
      ageChanged ||
      attributesChanged ||
      raceChanged ||
      deityChanged ||
      levelChanged ||
      classLevelsChanged ||
      manualMaxChanged ||
      customPVPMChanged ||
      heritageChanged ||
      suragelChanged ||
      moreauSapienciaSpellChanged ||
      moreauEspertezaChanged ||
      tradicaoPerdidaPmChanged ||
      linhagemRubraChanged;

    if (shouldUseRecalculateSheet) {
      let updatedSheet = { ...sheet, ...updates };

      // Trocar a herança de Suraggel remove uma habilidade racial inteira. Os
      // sheetBonuses o recálculo refaz sozinho, mas o que ela concedeu fora
      // deles (magias, perícias, proficiências) sobreviveria e se acumularia a
      // cada troca — daí a reversão explícita pelo histórico.
      const previousSuragelAbility =
        sheet.suragelAbility || getSuragelDefaultAbilityName(sheet.raca.name);
      if (
        suragelChanged &&
        previousSuragelAbility !==
          (editedData.suragelAbility ||
            getSuragelDefaultAbilityName(editedData.raceName))
      ) {
        updatedSheet = _.cloneDeep(updatedSheet);
        reverseSheetActionsForPower(updatedSheet, previousSuragelAbility);
      }

      // Mesmo problema ao trocar os presentes (ou a natureza) do Duende: a
      // magia e os sentidos do presente removido ficariam órfãos na ficha.
      // Só quando a raça continua Duende — a troca de raça inteira tem o seu
      // próprio caminho.
      if (
        sheet.raca.name === 'Duende' &&
        updates.raca &&
        isDuendeConfigChanged(editedData, sheet)
      ) {
        updatedSheet = _.cloneDeep(updatedSheet);
        reverseRemovedRaceAbilities(
          updatedSheet,
          sheet.raca.abilities,
          updates.raca.abilities
        );
      }

      const agePowerSelections =
        nextAgePower &&
        nextAgePower.name !== sheet.age?.grantedPowerName &&
        editedData.agePowerPicks
          ? { [nextAgePower.name]: editedData.agePowerPicks }
          : undefined;
      const recalculatedSheet = recalculateSheet(
        updatedSheet,
        undefined,
        agePowerSelections
      );
      onSave(recalculatedSheet);
    } else {
      onSave(updates);
    }

    onClose();
  };

  const handleCancel = () => {
    setEditedData({
      nome: sheet.nome,
      nivel: sheet.nivel,
      sexo: sheet.sexo || 'Masculino',
      raceName: sheet.raca.name,
      raceHeritage: sheet.raceHeritage,
      moreauSapienciaSpell: sheet.moreauSapienciaSpell,
      moreauEspertezaSkills: getSeedEspertezaSkills(sheet),
      raceChassis: sheet.raceChassis,
      raceEnergySource: sheet.raceEnergySource,
      raceSizeCategory: sheet.raceSizeCategory,
      suragelAbility: sheet.suragelAbility,
      suragelAbilityChoice: getSeedSuragelAbilityChoice(sheet),
      duendeNature: sheet.duendeNature || sheet.raca.nature,
      duendePresentes: sheet.duendePresentes || sheet.raca.presentPowers,
      duendeTabuSkill: sheet.duendeTabuSkill || sheet.raca.tabuSkill,
      duendeBonusAttributes:
        sheet.raca.name === 'Duende'
          ? getSeedDuendeBonusAttributes(sheet)
          : sheet.raceAttributeChoices,
      className: sheet.classe.name,
      deityClassAbility: sheet.deityClassChoices?.alternativeAbility,
      originName: sheet.origin?.name || '',
      deityName: sheet.devoto?.divindade.name || '',
      secondaryDeityName: sheet.devoto?.divindadeSecundaria || '',
      sincretismoName: sheet.devoto?.sincretismo || '',
      attributes: { ...sheet.atributos },
      raceAttributeChoices: sheet.raceAttributeChoices || [],
      selectedAttributeVariant: sheet.selectedAttributeVariant,
      customPVPerLevel: sheet.customPVPerLevel,
      customPMPerLevel: sheet.customPMPerLevel,
      bonusPV: sheet.bonusPV || 0,
      bonusPM: sheet.bonusPM || 0,
      manualMaxPV: sheet.manualMaxPV,
      manualMaxPM: sheet.manualMaxPM,
      tradicaoPerdidaPmAttribute: sheet.tradicaoPerdidaPmAttribute,
      linhagemRubraAtributo: sheet.linhagemRubraAtributo,
      imageUrl: sheet.imageUrl || '',
      age: seedAge(sheet),
      ageComplications: sheet.age?.complications ?? [],
      ageOptionalPowerTaken: !!seedAgePower(sheet),
      agePower: seedAgePower(sheet),
      agePowerPicks: undefined,
      classLevels: sheet.classLevels,
    });
    setImagePreviewError(false);
    setNameSuggestions(
      getNameSuggestions(
        sheet.raca.name,
        sheet.sexo || 'Masculino',
        userSupplements
      )
    );
    onClose();
  };

  // Handle origin benefit selection
  const handleOriginBenefitsSave = (
    selectedBenefits: OriginBenefit[],
    itemChoices: OriginItemChoices
  ) => {
    if (!pendingOrigin) return;

    // Remove old origin benefits first (inclui os itens já concedidos)
    let updatedSheet = removeOriginBenefits(sheet);

    // Origem regional concede tudo automaticamente (sem os 2 benefícios
    // escolhidos) — só o item à escolha vem do jogador.
    updatedSheet = pendingOrigin.isRegional
      ? applyRegionalOriginBenefits(
          { ...updatedSheet, ...pendingUpdates },
          pendingOrigin
        )
      : applyOriginBenefits(
          { ...updatedSheet, ...pendingUpdates },
          pendingOrigin,
          selectedBenefits
        );

    // Escolhas de item do jogador (troca a arma concedida, se houver)
    updatedSheet = applyOriginItemChoices(
      updatedSheet,
      pendingOrigin,
      itemChoices
    );

    // Merge origin-related updates.
    // `bag` é obrigatório aqui: trocar de origem remove os itens antigos e
    // concede os novos numa NOVA instância de Bag — sem propagá-la, a mochila
    // do save continuaria sendo a antiga.
    const originUpdates = {
      ...pendingUpdates,
      origin: updatedSheet.origin,
      skills: updatedSheet.skills,
      bag: updatedSheet.bag,
    };

    // Check if there's also a pending deity change
    if (pendingDeity) {
      const getsAllPowers = sheet.classe.qtdPoderesConcedidos === 'all';

      if (getsAllPowers) {
        // Classes like Clérigo, Paladino, Frade get all powers automatically
        originUpdates.devoto = {
          divindade: pendingDeity,
          poderes: pendingDeity.poderes,
        };
        // Save everything and clean up
        const updatedSheetFinal = { ...sheet, ...originUpdates };
        const recalculatedSheet = recalculateSheet(updatedSheetFinal);
        onSave(recalculatedSheet);
        setPendingOrigin(null);
        setPendingDeity(null);
        setPendingUpdates({});
        setOriginEditDrawerOpen(false);
        onClose();
      } else {
        // Need to open deity drawer for power selection
        setPendingUpdates(originUpdates);
        setPendingOrigin(null);
        setOriginEditDrawerOpen(false);
        setDeityEditDrawerOpen(true);
        // Don't close yet - deity drawer will handle final save
      }
      return;
    }

    // No pending deity - save normally
    const updatedSheetFinal = { ...sheet, ...originUpdates };
    const recalculatedSheet = recalculateSheet(updatedSheetFinal);
    onSave(recalculatedSheet);

    // Clean up
    setPendingOrigin(null);
    setPendingUpdates({});
    setOriginEditDrawerOpen(false);
    onClose();
  };

  // Handle deity power selection
  const handleDeityPowersSave = (selectedPowers: GeneralPower[]) => {
    if (!pendingDeity) return;

    // Update devoto with selected powers
    const finalUpdates = {
      ...pendingUpdates,
      devoto: {
        divindade: pendingDeity,
        poderes: selectedPowers,
        ...buildDualDevotionFields(pendingDeity.name),
      },
    };

    // Use recalculation for full sheet update
    const updatedSheet = { ...sheet, ...finalUpdates };
    const recalculatedSheet = recalculateSheet(updatedSheet);
    onSave(recalculatedSheet);

    // Clean up
    setPendingDeity(null);
    setPendingUpdates({});
    setDeityEditDrawerOpen(false);
    onClose();
  };

  // Calculate PV preview based on current edits
  const calculatePVPreview = () => {
    if (sheetIsMulticlass) return calculateMulticlassPV(sheet);
    return recalculatePV(
      editedData.nivel,
      editedData.className,
      editedData.attributes,
      editedData.customPVPerLevel,
      editedData.bonusPV
    );
  };

  // Calculate PM preview based on current edits
  const calculatePMPreview = () => {
    if (sheetIsMulticlass) return calculateMulticlassPM(sheet);
    return recalculatePM(
      editedData.nivel,
      editedData.className,
      editedData.attributes,
      editedData.customPMPerLevel,
      editedData.bonusPM
    );
  };

  // Generate PV calculation formula string
  const getPVCalculationFormula = () => {
    if (sheetIsMulticlass && sheet.classLevels) {
      const hpAttribute = getHpAttribute(sheet);
      const conMod = sheet.atributos[hpAttribute]?.value || 0;
      const hpAttributeLabel = hpAttribute.slice(0, 3).toUpperCase();
      const lines: string[] = [];
      const classLevelCounters = new Map<string, number>();
      let runningTotal = 0;

      sheet.classLevels.forEach((cl) => {
        const currentCount = classLevelCounters.get(cl.className) ?? 0;
        classLevelCounters.set(cl.className, currentCount + 1);
        const classDesc = findClassDescription(cl.className, cl.classSubname);
        if (!classDesc) return;

        const isPrimaryFirst =
          currentCount === 0 && cl === sheet.classLevels![0];
        const pvValue = isPrimaryFirst ? classDesc.pv : classDesc.addpv;
        const label = isPrimaryFirst ? 'base' : 'por nível';
        // Ganho mínimo por nível é 1 (exceto nível 1 primário que usa base PV)
        const subtotal = isPrimaryFirst
          ? pvValue + conMod
          : Math.max(pvValue + conMod, 1);
        runningTotal += subtotal;

        lines.push(
          `Nv ${cl.level} — ${cl.className}: ${pvValue} (${label}) + ${conMod} (${hpAttributeLabel}) = ${subtotal}`
        );
      });

      // Power bonuses
      const pvBonuses = sheet.sheetBonuses.filter(
        (b) => b.target.type === 'PV'
      );
      pvBonuses.forEach((b) => {
        const value = calculateBonusValue(
          b.modifier,
          sheet.nivel,
          sheet.atributos,
          sheet.classe.spellPath?.keyAttribute
        );
        if (value !== 0) {
          let sourceName = 'Desconhecido';
          if (b.source?.type === 'power') sourceName = b.source.name;
          else if (b.source?.type === 'origin')
            sourceName = b.source.originName || 'Origem';
          else if (b.source?.type === 'race')
            sourceName = b.source.raceName || 'Raça';
          runningTotal += value;
          lines.push(`+ ${value} (${sourceName})`);
        }
      });

      if (sheet.bonusPV) {
        runningTotal += sheet.bonusPV;
        lines.push(`+ ${sheet.bonusPV} (bônus manual)`);
      }

      lines.push(`Total: ${runningTotal}`);
      return lines.join('\n');
    }

    const classData = CLASSES.find((c) => c.name === editedData.className);
    if (!classData) return '';

    const hpAttribute = getHpAttribute(sheet);
    const conMod = editedData.attributes[hpAttribute].value;
    const hpAttributeLabel = hpAttribute.slice(0, 3).toUpperCase();
    const pvPerLevel = editedData.customPVPerLevel ?? classData.addpv ?? 0;
    const pvBase = classData.pv + conMod;
    const pvFromLevels = (pvPerLevel + conMod) * (editedData.nivel - 1);
    const bonus = editedData.bonusPV;

    // Calculate power bonuses
    const pvBonuses = sheet.sheetBonuses.filter((b) => b.target.type === 'PV');
    const powerBonusDetails = pvBonuses.map((b) => {
      const value = calculateBonusValue(
        b.modifier,
        editedData.nivel,
        editedData.attributes,
        sheet.classe.spellPath?.keyAttribute
      );
      let sourceName = 'Desconhecido';
      if (b.source?.type === 'power') {
        sourceName = b.source.name;
      } else if (b.source?.type === 'origin') {
        sourceName = b.source.originName || 'Origem';
      } else if (b.source?.type === 'race') {
        sourceName = b.source.raceName || 'Raça';
      }
      return { value, source: sourceName };
    });
    const totalPowerBonuses = powerBonusDetails.reduce(
      (sum, b) => sum + b.value,
      0
    );

    let formula = `${classData.pv} (base) + ${conMod} (${hpAttributeLabel})`;
    if (editedData.nivel > 1) {
      formula += ` + [${pvPerLevel} (por nível) + ${conMod} (${hpAttributeLabel})] × ${
        editedData.nivel - 1
      }`;
    }
    // Add power bonuses to formula
    powerBonusDetails.forEach((b) => {
      if (b.value !== 0) {
        formula += ` + ${b.value} (${b.source})`;
      }
    });
    if (bonus !== 0) {
      formula += ` + ${bonus} (bônus manual)`;
    }
    formula += ` = ${pvBase}`;
    if (editedData.nivel > 1) {
      formula += ` + ${pvFromLevels}`;
    }
    if (totalPowerBonuses !== 0) {
      formula += ` + ${totalPowerBonuses}`;
    }
    if (bonus !== 0) {
      formula += ` + ${bonus}`;
    }
    formula += ` = ${calculatePVPreview()}`;

    return formula;
  };

  // Generate PM calculation formula string
  const getPMCalculationFormula = () => {
    if (sheetIsMulticlass && sheet.classLevels) {
      const { spellPath } = sheet.classe;
      const lines: string[] = [];
      const classLevelCounters = new Map<string, number>();
      let runningTotal = 0;

      sheet.classLevels.forEach((cl) => {
        const currentCount = classLevelCounters.get(cl.className) ?? 0;
        classLevelCounters.set(cl.className, currentCount + 1);
        const classDesc = findClassDescription(cl.className, cl.classSubname);
        if (!classDesc) return;

        const isFirst = currentCount === 0;
        const pmValue = isFirst ? classDesc.pm : classDesc.addpm;
        const label = isFirst ? 'base' : 'por nível';
        runningTotal += pmValue;

        lines.push(
          `Nv ${cl.level} — ${cl.className}: ${pmValue} (${label}) = ${pmValue}`
        );
      });

      // Power bonuses
      const pmBonuses = sheet.sheetBonuses.filter(
        (b) => b.target.type === 'PM'
      );
      pmBonuses.forEach((b) => {
        const value = applyTradicaoPerdidaPmOverride(
          b.modifier,
          sheet.nivel,
          sheet.atributos,
          sheet.tradicaoPerdidaPmAttribute,
          calculateBonusValue(
            b.modifier,
            sheet.nivel,
            sheet.atributos,
            spellPath?.keyAttribute
          )
        );
        if (value !== 0) {
          let sourceName = 'Desconhecido';
          if (b.source?.type === 'power') sourceName = b.source.name;
          else if (b.source?.type === 'origin')
            sourceName = b.source.originName || 'Origem';
          else if (b.source?.type === 'race')
            sourceName = b.source.raceName || 'Raça';
          runningTotal += value;
          lines.push(`+ ${value} (${sourceName})`);
        }
      });

      if (sheet.bonusPM) {
        runningTotal += sheet.bonusPM;
        lines.push(`+ ${sheet.bonusPM} (bônus manual)`);
      }

      if (sheet.manualPMEdit) {
        runningTotal += sheet.manualPMEdit;
        lines.push(`+ ${sheet.manualPMEdit} (ajuste manual)`);
      }

      lines.push(`Total: ${runningTotal}`);
      return lines.join('\n');
    }

    const classData = CLASSES.find((c) => c.name === editedData.className);
    if (!classData) return '';

    // Use sheet.classe.spellPath for the key attribute (set during character creation)
    // classData.spellPath is undefined for classes like Arcanista that configure it in setup()
    const { spellPath } = sheet.classe;

    // PM base = classe.pm + (classe.addpm * (level - 1))
    // Note: Key attribute bonus (INT/CAR/SAB) is NOT added here - it comes from
    // class abilities (e.g., "Magias") via sheetBonuses to avoid double-counting
    const pmPerLevel = editedData.customPMPerLevel ?? classData.addpm ?? 0;
    const pmBase = classData.pm;
    const pmFromLevels = pmPerLevel * (editedData.nivel - 1);
    const bonus = editedData.bonusPM;

    // Calculate power bonuses (this is where key attribute bonus comes from)
    const pmBonuses = sheet.sheetBonuses.filter((b) => b.target.type === 'PM');
    const powerBonusDetails = pmBonuses.map((b) => {
      const value = applyTradicaoPerdidaPmOverride(
        b.modifier,
        editedData.nivel,
        editedData.attributes,
        editedData.tradicaoPerdidaPmAttribute,
        calculateBonusValue(
          b.modifier,
          editedData.nivel,
          editedData.attributes,
          spellPath?.keyAttribute
        )
      );
      let sourceName = 'Desconhecido';
      if (b.source?.type === 'power') {
        sourceName = b.source.name;
      } else if (b.source?.type === 'origin') {
        sourceName = b.source.originName || 'Origem';
      } else if (b.source?.type === 'race') {
        sourceName = b.source.raceName || 'Raça';
      }
      return { value, source: sourceName };
    });
    const totalPowerBonuses = powerBonusDetails.reduce(
      (sum, b) => sum + b.value,
      0
    );

    let formula = `${classData.pm} (base)`;
    if (editedData.nivel > 1) {
      formula += ` + ${pmPerLevel} (por nível) × ${editedData.nivel - 1}`;
    }
    // Add power bonuses to formula (includes key attribute from "Magias")
    powerBonusDetails.forEach((b) => {
      if (b.value !== 0) {
        formula += ` + ${b.value} (${b.source})`;
      }
    });
    if (bonus !== 0) {
      formula += ` + ${bonus} (bônus manual)`;
    }
    formula += ` = ${pmBase}`;
    if (editedData.nivel > 1) {
      formula += ` + ${pmFromLevels}`;
    }
    if (totalPowerBonuses !== 0) {
      formula += ` + ${totalPowerBonuses}`;
    }
    if (bonus !== 0) {
      formula += ` + ${bonus}`;
    }
    formula += ` = ${calculatePMPreview()}`;

    return formula;
  };

  return (
    <>
      <Drawer
        anchor='right'
        open={open}
        onClose={handleCancel}
        slotProps={{
          paper: {
            sx: { width: { xs: '100%', sm: 450 } },
          },
        }}
      >
        <Box sx={{ p: 3 }}>
          <Stack
            direction='row'
            sx={{
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 2,
            }}
          >
            <Typography variant='h6'>Editar Informações da Ficha</Typography>
            <IconButton onClick={handleCancel} size='small'>
              <CloseIcon />
            </IconButton>
          </Stack>

          <Divider sx={{ mb: 3 }} />

          <Stack spacing={2}>
            {/* Accordion 1: Informações Básicas */}
            <Accordion
              expanded={expandedAccordions.includes('info-basicas')}
              onChange={() => handleAccordionChange('info-basicas')}
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography
                  variant='subtitle1'
                  sx={{
                    fontWeight: 'medium',
                  }}
                >
                  Informações Básicas
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={3}>
                  <Autocomplete
                    freeSolo
                    options={nameSuggestions}
                    value={editedData.nome}
                    onChange={(event, newValue) => {
                      setEditedData({ ...editedData, nome: newValue || '' });
                    }}
                    onInputChange={(event, newInputValue) => {
                      setEditedData({ ...editedData, nome: newInputValue });
                    }}
                    renderInput={(params) => (
                      <TextField
                        // eslint-disable-next-line react/jsx-props-no-spreading
                        {...params}
                        fullWidth
                        label='Nome'
                        helperText='Digite ou selecione um nome baseado na raça e gênero'
                      />
                    )}
                  />

                  <TextField
                    fullWidth
                    label='URL da Imagem (opcional)'
                    placeholder='https://exemplo.com/imagem.jpg'
                    helperText='Cole a URL de uma imagem para ilustrar seu personagem'
                    value={editedData.imageUrl}
                    onChange={(e) => {
                      setImagePreviewError(false);
                      setEditedData({
                        ...editedData,
                        imageUrl: e.target.value,
                      });
                    }}
                  />
                  {editedData.imageUrl && !imagePreviewError && (
                    <Box
                      component='img'
                      src={editedData.imageUrl}
                      alt='Preview'
                      onError={() => setImagePreviewError(true)}
                      sx={{
                        width: 80,
                        height: 80,
                        objectFit: 'cover',
                        borderRadius: 2,
                      }}
                    />
                  )}

                  <Stack
                    direction='row'
                    useFlexGap
                    sx={{
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: 1,
                    }}
                  >
                    <NumberField
                      fullWidth
                      sx={{ flex: '1 1 120px' }}
                      label='Nível'
                      value={editedData.nivel}
                      onValueChange={(v) =>
                        setEditedData({
                          ...editedData,
                          nivel: v ?? 1,
                        })
                      }
                      min={1}
                      max={20}
                      disabled={sheetIsMulticlass}
                      helperText={
                        sheetIsMulticlass
                          ? 'Ajuste os níveis por classe abaixo'
                          : undefined
                      }
                    />
                    <Tooltip
                      title={
                        sheet.nivel >= 20
                          ? 'Nível máximo atingido'
                          : 'Subir nível com assistente de progressão'
                      }
                    >
                      <span>
                        <Button
                          variant='outlined'
                          onClick={() => setLevelUpWizardOpen(true)}
                          disabled={sheet.nivel >= 20}
                          sx={{
                            minWidth: 'auto',
                            whiteSpace: 'nowrap',
                            height: 56,
                          }}
                        >
                          Subir Nível
                        </Button>
                      </span>
                    </Tooltip>
                    <Tooltip
                      title={
                        canRevertLastLevel(sheet)
                          ? `Desfazer tudo o que o nível ${sheet.nivel} concedeu`
                          : 'A ficha já está no nível 1'
                      }
                    >
                      <span>
                        <Button
                          variant='outlined'
                          color='warning'
                          onClick={() => setRevertLevelOpen(true)}
                          disabled={!canRevertLastLevel(sheet)}
                          sx={{
                            minWidth: 'auto',
                            whiteSpace: 'nowrap',
                            height: 56,
                          }}
                        >
                          Desfazer Nível
                        </Button>
                      </span>
                    </Tooltip>
                  </Stack>

                  {sheetIsMulticlass && (
                    <Box>
                      <Typography
                        variant='caption'
                        sx={{ color: 'text.secondary' }}
                      >
                        Níveis por classe (o nível total é a soma)
                      </Typography>
                      <Stack
                        direction='row'
                        spacing={1}
                        sx={{ mt: 1, flexWrap: 'wrap', gap: 1 }}
                      >
                        {Array.from(classLevelCounts.entries()).map(
                          ([className, count]) => (
                            <NumberField
                              key={className}
                              label={className}
                              value={count}
                              onValueChange={(v) =>
                                handleClassLevelChange(className, v)
                              }
                              min={className === primaryClassName ? 1 : 0}
                              max={20}
                              sx={{ minWidth: 140, flex: '1 1 140px' }}
                            />
                          )
                        )}
                      </Stack>
                      <Typography
                        variant='caption'
                        sx={{
                          display: 'block',
                          mt: 1,
                          color: 'text.secondary',
                        }}
                      >
                        Ajuste manual: não concede habilidades, magias nem
                        poderes novos. Para subir de nível de verdade, use o
                        Subir Nível.
                      </Typography>
                      {zeroedClasses.length > 0 && (
                        <Alert severity='warning' sx={{ mt: 1 }}>
                          {zeroedClasses.join(', ')} sairá da ficha ao salvar.
                          Habilidades, poderes e magias que{' '}
                          {zeroedClasses.length > 1 ? 'elas' : 'ela'} concedeu
                          não são removidos automaticamente — remova-os nas abas
                          correspondentes. Se os níveis foram ganhos pelo Subir
                          Nível, prefira o Desfazer Nível, que remove tudo.
                        </Alert>
                      )}
                    </Box>
                  )}

                  <FormControl fullWidth>
                    <InputLabel>Gênero</InputLabel>
                    <Select
                      value={editedData.sexo}
                      label='Gênero'
                      onChange={(e) =>
                        setEditedData({ ...editedData, sexo: e.target.value })
                      }
                      disabled={editedData.raceName === 'Voracis'}
                    >
                      <MenuItem value='Masculino'>Masculino</MenuItem>
                      <MenuItem value='Feminino'>Feminino</MenuItem>
                      <MenuItem value='Outro'>Outro</MenuItem>
                    </Select>
                  </FormControl>

                  <AgeField
                    raceName={editedData.raceName}
                    classDescription={sheet.classe}
                    value={editedData.age}
                    onChange={(next) =>
                      setEditedData({
                        ...editedData,
                        age: next,
                        // Mudar de faixa muda quantas complicações são
                        // exigidas; as antigas não sobrevivem à troca.
                        ageComplications:
                          next.bracket === editedData.age.bracket
                            ? editedData.ageComplications
                            : [],
                        // "Já Vi Coisas" só existe no Adulto: trocar de faixa
                        // descarta o poder junto com a complicação.
                        ...(next.bracket === editedData.age.bracket
                          ? {}
                          : {
                              ageOptionalPowerTaken: false,
                              agePower: undefined,
                              agePowerPicks: undefined,
                            }),
                      })
                    }
                    variedAgesAvailable={
                      variedAgesAvailable || !!sheet.age?.bracket
                    }
                    // Personagem já criado: a rolagem de idade inicial é uma
                    // pergunta que já foi respondida.
                    allowRoll={false}
                  />

                  {(ageBracketData?.requiredComplications ?? 0) > 0 &&
                    editedData.age.bracket && (
                      <AgeComplicationsStep
                        bracket={editedData.age.bracket}
                        selected={editedData.ageComplications}
                        onChange={(ageComplications) =>
                          setEditedData({ ...editedData, ageComplications })
                        }
                        tookOptionalPower={ageOptionalPowerTaken}
                        onOptionalPowerChange={(took) =>
                          setEditedData({
                            ...editedData,
                            ageOptionalPowerTaken: took,
                            // Desligar descarta o poder e a complicação que
                            // vinha com ele.
                            ageComplications: took
                              ? editedData.ageComplications
                              : [],
                            agePower: took ? editedData.agePower : undefined,
                            agePowerPicks: took
                              ? editedData.agePowerPicks
                              : undefined,
                          })
                        }
                      />
                    )}

                  {ageOptionalPowerTaken && (
                    <AgeOptionalPowerPicker
                      sheet={sheet}
                      knownPowers={sheet.generalPowers.filter(
                        (p) => p.name !== sheet.age?.grantedPowerName
                      )}
                      supplements={userSupplements}
                      selectedPower={editedData.agePower}
                      onChange={(agePower) =>
                        setEditedData({
                          ...editedData,
                          agePower,
                          // Escolhas são do poder: trocar de poder as zera.
                          agePowerPicks:
                            agePower?.name === editedData.agePower?.name
                              ? editedData.agePowerPicks
                              : undefined,
                        })
                      }
                      pickSelections={editedData.agePowerPicks}
                      onPickChange={(agePowerPicks) =>
                        setEditedData({ ...editedData, agePowerPicks })
                      }
                    />
                  )}

                  <FormControl fullWidth>
                    <InputLabel>Raça</InputLabel>
                    <Select
                      value={editedData.raceName}
                      label='Raça'
                      onChange={(e) => {
                        const newRaceName = e.target.value as string;
                        setEditedData({
                          ...editedData,
                          raceName: newRaceName,
                          // Reset heritage if changing from a race with heritage
                          raceHeritage:
                            newRaceName === 'Moreau'
                              ? editedData.raceHeritage
                              : undefined,
                          // Reset Golem Desperto customizations if changing from/to Golem Desperto
                          raceChassis:
                            newRaceName === 'Golem Desperto'
                              ? editedData.raceChassis
                              : undefined,
                          raceEnergySource:
                            newRaceName === 'Golem Desperto'
                              ? editedData.raceEnergySource
                              : undefined,
                          raceSizeCategory:
                            newRaceName === 'Golem Desperto'
                              ? editedData.raceSizeCategory
                              : undefined,
                          // Reset Suraggel ability if changing from/to Suraggel race
                          suragelAbility: newRaceName.startsWith('Suraggel')
                            ? editedData.suragelAbility
                            : undefined,
                          suragelAbilityChoice: newRaceName.startsWith(
                            'Suraggel'
                          )
                            ? editedData.suragelAbilityChoice
                            : undefined,
                        });
                      }}
                    >
                      {RACAS_WITH_INFO.map((race) => (
                        <MenuItem key={race.name} value={race.name}>
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 1,
                              width: '100%',
                            }}
                          >
                            <span>{race.name}</span>
                            {race.supplementId !==
                              SupplementId.TORMENTA20_CORE && (
                              <Chip
                                label={race.supplementName}
                                size='small'
                                sx={{
                                  height: '20px',
                                  fontSize: '0.7rem',
                                  ml: 'auto',
                                }}
                                color='primary'
                              />
                            )}
                          </Box>
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  {/* Heritage Selector - Only show for races with heritages (like Moreau) */}
                  {editedData.raceName === 'Moreau' && (
                    <FormControl fullWidth>
                      <InputLabel>Herança</InputLabel>
                      <Select
                        value={editedData.raceHeritage || ''}
                        label='Herança'
                        onChange={(e) => {
                          const newHeritage = e.target.value as string;
                          setEditedData({
                            ...editedData,
                            raceHeritage: newHeritage,
                            // Clear stale Sapiência spell when leaving Coruja
                            moreauSapienciaSpell:
                              newHeritage === 'Coruja'
                                ? editedData.moreauSapienciaSpell
                                : undefined,
                            // Idem para as perícias da Esperteza Vulpina
                            moreauEspertezaSkills:
                              newHeritage === 'Raposa'
                                ? editedData.moreauEspertezaSkills
                                : undefined,
                          });
                        }}
                      >
                        {MOREAU_HERITAGE_NAMES.map((heritageName) => (
                          <MenuItem key={heritageName} value={heritageName}>
                            {MOREAU_HERITAGES[heritageName].name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  {/* Moreau Coruja Sapiência: choose 1st-circle Divination spell */}
                  {editedData.raceName === 'Moreau' &&
                    editedData.raceHeritage === 'Coruja' && (
                      <FormControl
                        fullWidth
                        error={!editedData.moreauSapienciaSpell}
                      >
                        <Autocomplete
                          options={moreauSapienciaSpellOptions.map(
                            (s) => s.nome
                          )}
                          value={editedData.moreauSapienciaSpell || null}
                          onChange={(_event, newValue) =>
                            setEditedData({
                              ...editedData,
                              moreauSapienciaSpell: newValue || undefined,
                            })
                          }
                          renderInput={(params) => (
                            <TextField
                              // eslint-disable-next-line react/jsx-props-no-spreading
                              {...params}
                              label='Magia da Sapiência (1º círculo, Adivinhação)'
                              helperText={
                                editedData.moreauSapienciaSpell
                                  ? 'Atributo-chave: Sabedoria. Trocar a magia removerá a anterior da ficha.'
                                  : 'Escolha uma magia para a habilidade Sapiência.'
                              }
                            />
                          )}
                        />
                      </FormControl>
                    )}

                  {/* Moreau Raposa Esperteza Vulpina: +2 em 2 perícias de INT/CAR */}
                  {editedData.raceName === 'Moreau' &&
                    editedData.raceHeritage === 'Raposa' && (
                      <FormControl fullWidth>
                        <Autocomplete
                          multiple
                          limitTags={2}
                          options={espertezaVulpinaOptions}
                          value={editedData.moreauEspertezaSkills || []}
                          getOptionDisabled={() =>
                            (editedData.moreauEspertezaSkills?.length ?? 0) >= 2
                          }
                          onChange={(_event, newValue) =>
                            setEditedData({
                              ...editedData,
                              moreauEspertezaSkills: newValue.slice(0, 2),
                            })
                          }
                          renderInput={(params) => (
                            <TextField
                              // eslint-disable-next-line react/jsx-props-no-spreading
                              {...params}
                              label='Perícias da Esperteza Vulpina (+2, duas)'
                              helperText='Duas perícias originalmente baseadas em Inteligência ou Carisma.'
                            />
                          )}
                        />
                      </FormControl>
                    )}

                  {/* Golem Desperto Customizations - Only show for Golem Desperto */}
                  {editedData.raceName === 'Golem Desperto' && (
                    <>
                      <FormControl fullWidth>
                        <InputLabel>Chassi</InputLabel>
                        <Select
                          value={editedData.raceChassis || 'ferro'}
                          label='Chassi'
                          onChange={(e) => {
                            const newChassis = e.target.value as string;
                            const compatibleEnergies =
                              getCompatibleEnergySources(newChassis);

                            // If current energy source is incompatible, reset to first compatible one
                            const newEnergySource = compatibleEnergies.includes(
                              editedData.raceEnergySource || ''
                            )
                              ? editedData.raceEnergySource
                              : compatibleEnergies[0];

                            setEditedData({
                              ...editedData,
                              raceChassis: newChassis,
                              raceEnergySource: newEnergySource,
                            });
                          }}
                        >
                          {GOLEM_DESPERTO_CHASSIS_NAMES.map((chassisId) => (
                            <MenuItem key={chassisId} value={chassisId}>
                              {GOLEM_DESPERTO_CHASSIS[chassisId].name}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>

                      <FormControl fullWidth>
                        <InputLabel>Fonte de Energia</InputLabel>
                        <Select
                          value={editedData.raceEnergySource || 'alquimica'}
                          label='Fonte de Energia'
                          onChange={(e) =>
                            setEditedData({
                              ...editedData,
                              raceEnergySource: e.target.value as string,
                            })
                          }
                        >
                          {getCompatibleEnergySources(
                            editedData.raceChassis || 'ferro'
                          ).map((energyId) => (
                            <MenuItem key={energyId} value={energyId}>
                              {
                                GOLEM_DESPERTO_ENERGY_SOURCES[energyId]
                                  .displayName
                              }
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>

                      <FormControl fullWidth>
                        <InputLabel>Tamanho</InputLabel>
                        <Select
                          value={editedData.raceSizeCategory || 'medio'}
                          label='Tamanho'
                          onChange={(e) =>
                            setEditedData({
                              ...editedData,
                              raceSizeCategory: e.target.value as string,
                            })
                          }
                        >
                          {GOLEM_DESPERTO_SIZE_NAMES.map((sizeId) => (
                            <MenuItem key={sizeId} value={sizeId}>
                              {GOLEM_DESPERTO_SIZES[sizeId].displayName}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </>
                  )}

                  {/* Suraggel Ability Selector - Only show for Suraggel races with Deuses de Arton supplement */}
                  {editedData.raceName.startsWith('Suraggel') &&
                    userSupplements.includes(
                      SupplementId.TORMENTA20_DEUSES_ARTON
                    ) && (
                      <FormControl fullWidth>
                        <InputLabel>Habilidade Racial</InputLabel>
                        <Select
                          value={editedData.suragelAbility || ''}
                          label='Habilidade Racial'
                          onChange={(e) =>
                            setEditedData({
                              ...editedData,
                              suragelAbility: e.target.value || undefined,
                              // A escolha embutida pertence à herança anterior
                              suragelAbilityChoice: undefined,
                            })
                          }
                        >
                          <MenuItem value=''>
                            <Stack
                              direction='row'
                              spacing={1}
                              sx={{
                                alignItems: 'center',
                              }}
                            >
                              <span>
                                {getSuragelDefaultAbilityName(
                                  editedData.raceName
                                )}
                              </span>
                              <Chip
                                label='Padrão'
                                size='small'
                                sx={{ fontSize: '0.7rem', height: '20px' }}
                              />
                            </Stack>
                          </MenuItem>
                          {SURAGEL_ALTERNATIVE_ABILITIES.map((ability) => (
                            <MenuItem key={ability.name} value={ability.name}>
                              <Stack
                                direction='row'
                                spacing={1}
                                sx={{
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  width: '100%',
                                }}
                              >
                                <span>{ability.name}</span>
                                <Stack direction='row' spacing={0.5}>
                                  <Chip
                                    label={ability.plano}
                                    size='small'
                                    color='secondary'
                                    sx={{ fontSize: '0.65rem', height: '18px' }}
                                  />
                                  <Chip
                                    label='Deuses de Arton'
                                    size='small'
                                    color='primary'
                                    sx={{ fontSize: '0.65rem', height: '18px' }}
                                  />
                                </Stack>
                              </Stack>
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    )}

                  {/* Escolha embutida da herança (habilidade élfica de
                      Nivenciuén, forma selvagem de Arbória/Chacina). Sem isto a
                      escolha seria sorteada e não teria como ser trocada. */}
                  {editedData.raceName.startsWith('Suraggel') &&
                    userSupplements.includes(
                      SupplementId.TORMENTA20_DEUSES_ARTON
                    ) &&
                    suragelAbilityChoiceAction && (
                      <FormControl fullWidth>
                        <InputLabel>
                          Escolha de {editedData.suragelAbility}
                        </InputLabel>
                        <Select
                          value={editedData.suragelAbilityChoice || ''}
                          label={`Escolha de ${editedData.suragelAbility}`}
                          onChange={(e) =>
                            setEditedData({
                              ...editedData,
                              suragelAbilityChoice: e.target.value || undefined,
                            })
                          }
                        >
                          {suragelAbilityChoiceAction.options.map((option) => (
                            <MenuItem key={option.name} value={option.name}>
                              {option.name}
                            </MenuItem>
                          ))}
                        </Select>
                        <FormHelperText>
                          {editedData.suragelAbilityChoice
                            ? suragelAbilityChoiceAction.options.find(
                                (option) =>
                                  option.name ===
                                  editedData.suragelAbilityChoice
                              )?.text
                            : 'Sem escolha, uma opção é sorteada.'}
                        </FormHelperText>
                      </FormControl>
                    )}

                  {/* Duende Customization - Only show for Duende race */}
                  {editedData.raceName === 'Duende' && (
                    <>
                      <FormControl fullWidth>
                        <InputLabel>Natureza</InputLabel>
                        <Select
                          value={editedData.duendeNature || 'animal'}
                          label='Natureza'
                          onChange={(e) =>
                            setEditedData({
                              ...editedData,
                              duendeNature: e.target.value as string,
                            })
                          }
                        >
                          {DUENDE_NATURE_NAMES.map((natureId) => (
                            <MenuItem key={natureId} value={natureId}>
                              {DUENDE_NATURES[natureId].displayName}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>

                      <FormControl fullWidth>
                        <InputLabel>Tamanho</InputLabel>
                        <Select
                          value={editedData.raceSizeCategory || 'medio'}
                          label='Tamanho'
                          onChange={(e) =>
                            setEditedData({
                              ...editedData,
                              raceSizeCategory: e.target.value as string,
                            })
                          }
                        >
                          {DUENDE_SIZE_NAMES.map((sizeId) => (
                            <MenuItem key={sizeId} value={sizeId}>
                              {DUENDE_SIZES[sizeId].displayName}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>

                      {/* Dons - Atributos +1 (2 atributos, +1 extra se Animal) */}
                      {(() => {
                        const dons = editedData.duendeBonusAttributes || [];
                        const bonusAttr1 = dons[0] ?? Atributo.FORCA;
                        const bonusAttr2 = dons[1] ?? Atributo.DESTREZA;
                        const bonusAttr3 = dons[2] ?? Atributo.CONSTITUICAO;
                        const isAnimal = editedData.duendeNature === 'animal';
                        const updateDon = (idx: number, attr: Atributo) => {
                          const next = [bonusAttr1, bonusAttr2, bonusAttr3];
                          next[idx] = attr;
                          const trimmed = isAnimal ? next : next.slice(0, 2);
                          setEditedData({
                            ...editedData,
                            duendeBonusAttributes: trimmed,
                          });
                        };
                        return (
                          <Box>
                            <Typography
                              variant='subtitle2'
                              sx={{
                                fontWeight: 'bold',
                                mb: 1,
                              }}
                            >
                              Dons (+1 em dois atributos diferentes
                              {isAnimal ? ' + 1 da Natureza Animal' : ''})
                            </Typography>
                            <Stack
                              direction='row'
                              spacing={2}
                              useFlexGap
                              sx={{
                                flexWrap: 'wrap',
                              }}
                            >
                              <FormControl sx={{ minWidth: 150 }}>
                                <InputLabel>Atributo 1</InputLabel>
                                <Select
                                  value={bonusAttr1}
                                  label='Atributo 1'
                                  onChange={(e) =>
                                    updateDon(0, e.target.value as Atributo)
                                  }
                                >
                                  {Object.values(Atributo).map((attr) => (
                                    <MenuItem key={attr} value={attr}>
                                      {attr}
                                    </MenuItem>
                                  ))}
                                </Select>
                              </FormControl>
                              <FormControl
                                sx={{ minWidth: 150 }}
                                error={bonusAttr1 === bonusAttr2}
                              >
                                <InputLabel>Atributo 2</InputLabel>
                                <Select
                                  value={bonusAttr2}
                                  label='Atributo 2'
                                  onChange={(e) =>
                                    updateDon(1, e.target.value as Atributo)
                                  }
                                >
                                  {Object.values(Atributo).map((attr) => (
                                    <MenuItem key={attr} value={attr}>
                                      {attr}
                                    </MenuItem>
                                  ))}
                                </Select>
                                {bonusAttr1 === bonusAttr2 && (
                                  <FormHelperText>
                                    Deve ser diferente do Atributo 1
                                  </FormHelperText>
                                )}
                              </FormControl>
                              {isAnimal && (
                                <FormControl sx={{ minWidth: 150 }}>
                                  <InputLabel>Natureza Animal (+1)</InputLabel>
                                  <Select
                                    value={bonusAttr3}
                                    label='Natureza Animal (+1)'
                                    onChange={(e) =>
                                      updateDon(2, e.target.value as Atributo)
                                    }
                                  >
                                    {Object.values(Atributo).map((attr) => (
                                      <MenuItem key={attr} value={attr}>
                                        {attr}
                                      </MenuItem>
                                    ))}
                                  </Select>
                                </FormControl>
                              )}
                            </Stack>
                          </Box>
                        );
                      })()}

                      {/* Presentes - escolha 3 dos 14 */}
                      <FormControl
                        fullWidth
                        error={(editedData.duendePresentes || []).length !== 3}
                      >
                        <InputLabel>
                          Presentes de Magia e do Caos (escolha 3)
                        </InputLabel>
                        <Select
                          multiple
                          value={editedData.duendePresentes || []}
                          input={
                            <OutlinedInput label='Presentes de Magia e do Caos (escolha 3)' />
                          }
                          onChange={(e) => {
                            const value = e.target.value as string[];
                            if (value.length <= 3) {
                              setEditedData({
                                ...editedData,
                                duendePresentes: value,
                              });
                            }
                          }}
                          renderValue={(selected) => (
                            <Box
                              sx={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: 0.5,
                              }}
                            >
                              {(selected as string[]).map((value) => (
                                <Chip
                                  key={value}
                                  label={
                                    DUENDE_PRESENTES[value]?.ability.name ||
                                    value
                                  }
                                  size='small'
                                />
                              ))}
                            </Box>
                          )}
                        >
                          {DUENDE_PRESENTE_NAMES.map((id) => {
                            const presente = DUENDE_PRESENTES[id];
                            const selectedPresentes =
                              editedData.duendePresentes || [];
                            return (
                              <MenuItem
                                key={id}
                                value={id}
                                disabled={
                                  selectedPresentes.length >= 3 &&
                                  !selectedPresentes.includes(id)
                                }
                              >
                                <Checkbox
                                  checked={selectedPresentes.includes(id)}
                                />
                                <ListItemText primary={presente.ability.name} />
                              </MenuItem>
                            );
                          })}
                        </Select>
                        <FormHelperText>
                          {(editedData.duendePresentes || []).length}/3
                          selecionados
                        </FormHelperText>
                      </FormControl>

                      {/* Tabu - perícia com -5 */}
                      <FormControl fullWidth>
                        <InputLabel>Tabu (-5 em perícia)</InputLabel>
                        <Select
                          value={editedData.duendeTabuSkill || Skill.DIPLOMACIA}
                          label='Tabu (-5 em perícia)'
                          onChange={(e) =>
                            setEditedData({
                              ...editedData,
                              duendeTabuSkill: e.target.value as string,
                            })
                          }
                        >
                          {DUENDE_TABU_SKILLS.map((skill) => (
                            <MenuItem key={skill} value={skill}>
                              {skill}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </>
                  )}

                  {/* Race Fixed Attributes - Always show if race has fixed attributes */}
                  {fixedAttributes.length > 0 && anyAttributeCount === 0 && (
                    <Box
                      sx={{
                        p: 2,
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 1,
                        bgcolor: 'background.default',
                      }}
                    >
                      <Typography variant='subtitle2' sx={{ mb: 1 }}>
                        Modificadores de Atributos da Raça
                      </Typography>
                      <Typography
                        variant='body2'
                        sx={{ color: 'text.secondary' }}
                      >
                        {fixedAttributes.map((attr, idx) => (
                          <span key={`${attr.attr}-${attr.mod}`}>
                            {attr.attr} {attr.mod >= 0 ? '+' : ''}
                            {attr.mod}
                            {idx < fixedAttributes.length - 1 ? ', ' : ''}
                          </span>
                        ))}
                      </Typography>
                    </Box>
                  )}

                  {/* Raças Abertas: a variante é sintética e não está no
                      catálogo, então o seletor de variantes abaixo fica de fora
                      (nenhuma das opções corresponde à distribuição em uso). */}
                  {editedData.selectedAttributeVariant?.openRace && (
                    <Alert severity='info'>
                      Esta ficha usa <strong>Raças Abertas</strong> (regra
                      opcional de <em>Heróis de Arton</em>): os modificadores da
                      raça foram distribuídos livremente e podem ser
                      reatribuídos abaixo.
                    </Alert>
                  )}

                  {/* Race Attribute Variant Selector */}
                  {!editedData.selectedAttributeVariant?.openRace &&
                    selectedRace?.attributeVariants &&
                    selectedRace.attributeVariants.length > 1 && (
                      <Box
                        sx={{
                          p: 2,
                          border: '1px solid',
                          borderColor: 'divider',
                          borderRadius: 1,
                        }}
                      >
                        <Typography variant='subtitle2' sx={{ mb: 1 }}>
                          Variante de Atributos
                        </Typography>
                        <RadioGroup
                          value={
                            editedData.selectedAttributeVariant?.label || ''
                          }
                          onChange={(e) => {
                            const variant =
                              selectedRace.attributeVariants!.find(
                                (v) => v.label === e.target.value
                              );
                            if (variant) {
                              setEditedData((prev) => ({
                                ...prev,
                                selectedAttributeVariant: variant,
                                raceAttributeChoices: [],
                              }));
                            }
                          }}
                        >
                          {selectedRace.attributeVariants.map((variant) => (
                            <FormControlLabel
                              key={variant.label}
                              value={variant.label}
                              control={<Radio />}
                              label={variant.label}
                            />
                          ))}
                        </RadioGroup>
                      </Box>
                    )}

                  {/* Race Attribute Selection - Show if race has 'any' attributes */}
                  {anyAttributeCount > 0 && (
                    <Box
                      sx={{
                        p: 2,
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 1,
                      }}
                    >
                      <Typography variant='subtitle2' sx={{ mb: 1 }}>
                        Atributos da Raça
                      </Typography>
                      <Typography
                        variant='body2'
                        sx={{ mb: 2, color: 'text.secondary' }}
                      >
                        {fixedAttributes.length > 0 && (
                          <>
                            Fixo:{' '}
                            {fixedAttributes.map((attr, idx) => (
                              <span key={`${attr.attr}-${attr.mod}`}>
                                {attr.attr} {attr.mod >= 0 ? '+' : ''}
                                {attr.mod}
                                {idx < fixedAttributes.length - 1 ? ', ' : ''}
                              </span>
                            ))}
                            <br />
                          </>
                        )}
                        Escolha {anyAttributeCount} atributo
                        {anyAttributeCount > 1 ? 's' : ''}
                        {fixedAttributeNames.length > 0 ? ' diferente' : ''}
                        {anyAttributeCount > 1 && fixedAttributeNames.length > 0
                          ? 's'
                          : ''}{' '}
                        para receber +
                        {raceAttributes.find((a) => a.attr === 'any')?.mod || 1}
                        :
                      </Typography>
                      <FormGroup>
                        <Stack
                          direction='row'
                          sx={{
                            flexWrap: 'wrap',
                            gap: 1,
                          }}
                        >
                          {availableAttributes.map((atributo) => {
                            const isSelected =
                              editedData.raceAttributeChoices.includes(
                                atributo
                              );
                            const isDisabled =
                              !isSelected &&
                              editedData.raceAttributeChoices.length >=
                                anyAttributeCount;
                            return (
                              <FormControlLabel
                                key={atributo}
                                control={
                                  <Checkbox
                                    checked={isSelected}
                                    onChange={() =>
                                      handleRaceAttributeSelection(atributo)
                                    }
                                    disabled={isDisabled}
                                  />
                                }
                                label={atributo}
                              />
                            );
                          })}
                        </Stack>
                      </FormGroup>
                      {editedData.raceAttributeChoices.length <
                        anyAttributeCount && (
                        <Typography
                          variant='caption'
                          sx={{
                            mt: 1,
                            display: 'block',
                            color: 'warning.main',
                          }}
                        >
                          Selecione{' '}
                          {anyAttributeCount -
                            editedData.raceAttributeChoices.length}{' '}
                          atributo
                          {anyAttributeCount -
                            editedData.raceAttributeChoices.length >
                          1
                            ? 's'
                            : ''}{' '}
                          ainda
                        </Typography>
                      )}
                    </Box>
                  )}

                  {sheetIsMulticlass ? (
                    <>
                      <TextField
                        label='Classe'
                        value={getMulticlassDisplayName(sheet)}
                        disabled
                        fullWidth
                      />
                      <Alert severity='info' sx={{ mt: 1 }}>
                        Não é possível alterar as classes de uma ficha
                        multiclasse. Use o sistema de Subir Nível para gerenciar
                        classes.
                      </Alert>
                    </>
                  ) : (
                    <FormControl fullWidth>
                      <InputLabel>Classe</InputLabel>
                      <Select
                        value={editedData.className}
                        label='Classe'
                        onChange={(e) =>
                          setEditedData({
                            ...editedData,
                            className: e.target.value,
                          })
                        }
                      >
                        {CLASSES_WITH_INFO.map((cls) => (
                          <MenuItem key={cls.name} value={cls.name}>
                            <Box
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                width: '100%',
                              }}
                            >
                              <span>{cls.name}</span>
                              {cls.supplementId !==
                                SupplementId.TORMENTA20_CORE && (
                                <Chip
                                  label={cls.supplementName}
                                  size='small'
                                  sx={{
                                    height: '20px',
                                    fontSize: '0.7rem',
                                    ml: 'auto',
                                  }}
                                  color='primary'
                                />
                              )}
                            </Box>
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  {/* Variante de classe por divindade (Deuses de Arton):
                      "Paladino de Marah" troca Golpe Divino por Mensagem de Paz.
                      Só a habilidade é editável aqui — as perícias iniciais já
                      foram gravadas na criação. */}
                  {deityClassVariant?.alternativeAbility && (
                    <FormControl fullWidth>
                      <InputLabel>
                        Habilidade de {deityClassVariant.className} de{' '}
                        {deityClassVariant.deity}
                      </InputLabel>
                      <Select
                        value={editedData.deityClassAbility || ''}
                        label={`Habilidade de ${deityClassVariant.className} de ${deityClassVariant.deity}`}
                        onChange={(e) =>
                          setEditedData({
                            ...editedData,
                            deityClassAbility: e.target.value || undefined,
                          })
                        }
                      >
                        <MenuItem value=''>
                          <Stack
                            direction='row'
                            spacing={1}
                            sx={{ alignItems: 'center' }}
                          >
                            <span>
                              {deityClassVariant.alternativeAbility.replaces}
                            </span>
                            <Chip
                              label='Padrão'
                              size='small'
                              sx={{ fontSize: '0.7rem', height: '20px' }}
                            />
                          </Stack>
                        </MenuItem>
                        <MenuItem
                          value={
                            deityClassVariant.alternativeAbility.ability.name
                          }
                        >
                          <Stack
                            direction='row'
                            spacing={1}
                            sx={{ alignItems: 'center' }}
                          >
                            <span>
                              {
                                deityClassVariant.alternativeAbility.ability
                                  .name
                              }
                            </span>
                            <Chip
                              label='Deuses de Arton'
                              size='small'
                              color='primary'
                              sx={{ fontSize: '0.65rem', height: '18px' }}
                            />
                          </Stack>
                        </MenuItem>
                      </Select>
                    </FormControl>
                  )}

                  <FormControl fullWidth>
                    <InputLabel>Origem</InputLabel>
                    <Select
                      value={editedData.originName}
                      label='Origem'
                      onChange={(e) =>
                        setEditedData({
                          ...editedData,
                          originName: e.target.value,
                        })
                      }
                    >
                      <MenuItem value=''>Nenhuma</MenuItem>
                      {ORIGINS_WITH_INFO.map((origin) => (
                        <MenuItem key={origin.name} value={origin.name}>
                          <Stack
                            direction='row'
                            spacing={1}
                            sx={{
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              width: '100%',
                            }}
                          >
                            <span>{origin.name}</span>
                            {origin.supplementId !==
                              SupplementId.TORMENTA20_CORE && (
                              <Chip
                                label={origin.supplementName}
                                size='small'
                                color='secondary'
                                sx={{ fontSize: '0.7rem', height: '20px' }}
                              />
                            )}
                          </Stack>
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl fullWidth>
                    <InputLabel>Divindade</InputLabel>
                    <Select
                      value={editedData.deityName}
                      label='Divindade'
                      onChange={(e) =>
                        setEditedData({
                          ...editedData,
                          deityName: e.target.value,
                        })
                      }
                    >
                      <MenuItem value=''>Nenhuma</MenuItem>
                      {DIVINDADES_DISPONIVEIS.map((deity: Divindade) => (
                        <MenuItem key={deity.name} value={deity.name}>
                          <Stack
                            direction='row'
                            spacing={1}
                            sx={{ alignItems: 'center' }}
                          >
                            <span>{deity.name}</span>
                            {deity.statusDivino !== undefined && (
                              <Chip
                                label={`Deus menor · Status ${deity.statusDivino}`}
                                size='small'
                                color='secondary'
                                sx={{ height: 20, fontSize: '0.75rem' }}
                              />
                            )}
                          </Stack>
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  {/* Devoção Dupla. Fica editável em fichas que JÁ usam a
                      regra mesmo sem o suplemento ativo — senão o usuário
                      ficaria preso a uma segunda divindade que não consegue
                      remover. */}
                  {!!editedData.deityName &&
                    (dualDevotionAvailable ||
                      !!sheet.devoto?.divindadeSecundaria) && (
                      <>
                        {!!sheet.devoto?.fundamentalista && (
                          <Typography
                            variant='caption'
                            sx={{ color: 'warning.main' }}
                          >
                            Fundamentalista não pode ter devoção dupla: escolher
                            uma segunda divindade remove essa marca.
                          </Typography>
                        )}
                        <FormControl fullWidth>
                          <InputLabel>Segunda divindade</InputLabel>
                          <Select
                            value={editedData.secondaryDeityName}
                            label='Segunda divindade'
                            onChange={(e) =>
                              setEditedData({
                                ...editedData,
                                secondaryDeityName: e.target.value,
                                // Re-resolve o sincretismo pelo par novo; não
                                // achar nenhum é um estado válido.
                                sincretismoName:
                                  findSincretismoByPair(
                                    editedData.deityName,
                                    e.target.value
                                  )?.name || '',
                              })
                            }
                          >
                            <MenuItem value=''>
                              Nenhuma (devoção simples)
                            </MenuItem>
                            {DIVINDADES_DISPONIVEIS.filter(
                              (deity: Divindade) =>
                                deity.name !== editedData.deityName
                            ).map((deity: Divindade) => (
                              <MenuItem key={deity.name} value={deity.name}>
                                {deity.name}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>

                        {!!editedData.secondaryDeityName && (
                          <FormControl fullWidth>
                            <InputLabel>Sincretismo</InputLabel>
                            <Select
                              value={editedData.sincretismoName}
                              label='Sincretismo'
                              onChange={(e) => {
                                const chosen = sincretismos.find(
                                  (item) => item.name === e.target.value
                                );
                                setEditedData({
                                  ...editedData,
                                  sincretismoName: e.target.value,
                                  // O outro sentido: escolher o sincretismo
                                  // preenche as duas divindades.
                                  ...(chosen
                                    ? {
                                        deityName: chosen.deities[0],
                                        secondaryDeityName: chosen.deities[1],
                                      }
                                    : {}),
                                });
                              }}
                            >
                              <MenuItem value=''>Sincretismo próprio</MenuItem>
                              {sincretismos.map((item) => (
                                <MenuItem key={item.name} value={item.name}>
                                  {item.name}
                                </MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                        )}
                      </>
                    )}
                </Stack>
              </AccordionDetails>
            </Accordion>

            {/* Accordion 2: Atributos */}
            <Accordion
              expanded={expandedAccordions.includes('atributos')}
              onChange={() => handleAccordionChange('atributos')}
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography
                  variant='subtitle1'
                  sx={{
                    fontWeight: 'medium',
                  }}
                >
                  Atributos
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={2}>
                  <Typography variant='body2' sx={{ mb: 1 }}>
                    Ajuste os modificadores dos atributos. O valor será definido
                    automaticamente.
                  </Typography>
                  {Object.values(Atributo).map((atributo) => (
                    <Stack
                      key={atributo}
                      direction='row'
                      spacing={2}
                      sx={{
                        alignItems: 'center',
                      }}
                    >
                      <Box sx={{ minWidth: '120px' }}>
                        <Typography variant='body2'>{atributo}:</Typography>
                      </Box>
                      <TextField
                        size='small'
                        value={attributeInputValues[atributo]}
                        onChange={(e) =>
                          handleAttributeInputChange(atributo, e.target.value)
                        }
                        sx={{ width: '80px' }}
                      />
                    </Stack>
                  ))}

                  {hasLinhagemRubra && (
                    <FormControl fullWidth>
                      <InputLabel id='linhagem-rubra-atributo-label'>
                        Linhagem Rubra: atributo perdido
                      </InputLabel>
                      <Select
                        labelId='linhagem-rubra-atributo-label'
                        label='Linhagem Rubra: atributo perdido'
                        value={editedData.linhagemRubraAtributo ?? ''}
                        onChange={(e) =>
                          setEditedData({
                            ...editedData,
                            linhagemRubraAtributo:
                              (e.target.value as Atributo) || undefined,
                          })
                        }
                      >
                        <MenuItem value=''>
                          <em>Automático (o maior, exceto Carisma)</em>
                        </MenuItem>
                        {Object.values(Atributo).map((attr) => (
                          <MenuItem key={attr} value={attr}>
                            {attr}
                          </MenuItem>
                        ))}
                      </Select>
                      <FormHelperText>
                        Atributo que perde pontos por poderes da Tormenta no
                        lugar de Carisma.
                      </FormHelperText>
                    </FormControl>
                  )}
                </Stack>
              </AccordionDetails>
            </Accordion>

            {/* Accordion 3: PV e PM */}
            <Accordion
              expanded={expandedAccordions.includes('pv-pm')}
              onChange={() => handleAccordionChange('pv-pm')}
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography
                  variant='subtitle1'
                  sx={{
                    fontWeight: 'medium',
                  }}
                >
                  Pontos de Vida e Mana
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={2}>
                  <Typography
                    variant='body2'
                    sx={{ mb: 1, color: 'text.secondary' }}
                  >
                    Customize os valores de PV e PM por nível. Deixe vazio para
                    usar o padrão da classe.
                  </Typography>
                  <NumberField
                    fullWidth
                    label='PV por Nível (após 1º nível)'
                    value={editedData.customPVPerLevel ?? null}
                    placeholder={
                      CLASSES.find(
                        (c) => c.name === editedData.className
                      )?.addpv?.toString() || '0'
                    }
                    onValueChange={(v) => {
                      setEditedData({
                        ...editedData,
                        customPVPerLevel: v === null ? undefined : v,
                      });
                    }}
                    helperText={`Padrão da classe ${editedData.className}: ${
                      CLASSES.find((c) => c.name === editedData.className)
                        ?.addpv || 0
                    }`}
                    min={0}
                    max={50}
                  />

                  <NumberField
                    fullWidth
                    label='PM por Nível (após 1º nível)'
                    value={editedData.customPMPerLevel ?? null}
                    placeholder={
                      CLASSES.find(
                        (c) => c.name === editedData.className
                      )?.addpm?.toString() || '0'
                    }
                    onValueChange={(v) => {
                      setEditedData({
                        ...editedData,
                        customPMPerLevel: v === null ? undefined : v,
                      });
                    }}
                    helperText={`Padrão da classe ${editedData.className}: ${
                      CLASSES.find((c) => c.name === editedData.className)
                        ?.addpm || 0
                    }`}
                    min={0}
                    max={50}
                  />

                  <NumberField
                    fullWidth
                    label='Bônus de PV'
                    value={editedData.bonusPV}
                    onValueChange={(v) =>
                      setEditedData({
                        ...editedData,
                        bonusPV: v ?? 0,
                      })
                    }
                    helperText='Bônus fixo adicionado ao PV total'
                    min={-100}
                    max={500}
                  />

                  <NumberField
                    fullWidth
                    label='Bônus de PM'
                    value={editedData.bonusPM}
                    onValueChange={(v) =>
                      setEditedData({
                        ...editedData,
                        bonusPM: v ?? 0,
                      })
                    }
                    helperText='Bônus fixo adicionado ao PM total'
                    min={-100}
                    max={500}
                  />

                  {canEditTradicaoPerdidaPm && (
                    <FormControl fullWidth>
                      <InputLabel id='tradicao-perdida-pm-label'>
                        Atributo de PM
                      </InputLabel>
                      <Select
                        labelId='tradicao-perdida-pm-label'
                        label='Atributo de PM'
                        value={editedData.tradicaoPerdidaPmAttribute ?? ''}
                        onChange={(e) =>
                          setEditedData({
                            ...editedData,
                            tradicaoPerdidaPmAttribute:
                              (e.target.value as Atributo) || undefined,
                          })
                        }
                      >
                        <MenuItem value=''>
                          <em>Padrão (atributo da classe)</em>
                        </MenuItem>
                        {Object.values(Atributo).map((attr) => (
                          <MenuItem key={attr} value={attr}>
                            {attr}
                          </MenuItem>
                        ))}
                      </Select>
                      <FormHelperText>
                        Substitui o atributo da classe no cálculo do total de
                        PM. Ignorado se &quot;PM Máximo Manual&quot; estiver
                        definido.
                      </FormHelperText>
                    </FormControl>
                  )}

                  <Divider sx={{ my: 2 }} />

                  <Typography
                    variant='body2'
                    sx={{ mb: 1, color: 'text.secondary' }}
                  >
                    PV/PM Máximo Manual (sobrescreve o cálculo automático). Use
                    para ajustar o valor final exibido na ficha.
                  </Typography>

                  <NumberField
                    fullWidth
                    label='PV Máximo Manual'
                    value={editedData.manualMaxPV ?? null}
                    onValueChange={(v) => {
                      setEditedData({
                        ...editedData,
                        manualMaxPV: v === null ? undefined : v,
                      });
                    }}
                    helperText='Se definido, substitui o valor calculado de PV'
                    min={1}
                    max={9999}
                  />

                  <NumberField
                    fullWidth
                    label='PM Máximo Manual'
                    value={editedData.manualMaxPM ?? null}
                    onValueChange={(v) => {
                      setEditedData({
                        ...editedData,
                        manualMaxPM: v === null ? undefined : v,
                      });
                    }}
                    helperText='Se definido, substitui o valor calculado de PM'
                    min={0}
                    max={9999}
                  />

                  {/* Preview de Cálculo de PV/PM */}
                  <Box
                    sx={{
                      mt: 2,
                      p: 2,
                      bgcolor: 'background.default',
                      borderRadius: 1,
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    <Typography
                      variant='subtitle2'
                      sx={{ mb: 1, fontWeight: 'bold' }}
                    >
                      📊 Preview do Cálculo
                    </Typography>

                    {/* PV Calculation */}
                    <Stack spacing={0.5} sx={{ mb: 2 }}>
                      <Typography variant='body2' sx={{ fontWeight: 'medium' }}>
                        PV Total: {calculatePVPreview()}
                      </Typography>
                      <Typography
                        variant='caption'
                        sx={{
                          color: 'text.secondary',
                          fontFamily: 'monospace',
                          wordBreak: 'break-word',
                          whiteSpace: 'pre-line',
                        }}
                      >
                        {getPVCalculationFormula()}
                      </Typography>
                    </Stack>

                    {/* PM Calculation */}
                    <Stack spacing={0.5}>
                      <Typography variant='body2' sx={{ fontWeight: 'medium' }}>
                        PM Total: {calculatePMPreview()}
                      </Typography>
                      <Typography
                        variant='caption'
                        sx={{
                          color: 'text.secondary',
                          fontFamily: 'monospace',
                          wordBreak: 'break-word',
                          whiteSpace: 'pre-line',
                        }}
                      >
                        {getPMCalculationFormula()}
                      </Typography>
                    </Stack>
                  </Box>
                </Stack>
              </AccordionDetails>
            </Accordion>
          </Stack>

          <Stack direction='row' spacing={2} sx={{ mt: 4 }}>
            <Button
              fullWidth
              variant='contained'
              onClick={handleSave}
              disabled={
                // A faixa etária exige um número MÍNIMO de complicações de
                // idade; salvar no meio da escolha deixaria a ficha sem os
                // efeitos que pagam pelos níveis extras. Comparação por `<`, e
                // não por `!==`: uma ficha que já traz mais complicações que o
                // exigido (homebrew, dados antigos) não tem por que travar.
                editedData.ageComplications.length < requiredAgeComplications ||
                agePowerIncomplete ||
                (editedData.raceName === 'Moreau' &&
                  editedData.raceHeritage === 'Coruja' &&
                  !editedData.moreauSapienciaSpell) ||
                // Só valida a config do Duende quando ela foi de fato editada.
                // Uma ficha de Duende não editada (inclusive legada, sem os Dons
                // persistidos) permanece sempre salvável — e, por estar inalterada,
                // handleSave não re-customiza nem mexe nos atributos.
                (editedData.raceName === 'Duende' &&
                  isDuendeConfigChanged(editedData, sheet) &&
                  (() => {
                    const dons = editedData.duendeBonusAttributes || [];
                    const presentes = editedData.duendePresentes || [];
                    return (
                      !dons[0] ||
                      !dons[1] ||
                      dons[0] === dons[1] ||
                      presentes.length !== 3
                    );
                  })())
              }
            >
              Salvar
            </Button>
            <Button fullWidth variant='outlined' onClick={handleCancel}>
              Cancelar
            </Button>
          </Stack>
        </Box>
      </Drawer>
      {/* OriginEditDrawer for benefit selection */}
      {pendingOrigin && (
        <OriginEditDrawer
          open={originEditDrawerOpen}
          onClose={() => {
            setOriginEditDrawerOpen(false);
            setPendingOrigin(null);
            setPendingUpdates({});
          }}
          origin={pendingOrigin}
          sheet={sheet}
          onSave={handleOriginBenefitsSave}
        />
      )}
      {/* DeityPowerEditDrawer for deity power selection */}
      {pendingDeity && (
        <DeityPowerEditDrawer
          open={deityEditDrawerOpen}
          onClose={() => {
            setDeityEditDrawerOpen(false);
            setPendingDeity(null);
            setPendingUpdates({});
          }}
          deity={pendingDeity}
          secondaryDeityName={
            editedData.secondaryDeityName !== pendingDeity.name
              ? editedData.secondaryDeityName
              : undefined
          }
          sheet={sheet}
          onSave={handleDeityPowersSave}
        />
      )}
      {/* LevelUpWizard for leveling up with manual picks */}
      <LevelUpWizardModal
        open={levelUpWizardOpen}
        initialSheet={sheet}
        targetLevel={sheet.nivel + 1}
        supplements={userSupplements}
        onConfirm={handleLevelUpConfirm}
        onCancel={() => setLevelUpWizardOpen(false)}
      />
      <RevertLevelDialog
        open={revertLevelOpen}
        summary={revertLevelSummary}
        onConfirm={handleRevertLevelConfirm}
        onCancel={() => setRevertLevelOpen(false)}
      />
    </>
  );
};

export default SheetInfoEditDrawer;

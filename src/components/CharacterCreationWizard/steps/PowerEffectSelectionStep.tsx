import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Typography,
  Alert,
  Button,
  Chip,
  Stack,
  FormControl,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Radio,
  RadioGroup,
  Divider,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  TextField,
  InputAdornment,
  Paper,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SearchIcon from '@mui/icons-material/Search';
import Race from '@/interfaces/Race';
import { ClassDescription, ClassPower } from '@/interfaces/Class';
import Origin from '@/interfaces/Origin';
import CharacterSheet from '@/interfaces/CharacterSheet';
import {
  PowerSelectionRequirement,
  ManualPowerSelections,
  SelectionOptions,
  SuperiorItemGroup,
} from '@/interfaces/PowerSelections';
import { GeneralPower } from '@/interfaces/Poderes';
import { Spell } from '@/interfaces/Spells';
import { GolpePessoalBuild } from '@/data/systems/tormenta20/golpePessoal';
import GolpePessoalBuilder from '@/components/SheetResult/EditDrawers/GolpePessoalBuilder';
import Divindade from '@/interfaces/Divindade';
import {
  clampPickToOptions,
  getPowerSelectionRequirements,
  getChosenOptionNestedRequirements,
  getOptionBranchSelectionKeys,
  getFilteredAvailableOptions,
  getGrantedPowerRequirements,
  resolveLearnSkillRemainingPick,
  isRequirementApplicable,
} from '@/functions/powers/manualPowerSelection';
import {
  getIntelligenceSkillsPick,
  getSelectedIntelligenceIncrease,
} from '@/functions/powers/intelligenceIncreaseSkills';
import { getCurrentPlateau } from '@/functions/powers/general';
import { getCreationSpellPath } from '@/functions/wizardRules/creationRequirementSheet';
import { FAMILIARS } from '@/data/systems/tormenta20/familiars';
import { ANIMAL_TOTEMS } from '@/data/systems/tormenta20/animalTotems';
import { getOwnedGeneralPowers, isPowerAvailable } from '@/functions/powers';
import Skill from '@/interfaces/Skills';
import { Atributo } from '@/data/systems/tormenta20/atributos';
import { dataRegistry } from '@/data/registry';
import { SupplementId } from '@/types/supplement.types';
import tormentaPowers from '@/data/systems/tormenta20/powers/tormentaPowers';
import originPowers from '@/data/systems/tormenta20/powers/originPowers';
import MECHANICAL_MARVELS from '@/data/systems/tormenta20/ameacas-de-arton/powers/mechanicalMarvels';
import { normalizeSearch } from '@/functions/stringUtils';
import VersatilSelectionField from './VersatilSelectionField';
import DeformidadeSelectionField from './DeformidadeSelectionField';
import MemoriaPostumaSelectionField from './MemoriaPostumaSelectionField';
import YidishanNaturezaOrganicaSelectionField from './YidishanNaturezaOrganicaSelectionField';
import AlmaLivreSelectionField from './AlmaLivreSelectionField';
import ClassAbilitySelectionField from './ClassAbilitySelectionField';
import MashinSelectionField from './MashinSelectionField';
import AmbicaoHerdadaSelectionField from './AmbicaoHerdadaSelectionField';
import SuperiorItemField from './SuperiorItemField';
import AttributePointsField from './AttributePointsField';
import IntelligenceIncreaseSkillField from './IntelligenceIncreaseSkillField';

interface PowerEffectSelectionStepProps {
  race: Race;
  classe: ClassDescription;
  origin?: Origin;
  deity?: Divindade | null;
  /**
   * Piscina de poderes concedidos (união dos deuses, com Devoção Dupla). Sem
   * ela um poder escolhido da lista da SEGUNDA divindade não seria encontrado
   * aqui, e as escolhas que ele exige nunca apareceriam.
   */
  deityPowerPool?: GeneralPower[];
  selectedDeityPowers?: string[];
  // Each power has its own SelectionOptions keyed by power name
  selections: ManualPowerSelections;
  onChange: (selections: ManualPowerSelections) => void;
  // Optional selected power for level-up wizard
  selectedPower?: ClassPower | GeneralPower;
  powerSource?: 'class' | 'general';
  // Optional actual sheet for better filtering in level-up context
  actualSheet?: CharacterSheet;
  // Optional arcanista subtype for requirement checking
  arcanistaSubtype?: string;
  // Skip race abilities (useful for level-up where race abilities are already applied)
  skipRaceAbilities?: boolean;
  // Only show class abilities for this specific level (useful for level-up)
  classAbilityLevel?: number;
  // Active supplements for power filtering
  supplements?: SupplementId[];
  // Skills already selected in wizard (for requirement checking)
  usedSkills?: Skill[];
  // Modificadores finais dos atributos (já com os raciais). Necessário para
  // requisitos de `pick` dinâmico, como o markTrainedSkills da Especialista.
  // No level-up vem de `actualSheet`; na criação, do assistente.
  attributeModifiers?: Partial<Record<Atributo, number>>;
  // Patamar usado por requisitos `learnSkill` escalados (ex.: Biblioteca
  // Divina). No level-up vem de `actualSheet` (patamar já correto, calculado
  // por padrão); na criação, do nível-alvo escolhido no assistente — a ficha
  // mock usada como fallback (`sheetForFiltering`) sempre teria patamar 1.
  targetPlateau?: number;
}

const PowerEffectSelectionStep: React.FC<PowerEffectSelectionStepProps> = ({
  race,
  classe,
  origin,
  deity,
  deityPowerPool,
  selectedDeityPowers,
  selections,
  onChange,
  selectedPower,
  powerSource,
  actualSheet,
  arcanistaSubtype,
  skipRaceAbilities = false,
  classAbilityLevel,
  supplements = [SupplementId.TORMENTA20_CORE],
  usedSkills = [],
  attributeModifiers,
  targetPlateau,
}) => {
  // Search query state for each requirement (keyed by requirement index)
  const [searchQueries, setSearchQueries] = useState<Record<number, string>>(
    {}
  );

  // Modificadores finais dos atributos. No level-up saem da ficha real; na
  // criação vêm do assistente (a ficha mock abaixo usa placeholders).
  const resolvedAttributeModifiers: Partial<Record<Atributo, number>> =
    attributeModifiers ??
    (actualSheet
      ? (Object.fromEntries(
          Object.entries(actualSheet.atributos).map(([attr, data]) => [
            attr,
            data.value,
          ])
        ) as Partial<Record<Atributo, number>>)
      : {});

  // Nome do poder cujo construtor de Golpe Pessoal está aberto (null = fechado)
  const [golpePessoalDialogPower, setGolpePessoalDialogPower] = useState<
    string | null
  >(null);

  // Helper to update search query for a specific requirement
  const updateSearchQuery = (requirementIndex: number, query: string) => {
    setSearchQueries((prev) => ({
      ...prev,
      [requirementIndex]: query,
    }));
  };

  // Collect all powers that need manual selection
  const allRequirements: Array<{
    powerName: string;
    source: 'race' | 'class' | 'origin';
    requirements: PowerSelectionRequirement[];
  }> = [];

  // Junta os requisitos fixos do poder com os que só existem depois de uma
  // escolha de `chooseFromOptions` (ex.: Herança de Werra → "Duas Armas
  // Exóticas" pede 2 proficiências).
  // Guarda o poder por nome para que a troca de ramo de um `chooseFromOptions`
  // consiga zerar as respostas do ramo anterior (ver `handleSelection`).
  const powersByName = new Map<
    string,
    Parameters<typeof getPowerSelectionRequirements>[0]
  >();

  const collectRequirements = (
    powerOrAbility: Parameters<typeof getPowerSelectionRequirements>[0],
    source: 'race' | 'class' | 'origin'
  ) => {
    const reqs = getPowerSelectionRequirements(powerOrAbility);
    const nested = getChosenOptionNestedRequirements(
      powerOrAbility,
      selections[powerOrAbility.name]
    );
    const requirements = [...(reqs?.requirements ?? []), ...nested];
    if (requirements.length === 0) return;
    powersByName.set(powerOrAbility.name, powerOrAbility);
    allRequirements.push({
      powerName: powerOrAbility.name,
      source,
      requirements,
    });
  };

  // Check selected power first (for level-up wizard)
  if (selectedPower) {
    // Map to existing source types
    collectRequirements(
      selectedPower,
      powerSource === 'general' ? 'origin' : 'class'
    );
  }

  // Check race abilities (skip during level-up since they're already applied at level 1)
  if (!skipRaceAbilities) {
    race.abilities.forEach((ability) => collectRequirements(ability, 'race'));
  }

  // Check class abilities: use originalAbilities for level-up (has all levels), or abilities for initial creation
  const allClassAbilities = classe.originalAbilities || classe.abilities || [];
  const classAbilitiesToCheck = classAbilityLevel
    ? allClassAbilities.filter((ability) => ability.nivel === classAbilityLevel)
    : (classe.abilities || []).filter((ability) => ability.nivel <= 1);

  classAbilitiesToCheck?.forEach((ability) =>
    collectRequirements(ability, 'class')
  );

  // Check origin powers (if exists)
  if (origin) {
    // Get origin powers - for regional origins this will be all of them
    const originBenefits = origin.getPowersAndSkills
      ? origin.getPowersAndSkills([], origin, true)
      : { powers: { origin: [], general: [] }, skills: [] };

    // Check origin-specific powers
    originBenefits.powers.origin.forEach((power) =>
      collectRequirements(power, 'origin')
    );
  }

  // Check deity granted powers (if selected)
  if (deity && selectedDeityPowers && selectedDeityPowers.length > 0) {
    const deityPowers = (deityPowerPool ?? deity.poderes).filter((p) =>
      selectedDeityPowers.includes(p.name)
    );
    // Use 'origin' as source type for deity powers (closest match)
    deityPowers.forEach((power) => collectRequirements(power, 'origin'));
  }

  // Use actual sheet if provided, otherwise create mock sheet
  const creationSpellPath = useMemo(
    () => (actualSheet ? undefined : getCreationSpellPath(classe)),
    [actualSheet, classe]
  );
  const sheetForFiltering =
    actualSheet ||
    ({
      skills: usedSkills,
      completeSkills: usedSkills,
      classe: {
        name: classe.name,
        subname: arcanistaSubtype,
        proficiencias: classe.proficiencias || [],
        abilities: classe.abilities || [],
        // Necessário para filtrar poderes de classe (ex.: origem "Futura Lenda")
        powers: classe.powers || [],
        spellPath: creationSpellPath,
        // Necessário para o `isClassOrVariantOf` excluir também a classe base
        // quando o personagem é de uma variante (ex.: Duelista → Bucaneiro)
        isVariant: classe.isVariant,
        baseClassName: classe.baseClassName,
      },
      raca: race,
      generalPowers: [],
      classPowers: [],
      origin: undefined,
      spells: [],
      nivel: 1,
      // Modificadores finais reais (base + raciais). Antes eram valores fixos,
      // o que fazia todo pré-requisito de ATRIBUTO passar de graça — requisitos
      // de poder são expressos em modificador (ex.: "Destreza 2").
      atributos: Object.values(Atributo).reduce(
        (acc, attr) => ({
          ...acc,
          [attr]: { name: attr, value: resolvedAttributeModifiers[attr] ?? 0 },
        }),
        {}
      ),
      sheetActionHistory: [],
      // Poder escolhido no Alma Livre entra na lista da Futura Lenda
      almaLivrePower: selections['Alma Livre']?.almaLivrePower,
    } as unknown as CharacterSheet);

  // Inteligência antes do aumento — base para as perícias que ele concede.
  const currentIntelligence =
    sheetForFiltering.atributos?.[Atributo.INTELIGENCIA]?.value ?? 0;

  // Auto-select for requirements with a single available option and pick === 1.
  // Covers race abilities like Couraça Rúbea/Disforme (Kaijin) that use
  // `getGeneralPower` with a single fake power: the user shouldn't have to
  // click a radio to confirm the only available choice.
  useEffect(() => {
    const AUTO_SELECTABLE_TYPES = new Set([
      'getGeneralPower',
      'getClassPower',
      'learnSkill',
      'addProficiency',
      'learnSpell',
      'selectWeaponSpecialization',
      'selectFamiliar',
      'selectAnimalTotem',
      // Aumento travado num atributo só (ex.: Visconde → Inteligência).
      'increaseAttribute',
    ]);

    const updates: ManualPowerSelections = {};

    allRequirements.forEach((entry) => {
      entry.requirements.forEach((req) => {
        if (!AUTO_SELECTABLE_TYPES.has(req.type)) return;
        if (req.pick !== 1) return;

        const currentSelections = selections[entry.powerName] || {};
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const options: any[] = getFilteredAvailableOptions(
          req,
          sheetForFiltering,
          supplements
        );

        if (options.length !== 1) return;

        const onlyOption = options[0];

        switch (req.type) {
          case 'getGeneralPower':
          case 'getClassPower': {
            if (currentSelections.powers && currentSelections.powers.length > 0)
              return;
            updates[entry.powerName] = {
              ...currentSelections,
              powers: [onlyOption as GeneralPower],
            };
            break;
          }
          case 'learnSkill': {
            if (currentSelections.skills && currentSelections.skills.length > 0)
              return;
            updates[entry.powerName] = {
              ...currentSelections,
              skills: [onlyOption as string],
            };
            break;
          }
          case 'addProficiency': {
            if (
              currentSelections.proficiencies &&
              currentSelections.proficiencies.length > 0
            )
              return;
            updates[entry.powerName] = {
              ...currentSelections,
              proficiencies: [onlyOption as string],
            };
            break;
          }
          case 'increaseAttribute': {
            if (currentSelections.attributes?.length) return;
            updates[entry.powerName] = {
              ...currentSelections,
              attributes: [onlyOption as string],
            };
            break;
          }
          case 'learnSpell': {
            if (currentSelections.spells && currentSelections.spells.length > 0)
              return;
            updates[entry.powerName] = {
              ...currentSelections,
              spells: [onlyOption as Spell],
            };
            break;
          }
          case 'selectWeaponSpecialization': {
            if (
              currentSelections.weapons &&
              currentSelections.weapons.length > 0
            )
              return;
            updates[entry.powerName] = {
              ...currentSelections,
              weapons: [onlyOption as string],
            };
            break;
          }
          case 'selectFamiliar': {
            if (
              currentSelections.familiars &&
              currentSelections.familiars.length > 0
            )
              return;
            updates[entry.powerName] = {
              ...currentSelections,
              familiars: [onlyOption as string],
            };
            break;
          }
          case 'selectAnimalTotem': {
            if (
              currentSelections.animalTotems &&
              currentSelections.animalTotems.length > 0
            )
              return;
            updates[entry.powerName] = {
              ...currentSelections,
              animalTotems: [onlyOption as string],
            };
            break;
          }
          default:
            break;
        }
      });
    });

    if (Object.keys(updates).length > 0) {
      onChange({ ...selections, ...updates });
    }
  }, [
    race.name,
    classe.name,
    origin?.name,
    deity?.name,
    deityPowerPool,
    selectedDeityPowers,
  ]);

  // Estado inicial dos acordeões, congelado na montagem. `defaultExpanded` não
  // pode mudar depois (aviso do MUI), e um poder que aparece DEPOIS — a
  // Deformidade do Lefou ao ser escolhida na Memória Póstuma — abre já
  // expandido, porque o jogador acabou de pedir por ele.
  const requirementKey = (req: { source: string; powerName: string }) =>
    `${req.source}-${req.powerName}`;
  const initialAccordions = useRef({
    keys: new Set(allRequirements.map(requirementKey)),
    expanded: allRequirements.length === 1,
  });

  // If no requirements, show message
  if (allRequirements.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Typography
          variant='body1'
          sx={{
            color: 'text.secondary',
          }}
        >
          Nenhum dos seus poderes requer seleção manual de efeitos neste nível.
        </Typography>
        <Alert severity='success'>
          Você pode continuar para o próximo passo.
        </Alert>
      </Box>
    );
  }

  // Helper to get name from item (string or object)
  const getItemName = (item: string | object): string => {
    if (typeof item === 'string') {
      return item;
    }
    if ('name' in item) {
      return (item as { name: string }).name;
    }
    if ('nome' in item) {
      return (item as { nome: string }).nome;
    }
    return '';
  };

  // Helper to filter options based on search query
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filterOptions = (options: any[], searchQuery: string): any[] => {
    if (!searchQuery) return options;

    const query = normalizeSearch(searchQuery);
    return options.filter((option) => {
      const name = normalizeSearch(getItemName(option));
      let description = '';

      // Only check for description if option is an object (not a string or primitive)
      if (typeof option === 'object' && option !== null) {
        if ('description' in option) {
          description = normalizeSearch(option.description);
        } else if ('descricao' in option) {
          description = normalizeSearch(option.descricao);
        }
      }

      return name.includes(query) || description.includes(query);
    });
  };

  // Helper to handle single/multiple selection for a specific power
  const handleSelection = (
    powerName: string,
    selectionType: string,
    item: string | object,
    isChecked: boolean,
    pick: number
  ) => {
    // Get current selections for this power
    const powerSelections = selections[powerName] || {};
    let currentItems: Array<string | object> = [];
    let newItems: Array<string | object> = [];
    let updateKey = '';

    // Determine which selection array to update
    switch (selectionType) {
      case 'learnSkill':
      case 'markTrainedSkills':
        currentItems = powerSelections.skills || [];
        updateKey = 'skills';
        break;
      case 'addProficiency':
        currentItems = powerSelections.proficiencies || [];
        updateKey = 'proficiencies';
        break;
      case 'getGeneralPower':
      case 'getClassPower':
        currentItems = powerSelections.powers || [];
        updateKey = 'powers';
        break;
      case 'learnSpell':
      case 'learnAnySpellFromHighestCircle':
        currentItems = powerSelections.spells || [];
        updateKey = 'spells';
        break;
      case 'increaseAttribute':
        currentItems = powerSelections.attributes || [];
        updateKey = 'attributes';
        break;
      case 'selectWeaponSpecialization':
        currentItems = powerSelections.weapons || [];
        updateKey = 'weapons';
        break;
      case 'selectFamiliar':
        currentItems = powerSelections.familiars || [];
        updateKey = 'familiars';
        break;
      case 'selectAnimalTotem':
        currentItems = powerSelections.animalTotems || [];
        updateKey = 'animalTotems';
        break;
      case 'chooseFromOptions':
        currentItems = powerSelections.chosenOption || [];
        updateKey = 'chosenOption';
        break;
      default:
        return;
    }

    // Handle selection logic
    if (pick === 1) {
      // Single selection - replace
      newItems = isChecked ? [item] : [];
    } else if (isChecked) {
      // Multiple selection - add if under limit
      if (currentItems.length < pick) {
        newItems = [...currentItems, item];
      } else {
        newItems = currentItems;
      }
    } else {
      // Remove item
      newItems = currentItems.filter((existing) => {
        const existingName = getItemName(existing);
        const itemName = getItemName(item);
        return existingName !== itemName;
      });
    }

    const nextPowerSelections: SelectionOptions = {
      ...powerSelections,
      [updateKey]: newItems,
    };

    // As perícias por Inteligência valem para o atributo escolhido antes.
    if (updateKey === 'attributes') {
      delete nextPowerSelections.intelligenceSkills;
    }

    // Trocar o ramo de um `chooseFromOptions` tem que zerar o que o ramo
    // ANTERIOR respondeu — senão o handler do ramo novo consome a resposta
    // velha. Ver `getOptionBranchSelectionKeys`: só as chaves dos requisitos
    // aninhados nas opções são limpas, as respostas dos requisitos irmãos do
    // próprio poder ficam.
    if (updateKey === 'chosenOption') {
      const power = powersByName.get(powerName);
      if (power) {
        getOptionBranchSelectionKeys(power).forEach((key) => {
          delete nextPowerSelections[key];
        });
      }
    }

    // Update selections for this specific power
    onChange({
      ...selections,
      [powerName]: nextPowerSelections,
    });
  };

  // Helper to check if item is selected for a specific power
  const isItemSelected = (
    powerName: string,
    selectionType: string,
    item: string | object
  ): boolean => {
    const powerSelections = selections[powerName] || {};
    let currentItems: Array<string | object> = [];

    switch (selectionType) {
      case 'learnSkill':
      case 'markTrainedSkills':
        currentItems = powerSelections.skills || [];
        break;
      case 'addProficiency':
        currentItems = powerSelections.proficiencies || [];
        break;
      case 'getGeneralPower':
      case 'getClassPower':
        currentItems = powerSelections.powers || [];
        break;
      case 'learnSpell':
      case 'learnAnySpellFromHighestCircle':
        currentItems = powerSelections.spells || [];
        break;
      case 'increaseAttribute':
        currentItems = powerSelections.attributes || [];
        break;
      case 'selectWeaponSpecialization':
        currentItems = powerSelections.weapons || [];
        break;
      case 'selectFamiliar':
        currentItems = powerSelections.familiars || [];
        break;
      case 'selectAnimalTotem':
        currentItems = powerSelections.animalTotems || [];
        break;
      case 'chooseFromOptions':
        currentItems = powerSelections.chosenOption || [];
        break;
      default:
        return false;
    }

    const itemName = getItemName(item);

    return currentItems.some((existing) => {
      const existingName = getItemName(existing);
      return existingName === itemName;
    });
  };

  // Helper to count current selections for a specific power
  const getSelectionCount = (
    powerName: string,
    selectionType: string
  ): number => {
    const powerSelections = selections[powerName] || {};
    switch (selectionType) {
      case 'learnSkill':
      case 'markTrainedSkills':
        return powerSelections.skills?.length || 0;
      case 'addProficiency':
        return powerSelections.proficiencies?.length || 0;
      case 'getGeneralPower':
      case 'getClassPower':
        return powerSelections.powers?.length || 0;
      case 'learnSpell':
      case 'learnAnySpellFromHighestCircle':
        return powerSelections.spells?.length || 0;
      case 'increaseAttribute':
        return powerSelections.attributes?.length || 0;
      case 'selectWeaponSpecialization':
        return powerSelections.weapons?.length || 0;
      case 'selectFamiliar':
        return powerSelections.familiars?.length || 0;
      case 'selectAnimalTotem':
        return powerSelections.animalTotems?.length || 0;
      case 'chooseFromOptions':
        return powerSelections.chosenOption?.length || 0;
      case 'buildGolpePessoal':
        return powerSelections.golpePessoalBuild ? 1 : 0;
      default:
        return 0;
    }
  };

  // Render a single requirement for a specific power
  const renderRequirement = (
    powerName: string,
    requirement: PowerSelectionRequirement,
    requirementIndex: number,
    // Profundidade do aninhamento. Só o nível 0 desenha as escolhas dos poderes
    // concedidos — mesma profundidade que os validadores conferem.
    depth = 0
    // Anotado porque a função se referencia recursivamente (requisito aninhado
    // do learnClassAbility) — sem isso o TS infere `any`.
  ): React.ReactNode => {
    const { type, pick, label } = requirement;
    const allAvailableOptions = getFilteredAvailableOptions(
      requirement,
      sheetForFiltering,
      supplements
    );

    // `markTrainedSkills` (Especialista) tem quantidade dinâmica: o modificador
    // do atributo, com piso `minPick`. `learnSkill` com `perTierAboveIniciante`
    // (Biblioteca Divina) também é dinâmico: escala com o patamar, mas só pelo
    // que AINDA falta escolher — sem isso, subir um patamar reoferecia o total
    // cumulativo inteiro em vez do incremento daquele patamar.
    const declaredPick =
      type === 'markTrainedSkills'
        ? Math.max(
            requirement.metadata?.minPick ?? pick,
            (requirement.metadata?.pickByAttribute
              ? resolvedAttributeModifiers[requirement.metadata.pickByAttribute]
              : undefined) ?? 0
          )
        : resolveLearnSkillRemainingPick(
            requirement,
            targetPlateau ?? getCurrentPlateau(sheetForFiltering),
            sheetForFiltering,
            powerName
          );

    // Adjust pick when some options were filtered out (e.g., class already has the proficiency)
    const effectivePick = clampPickToOptions(
      requirement,
      declaredPick,
      allAvailableOptions.length
    );

    // Get search query for this requirement
    const searchQuery = searchQueries[requirementIndex] || '';

    // Filter options if search query exists
    const availableOptions = filterOptions(allAvailableOptions, searchQuery);

    // Determine if we should show search (>15 options)
    const shouldShowSearch = allAvailableOptions.length > 15;

    const isSingleSelection = effectivePick === 1;
    const currentCount = getSelectionCount(powerName, type);
    const powerSelections = selections[powerName] || {};

    // Golpe Pessoal usa um construtor próprio (Dialog), por isso seu requisito
    // não tem opções em `availableOptions`. Renderiza o botão/resumo antes do
    // early-return de "opções vazias".
    if (type === 'buildGolpePessoal') {
      const currentBuild = powerSelections.golpePessoalBuild;
      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <Typography variant='subtitle1' gutterBottom>
            {label}
          </Typography>
          {currentBuild ? (
            <Alert
              severity='success'
              action={
                <Button
                  color='inherit'
                  size='small'
                  onClick={() => setGolpePessoalDialogPower(powerName)}
                >
                  Editar
                </Button>
              }
            >
              <Typography variant='body2'>
                {currentBuild.description}
              </Typography>
            </Alert>
          ) : (
            <>
              <Alert severity='warning' sx={{ mb: 1 }}>
                Monte seu Golpe Pessoal escolhendo a arma e os efeitos do
                ataque.
              </Alert>
              <Button
                variant='contained'
                onClick={() => setGolpePessoalDialogPower(powerName)}
              >
                Construir Golpe Pessoal
              </Button>
            </>
          )}
        </Box>
      );
    }

    // Ação de outro caminho (ex.: Rei Mercenário do Soldado para um
    // Governante): não se aplica à ficha, então nem aparece.
    if (!isRequirementApplicable(requirement, sheetForFiltering)) {
      return null;
    }

    if (allAvailableOptions.length === 0) {
      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <Typography variant='subtitle1' gutterBottom>
            {label}
          </Typography>
          <Alert severity='info'>
            {requirement.metadata?.skillBonusOnly
              ? 'Nenhuma perícia elegível para este bônus (Ofício só recebe o bônus se for treinado). Nenhuma seleção necessária.'
              : 'Você já possui todas as opções disponíveis deste poder. Nenhuma seleção necessária.'}
          </Alert>
        </Box>
      );
    }

    // Render familiar selection specially with descriptions
    if (type === 'selectFamiliar') {
      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <Typography variant='subtitle1' gutterBottom>
            {label}
          </Typography>
          <Typography
            variant='caption'
            sx={{
              color: 'text.secondary',
              display: 'block',
            }}
          >
            Selecionados: {currentCount} / {pick}
          </Typography>
          <FormControl component='fieldset' fullWidth>
            <RadioGroup
              value={powerSelections.familiars?.[0] || ''}
              onChange={(e) =>
                handleSelection(powerName, type, e.target.value, true, pick)
              }
            >
              {availableOptions.map((familiarKey) => {
                const familiar = FAMILIARS[familiarKey];
                const isSelected =
                  powerSelections.familiars?.[0] === familiarKey;
                return (
                  <FormControlLabel
                    key={familiarKey}
                    value={familiarKey}
                    control={<Radio />}
                    label={
                      <Box>
                        <Typography variant='body1'>{familiar.name}</Typography>
                        <Typography
                          variant='body2'
                          sx={{
                            color: 'text.secondary',
                          }}
                        >
                          {familiar.description}
                        </Typography>
                      </Box>
                    }
                    sx={{
                      ml: 0,
                      py: 1,
                      px: 1,
                      borderRadius: 1,
                      transition: 'background-color 0.2s',
                      ...(isSelected && {
                        bgcolor: 'action.selected',
                        borderLeft: 3,
                        borderColor: 'primary.main',
                      }),
                    }}
                  />
                );
              })}
            </RadioGroup>
          </FormControl>
        </Box>
      );
    }

    // Render animal totem selection specially with descriptions
    if (type === 'selectAnimalTotem') {
      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <Typography variant='subtitle1' gutterBottom>
            {label}
          </Typography>
          <Typography
            variant='caption'
            sx={{
              color: 'text.secondary',
              display: 'block',
            }}
          >
            Selecionados: {currentCount} / {pick}
          </Typography>
          <FormControl component='fieldset' fullWidth>
            <RadioGroup
              value={powerSelections.animalTotems?.[0] || ''}
              onChange={(e) =>
                handleSelection(powerName, type, e.target.value, true, pick)
              }
            >
              {availableOptions.map((totemKey) => {
                const totem = ANIMAL_TOTEMS[totemKey];
                const isSelected =
                  powerSelections.animalTotems?.[0] === totemKey;
                return (
                  <FormControlLabel
                    key={totemKey}
                    value={totemKey}
                    control={<Radio />}
                    label={
                      <Box>
                        <Typography variant='body1'>{totem.name}</Typography>
                        <Typography
                          variant='body2'
                          sx={{
                            color: 'text.secondary',
                          }}
                        >
                          {totem.description}
                        </Typography>
                      </Box>
                    }
                    sx={{
                      ml: 0,
                      py: 1,
                      px: 1,
                      borderRadius: 1,
                      transition: 'background-color 0.2s',
                      ...(isSelected && {
                        bgcolor: 'action.selected',
                        borderLeft: 3,
                        borderColor: 'primary.main',
                      }),
                    }}
                  />
                );
              })}
            </RadioGroup>
          </FormControl>
        </Box>
      );
    }

    // Render chooseFromOptions (radio para 1 escolha; checkbox/stepper para N)
    if (type === 'chooseFromOptions') {
      const options = availableOptions as Array<{
        name: string;
        text: string;
        repeatable?: boolean;
        grantedSpellsAction?:
          | { type: 'learnSpell'; availableSpells: Spell[]; pick: number }
          | {
              type: 'learnAnySpellFromHighestCircle';
              pick: number;
              allowedType: 'Arcane' | 'Divine' | 'Both';
              schools?: string[];
            };
        grantedPowersAction?: {
          type: 'getGeneralPower';
          availablePowers: GeneralPower[];
          pick: number;
        };
      }>;
      const chosen = powerSelections.chosenOption || [];
      const isMulti = pick > 1 || options.some((o) => o.repeatable);

      // Para opções escolhidas que concedem magias por ESCOLHA do jogador,
      // renderiza um seletor de magias (uma seção por opção escolhida). As
      // magias selecionadas ficam em `optionSpells[nomeDaOpção]`.
      const setOptionSpells = (optionName: string, spells: Spell[]) =>
        onChange({
          ...selections,
          [powerName]: {
            ...powerSelections,
            optionSpells: {
              ...(powerSelections.optionSpells || {}),
              [optionName]: spells,
            },
          },
        });

      const optionSpellPickers = (() => {
        const optsWithSpells = options.filter(
          (o) => o.grantedSpellsAction && chosen.includes(o.name)
        );
        if (optsWithSpells.length === 0) return null;
        return (
          <Stack spacing={1.5} sx={{ mt: 2 }}>
            {optsWithSpells.map((o) => {
              const action = o.grantedSpellsAction;
              if (!action) return null;
              const req: PowerSelectionRequirement =
                action.type === 'learnSpell'
                  ? {
                      type: 'learnSpell',
                      availableOptions: action.availableSpells,
                      pick: action.pick,
                      label: '',
                    }
                  : {
                      type: 'learnAnySpellFromHighestCircle',
                      availableOptions: [],
                      pick: action.pick,
                      label: '',
                      metadata: {
                        allowedType: action.allowedType,
                        schools: action.schools,
                      },
                    };
              const pool = getFilteredAvailableOptions(
                req,
                sheetForFiltering,
                supplements
              ) as Spell[];
              const selectedSpells =
                powerSelections.optionSpells?.[o.name] || [];
              const max = action.pick;
              const searchKey = `optspell-${powerName}-${o.name}`;
              const query = searchQueries[searchKey as unknown as number] || '';
              const displayed = filterOptions(pool, query);
              const toggle = (spell: Spell, checked: boolean) => {
                const cur = powerSelections.optionSpells?.[o.name] || [];
                if (checked) {
                  if (cur.length >= max) return;
                  setOptionSpells(o.name, [...cur, spell]);
                } else {
                  setOptionSpells(
                    o.name,
                    cur.filter((s) => getItemName(s) !== getItemName(spell))
                  );
                }
              };
              return (
                <Paper
                  key={`optspell-${o.name}`}
                  elevation={0}
                  sx={{
                    p: 2,
                    bgcolor: 'action.hover',
                    borderLeft: 3,
                    borderColor: 'secondary.main',
                  }}
                >
                  <Stack
                    direction='row'
                    sx={{
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Typography variant='subtitle2' color='secondary'>
                      ✨ {o.name}: escolha {max} magia(s)
                    </Typography>
                    <Chip
                      size='small'
                      color={
                        selectedSpells.length >= max ? 'success' : 'default'
                      }
                      label={`${selectedSpells.length} / ${max}`}
                    />
                  </Stack>
                  {pool.length > 15 && (
                    <TextField
                      fullWidth
                      size='small'
                      placeholder='Buscar magia por nome...'
                      value={query}
                      onChange={(e) =>
                        setSearchQueries((prev) => ({
                          ...prev,
                          [searchKey]: e.target.value,
                        }))
                      }
                      sx={{ my: 1 }}
                      slotProps={{
                        input: {
                          startAdornment: (
                            <InputAdornment position='start'>
                              <SearchIcon />
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                  )}
                  {displayed.length === 0 ? (
                    <Alert severity='info' sx={{ mt: 1 }}>
                      {query
                        ? `Nenhuma magia encontrada para "${query}"`
                        : 'Você já conhece todas as magias disponíveis.'}
                    </Alert>
                  ) : (
                    <Stack sx={{ mt: 1 }}>
                      {displayed.map((spell) => {
                        const spellName = getItemName(spell);
                        const isChecked = selectedSpells.some(
                          (s) => getItemName(s) === spellName
                        );
                        const atLimit = selectedSpells.length >= max;
                        return (
                          <FormControlLabel
                            key={spellName}
                            control={
                              <Checkbox
                                checked={isChecked}
                                disabled={!isChecked && atLimit}
                                onChange={(e) =>
                                  toggle(spell, e.target.checked)
                                }
                              />
                            }
                            label={
                              <Typography variant='body2'>
                                {spellName}
                              </Typography>
                            }
                          />
                        );
                      })}
                    </Stack>
                  )}
                </Paper>
              );
            })}
          </Stack>
        );
      })();

      // Opções escolhidas que concedem poderes por ESCOLHA do jogador → seletor
      // de poderes (uma seção por opção escolhida). Guardado em
      // `optionPowers[nomeDaOpção]`.
      const setOptionPowers = (optionName: string, powers: GeneralPower[]) =>
        onChange({
          ...selections,
          [powerName]: {
            ...powerSelections,
            optionPowers: {
              ...(powerSelections.optionPowers || {}),
              [optionName]: powers,
            },
          },
        });

      const optionPowerPickers = (() => {
        const optsWithPowers = options.filter(
          (o) => o.grantedPowersAction && chosen.includes(o.name)
        );
        if (optsWithPowers.length === 0) return null;
        return (
          <Stack spacing={1.5} sx={{ mt: 2 }}>
            {optsWithPowers.map((o) => {
              const action = o.grantedPowersAction;
              if (!action) return null;
              const pool = action.availablePowers;
              const selectedPowers =
                powerSelections.optionPowers?.[o.name] || [];
              const max = action.pick;
              const searchKey = `optpower-${powerName}-${o.name}`;
              const query = searchQueries[searchKey as unknown as number] || '';
              const displayed = filterOptions(pool, query) as GeneralPower[];
              const toggle = (power: GeneralPower, checked: boolean) => {
                const cur = powerSelections.optionPowers?.[o.name] || [];
                if (checked) {
                  if (cur.length >= max) return;
                  setOptionPowers(o.name, [...cur, power]);
                } else {
                  setOptionPowers(
                    o.name,
                    cur.filter((p) => getItemName(p) !== getItemName(power))
                  );
                }
              };
              return (
                <Paper
                  key={`optpower-${o.name}`}
                  elevation={0}
                  sx={{
                    p: 2,
                    bgcolor: 'action.hover',
                    borderLeft: 3,
                    borderColor: 'primary.main',
                  }}
                >
                  <Stack
                    direction='row'
                    sx={{
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Typography variant='subtitle2' color='primary'>
                      ⚔️ {o.name}: escolha {max} poder(es)
                    </Typography>
                    <Chip
                      size='small'
                      color={
                        selectedPowers.length >= max ? 'success' : 'default'
                      }
                      label={`${selectedPowers.length} / ${max}`}
                    />
                  </Stack>
                  {pool.length > 15 && (
                    <TextField
                      fullWidth
                      size='small'
                      placeholder='Buscar poder por nome...'
                      value={query}
                      onChange={(e) =>
                        setSearchQueries((prev) => ({
                          ...prev,
                          [searchKey]: e.target.value,
                        }))
                      }
                      sx={{ my: 1 }}
                      slotProps={{
                        input: {
                          startAdornment: (
                            <InputAdornment position='start'>
                              <SearchIcon />
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                  )}
                  {displayed.length === 0 ? (
                    <Alert severity='info' sx={{ mt: 1 }}>
                      {query
                        ? `Nenhum poder encontrado para "${query}"`
                        : 'Nenhum poder disponível.'}
                    </Alert>
                  ) : (
                    <Stack sx={{ mt: 1 }}>
                      {displayed.map((power) => {
                        const pName = getItemName(power);
                        const isChecked = selectedPowers.some(
                          (p) => getItemName(p) === pName
                        );
                        const atLimit = selectedPowers.length >= max;
                        return (
                          <FormControlLabel
                            key={pName}
                            control={
                              <Checkbox
                                checked={isChecked}
                                disabled={!isChecked && atLimit}
                                onChange={(e) =>
                                  toggle(power, e.target.checked)
                                }
                              />
                            }
                            label={
                              <Typography variant='body2'>{pName}</Typography>
                            }
                          />
                        );
                      })}
                    </Stack>
                  )}
                </Paper>
              );
            })}
          </Stack>
        );
      })();

      // Caso simples: 1 escolha → radio (comportamento original).
      if (!isMulti) {
        return (
          <Box
            key={requirementIndex}
            sx={{
              mb: 2,
            }}
          >
            <Typography variant='subtitle1' gutterBottom>
              {label}
            </Typography>
            <FormControl component='fieldset' fullWidth>
              <RadioGroup
                value={chosen[0] || ''}
                onChange={(e) =>
                  handleSelection(powerName, type, e.target.value, true, pick)
                }
              >
                {options.map((option) => {
                  const isSelected = chosen[0] === option.name;
                  return (
                    <FormControlLabel
                      key={option.name}
                      value={option.name}
                      control={<Radio />}
                      label={
                        <Box>
                          <Typography
                            variant='body1'
                            sx={{
                              fontWeight: 'bold',
                            }}
                          >
                            {option.name}
                          </Typography>
                          <Typography
                            variant='body2'
                            sx={{
                              color: 'text.secondary',
                            }}
                          >
                            {option.text}
                          </Typography>
                        </Box>
                      }
                      sx={{
                        ml: 0,
                        py: 1,
                        px: 1,
                        borderRadius: 1,
                        ...(isSelected && {
                          bgcolor: 'action.selected',
                          borderLeft: 3,
                          borderColor: 'primary.main',
                        }),
                      }}
                    />
                  );
                })}
              </RadioGroup>
            </FormControl>
            {optionSpellPickers}
            {optionPowerPickers}
          </Box>
        );
      }

      // Multi-pick: o jogador faz `pick` seleções; opções repetíveis usam
      // stepper, as demais usam checkbox. `chosenOption` guarda os nomes (com
      // repetição). O total não pode exceder `pick`.
      const total = chosen.length;
      const countOf = (name: string) => chosen.filter((n) => n === name).length;
      const setChosen = (next: string[]) =>
        onChange({
          ...selections,
          [powerName]: { ...powerSelections, chosenOption: next },
        });
      const addOne = (name: string) => {
        if (total < pick) setChosen([...chosen, name]);
      };
      const removeOne = (name: string) => {
        const i = chosen.indexOf(name);
        if (i >= 0) {
          const next = [...chosen];
          next.splice(i, 1);
          setChosen(next);
        }
      };

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <Stack
            direction='row'
            sx={{
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Typography variant='subtitle1' gutterBottom>
              {label}
            </Typography>
            <Chip
              size='small'
              color={total >= pick ? 'success' : 'default'}
              label={`${total} / ${pick}`}
            />
          </Stack>
          <Stack spacing={1}>
            {options.map((option) => {
              const count = countOf(option.name);
              const atLimit = total >= pick;
              return (
                <Box
                  key={option.name}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    p: 1,
                    borderRadius: 1,
                    bgcolor: count > 0 ? 'action.selected' : undefined,
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      variant='body1'
                      sx={{
                        fontWeight: 'bold',
                      }}
                    >
                      {option.name}
                      {option.repeatable && (
                        <Chip
                          size='small'
                          label='repetível'
                          sx={{ ml: 1, height: 18, fontSize: 10 }}
                        />
                      )}
                    </Typography>
                    <Typography
                      variant='body2'
                      sx={{
                        color: 'text.secondary',
                      }}
                    >
                      {option.text}
                    </Typography>
                  </Box>
                  {option.repeatable ? (
                    <Stack
                      direction='row'
                      spacing={0.5}
                      sx={{
                        alignItems: 'center',
                      }}
                    >
                      <Button
                        size='small'
                        variant='outlined'
                        disabled={count === 0}
                        onClick={() => removeOne(option.name)}
                      >
                        −
                      </Button>
                      <Typography sx={{ minWidth: 20, textAlign: 'center' }}>
                        {count}
                      </Typography>
                      <Button
                        size='small'
                        variant='outlined'
                        disabled={atLimit}
                        onClick={() => addOne(option.name)}
                      >
                        +
                      </Button>
                    </Stack>
                  ) : (
                    <Checkbox
                      checked={count > 0}
                      disabled={count === 0 && atLimit}
                      onChange={(e) =>
                        e.target.checked
                          ? addOne(option.name)
                          : removeOne(option.name)
                      }
                    />
                  )}
                </Box>
              );
            })}
          </Stack>
          {optionSpellPickers}
          {optionPowerPickers}
        </Box>
      );
    }

    // Render Versátil (Humano) selection with custom component
    if (type === 'humanoVersatil') {
      // Get available skills from the filtered options
      const availableSkillsForVersatil =
        allAvailableOptions as unknown as Skill[];

      // Get available powers for Versátil using dataRegistry
      const allPowers = dataRegistry.getPowersBySupplements(supplements);
      const allGeneralPowers = Object.values(allPowers).flat();
      const existingGeneralPowers = getOwnedGeneralPowers(sheetForFiltering);
      const availablePowersForVersatil = allGeneralPowers.filter((power) => {
        const isRepeatedPower = existingGeneralPowers.find(
          (existingPower) => existingPower.name === power.name
        );
        if (isRepeatedPower) {
          return power.allowSeveralPicks;
        }
        return isPowerAvailable(sheetForFiltering, power);
      });

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <VersatilSelectionField
            availableSkills={availableSkillsForVersatil}
            availablePowers={availablePowersForVersatil}
            selections={powerSelections}
            onChange={(newSelections) => {
              onChange({
                ...selections,
                [powerName]: newSelections,
              });
            }}
          />
        </Box>
      );
    }

    // Render Deformidade (Lefou) selection with custom component
    if (type === 'lefouDeformidade') {
      const availableSkillsForDeformidade =
        allAvailableOptions as unknown as Skill[];

      // Get tormenta powers available for Deformidade
      const allTormentaPowers = Object.values(tormentaPowers);
      const existingPowers = sheetForFiltering.generalPowers || [];
      const availableTormentaPowers = allTormentaPowers.filter((power) => {
        const isRepeatedPower = existingPowers.find(
          (existingPower) => existingPower.name === power.name
        );
        if (isRepeatedPower) {
          return power.allowSeveralPicks;
        }
        return isPowerAvailable(sheetForFiltering, power);
      });

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <DeformidadeSelectionField
            availableSkills={availableSkillsForDeformidade}
            availablePowers={availableTormentaPowers}
            selections={powerSelections}
            onChange={(newSelections) => {
              onChange({
                ...selections,
                [powerName]: newSelections,
              });
            }}
          />
        </Box>
      );
    }

    // Render Memória Póstuma (Osteon/Soterrado) selection with custom component
    if (type === 'osteonMemoriaPostuma') {
      const availableSkillsForMP = allAvailableOptions as unknown as Skill[];

      // Get available general powers
      const allPowersForMP = dataRegistry.getPowersBySupplements(supplements);
      const allGeneralPowersForMP = Object.values(allPowersForMP).flat();
      const existingGeneralPowersForMP =
        getOwnedGeneralPowers(sheetForFiltering);
      const availablePowersForMP = allGeneralPowersForMP.filter((power) => {
        const isRepeatedPower = existingGeneralPowersForMP.find(
          (existingPower) => existingPower.name === power.name
        );
        if (isRepeatedPower) {
          return power.allowSeveralPicks;
        }
        return isPowerAvailable(sheetForFiltering, power);
      });

      // Get available races (exclude Golem, Golem Desperto, Osteon, Soterrado)
      const allRacesForMP = dataRegistry.getRacesBySupplements(supplements);
      const excludedRaceNames = [
        'Golem',
        'Golem Desperto',
        'Osteon',
        'Soterrado',
      ];
      const availableRacesForMP = allRacesForMP.filter(
        (r) => !excludedRaceNames.includes(r.name)
      );

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <MemoriaPostumaSelectionField
            availableRaces={availableRacesForMP}
            availableSkills={availableSkillsForMP}
            availablePowers={availablePowersForMP}
            selections={powerSelections}
            onChange={(newSelections) => {
              onChange({
                ...selections,
                [powerName]: newSelections,
              });
            }}
          />
        </Box>
      );
    }

    // Render Ambição Herdada (Meio-Elfo) selection with custom component
    if (type === 'meioElfoAmbicaoHerdada') {
      const allPowersForAH = dataRegistry.getPowersBySupplements(supplements);
      const allGeneralPowersForAH = Object.values(allPowersForAH).flat();
      const existingGeneralPowersForAH =
        getOwnedGeneralPowers(sheetForFiltering);
      const availableGeneralPowersForAH = allGeneralPowersForAH.filter(
        (power) => {
          const isRepeatedPower = existingGeneralPowersForAH.find(
            (existingPower) => existingPower.name === power.name
          );
          if (isRepeatedPower) {
            return power.allowSeveralPicks;
          }
          return isPowerAvailable(sheetForFiltering, power);
        }
      );

      const existingOriginPowers = sheetForFiltering.origin?.powers || [];
      const availableOriginPowersForAH = Object.values(originPowers).filter(
        (power) =>
          !existingOriginPowers.some(
            (existingPower) => existingPower.name === power.name
          )
      );

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <AmbicaoHerdadaSelectionField
            availableGeneralPowers={availableGeneralPowersForAH}
            availableOriginPowers={availableOriginPowersForAH}
            selections={powerSelections}
            onChange={(newSelections) => {
              onChange({
                ...selections,
                [powerName]: newSelections,
              });
            }}
          />
        </Box>
      );
    }

    // Render Natureza Orgânica (Yidishan) selection with custom component
    if (type === 'yidishanNaturezaOrganica') {
      const availableSkillsForYNO = allAvailableOptions as unknown as Skill[];

      // Get available general powers (filtered by requirements/existing)
      const allPowersForYNO = dataRegistry.getPowersBySupplements(supplements);
      const allGeneralPowersForYNO = Object.values(allPowersForYNO).flat();
      const existingGeneralPowersForYNO =
        getOwnedGeneralPowers(sheetForFiltering);
      const availablePowersForYNO = allGeneralPowersForYNO.filter((power) => {
        const isRepeatedPower = existingGeneralPowersForYNO.find(
          (existingPower) => existingPower.name === power.name
        );
        if (isRepeatedPower) {
          return power.allowSeveralPicks;
        }
        return isPowerAvailable(sheetForFiltering, power);
      });

      // Available previous races: humanoids only (per book) — exclude Yidishan
      // itself and other non-humanoid races
      const allRacesForYNO = dataRegistry.getRacesBySupplements(supplements);
      const excludedRaceNamesForYNO = [
        'Golem',
        'Golem Desperto',
        'Osteon',
        'Soterrado',
        'Yidishan',
      ];
      const availableRacesForYNO = allRacesForYNO.filter(
        (r) => !excludedRaceNamesForYNO.includes(r.name)
      );

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <YidishanNaturezaOrganicaSelectionField
            availableRaces={availableRacesForYNO}
            availableSkills={availableSkillsForYNO}
            availablePowers={availablePowersForYNO}
            selections={powerSelections}
            onChange={(newSelections) => {
              onChange({
                ...selections,
                [powerName]: newSelections,
              });
            }}
          />
        </Box>
      );
    }

    // Render Alma Livre class + power selection
    if (type === 'almaLivreSelectClass') {
      const allClassesForAL = dataRegistry.getClassesBySupplements(supplements);
      const availableClassesForAL = allClassesForAL.filter(
        (c) => c.name !== sheetForFiltering.classe.name
      );
      const immediateClassPower = requirement.metadata?.immediateClassPower;

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <AlmaLivreSelectionField
            availableClasses={availableClassesForAL}
            supplements={supplements}
            selections={powerSelections}
            immediateClassPower={immediateClassPower}
            sheet={sheetForFiltering}
            onChange={(newSelections) => {
              onChange({
                ...selections,
                [powerName]: newSelections,
              });
            }}
          />
        </Box>
      );
    }

    // Item superior com melhorias (ex.: Cavaleiro do Reino)
    if (type === 'grantSuperiorItem') {
      return (
        <Box key={requirementIndex} sx={{ mb: 2 }}>
          <Typography variant='subtitle1' gutterBottom>
            {label}
          </Typography>
          <SuperiorItemField
            groups={allAvailableOptions as SuperiorItemGroup[]}
            pick={requirement.metadata?.modificationCount ?? 1}
            supplements={supplements}
            value={powerSelections.superiorItem}
            onChange={(superiorItem) =>
              onChange({
                ...selections,
                [powerName]: { ...powerSelections, superiorItem },
              })
            }
          />
        </Box>
      );
    }

    // Render learnClassAbility class + ability selection (origem "Duplo Feérico")
    if (type === 'learnClassAbility') {
      const eligibleClassNames = allAvailableOptions as unknown as string[];
      const classesForCA = dataRegistry
        .getClassesBySupplements(supplements)
        .filter((c) => eligibleClassNames.includes(c.name));

      // A habilidade escolhida pode ter escolha própria (ex.: Especialista do
      // Ladino pede perícias). Renderiza inline, no MESMO passo e na MESMA
      // entrada de seleções — um passo condicional a uma escolha do passo
      // anterior obrigaria a recalcular a lista de passos no meio do fluxo.
      const chosenSelection = powerSelections.classAbilities?.[0];
      const chosenAbility = chosenSelection?.abilityName
        ? classesForCA
            .find((c) => c.name === chosenSelection.className)
            ?.abilities.find((a) => a.name === chosenSelection.abilityName)
        : undefined;
      const nestedRequirements = chosenAbility
        ? getPowerSelectionRequirements(
            chosenAbility as Parameters<typeof getPowerSelectionRequirements>[0]
          )
        : null;

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <ClassAbilitySelectionField
            availableClasses={classesForCA}
            abilityLevel={requirement.metadata?.abilityLevel ?? 1}
            selections={powerSelections}
            onChange={(newSelections) => {
              onChange({
                ...selections,
                [powerName]: newSelections,
              });
            }}
          />
          {nestedRequirements?.requirements.map((nestedRequirement, index) => (
            <Box
              // eslint-disable-next-line react/no-array-index-key
              key={`${chosenAbility?.name}-${index}`}
              sx={{ mt: 3 }}
            >
              {renderRequirement(
                powerName,
                nestedRequirement,
                // Índice próprio para não colidir com o do requisito de fora
                // (a busca por texto é indexada por ele)
                requirementIndex * 1000 + index
              )}
            </Box>
          ))}
        </Box>
      );
    }

    // Render Mashin Chassi skill + marvel selection
    if (type === 'mashinChassi') {
      const availableSkillsForMashin =
        allAvailableOptions as unknown as Skill[];

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <MashinSelectionField
            availableSkills={availableSkillsForMashin}
            availableMarvels={MECHANICAL_MARVELS}
            sheet={sheetForFiltering}
            selections={powerSelections}
            onChange={(newSelections) => {
              onChange({
                ...selections,
                [powerName]: newSelections,
              });
            }}
          />
        </Box>
      );
    }

    // For items with descriptions (powers, spells)
    const hasDescriptions = availableOptions.some(
      (opt) =>
        typeof opt === 'object' &&
        opt !== null &&
        ('description' in opt || 'descricao' in opt)
    );

    // Escolhas exigidas pelos poderes que o jogador acabou de escolher neste
    // requisito (ex.: Talentos do Bando dos Kobolds → Ex-Familiar pede um
    // familiar). A lista vem do MESMO helper que o validador do assistente usa,
    // para nunca existir requisito que trava o Próximo sem ter onde escolher.
    // As respostas moram sob o nome do poder concedido, não do poder pai.
    const renderGrantedPowerRequirements = () => {
      if (depth > 0) return null;
      if (type !== 'getGeneralPower' && type !== 'getClassPower') return null;

      return getGrantedPowerRequirements(powerSelections).map(
        (entry, index) => (
          <Paper
            key={`granted-${entry.selectionKey}-${entry.requirement.type}`}
            elevation={0}
            sx={{
              mt: 2,
              p: 2,
              bgcolor: 'action.hover',
              borderLeft: 3,
              borderColor: 'secondary.main',
            }}
          >
            <Typography variant='subtitle2' color='secondary' gutterBottom>
              ✨ {entry.ownerName} requer escolha adicional:
            </Typography>
            {renderRequirement(
              entry.selectionKey,
              entry.requirement,
              // Índice próprio para não colidir com o do requisito de fora
              // (`searchQueries` é indexado por ele).
              requirementIndex * 1000 + index,
              depth + 1
            )}
          </Paper>
        )
      );
    };

    const intelligenceSkillField = type === 'increaseAttribute' && (
      <IntelligenceIncreaseSkillField
        pick={getIntelligenceSkillsPick(
          requirement,
          powerSelections,
          currentIntelligence
        )}
        intelligence={currentIntelligence}
        increase={getSelectedIntelligenceIncrease(requirement, powerSelections)}
        trainedSkills={sheetForFiltering.skills ?? []}
        selectedSkills={(powerSelections.intelligenceSkills ?? []) as Skill[]}
        onChange={(skills) =>
          onChange({
            ...selections,
            [powerName]: {
              ...powerSelections,
              intelligenceSkills: skills,
            },
          })
        }
      />
    );

    // Vários pontos que podem cair no mesmo atributo (ex.: Rei Mercenário)
    if (type === 'increaseAttribute' && requirement.metadata?.allowRepeats) {
      return (
        <Box key={requirementIndex} sx={{ mb: 2 }}>
          <Typography variant='subtitle1' gutterBottom>
            {label}
          </Typography>
          <Typography
            variant='caption'
            sx={{ color: 'text.secondary', display: 'block' }}
          >
            Distribuídos: {currentCount} / {effectivePick}
          </Typography>
          <AttributePointsField
            pick={effectivePick}
            attributes={allAvailableOptions as string[]}
            selected={powerSelections.attributes ?? []}
            onChange={(attributes) => {
              // As perícias por Inteligência valem para os pontos de antes.
              onChange({
                ...selections,
                [powerName]: {
                  ...powerSelections,
                  attributes,
                  intelligenceSkills: undefined,
                },
              });
            }}
          />
          {intelligenceSkillField}
        </Box>
      );
    }

    if (isSingleSelection) {
      // Single selection - use radio buttons
      const getValue = () => {
        let firstItem: string | object | undefined;

        switch (type) {
          case 'learnSkill':
          case 'markTrainedSkills':
            firstItem = powerSelections.skills?.[0];
            break;
          case 'addProficiency':
            firstItem = powerSelections.proficiencies?.[0];
            break;
          case 'getGeneralPower':
          case 'getClassPower':
            firstItem = powerSelections.powers?.[0];
            break;
          case 'learnSpell':
          case 'learnAnySpellFromHighestCircle':
            firstItem = powerSelections.spells?.[0];
            break;
          case 'increaseAttribute':
            firstItem = powerSelections.attributes?.[0];
            break;
          case 'selectWeaponSpecialization':
            firstItem = powerSelections.weapons?.[0];
            break;
          default:
            firstItem = undefined;
        }

        if (!firstItem) return '';
        return getItemName(firstItem);
      };

      return (
        <Box
          key={requirementIndex}
          sx={{
            mb: 2,
          }}
        >
          <Typography variant='subtitle1' gutterBottom>
            {label}
          </Typography>
          {shouldShowSearch && (
            <>
              <TextField
                fullWidth
                size='small'
                placeholder='Buscar por nome ou descrição...'
                value={searchQuery}
                onChange={(e) =>
                  updateSearchQuery(requirementIndex, e.target.value)
                }
                sx={{ mb: 2 }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position='start'>
                        <SearchIcon />
                      </InputAdornment>
                    ),
                  },
                }}
              />

              {availableOptions.length === 0 && searchQuery && (
                <Typography
                  variant='body2'
                  sx={{
                    color: 'text.secondary',
                    mb: 2,
                  }}
                >
                  Nenhuma opção encontrada para &quot;{searchQuery}&quot;
                </Typography>
              )}

              {searchQuery && availableOptions.length > 0 && (
                <Typography
                  variant='body2'
                  sx={{
                    color: 'text.secondary',
                    mb: 2,
                  }}
                >
                  {availableOptions.length}{' '}
                  {availableOptions.length === 1
                    ? 'opção encontrada'
                    : 'opções encontradas'}
                </Typography>
              )}
            </>
          )}
          <FormControl component='fieldset' fullWidth>
            <RadioGroup
              value={getValue()}
              onChange={(e) => {
                const selectedOption = availableOptions.find((opt) => {
                  const optName = getItemName(opt);
                  return optName === e.target.value;
                });
                if (selectedOption) {
                  handleSelection(
                    powerName,
                    type,
                    selectedOption,
                    true,
                    effectivePick
                  );
                  // Clear nested power's spell selection when power changes (nested requirement may change)
                  if (type === 'getGeneralPower') {
                    // Get the old selected power to clear its nested selections
                    const oldSelectedPower = powerSelections.powers?.[0];
                    if (oldSelectedPower) {
                      const oldPowerName = getItemName(oldSelectedPower);
                      // Clear the old nested power's selections if it exists
                      if (selections[oldPowerName]) {
                        onChange({
                          ...selections,
                          [powerName]: {
                            ...powerSelections,
                            powers: [selectedOption],
                          },
                          [oldPowerName]: {}, // Reset old nested power selections
                        });
                        return;
                      }
                    }
                    // Just update this power's selection
                    onChange({
                      ...selections,
                      [powerName]: {
                        ...powerSelections,
                        powers: [selectedOption],
                      },
                    });
                  }
                }
              }}
            >
              {availableOptions.map((option) => {
                const optionName = getItemName(option);
                const isSelected = getValue() === optionName;

                let optionDescription: string | null = null;
                if (typeof option !== 'string') {
                  if ('description' in option) {
                    optionDescription = (option as { description: string })
                      .description;
                  } else if ('descricao' in option) {
                    optionDescription = (option as { descricao: string })
                      .descricao;
                  }
                }

                return (
                  <FormControlLabel
                    key={optionName}
                    value={optionName}
                    control={<Radio />}
                    label={
                      hasDescriptions ? (
                        <Box>
                          <Typography variant='body1'>{optionName}</Typography>
                          {optionDescription && (
                            <Typography
                              variant='body2'
                              sx={{
                                color: 'text.secondary',
                              }}
                            >
                              {optionDescription}
                            </Typography>
                          )}
                        </Box>
                      ) : (
                        optionName
                      )
                    }
                    sx={{
                      ml: 0,
                      py: 1,
                      px: 1,
                      borderRadius: 1,
                      transition: 'background-color 0.2s',
                      ...(isSelected && {
                        bgcolor: 'action.selected',
                        borderLeft: 3,
                        borderColor: 'primary.main',
                      }),
                    }}
                  />
                );
              })}
            </RadioGroup>
          </FormControl>
          {intelligenceSkillField}
          {renderGrantedPowerRequirements()}
        </Box>
      );
    }

    // Multiple selection - use checkboxes
    return (
      <Box
        key={requirementIndex}
        sx={{
          mb: 2,
        }}
      >
        <Typography variant='subtitle1' gutterBottom>
          {label}
        </Typography>
        <Typography
          variant='caption'
          sx={{
            color: 'text.secondary',
            display: 'block',
          }}
        >
          Selecionados: {currentCount} / {effectivePick}
        </Typography>
        {effectivePick < pick && (
          <Alert severity='info' sx={{ mb: 1 }}>
            Você já possui {pick - effectivePick} proficiência(s) desta seleção.
          </Alert>
        )}
        {shouldShowSearch && (
          <>
            <TextField
              fullWidth
              size='small'
              placeholder='Buscar por nome ou descrição...'
              value={searchQuery}
              onChange={(e) =>
                updateSearchQuery(requirementIndex, e.target.value)
              }
              sx={{ mt: 1, mb: 2 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position='start'>
                      <SearchIcon />
                    </InputAdornment>
                  ),
                },
              }}
            />

            {availableOptions.length === 0 && searchQuery && (
              <Typography
                variant='body2'
                sx={{
                  color: 'text.secondary',
                  mb: 2,
                }}
              >
                Nenhuma opção encontrada para &quot;{searchQuery}&quot;
              </Typography>
            )}

            {searchQuery && availableOptions.length > 0 && (
              <Typography
                variant='body2'
                sx={{
                  color: 'text.secondary',
                  mb: 2,
                }}
              >
                {availableOptions.length}{' '}
                {availableOptions.length === 1
                  ? 'opção encontrada'
                  : 'opções encontradas'}
              </Typography>
            )}
          </>
        )}
        <FormControl component='fieldset' fullWidth>
          <FormGroup>
            {availableOptions.map((option) => {
              const optionName = getItemName(option);

              let optionDescription: string | null = null;
              if (typeof option !== 'string') {
                if ('description' in option) {
                  optionDescription = (option as { description: string })
                    .description;
                } else if ('descricao' in option) {
                  optionDescription = (option as { descricao: string })
                    .descricao;
                }
              }

              const isSelected = isItemSelected(powerName, type, option);
              const isDisabled = !isSelected && currentCount >= effectivePick;

              return (
                <FormControlLabel
                  key={optionName}
                  control={
                    <Checkbox
                      checked={isSelected}
                      onChange={(e) => {
                        handleSelection(
                          powerName,
                          type,
                          option,
                          e.target.checked,
                          effectivePick
                        );
                        // Ao desmarcar um poder concedido, esquecer as escolhas
                        // que ele exigia — senão sobra seleção órfã de um poder
                        // que o personagem não tem mais.
                        if (
                          !e.target.checked &&
                          (type === 'getGeneralPower' ||
                            type === 'getClassPower') &&
                          selections[optionName]
                        ) {
                          onChange({
                            ...selections,
                            [powerName]: {
                              ...powerSelections,
                              powers: (powerSelections.powers || []).filter(
                                (selected) =>
                                  getItemName(selected) !== optionName
                              ),
                            },
                            [optionName]: {},
                          });
                        }
                      }}
                      disabled={isDisabled}
                    />
                  }
                  label={
                    hasDescriptions ? (
                      <Box>
                        <Typography variant='body1'>{optionName}</Typography>
                        {optionDescription && (
                          <Typography
                            variant='body2'
                            sx={{
                              color: 'text.secondary',
                            }}
                          >
                            {optionDescription}
                          </Typography>
                        )}
                      </Box>
                    ) : (
                      optionName
                    )
                  }
                  sx={{
                    ml: 0,
                    py: 1,
                    px: 1,
                    borderRadius: 1,
                    transition: 'background-color 0.2s',
                    ...(isSelected && {
                      bgcolor: 'action.selected',
                      borderLeft: 3,
                      borderColor: 'primary.main',
                    }),
                  }}
                />
              );
            })}
          </FormGroup>
        </FormControl>
        {intelligenceSkillField}
        {renderGrantedPowerRequirements()}
      </Box>
    );
  };

  // Requisito de outro caminho (ex.: Rei Mercenário) não aparece nem é contado.
  const applicableRequirements = allRequirements
    .map((powerReq) => ({
      ...powerReq,
      requirements: powerReq.requirements.filter((requirement) =>
        isRequirementApplicable(requirement, sheetForFiltering)
      ),
    }))
    .filter((powerReq) => powerReq.requirements.length > 0);

  const getSourceLabel = (source: 'race' | 'class' | 'origin'): string => {
    switch (source) {
      case 'race':
        return 'Raça';
      case 'class':
        return 'Classe';
      case 'origin':
        return 'Origem';
      default:
        return '';
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography
        variant='body1'
        sx={{
          color: 'text.secondary',
        }}
      >
        Alguns dos seus poderes requerem seleções manuais. Escolha as opções
        abaixo para cada poder:
      </Typography>
      {applicableRequirements.map((powerReq) => (
        <Accordion
          key={requirementKey(powerReq)}
          defaultExpanded={
            initialAccordions.current.keys.has(requirementKey(powerReq))
              ? initialAccordions.current.expanded
              : true
          }
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Typography variant='h6'>{powerReq.powerName}</Typography>
              <Typography
                variant='caption'
                sx={{
                  color: 'text.secondary',
                }}
              >
                {getSourceLabel(powerReq.source)} •{' '}
                {powerReq.requirements.length} seleç
                {powerReq.requirements.length > 1 ? 'ões' : 'ão'} necessária
                {powerReq.requirements.length > 1 ? 's' : ''}
              </Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            {powerReq.requirements.map((requirement, reqIndex) => (
              <React.Fragment
                key={`${powerReq.powerName}-req-${requirement.type}-${requirement.label}`}
              >
                {renderRequirement(powerReq.powerName, requirement, reqIndex)}
                {reqIndex < powerReq.requirements.length - 1 && (
                  <Divider sx={{ my: 2 }} />
                )}
              </React.Fragment>
            ))}
          </AccordionDetails>
        </Accordion>
      ))}
      {golpePessoalDialogPower && (
        <GolpePessoalBuilder
          open={!!golpePessoalDialogPower}
          sheet={sheetForFiltering}
          activeSupplements={supplements}
          initialBuild={selections[golpePessoalDialogPower]?.golpePessoalBuild}
          onClose={() => setGolpePessoalDialogPower(null)}
          onConfirm={(build: GolpePessoalBuild) => {
            const powerName = golpePessoalDialogPower;
            onChange({
              ...selections,
              [powerName]: {
                ...(selections[powerName] || {}),
                golpePessoalBuild: build,
              },
            });
            setGolpePessoalDialogPower(null);
          }}
        />
      )}
    </Box>
  );
};

export default PowerEffectSelectionStep;

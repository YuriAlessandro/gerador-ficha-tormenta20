import _ from 'lodash';
import CharacterSheet, {
  EnabledManeuver,
  SheetAction,
  SheetBonus,
} from '../interfaces/CharacterSheet';
import { ClassAbility } from '../interfaces/Class';
import { RaceAbility } from '../interfaces/Race';
import { DUENDE_PRESENTES } from '../data/systems/tormenta20/herois-de-arton/races/duende-config';
import { CharacterAttributes } from '../interfaces/Character';
import Bag from '../interfaces/Bag';
import { WeaponOverride } from '../interfaces/Equipment';
import { isManeuverId } from './maneuvers';
import { Atributo } from '../data/systems/tormenta20/atributos';
import PROFICIENCIAS from '../data/systems/tormenta20/proficiencias';
import { RACE_SIZES } from '../data/systems/tormenta20/races/raceSizes/raceSizes';
import RACE_COUNTS_AS from '../data/systems/tormenta20/races/raceCountsAs';
import { migrateNotesToJournal } from './playerJournal';
import {
  migrateLegacyOficioArtesao,
  migrateLegacyPowerNames,
} from './migrateSheet';
import { stepUpDamage } from './weaponDamageStep';
import { getCompanionTrickDefinition } from '../data/systems/tormenta20/herois-de-arton/companion/companionTricks';
import GRANTED_POWERS from '../data/systems/tormenta20/powers/grantedPowers';
import { dataRegistry } from '../data/registry';
import { SupplementId } from '../types/supplement.types';
import { GeneralPower, GeneralPowerType } from '../interfaces/Poderes';
import { getSuragelAlternativeAbility } from '../data/systems/tormenta20/deuses-de-arton/races/suragelAbilities';
import {
  KAIJIN_CHARISMA_EXEMPT_POWER_NAMES,
  KAIJIN_REFRESHED_DESCRIPTIONS,
  TERROR_VIVO_ABILITY_NAME,
} from '../data/systems/tormenta20/ameacas-de-arton/races/kaijin';
import {
  CENTAURO_REFRESHED_DESCRIPTIONS,
  CENTAURO_REFRESHED_PREREQ_HOOKS,
} from '../data/systems/tormenta20/ameacas-de-arton/races/centauro';
import { HOBGOBLIN_REFRESHED_DESCRIPTIONS } from '../data/systems/tormenta20/ameacas-de-arton/races/hobgoblin';
import { applyAcuidadeComArma } from './powers/acuidadeComArma';
import SATIRO, {
  SATIRO_REFRESHED_ABILITIES,
} from '../data/systems/tormenta20/herois-de-arton/races/satiro';
import EIRADAAN from '../data/systems/tormenta20/herois-de-arton/races/eiradaan';
import { MAGIA_INSTINTIVA } from './spells/keyAttribute';
import { getDistinctionById } from '../premium/data/distinctions';
import { getComplicationByName } from '../premium/data/complications';
import { getAgeBracket } from '../premium/data/ageBrackets';
import { getAgeComplicationByName } from '../premium/data/ageComplications';
import { getBaseAgeStage, getBaseAgeStageForYears } from './ages';
import { WILD_SHAPE_POWER_KEY } from '../premium/data/wildShapes';
import { RETIRED_ACTIVE_POWER_KEYS } from '../premium/data/activePowers';
import { CustomPower } from '../interfaces/CustomPower';
import { sanitizeEngenhoca } from './spells/sanitizeEngenhoca';
import { sanitizeCustomPowerBonuses } from './powers/customPowerBonuses';
import {
  ARQUEIRO_SHEET_BONUSES,
  ESGRIMISTA_SHEET_BONUSES,
  MAGO_VERMELHO_SHEET_BONUSES,
  ESTILO_DE_DISPARO_SHEET_BONUSES,
  INEXPUGNAVEL_SHEET_BONUSES,
  PELE_DE_ACO_SHEET_BONUSES,
} from '../data/systems/tormenta20/powers/classPowerSheetBonuses';
import {
  DEFESA_ARMADA_SHEET_BONUSES,
  ESTILO_CLASSICO_SHEET_BONUSES,
  ESTILO_DE_ARREMESSO_SHEET_BONUSES,
  ESTILO_DE_DUAS_MAOS_SHEET_BONUSES,
} from '../data/systems/tormenta20/powers/combatStyleSheetBonuses';
import {
  BOLSOES_INSANOS_SHEET_BONUSES,
  CARAPACA_CORROMPIDA_SHEET_BONUSES,
  CORPO_ABERRANTE_SHEET_BONUSES,
  PELE_CORROMPIDA_SHEET_BONUSES,
} from '../data/systems/tormenta20/powers/tormentaPowerSheetBonuses';
import { CITADINO_SHEET_BONUSES } from '../data/systems/tormenta20/herois-de-arton/powers/racePowers';
import { HEROI_DOS_SETE_INSTRUMENTOS_SHEET_BONUSES } from '../data/systems/tormenta20/herois-de-arton/powers/destinyPowers';
import {
  CAVALEIRO_DO_REINO_ACTIONS,
  ESCUDEIRO_APRENDIZ_BONUSES,
  MARQUES_SHEET_BONUSES,
} from '../data/systems/tormenta20/herois-de-arton/variantClasses/vassaloSheetBonuses';
import { updateUnarmedRolls } from './unarmedDamage';
import {
  refreshFeiticeiroLinhagemAbility,
  syncFeiticeiroHerancas,
} from './powers/feiticeiroHeranca';

const VALID_ATRIBUTOS = Object.values(Atributo) as string[];

// Todos os suplementos, não só os ativos na ficha: este mapa serve só de
// lookup por nome para o refresh abaixo, então incluir suplementos inativos
// não vaza nada — só garante que um poder concedido por um suplemento (ex.:
// Biblioteca Divina, em Deuses de Arton) seja encontrado independentemente de
// quais suplementos a ficha tinha ativos quando foi salva.
//
// Lazy (e não no topo do módulo): `dataRegistry` ainda não terminou de
// inicializar no momento em que este módulo é avaliado (import circular via
// `general.ts`), então chamar `getPowersBySupplements` de cara quebra com
// "Cannot read properties of undefined".
let grantedPowersByNameCache: Map<string, GeneralPower> | null = null;
function getGrantedPowersByName(): Map<string, GeneralPower> {
  if (!grantedPowersByNameCache) {
    grantedPowersByNameCache = new Map(
      [
        ...Object.values(GRANTED_POWERS),
        ...dataRegistry.getPowersBySupplements(Object.values(SupplementId))
          .CONCEDIDOS,
      ].map((power) => [power.name, power])
    );
  }
  return grantedPowersByNameCache;
}

// Poderes cujos `sheetBonuses` passaram a existir depois de já haver fichas
// salvas com a cópia embutida SEM automação (Arqueiro, Esgrimista, Estilo de
// Disparo, Inexpugnável). Refrescamos a cópia embutida pelo dado atual para que
// a automação alcance essas fichas — mesmo princípio do refresh de poderes
// concedidos (GRANTED_POWERS) logo abaixo. Homebrew de mesmo nome ficaria com
// bônus sobrescrito, mas nenhum destes é reproduzível como homebrew hoje.
//
// Os três poderes da Tormenta abaixo são OBRIGATÓRIOS, não cosméticos:
// - Carapaça Corrompida e Pele Corrompida tinham a RD hardcoded por nome nos
//   dois motores; ao migrar para `sheetBonuses`, quem já tem o poder PERDERIA a
//   RD sem este refresh.
// - Bolsões Insanos era `Fixed: 2`, ignorando o "+1 para cada outro poder da
//   Tormenta"; sem o refresh a cópia errada fica travada para sempre.
// - Corpo Aberrante nunca teve automação NENHUMA (era texto puro). A cópia
//   embutida é o que `collectUnarmedStepBonuses` lê quando a ficha ainda não
//   passou por um recálculo, então sem o refresh o poder continua inerte em
//   toda ficha já salva.
//
// Os estilos de combate (Estilo Clássico, Estilo de Duas Mãos, Estilo de
// Arremesso) eram texto puro ou só parcialmente automatizados — sem o refresh,
// a ficha de quem já tinha o poder continuaria sem o bônus. Idem Pele de Aço e
// Defesa Armada, que eram texto puro. Idem Citadino (poder racial de Heróis de
// Arton), Herói dos Sete Instrumentos (poder de destino de Heróis de Arton)
// e Mago Vermelho (Bardo, Heróis de Arton).
const REFRESHED_POWER_BONUSES_BY_NAME = new Map<string, SheetBonus[]>([
  ['Arqueiro', ARQUEIRO_SHEET_BONUSES],
  ['Esgrimista', ESGRIMISTA_SHEET_BONUSES],
  ['Estilo de Disparo', ESTILO_DE_DISPARO_SHEET_BONUSES],
  ['Inexpugnável', INEXPUGNAVEL_SHEET_BONUSES],
  ['Carapaça Corrompida', CARAPACA_CORROMPIDA_SHEET_BONUSES],
  ['Pele Corrompida', PELE_CORROMPIDA_SHEET_BONUSES],
  ['Bolsões Insanos', BOLSOES_INSANOS_SHEET_BONUSES],
  ['Corpo Aberrante', CORPO_ABERRANTE_SHEET_BONUSES],
  ['Estilo Clássico', ESTILO_CLASSICO_SHEET_BONUSES],
  ['Estilo de Duas Mãos', ESTILO_DE_DUAS_MAOS_SHEET_BONUSES],
  ['Estilo de Arremesso', ESTILO_DE_ARREMESSO_SHEET_BONUSES],
  ['Pele de Aço', PELE_DE_ACO_SHEET_BONUSES],
  ['Defesa Armada', DEFESA_ARMADA_SHEET_BONUSES],
  ['Mago Vermelho', MAGO_VERMELHO_SHEET_BONUSES],
  ['Citadino', CITADINO_SHEET_BONUSES],
  ['Herói dos Sete Instrumentos', HEROI_DOS_SETE_INSTRUMENTOS_SHEET_BONUSES],
  // Recebido fora da devoção (Linhagem Abençoada): mora em `generalPowers`.
  ['Fé Guerreira', GRANTED_POWERS.FE_GUERREIRA.sheetBonuses ?? []],
]);

function refreshPowerBonuses<
  T extends { name: string; sheetBonuses?: SheetBonus[] }
>(power: T): T {
  const bonuses = REFRESHED_POWER_BONUSES_BY_NAME.get(power.name);
  if (!bonuses) return power;
  return { ...power, sheetBonuses: _.cloneDeep(bonuses) };
}

// Mesmo princípio, para habilidades de classe (`classe.abilities` e
// `classe.originalAbilities` são cópias embutidas). Por classe, para o nome da
// habilidade não alcançar outra classe ou homebrew.
const REFRESHED_ABILITIES: Record<
  string,
  Record<string, (ability: ClassAbility) => ClassAbility>
> = {
  Vassalo: {
    Marquês: (ability) => ({
      ...ability,
      sheetBonuses: _.cloneDeep(MARQUES_SHEET_BONUSES),
    }),
    'Cavaleiro do Reino': (ability) => ({
      ...ability,
      sheetActions: _.cloneDeep(CAVALEIRO_DO_REINO_ACTIONS),
    }),
    'Escudeiro Aprendiz': (ability) => ({
      ...ability,
      sheetActions: ability.sheetActions?.map((entry) =>
        entry.action.type === 'addProficiency'
          ? {
              ...entry,
              action: {
                ...entry.action,
                bonusesIfOwned: _.cloneDeep(ESCUDEIRO_APRENDIZ_BONUSES),
              },
            }
          : entry
      ),
    }),
  },
};

function refreshClassAbility(
  ability: ClassAbility,
  className: string
): ClassAbility {
  const refresh =
    REFRESHED_ABILITIES[ability.sourceClassName ?? className]?.[ability.name];
  return refresh ? refresh(ability) : ability;
}

// Habilidades de RAÇA (e o poder falso que uma delas concede) cujo texto
// divergia da fonte oficial. Fichas antigas embutem a cópia errada e abrir uma
// ficha não dispara recálculo, então a correção do dado sozinha só alcançaria
// fichas novas.
//
// Allowlist em vez de refresh genérico das habilidades pelo catálogo da raça:
// várias raças variam a descrição por instância (Osteon, Lefou, Golem,
// variantes de atributo), e um match cego por nome apagaria essa variação.
const REFRESHED_DESCRIPTIONS_BY_NAME = new Map<string, string>([
  ...Object.entries(KAIJIN_REFRESHED_DESCRIPTIONS),
  ...Object.entries(CENTAURO_REFRESHED_DESCRIPTIONS),
  ...Object.entries(HOBGOBLIN_REFRESHED_DESCRIPTIONS),
]);

const DUENDE_PRESENTES_BY_NAME = new Map<string, RaceAbility>(
  Object.values(DUENDE_PRESENTES).map(({ ability }) => [ability.name, ability])
);

function refreshDuendePresente<
  T extends {
    name: string;
    description?: string;
    sheetActions?: SheetAction[];
    sheetBonuses?: SheetBonus[];
  }
>(entry: T): T {
  const current = DUENDE_PRESENTES_BY_NAME.get(entry.name);
  if (!current) return entry;
  return {
    ...entry,
    description: current.description,
    sheetActions: _.cloneDeep(current.sheetActions),
    sheetBonuses: _.cloneDeep(current.sheetBonuses),
  };
}

/**
 * Sátiro: Pernas Caprinas (Destreza no Atletismo) e Marrada (arma natural) eram
 * só texto. A ficha embute a cópia da habilidade da criação; com a mecânica
 * nova na cópia, o próximo recálculo aplica. Allowlist + gate na raça, como o
 * Duende: os nomes são da raça e não há variação por instância a preservar.
 */
function refreshSatiroAbility<
  T extends {
    name: string;
    sheetActions?: SheetAction[];
    sheetBonuses?: SheetBonus[];
  }
>(entry: T): T {
  if (!SATIRO_REFRESHED_ABILITIES.includes(entry.name)) return entry;
  const current = SATIRO.abilities.find((a) => a.name === entry.name);
  if (!current) return entry;
  return {
    ...entry,
    sheetActions: _.cloneDeep(current.sheetActions),
    sheetBonuses: _.cloneDeep(current.sheetBonuses),
  };
}

/** Magia Instintiva (Eiradaan): Sabedoria em Misticismo era só texto. */
function refreshEiradaanAbility<
  T extends { name: string; sheetBonuses?: SheetBonus[] }
>(entry: T): T {
  if (entry.name !== MAGIA_INSTINTIVA) return entry;
  const current = EIRADAAN.abilities.find((a) => a.name === entry.name);
  return { ...entry, sheetBonuses: _.cloneDeep(current?.sheetBonuses) };
}

/**
 * Poderes de distinção guardam a cópia de quando foram escolhidos. O catálogo
 * manda nos bônus: a automação nova (Cavaleiro Rústico) alcança a ficha salva.
 */
function refreshDistinctionPower(power: GeneralPower): GeneralPower {
  if (power.type !== GeneralPowerType.DISTINCAO || !power.distinctionId)
    return power;
  const current = getDistinctionById(power.distinctionId)?.powers.find(
    (p) => p.name === power.name
  );
  if (!current?.sheetBonuses) return power;
  return { ...power, sheetBonuses: _.cloneDeep(current.sheetBonuses) };
}

function refreshDescription<T extends { name: string; description?: string }>(
  entry: T
): T {
  const description = REFRESHED_DESCRIPTIONS_BY_NAME.get(entry.name);
  if (!description) return entry;
  return { ...entry, description };
}

/**
 * Refresh dos hooks de pré-requisito das habilidades do CENTAURO. Diferente do
 * refresh de descrição acima, este não é cosmético: os valores errados liberavam
 * poderes de verdade na ficha (ver `CENTAURO_REFRESHED_PREREQ_HOOKS`), e
 * `isPowerAvailable`/`PowersEditor` leem a cópia embutida na ficha, nunca o
 * catálogo — sem isto a correção só alcançaria fichas novas.
 *
 * Gated pelo nome da raça (e não por um mapa global por nome de habilidade, como
 * as descrições) porque aqui se está DESFAZENDO algo que já vale na ficha.
 */
function refreshCentauroPrereqHooks<
  T extends {
    name: string;
    bypassPrereqForPowersNamed?: string[];
    grantsPowerRequirements?: string[];
  }
>(ability: T): T {
  const hooks = CENTAURO_REFRESHED_PREREQ_HOOKS[ability.name];
  if (!hooks) return ability;

  const refreshed = { ...ability };
  if (hooks.bypassPrereqForPowersNamed) {
    refreshed.bypassPrereqForPowersNamed = [
      ...hooks.bypassPrereqForPowersNamed,
    ];
  } else {
    delete refreshed.bypassPrereqForPowersNamed;
  }
  if (hooks.grantsPowerRequirements) {
    refreshed.grantsPowerRequirements = [...hooks.grantsPowerRequirements];
  } else {
    delete refreshed.grantsPowerRequirements;
  }
  return refreshed;
}

/**
 * A arma natural do Centauro nasceu com `tipo: 'Perf.'` (o livro diz impacto). A
 * cópia que está na mochila da ficha é intocável pelo recálculo: o handler de
 * `addEquipment` é pulado por `isActionAlreadyApplied` assim que existe a entrada
 * `EquipmentAdded` no `sheetActionHistory`, então a arma errada ficaria congelada
 * para sempre. Curamos o campo in loco.
 *
 * Mutação direta em vez de `bag.addEquipment`: reinjetar o item o faria receber
 * um `id` novo, o que desequiparia a arma (os slots de mão apontam para o id) e
 * embaralharia o `displayOrder`. `tipo` não entra em nenhum cálculo — só na
 * exibição e no PDF.
 *
 * Gate triplo (raça + nome do item + valor antigo) para não encostar em uma arma
 * homebrew chamada "Cascos" e para ser idempotente numa segunda passada.
 */
function healCentauroHoovesDamageType(sheet: CharacterSheet): void {
  if (sheet.raca?.name !== 'Centauro') return;
  const weapons = sheet.bag?.equipments?.Arma;
  if (!Array.isArray(weapons)) return;
  weapons.forEach((weapon) => {
    if (weapon?.nome === 'Cascos' && weapon.tipo === 'Perf.') {
      // eslint-disable-next-line no-param-reassign
      weapon.tipo = 'Impac.';
    }
  });
}

/**
 * Arma natural de raça Grande guardava o dado IMPRESSO no livro (1d8), que já é
 * o valor para o tamanho Grande, e o passo de dano por tamanho do recálculo
 * (Step 11.7) somava +1 em cima: Chifres e Cascos saíam 1d10. Os dados agora
 * guardam a base Médio-equivalente (1d6), como a Mordida do Urso, mas a cópia
 * da mochila é congelada (o `addEquipment` não roda de novo, ver
 * `healCentauroHoovesDamageType`), então curamos a ficha salva aqui.
 *
 * - Com `baseDano` (a arma já passou pelo recálculo): rebaixa a base para 1d6 e
 *   desce um passo no `dano` bakeado, para a ficha já abrir certa, sem esperar
 *   a próxima edição. Outros passos e o "+N" bakeados são preservados.
 * - Sem `baseDano` (ficha que nunca foi recalculada): o `dano` 1d8 exibido já
 *   está certo; só gravamos a base 1d6 para o próximo recálculo não inflar.
 *
 * Arma editada à mão fica intocada: o recálculo preserva os valores do usuário.
 * Gate triplo (raça + nome + valor antigo) como na cura do `tipo`; idempotente
 * porque a segunda passada já encontra `baseDano` 1d6.
 */
const LARGE_RACE_NATURAL_WEAPONS: Record<string, string> = {
  Ceratops: 'Chifres',
  Centauro: 'Cascos',
};

function healLargeRaceNaturalWeaponDamage(sheet: CharacterSheet): void {
  const weaponName = LARGE_RACE_NATURAL_WEAPONS[sheet.raca?.name];
  if (!weaponName) return;
  const weapons = sheet.bag?.equipments?.Arma;
  if (!Array.isArray(weapons)) return;
  weapons.forEach((weapon) => {
    if (weapon?.nome !== weaponName || weapon.hasManualEdits) return;
    if (weapon.baseDano === '1d8') {
      // eslint-disable-next-line no-param-reassign
      weapon.baseDano = '1d6';
      if (weapon.dano) {
        // eslint-disable-next-line no-param-reassign
        weapon.dano = stepUpDamage(weapon.dano, -1);
      }
    } else if (!weapon.baseDano && weapon.dano === '1d8') {
      // eslint-disable-next-line no-param-reassign
      weapon.baseDano = '1d6';
    }
  });
}

// Poderes que sempre contaram como poder da Tormenta "exceto para perda de
// Carisma", mas cujo dado não setava a flag que implementa a ressalva. Ela é
// campo novo, então a cópia embutida nas fichas salvas não a tem — sem este
// carimbo a correção só alcançaria fichas novas.
const CHARISMA_EXEMPT_POWER_NAMES = new Set<string>(
  KAIJIN_CHARISMA_EXEMPT_POWER_NAMES
);

function refreshCharismaExemption<
  T extends { name: string; tormentaCountExcludesCharisma?: boolean }
>(power: T): T {
  if (!CHARISMA_EXEMPT_POWER_NAMES.has(power.name)) return power;
  if (power.tormentaCountExcludesCharisma) return power;
  return { ...power, tormentaCountExcludesCharisma: true };
}

/**
 * Terror Vivo (Kaijin): "recebe um poder da Tormenta à sua escolha, que não
 * conta para perda de Carisma".
 *
 * Diferente de Couraça Rúbea e Disforme, o poder isento VARIA por ficha — não
 * dá para carimbar por nome como o `refreshCharismaExemption` acima. Quem diz
 * qual foi é o `sheetActionHistory`: o handler de `getGeneralPower` grava uma
 * entrada com `powerName: 'Terror Vivo'` e um recibo `PowerAdded` por poder
 * concedido.
 *
 * Sem isto a correção do dado só alcançaria ficha nova: o objeto empurrado para
 * `generalPowers` é a cópia do catálogo da época, sem a flag — e o Kaijin
 * seguiria perdendo Carisma por uma habilidade que o livro isenta.
 */
function refreshTerrorVivoCharismaExemption(sheet: CharacterSheet): void {
  if (!sheet.generalPowers?.length || !sheet.sheetActionHistory?.length) return;

  const granted = new Set<string>();
  sheet.sheetActionHistory.forEach((entry) => {
    const fromTerrorVivo =
      entry?.powerName === TERROR_VIVO_ABILITY_NAME ||
      (entry?.source?.type === 'power' &&
        entry.source.name === TERROR_VIVO_ABILITY_NAME);
    if (!fromTerrorVivo) return;
    entry.changes?.forEach((change) => {
      if (change?.type === 'PowerAdded') granted.add(change.powerName);
    });
  });

  if (granted.size === 0) return;

  sheet.generalPowers = sheet.generalPowers.map((power) =>
    granted.has(power.name) && !power.tormentaCountExcludesCharisma
      ? { ...power, tormentaCountExcludesCharisma: true }
      : power
  );
}

// Poderes de ORIGEM cujos `sheetBonuses` DEIXARAM de valer sempre. Ao contrário
// dos refreshes acima (que só ligam automação nova), aqui é preciso também
// DESFAZER o que já foi aplicado: abrir uma ficha não dispara recálculo, então
// `sheetBonuses` e `completeSkills[].others` persistidos manteriam o bônus para
// sempre em quem já tinha a origem.
//
// Procurado: Vivo ou Morto — o +5 em Intimidação e o –5 em Diplomacia só valem
// contra quem, a critério do mestre, reconhece o personagem; viraram efeito
// ativo (`origin:procurado-vivo-ou-morto`). Allowlist em vez de refresh
// genérico das origens: homebrew e ajustes do usuário ficam intocados.
const ORIGIN_POWER_BONUSES_BY_NAME = new Map<string, SheetBonus[]>([
  ['Procurado: Vivo ou Morto', []],
]);

/**
 * Desfaz um `sheetBonus` de perícia que já estava aplicado e persistido na
 * ficha: remove a entrada de `sheetBonuses` (some do detalhamento do "Outros")
 * e devolve o valor a `completeSkills[].others` (some do número exibido).
 *
 * Só trata `Skill` + `Fixed`, que é o que os poderes desta allowlist aplicavam;
 * qualquer outra forma sai de `sheetBonuses` e o valor derivado se acerta no
 * próximo recálculo. `manualOthers` não é tocado.
 */
function undoPersistedSkillBonus(
  sheet: CharacterSheet,
  stale: SheetBonus
): void {
  const index = sheet.sheetBonuses.findIndex((bonus) =>
    _.isEqual(bonus, stale)
  );
  if (index === -1) return;
  sheet.sheetBonuses.splice(index, 1);

  const { target, modifier } = stale;
  if (target.type !== 'Skill' || modifier.type !== 'Fixed') return;

  const skill = sheet.completeSkills?.find((sk) => sk?.name === target.name);
  if (!skill || typeof skill.others !== 'number') return;
  skill.others -= modifier.value;
}

/**
 * Refresca a cópia embutida de um poder de origem pelo dado atual, desfazendo
 * os bônus que deixaram de existir. Idempotente: na segunda passada a cópia
 * embutida já está atualizada, então não sobra nada para desfazer.
 */
function refreshOriginPower<
  T extends { name: string; sheetBonuses?: SheetBonus[] }
>(sheet: CharacterSheet, power: T): T {
  const current = ORIGIN_POWER_BONUSES_BY_NAME.get(power.name);
  if (!current) return power;

  (power.sheetBonuses ?? [])
    .filter((stale) => !current.some((bonus) => _.isEqual(bonus, stale)))
    .forEach((stale) => undoPersistedSkillBonus(sheet, stale));

  // Cópia: o array do mapa é do módulo e seria compartilhado por todas as
  // fichas normalizadas na sessão.
  return { ...power, sheetBonuses: _.cloneDeep(current) };
}

const VALID_WEAPON_ATTRIBUTES = new Set([...VALID_ATRIBUTOS, 'Nenhum']);

/**
 * Saneia `enabledManeuvers`: descarta entradas inválidas e repetidas, e o campo
 * some quando não sobra nenhuma.
 */
function sanitizeEnabledManeuvers(sheet: CharacterSheet): void {
  const raw = sheet.enabledManeuvers as unknown;
  if (raw === undefined) return;

  const seen = new Set<string>();
  const cleaned: EnabledManeuver[] = [];
  (Array.isArray(raw) ? (raw as EnabledManeuver[]) : []).forEach((entry) => {
    if (!entry || !isManeuverId(entry.id) || seen.has(entry.id)) return;
    seen.add(entry.id);
    cleaned.push(
      typeof entry.weaponId === 'string'
        ? { id: entry.id, weaponId: entry.weaponId }
        : { id: entry.id }
    );
  });

  if (cleaned.length === 0) delete sheet.enabledManeuvers;
  else sheet.enabledManeuvers = cleaned;
}

/**
 * Saneia `weaponOverrides` (edições sobre armas virtuais). O mapa vem inteiro da
 * nuvem sem schema forte, então descartamos entradas que não são objeto e
 * atributos fora da união; entradas que ficam vazias somem, e o mapa some
 * quando não sobra nenhuma.
 */
function sanitizeWeaponOverrides(sheet: CharacterSheet): void {
  const raw = sheet.weaponOverrides;
  if (raw === undefined) return;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    delete sheet.weaponOverrides;
    return;
  }

  const cleaned: NonNullable<CharacterSheet['weaponOverrides']> = {};
  Object.entries(raw).forEach(([key, entry]) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
    const next: WeaponOverride = {};
    if (typeof entry.customSkill === 'string')
      next.customSkill = entry.customSkill;
    if (VALID_WEAPON_ATTRIBUTES.has(entry.attackAttribute as string))
      next.attackAttribute = entry.attackAttribute;
    if (VALID_WEAPON_ATTRIBUTES.has(entry.damageAttribute as string))
      next.damageAttribute = entry.damageAttribute;
    if (Object.keys(next).length > 0) cleaned[key] = next;
  });

  if (Object.keys(cleaned).length === 0) delete sheet.weaponOverrides;
  else sheet.weaponOverrides = cleaned;
}

/**
 * Saneia os mapas de modificador temporário de atributo (`bonusAtributos`,
 * escrito pelo jogador, e `atributosTemporarios`, derivado do recálculo). Os
 * dois chegam da nuvem sem schema forte, e um valor não-numérico aqui vira NaN
 * em TODA derivação da ficha (perícias, ataque, Defesa, CD, carga).
 *
 * Descarta chaves fora do enum `Atributo` e valores não-finitos, poda zeros e
 * remove o campo quando não sobra nada — mapa vazio persistido viraria ruído no
 * delta da nuvem.
 */
function sanitizeAttributeModifierMaps(sheet: CharacterSheet): void {
  (['bonusAtributos', 'atributosTemporarios'] as const).forEach((field) => {
    const raw = sheet[field];
    if (raw === undefined) return;
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      delete sheet[field];
      return;
    }

    const cleaned: Partial<Record<Atributo, number>> = {};
    Object.entries(raw).forEach(([key, value]) => {
      if (!VALID_ATRIBUTOS.includes(key)) return;
      if (typeof value !== 'number' || !Number.isFinite(value)) return;
      const rounded = Math.trunc(value);
      if (rounded === 0) return;
      cleaned[key as Atributo] = rounded;
    });

    if (Object.keys(cleaned).length === 0) delete sheet[field];
    else sheet[field] = cleaned;
  });
}

/**
 * Saneia os ELEMENTOS dos arrays da ficha. Garantir que os arrays existem não
 * basta: entradas nulas ou sem campos obrigatórios (magia sem `nome`, poder
 * sem `name`, entrada de histórico sem `changes`, step sem `value`) explodem
 * em `.map`/`.localeCompare`/`.forEach` no render do Result e em ~15 pontos do
 * recalculateSheet. Descarta o irrecuperável e repara o reparável.
 */
function sanitizeSheetElements(sheet: CharacterSheet): void {
  sheet.spells = sheet.spells
    .filter((s) => s && typeof s.nome === 'string')
    .map((s) => {
      let spell = s;
      if (spell.engenhoca !== undefined) {
        const engenhoca = sanitizeEngenhoca(spell.engenhoca);
        if (engenhoca) {
          spell = { ...spell, engenhoca };
        } else {
          spell = _.omit(spell, 'engenhoca');
        }
      }
      if (spell.aprimoramentos === undefined) return spell;
      const aprimoramentos = Array.isArray(spell.aprimoramentos)
        ? spell.aprimoramentos.filter((a) => a && typeof a.text === 'string')
        : [];
      return { ...spell, aprimoramentos };
    });

  sheet.skills = sheet.skills.filter((s) => typeof s === 'string');

  sheet.generalPowers = sheet.generalPowers
    .filter((p) => p && typeof p.name === 'string')
    .map(refreshPowerBonuses)
    .map(refreshDistinctionPower)
    .map(refreshDescription)
    .map(refreshCharismaExemption);
  if (sheet.classPowers) {
    sheet.classPowers = Array.isArray(sheet.classPowers)
      ? sheet.classPowers
          .filter((p) => p && typeof p.name === 'string')
          .map(refreshPowerBonuses)
      : [];
  }

  // Poderes personalizados: os `sheetBonuses` são conteúdo de usuário e
  // chegam da nuvem/localStorage sem passar por validação nenhuma. Sanear aqui
  // (o chokepoint de toda carga) em vez de confiar só no `applyCustomPowers`,
  // senão o dado sujo fica gravado para sempre.
  const sanitizeCustomPowerList = (list: CustomPower[]): CustomPower[] =>
    list
      .filter((p) => p && typeof p.name === 'string')
      .map((p) =>
        p.sheetBonuses === undefined
          ? p
          : { ...p, sheetBonuses: sanitizeCustomPowerBonuses(p.sheetBonuses) }
      );
  if (sheet.customPowers !== undefined) {
    sheet.customPowers = Array.isArray(sheet.customPowers)
      ? sanitizeCustomPowerList(sheet.customPowers)
      : [];
  }
  if (sheet.customGrantedPowers !== undefined) {
    sheet.customGrantedPowers = Array.isArray(sheet.customGrantedPowers)
      ? sanitizeCustomPowerList(sheet.customGrantedPowers)
      : [];
  }

  if (sheet.classe) {
    sheet.classe.abilities = sheet.classe.abilities
      .filter((a) => a && typeof a.name === 'string')
      .map((a) => (typeof a.nivel === 'number' ? a : { ...a, nivel: 1 }));
    if (sheet.classe.originalAbilities !== undefined) {
      sheet.classe.originalAbilities = Array.isArray(
        sheet.classe.originalAbilities
      )
        ? sheet.classe.originalAbilities
            .filter((a) => a && typeof a.name === 'string')
            .map((a) => (typeof a.nivel === 'number' ? a : { ...a, nivel: 1 }))
        : undefined;
    }
    sheet.classe.powers = sheet.classe.powers.filter(
      (p) => p && typeof p.name === 'string'
    );

    // Feiticeiro: a cópia embutida da linhagem é de antes de ela treinar
    // Enganação (Feérica) ou dar RD (Dracônica), e as Heranças
    // Aprimorada/Superior eram texto genérico sem efeito.
    sheet.classe.abilities = sheet.classe.abilities.map(
      refreshFeiticeiroLinhagemAbility
    );
    if (sheet.classe.originalAbilities) {
      sheet.classe.originalAbilities = sheet.classe.originalAbilities.map(
        refreshFeiticeiroLinhagemAbility
      );
    }
    syncFeiticeiroHerancas(sheet);

    const className = sheet.classe.name;
    const refreshBonuses = (ability: ClassAbility) =>
      refreshClassAbility(ability, className);
    sheet.classe.abilities = sheet.classe.abilities.map(refreshBonuses);
    sheet.classe.originalAbilities =
      sheet.classe.originalAbilities?.map(refreshBonuses);

    // Proficiência inválida (`null`/`undefined`) quebra tudo que compara nomes:
    // o aviso de não proficiência no Result, o PDF e o editor de proficiências.
    // Fichas antigas têm essas entradas porque o sorteio completava com
    // `undefined` quando as opções acabavam (ver pickFromArray).
    sheet.classe.proficiencias = sheet.classe.proficiencias.filter(
      (p) => typeof p === 'string' && p.length > 0
    );
  }
  if (sheet.customProficiencias !== undefined) {
    sheet.customProficiencias = Array.isArray(sheet.customProficiencias)
      ? sheet.customProficiencias.filter(
          (p) => typeof p === 'string' && p.length > 0
        )
      : undefined;
  }
  if (sheet.removedProficiencias !== undefined) {
    sheet.removedProficiencias = Array.isArray(sheet.removedProficiencias)
      ? sheet.removedProficiencias.filter(
          (p) => typeof p === 'string' && p.length > 0
        )
      : undefined;
  }

  if (sheet.raca) {
    sheet.raca.abilities = sheet.raca.abilities
      .filter((a) => a && typeof a.name === 'string')
      .map(refreshDescription);

    // `countsAsRaces` é dado estático de catálogo (nunca escolha do usuário),
    // então sobrescrever pelo mapa atual cura fichas salvas antes do campo
    // existir — sem isso, um Soterrado do localStorage continuaria sem acesso
    // aos poderes de raça de Osteon. O caminho da nuvem tem a cura equivalente
    // em `rehydrateSheet`.
    const countsAs = RACE_COUNTS_AS[sheet.raca.name];
    if (countsAs) sheet.raca.countsAsRaces = countsAs;

    // Presentes do Duende: os que concedem magia eram só texto (ou só um
    // sentido). A ficha embute a cópia antiga tanto em `raca.abilities` (os três
    // da criação) quanto em `generalPowers` (os pegos ao subir de nível); com a
    // ação nova na cópia, o próximo recálculo concede a magia. Gate na raça
    // porque "Enfeitiçar", "Invisibilidade" e "Voo" são nomes genéricos demais
    // para um refresh global por nome.
    if (sheet.raca.name === 'Duende') {
      sheet.raca.abilities = sheet.raca.abilities.map(refreshDuendePresente);
      sheet.generalPowers = sheet.generalPowers.map((power) =>
        power.type === GeneralPowerType.RACA
          ? refreshDuendePresente(power)
          : power
      );
    }

    if (sheet.raca.name === EIRADAAN.name) {
      sheet.raca.abilities = sheet.raca.abilities.map(refreshEiradaanAbility);
    }

    if (sheet.raca.name === 'Sátiro') {
      sheet.raca.abilities = sheet.raca.abilities.map(refreshSatiroAbility);
    }

    if (sheet.raca.name === 'Centauro') {
      sheet.raca.abilities = sheet.raca.abilities.map(
        refreshCentauroPrereqHooks
      );
      healCentauroHoovesDamageType(sheet);
    }

    healLargeRaceNaturalWeaponDamage(sheet);

    // Mesmo princípio do refresh de poderes concedidos abaixo: a ficha embute a
    // cópia da herança de Suraggel da época em que foi escolhida, e antes de
    // jul/2026 essa cópia levava só 4 campos. Refrescar pelo catálogo atual faz
    // as escolhas mecanizadas depois (habilidade élfica de Nivenciuén, forma
    // selvagem de Arbória/Chacina) alcançarem fichas antigas.
    if (sheet.suragelAbility) {
      const current = getSuragelAlternativeAbility(sheet.suragelAbility);
      const index = sheet.raca.abilities.findIndex(
        (a) => a.name === sheet.suragelAbility
      );
      if (current && index !== -1) {
        sheet.raca.abilities[index] = {
          ...sheet.raca.abilities[index],
          description: current.description,
          sheetBonuses: current.sheetBonuses,
          sheetActions: current.sheetActions,
        };
      }
    }
  }

  if (sheet.devoto) {
    // Fichas salvas embutem a cópia do poder da época em que foi escolhido; os
    // recálculos aplicam essa cópia, não a definição atual. Refrescar
    // `sheetBonuses`/`description` pelo dado atual para que correções nos
    // poderes concedidos alcancem fichas antigas. Poderes fora do core
    // (homebrew/outras fontes) não têm match e ficam intocados.
    sheet.devoto.poderes = sheet.devoto.poderes
      .filter((p) => p && typeof p.name === 'string')
      .map((p) => {
        const current = getGrantedPowersByName().get(p.name);
        if (!current) return p;
        const refreshed = {
          ...p,
          description: current.description,
          sheetBonuses: current.sheetBonuses,
          // `sheetActions` carrega `perTierAboveIniciante` (ex.: Biblioteca
          // Divina): sem refrescar isto também, uma ficha salva antes desse
          // campo existir fica travada na perícia-piso para sempre, mesmo
          // depois da correção do catálogo.
          sheetActions: current.sheetActions,
        };
        // "Conta como o poder X para pré-requisitos": campo novo, ausente das
        // cópias antigas. Segue o dado atual nos dois sentidos.
        if (current.grantsPowerRequirements) {
          refreshed.grantsPowerRequirements = [
            ...current.grantsPowerRequirements,
          ];
        } else {
          delete refreshed.grantsPowerRequirements;
        }
        return refreshed;
      });
  }

  if (sheet.origin) {
    sheet.origin.powers = Array.isArray(sheet.origin.powers)
      ? sheet.origin.powers
          .filter((p) => p && typeof p.name === 'string')
          .map((p) => refreshOriginPower(sheet, p))
      : [];
  }

  if (sheet.complication) {
    // Mesmo princípio do refresh de poderes concedidos acima: a ficha embute
    // a cópia da complicação da época da escolha; refrescar pelo dado atual
    // para que correções alcancem fichas antigas (sheetActions ficam como
    // estão — histórico já aplicado).
    const current = getComplicationByName(sheet.complication.name);
    if (current) {
      sheet.complication = {
        ...sheet.complication,
        description: current.description,
        type: current.type,
        className: current.className,
        behavioral: current.behavioral,
        prerequisite: current.prerequisite,
        sheetBonuses: current.sheetBonuses,
      };
    }
  }

  if (sheet.age) {
    // Idem para as complicações de idade: a ficha embute cópias, e refrescar
    // pelo catálogo faz correções de dados alcançarem fichas antigas. A faixa
    // etária em si não é copiada — `getAgeBracket` resolve pelo id.
    sheet.age.complications = (
      Array.isArray(sheet.age.complications) ? sheet.age.complications : []
    )
      .filter((c) => c && typeof c.name === 'string')
      .map((c) => {
        const current = getAgeComplicationByName(c.name);
        return current
          ? {
              ...c,
              description: current.description,
              sheetBonuses: current.sheetBonuses,
            }
          : c;
      });
  }

  // Result renderiza `step.value.map` e o recalculateSheet lê `step.label`.
  sheet.steps = sheet.steps.filter(
    (s) => s && typeof s.label === 'string' && Array.isArray(s.value)
  );

  sheet.sheetBonuses = sheet.sheetBonuses.filter(
    (b) => b && b.target && b.modifier
  );

  // recalculateSheet lê `entry.source.type` e itera `entry.changes`; a
  // reversão de poderes acessa `atributos[change.attribute]` sem validação.
  sheet.sheetActionHistory = sheet.sheetActionHistory
    .filter((e) => e && e.source && Array.isArray(e.changes))
    .map((e) => ({
      ...e,
      changes: e.changes.filter(
        (c) =>
          c &&
          typeof c.type === 'string' &&
          (c.type !== 'Attribute' || VALID_ATRIBUTOS.includes(c.attribute))
      ),
    }));

  // SkillTable acessa `atributos[skill.modAttr].value` quando modAttr é
  // truthy — um valor corrompido fora dos 6 atributos quebraria o render.
  // (completeSkills === undefined é válido: sinal de "reconstruir" no recalc.)
  if (sheet.completeSkills !== undefined) {
    sheet.completeSkills = Array.isArray(sheet.completeSkills)
      ? sheet.completeSkills
          .filter((sk) => sk && typeof sk.name === 'string')
          .map((sk) =>
            sk.modAttr && !VALID_ATRIBUTOS.includes(sk.modAttr)
              ? { ...sk, modAttr: undefined }
              : sk
          )
      : undefined;
  }

  // Truques de parceiro duplicados (bug histórico do LevelUpWizard, que
  // permitia repetir truques não-repetíveis): mantém a 1ª ocorrência (preserva
  // as `choices` originais); truques com canRepeat ficam intactos. O
  // recalculateSheet refaz os stats derivados na sequência.
  if (Array.isArray(sheet.companions)) {
    sheet.companions = sheet.companions.map((companion) => {
      if (!companion || !Array.isArray(companion.tricks)) return companion;
      const seen = new Set<string>();
      const tricks = companion.tricks.filter((t) => {
        if (!t || typeof t.name !== 'string') return false;
        const def = getCompanionTrickDefinition(t.name);
        if (def?.requirements?.canRepeat) return true;
        if (seen.has(t.name)) return false;
        seen.add(t.name);
        return true;
      });
      return tricks.length === companion.tricks.length
        ? companion
        : { ...companion, tricks };
    });
  }
}

/**
 * Repara invariantes estruturais de uma ficha desserializada (nuvem,
 * localStorage, embed). Documentos antigos ou corrompidos podem chegar sem
 * campos que o restante do app assume como sempre presentes (ex.: um delta
 * update que fez `$unset` de `atributos`), e qualquer acesso quebra o render
 * inteiro via ErrorBoundary.
 *
 * Chamado por `restoreSpellPath`, que já é o chokepoint de todos os caminhos
 * de carga de ficha (MainScreen, SheetViewPage, Owlbear, páginas premium).
 *
 * Regra: só PREENCHE o que falta com defaults neutros — nunca sobrescreve
 * dados presentes. Não fabrica `classe`/`raca` inteiras (ficha sem elas é
 * lixo irrecuperável; quem protege o render nesses casos é o try/catch dos
 * consumidores).
 */
export function normalizeSheet(sheet: CharacterSheet): void {
  if (!sheet.atributos) {
    sheet.atributos = {} as CharacterAttributes;
  }
  Object.values(Atributo).forEach((attr) => {
    const current = sheet.atributos[attr];
    if (!current || typeof current.value !== 'number') {
      sheet.atributos[attr] = { name: attr, value: 0 };
    }
  });

  if (typeof sheet.nome !== 'string') sheet.nome = '';
  if (typeof sheet.nivel !== 'number' || sheet.nivel < 1) sheet.nivel = 1;
  if (typeof sheet.pv !== 'number') sheet.pv = 0;
  if (typeof sheet.pm !== 'number') sheet.pm = 0;
  if (typeof sheet.defesa !== 'number') sheet.defesa = 10;
  if (typeof sheet.displacement !== 'number') sheet.displacement = 9;
  if (typeof sheet.maxSpaces !== 'number') {
    sheet.maxSpaces = 10 + sheet.atributos[Atributo.FORCA].value * 2;
  }

  if (!sheet.size || typeof sheet.size.name !== 'string') {
    sheet.size = _.cloneDeep(RACE_SIZES.MEDIO);
  }

  if (!sheet.bag) sheet.bag = Bag.fromStored();

  // `undefined` é o estado SAUDÁVEL aqui (= nada guardado, tudo vestido), então
  // só desfaz um valor corrompido — nunca preenche com `[]`.
  if (
    sheet.unwornClothingIds !== undefined &&
    !Array.isArray(sheet.unwornClothingIds)
  ) {
    sheet.unwornClothingIds = undefined;
  }

  if (!Array.isArray(sheet.skills)) sheet.skills = [];

  // Exceção consciente ao "só preenche o que falta": renomear valor LEGADO não
  // é sobrescrever dado do usuário, é a mesma perícia com o nome do livro.
  // Precisa rodar aqui (e não só em `migrateSheet`, que o Histórico e Meus
  // Personagens chamam) porque ficha da nuvem/embed/mesa virtual só passa por
  // `normalizeSheet` — e com o nome antigo nenhum pré-requisito de Ofício
  // (Artesão) casava, quebrando também a substituição do Artesão Criativo.
  migrateLegacyOficioArtesao(sheet);

  // Mesmo motivo para poderes renomeados para o nome do livro.
  migrateLegacyPowerNames(sheet);

  if (!Array.isArray(sheet.spells)) sheet.spells = [];
  if (!Array.isArray(sheet.generalPowers)) sheet.generalPowers = [];
  if (!Array.isArray(sheet.sheetBonuses)) sheet.sheetBonuses = [];
  if (!Array.isArray(sheet.sheetActionHistory)) sheet.sheetActionHistory = [];
  if (!Array.isArray(sheet.steps)) sheet.steps = [];
  // Distinções: campo opcional; só descarta entradas sem id (a marca é
  // resolvida pelo id no registry).
  if (sheet.distinctions !== undefined) {
    sheet.distinctions = Array.isArray(sheet.distinctions)
      ? sheet.distinctions.filter(
          (d) => !!d && typeof d === 'object' && typeof d.id === 'string'
        )
      : [];
  }

  // Todo o pipeline (setup do Arcanista, recalculateSheet, UI) assume esses
  // arrays dentro de classe/raça. O Result acessa proficiencias/powers
  // diretamente (ex.: `classe.proficiencias.filter`).
  if (sheet.classe) {
    if (!Array.isArray(sheet.classe.abilities)) sheet.classe.abilities = [];
    if (!Array.isArray(sheet.classe.powers)) sheet.classe.powers = [];
    if (!Array.isArray(sheet.classe.proficiencias)) {
      sheet.classe.proficiencias = [];
    }
    // Todo personagem sabe usar armas simples e armaduras leves (JdA). Classes
    // de suplemento com "Proficiências: nenhuma" foram cadastradas com a lista
    // vazia, e a ficha guarda a cópia da classe — sem isto, um treinador com
    // gibão de peles aparecia sem proficiência na armadura.
    [PROFICIENCIAS.SIMPLES, PROFICIENCIAS.LEVES].forEach((base) => {
      if (!sheet.classe.proficiencias.includes(base)) {
        sheet.classe.proficiencias.unshift(base);
      }
    });
    if (!Array.isArray(sheet.classe.periciasbasicas)) {
      sheet.classe.periciasbasicas = [];
    }
    if (!Array.isArray(sheet.classe.periciasrestantes?.list)) {
      sheet.classe.periciasrestantes = { qtd: 0, list: [] };
    }
    // O strip da nuvem remove `attrPriority` e o `rehydrateSheet` só o devolve
    // quando a classe está entre os suplementos ATIVOS. Sem ele, o Aumento de
    // Atributo quebrava o Salvar do editor de poderes em silêncio.
    if (!Array.isArray(sheet.classe.attrPriority)) {
      sheet.classe.attrPriority = [];
    }
  }
  if (sheet.raca && !Array.isArray(sheet.raca.abilities)) {
    sheet.raca.abilities = [];
  }
  if (sheet.raca && !Array.isArray(sheet.raca.attributes?.attrs)) {
    sheet.raca.attributes = { attrs: [] };
  }

  // Complicação malformada (sem nome ou sem o poder concedido) não tem como
  // ser reaplicada nem exibida; descarta.
  if (
    sheet.complication &&
    (typeof sheet.complication.name !== 'string' ||
      typeof sheet.complication.grantedPowerName !== 'string')
  ) {
    delete sheet.complication;
  }

  // Faixa de Idades Variadas desconhecida não resolve no catálogo — nem os
  // bônus nem o rótulo saem de pé. Só a FAIXA é descartada: a idade em anos e o
  // estágio de envelhecimento do livro básico continuam válidos sem ela.
  if (sheet.age?.bracket && !getAgeBracket(sheet.age.bracket)) {
    delete sheet.age.bracket;
    sheet.age.complications = [];
    delete sheet.age.grantedPowerName;
  }
  // Estágio ausente ou inválido é reconstruído a partir dos anos — fichas
  // gravadas antes do envelhecimento do livro básico só têm `years`.
  if (sheet.age && !getBaseAgeStage(sheet.age.stage)) {
    sheet.age.stage = getBaseAgeStageForYears(
      sheet.age.years,
      sheet.raca?.name
    );
  }
  // Bloco de idade sem anos, sem faixa e sem nada a dizer é ruído: some.
  if (
    sheet.age &&
    sheet.age.years === undefined &&
    !sheet.age.bracket &&
    !sheet.age.extraLevels
  ) {
    delete sheet.age;
  }
  if (sheet.age && typeof sheet.age.extraLevels !== 'number') {
    // `extraLevels` é só memória de quanto a faixa concedeu na criação; um
    // valor ausente vira 0 em vez de derrubar a ficha.
    sheet.age.extraLevels = 0;
  }

  // Devoto parcial (sem divindade) quebra o Result (`devoto.divindade.name`);
  // sem como reconstruir a divindade, remove o resto.
  if (sheet.devoto) {
    if (!sheet.devoto.divindade?.name) {
      delete sheet.devoto;
    } else {
      if (!Array.isArray(sheet.devoto.poderes)) {
        sheet.devoto.poderes = [];
      }
      // Devoção Dupla: os dois campos são NOMES resolvidos no registry a cada
      // uso, então qualquer coisa que não seja string é lixo. Secundária igual
      // à primária seria uma devoção dupla degenerada — some.
      if (
        typeof sheet.devoto.divindadeSecundaria !== 'string' ||
        sheet.devoto.divindadeSecundaria === sheet.devoto.divindade.name
      ) {
        delete sheet.devoto.divindadeSecundaria;
      }
      if (typeof sheet.devoto.sincretismo !== 'string') {
        delete sheet.devoto.sincretismo;
      }
      // Fundamentalista: objeto com dogma conhecido, e nunca junto da
      // devoção dupla (regra de Sincretismos de Arton).
      const fundamentalista = sheet.devoto.fundamentalista as unknown;
      const dogma =
        typeof fundamentalista === 'object' && fundamentalista !== null
          ? (fundamentalista as { dogma?: unknown }).dogma
          : undefined;
      if (
        fundamentalista !== undefined &&
        (!['sacerdote', 'druida', 'paladino'].includes(dogma as string) ||
          !!sheet.devoto.divindadeSecundaria)
      ) {
        delete sheet.devoto.fundamentalista;
      }
      // Lembrete do poder adicional: só `true`, e nunca com o fundamentalismo
      // ligado (aí o poder extra volta a valer).
      if (
        sheet.devoto.poderAdicionalPendente !== undefined &&
        (sheet.devoto.poderAdicionalPendente !== true ||
          !!sheet.devoto.fundamentalista)
      ) {
        delete sheet.devoto.poderAdicionalPendente;
      }
    }
  }

  // Companheiros animais sem id ou sem arquétipo não resolvem no catálogo de
  // parceiros: virariam cards vazios sem bônus nenhum.
  if (Array.isArray(sheet.animalCompanions)) {
    sheet.animalCompanions = sheet.animalCompanions.filter(
      (companion) =>
        !!companion &&
        typeof companion.id === 'string' &&
        typeof companion.archetype === 'string'
    );
  } else if (sheet.animalCompanions !== undefined) {
    delete sheet.animalCompanions;
  }

  // Parceiros da ficha: sem id/origem/dono válidos, ou sem o que resolver no
  // catálogo (builtin sem tipo/patamar, da mesa sem snapshot, de poder sem
  // `grant`, personalizado sem benefícios), viram cards vazios sem bônus
  // nenhum. Descartar um parceiro de poder válido faria o conciliador do
  // recálculo recriá-lo em laço.
  if (Array.isArray(sheet.partners)) {
    sheet.partners = sheet.partners.filter(
      (partner) =>
        !!partner &&
        typeof partner.id === 'string' &&
        (partner.assignedBy === 'player' || partner.assignedBy === 'gm') &&
        ((partner.source === 'builtin' &&
          typeof partner.archetype === 'string' &&
          typeof partner.tier === 'string') ||
          (partner.source === 'table' &&
            !!partner.snapshot &&
            typeof partner.snapshot === 'object') ||
          (partner.source === 'power' &&
            typeof partner.grant?.power === 'string') ||
          (partner.source === 'custom' &&
            Array.isArray(partner.customBenefits)))
    );
  } else if (sheet.partners !== undefined) {
    delete sheet.partners;
  }

  // Efeitos ativos APOSENTADOS: a regra virou automação passiva, mas o efeito
  // salvo carrega os próprios `bonuses` e seria somado por cima do passivo novo.
  // Não mexemos em `defesa`/`reducaoDeDano` aqui — carregar a ficha não dispara
  // recálculo, e o próximo recálculo reconstrói os dois do zero.
  if (Array.isArray(sheet.activeEffects)) {
    sheet.activeEffects = sheet.activeEffects.filter(
      (effect) => !effect || !RETIRED_ACTIVE_POWER_KEYS.has(effect.powerKey)
    );
  }

  // Campos DERIVADOS da Forma Selvagem que podem ter sido serializados órfãos
  // (ficha salva no meio de uma transformação e depois editada por outro
  // caminho). `recalculateSheet` os recria a partir de `activeEffects`; deixar
  // um `baseSize` órfão travaria o tamanho da ficha para sempre.
  const inWildShape = (sheet.activeEffects ?? []).some(
    (effect) => effect?.powerKey === WILD_SHAPE_POWER_KEY
  );
  if (!inWildShape) {
    if (sheet.baseSize) {
      // O tamanho exibido ainda é o da forma: restaura antes de descartar.
      sheet.size = sheet.customSize ?? sheet.baseSize;
      delete sheet.baseSize;
    }
    delete sheet.computedMovementTypes;
  }

  // Overrides de arma virtual. Ao contrário dos campos derivados acima, estes
  // NÃO são podados fora da forma: o ponto deles é justamente persistir entre
  // transformações. Só sanidade de shape, contra ficha corrompida na nuvem.
  sanitizeWeaponOverrides(sheet);
  sanitizeEnabledManeuvers(sheet);
  sanitizeAttributeModifierMaps(sheet);

  sanitizeSheetElements(sheet);

  // Anotações livres antigas viram o primeiro nó do Diário do Jogador. Só age
  // em ficha que TEM anotação e ainda NÃO tem diário, e não apaga o texto
  // original — ver `migrateNotesToJournal`.
  migrateNotesToJournal(sheet);

  refreshTerrorVivoCharismaExemption(sheet);

  // Dano desarmado. Precisa rodar AQUI, e não só no recálculo: abrir uma ficha
  // não dispara recálculo, e a rolagem de Corpo Aberrante/Briga tem que mostrar
  // o dado certo já na primeira abertura. Vem por último de propósito — depende
  // do `size` restaurado logo acima e dos `sheetBonuses` refrescados no topo.
  // É idempotente (derivação absoluta), então rodar aqui e de novo no próximo
  // recálculo dá o mesmo resultado.
  updateUnarmedRolls(sheet);

  // Acuidade com Arma: campo derivado nas armas. Mesmo motivo do dano desarmado
  // — abrir a ficha não recalcula, e a ficha salva tem que abrir com o ataque
  // certo. Idempotente.
  applyAcuidadeComArma(sheet);
}

export default normalizeSheet;

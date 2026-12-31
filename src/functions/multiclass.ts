import CharacterSheet, {
  ClassLevelEntry,
  SerializedSpellPath,
} from '@/interfaces/CharacterSheet';
import { ClassAbility, ClassDescription, SpellPath } from '@/interfaces/Class';
import { dataRegistry } from '@/data/registry';
import { SupplementId } from '@/types/supplement.types';
import {
  ClassSetupSelection,
  LevelUpSelections,
} from '@/interfaces/WizardSelections';
import {
  ArcanistaSubtypes,
  classAbilities as arcanistaClassAbilities,
  feiticeiroPaths,
  buildLinhagemDraconica,
  createLinhagemAbencoada,
  getArcanistaSpellPath,
  applyLinhagemAbencoadaToSpellPath,
  DEUSES_MAIORES,
} from '@/data/systems/tormenta20/classes/arcanista';
import { Atributo } from '@/data/systems/tormenta20/atributos';
import { SpellSchool } from '@/interfaces/Spells';
import { isBonusActive } from './bonusConditions';
import { isClassOrVariantOf } from './general';
import { resolveSchoolChoice } from './spellPathUtils';
import { getCastingLevel } from './spells/teurgiaAplicada';

/**
 * Verifica se a sheet tem multiclasse.
 * Retorna false se classLevels undefined ou todas entradas são da mesma classe.
 */
export function isMulticlass(sheet: CharacterSheet): boolean {
  if (!sheet.classLevels || sheet.classLevels.length === 0) return false;
  const uniqueClasses = new Set(sheet.classLevels.map((cl) => cl.className));
  return uniqueClasses.size > 1;
}

/**
 * Retorna o nível numa classe específica.
 * Se classLevels undefined (mono-classe), retorna sheet.nivel.
 */
export function getClassLevel(
  sheet: CharacterSheet,
  className: string
): number {
  if (!sheet.classLevels || sheet.classLevels.length === 0) {
    return sheet.nivel;
  }
  return sheet.classLevels.filter((cl) => cl.className === className).length;
}

/**
 * Retorna Map<className, classLevel> com a contagem de níveis em cada classe.
 * Se classLevels undefined, retorna a classe primária com sheet.nivel.
 */
export function getClassLevelsMap(sheet: CharacterSheet): Map<string, number> {
  const map = new Map<string, number>();
  if (!sheet.classLevels || sheet.classLevels.length === 0) {
    map.set(sheet.classe.name, sheet.nivel);
    return map;
  }
  sheet.classLevels.forEach((cl) => {
    map.set(cl.className, (map.get(cl.className) ?? 0) + 1);
  });
  return map;
}

/**
 * Inicializa classLevels a partir de uma sheet mono-classe existente.
 * Cria uma entrada para cada nível, todos com a classe primária.
 */
export function initializeClassLevels(
  sheet: CharacterSheet
): ClassLevelEntry[] {
  const entries: ClassLevelEntry[] = [];
  for (let i = 1; i <= sheet.nivel; i += 1) {
    entries.push({
      level: i,
      className: sheet.classe.name,
      classSubname: sheet.classe.subname,
    });
  }
  return entries;
}

/**
 * Reconcilia classLevels para que tenha exatamente `targetLevel` entradas.
 * - Se sobram entradas (length > targetLevel): corta as do fim (níveis mais altos).
 * - Se faltam entradas (length < targetLevel): completa com a classe primária.
 * - Renumera o campo `level` para 1..targetLevel.
 *
 * Usado para garantir o invariante classLevels.length === nivel quando o nível é
 * alterado fora do level-up normal (ex.: edição direta do campo de nível).
 */
export function reconcileClassLevels(
  classLevels: ClassLevelEntry[],
  targetLevel: number,
  primaryClassName: string,
  primarySubname?: string
): ClassLevelEntry[] {
  const out = classLevels.slice(0, targetLevel);
  for (let i = out.length; i < targetLevel; i += 1) {
    out.push({
      level: i + 1,
      className: primaryClassName,
      classSubname: primarySubname,
    });
  }
  return out.map((cl, i) => ({ ...cl, level: i + 1 }));
}

/**
 * Reconstrói `classLevels` a partir da quantidade desejada de níveis por classe.
 *
 * Preserva a ordem original das entradas (e, com ela, a classe primária — a
 * primeira entrada, a única que soma o PV base). Quando uma classe encolhe, saem
 * os níveis mais altos dela; quando cresce, os novos entram no fim.
 *
 * Usado pelo editor de níveis por classe da ficha multiclasse.
 */
export function setClassLevelCounts(
  classLevels: ClassLevelEntry[],
  counts: Map<string, number>
): ClassLevelEntry[] {
  const kept: ClassLevelEntry[] = [];
  const keptPerClass = new Map<string, number>();

  classLevels.forEach((cl) => {
    const target = counts.get(cl.className) ?? 0;
    const soFar = keptPerClass.get(cl.className) ?? 0;
    if (soFar < target) {
      kept.push(cl);
      keptPerClass.set(cl.className, soFar + 1);
    }
  });

  counts.forEach((target, className) => {
    const existing = classLevels.find((cl) => cl.className === className);
    for (let i = keptPerClass.get(className) ?? 0; i < target; i += 1) {
      kept.push({
        level: 0, // renumerado abaixo
        className,
        classSubname: existing?.classSubname,
      });
    }
  });

  return kept.map((cl, i) => ({ ...cl, level: i + 1 }));
}

/**
 * Retorna string de display para multiclasse.
 * Ex: "Arcanista 3 / Paladino 1" ou "Guerreiro 5" (mono-classe).
 */
export function getMulticlassDisplayName(sheet: CharacterSheet): string {
  if (!isMulticlass(sheet)) {
    const name =
      sheet.classe.isVariant && sheet.classe.baseClassName
        ? `${sheet.classe.name} (${sheet.classe.baseClassName})`
        : sheet.classe.name;
    return `${name} ${sheet.nivel}`;
  }

  const classLevelsMap = getClassLevelsMap(sheet);
  const parts: string[] = [];
  classLevelsMap.forEach((level, className) => {
    parts.push(`${className} ${level}`);
  });
  return parts.join(' · ');
}

/**
 * Busca a ClassDescription de uma classe pelo nome, usando o registry.
 * Quando supplements não é fornecido, busca em TODOS os suplementos para
 * garantir que classes variantes de suplementos sejam encontradas.
 * Inclui fallback para classes com subname dinâmico (ex: Arcanista/Mago).
 */
export function findClassDescription(
  className: string,
  classSubname?: string,
  supplements?: SupplementId[]
): ClassDescription | undefined {
  // Default: todos os oficiais + suplementos runtime (homebrews ativos), para
  // que classes homebrew sejam encontradas em caminhos sem lista explícita
  // (ex.: persistência/restauração de spellPath de multiclasse)
  const supps = supplements ?? [
    ...Object.values(SupplementId),
    ...(dataRegistry.getRuntimeSupplementIds() as SupplementId[]),
  ];
  const allClasses = dataRegistry.getClassesBySupplements(supps);

  // Exact match first (handles variant classes with explicit subname)
  const exactMatch = allClasses.find((c) => {
    if (c.name !== className) return false;
    if (classSubname) return c.subname === classSubname;
    return !c.subname;
  });

  if (exactMatch) return exactMatch;

  // Fallback: match by name only when subname is from setup() (not in registry)
  // Ex: Arcanista has subname 'Mago' set by setup(), but registry has no subname
  if (classSubname) {
    return allClasses.find((c) => c.name === className && !c.subname);
  }

  return undefined;
}

/**
 * Atributo somado aos PV: Constituição, ou o que um poder puser no lugar dela
 * (Dom da Esperança: Sabedoria).
 */
export function getHpAttribute(sheet: CharacterSheet): Atributo {
  const replacement = (sheet.sheetBonuses ?? []).find(
    (bonus) =>
      bonus.target.type === 'HPAttributeReplacement' &&
      isBonusActive(sheet, bonus)
  );
  return replacement?.target.type === 'HPAttributeReplacement'
    ? replacement.target.newAttribute
    : Atributo.CONSTITUICAO;
}

/**
 * Classe do catálogo ou, para a principal que não está nele (homebrew não
 * carregada), a que a própria ficha guarda. Sem isso os níveis dela não davam
 * PV nem PM.
 */
const describeClass = (
  sheet: CharacterSheet,
  className: string,
  subname?: string
): ClassDescription | undefined =>
  findClassDescription(className, subname) ??
  (className === sheet.classe.name ? sheet.classe : undefined);

/**
 * PV antes dos bônus de poderes, mono ou multiclasse. Só o atributo muda com
 * `hpAttribute`; os PV de cada nível continuam sendo os da classe do nível.
 *
 * - Classe primária: pv (base) + atributo + max(addpv + atributo, 1) por nível
 * - Classes secundárias: max(addpv + atributo, 1) por nível (sem base)
 * - Atributo negativo reduz o PV, mas o ganho mínimo por nível é 1
 * - Soma `bonusPV` e `manualPVEdit`; `customPVPerLevel` troca o addpv
 */
export function calculateMulticlassPV(
  sheet: CharacterSheet,
  hpAttribute: Atributo = getHpAttribute(sheet)
): number {
  const attrValue = sheet.atributos[hpAttribute]?.value || 0;
  const gainPerLevel = (addpv: number) => Math.max(addpv + attrValue, 1);
  let totalPV = 0;

  if (!isMulticlass(sheet)) {
    const addpv = sheet.customPVPerLevel ?? sheet.classe.addpv ?? 0;
    totalPV =
      (sheet.classe.pv || 0) +
      attrValue +
      gainPerLevel(addpv) * (sheet.nivel - 1);
  } else {
    const primaryClassName = sheet.classLevels![0].className;
    getClassLevelsMap(sheet).forEach((classLevel, className) => {
      const subname = sheet.classLevels!.find(
        (cl) => cl.className === className
      )?.classSubname;
      const classDesc = describeClass(sheet, className, subname);
      if (!classDesc) return;

      if (className === primaryClassName) {
        const addpv =
          className === sheet.classe.name
            ? sheet.customPVPerLevel ?? classDesc.addpv
            : classDesc.addpv;
        totalPV +=
          classDesc.pv + attrValue + gainPerLevel(addpv) * (classLevel - 1);
      } else {
        totalPV += gainPerLevel(classDesc.addpv) * classLevel;
      }
    });
  }

  return totalPV + (sheet.bonusPV || 0) + (sheet.manualPVEdit || 0);
}

/**
 * Calcula PM total para multiclasse.
 *
 * Fórmula: Σ(class.pm + class.addpm * (classLevel - 1)) para cada classe
 * Cada classe contribui normalmente com base + addpm per subsequent level.
 */
export function calculateMulticlassPM(sheet: CharacterSheet): number {
  if (!isMulticlass(sheet)) {
    // Fallback: fórmula mono-classe padrão
    const addPMPerLevel = sheet.customPMPerLevel ?? sheet.classe.addpm ?? 0;
    return (sheet.classe.pm || 0) + addPMPerLevel * (sheet.nivel - 1);
  }

  const classLevelsMap = getClassLevelsMap(sheet);
  let totalPM = 0;

  classLevelsMap.forEach((classLevel, className) => {
    const subname = sheet.classLevels!.find(
      (cl) => cl.className === className
    )?.classSubname;
    const classDesc = describeClass(sheet, className, subname);

    if (!classDesc) return;

    const addpm =
      className === sheet.classe.name
        ? sheet.customPMPerLevel ?? classDesc.addpm
        : classDesc.addpm;
    totalPM += classDesc.pm + addpm * (classLevel - 1);
  });

  // Add bonus PM if defined
  if (sheet.bonusPM) {
    totalPM += sheet.bonusPM;
  }

  // Add manual PM edit if defined
  if (sheet.manualPMEdit) {
    totalPM += sheet.manualPMEdit;
  }

  return totalPM;
}

/**
 * Verifica se a classe exige escolhas do usuário na configuração de primeiro
 * nível ao multiclassar (subtipo de Arcanista, escolas de Bardo/Druida ou
 * spellPath.schoolChoice). Classes com spellPath estático próprio sem
 * schoolChoice (ex.: Necromante, Ventanista) não exigem configuração:
 * buildSpellPathFromSetup retorna esse spellPath diretamente.
 */
export function classNeedsFirstLevelSetup(
  classDesc: ClassDescription
): boolean {
  if (classDesc.spellPath) {
    return !!classDesc.spellPath.schoolChoice;
  }
  return (
    isClassOrVariantOf(classDesc, 'Arcanista') ||
    isClassOrVariantOf(classDesc, 'Bardo') ||
    isClassOrVariantOf(classDesc, 'Druida')
  );
}

/**
 * Constrói um SpellPath a partir das escolhas de classSetup do wizard de level-up.
 * Para classes com setup() automático (Clérigo, Frade), chama setup() diretamente.
 * Para classes com spellPath estático (Necromante, Ventanista), retorna o spellPath da ClassDescription.
 * Retorna null se a classe não é conjuradora.
 */
export function buildSpellPathFromSetup(
  className: string,
  classSubname: string | undefined,
  classSetup: NonNullable<LevelUpSelections['classSetup']> | undefined,
  supplements?: SupplementId[]
): SpellPath | null {
  const classDesc = findClassDescription(className, classSubname, supplements);
  if (!classDesc) return null;

  // Classes com spellPath estático (variantes como Necromante, Ventanista,
  // e classes homebrew). Cópia rasa: applySerializedOverrides muta o retorno,
  // e o spellPath do registry não pode ser compartilhado entre fichas.
  if (classDesc.spellPath) {
    const spellPath = { ...classDesc.spellPath };
    if (spellPath.schoolChoice) {
      // Escolha de escolas (homebrew): usa a escolha do jogador se houver,
      // senão sorteia (por ficha)
      if (classSetup?.spellSchools) {
        spellPath.schools = classSetup.spellSchools as SpellSchool[];
      } else {
        resolveSchoolChoice(spellPath);
      }
    }
    return spellPath;
  }

  // Arcanista: usar subtype das choices
  if (className === 'Arcanista' && classSetup?.arcanistaSubtype) {
    const subtype = classSetup.arcanistaSubtype as ArcanistaSubtypes;
    const spellPath = getArcanistaSpellPath(subtype);
    if (
      subtype === 'Feiticeiro' &&
      classSetup.feiticeiroLinhagem === 'Linhagem Abençoada'
    ) {
      return applyLinhagemAbencoadaToSpellPath(spellPath);
    }
    return spellPath;
  }

  // Bardo (e variantes, ex.: Magimarcialista): arcano, filtrado pelas escolas selecionadas
  if (isClassOrVariantOf(classDesc, 'Bardo') && classSetup?.spellSchools) {
    return {
      initialSpells: 2,
      spellType: 'Arcane',
      qtySpellsLearnAtLevel: (level: number) => (level % 2 === 0 ? 1 : 0),
      schools: classSetup.spellSchools as SpellSchool[],
      spellCircleAvailableAtLevel: (level: number) => {
        if (level < 6) return 1;
        if (level < 10) return 2;
        if (level < 14) return 3;
        return 4;
      },
      keyAttribute: Atributo.CARISMA,
    };
  }

  // Druida (e variantes): Divine com escolas selecionadas
  if (isClassOrVariantOf(classDesc, 'Druida') && classSetup?.spellSchools) {
    return {
      initialSpells: 2,
      spellType: 'Divine',
      qtySpellsLearnAtLevel: (level: number) => (level % 2 === 0 ? 1 : 0),
      schools: classSetup.spellSchools as SpellSchool[],
      spellCircleAvailableAtLevel: (level: number) => {
        if (level < 5) return 1;
        if (level < 9) return 2;
        if (level < 13) return 3;
        if (level < 17) return 4;
        return 5;
      },
      keyAttribute: Atributo.SABEDORIA,
    };
  }

  // Clérigo/Frade: setup() automático (sem choices do usuário)
  if (classDesc.setup) {
    const setupClass = classDesc.setup(classDesc);
    if (setupClass.spellPath) {
      return setupClass.spellPath;
    }
  }

  return null;
}

/**
 * Serializa um SpellPath para persistência (remove funções).
 */
export function serializeSpellPath(
  spellPath: SpellPath,
  className: string,
  classSubname?: string
): SerializedSpellPath {
  return {
    initialSpells: spellPath.initialSpells,
    spellType: spellPath.spellType,
    schools: spellPath.schools,
    excludeSchools: spellPath.excludeSchools,
    includeDivineSchools: spellPath.includeDivineSchools,
    includeArcaneSchools: spellPath.includeArcaneSchools,
    crossTraditionLimit: spellPath.crossTraditionLimit,
    crossTraditionRules: spellPath.crossTraditionRules,
    keyAttribute: spellPath.keyAttribute,
    spellAccess: spellPath.spellAccess,
    className,
    classSubname,
  };
}

/**
 * Aplica campos serializados (customizados pelo usuário) sobre um SpellPath restaurado.
 */
export function applySerializedOverrides(
  target: SpellPath,
  serialized: SerializedSpellPath
): void {
  // `initialSpells` pode divergir da definição da classe (Linhagem Abençoada
  // dá 4 em vez de 3). Sem isso, a ficha recarregada voltava para o valor base.
  if (typeof serialized.initialSpells === 'number') {
    target.initialSpells = serialized.initialSpells;
  }
  if (serialized.schools) {
    target.schools = serialized.schools;
  }
  if (serialized.keyAttribute) {
    target.keyAttribute = serialized.keyAttribute;
  }
  if (serialized.excludeSchools) {
    target.excludeSchools = serialized.excludeSchools;
  }
  if (serialized.includeDivineSchools) {
    target.includeDivineSchools = serialized.includeDivineSchools;
  }
  if (serialized.includeArcaneSchools) {
    target.includeArcaneSchools = serialized.includeArcaneSchools;
  }
  if (serialized.crossTraditionLimit !== undefined) {
    target.crossTraditionLimit = serialized.crossTraditionLimit;
  }
  if (serialized.crossTraditionRules) {
    target.crossTraditionRules = serialized.crossTraditionRules;
  }
  if (serialized.spellAccess) {
    target.spellAccess = serialized.spellAccess;
  }
}

/** Deus lido do texto da habilidade de 1º nível ("Seu poder vem de X."). */
function findLinhagemAbencoadaDeusInAbilities(
  sheet: CharacterSheet
): string | undefined {
  const abilities = [
    ...(sheet.classe.abilities || []),
    ...(sheet.classe.originalAbilities || []),
  ];
  return abilities
    .filter((ability) => ability.name === 'Linhagem Abençoada')
    .map((ability) => ability.text.match(/^Seu poder vem de (.+?)\./)?.[1])
    .find((nome): nome is string => !!nome && DEUSES_MAIORES.includes(nome));
}

/**
 * Deus da Linhagem Abençoada do personagem, como classe principal ou
 * secundária. `undefined` se não houver a linhagem (ou o deus se perdeu).
 */
export function getLinhagemAbencoadaDeus(
  sheet: CharacterSheet
): string | undefined {
  const fromSetup = Object.values(sheet.multiclassSetups || {}).find(
    (setup) => setup.feiticeiroLinhagem === 'Linhagem Abençoada'
  )?.linhagemAbencoadaDeus;
  return fromSetup ?? findLinhagemAbencoadaDeusInAbilities(sheet);
}

/**
 * Fichas multiclasse anteriores a `multiclassSetups` só guardavam o spellPath
 * serializado. Dá para recuperar o subtipo do Arcanista por ele (Feiticeiro
 * usa Carisma; Mago começa com 4 magias, Bruxo com 3) e a Linhagem Abençoada
 * pelas escolas divinas. O deus só sobrevive no texto da habilidade de 1º
 * nível ("Seu poder vem de X."), se ela ainda estiver na ficha.
 */
function inferLegacyClassSetup(
  sheet: CharacterSheet,
  className: string
): ClassSetupSelection | undefined {
  if (className !== 'Arcanista') return undefined;
  const serialized = sheet.multiclassSpellPaths?.[className];
  if (!serialized) return undefined;

  if (serialized.keyAttribute !== Atributo.CARISMA) {
    return {
      arcanistaSubtype: serialized.initialSpells === 4 ? 'Mago' : 'Bruxo',
    };
  }

  if (!serialized.includeDivineSchools?.length) {
    return { arcanistaSubtype: 'Feiticeiro' };
  }

  return {
    arcanistaSubtype: 'Feiticeiro',
    feiticeiroLinhagem: 'Linhagem Abençoada',
    linhagemAbencoadaDeus: findLinhagemAbencoadaDeusInAbilities(sheet),
  };
}

/**
 * Setup da classe que está subindo de nível. O do nível corrente (1º nível na
 * classe) vence; nos seguintes vem do que ficou gravado na ficha. A classe
 * principal não precisa: as habilidades do setup já moram em `sheet.classe`.
 */
export function resolveClassSetup(
  sheet: CharacterSheet,
  className: string,
  selectionSetup: ClassSetupSelection | undefined
): ClassSetupSelection | undefined {
  if (selectionSetup) return selectionSetup;
  if (className === sheet.classe.name) return undefined;
  return (
    sheet.multiclassSetups?.[className] ??
    inferLegacyClassSetup(sheet, className)
  );
}

/**
 * Subtipo do Arcanista (Mago, Bruxo ou Feiticeiro), seja ele a classe
 * principal ou uma secundária. `undefined` para quem não é Arcanista.
 */
export function getArcanistaSubtype(sheet: CharacterSheet): string | undefined {
  const isPrimary = sheet.classe?.name === 'Arcanista';
  if (isPrimary && sheet.classe.subname) return sheet.classe.subname;
  const isSecondary = sheet.classLevels?.some(
    (entry) => entry.className === 'Arcanista'
  );
  if (!isPrimary && !isSecondary) return undefined;
  // Direto do setup, e não por `resolveClassSetup`: ao filtrar poderes, o
  // assistente põe a classe do nível em `classe` (sem o subnome), e ele a
  // tomaria pela principal.
  return (
    sheet.multiclassSetups?.Arcanista ??
    inferLegacyClassSetup(sheet, 'Arcanista')
  )?.arcanistaSubtype;
}

export interface ClassSpellPath {
  spellPath: SpellPath;
  /**
   * Arcanista secundário de ficha antiga, sem nada gravado do subtipo: o
   * caminho é de um subtipo qualquer. Tradição e círculos valem (são iguais
   * nos três); atributo-chave e magias iniciais, não.
   */
  subtypeGuessed: boolean;
}

/**
 * SpellPath (com as funções) de uma classe da ficha, SEM os efeitos de poderes
 * que mexem no nível de conjuração. Quem quer saber o que o personagem lança
 * usa `getClassSpellPath`.
 *
 * A principal mora em `sheet.classe`. A secundária é reconstruída do que foi
 * gravado em `multiclassSpellPaths`, que é serializado e não traz as funções —
 * e o Arcanista nem tem spellPath no registry: ele nasce do subtipo. O
 * subtipo vem do setup gravado; sem ele o registry cairia no setup()
 * aleatório. Ficha antiga sem o campo cai no registry/setup da classe.
 */
export function getRawClassSpellPath(
  sheet: CharacterSheet,
  className: string
): ClassSpellPath | undefined {
  if (className === sheet.classe?.name) {
    const { spellPath } = sheet.classe;
    return spellPath ? { spellPath, subtypeGuessed: false } : undefined;
  }

  const setup = resolveClassSetup(sheet, className, undefined);
  const serialized = sheet.multiclassSpellPaths?.[className];
  if (serialized) {
    const spellPath = buildSpellPathFromSetup(
      serialized.className,
      serialized.classSubname,
      { ...setup, spellSchools: serialized.schools }
    );
    if (!spellPath) return undefined;
    applySerializedOverrides(spellPath, serialized);
    return { spellPath, subtypeGuessed: false };
  }

  // Sem subtipo gravado, `buildSpellPathFromSetup` cairia no `setup()` do
  // Arcanista, que SORTEIA o subtipo a cada chamada.
  if (className === 'Arcanista' && !setup?.arcanistaSubtype) {
    return { spellPath: getArcanistaSpellPath('Mago'), subtypeGuessed: true };
  }
  const fromRegistry =
    findClassDescription(className)?.spellPath ??
    buildSpellPathFromSetup(className, undefined, setup);
  if (fromRegistry) return { spellPath: fromRegistry, subtypeGuessed: false };
  return undefined;
}

/**
 * SpellPath de uma classe da ficha com o círculo por nível já contando a
 * Teurgia Aplicada: quem chama passa o nível real na classe. Devolve cópia,
 * porque o caminho pode ser o objeto do registry.
 */
export function getClassSpellPath(
  sheet: CharacterSheet,
  className: string
): ClassSpellPath | undefined {
  const resolved = getRawClassSpellPath(sheet, className);
  const circleAt = resolved?.spellPath.spellCircleAvailableAtLevel;
  if (!resolved || typeof circleAt !== 'function') return resolved;
  return {
    ...resolved,
    spellPath: {
      ...resolved.spellPath,
      spellCircleAvailableAtLevel: (level) =>
        circleAt(getCastingLevel(sheet, className, level)),
    },
  };
}

/**
 * Maior círculo de magia que o personagem lança (0 se não conjura), olhando a
 * classe principal E as secundárias, cada uma no SEU nível de classe — nunca
 * no nível total da ficha.
 *
 * `allowedType` restringe às classes daquela tradição ("magias arcanas de
 * qualquer círculo que possa lançar" segue o círculo arcano). Se nenhuma
 * classe do personagem é da tradição pedida, vale o maior de todas.
 */
export function getHighestSpellCircle(
  sheet: CharacterSheet,
  allowedType?: 'Arcane' | 'Divine' | 'Both'
): number {
  const circles: { spellType: SpellPath['spellType']; circle: number }[] = [];

  const primaryName = sheet.classe?.name;
  const primaryPath =
    primaryName && getClassSpellPath(sheet, primaryName)?.spellPath;
  if (
    primaryPath &&
    typeof primaryPath.spellCircleAvailableAtLevel === 'function'
  ) {
    const level = getClassLevel(sheet, primaryName);
    if (level > 0) {
      circles.push({
        spellType: primaryPath.spellType,
        circle: primaryPath.spellCircleAvailableAtLevel(level),
      });
    }
  }

  Object.keys(sheet.multiclassSpellPaths ?? {}).forEach((className) => {
    if (className === primaryName) return;
    const level = getClassLevel(sheet, className);
    if (level <= 0) return;
    const spellPath = getClassSpellPath(sheet, className)?.spellPath;
    if (typeof spellPath?.spellCircleAvailableAtLevel !== 'function') return;
    circles.push({
      spellType: spellPath.spellType,
      circle: spellPath.spellCircleAvailableAtLevel(level),
    });
  });

  const sameTradition =
    allowedType && allowedType !== 'Both'
      ? circles.filter(
          (entry) =>
            entry.spellType === allowedType || entry.spellType === 'Both'
        )
      : [];
  const pool = sameTradition.length > 0 ? sameTradition : circles;
  return pool.reduce((max, entry) => Math.max(max, entry.circle), 0);
}

/**
 * Setup de classe secundária que não dá para reconstruir: ficha antiga cujo
 * deus da Linhagem Abençoada se perdeu. O assistente pede de novo antes do
 * 2º nível, quando o poder concedido depende dele.
 */
export function classSetupNeedsRecovery(
  sheet: CharacterSheet,
  className: string,
  classLevel: number
): boolean {
  if (className === sheet.classe.name || classLevel !== 2) return false;
  const setup = resolveClassSetup(sheet, className, undefined);
  return (
    setup?.feiticeiroLinhagem === 'Linhagem Abençoada' &&
    !setup.linhagemAbencoadaDeus
  );
}

/**
 * Retorna habilidades adicionais de classe que vêm do setup/configuração
 * e não estão na ClassDescription base (ex: linhagens do Feiticeiro).
 * Usado para injetar essas abilities no wizard de level-up e em applyManualLevelUp.
 */
export function getClassSetupAbilities(
  className: string,
  classSetup?: LevelUpSelections['classSetup']
): ClassAbility[] {
  if (!classSetup) return [];

  if (className === 'Arcanista' && classSetup.arcanistaSubtype) {
    const abilities: ClassAbility[] = [];

    // Habilidade do subtipo (Caminho do Arcanista)
    const subtypeAbility =
      arcanistaClassAbilities[classSetup.arcanistaSubtype as ArcanistaSubtypes];
    if (subtypeAbility) {
      abilities.push(subtypeAbility);
    }

    // Linhagem do Feiticeiro (pode ter sheetActions com picks)
    if (
      classSetup.arcanistaSubtype === 'Feiticeiro' &&
      classSetup.feiticeiroLinhagem
    ) {
      if (classSetup.feiticeiroLinhagem === 'Linhagem Abençoada') {
        const deus = classSetup.linhagemAbencoadaDeus || 'um deus maior';
        abilities.push(...createLinhagemAbencoada(deus));
      } else {
        const linhagemAbility =
          classSetup.feiticeiroLinhagem === 'Linhagem Dracônica'
            ? buildLinhagemDraconica(classSetup.draconicaDamageType)
            : feiticeiroPaths.find(
                (p) => p.name === classSetup.feiticeiroLinhagem
              );
        if (linhagemAbility) {
          abilities.push(linhagemAbility);
        }
      }
    }

    return abilities;
  }

  return [];
}

/**
 * Retorna todas as habilidades de classe disponíveis para multiclasse.
 * Para cada classe, filtra habilidades por nível da classe específica.
 * Mono-classe: retorna as habilidades da classe primária filtradas por sheet.nivel.
 */
export function getMulticlassAvailableAbilities(
  sheet: CharacterSheet,
  supplements?: SupplementId[]
): ClassAbility[] {
  if (!isMulticlass(sheet)) {
    // Mono-classe: comportamento original
    const classDesc = findClassDescription(
      sheet.classe.name,
      sheet.classe.subname,
      supplements
    );
    const abilities = classDesc?.abilities ?? sheet.classe.abilities;
    return abilities.filter((a) => a.nivel <= sheet.nivel);
  }

  const classLevelsMap = getClassLevelsMap(sheet);
  const allAbilities: ClassAbility[] = [];

  classLevelsMap.forEach((classLevel, className) => {
    const subname = sheet.classLevels!.find(
      (cl) => cl.className === className
    )?.classSubname;
    const classDesc = findClassDescription(className, subname, supplements);

    if (!classDesc) return;

    // Classe secundária: as habilidades do setup (Caminho do Arcanista,
    // linhagem do Feiticeiro) não estão no registry. Sem elas o recálculo as
    // apagava da ficha a cada level-up. Na principal já vêm de `sheet.classe`.
    const setupAbilities = getClassSetupAbilities(
      className,
      resolveClassSetup(sheet, className, undefined)
    );

    const filtered = [...classDesc.abilities, ...setupAbilities]
      .filter((a) => a.nivel <= classLevel)
      .map((a) => ({ ...a, sourceClassName: className }));
    allAbilities.push(...filtered);
  });

  return allAbilities;
}

/**
 * Habilidades base da classe que está subindo de nível.
 *
 * `findClassDescription` é SEMPRE resolvido para a classe principal da ficha,
 * e o que ele devolve é a entrada do REGISTRY — sem `originalAbilities` e sem
 * as habilidades injetadas pelo setup (as linhagens do Feiticeiro). O padrão
 * antigo `selectedClassDesc || sheet.classe` silenciava a ficha, então a
 * habilidade de nível 2 da Linhagem Abençoada ("poder concedido") nunca
 * chegava ao wizard nem ao apply — e acabava sorteada no recálculo.
 *
 * Para a classe principal usamos as habilidades DA FICHA, completadas pelas do
 * registry que faltarem por nome (fichas antigas sem `originalAbilities`
 * chegam com `abilities` já filtrado por nível, sem as de níveis futuros).
 */
export function getBaseAbilitiesForLevelUp(
  sheetClass: ClassDescription,
  selectedClassDesc: ClassDescription | undefined,
  selectedClassName: string
): ClassAbility[] {
  const fromRegistry =
    selectedClassDesc?.originalAbilities || selectedClassDesc?.abilities || [];

  if (selectedClassName !== sheetClass.name) return fromRegistry;

  const fromSheet = sheetClass.originalAbilities || sheetClass.abilities || [];
  const sheetNames = new Set(fromSheet.map((ability) => ability.name));
  return [
    ...fromSheet,
    ...fromRegistry.filter((ability) => !sheetNames.has(ability.name)),
  ];
}

import { v4 as uuid } from 'uuid';
import _ from 'lodash';
import { buildSchoolChoiceAction } from '../magias/schoolChoice';
import { getRandomItemFromArray } from '../../../../functions/randomUtils';
import {
  ClassDescription,
  ClassAbility,
  SpellPath,
} from '../../../../interfaces/Class';
import { RequirementType } from '../../../../interfaces/Poderes';
import { DamageType, SheetBonus } from '../../../../interfaces/CharacterSheet';
import Skill from '../../../../interfaces/Skills';
import { Atributo } from '../atributos';
import PROFICIENCIAS from '../proficiencias';
import tormentaPowers from '../powers/tormentaPowers';
import { allSpellSchools, SpellSchool } from '../../../../interfaces/Spells';
import type { SpellModifier } from '../../../../interfaces/SpellModifiers';
import { SupplementId } from '../../../../types/supplement.types';
import { DIVINDADES } from '../divindades';

export type ArcanistaSubtypes = 'Bruxo' | 'Mago' | 'Feiticeiro';
const allArcanistaSubtypes: ArcanistaSubtypes[] = [
  'Bruxo',
  'Mago',
  'Feiticeiro',
];

export const arcanistaSpellPaths: Record<ArcanistaSubtypes, SpellPath> = {
  Bruxo: {
    initialSpells: 3,
    spellType: 'Arcane',
    qtySpellsLearnAtLevel: (level: number) => {
      if (level === 1) return 0;
      return 1;
    },
    spellCircleAvailableAtLevel: (level) => {
      if (level < 5) return 1;
      if (level < 9) return 2;
      if (level < 13) return 3;
      if (level < 17) return 4;
      return 5;
    },
    keyAttribute: Atributo.INTELIGENCIA,
  },
  Mago: {
    initialSpells: 4,
    spellType: 'Arcane',
    qtySpellsLearnAtLevel: (level) => ([5, 9, 13, 17].includes(level) ? 2 : 1),
    spellCircleAvailableAtLevel: (level) => {
      if (level < 5) return 1;
      if (level < 9) return 2;
      if (level < 13) return 3;
      if (level < 17) return 4;
      return 5;
    },
    keyAttribute: Atributo.INTELIGENCIA,
  },
  Feiticeiro: {
    initialSpells: 3,
    spellType: 'Arcane',
    qtySpellsLearnAtLevel: (level) => (level % 2 === 1 ? 1 : 0),
    spellCircleAvailableAtLevel: (level) => {
      if (level < 5) return 1;
      if (level < 9) return 2;
      if (level < 13) return 3;
      if (level < 17) return 4;
      return 5;
    },
    keyAttribute: Atributo.CARISMA,
  },
};

export const classAbilities: Record<ArcanistaSubtypes, ClassAbility> = {
  Bruxo: {
    name: 'Caminho do Arcanista',
    text: 'A magia é um poder incrível, capaz de alterar a realidade. Esse poder tem fontes distintas e cada uma opera conforme suas próprias regras. Você é um bruxo, capaz de lançar magias através de um foco como uma varinha, cajado, chapéu, etc.',
    nivel: 1,
  },
  Mago: {
    name: 'Caminho do Arcanista',
    text: 'A magia é um poder incrível, capaz de alterar a realidade. Esse poder tem fontes distintas e cada uma opera conforme suas próprias regras. Você é um mago, capaz de lançar magia através de todo o seu estudo mágico. Seu livro de magias contém todas as suas magias, e a cada dia você pode preparar até metade de suas magias para usar durante o dia.',
    nivel: 1,
  },
  Feiticeiro: {
    name: 'Caminho do Arcanista',
    text: 'A magia é um poder incrível, capaz de alterar a realidade. Esse poder tem fontes distintas e cada uma opera conforme suas próprias regras. Você é um feiticeiro, capaz de lançar magias atráves de um poder inato que corre no seu sangue.',
    nivel: 1,
  },
};

export type FeiticeiroLinhagemName =
  | 'Linhagem Dracônica'
  | 'Linhagem Feérica'
  | 'Linhagem Rubra'
  | 'Linhagem Abençoada';

/** Tipos de dano da Linhagem Dracônica, como aparecem na ficha. */
export const DRACONICA_DAMAGE_TYPES = ['Ácido', 'Elétrico', 'Fogo', 'Frio'];

/** Tipo dracônico → grafia das rolagens de magia (`SPELL_DAMAGE_TYPES`). */
const DRACONICA_SPELL_DAMAGE_TYPES: Record<string, string> = {
  Ácido: 'ácido',
  Elétrico: 'eletricidade',
  Fogo: 'fogo',
  Frio: 'frio',
};

const DRACONICA_RD_TYPES: Record<string, DamageType> = {
  Ácido: 'Ácido',
  Elétrico: 'Eletricidade',
  Eletricidade: 'Eletricidade',
  Fogo: 'Fogo',
  Frio: 'Frio',
};

/**
 * O tipo de dano da Linhagem Dracônica só fica registrado no TEXTO da
 * habilidade ("Tipo escolhido: Fogo"), inclusive em fichas já salvas.
 */
export function parseDraconicaDamageType(text?: string): string | undefined {
  return text?.match(/Tipo escolhido: ([^\s.]+)/)?.[1];
}

/**
 * Linhagem Dracônica com o tipo de dano já escolhido: além do Carisma nos PV,
 * a redução de dano 5 ao tipo. Sem tipo (a entrada genérica do catálogo), fica
 * só o bônus de PV.
 */
export function buildLinhagemDraconica(damageType?: string): ClassAbility {
  const baseText =
    'Um de seus antepassados foi um majestoso dragão. Escolha um tipo de dano entre ácido, eletricidade, fogo ou frio. Básica: Você soma seu modificador de Carisma em seus pontos de vida iniciais e recebe redução de dano 5 ao tipo escolhido';
  const rdType = damageType ? DRACONICA_RD_TYPES[damageType] : undefined;
  const sheetBonuses: SheetBonus[] = [
    {
      source: { type: 'power', name: 'Linhagem Dracônica' },
      target: { type: 'PV' },
      modifier: { type: 'Attribute', attribute: Atributo.CARISMA },
    },
  ];
  if (rdType) {
    sheetBonuses.push({
      source: { type: 'power', name: 'Linhagem Dracônica' },
      target: { type: 'DamageReduction', damageType: rdType },
      modifier: { type: 'Fixed', value: 5 },
    });
  }
  return {
    name: 'Linhagem Dracônica',
    text: damageType ? `${baseText}. Tipo escolhido: ${damageType}` : baseText,
    nivel: 1,
    sheetBonuses,
  };
}

export const feiticeiroPaths: ClassAbility[] = [
  buildLinhagemDraconica(),
  {
    name: 'Linhagem Feérica',
    text: 'Seu sangue foi tocado pelas fadas. Básica: Você se torna treinado em Enganação e aprende uma magia de 1º círculo de encantamento ou ilusão, arcana ou divina, a sua escolha.',
    nivel: 1,
    // Na geração aleatória o `setup()` já põe Enganação nas perícias básicas
    // (para o sorteio não gastar uma perícia restante nela) e o `learnSkill`
    // vira no-op; no assistente e no multiclasse é ele quem treina a perícia.
    sheetActions: [
      {
        source: {
          type: 'power',
          name: 'Linhagem Feérica',
        },
        action: {
          type: 'learnSkill',
          availableSkills: [Skill.ENGANACAO],
          pick: 1,
        },
      },
      {
        source: {
          type: 'power',
          name: 'Linhagem Feérica',
        },
        // "uma magia de 1º círculo de encantamento ou ilusão, arcana ou
        // divina": resolvido pelo registry, então inclui suplementos.
        action: {
          type: 'learnAnySpellFromHighestCircle',
          pick: 1,
          allowedType: 'Both',
          schools: ['Encan', 'Ilusão'],
          maxCircle: 1,
        },
      },
    ],
  },
  {
    name: 'Linhagem Rubra',
    text: 'Seu sangue foi corrompido pela Tormenta. Básica: Você recebe um poder da Tormenta. Além disso, pode perder outro atributo em vez de Carisma por poderes da Tormenta.',
    nivel: 1,
    // Gimmick de perder Carisma está na parte de aplicar poderes da tormenta
    sheetActions: [
      {
        source: {
          type: 'power',
          name: 'Linhagem Rubra',
        },
        action: {
          type: 'getGeneralPower',
          availablePowers: Object.values(tormentaPowers),
          pick: 1,
        },
      },
    ],
  },
];

export const DEUSES_MAIORES = [
  'Aharadak',
  'Allihanna',
  'Arsenal',
  'Azgher',
  'Hyninn',
  'Kallyadranoch',
  'Khalmyr',
  'Lena',
  'Lin-Wu',
  'Marah',
  'Megalokk',
  'Nimb',
  'Oceano',
  'Sszzaas',
  'Tanna-Toh',
  'Tenebra',
  'Thwor',
  'Thyatis',
  'Valkaria',
  'Wynna',
];

/** Poderes de classe que destravam círculos divinos da Linhagem Abençoada. */
export const HERANCA_APRIMORADA = 'Herança Aprimorada';
export const HERANCA_SUPERIOR = 'Herança Superior';

/**
 * Texto das heranças aprimorada e superior de cada linhagem (Tormenta 20 p. 39;
 * Abençoada em Deuses de Arton p. 33). Os poderes de classe "Herança
 * Aprimorada"/"Herança Superior" são genéricos ("você recebe a herança
 * aprimorada de sua linhagem"); o que eles fazem depende daqui. A automação
 * correspondente mora em `functions/powers/feiticeiroHeranca.ts`.
 */
export const FEITICEIRO_HERANCAS: Record<
  FeiticeiroLinhagemName,
  { aprimorada: string; superior: string }
> = {
  'Linhagem Dracônica': {
    aprimorada:
      'Suas magias do tipo escolhido custam –1 PM e causam +1 ponto de dano por dado.',
    superior:
      'Você passa a somar o dobro do seu Carisma em seus pontos de vida iniciais e se torna imune a dano do tipo escolhido. Além disso, sempre que reduz um ou mais inimigos a 0 PV ou menos com uma magia do tipo escolhido, você recebe uma quantidade de PM temporários igual ao círculo da magia.',
  },
  'Linhagem Feérica': {
    aprimorada:
      'A CD para resistir a suas magias de encantamento e ilusão aumenta em +2 e suas magias dessas escolas custam –1 PM.',
    superior:
      'Você recebe +2 em Carisma. Se uma criatura passar no teste de resistência contra uma magia de encantamento ou ilusão lançada por você, você fica alquebrado até o final da cena.',
  },
  'Linhagem Rubra': {
    aprimorada:
      'Escolha uma magia para cada poder da Tormenta que você possui. Essas magias custam –1 PM. Sempre que recebe um novo poder da Tormenta, você pode escolher uma nova magia. Esta herança conta como um poder da Tormenta (exceto para perda de Carisma).',
    superior:
      'Você recebe +4 PM para cada poder da Tormenta que tiver. Esta herança conta como um poder da Tormenta (exceto para perda de Carisma).',
  },
  'Linhagem Abençoada': {
    aprimorada:
      'Suas magias divinas de círculo igual ou menor que sua Sabedoria custam –1 PM e você pode aprender magias divinas de 2º e 3º círculos como magias de feiticeiro.',
    superior:
      'Você recebe +1 em Sabedoria e aprende uma magia divina de cada círculo a que tenha acesso, limitado por sua Sabedoria. A cada dia, após descansar, pode trocar essas magias por outras dos mesmos círculos. Por fim, pode aprender magias divinas de 4º e 5º círculos como magias de feiticeiro.',
  },
};

/**
 * Cópia do spellPath do subtipo. `arcanistaSpellPaths` é um singleton de
 * módulo e vários pontos do código mutam `sheet.classe.spellPath` in place
 * (`applyTeurgistaMistico`, por exemplo) — sem a cópia, uma ficha contamina
 * todas as outras geradas depois na mesma sessão.
 */
export function getArcanistaSpellPath(subtype: ArcanistaSubtypes): SpellPath {
  return { ...arcanistaSpellPaths[subtype] };
}

/**
 * Fonte única dos efeitos da Linhagem Abençoada sobre o spellPath (Deuses de
 * Arton, pág. 33):
 *
 * - "Você aprende uma magia divina de 1º círculo" → +1 magia inicial (3 → 4),
 *   sendo pelo menos uma delas obrigatoriamente divina (`minInitialSpells`).
 * - "e pode aprender magias divinas de 1º círculo como magias de feiticeiro"
 *   → a lista divina SOMA à arcana (não substitui), limitada ao 1º círculo.
 * - Herança Aprimorada libera 2º e 3º círculos; Herança Superior, 4º e 5º.
 *
 * Nunca muta: devolve um novo SpellPath.
 */
export function applyLinhagemAbencoadaToSpellPath(
  spellPath: SpellPath
): SpellPath {
  return {
    ...spellPath,
    initialSpells: spellPath.initialSpells + 1,
    includeDivineSchools: allSpellSchools,
    crossTraditionRules: {
      maxCircle: 1,
      maxCircleByPower: [
        { powerName: HERANCA_APRIMORADA, maxCircle: 3 },
        { powerName: HERANCA_SUPERIOR, maxCircle: 5 },
      ],
      minInitialSpells: 1,
    },
  };
}

export function createLinhagemAbencoada(deus: string): ClassAbility[] {
  const abilities: ClassAbility[] = [
    {
      name: 'Linhagem Abençoada',
      text: `Seu poder vem de ${deus}. Você aprende uma magia divina de 1º círculo e pode aprender magias divinas de 1º círculo como magias de feiticeiro.`,
      nivel: 1,
    },
  ];

  // Habilidade de nível 2: poder concedido com escolha (definido pelo usuário no
  // wizard, ou aleatório na geração de ficha aleatória).
  const divindade = DIVINDADES.find((d) => d.name === deus);
  const poderesDisponiveis = divindade?.poderes || [];

  abilities.push({
    name: 'Linhagem Abençoada (Poder Concedido)',
    text: `Você recebe um poder concedido de ${deus}, aprovado pelo mestre, sem precisar ser devoto.`,
    nivel: 2,
    sheetActions:
      poderesDisponiveis.length > 0
        ? [
            {
              source: {
                type: 'power',
                name: 'Linhagem Abençoada (Poder Concedido)',
              },
              action: {
                type: 'getGeneralPower',
                availablePowers: poderesDisponiveis,
                pick: 1,
                // "aprovado pelo mestre, sem precisar ser devoto": os poderes
                // concedidos exigem DEVOTO do deus, e o Feiticeiro Abençoado
                // não é devoto — sem isso o assistente não oferece nenhum.
                ignorePrerequisites: true,
              },
            },
          ]
        : undefined,
  });

  return abilities;
}

const ARCANISTA: ClassDescription = {
  name: 'Arcanista',
  pv: 8,
  addpv: 2,
  pm: 6,
  addpm: 6,
  periciasbasicas: [
    {
      type: 'and',
      list: [Skill.MISTICISMO, Skill.VONTADE],
    },
  ],
  periciasrestantes: {
    qtd: 2,
    list: [
      Skill.CONHECIMENTO,
      Skill.DIPLOMACIA,
      Skill.ENGANACAO,
      Skill.GUERRA,
      Skill.INICIATIVA,
      Skill.INTIMIDACAO,
      Skill.INTUICAO,
      Skill.INVESTIGACAO,
      Skill.NOBREZA,
      Skill.OFICIO,
      Skill.PERCEPCAO,
    ],
  },
  proficiencias: [PROFICIENCIAS.SIMPLES, PROFICIENCIAS.LEVES],
  abilities: [
    {
      name: 'Magias',
      text: 'Você pode lançar magias arcanas de 1º círculo. A cada quatro níveis, pode lançar magias de um círculo maior (2º círculo no 5º nível, 3º círculo no 9º nível e assim por diante).',
      nivel: 1,
      sheetBonuses: [
        {
          source: {
            type: 'power',
            name: 'Magias',
          },
          target: { type: 'PM' },
          modifier: { type: 'SpecialAttribute', attribute: 'spellKeyAttr' },
        },
      ],
    },
    {
      name: 'Alta Arcana',
      text: 'No 20º nível, seu domínio das artes arcanas é total. O custo em PM de suas magias arcanas é reduzido à metade (após aplicar aprimoramentos e quaisquer outros efeitos que reduzam custo).',
      nivel: 20,
      spellModifiers: [
        { filter: { tradition: 'arcane' }, effect: { type: 'PmHalve' } },
      ],
    },
  ],
  powers: [
    {
      name: 'Arcano de Batalha',
      text: 'Você soma o bônus de seu atributo-chave nas rolagens de dano para magias.',
      requirements: [],
    },
    {
      name: 'Aumento de Atributo',
      text: 'Você recebe +1 em um atributo a sua escolha.  Você recebe +1 em um atributo. Você pode escolher este poder várias vezes, mas apenas uma vez por patamar para um mesmo atributo',
      canRepeat: true,
      requirements: [],
      sheetActions: [
        {
          source: { type: 'power', name: 'Aumento de Atributo' },
          action: { type: 'increaseAttribute' },
        },
      ],
    },
    {
      name: 'Caldeirão do Bruxo',
      text: 'Você pode criar poções, como se tivesse o poder geral Preparar Poção. Se tiver ambos, você pode criar poções de 5º círculo.',
      requirements: [
        [
          { type: RequirementType.TIPO_ARCANISTA, name: 'Bruxo' },
          { type: RequirementType.PERICIA, name: Skill.OFICIO_ALQUIMIA },
        ],
      ],
    },
    {
      name: 'Conhecimento Mágico',
      text: 'Você aprende duas magias de qualquer círculo que possa lançar. Você pode escolher este poder quantas vezes quiser.',
      canRepeat: true,
      requirements: [],
      sheetActions: [
        {
          source: {
            type: 'power',
            name: 'Conhecimento Mágico',
          },
          action: {
            type: 'learnAnySpellFromHighestCircle',
            pick: 2,
            allowedType: 'Arcane',
            includeCrossTradition: true,
          },
        },
      ],
      // action: (sheet: CharacterSheet, substeps: SubStep[]): CharacterSheet => {
      //   const sheetClone = _.cloneDeep(sheet);
      //   const currentSpellCircle =
      //     sheetClone.classe.spellPath?.spellCircleAvailableAtLevel(
      //       sheet.nivel
      //     ) || 1;

      //   const keyAttr = sheetClone.classe.spellPath?.keyAttribute;

      //   const availableSpells = getSpellsOfCircle(currentSpellCircle).filter(
      //     (spell) => !!sheetClone.spells.find((s) => s.nome !== spell.nome)
      //   );

      //   addOrCheapenRandomSpells(
      //     sheetClone,
      //     substeps,
      //     availableSpells,
      //     'Conhecimento Mágico',
      //     keyAttr || Atributo.INTELIGENCIA,
      //     2
      //   );

      //   return sheetClone;
      // },
    },
    {
      name: 'Contramágica Aprimorada',
      text: 'Uma vez por rodada, você pode fazer uma contramágica como uma reação (veja a página 164).',
      requirements: [[{ type: RequirementType.MAGIA, name: 'Dissipar Magia' }]],
    },
    {
      name: 'Envolto em Mistério',
      text: 'Sua aparência e postura assombrosas o permitem manipular e assustar pessoas ignorantes ou supersticiosas. O mestre define o que exatamente você pode fazer e quem se encaixa nessa descrição. Como regra geral, você recebe +5 em Enganação e Intimidação contra pessoas não treinadas em Conhecimento ou Misticismo.',
      requirements: [],
    },
    {
      name: 'Escriba Arcano',
      text: 'Você pode aprender magias copiando os textos de pergaminhos e grimórios de outros magos. Aprender uma magia dessa forma exige um dia de trabalho e T$ 250 em matérias-primas por PM necessário para lançar a magia. Assim, aprender uma magia de 3º círculo (6 PM) exige 6 dias de trabalho e o gasto de T$ 1.500.',
      requirements: [
        [
          { type: RequirementType.TIPO_ARCANISTA, name: 'Mago' },
          { type: RequirementType.PERICIA, name: Skill.OFICIO_ESCRIBA },
        ],
      ],
    },
    {
      name: 'Especialista em Escola',
      text: 'Escolha uma escola de magia. A CD para resistir a suas magias dessa escola aumenta em +2.',
      requirements: [
        [{ type: RequirementType.TIPO_ARCANISTA, name: 'Bruxo' }],
        [{ type: RequirementType.TIPO_ARCANISTA, name: 'Mago' }],
      ],
      sheetActions: [
        buildSchoolChoiceAction(
          { type: 'power', name: 'Especialista em Escola' },
          'especialistaEmEscola',
          { type: 'SpellDC', value: 2 },
          (school) => `+2 na CD das magias de ${school}.`
        ),
      ],
    },
    {
      name: 'Familiar',
      text: 'Você possui um animal de estimação mágico. Escolha um familiar para receber seus benefícios.',
      requirements: [],
      sheetActions: [
        {
          source: { type: 'power', name: 'Familiar' },
          action: { type: 'selectFamiliar' },
        },
      ],
    },
    {
      name: 'Fluxo de Mana',
      text: 'Você pode manter dois efeitos sustentados ativos simultaneamente com apenas uma ação livre, pagando o custo de cada efeito separadamente.',
      requirements: [[{ type: RequirementType.NIVEL, value: 10 }]],
    },
    {
      name: 'Foco Vital',
      text: 'Se você estiver segurando seu foco e sofrer dano que o levaria a 0 PV ou menos, você fica com 1 PV e o foco perde pontos de vida igual ao valor excedente, até ser destruído.',
      requirements: [[{ type: RequirementType.TIPO_ARCANISTA, name: 'Bruxo' }]],
    },
    {
      name: 'Fortalecimento Arcano',
      text: 'A CD para resistir a suas magias aumenta em +1. Se você puder lançar magias de 4º círculo, em vez disso ela aumenta em +2.',
      requirements: [[{ type: RequirementType.NIVEL, value: 5 }]],
      // +1 sempre; o segundo +1 chega junto com o 4º círculo.
      spellModifiers: [
        { effect: { type: 'SpellDC', value: 1 } },
        {
          filter: { minCasterCircle: 4 },
          effect: { type: 'SpellDC', value: 1 },
        },
      ],
    },
    {
      name: 'Herança Aprimorada',
      text: 'Você recebe a herança aprimorada de sua linhagem sobrenatural.',
      requirements: [
        [
          { type: RequirementType.TIPO_ARCANISTA, name: 'Feiticeiro' },
          { type: RequirementType.NIVEL, value: 6 },
        ],
      ],
      spellChoice: {
        count: { type: 'tormentaPowers' },
        onlyIf: { feiticeiroLinhagem: { name: 'Linhagem Rubra' } },
      },
      // O efeito depende da linhagem (ver `FEITICEIRO_HERANCAS`); os de
      // PV/atributo ficam em `functions/powers/feiticeiroHeranca`.
      spellModifiers: [
        // Feérica: encantamento e ilusão com +2 na CD e –1 PM.
        ...(['SpellDC', 'PmReduction'] as const).map((type) => ({
          filter: {
            feiticeiroLinhagem: { name: 'Linhagem Feérica' },
            schools: ['Encan', 'Ilusão'] as SpellSchool[],
          },
          effect: type === 'SpellDC' ? { type, value: 2 } : { type, value: 1 },
        })),
        // Abençoada: divinas de círculo até a Sabedoria custam –1 PM.
        {
          filter: {
            feiticeiroLinhagem: { name: 'Linhagem Abençoada' },
            tradition: 'divine',
            maxCircleAttribute: Atributo.SABEDORIA,
          },
          effect: { type: 'PmReduction', value: 1 },
        },
        // Rubra: uma magia por poder da Tormenta custa –1 PM (`spellChoice`).
        {
          filter: {
            feiticeiroLinhagem: { name: 'Linhagem Rubra' },
            chosen: true,
          },
          effect: { type: 'PmReduction', value: 1 },
        },
        // Dracônica: magias do tipo escolhido com –1 PM e +1 de dano por dado.
        ...DRACONICA_DAMAGE_TYPES.flatMap((damageType): SpellModifier[] => {
          const filter = {
            feiticeiroLinhagem: { name: 'Linhagem Dracônica', damageType },
            damageTypes: [DRACONICA_SPELL_DAMAGE_TYPES[damageType]],
          };
          return [
            { filter, effect: { type: 'PmReduction', value: 1 } },
            {
              filter,
              effect: {
                type: 'RollBonus',
                rolls: 'damage',
                perDie: 1,
                damageTypes: filter.damageTypes,
              },
            },
          ];
        }),
      ],
    },
    {
      name: 'Herança Superior',
      text: 'Você recebe a herança superior de sua linhagem sobrenatural.',
      requirements: [
        [
          { type: RequirementType.PODER, name: 'Herança Aprimorada' },
          { type: RequirementType.NIVEL, value: 11 },
        ],
      ],
    },
    {
      name: 'Magia Pungente',
      text: 'Quando lança uma magia, você pode pagar 1 PM para aumentar em +2 a CD para resistir a ela.',
      spellModifiers: [
        {
          effect: {
            type: 'CastOption',
            id: 'pungente',
            label: '+2 na CD',
            addPm: 1,
            effects: [
              {
                type: 'SpellDC',
                value: 2,
              },
            ],
          },
        },
      ],
      requirements: [],
    },
    {
      name: 'Mestre em Escola',
      text: 'Escolha uma escola de magia. O custo para lançar magias dessa escola diminui em –1 PM.',
      requirements: [
        [
          { type: RequirementType.PODER, name: 'Especialista em Escola' },
          { type: RequirementType.NIVEL, value: 8 },
        ],
      ],
      sheetActions: [
        buildSchoolChoiceAction(
          { type: 'power', name: 'Mestre em Escola' },
          'mestreEmEscola',
          { type: 'PmReduction', value: 1 },
          (school) => `–1 PM nas magias de ${school}.`,
          // "Especialista em Escola com a escola escolhida".
          'especialistaEmEscola'
        ),
      ],
    },
    {
      name: 'Poder Mágico',
      text: 'Você recebe +1 ponto de mana por nível de arcanista. Quando sobe de nível, os PM que recebe por este poder aumentam de acordo. Por exemplo, se escolher este poder no 4º nível, recebe 4 PM. Quando subir para o 5º nível, recebe +1 PM e assim por diante.',
      requirements: [],
      sheetBonuses: [
        {
          source: { type: 'power', name: 'Poder Mágico' },
          target: { type: 'PM' },
          modifier: { type: 'LevelCalc', formula: '{level}' },
        },
      ],
    },
    {
      name: 'Raio Arcano',
      text: 'Você pode gastar uma ação padrão para causar 1d8 pontos de dano de essência num alvo em alcance curto. Esse dano aumenta em +1d8 para cada círculo de magia acima do 1º que você puder lançar. O alvo pode fazer um teste de Reflexos (CD atributo-chave) para reduzir o dano à metade. O raio arcano conta como uma magia para efeitos de habilidades e itens que beneficiem suas magias.',
      requirements: [],
      rolls: [
        {
          id: uuid(),
          label: 'Dano de Essência',
          dice: '1d8',
        },
      ],
    },
    {
      name: 'Raio Elemental',
      text: 'Quando usa Raio Arcano, você pode pagar 1 PM para que ele cause dano de um tipo de energia a sua escolha, entre ácido, eletricidade, fogo, frio ou trevas. Se o alvo falhar no teste de Reflexos, sofre uma condição, de acordo com o tipo de energia. Veja a descrição das condições no Apêndice. Ácido: vulnerável por 1 rodada. Eletricidade: ofuscado por 1 rodada. Fogo: fica em chamas. Frio: lento por 1 rodada. Trevas: não pode curar PV por 1 uma rodada.',
      requirements: [[{ type: RequirementType.PODER, name: 'Raio Arcano' }]],
      rolls: [
        {
          id: uuid(),
          label: 'Dano Elemental (Raio)',
          dice: '1d8',
        },
      ],
    },
    {
      name: 'Raio Poderoso',
      text: 'Os dados de dano do seu Raio Arcano aumentam para d12 e o alcance dele aumenta para médio.',
      requirements: [[{ type: RequirementType.PODER, name: 'Raio Arcano' }]],
      rolls: [
        {
          id: uuid(),
          label: 'Raio Arcano - Dano Poderoso (d12)',
          dice: '1d12',
        },
      ],
    },
    {
      name: 'Tinta do Mago',
      text: 'Você pode criar pergaminhos, como se tivesse o poder Escrever Pergaminho. Se tiver ambos, seu custo para criar pergaminhos é reduzido à metade.',
      requirements: [
        [
          { type: RequirementType.TIPO_ARCANISTA, name: 'MAGO' },
          { type: RequirementType.PERICIA, name: Skill.OFICIO_ESCRIBA },
        ],
      ],
    },
  ],
  probDevoto: 0.3,
  faithProbability: {
    AHARADAK: 1,
    AZGHER: 1,
    KALLYADRANOCH: 1,
    NIMB: 1,
    SSZZAAS: 1,
    TANNATOH: 1,
    TENEBRA: 1,
    VALKARIA: 1,
    WYNNA: 1,
  },
  attrPriority: [Atributo.INTELIGENCIA],
  setup: (classe, supplements) => {
    const modifiedClasse = _.cloneDeep(classe);
    // Fichas antigas/stripped podem chegar sem esses arrays quando o setup é
    // reaproveitado fora da geração (ex.: restoreSpellPath com uma classe
    // desserializada sem subname).
    if (!modifiedClasse.abilities) modifiedClasse.abilities = [];
    if (!modifiedClasse.periciasbasicas) modifiedClasse.periciasbasicas = [];
    const subtype = getRandomItemFromArray(
      allArcanistaSubtypes,
      'Caminho do Arcanista'
    );
    modifiedClasse.subname = subtype;
    modifiedClasse.spellPath = getArcanistaSpellPath(subtype);
    modifiedClasse.abilities.push(classAbilities[subtype]);
    if (subtype === 'Feiticeiro') {
      modifiedClasse.attrPriority = [Atributo.CARISMA];

      const availablePaths: ClassAbility[] = [...feiticeiroPaths];
      if (supplements?.includes(SupplementId.TORMENTA20_DEUSES_ARTON)) {
        availablePaths.push({
          name: 'Linhagem Abençoada',
          text: '',
          nivel: 1,
        });
      }

      const selectedSubType = getRandomItemFromArray(
        availablePaths,
        'Linhagem do Feiticeiro'
      );

      if (selectedSubType.name === 'Linhagem Dracônica') {
        // Objeto novo a cada ficha: a entrada de `feiticeiroPaths` é
        // compartilhada e não pode acumular "Tipo escolhido: X".
        modifiedClasse.abilities.push(
          buildLinhagemDraconica(
            getRandomItemFromArray(
              DRACONICA_DAMAGE_TYPES,
              'Linhagem Dracônica: tipo de dano'
            )
          )
        );
      } else if (selectedSubType.name === 'Linhagem Feérica') {
        modifiedClasse.periciasbasicas.push({
          type: 'and',
          list: [Skill.ENGANACAO],
        });
        modifiedClasse.abilities.push(selectedSubType);
      } else if (selectedSubType.name === 'Linhagem Rubra') {
        modifiedClasse.abilities.push(selectedSubType);
      } else if (selectedSubType.name === 'Linhagem Abençoada') {
        const deus = getRandomItemFromArray(
          DEUSES_MAIORES,
          'Linhagem Abençoada: deus'
        );
        const linhagemAbilities = createLinhagemAbencoada(deus);
        if (modifiedClasse.spellPath) {
          modifiedClasse.spellPath = applyLinhagemAbencoadaToSpellPath(
            modifiedClasse.spellPath
          );
        }
        modifiedClasse.abilities.push(...linhagemAbilities);
      }
    }

    return modifiedClasse;
  },
};

export default ARCANISTA;

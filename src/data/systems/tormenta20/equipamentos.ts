import _ from 'lodash';
import CharacterSheet from '../../../interfaces/CharacterSheet';
import { getEffectiveAttributeModifier } from '../../../functions/effectiveAttributes';
import { Atributo } from './atributos';
import { HEROIS_ARTON_ARMORS } from './herois-de-arton/equipment/armors';
import { AMEACAS_ARTON_ARMORS } from './ameacas-de-arton/equipment/armors';
import { usesCharismaForDefense } from '../../../functions/learnedClassAbility';
import { isItemWielded } from '../../../components/SheetResult/BackpackModal/wielding';
import { getHeavyArmorAttributeCap } from '../../../functions/itemEnhancements/materialEffects';
import Equipment, {
  DefenseEquipment,
  CombatItems,
} from '../../../interfaces/Equipment';

/**
 * Fixa as chaves do catálogo sem estreitar os valores.
 *
 * Anotar como `Record<string, Equipment>` cria uma index signature: `Armas.GLADIO`
 * compila e vale `undefined` em runtime. Foi assim que 118 referências a armas
 * inexistentes entraram nas origens do Atlas e derrubaram o passo "Itens da
 * Origem". Com o mapped type abaixo, uma chave errada vira erro de compilação —
 * e `Armas[k]` / `Object.values(Armas)` continuam devolvendo `Equipment`.
 */
const catalog = <T extends Record<string, Equipment>>(
  items: T
): { [K in keyof T]: Equipment } => items;

const defenseCatalog = <T extends Record<string, DefenseEquipment>>(
  items: T
): { [K in keyof T]: DefenseEquipment } => items;

export const Armas = catalog({
  BALAS: {
    nome: 'Balas (20)',
    dano: '-',
    critico: '-',
    spaces: 1,
    tipo: '-',
    alcance: '-',
    group: 'Arma',
    preco: 20,
    isAmmo: true,
    ammoType: 'Balas',
    ammoPackSize: 20,
  },
  FLECHAS: {
    nome: 'Flechas (20)',
    dano: '-',
    critico: '-',
    spaces: 1,
    tipo: '-',
    alcance: '-',
    group: 'Arma',
    preco: 1,
    isAmmo: true,
    ammoType: 'Flechas',
    ammoPackSize: 20,
  },
  // Munição genérica da tabela de tesouro (`rewards/items.ts`). Sem `ammoType`
  // de propósito: a linha do livro não diz de que tipo é, e cravar um aqui
  // decidiria a regra em silêncio. Sem tipo ela ainda conta espaços, recarrega
  // e mostra unidades — só não auto-vincula a uma arma, e o jogador escolhe o
  // tipo no editor da mochila.
  MUNICAO: {
    nome: 'Munição (20)',
    dano: '-',
    critico: '-',
    spaces: 1,
    tipo: '-',
    alcance: '-',
    group: 'Arma',
    preco: 10,
    isAmmo: true,
    ammoPackSize: 20,
    ammoUnitsPerSpace: 20,
  },
  VIROTES: {
    nome: 'Virotes (20)',
    dano: '-',
    critico: '-',
    spaces: 1,
    tipo: '-',
    alcance: '-',
    group: 'Arma',
    preco: 2,
    isAmmo: true,
    ammoType: 'Virotes',
    ammoPackSize: 20,
  },
  PEDRAS: {
    nome: 'Pedras (20)',
    dano: '-',
    critico: '-',
    spaces: 1,
    tipo: '-',
    alcance: '-',
    group: 'Arma',
    preco: 0,
    isAmmo: true,
    ammoType: 'Pedras',
    ammoPackSize: 20,
  },
  ADAGA: {
    nome: 'Adaga',
    weaponCategory: 'simple',
    dano: '1d4',
    critico: '19',
    spaces: 1,
    tipo: 'Perf.',
    alcance: 'Curto',
    group: 'Arma',
    preco: 2,
    arremesso: true,
    specialActions: [
      { id: 'corpo-a-corpo', label: 'Corpo a corpo', skill: 'Luta' },
      {
        id: 'arremessar',
        label: 'Arremessar',
        skill: 'Pontaria',
        damageAttribute: 'Força',
      },
    ],
    weaponTags: ['leve'],
  },
  ESPADACURTA: {
    nome: 'Espada Curta',
    weaponCategory: 'simple',
    dano: '1d6',
    critico: '19',
    spaces: 1,
    tipo: 'Perf.',
    alcance: '-',
    group: 'Arma',
    preco: 10,
    weaponTags: ['leve', 'espada'],
  },
  FOICE: {
    nome: 'Foice',
    weaponCategory: 'simple',
    dano: '1d6',
    critico: 'x3',
    spaces: 1,
    tipo: 'Corte',
    alcance: '-',
    group: 'Arma',
    preco: 4,
    weaponTags: ['leve'],
  },
  // Unidade base do ataque desarmado — preço/espaço 0, dano/crítico mantidos
  // vivos por `updateDesarmadoTaggedWeaponsDano` (ver `unarmedDamage.ts`), que
  // reescreve qualquer arma com `weaponTags: ['desarmado']` (esta e a Manopla)
  // a cada recálculo. NÃO faz parte de `armasSimples`/`ARMAS_SIMPLES_E_MARCIAIS`
  // de propósito — entraria nos pools de "arma simples aleatória" das origens.
  ATAQUE_DESARMADO: {
    nome: 'Ataque Desarmado',
    dano: '1d3',
    critico: 'x2',
    spaces: 0,
    tipo: 'Impacto',
    alcance: '-',
    group: 'Arma',
    preco: 0,
    weaponTags: ['desarmado'],
  },
  MANOPLA: {
    nome: 'Manopla',
    weaponCategory: 'simple',
    dano: '-',
    critico: '-',
    spaces: 1,
    tipo: 'Impac.',
    alcance: '-',
    group: 'Arma',
    preco: 10,
    // Dano "-" é a convenção do livro pra "usa o dano desarmado" — a Manopla
    // conta como ataque desarmado (dano letal em vez do não-letal padrão).
    // O "-" é só o placeholder de catálogo: `updateDesarmadoTaggedWeaponsDano`
    // sobrescreve com o dado desarmado vivo assim que a arma entra na mochila.
    weaponTags: ['desarmado', 'leve'],
  },
  CLAVA: {
    nome: 'Clava',
    weaponCategory: 'simple',
    dano: '1d6',
    critico: 'x2',
    spaces: 1,
    tipo: 'Impac.',
    alcance: '-',
    group: 'Arma',
    preco: 0,
  },
  LANCA: {
    nome: 'Lança',
    weaponCategory: 'simple',
    dano: '1d6',
    critico: 'x2',
    spaces: 1,
    tipo: 'Perf.',
    alcance: 'Curto',
    arremesso: true,
    group: 'Arma',
    preco: 2,
    weaponTags: ['armaDeMar'],
    specialActions: [
      { id: 'corpo-a-corpo', label: 'Corpo a corpo', skill: 'Luta' },
      {
        id: 'arremessar',
        label: 'Arremessar',
        skill: 'Pontaria',
        damageAttribute: 'Força',
      },
    ],
  },
  MACA: {
    nome: 'Maça',
    weaponCategory: 'simple',
    dano: '1d8',
    critico: 'x2',
    spaces: 1,
    tipo: 'Impac.',
    alcance: '-',
    group: 'Arma',
    preco: 12,
  },
  BORDAO: {
    nome: 'Bordão',
    weaponCategory: 'simple',
    dano: '1d6/1d6',
    critico: 'x2',
    spaces: 2,
    tipo: 'Impac.',
    alcance: '-',
    group: 'Arma',
    preco: 0,
    twoHanded: true,
  },
  PIQUE: {
    nome: 'Pique',
    weaponCategory: 'simple',
    dano: '1d8',
    critico: 'x2',
    spaces: 2,
    tipo: 'Perf.',
    alcance: '-',
    group: 'Arma',
    preco: 2,
    weaponTags: ['alongada'],
    twoHanded: true,
  },
  TACAPE: {
    nome: 'Tacape',
    weaponCategory: 'simple',
    dano: '1d10',
    critico: 'x2',
    spaces: 2,
    tipo: 'Impacto',
    alcance: '-',
    group: 'Arma',
    preco: 0,
    twoHanded: true,
  },
  AZAGAIA: {
    nome: 'Azagaia',
    weaponCategory: 'simple',
    dano: '1d6',
    critico: 'x2',
    spaces: 1,
    tipo: 'Perf.',
    alcance: 'Médio',
    arremesso: true,
    group: 'Arma',
    preco: 1,
    weaponTags: ['armaDeMar'],
    specialActions: [
      {
        id: 'arremessar',
        label: 'Arremessar',
        skill: 'Pontaria',
        damageAttribute: 'Força',
      },
      {
        id: 'corpo-a-corpo',
        label: 'Corpo a corpo (-5 ataque)',
        skill: 'Luta',
        atkBonusDelta: -5,
        damageAttribute: 'Força',
      },
    ],
  },
  BESTALEVE: {
    nome: 'Besta Leve',
    weaponCategory: 'simple',
    dano: '1d8',
    critico: '19',
    spaces: 1,
    tipo: 'Perf.',
    alcance: 'Médio',
    group: 'Arma',
    preco: 35,
    ammoType: 'Virotes',
  },
  FUNDA: {
    nome: 'Funda',
    weaponCategory: 'simple',
    dano: '1d4',
    critico: 'x2',
    spaces: 1,
    tipo: 'Impac.',
    alcance: 'Médio',
    group: 'Arma',
    preco: 0,
    ammoType: 'Pedras',
    damageAttribute: 'Força',
    specialActions: [
      {
        id: 'pedras',
        label: 'Disparar Pedras (consome munição)',
        skill: 'Pontaria',
      },
      {
        id: 'pedra-improvisada',
        label: 'Pedra improvisada (-1 passo de dano)',
        description:
          'Sem munição adequada — usa uma pedra comum, dano reduzido em 1 passo.',
        skill: 'Pontaria',
        damageStepDelta: -1,
        skipAmmo: true,
      },
    ],
  },
  ARCOCURTO: {
    nome: 'Arco Curto',
    weaponCategory: 'simple',
    dano: '1d6',
    critico: 'x3',
    spaces: 2,
    tipo: 'Perf.',
    alcance: 'Médio',
    group: 'Arma',
    preco: 30,
    twoHanded: true,
    ammoType: 'Flechas',
  },
  MACHADINHA: {
    nome: 'Machadinha',
    weaponCategory: 'martial',
    dano: '1d6',
    critico: 'x3',
    spaces: 1,
    tipo: 'Corte',
    group: 'Arma',
    preco: 6,
    weaponTags: ['heredrimm', 'leve'],
    arremesso: true,
    alcance: 'Curto',
    specialActions: [
      { id: 'corpo-a-corpo', label: 'Corpo a corpo', skill: 'Luta' },
      {
        id: 'arremessar',
        label: 'Arremessar',
        skill: 'Pontaria',
        damageAttribute: 'Força',
      },
    ],
  },
  CIMITARRA: {
    nome: 'Cimitarra',
    weaponCategory: 'martial',
    dano: '1d6',
    critico: '18',
    spaces: 1,
    tipo: 'Corte',
    group: 'Arma',
    preco: 15,
    weaponTags: ['agil', 'espada'],
  },
  ESPADA_LONGA: {
    nome: 'Espada Longa',
    weaponCategory: 'martial',
    dano: '1d8',
    critico: '19',
    spaces: 1,
    tipo: 'Corte',
    alcance: '-',
    group: 'Arma',
    preco: 15,
    weaponTags: ['espada'],
  },
  FLORETE: {
    nome: 'Florete',
    weaponCategory: 'martial',
    dano: '1d6',
    critico: '18',
    spaces: 1,
    tipo: 'Perfuração',
    group: 'Arma',
    preco: 20,
    weaponTags: ['agil', 'espada'],
  },
  MACHADO_DE_BATALHA: {
    nome: 'Machado de Batalha',
    weaponCategory: 'martial',
    dano: '1d8',
    critico: 'x3',
    spaces: 1,
    tipo: 'Corte',
    group: 'Arma',
    preco: 10,
    weaponTags: ['heredrimm'],
  },
  MANGUAL: {
    nome: 'Mangual',
    weaponCategory: 'martial',
    dano: '1d8',
    critico: 'x2',
    spaces: 1,
    tipo: 'Impacto',
    group: 'Arma',
    preco: 8,
  },
  MARTELO_DE_GUERRA: {
    nome: 'Martelo de Guerra',
    weaponCategory: 'martial',
    dano: '1d8',
    critico: 'x3',
    spaces: 1,
    tipo: 'Impacto',
    group: 'Arma',
    preco: 12,
    weaponTags: ['heredrimm'],
  },
  PICARETA: {
    nome: 'Picareta',
    weaponCategory: 'martial',
    dano: '1d6',
    critico: 'x4',
    spaces: 1,
    tipo: 'Perfuração',
    group: 'Arma',
    preco: 8,
    weaponTags: ['heredrimm'],
  },
  TRIDENTE: {
    nome: 'Tridente',
    weaponCategory: 'martial',
    dano: '1d8',
    critico: 'x2',
    spaces: 1,
    tipo: 'Perfuração',
    group: 'Arma',
    preco: 15,
    weaponTags: ['armaDeMar'],
    arremesso: true,
    alcance: 'Curto',
    specialActions: [
      { id: 'corpo-a-corpo', label: 'Corpo a corpo', skill: 'Luta' },
      {
        id: 'arremessar',
        label: 'Arremessar',
        skill: 'Pontaria',
        damageAttribute: 'Força',
      },
    ],
  },
  ALABARDA: {
    nome: 'Alabarda',
    weaponCategory: 'martial',
    dano: '1d10',
    critico: 'x3',
    spaces: 2,
    tipo: 'Corte/Perfuração',
    group: 'Arma',
    preco: 10,
    weaponTags: ['alongada'],
    twoHanded: true,
  },
  ALFANGE: {
    nome: 'Alfange',
    weaponCategory: 'martial',
    dano: '2d4',
    critico: '18',
    spaces: 2,
    tipo: 'Corte',
    group: 'Arma',
    preco: 75,
    twoHanded: true,
    weaponTags: ['espada'],
  },
  GADANHO: {
    nome: 'Gadanho',
    weaponCategory: 'martial',
    dano: '2d4',
    critico: 'x4',
    spaces: 2,
    tipo: 'Corte',
    group: 'Arma',
    preco: 18,
    twoHanded: true,
  },
  LANCA_MONTADA: {
    nome: 'Lança Montada',
    descricao:
      'Arma alongada. Se você estiver montado, pode usá-la com apenas uma mão. Além disso, quando usada numa investida montada, causa +2d8 pontos de dano (dados extras não são multiplicados em caso de acerto crítico).',
    weaponCategory: 'martial',
    dano: '1d8',
    critico: 'x3',
    spaces: 2,
    tipo: 'Perfuração',
    group: 'Arma',
    preco: 10,
    weaponTags: ['alongada'],
    twoHanded: true,
    oneHandedWhenMounted: true,
  },
  MACHADO_DE_GUERRA: {
    nome: 'Machado de Guerra',
    weaponCategory: 'martial',
    dano: '1d12',
    critico: 'x3',
    spaces: 2,
    tipo: 'Corte',
    group: 'Arma',
    preco: 20,
    weaponTags: ['heredrimm'],
    twoHanded: true,
  },
  MARRETA: {
    nome: 'Marreta',
    weaponCategory: 'martial',
    dano: '3d4',
    critico: 'x2',
    spaces: 2,
    tipo: 'Impacto',
    group: 'Arma',
    preco: 20,
    // Marreta é coberta por Tradição de Heredrimm ("machados, martelos,
    // marretas e picaretas"); a tag faltava. Cópias em fichas antigas não
    // ganham a tag retroativamente.
    weaponTags: ['heredrimm'],
    twoHanded: true,
  },
  MONTANTE: {
    nome: 'Montante',
    weaponCategory: 'martial',
    dano: '2d6',
    critico: '19',
    spaces: 2,
    tipo: 'Corte',
    group: 'Arma',
    preco: 50,
    twoHanded: true,
    weaponTags: ['espada'],
  },
  ARCO_LONGO: {
    nome: 'Arco Longo',
    weaponCategory: 'martial',
    dano: '1d8',
    critico: 'x3',
    alcance: 'Médio',
    spaces: 2,
    tipo: 'Perfuração',
    group: 'Arma',
    preco: 100,
    twoHanded: true,
    ammoType: 'Flechas',
    damageAttribute: 'Força',
  },
  BESTA_PESADA: {
    nome: 'Besta Pesada',
    weaponCategory: 'martial',
    dano: '1d12',
    critico: '19',
    alcance: 'Médio',
    spaces: 2,
    tipo: 'Perfuração',
    group: 'Arma',
    preco: 50,
    twoHanded: true,
    ammoType: 'Virotes',
  },
  CHICOTE: {
    nome: 'Chicote',
    weaponCategory: 'exotic',
    dano: '1d3',
    critico: 'x2',
    spaces: 1,
    tipo: 'Corte',
    group: 'Arma',
    preco: 2,
    weaponTags: ['agil'],
  },
  ESPADA_BASTARDA: {
    nome: 'Espada Bastarda',
    weaponCategory: 'exotic',
    dano: '1d10/1d12',
    critico: '19',
    spaces: 1,
    tipo: 'Corte',
    group: 'Arma',
    preco: 35,
    weaponTags: ['espada'],
  },
  KATANA: {
    nome: 'Katana',
    weaponCategory: 'exotic',
    dano: '1d8/1d10',
    critico: '19',
    spaces: 1,
    tipo: 'Corte',
    group: 'Arma',
    preco: 100,
    weaponTags: ['agil', 'espada'],
  },
  MACHADO_ANAO: {
    nome: 'Machado Anão',
    weaponCategory: 'exotic',
    dano: '1d10',
    critico: 'x3',
    spaces: 1,
    tipo: 'Corte',
    group: 'Arma',
    preco: 30,
    weaponTags: ['heredrimm'],
  },
  CORRENTE_DE_ESPINHOS: {
    nome: 'Corrente de Espinhos',
    weaponCategory: 'exotic',
    dano: '2d4/2d4',
    critico: '19',
    spaces: 2,
    tipo: 'Corte',
    group: 'Arma',
    preco: 25,
    twoHanded: true,
    weaponTags: ['agil'],
  },
  MACHADO_TAURICO: {
    nome: 'Machado Táurico',
    weaponCategory: 'exotic',
    dano: '2d8',
    critico: 'x3',
    spaces: 2,
    tipo: 'Corte',
    group: 'Arma',
    preco: 50,
    weaponTags: ['heredrimm'],
    twoHanded: true,
  },
  REDE: {
    nome: 'Rede',
    weaponCategory: 'exotic',
    alcance: 'Curto',
    spaces: 1,
    group: 'Arma',
    preco: 20,
  },
  MOSQUETE: {
    nome: 'Mosquete',
    weaponCategory: 'firearm',
    dano: '2d8',
    critico: '19/x3',
    alcance: 'Médio',
    spaces: 2,
    tipo: 'Perfuração',
    group: 'Arma',
    preco: 500,
    weaponTags: ['armaDeFogo'],
    twoHanded: true,
    ammoType: 'Balas',
  },
  PISTOLA: {
    nome: 'Pistola',
    weaponCategory: 'firearm',
    dano: '2d6',
    critico: '19/x3',
    alcance: 'Curto',
    spaces: 1,
    tipo: 'Perfuração',
    group: 'Arma',
    preco: 250,
    weaponTags: ['armaDeFogo'],
    ammoType: 'Balas',
  },
});

export const Armaduras = defenseCatalog({
  ARMADURA_ACOLCHOADA: {
    nome: 'Armadura Acolchoada',
    defenseBonus: 1,
    armorPenalty: 0,
    spaces: 2,
    group: 'Armadura',
    preco: 5,
  },
  ARMADURADECOURO: {
    nome: 'Armadura de couro',
    defenseBonus: 2,
    armorPenalty: 0,
    spaces: 2,
    group: 'Armadura',
    preco: 20,
  },
  COUROBATIDO: {
    nome: 'Couro batido',
    defenseBonus: 3,
    armorPenalty: 1,
    spaces: 2,
    group: 'Armadura',
    preco: 35,
  },
  GIBAODEPELES: {
    nome: 'Gibão de peles',
    defenseBonus: 4,
    armorPenalty: 3,
    spaces: 2,
    group: 'Armadura',
    preco: 25,
  },
  COURACA: {
    nome: 'Couraça',
    defenseBonus: 5,
    armorPenalty: 4,
    spaces: 2,
    group: 'Armadura',
    preco: 500,
  },
  BRUNEA: {
    nome: 'Brunea',
    defenseBonus: 5,
    armorPenalty: 2,
    spaces: 5,
    group: 'Armadura',
    isHeavyArmor: true,
    preco: 50,
  },
  COTA_DE_MALHA: {
    nome: 'Cota de Malha',
    defenseBonus: 6,
    armorPenalty: 2,
    spaces: 5,
    group: 'Armadura',
    isHeavyArmor: true,
    preco: 150,
  },
  LORIGA_SEGMENTADA: {
    nome: 'Loriga Segmentada',
    defenseBonus: 7,
    armorPenalty: 3,
    spaces: 5,
    group: 'Armadura',
    isHeavyArmor: true,
    preco: 250,
  },
  MEIA_ARMADURA: {
    nome: 'Meia Armadura',
    defenseBonus: 8,
    armorPenalty: 4,
    spaces: 5,
    group: 'Armadura',
    isHeavyArmor: true,
    preco: 600,
  },
  ARMADURA_COMPLETA: {
    nome: 'Armadura Completa',
    defenseBonus: 10,
    armorPenalty: 5,
    spaces: 5,
    group: 'Armadura',
    isHeavyArmor: true,
    preco: 3000,
  },
});

export const Escudos = defenseCatalog({
  ESCUDOLEVE: {
    nome: 'Escudo Leve',
    defenseBonus: 1,
    armorPenalty: 1,
    spaces: 1,
    group: 'Escudo',
    preco: 5,
  },
  ESCUDO_PESADO: {
    nome: 'Escudo Pesado',
    defenseBonus: 2,
    armorPenalty: 2,
    spaces: 2,
    group: 'Escudo',
    preco: 15,
  },
});

const EQUIPAMENTOS: CombatItems = {
  armasSimples: [
    Armas.ADAGA,
    Armas.ESPADACURTA,
    Armas.FOICE,
    Armas.CLAVA,
    Armas.LANCA,
    Armas.MACA,
    Armas.BORDAO,
    Armas.PIQUE,
    Armas.TACAPE,
    Armas.AZAGAIA,
    Armas.BESTALEVE,
    Armas.FUNDA,
    Armas.ARCOCURTO,
    Armas.MANOPLA,
  ],
  armasMarciais: [
    Armas.MACHADINHA,
    Armas.CIMITARRA,
    Armas.ESPADA_LONGA,
    Armas.FLORETE,
    Armas.MACHADO_DE_BATALHA,
    Armas.MANGUAL,
    Armas.MARTELO_DE_GUERRA,
    Armas.PICARETA,
    Armas.TRIDENTE,
    Armas.ALABARDA,
    Armas.ALFANGE,
    Armas.GADANHO,
    Armas.LANCA_MONTADA,
    Armas.MACHADO_DE_GUERRA,
    Armas.MARRETA,
    Armas.MONTANTE,
    Armas.ARCO_LONGO,
    Armas.BESTA_PESADA,
  ],
  armasExoticas: [
    Armas.CHICOTE,
    Armas.ESPADA_BASTARDA,
    Armas.KATANA,
    Armas.MACHADO_ANAO,
    Armas.CORRENTE_DE_ESPINHOS,
    Armas.MACHADO_TAURICO,
    Armas.REDE,
  ],
  armasDeFogo: [Armas.MOSQUETE, Armas.PISTOLA],
  municao: [Armas.BALAS, Armas.FLECHAS, Armas.PEDRAS, Armas.VIROTES],
  armadurasLeves: [
    Armaduras.ARMADURA_ACOLCHOADA,
    Armaduras.ARMADURADECOURO,
    Armaduras.COUROBATIDO,
    Armaduras.GIBAODEPELES,
    Armaduras.COURACA,
  ],
  armaduraPesada: [
    Armaduras.BRUNEA,
    Armaduras.COTA_DE_MALHA,
    Armaduras.LORIGA_SEGMENTADA,
    Armaduras.MEIA_ARMADURA,
    Armaduras.ARMADURA_COMPLETA,
  ],
  escudos: [Escudos.ESCUDOLEVE, Escudos.ESCUDO_PESADO],
};

export default EQUIPAMENTOS;

/**
 * Pool de "uma arma simples ou marcial" — as duas tabelas do JDA juntas.
 * Várias origens (principalmente as regionais do Atlas) concedem exatamente essa
 * categoria; centralizar evita listas escritas à mão, que já divergiram do
 * catálogo e chegaram a referenciar armas inexistentes.
 */
export const ARMAS_SIMPLES_E_MARCIAIS: Equipment[] = [
  ...EQUIPAMENTOS.armasSimples,
  ...EQUIPAMENTOS.armasMarciais,
];

/**
 * Armaduras do equipamento inicial de classe (JdA p. 140): "uma armadura de
 * couro, couro batido ou gibão de peles, a sua escolha". NÃO é o mesmo que
 * `armadurasLeves`, que inclui acolchoada e couraça (T$ 500) e serve onde a
 * regra diz "uma armadura leve" (catálogo, origens).
 */
export const ARMADURAS_INICIAIS: DefenseEquipment[] = [
  Armaduras.ARMADURADECOURO,
  Armaduras.COUROBATIDO,
  Armaduras.GIBAODEPELES,
];

/** Pool de "uma arma qualquer" — simples, marciais e exóticas. */
export const TODAS_AS_ARMAS: Equipment[] = [
  ...ARMAS_SIMPLES_E_MARCIAIS,
  ...EQUIPAMENTOS.armasExoticas,
];

/**
 * Armaduras pesadas de catálogo — núcleo e suplementos. Os dados de suplemento
 * já trazem `isHeavyArmor: true`; o núcleo é a lista `armaduraPesada`.
 */
const KNOWN_HEAVY_NAMES = new Set([
  ...EQUIPAMENTOS.armaduraPesada.map((armor) => armor.nome),
  ...[
    ...Object.values(HEROIS_ARTON_ARMORS),
    ...Object.values(AMEACAS_ARTON_ARMORS),
  ]
    .filter((armor) => (armor as DefenseEquipment).isHeavyArmor === true)
    .map((armor) => armor.nome),
]);

/**
 * Verifica se uma armadura é pesada.
 *
 * Armaduras pesadas de catálogo (núcleo e suplementos) são sempre pesadas
 * (autoritativo por nome) — mesmo que uma ficha salva tenha
 * `isHeavyArmor: false` porque o editor de item gravava `false` por padrão. O
 * nome vence, o que auto-cura fichas já corrompidas sem precisar de migração.
 *
 * A exceção é `lightArmorOverride`: o editor só grava esse campo quando o
 * usuário desmarca "Pesada" de propósito numa armadura de catálogo (Cota
 * élfica), então ele vence o nome. Ver `heavyArmorFields`.
 *
 * Para itens não listados (custom, homebrew), o valor vem da propriedade
 * `isHeavyArmor` definida no dado ou editada pelo usuário.
 */
export function isHeavyArmor(armor: DefenseEquipment): boolean {
  if (armor.lightArmorOverride) return false;
  if (KNOWN_HEAVY_NAMES.has(armor.nome)) return true;
  return armor.isHeavyArmor === true;
}

/**
 * Campos que os editores de item gravam a partir do checkbox "Pesada". O
 * override só existe quando o usuário contraria o catálogo; nos demais casos
 * ele some, e o `false` antigo de ficha corrompida continua sendo ignorado.
 */
export function heavyArmorFields(
  nome: string,
  heavy: boolean
): Pick<DefenseEquipment, 'isHeavyArmor' | 'lightArmorOverride'> {
  return {
    isHeavyArmor: heavy,
    lightArmorOverride:
      !heavy && KNOWN_HEAVY_NAMES.has(nome) ? true : undefined,
  };
}

/**
 * Quanto do atributo de Defesa (Destreza, ou o que a substitui) a armadura
 * vestida deixa somar: sem limite sem armadura ou com armadura leve, 0 com
 * armadura pesada, N com armadura pesada de material que libera parte dele
 * (Mitral: 2). Fonte única para `calcDefense`, o recálculo e as fórmulas
 * exibidas.
 */
export function defenseAttributeCap(armor?: DefenseEquipment): number {
  if (!armor || !isHeavyArmor(armor)) return Infinity;
  return getHeavyArmorAttributeCap(armor);
}

/**
 * Aplica o limite de `defenseAttributeCap`. Com limite, só pontos positivos
 * entram ("aplique até dois pontos"): Destreza negativa não piora a Defesa de
 * quem já não a somaria com armadura pesada.
 */
export function capDefenseAttribute(value: number, cap: number): number {
  if (cap === Infinity) return value;
  return Math.max(0, Math.min(value, cap));
}

/**
 * Armaduras pesadas de catálogo que não reduzem o deslocamento. Autoritativo
 * por nome pelo mesmo motivo de `KNOWN_HEAVY_NAMES`: a ficha salva guarda uma
 * cópia do item, e as cópias anteriores ao campo não o têm.
 */
const KNOWN_NO_DISPLACEMENT_PENALTY_NAMES = new Set(
  [
    ...EQUIPAMENTOS.armaduraPesada,
    ...Object.values(HEROIS_ARTON_ARMORS),
    ...Object.values(AMEACAS_ARTON_ARMORS),
  ]
    .filter(
      (armor) => (armor as DefenseEquipment).noDisplacementPenalty === true
    )
    .map((armor) => armor.nome)
);

/**
 * A armadura reduz o deslocamento em 3m? Toda armadura pesada reduz, exceto as
 * marcadas com `noDisplacementPenalty` (Armadura de quitina). Não considera
 * poderes da ficha (Fanático) — ver `wornArmorReducesDisplacement`.
 */
export function armorReducesDisplacement(armor: DefenseEquipment): boolean {
  if (!isHeavyArmor(armor)) return false;
  if (KNOWN_NO_DISPLACEMENT_PENALTY_NAMES.has(armor.nome)) return false;
  return armor.noDisplacementPenalty !== true;
}

export const bardInstruments: string[] = [
  'Violão',
  'Violino',
  'Harpa',
  'Bandolim',
  'Alaúde',
  'Cítara',
  'Flauta Doce',
  'Tambor',
  'Charamela',
  'Ukulele',
  'Harmônica',
  'Oboé',
  'Ocarina',
];

function isDefenseEquip(
  equip: Equipment | DefenseEquipment
): equip is DefenseEquipment {
  return (equip as DefenseEquipment).defenseBonus !== undefined;
}

export function calcDefense(charSheet: CharacterSheet): CharacterSheet {
  const equipped: Equipment[] = [];

  const cloneSheet = _.cloneDeep(charSheet);

  // Resolve which armor (if any) is "worn" for this sheet. Armors only apply
  // when worn; with a fallback for legacy sheets that have exactly 1 armor.
  const allArmors = (cloneSheet.bag.getEquipments().Armadura ??
    []) as DefenseEquipment[];
  let wornArmor: DefenseEquipment | undefined;
  if (cloneSheet.wornArmorId) {
    wornArmor = allArmors.find((a) => a.id === cloneSheet.wornArmorId);
  }
  if (!wornArmor && !cloneSheet.wornArmorId && allArmors.length === 1) {
    // Legacy compat: single armor with no explicit selection still applies.
    [wornArmor] = allArmors;
  }
  // ≥2 armors with no wornArmorId → ambiguous, no armor applies.

  let updatedDefense = Object.values(cloneSheet.bag.getEquipments())
    .flat()
    .reduce((acc, equip) => {
      if (isDefenseEquip(equip)) {
        // Armor: only the worn one applies.
        if (equip.group === 'Armadura') {
          if (!wornArmor || equip.id !== wornArmor.id) return acc;
        }
        // Shield: only counts when explicitly wielded in a hand slot. There
        // is no legacy fallback — a shield in the bag with no hand assigned
        // does NOT contribute to defense.
        if (equip.group === 'Escudo') {
          if (!isItemWielded(equip.id, cloneSheet)) return acc;
        }

        equipped.push(equip);

        // Only add step if defense actually changed (equipment bonus > 0)
        if (equip.defenseBonus > 0) {
          cloneSheet.steps.push({
            label: 'Incrementou Defesa',
            value: [
              {
                value: `Bonus de ${equip.nome} (${acc} + ${
                  equip.defenseBonus
                } = ${acc + equip.defenseBonus})`,
              },
            ],
          });
        }

        return acc + equip.defenseBonus;
      }

      return acc;
    }, cloneSheet.defesa);

  // Armadura pesada zera o atributo; de mitral, limita a 2.
  const attributeCap = defenseAttributeCap(
    equipped.find(
      (equip): equip is DefenseEquipment =>
        isDefenseEquip(equip) && equip.group === 'Armadura'
    )
  );

  if (attributeCap > 0) {
    // Autoconfiança (Nobre, ou aprendida pelo Duplo Feérico)
    if (usesCharismaForDefense(cloneSheet)) {
      // Atributo EFETIVO: um bônus temporário de Carisma sobe a Defesa do Nobre.
      const carismaMod = capDefenseAttribute(
        getEffectiveAttributeModifier(cloneSheet, Atributo.CARISMA),
        attributeCap
      );
      // Only add step if Carisma modifier is not 0
      if (carismaMod !== 0) {
        cloneSheet.steps.push({
          label: 'Incrementou Defesa (+CAR)',
          value: [
            {
              value: `${updatedDefense} + ${carismaMod} = ${
                updatedDefense + carismaMod
              }`,
            },
          ],
        });
      }
      updatedDefense += carismaMod;
    }
    // Se não for Nobre
    else {
      // Atributo EFETIVO (ver `functions/effectiveAttributes.ts`).
      const destreza = capDefenseAttribute(
        getEffectiveAttributeModifier(cloneSheet, Atributo.DESTREZA),
        attributeCap
      );
      // Only add step if Destreza modifier is not 0
      if (destreza !== 0) {
        cloneSheet.steps.push({
          label: 'Incrementou Defesa (+DES)',
          value: [
            {
              value: `${updatedDefense} + ${destreza} = ${
                updatedDefense + destreza
              }`,
            },
          ],
        });
      }
      updatedDefense += destreza;
    }
  }

  return { ...cloneSheet, defesa: updatedDefense };
}

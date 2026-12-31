import { Atributo } from '@/data/systems/tormenta20/atributos';
import CharacterSheet from '@/interfaces/CharacterSheet';
import { ClassDescription, SpellPath } from '@/interfaces/Class';
import Divindade from '@/interfaces/Divindade';
import { GeneralPower } from '@/interfaces/Poderes';
import Race from '@/interfaces/Race';
import Skill from '@/interfaces/Skills';
import { computeFinalAttributeModifiers } from '@/functions/general';
import { buildSpellPathFromSetup } from '@/functions/multiclass';

/**
 * Caminho de magia da classe no 1º nível, só para saber que ela conjura. A
 * maioria das classes só ganha `spellPath` no `setup()`, que sorteia escolas e
 * subtipo; aqui as escolas vão vazias e o Arcanista entra como Mago (tradição
 * e círculos são iguais nos três subtipos), para nada ser sorteado.
 */
export function getCreationSpellPath(
  classe: Pick<ClassDescription, 'name' | 'subname' | 'spellPath'>
): SpellPath | undefined {
  return (
    classe.spellPath ??
    buildSpellPathFromSetup(classe.name, classe.subname, {
      arcanistaSubtype: 'Mago',
      spellSchools: [],
    }) ??
    undefined
  );
}

export interface CreationRequirementInput {
  /** Base + raça + idade (`finalAttributeModifiers` do assistente). */
  attributeModifiers?: Partial<Record<Atributo, number>>;
  /** Usados só quando `attributeModifiers` não vem. */
  baseAttributes?: Partial<Record<Atributo, number>>;
  raceAttributes?: Atributo[];
  sexForAttributes?: 'Masculino' | 'Feminino';
  race: Race;
  classe?: ClassDescription;
  usedSkills: Skill[];
  generalPowers?: GeneralPower[];
  deity?: Divindade | null;
  secondaryDeityName?: string;
  deityPowers?: GeneralPower[];
}

/**
 * Ficha provisória de 1º nível que os passos da criação usam para conferir
 * pré-requisito de poder, antes de a ficha existir.
 */
export function buildCreationRequirementSheet({
  attributeModifiers,
  baseAttributes,
  raceAttributes,
  sexForAttributes,
  race,
  classe,
  usedSkills,
  generalPowers = [],
  deity,
  secondaryDeityName,
  deityPowers,
}: CreationRequirementInput): CharacterSheet {
  const modifiers =
    attributeModifiers ??
    computeFinalAttributeModifiers(
      race,
      sexForAttributes,
      baseAttributes,
      raceAttributes
    );

  return {
    atributos: Object.fromEntries(
      Object.values(Atributo).map((attr) => {
        const value = modifiers[attr] ?? 0;
        return [attr, { name: attr, value, mod: value }];
      })
    ),
    generalPowers,
    classPowers: [],
    skills: usedSkills,
    nivel: 1,
    classe: {
      name: classe?.name || '',
      subname: classe?.subname,
      abilities: classe?.abilities || [],
      proficiencias: classe?.proficiencias || [],
      spellPath: classe && getCreationSpellPath(classe),
    },
    raca: race,
    spells: [],
    sheetActionHistory: [],
    devoto: deity
      ? {
          divindade: deity,
          divindadeSecundaria: secondaryDeityName,
          poderes: deityPowers ?? [],
        }
      : undefined,
  } as unknown as CharacterSheet;
}

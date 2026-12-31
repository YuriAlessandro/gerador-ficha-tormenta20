import { cloneDeep } from 'lodash';
import { applyManualLevelUp } from '../general';
import { recalculateSheet } from '../recalculateSheet';
import { findClassDescription } from '../multiclass';
import {
  buildLevelUpWizardContext,
  isLevelUpStepComplete,
} from '../wizardRules/levelUpWizardRules';
import { getSwapGrantedPowers } from '../powers/manualPowerSelection';
import { createMockCharacterSheet } from '../../__mocks__/characterSheet';
import CharacterSheet from '../../interfaces/CharacterSheet';
import { ClassPower } from '../../interfaces/Class';
import { GeneralPower } from '../../interfaces/Poderes';
import {
  ManualPowerSelections,
  SelectionOptions,
} from '../../interfaces/PowerSelections';
import Skill from '../../interfaces/Skills';
import { Spell } from '../../interfaces/Spells';
import { dataRegistry } from '../../data/registry';
import atlasOriginPowers from '../../data/systems/tormenta20/atlas-de-arton/powers/originPowers';
import combatPowers from '../../data/systems/tormenta20/powers/combatPowers';
import Proficiencias from '../../data/systems/tormenta20/proficiencias';
import { Atributo } from '../../data/systems/tormenta20/atributos';
import { SupplementId } from '../../types/supplement.types';

const { COSMOPOLITA } = atlasOriginPowers;
const ARCANISTA = findClassDescription('Arcanista')!;
const DRUIDA = findClassDescription('Druida')!;
const classPower = (classe: { powers: ClassPower[] }, name: string) =>
  classe.powers.find((p) => p.name === name) as unknown as GeneralPower;
const CONHECIMENTO = classPower(ARCANISTA, 'Conhecimento Mágico');
const spells = (...names: string[]): Spell[] =>
  dataRegistry
    .getArcaneSpellsByCircleAndSupplements(1, [SupplementId.TORMENTA20_CORE])
    .filter((s) => names.includes(s.nome));

function makeSheet(classe = ARCANISTA): CharacterSheet {
  const sheet = createMockCharacterSheet();
  const base = cloneDeep(classe);
  sheet.classe = base.setup ? base.setup(base) : base;
  if (classe === ARCANISTA) sheet.classe.subname = 'Mago';
  sheet.nivel = 1;
  sheet.classLevels = [{ level: 1, className: classe.name }];
  sheet.skills = [Skill.ADESTRAMENTO];
  sheet.origin = {
    name: 'Cosmopolita (Valkaria)',
    powers: [cloneDeep(COSMOPOLITA)],
  };
  sheet.spells = [];
  sheet.classPowers = [];
  sheet.generalPowers = [];
  sheet.sheetActionHistory = [];
  sheet.optionChoices = {};
  sheet.supplements = [
    SupplementId.TORMENTA20_CORE,
    SupplementId.TORMENTA20_ATLAS_ARTON,
  ];
  return sheet;
}

const swapTo = (
  power: GeneralPower,
  answers?: SelectionOptions
): ManualPowerSelections => ({
  [COSMOPOLITA.name]: { chosenOption: ['Poder de classe'], powers: [power] },
  ...(answers ? { [power.name]: answers } : {}),
});

const levelUp = (
  sheet: CharacterSheet,
  originPowerSwaps?: ManualPowerSelections,
  extra: Record<string, unknown> = {}
): CharacterSheet =>
  recalculateSheet(
    applyManualLevelUp(sheet, {
      level: sheet.nivel + 1,
      powerChoice: 'class',
      originPowerSwaps,
      ...extra,
    })
  );

const names = (sheet: CharacterSheet) => sheet.spells.map((s) => s.nome).sort();

describe('troca do Cosmopolita por poder que pede escolhas', () => {
  it('aprende as magias escolhidas, e não um sorteio', () => {
    const sheet = levelUp(
      makeSheet(),
      swapTo(CONHECIMENTO, { spells: spells('Sono', 'Névoa') })
    );
    expect(names(sheet)).toEqual(['Névoa', 'Sono']);
    expect(sheet.classPowers?.map((p) => p.name)).toEqual([
      'Conhecimento Mágico',
    ]);
  });

  it('trocar de novo pelo mesmo poder tira as magias antigas', () => {
    const first = levelUp(
      makeSheet(),
      swapTo(CONHECIMENTO, { spells: spells('Sono', 'Névoa') })
    );
    const second = levelUp(
      first,
      swapTo(CONHECIMENTO, { spells: spells('Amedrontar', 'Escuridão') })
    );
    expect(names(second)).toEqual(['Amedrontar', 'Escuridão']);
  });

  it('com outra cópia do poder na ficha, mexe só na da origem', () => {
    const own = levelUp(makeSheet(), undefined, {
      selectedClassPower: CONHECIMENTO,
      powerEffectSelections: {
        'Conhecimento Mágico': { spells: spells('Sono', 'Névoa') },
      },
    });
    const both = levelUp(
      own,
      swapTo(CONHECIMENTO, { spells: spells('Amedrontar', 'Escuridão') })
    );
    expect(names(both)).toEqual(['Amedrontar', 'Escuridão', 'Névoa', 'Sono']);
    expect(both.classPowers).toHaveLength(2);

    const out = levelUp(
      both,
      swapTo(classPower(ARCANISTA, 'Envolto em Mistério'))
    );
    expect(names(out)).toEqual(['Névoa', 'Sono']);
    expect(out.classPowers?.map((p) => p.name).sort()).toEqual([
      'Conhecimento Mágico',
      'Envolto em Mistério',
    ]);
  });

  it('poder concedido que também escolhe uma opção não perde o ramo', () => {
    const companheiro = classPower(DRUIDA, 'Companheiro Animal');
    const option = companheiro.sheetActions?.flatMap((sa) =>
      sa.action.type === 'chooseFromOptions' ? sa.action.options : []
    )[0];
    const sheet = levelUp(
      makeSheet(DRUIDA),
      swapTo(companheiro, { chosenOption: [option!.name] })
    );
    expect(sheet.classPowers?.map((p) => p.name)).toEqual([
      'Companheiro Animal',
    ]);
    expect(Object.values(sheet.optionChoices ?? {}).flat()).toEqual(
      expect.arrayContaining(['Poder de classe', option!.name])
    );
  });

  it('o assistente só libera o passo com as magias escolhidas', () => {
    const sheet = makeSheet();
    const complete = (originPowerSwaps?: ManualPowerSelections) =>
      isLevelUpStepComplete(
        buildLevelUpWizardContext({
          sheet,
          initialSheet: sheet,
          level: 2,
          selection: { level: 2, powerChoice: 'class', originPowerSwaps },
          supplements: sheet.supplements!,
          multiclassEnabled: false,
        }),
        'Benefício da Origem'
      );
    expect(complete()).toBe(true);
    expect(complete(swapTo(CONHECIMENTO))).toBe(false);
    expect(complete(swapTo(CONHECIMENTO, { spells: spells('Sono') }))).toBe(
      false
    );
    expect(
      complete(swapTo(CONHECIMENTO, { spells: spells('Sono', 'Névoa') }))
    ).toBe(true);
    // Poder sem escolha própria: nada a preencher.
    expect(complete(swapTo(classPower(ARCANISTA, 'Envolto em Mistério')))).toBe(
      true
    );
  });

  it('duas cópias pegas no mesmo nível: sair da troca não mexe na do jogador', () => {
    const { PROFICIENCIA } = combatPowers;
    const both = levelUp(
      makeSheet(),
      {
        [COSMOPOLITA.name]: {
          chosenOption: ['Poder geral'],
          powers: [PROFICIENCIA],
        },
        [PROFICIENCIA.name]: { proficiencies: [Proficiencias.PESADAS] },
      },
      {
        powerChoice: 'general',
        selectedGeneralPower: PROFICIENCIA,
        powerEffectSelections: {
          [PROFICIENCIA.name]: { proficiencies: [Proficiencias.FOGO] },
        },
      }
    );
    expect(both.classe.proficiencias).toEqual(
      expect.arrayContaining([Proficiencias.PESADAS, Proficiencias.FOGO])
    );

    const out = levelUp(
      both,
      swapTo(classPower(ARCANISTA, 'Envolto em Mistério'))
    );
    expect(out.classe.proficiencias).toContain(Proficiencias.FOGO);
    expect(out.classe.proficiencias).not.toContain(Proficiencias.PESADAS);
    expect(out.generalPowers.map((p) => p.name)).toEqual([PROFICIENCIA.name]);
    expect(out.classe.proficiencias).toHaveLength(
      both.classe.proficiencias.length - 1
    );
  });
});

describe('troca por poder que concede outro poder (Cavaleiro Sagrado)', () => {
  const ALL = Object.values(SupplementId);
  const byName = (name: string) =>
    dataRegistry.getClassesBySupplements(ALL).find((c) => c.name === name)!;
  const SAGRADO = classPower(byName('Cavaleiro'), 'Cavaleiro Sagrado');
  const AUMENTO = classPower(byName('Paladino'), 'Aumento de Atributo');
  const swaps = (attributes?: string[]): ManualPowerSelections => ({
    ...swapTo(SAGRADO, { powers: [AUMENTO] }),
    ...(attributes ? { [AUMENTO.name]: { attributes } } : {}),
  });
  const cavaleiro = () => {
    const sheet = makeSheet(byName('Cavaleiro'));
    sheet.supplements = ALL;
    // Pré-requisitos do Cavaleiro Sagrado.
    sheet.skills = [Skill.RELIGIAO];
    sheet.devoto = {
      divindade: cloneDeep(
        dataRegistry
          .getDeitiesWithSupplementPowers(ALL)
          .find((d) => d.name === 'Khalmyr')!
      ),
      poderes: [],
    };
    return sheet;
  };
  const attribute = (sheet: CharacterSheet, name: Atributo) =>
    sheet.atributos[name].value;

  it('a tela recebe os dois poderes que pedem escolha', () => {
    const shown = (s: ManualPowerSelections) =>
      getSwapGrantedPowers(s[COSMOPOLITA.name], s).map((p) => p.name);
    expect(shown(swapTo(SAGRADO))).toEqual([SAGRADO.name]);
    expect(shown(swaps())).toEqual([SAGRADO.name, AUMENTO.name]);
  });

  it('cobra só o que a tela mostra, e fecha com a última escolha', () => {
    const sheet = cavaleiro();
    const complete = (originPowerSwaps: ManualPowerSelections) =>
      isLevelUpStepComplete(
        buildLevelUpWizardContext({
          sheet,
          initialSheet: sheet,
          level: 2,
          selection: { level: 2, powerChoice: 'class', originPowerSwaps },
          supplements: ALL,
          multiclassEnabled: false,
        }),
        'Benefício da Origem'
      );
    expect(complete(swaps())).toBe(false);
    expect(complete(swaps([Atributo.CARISMA]))).toBe(true);
  });

  it('aplica a escolha do segundo nível, e trocar de novo a desfaz', () => {
    const base = cavaleiro();
    const before = attribute(base, Atributo.CARISMA);
    const swapped = levelUp(base, swaps([Atributo.CARISMA]));
    expect(swapped.classPowers?.map((p) => p.name)).toEqual(
      expect.arrayContaining([SAGRADO.name, AUMENTO.name])
    );
    expect(attribute(swapped, Atributo.CARISMA)).toBe(before + 1);

    const out = levelUp(
      swapped,
      swapTo(classPower(byName('Cavaleiro'), 'Armadura da Honra'))
    );
    expect(attribute(out, Atributo.CARISMA)).toBe(before);
    expect(out.classPowers?.map((p) => p.name)).not.toContain(AUMENTO.name);
  });
});

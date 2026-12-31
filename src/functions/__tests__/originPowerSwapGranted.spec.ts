import { cloneDeep } from 'lodash';
import { applyManualLevelUp } from '../general';
import { recalculateSheet } from '../recalculateSheet';
import { findClassDescription } from '../multiclass';
import {
  buildLevelUpWizardContext,
  isLevelUpStepComplete,
} from '../wizardRules/levelUpWizardRules';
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
});

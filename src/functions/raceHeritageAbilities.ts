import Race, { RaceAbility } from '../interfaces/Race';

export interface SelectableRaceAbility {
  ability: RaceAbility;
  heritageKey?: string; // ex.: 'Lobo' — apenas para raças com heranças
  value: string; // valor único exibido/armazenado: 'Faro (Lobo)' ou 'Faro'
}

/**
 * Lista as habilidades selecionáveis de uma raça. Raças com heranças (ex.:
 * Moreau) têm `abilities` vazio na raça base — as habilidades vivem em cada
 * herança, então a lista é achatada e cada opção rotulada pela herança.
 */
export function getSelectableRaceAbilities(
  race: Race
): SelectableRaceAbility[] {
  if (race.abilities.length > 0) {
    return race.abilities.map((ability) => ({ ability, value: ability.name }));
  }
  if (race.heritages) {
    return Object.entries(race.heritages)
      .flatMap(([heritageKey, heritage]) =>
        heritage.abilities.map((ability) => ({
          ability,
          heritageKey,
          value: `${ability.name} (${heritageKey})`,
        }))
      )
      .sort((a, b) => a.value.localeCompare(b.value));
  }
  return [];
}

export function findSelectableRaceAbility(
  race: Race,
  storedValue: string
): SelectableRaceAbility | undefined {
  const options = getSelectableRaceAbilities(race);
  return (
    options.find((o) => o.value === storedValue) ??
    // Legado: fichas antigas armazenam só o nome da habilidade
    options.find((o) => o.ability.name === storedValue)
  );
}

/**
 * Acrescenta a `race.abilities` a habilidade da raça anterior escolhida em
 * Memória Póstuma (Osteon/Soterrado) ou Natureza Orgânica (Yidishan).
 *
 * Uso: a raça que o assistente de criação exibe. O passo "Efeitos de Poderes"
 * deriva as escolhas pendentes de `race.abilities`; sem a habilidade herdada
 * ali, as escolhas DELA (ex.: as perícias e o poder da Deformidade do Lefou)
 * nunca eram pedidas. Exige `race.oldRace` já resolvida. Idempotente.
 */
export function withInheritedRaceAbility(
  race: Race,
  storedValue: string | undefined
): Race {
  if (!race.oldRace || !storedValue) return race;
  const found = findSelectableRaceAbility(race.oldRace, storedValue);
  if (!found) return race;
  if (race.abilities.some((a) => a.name === found.ability.name)) return race;
  return { ...race, abilities: [...race.abilities, found.ability] };
}
